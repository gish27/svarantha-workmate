import { getAppTimezone } from "@/lib/config";
import {
  createPendingConfirmation,
  createReminder,
  createTask,
  deleteReminder,
  deleteTask,
  findReminderById,
  findRemindersByTitle,
  findTaskById,
  findTasksByTitle,
  listReminders,
  listTasks,
  updateReminder,
  updateTask,
} from "@/lib/db";
import {
  TOOL_SCHEMAS,
  type ToolName,
} from "@/lib/agent/tools";
import type { PendingConfirmationDTO } from "@/lib/agent/types";
import {
  formatDisplayDateTime,
  formatIsoInTimezone,
  getLocalTimeParts,
  parseDateTimeInAppTimezone,
} from "@/lib/time";

export interface ToolExecutionOutcome {
  ok: boolean;
  requiresConfirmation?: boolean;
  pendingConfirmation?: PendingConfirmationDTO;
  dataChanged: boolean;
  result: Record<string, unknown>;
}

function serializeTask(task: {
  id: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  dueAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
}): Record<string, unknown> {
  return {
    id: task.id,
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    dueAt: task.dueAt ? formatIsoInTimezone(task.dueAt) : null,
    dueAtDisplayKn: task.dueAt ? formatDisplayDateTime(task.dueAt, "kn-IN") : null,
    completedAt: task.completedAt ? formatIsoInTimezone(task.completedAt) : null,
    createdAt: formatIsoInTimezone(task.createdAt),
  };
}

function serializeReminder(reminder: {
  id: string;
  title: string;
  notes: string | null;
  remindAt: Date;
  status: string;
  createdAt: Date;
}): Record<string, unknown> {
  return {
    id: reminder.id,
    title: reminder.title,
    notes: reminder.notes,
    remindAt: formatIsoInTimezone(reminder.remindAt),
    remindAtDisplayKn: formatDisplayDateTime(reminder.remindAt, "kn-IN"),
    status: reminder.status,
    createdAt: formatIsoInTimezone(reminder.createdAt),
  };
}

