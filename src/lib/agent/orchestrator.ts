import type { SarvamAI } from "sarvamai";
import { getAppTimezone } from "@/lib/config";
import {
  appendConversationMessage,
  getPendingConfirmation,
  getRecentConversationMessages,
  recordAgentExecution,
  resolvePendingConfirmation,
} from "@/lib/db";
import { runSarvamChat } from "@/lib/sarvam";
import { executeValidatedTool } from "@/lib/agent/executor";
import { AGENT_TOOLS, isKnownToolName } from "@/lib/agent/tools";
import type {
  AgentInputSource,
  AgentTurnResponse,
  ExecutedToolSummary,
  PendingConfirmationDTO,
} from "@/lib/agent/types";
import { formatDisplayDateTime, formatIsoInTimezone, getLocalTimeParts } from "@/lib/time";

function buildSystemPrompt(): string {
  const now = new Date();
  const tz = getAppTimezone();
  const iso = formatIsoInTimezone(now, tz);
  const parts = getLocalTimeParts(now, tz);
  const displayKn = formatDisplayDateTime(now, "kn-IN", tz);

  return [
    "You are SVARANTHA WorkMate, a Kannada-first AI productivity assistant built by Shivaantha Technologies.",
    `Current timezone: ${tz} (+05:30).`,
    `Current local date/time: ${iso} (${parts.weekday}, ${displayKn}).`,
    "",
    "Core rules:",
    "1. ALWAYS reply concisely in natural, polite Kannada Unicode (simple everyday Kannada; English proper nouns or tech words are okay when natural).",
    "2. Never pretend or claim that a task/reminder was created, updated, listed, or deleted unless you actually invoked the matching tool and received a successful tool result.",
    "3. Interpret relative dates/times strictly in Asia/Kolkata (+05:30): e.g. 'ನಾಳೆ' = tomorrow, 'ಇಂದು' = today, 'ಸಂಜೆ 5 ಗಂಟೆಗೆ' = 17:00:00+05:30, 'ಬೆಳಗ್ಗೆ 9 ಗಂಟೆಗೆ' = 09:00:00+05:30.",
    "4. If an instruction is ambiguous (for example creating a reminder with no clear time, or multiple tasks/reminders match), ask a brief clarifying question in Kannada instead of guessing.",
    "5. Deletion is irreversible: always call delete_task or delete_reminder, and if the tool returns status=confirmation_required, ask the user in Kannada to confirm using the confirmation buttons.",
    "6. Never mention internal database IDs, SQL, API keys, or stack traces.",
  ].join("\n");
}

function safeParseJsonObject(raw: string): Record<string, unknown> {
  if (!raw.trim()) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return {};
  } catch {
    return {};
  }
}

export async function runAgentTurn(input: {
  conversationId: string;
  userText: string;
  inputSource: Exclude<AgentInputSource, "confirmation">;
}): Promise<AgentTurnResponse> {
  const userText = input.userText.trim();
  const { conversationId, inputSource } = input;

  const history = await getRecentConversationMessages(conversationId, 10);
  await appendConversationMessage({
    conversationId,
    role: "USER",
    content: userText,
  });

  const messages: SarvamAI.ChatCompletionRequestMessage[] = [
    { role: "system", content: buildSystemPrompt() },
    ...history.map((m): SarvamAI.ChatCompletionRequestMessage => {
      if (m.role === "ASSISTANT") {
        return { role: "assistant", content: m.content };
      }
      if (m.role === "SYSTEM") {
        return { role: "system", content: m.content };
      }
      return { role: "user", content: m.content };
    }),
    { role: "user", content: userText },
  ];

  const executedSummaries: ExecutedToolSummary[] = [];
  let pendingConfirmation: PendingConfirmationDTO | null = null;
  let dataChanged = false;
  let finalReply = "";

  const MAX_TOOL_ROUNDS = 4;

  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    const completion = await runSarvamChat({
      messages,
      tools: AGENT_TOOLS,
      toolChoice: "auto",
      temperature: 0.2,
      maxTokens: 900,
    });

    if (completion.toolCalls.length === 0) {
      finalReply =
        completion.content ||
        "ಕ್ಷಮಿಸಿ, ನಿಮ್ಮ ವಿನಂತಿಗೆ ಸ್ಪಷ್ಟ ಉತ್ತರ ಸಿದ್ಧಪಡಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೊಮ್ಮೆ ಪ್ರಯತ್ನಿಸಿ.";
      break;
    }

    messages.push({
      role: "assistant",
      content: completion.content || undefined,
      tool_calls: completion.toolCalls,
    });

    for (const toolCall of completion.toolCalls) {
      const toolName = toolCall.function.name;
      const rawArgs = safeParseJsonObject(toolCall.function.arguments);

      if (!isKnownToolName(toolName)) {
        const result = { error: `Unknown tool requested: ${toolName}` };
        executedSummaries.push({
          toolName,
          args: rawArgs,
          result,
          status: "failed",
        });
        messages.push({
          role: "tool",
          tool_call_id: toolCall.id,
          content: JSON.stringify(result),
        });
        continue;
      }

      const outcome = await executeValidatedTool({
        conversationId,
        toolName,
        rawArgs,
      });

      if (outcome.dataChanged) {
        dataChanged = true;
      }

      if (outcome.requiresConfirmation && outcome.pendingConfirmation) {
        pendingConfirmation = outcome.pendingConfirmation;
      }

      executedSummaries.push({
        toolName,
        args: rawArgs,
        result: outcome.result,
        status: outcome.requiresConfirmation
          ? "needs_confirmation"
          : outcome.ok
            ? "completed"
            : "failed",
      });

      messages.push({
        role: "tool",
        tool_call_id: toolCall.id,
        content: JSON.stringify(outcome.result),
      });
    }

    if (pendingConfirmation) {
      finalReply = `${pendingConfirmation.summaryKn} ದಯವಿಟ್ಟು ಕೆಳಗಿನ ಬಟನ್‌ಗಳಲ್ಲಿ ದೃಢೀಕರಿಸಿ ಅಥವಾ ರದ್ದುಗೊಳಿಸಿ.`;
      break;
    }
  }

  if (!finalReply) {
    finalReply = "ನಿಮ್ಮ ವಿನಂತಿಯನ್ನು ಪ್ರಕ್ರಿಯೆಗೊಳಿಸಲಾಯಿತು.";
  }

  await appendConversationMessage({
    conversationId,
    role: "ASSISTANT",
    content: finalReply,
  });

  const lastTool = executedSummaries.at(-1);
  const status = pendingConfirmation
    ? "NEEDS_CONFIRMATION"
    : executedSummaries.length > 0 && executedSummaries.every((t) => t.status === "failed")
      ? "FAILED"
      : "COMPLETED";

  const execution = await recordAgentExecution({
    conversationId,
    userInput: userText,
    inputSource,
    toolName: lastTool?.toolName ?? null,
    toolArgumentsJson: lastTool ? JSON.stringify(lastTool.args) : null,
    toolResultJson:
      executedSummaries.length > 0 ? JSON.stringify(executedSummaries) : null,
    assistantReply: finalReply,
    status,
  });

  return {
    conversationId,
    reply: finalReply,
    status: pendingConfirmation
      ? "needs_confirmation"
      : status === "FAILED"
        ? "failed"
        : "completed",
    toolCalls: executedSummaries,
    pendingConfirmation,
    executionId: execution.id,
    dataChanged,
  };
}

