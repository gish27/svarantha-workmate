export { getSarvamClient } from "@/lib/sarvam/client";
export {
  transcribeAudioWithSaaras,
  type TranscribeAudioInput,
  type TranscribeAudioResult,
} from "@/lib/sarvam/stt";
export {
  runSarvamChat,
  type ChatCompletionInput,
  type ChatCompletionOutput,
} from "@/lib/sarvam/llm";
export {
  KANNADA_VOICES,
  synthesizeKannadaSpeech,
  type KannadaVoice,
  type SynthesizeSpeechInput,
  type SynthesizeSpeechResult,
} from "@/lib/sarvam/tts";
