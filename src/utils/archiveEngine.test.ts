import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildArchiveBackup,
  getBidirectionalRelationships,
  getCharactersInWork,
  getProfileCompleteness,
  getVersionsForCharacter,
  isSafeHttpOrAssetUrl,
  isValidArchiveId,
  mergeResearchSections,
  parseArchiveBackup,
  searchArchive,
} from './archiveEngine';
import {createSampleArchiveDataset} from '../data/sampleArchive';
import {createEmptySections} from '../types/archive';

test('version management keeps Peter Parker versions distinct from Miles Morales identity', () => {
  const sample = createSampleArchiveDataset('owner_test');
  const peterVersions = getVersionsForCharacter(sample, 'char_peter_parker');
  const milesVersions = getVersionsForCharacter(sample, 'char_miles_morales');

  assert.equal(peterVersions.length, 2);
  assert.equal(milesVersions.length, 1);
  assert.notEqual(peterVersions[0].universeId, peterVersions[1].universeId);
  assert.notEqual(peterVersions[0].characterId, milesVersions[0].characterId);
});

test('global search matches names, aliases, works, universes, and organizations', () => {
  const sample = createSampleArchiveDataset('owner_test');

  const byAlias = searchArchive(sample, 'Muad\'Dib');
  assert.ok(byAlias.some((m) => m.versionId === 'ver_paul_villeneuve' && m.matchedBy.includes('别名')));

  const byOrg = searchArchive(sample, 'Avengers');
  assert.ok(byOrg.some((m) => m.versionId === 'ver_peter_mcu' && m.matchedBy.includes('组织')));

  const byWork = searchArchive(sample, 'No Way Home');
  assert.ok(byWork.some((m) => m.kind === 'work'));
  assert.ok(byWork.some((m) => m.versionId === 'ver_peter_mcu'));
});

test('bidirectional linking resolves characters in a work and incoming/outgoing relationships', () => {
  const sample = createSampleArchiveDataset('owner_test');
  const nwhChars = getCharactersInWork(sample, 'work_nwh');
  assert.ok(nwhChars.some((entry) => entry.version.id === 'ver_peter_mcu'));
  assert.ok(nwhChars.some((entry) => entry.version.id === 'ver_peter_raimi'));

  const raimiRels = getBidirectionalRelationships(sample, 'ver_peter_raimi');
  assert.ok(raimiRels.some((r) => r.linkedVersion?.id === 'ver_peter_mcu'));
});

test('AI research merge strictly protects manually edited sections unless explicitly overridden', () => {
  const existing = createEmptySections();
  existing.overview = {
    content: 'Curator handcrafted overview prose.',
    status: 'verified',
    evidenceLevel: 'official',
  };
  existing.biography = {
    content: '',
    status: 'missing',
    evidenceLevel: 'primary_work',
  };

  const incoming = {
    overview: {
      content: 'AI replacement overview.',
      status: 'partial' as const,
      evidenceLevel: 'community' as const,
    },
    biography: {
      content: 'AI researched biography.',
      status: 'verified' as const,
      evidenceLevel: 'primary_work' as const,
    },
  };

  const result = mergeResearchSections(existing, ['overview'], incoming, []);
  assert.equal(result.merged.overview.content, 'Curator handcrafted overview prose.');
  assert.equal(result.merged.biography.content, 'AI researched biography.');
  assert.deepEqual(result.protectedKeys, ['overview']);
  assert.deepEqual(result.appliedKeys, ['biography']);

  const overrideResult = mergeResearchSections(existing, ['overview'], incoming, ['overview']);
  assert.equal(overrideResult.merged.overview.content, 'AI replacement overview.');
});

test('security validators block unsafe URLs, invalid IDs, and malformed backups', () => {
  assert.equal(isSafeHttpOrAssetUrl('https://www.marvel.com/characters'), true);
  assert.equal(isSafeHttpOrAssetUrl('/src/assets/images/test.jpg'), true);
  assert.equal(isSafeHttpOrAssetUrl('data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA='), true);
  assert.equal(isSafeHttpOrAssetUrl('data:image/svg+xml;base64,PHN2Zy8+'), false);
  assert.equal(isSafeHttpOrAssetUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpOrAssetUrl('data:text/html,<script>alert(1)</script>'), false);

  assert.equal(isValidArchiveId('ver_peter_mcu'), true);
  assert.equal(isValidArchiveId('bad/../../id'), false);
  assert.equal(isValidArchiveId('a'.repeat(129)), false);

  const sample = createSampleArchiveDataset('owner_test');
  const backup = buildArchiveBackup(sample);
  const parsed = parseArchiveBackup(JSON.stringify(backup));
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.dataset.characterVersions.length, sample.characterVersions.length);
  }

  const badBackup = parseArchiveBackup('{"data":{"characters":[{"id":"bad/../id"}]}}');
  assert.equal(badBackup.ok, false);

  const completeness = getProfileCompleteness(sample.characterVersions[0]);
  assert.equal(completeness.total, 14);
  assert.ok(completeness.filled > 0 && completeness.filled < 14);
});