export async function handlePendingConfirmation(input: {
  confirmationId: string;
  decision: "confirm" | "cancel";
}): Promise<AgentTurnResponse> {
  const pending = await getPendingConfirmation(input.confirmationId);

  if (!pending) {
    throw new Error("Confirmation request not found.");
  }

  if (pending.status !== "PENDING") {
    const reply = "ಈ ದೃಢೀಕರಣ ವಿನಂತಿಯನ್ನು ಈಗಾಗಲೇ ಪೂರ್ಣಗೊಳಿಸಲಾಗಿದೆ.";
    const execution = await recordAgentExecution({
      conversationId: pending.conversationId,
      userInput: input.decision,
      inputSource: "confirmation",
      toolName: pending.toolName,
      assistantReply: reply,
      status: "CANCELLED",
    });

    return {
      conversationId: pending.conversationId,
      reply,
      status: "cancelled",
      toolCalls: [],
      pendingConfirmation: null,
      executionId: execution.id,
      dataChanged: false,
    };
  }

  if (input.decision === "cancel") {
    await resolvePendingConfirmation(pending.id, "CANCELLED");
    const reply = "ಸರಿ, ಅಳಿಸುವ ಕ್ರಿಯೆಯನ್ನು ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ.";

    await appendConversationMessage({
      conversationId: pending.conversationId,
      role: "ASSISTANT",
      content: reply,
    });

    const execution = await recordAgentExecution({
      conversationId: pending.conversationId,
      userInput: `Cancelled: ${pending.summaryKn}`,
      inputSource: "confirmation",
      toolName: pending.toolName,
      toolArgumentsJson: pending.argsJson,
      assistantReply: reply,
      status: "CANCELLED",
    });

    return {
      conversationId: pending.conversationId,
      reply,
      status: "cancelled",
      toolCalls: [],
      pendingConfirmation: null,
      executionId: execution.id,
      dataChanged: false,
    };
  }

  if (!isKnownToolName(pending.toolName)) {
    throw new Error(`Unsupported pending tool: ${pending.toolName}`);
  }

  const parsedArgs = safeParseJsonObject(pending.argsJson);
  const outcome = await executeValidatedTool({
    conversationId: pending.conversationId,
    toolName: pending.toolName,
    rawArgs: parsedArgs,
    bypassConfirmation: true,
  });

  await resolvePendingConfirmation(pending.id, "CONFIRMED");

  const reply = outcome.ok
    ? "ದೃಢೀಕರಣದ ಪ್ರಕಾರ ದಾಖಲೆಯನ್ನು ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಲಾಗಿದೆ."
    : "ಕ್ಷಮಿಸಿ, ದಾಖಲೆಯನ್ನು ಅಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.";

  await appendConversationMessage({
    conversationId: pending.conversationId,
    role: "ASSISTANT",
    content: reply,
  });

  const summary: ExecutedToolSummary = {
    toolName: pending.toolName,
    args: parsedArgs,
    result: outcome.result,
    status: outcome.ok ? "completed" : "failed",
  };

  const execution = await recordAgentExecution({
    conversationId: pending.conversationId,
    userInput: `Confirmed: ${pending.summaryKn}`,
    inputSource: "confirmation",
    toolName: pending.toolName,
    toolArgumentsJson: pending.argsJson,
    toolResultJson: JSON.stringify(outcome.result),
    assistantReply: reply,
    status: outcome.ok ? "COMPLETED" : "FAILED",
    errorMessage: outcome.ok ? null : String(outcome.result.error ?? "Delete failed"),
  });

  return {
    conversationId: pending.conversationId,
    reply,
    status: outcome.ok ? "completed" : "failed",
    toolCalls: [summary],
    pendingConfirmation: null,
    executionId: execution.id,
    dataChanged: outcome.dataChanged,
  };
}
