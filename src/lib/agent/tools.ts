import type { SarvamAI } from "sarvamai";
import { z } from "zod";

export const taskStatusSchema = z.enum(["TODO", "IN_PROGRESS", "COMPLETED"]);
export const taskPrioritySchema = z.enum(["LOW", "MEDIUM", "HIGH"]);
export const reminderStatusSchema = z.enum([
  "SCHEDULED",
  "COMPLETED",
  "CANCELLED",
]);

export const createTaskArgsSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(1000).optional(),
  priority: taskPrioritySchema.optional(),
  dueAtIso: z.string().trim().min(1).max(64).optional(),
});

export const listTasksArgsSchema = z.object({
  status: taskStatusSchema.optional(),
  search: z.string().trim().max(200).optional(),
  limit: z.number().int().min(1).max(50).optional(),
});

export const updateTaskArgsSchema = z
  .object({
    taskId: z.string().trim().min(1).optional(),
    matchTitle: z.string().trim().min(1).max(200).optional(),
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(1000).nullable().optional(),
    status: taskStatusSchema.optional(),
    priority: taskPrioritySchema.optional(),
    dueAtIso: z.string().trim().min(1).max(64).nullable().optional(),
  })
  .refine((data) => Boolean(data.taskId || data.matchTitle), {
    message: "Either taskId or matchTitle is required.",
  });

export const deleteTaskArgsSchema = z
  .object({
    taskId: z.string().trim().min(1).optional(),
    matchTitle: z.string().trim().min(1).max(200).optional(),
  })
  .refine((data) => Boolean(data.taskId || data.matchTitle), {
    message: "Either taskId or matchTitle is required.",
  });

export const createReminderArgsSchema = z.object({
  title: z.string().trim().min(1).max(200),
  notes: z.string().trim().max(1000).optional(),
  remindAtIso: z.string().trim().min(1).max(64),
});

export const listRemindersArgsSchema = z.object({
  status: reminderStatusSchema.optional(),
  search: z.string().trim().max(200).optional(),
  limit: z.number().int().min(1).max(50).optional(),
});

export const updateReminderArgsSchema = z
  .object({
    reminderId: z.string().trim().min(1).optional(),
    matchTitle: z.string().trim().min(1).max(200).optional(),
    title: z.string().trim().min(1).max(200).optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
    remindAtIso: z.string().trim().min(1).max(64).optional(),
    status: reminderStatusSchema.optional(),
  })
  .refine((data) => Boolean(data.reminderId || data.matchTitle), {
    message: "Either reminderId or matchTitle is required.",
  });

export const deleteReminderArgsSchema = z
  .object({
    reminderId: z.string().trim().min(1).optional(),
    matchTitle: z.string().trim().min(1).max(200).optional(),
  })
  .refine((data) => Boolean(data.reminderId || data.matchTitle), {
    message: "Either reminderId or matchTitle is required.",
  });

export const getCurrentTimeArgsSchema = z.object({});

export const TOOL_SCHEMAS = {
  create_task: createTaskArgsSchema,
  list_tasks: listTasksArgsSchema,
  update_task: updateTaskArgsSchema,
  delete_task: deleteTaskArgsSchema,
  create_reminder: createReminderArgsSchema,
  list_reminders: listRemindersArgsSchema,
  update_reminder: updateReminderArgsSchema,
  delete_reminder: deleteReminderArgsSchema,
  get_current_time: getCurrentTimeArgsSchema,
} as const;

export type ToolName = keyof typeof TOOL_SCHEMAS;

export function isKnownToolName(name: string): name is ToolName {
  return Object.prototype.hasOwnProperty.call(TOOL_SCHEMAS, name);
}

export const AGENT_TOOLS: SarvamAI.ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "create_task",
      description:
        "Create a new task in PostgreSQL. Use Asia/Kolkata (+05:30) ISO-8601 format for dueAtIso when a date/time is mentioned.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "Clear task title (preserve Kannada or English as spoken)." },
          description: { type: "string", description: "Optional task notes or details." },
          priority: { type: "string", enum: ["LOW", "MEDIUM", "HIGH"] },
          dueAtIso: { type: "string", description: "ISO-8601 datetime in Asia/Kolkata (+05:30), e.g. 2026-12-27T10:00:00+05:30" },
        },
        required: ["title"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_tasks",
      description: "List tasks from PostgreSQL, optionally filtered by status or search text.",
      parameters: {
        type: "object",
        properties: {
          status: { type: "string", enum: ["TODO", "IN_PROGRESS", "COMPLETED"] },
          search: { type: "string", description: "Substring filter for title or description." },
          limit: { type: "number", description: "Max items to return (1-50)." },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_task",
      description: "Update an existing task (title, description, status, priority, due date) by taskId or matchTitle.",
      parameters: {
        type: "object",
        properties: {
          taskId: { type: "string" },
          matchTitle: { type: "string", description: "Partial or exact title of the task to update." },
          title: { type: "string" },
          description: { type: ["string", "null"] },
          status: { type: "string", enum: ["TODO", "IN_PROGRESS", "COMPLETED"] },
          priority: { type: "string", enum: ["LOW", "MEDIUM", "HIGH"] },
          dueAtIso: { type: ["string", "null"] },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "delete_task",
      description:
        "Request deletion of a task. The server always asks the user for explicit confirmation before deleting.",
      parameters: {
        type: "object",
        properties: {
          taskId: { type: "string" },
          matchTitle: { type: "string", description: "Partial or exact title of the task to delete." },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_reminder",
      description:
        "Create a time-based reminder in PostgreSQL. remindAtIso MUST be an ISO-8601 timestamp in Asia/Kolkata (+05:30).",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "What to remind the user about." },
          notes: { type: "string", description: "Optional extra notes." },
          remindAtIso: { type: "string", description: "ISO-8601 datetime in Asia/Kolkata (+05:30), e.g. 2026-12-27T09:00:00+05:30" },
        },
        required: ["title", "remindAtIso"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_reminders",
      description: "List reminders from PostgreSQL, optionally filtered by status or search text.",
      parameters: {
        type: "object",
        properties: {
          status: { type: "string", enum: ["SCHEDULED", "COMPLETED", "CANCELLED"] },
          search: { type: "string" },
          limit: { type: "number" },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_reminder",
      description: "Update or reschedule an existing reminder by reminderId or matchTitle.",
      parameters: {
        type: "object",
        properties: {
          reminderId: { type: "string" },
          matchTitle: { type: "string" },
          title: { type: "string" },
          notes: { type: ["string", "null"] },
          remindAtIso: { type: "string" },
          status: { type: "string", enum: ["SCHEDULED", "COMPLETED", "CANCELLED"] },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "delete_reminder",
      description:
        "Request deletion of a reminder. The server always asks the user for explicit confirmation before deleting.",
      parameters: {
        type: "object",
        properties: {
          reminderId: { type: "string" },
          matchTitle: { type: "string" },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_current_time",
      description: "Get the current date and time in Asia/Kolkata (IST).",
      parameters: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
    },
  },
];
