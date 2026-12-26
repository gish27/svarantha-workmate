import type { SarvamAI } from "sarvamai";
import { getSarvamClient } from "@/lib/sarvam/client";

export interface ChatCompletionInput {
  messages: SarvamAI.ChatCompletionRequestMessage[];
  tools?: SarvamAI.ChatCompletionTool[];
  toolChoice?: SarvamAI.ToolChoiceOption;
  temperature?: number;
  maxTokens?: number;
  model?: SarvamAI.SarvamModelIds;
}

export interface ChatCompletionOutput {
  content: string;
  toolCalls: SarvamAI.ChatCompletionMessageToolCall[];
  model: string;
  requestId: string;
}

/**
 * Calls Sarvam 105B with optional structured tool definitions.
 */
export async function runSarvamChat(
  input: ChatCompletionInput,
): Promise<ChatCompletionOutput> {
  const client = getSarvamClient();

  const response = await client.chat.completions({
    model: input.model ?? "sarvam-105b",
    messages: input.messages,
    tools: input.tools,
    tool_choice: input.toolChoice,
    temperature: input.temperature ?? 0.2,
    max_tokens: input.maxTokens ?? 1024,
  });

  const choice = response.choices[0];
  const message = choice?.message;

  if (!message) {
    throw new Error("Sarvam 105B returned an empty response.");
  }

  return {
    content: (message.content ?? "").trim(),
    toolCalls: message.tool_calls ?? [],
    model: response.model,
    requestId: response.id,
  };
}
