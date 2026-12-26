export type AgentInputSource = "voice" | "text" | "confirmation";

export interface PendingConfirmationDTO {
  id: string;
  toolName: string;
  summaryKn: string;
  reason: string;
  createdAt: string;
}

export interface ExecutedToolSummary {
  toolName: string;
  args: Record<string, unknown>;
  result: Record<string, unknown>;
  status: "completed" | "needs_confirmation" | "failed";
}

export interface AgentTurnResponse {
  conversationId: string;
  reply: string;
  status: "completed" | "needs_confirmation" | "cancelled" | "failed";
  toolCalls: ExecutedToolSummary[];
  pendingConfirmation: PendingConfirmationDTO | null;
  executionId: string;
  dataChanged: boolean;
}
