import { useReducedMotion } from "framer-motion";
import { ScanLine } from "lucide-react";
import { lazy } from "react";
import { useNavigate } from "react-router-dom";
import { Lazy3D } from "../components/Lazy3D";
import { Truck2D } from "../components/Truck2D";
import { GlowButton, Page } from "../components/ui";
import { t, useLang } from "../i18n";
import { hasWebGL } from "../lib/webgl";

const HeroScene = lazy(() => import("../three/HeroScene"));

export default function Home() {
  useLang();
  const nav = useNavigate();
  const still = !!useReducedMotion();
  return (
    <Page>
      <div className="relative -mx-4 h-[42dvh] min-h-64 overflow-hidden [mask-image:linear-gradient(transparent,#000_18%,#000_85%,transparent)] sm:mx-0 sm:rounded-3xl">
        <Lazy3D fallback={<Truck2D className="mx-auto h-full py-4" />}><HeroScene still={still} /></Lazy3D>
        {hasWebGL() && <p className="pointer-events-none absolute inset-x-0 bottom-6 text-center text-sm text-slate-300">{t("home.drag")}</p>}
      </div>
      <h1 className="mt-2 text-4xl font-extrabold leading-tight tracking-tight">{t("home.title")}</h1>
      <p className="mt-3 text-lg text-slate-300">{t("home.sub")}</p>
      <GlowButton className="mt-5 w-full" onClick={() => nav("/scan")}><ScanLine />{t("home.start")}</GlowButton>
    </Page>
  );
}
