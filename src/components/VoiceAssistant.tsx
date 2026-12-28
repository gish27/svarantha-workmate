"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Mic,
  Send,
  Square,
  Volume2,
  VolumeX,
  XCircle,
} from "lucide-react";
import type { ChatTurn, PendingConfirmationDTO, ToolSummaryDTO } from "@/components/types";

type PipelineStage =
  | "idle"
  | "recording"
  | "transcribing"
  | "thinking"
  | "speaking";

type KannadaVoiceOption = "chaitra_kn_conversation" | "chetan_kn_conversation";

const STAGE_LABELS: Record<PipelineStage, string> = {
  idle: "ಮಾತನಾಡಲು ಮೈಕ್ ಒತ್ತಿ",
  recording: "ಆಲಿಸಲಾಗುತ್ತಿದೆ… ನಿಲ್ಲಿಸಲು ಮತ್ತೆ ಒತ್ತಿ",
  transcribing: "ಕನ್ನಡ ಧ್ವನಿಯನ್ನು ಪಠ್ಯಕ್ಕೆ ಪರಿವರ್ತಿಸಲಾಗುತ್ತಿದೆ (Saaras v4)…",
  thinking: "ಸೂಚನೆಯನ್ನು ಅರ್ಥಮಾಡಿಕೊಂಡು ಕಾರ್ಯಗತಗೊಳಿಸಲಾಗುತ್ತಿದೆ (Sarvam 105B)…",
  speaking: "ಕನ್ನಡ ಉತ್ತರ ಸಿದ್ಧಪಡಿಸಲಾಗುತ್ತಿದೆ (Bulbul v4 Flash)…",
};

const QUICK_PROMPTS = [
  "ನಾಳೆ ಬೆಳಗ್ಗೆ 9 ಗಂಟೆಗೆ ಟೀಮ್ ಮೀಟಿಂಗ್ ಜ್ಞಾಪನೆ ಇಡಿ",
  "ಇಂದಿನ ನನ್ನ ಎಲ್ಲಾ ಕಾರ್ಯಗಳನ್ನು ತೋರಿಸಿ",
  "ಪ್ರಾಜೆಕ್ಟ್ ರಿಪೋರ್ಟ್ ಸಿದ್ಧಪಡಿಸುವ ಹೊಸ ಕಾರ್ಯ ಸೇರಿಸಿ",
  "ನನ್ನ ಎಲ್ಲಾ ಜ್ಞಾಪನೆಗಳನ್ನು ತೋರಿಸಿ",
];

const TOOL_LABELS: Record<string, string> = {
  create_task: "ಕಾರ್ಯ ಸೇರಿಸಲಾಯಿತು",
  list_tasks: "ಕಾರ್ಯಗಳನ್ನು ಪಟ್ಟಿ ಮಾಡಲಾಯಿತು",
  update_task: "ಕಾರ್ಯ ನವೀಕರಿಸಲಾಯಿತು",
  delete_task: "ಕಾರ್ಯ ಅಳಿಸುವಿಕೆ",
  create_reminder: "ಜ್ಞಾಪನೆ ಇಡಲಾಯಿತು",
  list_reminders: "ಜ್ಞಾಪನೆಗಳನ್ನು ಪಟ್ಟಿ ಮಾಡಲಾಯಿತು",
  update_reminder: "ಜ್ಞಾಪನೆ ನವೀಕರಿಸಲಾಯಿತು",
  delete_reminder: "ಜ್ಞಾಪನೆ ಅಳಿಸುವಿಕೆ",
  get_current_time: "IST ಸಮಯ ಪರಿಶೀಲಿಸಲಾಯಿತು",
};

interface VoiceAssistantProps {
  onDataChanged: () => void;
}

