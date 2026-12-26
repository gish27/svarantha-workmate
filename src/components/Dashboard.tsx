"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Bell,
  Check,
  CheckCircle2,
  Circle,
  History,
  ListTodo,
  RefreshCw,
  Trash2,
} from "lucide-react";
import type {
  ExecutionDTO,
  ReminderDTO,
  TaskDTO,
} from "@/components/types";

type ActiveTab = "tasks" | "reminders" | "history";

interface DashboardProps {
  refreshNonce: number;
}

const PRIORITY_BADGE: Record<TaskDTO["priority"], { label: string; cls: string }> = {
  HIGH: { label: "ತುರ್ತು", cls: "bg-danger-soft text-danger" },
  MEDIUM: { label: "ಮಧ್ಯಮ", cls: "bg-warn-soft text-warn" },
  LOW: { label: "ಕಡಿಮೆ", cls: "bg-surface-muted text-ink-muted" },
};

const EXEC_STATUS_LABEL: Record<ExecutionDTO["status"], { label: string; cls: string }> = {
  COMPLETED: { label: "ಪೂರ್ಣ", cls: "bg-ok-soft text-ok" },
  NEEDS_CONFIRMATION: { label: "ದೃಢೀಕರಣ", cls: "bg-warn-soft text-warn" },
  CANCELLED: { label: "ರದ್ದು", cls: "bg-surface-muted text-ink-muted" },
  FAILED: { label: "ವಿಫಲ", cls: "bg-danger-soft text-danger" },
};

