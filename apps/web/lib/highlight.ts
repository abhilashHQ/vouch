import {
  bundledLanguages,
  codeToTokens,
  createCssVariablesTheme,
  type BundledLanguage,
  type ThemedToken,
} from 'shiki';

/** Keywords, strings and comments only. The colours are --shiki-* tokens in globals.css. */
export const codeTheme = createCssVariablesTheme({ name: 'app', variablePrefix: '--shiki-' });

export const languageOf = (lang: string | undefined): BundledLanguage | 'text' =>
  lang && Object.hasOwn(bundledLanguages, lang) ? (lang as BundledLanguage) : 'text';

export async function highlightLines(code: string, lang: string): Promise<ThemedToken[][]> {
  const { tokens } = await codeToTokens(code, { lang: languageOf(lang), theme: codeTheme });
  return tokens;
}
