"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Download, History, Loader2, Upload } from "lucide-react";
import { format } from "date-fns";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../ui/alert-dialog";
import { toastError, toastSuccess } from "@/lib/toast";
import { useTranslations } from "next-intl";

interface PreflightResult {
  manifest: {
    formatVersion: number;
    appVersion: string;
    exportedAt: string;
    sourceEmail: string;
    counts: Record<string, number>;
  };
  emailMatches: boolean;
  targetIsEmpty: boolean;
  targetCounts: Record<string, number>;
}

interface SnapshotInfo {
  id: string;
  exportedAt: string;
  appVersion: string;
  counts: Record<string, number>;
  sizeBytes: number;
}

function CountGrid({ counts }: { counts: Record<string, number> }) {
  const t = useTranslations("DataSettings");
  const rows = Object.entries(counts).filter(([, n]) => n > 0);
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">{t("nothing")}</p>;
  return (
    <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
      {rows.map(([model, n]) => (
        <div key={model} className="flex justify-between gap-2">
          <span className="text-muted-foreground">{model}</span>
          <span className="font-medium tabular-nums">{n}</span>
        </div>
      ))}
    </div>
  );
}

async function fetchSnapshots(): Promise<SnapshotInfo[] | null> {
  try {
    const res = await fetch("/api/backup/snapshots");
    return res.ok ? ((await res.json()) as SnapshotInfo[]) : null;
  } catch {
    // A failed list is not worth a toast — the card just stays empty.
    return null;
  }
}

