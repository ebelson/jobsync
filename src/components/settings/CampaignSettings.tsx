"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, Pause, Play, Send } from "lucide-react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { toastError, toastSuccess } from "@/lib/toast";
import {
  connectTelegramBot,
  disconnectTelegram,
  getCampaignStatus,
  sendTelegramTest,
  setCampaignActive,
  setFollowUpDays,
  type CampaignStatus,
} from "@/actions/campaign.actions";

type Result = { success: boolean; data?: CampaignStatus; message?: string };

function CampaignSettings() {
  const t = useTranslations("CampaignSettings");
  const [status, setStatus] = useState<CampaignStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [token, setToken] = useState("");
  const [days, setDays] = useState("7");

  const apply = (result: Result, ok?: string) => {
    if (result.success) {
      if (result.data) {
        setStatus(result.data);
        setDays(String(result.data.followUpDays));
      }
      if (ok) toastSuccess(ok);
    } else {
      toastError(result.message || t("failed"));
    }
    return result.success;
  };

  const run = async (fn: () => Promise<Result>, ok?: string) => {
    setBusy(true);
    try {
      return apply(await fn(), ok);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    getCampaignStatus().then((r) => apply(r as Result));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // While waiting for /start, check every few seconds whether the chat got linked.
  useEffect(() => {
    if (!status?.linkUrl) return;
    const id = setInterval(() => {
      getCampaignStatus().then((r) => {
        if ((r as Result).data?.linked) apply(r as Result, t("linked"));
      });
    }, 4000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status?.linkUrl]);

  if (!status) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> {t("loading")}
      </div>
    );
  }

  const since = (iso?: string) =>
    iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "long" }) : "";

  return (
    <div className="space-y-8 max-w-2xl">
      <div>
        <h3 className="text-lg font-medium">{t("title")}</h3>
        <p className="text-sm text-muted-foreground">{t("intro")}</p>
      </div>

      <section className="rounded-lg border p-4 space-y-3">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="font-medium">
              {status.active ? t("running", { since: since(status.startedAt) }) : t("stopped")}
            </p>
            <p className="text-sm text-muted-foreground">
              {status.active ? t("runningHelp") : t("stoppedHelp")}
            </p>
          </div>
          <Button
            variant={status.active ? "outline" : "default"}
            disabled={busy}
            onClick={() =>
              run(
                () => setCampaignActive(!status.active) as Promise<Result>,
                status.active ? t("stoppedToast") : t("startedToast"),
              )
            }
          >
            {status.active ? <Pause className="h-4 w-4 mr-2" /> : <Play className="h-4 w-4 mr-2" />}
            {status.active ? t("stop") : t("start")}
          </Button>
        </div>
        {!status.linked && <p className="text-sm text-amber-600">{t("noTelegramYet")}</p>}
      </section>

      <section className="space-y-3">
        <h4 className="font-medium">{t("telegram")}</h4>
        {status.linked ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm">{t("linkedTo", { bot: `@${status.botUsername}` })}</p>
            <Button variant="outline" size="sm" disabled={busy} onClick={() => run(() => sendTelegramTest() as Promise<Result>, t("testSent"))}>
              <Send className="h-4 w-4 mr-2" />
              {t("sendTest")}
            </Button>
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => run(() => disconnectTelegram() as Promise<Result>, t("disconnected"))}>
              {t("disconnect")}
            </Button>
          </div>
        ) : status.linkUrl ? (
          <div className="space-y-2 text-sm">
            <p>{t("step2")}</p>
            <a className="underline font-medium break-all" href={status.linkUrl} target="_blank" rel="noreferrer">
              {status.linkUrl}
            </a>
            <p className="text-muted-foreground flex items-center gap-2">
              <Loader2 className="h-3 w-3 animate-spin" /> {t("waitingForStart")}
            </p>
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => run(() => disconnectTelegram() as Promise<Result>)}>
              {t("cancel")}
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            <ol className="list-decimal pl-5 text-sm space-y-1 text-muted-foreground">
              <li>{t("botFather1")}</li>
              <li>{t("botFather2")}</li>
              <li>{t("botFather3")}</li>
            </ol>
            <Label htmlFor="telegram-token">{t("tokenLabel")}</Label>
            <div className="flex gap-2">
              <Input
                id="telegram-token"
                type="password"
                autoComplete="off"
                value={token}
                placeholder="123456789:AA…"
                onChange={(e) => setToken(e.target.value)}
              />
              <Button
                disabled={busy || !token.trim()}
                onClick={async () => {
                  if (await run(() => connectTelegramBot(token) as Promise<Result>)) setToken("");
                }}
              >
                {busy && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                {t("connect")}
              </Button>
            </div>
          </div>
        )}
      </section>

      <section className="space-y-2">
        <h4 className="font-medium">{t("followUp")}</h4>
        <p className="text-sm text-muted-foreground">{t("followUpHelp")}</p>
        <div className="flex items-center gap-2">
          <Input
            type="number"
            min={2}
            max={30}
            className="w-24"
            value={days}
            onChange={(e) => setDays(e.target.value)}
            aria-label={t("followUpDays")}
          />
          <span className="text-sm">{t("days")}</span>
          <Button
            variant="outline"
            size="sm"
            disabled={busy || Number(days) === status.followUpDays}
            onClick={() => run(() => setFollowUpDays(Number(days)) as Promise<Result>, t("saved"))}
          >
            {t("save")}
          </Button>
        </div>
      </section>

      <section className="space-y-1 text-sm text-muted-foreground">
        <h4 className="font-medium text-foreground">{t("whatYouGet")}</h4>
        <p>• {t("getNewJobs")}</p>
        <p>• {t("getFollowUps")}</p>
        <p>• {t("getInterviews")}</p>
        <p>• {t("getHours")}</p>
      </section>
    </div>
  );
}

export default CampaignSettings;
