"use client";

import { useState, type FormEvent } from "react";
import { Check, Mail } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export interface NewsletterFormProps {
  /** Stored with the subscriber, e.g. "footer" or "home". */
  source: string;
  /** Visually hide the field label (the band already has a heading). */
  isLabelHidden?: boolean;
  buttonLabel?: string;
}

/** Email signup → POST /api/subscribers. Handles validation, loading, duplicate, error and success. */
export function NewsletterForm({ source, isLabelHidden = true, buttonLabel = "Subscribe" }: NewsletterFormProps) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const value = email.trim();
    if (!EMAIL_RE.test(value)) {
      setState("error");
      setMessage("Enter a valid email address.");
      return;
    }
    setState("sending");
    setMessage("");
    try {
      const res = await fetch("/api/subscribers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: value, source }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.error || "Could not subscribe. Please try again.");
      setState("done");
      setMessage(data.isDuplicate ? "You're already on the list." : "Thank you. You're on the list.");
      setEmail("");
    } catch (err) {
      setState("error");
      setMessage(err instanceof Error ? err.message : "Could not subscribe. Please try again.");
    }
  };

  if (state === "done") {
    return (
      <p role="status" className="m-0 inline-flex items-center gap-2 text-sm font-medium">
        <span aria-hidden="true" className="inline-flex size-7 items-center justify-center rounded-full bg-honey text-ink">
          <Check className="size-4" />
        </span>
        {message}
      </p>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex w-full flex-row items-start gap-2">
      <span className="min-w-0 flex-1">
        <TextInput
          label="Email address"
          isLabelHidden={isLabelHidden}
          type="email"
          size="lg"
          value={email}
          onChange={(v) => {
            setEmail(v);
            if (state === "error") setState("idle");
          }}
          placeholder="you@example.com"
          autoComplete="email"
          inputMode="email"
          startIcon={<Mail className="size-4" />}
          status={state === "error" ? { type: "error", message } : undefined}
          width="100%"
        />
      </span>
      <Button type="submit" label={buttonLabel} variant="honey" size="lg" isLoading={state === "sending"} />
    </form>
  );
}
