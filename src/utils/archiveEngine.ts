import {
  ALL_COLLECTION_NAMES,
  type ArchiveDataset,
  type CharacterVersion,
  type ProfileSectionsMap,
  type Relationship,
  SECTION_DEFINITIONS,
  type SectionKey,
  type Work,
  createEmptyDataset,
  createEmptySections,
} from '../types/archive';

const ARCHIVE_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export function isValidArchiveId(id: string): boolean {
  return typeof id === 'string' && ARCHIVE_ID_REGEX.test(id);
}

export function makeArchiveId(prefix: string): string {
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'rec';
  const rand = Math.random().toString(36).slice(2, 10);
  const stamp = Date.now().toString(36);
  return `${safePrefix}_${stamp}_${rand}`;
}

const SAFE_RASTER_DATA_URL_REGEX = /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/;

export function isSafeHttpOrAssetUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('data:')) {
    return trimmed.length <= 350000 && SAFE_RASTER_DATA_URL_REGEX.test(trimmed);
  }
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/')) {
    return !trimmed.startsWith('//');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function clampString(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

export function clampStringArray(value: unknown, maxItems: number, maxItemLen = 160): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const item of value) {
    if (typeof item === 'string') {
      const cleaned = item.trim().slice(0, maxItemLen);
      if (cleaned) out.push(cleaned);
    }
    if (out.length >= maxItems) break;
  }
  return out;
}

export interface GlobalSearchMatch {
  kind: 'version' | 'work' | 'universe' | 'organization';
  id: string;
  title: string;
  subtitle: string;
  matchedBy: string;
  versionId?: string;
  workId?: string;
  universeId?: string;
}

export function searchArchive(dataset: ArchiveDataset, rawQuery: string): GlobalSearchMatch[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [];

  const matches: GlobalSearchMatch[] = [];
  const universeMap = new Map(dataset.universes.map((u) => [u.id, u]));
  const franchiseMap = new Map(dataset.franchises.map((f) => [f.id, f]));
  const workMap = new Map(dataset.works.map((w) => [w.id, w]));
  const orgMap = new Map(dataset.organizations.map((o) => [o.id, o]));
  const charMap = new Map(dataset.characters.map((c) => [c.id, c]));

  for (const version of dataset.characterVersions) {
    const identity = charMap.get(version.characterId);
    const universe = universeMap.get(version.universeId);
    const franchise = franchiseMap.get(version.franchiseId);
    const versionAliases = dataset.aliases.filter(
      (a) => a.versionId === version.id || (a.characterId === version.characterId && !a.versionId),
    );
    const versionWorks = dataset.appearances
      .filter((ap) => ap.versionId === version.id)
      .map((ap) => workMap.get(ap.workId))
      .filter((w): w is Work => Boolean(w));
    const versionOrgs = version.organizationIds
      .map((oid) => orgMap.get(oid))
      .filter((o): o is NonNullable<typeof o> => Boolean(o));

    let matchedBy = '';
    if (
      version.displayNameZh.toLowerCase().includes(q) ||
      version.displayNameEn.toLowerCase().includes(q) ||
      version.originalName.toLowerCase().includes(q) ||
      (identity &&
        (identity.canonicalNameZh.toLowerCase().includes(q) ||
          identity.canonicalNameEn.toLowerCase().includes(q) ||
          identity.originalName.toLowerCase().includes(q)))
    ) {
      matchedBy = '人物姓名 / 身份';
    } else if (version.versionLabel.toLowerCase().includes(q)) {
      matchedBy = '人物版本';
    } else {
      const hitAlias = versionAliases.find((a) => a.name.toLowerCase().includes(q));
      if (hitAlias) {
        matchedBy = `别名：${hitAlias.name}`;
      } else if (identity && identity.mantleOrTitle.toLowerCase().includes(q)) {
        matchedBy = `称号：${identity.mantleOrTitle}`;
      } else {
        const hitOrg = versionOrgs.find(
          (o) => o.nameZh.toLowerCase().includes(q) || o.nameEn.toLowerCase().includes(q),
        );
        if (hitOrg) {
          matchedBy = `组织：${hitOrg.nameZh || hitOrg.nameEn}`;
        } else {
          const hitWork = versionWorks.find(
            (w) => w.titleZh.toLowerCase().includes(q) || w.titleEn.toLowerCase().includes(q),
          );
          if (hitWork) {
            matchedBy = `作品：${hitWork.titleZh || hitWork.titleEn}`;
          } else if (
            universe &&
            (universe.nameZh.toLowerCase().includes(q) ||
              universe.nameEn.toLowerCase().includes(q) ||
              universe.designation.toLowerCase().includes(q))
          ) {
            matchedBy = `宇宙：${universe.nameZh || universe.nameEn}`;
          } else if (
            franchise &&
            (franchise.nameZh.toLowerCase().includes(q) || franchise.nameEn.toLowerCase().includes(q))
          ) {
            matchedBy = `系列：${franchise.nameZh || franchise.nameEn}`;
          }
        }
      }
    }

    if (matchedBy) {
      matches.push({
        kind: 'version',
        id: version.id,
        versionId: version.id,
        title: `${version.displayNameZh || version.displayNameEn} · ${version.versionLabel}`,
        subtitle: [version.displayNameEn, universe?.nameZh || universe?.nameEn, version.primaryMedium]
          .filter(Boolean)
          .join(' · '),
        matchedBy,
      });
    }
  }

  for (const work of dataset.works) {
    if (work.titleZh.toLowerCase().includes(q) || work.titleEn.toLowerCase().includes(q)) {
      matches.push({
        kind: 'work',
        id: work.id,
        workId: work.id,
        title: work.titleZh || work.titleEn,
        subtitle: [work.titleEn, work.workType, work.releaseYear].filter(Boolean).join(' · '),
        matchedBy: '作品档案',
      });
    }
  }

  for (const universe of dataset.universes) {
    if (
      universe.nameZh.toLowerCase().includes(q) ||
      universe.nameEn.toLowerCase().includes(q) ||
      universe.designation.toLowerCase().includes(q)
    ) {
      matches.push({
        kind: 'universe',
        id: universe.id,
        universeId: universe.id,
        title: universe.nameZh || universe.nameEn,
        subtitle: [universe.nameEn, universe.designation].filter(Boolean).join(' · '),
        matchedBy: '宇宙世界观',
      });
    }
  }

  for (const org of dataset.organizations) {
    if (org.nameZh.toLowerCase().includes(q) || org.nameEn.toLowerCase().includes(q)) {
      matches.push({
        kind: 'organization',
        id: org.id,
        universeId: org.universeId,
        title: org.nameZh || org.nameEn,
        subtitle: org.nameEn,
        matchedBy: '组织 / 阵营',
      });
    }
  }

  return matches.slice(0, 24);
}

