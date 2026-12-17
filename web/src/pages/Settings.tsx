import { Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Card, Chip, errorText, GlowButton, Page, toast } from "../components/ui";
import { LANGS, setLang, t, useLang } from "../i18n";
import { api, useLoad, type ApiError } from "../lib/api";
import { getSettings, saveSettings } from "../lib/settings";

export default function SettingsPage() {
  const lang = useLang();
  const [s, setS] = useState(getSettings);
  const [adding, setAdding] = useState(false);
  const health = useLoad(api.health, []);
  const devices = useLoad(api.devices, []);

  const update = (patch: Partial<typeof s>) => {
    saveSettings(patch);
    setS(getSettings());
  };
  const toggleGps = () => {
    if (s.gps) return update({ gps: false });
    navigator.geolocation?.getCurrentPosition(() => update({ gps: true }), () => toast(t("set.gpsDenied"), "red"));
  };
  const addDevice = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      const d = await api.addDevice({ model: String(f.get("model")), flash_gap_mm: Number(f.get("gap")) });
      update({ deviceId: d.id, targetM: d.target_distance_m });
      devices.reload();
      setAdding(false);
      toast(t("set.added"));
    } catch (err) {
      toast(errorText(err as ApiError), "red");
    }
  };

  return (
    <Page title={t("set.title")}>
      <div className="space-y-4">
        <Card className="p-5">
          <p className="label">{t("set.lang")}</p>
          <div className="flex flex-wrap gap-2">
            {LANGS.map(([code, name]) => <Chip key={code} active={code === lang} onClick={() => setLang(code)}>{name}</Chip>)}
          </div>
        </Card>

        <Card className="p-5" glow={health.data ? "green" : health.error ? "red" : undefined}>
          <p className="label">{t("set.server")}</p>
          <p className="text-lg font-bold">{health.data ? t("set.ok", { v: health.data.version }) : health.error ? t("set.down") : t("common.loading")}</p>
          <form
            className="mt-4"
            onSubmit={(e) => {
              e.preventDefault();
              update({ token: String(new FormData(e.currentTarget).get("token")).trim() });
              devices.reload();
              toast(t("set.saved"));
            }}
          >
            <label className="label" htmlFor="token">{t("set.token")}</label>
            <div className="flex gap-2">
              <input id="token" name="token" type="password" autoComplete="off" defaultValue={s.token} className="field min-w-0" aria-describedby="token-hint" />
              <GlowButton ghost type="submit">{t("set.save")}</GlowButton>
            </div>
            <p id="token-hint" className="mt-2 text-fg-3">{t("set.tokenHint")}</p>
          </form>
        </Card>

        <Card className="p-5">
          <button role="switch" aria-checked={s.gps} onClick={toggleGps} className="flex min-h-12 w-full items-center justify-between gap-4 text-left text-lg font-semibold">
            {t("set.gps")}
            <span className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${s.gps ? "bg-accent" : "bg-night-600"}`}>
              <span className={`absolute left-1 top-1 h-6 w-6 rounded-full bg-white transition-transform ${s.gps ? "translate-x-6" : ""}`} />
            </span>
          </button>
        </Card>

        <Card className="p-5">
          <label className="label" htmlFor="device">{t("set.device")}</label>
          {devices.error && <p className="mb-2 text-neon">{errorText(devices.error)}</p>}
          <select
            id="device"
            className="field"
            value={s.deviceId ?? ""}
            onChange={(e) => {
              const d = devices.data?.find((x) => x.id === Number(e.target.value));
              update({ deviceId: d?.id ?? null, targetM: d?.target_distance_m ?? 2 });
            }}
          >
            <option value="">{t("set.deviceDefault")}</option>
            {devices.data?.map((d) => <option key={d.id} value={d.id}>{d.model} ({d.target_distance_m} m)</option>)}
          </select>
          {adding ? (
            <form onSubmit={addDevice} className="mt-4 space-y-3">
              <label className="block"><span className="label">{t("set.model")}</span><input name="model" required maxLength={80} className="field" /></label>
              <label className="block"><span className="label">{t("set.gap")}</span><input name="gap" type="number" inputMode="decimal" step="0.1" min="0.1" max="100" required className="field" /></label>
              <GlowButton tone="green" type="submit" className="w-full">{t("set.save")}</GlowButton>
            </form>
          ) : (
            <GlowButton ghost className="mt-3 w-full" onClick={() => setAdding(true)}><Plus />{t("set.addDevice")}</GlowButton>
          )}
        </Card>
      </div>
    </Page>
  );
}
