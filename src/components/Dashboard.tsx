"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Bell,
  CalendarClock,
  Check,
  CheckCircle2,
  Circle,
  History,
  ListTodo,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import type { ExecutionDTO, ReminderDTO, TaskDTO } from "@/components/types";

type ActiveTab = "tasks" | "reminders" | "history";

export interface DashboardCounts {
  pendingTasks: number;
  scheduledReminders: number;
  completedTasks: number;
}

interface DashboardProps {
  refreshNonce: number;
  onCountsChange?: (counts: DashboardCounts) => void;
}

const PRIORITY_BADGE: Record<
  TaskDTO["priority"],
  { label: string; dot: string; cls: string }
> = {
  HIGH: {
    label: "ತುರ್ತು",
    dot: "bg-danger",
    cls: "bg-danger-soft text-danger",
  },
  MEDIUM: {
    label: "ಮಧ್ಯಮ",
    dot: "bg-warn",
    cls: "bg-warn-soft text-warn",
  },
  LOW: {
    label: "ಕಡಿಮೆ",
    dot: "bg-ink-muted",
    cls: "bg-surface-muted text-ink-muted",
  },
};

const EXEC_STATUS_LABEL: Record<
  ExecutionDTO["status"],
  { label: string; cls: string }
> = {
  COMPLETED: { label: "ಪೂರ್ಣ", cls: "bg-ok-soft text-ok" },
  NEEDS_CONFIRMATION: { label: "ದೃಢೀಕರಣ", cls: "bg-warn-soft text-warn" },
  CANCELLED: { label: "ರದ್ದು", cls: "bg-surface-muted text-ink-muted" },
  FAILED: { label: "ವಿಫಲ", cls: "bg-danger-soft text-danger" },
};

