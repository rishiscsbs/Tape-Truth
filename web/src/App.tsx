import { useEffect, useState } from "react";
import { t } from "./i18n";

export default function App() {
  const [status, setStatus] = useState(t("health.checking"));

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((j) => setStatus(t("health.ok", { version: j.version })))
      .catch(() => setStatus(t("health.down")));
  }, []);

  return (
    <main style={{ fontFamily: "system-ui", padding: 16 }}>
      <h1>{t("app.title")}</h1>
      <p>{status}</p>
    </main>
  );
}
