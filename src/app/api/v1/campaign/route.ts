import { authenticateApiV1 } from "@/lib/apiV1/auth";
import { getCampaign } from "@/lib/campaign/store";
import { log } from "@/lib/telemetry";

// Lets outside tools (n8n reading job alerts by e-mail) stop when the
// campaign is stopped.
export async function GET(req: Request): Promise<Response> {
  try {
    const auth = await authenticateApiV1(req);
    if (!auth.ok) return auth.response;
    const campaign = await getCampaign(auth.token.userId);
    return Response.json({
      active: campaign.active,
      startedAt: campaign.startedAt ?? null,
      followUpDays: campaign.followUpDays,
    });
  } catch (error) {
    log.error("[API v1] campaign failed", { error: String(error) });
    return Response.json({ error: "Could not read the campaign" }, { status: 500 });
  }
}
