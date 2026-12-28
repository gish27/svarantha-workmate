"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Mic,
  MicOff,
  PhoneOff,
  RotateCcw,
  Send,
  Sparkles,
  User,
  Volume2,
  VolumeX,
  XCircle,
} from "lucide-react";
import type {
  ChatTurn,
  PendingConfirmationDTO,
  ToolSummaryDTO,
} from "@/components/types";

type VoiceStage =
  | "idle"
  | "listening"
  | "speaking_user"
  | "transcribing"
  | "thinking"
  | "speaking_ai";

type KannadaVoiceOption = "chaitra_kn_conversation" | "chetan_kn_conversation";

const STAGE_META: Record<
  VoiceStage,
  { label: string; hint: string; pillCls: string }
> = {
  idle: {
    label: "ಸಂಭಾಷಣೆ ಸಿದ್ಧ",
    hint: "ಸಂಭಾಷಣೆ ಪ್ರಾರಂಭಿಸಿ — ನಿಲ್ಲಿಸುವ ಬಟನ್ ಒತ್ತುವ ಅಗತ್ಯವಿಲ್ಲ",
    pillCls: "bg-surface-muted text-ink-muted border-border-subtle",
  },
  listening: {
    label: "ಆಲಿಸಲಾಗುತ್ತಿದೆ…",
    hint: "ಸ್ವಾಭಾವಿಕವಾಗಿ ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡಿ — ನೀವು ನಿಲ್ಲಿಸಿದ ತಕ್ಷಣ ನಾನು ಉತ್ತರಿಸುತ್ತೇನೆ",
    pillCls: "bg-live-soft text-live border-live/25",
  },
  speaking_user: {
    label: "ನಿಮ್ಮ ಧ್ವನಿ ಕೇಳುತ್ತಿದೆ",
    hint: "ಮಾತು ಮುಗಿದ ಮೇಲೆ ಸ್ವಲ್ಪ ವಿರಾಮ ನೀಡಿ…",
    pillCls: "bg-accent-soft text-accent border-accent/25",
  },
  transcribing: {
    label: "ಅರ್ಥೈಸಲಾಗುತ್ತಿದೆ…",
    hint: "Saaras v4 ಕನ್ನಡ ಧ್ವನಿಯನ್ನು ಪಠ್ಯಕ್ಕೆ ಪರಿವರ್ತಿಸುತ್ತಿದೆ",
    pillCls: "bg-warn-soft text-warn border-warn/25",
  },
  thinking: {
    label: "ಚಿಂತಿಸುತ್ತಿದೆ…",
    hint: "Sarvam 105B ನಿಮ್ಮ ಸೂಚನೆಯನ್ನು ಕಾರ್ಯಗತಗೊಳಿಸುತ್ತಿದೆ",
    pillCls: "bg-warn-soft text-warn border-warn/25",
  },
  speaking_ai: {
    label: "ಉತ್ತರಿಸುತ್ತಿದೆ…",
    hint: "ಮಧ್ಯೆ ಮಾತನಾಡಲು 'ನಿಲ್ಲಿಸಿ ಮಾತನಾಡಿ' ಒತ್ತಿ",
    pillCls: "bg-brand text-white border-brand",
  },
};

const QUICK_PROMPTS = [
  "ನಾಳೆ ಬೆಳಗ್ಗೆ 9 ಗಂಟೆಗೆ ಟೀಮ್ ಮೀಟಿಂಗ್ ಜ್ಞಾಪನೆ ಇಡಿ",
  "ನನ್ನ ಎಲ್ಲಾ ಕಾರ್ಯಗಳನ್ನು ತೋರಿಸಿ",
  "ಪ್ರಾಜೆಕ್ಟ್ ರಿಪೋರ್ಟ್ ಸಿದ್ಧಪಡಿಸುವ ಕಾರ್ಯ ಸೇರಿಸಿ",
  "ನನ್ನ ಎಲ್ಲಾ ಜ್ಞಾಪನೆಗಳನ್ನು ತೋರಿಸಿ",
];

const TOOL_LABELS: Record<string, string> = {
  create_task: "ಕಾರ್ಯ ಸೇರಿಸಲಾಯಿತು",
  list_tasks: "ಕಾರ್ಯಗಳ ಪಟ್ಟಿ",
  update_task: "ಕಾರ್ಯ ನವೀಕರಿಸಲಾಯಿತು",
  delete_task: "ಕಾರ್ಯ ಅಳಿಸುವಿಕೆ",
  create_reminder: "ಜ್ಞಾಪನೆ ಇಡಲಾಯಿತು",
  list_reminders: "ಜ್ಞಾಪನೆಗಳ ಪಟ್ಟಿ",
  update_reminder: "ಜ್ಞಾಪನೆ ನವೀಕರಿಸಲಾಯಿತು",
  delete_reminder: "ಜ್ಞಾಪನೆ ಅಳಿಸುವಿಕೆ",
  get_current_time: "IST ಸಮಯ",
};

