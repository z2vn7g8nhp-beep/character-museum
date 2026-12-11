import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanFandomCitationTags,
  detectNeedsChineseTranslation,
  formatBilingualText,
  getEnglishSectionKeys,
  splitTextIntoTranslationChunks,
} from './translationUtils';
import {createEmptySections} from '../types/archive';

test('detectNeedsChineseTranslation flags English prose like the Bullseye quote', () => {
  const bullseyeQuote =
    '"Nurses, doctors... lawyers. Vigilantes, assassins. Killing people, saving people. Act like it makes a difference. Like it matters at all." —Bullseye to Daredevil[src]';
  assert.equal(detectNeedsChineseTranslation(bullseyeQuote), true);
});

test('detectNeedsChineseTranslation does not flag Chinese encyclopedia prose with English proper nouns', () => {
  const zhProse =
    '彼得·帕克（Peter Parker / Spider-Man）在 MCU（Earth-199999）中首次登场于《Captain America: Civil War》，后加入复仇者联盟。';
  assert.equal(detectNeedsChineseTranslation(zhProse), false);
});

test('detectNeedsChineseTranslation ignores very short labels or empty strings', () => {
  assert.equal(detectNeedsChineseTranslation(''), false);
  assert.equal(detectNeedsChineseTranslation('Bullseye'), false);
  assert.equal(detectNeedsChineseTranslation('MCU / Film'), false);
});

test('getEnglishSectionKeys returns only populated English sections', () => {
  const sections = createEmptySections();
  sections.overview = {
    content:
      'Benjamin Poindexter, also known as Bullseye, is a former FBI special agent with uncanny marksmanship.',
    status: 'partial',
    evidenceLevel: 'community',
    verificationNote: '',
  };
  sections.personality = {
    content: '他具有极强的不安全感与反社会倾向，依赖外部权威来维持心理稳定。',
    status: 'verified',
    evidenceLevel: 'primary_work',
    verificationNote: '',
  };
  sections.biography = {
    content: 'Born in New York, Poindexter exhibited remarkable throwing accuracy from childhood.',
    status: 'partial',
    evidenceLevel: 'community',
    verificationNote: '',
  };

  assert.deepEqual(getEnglishSectionKeys(sections), ['overview', 'biography']);
});

test('splitTextIntoTranslationChunks preserves paragraphs and splits oversized text cleanly', () => {
  const paraA = 'Paragraph one has enough words to test splitting behavior cleanly.';
  const paraB = 'Paragraph two continues the biography with additional verified details.';
  const paraC = 'Paragraph three concludes the summary of this character version.';
  const combined = `${paraA}\n\n${paraB}\n\n${paraC}`;

  const chunks = splitTextIntoTranslationChunks(combined, 100);
  assert.equal(chunks.length, 3);
  assert.equal(chunks[0], paraA);
  assert.equal(chunks[1], paraB);
  assert.equal(chunks[2], paraC);

  // Oversized single paragraph without double newlines
  const longSentence = 'Sentence one is here. '.repeat(20).trim();
  const longChunks = splitTextIntoTranslationChunks(longSentence, 120);
  assert.ok(longChunks.length >= 3);
  for (const chunk of longChunks) {
    assert.ok(chunk.length <= 120);
  }
});

test('formatBilingualText aligns matching paragraph counts and falls back gracefully on mismatch', () => {
  const aligned = formatBilingualText('Line A.\n\nLine B.', '第一段。\n\n第二段。');
  assert.equal(aligned, '第一段。\nLine A.\n\n第二段。\nLine B.');

  const mismatched = formatBilingualText('Line A.\n\nLine B.', '合并后的单段中文。');
  assert.ok(mismatched.includes('合并后的单段中文。'));
  assert.ok(mismatched.includes('─── 原文 ───'));
  assert.ok(mismatched.includes('Line A.'));
});

test('cleanFandomCitationTags strips [src] markers cleanly', () => {
  assert.equal(cleanFandomCitationTags('—Bullseye to Daredevil[src]'), '—Bullseye to Daredevil');
});
