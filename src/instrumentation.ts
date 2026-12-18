export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { syncSchedulerState, startCampaignScheduler } = await import("@/lib/scheduler");
    await syncSchedulerState();
    startCampaignScheduler();
  }
}
