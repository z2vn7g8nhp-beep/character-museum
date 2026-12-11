import {useEffect, useState} from 'react';
import {onAuthStateChanged, type User} from 'firebase/auth';
import {
  type ActiveRoute,
  type ArchiveDataset,
  type CharacterIdentity,
  type CharacterVersion,
  type CollectionName,
  type EvidenceLevel,
  type Franchise,
  type GroundedSourceDraft,
  type MediaAsset,
  type MediaCategory,
  type ResearchDraftPayload,
  type SectionKey,
  type SectionStatus,
  type SourceRecord,
  type Universe,
  type UserCollection,
  type UserNoteRecord,
  type Work,
  createEmptyDataset,
  createEmptySections,
} from './types/archive';
import {createSampleArchiveDataset} from './data/sampleArchive';
import {
  clampString,
  clampStringArray,
  isSafeHttpOrAssetUrl,
  makeArchiveId,
  mergeResearchSections,
} from './utils/archiveEngine';
import {auth, signInWithGoogle, signOutAccount} from './lib/firebase';
import {
  clearSampleRecordsFromFirestore,
  deleteArchiveEntity,
  ensureUserVault,
  importDatasetToFirestore,
  loadFullArchiveFromFirestore,
  seedSampleArchiveToFirestore,
  updateVaultRecentViews,
  upsertArchiveEntity,
} from './lib/firestoreStore';
import {useOnlineStatus} from './hooks/usePWAInstall';
import {ErrorBoundary} from './components/ErrorBoundary';
import {ArchiveHeader} from './components/ArchiveHeader';
import {PrivateGateView} from './components/PrivateGateView';
import {DiscoverView} from './components/DiscoverView';
import {CharactersDirectoryView} from './components/CharactersDirectoryView';
import {CharacterProfileView} from './components/CharacterProfileView';
import {WorldsWorksView} from './components/WorldsWorksView';
import {CollectionView} from './components/CollectionView';
import {AIResearchStudio} from './components/AIResearchStudio';
import {
  CharacterEditorModal,
  type CharacterFormSubmission,
} from './components/CharacterEditorModal';
import {ArchiveSettingsModal} from './components/ArchiveSettingsModal';
import {LightboxModal, type LightboxImageItem} from './components/LightboxModal';

function shouldAutostartPreview(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('autostart') === '1' || params.get('demo') === '1';
}

