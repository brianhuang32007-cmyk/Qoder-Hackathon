/**
 * Tiny text lookup for the onboarding flow. All UI text lives in
 * text.en.json. When the app's shared i18n (web/src/i18n) is ready, these
 * keys can move there and t() can be swapped for the app's helper.
 */
import en from './text.en.json';

type Dict = { [key: string]: unknown };

function lookup(key: string): unknown {
  return key.split('.').reduce<unknown>(
    (node, part) => (node && typeof node === 'object' ? (node as Dict)[part] : undefined),
    en as Dict,
  );
}

/** Text for a dotted key, with {name} placeholders filled. Falls back to the key itself. */
export function t(key: string, vars?: Record<string, string | number>): string {
  const value = lookup(key);
  if (typeof value !== 'string') return key;
  if (!vars) return value;
  return value.replace(/\{(\w+)\}/g, (_m, name: string) => String(vars[name] ?? ''));
}

/** A list of strings at a key (for example suggestion chips). */
export function tList(key: string): string[] {
  const value = lookup(key);
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
}

/** Languages on the picker, each written in its own name and script. */
export const LANGUAGES: { code: string; name: string; speechLang: string; ready: boolean }[] = [
  { code: 'en', name: 'English', speechLang: 'en', ready: true },
  { code: 'es', name: 'Español', speechLang: 'es', ready: false },
  { code: 'zh', name: '中文', speechLang: 'zh', ready: false },
  { code: 'vi', name: 'Tiếng Việt', speechLang: 'vi', ready: false },
  { code: 'tl', name: 'Filipino', speechLang: 'fil', ready: false },
  { code: 'sw', name: 'Kiswahili', speechLang: 'sw', ready: false },
  { code: 'hi', name: 'हिन्दी', speechLang: 'hi', ready: false },
  { code: 'ar', name: 'العربية', speechLang: 'ar', ready: false },
];
