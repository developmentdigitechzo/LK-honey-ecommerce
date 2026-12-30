"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, List, Mail, MessageSquare, Phone, Send, UserRound } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { Selector } from "@astryxdesign/core/Selector";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";

const TOPICS = [
  { value: "General enquiry", label: "General enquiry" },
  { value: "Order & delivery", label: "Order & delivery" },
  { value: "Product question", label: "Product question" },
  { value: "Gift or bulk order", label: "Gift or bulk order" },
  { value: "Feedback", label: "Feedback" },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
type Errors = Partial<Record<"name" | "email" | "phone" | "message", string>>;

/** Contact form → POST /api/contact (stored in Admin → Messages). */
export function ContactForm({ className = "" }: { className?: string }) {
  const [form, setForm] = useState({ name: "", email: "", phone: "", topic: "", message: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [serverError, setServerError] = useState("");

  const set = (k: keyof typeof form) => (v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (errors[k as keyof Errors]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const validate = (): Errors => {
    const e: Errors = {};
    if (!form.name.trim()) e.name = "Please enter your name.";
    if (!EMAIL_RE.test(form.email.trim())) e.email = "Enter a valid email address.";
    if (form.phone && form.phone.replace(/\D/g, "").length !== 10) e.phone = "Enter a 10-digit mobile number.";
    if (form.message.trim().length < 5) e.message = "Please write a short message.";
    return e;
  };

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;
    setState("sending");
    setServerError("");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, topic: form.topic || "General enquiry", name: form.name.trim(), email: form.email.trim(), message: form.message.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 429) throw new Error("Too many messages. Please try again later or WhatsApp us.");
      if (!res.ok || !data.success) throw new Error(data.error || "Could not send your message. Please try again.");
      setState("done");
    } catch (err) {
      setState("error");
      setServerError(err instanceof Error ? err.message : "Could not send your message. Please try again.");
    }
  };

  if (state === "done") {
    return (
      <div role="status" className={`flex flex-col items-center gap-3 rounded-container border border-border bg-surface p-8 text-center ${className}`}>
        <span aria-hidden="true" className="inline-flex size-12 items-center justify-center rounded-full bg-honey-tint text-honey-deep">
          <CheckCircle2 className="size-6" />
        </span>
        <h3 className="m-0 font-serif text-2xl font-bold text-ink">Message sent</h3>
        <p className="m-0 text-secondary">Thank you, {form.name.split(" ")[0]}. We&apos;ll reply by email or phone.</p>
        <Button
          label="Send another"
          variant="ghost"
          onClick={() => {
            setForm({ name: "", email: "", phone: "", topic: "", message: "" });
            setState("idle");
          }}
        />
      </div>
    );
  }

  return (
    <form data-guide-clear onSubmit={submit} noValidate className={`flex flex-col gap-4 rounded-container border border-border bg-surface p-5 shadow-low sm:p-6 ${className}`}>
      <div className="grid gap-5">
        <TextInput label="Full name" placeholder="Your name" startIcon={<UserRound />} value={form.name} onChange={set("name")} isRequired autoComplete="name" width="100%" status={errors.name ? { type: "error", message: errors.name } : undefined} />
        <TextInput
          label="Email address"
          type="email"
          placeholder="you@example.com"
          startIcon={<Mail />}
          value={form.email}
          onChange={set("email")}
          isRequired
          autoComplete="email"
          inputMode="email"
          width="100%"
          status={errors.email ? { type: "error", message: errors.email } : undefined}
        />
        <TextInput
          label="Phone number"
          type="tel"
          placeholder="10-digit mobile number"
          startIcon={<Phone />}
          value={form.phone}
          onChange={(v) => set("phone")(v.replace(/\D/g, "").slice(0, 10))}
          isOptional
          autoComplete="tel-national"
          inputMode="numeric"
          width="100%"
          status={errors.phone ? { type: "error", message: errors.phone } : undefined}
        />
        <Selector label="How can we help?" startIcon={<List />} options={TOPICS} value={form.topic || null} placeholder="Select a topic" hasClear onChange={(v) => set("topic")(v || "")} width="100%" />
      </div>
      <TextArea
        label="Message"
        placeholder="Tell us how we can help..."
        startIcon={<MessageSquare />}
        value={form.message}
        onChange={set("message")}
        rows={5}
        isRequired
        maxLength={2000}
        width="100%"
        status={errors.message ? { type: "error", message: errors.message } : undefined}
      />
      {state === "error" && serverError && (
        <p role="alert" className="m-0 rounded-element bg-error-muted px-3 py-2 text-sm text-error-text">
          {serverError}
        </p>
      )}
      <Button type="submit" label="Send message" variant="primary" width="100%" className="min-h-12 !bg-leaf-800 !text-white hover:!bg-leaf-700" icon={<Send className="size-4" />} isLoading={state === "sending"} />
    </form>
  );
}
