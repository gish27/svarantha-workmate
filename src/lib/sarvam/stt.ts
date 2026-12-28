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

const ALLOWED_AUDIO_MIME_TYPES = new Set([
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/aac",
  "audio/x-aac",
  "audio/aiff",
  "audio/x-aiff",
  "audio/ogg",
  "audio/opus",
  "audio/flac",
  "audio/x-flac",
  "audio/mp4",
  "audio/x-m4a",
  "audio/amr",
  "audio/webm",
  "video/webm",
  "application/octet-stream",
]);

function normalizeAudioMimeType(rawMimeType: string, fileName: string): string {
  const base = rawMimeType.split(";")[0]?.trim().toLowerCase() ?? "";
  if (ALLOWED_AUDIO_MIME_TYPES.has(base)) {
    return base;
  }

  const lowerName = fileName.toLowerCase();
  if (lowerName.endsWith(".mp3")) return "audio/mpeg";
  if (lowerName.endsWith(".wav")) return "audio/wav";
  if (lowerName.endsWith(".ogg")) return "audio/ogg";
  if (lowerName.endsWith(".m4a") || lowerName.endsWith(".mp4")) return "audio/mp4";
  if (lowerName.endsWith(".flac")) return "audio/flac";
  if (lowerName.endsWith(".webm")) return "audio/webm";
  return "application/octet-stream";
}

/**
 * Transcribes Kannada (and code-mixed Kannada/English) audio using Sarvam Saaras v4.
 */
export async function transcribeAudioWithSaaras(
  input: TranscribeAudioInput,
): Promise<TranscribeAudioResult> {
  const client = getSarvamClient();
  const safeBytes = new Uint8Array(input.audioBuffer);
  const fileName = input.fileName || "voice.webm";
  const mimeType = normalizeAudioMimeType(input.mimeType || "", fileName);
  const file = new File([safeBytes], fileName, { type: mimeType });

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
