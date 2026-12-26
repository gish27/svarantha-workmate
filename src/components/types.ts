export type TaskStatus = "TODO" | "IN_PROGRESS" | "COMPLETED";
export type TaskPriority = "LOW" | "MEDIUM" | "HIGH";
export type ReminderStatus = "SCHEDULED" | "COMPLETED" | "CANCELLED";

export interface TaskDTO {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueAt: string | null;
  dueAtDisplayKn: string | null;
  completedAt: string | null;
  createdAt: string;
}

export interface ReminderDTO {
  id: string;
  title: string;
  notes: string | null;
  remindAt: string;
  remindAtDisplayKn: string;
  status: ReminderStatus;
  createdAt: string;
}

export interface ExecutionDTO {
  id: string;
  conversationId: string;
  userInput: string;
  inputSource: string;
  toolName: string | null;
  assistantReply: string;
  status: "COMPLETED" | "NEEDS_CONFIRMATION" | "CANCELLED" | "FAILED";
  createdAt: string;
  createdAtDisplayKn: string;
}

export interface HealthDTO {
  ok: boolean;
  timezone: string;
  serverTime: string;
  services: {
    sarvam: { configured: boolean };
    database: { configured: boolean; connected: boolean };
  };
}

export interface PendingConfirmationDTO {
  id: string;
  toolName: string;
  summaryKn: string;
  reason: string;
  createdAt: string;
}

export interface ToolSummaryDTO {
  toolName: string;
  status: "completed" | "needs_confirmation" | "failed";
}

export interface ChatTurn {
  id: string;
  role: "user" | "assistant" | "error";
  text: string;
  secondaryText?: string;
  source?: "voice" | "text" | "confirmation";
  tools?: ToolSummaryDTO[];
  pendingConfirmation?: PendingConfirmationDTO | null;
  audioDataUrl?: string;
}
