import { dataDir, assertFileStoreWritable } from "./data-dir";
import { BRAND } from "@/config/brand";
import { publicSiteUrl } from "./whatsapp";
import { EMAIL_COLORS as EC, emailButton, emailShell, esc } from "./email-layout";
import fs from "fs";
import path from "path";
import nodemailer from "nodemailer";
import { getStoreSettingsFromDb } from "./store-settings";
import { getDbPool } from "./db";
import { newId } from "./kv-store";
import { readJsonFileStrict } from "./json-file";

export interface Subscriber {
  id: string;
  email: string;
  subscribedAt: string;
  source: "footer" | "community_banner" | "checkout" | "admin" | "home" | "popup";
  status: "Active" | "Unsubscribed";
  /** Demo row from `npm run db:seed-demo` (purged by `npm run db:purge-demo`). Never set on real data. */
  demo?: boolean;
}

export interface EmailCampaign {
  id: string;
  subject: string;
  type: "offer" | "coupon" | "new_product" | "announcement";
  headline?: string;
  couponCode?: string;
  discountValue?: string;
  productName?: string;
  productUrl?: string;
  message: string;
  recipientCount: number;
  recipients: string[];
  sentAt: string;
  status: "Sent" | "Failed";
}

const SUBSCRIBERS_FILE = dataDir("subscribers.json");
const CAMPAIGNS_FILE = dataDir("email-campaigns.json");

export function mapDbRowToSubscriber(row: any): Subscriber {
  return {
    id: String(row.id),
    email: row.email,
    subscribedAt: row.subscribed_at || (row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString()),
    source: (row.source || "footer") as any,
    status: row.status === "Unsubscribed" ? "Unsubscribed" : "Active",
    ...(row.is_demo === true ? { demo: true } : {}),
  };
}

export function mapDbRowToCampaign(row: any): EmailCampaign {
  let recipients: string[] = [];
  if (Array.isArray(row.recipients_json)) {
    recipients = row.recipients_json;
  } else if (typeof row.recipients_json === "string") {
    try {
      recipients = JSON.parse(row.recipients_json);
    } catch {}
  }

  return {
    id: String(row.id),
    subject: row.subject,
    type: (row.campaign_type || "offer") as any,
    headline: row.headline || undefined,
    couponCode: row.coupon_code || undefined,
    discountValue: row.discount_value || undefined,
    message: row.message || "",
    recipientCount: Number(row.recipient_count) || recipients.length,
    recipients,
    sentAt: row.sent_at || (row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString()),
    status: row.status === "Failed" ? "Failed" : "Sent",
  };
}

// ================= Database Operations =================
export async function getSubscribersFromDb(): Promise<Subscriber[]> {
  try {
    const pool = getDbPool();
    if (pool) {
      const res = await pool.query("SELECT * FROM subscribers ORDER BY created_at DESC");
      return res.rows.map(mapDbRowToSubscriber);
    }
  } catch (err: any) {
    console.error("subscribers-store getSubscribersFromDb error:", err.message);
    throw err; // a configured database is the source of truth: never fall back to local files
  }
  return getSubscribers();
}

