import { lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import Home from "./pages/Home";

const Analyze = lazy(() => import("./pages/Analyze"));
const Fleet = lazy(() => import("./pages/Fleet"));
const Night = lazy(() => import("./pages/Night"));
const Compare = lazy(() => import("./pages/Compare"));
const Records = lazy(() => import("./pages/Records"));
const Result = lazy(() => import("./pages/Result"));
const Retake = lazy(() => import("./pages/Retake"));
const Scan = lazy(() => import("./pages/Scan"));
const Settings = lazy(() => import("./pages/Settings"));

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="scan" element={<Scan />} />
        <Route path="analyze" element={<Analyze />} />
        <Route path="result/:id" element={<Result />} />
        <Route path="night/:id" element={<Night />} />
        <Route path="records" element={<Records />} />
        <Route path="compare/:a/:b" element={<Compare />} />
        <Route path="fleet" element={<Fleet />} />
        <Route path="retake" element={<Retake />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
