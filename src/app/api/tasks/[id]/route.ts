import { NextResponse } from "next/server";
import { z } from "zod";
import { deleteTask, updateTask } from "@/lib/db";
import { toPublicApiError } from "@/lib/errors";
import { formatDisplayDateTime, formatIsoInTimezone, parseDateTimeInAppTimezone } from "@/lib/time";

const patchTaskBodySchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  status: z.enum(["TODO", "IN_PROGRESS", "COMPLETED"]).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]).optional(),
  dueAt: z.string().trim().min(1).max(64).nullable().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body: unknown = await request.json();
    const parsed = patchTaskBodySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid update payload.", messageKn: "ಸರಿಯಾದ ಬದಲಾವಣೆ ವಿವರಗಳನ್ನು ನೀಡಿ.", code: "INVALID_REQUEST" },
        { status: 400 },
      );
    }

    let dueAt: Date | null | undefined = undefined;
    if (parsed.data.dueAt === null) {
      dueAt = null;
    } else if (typeof parsed.data.dueAt === "string") {
      const d = parseDateTimeInAppTimezone(parsed.data.dueAt);
      if (!d) {
        return NextResponse.json(
          { error: "Invalid due date.", messageKn: "ಸರಿಯಾದ ದಿನಾಂಕ ಮತ್ತು ಸಮಯವನ್ನು ನೀಡಿ.", code: "INVALID_DATE" },
          { status: 400 },
        );
      }
      dueAt = d;
    }

    const task = await updateTask(id, {
      title: parsed.data.title,
      description: parsed.data.description,
      status: parsed.data.status,
      priority: parsed.data.priority,
      dueAt,
    });

    return NextResponse.json({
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
    });
  } catch (err) {
    const publicError = toPublicApiError(err);
    return NextResponse.json(
      { error: publicError.error, messageKn: publicError.messageKn, code: publicError.code },
      { status: publicError.status },
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const deleted = await deleteTask(id);
    return NextResponse.json({ deleted: true, id: deleted.id });
  } catch (err) {
    const publicError = toPublicApiError(err);
    return NextResponse.json(
      { error: publicError.error, messageKn: publicError.messageKn, code: publicError.code },
      { status: publicError.status },
    );
  }
}