export async function executeValidatedTool(params: {
  conversationId: string;
  toolName: ToolName;
  rawArgs: unknown;
  bypassConfirmation?: boolean;
}): Promise<ToolExecutionOutcome> {
  const { conversationId, toolName, rawArgs, bypassConfirmation = false } = params;

  switch (toolName) {
    case "get_current_time": {
      TOOL_SCHEMAS.get_current_time.parse(rawArgs ?? {});
      const now = new Date();
      const tz = getAppTimezone();
      const parts = getLocalTimeParts(now, tz);
      return {
        ok: true,
        dataChanged: false,
        result: {
          timezone: tz,
          iso: formatIsoInTimezone(now, tz),
          weekday: parts.weekday,
          displayKn: formatDisplayDateTime(now, "kn-IN", tz),
        },
      };
    }

    case "create_task": {
      const parsed = TOOL_SCHEMAS.create_task.safeParse(rawArgs);
      if (!parsed.success) {
        return {
          ok: false,
          dataChanged: false,
          result: { error: "Invalid task arguments", issues: parsed.error.issues },
        };
      }

      let dueAt: Date | null = null;
      if (parsed.data.dueAtIso) {
        dueAt = parseDateTimeInAppTimezone(parsed.data.dueAtIso);
        if (!dueAt) {
          return {
            ok: false,
            dataChanged: false,
            result: { error: "Invalid dueAtIso date/time format." },
          };
        }
      }

      const task = await createTask({
        title: parsed.data.title,
        description: parsed.data.description,
        priority: parsed.data.priority,
        dueAt,
      });

      return {
        ok: true,
        dataChanged: true,
        result: { task: serializeTask(task) },
      };
    }

    case "list_tasks": {
      const parsed = TOOL_SCHEMAS.list_tasks.safeParse(rawArgs ?? {});
      if (!parsed.success) {
        return {
          ok: false,
          dataChanged: false,
          result: { error: "Invalid filter arguments", issues: parsed.error.issues },
        };
      }

      const tasks = await listTasks({
        status: parsed.data.status,
        search: parsed.data.search,
        limit: parsed.data.limit,
      });

      return {
        ok: true,
        dataChanged: false,
        result: {
          count: tasks.length,
          tasks: tasks.map(serializeTask),
        },
      };
    }

    case "update_task": {
      const parsed = TOOL_SCHEMAS.update_task.safeParse(rawArgs);
      if (!parsed.success) {
        return {
          ok: false,
          dataChanged: false,
          result: { error: "Invalid update_task arguments", issues: parsed.error.issues },
        };
      }

      let target = parsed.data.taskId
        ? await findTaskById(parsed.data.taskId)
        : null;

      if (!target && parsed.data.matchTitle) {
        const matches = await findTasksByTitle(parsed.data.matchTitle);
        if (matches.length === 0) {
          return {
            ok: false,
            dataChanged: false,
            result: { error: "No matching task found.", matchTitle: parsed.data.matchTitle },
          };
        }
        if (matches.length > 1) {
          return {
            ok: false,
            dataChanged: false,
            result: {
              error: "Multiple tasks matched. Ask the user to clarify which task to update.",
              matches: matches.map((t) => ({ id: t.id, title: t.title, status: t.status })),
            },
          };
        }
        target = matches[0];
      }

      if (!target) {
        return {
          ok: false,
          dataChanged: false,
          result: { error: "Task not found." },
        };
      }

      let dueAt: Date | null | undefined = undefined;
      if (parsed.data.dueAtIso === null) {
        dueAt = null;
      } else if (typeof parsed.data.dueAtIso === "string") {
        const parsedDate = parseDateTimeInAppTimezone(parsed.data.dueAtIso);
        if (!parsedDate) {
          return {
            ok: false,
            dataChanged: false,
            result: { error: "Invalid dueAtIso date/time format." },
          };
        }
        dueAt = parsedDate;
      }

      const updated = await updateTask(target.id, {
        title: parsed.data.title,
        description: parsed.data.description,
        status: parsed.data.status,
        priority: parsed.data.priority,
        dueAt,
      });

      return {
        ok: true,
        dataChanged: true,
        result: { task: serializeTask(updated) },
      };
    }

    case "delete_task": {
      const parsed = TOOL_SCHEMAS.delete_task.safeParse(rawArgs);
      if (!parsed.success) {
        return {
          ok: false,
          dataChanged: false,
          result: { error: "Invalid delete_task arguments", issues: parsed.error.issues },
        };
      }

      let target = parsed.data.taskId
        ? await findTaskById(parsed.data.taskId)
        : null;

      if (!target && parsed.data.matchTitle) {
        const matches = await findTasksByTitle(parsed.data.matchTitle);
        if (matches.length === 0) {
          return {
            ok: false,
            dataChanged: false,
            result: { error: "No matching task found.", matchTitle: parsed.data.matchTitle },
          };
        }
        if (matches.length > 1) {
          return {
            ok: false,
            dataChanged: false,
            result: {
              error: "Multiple tasks matched. Ask the user to clarify which task to delete.",
              matches: matches.map((t) => ({ id: t.id, title: t.title, status: t.status })),
            },
          };
        }
        target = matches[0];
      }

      if (!target) {
        return {
          ok: false,
          dataChanged: false,
          result: { error: "Task not found." },
        };
      }

      if (!bypassConfirmation) {
        const summaryKn = `"${target.title}" ಕಾರ್ಯವನ್ನು ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಬೇಕೇ?`;
        const pending = await createPendingConfirmation({
          conversationId,
          toolName: "delete_task",
          argsJson: JSON.stringify({ taskId: target.id }),
          summaryKn,
          reason: "Task deletion is irreversible and requires user confirmation.",
        });

        return {
          ok: true,
          requiresConfirmation: true,
          dataChanged: false,
          pendingConfirmation: {
            id: pending.id,
            toolName: pending.toolName,
            summaryKn: pending.summaryKn,
            reason: pending.reason,
            createdAt: formatIsoInTimezone(pending.createdAt),
          },
          result: {
            status: "confirmation_required",
            confirmationId: pending.id,
            summaryKn,
            task: serializeTask(target),
          },
        };
      }

      const deleted = await deleteTask(target.id);
      return {
        ok: true,
        dataChanged: true,
        result: { deleted: true, task: serializeTask(deleted) },
      };
    }

    case "create_reminder": {
      const parsed = TOOL_SCHEMAS.create_reminder.safeParse(rawArgs);
      if (!parsed.success) {
        return {
          ok: false,
          dataChanged: false,
          result: { error: "Invalid reminder arguments", issues: parsed.error.issues },
        };
      }

      const remindAt = parseDateTimeInAppTimezone(parsed.data.remindAtIso);
      if (!remindAt) {
        return {
          ok: false,
          dataChanged: false,
          result: { error: "Invalid remindAtIso date/time format. Ask the user for a clear date and time." },
        };
      }

      const reminder = await createReminder({
        title: parsed.data.title,
        notes: parsed.data.notes,
        remindAt,
      });

      return {
        ok: true,
        dataChanged: true,
        result: { reminder: serializeReminder(reminder) },
      };
    }

    case "list_reminders": {
      const parsed = TOOL_SCHEMAS.list_reminders.safeParse(rawArgs ?? {});
      if (!parsed.success) {
        return {
          ok: false,
          dataChanged: false,
          result: { error: "Invalid filter arguments", issues: parsed.error.issues },
        };
      }

      const reminders = await listReminders({
        status: parsed.data.status,
        search: parsed.data.search,
        limit: parsed.data.limit,
      });

      return {
        ok: true,
        dataChanged: false,
        result: {
          count: reminders.length,
          reminders: reminders.map(serializeReminder),
        },
      };
    }

    case "update_reminder": {
      const parsed = TOOL_SCHEMAS.update_reminder.safeParse(rawArgs);
      if (!parsed.success) {
        return {
          ok: false,
          dataChanged: false,
          result: { error: "Invalid update_reminder arguments", issues: parsed.error.issues },
        };
      }

      let target = parsed.data.reminderId
        ? await findReminderById(parsed.data.reminderId)
        : null;

      if (!target && parsed.data.matchTitle) {
        const matches = await findRemindersByTitle(parsed.data.matchTitle);
        if (matches.length === 0) {
          return {
            ok: false,
            dataChanged: false,
            result: { error: "No matching reminder found.", matchTitle: parsed.data.matchTitle },
          };
        }
        if (matches.length > 1) {
          return {
            ok: false,
            dataChanged: false,
            result: {
              error: "Multiple reminders matched. Ask the user to clarify which reminder to update.",
              matches: matches.map((r) => ({
                id: r.id,
                title: r.title,
                remindAtDisplayKn: formatDisplayDateTime(r.remindAt, "kn-IN"),
              })),
            },
          };
        }
        target = matches[0];
      }

      if (!target) {
        return {
          ok: false,
          dataChanged: false,
          result: { error: "Reminder not found." },
        };
      }

      let remindAt: Date | undefined = undefined;
      if (parsed.data.remindAtIso) {
        const parsedDate = parseDateTimeInAppTimezone(parsed.data.remindAtIso);
        if (!parsedDate) {
          return {
            ok: false,
            dataChanged: false,
            result: { error: "Invalid remindAtIso date/time format." },
          };
        }
        remindAt = parsedDate;
      }

      const updated = await updateReminder(target.id, {
        title: parsed.data.title,
        notes: parsed.data.notes,
        remindAt,
        status: parsed.data.status,
      });

      return {
        ok: true,
        dataChanged: true,
        result: { reminder: serializeReminder(updated) },
      };
    }

    case "delete_reminder": {
      const parsed = TOOL_SCHEMAS.delete_reminder.safeParse(rawArgs);
      if (!parsed.success) {
        return {
          ok: false,
          dataChanged: false,
          result: { error: "Invalid delete_reminder arguments", issues: parsed.error.issues },
        };
      }

      let target = parsed.data.reminderId
        ? await findReminderById(parsed.data.reminderId)
        : null;

      if (!target && parsed.data.matchTitle) {
        const matches = await findRemindersByTitle(parsed.data.matchTitle);
        if (matches.length === 0) {
          return {
            ok: false,
            dataChanged: false,
            result: { error: "No matching reminder found.", matchTitle: parsed.data.matchTitle },
          };
        }
        if (matches.length > 1) {
          return {
            ok: false,
            dataChanged: false,
            result: {
              error: "Multiple reminders matched. Ask the user to clarify which reminder to delete.",
              matches: matches.map((r) => ({
                id: r.id,
                title: r.title,
                remindAtDisplayKn: formatDisplayDateTime(r.remindAt, "kn-IN"),
              })),
            },
          };
        }
        target = matches[0];
      }

      if (!target) {
        return {
          ok: false,
          dataChanged: false,
          result: { error: "Reminder not found." },
        };
      }

      if (!bypassConfirmation) {
        const summaryKn = `"${target.title}" (${formatDisplayDateTime(target.remindAt, "kn-IN")}) ಜ್ಞಾಪನೆಯನ್ನು ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಬೇಕೇ?`;
        const pending = await createPendingConfirmation({
          conversationId,
          toolName: "delete_reminder",
          argsJson: JSON.stringify({ reminderId: target.id }),
          summaryKn,
          reason: "Reminder deletion is irreversible and requires user confirmation.",
        });

        return {
          ok: true,
          requiresConfirmation: true,
          dataChanged: false,
          pendingConfirmation: {
            id: pending.id,
            toolName: pending.toolName,
            summaryKn: pending.summaryKn,
            reason: pending.reason,
            createdAt: formatIsoInTimezone(pending.createdAt),
          },
          result: {
            status: "confirmation_required",
            confirmationId: pending.id,
            summaryKn,
            reminder: serializeReminder(target),
          },
        };
      }

      const deleted = await deleteReminder(target.id);
      return {
        ok: true,
        dataChanged: true,
        result: { deleted: true, reminder: serializeReminder(deleted) },
      };
    }
  }
}
