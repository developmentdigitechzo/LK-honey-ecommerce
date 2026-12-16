import { NextResponse } from "next/server";
import { buildCopilot, copilotBrief } from "@/lib/copilot";

export const dynamic = "force-dynamic";

export async function GET() {
  const data = await buildCopilot();
  const brief = await copilotBrief(data);
  return NextResponse.json({ success: true, ...data, brief });
}
