import { Camera } from "lucide-react";
import { Navigate, useNavigate } from "react-router-dom";
import { Card, GlowButton, Page } from "../components/ui";
import { reasonText, t } from "../i18n";
import { getRetake } from "../lib/flow";

/** Photos were not good enough to judge; nothing was stored. */
export default function Retake() {
  const nav = useNavigate();
  const res = getRetake();
  if (!res) return <Navigate to="/scan" replace />;
  return (
    <Page title={t("v.RETAKE")}>
      <Card glow="amber" className="p-5">
        <h2 className="text-2xl font-medium text-amber">{t("res.retakeT")}</h2>
        <ul className="mt-4 space-y-3 text-lg">
          {res.reasons.map((r) => <li key={r.code} className="rounded-2xl bg-amber/10 p-4">{reasonText(r)}</li>)}
        </ul>
      </Card>
      <GlowButton tone="amber" className="mt-5 w-full" onClick={() => nav("/scan", { replace: true })}><Camera />{t("res.again")}</GlowButton>
    </Page>
  );
}