export function VoiceAssistant({ onDataChanged }: VoiceAssistantProps) {
  const [stage, setStage] = useState<PipelineStage>("idle");
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [textInput, setTextInput] = useState("");
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [voice, setVoice] = useState<KannadaVoiceOption>("chaitra_kn_conversation");
  const [recordSeconds, setRecordSeconds] = useState(0);
  const conversationIdRef = useRef<string | null>(null);

  const getConversationId = (): string => {
    if (!conversationIdRef.current) {
      conversationIdRef.current = `conv-${crypto.randomUUID()}`;
    }
    return conversationIdRef.current;
  };

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const turnSeqRef = useRef(0);

  const nextTurnId = (prefix: string): string => {
    turnSeqRef.current += 1;
    return `${prefix}-${turnSeqRef.current}`;
  };

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [turns, stage]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const appendTurn = (turn: ChatTurn) => {
    setTurns((prev) => [...prev, turn]);
  };

  const playDataUrl = async (dataUrl: string) => {
    try {
      if (!audioPlayerRef.current) {
        audioPlayerRef.current = new Audio();
      }
      audioPlayerRef.current.src = dataUrl;
      await audioPlayerRef.current.play();
    } catch {
      // Browser autoplay restriction; user can click replay manually.
    }
  };

  const requestSpeech = async (text: string): Promise<string | undefined> => {
    setStage("speaking");
    try {
      const response = await fetch("/api/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, speaker: voice }),
      });

      if (!response.ok) {
        return undefined;
      }

      const data = (await response.json()) as {
        audioBase64?: string;
        mimeType?: string;
      };
      if (!data.audioBase64 || !data.mimeType) return undefined;

      const dataUrl = `data:${data.mimeType};base64,${data.audioBase64}`;
      await playDataUrl(dataUrl);
      return dataUrl;
    } catch {
      return undefined;
    }
  };

  const sendToAgent = async (
    text: string,
    source: "voice" | "text",
  ) => {
    const cleaned = text.trim();
    if (!cleaned) return;

    if (source === "text") {
      appendTurn({
        id: nextTurnId("u"),
        role: "user",
        text: cleaned,
        source: "text",
      });
    }

    setStage("thinking");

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
        setStage("idle");
        return;
      }

      const reply = payload.reply ?? "";
      let audioDataUrl: string | undefined;

      if (autoSpeak && reply) {
        audioDataUrl = await requestSpeech(reply);
      }

      appendTurn({
        id: nextTurnId("a"),
        role: "assistant",
        text: reply,
        tools: payload.toolCalls,
        pendingConfirmation: payload.pendingConfirmation ?? null,
        audioDataUrl,
      });

      if (payload.dataChanged) {
        onDataChanged();
      }
    } catch {
      appendTurn({
        id: nextTurnId("e"),
        role: "error",
        text: "ನೆಟ್‌ವರ್ಕ್ ದೋಷ. ದಯವಿಟ್ಟು ಸರ್ವರ್ ಸಂಪರ್ಕ ಪರಿಶೀಲಿಸಿ.",
        secondaryText: "Failed to reach /api/agent.",
      });
    } finally {
      setStage("idle");
    }
  };

  const resolveConfirmation = async (
    confirmationId: string,
    decision: "confirm" | "cancel",
  ) => {
    setStage("thinking");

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
        return;
      }

      const reply = payload.reply ?? "";
      let audioDataUrl: string | undefined;
      if (autoSpeak && reply) {
        audioDataUrl = await requestSpeech(reply);
      }

      appendTurn({
        id: nextTurnId("a"),
        role: "assistant",
        text: reply,
        source: "confirmation",
        tools: payload.toolCalls,
        audioDataUrl,
      });

      if (payload.dataChanged) {
        onDataChanged();
      }
    } catch {
      appendTurn({
        id: nextTurnId("e"),
        role: "error",
        text: "ದೃಢೀಕರಣದ ಸಮಯದಲ್ಲಿ ನೆಟ್‌ವರ್ಕ್ ದೋಷ ಸಂಭವಿಸಿದೆ.",
      });
    } finally {
      setStage("idle");
    }
  };

  const processAudioBlob = async (blob: Blob, rawMimeType: string) => {
    setStage("transcribing");

    try {
      const baseMimeType = rawMimeType.split(";")[0]?.trim().toLowerCase() || "audio/webm";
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
      };

      if (!response.ok || !payload.transcript) {
        appendTurn({
          id: nextTurnId("e"),
          role: "error",
          text: payload.messageKn || "ಧ್ವನಿಯನ್ನು ಪಠ್ಯಕ್ಕೆ ಪರಿವರ್ತಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.",
          secondaryText: payload.error,
        });
        setStage("idle");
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
      setStage("idle");
    }
  };

  const startRecording = async () => {
    if (stage !== "idle") return;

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
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const preferredMime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/mp4")
          ? "audio/mp4"
          : "";

      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;

        const rawMimeType = recorder.mimeType || preferredMime || "audio/webm";
        const baseMimeType = rawMimeType.split(";")[0]?.trim().toLowerCase() || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: baseMimeType });
        setRecordSeconds(0);

        if (blob.size > 0) {
          void processAudioBlob(blob, baseMimeType);
        } else {
          setStage("idle");
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecordSeconds(0);
      setStage("recording");

      timerRef.current = setInterval(() => {
        setRecordSeconds((prev) => {
          if (prev >= 29) {
            recorder.stop();
            return 0;
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      appendTurn({
        id: nextTurnId("e"),
        role: "error",
        text: "ಮೈಕ್ರೋಫೋನ್ ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ. ದಯವಿಟ್ಟು ಬ್ರೌಸರ್ ಅನುಮತಿಯನ್ನು ನೀಡಿ.",
        secondaryText: "Microphone permission denied or unavailable.",
      });
    }
  };

  const stopRecording = () => {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state === "recording"
    ) {
      mediaRecorderRef.current.stop();
    }
  };

  const handleTextSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!textInput.trim() || stage !== "idle") return;
    const value = textInput;
    setTextInput("");
    await sendToAgent(value, "text");
  };

  const isBusy = stage === "transcribing" || stage === "thinking" || stage === "speaking";

  return (
    <section className="bg-surface border border-border-subtle rounded-3xl p-5 sm:p-6 flex flex-col gap-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
      {/* Header controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-ink">
            ಧ್ವನಿ ಸಹಾಯಕ
          </h2>
          <p className="text-xs text-ink-muted">
            Saaras v4 · Sarvam 105B · Bulbul v4 Flash
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="ಕನ್ನಡ ಧ್ವನಿ ಆಯ್ಕೆ"
            value={voice}
            onChange={(e) => setVoice(e.target.value as KannadaVoiceOption)}
            className="text-xs bg-surface-muted border border-border-subtle rounded-xl px-2.5 py-1.5 text-ink focus:outline-none focus:ring-2 focus:ring-accent/30"
          >
            <option value="chaitra_kn_conversation">ಚೈತ್ರಾ (ಸ್ತ್ರೀ ಧ್ವನಿ)</option>
            <option value="chetan_kn_conversation">ಚೇತನ್ (ಪುರುಷ ಧ್ವನಿ)</option>
          </select>

          <button
            type="button"
            onClick={() => setAutoSpeak((v) => !v)}
            title={autoSpeak ? "ಸ್ವಯಂ ಧ್ವನಿ ಉತ್ತರ ಆನ್" : "ಸ್ವಯಂ ಧ್ವನಿ ಉತ್ತರ ಆಫ್"}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition ${
              autoSpeak
                ? "border-accent/30 bg-accent-soft text-accent"
                : "border-border-subtle bg-surface-muted text-ink-muted"
            }`}
          >
            {autoSpeak ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            <span>{autoSpeak ? "ಧ್ವನಿ ಆನ್" : "ಧ್ವನಿ ಆಫ್"}</span>
          </button>
        </div>
      </div>

      {/* Central Voice Capture Button */}
      <div className="flex flex-col items-center justify-center py-6 px-4 rounded-2xl bg-surface-muted/65 border border-border-subtle/70">
        <div className="relative flex items-center justify-center">
          {stage === "recording" && (
            <span className="absolute h-20 w-20 rounded-full bg-accent/25 animate-pulse-ring" />
          )}
          <button
            type="button"
            onClick={stage === "recording" ? stopRecording : startRecording}
            disabled={isBusy}
            aria-label={stage === "recording" ? "ಧ್ವನಿ ಮುದ್ರಣ ನಿಲ್ಲಿಸಿ" : "ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡಿ"}
            className={`relative z-10 h-20 w-20 rounded-full flex items-center justify-center shadow-sm transition active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed ${
              stage === "recording"
                ? "bg-danger text-white hover:bg-red-800"
                : "bg-accent text-white hover:bg-accent-hover"
            }`}
          >
            {stage === "recording" ? (
              <Square className="h-7 w-7 fill-current" />
            ) : isBusy ? (
              <Loader2 className="h-7 w-7 animate-spin" />
            ) : (
              <Mic className="h-8 w-8" />
            )}
          </button>
        </div>

        <p className="mt-4 text-sm font-medium text-ink text-center">
          {STAGE_LABELS[stage]}
        </p>
        {stage === "recording" && (
          <p className="mt-1 text-xs font-mono text-danger">
            00:{String(recordSeconds).padStart(2, "0")} / 00:30
          </p>
        )}
      </div>

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={stage !== "idle"}
            onClick={() => void sendToAgent(prompt, "text")}
            className="text-xs rounded-full border border-border-subtle bg-surface px-3 py-1.5 text-ink-muted hover:text-ink hover:border-accent/40 hover:bg-accent-soft/50 transition disabled:opacity-50"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Conversation feed */}
      <div className="min-h-[180px] max-h-[340px] overflow-y-auto flex flex-col gap-3 pr-1">
        {turns.length === 0 ? (
          <div className="flex-1 flex items-center justify-center text-center py-8 px-4 text-sm text-ink-muted border border-dashed border-border-subtle rounded-2xl">
            ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡಿ ಅಥವಾ ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಿ — ನಿಮ್ಮ ಕಾರ್ಯಗಳು ಮತ್ತು ಜ್ಞಾಪನೆಗಳನ್ನು ನೇರವಾಗಿ ನಿರ್ವಹಿಸಿ.
          </div>
        ) : (
          turns.map((turn) => {
            if (turn.role === "error") {
              return (
                <div
                  key={turn.id}
                  className="rounded-2xl border border-danger/25 bg-danger-soft px-4 py-3 text-sm text-danger flex gap-2.5 items-start"
                >
                  <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                  <div>
                    <p className="font-medium">{turn.text}</p>
                    {turn.secondaryText && (
                      <p className="text-xs text-danger/80 mt-0.5">{turn.secondaryText}</p>
                    )}
                  </div>
                </div>
              );
            }

            if (turn.role === "user") {
              return (
                <div key={turn.id} className="self-end max-w-[88%]">
                  <div className="rounded-2xl rounded-br-sm bg-brand text-white px-4 py-2.5 text-sm leading-relaxed">
                    {turn.text}
                  </div>
                  <p className="text-[11px] text-ink-muted mt-1 text-right">
                    {turn.source === "voice" ? "ಧ್ವನಿ ಸೂಚನೆ" : "ಪಠ್ಯ ಸೂಚನೆ"}
                  </p>
                </div>
              );
            }

            return (
              <div key={turn.id} className="self-start max-w-[92%] flex flex-col gap-2">
                <div className="rounded-2xl rounded-bl-sm bg-surface-muted border border-border-subtle px-4 py-3 text-sm text-ink leading-relaxed">
                  <p>{turn.text}</p>

                  {turn.tools && turn.tools.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2.5">
                      {turn.tools.map((tool, index) => (
                        <span
                          key={`${tool.toolName}-${index}`}
                          className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full ${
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
                    <div className="mt-3 rounded-xl border border-warn/30 bg-warn-soft p-3 flex flex-col gap-2.5">
                      <p className="text-xs font-medium text-warn">
                        ದೃಢೀಕರಣ ಅಗತ್ಯವಿದೆ: {turn.pendingConfirmation.summaryKn}
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={stage !== "idle"}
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
                          disabled={stage !== "idle"}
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

                {turn.audioDataUrl && (
                  <button
                    type="button"
                    onClick={() => void playDataUrl(turn.audioDataUrl!)}
                    className="self-start inline-flex items-center gap-1 text-[11px] text-accent hover:text-accent-hover font-medium"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    ಮತ್ತೆ ಕೇಳಿ
                  </button>
                )}
              </div>
            );
          })
        )}
        <div ref={scrollEndRef} />
      </div>

      {/* Text input fallback */}
      <form onSubmit={handleTextSubmit} className="flex items-center gap-2">
        <input
          type="text"
          value={textInput}
          onChange={(e) => setTextInput(e.target.value)}
          disabled={stage !== "idle"}
          placeholder="ಕನ್ನಡದಲ್ಲಿ ಸೂಚನೆ ಟೈಪ್ ಮಾಡಿ… (ಉದಾ: ನಾಳೆ 10 ಗಂಟೆಗೆ ಮೀಟಿಂಗ್ ಜ್ಞಾಪನೆ ಇಡಿ)"
          className="flex-1 rounded-2xl border border-border-subtle bg-canvas px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted/75 focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent/50 disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={!textInput.trim() || stage !== "idle"}
          aria-label="ಕಳುಹಿಸಿ"
          className="inline-flex items-center justify-center rounded-2xl bg-brand text-white h-10 w-10 shrink-0 hover:bg-slate-800 transition disabled:opacity-40"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </section>
  );
}
