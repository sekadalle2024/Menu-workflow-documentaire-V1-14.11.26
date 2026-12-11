import {
  BRAND_THEMES,
  ICONS,
  buildHtmlDocument,
  buildSvgDocument,
  escHtml,
  escXml,
  svgBrandLogo,
  svgBtn,
  wrapLines,
} from './tokens_and_svg.mjs';

function makeSpecial(relDir, baseName, title, category, description, width, height, svgBody, htmlPreview, motionNodes) {
  const svg = buildSvgDocument({ width, height, title, category, bg: '#F4E5E7', body: svgBody });
  const html = buildHtmlDocument({
    title,
    category,
    description,
    motionNodes,
    svgRelPath: `${baseName}.svg`,
    inlineSvg: svg,
    htmlPreview,
    widthLabel: `${width} × ${height}px`,
  });
  return { relDir, baseName, title, category, description, width, height, motionNodes, svg, html };
}

const CONTEXT_SUBMENUS = [
  {
    file: '01_actions_arborescence',
    title: 'Sous-menu 01 · Actions Arborescence & Nœuds',
    accent: '#60A5FA',
    headerBg: '#1E293B',
    items: [
      'Annuler (Ctrl+Z)',
      'Rétablir (Ctrl+Y)',
      'Déplier la branche / Replier la branche',
      'Tout déplier / Tout replier / Tout cocher',
      'Activer (mémoriser) · Transférer ici',
      'Signature ([OHA]) · Partager par URL',
      'Ouvrir Word · Intégrer data',
      'Mouvement haut / bas / gauche / droit',
      'Statut · Notes · Versions · Cross-refs · Assigner · To-do 08h/j · Journal · Verrouiller PIN',
    ],
  },
  {
    file: '02_collection_documentaire',
    title: 'Sous-menu 02 · Collection documentaire (9 actions)',
    accent: '#A78BFA',
    headerBg: '#2E1065',
    items: [
      'Créer collection',
      'Ajouter dans collection',
      'Fusionner collection',
      'Dupliquer collection',
      'Intégrer collection',
      'Exporter collection',
      'Importer fichier dans collection',
      'Importer dossier dans collection',
      'Supprimer collection',
    ],
  },
  {
    file: '03_exporter_etat',
    title: 'Sous-menu 03 · Exporter état (4 branches · 8 formats)',
    accent: '#34D399',
    headerBg: '#064E3B',
    items: [
      'Suivi des recos → Table (.xlsx)',
      'Suivi des recos → Dashboard (.pdf)',
      'Plan d’audit → Table (.xlsx)',
      'Plan d’audit → Dashboard (.pdf)',
      'Document → Document Word (.docx)',
      'Document → Document PDF (.pdf)',
      'Étape de mission → Dossier Word (.docx)',
      'Étape de mission → Dossier PDF (.pdf)',
    ],
  },
  {
    file: '04_mode_view',
    title: 'Sous-menu 04 · Mode view (Standard · Full screen · Transposable)',
    accent: '#38BDF8',
    headerBg: '#0C4A6E',
    items: [
      'View standard — Étapes à gauche · Workflows à droite',
      'View full screen — Tout l’écran · Zone URL masquée',
      'View transposable — Déplaçable à la main (80% chat)',
    ],
  },
  {
    file: '05_themes',
    title: 'Sous-menu 05 · Thèmes (21 palettes de marque)',
    accent: '#FB7185',
    headerBg: '#4C0519',
    items: BRAND_THEMES.slice(0, 12).map((t) => `${t.label} (${t.swatch})`),
  },
  {
    file: '06_chat',
    title: 'Sous-menu 06 · Chat (Intégration au contexte du prompt)',
    accent: '#FB7185',
    headerBg: '#4C0519',
    items: [
      'Intégrer un document (pièce ou étape)',
      'Intégrer une collection documentaire',
      'Intégrer un dossier complet (multi-fichiers)',
    ],
  },
  {
    file: '07_suivi_des_recos',
    title: 'Sous-menu 07 · Suivi des recos (22+N col., relances, preuves & PIN)',
    accent: '#38BDF8',
    headerBg: '#0C4A6E',
    items: [
      'Détail du suivi (Accordéon 10 col.)',
      'Détail informations sources (22+N col.)',
      'Table des recos échues (à date)',
      'Analytics Recos',
      'Ajouter une recommandation',
      'Importer / Intégrer Excel ou CSV',
      'Extraire depuis Word / Étape mission',
      'Modifier données · Plan d’action & Diligences · Report de délai',
      'Statut rapide : Non réalisé / En attente / Reporté / Réalisé',
      'Déposer preuve · Lier preuve Workflow · Clôturer (PIN) · Relancer email (n8n / Gmail)',
    ],
  },
  {
    file: '08_plan_annuel_audit',
    title: 'Sous-menu 08 · Plan annuel d’audit (10 col., 08h/j & Gantt 2 niveaux)',
    accent: '#2DD4BF',
    headerBg: '#134E4A',
    items: [
      'Dashboard Plan d’audit',
      'Intégrer le plan d’audit (10+N col.)',
      'Plan d’audit intégrale (Détails mission)',
      'Planification des tâches (Écarts auto)',
      'Gantt par Mission (Phase / Étape / Auditeur)',
      'Gantt Plan annuel d’audit',
      'Ajouter mission · Importer Excel / CSV · Dupliquer · Nouvel exercice (2027)',
      'Affecter / Réallouer équipe (08h/j) · Replanifier cascade · Gérer 17 étapes',
    ],
  },
  {
    file: '09_risk_management',
    title: 'Sous-menu 09 · Risk management (23 col. & Bâle)',
    accent: '#FB7185',
    headerBg: '#4C0519',
    items: [
      'Détail du risque',
      'Ajouter risque',
      'Supprimer risque',
      'Dupliquer risque',
      'Transférer risque',
      'Modifier données risque (23 col.)',
      'Ajouter Rubrique (+)',
      'Filtrer risque',
      'Trier Risques',
    ],
  },
  {
    file: '10_mission_audit',
    title: 'Sous-menu 10 · Mission d’audit (Tables liées · Import/Export · Modélisation)',
    accent: '#FBBF24',
    headerBg: '#451A03',
    items: [
      'Ouvrir étape (Tables liées · Forme de base)',
      'Importer étape mission : Standard (Word Tables / Word Rapport / Excel)',
      'Importer étape mission : Avec Modélisation design (Word / Excel multi-onglets)',
      'Exporter étape mission : Word Tables / Word Rapport / Excel Multi-onglets',
      'Synthèse & Contrôle de complétude de mission',
    ],
  },
  {
    file: '11_service_audit_risques',
    title: 'Sous-menu 11 · Service audit & risques (SAR)',
    accent: '#C084FC',
    headerBg: '#2E1065',
    items: [
      'Partager le Service audit et risques par URL',
      'Créer / Dupliquer dossier d’exercice SAR',
      'Réinitialiser Service audit & risques (Confirmation requise)',
    ],
  },
];

