import { useEffect, useRef, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { LoadError, Page, Skeletons } from "../components/ui";
import { t } from "../i18n";
import { ApiError } from "../lib/api";
import { getPending, runPending } from "../lib/flow";

export default function Analyze() {
  const nav = useNavigate();
  const [scan] = useState(getPending);
  const [error, setError] = useState<ApiError | null>(null);
  const [attempt, setAttempt] = useState(0);
  const started = useRef(-1);

  useEffect(() => {
    if (!scan || started.current === attempt) return; // StrictMode runs effects twice; send once
    started.current = attempt;
    setError(null);
    runPending(scan).then(
      (to) => nav(to, { replace: true, state: { fresh: true } }),
      (e) => setError(e instanceof ApiError ? e : new ApiError(-1, "")),
    );
  }, [scan, attempt, nav]);

  if (!scan) return <Navigate to="/scan" replace />;
  return (
    <Page title={t("an.title")}>
      {error ? <LoadError error={error} retry={() => setAttempt((n) => n + 1)} /> : <Skeletons />}
    </Page>
  );
}
