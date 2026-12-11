import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFandomApiBase,
  classifyFandomHeadingToSectionKey,
  isTrustedFandomImageUrl,
  mapFandomArticleToDraft,
  normalizeFandomSubdomain,
  parseFandomInfoboxHtml,
  parseFandomUrl,
} from './fandomParser';

test('parseFandomUrl parses English and localized Fandom wiki URLs accurately', () => {
  const en = parseFandomUrl('https://marvelcinematicuniverse.fandom.com/wiki/Spider-Man');
  assert.ok(en);
  assert.equal(en.wiki, 'marvelcinematicuniverse');
  assert.equal(en.lang, '');
  assert.equal(en.title, 'Spider-Man');
  assert.equal(en.canonicalApiBase, 'https://marvelcinematicuniverse.fandom.com/api.php');

  const zh = parseFandomUrl('https://marvelcinematicuniverse.fandom.com/zh/wiki/%E8%9C%98%E8%9B%9B%E4%BE%A0');
  assert.ok(zh);
  assert.equal(zh.wiki, 'marvelcinematicuniverse');
  assert.equal(zh.lang, 'zh');
  assert.equal(zh.title, '蜘蛛侠');
  assert.equal(zh.canonicalApiBase, 'https://marvelcinematicuniverse.fandom.com/zh/api.php');
});

test('parseFandomUrl blocks non-Fandom hosts, private IPs, and SSRF attempts', () => {
  assert.equal(parseFandomUrl('https://example.com/wiki/Spider-Man'), null);
  assert.equal(parseFandomUrl('http://127.0.0.1/wiki/Spider-Man'), null);
  assert.equal(parseFandomUrl('http://169.254.169.254/latest/meta-data'), null);
  assert.equal(parseFandomUrl('https://dune.fandom.com.evil.com/wiki/Paul'), null);
  assert.equal(parseFandomUrl('https://a.b.fandom.com/wiki/Paul'), null);
  assert.equal(parseFandomUrl('https://user:pass@dune.fandom.com/wiki/Paul'), null);
  assert.equal(parseFandomUrl('https://dune.fandom.com:8443/wiki/Paul'), null);
  assert.equal(parseFandomUrl('javascript:alert(1)'), null);
});

test('normalizeFandomSubdomain accepts clean wiki slugs and strips fandom.com suffix', () => {
  assert.equal(normalizeFandomSubdomain('dune'), 'dune');
  assert.equal(normalizeFandomSubdomain('genshin-impact.fandom.com'), 'genshin-impact');
  assert.equal(normalizeFandomSubdomain('https://starwars.fandom.com'), 'starwars');
  assert.equal(normalizeFandomSubdomain('127.0.0.1'), null);
  assert.equal(normalizeFandomSubdomain('foo/bar'), null);
  assert.equal(normalizeFandomSubdomain('www'), null);
  assert.equal(buildFandomApiBase('dune', 'zh'), 'https://dune.fandom.com/zh/api.php');
});

test('isTrustedFandomImageUrl only allows Wikia/Fandom image hosts', () => {
  assert.equal(
    isTrustedFandomImageUrl('https://static.wikia.nocookie.net/dune/images/d/dc/Paul.jpg/revision/latest'),
    true,
  );
  assert.equal(isTrustedFandomImageUrl('https://evil.example/a.jpg'), false);
  assert.equal(isTrustedFandomImageUrl('javascript:alert(1)'), false);
});

test('parseFandomInfoboxHtml extracts title, image, and key-value rows without citations', () => {
  const sampleHtml = `
    <aside class="portable-infobox">
      <h2 class="pi-item pi-title">Paul Atreides</h2>
      <figure class="pi-item pi-image">
        <a href="https://static.wikia.nocookie.net/dune/images/d/dc/Paul.jpg/revision/latest/scale-to-width-down/268">
          <img src="https://static.wikia.nocookie.net/dune/images/d/dc/Paul.jpg/revision/latest/scale-to-width-down/268" />
        </a>
      </figure>
      <div class="pi-item pi-data" data-source="alias">
        <h3 class="pi-data-label">Aliases</h3>
        <div class="pi-data-value"><ul><li>Usul<sup class="reference">[1]</sup></li><li>Muad&#39;Dib</li></ul></div>
      </div>
      <div class="pi-item pi-data" data-source="species">
        <h3 class="pi-data-label">Species</h3>
        <div class="pi-data-value">Human</div>
      </div>
    </aside>
  `;
  const parsed = parseFandomInfoboxHtml(sampleHtml);
  assert.equal(parsed.title, 'Paul Atreides');
  assert.ok(parsed.imageUrl.includes('/scale-to-width-down/700'));
  assert.equal(parsed.fields.length, 2);
  assert.equal(parsed.fields[0].label, 'Aliases');
  assert.deepEqual(parsed.fields[0].items, ['Usul', "Muad'Dib"]);
  assert.equal(parsed.fields[1].value, 'Human');
});

