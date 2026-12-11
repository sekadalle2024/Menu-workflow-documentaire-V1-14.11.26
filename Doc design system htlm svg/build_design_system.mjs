import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BRAND_THEMES,
  buildSvgDocument,
  escHtml,
  escXml,
  svgBrandLogo,
  wrapLines,
} from './_generator/tokens_and_svg.mjs';
import { buildPagesAndHierarchyEntries } from './_generator/sections_pages.mjs';
import { buildSpecialComponentsEntries } from './_generator/sections_specials.mjs';
import { buildWorkflowsAndStepsEntries } from './_generator/sections_workflows_and_steps.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_ROOT = __dirname;

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function buildMasterSvg(allEntries) {
  const pillars = [
    { id: 'pillar-01', title: '01 · Pages & Hiérarchie UI', prefix: '01_Pages', color: '#8B0000' },
    { id: 'pillar-02', title: '02 · Composants Spéciaux', prefix: '02_Composants_Speciaux', color: '#0F172A' },
    { id: 'pillar-03', title: '03 · Composants Workflow', prefix: '03_Composants_Workflow', color: '#1D4ED8' },
    { id: 'pillar-04', title: '04 · Étapes Mission Multi-Tables', prefix: '04_Composants_Etape_de_Mission_par_Logiciel', color: '#059669' },
  ];

  const colW = 360;
  const gap = 24;
  const maxItems = Math.max(...pillars.map((p) => allEntries.filter((e) => e.relDir.startsWith(p.prefix)).length));
  const boardH = Math.max(820, 260 + maxItems * 32);
  const boardW = 48 + pillars.length * colW + (pillars.length - 1) * gap;

  let body = `<g id="master-header" data-motion-node="master-header">
    <rect x="24" y="20" width="${boardW - 48}" height="88" rx="14" fill="#5F0B14" stroke="#FB7185" stroke-width="1.5"/>
    ${svgBrandLogo(68, 64, 20, 'master-brand-logo')}
    <text x="104" y="58" font-family="Plus Jakarta Sans, sans-serif" font-size="20" font-weight="800" fill="#FFFFFF">E-audit Design System Intégral · Figma HTML + Vector SVG</text>
    <text x="104" y="82" font-family="Plus Jakarta Sans, sans-serif" font-size="12.5" fill="#FECDD3">${allEntries.length} composants vectoriels &amp; HTML · 21 Thèmes · Compatible Remotion, Three.js, Paper.js &amp; GSAP</text>
  </g>`;

  // Theme swatches strip
  body += `<g id="master-themes-strip" data-motion-node="master-themes-strip">
    <rect x="24" y="122" width="${boardW - 48}" height="52" rx="10" fill="#FFFFFF" stroke="#E2C2C7"/>
    <text x="40" y="152" font-family="Plus Jakarta Sans, sans-serif" font-size="12" font-weight="700" fill="#5F0B14">21 Palettes :</text>`;
  BRAND_THEMES.forEach((t, i) => {
    const cx = 148 + i * 64;
    body += `<circle cx="${cx}" cy="148" r="10" fill="${t.swatch}" stroke="${t.border}" stroke-width="1.5"/>
    <text x="${cx}" y="167" font-family="Plus Jakarta Sans, sans-serif" font-size="8.5" fill="#475569" text-anchor="middle">${escXml(t.label.slice(0, 9))}</text>`;
  });
  body += `</g>`;

  pillars.forEach((p, idx) => {
    const px = 24 + idx * (colW + gap);
    const items = allEntries.filter((e) => e.relDir.startsWith(p.prefix));
    body += `<g id="${p.id}" data-motion-node="${p.id}" data-motion-hint="stagger-pillar">
      <rect x="${px}" y="190" width="${colW}" height="${boardH - 214}" rx="14" fill="#FFFFFF" stroke="#E2C2C7"/>
      <rect x="${px}" y="190" width="${colW}" height="44" rx="14" fill="${p.color}"/>
      <text x="${px + 16}" y="217" font-family="Plus Jakarta Sans, sans-serif" font-size="13" font-weight="700" fill="#FFFFFF">${escXml(p.title)} (${items.length})</text>`;
    items.forEach((it, rIdx) => {
      const ry = 246 + rIdx * 30;
      body += `<g id="master-node-${it.baseName}" data-motion-node="master-node-${it.baseName}">
        <rect x="${px + 12}" y="${ry}" width="${colW - 24}" height="24" rx="5" fill="#FAF1F2" stroke="#E2C2C7"/>
        <text x="${px + 20}" y="${ry + 16}" font-family="Plus Jakarta Sans, sans-serif" font-size="10.5" font-weight="600" fill="#1E293B">${escXml(wrapLines(it.title, 44, 1)[0])}</text>
      </g>`;
    });
    body += `</g>`;
  });

  return buildSvgDocument({
    width: boardW,
    height: boardH,
    title: 'E-audit Design System Intégral',
    category: '05 · Intégralité',
    bg: '#F4E5E7',
    body,
  });
}

