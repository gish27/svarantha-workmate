import { NextResponse } from "next/server";
import { z } from "zod";
import { toPublicApiError } from "@/lib/errors";
import { KANNADA_VOICES, synthesizeKannadaSpeech } from "@/lib/sarvam";

const speakRequestSchema = z.object({
  text: z.string().trim().min(1).max(2400),
  speaker: z.enum(KANNADA_VOICES).optional(),
  pace: z.number().min(0.5).max(2.0).optional(),
});

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    const parsed = speakRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid speech synthesis request.",
          messageKn: "ಧ್ವನಿ ಉತ್ಪಾದನೆಗೆ ಸರಿಯಾದ ಕನ್ನಡ ಪಠ್ಯವನ್ನು ನೀಡಿ.",
          code: "INVALID_REQUEST",
        },
        { status: 400 },
      );
    }

    const audio = await synthesizeKannadaSpeech({
      text: parsed.data.text,
      speaker: parsed.data.speaker,
      pace: parsed.data.pace,
    });

    return NextResponse.json(audio);
  } catch (err) {
    const publicError = toPublicApiError(err);
    return NextResponse.json(
      {
        error: publicError.error,
        messageKn: publicError.messageKn,
        code: publicError.code,
      },
      { status: publicError.status },
    );
  }
}