test('mapFandomArticleToDraft maps Fandom HTML into 14 sections and structured lists', () => {
  const html = `
    <aside class="portable-infobox">
      <h2 class="pi-item pi-title">Peter Parker</h2>
      <figure class="pi-item pi-image">
        <a href="https://static.wikia.nocookie.net/marvelcinematicuniverse/images/a/a1/Spidey.jpg/revision/latest">
          <img src="https://static.wikia.nocookie.net/marvelcinematicuniverse/images/a/a1/Spidey.jpg/revision/latest" />
        </a>
      </figure>
      <div class="pi-item pi-data">
        <h3 class="pi-data-label">Alias(es)</h3>
        <div class="pi-data-value">Spider-Man<br/>Web-Slinger</div>
      </div>
      <div class="pi-item pi-data">
        <h3 class="pi-data-label">Affiliation</h3>
        <div class="pi-data-value">Avengers</div>
      </div>
    </aside>
    <p>Peter Benjamin Parker is a superhero known as Spider-Man.<sup class="reference">[1]</sup></p>
    <h2><span class="mw-headline">Biography</span></h2>
    <p>Born in Queens, New York, Peter gained spider-like abilities.</p>
    <h2><span class="mw-headline">Powers and Abilities</span></h2>
    <ul>
      <li>Spider-Sense: Precognitive danger awareness.</li>
      <li>Wall-Crawling: Adhesion to solid surfaces.</li>
    </ul>
    <h2><span class="mw-headline">Equipment</span></h2>
    <ul>
      <li>Web-Shooters: Wrist-mounted synthetic webbing launchers.</li>
    </ul>
    <h2><span class="mw-headline">Relationships</span></h2>
    <ul>
      <li>Tony Stark: Mentor and benefactor.</li>
    </ul>
    <h2><span class="mw-headline">Trivia</span></h2>
    <p>First appeared in Captain America: Civil War.</p>
  `;

  const draft = mapFandomArticleToDraft({
    wiki: 'marvelcinematicuniverse',
    lang: '',
    pageTitle: 'Spider-Man',
    pageUrl: 'https://marvelcinematicuniverse.fandom.com/wiki/Spider-Man',
    siteName: 'Marvel Cinematic Universe Wiki',
    html,
    sectionsMeta: [
      {line: 'Biography', level: '2'},
      {line: 'Early Life (2001-2016)', level: '3'},
    ],
  });

  assert.equal(draft.canonicalNameEn, 'Peter Parker');
  assert.ok(draft.portraitUrl?.startsWith('https://static.wikia.nocookie.net/'));
  assert.equal(draft.aliases.length, 2);
  assert.equal(draft.abilitiesList.length, 2);
  assert.equal(draft.abilitiesList[0].name, 'Spider-Sense');
  assert.equal(draft.equipmentList.length, 1);
  assert.equal(draft.relationshipsList.length, 1);
  assert.equal(draft.timelineList.length, 1);
  assert.equal(draft.timelineList[0].eraOrDate, '2001-2016');
  assert.ok(draft.sections.overview?.content.includes('Peter Benjamin Parker'));
  assert.ok(draft.sections.identity?.content.includes('Avengers'));
  assert.ok(draft.sections.powers?.content.includes('Spider-Sense'));
  assert.ok(draft.sections.trivia?.content.includes('Civil War'));
  assert.equal(classifyFandomHeadingToSectionKey('Behind the Scenes'), 'behindTheScenes');
  assert.equal(classifyFandomHeadingToSectionKey('Description'), 'appearance');
});

test('mapFandomArticleToDraft strips Fandom chrome from overview and backfills weapons/family from Infobox', () => {
  const html = `
    <aside class="portable-infobox">
      <h2 class="pi-item pi-title">Paul Atreides</h2>
      <div class="pi-item pi-data">
        <h3 class="pi-data-label">Weapons</h3>
        <div class="pi-data-value"><ul><li>Crysknife</li><li>Rapier</li></ul></div>
      </div>
      <div class="pi-item pi-data">
        <h3 class="pi-data-label">Family members</h3>
        <div class="pi-data-value"><ul><li>Jessica Atreides † (mother)</li><li>Chani Kynes † (concubine)</li></ul></div>
      </div>
    </aside>
    <p>This page was made a Featured Article</p>
    <p>Paul-Muad'Dib Atreides was the last Duke of House Atreides.</p>
    <p>Quick Answers Who is Paul Atreides?</p>
    <h2>Description</h2>
    <p>Lean, with dark hair and blue-within-blue eyes.</p>
  `;
  const draft = mapFandomArticleToDraft({
    wiki: 'dune',
    lang: '',
    pageTitle: 'Paul Atreides',
    pageUrl: 'https://dune.fandom.com/wiki/Paul_Atreides',
    siteName: 'Dune Wiki',
    html,
  });
  assert.ok(draft.sections.overview?.content.includes('last Duke of House Atreides'));
  assert.equal(draft.sections.overview?.content.includes('Featured Article'), false);
  assert.equal(draft.sections.overview?.content.includes('Quick Answers'), false);
  assert.ok(draft.sections.appearance?.content.includes('blue-within-blue'));
  assert.equal(draft.equipmentList.length, 2);
  assert.equal(draft.equipmentList[0].name, 'Crysknife');
  assert.equal(draft.relationshipsList.length, 2);
  assert.equal(draft.relationshipsList[0].targetDisplayName, 'Jessica Atreides');
  assert.equal(draft.relationshipsList[0].relationType, 'mother');
});
