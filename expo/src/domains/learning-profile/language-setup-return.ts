import { localValue } from '@/platform/storage/local-value';
import type { LanguageCode } from '@l2/domains/learning-profile/languages';

const key = 'l2-language-setup-return';

export function rememberLanguageSetupReturn(language: LanguageCode) {
  try { localValue.set(key, language); } catch { /* The setup link also carries the language. */ }
}

export function languageSetupReturn() {
  try { return localValue.get(key); } catch { return null; }
}

export function clearLanguageSetupReturn() {
  try { localValue.remove(key); } catch { /* The setup flow can continue without local storage. */ }
}
