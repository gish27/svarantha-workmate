import { NextResponse } from "next/server";
import { z } from "zod";
import {
  handlePendingConfirmation,
  runAgentTurn,
} from "@/lib/agent/orchestrator";
import { toPublicApiError } from "@/lib/errors";

const messageTurnSchema = z.object({
  type: z.literal("message").optional(),
  conversationId: z.string().trim().min(1).max(120),
  text: z.string().trim().min(1).max(2000),
  inputSource: z.enum(["voice", "text"]).optional(),
});

const confirmationTurnSchema = z.object({
  type: z.literal("confirmation"),
  confirmationId: z.string().trim().min(1).max(120),
  decision: z.enum(["confirm", "cancel"]),
});

const agentRequestSchema = z.union([confirmationTurnSchema, messageTurnSchema]);

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    const parsed = agentRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid agent request payload.",
          messageKn: "ಸರಿಯಾದ ಸೂಚನೆಯನ್ನು ನೀಡಿ.",
          code: "INVALID_REQUEST",
        },
        { status: 400 },
      );
    }

    if (parsed.data.type === "confirmation") {
      const result = await handlePendingConfirmation({
        confirmationId: parsed.data.confirmationId,
        decision: parsed.data.decision,
      });
      return NextResponse.json(result);
    }

    const result = await runAgentTurn({
      conversationId: parsed.data.conversationId,
      userText: parsed.data.text,
      inputSource: parsed.data.inputSource ?? "text",
    });

    return NextResponse.json(result);
  } catch (err) {
    const publicError = toPublicApiError(err);
    return NextResponse.json(
      {
        error: publicError.error,
        messageKn: publicError.messageKn,
        code: publicError.code,
      },
      { status: publicError.status },
    );
  }
}
