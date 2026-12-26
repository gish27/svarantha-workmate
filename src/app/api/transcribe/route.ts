import { NextResponse } from "next/server";
import { toPublicApiError } from "@/lib/errors";
import { transcribeAudioWithSaaras } from "@/lib/sarvam";

const MAX_AUDIO_BYTES = 15 * 1024 * 1024; // 15 MB

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const audioEntry = formData.get("audio");

    if (!(audioEntry instanceof File)) {
      return NextResponse.json(
        {
          error: "Missing audio file in form field 'audio'.",
          messageKn: "ಆಡಿಯೋ ಫೈಲ್ ಸಿಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಧ್ವನಿ ದಾಖಲಿಸಿ.",
          code: "INVALID_AUDIO",
        },
        { status: 400 },
      );
    }

    if (audioEntry.size === 0) {
      return NextResponse.json(
        {
          error: "Audio file is empty.",
          messageKn: "ಖಾಲಿ ಆಡಿಯೋ ದಾಖಲಾಗಿದೆ. ದಯವಿಟ್ಟು ಸ್ಪಷ್ಟವಾಗಿ ಮಾತನಾಡಿ.",
          code: "EMPTY_AUDIO",
        },
        { status: 400 },
      );
    }

    if (audioEntry.size > MAX_AUDIO_BYTES) {
      return NextResponse.json(
        {
          error: "Audio file exceeds 15 MB limit.",
          messageKn: "ಆಡಿಯೋ ಫೈಲ್ ಗಾತ್ರ ತುಂಬಾ ದೊಡ್ಡದಾಗಿದೆ (ಗರಿಷ್ಠ 15 MB).",
          code: "AUDIO_TOO_LARGE",
        },
        { status: 413 },
      );
    }

    const modeField = formData.get("mode");
    const mode =
      modeField === "transcribe" || modeField === "codemix" || modeField === "verbatim"
        ? modeField
        : "codemix";

    const arrayBuffer = await audioEntry.arrayBuffer();
    const result = await transcribeAudioWithSaaras({
      audioBuffer: Buffer.from(arrayBuffer),
      fileName: audioEntry.name || "recording.webm",
      mimeType: audioEntry.type || "audio/webm",
      languageCode: "kn-IN",
      mode,
    });

    if (!result.transcript) {
      return NextResponse.json(
        {
          error: "No speech detected in audio.",
          messageKn: "ಧ್ವನಿ ಸ್ಪಷ್ಟವಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೊಮ್ಮೆ ಪ್ರಯತ್ನಿಸಿ.",
          code: "NO_SPEECH",
        },
        { status: 422 },
      );
    }

    return NextResponse.json(result);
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
