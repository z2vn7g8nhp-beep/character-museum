export type SectionKey =
  | 'overview'
  | 'identity'
  | 'appearance'
  | 'personality'
  | 'biography'
  | 'powers'
  | 'equipment'
  | 'relationships'
  | 'timeline'
  | 'appearances'
  | 'quotes'
  | 'behindTheScenes'
  | 'trivia'
  | 'sources';

export type SectionStatus = 'verified' | 'partial' | 'unverified' | 'missing';
export type EvidenceLevel = 'official' | 'primary_work' | 'community' | 'interpretation';
export type SourceType = 'official' | 'primary_work' | 'creator_interview' | 'wiki_community' | 'secondary_analysis';
export type SourceCredibility = 'verified' | 'primary' | 'community' | 'unverified';
export type MediaCategory = 'portrait' | 'still' | 'costume' | 'era' | 'user_upload';
export type VerificationStatus = 'verified' | 'partial' | 'pending_review' | 'sample';

export interface SectionDefinition {
  key: SectionKey;
  number: string;
  labelEn: string;
  labelZh: string;
  description: string;
}

export const SECTION_DEFINITIONS: SectionDefinition[] = [
  {key: 'overview', number: '01', labelEn: 'Overview', labelZh: '人物概览', description: '核心定位、角色弧光与代表性简介'},
  {key: 'identity', number: '02', labelEn: 'Identity', labelZh: '身份与基础档案', description: '真实姓名、称号、所属阵营、物种与基础设定'},
  {key: 'appearance', number: '03', labelEn: 'Appearance', labelZh: '外貌与造型', description: '外貌特征、服装演变与视觉识别要素'},
  {key: 'personality', number: '04', labelEn: 'Personality', labelZh: '性格与心理', description: '核心动机、价值观、内在冲突与心理演变'},
  {key: 'biography', number: '05', labelEn: 'Biography', labelZh: '完整人物传记', description: '该连续性版本下的完整经历与关键转折'},
  {key: 'powers', number: '06', labelEn: 'Powers & Abilities', labelZh: '能力与技能', description: '超自然能力、体能素质、专业技能与弱点限制'},
  {key: 'equipment', number: '07', labelEn: 'Weapons & Equipment', labelZh: '武器与装备', description: '标志性战衣、武器、载具与辅助装置'},
  {key: 'relationships', number: '08', labelEn: 'Relationships', labelZh: '人物关系', description: '亲友、导师、盟友、宿敌与情感羁绊'},
  {key: 'timeline', number: '09', labelEn: 'Timeline', labelZh: '人物时间线', description: '按该宇宙时间顺序排列的重要事件节点'},
  {key: 'appearances', number: '10', labelEn: 'Appearances', labelZh: '所有作品出场记录', description: '关联电影、剧集、漫画、游戏或小说章节'},
  {key: 'quotes', number: '11', labelEn: 'Quotes & Scenes', labelZh: '经典台词与场景', description: '具有代表性的对白、场景与戏剧高光'},
  {key: 'behindTheScenes', number: '12', labelEn: 'Behind the Scenes', labelZh: '幕后资料', description: '角色创作起源、选角、设计与主创访谈'},
  {key: 'trivia', number: '13', labelEn: 'Trivia', labelZh: '趣闻与冷知识', description: '彩蛋、跨作品致敬与考据补充'},
  {key: 'sources', number: '14', labelEn: 'Sources', labelZh: '资料来源', description: '官方资料、原作依据、访谈与参考来源清单'},
];

export interface ProfileSectionData {
  content: string;
  status: SectionStatus;
  evidenceLevel: EvidenceLevel;
  verificationNote?: string;
}

export type ProfileSectionsMap = Record<SectionKey, ProfileSectionData>;

