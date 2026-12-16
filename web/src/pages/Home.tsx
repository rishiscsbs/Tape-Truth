import { ScanLine } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { GlowButton, Page } from "../components/ui";
import { t, useLang } from "../i18n";

export default function Home() {
  useLang();
  const nav = useNavigate();
  return (
    <Page>
      <h1 className="text-4xl font-extrabold leading-tight tracking-tight">{t("home.title")}</h1>
      <p className="mt-3 text-lg text-slate-300">{t("home.sub")}</p>
      <GlowButton className="mt-6 w-full" onClick={() => nav("/scan")}><ScanLine />{t("home.start")}</GlowButton>
    </Page>
  );
}
