import type {
  AgentExecution,
  ConfirmationStatus,
  ConversationMessage,
  ExecutionStatus,
  MessageRole,
  PendingConfirmation,
} from "@/generated/prisma/client";
import { getPrisma } from "@/lib/db/prisma";

export async function appendConversationMessage(input: {
  conversationId: string;
  role: MessageRole;
  content: string;
}): Promise<ConversationMessage> {
  const prisma = getPrisma();
  return prisma.conversationMessage.create({
    data: {
      conversationId: input.conversationId,
      role: input.role,
      content: input.content,
    },
  });
}

export async function getRecentConversationMessages(
  conversationId: string,
  limit = 12,
): Promise<ConversationMessage[]> {
  const prisma = getPrisma();
  const rows = await prisma.conversationMessage.findMany({
    where: { conversationId },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  return rows.reverse();
}

export async function recordAgentExecution(input: {
  conversationId: string;
  userInput: string;
  inputSource: "voice" | "text" | "confirmation";
  toolName?: string | null;
  toolArgumentsJson?: string | null;
  toolResultJson?: string | null;
  assistantReply: string;
  status: ExecutionStatus;
  errorMessage?: string | null;
}): Promise<AgentExecution> {
  const prisma = getPrisma();
  return prisma.agentExecution.create({
    data: {
      conversationId: input.conversationId,
      userInput: input.userInput,
      inputSource: input.inputSource,
      toolName: input.toolName ?? null,
      toolArgumentsJson: input.toolArgumentsJson ?? null,
      toolResultJson: input.toolResultJson ?? null,
      assistantReply: input.assistantReply,
      status: input.status,
      errorMessage: input.errorMessage ?? null,
    },
  });
}

export async function listAgentExecutions(options?: {
  conversationId?: string;
  limit?: number;
}): Promise<AgentExecution[]> {
  const prisma = getPrisma();
  const limit = Math.min(Math.max(options?.limit ?? 40, 1), 100);
  return prisma.agentExecution.findMany({
    where: options?.conversationId
      ? { conversationId: options.conversationId }
      : undefined,
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}

export async function createPendingConfirmation(input: {
  conversationId: string;
  toolName: string;
  argsJson: string;
  summaryKn: string;
  reason: string;
}): Promise<PendingConfirmation> {
  const prisma = getPrisma();
  return prisma.pendingConfirmation.create({
    data: {
      conversationId: input.conversationId,
      toolName: input.toolName,
      argsJson: input.argsJson,
      summaryKn: input.summaryKn,
      reason: input.reason,
      status: "PENDING",
    },
  });
}

export async function getPendingConfirmation(
  id: string,
): Promise<PendingConfirmation | null> {
  const prisma = getPrisma();
  return prisma.pendingConfirmation.findUnique({ where: { id } });
}

export async function listActivePendingConfirmations(
  conversationId: string,
): Promise<PendingConfirmation[]> {
  const prisma = getPrisma();
  return prisma.pendingConfirmation.findMany({
    where: { conversationId, status: "PENDING" },
    orderBy: { createdAt: "desc" },
    take: 5,
  });
}

export async function resolvePendingConfirmation(
  id: string,
  status: Extract<ConfirmationStatus, "CONFIRMED" | "CANCELLED">,
): Promise<PendingConfirmation> {
  const prisma = getPrisma();
  return prisma.pendingConfirmation.update({
    where: { id },
    data: { status, resolvedAt: new Date() },
  });
}
