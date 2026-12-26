import type { Task, TaskPriority, TaskStatus } from "@/generated/prisma/client";
import { getPrisma } from "@/lib/db/prisma";

export interface CreateTaskInput {
  title: string;
  description?: string | null;
  priority?: TaskPriority;
  dueAt?: Date | null;
}

export interface UpdateTaskInput {
  title?: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  dueAt?: Date | null;
}

export async function listTasks(options?: {
  status?: TaskStatus;
  search?: string;
  limit?: number;
}): Promise<Task[]> {
  const prisma = getPrisma();
  const limit = Math.min(Math.max(options?.limit ?? 50, 1), 100);

  return prisma.task.findMany({
    where: {
      ...(options?.status ? { status: options.status } : {}),
      ...(options?.search
        ? {
            OR: [
              { title: { contains: options.search, mode: "insensitive" } },
              {
                description: {
                  contains: options.search,
                  mode: "insensitive",
                },
              },
            ],
          }
        : {}),
    },
    orderBy: [
      { status: "asc" },
      { dueAt: "asc" },
      { createdAt: "desc" },
    ],
    take: limit,
  });
}

export async function findTaskById(id: string): Promise<Task | null> {
  const prisma = getPrisma();
  return prisma.task.findUnique({ where: { id } });
}

export async function findTasksByTitle(query: string): Promise<Task[]> {
  const prisma = getPrisma();
  return prisma.task.findMany({
    where: {
      title: { contains: query.trim(), mode: "insensitive" },
    },
    orderBy: { createdAt: "desc" },
    take: 5,
  });
}

export async function createTask(input: CreateTaskInput): Promise<Task> {
  const prisma = getPrisma();
  return prisma.task.create({
    data: {
      title: input.title.trim(),
      description: input.description?.trim() || null,
      priority: input.priority ?? "MEDIUM",
      dueAt: input.dueAt ?? null,
    },
  });
}

export async function updateTask(
  id: string,
  input: UpdateTaskInput,
): Promise<Task> {
  const prisma = getPrisma();
  return prisma.task.update({
    where: { id },
    data: {
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.description !== undefined
        ? { description: input.description?.trim() || null }
        : {}),
      ...(input.status !== undefined
        ? {
            status: input.status,
            completedAt: input.status === "COMPLETED" ? new Date() : null,
          }
        : {}),
      ...(input.priority !== undefined ? { priority: input.priority } : {}),
      ...(input.dueAt !== undefined ? { dueAt: input.dueAt } : {}),
    },
  });
}

export async function deleteTask(id: string): Promise<Task> {
  const prisma = getPrisma();
  return prisma.task.delete({ where: { id } });
}