export default function DataSettings() {
  const t = useTranslations("DataSettings");
  const fileInput = useRef<HTMLInputElement>(null);
  const [selected, setSelected] = useState<File | null>(null);
  const [preflight, setPreflight] = useState<PreflightResult | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [snapshots, setSnapshots] = useState<SnapshotInfo[]>([]);
  const [restoring, setRestoring] = useState<SnapshotInfo | null>(null);

  const applySnapshots = useCallback((list: SnapshotInfo[] | null) => {
    if (list) setSnapshots(list);
  }, []);

  const loadSnapshots = useCallback(async () => {
    applySnapshots(await fetchSnapshots());
  }, [applySnapshots]);

  useEffect(() => {
    fetchSnapshots().then(applySnapshots);
  }, [applySnapshots]);

  const runRollback = async () => {
    if (!restoring) return;
    const snapshotId = restoring.id;
    setRestoring(null);
    setBusy(true);
    try {
      const res = await fetch("/api/backup/rollback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ snapshotId }),
      });
      const json = await res.json();
      if (!res.ok) {
        toastError(json.error, t("rollbackFailed"));
        return;
      }
      toastSuccess(
        t("yourDataHasBeenRolled"),
        t("rollbackComplete"),
      );
      await loadSnapshots();
    } catch {
      toastError(t("couldNotReachTheServer"), t("rollbackFailed"));
    } finally {
      setBusy(false);
    }
  };

  const destroyed = preflight
    ? Object.entries(preflight.targetCounts).filter(([, n]) => n > 0)
    : [];

  const onSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setPreflight(null);
    setSelected(file);
    if (!file) return;

    setBusy(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/backup/import/preflight", { method: "POST", body });
      const json = await res.json();
      if (!res.ok) {
        toastError(json.error, t("couldNotReadThatBackup"));
        return;
      }
      setPreflight(json as PreflightResult);
    } catch {
      toastError(t("couldNotReachTheServer"), t("couldNotReadThatBackup"));
    } finally {
      setBusy(false);
    }
  };

  const runImport = async () => {
    if (!selected) return;
    setConfirming(false);
    setBusy(true);
    try {
      const body = new FormData();
      body.append("file", selected);
      body.append("confirmWipe", "true");
      const res = await fetch("/api/backup/import", { method: "POST", body });
      const json = await res.json();
      if (!res.ok) {
        toastError(json.error, t("importFailed"));
        return;
      }
      const total = Object.values(json.counts as Record<string, number>).reduce(
        (sum, n) => sum + n,
        0,
      );
      // Naming the snapshot is the whole point of taking one — a safety net
      // the user does not know exists is not a safety net.
      toastSuccess(
        `Restored ${total} rows and ${json.filesWritten} file(s).${
          json.snapshotPath
            ? " Your previous data was saved as a snapshot you can restore below."
            : ""
        } Re-enter your AI provider API keys, reissue MCP tokens, and reload the page.`,
        t("importComplete"),
      );
      setPreflight(null);
      setSelected(null);
      if (fileInput.current) fileInput.current.value = "";
      await loadSnapshots();
    } catch {
      toastError(t("couldNotReachTheServer"), t("importFailed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg font-medium">{t("exportYourData")}</CardTitle>
          <CardDescription>
            {t("downloadsOneZipWithEvery")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            {t("theFileContains")} <strong>{t("noApiKeys")}</strong>{t("noMcpTokensAndNo")}
            <strong> {t("fullText")}</strong> {t("ofEveryJobDescriptionNote")}
          </p>
          <Button asChild>
            <a href="/api/backup/export" download>
              <Download className="mr-2 h-4 w-4" />
              {t("downloadBackup")}
            </a>
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg font-medium">{t("importABackup")}</CardTitle>
          <CardDescription>
            {t("replacesEverythingOnThisAccount")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="backup-file">{t("backupFile")}</Label>
            <Input
              id="backup-file"
              ref={fileInput}
              type="file"
              accept=".zip,application/zip"
              onChange={onSelect}
              disabled={busy}
            />
          </div>

          {busy && !preflight && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              {t("readingBackup")}
            </p>
          )}

          {preflight && (
            <div className="space-y-3 rounded-md border p-4">
              <div className="text-sm">
                <p>
                  {t("exported")}{" "}
                  {format(new Date(preflight.manifest.exportedAt), "PPp")} {t("fromJobsync")} {preflight.manifest.appVersion}
                </p>
                <p className="text-muted-foreground">
                  {t("sourceAccount", { sourceEmail: preflight.manifest.sourceEmail })}</p>
              </div>

              {!preflight.emailMatches && (
                <p className="rounded-sm bg-destructive/10 p-2 text-sm font-medium text-destructive">
                  {t("thisBackupCameFromA", { sourceEmail: preflight.manifest.sourceEmail })}</p>
              )}

              <div>
                <p className="mb-1 text-sm font-medium">{t("backupContains")}</p>
                <CountGrid counts={preflight.manifest.counts} />
              </div>

              <Button
                variant="destructive"
                onClick={() => setConfirming(true)}
                disabled={busy}
              >
                <Upload className="mr-2 h-4 w-4" />
                {t("replaceMyDataWithThis")}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {snapshots.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg font-medium">{t("undoAnImport")}</CardTitle>
            <CardDescription>
              {t("everyImportSavesYourPrevious")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {snapshots.map((snapshot) => (
              <div
                key={snapshot.id}
                className="flex items-center justify-between gap-4 rounded-md border p-3"
              >
                <div className="min-w-0 text-sm">
                  <p className="font-medium">
                    {format(new Date(snapshot.exportedAt), "PPp")}
                  </p>
                  <p className="text-muted-foreground">
                    {snapshot.counts.Job ?? 0} {t("jobs")} {snapshot.counts.Resume ?? 0}{" "}
                    {t("resumes")} {(snapshot.sizeBytes / 1024 / 1024).toFixed(1)} {t("mb")}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => setRestoring(snapshot)}
                >
                  <History className="mr-2 h-4 w-4" />
                  {t("restore")}
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <AlertDialog
        open={restoring !== null}
        onOpenChange={(open) => !open && setRestoring(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("rollBackToThisSnapshot")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("everythingOnThisAccountWill")}{" "}
              {restoring && format(new Date(restoring.exportedAt), "PPp")}{t("aSnapshotOfTheCurrent")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={runRollback}>
              {t("rollBack")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteThisAccountSData")}</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2">
                <p>
                  {t("thisCannotBeUndoneThe")}
                </p>
                <ul className="list-inside list-disc text-sm">
                  {destroyed.map(([model, n]) => (
                    <li key={model}>
                      {n} {model.toLowerCase()}
                      {n === 1 ? "" : "s"}
                    </li>
                  ))}
                  {destroyed.length === 0 && <li>{t("nothingThisAccountIsEmpty")}</li>}
                </ul>
                {preflight && !preflight.emailMatches && (
                  <p className="font-medium text-destructive">
                    {t("theBackupIsFromA")}
                  </p>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive-bg text-destructive-foreground hover:bg-destructive-bg/90"
              onClick={runImport}
            >
              {t("deleteEverythingAndImport")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
