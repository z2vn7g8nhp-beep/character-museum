import type {
  ProfileSectionsMap,
  ResearchDraftPayload,
  SectionKey,
} from '../types/archive';

export interface FandomWikiPreset {
  wiki: string;
  label: string;
  franchiseZh: string;
  franchiseEn: string;
  universeName: string;
  primaryMedium: string;
  defaultLang: string;
  sampleQuery: string;
}

export const POPULAR_FANDOM_WIKIS: FandomWikiPreset[] = [
  {
    wiki: 'marvelcinematicuniverse',
    label: 'MCU 漫威电影宇宙',
    franchiseZh: '漫威电影宇宙',
    franchiseEn: 'Marvel Cinematic Universe',
    universeName: 'Earth-199999 / MCU',
    primaryMedium: 'Film',
    defaultLang: '',
    sampleQuery: 'Spider-Man',
  },
  {
    wiki: 'marvel',
    label: 'Marvel Database 漫威主宇宙',
    franchiseZh: '漫威漫画',
    franchiseEn: 'Marvel Comics',
    universeName: 'Earth-616',
    primaryMedium: 'Comic',
    defaultLang: '',
    sampleQuery: 'Peter Parker (Earth-616)',
  },
  {
    wiki: 'dc',
    label: 'DC Database DC 宇宙',
    franchiseZh: 'DC 宇宙',
    franchiseEn: 'DC Universe',
    universeName: 'Prime Earth',
    primaryMedium: 'Comic',
    defaultLang: '',
    sampleQuery: 'Bruce Wayne',
  },
  {
    wiki: 'dune',
    label: 'Dune Wiki 沙丘',
    franchiseZh: '沙丘',
    franchiseEn: 'Dune',
    universeName: 'Dune Universe',
    primaryMedium: 'Novel',
    defaultLang: '',
    sampleQuery: 'Paul Atreides',
  },
  {
    wiki: 'starwars',
    label: 'Wookieepedia 星球大战',
    franchiseZh: '星球大战',
    franchiseEn: 'Star Wars',
    universeName: 'Star Wars Canon',
    primaryMedium: 'Film',
    defaultLang: '',
    sampleQuery: 'Anakin Skywalker',
  },
  {
    wiki: 'harrypotter',
    label: 'Harry Potter 哈利·波特',
    franchiseZh: '魔法世界',
    franchiseEn: 'Wizarding World',
    universeName: 'Wizarding World',
    primaryMedium: 'Novel',
    defaultLang: '',
    sampleQuery: 'Harry Potter',
  },
  {
    wiki: 'onepiece',
    label: 'One Piece 海贼王',
    franchiseZh: '航海王',
    franchiseEn: 'One Piece',
    universeName: 'One Piece World',
    primaryMedium: 'Animation',
    defaultLang: '',
    sampleQuery: 'Monkey D. Luffy',
  },
  {
    wiki: 'naruto',
    label: 'Narutopedia 火影忍者',
    franchiseZh: '火影忍者',
    franchiseEn: 'Naruto',
    universeName: 'Naruto World',
    primaryMedium: 'Animation',
    defaultLang: '',
    sampleQuery: 'Naruto Uzumaki',
  },
  {
    wiki: 'witcher',
    label: 'Witcher Wiki 猎魔人',
    franchiseZh: '猎魔人',
    franchiseEn: 'The Witcher',
    universeName: 'The Continent',
    primaryMedium: 'Video Game',
    defaultLang: '',
    sampleQuery: 'Geralt of Rivia',
  },
  {
    wiki: 'genshin-impact',
    label: 'Genshin Impact 原神',
    franchiseZh: '原神',
    franchiseEn: 'Genshin Impact',
    universeName: 'Teyvat',
    primaryMedium: 'Video Game',
    defaultLang: '',
    sampleQuery: 'Zhongli',
  },
  {
    wiki: 'cyberpunk',
    label: 'Cyberpunk 赛博朋克',
    franchiseZh: '赛博朋克',
    franchiseEn: 'Cyberpunk',
    universeName: 'Night City / Cyberpunk',
    primaryMedium: 'Video Game',
    defaultLang: '',
    sampleQuery: 'Johnny Silverhand',
  },
  {
    wiki: 'lotr',
    label: 'One Wiki to Rule Them All 魔戒',
    franchiseZh: '中土世界',
    franchiseEn: 'Middle-earth',
    universeName: 'Arda / Middle-earth',
    primaryMedium: 'Novel',
    defaultLang: '',
    sampleQuery: 'Aragorn II',
  },
];

