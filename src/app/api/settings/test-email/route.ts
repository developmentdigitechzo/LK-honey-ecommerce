import { NextRequest, NextResponse } from "next/server";
import { sendTestSmtpEmail } from "@/lib/subscribers-store";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const targetEmail = body.email || "sarigadigitechzo@gmail.com";

    const result = await sendTestSmtpEmail(targetEmail);
    if (!result.success) {
      return NextResponse.json({ success: false, error: result.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, message: result.message });
  } catch (error: any) {
    console.error("Test email API error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
