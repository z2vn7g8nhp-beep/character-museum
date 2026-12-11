export const ALLOWED_PROXY_IMAGE_HOSTS = new Set<string>([
  'static.tvmaze.com',
  'cdn.jsdelivr.net',
  's4.anilist.co',
  'upload.wikimedia.org',
  'thumb.wikimedia.org',
  'static.wikia.nocookie.net',
  'vignette.wikia.nocookie.net',
]);

const JSDELIVR_ALLOWED_PREFIX = '/gh/akabab/superhero-api@0.3.0/api/images/';

export const ALLOWED_PROXY_CONTENT_TYPES = new Set<string>([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

export const MAX_PROXY_IMAGE_BYTES = 6 * 1024 * 1024; // 6 MB hard cap

/**
 * Strictly validates that an external image URL belongs to our allowlisted
 * encyclopedia/character-database image CDNs over HTTPS with no credentials or custom ports.
 */
export function isAllowedProxyImageUrl(raw: string): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2000) return false;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:') return false;
  if (parsed.username || parsed.password || parsed.port) return false;

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_PROXY_IMAGE_HOSTS.has(host)) return false;
  if (!parsed.pathname || !parsed.pathname.startsWith('/')) return false;

  // Confine jsDelivr strictly to the verified superhero character portrait path
  if (host === 'cdn.jsdelivr.net' && !parsed.pathname.startsWith(JSDELIVR_ALLOWED_PREFIX)) {
    return false;
  }

  // Block SVG paths proactively (in addition to response Content-Type validation)
  const lowerPath = parsed.pathname.toLowerCase();
  if (lowerPath.endsWith('.svg') || lowerPath.includes('.svg/')) return false;

  return true;
}

/**
 * Validates the upstream Content-Type header to strictly allow safe raster image formats
 * (explicitly excluding image/svg+xml and text/html).
 */
export function isAllowedProxyContentType(contentTypeHeader: string | null): boolean {
  if (!contentTypeHeader) return false;
  const mime = contentTypeHeader.split(';')[0]?.trim().toLowerCase() || '';
  return ALLOWED_PROXY_CONTENT_TYPES.has(mime);
}

/**
 * Normalizes a Fandom static.wikia.nocookie.net image URL to a crisp portrait width.
 * Leaves Wikimedia, TVMaze, AniList, and jsDelivr URLs untouched so their CDN signatures/widths stay valid.
 */
export function optimizeFandomImageUrl(raw: string, maxWidth = 720): string {
  const trimmed = raw.trim();
  if (!isAllowedProxyImageUrl(trimmed)) return '';

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return '';
  }

  const host = parsed.hostname.toLowerCase();
  if (host === 'static.wikia.nocookie.net' || host === 'vignette.wikia.nocookie.net') {
    const safeWidth = Math.max(120, Math.min(1200, Math.round(maxWidth)));
    if (/\/revision\/latest\/scale-to-width-down\/\d+/i.test(parsed.pathname)) {
      parsed.pathname = parsed.pathname.replace(
        /\/revision\/latest\/scale-to-width-down\/\d+/i,
        `/revision/latest/scale-to-width-down/${safeWidth}`,
      );
    } else if (/\/revision\/latest\/?$/i.test(parsed.pathname)) {
      parsed.pathname = parsed.pathname.replace(
        /\/revision\/latest\/?$/i,
        `/revision/latest/scale-to-width-down/${safeWidth}`,
      );
    }
    return parsed.toString();
  }

  return parsed.toString();
}

/**
 * Converts a validated allowlisted external image URL into a same-origin proxy path.
 * Returns '' if the URL is not allowlisted.
 */
export function buildImageProxyUrl(raw: string, maxWidth = 720): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/api/image-proxy?')) {
    return trimmed;
  }
  const optimized = optimizeFandomImageUrl(trimmed, maxWidth);
  if (!optimized || !isAllowedProxyImageUrl(optimized)) return '';
  return `/api/image-proxy?url=${encodeURIComponent(optimized)}`;
}

/**
 * Generates clean, deduplicated search terms for character portrait lookup.
 */
export function buildPortraitSearchQueries(params: {
  characterNameEn?: string;
  characterNameZh?: string;
  originalName?: string;
  mantleOrTitle?: string;
  aliases?: string[];
  versionLabel?: string;
}): string[] {
  const queries: string[] = [];
  const push = (val?: string) => {
    if (!val) return;
    const cleaned = val
      .replace(/\s*\([^)]*\)\s*/g, ' ')
      .replace(/[|]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleaned || cleaned.length < 2) return;
    if (!queries.some((q) => q.toLowerCase() === cleaned.toLowerCase())) {
      queries.push(cleaned);
    }
  };

  const mantleParts = (params.mantleOrTitle || '')
    .split(/[/·,，]/)
    .map((s) => s.trim())
    .filter(Boolean);

  push(params.characterNameEn);
  push(params.originalName);
  for (const part of mantleParts) {
    if (/[A-Za-z]/.test(part)) push(part);
  }
  for (const alias of params.aliases ?? []) {
    if (/[A-Za-z]/.test(alias)) push(alias);
  }
  push(params.characterNameZh);

  return queries.slice(0, 6);
}