const SILENCE_MS = 1250;
const MIN_SPEECH_MS = 320;
const MAX_UTTERANCE_MS = 28000;
const CALIBRATION_MS = 450;

interface VoiceAssistantProps {
  onDataChanged: () => void;
}

export function VoiceAssistant({ onDataChanged }: VoiceAssistantProps) {
  const [stage, setStage] = useState<VoiceStage>("idle");
  const [inConversation, setInConversation] = useState(false);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [textInput, setTextInput] = useState("");
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [voice, setVoice] = useState<KannadaVoiceOption>("chaitra_kn_conversation");
  const [audioLevel, setAudioLevel] = useState(0);
  const [generatingAudioTurnId, setGeneratingAudioTurnId] = useState<string | null>(null);

  const inConversationRef = useRef(false);
  const stageRef = useRef<VoiceStage>("idle");
  const autoSpeakRef = useRef(true);
  const voiceRef = useRef<KannadaVoiceOption>("chaitra_kn_conversation");

  const conversationIdRef = useRef<string | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const rearmTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const turnSeqRef = useRef(0);

  // VAD state refs (avoid React re-renders inside rAF loop)
  const noiseFloorRef = useRef(0.015);
  const calibrationSamplesRef = useRef<number[]>([]);
  const calibrationStartRef = useRef(0);
  const speechActiveRef = useRef(false);
  const speechStartRef = useRef(0);
  const lastVoiceRef = useRef(0);
  const discardUtteranceRef = useRef(false);
  const lastLevelPaintRef = useRef(0);

  const setStageSync = useCallback((next: VoiceStage) => {
    stageRef.current = next;
    setStage(next);
  }, []);

  useEffect(() => {
    autoSpeakRef.current = autoSpeak;
  }, [autoSpeak]);

  useEffect(() => {
    voiceRef.current = voice;
  }, [voice]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [turns, stage]);

  const nextTurnId = useCallback((prefix: string): string => {
    turnSeqRef.current += 1;
    return `${prefix}-${turnSeqRef.current}`;
  }, []);

  const getConversationId = useCallback((): string => {
    if (!conversationIdRef.current) {
      conversationIdRef.current = `conv-${crypto.randomUUID()}`;
    }
    return conversationIdRef.current;
  }, []);

  const appendTurn = useCallback((turn: ChatTurn) => {
    setTurns((prev) => [...prev, turn]);
  }, []);

  const updateTurn = useCallback((id: string, patch: Partial<ChatTurn>) => {
    setTurns((prev) =>
      prev.map((turn) => (turn.id === id ? { ...turn, ...patch } : turn)),
    );
  }, []);

  const stopAudioPlayback = useCallback(() => {
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      audioPlayerRef.current.onended = null;
      audioPlayerRef.current.onerror = null;
      audioPlayerRef.current.src = "";
    }
  }, []);

  const getPreferredMimeType = (): string => {
    if (typeof MediaRecorder === "undefined") return "";
    if (MediaRecorder.isTypeSupported("audio/webm;codecs=opus")) {
      return "audio/webm;codecs=opus";
    }
    if (MediaRecorder.isTypeSupported("audio/webm")) {
      return "audio/webm";
    }
    if (MediaRecorder.isTypeSupported("audio/mp4")) {
      return "audio/mp4";
    }
    if (MediaRecorder.isTypeSupported("audio/ogg;codecs=opus")) {
      return "audio/ogg;codecs=opus";
    }
    return "";
  };

  const cleanupMedia = useCallback(() => {
    if (rearmTimerRef.current) {
      clearTimeout(rearmTimerRef.current);
      rearmTimerRef.current = null;
    }
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    discardUtteranceRef.current = true;
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state === "recording"
    ) {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore if already stopped.
      }
    }
    mediaRecorderRef.current = null;
    chunksRef.current = [];
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    speechActiveRef.current = false;
    setAudioLevel(0);
  }, []);

  const endConversation = useCallback(() => {
    inConversationRef.current = false;
    setInConversation(false);
    stopAudioPlayback();
    cleanupMedia();
    setStageSync("idle");
  }, [cleanupMedia, setStageSync, stopAudioPlayback]);

  useEffect(() => {
    return () => {
      inConversationRef.current = false;
      stopAudioPlayback();
      cleanupMedia();
    };
  }, [cleanupMedia, stopAudioPlayback]);

  const playDataUrl = useCallback(
    (dataUrl: string, waitForEnd: boolean): Promise<void> => {
      return new Promise((resolve) => {
        if (!audioPlayerRef.current) {
          audioPlayerRef.current = new Audio();
        }
        const player = audioPlayerRef.current;
        player.onended = () => resolve();
        player.onerror = () => resolve();
        player.src = dataUrl;

        const playPromise = player.play();
        if (!waitForEnd) {
          playPromise?.catch(() => {});
          resolve();
          return;
        }
        playPromise?.catch(() => resolve());
      });
    },
    [],
  );

  // Ref for re-arming VAD listener without circular useCallback deps
  const startListeningUtteranceRef = useRef<() => void>(() => {});

  const rearmListeningIfActive = useCallback(
    (delayMs = 260) => {
      if (rearmTimerRef.current) {
        clearTimeout(rearmTimerRef.current);
      }
      if (!inConversationRef.current) {
        setStageSync("idle");
        return;
      }
      rearmTimerRef.current = setTimeout(() => {
        if (inConversationRef.current && streamRef.current) {
          startListeningUtteranceRef.current();
        } else {
          setStageSync("idle");
        }
      }, delayMs);
    },
    [setStageSync],
  );

  const speakAndUpdateTurn = useCallback(
    async (turnId: string, text: string) => {
      setGeneratingAudioTurnId(turnId);
      setStageSync("speaking_ai");

      try {
        const response = await fetch("/api/speak", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, speaker: voiceRef.current }),
        });

        if (!response.ok) {
          return;
        }

        const data = (await response.json()) as {
          audioBase64?: string;
          mimeType?: string;
        };

        if (!data.audioBase64 || !data.mimeType) return;

        const dataUrl = `data:${data.mimeType};base64,${data.audioBase64}`;
        updateTurn(turnId, { audioDataUrl: dataUrl });
        setGeneratingAudioTurnId(null);

        // Only play if user didn't interrupt/end conversation while TTS was synthesizing.
        if (stageRef.current === "speaking_ai") {
          await playDataUrl(dataUrl, true);
        }
      } catch {
        // TTS failure shouldn't block text reply or conversation flow.
      } finally {
        setGeneratingAudioTurnId(null);
      }
    },
    [playDataUrl, setStageSync, updateTurn],
  );

  const sendToAgent = useCallback(
    async (text: string, source: "voice" | "text") => {
      const cleaned = text.trim();
      if (!cleaned) {
        rearmListeningIfActive(150);
        return;
      }

      if (source === "text") {
        stopAudioPlayback();
        appendTurn({
          id: nextTurnId("u"),
          role: "user",
          text: cleaned,
          source: "text",
        });
      }

      setStageSync("thinking");

      try {
        const response = await fetch("/api/agent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "message",
            conversationId: getConversationId(),
            text: cleaned,
            inputSource: source,
          }),
        });

        const payload = (await response.json()) as {
          reply?: string;
          toolCalls?: ToolSummaryDTO[];
          pendingConfirmation?: PendingConfirmationDTO | null;
          dataChanged?: boolean;
          error?: string;
          messageKn?: string;
        };

        if (!response.ok) {
          appendTurn({
            id: nextTurnId("e"),
            role: "error",
            text: payload.messageKn || "ಸೂಚನೆಯನ್ನು ಪೂರ್ಣಗೊಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.",
            secondaryText: payload.error,
          });
          rearmListeningIfActive(450);
          return;
        }

        const reply = payload.reply ?? "";
        const assistantTurnId = nextTurnId("a");

        // Render assistant reply IMMEDIATELY for snappy conversational UX!
        appendTurn({
          id: assistantTurnId,
          role: "assistant",
          text: reply,
          tools: payload.toolCalls,
          pendingConfirmation: payload.pendingConfirmation ?? null,
        });

        if (payload.dataChanged) {
          onDataChanged();
        }

        if (autoSpeakRef.current && reply) {
          await speakAndUpdateTurn(assistantTurnId, reply);
        }

        rearmListeningIfActive(240);
      } catch {
        appendTurn({
          id: nextTurnId("e"),
          role: "error",
          text: "ನೆಟ್‌ವರ್ಕ್ ದೋಷ. ದಯವಿಟ್ಟು ಸರ್ವರ್ ಸಂಪರ್ಕ ಪರಿಶೀಲಿಸಿ.",
          secondaryText: "Failed to reach /api/agent.",
        });
        rearmListeningIfActive(600);
      }
    },
    [
      appendTurn,
      getConversationId,
      nextTurnId,
      onDataChanged,
      rearmListeningIfActive,
      setStageSync,
      speakAndUpdateTurn,
      stopAudioPlayback,
    ],
  );

  const processUtteranceBlob = useCallback(
    async (blob: Blob, rawMimeType: string) => {
      setStageSync("transcribing");

      try {
        const baseMimeType =
          rawMimeType.split(";")[0]?.trim().toLowerCase() || "audio/webm";
        const extension = baseMimeType.includes("mp4")
          ? "mp4"
          : baseMimeType.includes("ogg")
            ? "ogg"
            : "webm";
        const normalizedBlob = new Blob([blob], { type: baseMimeType });

        const formData = new FormData();
        formData.append("audio", normalizedBlob, `kannada-voice.${extension}`);
        formData.append("mode", "codemix");

        const response = await fetch("/api/transcribe", {
          method: "POST",
          body: formData,
        });

        const payload = (await response.json()) as {
          transcript?: string;
          error?: string;
          messageKn?: string;
          code?: string;
        };

        if (!response.ok || !payload.transcript) {
          // If it was just background noise (NO_SPEECH), silently keep listening!
          if (payload.code === "NO_SPEECH" && inConversationRef.current) {
            rearmListeningIfActive(150);
            return;
          }

          appendTurn({
            id: nextTurnId("e"),
            role: "error",
            text:
              payload.messageKn || "ಧ್ವನಿಯನ್ನು ಪಠ್ಯಕ್ಕೆ ಪರಿವರ್ತಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.",
            secondaryText: payload.error,
          });
          rearmListeningIfActive(500);
          return;
        }

        appendTurn({
          id: nextTurnId("u"),
          role: "user",
          text: payload.transcript,
          source: "voice",
        });

        await sendToAgent(payload.transcript, "voice");
      } catch {
        appendTurn({
          id: nextTurnId("e"),
          role: "error",
          text: "ಧ್ವನಿ ಅಪ್‌ಲೋಡ್ ಸಮಯದಲ್ಲಿ ದೋಷ ಸಂಭವಿಸಿದೆ.",
          secondaryText: "Failed to reach /api/transcribe.",
        });
        rearmListeningIfActive(600);
      }
    },
    [appendTurn, nextTurnId, rearmListeningIfActive, sendToAgent, setStageSync],
  );

  const stopVadAndFlush = useCallback((discard: boolean) => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    discardUtteranceRef.current = discard;
    speechActiveRef.current = false;
    setAudioLevel(0);

    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state === "recording") {
      try {
        recorder.stop();
      } catch {
        // Ignore if already stopped.
      }
    }
  }, []);

  const startListeningUtterance = useCallback(() => {
    const stream = streamRef.current;
    const analyser = analyserRef.current;
    if (!inConversationRef.current || !stream || !analyser) {
      setStageSync("idle");
      return;
    }

    stopAudioPlayback();

    const preferredMime = getPreferredMimeType();
    let recorder: MediaRecorder;
    try {
      recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
    } catch {
      recorder = new MediaRecorder(stream);
    }

    chunksRef.current = [];
    discardUtteranceRef.current = false;
    speechActiveRef.current = false;
    calibrationSamplesRef.current = [];
    calibrationStartRef.current = performance.now();
    speechStartRef.current = 0;
    lastVoiceRef.current = 0;

    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        chunksRef.current.push(event.data);
      }
    };

    recorder.onstop = () => {
      const shouldDiscard = discardUtteranceRef.current;
      const rawMimeType = recorder.mimeType || preferredMime || "audio/webm";
      const baseMimeType =
        rawMimeType.split(";")[0]?.trim().toLowerCase() || "audio/webm";
      const blob = new Blob(chunksRef.current, { type: baseMimeType });
      chunksRef.current = [];
      mediaRecorderRef.current = null;

      if (shouldDiscard || !inConversationRef.current || blob.size < 1200) {
        if (inConversationRef.current && !shouldDiscard) {
          rearmListeningIfActive(150);
        }
        return;
      }

      void processUtteranceBlob(blob, baseMimeType);
    };

    mediaRecorderRef.current = recorder;
    recorder.start(200);
    setStageSync("listening");

    const buffer = new Float32Array(analyser.fftSize);

    const tick = (now: number) => {
      if (!inConversationRef.current || !analyserRef.current) return;

      analyserRef.current.getFloatTimeDomainData(buffer);
      let sumSq = 0;
      for (let i = 0; i < buffer.length; i++) {
        sumSq += buffer[i] * buffer[i];
      }
      const rms = Math.sqrt(sumSq / buffer.length);

      // Update reactive orb level at ~20fps max to keep React light.
      if (now - lastLevelPaintRef.current > 50) {
        lastLevelPaintRef.current = now;
        const normalized = Math.min(1, Math.max(0, (rms - 0.008) * 10));
        setAudioLevel(normalized);
      }

      // Brief ambient noise floor calibration.
      if (now - calibrationStartRef.current < CALIBRATION_MS) {
        calibrationSamplesRef.current.push(rms);
        rafRef.current = requestAnimationFrame(tick);
        return;
      }

      if (calibrationSamplesRef.current.length > 0) {
        const sorted = [...calibrationSamplesRef.current].sort((a, b) => a - b);
        const median = sorted[Math.floor(sorted.length / 2)] ?? 0.012;
        noiseFloorRef.current = Math.min(Math.max(median, 0.008), 0.045);
        calibrationSamplesRef.current = [];
      }

      const speechThreshold = Math.max(noiseFloorRef.current * 2.6, 0.024);

      if (rms >= speechThreshold) {
        lastVoiceRef.current = now;
        if (!speechActiveRef.current) {
          speechActiveRef.current = true;
          speechStartRef.current = now;
          setStageSync("speaking_user");
        }
      }

      if (speechActiveRef.current) {
        const spokeMs = now - speechStartRef.current;
        const silenceMs = now - lastVoiceRef.current;

        if (spokeMs >= MAX_UTTERANCE_MS) {
          stopVadAndFlush(false);
          return;
        }

        if (silenceMs >= SILENCE_MS) {
          if (spokeMs >= MIN_SPEECH_MS) {
            stopVadAndFlush(false);
          } else {
            // Very brief click/cough — ignore and restart clean buffer.
            stopVadAndFlush(true);
            rearmListeningIfActive(120);
          }
          return;
        }
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [
    processUtteranceBlob,
    rearmListeningIfActive,
    setStageSync,
    stopAudioPlayback,
    stopVadAndFlush,
  ]);

  useEffect(() => {
    startListeningUtteranceRef.current = startListeningUtterance;
  }, [startListeningUtterance]);

  const startConversation = async () => {
    if (inConversationRef.current) return;

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      appendTurn({
        id: nextTurnId("e"),
        role: "error",
        text: "ಈ ಬ್ರೌಸರ್ ಮೈಕ್ರೋಫೋನ್ ಧ್ವನಿ ಮುದ್ರಣವನ್ನು ಬೆಂಬಲಿಸುವುದಿಲ್ಲ.",
        secondaryText: "MediaDevices API unavailable.",
      });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      const audioCtx = new AudioContext();
      if (audioCtx.state === "suspended") {
        await audioCtx.resume();
      }
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.25;
      source.connect(analyser);

      audioCtxRef.current = audioCtx;
      analyserRef.current = analyser;
      inConversationRef.current = true;
      setInConversation(true);

      startListeningUtterance();
    } catch {
      appendTurn({
        id: nextTurnId("e"),
        role: "error",
        text: "ಮೈಕ್ರೋಫೋನ್ ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ. ದಯವಿಟ್ಟು ಬ್ರೌಸರ್ ಅನುಮತಿಯನ್ನು ನೀಡಿ.",
        secondaryText: "Microphone permission denied or unavailable.",
      });
    }
  };

  const handleOrbClick = () => {
    if (!inConversation) {
      void startConversation();
      return;
    }

    // While AI is speaking: instant barge-in! Stop TTS and immediately listen.
    if (stage === "speaking_ai") {
      stopAudioPlayback();
      rearmListeningIfActive(120);
      return;
    }

    // While user is mid-sentence: send right away if impatient!
    if (stage === "speaking_user") {
      stopVadAndFlush(false);
      return;
    }

    // Otherwise end hands-free conversation cleanly.
    endConversation();
  };

  const resolveConfirmation = async (
    confirmationId: string,
    decision: "confirm" | "cancel",
  ) => {
    stopAudioPlayback();
    if (inConversationRef.current) {
      stopVadAndFlush(true);
    }
    setStageSync("thinking");

    try {
      const response = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "confirmation",
          confirmationId,
          decision,
        }),
      });

      const payload = (await response.json()) as {
        reply?: string;
        toolCalls?: ToolSummaryDTO[];
        dataChanged?: boolean;
        error?: string;
        messageKn?: string;
      };

      setTurns((prev) =>
        prev.map((turn) =>
          turn.pendingConfirmation?.id === confirmationId
            ? { ...turn, pendingConfirmation: null }
            : turn,
        ),
      );

      if (!response.ok) {
        appendTurn({
          id: nextTurnId("e"),
          role: "error",
          text: payload.messageKn || "ದೃಢೀಕರಣ ವಿಫಲವಾಗಿದೆ.",
          secondaryText: payload.error,
        });
        rearmListeningIfActive(400);
        return;
      }

      const reply = payload.reply ?? "";
      const assistantTurnId = nextTurnId("a");
      appendTurn({
        id: assistantTurnId,
        role: "assistant",
        text: reply,
        source: "confirmation",
        tools: payload.toolCalls,
      });

      if (payload.dataChanged) {
        onDataChanged();
      }

      if (autoSpeakRef.current && reply) {
        await speakAndUpdateTurn(assistantTurnId, reply);
      }
      rearmListeningIfActive(240);
    } catch {
      appendTurn({
        id: nextTurnId("e"),
        role: "error",
        text: "ದೃಢೀಕರಣದ ಸಮಯದಲ್ಲಿ ನೆಟ್‌ವರ್ಕ್ ದೋಷ ಸಂಭವಿಸಿದೆ.",
      });
      rearmListeningIfActive(450);
    }
  };

  const handleTextSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!textInput.trim() || stage === "thinking" || stage === "transcribing") {
      return;
    }
    const value = textInput;
    setTextInput("");
    if (inConversationRef.current) {
      stopVadAndFlush(true);
    }
    await sendToAgent(value, "text");
  };

  const handleNewConversation = () => {
    stopAudioPlayback();
    conversationIdRef.current = null;
    setTurns([]);
    if (inConversationRef.current) {
      stopVadAndFlush(true);
      rearmListeningIfActive(180);
    }
  };

  const meta = STAGE_META[stage];
  const isBusy = stage === "transcribing" || stage === "thinking";
  const orbScale =
    stage === "speaking_user"
      ? 1 + audioLevel * 0.24
      : stage === "listening"
        ? 1 + audioLevel * 0.09
        : 1;

  const orbBg =
    stage === "speaking_user"
      ? "from-orange-500 to-red-600 shadow-orange-500/30"
      : stage === "listening"
        ? "from-teal-500 to-emerald-600 shadow-teal-500/25"
        : stage === "speaking_ai"
          ? "from-slate-800 to-slate-950 shadow-slate-900/25"
          : isBusy
            ? "from-amber-500 to-orange-600 shadow-amber-500/25"
            : "from-accent to-orange-700 shadow-accent/25";

  return (
    <section className="bg-surface/95 backdrop-blur-sm border border-border-subtle rounded-[28px] p-5 sm:p-6 flex flex-col gap-5 shadow-[0_10px_30px_-20px_rgba(20,21,26,0.18)]">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-2xl bg-accent-soft text-accent flex items-center justify-center">
            <Sparkles className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="text-base font-semibold tracking-tight text-ink">
              ಧ್ವನಿ ಸಂಭಾಷಣೆ
            </h2>
            <p className="text-[11px] text-ink-muted">
              Saaras v4 · Sarvam 105B · Bulbul v4 Flash
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <select
            aria-label="ಕನ್ನಡ ಧ್ವನಿ ಆಯ್ಕೆ"
            value={voice}
            onChange={(e) => setVoice(e.target.value as KannadaVoiceOption)}
            className="text-xs bg-surface-muted border border-border-subtle rounded-xl px-2.5 py-1.5 text-ink focus:outline-none focus:ring-2 focus:ring-accent/25"
          >
            <option value="chaitra_kn_conversation">ಚೈತ್ರಾ</option>
            <option value="chetan_kn_conversation">ಚೇತನ್</option>
          </select>

          <button
            type="button"
            onClick={() => setAutoSpeak((v) => !v)}
            title={autoSpeak ? "ಧ್ವನಿ ಉತ್ತರ ಆನ್" : "ಧ್ವನಿ ಉತ್ತರ ಆಫ್"}
            className={`inline-flex items-center justify-center h-8 w-8 rounded-xl border transition ${
              autoSpeak
                ? "border-accent/25 bg-accent-soft text-accent"
                : "border-border-subtle bg-surface-muted text-ink-muted"
            }`}
          >
            {autoSpeak ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" />
            )}
          </button>

          {turns.length > 0 && (
            <button
              type="button"
              onClick={handleNewConversation}
              title="ಹೊಸ ಸಂಭಾಷಣೆ"
              className="inline-flex items-center justify-center h-8 w-8 rounded-xl border border-border-subtle bg-surface-muted text-ink-muted hover:text-ink transition"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Live Conversation Voice Orb Stage */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-b from-surface-muted/85 via-canvas to-surface-muted/55 border border-border-subtle/80 px-5 py-7 flex flex-col items-center text-center">
        {/* Status badge */}
        <span
          className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1 rounded-full border transition ${meta.pillCls}`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              stage === "listening"
                ? "bg-live animate-pulse"
                : stage === "speaking_user"
                  ? "bg-accent animate-pulse"
                  : stage === "speaking_ai"
                    ? "bg-emerald-400 animate-pulse"
                    : isBusy
                      ? "bg-warn animate-pulse"
                      : "bg-ink-muted/50"
            }`}
          />
          {meta.label}
        </span>

        {/* Reactive Voice Orb */}
        <div className="relative my-6 flex items-center justify-center h-28 w-28">
          {(stage === "listening" || stage === "speaking_user" || stage === "speaking_ai") && (
            <>
              <span
                className={`absolute h-24 w-24 rounded-full animate-pulse-ring ${
                  stage === "speaking_user"
                    ? "bg-accent/30"
                    : stage === "speaking_ai"
                      ? "bg-brand/20"
                      : "bg-live/25"
                }`}
              />
              <span
                style={{ animationDelay: "0.7s" }}
                className={`absolute h-24 w-24 rounded-full animate-pulse-ring ${
                  stage === "speaking_user"
                    ? "bg-accent/20"
                    : stage === "speaking_ai"
                      ? "bg-brand/15"
                      : "bg-live/15"
                }`}
              />
            </>
          )}

          <button
            type="button"
            onClick={handleOrbClick}
            disabled={isBusy}
            style={{ transform: `scale(${orbScale})` }}
            aria-label={
              !inConversation
                ? "ಸಂಭಾಷಣೆ ಪ್ರಾರಂಭಿಸಿ"
                : stage === "speaking_ai"
                  ? "ನಿಲ್ಲಿಸಿ ಮಾತನಾಡಿ"
                  : "ಸಂಭಾಷಣೆ ನಿಲ್ಲಿಸಿ"
            }
            className={`relative z-10 h-22 w-22 rounded-full bg-gradient-to-br ${orbBg} text-white shadow-lg flex items-center justify-center transition-transform duration-100 ease-out active:scale-95 disabled:opacity-75 disabled:cursor-wait ${
              stage === "idle" ? "animate-orb-breathe" : ""
            }`}
          >
            {isBusy ? (
              <Loader2 className="h-8 w-8 animate-spin" />
            ) : stage === "speaking_ai" ? (
              <Volume2 className="h-8 w-8" />
            ) : stage === "listening" || stage === "speaking_user" ? (
              <WaveformBars active level={audioLevel} />
            ) : (
              <Mic className="h-8 w-8" />
            )}
          </button>
        </div>

        <p className="text-xs text-ink-muted max-w-sm leading-relaxed">
          {meta.hint}
        </p>

        {/* Primary Conversation Actions */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {!inConversation ? (
            <button
              type="button"
              onClick={() => void startConversation()}
              disabled={isBusy}
              className="inline-flex items-center gap-2 rounded-full bg-brand text-white px-5 py-2 text-xs font-semibold shadow-sm hover:bg-slate-800 transition active:scale-[0.98] disabled:opacity-50"
            >
              <Mic className="h-3.5 w-3.5" />
              <span>ಸಂಭಾಷಣೆ ಪ್ರಾರಂಭಿಸಿ</span>
            </button>
          ) : (
            <>
              {stage === "speaking_ai" && (
                <button
                  type="button"
                  onClick={() => {
                    stopAudioPlayback();
                    rearmListeningIfActive(120);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-accent text-white px-4 py-2 text-xs font-semibold hover:bg-accent-hover transition"
                >
                  <Mic className="h-3.5 w-3.5" />
                  <span>ನಿಲ್ಲಿಸಿ ಮಾತನಾಡಿ</span>
                </button>
              )}
              {stage === "speaking_user" && (
                <button
                  type="button"
                  onClick={() => stopVadAndFlush(false)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-accent text-white px-4 py-2 text-xs font-semibold hover:bg-accent-hover transition"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>ಈಗಲೇ ಕಳುಹಿಸಿ</span>
                </button>
              )}
              <button
                type="button"
                onClick={endConversation}
                className="inline-flex items-center gap-1.5 rounded-full border border-danger/30 bg-danger-soft text-danger px-4 py-2 text-xs font-semibold hover:bg-red-100 transition"
              >
                <PhoneOff className="h-3.5 w-3.5" />
                <span>ಸಂಭಾಷಣೆ ಮುಗಿಸಿ</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Conversation Transcript */}
      <div className="min-h-[160px] max-h-[290px] overflow-y-auto slim-scroll flex flex-col gap-3 pr-1">
        {turns.length === 0 ? (
          <div className="flex flex-col gap-3 py-3">
            <p className="text-xs font-medium text-ink-muted text-center">
              ಇವುಗಳನ್ನು ಪ್ರಯತ್ನಿಸಿ:
            </p>
            <div className="flex flex-wrap justify-center gap-1.5">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={isBusy}
                  onClick={() => void sendToAgent(prompt, "text")}
                  className="text-xs rounded-full border border-border-subtle bg-canvas px-3 py-1.5 text-ink-muted hover:text-ink hover:border-accent/40 hover:bg-accent-soft/50 transition disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          turns.map((turn) => {
            if (turn.role === "error") {
              return (
                <div
                  key={turn.id}
                  className="rounded-2xl border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-xs text-danger flex gap-2 items-start"
                >
                  <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                  <div>
                    <p className="font-medium">{turn.text}</p>
                    {turn.secondaryText && (
                      <p className="opacity-75 mt-0.5">{turn.secondaryText}</p>
                    )}
                  </div>
                </div>
              );
            }

            if (turn.role === "user") {
              return (
                <div key={turn.id} className="flex justify-end gap-2 items-end">
                  <div className="max-w-[84%]">
                    <div className="rounded-2xl rounded-br-sm bg-brand text-white px-4 py-2.5 text-sm leading-relaxed shadow-xs">
                      {turn.text}
                    </div>
                    <p className="text-[10px] text-ink-muted mt-1 text-right">
                      {turn.source === "voice" ? "ಧ್ವನಿ" : "ಪಠ್ಯ"}
                    </p>
                  </div>
                  <div className="h-6 w-6 rounded-full bg-surface-muted border border-border-subtle flex items-center justify-center shrink-0 mb-5">
                    <User className="h-3.5 w-3.5 text-ink-muted" />
                  </div>
                </div>
              );
            }

            const isSynthesizing = generatingAudioTurnId === turn.id;
            return (
              <div key={turn.id} className="flex justify-start gap-2 items-end">
                <div className="h-6 w-6 rounded-full bg-accent-soft text-accent flex items-center justify-center shrink-0 mb-5">
                  <Sparkles className="h-3.5 w-3.5" />
                </div>
                <div className="max-w-[88%] flex flex-col gap-1.5">
                  <div className="rounded-2xl rounded-bl-sm bg-surface-muted/85 border border-border-subtle px-4 py-2.5 text-sm text-ink leading-relaxed">
                    <p className="whitespace-pre-line">{turn.text}</p>

                    {turn.tools && turn.tools.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {turn.tools.map((tool, index) => (
                          <span
                            key={`${tool.toolName}-${index}`}
                            className={`inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full ${
                              tool.status === "completed"
                                ? "bg-ok-soft text-ok"
                                : tool.status === "needs_confirmation"
                                  ? "bg-warn-soft text-warn"
                                  : "bg-danger-soft text-danger"
                            }`}
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            {TOOL_LABELS[tool.toolName] ?? tool.toolName}
                          </span>
                        ))}
                      </div>
                    )}

                    {turn.pendingConfirmation && (
                      <div className="mt-3 rounded-xl border border-warn/30 bg-warn-soft p-3 flex flex-col gap-2">
                        <p className="text-xs font-medium text-warn">
                          ದೃಢೀಕರಣ ಅಗತ್ಯವಿದೆ: {turn.pendingConfirmation.summaryKn}
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void resolveConfirmation(
                                turn.pendingConfirmation!.id,
                                "confirm",
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-danger px-3 py-1.5 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            ಹೌದು, ಅಳಿಸಿ
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void resolveConfirmation(
                                turn.pendingConfirmation!.id,
                                "cancel",
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-border-subtle bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted disabled:opacity-50"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            ರದ್ದುಗೊಳಿಸಿ
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 px-1">
                    {isSynthesizing ? (
                      <span className="inline-flex items-center gap-1 text-[10px] text-ink-muted">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        ಧ್ವನಿ ಸಿದ್ಧವಾಗುತ್ತಿದೆ…
                      </span>
                    ) : turn.audioDataUrl ? (
                      <button
                        type="button"
                        onClick={() => void playDataUrl(turn.audioDataUrl!, false)}
                        className="inline-flex items-center gap-1 text-[11px] text-accent hover:text-accent-hover font-medium"
                      >
                        <Volume2 className="h-3 w-3" />
                        ಮತ್ತೆ ಕೇಳಿ
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={scrollEndRef} />
      </div>

      {/* Text input fallback */}
      <form onSubmit={handleTextSubmit} className="flex items-center gap-2 pt-1 border-t border-border-subtle/70">
        <input
          type="text"
          value={textInput}
          onChange={(e) => setTextInput(e.target.value)}
          disabled={isBusy}
          placeholder="ಅಥವಾ ಕನ್ನಡದಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ…"
          className="flex-1 rounded-2xl border border-border-subtle bg-canvas px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted/70 focus:outline-none focus:ring-2 focus:ring-accent/25 focus:border-accent/40 disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={!textInput.trim() || isBusy}
          aria-label="ಕಳುಹಿಸಿ"
          className="inline-flex items-center justify-center rounded-2xl bg-brand text-white h-10 w-10 shrink-0 hover:bg-slate-800 transition disabled:opacity-40"
        >
          {isBusy ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
        </button>
      </form>
      {!inConversation && stage === "idle" && (
        <p className="text-[10px] text-ink-muted/75 text-center -mt-3 flex items-center justify-center gap-1">
          <MicOff className="h-3 w-3" />
          ಮೈಕ್ ಆಫ್ ಆಗಿದೆ — ಮಾತನಾಡಲು ಒಮ್ಮೆ ಪ್ರಾರಂಭಿಸಿ ಸಾಕು
        </p>
      )}
    </section>
  );
}

function WaveformBars({ active, level }: { active: boolean; level: number }) {
  const weights = [0.55, 0.9, 1, 0.85, 0.5];
  return (
    <div className="flex items-center justify-center gap-1 h-8" aria-hidden="true">
      {weights.map((weight, i) => {
        const dynamicHeight = active
          ? Math.max(22, Math.min(100, (0.28 + level * 0.95) * weight * 100))
          : 26;
        return (
          <span
            key={i}
            style={{
              height: `${dynamicHeight}%`,
              animationDelay: `${i * 0.12}s`,
            }}
            className="w-1.5 rounded-full bg-white transition-all duration-75 animate-eq-bar"
          />
        );
      })}
    </div>
  );
}