const SUBDOMAIN_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const LANG_REGEX = /^[a-z]{2,3}(?:-[a-z0-9]{2,8})?$/;

export function normalizeFandomSubdomain(raw: string): string | null {
  if (typeof raw !== 'string') return null;
  let cleaned = raw.trim().toLowerCase();
  if (!cleaned) return null;
  // Allow users to paste "dune.fandom.com" or "https://dune.fandom.com" into the wiki field
  if (cleaned.startsWith('http://') || cleaned.startsWith('https://')) {
    try {
      const parsed = new URL(cleaned);
      cleaned = parsed.hostname.toLowerCase();
    } catch {
      return null;
    }
  }
  if (cleaned.endsWith('.fandom.com')) {
    cleaned = cleaned.slice(0, -'.fandom.com'.length);
  } else if (cleaned.endsWith('.wikia.com')) {
    cleaned = cleaned.slice(0, -'.wikia.com'.length);
  }
  if (!SUBDOMAIN_REGEX.test(cleaned)) return null;
  if (cleaned === 'www' || cleaned === 'auth' || cleaned === 'localhost') return null;
  return cleaned;
}

export function normalizeFandomLang(raw?: string): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned || cleaned === 'en') return '';
  if (!LANG_REGEX.test(cleaned)) return '';
  return cleaned;
}

export interface ParsedFandomTarget {
  wiki: string;
  lang: string;
  title: string;
  canonicalApiBase: string;
  canonicalPageUrl: string;
}

export function buildFandomApiBase(wiki: string, lang = ''): string {
  const safeWiki = normalizeFandomSubdomain(wiki);
  if (!safeWiki) {
    throw new Error('无效的 Fandom Wiki 子域名。');
  }
  const safeLang = normalizeFandomLang(lang);
  return safeLang
    ? `https://${safeWiki}.fandom.com/${safeLang}/api.php`
    : `https://${safeWiki}.fandom.com/api.php`;
}

export function buildFandomPageUrl(wiki: string, title: string, lang = ''): string {
  const safeWiki = normalizeFandomSubdomain(wiki);
  if (!safeWiki) {
    throw new Error('无效的 Fandom Wiki 子域名。');
  }
  const safeLang = normalizeFandomLang(lang);
  const encodedTitle = encodeURIComponent(title.trim().replace(/\s+/g, '_')).replace(/%2F/gi, '/');
  return safeLang
    ? `https://${safeWiki}.fandom.com/${safeLang}/wiki/${encodedTitle}`
    : `https://${safeWiki}.fandom.com/wiki/${encodedTitle}`;
}

export function parseFandomUrl(rawUrl: string): ParsedFandomTarget | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 500) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
  if (parsed.username || parsed.password || parsed.port) return null;

  const hostname = parsed.hostname.toLowerCase();
  let sub = '';
  if (hostname.endsWith('.fandom.com')) {
    sub = hostname.slice(0, -'.fandom.com'.length);
  } else if (hostname.endsWith('.wikia.com')) {
    sub = hostname.slice(0, -'.wikia.com'.length);
  } else {
    return null;
  }

  // Strictly single-label subdomain (blocks a.b.fandom.com or malformed hostnames)
  const wiki = normalizeFandomSubdomain(sub);
  if (!wiki) return null;

  // Match /wiki/<title> or /<lang>/wiki/<title>
  const pathParts = parsed.pathname.split('/').filter(Boolean);
  let lang = '';
  let titleParts: string[] = [];

  if (pathParts.length >= 2 && pathParts[0].toLowerCase() === 'wiki') {
    titleParts = pathParts.slice(1);
  } else if (
    pathParts.length >= 3 &&
    LANG_REGEX.test(pathParts[0].toLowerCase()) &&
    pathParts[1].toLowerCase() === 'wiki'
  ) {
    lang = normalizeFandomLang(pathParts[0]);
    titleParts = pathParts.slice(2);
  } else {
    return null;
  }

  let title = '';
  try {
    title = decodeURIComponent(titleParts.join('/')).replace(/_/g, ' ').trim();
  } catch {
    title = titleParts.join('/').replace(/_/g, ' ').trim();
  }

  if (!title || title.length > 200) return null;

  return {
    wiki,
    lang,
    title,
    canonicalApiBase: buildFandomApiBase(wiki, lang),
    canonicalPageUrl: buildFandomPageUrl(wiki, title, lang),
  };
}