export interface BaseEntity {
  id: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserVault {
  ownerId: string;
  displayName: string;
  recentlyViewedVersionIds: string[];
  seededSample: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CharacterIdentity extends BaseEntity {
  canonicalNameZh: string;
  canonicalNameEn: string;
  originalName: string;
  primaryFranchiseId: string;
  mantleOrTitle: string;
  summary: string;
  isSample: boolean;
}

export interface CharacterVersion extends BaseEntity {
  characterId: string;
  accessionCode: string;
  versionLabel: string;
  displayNameZh: string;
  displayNameEn: string;
  originalName: string;
  franchiseId: string;
  universeId: string;
  continuityId: string;
  firstAppearanceWorkId: string;
  primaryMedium: string;
  portraitUrl: string;
  portraitCaption: string;
  speciesIds: string[];
  organizationIds: string[];
  creatorIds: string[];
  performerIds: string[];
  sourceIds: string[];
  sections: ProfileSectionsMap;
  manuallyEditedSections: SectionKey[];
  verificationStatus: VerificationStatus;
  isSample: boolean;
}

export interface AliasRecord extends BaseEntity {
  characterId: string;
  versionId: string;
  name: string;
  kind: string;
}

export interface Franchise extends BaseEntity {
  nameZh: string;
  nameEn: string;
  description: string;
  isSample: boolean;
}

export interface Universe extends BaseEntity {
  franchiseId: string;
  nameZh: string;
  nameEn: string;
  designation: string;
  description: string;
  isSample: boolean;
}

export interface Continuity extends BaseEntity {
  franchiseId: string;
  universeId: string;
  name: string;
  medium: string;
  description: string;
  isSample: boolean;
}

export interface Work extends BaseEntity {
  franchiseId: string;
  universeId: string;
  continuityId: string;
  titleZh: string;
  titleEn: string;
  workType: string;
  releaseYear: string;
  synopsis: string;
  creatorIds: string[];
  isSample: boolean;
}

export interface WorkUnit extends BaseEntity {
  workId: string;
  unitType: string;
  unitNumber: string;
  title: string;
  releaseDate: string;
  summary: string;
}

export interface Appearance extends BaseEntity {
  versionId: string;
  workId: string;
  workUnitId: string;
  performerId: string;
  role: string;
  notes: string;
  sourceIds: string[];
}

export interface Relationship extends BaseEntity {
  sourceVersionId: string;
  targetVersionId: string;
  targetDisplayName: string;
  relationType: string;
  description: string;
  sourceIds: string[];
}

export interface TimelineEvent extends BaseEntity {
  versionId: string;
  workId: string;
  locationId: string;
  orderIndex: number;
  eraOrDate: string;
  title: string;
  description: string;
  sourceIds: string[];
}

export interface Organization extends BaseEntity {
  universeId: string;
  nameZh: string;
  nameEn: string;
  description: string;
}

export interface Species extends BaseEntity {
  universeId: string;
  nameZh: string;
  nameEn: string;
  description: string;
}

export interface Ability extends BaseEntity {
  versionId: string;
  name: string;
  category: string;
  description: string;
  sourceIds: string[];
}

export interface Equipment extends BaseEntity {
  versionId: string;
  name: string;
  category: string;
  description: string;
  sourceIds: string[];
}

export interface Location extends BaseEntity {
  universeId: string;
  nameZh: string;
  nameEn: string;
  description: string;
}

export interface Creator extends BaseEntity {
  name: string;
  role: string;
  notes: string;
}

export interface Performer extends BaseEntity {
  name: string;
  medium: string;
  notes: string;
}

export interface SourceRecord extends BaseEntity {
  title: string;
  url: string;
  sourceType: SourceType;
  credibility: SourceCredibility;
  notes: string;
  accessedAt: string;
}

export interface MediaAsset extends BaseEntity {
  versionId: string;
  workId: string;
  category: MediaCategory;
  url: string;
  title: string;
  caption: string;
  sourceAttribution: string;
  copyrightNotice: string;
}

export interface UserCollection extends BaseEntity {
  name: string;
  description: string;
  versionIds: string[];
}

export interface UserNoteRecord extends BaseEntity {
  versionId: string;
  isFavorite: boolean;
  isSaved: boolean;
  rating: number;
  personalTags: string[];
  notes: string;
  cardMotto: string;
  privateImageUrls: string[];
}

export interface ArchiveDataset {
  characters: CharacterIdentity[];
  characterVersions: CharacterVersion[];
  aliases: AliasRecord[];
  franchises: Franchise[];
  universes: Universe[];
  continuities: Continuity[];
  works: Work[];
  workUnits: WorkUnit[];
  appearances: Appearance[];
  relationships: Relationship[];
  timelineEvents: TimelineEvent[];
  organizations: Organization[];
  species: Species[];
  abilities: Ability[];
  equipment: Equipment[];
  locations: Location[];
  creators: Creator[];
  performers: Performer[];
  sources: SourceRecord[];
  mediaAssets: MediaAsset[];
  collections: UserCollection[];
  userNotes: UserNoteRecord[];
}

export type CollectionName = keyof ArchiveDataset;

export const ALL_COLLECTION_NAMES: CollectionName[] = [
  'characters',
  'characterVersions',
  'aliases',
  'franchises',
  'universes',
  'continuities',
  'works',
  'workUnits',
  'appearances',
  'relationships',
  'timelineEvents',
  'organizations',
  'species',
  'abilities',
  'equipment',
  'locations',
  'creators',
  'performers',
  'sources',
  'mediaAssets',
  'collections',
  'userNotes',
];

export type ActiveRoute =
  | {page: 'discover'}
  | {page: 'characters'}
  | {page: 'profile'; versionId: string}
  | {page: 'worlds'; selectedWorkId?: string; selectedUniverseId?: string}
  | {page: 'collection'}
  | {page: 'research'; presetVersionId?: string; presetQuery?: string; presetMode?: 'fandom' | 'ai'};

export interface ResearchCandidate {
  canonicalNameZh: string;
  canonicalNameEn: string;
  originalName: string;
  mantleOrTitle: string;
  versionLabel: string;
  franchiseNameZh: string;
  franchiseNameEn: string;
  universeName: string;
  continuityName: string;
  primaryMedium: string;
  firstAppearance: string;
  distinguishingSummary: string;
}

export interface GroundedSourceDraft {
  title: string;
  url: string;
  sourceType: SourceType;
  credibility: SourceCredibility;
}

export interface ResearchDraftPayload {
  canonicalNameZh: string;
  canonicalNameEn: string;
  originalName: string;
  mantleOrTitle: string;
  versionLabel: string;
  portraitUrl?: string;
  portraitCaption?: string;
  infoboxFields?: Array<{label: string; value: string}>;
  franchise: {nameZh: string; nameEn: string; description: string};
  universe: {nameZh: string; nameEn: string; designation: string; description: string};
  continuity: {name: string; medium: string; description: string};
  primaryMedium: string;
  aliases: Array<{name: string; kind: string}>;
  species: Array<{nameZh: string; nameEn: string}>;
  organizations: Array<{nameZh: string; nameEn: string; description: string}>;
  creators: Array<{name: string; role: string}>;
  performers: Array<{name: string; medium: string; notes: string}>;
  firstAppearance: {titleZh: string; titleEn: string; workType: string; releaseYear: string};
  researchScopeNote: string;
  sections: Partial<ProfileSectionsMap>;
  abilitiesList: Array<{name: string; category: string; description: string}>;
  equipmentList: Array<{name: string; category: string; description: string}>;
  relationshipsList: Array<{targetDisplayName: string; relationType: string; description: string}>;
  timelineList: Array<{eraOrDate: string; title: string; description: string}>;
  appearancesList: Array<{
    workTitleZh: string;
    workTitleEn: string;
    workType: string;
    releaseYear: string;
    role: string;
    notes: string;
  }>;
  unverifiedClaims: string[];
}

export function createEmptySections(): ProfileSectionsMap {
  const map = {} as ProfileSectionsMap;
  for (const def of SECTION_DEFINITIONS) {
    map[def.key] = {
      content: '',
      status: 'missing',
      evidenceLevel: 'primary_work',
      verificationNote: '待补充可靠资料',
    };
  }
  return map;
}

export function createEmptyDataset(): ArchiveDataset {
  return {
    characters: [],
    characterVersions: [],
    aliases: [],
    franchises: [],
    universes: [],
    continuities: [],
    works: [],
    workUnits: [],
    appearances: [],
    relationships: [],
    timelineEvents: [],
    organizations: [],
    species: [],
    abilities: [],
    equipment: [],
    locations: [],
    creators: [],
    performers: [],
    sources: [],
    mediaAssets: [],
    collections: [],
    userNotes: [],
  };
}