/**
 * Infers likely TV show titles to query on TVMaze for live-action character portraits.
 */
export function inferTvShowQueries(params: {
  characterNameEn?: string;
  characterNameZh?: string;
  mantleOrTitle?: string;
  aliases?: string[];
  franchise?: string;
  universe?: string;
  versionLabel?: string;
  appearances?: string[];
}): string[] {
  const shows: string[] = [];
  const push = (val?: string) => {
    const cleaned = (val || '').trim();
    if (!cleaned || cleaned.length < 2) return;
    if (!shows.some((s) => s.toLowerCase() === cleaned.toLowerCase())) {
      shows.push(cleaned);
    }
  };

  // Use explicit TV/series appearances first if provided
  for (const ap of params.appearances ?? []) {
    if (/[A-Za-z]/.test(ap)) push(ap);
  }

  const combined = [
    params.characterNameEn,
    params.characterNameZh,
    params.mantleOrTitle,
    ...(params.aliases ?? []),
    params.franchise,
    params.universe,
    params.versionLabel,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (
    combined.includes('poindexter') ||
    combined.includes('bullseye') ||
    combined.includes('庞因德克斯特') ||
    combined.includes('靶眼') ||
    combined.includes('murdock') ||
    combined.includes('daredevil') ||
    combined.includes('夜魔侠') ||
    combined.includes('fisk')
  ) {
    push('Daredevil');
    push('Daredevil: Born Again');
  }
  if (combined.includes('geralt') || combined.includes('witcher') || combined.includes('猎魔人')) {
    push('The Witcher');
  }
  if (combined.includes('loki') || combined.includes('洛基')) {
    push('Loki');
  }
  if (combined.includes('wanda') || combined.includes('scarlet witch')) {
    push('WandaVision');
  }
  if (combined.includes('punisher') || combined.includes('frank castle')) {
    push('The Punisher');
  }
  if (combined.includes('mandalorian') || combined.includes('din djarin')) {
    push('The Mandalorian');
  }
  if (combined.includes('jon snow') || combined.includes('daenerys') || combined.includes('tyrion')) {
    push('Game of Thrones');
  }
  if (combined.includes('homelander') || combined.includes('butcher')) {
    push('The Boys');
  }
  if (combined.includes('walter white') || combined.includes('jesse pinkman')) {
    push('Breaking Bad');
  }

  return shows.slice(0, 3);
}

export interface SuperheroCatalogEntry {
  id: number;
  name: string;
  biography?: {
    fullName?: string;
    aliases?: string[];
    publisher?: string;
  };
  images?: {
    sm?: string;
    md?: string;
    lg?: string;
  };
}

/**
 * Matches a character against the Superhero API catalog by exact/partial name, fullName, or alias.
 */
export function matchSuperheroCatalog(
  catalog: SuperheroCatalogEntry[],
  queries: string[],
): SuperheroCatalogEntry[] {
  const normalizedQueries = queries
    .map((q) => q.trim().toLowerCase())
    .filter((q) => q.length >= 3 && /[a-z]/.test(q));
  if (normalizedQueries.length === 0) return [];

  const scored: Array<{entry: SuperheroCatalogEntry; score: number}> = [];

  for (const entry of catalog) {
    const name = (entry.name || '').trim().toLowerCase();
    const fullName = (entry.biography?.fullName || '').trim().toLowerCase();
    const aliases = (entry.biography?.aliases ?? []).map((a) => a.trim().toLowerCase());
    if (!entry.images?.lg && !entry.images?.md) continue;

    let best = 0;
    for (const q of normalizedQueries) {
      if (name === q || (fullName && fullName === q)) {
        best = Math.max(best, 100);
      } else if (aliases.some((a) => a === q)) {
        best = Math.max(best, 90);
      } else if (
        (fullName && (fullName.includes(q) || q.includes(fullName)) && fullName.length >= 5) ||
        (name.includes(q) && q.length >= 5)
      ) {
        best = Math.max(best, 75);
      } else if (aliases.some((a) => a.length >= 5 && (a.includes(q) || q.includes(a)))) {
        best = Math.max(best, 65);
      }
    }

    if (best > 0) {
      scored.push({entry, score: best});
    }
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((s) => s.entry);
}