function ArchiveShell() {
  const isOnline = useOnlineStatus();
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(shouldAutostartPreview);

  const [dataset, setDataset] = useState<ArchiveDataset>(() =>
    shouldAutostartPreview() ? createSampleArchiveDataset('preview_guest') : createEmptyDataset(),
  );
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() =>
    shouldAutostartPreview() ? ['ver_peter_mcu', 'ver_paul_villeneuve'] : [],
  );
  const [loadingVault, setLoadingVault] = useState(false);
  const [vaultError, setVaultError] = useState<string | null>(null);

  const [route, setRoute] = useState<ActiveRoute>({page: 'discover'});
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingVersion, setEditingVersion] = useState<CharacterVersion | null>(null);
  const [presetCharacterId, setPresetCharacterId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [lightboxItem, setLightboxItem] = useState<LightboxImageItem | null>(null);

  const activeOwnerId = user?.uid || 'preview_guest';

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        setIsDemoMode(false);
        setLoadingVault(true);
        setVaultError(null);
        try {
          const vault = await ensureUserVault(
            nextUser.uid,
            nextUser.displayName || nextUser.email || 'Archivist',
          );
          const loaded = await loadFullArchiveFromFirestore(nextUser.uid);
          setDataset(loaded);
          setRecentlyViewedIds(vault.recentlyViewedVersionIds);
        } catch (err) {
          setVaultError(err instanceof Error ? err.message : '加载私人 Firestore 数据库失败。');
        } finally {
          setLoadingVault(false);
        }
      } else if (!isDemoMode) {
        setDataset(createEmptyDataset());
        setRecentlyViewedIds([]);
      }
    });
    return unsubscribe;
  }, [isDemoMode]);

  const handleSignIn = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? `Google 登录未完成：${err.message}`
          : 'Google 登录弹窗被取消或被浏览器拦截，请允许弹窗后重试。',
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOutAccount();
    setIsDemoMode(false);
    setSettingsOpen(false);
    setRoute({page: 'discover'});
  };

  const handleEnterPreview = () => {
    setIsDemoMode(true);
    setDataset(createSampleArchiveDataset('preview_guest'));
    setRecentlyViewedIds(['ver_peter_mcu', 'ver_paul_villeneuve']);
    setRoute({page: 'discover'});
  };

  const persistEntity = async <T extends {id: string; ownerId: string; createdAt: string; updatedAt: string}>(
    colName: CollectionName,
    entity: T,
    isExisting: boolean,
  ) => {
    setDataset((prev) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const list = prev[colName] as any[];
      const nextList = isExisting
        ? list.map((item) => (item.id === entity.id ? entity : item))
        : [entity, ...list];
      return {...prev, [colName]: nextList};
    });

    if (user) {
      await upsertArchiveEntity(user.uid, colName, entity, isExisting);
    }
  };

  const removeEntity = async (colName: CollectionName, docId: string) => {
    setDataset((prev) => ({
      ...prev,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      [colName]: (prev[colName] as any[]).filter((item) => item.id !== docId),
    }));
    if (user) {
      await deleteArchiveEntity(user.uid, colName, docId);
    }
  };

  const handleNavigate = (nextRoute: ActiveRoute) => {
    setRoute(nextRoute);
    window.scrollTo({top: 0, behavior: 'smooth'});

    if (nextRoute.page === 'profile') {
      const nextRecent = [
        nextRoute.versionId,
        ...recentlyViewedIds.filter((id) => id !== nextRoute.versionId),
      ].slice(0, 12);
      setRecentlyViewedIds(nextRecent);
      if (user) {
        void updateVaultRecentViews(user.uid, nextRecent);
      }
    }
  };

  const handleSaveUserNote = async (versionId: string, patch: Partial<UserNoteRecord>) => {
    const now = new Date().toISOString();
    const existing = dataset.userNotes.find((n) => n.versionId === versionId);
    const nextNote: UserNoteRecord = existing
      ? {
          ...existing,
          ...patch,
          personalTags: clampStringArray(patch.personalTags ?? existing.personalTags, 20),
          notes: clampString(patch.notes ?? existing.notes, 8000),
          cardMotto: clampString(patch.cardMotto ?? existing.cardMotto, 240),
          updatedAt: now,
        }
      : {
          id: `note_${versionId}`,
          ownerId: activeOwnerId,
          versionId,
          isFavorite: patch.isFavorite ?? false,
          isSaved: patch.isSaved ?? true,
          rating: patch.rating ?? 0,
          personalTags: clampStringArray(patch.personalTags ?? [], 20),
          notes: clampString(patch.notes ?? '', 8000),
          cardMotto: clampString(patch.cardMotto ?? '', 240),
          privateImageUrls: [],
          createdAt: now,
          updatedAt: now,
        };
    await persistEntity('userNotes', nextNote, Boolean(existing));
  };

  const handleToggleFavorite = async (versionId: string) => {
    const existing = dataset.userNotes.find((n) => n.versionId === versionId);
    await handleSaveUserNote(versionId, {
      isFavorite: !(existing?.isFavorite ?? false),
      isSaved: true,
    });
  };

  const handleCharacterFormSubmit = async (form: CharacterFormSubmission) => {
    const now = new Date().toISOString();

    // Optionally create new Franchise or Universe inline
    let resolvedFranchiseId = form.franchiseId;
    if (form.newFranchiseName) {
      const fran: Franchise = {
        id: makeArchiveId('fran'),
        ownerId: activeOwnerId,
        nameZh: form.newFranchiseName,
        nameEn: form.newFranchiseName,
        description: '',
        isSample: false,
        createdAt: now,
        updatedAt: now,
      };
      await persistEntity('franchises', fran, false);
      resolvedFranchiseId = fran.id;
    }

    let resolvedUniverseId = form.universeId;
    if (form.newUniverseName) {
      const uni: Universe = {
        id: makeArchiveId('univ'),
        ownerId: activeOwnerId,
        franchiseId: resolvedFranchiseId,
        nameZh: form.newUniverseName,
        nameEn: form.newUniverseName,
        designation: '',
        description: '',
        isSample: false,
        createdAt: now,
        updatedAt: now,
      };
      await persistEntity('universes', uni, false);
      resolvedUniverseId = uni.id;
    }

    let characterId = form.existingCharacterId || '';
    if (form.mode === 'create_character') {
      const charDoc: CharacterIdentity = {
        id: makeArchiveId('char'),
        ownerId: activeOwnerId,
        canonicalNameZh: clampString(form.canonicalNameZh, 160),
        canonicalNameEn: clampString(form.canonicalNameEn, 160),
        originalName: clampString(form.originalName, 160),
        primaryFranchiseId: resolvedFranchiseId,
        mantleOrTitle: clampString(form.mantleOrTitle, 160),
        summary: clampString(form.overviewText, 2000),
        isSample: false,
        createdAt: now,
        updatedAt: now,
      };
      await persistEntity('characters', charDoc, false);
      characterId = charDoc.id;
    }

    const existingVer = form.existingVersionId
      ? dataset.characterVersions.find((v) => v.id === form.existingVersionId)
      : undefined;

    const sections = existingVer ? {...existingVer.sections} : createEmptySections();
    const manualSet = new Set<SectionKey>(existingVer?.manuallyEditedSections || []);
    if (form.overviewText) {
      sections.overview = {
        content: clampString(form.overviewText, 12000),
        status: 'partial',
        evidenceLevel: 'primary_work',
        verificationNote: '手动录入',
      };
      manualSet.add('overview');
    }

    const versionDoc: CharacterVersion = {
      id: existingVer ? existingVer.id : makeArchiveId('ver'),
      ownerId: activeOwnerId,
      characterId: existingVer ? existingVer.characterId : characterId,
      accessionCode: clampString(form.accessionCode || 'ARC-NEW', 40),
      versionLabel: clampString(form.versionLabel, 160),
      displayNameZh: clampString(form.canonicalNameZh, 160),
      displayNameEn: clampString(form.canonicalNameEn, 160),
      originalName: clampString(form.originalName, 160),
      franchiseId: resolvedFranchiseId,
      universeId: resolvedUniverseId,
      continuityId: form.continuityId,
      firstAppearanceWorkId: form.firstAppearanceWorkId,
      primaryMedium: clampString(form.primaryMedium, 60),
      portraitUrl: clampString(form.portraitUrl, 350000),
      portraitCaption: clampString(form.portraitCaption, 300),
      speciesIds: existingVer?.speciesIds || [],
      organizationIds: existingVer?.organizationIds || [],
      creatorIds: existingVer?.creatorIds || [],
      performerIds: existingVer?.performerIds || [],
      sourceIds: existingVer?.sourceIds || [],
      sections,
      manuallyEditedSections: Array.from(manualSet),
      verificationStatus: existingVer?.verificationStatus === 'sample' ? 'partial' : existingVer?.verificationStatus || 'partial',
      isSample: false,
      createdAt: existingVer?.createdAt || now,
      updatedAt: now,
    };

    await persistEntity('characterVersions', versionDoc, Boolean(existingVer));

    if (form.aliasesText && !existingVer) {
      const aliasNames = form.aliasesText
        .split(/[,，]/)
        .map((s) => s.trim())
        .filter(Boolean);
      for (const name of aliasNames.slice(0, 10)) {
        await persistEntity(
          'aliases',
          {
            id: makeArchiveId('ali'),
            ownerId: activeOwnerId,
            characterId: versionDoc.characterId,
            versionId: versionDoc.id,
            name: clampString(name, 160),
            kind: 'alias',
            createdAt: now,
            updatedAt: now,
          },
          false,
        );
      }
    }

    handleNavigate({page: 'profile', versionId: versionDoc.id});
  };

  const handleSaveSection = async (
    version: CharacterVersion,
    sectionKey: SectionKey,
    content: string,
    status: SectionStatus,
    evidenceLevel: EvidenceLevel,
    verificationNote: string,
  ) => {
    const now = new Date().toISOString();
    const manualSet = new Set<SectionKey>(version.manuallyEditedSections);
    manualSet.add(sectionKey);

    const updated: CharacterVersion = {
      ...version,
      sections: {
        ...version.sections,
        [sectionKey]: {
          content: clampString(content, 12000),
          status,
          evidenceLevel,
          verificationNote: clampString(verificationNote, 400),
        },
      },
      manuallyEditedSections: Array.from(manualSet),
      updatedAt: now,
    };
    await persistEntity('characterVersions', updated, true);
  };

  const handleSaveTranslatedSections = async (
    version: CharacterVersion,
    updates: Partial<Record<SectionKey, {content: string; verificationNote: string}>>,
  ) => {
    const now = new Date().toISOString();
    const nextSections = {...version.sections};
    let changed = false;

    for (const [rawKey, payload] of Object.entries(updates)) {
      if (!payload || !payload.content.trim()) continue;
      const key = rawKey as SectionKey;
      const existing = nextSections[key];
      if (!existing) continue;
      nextSections[key] = {
        ...existing,
        content: clampString(payload.content, 12000),
        status: existing.status === 'missing' ? 'partial' : existing.status,
        verificationNote: clampString(payload.verificationNote || existing.verificationNote, 400),
      };
      changed = true;
    }

    if (!changed) return;

    const updated: CharacterVersion = {
      ...version,
      sections: nextSections,
      updatedAt: now,
    };
    await persistEntity('characterVersions', updated, true);
  };

  const handleDeleteVersion = async (version: CharacterVersion) => {
    await removeEntity('characterVersions', version.id);
    const siblingsLeft = dataset.characterVersions.filter(
      (v) => v.characterId === version.characterId && v.id !== version.id,
    );
    if (siblingsLeft.length === 0) {
      await removeEntity('characters', version.characterId);
    }
  };

  const handleToggleCollectionMembership = async (collectionId: string, versionId: string) => {
    const col = dataset.collections.find((c) => c.id === collectionId);
    if (!col) return;
    const exists = col.versionIds.includes(versionId);
    const nextIds = exists
      ? col.versionIds.filter((id) => id !== versionId)
      : [...col.versionIds, versionId];
    await persistEntity(
      'collections',
      {
        ...col,
        versionIds: clampStringArray(nextIds, 200),
        updatedAt: new Date().toISOString(),
      },
      true,
    );
  };

  const handleCreateCollection = async (name: string, description: string) => {
    const now = new Date().toISOString();
    const col: UserCollection = {
      id: makeArchiveId('col'),
      ownerId: activeOwnerId,
      name: clampString(name, 120),
      description: clampString(description, 1000),
      versionIds: [],
      createdAt: now,
      updatedAt: now,
    };
    await persistEntity('collections', col, false);
  };

  const handleAddMediaAsset = async (payload: {
    versionId: string;
    workId: string;
    category: MediaCategory;
    url: string;
    title: string;
    caption: string;
    sourceAttribution: string;
    copyrightNotice: string;
  }) => {
    const now = new Date().toISOString();
    const asset: MediaAsset = {
      id: makeArchiveId('med'),
      ownerId: activeOwnerId,
      ...payload,
      url: clampString(payload.url, 350000),
      createdAt: now,
      updatedAt: now,
    };
    await persistEntity('mediaAssets', asset, false);
  };

  const handleSetVersionPortrait = async (version: CharacterVersion, url: string, caption: string) => {
    const updated: CharacterVersion = {
      ...version,
      portraitUrl: clampString(url, 350000),
      portraitCaption: clampString(caption || version.portraitCaption, 300),
      updatedAt: new Date().toISOString(),
    };
    await persistEntity('characterVersions', updated, true);
  };

  const handleAddQuickRecord = async (
    kind: 'ability' | 'equipment' | 'relationship' | 'timeline',
    versionId: string,
    fields: Record<string, string>,
  ) => {
    const now = new Date().toISOString();
    if (kind === 'ability') {
      await persistEntity(
        'abilities',
        {
          id: makeArchiveId('ab'),
          ownerId: activeOwnerId,
          versionId,
          name: clampString(fields.title, 160),
          category: clampString(fields.sub || '能力', 60),
          description: clampString(fields.description, 1500),
          sourceIds: [],
          createdAt: now,
          updatedAt: now,
        },
        false,
      );
    } else if (kind === 'equipment') {
      await persistEntity(
        'equipment',
        {
          id: makeArchiveId('eq'),
          ownerId: activeOwnerId,
          versionId,
          name: clampString(fields.title, 160),
          category: clampString(fields.sub || '装备', 60),
          description: clampString(fields.description, 1500),
          sourceIds: [],
          createdAt: now,
          updatedAt: now,
        },
        false,
      );
    } else if (kind === 'relationship') {
      await persistEntity(
        'relationships',
        {
          id: makeArchiveId('rel'),
          ownerId: activeOwnerId,
          sourceVersionId: versionId,
          targetVersionId: '',
          targetDisplayName: clampString(fields.title, 160),
          relationType: clampString(fields.sub || '关联人物', 60),
          description: clampString(fields.description, 1500),
          sourceIds: [],
          createdAt: now,
          updatedAt: now,
        },
        false,
      );
    } else if (kind === 'timeline') {
      const existingCount = dataset.timelineEvents.filter((t) => t.versionId === versionId).length;
      await persistEntity(
        'timelineEvents',
        {
          id: makeArchiveId('tl'),
          ownerId: activeOwnerId,
          versionId,
          workId: '',
          locationId: '',
          orderIndex: existingCount + 1,
          eraOrDate: clampString(fields.sub || '', 100),
          title: clampString(fields.title, 200),
          description: clampString(fields.description, 2000),
          sourceIds: [],
          createdAt: now,
          updatedAt: now,
        },
        false,
      );
    }
  };

  const handleCommitResearch = async ({
    targetVersionId,
    draft,
    sources,
    selectedSections,
  }: {
    targetVersionId?: string;
    draft: ResearchDraftPayload;
    sources: GroundedSourceDraft[];
    selectedSections: SectionKey[];
  }): Promise<string> => {
    const now = new Date().toISOString();

    // 1. Persist grounded sources
    const createdSourceIds: string[] = [];
    for (const s of sources.slice(0, 20)) {
      const srcDoc: SourceRecord = {
        id: makeArchiveId('src'),
        ownerId: activeOwnerId,
        title: clampString(s.title, 240),
        url: clampString(s.url, 1000),
        sourceType: s.sourceType,
        credibility: s.credibility,
        notes: 'AI 联网研究核验来源',
        accessedAt: now.slice(0, 10),
        createdAt: now,
        updatedAt: now,
      };
      await persistEntity('sources', srcDoc, false);
      createdSourceIds.push(srcDoc.id);
    }

    // 2. Ensure Franchise & Universe exist
    let franchiseId = '';
    if (draft.franchise?.nameEn || draft.franchise?.nameZh) {
      const found = dataset.franchises.find(
        (f) =>
          f.nameEn.toLowerCase() === (draft.franchise.nameEn || '').toLowerCase() ||
          f.nameZh === draft.franchise.nameZh,
      );
      if (found) {
        franchiseId = found.id;
      } else {
        const fran: Franchise = {
          id: makeArchiveId('fran'),
          ownerId: activeOwnerId,
          nameZh: clampString(draft.franchise.nameZh || draft.franchise.nameEn, 160),
          nameEn: clampString(draft.franchise.nameEn || draft.franchise.nameZh, 160),
          description: clampString(draft.franchise.description, 2000),
          isSample: false,
          createdAt: now,
          updatedAt: now,
        };
        await persistEntity('franchises', fran, false);
        franchiseId = fran.id;
      }
    }

    let universeId = '';
    if (draft.universe?.nameEn || draft.universe?.nameZh) {
      const found = dataset.universes.find(
        (u) =>
          u.nameEn.toLowerCase() === (draft.universe.nameEn || '').toLowerCase() ||
          u.nameZh === draft.universe.nameZh,
      );
      if (found) {
        universeId = found.id;
      } else {
        const uni: Universe = {
          id: makeArchiveId('univ'),
          ownerId: activeOwnerId,
          franchiseId,
          nameZh: clampString(draft.universe.nameZh || draft.universe.nameEn, 160),
          nameEn: clampString(draft.universe.nameEn || draft.universe.nameZh, 160),
          designation: clampString(draft.universe.designation, 100),
          description: clampString(draft.universe.description, 2000),
          isSample: false,
          createdAt: now,
          updatedAt: now,
        };
        await persistEntity('universes', uni, false);
        universeId = uni.id;
      }
    }

    // 3. Merge into existing target version OR create new CharacterIdentity + CharacterVersion
    const existingVer = targetVersionId
      ? dataset.characterVersions.find((v) => v.id === targetVersionId)
      : undefined;

    let versionId = existingVer?.id || '';
    if (existingVer) {
      const filteredIncoming: Partial<typeof existingVer.sections> = {};
      for (const k of selectedSections) {
        if (draft.sections?.[k]) filteredIncoming[k] = draft.sections[k];
      }
      const {merged} = mergeResearchSections(
        existingVer.sections,
        existingVer.manuallyEditedSections,
        filteredIncoming,
        selectedSections,
      );

      const safePortraitUrl =
        draft.portraitUrl && isSafeHttpOrAssetUrl(draft.portraitUrl)
          ? clampString(draft.portraitUrl, 350000)
          : '';
      const updatedVer: CharacterVersion = {
        ...existingVer,
        franchiseId: existingVer.franchiseId || franchiseId,
        universeId: existingVer.universeId || universeId,
        portraitUrl: existingVer.portraitUrl || safePortraitUrl,
        portraitCaption: existingVer.portraitCaption || clampString(draft.portraitCaption, 300),
        sourceIds: Array.from(new Set([...existingVer.sourceIds, ...createdSourceIds])).slice(0, 60),
        sections: merged,
        verificationStatus: createdSourceIds.length > 0 ? 'verified' : 'partial',
        updatedAt: now,
      };
      await persistEntity('characterVersions', updatedVer, true);
      versionId = updatedVer.id;
    } else {
      const matchedChar = dataset.characters.find(
        (c) =>
          c.canonicalNameEn.toLowerCase() === (draft.canonicalNameEn || '').toLowerCase() ||
          (draft.canonicalNameZh && c.canonicalNameZh === draft.canonicalNameZh),
      );
      let characterId = matchedChar?.id || '';
      if (!characterId) {
        const charDoc: CharacterIdentity = {
          id: makeArchiveId('char'),
          ownerId: activeOwnerId,
          canonicalNameZh: clampString(draft.canonicalNameZh || draft.canonicalNameEn, 160),
          canonicalNameEn: clampString(draft.canonicalNameEn || draft.canonicalNameZh, 160),
          originalName: clampString(draft.originalName || draft.canonicalNameEn, 160),
          primaryFranchiseId: franchiseId,
          mantleOrTitle: clampString(draft.mantleOrTitle, 160),
          summary: clampString(draft.sections?.overview?.content || '', 2000),
          isSample: false,
          createdAt: now,
          updatedAt: now,
        };
        await persistEntity('characters', charDoc, false);
        characterId = charDoc.id;
      }

      const filteredIncoming: Partial<CharacterVersion['sections']> = {};
      for (const k of selectedSections) {
        if (draft.sections?.[k]) filteredIncoming[k] = draft.sections[k];
      }
      const {merged} = mergeResearchSections(createEmptySections(), [], filteredIncoming, selectedSections);

      const newVer: CharacterVersion = {
        id: makeArchiveId('ver'),
        ownerId: activeOwnerId,
        characterId,
        accessionCode: `ARC-AI-${String(dataset.characterVersions.length + 1).padStart(3, '0')}`,
        versionLabel: clampString(draft.versionLabel || 'Primary Version', 160),
        displayNameZh: clampString(draft.canonicalNameZh || draft.canonicalNameEn, 160),
        displayNameEn: clampString(draft.canonicalNameEn || draft.canonicalNameZh, 160),
        originalName: clampString(draft.originalName || draft.canonicalNameEn, 160),
        franchiseId,
        universeId,
        continuityId: '',
        firstAppearanceWorkId: '',
        primaryMedium: clampString(draft.primaryMedium || 'Film', 60),
        portraitUrl:
          draft.portraitUrl && isSafeHttpOrAssetUrl(draft.portraitUrl)
            ? clampString(draft.portraitUrl, 350000)
            : '',
        portraitCaption: clampString(draft.portraitCaption, 300),
        speciesIds: [],
        organizationIds: [],
        creatorIds: [],
        performerIds: [],
        sourceIds: createdSourceIds.slice(0, 60),
        sections: merged,
        manuallyEditedSections: [],
        verificationStatus: createdSourceIds.length > 0 ? 'verified' : 'partial',
        isSample: false,
        createdAt: now,
        updatedAt: now,
      };
      await persistEntity('characterVersions', newVer, false);
      versionId = newVer.id;

      // Save aliases, abilities, equipment, relationships, timeline, appearances from verified draft
      for (const a of (draft.aliases || []).slice(0, 8)) {
        if (!a.name) continue;
        await persistEntity(
          'aliases',
          {
            id: makeArchiveId('ali'),
            ownerId: activeOwnerId,
            characterId,
            versionId,
            name: clampString(a.name, 160),
            kind: clampString(a.kind || 'alias', 40),
            createdAt: now,
            updatedAt: now,
          },
          false,
        );
      }
      for (const ab of (draft.abilitiesList || []).slice(0, 8)) {
        if (!ab.name) continue;
        await persistEntity(
          'abilities',
          {
            id: makeArchiveId('ab'),
            ownerId: activeOwnerId,
            versionId,
            name: clampString(ab.name, 160),
            category: clampString(ab.category || '能力', 60),
            description: clampString(ab.description, 1500),
            sourceIds: createdSourceIds.slice(0, 5),
            createdAt: now,
            updatedAt: now,
          },
          false,
        );
      }
      for (const eq of (draft.equipmentList || []).slice(0, 8)) {
        if (!eq.name) continue;
        await persistEntity(
          'equipment',
          {
            id: makeArchiveId('eq'),
            ownerId: activeOwnerId,
            versionId,
            name: clampString(eq.name, 160),
            category: clampString(eq.category || '装备', 60),
            description: clampString(eq.description, 1500),
            sourceIds: createdSourceIds.slice(0, 5),
            createdAt: now,
            updatedAt: now,
          },
          false,
        );
      }
      for (const rel of (draft.relationshipsList || []).slice(0, 8)) {
        if (!rel.targetDisplayName) continue;
        await persistEntity(
          'relationships',
          {
            id: makeArchiveId('rel'),
            ownerId: activeOwnerId,
            sourceVersionId: versionId,
            targetVersionId: '',
            targetDisplayName: clampString(rel.targetDisplayName, 160),
            relationType: clampString(rel.relationType || '关联', 60),
            description: clampString(rel.description, 1500),
            sourceIds: createdSourceIds.slice(0, 5),
            createdAt: now,
            updatedAt: now,
          },
          false,
        );
      }
      for (let i = 0; i < Math.min((draft.timelineList || []).length, 10); i++) {
        const ev = draft.timelineList[i];
        if (!ev?.title) continue;
        await persistEntity(
          'timelineEvents',
          {
            id: makeArchiveId('tl'),
            ownerId: activeOwnerId,
            versionId,
            workId: '',
            locationId: '',
            orderIndex: i + 1,
            eraOrDate: clampString(ev.eraOrDate, 100),
            title: clampString(ev.title, 200),
            description: clampString(ev.description, 2000),
            sourceIds: createdSourceIds.slice(0, 5),
            createdAt: now,
            updatedAt: now,
          },
          false,
        );
      }
    }

    return versionId;
  };

  const handleSeedSample = async () => {
    if (user) {
      const seeded = await seedSampleArchiveToFirestore(user.uid);
      setDataset(seeded);
    } else {
      setDataset(createSampleArchiveDataset('preview_guest'));
    }
  };

  const handleClearSample = async () => {
    if (user) {
      await clearSampleRecordsFromFirestore(user.uid, dataset);
      const reloaded = await loadFullArchiveFromFirestore(user.uid);
      setDataset(reloaded);
    } else {
      setDataset(createEmptyDataset());
    }
  };

  const handleImportDataset = async (imported: ArchiveDataset) => {
    if (user) {
      await importDatasetToFirestore(user.uid, imported);
      const reloaded = await loadFullArchiveFromFirestore(user.uid);
      setDataset(reloaded);
    } else {
      setDataset(imported);
    }
  };

  // Auth loading curtain
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0e0e10] flex items-center justify-center">
        <p className="font-serif text-xl text-[#c8a96e] tracking-wide">Character Archive · 正在验证档案馆权限…</p>
      </div>
    );
  }

  // Default Private Gate when not signed in and not explicitly in sample preview
  if (!user && !isDemoMode) {
    return (
      <PrivateGateView
        onSignIn={handleSignIn}
        onEnterPreview={handleEnterPreview}
        authBusy={authBusy}
        authError={authError}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#0e0e10] text-[#f4f1ea] flex flex-col">
      <ArchiveHeader
        route={route}
        onNavigate={handleNavigate}
        userDisplayName={user?.displayName || user?.email || null}
        isDemoMode={isDemoMode}
        onOpenSettings={() => setSettingsOpen(true)}
        onSignIn={handleSignIn}
      />

      {/* Transparent Sample Preview Banner (honest distinction from live Firestore vault) */}
      {isDemoMode && !user && (
        <div className="bg-[#18171c] border-b border-[#c8a96e]/25 px-4 sm:px-8 py-2.5 text-xs flex flex-wrap items-center justify-between gap-3">
          <p className="text-[#d6cfc2]">
            当前为 <span className="text-[#c8a96e] font-medium">示例馆藏预览模式</span>（数据仅在当前会话演示）。登录后可读写您的私人 Firebase Firestore 数据库。
          </p>
          <button
            type="button"
            onClick={handleSignIn}
            className="text-[#c8a96e] hover:text-[#dec38e] font-medium whitespace-nowrap cursor-pointer"
          >
            使用 Google 登录并同步 →
          </button>
        </div>
      )}

      {vaultError && (
        <div role="alert" className="bg-amber-950/40 border-b border-amber-500/35 px-4 sm:px-8 py-3 text-xs text-amber-200">
          Firestore 数据同步提示：{vaultError}
        </div>
      )}

      {loadingVault ? (
        <main className="flex-1 flex items-center justify-center py-24">
          <p className="font-serif text-xl text-[#c8a96e]">正在从 Firebase Firestore 加载您的私人馆藏…</p>
        </main>
      ) : (
        <div className="flex-1">
          {route.page === 'discover' && (
            <DiscoverView
              dataset={dataset}
              recentlyViewedIds={recentlyViewedIds}
              onNavigate={handleNavigate}
              onOpenNewCharacter={() => {
                setEditingVersion(null);
                setPresetCharacterId(null);
                setEditorOpen(true);
              }}
            />
          )}

          {route.page === 'characters' && (
            <CharactersDirectoryView
              dataset={dataset}
              onNavigate={handleNavigate}
              onOpenNewCharacter={() => {
                setEditingVersion(null);
                setPresetCharacterId(null);
                setEditorOpen(true);
              }}
              onToggleFavorite={handleToggleFavorite}
            />
          )}

          {route.page === 'profile' && (
            <CharacterProfileView
              dataset={dataset}
              versionId={route.versionId}
              onNavigate={handleNavigate}
              onOpenEditModal={(ver) => {
                setEditingVersion(ver);
                setPresetCharacterId(null);
                setEditorOpen(true);
              }}
              onOpenAddSiblingVersion={(charId) => {
                setEditingVersion(null);
                setPresetCharacterId(charId);
                setEditorOpen(true);
              }}
              onDeleteVersion={handleDeleteVersion}
              onSaveSection={handleSaveSection}
              onSaveTranslatedSections={handleSaveTranslatedSections}
              onSaveUserNote={handleSaveUserNote}
              onToggleCollectionMembership={handleToggleCollectionMembership}
              onAddMediaAsset={handleAddMediaAsset}
              onDeleteMediaAsset={(id) => removeEntity('mediaAssets', id)}
              onSetPortrait={handleSetVersionPortrait}
              onAddQuickRecord={handleAddQuickRecord}
              onOpenLightbox={setLightboxItem}
            />
          )}

          {route.page === 'worlds' && (
            <WorldsWorksView
              dataset={dataset}
              selectedWorkId={route.selectedWorkId}
              selectedUniverseId={route.selectedUniverseId}
              onNavigate={handleNavigate}
              onCreateWork={async (payload) => {
                const now = new Date().toISOString();
                const work: Work = {
                  id: makeArchiveId('work'),
                  ownerId: activeOwnerId,
                  franchiseId: payload.franchiseId,
                  universeId: payload.universeId,
                  continuityId: '',
                  titleZh: clampString(payload.titleZh, 200),
                  titleEn: clampString(payload.titleEn, 200),
                  workType: clampString(payload.workType, 40),
                  releaseYear: clampString(payload.releaseYear, 32),
                  synopsis: clampString(payload.synopsis, 3000),
                  creatorIds: [],
                  isSample: false,
                  createdAt: now,
                  updatedAt: now,
                };
                await persistEntity('works', work, false);
              }}
              onCreateUniverse={async (payload) => {
                const now = new Date().toISOString();
                const uni: Universe = {
                  id: makeArchiveId('univ'),
                  ownerId: activeOwnerId,
                  franchiseId: payload.franchiseId,
                  nameZh: clampString(payload.nameZh, 160),
                  nameEn: clampString(payload.nameEn, 160),
                  designation: clampString(payload.designation, 100),
                  description: clampString(payload.description, 2000),
                  isSample: false,
                  createdAt: now,
                  updatedAt: now,
                };
                await persistEntity('universes', uni, false);
              }}
            />
          )}

          {route.page === 'collection' && (
            <CollectionView
              dataset={dataset}
              onNavigate={handleNavigate}
              onCreateCollection={handleCreateCollection}
              onDeleteCollection={(id) => removeEntity('collections', id)}
            />
          )}

          {route.page === 'research' && (
            <AIResearchStudio
              dataset={dataset}
              presetVersionId={route.presetVersionId}
              presetQuery={route.presetQuery}
              presetMode={route.presetMode}
              onNavigate={handleNavigate}
              onCommitResearch={handleCommitResearch}
            />
          )}
        </div>
      )}

      {/* Quiet Museum Footer */}
      <footer className="border-t border-[#f4f1ea]/10 mt-16 py-8 px-4 sm:px-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#968f84]">
          <p className="font-serif text-sm text-[#d6cfc2]">
            Character Archive — The Universal Fictional Character Encyclopedia
          </p>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="hover:text-[#c8a96e] transition-colors cursor-pointer"
            >
              JSON 备份与 GitHub 同步
            </button>
            <button
              type="button"
              onClick={() => handleNavigate({page: 'research', presetMode: 'fandom'})}
              className="hover:text-[#c8a96e] transition-colors cursor-pointer"
            >
              Fandom 抓取与 AI 研究
            </button>
          </div>
        </div>
      </footer>

      {!isOnline && (
        <div className="fixed bottom-4 left-4 z-50 border border-amber-500/40 bg-[#18171c] px-4 py-2 text-xs text-amber-200 shadow-lg">
          离线模式 — 当前正在浏览已缓存内容，网络恢复后自动同步 Firestore。
        </div>
      )}

      <CharacterEditorModal
        key={`${editingVersion?.id || 'new'}-${presetCharacterId || 'none'}-${editorOpen ? 'open' : 'closed'}`}
        open={editorOpen}
        dataset={dataset}
        editingVersion={editingVersion}
        presetCharacterId={presetCharacterId}
        onClose={() => setEditorOpen(false)}
        onSubmit={handleCharacterFormSubmit}
      />

      <ArchiveSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        dataset={dataset}
        user={user ? {uid: user.uid, email: user.email, displayName: user.displayName} : null}
        isDemoMode={isDemoMode}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onSeedSample={handleSeedSample}
        onClearSample={handleClearSample}
        onImportDataset={handleImportDataset}
      />

      <LightboxModal item={lightboxItem} onClose={() => setLightboxItem(null)} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ArchiveShell />
    </ErrorBoundary>
  );
}
