import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import {
  getAllMessagesFromDb,
  addMessageToDb,
  updateMessageStatusInDb,
  deleteMessageFromDb,
} from "@/lib/messages-store";
import { requireAdmin } from "@/lib/admin-guard";
import { readJsonObject, badRequest, serverError, str, isValidEmail } from "@/lib/http";

export const dynamic = "force-dynamic";

// GET /api/contact -> List all contact messages
export async function GET(req: NextRequest) {
  try {
    const denied = await requireAdmin(req, "inbox");
    if (denied) return denied;
    const messages = await getAllMessagesFromDb();
    const stats = {
      total: messages.length,
      newCount: messages.filter((m) => m.status === "New").length,
      readCount: messages.filter((m) => m.status === "Read").length,
      repliedCount: messages.filter((m) => m.status === "Replied").length,
    };
    return NextResponse.json({ success: true, messages, stats });
  } catch (error: any) {
    return serverError("GET /api/contact", error);
  }
}

// POST /api/contact -> Submit a new message from storefront contact form
export async function POST(req: NextRequest) {
  try {
    const limited = rateLimit(req, "contact", 5, 60 * 60_000);
    if (limited) return limited;

    const parsed = await readJsonObject(req);
    if (!parsed.ok) return parsed.res;
    const body = parsed.body;
    const name = str(body.name, 100, { required: true });
    if (!name) return badRequest("Please enter your name (up to 100 characters).");
    if (!isValidEmail(body.email)) return badRequest("Please enter a valid email address.");
    const phone = str(body.phone, 20);
    if (phone === null) return badRequest("Please enter a valid phone number.");
    const topic = str(body.topic, 100);
    if (topic === null) return badRequest("Please choose a valid topic.");
    const message = str(body.message, 5000, { required: true });
    if (!message) return badRequest("Please enter a message (up to 5,000 characters).");

    const result = await addMessageToDb({ name, email: String(body.email).trim(), phone: phone || undefined, topic: topic || undefined, message });

    if (!result.success) {
      return NextResponse.json({ success: false, error: result.error }, { status: 400 });
    }

    return NextResponse.json(
      {
        success: true,
        message: "Thank you! Your message has been sent. We will get back to you soon.",
        data: result.message,
      },
      { status: 201 }
    );
  } catch (error: any) {
    return serverError("POST /api/contact", error);
  }
}

// PUT /api/contact -> Update message status (e.g. "Read" or "Replied")
export async function PUT(req: NextRequest) {
  try {
    const denied = await requireAdmin(req, "inbox");
    if (denied) return denied;
    const parsed = await readJsonObject(req);
    if (!parsed.ok) return parsed.res;
    const body = parsed.body;
    if (typeof body.id !== "string" || !["New", "Read", "Replied"].includes(body.status)) {
      return NextResponse.json(
        { success: false, error: "Message ID and status are required." },
        { status: 400 }
      );
    }

    const updated = await updateMessageStatusInDb(body.id, body.status);
    if (!updated) {
      return NextResponse.json({ success: false, error: "Message not found." }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: updated });
  } catch (error: any) {
    return serverError("PUT /api/contact", error);
  }
}

// DELETE /api/contact?id=... -> Delete a message
export async function DELETE(req: NextRequest) {
  try {
    const denied = await requireAdmin(req, "inbox");
    if (denied) return denied;
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ success: false, error: "Message ID is required." }, { status: 400 });
    }

    const deleted = await deleteMessageFromDb(id);
    if (!deleted) {
      return NextResponse.json({ success: false, error: "Message not found." }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: "Message deleted successfully." });
  } catch (error: any) {
    return serverError("DELETE /api/contact", error);
  }
}
