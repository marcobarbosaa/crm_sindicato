// Workers Paid: each task has its own trigger. Each event executes one bounded task.
export const CAMPAIGN_CRON = '* * * * *';
export const SMART_SEND_CRON = '1-59/2 * * * *';
const tasks = {
  [CAMPAIGN_CRON]: 'campaign',
  [SMART_SEND_CRON]: 'smart-send',
  '*/2 * * * *': 'delivery',
  '2-59/3 * * * *': 'smart-delivery',
  '*/5 * * * *': 'attachments',
  '3-59/5 * * * *': 'smart-files',
} as const;
export const WORKER_CRONS = Object.keys(tasks);
export function scheduledTask(cron: string, scheduledTime: number) {
  if (!Number.isFinite(scheduledTime) || scheduledTime < 0) return null;
  return Object.hasOwn(tasks, cron) ? tasks[cron as keyof typeof tasks] : null;
}