export async function addSubscriberToDb(
  email: string,
  source: Subscriber["source"] = "footer"
): Promise<{ success: boolean; message: string; subscriber?: Subscriber; isDuplicate?: boolean }> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || cleanEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { success: false, message: "Please provide a valid email address." };
  }

  const id = newId("sub_");
  const subscribedAt = new Date().toISOString();

  try {
    const pool = getDbPool();
    if (pool) {
      const checkRes = await pool.query("SELECT * FROM subscribers WHERE LOWER(email) = $1", [cleanEmail]);
      if (checkRes.rows.length > 0) {
        const existing = mapDbRowToSubscriber(checkRes.rows[0]);
        if (existing.status === "Unsubscribed") {
          await pool.query(
            "UPDATE subscribers SET status = 'Active', subscribed_at = $1 WHERE id = $2",
            [subscribedAt, existing.id]
          );
          existing.status = "Active";
          existing.subscribedAt = subscribedAt;
          return { success: true, message: "Welcome back! You have been re-subscribed.", subscriber: existing };
        }
        return {
          success: true,
          message: "You are already subscribed to our newsletter!",
          subscriber: existing,
          isDuplicate: true,
        };
      }

      const insertRes = await pool.query(
        `INSERT INTO subscribers (id, email, source, status, subscribed_at)
         VALUES ($1, $2, $3, $4, $5) RETURNING *`,
        [id, cleanEmail, source, "Active", subscribedAt]
      );

      return {
        success: true,
        message: `Thank you for subscribing to ${BRAND.name}!`,
        subscriber: mapDbRowToSubscriber(insertRes.rows[0]),
      };
    }
  } catch (err: any) {
    if (err?.code === "23505") {
      // signed up twice at the same moment: the other request already added it
      return { success: true, message: "You are already subscribed to our newsletter!", isDuplicate: true };
    }
    console.error("subscribers-store addSubscriberToDb error:", err.message);
    throw err; // a configured database is the source of truth: never fall back to local files
  }

  return addSubscriber(email, source);
}

export async function deleteSubscriberFromDb(idOrEmail: string): Promise<boolean> {
  try {
    const pool = getDbPool();
    if (pool) {
      const res = await pool.query("DELETE FROM subscribers WHERE id = $1 OR LOWER(email) = LOWER($1)", [idOrEmail]);
      return (res.rowCount || 0) > 0;
    }
  } catch (err: any) {
    console.error("subscribers-store deleteSubscriberFromDb error:", err.message);
    throw err; // a configured database is the source of truth: never fall back to local files
  }

  return deleteSubscriber(idOrEmail);
}

export async function getCampaignsFromDb(): Promise<EmailCampaign[]> {
  try {
    const pool = getDbPool();
    if (pool) {
      const res = await pool.query("SELECT * FROM email_campaigns ORDER BY created_at DESC");
      return res.rows.map(mapDbRowToCampaign);
    }
  } catch (err: any) {
    console.error("subscribers-store getCampaignsFromDb error:", err.message);
    throw err; // a configured database is the source of truth: never fall back to local files
  }
  return getCampaigns();
}

export async function deleteCampaignFromDb(id: string): Promise<boolean> {
  try {
    const pool = getDbPool();
    if (pool) {
      const res = await pool.query("DELETE FROM email_campaigns WHERE id = $1", [id]);
      return (res.rowCount || 0) > 0;
    }
  } catch (err: any) {
    console.error("subscribers-store deleteCampaignFromDb error:", err.message);
    throw err; // a configured database is the source of truth: never fall back to local files
  }

  return deleteCampaign(id);
}

