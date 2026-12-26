export { getPrisma, checkDatabaseConnection } from "@/lib/db/prisma";
export {
  listTasks,
  findTaskById,
  findTasksByTitle,
  createTask,
  updateTask,
  deleteTask,
  type CreateTaskInput,
  type UpdateTaskInput,
} from "@/lib/db/tasks";
export {
  listReminders,
  findReminderById,
  findRemindersByTitle,
  createReminder,
  updateReminder,
  deleteReminder,
  type CreateReminderInput,
  type UpdateReminderInput,
} from "@/lib/db/reminders";
export {
  appendConversationMessage,
  getRecentConversationMessages,
  recordAgentExecution,
  listAgentExecutions,
  createPendingConfirmation,
  getPendingConfirmation,
  listActivePendingConfirmations,
  resolvePendingConfirmation,
} from "@/lib/db/history";
