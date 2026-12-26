import { NextResponse } from "next/server";
import { listAgentExecutions } from "@/lib/db";
import { toPublicApiError } from "@/lib/errors";
import { formatDisplayDateTime, formatIsoInTimezone } from "@/lib/time";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const conversationId = url.searchParams.get("conversationId")?.trim() || undefined;
    const executions = await listAgentExecutions({ conversationId, limit: 40 });

    return NextResponse.json({
      executions: executions.map((entry) => ({
        id: entry.id,
        conversationId: entry.conversationId,
        userInput: entry.userInput,
        inputSource: entry.inputSource,
        toolName: entry.toolName,
        assistantReply: entry.assistantReply,
        status: entry.status,
        createdAt: formatIsoInTimezone(entry.createdAt),
        createdAtDisplayKn: formatDisplayDateTime(entry.createdAt, "kn-IN"),
      })),
    });
  } catch (err) {
    const publicError = toPublicApiError(err);
    return NextResponse.json(
      { error: publicError.error, messageKn: publicError.messageKn, code: publicError.code },
      { status: publicError.status },
    );
  }
}
