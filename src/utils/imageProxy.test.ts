import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildImageProxyUrl,
  buildPortraitSearchQueries,
  inferTvShowQueries,
  isAllowedProxyContentType,
  isAllowedProxyImageUrl,
  matchSuperheroCatalog,
  optimizeFandomImageUrl,
  type SuperheroCatalogEntry,
} from './imageProxy';

test('isAllowedProxyImageUrl accepts allowlisted character database and Wikimedia HTTPS image URLs', () => {
  assert.equal(
    isAllowedProxyImageUrl('https://static.tvmaze.com/uploads/images/original_untouched/171/429960.jpg'),
    true,
  );
  assert.equal(
    isAllowedProxyImageUrl(
      'https://cdn.jsdelivr.net/gh/akabab/superhero-api@0.3.0/api/images/lg/141-bullseye.jpg',
    ),
    true,
  );
  assert.equal(
    isAllowedProxyImageUrl('https://s4.anilist.co/file/anilistcdn/character/large/b40-MNypXsxSRb1R.png'),
    true,
  );
  assert.equal(
    isAllowedProxyImageUrl(
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4f/Wilson_Bethel.jpg/500px-Wilson_Bethel.jpg',
    ),
    true,
  );
});

test('isAllowedProxyImageUrl rejects non-HTTPS, non-allowlisted hosts, unapproved jsDelivr paths, private IPs, credentials, ports, and SVG', () => {
  assert.equal(isAllowedProxyImageUrl('http://static.tvmaze.com/uploads/a.jpg'), false);
  assert.equal(isAllowedProxyImageUrl('https://cdn.jsdelivr.net/npm/evil/payload.js'), false);
  assert.equal(isAllowedProxyImageUrl('https://evil.example.com/a.png'), false);
  assert.equal(isAllowedProxyImageUrl('https://127.0.0.1/a.png'), false);
  assert.equal(isAllowedProxyImageUrl('https://169.254.169.254/latest/meta-data/'), false);
  assert.equal(isAllowedProxyImageUrl('https://localhost:3000/a.png'), false);
  assert.equal(isAllowedProxyImageUrl('https://user:pass@static.tvmaze.com/a.jpg'), false);
  assert.equal(isAllowedProxyImageUrl('https://static.tvmaze.com:8443/a.jpg'), false);
  assert.equal(isAllowedProxyImageUrl('https://upload.wikimedia.org/wikipedia/commons/a/a1/Icon.svg'), false);
  assert.equal(isAllowedProxyImageUrl('javascript:alert(1)'), false);
  assert.equal(isAllowedProxyImageUrl('data:image/png;base64,AAA'), false);
});

test('isAllowedProxyContentType allows raster images and rejects SVG and HTML', () => {
  assert.equal(isAllowedProxyContentType('image/webp'), true);
  assert.equal(isAllowedProxyContentType('image/jpeg; charset=binary'), true);
  assert.equal(isAllowedProxyContentType('image/png'), true);
  assert.equal(isAllowedProxyContentType('image/svg+xml'), false);
  assert.equal(isAllowedProxyContentType('text/html; charset=utf-8'), false);
  assert.equal(isAllowedProxyContentType(null), false);
});

test('optimizeFandomImageUrl preserves Wikimedia/TVMaze URLs verbatim and builds same-origin proxy path', () => {
  const tvUrl = 'https://static.tvmaze.com/uploads/images/original_untouched/171/429960.jpg';
  assert.equal(optimizeFandomImageUrl(tvUrl, 720), tvUrl);

  const proxied = buildImageProxyUrl(tvUrl);
  assert.ok(proxied.startsWith('/api/image-proxy?url='));
  assert.equal(decodeURIComponent(proxied.slice('/api/image-proxy?url='.length)), tvUrl);

  // Rejects non-allowlisted URLs
  assert.equal(buildImageProxyUrl('https://example.com/photo.jpg'), '');
});

test('inferTvShowQueries maps Benjamin Poindexter / Bullseye to Daredevil TV series', () => {
  const shows = inferTvShowQueries({
    characterNameZh: '本杰明·庞因德克斯特',
    characterNameEn: 'Benjamin Poindexter',
    versionLabel: 'MCU Version',
  });
  assert.equal(shows[0], 'Daredevil');
});

test('matchSuperheroCatalog ranks exact matches for Spider-Man and Bullseye', () => {
  const mockCatalog: SuperheroCatalogEntry[] = [
    {
      id: 141,
      name: 'Bullseye',
      biography: {fullName: 'Lester', aliases: ['Benjamin Poindexter']},
      images: {lg: 'https://cdn.jsdelivr.net/gh/akabab/superhero-api@0.3.0/api/images/lg/141-bullseye.jpg'},
    },
    {
      id: 620,
      name: 'Spider-Man',
      biography: {fullName: 'Peter Parker', aliases: ['Spidey']},
      images: {lg: 'https://cdn.jsdelivr.net/gh/akabab/superhero-api@0.3.0/api/images/lg/620-spider-man.jpg'},
    },
  ];

  const bullseyeHits = matchSuperheroCatalog(mockCatalog, ['Benjamin Poindexter', 'Bullseye']);
  assert.equal(bullseyeHits[0]?.id, 141);

  const peterHits = matchSuperheroCatalog(mockCatalog, ['Peter Parker', 'Spider-Man']);
  assert.equal(peterHits[0]?.id, 620);
});

test('buildPortraitSearchQueries deduplicates and prioritizes English names and mantles', () => {
  const qs = buildPortraitSearchQueries({
    characterNameZh: '本杰明·庞因德克斯特',
    characterNameEn: 'Benjamin Poindexter',
    mantleOrTitle: 'Bullseye / 靶眼',
    aliases: ['Bullseye', 'Agent Poindexter'],
  });
  assert.equal(qs[0], 'Benjamin Poindexter');
  assert.ok(qs.includes('Bullseye'));
  assert.ok(qs.includes('Agent Poindexter'));
  assert.ok(qs.includes('本杰明·庞因德克斯特'));
});