export function isTrustedFandomImageUrl(rawUrl: string): boolean {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    if (parsed.username || parsed.password || parsed.port) return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'static.wikia.nocookie.net' ||
      host === 'vignette.wikia.nocookie.net' ||
      host.endsWith('.wikia.nocookie.net')
    );
  } catch {
    return false;
  }
}

export function sanitizeFandomImageUrl(rawUrl: string): string {
  if (!isTrustedFandomImageUrl(rawUrl)) return '';
  const trimmed = rawUrl.trim().replace(/^http:\/\//i, 'https://');
  // Strip tiny thumbnail scaling so portrait renders crisp on high-DPI cards
  return trimmed.replace(/\/scale-to-width-down\/\d+/i, '/scale-to-width-down/700');
}

export function decodeHtmlEntities(input: string): string {
  const named: Record<string, string> = {
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&#39;': "'",
    '&apos;': "'",
    '&nbsp;': ' ',
    '&ndash;': '–',
    '&mdash;': '—',
    '&lsquo;': '‘',
    '&rsquo;': '’',
    '&ldquo;': '“',
    '&rdquo;': '”',
    '&hellip;': '…',
    '&middot;': '·',
  };
  return input
    .replace(/&(?:amp|lt|gt|quot|#39|apos|nbsp|ndash|mdash|lsquo|rsquo|ldquo|rdquo|hellip|middot);/g, (m) => named[m] || m)
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff ? String.fromCodePoint(code) : '';
    });
}

export function htmlFragmentToPlainText(html: string): string {
  if (!html) return '';
  let text = html;
  // Remove scripts, styles, edit section links, reference footnotes, navboxes, tables of contents, Fandom widgets
  text = text
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<sup[^>]*class=["'][^"']*reference[^"']*["'][^>]*>[\s\S]*?<\/sup>/gi, '')
    .replace(/<span[^>]*class=["'][^"']*mw-editsection[^"']*["'][^>]*>[\s\S]*?<\/span>/gi, '')
    .replace(/<div[^>]*id=["']toc["'][^>]*>[\s\S]*?<\/div>/gi, '')
    .replace(/<div[^>]*class=["'][^"']*(?:\btoc\b|quick-answers|hatnote|dablink|notice|messagebox|ambox|navbox)[^"']*["'][^>]*>[\s\S]*?<\/div>/gi, '')
    .replace(/<nav[\s\S]*?<\/nav>/gi, '')
    .replace(/<figcaption[\s\S]*?<\/figcaption>/gi, '')
    .replace(/<figure[\s\S]*?<\/figure>/gi, '');

  // Preserve readable line structure
  text = text
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|tr|blockquote|h[1-6])>/gi, '\n\n')
    .replace(/<li[^>]*>/gi, '\n• ')
    .replace(/<\/li>/gi, '')
    .replace(/<[^>]+>/g, '');

  text = decodeHtmlEntities(text);
  return text
    .replace(/\r/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export interface ParsedInfobox {
  title: string;
  imageUrl: string;
  imageCaption: string;
  fields: Array<{source: string; label: string; value: string; items: string[]}>;
}

export function parseFandomInfoboxHtml(html: string): ParsedInfobox {
  const asideMatch = html.match(/<aside[^>]*portable-infobox[\s\S]*?<\/aside>/i);
  if (!asideMatch) {
    return {title: '', imageUrl: '', imageCaption: '', fields: []};
  }
  const asideHtml = asideMatch[0];

  const titleMatch = asideHtml.match(/<h2[^>]*pi-title[^>]*>([\s\S]*?)<\/h2>/i);
  const title = titleMatch ? htmlFragmentToPlainText(titleMatch[1]).replace(/\n+/g, ' ').trim() : '';

  let imageUrl = '';
  const imgHrefMatch = asideHtml.match(/<figure[^>]*pi-image[\s\S]*?<a[^>]*href=["']([^"']+)["']/i);
  const imgSrcMatch = asideHtml.match(/<figure[^>]*pi-image[\s\S]*?<img[^>]*src=["']([^"']+)["']/i);
  const rawImg = imgHrefMatch?.[1] || imgSrcMatch?.[1] || '';
  if (rawImg) {
    imageUrl = sanitizeFandomImageUrl(decodeHtmlEntities(rawImg));
  }

  const captionMatch = asideHtml.match(/<figcaption[^>]*>([\s\S]*?)<\/figcaption>/i);
  const imageCaption = captionMatch ? htmlFragmentToPlainText(captionMatch[1]).replace(/\n+/g, ' ').trim() : '';

  const fields: ParsedInfobox['fields'] = [];
  // Split strictly on outer `.pi-data` containers (never `.pi-data-value` or `.pi-data-label`)
  const parts = asideHtml
    .split(/<div[^>]*class=["'][^"']*\bpi-data(?!-)[^"']*["'][^>]*>/i)
    .slice(1);
  if (parts.length > 0) {
    for (const part of parts) {
      const labelMatch = part.match(/<h3[^>]*\bpi-data-label\b[^>]*>([\s\S]*?)<\/h3>/i);
      const valStart = part.match(/<div[^>]*\bpi-data-value\b[^>]*>/i);
      if (!labelMatch || !valStart || valStart.index === undefined) continue;
      const label = htmlFragmentToPlainText(labelMatch[1]).replace(/\n+/g, ' ').trim();
      const afterValStart = part.slice(valStart.index + valStart[0].length);
      // Extract up to matching closing div of pi-data-value (handles simple nested divs)
      let depth = 1;
      let cursor = 0;
      const tagRegex = /<\/?div\b[^>]*>/gi;
      tagRegex.lastIndex = 0;
      let endIdx = afterValStart.length;
      let m: RegExpExecArray | null;
      while ((m = tagRegex.exec(afterValStart)) !== null) {
        if (m[0].startsWith('</')) {
          depth -= 1;
          if (depth === 0) {
            endIdx = m.index;
            break;
          }
        } else {
          depth += 1;
        }
        cursor = m.index + m[0].length;
        if (cursor > 20000) break;
      }
      const valueHtml = afterValStart.slice(0, endIdx);
      const plainValue = htmlFragmentToPlainText(valueHtml);
      if (!label || !plainValue) continue;
      const items = plainValue
        .split(/\n+/)
        .map((line) => line.replace(/^•\s*/, '').trim())
        .filter(Boolean);
      const joined = items.join(' / ');
      fields.push({
        source: label.toLowerCase(),
        label,
        value: joined,
        items,
      });
    }
  }

  return {title, imageUrl, imageCaption, fields};
}

export interface FandomParsedSection {
  heading: string;
  level: number;
  text: string;
  bullets: string[];
}

export function extractFandomSectionsFromHtml(fullHtml: string): {
  leadText: string;
  sections: FandomParsedSection[];
} {
  // Strip portable-infobox and top notice boxes before extracting prose
  const withoutAside = fullHtml.replace(/<aside[^>]*portable-infobox[\s\S]*?<\/aside>/gi, '');

  // Split by <h2> headings (MediaWiki wraps heading text inside <span class="mw-headline"> or directly in <h2>)
  const h2Regex = /<h2\b[^>]*>([\s\S]*?)<\/h2>/gi;
  const matches: Array<{index: number; end: number; heading: string}> = [];
  let match: RegExpExecArray | null;
  while ((match = h2Regex.exec(withoutAside)) !== null) {
    const heading = htmlFragmentToPlainText(match[1]).replace(/\[\s*edit\s*\]/gi, '').replace(/\n+/g, ' ').trim();
    if (!heading || heading.toLowerCase() === 'contents' || heading === '目录') continue;
    matches.push({index: match.index, end: match.index + match[0].length, heading});
  }

  const leadHtml = matches.length > 0 ? withoutAside.slice(0, matches[0].index) : withoutAside;
  // Remove top disambiguation / notice tables, TOC lists, and inline quotes from lead prose
  const cleanLeadHtml = leadHtml
    .replace(/<table[\s\S]*?<\/table>/gi, '')
    .replace(/<blockquote[\s\S]*?<\/blockquote>/gi, '')
    .replace(/<ul[\s\S]*?<\/ul>/gi, '');
  let leadText = htmlFragmentToPlainText(cleanLeadHtml);
  // Strip residual Fandom "Featured Article" / "For ... see ..." / "Quick Answers" chrome lines
  const qaIdx = leadText.search(/\bQuick Answers\b/i);
  if (qaIdx > 40) {
    leadText = leadText.slice(0, qaIdx).trim();
  }
  leadText = leadText
    .split('\n')
    .filter((line) => {
      const l = line.trim();
      if (!l) return true;
      if (/^This page was made a Featured Article/i.test(l)) return false;
      if (/^View the archived version here/i.test(l)) return false;
      if (/^For .+?, see .+/i.test(l)) return false;
      if (/^•\s*\d+(?:\.\d+)*\s+/.test(l)) return false;
      return true;
    })
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 4000);

  const sections: FandomParsedSection[] = [];
  for (let i = 0; i < matches.length; i++) {
    const start = matches[i].end;
    const end = i + 1 < matches.length ? matches[i + 1].index : withoutAside.length;
    const bodyHtml = withoutAside.slice(start, end);

    // Extract bullet items from <li> or <h3> subheadings
    const bullets: string[] = [];
    const liRegex = /<li[^>]*>([\s\S]*?)<\/li>/gi;
    let liMatch: RegExpExecArray | null;
    while ((liMatch = liRegex.exec(bodyHtml)) !== null) {
      const cleaned = htmlFragmentToPlainText(liMatch[1]).replace(/\n+/g, ' ').trim();
      if (cleaned && cleaned.length >= 2 && cleaned.length <= 240) {
        bullets.push(cleaned);
      }
      if (bullets.length >= 30) break;
    }

    const text = htmlFragmentToPlainText(bodyHtml).slice(0, 10000);
    if (text || bullets.length > 0) {
      sections.push({
        heading: matches[i].heading,
        level: 2,
        text,
        bullets,
      });
    }
  }

  return {leadText, sections};
}

export function classifyFandomHeadingToSectionKey(heading: string): SectionKey | null {
  const h = heading.trim().toLowerCase();

  if (/(biography|history|background|story|plot|life|early life|传记|经历|生平|背景|历史|故事)/i.test(h)) {
    return 'biography';
  }
  if (/(personality|character|traits|psychology|性格|心理|个性)/i.test(h)) {
    return 'personality';
  }
  if (/(appearance|physical|description|attire|costume|design|looks|外貌|外观|造型|形象|服装)/i.test(h)) {
    return 'appearance';
  }
  if (/(power|abilit|skill|strength|weakness|combat|fighting|capabilit|能力|技能|实力|战斗|弱点)/i.test(h)) {
    return 'powers';
  }
  if (/(equipment|weapon|paraphernalia|gear|arsenal|vehicle|suit|armor|facilities|武器|装备|道具|载具)/i.test(h)) {
    return 'equipment';
  }
  if (/(relationship|family|allies|enemies|romance|affiliat|associat|关系|人际|亲属|盟友|敌人)/i.test(h)) {
    return 'relationships';
  }
  if (/(timeline|chronology|时间线|年表)/i.test(h)) {
    return 'timeline';
  }
  if (/(appearance|filmography|media|appearances|作品|出场|登场)/i.test(h)) {
    // Note: "physical appearance" already caught above; plural "appearances" maps here
    if (/appearances|filmography|media|出场|登场|作品/i.test(h)) {
      return 'appearances';
    }
  }
  if (/(quote|dialogue|saying|台词|语录|名言)/i.test(h)) {
    return 'quotes';
  }
  if (/(behind the scenes|development|creation|production|casting|notes|幕后|创作|制作|开发)/i.test(h)) {
    return 'behindTheScenes';
  }
  if (/(trivia|fun fact|easter egg|cultural|趣闻|冷知识|花絮|彩蛋)/i.test(h)) {
    return 'trivia';
  }
  if (/(reference|source|external link|see also|bibliography|参考|来源|外部链接)/i.test(h)) {
    return 'sources';
  }
  return null;
}

function findInfoboxField(
  fields: ParsedInfobox['fields'],
  pattern: RegExp,
): ParsedInfobox['fields'][number] | undefined {
  return fields.find((f) => pattern.test(f.label));
}

function splitNameAndDescription(line: string): {name: string; description: string} {
  const colonMatch = line.match(/^([^:：]{2,80})[:：]\s*(.+)$/);
  if (colonMatch) {
    return {name: colonMatch[1].trim(), description: colonMatch[2].trim()};
  }
  const dashMatch = line.match(/^(.{2,80}?)\s+[—–-]\s+(.+)$/);
  if (dashMatch) {
    return {name: dashMatch[1].trim(), description: dashMatch[2].trim()};
  }
  return {name: line.slice(0, 80).trim(), description: ''};
}

export interface FandomArticleInput {
  wiki: string;
  lang: string;
  pageTitle: string;
  pageUrl: string;
  siteName?: string;
  html: string;
  pageImageUrl?: string;
  categories?: string[];
  sectionsMeta?: Array<{line: string; level: string}>;
}

export function mapFandomArticleToDraft(input: FandomArticleInput): ResearchDraftPayload {
  const preset = POPULAR_FANDOM_WIKIS.find((p) => p.wiki === input.wiki);
  const infobox = parseFandomInfoboxHtml(input.html);
  const {leadText, sections} = extractFandomSectionsFromHtml(input.html);

  const portraitUrl =
    sanitizeFandomImageUrl(input.pageImageUrl || '') ||
    infobox.imageUrl ||
    '';

  const realNameField = findInfoboxField(infobox.fields, /^(real name|full name|birth name|name|本名|全名|真实姓名)/i);
  const aliasField = findInfoboxField(infobox.fields, /(alias|also known|nickname|title|codename|别名|称号|绰号|头衔)/i);
  const speciesField = findInfoboxField(infobox.fields, /(species|race|kind|物种|种族)/i);
  const affiliationField = findInfoboxField(infobox.fields, /(affiliation|organization|faction|group|house|team|所属|阵营|组织)/i);
  const creatorField = findInfoboxField(infobox.fields, /(creator|created by|author|作者|创作者)/i);
  const performerField = findInfoboxField(infobox.fields, /(portrayed|actor|voice|voiced by|played by|演员|配音|饰演)/i);
  const firstAppField = findInfoboxField(infobox.fields, /(first appearance|debut|首次登场|初登场)/i);
  const universeField = findInfoboxField(infobox.fields, /(universe|reality|earth|continuity|宇宙|世界观)/i);

  const canonicalTitle = infobox.title || input.pageTitle;
  const hasCjk = /[\u4e00-\u9fff]/.test(canonicalTitle);

  const sectionBuckets: Partial<Record<SectionKey, string[]>> = {};
  const appendBucket = (key: SectionKey, text: string) => {
    const cleaned = text.trim();
    if (!cleaned) return;
    if (!sectionBuckets[key]) sectionBuckets[key] = [];
    sectionBuckets[key]!.push(cleaned);
  };

  if (leadText) {
    appendBucket('overview', leadText);
  }

  if (infobox.fields.length > 0) {
    const infoboxSummary = infobox.fields
      .slice(0, 24)
      .map((f) => `${f.label}：${f.value}`)
      .join('\n');
    appendBucket('identity', infoboxSummary);
  }

  const abilitiesList: ResearchDraftPayload['abilitiesList'] = [];
  const equipmentList: ResearchDraftPayload['equipmentList'] = [];
  const relationshipsList: ResearchDraftPayload['relationshipsList'] = [];
  const timelineList: ResearchDraftPayload['timelineList'] = [];
  const appearancesList: ResearchDraftPayload['appearancesList'] = [];

  for (const sec of sections) {
    // Handle exact "Appearances" vs "Physical Appearance" carefully
    let key: SectionKey | null = null;
    if (/^appearances$/i.test(sec.heading.trim()) || /出场记录|登场作品/i.test(sec.heading)) {
      key = 'appearances';
    } else {
      key = classifyFandomHeadingToSectionKey(sec.heading);
    }

    if (key) {
      appendBucket(key, `【${sec.heading}】\n${sec.text}`);
    } else if (sec.text.length > 40) {
      // Preserve unmapped Fandom sections in biography or trivia so rich lore isn't lost
      appendBucket('biography', `【${sec.heading}】\n${sec.text}`);
    }

    if (key === 'powers') {
      for (const b of sec.bullets.slice(0, 12)) {
        const {name, description} = splitNameAndDescription(b);
        if (name) abilitiesList.push({name, category: 'Fandom 能力条目', description});
      }
    } else if (key === 'equipment') {
      for (const b of sec.bullets.slice(0, 12)) {
        const {name, description} = splitNameAndDescription(b);
        if (name) equipmentList.push({name, category: 'Fandom 装备条目', description});
      }
    } else if (key === 'relationships') {
      for (const b of sec.bullets.slice(0, 12)) {
        const {name, description} = splitNameAndDescription(b);
        if (name) {
          relationshipsList.push({
            targetDisplayName: name,
            relationType: '关联人物',
            description,
          });
        }
      }
    } else if (key === 'appearances') {
      for (const b of sec.bullets.slice(0, 14)) {
        const yearMatch = b.match(/\b(19\d{2}|20\d{2})\b/);
        appearancesList.push({
          workTitleZh: b.slice(0, 120),
          workTitleEn: b.slice(0, 120),
          workType: preset?.primaryMedium === 'Novel' ? 'novel' : 'film',
          releaseYear: yearMatch?.[1] || '',
          role: 'Appearance',
          notes: 'Imported from Fandom',
        });
      }
    }
  }

  // Extract timeline milestones from H3 subheadings inside Biography if timeline section is absent
  if (input.sectionsMeta && input.sectionsMeta.length > 0) {
    let inBio = false;
    for (const meta of input.sectionsMeta) {
      const lvl = Number(meta.level);
      const cleanLine = htmlFragmentToPlainText(meta.line).trim();
      if (lvl === 2) {
        inBio = /(biography|history|life|story|传记|经历)/i.test(cleanLine);
      } else if (inBio && lvl === 3 && cleanLine && timelineList.length < 12) {
        const eraMatch = cleanLine.match(/\(([^)]{2,30})\)/);
        timelineList.push({
          eraOrDate: eraMatch?.[1] || '',
          title: cleanLine.replace(/\([^)]*\)/g, '').trim() || cleanLine,
          description: `源自 Fandom「${input.pageTitle}」传记章节`,
        });
      }
    }
  }

  // Backfill equipmentList & relationshipsList from Infobox when article lacks dedicated H2 sections
  const weaponsField = findInfoboxField(infobox.fields, /(weapon|equipment|gear|paraphernalia|armaments|武器|装备)/i);
  if (equipmentList.length === 0 && weaponsField) {
    for (const item of weaponsField.items.slice(0, 10)) {
      equipmentList.push({name: item.slice(0, 80), category: 'Fandom Infobox 武器/装备', description: ''});
    }
    if (!sectionBuckets.equipment && weaponsField.items.length > 0) {
      appendBucket('equipment', `【${weaponsField.label}】\n${weaponsField.items.map((i) => `• ${i}`).join('\n')}`);
    }
  }

  const familyFields = infobox.fields.filter((f) =>
    /(family|relative|romance|spouse|partner|parent|children|ally|allies|enem|mentor|亲属|家人|关系|配偶|盟友|敌人)/i.test(
      f.label,
    ),
  );
  if (relationshipsList.length === 0 && familyFields.length > 0) {
    const seenRel = new Set<string>();
    const relLines: string[] = [];
    for (const field of familyFields) {
      for (const item of field.items) {
        const cleaned = item.replace(/†/g, '').trim();
        if (!cleaned || seenRel.has(cleaned.toLowerCase())) continue;
        seenRel.add(cleaned.toLowerCase());
        const parenMatch = cleaned.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
        const targetName = parenMatch ? parenMatch[1].trim() : cleaned;
        const relationType = parenMatch ? parenMatch[2].trim() : field.label;
        relationshipsList.push({
          targetDisplayName: targetName.slice(0, 80),
          relationType: relationType.slice(0, 40),
          description: `源自 Fandom Infobox「${field.label}」`,
        });
        relLines.push(`• ${targetName}（${relationType}）`);
        if (relationshipsList.length >= 12) break;
      }
      if (relationshipsList.length >= 12) break;
    }
    if (!sectionBuckets.relationships && relLines.length > 0) {
      appendBucket('relationships', `【Infobox 人物关系】\n${relLines.join('\n')}`);
    }
  }

  if (timelineList.length > 0 && !sectionBuckets.timeline) {
    appendBucket(
      'timeline',
      timelineList.map((t, idx) => `${idx + 1}. ${t.eraOrDate ? `[${t.eraOrDate}] ` : ''}${t.title}`).join('\n'),
    );
  }

  // Add quotes from blockquote tags in lead if quotes section is missing
  if (!sectionBuckets.quotes) {
    const quoteMatches = Array.from(input.html.matchAll(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi))
      .map((m) => htmlFragmentToPlainText(m[1]))
      .filter((q) => q.length >= 12 && q.length <= 500)
      .slice(0, 5);
    if (quoteMatches.length > 0) {
      appendBucket('quotes', quoteMatches.join('\n\n'));
    }
  }

  appendBucket(
    'sources',
    `Fandom Wiki (${input.siteName || `${input.wiki}.fandom.com`}): ${input.pageTitle}\n${input.pageUrl}\n内容遵循 Fandom 社区 CC-BY-SA 许可协议，抓取自官方 MediaWiki API。`,
  );

  const builtSections: Partial<ProfileSectionsMap> = {};
  const allKeys: SectionKey[] = [
    'overview',
    'identity',
    'appearance',
    'personality',
    'biography',
    'powers',
    'equipment',
    'relationships',
    'timeline',
    'appearances',
    'quotes',
    'behindTheScenes',
    'trivia',
    'sources',
  ];

  for (const key of allKeys) {
    const chunks = sectionBuckets[key];
    if (chunks && chunks.length > 0) {
      const content = chunks.join('\n\n').slice(0, 11800);
      builtSections[key] = {
        content,
        status: 'partial',
        evidenceLevel: 'community',
        verificationNote: `抓取自 Fandom (${input.wiki}.fandom.com)`,
      };
    } else {
      builtSections[key] = {
        content: '',
        status: 'missing',
        evidenceLevel: 'community',
        verificationNote: '该 Fandom 页面未包含对应章节',
      };
    }
  }

  const aliases = (aliasField?.items || [])
    .slice(0, 12)
    .map((name) => ({name, kind: 'alias'}));

  // If infobox has a distinct real name vs page title, keep page title as mantle/alias
  const realName = realNameField?.items[0] || '';
  const canonicalEn = hasCjk ? '' : realName || canonicalTitle;
  const canonicalZh = hasCjk ? canonicalTitle : canonicalTitle;

  const franchiseNameEn = preset?.franchiseEn || input.siteName || `${input.wiki} Wiki`;
  const franchiseNameZh = preset?.franchiseZh || input.siteName || `${input.wiki} Wiki`;
  const universeName = universeField?.items[0] || preset?.universeName || `${franchiseNameEn} Continuity`;

  // Derive a helpful version label from wiki/universe
  const versionLabel = preset
    ? `${preset.universeName} (Fandom)`
    : `${input.siteName || input.wiki} Fandom`;

  return {
    canonicalNameZh: canonicalZh,
    canonicalNameEn: canonicalEn || canonicalTitle,
    originalName: canonicalTitle,
    mantleOrTitle: realName && realName !== canonicalTitle ? canonicalTitle : aliasField?.items[0] || '',
    versionLabel,
    portraitUrl,
    portraitCaption: infobox.imageCaption || `${canonicalTitle} · Fandom`,
    infoboxFields: infobox.fields.slice(0, 20).map((f) => ({label: f.label, value: f.value})),
    franchise: {
      nameZh: franchiseNameZh,
      nameEn: franchiseNameEn,
      description: `源自 Fandom 社区百科（${input.wiki}.fandom.com）`,
    },
    universe: {
      nameZh: universeName,
      nameEn: universeName,
      designation: preset?.wiki.toUpperCase() || input.wiki.toUpperCase(),
      description: '',
    },
    continuity: {
      name: universeName,
      medium: preset?.primaryMedium || 'Film',
      description: '',
    },
    primaryMedium: preset?.primaryMedium || 'Film',
    aliases,
    species: (speciesField?.items || []).slice(0, 4).map((s) => ({nameZh: s, nameEn: s})),
    organizations: (affiliationField?.items || []).slice(0, 6).map((o) => ({nameZh: o, nameEn: o, description: ''})),
    creators: (creatorField?.items || []).slice(0, 4).map((c) => ({name: c, role: 'Creator'})),
    performers: (performerField?.items || []).slice(0, 4).map((p) => ({name: p, medium: preset?.primaryMedium || 'Film', notes: ''})),
    firstAppearance: {
      titleZh: firstAppField?.items[0] || '',
      titleEn: firstAppField?.items[0] || '',
      workType: 'film',
      releaseYear: '',
    },
    researchScopeNote: `已通过 Fandom 官方 MediaWiki API 实时抓取「${input.pageTitle}」完整页面（含 ${infobox.fields.length} 项 Infobox 设定字段、${sections.length} 个正文分节${portraitUrl ? '与高分辨率人物肖像' : ''}）。Fandom 属于社区百科（CC-BY-SA），可在入库前勾选需要保留的章节或启用 AI 中文编译。`,
    sections: builtSections,
    abilitiesList,
    equipmentList,
    relationshipsList,
    timelineList,
    appearancesList,
    unverifiedClaims: ['Fandom 社区词条由爱好者共同维护，重要设定建议结合原作或官方资料复核。'],
  };
}