function buildMasterHtml(allEntries) {
  const counts = {
    pages: allEntries.filter((e) => e.relDir.startsWith('01_Pages')).length,
    specials: allEntries.filter((e) => e.relDir.startsWith('02_Composants_Speciaux')).length,
    workflows: allEntries.filter((e) => e.relDir.startsWith('03_Composants_Workflow')).length,
    steps: allEntries.filter((e) => e.relDir.startsWith('04_Composants_Etape_de_Mission_par_Logiciel')).length,
  };

  const cardsHtml = allEntries
    .map((e) => {
      const htmlPath = `../${e.relDir}/${e.baseName}.html`;
      const svgPath = `../${e.relDir}/${e.baseName}.svg`;
      const pillar = e.relDir.split('/')[0];
      return `<article class="ds-item-card" data-pillar="${escHtml(pillar)}" data-search="${escHtml((e.title + ' ' + e.relDir + ' ' + e.description).toLowerCase())}">
        <div class="ds-item-meta">
          <span class="ds-item-cat">${escHtml(e.category)}</span>
          <span class="ds-item-dim">${e.width}×${e.height}</span>
        </div>
        <h3>${escHtml(e.title)}</h3>
        <p>${escHtml(e.description)}</p>
        <div class="ds-item-path">${escHtml(e.relDir)}/${escHtml(e.baseName)}</div>
        <div class="ds-item-links">
          <a class="ea-btn ea-btn-primary" href="${escHtml(htmlPath)}" target="_blank">Ouvrir HTML</a>
          <a class="ea-btn ea-btn-secondary" href="${escHtml(svgPath)}" target="_blank">Ouvrir SVG</a>
        </div>
      </article>`;
    })
    .join('\n');

  const themesJson = JSON.stringify(BRAND_THEMES);

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>E-audit Design System Intégral — Catalogue HTML &amp; SVG Motion</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap" rel="stylesheet" />
  <style>
    :root { --bg: #F4E5E7; --surface: #FFFFFF; --topbar: #5F0B14; --primary: #8B0000; --text: #2A0A0E; --border: #E2C2C7; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: 'Plus Jakarta Sans', 'DM Sans', sans-serif; background: var(--bg); color: var(--text); }
    .top { background: var(--topbar); color: #FFF; padding: 18px 28px; border-bottom: 2px solid #FB7185; display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; }
    .wrap { max-width: 1440px; margin: 24px auto; padding: 0 24px 56px; }
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 14px; margin-bottom: 20px; }
    .stat { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 14px 18px; }
    .stat-num { font-family: 'JetBrains Mono', monospace; font-size: 26px; font-weight: 700; color: var(--primary); }
    .toolbar { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 14px 18px; display: flex; gap: 10px; flex-wrap: wrap; align-items: center; margin-bottom: 20px; }
    .search-in { flex: 1; min-width: 240px; padding: 9px 12px; border-radius: 8px; border: 1px solid var(--border); font-family: inherit; font-size: 13px; }
    .ea-btn { display: inline-flex; align-items: center; gap: 6px; padding: 8px 13px; border-radius: 8px; font-size: 12px; font-weight: 600; text-decoration: none; cursor: pointer; border: 1px solid transparent; }
    .ea-btn-primary { background: var(--primary); color: #FFF; }
    .ea-btn-secondary { background: #FFF; color: #1E293B; border-color: #CBD5E1; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(310px, 1fr)); gap: 16px; }
    .ds-item-card { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 16px; display: flex; flex-direction: column; gap: 8px; }
    .ds-item-card h3 { margin: 0; font-size: 14.5px; color: var(--text); }
    .ds-item-card p { margin: 0; font-size: 12px; color: #475569; flex: 1; }
    .ds-item-meta { display: flex; justify-content: space-between; font-size: 11px; font-weight: 700; color: var(--primary); }
    .ds-item-dim { font-family: 'JetBrains Mono', monospace; color: #64748B; }
    .ds-item-path { font-family: 'JetBrains Mono', monospace; font-size: 10.5px; color: #64748B; word-break: break-all; background: #F8FAFC; padding: 5px 8px; border-radius: 6px; }
    .ds-item-links { display: flex; gap: 8px; margin-top: 4px; }
    .theme-strip { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 14px 18px; margin-bottom: 20px; }
    .swatch-row { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
    .swatch-btn { display: inline-flex; align-items: center; gap: 6px; padding: 5px 10px; border-radius: 8px; border: 1px solid #CBD5E1; background: #FFF; font-size: 11.5px; font-weight: 600; cursor: pointer; }
  </style>
</head>
<body>
  <header class="top">
    <div>
      <strong style="font-size:18px;">E-audit Design System Intégral · Figma HTML &amp; Vector SVG</strong>
      <div style="font-size:12px;color:#FECDD3;">Architecture complète pour Remotion, Three.js, Paper.js &amp; GSAP</div>
    </div>
    <div style="display:flex;gap:10px;">
      <a class="ea-btn ea-btn-secondary" href="design_system_integralite.svg" target="_blank">Planche SVG Maîtresse</a>
      <a class="ea-btn ea-btn-secondary" href="design_system_manifest.json" target="_blank">Manifest JSON</a>
    </div>
  </header>
  <main class="wrap">
    <section class="stats">
      <div class="stat"><div>Total Composants (HTML + SVG)</div><div class="stat-num">${allEntries.length * 2} fichiers</div></div>
      <div class="stat"><div>01 · Pages, Principaux &amp; Boutons</div><div class="stat-num">${counts.pages}</div></div>
      <div class="stat"><div>02 · Spéciaux (Menus, Chat, Login)</div><div class="stat-num">${counts.specials}</div></div>
      <div class="stat"><div>03 · Workflows &amp; Bases SQLite/PG</div><div class="stat-num">${counts.workflows}</div></div>
      <div class="stat"><div>04 · Étapes Multi-Tables (2–9 tables)</div><div class="stat-num">${counts.steps}</div></div>
    </section>

    <section class="theme-strip">
      <strong>Aperçu dynamique des 21 Thèmes de marque E-audit :</strong>
      <div class="swatch-row" id="swatch-row"></div>
    </section>

    <section class="toolbar">
      <input id="ds-search" class="search-in" type="text" placeholder="Filtrer par composant, logiciel (AA200, FRAP, CIA, REVISION, Plan...), ou chemin..." oninput="filterCards()" />
      <button class="ea-btn ea-btn-primary" onclick="setPillar('all')">Tous (${allEntries.length})</button>
      <button class="ea-btn ea-btn-secondary" onclick="setPillar('01_Pages')">01 Pages (${counts.pages})</button>
      <button class="ea-btn ea-btn-secondary" onclick="setPillar('02_Composants_Speciaux')">02 Spéciaux (${counts.specials})</button>
      <button class="ea-btn ea-btn-secondary" onclick="setPillar('03_Composants_Workflow')">03 Workflows (${counts.workflows})</button>
      <button class="ea-btn ea-btn-secondary" onclick="setPillar('04_Composants_Etape_de_Mission_par_Logiciel')">04 Étapes Logiciels (${counts.steps})</button>
    </section>

    <section class="grid" id="cards-grid">
      ${cardsHtml}
    </section>
  </main>
  <script>
    var THEMES = ${themesJson};
    var activePillar = 'all';
    function renderSwatches() {
      var row = document.getElementById('swatch-row');
      THEMES.forEach(function(t) {
        var b = document.createElement('button');
        b.className = 'swatch-btn';
        b.innerHTML = '<span style="width:12px;height:12px;border-radius:50%;background:' + t.swatch + ';border:1.5px solid ' + t.border + ';display:inline-block;"></span>' + t.label;
        b.onclick = function() {
          document.documentElement.style.setProperty('--bg', t.appBg);
          document.documentElement.style.setProperty('--surface', t.surface);
          document.documentElement.style.setProperty('--topbar', t.topBar);
          document.documentElement.style.setProperty('--primary', t.tableHead);
          document.documentElement.style.setProperty('--text', t.text);
        };
        row.appendChild(b);
      });
    }
    function setPillar(p) { activePillar = p; filterCards(); }
    function filterCards() {
      var q = (document.getElementById('ds-search').value || '').toLowerCase().trim();
      var cards = document.querySelectorAll('.ds-item-card');
      cards.forEach(function(c) {
        var matchP = activePillar === 'all' || c.getAttribute('data-pillar') === activePillar;
        var matchQ = !q || c.getAttribute('data-search').indexOf(q) !== -1;
        c.style.display = (matchP && matchQ) ? 'flex' : 'none';
      });
    }
    renderSwatches();
  </script>
</body>
</html>
`;
}

function main() {
  const entries = [
    ...buildPagesAndHierarchyEntries(),
    ...buildSpecialComponentsEntries(),
    ...buildWorkflowsAndStepsEntries(),
  ];

  const manifestItems = [];

  for (const item of entries) {
    const dir = path.join(OUT_ROOT, item.relDir);
    ensureDir(dir);
    const htmlFile = path.join(dir, `${item.baseName}.html`);
    const svgFile = path.join(dir, `${item.baseName}.svg`);
    fs.writeFileSync(htmlFile, item.html, 'utf8');
    fs.writeFileSync(svgFile, item.svg, 'utf8');

    manifestItems.push({
      title: item.title,
      category: item.category,
      relDir: item.relDir,
      htmlPath: `${item.relDir}/${item.baseName}.html`,
      svgPath: `${item.relDir}/${item.baseName}.svg`,
      viewBox: `0 0 ${item.width} ${item.height}`,
      width: item.width,
      height: item.height,
      motionNodes: item.motionNodes,
    });
  }

  // Write 05_Composants_en_Integralite/
  const dirMaster = path.join(OUT_ROOT, '05_Composants_en_Integralite');
  ensureDir(dirMaster);
  const masterSvg = buildMasterSvg(entries);
  const masterHtml = buildMasterHtml(entries);
  const manifest = {
    generatedAt: new Date().toISOString(),
    designSystem: 'E-audit Pro Figma HTML & SVG Motion System',
    motionEngines: ['Remotion (@remotion/paths)', 'Three.js', 'Paper.js', 'GSAP (DrawSVG / MorphSVG / SplitText)'],
    themesCount: BRAND_THEMES.length,
    componentPairsCount: entries.length,
    totalGeneratedFiles: entries.length * 2 + 3,
    items: manifestItems,
  };

  fs.writeFileSync(path.join(dirMaster, 'design_system_integralite.svg'), masterSvg, 'utf8');
  fs.writeFileSync(path.join(dirMaster, 'design_system_integralite.html'), masterHtml, 'utf8');
  fs.writeFileSync(path.join(dirMaster, 'design_system_manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');

  console.log(
    JSON.stringify(
      {
        status: 'OK',
        componentPairs: entries.length,
        totalFilesWritten: entries.length * 2 + 3,
        masterPath: 'Doc design system htlm svg/05_Composants_en_Integralite/design_system_integralite.html',
      },
      null,
      2
    )
  );
}

main();
