import type { SarvamAI } from "sarvamai";
import { getSarvamClient } from "@/lib/sarvam/client";

export const KANNADA_VOICES = [
  "chaitra_kn_conversation",
  "chaitra_kn_narration",
  "chetan_kn_conversation",
  "suchitra_kn_narration",
] as const;

export type KannadaVoice = (typeof KANNADA_VOICES)[number];

export interface SynthesizeSpeechInput {
  text: string;
  speaker?: KannadaVoice;
  pace?: number;
  outputCodec?: SarvamAI.TextToSpeechOutputAudioCodec;
}

export interface SynthesizeSpeechResult {
  audioBase64: string;
  mimeType: string;
  speaker: KannadaVoice;
  requestId: string | null;
}

const CODEC_MIME_MAP: Record<string, string> = {
  wav: "audio/wav",
  mp3: "audio/mpeg",
  opus: "audio/ogg",
  flac: "audio/flac",
  aac: "audio/aac",
};

/**
 * Synthesizes natural Kannada speech using Sarvam Bulbul v4 Flash.
 */
export async function synthesizeKannadaSpeech(
  input: SynthesizeSpeechInput,
): Promise<SynthesizeSpeechResult> {
  const cleanedText = input.text.trim().slice(0, 2400);
  if (!cleanedText) {
    throw new Error("Cannot synthesize empty text.");
  }

  const client = getSarvamClient();
  const speaker: KannadaVoice = input.speaker ?? "chaitra_kn_conversation";
  const outputCodec: SarvamAI.TextToSpeechOutputAudioCodec =
    input.outputCodec ?? "mp3";

  const response = await client.textToSpeech.convert({
    text: cleanedText,
    language_code: "kn-IN",
    model: "bulbul:v4-flash",
    speaker,
    pace: input.pace ?? 1.0,
    speech_sample_rate: 24000,
    output_audio_codec: outputCodec,
    enable_preprocessing: true,
  });

  const audioBase64 = response.audios[0];
  if (!audioBase64) {
    throw new Error("Sarvam Bulbul v4 Flash returned no audio data.");
  }

  return {
    audioBase64,
    mimeType: CODEC_MIME_MAP[outputCodec] ?? "audio/mpeg",
    speaker,
    requestId: response.request_id ?? null,
  };
}
