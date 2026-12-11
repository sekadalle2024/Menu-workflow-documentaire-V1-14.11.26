import {
  BRAND_THEMES,
  ICONS,
  buildHtmlDocument,
  buildSvgDocument,
  escHtml,
  escXml,
  renderHtmlTable,
  renderSvgTable,
  slugId,
  svgBadge,
  svgBrandLogo,
  svgBtn,
  svgTextLines,
  wrapLines,
} from './tokens_and_svg.mjs';

function makeEntry(relDir, baseName, title, category, description, width, height, svgBody, htmlPreview, motionNodes, bg = '#F4E5E7', extraCss = '') {
  const svg = buildSvgDocument({ width, height, title, category, bg, body: svgBody });
  const html = buildHtmlDocument({
    title,
    category,
    description,
    motionNodes,
    svgRelPath: `${baseName}.svg`,
    inlineSvg: svg,
    htmlPreview,
    widthLabel: `${width} × ${height}px`,
    extraCss,
  });
  return { relDir, baseName, title, category, description, width, height, motionNodes, svg, html };
}

export function buildPagesAndHierarchyEntries() {
  const entries = [];

  // =========================================================================
  // 1. 01_Pages/01_Composants_Principaux/01_Sous_Composants/01_Boutons/
  // =========================================================================
  const dirBtn = '01_Pages/01_Composants_Principaux/01_Sous_Composants/01_Boutons';

  // 1a. boutons_principaux
  {
    const buttons = [
      { id: 'btn-primary-default', label: 'Nouvelle mission', bg: '#8B0000', border: '#F87171', fill: '#FFFFFF', icon: ICONS.plus, state: 'Primaire actif' },
      { id: 'btn-primary-hover', label: 'Envoyer vers n8n', bg: '#A10D0D', border: '#FB7185', fill: '#FFFFFF', icon: ICONS.send, state: 'Survol (Hover)' },
      { id: 'btn-secondary-outline', label: 'Importer Word', bg: '#FFFFFF', border: '#E2C2C7', fill: '#5F0B14', icon: ICONS.fileText, state: 'Secondaire bordé' },
      { id: 'btn-emerald-validate', label: 'Valider & Sauver SQLite', bg: '#059669', border: '#34D399', fill: '#FFFFFF', icon: ICONS.check, state: 'Confirmation' },
      { id: 'btn-dark-inspector', label: 'Ouvrir Volet Workflows', bg: '#0F172A', border: '#334155', fill: '#F8FAFC', icon: ICONS.panelRight, state: 'Surface sombre' },
      { id: 'btn-danger-reset', label: 'Suppression client', bg: '#991B1B', border: '#FCA5A5', fill: '#FFFFFF', icon: ICONS.lock, state: 'Action critique' },
    ];
    let svgBody = `<text x="40" y="44" font-family="Plus Jakarta Sans, sans-serif" font-size="18" font-weight="700" fill="#2A0A0E">Boutons Principaux E-audit · États &amp; Variantes</text>`;
    let y = 74;
    buttons.forEach((b, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const bx = 40 + col * 340;
      const by = y + row * 116;
      const rendered = svgBtn(bx + 18, by + 42, b.label, { width: 264, height: 38, bg: b.bg, border: b.border, fill: b.fill, iconPath: b.icon, id: b.id });
      svgBody += `<g id="card-${b.id}" data-motion-node="card-${b.id}">
        <rect x="${bx}" y="${by}" width="310" height="96" rx="10" fill="#FFFFFF" stroke="#E2C2C7"/>
        <text x="${bx + 18}" y="${by + 25}" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" font-weight="700" fill="#6D3B42">${escXml(b.state)}</text>
        ${rendered.svg}
      </g>`;
    });
    const htmlPreview = `<div class="grid-3">${buttons
      .map(
        (b) => `<div class="ea-card" style="display:flex;flex-direction:column;gap:10px;">
        <div style="font-size:11.5px;font-weight:700;color:#6D3B42;">${escHtml(b.state)}</div>
        <div><button class="ea-btn" style="background:${b.bg};border-color:${b.border};color:${b.fill};width:100%;justify-content:center;">${escHtml(b.label)}</button></div>
      </div>`
      )
      .join('')}</div>`;
    entries.push(makeEntry(dirBtn, 'boutons_principaux', 'Boutons Principaux', '01 · Boutons', 'Variantes primaire, survol, secondaire, validation SQLite, volet sombre et action critique.', 1080, 340, svgBody, htmlPreview, buttons.map((b) => b.id)));
  }

  // 1b. boutons_topbar
  {
    const tbBtns = [
      { id: 'tb-btn-menu', label: 'Volet', icon: ICONS.panelRight, bg: 'rgba(255,255,255,0.12)', border: 'rgba(255,255,255,0.28)', fill: '#FFFFFF' },
      { id: 'tb-btn-fullscreen', label: 'Plein écran', icon: ICONS.monitor, bg: 'rgba(255,255,255,0.12)', border: 'rgba(255,255,255,0.28)', fill: '#FFFFFF' },
      { id: 'tb-btn-theme', label: 'Thèmes', icon: ICONS.palette, bg: 'rgba(255,255,255,0.12)', border: 'rgba(255,255,255,0.28)', fill: '#FFFFFF' },
      { id: 'tb-btn-admin', label: 'Admin', icon: ICONS.shield, bg: '#8B0000', border: '#FDA4AF', fill: '#FFFFFF' },
    ];
    let svgBody = `<rect x="30" y="34" width="940" height="68" rx="12" fill="#5F0B14" stroke="#FB7185" stroke-width="1.5"/>`;
    svgBody += svgBrandLogo(68, 68, 16, 'tb-brand-emblem');
    svgBody += `<text x="98" y="73" font-family="Plus Jakarta Sans, sans-serif" font-size="14" font-weight="700" fill="#FFFFFF">Nouvelle mission E-audit · n8n</text>`;
    let rx = 430;
    tbBtns.forEach((b) => {
      const btn = svgBtn(rx, 51, b.label, { height: 34, bg: b.bg, border: b.border, fill: b.fill, iconPath: b.icon, id: b.id });
      svgBody += btn.svg;
      rx += btn.width + 10;
    });
    const htmlPreview = `<div style="background:#5F0B14;border:1.5px solid #FB7185;border-radius:12px;padding:12px 18px;display:flex;align-items:center;justify-content:space-between;color:#FFF;gap:16px;">
      <div style="font-weight:700;font-size:14px;">Nouvelle mission E-audit · Barre de commandes TopBar</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">${tbBtns
        .map((b) => `<button class="ea-btn" style="background:${b.bg};border-color:${b.border};color:${b.fill};">${escHtml(b.label)}</button>`)
        .join('')}</div>
    </div>`;
    entries.push(makeEntry(dirBtn, 'boutons_topbar', 'Boutons TopBar Globale', '01 · Boutons', 'Boutons encapsulés dans la TopBar signature Bordeaux (Volet, Plein écran, Thèmes, Admin).', 1000, 140, svgBody, htmlPreview, tbBtns.map((b) => b.id)));
  }

  // 1c. boutons_icones
  {
    const iconItems = [
      { id: 'ico-attach', title: 'Joindre pièce', icon: ICONS.paperclip, bg: '#FAF1F2', stroke: '#5F0B14' },
      { id: 'ico-send', title: 'Envoyer prompt', icon: ICONS.send, bg: '#8B0000', stroke: '#FFFFFF' },
      { id: 'ico-undo', title: 'Annuler (Ctrl+Z)', icon: ICONS.undo, bg: '#0F172A', stroke: '#E2E8F0' },
      { id: 'ico-redo', title: 'Rétablir (Ctrl+Y)', icon: ICONS.redo, bg: '#0F172A', stroke: '#E2E8F0' },
      { id: 'ico-search', title: 'Rechercher', icon: ICONS.search, bg: '#FFFFFF', stroke: '#334155' },
      { id: 'ico-export', title: 'Exporter .docx', icon: ICONS.download, bg: '#ECFDF5', stroke: '#047857' },
    ];
    let svgBody = `<text x="40" y="42" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="700" fill="#2A0A0E">Boutons Icônes Fonctionnels (36×36px)</text>`;
    iconItems.forEach((it, i) => {
      const cx = 40 + i * 162;
      svgBody += `<g id="${it.id}" data-motion-node="${it.id}" data-motion-hint="scale-pop">
        <rect x="${cx}" y="64" width="144" height="92" rx="10" fill="#FFFFFF" stroke="#E2C2C7"/>
        <rect x="${cx + 54}" y="78" width="36" height="36" rx="9" fill="${it.bg}" stroke="#CBD5E1"/>
        <g transform="translate(${cx + 62}, 86) scale(0.83)" fill="none" stroke="${it.stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${it.icon}</g>
        <text x="${cx + 72}" y="138" font-family="Plus Jakarta Sans, sans-serif" font-size="11" font-weight="600" fill="#1E293B" text-anchor="middle">${escXml(it.title)}</text>
      </g>`;
    });
    const htmlPreview = `<div class="grid-4">${iconItems
      .map(
        (it) => `<div class="ea-card" style="text-align:center;display:flex;flex-direction:column;align-items:center;gap:8px;">
        <div style="width:38px;height:38px;border-radius:10px;background:${it.bg};border:1px solid #CBD5E1;display:flex;align-items:center;justify-content:center;">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="${it.stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${it.icon}</svg>
        </div>
        <div style="font-size:12px;font-weight:600;">${escHtml(it.title)}</div>
      </div>`
      )
      .join('')}</div>`;
    entries.push(makeEntry(dirBtn, 'boutons_icones', 'Boutons Icônes', '01 · Boutons', 'Contrôles compacts 36×36px pour le composer chat, la barre undo/redo et les exports.', 1040, 190, svgBody, htmlPreview, iconItems.map((i) => i.id)));
  }

  // 1d. onglets_segmentes
  {
    const segs = [
      { id: 'seg-mode-chat', title: 'Mode Chat Workspace', tabs: ['Standard n8n', 'Multi-Workflow'] },
      { id: 'seg-mode-step', title: 'Visionneuse Étape de Mission', tabs: ['Tables liées (Forme de base)', 'Mode Document / Rapport'] },
      { id: 'seg-mode-modelisation', title: 'Modélisation Design Excel/Word', tabs: ['Standard (Sans design)', 'Avec Modélisation design'] },
    ];
    let svgBody = '';
    segs.forEach((sg, idx) => {
      const y = 30 + idx * 95;
      svgBody += `<g id="${sg.id}" data-motion-node="${sg.id}" data-motion-hint="tab-slide">
        <text x="40" y="${y + 18}" font-family="Plus Jakarta Sans, sans-serif" font-size="12" font-weight="700" fill="#5F0B14">${escXml(sg.title)}</text>
        <rect x="40" y="${y + 28}" width="540" height="44" rx="10" fill="#FAF1F2" stroke="#E2C2C7"/>
        <rect x="45" y="${y + 33}" width="262" height="34" rx="8" fill="#8B0000"/>
        <text x="176" y="${y + 54}" font-family="Plus Jakarta Sans, sans-serif" font-size="12" font-weight="700" fill="#FFFFFF" text-anchor="middle">${escXml(sg.tabs[0])}</text>
        <text x="444" y="${y + 54}" font-family="Plus Jakarta Sans, sans-serif" font-size="12" font-weight="600" fill="#6D3B42" text-anchor="middle">${escXml(sg.tabs[1])}</text>
      </g>`;
    });
    const htmlPreview = `<div style="display:flex;flex-direction:column;gap:14px;">${segs
      .map(
        (sg) => `<div class="ea-card"><div style="font-size:12px;font-weight:700;color:#5F0B14;margin-bottom:8px;">${escHtml(sg.title)}</div>
        <div style="display:inline-flex;background:#FAF1F2;border:1px solid #E2C2C7;border-radius:10px;padding:4px;gap:4px;">
          <button class="ea-btn ea-btn-primary">${escHtml(sg.tabs[0])}</button>
          <button class="ea-btn" style="background:transparent;color:#6D3B42;">${escHtml(sg.tabs[1])}</button>
        </div></div>`
      )
      .join('')}</div>`;
    entries.push(makeEntry(dirBtn, 'onglets_segmentes', 'Onglets Segmentés', '01 · Boutons', 'Sélecteurs segmentés pour basculer Standard/Multi-Workflow, Tables/Document et Modélisation Design.', 640, 320, svgBody, htmlPreview, segs.map((s) => s.id)));
  }

  // 1e. actions_menu_contextuel
  {
    const ctxRows = [
      { id: 'ctx-act-open', label: 'Ouvrir étape (Tables liées · Forme de base)', color: '#34D399', shortcut: 'Entrée' },
      { id: 'ctx-act-sign', label: 'Signature ([OHA])', color: '#FBBF24', shortcut: '3 car.' },
      { id: 'ctx-act-share', label: 'Partager par URL (équipe / sans compte)', color: '#38BDF8', shortcut: 'Lien' },
      { id: 'ctx-act-pin', label: 'Verrouiller / Déverrouiller par PIN', color: '#C084FC', shortcut: 'PIN' },
      { id: 'ctx-act-del', label: 'Supprimer nœud ou sélection', color: '#F87171', shortcut: 'Suppr' },
    ];
    let svgBody = `<rect x="30" y="28" width="460" height="252" rx="12" fill="#0F172A" stroke="#334155" filter="url(#ea-shadow-lg)"/>
    <text x="48" y="54" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" font-weight="700" fill="#94A3B8">Items Actions du Menu Contextuel</text>
    <line x1="30" y1="66" x2="490" y2="66" stroke="#1E293B"/>`;
    ctxRows.forEach((r, i) => {
      const ry = 76 + i * 38;
      svgBody += `<g id="${r.id}" data-motion-node="${r.id}" data-motion-hint="highlight-row">
        <rect x="38" y="${ry}" width="444" height="34" rx="6" fill="${i === 0 ? '#1E293B' : 'transparent'}"/>
        <circle cx="54" cy="${ry + 17}" r="4" fill="${r.color}"/>
        <text x="68" y="${ry + 21}" font-family="Plus Jakarta Sans, sans-serif" font-size="12" font-weight="500" fill="#F1F5F9">${escXml(r.label)}</text>
        <text x="470" y="${ry + 21}" font-family="JetBrains Mono, monospace" font-size="10.5" fill="#94A3B8" text-anchor="end">${escXml(r.shortcut)}</text>
      </g>`;
    });
    const htmlPreview = `<div class="ctx-menu-box" style="width:420px;">
      <div class="ctx-header">Actions Unitaires Menu Contextuel</div>
      ${ctxRows
        .map(
          (r) => `<div class="ctx-item">
          <span style="display:flex;align-items:center;gap:8px;"><span style="width:8px;height:8px;border-radius:50%;background:${r.color};"></span><span>${escHtml(r.label)}</span></span>
          <span style="font-family:var(--font-mono);font-size:10.5px;color:#94A3B8;">${escHtml(r.shortcut)}</span>
        </div>`
        )
        .join('')}
    </div>`;
    entries.push(makeEntry(dirBtn, 'actions_menu_contextuel', 'Actions Menu Contextuel', '01 · Boutons', 'Items d’action sombres (#0F172A) du menu contextuel TreeView avec raccourcis.', 520, 310, svgBody, htmlPreview, ctxRows.map((r) => r.id)));
  }

  // 1f. selecteurs_themes
  {
    let svgBody = `<text x="36" y="42" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="700" fill="#2A0A0E">21 Thèmes de Marque E-audit (Pastilles &amp; Tokens)</text>`;
    BRAND_THEMES.forEach((t, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const tx = 36 + col * 320;
      const ty = 64 + row * 54;
      const isSelected = t.id === 'bordeaux';
      svgBody += `<g id="theme-swatch-${t.id}" data-motion-node="theme-swatch-${t.id}" data-motion-hint="swatch-pop">
        <rect x="${tx}" y="${ty}" width="300" height="44" rx="8" fill="${isSelected ? '#5F0B14' : '#FFFFFF'}" stroke="${isSelected ? '#8B0000' : '#E2C2C7'}" stroke-width="${isSelected ? '1.8' : '1'}"/>
        <circle cx="${tx + 22}" cy="${ty + 22}" r="10" fill="${t.swatch}" stroke="${t.border}" stroke-width="1.5"/>
        <text x="${tx + 42}" y="${ty + 26}" font-family="Plus Jakarta Sans, sans-serif" font-size="12" font-weight="${isSelected ? '700' : '600'}" fill="${isSelected ? '#FFFFFF' : '#1E293B'}">${escXml(t.label)}</text>
        <text x="${tx + 286}" y="${ty + 26}" font-family="JetBrains Mono, monospace" font-size="10" fill="${isSelected ? '#FECDD3' : '#64748B'}" text-anchor="end">${escXml(t.swatch)}</text>
      </g>`;
    });
    const htmlPreview = `<div class="grid-3">${BRAND_THEMES.map(
      (t) => `<div class="ea-card" style="padding:10px 12px;display:flex;align-items:center;justify-content:space-between;gap:10px;border-color:${t.id === 'bordeaux' ? '#8B0000' : '#E2C2C7'};background:${t.id === 'bordeaux' ? '#FFF1F2' : '#FFF'};">
        <span style="display:flex;align-items:center;gap:10px;">
          <span style="width:18px;height:18px;border-radius:50%;background:${t.swatch};border:2px solid ${t.border};display:inline-block;"></span>
          <strong style="font-size:12.5px;">${escHtml(t.label)}</strong>
        </span>
        <span style="font-family:var(--font-mono);font-size:11px;color:#64748B;">${escHtml(t.swatch)}</span>
      </div>`
    ).join('')}</div>`;
    entries.push(makeEntry(dirBtn, 'selecteurs_themes', 'Sélecteurs de Thèmes (21 Palettes)', '01 · Boutons', 'Les 21 thèmes complets E-audit incluant les 10 palettes ajoutées (Sombre, Bordeaux Doux, Clair, Gris foncé, Claire, Marron Sable, Gris clair, Noir Mat, Gris moyen, Noir foncé).', 1020, 470, svgBody, htmlPreview, BRAND_THEMES.map((t) => `theme-swatch-${t.id}`)));
  }

  // =========================================================================
  // 2. 01_Pages/01_Composants_Principaux/01_Sous_Composants/
  // =========================================================================
  const dirSub = '01_Pages/01_Composants_Principaux/01_Sous_Composants';

  // 2a. cartes_kpi
  {
    const kpis = [
      { id: 'kpi-recos-total', title: 'Total Recommandations', val: '146', sub: '2024–2026 · 18 missions', accent: '#8B0000' },
      { id: 'kpi-taux-real', title: 'Taux de Réalisation', val: '68,4 %', sub: '+11,2 pts vs T4 2025', accent: '#059669' },
      { id: 'kpi-recos-echues', title: 'Recos Échues (Relance)', val: '19', sub: 'Workflow Gmail / n8n prêt', accent: '#DC2626' },
      { id: 'kpi-plan-heures', title: 'Charge Planifiée 08h/j', val: '2 480 h', sub: '12 missions · 310 j/h', accent: '#0EA5E9' },
    ];
    let svgBody = '';
    kpis.forEach((k, i) => {
      const kx = 32 + i * 252;
      svgBody += `<g id="${k.id}" data-motion-node="${k.id}" data-motion-hint="count-up">
        <rect x="${kx}" y="32" width="234" height="122" rx="12" fill="#FFFFFF" stroke="#E2C2C7" filter="url(#ea-shadow-sm)"/>
        <text x="${kx + 18}" y="58" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" font-weight="600" fill="#6D3B42">${escXml(k.title)}</text>
        <text x="${kx + 18}" y="102" font-family="JetBrains Mono, monospace" font-size="28" font-weight="700" fill="${k.accent}">${escXml(k.val)}</text>
        <text x="${kx + 18}" y="134" font-family="Plus Jakarta Sans, sans-serif" font-size="11" fill="#475569">${escXml(k.sub)}</text>
      </g>`;
    });
    const htmlPreview = `<div class="grid-4">${kpis
      .map(
        (k) => `<div class="ea-card">
        <div style="font-size:11.5px;font-weight:600;color:#6D3B42;">${escHtml(k.title)}</div>
        <div style="font-family:var(--font-mono);font-size:26px;font-weight:700;color:${k.accent};margin:6px 0;">${escHtml(k.val)}</div>
        <div style="font-size:11px;color:#475569;">${escHtml(k.sub)}</div>
      </div>`
      )
      .join('')}</div>`;
    entries.push(makeEntry(dirSub, 'cartes_kpi', 'Cartes KPI & Indicateurs', '02 · Sous-Composants', 'Tuiles KPI tabulaires pour Analytics Suivi Recos et Plan Annuel d’Audit.', 1050, 186, svgBody, htmlPreview, kpis.map((k) => k.id)));
  }

  // 2b. cartes_pieces_jointes
  {
    const files = [
      { id: 'att-brouillard', name: 'Brouillard_Caisse_T1_2026.xlsx', ext: 'XLSX', size: '428 Ko', color: '#059669' },
      { id: 'att-pv-inv', name: 'PV_Inventaire_Treichville_042.pdf', ext: 'PDF', size: '1,2 Mo', color: '#DC2626' },
      { id: 'att-frap-word', name: 'FRAP_TRES_001_Signee.docx', ext: 'DOCX', size: '185 Ko', color: '#1D4ED8' },
    ];
    let svgBody = '';
    files.forEach((f, i) => {
      const fx = 32 + i * 320;
      svgBody += `<g id="${f.id}" data-motion-node="${f.id}" data-motion-hint="slide-up">
        <rect x="${fx}" y="30" width="300" height="78" rx="10" fill="#FFFFFF" stroke="#E2C2C7"/>
        <rect x="${fx + 14}" y="46" width="44" height="44" rx="8" fill="#FAF1F2" stroke="#E2C2C7"/>
        <text x="${fx + 36}" y="73" font-family="JetBrains Mono, monospace" font-size="10.5" font-weight="700" fill="${f.color}" text-anchor="middle">${f.ext}</text>
        <text x="${fx + 70}" y="64" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" font-weight="700" fill="#0F172A">${escXml(wrapLines(f.name, 26, 1)[0])}</text>
        <text x="${fx + 70}" y="83" font-family="JetBrains Mono, monospace" font-size="10.5" fill="#64748B">${escXml(f.size)} · Prêt pour n8n</text>
      </g>`;
    });
    const htmlPreview = `<div class="grid-3">${files
      .map(
        (f) => `<div class="ea-card" style="display:flex;align-items:center;gap:12px;">
        <div style="width:44px;height:44px;border-radius:8px;background:#FAF1F2;border:1px solid #E2C2C7;display:flex;align-items:center;justify-content:center;font-family:var(--font-mono);font-size:11px;font-weight:700;color:${f.color};">${f.ext}</div>
        <div><div style="font-size:12.5px;font-weight:700;">${escHtml(f.name)}</div><div style="font-size:11px;color:#64748B;font-family:var(--font-mono);">${f.size} · Prêt pour n8n</div></div>
      </div>`
      )
      .join('')}</div>`;
    entries.push(makeEntry(dirSub, 'cartes_pieces_jointes', 'Cartes Pièces Jointes', '02 · Sous-Composants', 'Cartes de fichiers Excel/PDF/Word attachées dans le composer chat ou en collection documentaire.', 1000, 140, svgBody, htmlPreview, files.map((f) => f.id)));
  }

  // 2c. barres_recherche_et_filtres
  {
    const svgBody = `<g id="search-bar-box" data-motion-node="search-bar-box">
      <rect x="30" y="30" width="900" height="62" rx="12" fill="#FFFFFF" stroke="#E2C2C7"/>
      <rect x="46" y="43" width="380" height="36" rx="8" fill="#FAF1F2" stroke="#E2C2C7"/>
      <text x="72" y="65" font-family="Plus Jakarta Sans, sans-serif" font-size="12" fill="#6D3B42">Rechercher nœud, référence, cycle ou mission…</text>
      <rect x="440" y="43" width="145" height="36" rx="8" fill="#5F0B14"/>
      <text x="512" y="65" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" font-weight="600" fill="#FFFFFF" text-anchor="middle">Exercice 2026</text>
      <rect x="597" y="43" width="155" height="36" rx="8" fill="#FFFFFF" stroke="#CBD5E1"/>
      <text x="674" y="65" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" font-weight="600" fill="#334155" text-anchor="middle">Statut : Tous</text>
      <rect x="764" y="43" width="150" height="36" rx="8" fill="#8B0000"/>
      <text x="839" y="65" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" font-weight="600" fill="#FFFFFF" text-anchor="middle">Filtrer / Trier</text>
    </g>`;
    const htmlPreview = `<div class="ea-card" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
      <input type="text" value="Rechercher nœud, référence, cycle ou mission…" readonly style="flex:1;min-width:240px;padding:8px 12px;border-radius:8px;border:1px solid #E2C2C7;background:#FAF1F2;font-family:inherit;font-size:12.5px;" />
      <button class="ea-btn" style="background:#5F0B14;color:#FFF;">Exercice 2026</button>
      <button class="ea-btn ea-btn-secondary">Statut : Tous</button>
      <button class="ea-btn ea-btn-primary">Filtrer / Trier</button>
    </div>`;
    entries.push(makeEntry(dirSub, 'barres_recherche_et_filtres', 'Barres de Recherche & Filtres', '02 · Sous-Composants', 'Barre de filtrage multi-critères des workflows, recommandations et matrice des risques.', 960, 124, svgBody, htmlPreview, ['search-bar-box']));
  }

  // 2d. noeuds_arborescence
  {
    const nodes = [
      { id: 'tree-node-root', indent: 0, label: 'Workflow · Banque Atlantique UMOA', meta: 'Racine', color: '#8B0000', sig: '' },
      { id: 'tree-node-ex', indent: 20, label: 'Exercice 2026', meta: '12 natures', color: '#0EA5E9', sig: '' },
      { id: 'tree-node-sec', indent: 40, label: 'Audit trésorerie', meta: 'Section', color: '#F59E0B', sig: 'SEK' },
      { id: 'tree-node-phase', indent: 60, label: 'Phase de réalisation', meta: 'Phase', color: '#10B981', sig: '' },
      { id: 'tree-node-step', indent: 80, label: 'AA200 · Phase de terrain-test (Feuille de couverture)', meta: 'Type 2 · 9 tables', color: '#F43F5E', sig: 'OHA' },
      { id: 'tree-node-doc', indent: 80, label: 'PV_Inventaire_Treichville_042.pdf', meta: 'Source .pdf', color: '#94A3B8', sig: 'JFK' },
    ];
    let svgBody = `<rect x="30" y="24" width="760" height="276" rx="12" fill="#19070B" stroke="#5C111E"/>`;
    nodes.forEach((n, i) => {
      const ny = 42 + i * 40;
      svgBody += `<g id="${n.id}" data-motion-node="${n.id}" data-motion-hint="stagger-tree">
        <rect x="${44 + n.indent}" y="${ny}" width="${732 - n.indent}" height="34" rx="7" fill="${i === 4 ? '#590E1A' : '#280A11'}" stroke="${i === 4 ? '#FB7185' : '#4C0519'}"/>
        <circle cx="${60 + n.indent}" cy="${ny + 17}" r="4.5" fill="${n.color}"/>
        <text x="${74 + n.indent}" y="${ny + 21}" font-family="Plus Jakarta Sans, sans-serif" font-size="12" font-weight="600" fill="#FFF1F2">${escXml(n.label)}</text>
        <text x="760" y="${ny + 21}" font-family="JetBrains Mono, monospace" font-size="10.5" fill="#FDA4AF" text-anchor="end">${escXml(n.sig ? `[${n.sig}] · ${n.meta}` : n.meta)}</text>
      </g>`;
    });
    const htmlPreview = `<div style="background:#19070B;border:1px solid #5C111E;border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:6px;">
      ${nodes
        .map(
          (n, i) => `<div style="margin-left:${n.indent}px;background:${i === 4 ? '#590E1A' : '#280A11'};border:1px solid ${i === 4 ? '#FB7185' : '#4C0519'};border-radius:7px;padding:7px 12px;display:flex;justify-content:space-between;color:#FFF1F2;font-size:12px;">
          <span>${escHtml(n.label)}</span>
          <span style="font-family:var(--font-mono);color:#FDA4AF;font-size:11px;">${escHtml(n.sig ? `[${n.sig}] · ${n.meta}` : n.meta)}</span>
        </div>`
        )
        .join('')}
    </div>`;
    entries.push(makeEntry(dirSub, 'noeuds_arborescence', 'Nœuds Arborescence TreeView', '02 · Sous-Composants', 'Hiérarchie des 6 niveaux de nœuds TreeView avec signatures auditeurs (OHA, SEK, JFK) et badges SQLite.', 820, 326, svgBody, htmlPreview, nodes.map((n) => n.id)));
  }

  // 2e. en_tetes_tables_etape
  {
    const svgBody = `<g id="step-header-bar" data-motion-node="step-header-bar">
      <rect x="28" y="28" width="980" height="76" rx="12" fill="#5F0B14" stroke="#4C0519"/>
      <text x="48" y="56" font-family="Plus Jakarta Sans, sans-serif" font-size="15" font-weight="700" fill="#FFFFFF">AA200 · Phase de terrain-test (Feuille de couverture)</text>
      <text x="48" y="78" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" fill="#FECDD3">Phase de réalisation · Normes CRIPP 13.6 &amp; 14.1 · 9 tables liées</text>
      ${svgBtn(670, 48, 'Word Tables', { height: 34, bg: 'rgba(255,255,255,0.16)', border: 'rgba(255,255,255,0.3)', fill: '#FFFFFF', id: 'btn-step-word' }).svg}
      ${svgBtn(795, 48, 'Excel Multi-Onglets', { height: 34, bg: '#059669', border: '#34D399', fill: '#FFFFFF', id: 'btn-step-xlsx' }).svg}
    </g>`;
    const htmlPreview = `<div class="ea-step-topbar" style="border-radius:12px;">
      <div>
        <div class="ea-step-topbar-title">AA200 · Phase de terrain-test (Feuille de couverture)</div>
        <div class="ea-step-topbar-sub">Phase de réalisation · Normes CRIPP 13.6 &amp; 14.1 · 9 tables liées</div>
      </div>
      <div style="display:flex;gap:8px;">
        <button class="ea-btn" style="background:rgba(255,255,255,0.16);color:#FFF;border-color:rgba(255,255,255,0.3);">Word Tables</button>
        <button class="ea-btn" style="background:#059669;color:#FFF;border-color:#34D399;">Excel Multi-Onglets</button>
      </div>
    </div>`;
    entries.push(makeEntry(dirSub, 'en_tetes_tables_etape', 'En-têtes Tables & Étapes', '02 · Sous-Composants', 'Barre d’en-tête thématisée d’une étape de mission avec boutons d’export Word/Excel et indicateur de tables liées.', 1036, 132, svgBody, htmlPreview, ['step-header-bar', 'btn-step-word', 'btn-step-xlsx']));
  }

  // 2f. accordeons_inspecteur
  {
    const items = [
      { id: 'acc-reco-10col', title: 'REC-TRES-2026-01 · Accordéon 10 colonnes Suivi des Recos', body: 'Échéance : 30/06/2026 · Responsable : Direction Trésorerie · Statut : Reporté (1 relance n8n envoyée)' },
      { id: 'acc-risk-dmr', title: 'Risk-DG-01-2025 · Dispositif de Maîtrise des Risques (N1 / N2 / N3)', body: 'Risque Brut : Critique · DMR N1/N2/N3 actifs · Risque Résiduel : Moyen · Famille Bâle : Stratégique' },
    ];
    let svgBody = '';
    items.forEach((it, idx) => {
      const ay = 28 + idx * 104;
      svgBody += `<g id="${it.id}" data-motion-node="${it.id}" data-motion-hint="accordion-unfold">
        <rect x="30" y="${ay}" width="840" height="86" rx="10" fill="#FFFFFF" stroke="#E2C2C7"/>
        <rect x="30" y="${ay}" width="840" height="38" rx="10" fill="#FAF1F2"/>
        <text x="48" y="${ay + 24}" font-family="Plus Jakarta Sans, sans-serif" font-size="12.5" font-weight="700" fill="#5F0B14">${escXml(it.title)}</text>
        <text x="48" y="${ay + 65}" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" fill="#334155">${escXml(it.body)}</text>
      </g>`;
    });
    const htmlPreview = `<div style="display:flex;flex-direction:column;gap:12px;">${items
      .map(
        (it) => `<div class="ea-table-card">
        <div class="ea-table-titlebar"><span class="ea-table-title">${escHtml(it.title)}</span><span class="ea-table-meta">Déplié</span></div>
        <div style="padding:12px 14px;font-size:12.5px;color:#334155;">${escHtml(it.body)}</div>
      </div>`
      )
      .join('')}</div>`;
    entries.push(makeEntry(dirSub, 'accordeons_inspecteur', 'Accordéons Inspecteur', '02 · Sous-Composants', 'Accordéons de consultation 10 colonnes (Suivi des Recos) et fiches détaillées Risk Management.', 900, 240, svgBody, htmlPreview, items.map((i) => i.id)));
  }

  // 2g. selecteur_mode_view
  {
    const modes = [
      { id: 'mv-standard', name: 'View standard', desc: 'Étapes à gauche · Workflows à droite (au-dessus du chat)', active: true },
      { id: 'mv-fullscreen', name: 'View full screen', desc: 'Tout l’écran · Zone URL masquée (au-dessus du chat)', active: false },
      { id: 'mv-transposable', name: 'View transposable', desc: 'Déplaçable à la main (80% de la fenêtre chat)', active: false },
    ];
    let svgBody = `<rect x="28" y="24" width="440" height="214" rx="12" fill="#020617" stroke="#334155"/>`;
    modes.forEach((m, i) => {
      const my = 40 + i * 62;
      svgBody += `<g id="${m.id}" data-motion-node="${m.id}">
        <rect x="42" y="${my}" width="412" height="52" rx="8" fill="${m.active ? '#0C4A6E' : '#0F172A'}" stroke="${m.active ? '#38BDF8' : '#1E293B'}"/>
        <text x="58" y="${my + 22}" font-family="Plus Jakarta Sans, sans-serif" font-size="12" font-weight="700" fill="#FFFFFF">${escXml(m.name)}</text>
        <text x="58" y="${my + 39}" font-family="Plus Jakarta Sans, sans-serif" font-size="10.5" fill="#94A3B8">${escXml(m.desc)}</text>
      </g>`;
    });
    const htmlPreview = `<div class="ctx-menu-box" style="width:420px;padding:10px;">${modes
      .map(
        (m) => `<div style="padding:10px;border-radius:8px;margin-bottom:6px;background:${m.active ? '#0C4A6E' : '#020617'};border:1px solid ${m.active ? '#38BDF8' : '#1E293B'};">
        <div style="font-weight:700;color:#FFF;">${escHtml(m.name)}</div>
        <div style="font-size:11px;color:#94A3B8;">${escHtml(m.desc)}</div>
      </div>`
      )
      .join('')}</div>`;
    entries.push(makeEntry(dirSub, 'selecteur_mode_view', 'Sélecteur Mode View', '02 · Sous-Composants', 'Sélecteur d’affichage à 3 modes : Standard, Full Screen et Transposable 80%.', 496, 260, svgBody, htmlPreview, modes.map((m) => m.id)));
  }

  // =========================================================================
  // 3. 01_Pages/01_Composants_Principaux/
  // =========================================================================
  const dirMain = '01_Pages/01_Composants_Principaux';

  // 3a. topbar_globale
  {
    const tabs = ['Espace Mission', 'Workflows Doc.', 'Analytics Recos', 'Plan Audit', 'Base SQLite v17'];
    let svgBody = `<g id="topbar-shell" data-motion-node="topbar-shell" data-motion-hint="slide-down">
      <rect x="20" y="20" width="1240" height="64" rx="10" fill="#5F0B14" stroke="#FB7185" stroke-width="1.5"/>
      ${svgBrandLogo(54, 52, 16, 'topbar-logo')}
      <text x="82" y="57" font-family="Plus Jakarta Sans, sans-serif" font-size="15" font-weight="700" fill="#FFFFFF">E-audit Pro · Banque Atlantique UMOA</text>`;
    tabs.forEach((t, i) => {
      const tx = 415 + i * 116;
      svgBody += `<rect x="${tx}" y="35" width="108" height="34" rx="7" fill="${i === 0 ? '#8B0000' : 'transparent'}" stroke="${i === 0 ? '#FDA4AF' : 'transparent'}"/>
      <text x="${tx + 54}" y="56" font-family="Plus Jakarta Sans, sans-serif" font-size="11.2" font-weight="600" fill="#FFFFFF" text-anchor="middle">${escXml(t)}</text>`;
    });
    svgBody += svgBtn(1020, 35, 'Thèmes', { height: 34, bg: 'rgba(255,255,255,0.14)', border: 'rgba(255,255,255,0.28)', iconPath: ICONS.palette, id: 'topbar-btn-themes' }).svg;
    svgBody += svgBtn(1126, 35, 'Volet Workflows', { height: 34, bg: '#8B0000', border: '#FDA4AF', iconPath: ICONS.panelRight, id: 'topbar-btn-volet' }).svg;
    svgBody += `</g>`;
    const htmlPreview = `<div style="background:#5F0B14;border-bottom:2px solid #FB7185;border-radius:10px;padding:12px 20px;display:flex;align-items:center;justify-content:space-between;color:#FFF;gap:14px;flex-wrap:wrap;">
      <strong style="font-size:15px;">E-audit Pro · Banque Atlantique UMOA</strong>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">${tabs.map((t, i) => `<button class="ea-btn" style="background:${i === 0 ? '#8B0000' : 'transparent'};color:#FFF;border-color:${i === 0 ? '#FDA4AF' : 'transparent'};">${escHtml(t)}</button>`).join('')}</div>
      <div style="display:flex;gap:8px;"><button class="ea-btn" style="background:rgba(255,255,255,0.14);color:#FFF;">Thèmes</button><button class="ea-btn ea-btn-primary">Volet Workflows</button></div>
    </div>`;
    entries.push(makeEntry(dirMain, 'topbar_globale', 'TopBar Globale E-audit', '03 · Composants Principaux', 'Barre de navigation supérieure complète avec emblème vectoriel, onglets d’espace, sélecteur de thèmes et ouverture du volet coulissant.', 1280, 104, svgBody, htmlPreview, ['topbar-shell', 'topbar-logo', 'topbar-btn-themes', 'topbar-btn-volet']));
  }

  // 3b. barre_laterale_eaudit
  {
    const navs = ['Nouvelle mission', 'Profil', 'Accueil client', 'Abonnement', 'E-learning CIA', 'Workflow E-audit', 'Demo E-Audit', 'Thèmes'];
    let svgBody = `<g id="sidebar-eaudit" data-motion-node="sidebar-eaudit" data-motion-hint="slide-right">
      <rect x="24" y="20" width="276" height="580" rx="14" fill="#19070B" stroke="#5C111E"/>
      ${svgBrandLogo(56, 54, 15, 'sidebar-logo')}
      <text x="82" y="59" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="700" fill="#FFF1F2">E-audit</text>`;
    navs.forEach((n, i) => {
      const ny = 88 + i * 40;
      const active = i === 0;
      svgBody += `<rect x="38" y="${ny}" width="248" height="34" rx="8" fill="${active ? '#8B0000' : 'transparent'}"/>
      <text x="54" y="${ny + 21}" font-family="Plus Jakarta Sans, sans-serif" font-size="12.5" font-weight="${active ? '700' : '500'}" fill="${active ? '#FFFFFF' : '#FECDD3'}">${escXml(n)}</text>`;
    });
    svgBody += `<line x1="38" y1="422" x2="286" y2="422" stroke="#5C111E"/>
      <text x="42" y="446" font-family="Plus Jakarta Sans, sans-serif" font-size="11" font-weight="600" fill="#FDA4AF">Conversations récentes</text>
      <text x="42" y="474" font-family="Plus Jakarta Sans, sans-serif" font-size="12" font-weight="600" fill="#FFF1F2">Audit Trésorerie 2026 · AA200</text>
      <text x="42" y="500" font-family="Plus Jakarta Sans, sans-serif" font-size="12" fill="#FECDD3">Synthèse FRAP &amp; Recos 571</text>
      <rect x="38" y="544" width="248" height="40" rx="9" fill="#320A12" stroke="#5C111E"/>
      <text x="52" y="568" font-family="JetBrains Mono, monospace" font-size="11.5" font-weight="700" fill="#FFF1F2">OHA · Admin · OHADA</text>
    </g>`;
    const htmlPreview = `<aside style="width:276px;background:#19070B;border:1px solid #5C111E;border-radius:14px;padding:16px;color:#FFF1F2;display:flex;flex-direction:column;gap:8px;">
      <strong style="font-size:16px;margin-bottom:6px;">E-audit · Navigation</strong>
      ${navs.map((n, i) => `<div style="padding:8px 12px;border-radius:8px;background:${i === 0 ? '#8B0000' : 'transparent'};font-size:13px;font-weight:${i === 0 ? '700' : '500'};">${escHtml(n)}</div>`).join('')}
      <hr style="border:0;border-top:1px solid #5C111E;margin:8px 0;"/>
      <div style="font-size:11px;color:#FDA4AF;">Conversations récentes</div>
      <div style="font-size:12px;font-weight:600;">Audit Trésorerie 2026 · AA200</div>
      <div style="margin-top:12px;padding:9px 12px;background:#320A12;border-radius:8px;font-family:var(--font-mono);font-size:11.5px;">OHA · Admin · OHADA</div>
    </aside>`;
    entries.push(makeEntry(dirMain, 'barre_laterale_eaudit', 'Barre Latérale E-audit', '03 · Composants Principaux', 'Navigation latérale gauche avec Standard/Multi-Workflow, Thèmes, historique conversations et badge session.', 324, 620, svgBody, htmlPreview, ['sidebar-eaudit', 'sidebar-logo']));
  }

  // 3c. panneau_coulissant_workflows
  {
    const svgBody = `<g id="right-sliding-menu-shell" data-motion-node="right-sliding-menu-shell" data-motion-hint="slide-left">
      <rect x="24" y="20" width="520" height="600" rx="14" fill="#19070B" stroke="#5C111E" filter="url(#ea-shadow-lg)"/>
      <rect x="24" y="20" width="520" height="58" rx="14" fill="#5F0B14"/>
      <text x="44" y="54" font-family="Plus Jakarta Sans, sans-serif" font-size="14" font-weight="700" fill="#FFFFFF">Menu Coulissant Workflows · Arborescence &amp; API</text>
      ${svgBtn(40, 92, 'Clés API / Session', { width: 150, height: 32, bg: '#320A12', border: '#8B0000', fill: '#FECDD3', iconPath: ICONS.key, id: 'rsm-btn-api' }).svg}
      ${svgBtn(200, 92, 'Tout déplier', { width: 112, height: 32, bg: '#320A12', border: '#5C111E', fill: '#FFF1F2', id: 'rsm-btn-expand' }).svg}
      ${svgBtn(322, 92, 'Exporter état', { width: 120, height: 32, bg: '#059669', border: '#34D399', fill: '#FFFFFF', iconPath: ICONS.download, id: 'rsm-btn-export' }).svg}
      <rect x="40" y="138" width="488" height="36" rx="8" fill="#110407" stroke="#5C111E"/>
      <text x="54" y="160" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" fill="#FDA4AF">Rechercher dans Workflow, Team Workflow, Service Audit…</text>
      <g id="rsm-tree-preview" data-motion-node="rsm-tree-preview">
        <rect x="40" y="190" width="488" height="36" rx="7" fill="#320A12"/><text x="56" y="212" font-family="Plus Jakarta Sans, sans-serif" font-size="12" font-weight="700" fill="#FFF1F2">▸ Workflow (Banque Atlantique UMOA · 2024–2026)</text>
        <rect x="58" y="232" width="470" height="34" rx="7" fill="#590E1A" stroke="#FB7185"/><text x="74" y="253" font-family="Plus Jakarta Sans, sans-serif" font-size="12" font-weight="600" fill="#FFFFFF">▾ Exercice 2026 · Audit Trésorerie · AA200</text>
        <rect x="76" y="272" width="452" height="32" rx="7" fill="#280A11"/><text x="92" y="292" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" fill="#FECDD3">📄 Phase de terrain-test (Feuille couverture 9 tables)</text>
        <rect x="76" y="310" width="452" height="32" rx="7" fill="#280A11"/><text x="92" y="330" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" fill="#FECDD3">📄 LA FRAP = Feuille de Révélation (6 tables)</text>
        <rect x="40" y="354" width="488" height="36" rx="7" fill="#320A12"/><text x="56" y="376" font-family="Plus Jakarta Sans, sans-serif" font-size="12" font-weight="700" fill="#FFF1F2">▸ Team Workflow (Équipe Multi-Auditeurs)</text>
        <rect x="40" y="396" width="488" height="36" rx="7" fill="#320A12"/><text x="56" y="418" font-family="Plus Jakarta Sans, sans-serif" font-size="12" font-weight="700" fill="#FFF1F2">▸ Service audit et risques (SAR · 12 Natures)</text>
      </g>
      <rect x="40" y="454" width="488" height="146" rx="10" fill="#110407" stroke="#5C111E"/>
      <text x="56" y="478" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" font-weight="700" fill="#FDA4AF">SQLite v17 · Statut persistance locale</text>
      <text x="56" y="504" font-family="JetBrains Mono, monospace" font-size="11" fill="#F1F5F9">Base : aionui.db · Signature : [OHA] · Port : 3000</text>
      <text x="56" y="528" font-family="Plus Jakarta Sans, sans-serif" font-size="11" fill="#CBD5E1">3 racines · 12 natures · Clic droit pour Menu Contextuel complet</text>
    </g>`;
    const htmlPreview = `<div style="max-width:520px;background:#19070B;border:1px solid #5C111E;border-radius:14px;overflow:hidden;color:#FFF1F2;">
      <div style="background:#5F0B14;padding:14px 18px;font-weight:700;font-size:14px;">Menu Coulissant Workflows · Arborescence &amp; API</div>
      <div style="padding:16px;display:flex;flex-direction:column;gap:10px;">
        <div style="display:flex;gap:8px;flex-wrap:wrap;"><button class="ea-btn" style="background:#320A12;color:#FECDD3;">Clés API / Session</button><button class="ea-btn" style="background:#320A12;color:#FFF;">Tout déplier</button><button class="ea-btn" style="background:#059669;color:#FFF;">Exporter état</button></div>
        <div style="background:#320A12;padding:9px 12px;border-radius:8px;font-weight:700;font-size:12.5px;">▸ Workflow (Banque Atlantique UMOA · 2024–2026)</div>
        <div style="margin-left:16px;background:#590E1A;border:1px solid #FB7185;padding:9px 12px;border-radius:8px;font-weight:600;font-size:12.5px;">▾ Exercice 2026 · Audit Trésorerie · AA200</div>
        <div style="background:#320A12;padding:9px 12px;border-radius:8px;font-weight:700;font-size:12.5px;">▸ Team Workflow · Service audit et risques</div>
      </div>
    </div>`;
    entries.push(makeEntry(dirMain, 'panneau_coulissant_workflows', 'Panneau Coulissant Workflows', '03 · Composants Principaux', 'Panneau droit complet abritant les 3 racines (Workflow, Team Workflow, SAR), recherche, toolbar et inspection SQLite.', 568, 640, svgBody, htmlPreview, ['right-sliding-menu-shell', 'rsm-btn-api', 'rsm-btn-expand', 'rsm-btn-export', 'rsm-tree-preview']));
  }

  // 3d. espace_chat_principal
  {
    const chatTbl = renderSvgTable(
      {
        title: 'Réponse n8n · Synthèse Programme Trésorerie',
        headers: ['N°', 'Contrôle clé', 'Risque couvert', 'Réf.'],
        rows: [
          ['1', 'Double signature arrêté caisse quotidien', 'Détournement espèces', 'AA200'],
          ['2', 'Rapprochement BCEAO J+5', 'Suspens non apurés', 'ERB-01'],
        ],
      },
      60,
      200,
      820,
      { idPrefix: 'chat-tbl' }
    );
    const svgBody = `<g id="chat-workspace" data-motion-node="chat-workspace">
      <rect x="24" y="20" width="900" height="500" rx="14" fill="#FFFFFF" stroke="#E2C2C7"/>
      <rect x="52" y="44" width="844" height="58" rx="10" fill="#FAF1F2" stroke="#E2C2C7"/>
      <text x="72" y="70" font-family="Plus Jakarta Sans, sans-serif" font-size="12.5" font-weight="700" fill="#5F0B14">Prompt Auditeur [OHA] · Contexte attaché : AA200-Caisse</text>
      <text x="72" y="89" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" fill="#475569">Génère le programme de travail et la FRAP associée selon les normes CRIPP 13.6 et 14.3.</text>
      <rect x="52" y="122" width="844" height="260" rx="12" fill="#FFFFFF" stroke="#E2C2C7"/>
      <text x="72" y="152" font-family="Plus Jakarta Sans, sans-serif" font-size="13" font-weight="700" fill="#8B0000">Agent E-audit n8n · Réponse structurée</text>
      <text x="72" y="176" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" fill="#334155">Voici les contrôles clés identifiés et structurés pour export Word / SQLite :</text>
      ${chatTbl.svg}
      <rect x="52" y="406" width="844" height="90" rx="14" fill="#FAF1F2" stroke="#8B0000" stroke-width="1.4"/>
      <text x="74" y="440" font-family="Plus Jakarta Sans, sans-serif" font-size="12" fill="#6D3B42">Saisissez votre commande d’audit ou sélectionnez via Démarrer…</text>
      ${svgBtn(68, 454, 'Démarrer', { height: 30, bg: '#FFFFFF', border: '#E2C2C7', fill: '#5F0B14', iconPath: ICONS.play, id: 'chat-btn-start' }).svg}
      ${svgBtn(780, 454, 'Envoyer', { height: 30, bg: '#8B0000', border: '#8B0000', fill: '#FFFFFF', iconPath: ICONS.send, id: 'chat-btn-send' }).svg}
    </g>`;
    const htmlPreview = `<div class="ea-card" style="max-width:900px;display:flex;flex-direction:column;gap:14px;">
      <div style="background:#FAF1F2;border:1px solid #E2C2C7;border-radius:10px;padding:12px;">
        <div style="font-weight:700;font-size:12.5px;color:#5F0B14;">Prompt Auditeur [OHA] · Contexte attaché : AA200-Caisse</div>
        <div style="font-size:12px;color:#475569;margin-top:4px;">Génère le programme de travail et la FRAP associée selon les normes CRIPP 13.6 et 14.3.</div>
      </div>
      ${renderHtmlTable({
        title: 'Réponse n8n · Synthèse Programme Trésorerie',
        headers: ['N°', 'Contrôle clé', 'Risque couvert', 'Réf.'],
        rows: [
          ['1', 'Double signature arrêté caisse quotidien', 'Détournement espèces', 'AA200'],
          ['2', 'Rapprochement BCEAO J+5', 'Suspens non apurés', 'ERB-01'],
        ],
      })}
      <div style="background:#FAF1F2;border:1.5px solid #8B0000;border-radius:12px;padding:12px;display:flex;justify-content:space-between;align-items:center;">
        <span style="font-size:12px;color:#6D3B42;">Zone de saisie E-audit · Démarrer · Clés API · Attacher</span>
        <button class="ea-btn ea-btn-primary">Envoyer</button>
      </div>
    </div>`;
    entries.push(makeEntry(dirMain, 'espace_chat_principal', 'Espace Chat Principal E-audit', '03 · Composants Principaux', 'Zone de conversation structurée avec prompts auditeur, tableaux rendus depuis n8n et barre de composition.', 948, 540, svgBody, htmlPreview, ['chat-workspace', 'chat-btn-start', 'chat-btn-send']));
  }

  // 3e. visionneuse_etape_tables
  {
    const t1 = renderSvgTable({ title: 'table 1 · Métadonnées', headers: ['Rubrique', 'Description'], rows: [['Etape de mission', 'Programme de travail'], ['Norme', '13.6 Programme de travail'], ['Reference', 'Programme-001']] }, 42, 112, 880, { idPrefix: 'vis-t1' });
    const t2 = renderSvgTable({ title: 'table 2 · Contrôles clés', headers: ['no', 'tâches clés', 'Point de controle', 'Risque'], rows: [['1', 'Arrêté caisse quotidien', 'Solde physique vs brouillard', 'Détournement espèces'], ['2', 'Plafond d’encaisse', 'Respect 1 000 000 FCFA', 'Sinistre non assuré']] }, 42, 112 + t1.height + 16, 880, { idPrefix: 'vis-t2' });
    const totalH = 112 + t1.height + 16 + t2.height + 36;
    const svgBody = `<g id="mission-step-viewer" data-motion-node="mission-step-viewer">
      <rect x="24" y="20" width="916" height="${totalH}" rx="14" fill="#FAF1F2" stroke="#8B0000" stroke-width="1.5"/>
      <rect x="24" y="20" width="916" height="68" rx="14" fill="#5F0B14"/>
      <text x="44" y="50" font-family="Plus Jakarta Sans, sans-serif" font-size="14.5" font-weight="700" fill="#FFFFFF">Visionneuse Étape de Mission · Tables Liées (Forme de base)</text>
      <text x="44" y="70" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" fill="#FECDD3">Standard / Avec Modélisation design · Export Word &amp; Excel multi-onglets</text>
      ${t1.svg}
      ${t2.svg}
    </g>`;
    const htmlPreview = `<div class="ea-step-block">
      <div class="ea-step-topbar"><div><div class="ea-step-topbar-title">Visionneuse Étape de Mission · Tables Liées</div><div class="ea-step-topbar-sub">Standard / Avec Modélisation design · Export Word &amp; Excel multi-onglets</div></div></div>
      <div class="ea-step-body">
        ${renderHtmlTable({ title: 'table 1 · Métadonnées', headers: ['Rubrique', 'Description'], rows: [['Etape de mission', 'Programme de travail'], ['Norme', '13.6 Programme de travail'], ['Reference', 'Programme-001']] })}
        ${renderHtmlTable({ title: 'table 2 · Contrôles clés', headers: ['no', 'tâches clés', 'Point de controle', 'Risque'], rows: [['1', 'Arrêté caisse quotidien', 'Solde physique vs brouillard', 'Détournement espèces'], ['2', 'Plafond d’encaisse', 'Respect 1 000 000 FCFA', 'Sinistre non assuré']] })}
      </div>
    </div>`;
    entries.push(makeEntry(dirMain, 'visionneuse_etape_tables', 'Visionneuse Étape Tables Liées', '03 · Composants Principaux', 'Composant MissionStepTableViewer affichant les tables groupées d’une étape de mission.', 964, totalH + 40, svgBody, htmlPreview, ['mission-step-viewer', 'vis-t1-table-1-metadonnees', 'vis-t2-table-2-controles-cles']));
  }

  // 3f. dashboard_recos_plan
  {
    let svgBody = `<g id="dashboard-recos-plan" data-motion-node="dashboard-recos-plan">
      <rect x="24" y="20" width="960" height="360" rx="14" fill="#FFFFFF" stroke="#E2C2C7"/>
      <text x="44" y="54" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="700" fill="#5F0B14">Tableau de Bord Analytique · Suivi Recos &amp; Plan d’Audit 2026</text>
      <rect x="44" y="76" width="440" height="276" rx="10" fill="#FAF1F2" stroke="#E2C2C7"/>
      <text x="64" y="102" font-family="Plus Jakarta Sans, sans-serif" font-size="12.5" font-weight="700" fill="#2A0A0E">Avancement des Recommandations par Statut</text>`;
    const bars = [
      { label: 'Réalisé', val: '100 recos (68%)', w: 280, color: '#059669' },
      { label: 'En attente', val: '22 recos (15%)', w: 110, color: '#0EA5E9' },
      { label: 'Reporté', val: '14 recos (10%)', w: 74, color: '#F59E0B' },
      { label: 'Non réalisé (Échue)', val: '10 recos (7%)', w: 54, color: '#DC2626' },
    ];
    bars.forEach((b, i) => {
      const by = 132 + i * 50;
      svgBody += `<text x="64" y="${by}" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" font-weight="600" fill="#1E293B">${b.label}</text>
      <text x="464" y="${by}" font-family="JetBrains Mono, monospace" font-size="11" fill="#475569" text-anchor="end">${b.val}</text>
      <rect x="64" y="${by + 8}" width="400" height="14" rx="7" fill="#E2C2C7"/>
      <rect x="64" y="${by + 8}" width="${b.w}" height="14" rx="7" fill="${b.color}"/>`;
    });
    svgBody += `<rect x="504" y="76" width="456" height="276" rx="10" fill="#FAF1F2" stroke="#E2C2C7"/>
      <text x="524" y="102" font-family="Plus Jakarta Sans, sans-serif" font-size="12.5" font-weight="700" fill="#2A0A0E">Consommation Charge Plan Annuel (08h/j)</text>
      <rect x="524" y="132" width="416" height="32" rx="6" fill="#FFFFFF" stroke="#E2C2C7"/>
      <rect x="524" y="132" width="320" height="32" rx="6" fill="#8B0000"/>
      <text x="536" y="153" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" font-weight="700" fill="#FFFFFF">M01 · Maintenance Préventive &amp; GMAO (78%)</text>
      <rect x="524" y="182" width="416" height="32" rx="6" fill="#FFFFFF" stroke="#E2C2C7"/>
      <rect x="524" y="182" width="245" height="32" rx="6" fill="#0EA5E9"/>
      <text x="536" y="203" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" font-weight="700" fill="#FFFFFF">M05 · Achats Industriels (59%)</text>
      <rect x="524" y="232" width="416" height="32" rx="6" fill="#FFFFFF" stroke="#E2C2C7"/>
      <rect x="524" y="232" width="380" height="32" rx="6" fill="#059669"/>
      <text x="536" y="253" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" font-weight="700" fill="#FFFFFF">M06 · Cybersécurité OT / SCADA (92%)</text>
    </g>`;
    const htmlPreview = `<div class="grid-2">
      <div class="ea-card"><strong style="color:#5F0B14;">Avancement des Recommandations par Statut</strong>
        ${bars.map((b) => `<div style="margin-top:12px;"><div style="display:flex;justify-content:space-between;font-size:12px;"><span>${b.label}</span><span style="font-family:var(--font-mono);">${b.val}</span></div><div style="height:10px;background:#F1DCE0;border-radius:6px;margin-top:4px;"><div style="height:10px;width:${Math.round((b.w / 400) * 100)}%;background:${b.color};border-radius:6px;"></div></div></div>`).join('')}
      </div>
      <div class="ea-card"><strong style="color:#5F0B14;">Consommation Charge Plan Annuel (08h/j)</strong>
        <div style="margin-top:14px;display:flex;flex-direction:column;gap:10px;font-size:12px;">
          <div style="background:#8B0000;color:#FFF;padding:9px 12px;border-radius:7px;width:78%;">M01 · Maintenance Préventive &amp; GMAO (78%)</div>
          <div style="background:#0EA5E9;color:#FFF;padding:9px 12px;border-radius:7px;width:59%;">M05 · Achats Industriels (59%)</div>
          <div style="background:#059669;color:#FFF;padding:9px 12px;border-radius:7px;width:92%;">M06 · Cybersécurité OT / SCADA (92%)</div>
        </div>
      </div>
    </div>`;
    entries.push(makeEntry(dirMain, 'dashboard_recos_plan', 'Dashboards Recos & Plan d’Audit', '03 · Composants Principaux', 'Visualisations graphiques du taux de réalisation des recommandations et de l’avancement des missions du plan annuel.', 1008, 400, svgBody, htmlPreview, ['dashboard-recos-plan']));
  }

  // =========================================================================
  // 4. 01_Pages/ (Full Composite Pages)
  // =========================================================================
  const dirPages = '01_Pages';
  const fullPages = [
    {
      name: 'page_espace_mission_chat',
      title: 'Page 01 · Espace Mission & Chat E-audit',
      desc: 'Layout 3 zones complet : Barre latérale E-audit (260px), Workspace Chat central avec table AA200 et Zone de Saisie, et Volet Coulissant droit.',
      kpis: ['Session : Banque Atlantique UMOA', 'Mode : Standard n8n', 'SQLite v17 actif'],
      tables: [
        {
          title: 'Aperçu Étape active · Programme de travail Trésorerie',
          headers: ['no', 'tâches clés', 'Point de controle', 'Risque'],
          rows: [
            ['1', 'Arrêté caisse quotidien', 'Solde physique vs brouillard', 'Détournement espèces'],
            ['2', 'Plafond encaisse 1M FCFA', 'Remise J+1 BCEAO', 'Sinistre coffre non assuré'],
          ],
        },
      ],
    },
    {
      name: 'page_workflows_documentaires',
      title: 'Page 02 · Workflows Documentaires (3 Racines · 12 Natures)',
      desc: 'Vue intégrale du volet workflows avec les 3 racines (Workflow, Team Workflow, Service audit et risques), recherche transversale et menu contextuel.',
      kpis: ['3 Racines actives', '12 Natures CRIPP & SYSCOHADA', '355+ Documents'],
      tables: [
        {
          title: 'Répartition des Natures Documentaires 2024–2026',
          headers: ['Nature', 'Portée', 'Documents', 'Statut'],
          rows: [
            ['Dossier permanent - Audit', '12 activités', '100 fiches', 'Actif'],
            ['Dossier exercice - Audit', 'Trésorerie / Vente / Fraude', '100 fiches', 'En cours'],
            ['Manuel audit & CAC', 'Ch. 0 à 24', '88 chapitres', 'Validé'],
          ],
        },
      ],
    },
    {
      name: 'page_analytics_suivi_recos',
      title: 'Page 03 · Analytics Suivi des Recommandations',
      desc: 'Cockpit décisionnel des recommandations (2024–2026) : KPI de mise en œuvre, taux d’échéance, et déclenchement des relances n8n/Gmail.',
      kpis: ['146 Recommandations', '68,4 % Réalisées', '19 Échues à relancer'],
      tables: [
        {
          title: 'Recommandations Échues Prioritaires (Relance Gmail / n8n)',
          headers: ['Réf.', 'Mission', 'Responsable', 'Échéance', 'Statut'],
          rows: [
            ['REC-TRES-01', 'Audit Trésorerie', 'Chef Trésorerie', '15/02/2026', 'Échue'],
            ['REC-VTE-04', 'Audit Ventes', 'Dir. Commerciale', '28/02/2026', 'Reporté'],
          ],
        },
      ],
    },
    {
      name: 'page_plan_audit_gantt',
      title: 'Page 04 · Plan Annuel d’Audit & Gantt 2 Niveaux',
      desc: 'Planification des 12 missions industrielles 2026 avec charge 08h/jour, 17 étapes CRIPP et Gantt annuel + par mission.',
      kpis: ['12 Missions 2026', 'Base 08h/jour', '17 Étapes CRIPP / mission'],
      tables: [
        {
          title: 'Plan Annuel 2026 (Extrait 10 colonnes)',
          headers: ['N°', 'Mission', 'Chef mission', 'Début', 'Fin', 'Budget (h)', 'Statut'],
          rows: [
            ['M01', 'Maintenance Préventive & GMAO', 'SEK', '05/01/2026', '27/02/2026', '320 h', 'En cours'],
            ['M05', 'Achats Industriels & Sous-Traitance', 'TAK', '02/03/2026', '24/04/2026', '280 h', 'Planifié'],
            ['M06', 'Cybersécurité OT / SCADA', 'JFK', '04/05/2026', '26/06/2026', '240 h', 'Validé'],
          ],
        },
      ],
    },
    {
      name: 'page_risk_management_23_col',
      title: 'Page 05 · Cartographie Risk Management (23 Colonnes & Bâle)',
      desc: 'Registre complet des 100 risques structurés sur 23 colonnes réglementaires (Probabilité, Impact, DMR N1/N2/N3, Famille & Ligne métier Bâle).',
      kpis: ['23 Colonnes Bâle', '9 Cycles Bancaires', 'DMR N1 / N2 / N3'],
      tables: [
        {
          title: 'Registre des Risques (Extrait Colonnes Clés)',
          headers: ['Ref risque', 'Cycle', 'Risque', 'Évaluation risque', 'Famille Bâle'],
          rows: [
            ['Risk-DG-01-2025', 'Gouvernance', 'Non-conformité comités Circ. 01-2017', 'Élevé', 'Risque Stratégique'],
            ['Risk-DG-02-2025', 'Gouvernance', 'Engagements hors plafonds', 'Élevé', 'Risque Opérationnel'],
          ],
        },
      ],
    },
    {
      name: 'page_sqlite_postgres_drive',
      title: 'Page 06 · Architecture Base SQLite v17 & PostgreSQL / Drive',
      desc: 'Schéma complet de persistance locale (aionui.db : users, conversations, messages, audit_log) et projection cloud 7 niveaux PostgreSQL + Google Drive.',
      kpis: ['SQLite v17 (4 tables)', 'PostgreSQL 7 niveaux', 'Sync Drive OAuth'],
      tables: [
        {
          title: 'Tables SQLite v17 (aionui.db)',
          headers: ['Table', 'Clé primaire', 'Rôle', 'Persistance'],
          rows: [
            ['users', 'id', 'Sessions & signatures auditeurs', 'Locale'],
            ['conversations', 'id', 'Missions & fils n8n', 'Locale'],
            ['messages', 'id', 'Tableaux JSON & formats base', 'Locale'],
            ['audit_log', 'id', 'Traçabilité PIN & verrous', 'Locale'],
          ],
        },
      ],
    },
    {
      name: 'page_tableau_recos',
      title: 'Page 07 · Tableau Maître Suivi des Recos (22 Colonnes)',
      desc: 'Vue tabulaire éditable des recommandations avec cross-références vers les preuves documentaires, statut rapide et clôture par PIN.',
      kpis: ['22 Colonnes + Rubriques (+)', 'Preuves Workflow liées', 'Clôture par PIN probant'],
      tables: [
        {
          title: 'Tableau Maître Suivi Recos (22+N col.)',
          headers: ['N°', 'Réf.', 'Recommandation', 'Porteur', 'Échéance', 'Statut'],
          rows: [
            ['1', 'REC-001', 'Retirer droits saisie comptable caissier (SoD)', 'DSI / Trésorerie', '30/04/2026', 'En attente'],
            ['2', 'REC-002', 'Alerte auto dépassement plafond 17h30', 'Contrôle Permanent', '15/05/2026', 'Réalisé'],
          ],
        },
      ],
    },
    {
      name: 'page_export_etats',
      title: 'Page 08 · Centre d’Exportation États (.docx / .xlsx / .pdf)',
      desc: 'Interface d’export multi-formats : Suivi des recos (.xlsx/.pdf), Plan d’audit (.xlsx/.pdf), Document Word/PDF et Dossier Étape de mission.',
      kpis: ['4 Branches d’export', 'Modélisation Design Word/Excel', 'Rapports PDF Dashboards'],
      tables: [
        {
          title: 'Matrice des Exports Disponibles',
          headers: ['Branche', 'Format Table/Dossier', 'Format Dashboard/Visuel', 'Statut'],
          rows: [
            ['Suivi des recos', 'Table Excel (.xlsx)', 'Dashboard PDF (.pdf)', 'Prêt'],
            ['Plan d’audit', 'Table Excel (.xlsx)', 'Dashboard Gantt (.pdf)', 'Prêt'],
            ['Étape de mission', 'Dossier Word (.docx)', 'Dossier PDF (.pdf)', 'Prêt'],
          ],
        },
      ],
    },
  ];

  fullPages.forEach((fp) => {
    const tSvg = renderSvgTable(fp.tables[0], 300, 176, 940, { idPrefix: fp.name });
    const h = Math.max(460, 210 + tSvg.height);
    const svgBody = `<g id="${fp.name}-frame" data-motion-node="${fp.name}-frame">
      <rect x="20" y="20" width="1240" height="56" rx="10" fill="#5F0B14"/>
      ${svgBrandLogo(52, 48, 14, `${fp.name}-logo`)}
      <text x="78" y="53" font-family="Plus Jakarta Sans, sans-serif" font-size="14" font-weight="700" fill="#FFFFFF">${escXml(fp.title)}</text>
      <rect x="20" y="90" width="260" height="${h - 110}" rx="12" fill="#19070B"/>
      <text x="38" y="122" font-family="Plus Jakarta Sans, sans-serif" font-size="13" font-weight="700" fill="#FFF1F2">Navigation E-audit</text>
      <rect x="36" y="142" width="228" height="32" rx="7" fill="#8B0000"/><text x="48" y="162" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" font-weight="600" fill="#FFFFFF">Vue active</text>
      <rect x="36" y="184" width="228" height="32" rx="7" fill="#320A12"/><text x="48" y="204" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" fill="#FECDD3">Workflows &amp; Tables</text>
      <rect x="36" y="226" width="228" height="32" rx="7" fill="#320A12"/><text x="48" y="246" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" fill="#FECDD3">Export Word / Excel</text>
      ${fp.kpis
        .map((k, idx) => {
          const kx = 300 + idx * 318;
          return `<rect x="${kx}" y="90" width="302" height="66" rx="10" fill="#FFFFFF" stroke="#E2C2C7"/>
          <text x="${kx + 16}" y="128" font-family="Plus Jakarta Sans, sans-serif" font-size="12.5" font-weight="700" fill="#5F0B14">${escXml(k)}</text>`;
        })
        .join('')}
      ${tSvg.svg}
    </g>`;
    const htmlPreview = `<div style="display:flex;flex-direction:column;gap:14px;">
      <div style="background:#5F0B14;color:#FFF;padding:12px 18px;border-radius:10px;font-weight:700;">${escHtml(fp.title)}</div>
      <div class="grid-3">${fp.kpis.map((k) => `<div class="ea-card" style="font-weight:700;color:#5F0B14;">${escHtml(k)}</div>`).join('')}</div>
      ${renderHtmlTable(fp.tables[0])}
    </div>`;
    entries.push(makeEntry(dirPages, fp.name, fp.title, '04 · Pages Complètes', fp.desc, 1280, h, svgBody, htmlPreview, [`${fp.name}-frame`, `${fp.name}-logo`]));
  });

  return entries;
}
