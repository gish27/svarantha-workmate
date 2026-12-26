import { NextResponse } from "next/server";
import { z } from "zod";
import { createReminder, listReminders } from "@/lib/db";
import { toPublicApiError } from "@/lib/errors";
import { formatDisplayDateTime, formatIsoInTimezone, parseDateTimeInAppTimezone } from "@/lib/time";

const createReminderBodySchema = z.object({
  title: z.string().trim().min(1).max(200),
  notes: z.string().trim().max(1000).optional(),
  remindAt: z.string().trim().min(1).max(64),
});

const statusQuerySchema = z.enum(["SCHEDULED", "COMPLETED", "CANCELLED"]).optional();

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const rawStatus = url.searchParams.get("status") ?? undefined;
    const statusParsed = statusQuerySchema.safeParse(rawStatus);
    const search = url.searchParams.get("search")?.trim() || undefined;

    const reminders = await listReminders({
      status: statusParsed.success ? statusParsed.data : undefined,
      search,
    });

    return NextResponse.json({
      reminders: reminders.map((reminder) => ({
        id: reminder.id,
        title: reminder.title,
        notes: reminder.notes,
        remindAt: formatIsoInTimezone(reminder.remindAt),
        remindAtDisplayKn: formatDisplayDateTime(reminder.remindAt, "kn-IN"),
        status: reminder.status,
        createdAt: formatIsoInTimezone(reminder.createdAt),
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
    const parsed = createReminderBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid reminder payload.", messageKn: "ಸರಿಯಾದ ಜ್ಞಾಪನೆಯ ವಿವರಗಳನ್ನು ನೀಡಿ.", code: "INVALID_REQUEST" },
        { status: 400 },
      );
    }

    const remindAt = parseDateTimeInAppTimezone(parsed.data.remindAt);
    if (!remindAt) {
      return NextResponse.json(
        { error: "Invalid remindAt date.", messageKn: "ಸರಿಯಾದ ದಿನಾಂಕ ಮತ್ತು ಸಮಯವನ್ನು ನೀಡಿ.", code: "INVALID_DATE" },
        { status: 400 },
      );
    }

    const reminder = await createReminder({
      title: parsed.data.title,
      notes: parsed.data.notes,
      remindAt,
    });

    return NextResponse.json(
      {
        reminder: {
          id: reminder.id,
          title: reminder.title,
          notes: reminder.notes,
          remindAt: formatIsoInTimezone(reminder.remindAt),
          remindAtDisplayKn: formatDisplayDateTime(reminder.remindAt, "kn-IN"),
          status: reminder.status,
          createdAt: formatIsoInTimezone(reminder.createdAt),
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
