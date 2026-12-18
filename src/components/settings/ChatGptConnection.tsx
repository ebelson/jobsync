"use client";

import { useEffect, useState } from "react";
import { CheckCircle, ExternalLink, Loader2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";
import { toastError, toastSuccess } from "@/lib/toast";
import {
  disconnectChatGpt,
  finishChatGptSignIn,
  getChatGptStatus,
  startChatGptSignIn,
  type ChatGptStatus,
} from "@/actions/chatgpt.actions";
import { useTranslations } from "next-intl";

// The OAuth callback is a 127.0.0.1 address on the computer running the
// browser, where JobSync is not listening: the user copies that address
// back here and the server finishes the exchange with its PKCE verifier.
export default function ChatGptConnection() {
  const t = useTranslations("ChatGptConnection");
  const [status, setStatus] = useState<ChatGptStatus | null>(null);
  const [waitingForCallback, setWaitingForCallback] = useState(false);
  const [callbackUrl, setCallbackUrl] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getChatGptStatus().then((res) =>
      setStatus(res.success && res.data ? res.data : { connected: false }),
    );
  }, []);

  const start = async () => {
    setBusy(true);
    try {
      const res = await startChatGptSignIn();
      if (!res.success || !res.data) {
        toastError(res.message || "Could not start the ChatGPT sign-in.");
        return;
      }
      window.open(res.data.authorizeUrl, "_blank", "noopener,noreferrer");
      setCallbackUrl("");
      setWaitingForCallback(true);
    } finally {
      setBusy(false);
    }
  };

  const finish = async () => {
    setBusy(true);
    try {
      const res = await finishChatGptSignIn(callbackUrl);
      if (!res.success || !res.data) {
        toastError(res.message || "Could not finish the ChatGPT sign-in.");
        return;
      }
      setStatus(res.data);
      setWaitingForCallback(false);
      setCallbackUrl("");
      toastSuccess(t("chatgptConnectedPickItIn"));
    } finally {
      setBusy(false);
    }
  };

  const disconnect = async () => {
    setBusy(true);
    try {
      const res = await disconnectChatGpt();
      if (res.success) {
        setStatus({ connected: false });
        toastSuccess(t("chatgptDisconnected"));
      } else {
        toastError(res.message || "Could not disconnect ChatGPT.");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-base">{t("chatgptYourPlan")}</CardTitle>
          {status?.connected && (
            <Badge variant="secondary" className="gap-1">
              <CheckCircle className="h-3 w-3" />
              {t("connected")}
            </Badge>
          )}
        </div>
        <CardDescription>
          {t("signInWithChatgptTo")}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {status === null ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : status.connected && !waitingForCallback ? (
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="text-muted-foreground">
              {status.email ? `Signed in as ${status.email}` : t("signedIn")}
            </span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={start} disabled={busy}>
                {t("reconnect")}
              </Button>
              <Button size="sm" variant="outline" onClick={disconnect} disabled={busy}>
                {t("disconnect")}
              </Button>
            </div>
          </div>
        ) : !waitingForCallback ? (
          <Button size="sm" onClick={start} disabled={busy}>
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ExternalLink className="mr-2 h-4 w-4" />}
            {t("signInWithChatgpt")}
          </Button>
        ) : (
          <div className="space-y-2">
            <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
              <li>{t("approveJobsyncInTheChatgpt")}</li>
              <li>
                {t("yourBrowserThenLandsOn")} <code>http://127.0.0.1:1455/auth/callback</code>{t("thatIsExpected")}
              </li>
              <li>{t("copyThatWholeAddressAnd")}</li>
            </ol>
            <Label htmlFor="chatgpt-callback" className="sr-only">
              {t("callbackAddress")}
            </Label>
            <Textarea
              id="chatgpt-callback"
              value={callbackUrl}
              onChange={(e) => setCallbackUrl(e.target.value)}
              placeholder={t("http127001")}
              rows={3}
            />
            <div className="flex gap-2">
              <Button size="sm" onClick={finish} disabled={busy || !callbackUrl.trim()}>
                {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {t("finishSignIn")}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setWaitingForCallback(false)} disabled={busy}>
                {t("cancel")}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