export function buildSpecialComponentsEntries() {
  const entries = [];

  // 1. Menu contextuel unifié
  {
    const dir = '02_Composants_Speciaux/Dossier_menu_contextuel/menu_contextuel_unifie';
    const sections = [
      { id: 'ctx-sec-tree', label: 'Annuler / Rétablir / Déplier / Replier / Tout cocher', color: '#94A3B8', tag: 'Arbre' },
      { id: 'ctx-sec-col', label: 'Collection documentaire (9 actions)', color: '#A78BFA', tag: '9 actions' },
      { id: 'ctx-sec-exp', label: 'Exporter état (Recos · Plan · Doc · Étape)', color: '#34D399', tag: '.xlsx/.docx/.pdf' },
      { id: 'ctx-sec-mv', label: 'Mode view (Standard · Full screen · Transposable)', color: '#38BDF8', tag: 'Full screen' },
      { id: 'ctx-sec-th', label: 'Thèmes (21 palettes · Rouge Bordeaux actif)', color: '#FB7185', tag: '21 thèmes' },
      { id: 'ctx-sec-chat', label: 'Chat (Intégrer document / collection / dossier)', color: '#FB7185', tag: 'Contexte' },
      { id: 'ctx-sec-recos', label: 'Suivi des recos (Accordéon 10 col · Relances n8n)', color: '#38BDF8', tag: '22+N col.' },
      { id: 'ctx-sec-plan', label: 'Plan annuel d’audit (Gantt 2 niveaux · 08h/j)', color: '#2DD4BF', tag: '10 col.' },
      { id: 'ctx-sec-risk', label: 'Risk management (DMR N1/N2/N3 · Bâle)', color: '#FB7185', tag: '23 col.' },
      { id: 'ctx-sec-miss', label: 'Mission d’audit (Tables liées · Modélisation)', color: '#FBBF24', tag: 'Multi-onglets' },
      { id: 'ctx-sec-sar', label: 'Service audit & risques (Partage · Réinitialisation)', color: '#C084FC', tag: 'SAR' },
      { id: 'ctx-sec-node', label: 'Actions Nœud (Activer · Signature · PIN · To-do · Suppr)', color: '#E2E8F0', tag: '[OHA]' },
    ];
    const h = 110 + sections.length * 42;
    let svgBody = `<g id="menu-contextuel-unifie" data-motion-node="menu-contextuel-unifie" data-motion-hint="unfold-panel">
      <rect x="40" y="24" width="410" height="${h - 48}" rx="14" fill="#0F172A" stroke="#334155" stroke-width="1.5" filter="url(#ea-shadow-lg)"/>
      <text x="60" y="54" font-family="Plus Jakarta Sans, sans-serif" font-size="13" font-weight="700" fill="#F8FAFC">Menu Contextuel Unifié · E-audit</text>
      <text x="60" y="72" font-family="JetBrains Mono, monospace" font-size="10" fill="#94A3B8">AA200 · Phase de terrain-test (9 tables)</text>
      <line x1="40" y1="84" x2="450" y2="84" stroke="#1E293B"/>`;
    sections.forEach((s, i) => {
      const sy = 94 + i * 40;
      svgBody += `<g id="${s.id}" data-motion-node="${s.id}" data-motion-hint="stagger-menu">
        <rect x="50" y="${sy}" width="390" height="34" rx="7" fill="${i % 2 === 0 ? '#0F172A' : '#131C31'}" stroke="#1E293B"/>
        <circle cx="64" cy="${sy + 17}" r="4" fill="${s.color}"/>
        <text x="76" y="${sy + 21}" font-family="Plus Jakarta Sans, sans-serif" font-size="11.2" font-weight="600" fill="#E2E8F0">${escXml(wrapLines(s.label, 38, 1)[0])}</text>
        <text x="428" y="${sy + 21}" font-family="JetBrains Mono, monospace" font-size="9.5" fill="${s.color}" text-anchor="end">${escXml(s.tag)}</text>
      </g>`;
    });
    svgBody += `</g>`;
    const htmlPreview = `<div class="ctx-menu-box" style="width:410px;">
      <div class="ctx-header">Menu Contextuel Unifié · AA200 Phase de terrain-test</div>
      ${sections
        .map(
          (s) => `<div class="ctx-item" style="border-bottom:1px solid #1E293B;">
          <span style="display:flex;align-items:center;gap:8px;"><span style="width:8px;height:8px;border-radius:50%;background:${s.color};"></span><span>${escHtml(s.label)}</span></span>
          <span style="font-family:var(--font-mono);font-size:10px;color:${s.color};">${escHtml(s.tag)}</span>
        </div>`
        )
        .join('')}
    </div>`;
    entries.push(makeSpecial(dir, 'menu_contextuel_unifie', 'Menu Contextuel Unifié (Complet)', '02 · Menu Contextuel', 'Structure unifiée fidèle au RightSlidingMenu.tsx (sans bulle superflue après le titre, Thèmes placé directement sous Mode view).', 490, h, svgBody, htmlPreview, sections.map((s) => s.id)));
  }

  // 2. Menu contextuel par sous-menu (11 sous-menus)
  const dirSubMenu = '02_Composants_Speciaux/Dossier_menu_contextuel/menu_contextuel_par_sous_menu';
  CONTEXT_SUBMENUS.forEach((sm) => {
    const h = 110 + sm.items.length * 36;
    let svgBody = `<g id="sm-${sm.file}" data-motion-node="sm-${sm.file}" data-motion-hint="accordion-unfold">
      <rect x="30" y="24" width="480" height="${h - 48}" rx="14" fill="#0F172A" stroke="#334155" filter="url(#ea-shadow-lg)"/>
      <rect x="30" y="24" width="480" height="46" rx="14" fill="${sm.headerBg}"/>
      <text x="48" y="52" font-family="Plus Jakarta Sans, sans-serif" font-size="12.5" font-weight="700" fill="#FFFFFF">${escXml(sm.title)}</text>`;
    sm.items.forEach((item, idx) => {
      const iy = 82 + idx * 34;
      const nodeId = `${sm.file}-item-${idx + 1}`;
      svgBody += `<g id="${nodeId}" data-motion-node="${nodeId}" data-motion-hint="stagger-item">
        <rect x="42" y="${iy}" width="456" height="30" rx="6" fill="#020617" stroke="#1E293B"/>
        <circle cx="56" cy="${iy + 15}" r="3.5" fill="${sm.accent}"/>
        <text x="68" y="${iy + 19}" font-family="Plus Jakarta Sans, sans-serif" font-size="11" fill="#E2E8F0">${escXml(wrapLines(item, 56, 1)[0])}</text>
      </g>`;
    });
    svgBody += `</g>`;
    const htmlPreview = `<div class="ctx-menu-box" style="width:460px;">
      <div class="ctx-header" style="background:${sm.headerBg};color:#FFF;">${escHtml(sm.title)}</div>
      <div class="ctx-subbox">${sm.items
        .map((item) => `<div class="ctx-item" style="padding:6px 8px;"><span>${escHtml(item)}</span></div>`)
        .join('')}</div>
    </div>`;
    entries.push(makeSpecial(dirSubMenu, sm.file, sm.title, '02 · Sous-Menu Contextuel', `Déploiement isolé du sous-menu contextuel : ${sm.title}.`, 540, h, svgBody, htmlPreview, [`sm-${sm.file}`, ...sm.items.map((_, idx) => `${sm.file}-item-${idx + 1}`)]));
  });

  // 3. Zone de saisie (Composer bar)
  {
    const dir = '02_Composants_Speciaux/Dossier_zone_de_saisie';
    const svgBody = `<g id="composer-zone-saisie" data-motion-node="composer-zone-saisie" data-motion-hint="slide-up">
      <rect x="28" y="28" width="960" height="148" rx="18" fill="#FFFFFF" stroke="#8B0000" stroke-width="1.6" filter="url(#ea-shadow-sm)"/>
      <g id="composer-chips" data-motion-node="composer-chips">
        <rect x="48" y="44" width="248" height="26" rx="6" fill="#FFE4E6" stroke="#FDA4AF"/>
        <text x="60" y="61" font-family="Plus Jakarta Sans, sans-serif" font-size="11" font-weight="600" fill="#881337">📄 AA200-Caisse &amp; Banque 2026 · ×</text>
        <rect x="306" y="44" width="210" height="26" rx="6" fill="#F5F3FF" stroke="#C4B5FD"/>
        <text x="318" y="61" font-family="Plus Jakarta Sans, sans-serif" font-size="11" font-weight="600" fill="#5B21B6">📚 Collection Trésorerie · ×</text>
      </g>
      <text x="48" y="98" font-family="Plus Jakarta Sans, sans-serif" font-size="13" fill="#6D3B42">Saisissez votre commande d’audit ou sélectionnez via Démarrer…</text>
      <line x1="48" y1="116" x2="968" y2="116" stroke="#F1DCE0"/>
      ${svgBtn(48, 126, 'Démarrer', { height: 34, bg: '#FAF1F2', border: '#E2C2C7', fill: '#5F0B14', iconPath: ICONS.play, id: 'composer-btn-demarrer' }).svg}
      ${svgBtn(168, 126, 'Clés API', { height: 34, bg: '#FAF1F2', border: '#E2C2C7', fill: '#5F0B14', iconPath: ICONS.key, id: 'composer-btn-keys' }).svg}
      ${svgBtn(282, 126, 'Joindre fichier', { height: 34, bg: '#FAF1F2', border: '#E2C2C7', fill: '#5F0B14', iconPath: ICONS.paperclip, id: 'composer-btn-attach' }).svg}
      ${svgBtn(844, 126, 'Envoyer', { width: 124, height: 34, bg: '#8B0000', border: '#8B0000', fill: '#FFFFFF', iconPath: ICONS.send, id: 'composer-btn-send' }).svg}
    </g>`;
    const htmlPreview = `<div style="max-width:920px;background:#FFF;border:1.5px solid #8B0000;border-radius:16px;padding:14px 18px;display:flex;flex-direction:column;gap:12px;">
      <div style="display:flex;gap:8px;flex-wrap:wrap;font-size:11.5px;font-weight:600;">
        <span style="background:#FFE4E6;border:1px solid #FDA4AF;color:#881337;padding:4px 10px;border-radius:6px;">AA200-Caisse &amp; Banque 2026 ×</span>
        <span style="background:#F5F3FF;border:1px solid #C4B5FD;color:#5B21B6;padding:4px 10px;border-radius:6px;">Collection Trésorerie ×</span>
      </div>
      <textarea readonly rows="2" style="width:100%;border:0;outline:none;resize:none;font-family:inherit;font-size:13px;color:#2A0A0E;">Générer la feuille de couverture AA200 et les recommandations comptables associées…</textarea>
      <div style="border-top:1px solid #F1DCE0;padding-top:10px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <div style="display:flex;gap:8px;">
          <button class="ea-btn ea-btn-secondary">Démarrer</button>
          <button class="ea-btn ea-btn-secondary">Clés API</button>
          <button class="ea-btn ea-btn-secondary">Joindre fichier</button>
        </div>
        <button class="ea-btn ea-btn-primary">Envoyer</button>
      </div>
    </div>`;
    entries.push(makeSpecial(dir, 'zone_de_saisie', 'Zone de Saisie Chat Composer', '02 · Zone de Saisie', 'Barre de composition complète avec jetons contextuels (document/collection), Démarrer, Clés API, Attacher et Envoyer.', 1016, 204, svgBody, htmlPreview, ['composer-zone-saisie', 'composer-chips', 'composer-btn-demarrer', 'composer-btn-keys', 'composer-btn-attach', 'composer-btn-send']));
  }

  // 4. Menu Démarrer
  {
    const dir = '02_Composants_Speciaux/Dossier_menu_demarrer';
    const templates = [
      { id: 'tpl-prep-prog', title: '1. Préparation · Programme de travail Trésorerie', meta: 'Type 1 · 2 tables · Norme 13.6' },
      { id: 'tpl-real-aa200', title: '2. Réalisation · Feuille couverture AA200 Caisse', meta: 'Type 2 · 9 tables · Norme 14.1' },
      { id: 'tpl-concl-frap', title: '3. Conclusion · FRAP 5C Écart de caisse Treichville', meta: 'Type 3 · 6 tables · Norme 14.3' },
      { id: 'tpl-recos-cpt', title: '4. Révision · Recos contrôle des comptes (571)', meta: 'Type 3 · 6 tables · ISA 330' },
      { id: 'tpl-demo-full', title: 'Charger la session démo complète (Banque Atlantique)', meta: 'Action globale · 12 Natures' },
    ];
    const h = 110 + templates.length * 52;
    let svgBody = `<g id="menu-demarrer-popover" data-motion-node="menu-demarrer-popover" data-motion-hint="scale-up">
      <rect x="30" y="24" width="520" height="${h - 48}" rx="14" fill="#FFFFFF" stroke="#8B0000" stroke-width="1.5" filter="url(#ea-shadow-lg)"/>
      <rect x="30" y="24" width="520" height="48" rx="14" fill="#5F0B14"/>
      <text x="50" y="53" font-family="Plus Jakarta Sans, sans-serif" font-size="13" font-weight="700" fill="#FFFFFF">Menu Démarrer · Modèles de Commandes E-audit</text>`;
    templates.forEach((t, i) => {
      const ty = 86 + i * 50;
      const isLast = i === templates.length - 1;
      svgBody += `<g id="${t.id}" data-motion-node="${t.id}">
        <rect x="46" y="${ty}" width="488" height="42" rx="8" fill="${isLast ? '#8B0000' : '#FAF1F2'}" stroke="${isLast ? '#8B0000' : '#E2C2C7'}"/>
        <text x="62" y="${ty + 18}" font-family="Plus Jakarta Sans, sans-serif" font-size="11.8" font-weight="700" fill="${isLast ? '#FFFFFF' : '#2A0A0E'}">${escXml(t.title)}</text>
        <text x="62" y="${ty + 33}" font-family="JetBrains Mono, monospace" font-size="10" fill="${isLast ? '#FECDD3' : '#6D3B42'}">${escXml(t.meta)}</text>
      </g>`;
    });
    svgBody += `</g>`;
    const htmlPreview = `<div style="max-width:500px;background:#FFF;border:1.5px solid #8B0000;border-radius:14px;overflow:hidden;">
      <div style="background:#5F0B14;color:#FFF;padding:12px 16px;font-weight:700;font-size:13px;">Menu Démarrer · Modèles de Commandes E-audit</div>
      <div style="padding:12px;display:flex;flex-direction:column;gap:8px;">
        ${templates
          .map(
            (t, i) => `<div style="padding:10px 12px;border-radius:8px;background:${i === 4 ? '#8B0000' : '#FAF1F2'};border:1px solid ${i === 4 ? '#8B0000' : '#E2C2C7'};color:${i === 4 ? '#FFF' : '#2A0A0E'};">
            <div style="font-size:12.5px;font-weight:700;">${escHtml(t.title)}</div>
            <div style="font-family:var(--font-mono);font-size:10.5px;opacity:0.85;">${escHtml(t.meta)}</div>
          </div>`
          )
          .join('')}
      </div>
    </div>`;
    entries.push(makeSpecial(dir, 'menu_demarrer', 'Menu Démarrer (Générateur Templates)', '02 · Menu Démarrer', 'Popover de lancement rapide des commandes d’audit et chargement de la session de démonstration.', 580, h, svgBody, htmlPreview, templates.map((t) => t.id)));
  }

  // 5. Login & Initialisation Client / Clés API / Accès Invité
  {
    const dir = '02_Composants_Speciaux/Dossier_login';
    const svgBody = `<g id="login-session-panel" data-motion-node="login-session-panel" data-motion-hint="fade-slide">
      <rect x="30" y="24" width="480" height="440" rx="14" fill="#0F172A" stroke="#334155" filter="url(#ea-shadow-lg)"/>
      ${svgBrandLogo(64, 58, 15, 'login-logo')}
      <text x="90" y="54" font-family="Plus Jakarta Sans, sans-serif" font-size="14" font-weight="700" fill="#FFFFFF">Clés API &amp; Initialisation Client</text>
      <text x="90" y="72" font-family="JetBrains Mono, monospace" font-size="10.5" fill="#94A3B8">Banque Atlantique UMOA · Signature [OHA]</text>
      <text x="50" y="108" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" font-weight="600" fill="#CBD5E1">Client / Entité</text>
      <rect x="50" y="116" width="440" height="36" rx="8" fill="#020617" stroke="#334155"/>
      <text x="64" y="138" font-family="Plus Jakarta Sans, sans-serif" font-size="12" fill="#F8FAFC">Banque Atlantique UMOA</text>
      <text x="50" y="174" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" font-weight="600" fill="#CBD5E1">User Api key</text>
      <rect x="50" y="182" width="440" height="36" rx="8" fill="#020617" stroke="#334155"/>
      <text x="64" y="204" font-family="JetBrains Mono, monospace" font-size="11.5" fill="#38BDF8">usr_live_ba_umoa_94a2f7</text>
      <text x="50" y="240" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" font-weight="600" fill="#CBD5E1">Team Api key</text>
      <rect x="50" y="248" width="440" height="36" rx="8" fill="#020617" stroke="#334155"/>
      <text x="64" y="270" font-family="JetBrains Mono, monospace" font-size="11.5" fill="#34D399">team_live_ba_umoa_38c1e9</text>
      <text x="50" y="306" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" font-weight="600" fill="#CBD5E1">Signature (3 lettres)</text>
      <rect x="50" y="314" width="140" height="36" rx="8" fill="#020617" stroke="#FB7185"/>
      <text x="120" y="336" font-family="JetBrains Mono, monospace" font-size="13" font-weight="700" fill="#FFFFFF" text-anchor="middle">OHA</text>
      ${svgBtn(206, 314, 'Valider Session', { width: 284, height: 36, bg: '#8B0000', border: '#F87171', fill: '#FFFFFF', iconPath: ICONS.check, id: 'login-btn-validate' }).svg}
      ${svgBtn(50, 372, 'Initialisation client', { width: 214, height: 36, bg: '#059669', border: '#34D399', fill: '#FFFFFF', id: 'login-btn-init' }).svg}
      ${svgBtn(276, 372, 'Suppression client', { width: 214, height: 36, bg: '#991B1B', border: '#FCA5A5', fill: '#FFFFFF', id: 'login-btn-delete' }).svg}
      <text x="50" y="438" font-family="Plus Jakarta Sans, sans-serif" font-size="11" fill="#94A3B8">Accès collaboratif Invité sans compte disponible via partage URL</text>
    </g>`;
    const htmlPreview = `<div style="max-width:460px;background:#0F172A;border:1px solid #334155;border-radius:14px;padding:20px;color:#F8FAFC;display:flex;flex-direction:column;gap:12px;">
      <div style="font-weight:700;font-size:15px;">Clés API &amp; Initialisation Client</div>
      <div><label style="font-size:11px;color:#94A3B8;">Client / Entité</label><input readonly value="Banque Atlantique UMOA" style="width:100%;margin-top:4px;padding:8px 10px;border-radius:8px;background:#020617;border:1px solid #334155;color:#FFF;"/></div>
      <div><label style="font-size:11px;color:#94A3B8;">User Api key</label><input readonly value="usr_live_ba_umoa_94a2f7" style="width:100%;margin-top:4px;padding:8px 10px;border-radius:8px;background:#020617;border:1px solid #334155;color:#38BDF8;font-family:var(--font-mono);"/></div>
      <div><label style="font-size:11px;color:#94A3B8;">Team Api key</label><input readonly value="team_live_ba_umoa_38c1e9" style="width:100%;margin-top:4px;padding:8px 10px;border-radius:8px;background:#020617;border:1px solid #334155;color:#34D399;font-family:var(--font-mono);"/></div>
      <div style="display:flex;gap:10px;"><input readonly value="OHA" style="width:90px;text-align:center;font-weight:700;padding:8px;border-radius:8px;background:#020617;border:1px solid #FB7185;color:#FFF;font-family:var(--font-mono);"/><button class="ea-btn ea-btn-primary" style="flex:1;justify-content:center;">Valider Session</button></div>
      <div style="display:flex;gap:10px;"><button class="ea-btn" style="flex:1;justify-content:center;background:#059669;color:#FFF;">Initialisation client</button><button class="ea-btn" style="flex:1;justify-content:center;background:#991B1B;color:#FFF;">Suppression client</button></div>
    </div>`;
    entries.push(makeSpecial(dir, 'composant_login', 'Login, Clés API & Initialisation Client', '02 · Login & Session', 'Panneau d’initialisation client, saisie User/Team API Key, signature auditeur 3 lettres et accès invité sans compte.', 540, 488, svgBody, htmlPreview, ['login-session-panel', 'login-logo', 'login-btn-validate', 'login-btn-init', 'login-btn-delete']));
  }

  return entries;
}
