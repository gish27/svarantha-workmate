import type { Reminder, ReminderStatus } from "@/generated/prisma/client";
import { getPrisma } from "@/lib/db/prisma";

export interface CreateReminderInput {
  title: string;
  notes?: string | null;
  remindAt: Date;
}

export interface UpdateReminderInput {
  title?: string;
  notes?: string | null;
  remindAt?: Date;
  status?: ReminderStatus;
}

export async function listReminders(options?: {
  status?: ReminderStatus;
  search?: string;
  limit?: number;
}): Promise<Reminder[]> {
  const prisma = getPrisma();
  const limit = Math.min(Math.max(options?.limit ?? 50, 1), 100);

  return prisma.reminder.findMany({
    where: {
      ...(options?.status ? { status: options.status } : {}),
      ...(options?.search
        ? {
            OR: [
              { title: { contains: options.search, mode: "insensitive" } },
              { notes: { contains: options.search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: [{ status: "asc" }, { remindAt: "asc" }],
    take: limit,
  });
}

export async function findReminderById(id: string): Promise<Reminder | null> {
  const prisma = getPrisma();
  return prisma.reminder.findUnique({ where: { id } });
}

export async function findRemindersByTitle(query: string): Promise<Reminder[]> {
  const prisma = getPrisma();
  return prisma.reminder.findMany({
    where: {
      title: { contains: query.trim(), mode: "insensitive" },
    },
    orderBy: { remindAt: "asc" },
    take: 5,
  });
}

export async function createReminder(
  input: CreateReminderInput,
): Promise<Reminder> {
  const prisma = getPrisma();
  return prisma.reminder.create({
    data: {
      title: input.title.trim(),
      notes: input.notes?.trim() || null,
      remindAt: input.remindAt,
    },
  });
}

export async function updateReminder(
  id: string,
  input: UpdateReminderInput,
): Promise<Reminder> {
  const prisma = getPrisma();
  return prisma.reminder.update({
    where: { id },
    data: {
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.notes !== undefined
        ? { notes: input.notes?.trim() || null }
        : {}),
      ...(input.remindAt !== undefined ? { remindAt: input.remindAt } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
    },
  });
}

export async function deleteReminder(id: string): Promise<Reminder> {
  const prisma = getPrisma();
  return prisma.reminder.delete({ where: { id } });
}
