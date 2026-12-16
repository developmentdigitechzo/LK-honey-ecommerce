import { BRAND } from "@/config/brand";
import nodemailer from "nodemailer";
import { getStoreSettingsFromDb } from "./store-settings";

/**
 * Sends one transactional email using the same SMTP configuration as campaigns
 * (SMTP_* environment variables first, then the values saved in Admin > Settings).
 */
export async function sendMail(opts: {
  to: string;
  subject: string;
  html: string;
  /** Plain-text alternative. */
  text?: string;
  /** Extra headers, e.g. List-Unsubscribe. */
  headers?: Record<string, string>;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const settings = await getStoreSettingsFromDb();
    const host = process.env.SMTP_HOST || settings.smtpHost || "smtp.gmail.com";
    const user = process.env.SMTP_USER || settings.smtpUser;
    const pass = process.env.SMTP_PASS || settings.smtpPass;
    const port = Number(process.env.SMTP_PORT) || settings.smtpPort || 465;
    const senderName = settings.senderName || settings.storeName || BRAND.name;

    if (!host || !user || !pass) {
      return { success: false, error: "Email server (SMTP) is not configured." };
    }

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });

    await transporter.sendMail({
      from: `"${senderName}" <${user}>`,
      to: opts.to,
      subject: opts.subject,
      html: opts.html,
      ...(opts.text ? { text: opts.text } : {}),
      ...(opts.headers ? { headers: opts.headers } : {}),
    });
    return { success: true };
  } catch (err: any) {
    console.error("sendMail error:", err?.message);
    return { success: false, error: err?.message || "Failed to send email." };
  }
}
