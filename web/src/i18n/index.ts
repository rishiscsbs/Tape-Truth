import { useSyncExternalStore } from "react";
import en from "./en.json";
import hi from "./hi.json";
import ta from "./ta.json";

export type Key = keyof typeof en;
export type Lang = "en" | "ta" | "hi";
export const LANGS: [Lang, string][] = [["en", "English"], ["ta", "தமிழ்"], ["hi", "हिन्दी"]];

// The annotation makes the build fail if a translation is missing.
const dicts: Record<Lang, Record<Key, string>> = { en, ta, hi };
const listeners = new Set<() => void>();
const stored = localStorage.getItem("lang");
let lang: Lang = stored && stored in dicts ? (stored as Lang) : "en";
document.documentElement.lang = lang;

export function setLang(l: Lang) {
  lang = l;
  localStorage.setItem("lang", l);
  document.documentElement.lang = l;
  listeners.forEach((f) => f());
}

export const getLang = () => lang;

export function t(key: Key, vars: Record<string, string | number> = {}): string {
  return dicts[lang][key].replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
}

/** Reason text by backend code, falling back to the server's English message. */
export function reasonText(r: { code: string; message: string }): string {
  return dicts[lang][`r.${r.code}` as Key] ?? r.message;
}

function subscribe(f: () => void) {
  listeners.add(f);
  return () => void listeners.delete(f);
}

/** Re-renders the component when the language changes. */
export const useLang = (): Lang => useSyncExternalStore(subscribe, getLang);

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleString(`${lang}-IN`, { dateStyle: "medium", timeStyle: "short" });
}
