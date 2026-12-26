import type { SarvamAI } from "sarvamai";
import { getSarvamClient } from "@/lib/sarvam/client";

export interface TranscribeAudioInput {
  audioBuffer: Buffer;
  fileName: string;
  mimeType: string;
  languageCode?: SarvamAI.SpeechToTextLanguage;
  mode?: SarvamAI.Mode;
}

export interface TranscribeAudioResult {
  transcript: string;
  languageCode: string;
  languageProbability: number | null;
  requestId: string | null;
}

const DEFAULT_KEYTERMS = [
  "SVARANTHA",
  "WorkMate",
  "Shivaantha",
  "Sarvam",
  "task",
  "reminder",
  "meeting",
];

/**
 * Transcribes Kannada (and code-mixed Kannada/English) audio using Sarvam Saaras v4.
 */
export async function transcribeAudioWithSaaras(
  input: TranscribeAudioInput,
): Promise<TranscribeAudioResult> {
  const client = getSarvamClient();
  const safeBytes = new Uint8Array(input.audioBuffer);
  const file = new File([safeBytes], input.fileName || "voice.webm", {
    type: input.mimeType || "audio/webm",
  });

  const response = await client.speechToText.transcribe({
    file,
    model: "saaras:v4",
    mode: input.mode ?? "codemix",
    language_code: input.languageCode ?? "kn-IN",
    keyterms: DEFAULT_KEYTERMS,
  });

  return {
    transcript: response.transcript.trim(),
    languageCode: response.language_code ?? input.languageCode ?? "kn-IN",
    languageProbability:
      typeof response.language_probability === "number"
        ? response.language_probability
        : null,
    requestId: response.request_id ?? null,
  };
}
