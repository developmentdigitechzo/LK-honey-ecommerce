/**
 * OpenAI integration for Zuhi Hijabs (Chatbot, Product Content Writer, AI Image Studio).
 * Env:
 *   OPENAI_API_KEY        Your OpenAI secret key (sk-...)
 *   OPENAI_CHAT_MODEL     Optional, default "gpt-4o-mini"
 *   OPENAI_IMAGE_MODEL    Optional, default "gpt-image-2.6-flare" (falls back to gpt-image-2.5-flare / gpt-image-2)
 */

export interface OpenAiImagePart {
  mimeType: string;
  data: string; // raw base64 without data: prefix
}

export function isOpenAiConfigured(): boolean {
  return !!process.env.OPENAI_API_KEY?.trim();
}

export async function openaiChat(
  systemInstruction: string,
  history: { role: "user" | "assistant"; text?: string; content?: string }[],
  opts: { maxTokens?: number; json?: boolean; images?: OpenAiImagePart[] } = {}
): Promise<string> {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) throw new Error("Add OPENAI_API_KEY to the server environment.");

  const model = process.env.OPENAI_CHAT_MODEL?.trim() || "gpt-4o-mini";
  const messages: any[] = [];
  if (systemInstruction) {
    messages.push({ role: "system", content: systemInstruction });
  }

  for (let i = 0; i < history.length; i++) {
    const m = history[i];
    const msgText = String(m.text ?? m.content ?? "");
    const isLastUser = i === history.length - 1 && m.role === "user" && opts.images?.length;
    if (isLastUser && opts.images?.length) {
      messages.push({
        role: "user",
        content: [
          { type: "text", text: msgText },
          ...opts.images.map((img) => ({
            type: "image_url",
            image_url: { url: `data:${img.mimeType};base64,${img.data}` },
          })),
        ],
      });
    } else {
      messages.push({ role: m.role, content: msgText });
    }
  }

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      model,
      messages,
      max_tokens: opts.maxTokens || 500,
      temperature: 0.7,
      ...(opts.json ? { response_format: { type: "json_object" } } : {}),
    }),
    signal: AbortSignal.timeout(25_000),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.message || `OpenAI error ${res.status}`);
  }
  const text = String(data?.choices?.[0]?.message?.content || "").trim();
  if (!text) throw new Error("OpenAI returned an empty response.");
  return text;
}

export async function openaiGenerate(
  prompt: string,
  opts: { json?: boolean; maxTokens?: number; images?: OpenAiImagePart[] } = {}
): Promise<string> {
  return openaiChat("", [{ role: "user", text: prompt }], opts);
}

const RETIRED_IMAGE_MODELS = new Set([
  "dall-e-2",
  "dall-e-3",
  "gpt-image-1",
  "gpt-image-1-mini",
  "gpt-image-1.5",
  "chatgpt-image-latest",
]);

function extractImageResult(item: any): Promise<{ dataUrl: string; mimeType: string; text?: string }> | { dataUrl: string; mimeType: string; text?: string } | null {
  if (!item) return null;
  if (item.b64_json) {
    return {
      dataUrl: `data:image/png;base64,${item.b64_json}`,
      mimeType: "image/png",
      text: item.revised_prompt || "",
    };
  }
  if (item.url) {
    return fetch(item.url, { signal: AbortSignal.timeout(20_000) })
      .then((imgFetch) => imgFetch.arrayBuffer())
      .then((buf) => ({
        dataUrl: `data:image/png;base64,${Buffer.from(buf).toString("base64")}`,
        mimeType: "image/png",
      }));
  }
  return null;
}

export async function openaiGenerateImage(
  prompt: string,
  referenceImage?: OpenAiImagePart
): Promise<{ dataUrl: string; mimeType: string; text?: string }> {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) throw new Error("Add OPENAI_API_KEY to the server environment.");

  const envModel = process.env.OPENAI_IMAGE_MODEL?.trim();
  const candidates = Array.from(
    new Set([
      ...(envModel && !RETIRED_IMAGE_MODELS.has(envModel) ? [envModel] : []),
      "gpt-image-2.6-flare",
      "gpt-image-2.5-flare",
      "gpt-image-2.6-sunburst",
      "gpt-image-2",
    ])
  );

  let lastErr = "OpenAI image generation failed";

  // 1) If a reference image is provided, try /v1/images/edits with active GPT-Image models
  if (referenceImage?.data) {
    const buf = Buffer.from(referenceImage.data, "base64");
    const ext = referenceImage.mimeType.includes("png") ? "png" : "jpg";

    for (const m of candidates) {
      try {
        const form = new FormData();
        form.append("model", m);
        form.append("prompt", prompt);
        form.append("size", "1024x1024");
        form.append("image", new Blob([buf], { type: referenceImage.mimeType }), `ref.${ext}`);

        const editRes = await fetch("https://api.openai.com/v1/images/edits", {
          method: "POST",
          headers: { Authorization: `Bearer ${key}` },
          body: form,
          signal: AbortSignal.timeout(60_000),
        });
        const editData = await editRes.json().catch(() => ({}));
        if (editRes.ok && editData?.data?.[0]) {
          const parsed = await extractImageResult(editData.data[0]);
          if (parsed) return parsed;
        }
        lastErr = editData?.error?.message || `OpenAI image edit error ${editRes.status}`;
        if (editRes.status === 401 || editRes.status === 429) {
          throw new Error(lastErr);
        }
      } catch (err: any) {
        lastErr = err?.message || lastErr;
        if (lastErr.includes("401") || lastErr.toLowerCase().includes("quota") || lastErr.toLowerCase().includes("billing")) {
          throw new Error(lastErr);
        }
        console.warn(`OpenAI image edit (${m}) fallback:`, lastErr);
      }
    }
  }

  // 2) Text-to-image generation with active GPT-Image models
  for (const m of candidates) {
    const body: Record<string, any> = {
      model: m,
      prompt: prompt.slice(0, 3900),
      n: 1,
      size: "1024x1024",
    };

    const res = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(60_000),
    });

    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.data?.[0]) {
      const parsed = await extractImageResult(data.data[0]);
      if (parsed) return parsed;
    }
    lastErr = data?.error?.message || `OpenAI image error ${res.status}`;
    if (res.status === 401 || res.status === 429) break;
  }

  throw new Error(lastErr);
}