export function Dashboard({ refreshNonce }: DashboardProps) {
  const [tab, setTab] = useState<ActiveTab>("tasks");
  const [tasks, setTasks] = useState<TaskDTO[]>([]);
  const [reminders, setReminders] = useState<ReminderDTO[]>([]);
  const [executions, setExecutions] = useState<ExecutionDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<{ kn: string; en?: string } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const fetchDashboardData = useCallback(async () => {
    const [tasksRes, remindersRes, historyRes] = await Promise.all([
      fetch("/api/tasks"),
      fetch("/api/reminders"),
      fetch("/api/history"),
    ]);

    if (!tasksRes.ok) {
      const err = (await tasksRes.json()) as { messageKn?: string; error?: string };
      return {
        error: {
          kn: err.messageKn || "ಡೇಟಾ ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.",
          en: err.error,
        },
        tasks: [] as TaskDTO[],
        reminders: [] as ReminderDTO[],
        executions: [] as ExecutionDTO[],
      };
    }

    const tasksData = (await tasksRes.json()) as { tasks: TaskDTO[] };
    const remindersData = remindersRes.ok
      ? ((await remindersRes.json()) as { reminders: ReminderDTO[] })
      : { reminders: [] };
    const historyData = historyRes.ok
      ? ((await historyRes.json()) as { executions: ExecutionDTO[] })
      : { executions: [] };

    return {
      error: null,
      tasks: tasksData.tasks,
      reminders: remindersData.reminders,
      executions: historyData.executions,
    };
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const result = await fetchDashboardData();
      setErrorMsg(result.error);
      setTasks(result.tasks);
      setReminders(result.reminders);
      setExecutions(result.executions);
    } catch {
      setErrorMsg({
        kn: "ಸರ್ವರ್‌ನಿಂದ ಡೇಟಾ ಪಡೆಯಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.",
        en: "Network error loading dashboard data.",
      });
    } finally {
      setLoading(false);
    }
  }, [fetchDashboardData]);

  useEffect(() => {
    let active = true;
    fetchDashboardData()
      .then((result) => {
        if (!active) return;
        setErrorMsg(result.error);
        setTasks(result.tasks);
        setReminders(result.reminders);
        setExecutions(result.executions);
      })
      .catch(() => {
        if (!active) return;
        setErrorMsg({
          kn: "ಸರ್ವರ್‌ನಿಂದ ಡೇಟಾ ಪಡೆಯಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.",
          en: "Network error loading dashboard data.",
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchDashboardData, refreshNonce]);

  const toggleTaskComplete = async (task: TaskDTO) => {
    const nextStatus = task.status === "COMPLETED" ? "TODO" : "COMPLETED";
    const res = await fetch(`/api/tasks/${task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      await loadAll();
    }
  };

  const handleDeleteTask = async (id: string) => {
    const res = await fetch(`/api/tasks/${id}`, { method: "DELETE" });
    setConfirmDeleteId(null);
    if (res.ok) {
      await loadAll();
    }
  };

  const toggleReminderComplete = async (reminder: ReminderDTO) => {
    const nextStatus = reminder.status === "COMPLETED" ? "SCHEDULED" : "COMPLETED";
    const res = await fetch(`/api/reminders/${reminder.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      await loadAll();
    }
  };

  const handleDeleteReminder = async (id: string) => {
    const res = await fetch(`/api/reminders/${id}`, { method: "DELETE" });
    setConfirmDeleteId(null);
    if (res.ok) {
      await loadAll();
    }
  };

  const pendingTaskCount = tasks.filter((t) => t.status !== "COMPLETED").length;
  const scheduledReminderCount = reminders.filter((r) => r.status === "SCHEDULED").length;

  return (
    <section className="bg-surface border border-border-subtle rounded-3xl p-5 sm:p-6 flex flex-col gap-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
      {/* Header + Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-2xl bg-surface-muted border border-border-subtle/80">
          <button
            type="button"
            onClick={() => setTab("tasks")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
              tab === "tasks"
                ? "bg-surface text-ink shadow-xs"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            <ListTodo className="h-3.5 w-3.5" />
            <span>ಕಾರ್ಯಗಳು</span>
            <span className="text-[11px] opacity-70">({pendingTaskCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setTab("reminders")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
              tab === "reminders"
                ? "bg-surface text-ink shadow-xs"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            <Bell className="h-3.5 w-3.5" />
            <span>ಜ್ಞಾಪನೆಗಳು</span>
            <span className="text-[11px] opacity-70">({scheduledReminderCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setTab("history")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
              tab === "history"
                ? "bg-surface text-ink shadow-xs"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            <History className="h-3.5 w-3.5" />
            <span>ಇತಿಹಾಸ</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => void loadAll()}
          disabled={loading}
          aria-label="ಮರುಲೋಡ್ ಮಾಡಿ"
          className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle px-2.5 py-1.5 text-xs text-ink-muted hover:text-ink hover:bg-surface-muted transition disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>ನವೀಕರಿಸಿ</span>
        </button>
      </div>

      {/* Error banner */}
      {errorMsg && (
        <div className="rounded-2xl border border-warn/25 bg-warn-soft px-4 py-3 text-sm text-warn flex gap-2.5 items-start">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <div>
            <p className="font-medium">{errorMsg.kn}</p>
            {errorMsg.en && <p className="text-xs opacity-80 mt-0.5">{errorMsg.en}</p>}
          </div>
        </div>
      )}

      {/* List area */}
      <div className="flex flex-col gap-2.5 min-h-[280px] max-h-[520px] overflow-y-auto pr-1">
        {loading && tasks.length === 0 && reminders.length === 0 ? (
          <div className="flex-1 flex items-center justify-center text-sm text-ink-muted py-12">
            ಲೋಡ್ ಆಗುತ್ತಿದೆ…
          </div>
        ) : tab === "tasks" ? (
          tasks.length === 0 ? (
            <EmptyState message="ಇನ್ನೂ ಯಾವುದೇ ಕಾರ್ಯಗಳಿಲ್ಲ. ಧ್ವನಿ ಅಥವಾ ಪಠ್ಯದ ಮೂಲಕ ಹೊಸ ಕಾರ್ಯ ಸೇರಿಸಿ." />
          ) : (
            tasks.map((task) => {
              const priority = PRIORITY_BADGE[task.priority];
              const isCompleted = task.status === "COMPLETED";
              return (
                <div
                  key={task.id}
                  className="rounded-2xl border border-border-subtle bg-canvas/60 px-4 py-3 flex items-start justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => void toggleTaskComplete(task)}
                    className="mt-0.5 text-ink-muted hover:text-accent transition shrink-0"
                    aria-label={isCompleted ? "ಮತ್ತೆ ತೆರೆಯಿರಿ" : "ಪೂರ್ಣಗೊಳಿಸಿ"}
                  >
                    {isCompleted ? (
                      <CheckCircle2 className="h-5 w-5 text-ok" />
                    ) : (
                      <Circle className="h-5 w-5" />
                    )}
                  </button>

                  <div className="flex-1 min-w-0">
                    <p
                      className={`text-sm font-medium leading-snug ${
                        isCompleted ? "line-through text-ink-muted" : "text-ink"
                      }`}
                    >
                      {task.title}
                    </p>
                    {task.description && (
                      <p className="text-xs text-ink-muted mt-0.5">{task.description}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${priority.cls}`}>
                        {priority.label}
                      </span>
                      {task.dueAtDisplayKn && (
                        <span className="text-[11px] text-ink-muted">
                          {task.dueAtDisplayKn}
                        </span>
                      )}
                    </div>
                  </div>

                  {confirmDeleteId === task.id ? (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleDeleteTask(task.id)}
                        className="rounded-lg bg-danger text-white text-[11px] px-2 py-1 font-medium"
                      >
                        ಅಳಿಸಿ
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-lg border border-border-subtle bg-surface text-[11px] px-2 py-1 text-ink-muted"
                      >
                        ಬೇಡ
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(task.id)}
                      aria-label="ಕಾರ್ಯ ಅಳಿಸಿ"
                      className="text-ink-muted hover:text-danger transition p-1 shrink-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              );
            })
          )
        ) : tab === "reminders" ? (
          reminders.length === 0 ? (
            <EmptyState message="ಇನ್ನೂ ಯಾವುದೇ ಜ್ಞಾಪನೆಗಳಿಲ್ಲ. 'ನಾಳೆ 9 ಗಂಟೆಗೆ ಜ್ಞಾಪನೆ ಇಡಿ' ಎಂದು ಹೇಳಿ ನೋಡಿ." />
          ) : (
            reminders.map((reminder) => {
              const isCompleted = reminder.status === "COMPLETED";
              return (
                <div
                  key={reminder.id}
                  className="rounded-2xl border border-border-subtle bg-canvas/60 px-4 py-3 flex items-start justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => void toggleReminderComplete(reminder)}
                    className={`mt-0.5 h-5 w-5 rounded-full border flex items-center justify-center shrink-0 transition ${
                      isCompleted
                        ? "bg-ok border-ok text-white"
                        : "border-border-subtle text-transparent hover:border-accent"
                    }`}
                    aria-label={isCompleted ? "ಮರುಸ್ಥಾಪಿಸಿ" : "ಪೂರ್ಣಗೊಳಿಸಿ"}
                  >
                    <Check className="h-3 w-3" />
                  </button>

                  <div className="flex-1 min-w-0">
                    <p
                      className={`text-sm font-medium leading-snug ${
                        isCompleted ? "line-through text-ink-muted" : "text-ink"
                      }`}
                    >
                      {reminder.title}
                    </p>
                    <p className="text-xs text-accent font-medium mt-1">
                      {reminder.remindAtDisplayKn}
                    </p>
                    {reminder.notes && (
                      <p className="text-xs text-ink-muted mt-0.5">{reminder.notes}</p>
                    )}
                  </div>

                  {confirmDeleteId === reminder.id ? (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleDeleteReminder(reminder.id)}
                        className="rounded-lg bg-danger text-white text-[11px] px-2 py-1 font-medium"
                      >
                        ಅಳಿಸಿ
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-lg border border-border-subtle bg-surface text-[11px] px-2 py-1 text-ink-muted"
                      >
                        ಬೇಡ
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(reminder.id)}
                      aria-label="ಜ್ಞಾಪನೆ ಅಳಿಸಿ"
                      className="text-ink-muted hover:text-danger transition p-1 shrink-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              );
            })
          )
        ) : executions.length === 0 ? (
          <EmptyState message="ಇನ್ನೂ ಯಾವುದೇ AI ಕ್ರಿಯೆಗಳ ಇತಿಹಾಸವಿಲ್ಲ." />
        ) : (
          executions.map((entry) => {
            const status = EXEC_STATUS_LABEL[entry.status];
            return (
              <div
                key={entry.id}
                className="rounded-2xl border border-border-subtle bg-canvas/60 px-4 py-3 flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${status.cls}`}>
                    {status.label}
                  </span>
                  <span className="text-[11px] text-ink-muted">
                    {entry.createdAtDisplayKn}
                  </span>
                </div>
                <p className="text-xs font-medium text-ink">
                  “{entry.userInput}”
                </p>
                <p className="text-xs text-ink-muted leading-relaxed">
                  {entry.assistantReply}
                </p>
                {entry.toolName && (
                  <p className="text-[11px] font-mono text-ink-muted/80">
                    tool: {entry.toolName}
                  </p>
                )}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex-1 flex items-center justify-center text-center py-12 px-4 text-sm text-ink-muted border border-dashed border-border-subtle rounded-2xl">
      {message}
    </div>
  );
}