export function getVersionsForCharacter(dataset: ArchiveDataset, characterId: string): CharacterVersion[] {
  return dataset.characterVersions.filter((v) => v.characterId === characterId);
}

export function getCharactersInWork(dataset: ArchiveDataset, workId: string): Array<{
  version: CharacterVersion;
  role: string;
  notes: string;
}> {
  const versionMap = new Map(dataset.characterVersions.map((v) => [v.id, v]));
  const seen = new Set<string>();
  const results: Array<{version: CharacterVersion; role: string; notes: string}> = [];

  for (const ap of dataset.appearances) {
    if (ap.workId !== workId) continue;
    const version = versionMap.get(ap.versionId);
    if (!version || seen.has(version.id)) continue;
    seen.add(version.id);
    results.push({version, role: ap.role, notes: ap.notes});
  }

  for (const version of dataset.characterVersions) {
    if (version.firstAppearanceWorkId === workId && !seen.has(version.id)) {
      seen.add(version.id);
      results.push({version, role: '首次登场', notes: ''});
    }
  }

  return results;
}

export function getBidirectionalRelationships(
  dataset: ArchiveDataset,
  versionId: string,
): Array<{
  relationship: Relationship;
  direction: 'outgoing' | 'incoming';
  linkedVersion?: CharacterVersion;
  otherName: string;
}> {
  const versionMap = new Map(dataset.characterVersions.map((v) => [v.id, v]));
  const results: Array<{
    relationship: Relationship;
    direction: 'outgoing' | 'incoming';
    linkedVersion?: CharacterVersion;
    otherName: string;
  }> = [];

  for (const rel of dataset.relationships) {
    if (rel.sourceVersionId === versionId) {
      const target = rel.targetVersionId ? versionMap.get(rel.targetVersionId) : undefined;
      results.push({
        relationship: rel,
        direction: 'outgoing',
        linkedVersion: target,
        otherName: target ? `${target.displayNameZh || target.displayNameEn} (${target.versionLabel})` : rel.targetDisplayName,
      });
    } else if (rel.targetVersionId === versionId) {
      const source = versionMap.get(rel.sourceVersionId);
      results.push({
        relationship: rel,
        direction: 'incoming',
        linkedVersion: source,
        otherName: source ? `${source.displayNameZh || source.displayNameEn} (${source.versionLabel})` : rel.sourceVersionId,
      });
    }
  }

  return results;
}

