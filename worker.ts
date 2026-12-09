import vinextHandler from "vinext/server/fetch-handler";

// Different cron events have independent subrequest budgets. Promise.all inside
// a single event does NOT create fresh Worker invocations.
import { runWindow, scheduledTask } from "./lib/worker-schedule";
import { guardApi, guardPage } from "./lib/api-guard";
export default {
  // Every /api request passes the guard, so new routes are closed by default.
  async fetch(request, env, ctx) { return await guardApi(request) ?? await guardPage(request) ?? vinextHandler.fetch(request, env, ctx); },
  async scheduled(controller) {
    const startedAt = Date.now();
    const task = scheduledTask(controller.cron, controller.scheduledTime);
    const event = { event: "scheduled.maintenance", cron: controller.cron, scheduledTime: controller.scheduledTime, task };
    if (!task) { console.info({ ...event, status: "ignored" }); return; }
    console.info({ ...event, status: "started" });
    try {
      const { withCampaignDb } = await import("./db");
      await withCampaignDb(async () => {
        if (task === "campaign") {
          const { findDueCampaigns, processCampaignBatch } = await import("./lib/campaign-runner");
          const due = await findDueCampaigns(1);
          for (const campaign of due) await processCampaignBatch(campaign.ownerId, Number(campaign.id));
          console.info({ ...event, status: "completed", campaignsChecked: due.length, durationMs: Date.now() - startedAt });
        } else if (task === "smart-send") {
          const { findDueSmartBatch, processSmartBatch } = await import("./lib/smart-send-runner");
          const batch = await findDueSmartBatch();
          // One send per step; the window repeats it at the batch interval.
          const sent = batch ? await runWindow(async () => Boolean((await processSmartBatch(batch.ownerId, batch.id) as { processed?: number } | undefined)?.processed), { intervalMs: batch.intervalSeconds * 1000 }) : 0;
          console.info({ ...event, status: "completed", smartBatches: batch ? 1 : 0, smartSent: sent });
        } else if (task === "smart-files") {
          const { cleanupSmartFiles } = await import("./lib/smart-send-service");
          const cleanup = await cleanupSmartFiles(controller.scheduledTime);
          console.info({ ...event, status: "completed", ...cleanup });
        } else if (task === "smart-delivery") {
          const { checkSmartDelivery } = await import("./lib/smart-send-delivery");
          const result = await checkSmartDelivery();
          console.info({ ...event, status: "completed", ...result });
        } else if (task === "delivery") {
          const { processPendingDeliveryChecks } = await import("./lib/gmail-delivery");
          const delivery = await processPendingDeliveryChecks();
          console.info({ ...event, status: "completed", ...delivery, durationMs: Date.now() - startedAt });
        } else if (task === "attachments") {
          const { cleanupAttachments } = await import("./lib/attachment-service");
          const cleanup = await cleanupAttachments();
          console.info({ ...event, status: cleanup.pending ? "partial" : "completed", ...cleanup, durationMs: Date.now() - startedAt });
          if (cleanup.pending) throw new Error("Scheduled cleanup incomplete.");
        }
      });
    } catch {
      console.error({ ...event, status: "failed", durationMs: Date.now() - startedAt });
      throw new Error("Scheduled maintenance failed. Check campaign, database and storage configuration.");
    }
  },
} satisfies ExportedHandler<Cloudflare.Env>;
