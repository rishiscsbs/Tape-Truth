import en from "./en.json";
import ta from "./ta.json";
import hi from "./hi.json";

const dicts: Record<string, Record<string, string>> = { en, ta, hi };
let lang = "en";

export function setLang(l: string) {
  if (dicts[l]) lang = l;
}

export function t(key: string, vars: Record<string, string> = {}): string {
  const s = dicts[lang][key] ?? dicts.en[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
}