/**
 * Merges AI-researched sections into an existing CharacterVersion while strictly protecting
 * any section that has been manually edited by the curator unless explicitly allowed in allowOverwriteKeys.
 */
export function mergeResearchSections(
  existingSections: ProfileSectionsMap,
  manuallyEditedSections: SectionKey[],
  incomingSections: Partial<ProfileSectionsMap>,
  allowOverwriteKeys: SectionKey[] = [],
): {
  merged: ProfileSectionsMap;
  appliedKeys: SectionKey[];
  protectedKeys: SectionKey[];
} {
  const merged: ProfileSectionsMap = {...createEmptySections(), ...existingSections};
  const manualSet = new Set<SectionKey>(manuallyEditedSections);
  const overrideSet = new Set<SectionKey>(allowOverwriteKeys);
  const appliedKeys: SectionKey[] = [];
  const protectedKeys: SectionKey[] = [];

  for (const def of SECTION_DEFINITIONS) {
    const key = def.key;
    const incoming = incomingSections[key];
    if (!incoming) continue;

    if (manualSet.has(key) && !overrideSet.has(key)) {
      protectedKeys.push(key);
      continue;
    }

    const content = clampString(incoming.content, 12000);
    merged[key] = {
      content,
      status: content ? incoming.status || 'partial' : 'missing',
      evidenceLevel: incoming.evidenceLevel || 'community',
      verificationNote: clampString(incoming.verificationNote, 400) || (content ? '' : '待补充可靠资料'),
    };
    appliedKeys.push(key);
  }

  return {merged, appliedKeys, protectedKeys};
}

export interface ArchiveBackupFile {
  schemaVersion: 1;
  exportedAt: string;
  app: 'Character Archive';
  counts: Record<string, number>;
  data: ArchiveDataset;
}

export function buildArchiveBackup(dataset: ArchiveDataset): ArchiveBackupFile {
  const counts: Record<string, number> = {};
  for (const name of ALL_COLLECTION_NAMES) {
    counts[name] = dataset[name].length;
  }
  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    app: 'Character Archive',
    counts,
    data: dataset,
  };
}

export function parseArchiveBackup(rawJson: string): {ok: true; dataset: ArchiveDataset} | {ok: false; error: string} {
  try {
    const parsed = JSON.parse(rawJson) as Partial<ArchiveBackupFile>;
    if (!parsed || typeof parsed !== 'object' || !parsed.data || typeof parsed.data !== 'object') {
      return {ok: false, error: '备份文件格式无效：缺少顶层 data 字段。'};
    }
    const dataset = createEmptyDataset();
    for (const colName of ALL_COLLECTION_NAMES) {
      const items = (parsed.data as unknown as Record<string, unknown>)[colName];
      if (items !== undefined && !Array.isArray(items)) {
        return {ok: false, error: `备份文件字段 ${colName} 必须为数组。`};
      }
      if (Array.isArray(items)) {
        for (const entry of items) {
          if (!entry || typeof entry !== 'object' || !isValidArchiveId(String((entry as {id?: string}).id || ''))) {
            return {ok: false, error: `集合 ${colName} 中包含无效记录 ID。`};
          }
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (dataset as any)[colName] = items;
      }
    }
    return {ok: true, dataset};
  } catch {
    return {ok: false, error: '无法解析 JSON 文件，请检查文件是否完整。'};
  }
}

export function getProfileCompleteness(version: CharacterVersion): {filled: number; total: number; verified: number} {
  let filled = 0;
  let verified = 0;
  for (const def of SECTION_DEFINITIONS) {
    const sec = version.sections[def.key];
    if (sec && sec.content.trim().length > 0 && sec.status !== 'missing') {
      filled += 1;
      if (sec.status === 'verified') verified += 1;
    }
  }
  return {filled, total: SECTION_DEFINITIONS.length, verified};
}