export function Dashboard({ refreshNonce, onCountsChange }: DashboardProps) {
  const [tab, setTab] = useState<ActiveTab>("tasks");
  const [tasks, setTasks] = useState<TaskDTO[]>([]);
  const [reminders, setReminders] = useState<ReminderDTO[]>([]);
  const [executions, setExecutions] = useState<ExecutionDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<{ kn: string; en?: string } | null>(
    null,
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [quickTaskTitle, setQuickTaskTitle] = useState("");
  const [addingTask, setAddingTask] = useState(false);

  const reportCounts = useCallback(
    (nextTasks: TaskDTO[], nextReminders: ReminderDTO[]) => {
      onCountsChange?.({
        pendingTasks: nextTasks.filter((t) => t.status !== "COMPLETED").length,
        completedTasks: nextTasks.filter((t) => t.status === "COMPLETED").length,
        scheduledReminders: nextReminders.filter(
          (r) => r.status === "SCHEDULED",
        ).length,
      });
    },
    [onCountsChange],
  );

  const fetchDashboardData = useCallback(async () => {
    const [tasksRes, remindersRes, historyRes] = await Promise.all([
      fetch("/api/tasks"),
      fetch("/api/reminders"),
      fetch("/api/history"),
    ]);

    if (!tasksRes.ok) {
      const err = (await tasksRes.json()) as {
        messageKn?: string;
        error?: string;
      };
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
      reportCounts(result.tasks, result.reminders);
    } catch {
      setErrorMsg({
        kn: "ಸರ್ವರ್‌ನಿಂದ ಡೇಟಾ ಪಡೆಯಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.",
        en: "Network error loading dashboard data.",
      });
    } finally {
      setLoading(false);
    }
  }, [fetchDashboardData, reportCounts]);

  useEffect(() => {
    let active = true;
    fetchDashboardData()
      .then((result) => {
        if (!active) return;
        setErrorMsg(result.error);
        setTasks(result.tasks);
        setReminders(result.reminders);
        setExecutions(result.executions);
        reportCounts(result.tasks, result.reminders);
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
  }, [fetchDashboardData, refreshNonce, reportCounts]);

  const handleQuickAddTask = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const title = quickTaskTitle.trim();
    if (!title || addingTask) return;
    setAddingTask(true);
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      if (res.ok) {
        setQuickTaskTitle("");
        await loadAll();
      }
    } finally {
      setAddingTask(false);
    }
  };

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
    const nextStatus =
      reminder.status === "COMPLETED" ? "SCHEDULED" : "COMPLETED";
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
  const scheduledReminderCount = reminders.filter(
    (r) => r.status === "SCHEDULED",
  ).length;

  return (
    <section className="bg-surface/95 backdrop-blur-sm border border-border-subtle rounded-[28px] p-5 sm:p-6 flex flex-col gap-5 shadow-[0_10px_30px_-20px_rgba(20,21,26,0.18)]">
      {/* Header + Segmented Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-2xl bg-surface-muted border border-border-subtle/80">
          <TabButton
            active={tab === "tasks"}
            onClick={() => setTab("tasks")}
            icon={<ListTodo className="h-3.5 w-3.5" />}
            label="ಕಾರ್ಯಗಳು"
            count={pendingTaskCount}
          />
          <TabButton
            active={tab === "reminders"}
            onClick={() => setTab("reminders")}
            icon={<Bell className="h-3.5 w-3.5" />}
            label="ಜ್ಞಾಪನೆಗಳು"
            count={scheduledReminderCount}
          />
          <TabButton
            active={tab === "history"}
            onClick={() => setTab("history")}
            icon={<History className="h-3.5 w-3.5" />}
            label="ಇತಿಹಾಸ"
          />
        </div>

        <button
          type="button"
          onClick={() => void loadAll()}
          disabled={loading}
          aria-label="ಮರುಲೋಡ್ ಮಾಡಿ"
          className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-canvas px-2.5 py-1.5 text-xs text-ink-muted hover:text-ink hover:bg-surface-muted transition disabled:opacity-50"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
          />
          <span className="hidden sm:inline">ನವೀಕರಿಸಿ</span>
        </button>
      </div>

      {/* Inline quick task add */}
      {tab === "tasks" && (
        <form onSubmit={handleQuickAddTask} className="flex items-center gap-2">
          <input
            type="text"
            value={quickTaskTitle}
            onChange={(e) => setQuickTaskTitle(e.target.value)}
            placeholder="ತ್ವರಿತವಾಗಿ ಹೊಸ ಕಾರ್ಯ ಸೇರಿಸಿ…"
            disabled={addingTask}
            className="flex-1 rounded-2xl border border-border-subtle bg-canvas px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted/70 focus:outline-none focus:ring-2 focus:ring-accent/25 focus:border-accent/40 disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={!quickTaskTitle.trim() || addingTask}
            className="inline-flex items-center gap-1 rounded-2xl bg-brand text-white px-3.5 py-2 text-xs font-semibold hover:bg-slate-800 transition disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>ಸೇರಿಸಿ</span>
          </button>
        </form>
      )}

      {/* Error banner */}
      {errorMsg && (
        <div className="rounded-2xl border border-warn/25 bg-warn-soft px-4 py-3 text-sm text-warn flex gap-2.5 items-start">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <div>
            <p className="font-medium">{errorMsg.kn}</p>
            {errorMsg.en && (
              <p className="text-xs opacity-80 mt-0.5">{errorMsg.en}</p>
            )}
          </div>
        </div>
      )}

      {/* Content Area */}
      <div className="flex flex-col gap-2.5 min-h-[340px] max-h-[540px] overflow-y-auto slim-scroll pr-1">
        {loading && tasks.length === 0 && reminders.length === 0 ? (
          <div className="flex flex-col gap-2.5 py-1">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="h-18 rounded-2xl border border-border-subtle/60 skeleton-shimmer"
              />
            ))}
          </div>
        ) : tab === "tasks" ? (
          tasks.length === 0 ? (
            <EmptyState
              icon={<ListTodo className="h-6 w-6 text-ink-muted/60" />}
              title="ಇನ್ನೂ ಯಾವುದೇ ಕಾರ್ಯಗಳಿಲ್ಲ"
              subtitle="ಸಂಭಾಷಣೆ ಪ್ರಾರಂಭಿಸಿ ಅಥವಾ ಮೇಲಿನ ಬಾಕ್ಸ್‌ನಲ್ಲಿ ಹೊಸ ಕಾರ್ಯ ಸೇರಿಸಿ."
            />
          ) : (
            tasks.map((task) => {
              const priority = PRIORITY_BADGE[task.priority];
              const isCompleted = task.status === "COMPLETED";
              return (
                <div
                  key={task.id}
                  className={`group rounded-2xl border px-4 py-3.5 flex items-start justify-between gap-3 transition ${
                    isCompleted
                      ? "border-border-subtle/60 bg-surface-muted/40"
                      : "border-border-subtle bg-canvas/75 hover:bg-surface hover:shadow-xs"
                  }`}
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
                      <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">
                        {task.description}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${priority.cls}`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${priority.dot}`}
                        />
                        {priority.label}
                      </span>
                      {task.dueAtDisplayKn && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-ink-muted">
                          <CalendarClock className="h-3 w-3" />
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
                        className="rounded-lg bg-danger text-white text-[11px] px-2.5 py-1 font-medium"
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
                      className="text-ink-muted/60 hover:text-danger transition p-1 rounded-lg hover:bg-danger-soft shrink-0"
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
            <EmptyState
              icon={<Bell className="h-6 w-6 text-ink-muted/60" />}
              title="ಇನ್ನೂ ಯಾವುದೇ ಜ್ಞಾಪನೆಗಳಿಲ್ಲ"
              subtitle="'ನಾಳೆ ಬೆಳಗ್ಗೆ 9 ಗಂಟೆಗೆ ಟೀಮ್ ಮೀಟಿಂಗ್ ಜ್ಞಾಪನೆ ಇಡಿ' ಎಂದು ಹೇಳಿ ನೋಡಿ."
            />
          ) : (
            reminders.map((reminder) => {
              const isCompleted = reminder.status === "COMPLETED";
              return (
                <div
                  key={reminder.id}
                  className={`rounded-2xl border px-4 py-3.5 flex items-start justify-between gap-3 transition ${
                    isCompleted
                      ? "border-border-subtle/60 bg-surface-muted/40"
                      : "border-border-subtle bg-canvas/75 hover:bg-surface hover:shadow-xs"
                  }`}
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
                    <p className="inline-flex items-center gap-1 text-xs text-accent font-medium mt-1">
                      <CalendarClock className="h-3.5 w-3.5" />
                      {reminder.remindAtDisplayKn}
                    </p>
                    {reminder.notes && (
                      <p className="text-xs text-ink-muted mt-0.5">
                        {reminder.notes}
                      </p>
                    )}
                  </div>

                  {confirmDeleteId === reminder.id ? (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleDeleteReminder(reminder.id)}
                        className="rounded-lg bg-danger text-white text-[11px] px-2.5 py-1 font-medium"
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
                      className="text-ink-muted/60 hover:text-danger transition p-1 rounded-lg hover:bg-danger-soft shrink-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              );
            })
          )
        ) : executions.length === 0 ? (
          <EmptyState
            icon={<History className="h-6 w-6 text-ink-muted/60" />}
            title="ಇತಿಹಾಸ ಖಾಲಿಯಾಗಿದೆ"
            subtitle="AI ಸಹಾಯಕನ ಮೂಲಕ ನಡೆಸಿದ ಎಲ್ಲಾ ಕ್ರಿಯೆಗಳು ಇಲ್ಲಿ ದಾಖಲಾಗುತ್ತವೆ."
          />
        ) : (
          executions.map((entry) => {
            const status = EXEC_STATUS_LABEL[entry.status];
            return (
              <div
                key={entry.id}
                className="rounded-2xl border border-border-subtle bg-canvas/70 px-4 py-3 flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${status.cls}`}
                  >
                    {status.label}
                  </span>
                  <span className="text-[11px] text-ink-muted">
                    {entry.createdAtDisplayKn}
                  </span>
                </div>
                <p className="text-xs font-semibold text-ink">
                  “{entry.userInput}”
                </p>
                <p className="text-xs text-ink-muted leading-relaxed">
                  {entry.assistantReply}
                </p>
                {entry.toolName && (
                  <p className="text-[10px] font-mono text-ink-muted/80">
                    {entry.toolName}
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

function TabButton({
  active,
  onClick,
  icon,
  label,
  count,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  count?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
        active
          ? "bg-surface text-ink shadow-xs"
          : "text-ink-muted hover:text-ink"
      }`}
    >
      {icon}
      <span>{label}</span>
      {typeof count === "number" && (
        <span
          className={`text-[10px] px-1.5 py-0.5 rounded-full ${
            active ? "bg-surface-muted text-ink" : "bg-surface/60 text-ink-muted"
          }`}
        >
          {count}
        </span>
      )}
    </button>
  );
}

function EmptyState({
  icon,
  title,
  subtitle,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center py-12 px-6 gap-2 border border-dashed border-border-subtle rounded-2xl bg-canvas/40">
      <div className="h-12 w-12 rounded-2xl bg-surface-muted flex items-center justify-center mb-1">
        {icon}
      </div>
      <p className="text-sm font-semibold text-ink">{title}</p>
      <p className="text-xs text-ink-muted max-w-xs leading-relaxed">
        {subtitle}
      </p>
    </div>
  );
}
