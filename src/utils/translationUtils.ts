import {
  SECTION_DEFINITIONS,
  type ProfileSectionsMap,
  type SectionKey,
} from '../types/archive';

const CJK_REGEX = /[\u4e00-\u9fff\u3400-\u4dbf]/g;
const LATIN_WORD_REGEX = /[A-Za-z]{2,}/g;
const LATIN_CHAR_REGEX = /[A-Za-z]/g;

/**
 * Returns true if the given text is predominantly English / Latin-script prose
 * and would benefit from Simplified Chinese translation.
 */
export function detectNeedsChineseTranslation(rawText: string): boolean {
  const text = rawText.trim();
  if (text.length < 18) return false;

  const cjkCount = (text.match(CJK_REGEX) ?? []).length;
  const latinChars = (text.match(LATIN_CHAR_REGEX) ?? []).length;
  const latinWords = (text.match(LATIN_WORD_REGEX) ?? []).length;

  // Need at least a few English words to consider it translatable prose
  if (latinWords < 4 || latinChars < 16) return false;

  // If Chinese characters are already substantial compared to English words,
  // treat the section as already Chinese (possibly containing English proper nouns).
  if (cjkCount >= 12 && cjkCount >= latinWords * 0.45) {
    return false;
  }

  return latinChars > cjkCount * 3;
}

/**
 * Returns the ordered list of section keys that contain non-empty English prose.
 */
export function getEnglishSectionKeys(sections: Partial<ProfileSectionsMap>): SectionKey[] {
  const keys: SectionKey[] = [];
  for (const def of SECTION_DEFINITIONS) {
    const sec = sections[def.key];
    if (!sec || sec.status === 'missing') continue;
    if (detectNeedsChineseTranslation(sec.content || '')) {
      keys.push(def.key);
    }
  }
  return keys;
}

/**
 * Splits long encyclopedia prose into translation-friendly chunks while preserving
 * paragraph boundaries and never dropping characters.
 */
export function splitTextIntoTranslationChunks(rawText: string, maxChunkLen = 2800): string[] {
  const normalized = rawText.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];
  if (normalized.length <= maxChunkLen) return [normalized];

  const paragraphs = normalized.split(/\n{2,}/);
  const chunks: string[] = [];
  let buffer = '';

  const flushBuffer = () => {
    if (buffer.trim()) {
      chunks.push(buffer.trim());
    }
    buffer = '';
  };

  for (const para of paragraphs) {
    const trimmedPara = para.trim();
    if (!trimmedPara) continue;

    if (trimmedPara.length > maxChunkLen) {
      flushBuffer();
      // Split oversized paragraph by single newlines or sentences
      const sentences = trimmedPara.split(/(?<=[.!?。！？\n])\s+/);
      let sentenceBuf = '';
      for (const sentence of sentences) {
        if (!sentence) continue;
        if (sentence.length > maxChunkLen) {
          if (sentenceBuf.trim()) {
            chunks.push(sentenceBuf.trim());
            sentenceBuf = '';
          }
          // Hard split on whitespace near limit
          let cursor = 0;
          while (cursor < sentence.length) {
            let end = Math.min(cursor + maxChunkLen, sentence.length);
            if (end < sentence.length) {
              const lastSpace = sentence.lastIndexOf(' ', end);
              if (lastSpace > cursor + Math.floor(maxChunkLen * 0.5)) {
                end = lastSpace;
              }
            }
            const slice = sentence.slice(cursor, end).trim();
            if (slice) chunks.push(slice);
            cursor = end;
          }
        } else if (sentenceBuf && sentenceBuf.length + 1 + sentence.length > maxChunkLen) {
          chunks.push(sentenceBuf.trim());
          sentenceBuf = sentence;
        } else {
          sentenceBuf = sentenceBuf ? `${sentenceBuf} ${sentence}` : sentence;
        }
      }
      if (sentenceBuf.trim()) {
        chunks.push(sentenceBuf.trim());
      }
      continue;
    }

    if (buffer && buffer.length + 2 + trimmedPara.length > maxChunkLen) {
      flushBuffer();
      buffer = trimmedPara;
    } else {
      buffer = buffer ? `${buffer}\n\n${trimmedPara}` : trimmedPara;
    }
  }

  flushBuffer();
  return chunks;
}

/**
 * Formats an English original text and its Chinese translation into a clean
 * paragraph-aligned bilingual layout when paragraph counts match, or side-by-side blocks.
 */
export function formatBilingualText(original: string, translated: string): string {
  const origParas = original
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  const transParas = translated
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (origParas.length === 0) return translated.trim();
  if (transParas.length === 0) return original.trim();

  if (origParas.length === transParas.length) {
    return transParas.map((zh, i) => `${zh}\n${origParas[i]}`).join('\n\n');
  }

  return `${translated.trim()}\n\n─── 原文 ───\n${original.trim()}`;
}

export function cleanFandomCitationTags(text: string): string {
  return text.replace(/\[src\]/gi, '').replace(/\s+\n/g, '\n').trim();
}
