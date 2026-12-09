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

export const SMART_WINDOW_MS = 100_000;
const SMART_STEP_MARGIN_MS = 25_000;
// Repeats one bounded step while the cron wall-time window still has room for
// the interval plus one more step. A step returning false (nothing sent,
// locked, paused, uncertain, daily limit) ends the window immediately.
export async function runWindow(step: () => Promise<boolean>, { intervalMs, windowMs = SMART_WINDOW_MS, now = Date.now,
  sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms)) }: { intervalMs: number; windowMs?: number; now?: () => number; sleep?: (ms: number) => Promise<void> }) {
  const startedAt = now();
  let steps = 0;
  while (await step()) {
    steps++;
    if (now() - startedAt + intervalMs + SMART_STEP_MARGIN_MS >= windowMs) break;
    await sleep(intervalMs + 250);
  }
  return steps;
}
