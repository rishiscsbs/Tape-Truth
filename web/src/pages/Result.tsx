import { useParams } from "react-router-dom";
import { Card, LoadError, Page, Skeletons, TONE, VerdictTag } from "../components/ui";
import { reasonText, t } from "../i18n";
import { api, useLoad } from "../lib/api";

export default function Result() {
  const id = useParams().id!;
  const { data, error, reload } = useLoad(() => api.record(id), [id]);
  if (error) return <Page back title={t("rec.title")}><LoadError error={error} retry={reload} /></Page>;
  if (!data) return <Page><Skeletons /></Page>;
  return (
    <Page back title={data.plate}>
      <Card glow={TONE[data.verdict]} className="space-y-3 p-6">
        <VerdictTag verdict={data.verdict} />
        <ul>{data.result.reasons.map((r) => <li key={r.code}>{reasonText(r)}</li>)}</ul>
      </Card>
    </Page>
  );
}
