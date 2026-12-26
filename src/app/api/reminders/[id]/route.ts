import { NextResponse } from "next/server";
import { z } from "zod";
import { deleteReminder, updateReminder } from "@/lib/db";
import { toPublicApiError } from "@/lib/errors";
import { formatDisplayDateTime, formatIsoInTimezone, parseDateTimeInAppTimezone } from "@/lib/time";

const patchReminderBodySchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
  remindAt: z.string().trim().min(1).max(64).optional(),
  status: z.enum(["SCHEDULED", "COMPLETED", "CANCELLED"]).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body: unknown = await request.json();
    const parsed = patchReminderBodySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid update payload.", messageKn: "ಸರಿಯಾದ ಬದಲಾವಣೆ ವಿವರಗಳನ್ನು ನೀಡಿ.", code: "INVALID_REQUEST" },
        { status: 400 },
      );
    }

    let remindAt: Date | undefined = undefined;
    if (parsed.data.remindAt) {
      const d = parseDateTimeInAppTimezone(parsed.data.remindAt);
      if (!d) {
        return NextResponse.json(
          { error: "Invalid remindAt date.", messageKn: "ಸರಿಯಾದ ದಿನಾಂಕ ಮತ್ತು ಸಮಯವನ್ನು ನೀಡಿ.", code: "INVALID_DATE" },
          { status: 400 },
        );
      }
      remindAt = d;
    }

    const reminder = await updateReminder(id, {
      title: parsed.data.title,
      notes: parsed.data.notes,
      remindAt,
      status: parsed.data.status,
    });

    return NextResponse.json({
      reminder: {
        id: reminder.id,
        title: reminder.title,
        notes: reminder.notes,
        remindAt: formatIsoInTimezone(reminder.remindAt),
        remindAtDisplayKn: formatDisplayDateTime(reminder.remindAt, "kn-IN"),
        status: reminder.status,
        createdAt: formatIsoInTimezone(reminder.createdAt),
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
    const deleted = await deleteReminder(id);
    return NextResponse.json({ deleted: true, id: deleted.id });
  } catch (err) {
    const publicError = toPublicApiError(err);
    return NextResponse.json(
      { error: publicError.error, messageKn: publicError.messageKn, code: publicError.code },
      { status: publicError.status },
    );
  }
}
