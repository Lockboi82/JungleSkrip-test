import { en, type Dict, type Key } from "./en";
import { es } from "./es";
import { fr } from "./fr";
import { de } from "./de";
import { pt } from "./pt";
import { zh } from "./zh";
import { ja } from "./ja";
import { ar } from "./ar";
import { hi } from "./hi";
import { ru } from "./ru";
import { ko } from "./ko";
import { vi } from "./vi";

export const LANGS = [
  { id: "en", label: "English" },
  { id: "es", label: "Español" },
  { id: "fr", label: "Français" },
  { id: "de", label: "Deutsch" },
  { id: "pt", label: "Português" },
  { id: "zh", label: "中文" },
  { id: "ja", label: "日本語" },
  { id: "ar", label: "العربية" },
  { id: "hi", label: "हिन्दी" },
  { id: "ru", label: "Русский" },
  { id: "ko", label: "한국어" },
  { id: "vi", label: "Tiếng Việt" },
] as const;

export type LangId = (typeof LANGS)[number]["id"];

const packs: Record<string, Dict> = { en, es, fr, de, pt, zh, ja, ar, hi, ru, ko, vi };

export function isLang(lang: string): lang is LangId {
  return LANGS.some((item) => item.id === lang);
}

export function dirFor(lang: string): "rtl" | "ltr" {
  return lang === "ar" ? "rtl" : "ltr";
}

export function t(lang: string, key: Key): string {
  const pack = packs[lang] ?? en;
  return pack[key] ?? en[key];
}

export type { Dict, Key };