export async function saveCampaignToDb(campaign: EmailCampaign): Promise<void> {
  try {
    const pool = getDbPool();
    if (pool) {
      await pool.query(
        `INSERT INTO email_campaigns (id, subject, campaign_type, headline, coupon_code, discount_value, message, recipient_count, recipients_json, status, sent_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          campaign.id,
          campaign.subject,
          campaign.type || "coupon",
          campaign.headline || null,
          campaign.couponCode || null,
          campaign.discountValue || null,
          campaign.message,
          campaign.recipientCount,
          JSON.stringify(campaign.recipients),
          campaign.status || "Sent",
          campaign.sentAt,
        ]
      );
      return;
    }
  } catch (err: any) {
    console.error("subscribers-store saveCampaignToDb error:", err.message);
    throw err; // a configured database is the source of truth: never fall back to local files
  }

  saveCampaign(campaign);
}

function getSiteBaseUrl(): string {
  return publicSiteUrl();
}

export function buildCampaignEmailHtml(campaign: Omit<EmailCampaign, "id" | "sentAt" | "status" | "recipientCount" | "recipients">): string {
  const siteUrl = getSiteBaseUrl();
  const box = (inner: string) =>
    `<div style="background:${EC.soft};border:1px solid ${EC.border};border-radius:16px;padding:22px;text-align:center;margin:24px 0;">${inner}</div>`;
  const tag = (t: string) =>
    `<span style="background:${EC.accent};color:#ffffff;font-size:11px;font-weight:bold;text-transform:uppercase;padding:4px 12px;border-radius:12px;">${t}</span>`;

  let specialBlock = "";
  if (campaign.type === "coupon" && campaign.couponCode) {
    const couponShopUrl = `${siteUrl}/shop?coupon=${encodeURIComponent(campaign.couponCode)}`;
    specialBlock = box(`
        ${tag("Coupon code")}
        <div style="font-size:26px;font-weight:800;letter-spacing:3px;font-family:monospace;background:#ffffff;color:${EC.ink};display:inline-block;padding:10px 22px;border-radius:12px;margin:16px 0;border:2px dashed ${EC.accent};">${esc(campaign.couponCode)}</div>
        ${campaign.discountValue ? `<p style="font-size:14px;margin:0 0 16px 0;font-weight:600;">${esc(campaign.discountValue)}</p>` : ""}
        <div>${emailButton(couponShopUrl, "Apply coupon & shop")}</div>`);
  } else if (campaign.type === "new_product") {
    const productTargetUrl =
      campaign.productUrl && /^https?:\/\//.test(campaign.productUrl) && !campaign.productUrl.startsWith("http://localhost")
        ? campaign.productUrl
        : `${siteUrl}/shop`;
    specialBlock = box(`
        ${tag("New product")}
        <h3 style="font-size:20px;margin:14px 0 16px 0;">${esc(campaign.productName || `New at ${BRAND.name}`)}</h3>
        ${emailButton(productTargetUrl, "View product")}`);
  } else if (campaign.type === "offer") {
    specialBlock = box(`
        ${tag("Limited time offer")}
        <h3 style="font-size:20px;margin:14px 0 16px 0;">${esc(campaign.headline || `${BRAND.name} offer`)}</h3>
        ${emailButton(`${siteUrl}/shop`, "Shop now")}`);
  }

  const body = `
      <h2 style="font-size:21px;margin:0 0 16px 0;line-height:1.3;">${esc(campaign.headline || campaign.subject)}</h2>
      <div style="font-size:15px;line-height:1.65;white-space:pre-line;">${esc(campaign.message)}</div>
      ${specialBlock}
      <div style="margin-top:28px;text-align:center;">${emailButton(siteUrl, `Visit ${BRAND.name}`)}</div>
      <p style="font-size:12px;color:${EC.muted};margin:24px 0 0;text-align:center;">You are receiving this email because you subscribed to updates from ${esc(BRAND.name)}.</p>`;

  return emailShell({ title: campaign.subject, bodyHtml: body });
}

export async function sendCampaignBroadcastFromDb(
  campaignData: Omit<EmailCampaign, "id" | "sentAt" | "status" | "recipientCount" | "recipients">
): Promise<{ success: boolean; campaign: EmailCampaign; deliveredCount: number; errors?: string[] }> {
  const subscribers = await getSubscribersFromDb();
  const activeSubscribers = subscribers.filter((s) => s.status === "Active");
  const recipients = activeSubscribers.map((s) => s.email);

  const campaign: EmailCampaign = {
    ...campaignData,
    id: newId("camp_"),
    sentAt: new Date().toISOString(),
    status: "Sent",
    recipientCount: recipients.length,
    recipients,
  };

  const htmlContent = buildCampaignEmailHtml(campaignData);

  const settings = await getStoreSettingsFromDb();
  const smtpHost = process.env.SMTP_HOST || settings.smtpHost || "smtp.gmail.com";
  const smtpUser = process.env.SMTP_USER || settings.smtpUser;
  const smtpPass = process.env.SMTP_PASS || settings.smtpPass;
  const smtpPort = Number(process.env.SMTP_PORT) || settings.smtpPort || 465;
  const senderName = settings.senderName || settings.storeName || BRAND.name;

  let deliveredCount = recipients.length;
  let smtpConfigured = Boolean(smtpHost && smtpUser && smtpPass);
  let smtpErrorMsg: string | undefined;

  if (smtpConfigured && recipients.length > 0) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: { user: smtpUser, pass: smtpPass },
      });

      let sentSuccess = 0;
      for (const recipient of recipients) {
        try {
          await transporter.sendMail({
            from: `"${senderName}" <${smtpUser}>`,
            to: recipient,
            subject: campaign.subject,
            html: htmlContent,
          });
          sentSuccess++;
        } catch (singleErr) {
          console.error(`Failed to send campaign email to ${recipient}:`, singleErr);
        }
      }
      deliveredCount = sentSuccess;
    } catch (smtpError: any) {
      console.error("SMTP delivery encountered an issue:", smtpError);
      smtpErrorMsg = smtpError?.message || "SMTP delivery failed";
    }
  }

  await saveCampaignToDb(campaign);

  return {
    success: true,
    campaign,
    deliveredCount,
    errors: smtpErrorMsg ? [smtpErrorMsg] : undefined,
  };
}

export async function isSmtpConfiguredFromDb(): Promise<boolean> {
  const settings = await getStoreSettingsFromDb();
  const smtpHost = process.env.SMTP_HOST || settings.smtpHost;
  const smtpUser = process.env.SMTP_USER || settings.smtpUser;
  const smtpPass = process.env.SMTP_PASS || settings.smtpPass;
  return Boolean(smtpHost && smtpUser && smtpPass);
}

// ================= Legacy File Helpers (Fallback Only) =================
function ensureDirectoryExists(filePath: string) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export function getSubscribers(): Subscriber[] {
  try {
    if (!fs.existsSync(SUBSCRIBERS_FILE)) {
      return [];
    }
    return readJsonFileStrict<Subscriber[]>(SUBSCRIBERS_FILE, []);
  } catch (error) {
    console.error("Failed to read subscribers:", error);
    throw error; // never treat a corrupted file as an empty list (the next write would wipe it)
  }
}

export function saveSubscribers(subscribers: Subscriber[]): boolean {
  assertFileStoreWritable();
  try {
    ensureDirectoryExists(SUBSCRIBERS_FILE);
    fs.writeFileSync(SUBSCRIBERS_FILE, JSON.stringify(subscribers, null, 2), "utf-8");
    return true;
  } catch (error) {
    console.error("Failed to save subscribers:", error);
    return false;
  }
}

export function addSubscriber(
  email: string,
  source: Subscriber["source"] = "footer"
): { success: boolean; message: string; subscriber?: Subscriber; isDuplicate?: boolean } {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || cleanEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { success: false, message: "Please provide a valid email address." };
  }

  const subscribers = getSubscribers();
  const existing = subscribers.find((s) => s.email.toLowerCase() === cleanEmail);

  if (existing) {
    if (existing.status === "Unsubscribed") {
      existing.status = "Active";
      existing.subscribedAt = new Date().toISOString();
      saveSubscribers(subscribers);
      return { success: true, message: "Welcome back! You have been re-subscribed.", subscriber: existing };
    }
    return {
      success: true,
      message: "You are already subscribed to our newsletter!",
      subscriber: existing,
      isDuplicate: true,
    };
  }

  const newSub: Subscriber = {
    id: newId("sub_"),
    email: cleanEmail,
    subscribedAt: new Date().toISOString(),
    source,
    status: "Active",
  };

  subscribers.unshift(newSub);
  saveSubscribers(subscribers);
  return { success: true, message: `Thank you for subscribing to ${BRAND.name}!`, subscriber: newSub };
}

export function deleteSubscriber(idOrEmail: string): boolean {
  const subscribers = getSubscribers();
  const filtered = subscribers.filter(
    (s) => s.id !== idOrEmail && s.email.toLowerCase() !== idOrEmail.toLowerCase()
  );
  if (filtered.length === subscribers.length) return false;
  return saveSubscribers(filtered);
}

export function getCampaigns(): EmailCampaign[] {
  try {
    if (!fs.existsSync(CAMPAIGNS_FILE)) {
      return [];
    }
    return readJsonFileStrict<EmailCampaign[]>(CAMPAIGNS_FILE, []);
  } catch (error) {
    console.error("Failed to read email campaigns:", error);
    throw error;
  }
}

export function saveCampaign(campaign: EmailCampaign): boolean {
  assertFileStoreWritable();
  try {
    const campaigns = getCampaigns();
    campaigns.unshift(campaign);
    ensureDirectoryExists(CAMPAIGNS_FILE);
    fs.writeFileSync(CAMPAIGNS_FILE, JSON.stringify(campaigns, null, 2), "utf-8");
    return true;
  } catch (error) {
    console.error("Failed to save campaign:", error);
    return false;
  }
}

export function deleteCampaign(id: string): boolean {
  assertFileStoreWritable();
  try {
    const campaigns = getCampaigns();
    const filtered = campaigns.filter((c) => c.id !== id);
    if (filtered.length === campaigns.length) return false;
    ensureDirectoryExists(CAMPAIGNS_FILE);
    fs.writeFileSync(CAMPAIGNS_FILE, JSON.stringify(filtered, null, 2), "utf-8");
    return true;
  } catch (error) {
    console.error("Failed to delete campaign:", error);
    return false;
  }
}

export function isSmtpConfigured(): boolean {
  const smtpHost = process.env.SMTP_HOST;
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;
  return Boolean(smtpHost && smtpUser && smtpPass);
}

export async function sendTestSmtpEmail(targetEmail: string): Promise<{ success: boolean; message: string }> {
  const settings = await getStoreSettingsFromDb();
  const smtpHost = process.env.SMTP_HOST || settings.smtpHost || "smtp.gmail.com";
  const smtpUser = process.env.SMTP_USER || settings.smtpUser;
  const smtpPass = process.env.SMTP_PASS || settings.smtpPass;
  const smtpPort = Number(process.env.SMTP_PORT) || settings.smtpPort || 465;
  const senderName = settings.senderName || settings.storeName || BRAND.name;

  if (!smtpHost || !smtpUser || !smtpPass) {
    return {
      success: false,
      message: "SMTP is not configured. Please fill in your SMTP Username / Gmail address and App Password.",
    };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: { user: smtpUser, pass: smtpPass },
    });

    await transporter.verify();

    await transporter.sendMail({
      from: `"${senderName}" <${smtpUser}>`,
      to: targetEmail,
      subject: `Test email from ${BRAND.name}`,
      html: `
        <div style="font-family: sans-serif; max-width: 500px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px; background: #ffffff;">
          <h2 style="margin-top: 0;">${esc(BRAND.name)}: email is connected</h2>
          <p style="color: #374151; font-size: 14px; line-height: 1.6;">
            Congratulations! Your email server connection is working perfectly.
          </p>
          <div style="background: #faf1fc; border: 1px solid #e9bef4; padding: 12px; border-radius: 8px; margin: 16px 0;">
            <p style="margin: 0; color: #541764; font-size: 13px;">
              <strong>Delivered to:</strong> ${esc(targetEmail)}<br/>
              <strong>Sender:</strong> ${esc(smtpUser)}<br/>
              <strong>Date:</strong> ${new Date().toLocaleString("en-IN")}
            </p>
          </div>
          <p style="color: #6b7280; font-size: 12px; margin-bottom: 0;">
            All future subscriber campaigns, coupons, and offers will now be delivered directly to real inboxes.
          </p>
        </div>
      `,
    });

    return {
      success: true,
      message: `Test email successfully delivered to ${targetEmail}! Please check your inbox.`,
    };
  } catch (error: any) {
    console.error("Test email failed:", error);
    return {
      success: false,
      message: error?.message || "Failed to connect to SMTP server. Please check your credentials.",
    };
  }
}

