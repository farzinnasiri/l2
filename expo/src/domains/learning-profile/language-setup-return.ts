import { localValue } from '@/platform/storage/local-value';
import type { LanguageCode } from '@shared/learning-profile/languages';

const key = 'l2-language-setup-return';

export function rememberLanguageSetupReturn(language: LanguageCode) {
  try { localValue.set(key, language); } catch {}
}

export function languageSetupReturn() {
  try { return localValue.get(key); } catch { return null; }
}

export function clearLanguageSetupReturn() {
  try { localValue.remove(key); } catch {}
}
