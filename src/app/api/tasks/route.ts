import { NextResponse } from "next/server";
import { z } from "zod";
import { createTask, listTasks } from "@/lib/db";
import { toPublicApiError } from "@/lib/errors";
import { formatDisplayDateTime, formatIsoInTimezone, parseDateTimeInAppTimezone } from "@/lib/time";

const createTaskBodySchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(1000).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]).optional(),
  dueAt: z.string().trim().min(1).max(64).optional().nullable(),
});

const statusQuerySchema = z.enum(["TODO", "IN_PROGRESS", "COMPLETED"]).optional();

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const rawStatus = url.searchParams.get("status") ?? undefined;
    const statusParsed = statusQuerySchema.safeParse(rawStatus);
    const search = url.searchParams.get("search")?.trim() || undefined;

    const tasks = await listTasks({
      status: statusParsed.success ? statusParsed.data : undefined,
      search,
    });

    return NextResponse.json({
      tasks: tasks.map((task) => ({
        id: task.id,
        title: task.title,
        description: task.description,
        status: task.status,
        priority: task.priority,
        dueAt: task.dueAt ? formatIsoInTimezone(task.dueAt) : null,
        dueAtDisplayKn: task.dueAt ? formatDisplayDateTime(task.dueAt, "kn-IN") : null,
        completedAt: task.completedAt ? formatIsoInTimezone(task.completedAt) : null,
        createdAt: formatIsoInTimezone(task.createdAt),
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

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    const parsed = createTaskBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid task payload.", messageKn: "ಸರಿಯಾದ ಕಾರ್ಯದ ವಿವರಗಳನ್ನು ನೀಡಿ.", code: "INVALID_REQUEST" },
        { status: 400 },
      );
    }

    let dueAt: Date | null = null;
    if (parsed.data.dueAt) {
      dueAt = parseDateTimeInAppTimezone(parsed.data.dueAt);
      if (!dueAt) {
        return NextResponse.json(
          { error: "Invalid due date.", messageKn: "ಸರಿಯಾದ ದಿನಾಂಕ ಮತ್ತು ಸಮಯವನ್ನು ನೀಡಿ.", code: "INVALID_DATE" },
          { status: 400 },
        );
      }
    }

    const task = await createTask({
      title: parsed.data.title,
      description: parsed.data.description,
      priority: parsed.data.priority,
      dueAt,
    });

    return NextResponse.json(
      {
        task: {
          id: task.id,
          title: task.title,
          description: task.description,
          status: task.status,
          priority: task.priority,
          dueAt: task.dueAt ? formatIsoInTimezone(task.dueAt) : null,
          dueAtDisplayKn: task.dueAt ? formatDisplayDateTime(task.dueAt, "kn-IN") : null,
          completedAt: task.completedAt ? formatIsoInTimezone(task.completedAt) : null,
          createdAt: formatIsoInTimezone(task.createdAt),
        },
      },
      { status: 201 },
    );
  } catch (err) {
    const publicError = toPublicApiError(err);
    return NextResponse.json(
      { error: publicError.error, messageKn: publicError.messageKn, code: publicError.code },
      { status: publicError.status },
    );
  }
}
