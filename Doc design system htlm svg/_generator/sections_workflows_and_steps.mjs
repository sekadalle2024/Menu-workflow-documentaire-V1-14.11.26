import {
  ICONS,
  buildHtmlDocument,
  buildSvgDocument,
  escHtml,
  escXml,
  renderHtmlTable,
  renderSvgTable,
  slugId,
  svgBtn,
} from './tokens_and_svg.mjs';

function makeWorkflowEntry(relDir, baseName, title, category, description, width, height, svgBody, htmlPreview, motionNodes) {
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

/**
 * Builds a unified multi-table block (2 to 9 tables) inside ONE cohesive container
 * for both HTML and vector SVG.
 */
function buildUnifiedStepBlockEntry({ relDir, baseName, softwareLabel, stepTitle, subtitle, formatTag, accent = '#8B0000', headBg = '#8B0000', topBarBg = '#5F0B14', tables }) {
  const blockWidth = 1080;
  const innerWidth = 1016;
  const startX = 52;
  let curY = 114;

  const renderedSvgTables = tables.map((tbl, idx) => {
    const res = renderSvgTable(tbl, startX, curY, innerWidth, {
      headBg,
      accentBg: '#FAF1F2',
      border: '#E2C2C7',
      idPrefix: `${baseName}-t${idx}`,
      maxCols: 8,
    });
    curY += res.height + 16;
    return res.svg;
  });

  const blockH = curY + 12;
  const canvasH = blockH + 44;
  const blockId = slugId(`step-block-${baseName}`);

  const svgBody = `<g id="${blockId}" data-motion-node="${blockId}" data-motion-role="mission-step-block" data-table-count="${tables.length}">
    <rect x="24" y="20" width="${blockWidth}" height="${blockH}" rx="14" fill="#FAF1F2" stroke="${accent}" stroke-width="1.6" filter="url(#ea-shadow-sm)"/>
    <path d="M38 20 H${24 + blockWidth - 14} Q${24 + blockWidth} 20 ${24 + blockWidth} 34 V92 H24 V34 Q24 20 38 20 Z" fill="${topBarBg}"/>
    <text x="46" y="50" font-family="Plus Jakarta Sans, sans-serif" font-size="15" font-weight="700" fill="#FFFFFF">${escXml(stepTitle)}</text>
    <text x="46" y="72" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" fill="#FECDD3">${escXml(subtitle)} · ${tables.length} tables groupées en 1 bloc</text>
    ${svgBtn(810, 38, 'Word (.docx)', { width: 120, height: 32, bg: 'rgba(255,255,255,0.16)', border: 'rgba(255,255,255,0.32)', iconPath: ICONS.fileText, id: `${blockId}-word` }).svg}
    ${svgBtn(940, 38, 'Excel (.xlsx)', { width: 136, height: 32, bg: '#059669', border: '#34D399', iconPath: ICONS.table, id: `${blockId}-xlsx` }).svg}
    ${renderedSvgTables.join('\n')}
  </g>`;

  const htmlPreview = `<article class="ea-step-block" style="border-color:${accent};" data-table-count="${tables.length}">
    <header class="ea-step-topbar" style="background:${topBarBg};">
      <div>
        <div class="ea-step-topbar-title">${escHtml(stepTitle)}</div>
        <div class="ea-step-topbar-sub">${escHtml(subtitle)} · ${tables.length} tables unifiées (${escHtml(formatTag)})</div>
      </div>
      <div style="display:flex;gap:8px;">
        <button class="ea-btn" style="background:rgba(255,255,255,0.16);color:#FFF;border-color:rgba(255,255,255,0.3);">Word (.docx)</button>
        <button class="ea-btn" style="background:#059669;color:#FFF;border-color:#34D399;">Excel (.xlsx)</button>
      </div>
    </header>
    <div class="ea-step-body">
      ${tables.map((t) => renderHtmlTable(t, headBg)).join('\n')}
    </div>
  </article>`;

  const motionNodes = [blockId, ...tables.map((t, i) => slugId(`${baseName}-t${i}-${t.title}`))];
  return makeWorkflowEntry(
    relDir,
    baseName,
    `${softwareLabel} · ${stepTitle}`,
    `04 · ${softwareLabel}`,
    `Bloc unifié regroupant ${tables.length} tables liées pour ${softwareLabel} (${formatTag}).`,
    blockWidth + 48,
    canvasH,
    svgBody,
    htmlPreview,
    motionNodes
  );
}

export function buildWorkflowsAndStepsEntries() {
  const entries = [];

  // =========================================================================
  // PARTIE A — 03_Composants_Workflow/
  // =========================================================================
  const wfCategories = [
    {
      dir: '03_Composants_Workflow/Categories/workflow',
      name: 'workflow_standard',
      title: 'Catégorie Workflow Standard (Espace Utilisateur)',
      desc: 'Racine Workflow utilisateur avec exercices 2024–2026 et 12 natures documentaires.',
      table: {
        title: 'Structure Racine · Workflow Standard (User API Key)',
        headers: ['Exercice', 'Natures actives', 'Documents', 'Signature'],
        rows: [
          ['Exercice 2026', 'Audit Trésorerie, Vente, Fraude, Plan Audit, Risk, CIA', '185+ nœuds', '[OHA]'],
          ['Exercice 2025', 'Dossier permanent Audit (100 docs), Suivi Recos (90)', '190+ nœuds', '[SEK]'],
          ['Exercice 2024', 'Archives Audit Trésorerie, Achats & CAC 2024', '95+ nœuds', '[TAK]'],
        ],
      },
    },
    {
      dir: '03_Composants_Workflow/Categories/workflow',
      name: 'team_workflow',
      title: 'Catégorie Team Workflow (Collaboration Équipe)',
      desc: 'Racine Team Workflow synchronisée via Team API Key pour la revue superviseur et le transfert de nœuds.',
      table: {
        title: 'Structure Racine · Team Workflow (Équipe Multi-Auditeurs)',
        headers: ['Équipe', 'Rôle', 'Droits', 'Cross-références'],
        rows: [
          ['[OHA] Auditeur Senior', 'Préparateur', 'Création, tests AA200, FRAP', 'Liées SQLite'],
          ['[SEK] Directeur Audit', 'Superviseur / Reviewer', 'Revue manager (Table 8), PIN', 'Validées'],
          ['[JFK] Auditeur Confirmé', 'Testeur Caisses', 'Inventaires & CAATs', 'Actives'],
        ],
      },
    },
    {
      dir: '03_Composants_Workflow/Categories/workflow',
      name: 'service_audit_risques',
      title: 'Catégorie Service Audit et Risques (SAR)',
      desc: 'Racine Service Audit & Risques vierge/partageable structurée en 12 natures de gouvernance.',
      table: {
        title: 'Racine · Service Audit & Risques (12 Dossiers)',
        headers: ['Code', 'Dossier SAR', 'Référentiel', 'Partage URL'],
        rows: [
          ['SAR-01', 'Mandat, Statuts & Charte d’audit interne', 'CRIPP 6.2', 'Invité sans compte'],
          ['SAR-02', 'Éthique, Indépendance & Déontologie', 'CRIPP 11.1', 'Actif'],
          ['SAR-03', 'Planification, QAIP & Cartographie', 'CRIPP 12.1', 'Actif'],
        ],
      },
    },
    {
      dir: '03_Composants_Workflow/Categories/workflow_database',
      name: 'sqlite_v17_aionui',
      title: 'Base Locale SQLite v17 (aionui.db)',
      desc: 'Schéma complet des 4 tables locales SQLite v17 : users, conversations, messages et audit_log.',
      table: {
        title: 'Schéma SQLite v17 · aionui.db',
        headers: ['Table', 'Colonnes clés', 'Index / Contrainte', 'Rôle applicatif'],
        rows: [
          ['users', 'id, email, signature, api_key', 'UNIQUE(signature)', 'Profils [OHA], [SEK], [TAK]'],
          ['conversations', 'id, user_id, title, nature_id', 'FK user_id', 'Sessions chat n8n & workflows'],
          ['messages', 'id, conv_id, role, json_tables', 'FK conv_id', 'Payload tables base & rendus'],
          ['audit_log', 'id, node_id, action, pin_hash', 'TIMESTAMP', 'Journal verrouillages & exports'],
        ],
      },
    },
    {
      dir: '03_Composants_Workflow/Categories/workflow_database',
      name: 'postgresql_drive_projection',
      title: 'Projection PostgreSQL & Google Drive (7 Niveaux)',
      desc: 'Mapping hiérarchique 7 niveaux entre l’arbre E-audit, les tables relationnelles PostgreSQL et les dossiers Google Drive.',
      table: {
        title: 'Hiérarchie 7 Niveaux · PostgreSQL ↔ Google Drive',
        headers: ['Niveau', 'Type Nœud E-audit', 'Table PostgreSQL', 'Dossier Google Drive'],
        rows: [
          ['1–2', 'Racine / Exercice (2026)', 'workspaces / exercices', '/E-audit/2026/'],
          ['3–4', 'Nature / Section (Audit Trésorerie)', 'workflow_natures / sections', '/Audit_Tresorerie/'],
          ['5–6', 'Phase / Étape de mission', 'mission_phases / mission_steps', '/02_Realisation/AA200/'],
          ['7', 'Document / Tables liées', 'step_tables / documents', 'AA200_Caisse.docx'],
        ],
      },
    },
  ];

  wfCategories.forEach((w) => {
    const tSvg = renderSvgTable(w.table, 32, 84, 920, { idPrefix: w.name });
    const h = 110 + tSvg.height;
    const svgBody = `<g id="${w.name}" data-motion-node="${w.name}">
      <rect x="20" y="20" width="944" height="${h - 40}" rx="14" fill="#FFFFFF" stroke="#E2C2C7"/>
      <text x="36" y="54" font-family="Plus Jakarta Sans, sans-serif" font-size="15" font-weight="700" fill="#5F0B14">${escXml(w.title)}</text>
      ${tSvg.svg}
    </g>`;
    entries.push(makeWorkflowEntry(w.dir, w.name, w.title, '03 · Catégorie Workflow', w.desc, 984, h, svgBody, renderHtmlTable(w.table), [w.name]));
  });

  const wfNatures = [
    {
      dir: '03_Composants_Workflow/Nature/mission_audit',
      name: 'nature_mission_audit',
      title: 'Nature · Mission d’Audit (3 Phases · 17 Étapes)',
      desc: 'Cycle complet d’une mission d’audit interne (Préparation, Réalisation AA200, Conclusion FRAP & Rapport final).',
      table: {
        title: 'Nature Mission d’Audit · 3 Phases CRIPP',
        headers: ['Phase', 'Étapes incluses', 'Format Type', 'Réf.'],
        rows: [
          ['Phase de préparation', 'Planification, Lettre mission, QCI, TFFA, Programme', 'Type 1 (2 tables)', 'CRIPP 13.1–13.6'],
          ['Phase de réalisation', 'Feuille couverture AA200 / Révision / PV Caisse', 'Type 2 (9 tables)', 'CRIPP 14.1'],
          ['Phase de conclusion', 'FRAP 5C, Recos comptes/CI, Synthèse, Rapport final', 'Type 3 (6 tables)', 'CRIPP 14.3–15.1'],
        ],
      },
    },
    {
      dir: '03_Composants_Workflow/Nature/plan_audit',
      name: 'nature_plan_audit',
      title: 'Nature · Plan Annuel d’Audit (10 Col · 08h/j)',
      desc: 'Nature dédiée au pilotage annuel des 12 missions, allocation budgétaire 08h/j et suivi Gantt.',
      table: {
        title: 'Nature Plan d’Audit · Exercice 2026',
        headers: ['Mission', 'Cycle', 'Chef', 'Heures (08h/j)', 'Statut'],
        rows: [
          ['M01 · Maintenance & GMAO', 'Production', 'SEK', '320 h (40 j)', 'En cours'],
          ['M05 · Achats Industriels', 'Achats', 'TAK', '280 h (35 j)', 'Planifié'],
          ['M06 · Cybersécurité OT', 'SI / SCADA', 'JFK', '240 h (30 j)', 'Validé'],
        ],
      },
    },
    {
      dir: '03_Composants_Workflow/Nature/suivi_des_recos',
      name: 'nature_suivi_des_recos',
      title: 'Nature · Suivi des Recommandations (22+N Col)',
      desc: 'Suivi consolidé des recommandations 2024–2026 avec relances n8n/Gmail, preuves et clôture PIN.',
      table: {
        title: 'Nature Suivi des Recos · Synthèse 2024–2026',
        headers: ['Exercice', 'Missions', 'Recos', 'Taux Réalisé', 'Échues'],
        rows: [
          ['2026 (Sections 6.1–6.10)', '4 missions', '24 recos', '75,0 %', '2 échues'],
          ['2025 (10 Missions)', '10 missions', '90 recos', '64,4 %', '12 échues'],
          ['2024 (8 Missions)', '8 missions', '56 recos', '82,1 %', '5 échues'],
        ],
      },
    },
    {
      dir: '03_Composants_Workflow/Nature/risk_management',
      name: 'nature_risk_management',
      title: 'Nature · Risk Management (23 Colonnes & Bâle)',
      desc: 'Cartographie des risques opérationnels, crédit, conformité et gouvernance sur 23 colonnes.',
      table: {
        title: 'Nature Risk Management · 9 Cycles Bancaires (100 Risques)',
        headers: ['Cycle', 'Plage N°', 'Risques Critiques', 'Famille Bâle dominante'],
        rows: [
          ['Cycle Gouvernance & Pilotage', '01–06', '2 élevés', 'Risque Stratégique'],
          ['Cycle Engagements & Crédit', '35–50', '5 critiques', 'Risque de Crédit'],
          ['Cycle SI & Cybersécurité', '78–88', '4 critiques', 'Risque Opérationnel / SI'],
        ],
      },
    },
    {
      dir: '03_Composants_Workflow/Nature/workflow',
      name: 'nature_workflow_permanent',
      title: 'Nature · Dossier Permanent Audit & CAC (100 Docs)',
      desc: 'Structuration en 12 activités (Identification, Cadre légal, Processus, CI, Risques, SI, Outils).',
      table: {
        title: 'Dossier Permanent · 12 Activités (01–100)',
        headers: ['Code', 'Activité', 'Plage Docs', 'Responsable'],
        rows: [
          ['ACT-01', 'Identification de la cible', '01–08', 'OHA'],
          ['ACT-04', 'Contrôle interne & Délégations', '31–40', 'SEK'],
          ['ACT-06', 'Systèmes d’information & Core Banking', '51–58', 'JFK'],
        ],
      },
    },
    {
      dir: '03_Composants_Workflow/Nature/workflow',
      name: 'nature_manuel_audit_cac',
      title: 'Nature · Manuel Audit & Procédures CAC (Ch. 0–24)',
      desc: 'Manuel méthodologique complet CRIPP, SYSCOHADA révisé et normes ISA.',
      table: {
        title: 'Manuel Audit & Procédures CAC',
        headers: ['Chapitre', 'Intitulé', 'Normes', 'Version'],
        rows: [
          ['Ch. 0–4', 'Cadre, Charte, Cartographie & Plan', 'CRIPP 6.2 / 9.4', '2026'],
          ['Ch. 5', 'Conduite des missions (5.1 à 5.3.4)', 'CRIPP 13–15', '2026'],
          ['Ch. 9–24', 'Audits thématiques bancaires & SYSCOHADA', 'ISA 315 / 330', '2026'],
        ],
      },
    },
    {
      dir: '03_Composants_Workflow/Nature/workflow',
      name: 'nature_doc_mission_carto',
      title: 'Nature · Document Mission & 6 Cartographies Transverses',
      desc: 'Phases de mission combinées avec les 6 cartographies transverses (Processus, Procédures, Risques, Contrôles, Recos, Documents).',
      table: {
        title: '6 Cartographies Transverses E-audit',
        headers: ['N°', 'Cartographie', 'Périmètre', 'Format'],
        rows: [
          ['1', 'Cartographie des Processus', 'Macro-processus & sous-processus', 'Arbre + Table'],
          ['2', 'Cartographie des Risques & Contrôles', 'Risques bruts/nets + DMR', '23 colonnes'],
          ['3', 'Cartographie des Recos & Documents', 'Cross-références [T01]..[T99]', 'SQLite + Word'],
        ],
      },
    },
    {
      dir: '03_Composants_Workflow/Nature/workflow',
      name: 'nature_examen_cia',
      title: 'Nature · Examen CIA (Part 1, Part 2 & Part 3)',
      desc: 'Architecture e-learning et entraînement QCM conforme au syllabus IIA 2025–2026.',
      table: {
        title: 'Structure Examen CIA (IIA)',
        headers: ['Module', 'Contenu Cours', 'Banque QCM', 'Normes'],
        rows: [
          ['CIA Part 1', 'Fondamentaux, Indépendance, Gouvernance', '120 QCM', 'CRIPP 1–8'],
          ['CIA Part 2', 'Pratique de l’audit interne & Conduite mission', '150 QCM', 'CRIPP 13–15'],
          ['CIA Part 3', 'Acuité commerciale, SI, Cybersécurité & Finance', '140 QCM', 'COBIT / COSO'],
        ],
      },
    },
    {
      dir: '03_Composants_Workflow/Nature/workflow_database',
      name: 'nature_database_persistence',
      title: 'Nature · Persistance Base de Données & Cross-Références',
      desc: 'Gestion des états SQLite, verrouillage PIN, journalisation audit_log et export archives JSON/ZIP.',
      table: {
        title: 'Persistance & Sécurité Données',
        headers: ['Mécanisme', 'Cible', 'Protection', 'Reprise'],
        rows: [
          ['Sauvegarde SQLite WAL', 'aionui.db', 'Transactions atomiques', 'Auto Port 3000'],
          ['Verrouillage PIN probant', 'Nœud & Recos clôturées', 'Hash SHA-256 (audit_log)', 'Superviseur'],
          ['Export Archive Collection', 'Collection documentaire', 'Manifest JSON + pièces', 'Import direct'],
        ],
      },
    },
  ];

  wfNatures.forEach((w) => {
    const tSvg = renderSvgTable(w.table, 32, 84, 920, { idPrefix: w.name });
    const h = 110 + tSvg.height;
    const svgBody = `<g id="${w.name}" data-motion-node="${w.name}">
      <rect x="20" y="20" width="944" height="${h - 40}" rx="14" fill="#FFFFFF" stroke="#E2C2C7"/>
      <text x="36" y="54" font-family="Plus Jakarta Sans, sans-serif" font-size="15" font-weight="700" fill="#5F0B14">${escXml(w.title)}</text>
      ${tSvg.svg}
    </g>`;
    entries.push(makeWorkflowEntry(w.dir, w.name, w.title, '03 · Nature Workflow', w.desc, 984, h, svgBody, renderHtmlTable(w.table), [w.name]));
  });

  // =========================================================================
  // PARTIE B — 04_Composants_Etape_de_Mission_par_Logiciel/
  // Chaque fichier groupe 2 à 9 tables en UN SEUL bloc unifié !
  // =========================================================================

  // 1. E-audit_pro/ (5 blocs multi-tables)
  const dirEaudit = '04_Composants_Etape_de_Mission_par_Logiciel/E-audit_pro';

  entries.push(
    buildUnifiedStepBlockEntry({
      relDir: dirEaudit,
      baseName: 'etape_programme_de_travail_2_tables',
      softwareLabel: 'E-audit Pro',
      stepTitle: 'Programme de travail · Audit Trésorerie 2026',
      subtitle: 'Phase de préparation · Norme 13.6 Programme de travail · Programme-001',
      formatTag: 'Type 1 · 2 tables',
      tables: [
        {
          title: 'table 1 · Identification de l’étape',
          headers: ['Rubrique', 'Description'],
          rows: [
            ['Etape de mission', 'Programme de travail'],
            ['Norme', '13.6 Programme de travail'],
            ['Méthode', 'Méthode des contrôles clés par les risques'],
            ['Reference', 'Programme-001'],
          ],
        },
        {
          title: 'table 2 · Matrice des contrôles clés (5 tâches)',
          headers: ['no', 'tâches clés', 'Point de controle', 'Risque', 'contrôle audit', 'Document'],
          rows: [
            ['1', "Effectuer l'arrêté de caisse quotidien", 'Conformité solde physique vs brouillard', "Détournement d'espèces", 'Vérifier double signature & recalculer arrêté', 'PV arrêté, Brouillard'],
            ['2', "Surveiller le niveau de l'encaisse", 'Respect du plafond autorisé (1M FCFA)', 'Vol ou perte non assurée', 'Analyser soldes fin de journée & justifications', 'Procédure, Journal caisse'],
            ['3', 'Effectuer les remises en banque', 'Délai J+1 et conformité bordereaux', 'Retard disponibilité fonds', 'Suivre recettes jusqu’aux relevés BCEAO', 'Bordereaux, Relevés'],
            ['4', 'Justifier les dépenses de caisse', 'Pièce originale approuvée', 'Dépenses fictives / rejet fiscal', 'Tester échantillon sorties de caisse', 'Factures, Reçus'],
            ['5', 'Assurer sécurité physique des fonds', 'Coffre fermé & accès habilités', 'Vol interne / externe', 'Inspection coffre & liste habilitations', 'Liste habilitations'],
          ],
        },
      ],
    })
  );

  // 9 tables complètes Feuille de couverture AA200 (table 0 à table 8)
  entries.push(
    buildUnifiedStepBlockEntry({
      relDir: dirEaudit,
      baseName: 'etape_feuille_couverture_aa200_9_tables',
      softwareLabel: 'E-audit Pro',
      stepTitle: 'Feuille de couverture AA200 · Phase de terrain-test',
      subtitle: 'Phase de réalisation · Normes CRIPP 13.6 & 14.1 · AA200-Caisse & Banque 2026',
      formatTag: 'Type 2 · 9 tables complètes',
      tables: [
        {
          title: 'table 0 - Signature worksheet',
          headers: ['Rubrique', 'Description'],
          rows: [
            ['Client', 'Banque Atlantique UMOA'],
            ['Exercice', '2026'],
            ['Preparer', 'OHA (Auditeur Senior)'],
            ['Reviewer', 'M. SEK (Directeur Audit Interne)'],
          ],
        },
        {
          title: 'table 1 · Identification du test',
          headers: ['Rubrique', 'Description'],
          rows: [
            ['Etape de mission', 'Phase de terrain-test (Feuille de couverture)'],
            ['Test', 'AA200'],
            ['Reference', 'AA200-Caisse & Banque 2026'],
            ['Nature de test', 'Rapprochement & Inventaire physique'],
          ],
        },
        {
          title: 'table 2 · Objectifs du test',
          headers: ['OBJECTIFS'],
          rows: [["S'assurer de la réalité physique des fonds en caisse (compte 571), du respect du plafond d'encaisse UMOA et de l'exactitude des états de rapprochement bancaire BCEAO/Correspondants (compte 521)."]],
        },
        {
          title: 'table 3 · Travaux à effectuer',
          headers: ['no', 'travaux a effectuer'],
          rows: [
            ['1', "Sélectionner un échantillon de 5 PV d'inventaire inopiné de caisse (Siège, Treichville, Bouaké, Vridi, Korhogo)."],
            ['2', 'Rapprocher le Solde Physique inventorié avec le Solde Théorique issu du brouillard Core Banking.'],
            ['3', "Recalculer l'écart et contrôler les signatures conjointes (caissier + superviseur)."],
            ['4', 'Contrôler le respect du délai de remise en banque (J+1) au-delà du plafond.'],
          ],
        },
        {
          title: 'table 4 · Résultats des tests',
          headers: ['Résultats des tests'],
          rows: [["Sur 5 PV contrôlés (8 450 000 FCFA) : 3 caisses conformes ; 1 écart défavorable non justifié de -75 000 FCFA à Treichville sans double visa ; 1 dépassement de plafond de 1 850 000 FCFA à Bouaké. FRAP-TRES-001 émise."]],
        },
        {
          title: 'table 5 · Grille de tests détaillée (15 colonnes)',
          headers: ['N°', 'Date', 'Réf. PV', 'Caissier / Agence', 'Théorique', 'Physique', 'Ecart', 'Conclusion'],
          rows: [
            ['1', '15/01/2026', 'PV-INV-001', 'Jean KOUASSI (Siège)', '1 200 000', '1 200 000', '0', 'Satisfaisant'],
            ['2', '12/02/2026', 'PV-INV-014', 'Aminata DIALLO (Vridi)', '950 000', '950 000', '0', 'Satisfaisant'],
            ['3', '03/03/2026', 'PV-INV-028', 'Moussa DIOP (Bouaké)', '2 850 000', '2 850 000', '0', 'Non-satisfaisant'],
            ['4', '19/03/2026', 'PV-INV-042', 'Sophie NGUEMA (Treichville)', '2 650 000', '2 575 000', '-75 000', 'Non-satisfaisant'],
            ['5', '31/03/2026', 'PV-INV-059', 'Ibrahim TRAORÉ (Korhogo)', '800 000', '800 000', '0', 'Satisfaisant'],
          ],
        },
        {
          title: 'table 6 - Cross references documentaire',
          headers: ['no', 'Cross references', 'Document', 'Client', 'Exercice'],
          rows: [
            ['1', '[T01]', 'Brouillard de caisse Core Banking — Compte 571', 'Banque Atlantique UMOA', '2026'],
            ['2', '[T02]', "Procès-verbaux d'inventaire physique inopiné", 'Banque Atlantique UMOA', '2026'],
            ['3', '[T03]', 'États de rapprochement bancaire BCEAO', 'Banque Atlantique UMOA', '2026'],
          ],
        },
        {
          title: 'table 7 - Legendes',
          headers: ['Légende', 'Symboles'],
          rows: [
            ['Contrôle positif (sans anomalie)', '+'],
            ['Contrôle négatif (anomalie relevée)', '-'],
            ['Non applicable', 'x / N/A'],
          ],
        },
        {
          title: 'table 8 - Revue manager',
          headers: ['no', 'Superviseur', 'Preparer'],
          rows: [
            ['1', 'Confirmer mise en débet du manquant de 75 000 FCFA à Treichville.', 'Constat formalisé dans FRAP-TRES-001 et transmis DRH / DAF.'],
            ['2', 'Vérifier écritures régularisation compte 571 avant arrêté semestriel.', 'Écriture intégrée dans REC-CPT-001.'],
          ],
        },
      ],
    })
  );

  // FRAP 6 tables
  entries.push(
    buildUnifiedStepBlockEntry({
      relDir: dirEaudit,
      baseName: 'etape_frap_5c_6_tables',
      softwareLabel: 'E-audit Pro',
      stepTitle: 'LA FRAP · Feuille de Révélation et d’Analyse de Problème',
      subtitle: 'Phase de conclusion · Norme 14.3 Évaluation des constats · Frap-TRES-2026-001',
      formatTag: 'Type 3 · 6 tables complètes',
      tables: [
        {
          title: 'table 1 · Identification FRAP',
          headers: ['Rubrique', 'Description'],
          rows: [
            ['Etape de mission', 'Frap'],
            ['Norme', '14.3 Évaluation des constats'],
            ['Méthode', 'Méthode des constats d’audit par les risques critiques'],
            ['Reference', 'Frap-TRES-2026-001'],
          ],
        },
        {
          title: 'table 2 · Intitulé du problème',
          headers: ['Rubrique', 'Description'],
          rows: [['Intitule', "Écart de caisse injustifié de 75 000 FCFA et absence de visa contradictoire lors des arrêtés d'agence"]],
        },
        {
          title: 'table 3 · Observation / Référentiel',
          headers: ['Rubrique', 'Description'],
          rows: [['Observation', 'La procédure impose un arrêté quotidien double signature (caissier + superviseur) et un versement sous 24h de tout excédent > 1 000 000 FCFA.']],
        },
        {
          title: 'table 4 · Constats factuels',
          headers: ['Rubrique', 'Description'],
          rows: [['Constat', 'Manquant physique de 75 000 FCFA à Treichville (PV-INV-2026-042) ; absence de contre-signature sur 12 journées ; plafond dépassé à 2 850 000 FCFA à Bouaké.']],
        },
        {
          title: 'table 5 · Risques & Impacts',
          headers: ['Rubrique', 'Description'],
          rows: [['Risque', 'Risque élevé de détournement par cavalerie, sinistre non assuré et non-fiabilité du solde 571 UMOA.']],
        },
        {
          title: 'table 6 · Recommandations',
          headers: ['Rubrique', 'Description'],
          rows: [['Recommendation', 'Mise en débet 75 000 FCFA ; blocage applicatif à 18h30 sans visa superviseur ; remise J+1 dès 80% du plafond.']],
        },
      ],
    })
  );

  // Préparation QCI + TFFA + Rapport d'orientation
  entries.push(
    buildUnifiedStepBlockEntry({
      relDir: dirEaudit,
      baseName: 'etape_preparation_qci_tffa_orientation',
      softwareLabel: 'E-audit Pro',
      stepTitle: 'Bloc Préparation · Plan d’approche, QCI, TFFA & Orientation',
      subtitle: 'Phase de préparation · Normes CRIPP 13.1 à 13.4 · Consolidation 4 tables',
      formatTag: 'Bloc consolidé · 4 tables',
      tables: [
        {
          title: 'table 1 · Métadonnées Phase de préparation',
          headers: ['Rubrique', 'Description'],
          rows: [
            ['Etape de mission', 'Préparation · QCI, TFFA & Rapport d’orientation'],
            ['Norme', 'CRIPP 13.1 – 13.4'],
            ['Reference', 'PREP-TRES-2026'],
          ],
        },
        {
          title: 'table 2 · Questionnaire de Contrôle Interne (QCI)',
          headers: ['no', 'Question', 'Réponse', 'Risque', 'Test prévu'],
          rows: [
            ['1', 'Les arrêtés de caisse font-ils l’objet d’une double signature ?', 'Partiel (défaut agences)', 'Élevé', 'AA200-Caisse'],
            ['2', 'Le rapprochement BCEAO est-il revu indépendamment ?', 'Oui Siège / Non 2 agences', 'Élevé', 'ERB-2026'],
            ['3', 'Accès coffre-fort en double clé ?', 'À tester à Bouaké', 'Critique', 'Inspection'],
          ],
        },
        {
          title: 'table 3 · Tableau des Forces et Faiblesses Apparentes (TFFA)',
          headers: ['Sous-processus', 'Force apparente', 'Faiblesse apparente', 'Priorité'],
          rows: [
            ['Caisses agences (571)', 'Brouillard Core Banking temps réel', 'Cumul fonctions & plafond dépassé', 'Haute'],
            ['Virements BCEAO (521)', 'Workflow Maker-Checker Siège', 'Suspens > 30 jours non apurés', 'Haute'],
          ],
        },
        {
          title: 'table 4 · Rapport d’orientation',
          headers: ['Axe d’audit', 'Objectif opérationnel', 'Périmètre retenu', 'Charge (h)'],
          rows: [
            ['Axe 1 · Sécurité Caisses', 'Vérifier billetterie et plafonds UMOA', 'Siège + 4 agences régionales', '64 h'],
            ['Axe 2 · Rapprochements', 'Apurer les suspens BCEAO > 30j', 'Comptes 521 & 585', '32 h'],
          ],
        },
      ],
    })
  );

  // Conclusion Synthèse FRAP + Provisoire + Clôture + Final
  entries.push(
    buildUnifiedStepBlockEntry({
      relDir: dirEaudit,
      baseName: 'etape_conclusion_synthese_rapports',
      softwareLabel: 'E-audit Pro',
      stepTitle: 'Bloc Conclusion · Synthèse FRAP, Rapports & Clôture',
      subtitle: 'Phase de conclusion · Normes CRIPP 14.3, 15.1 & 15.2 · 4 tables liées',
      formatTag: 'Bloc consolidé · 4 tables',
      tables: [
        {
          title: 'table 1 · Métadonnées Phase de conclusion',
          headers: ['Rubrique', 'Description'],
          rows: [
            ['Etape de mission', 'Synthèse FRAP & Rapport final'],
            ['Norme', 'CRIPP 15.1 Communication finale'],
            ['Reference', 'CONCL-TRES-2026-01'],
          ],
        },
        {
          title: 'table 2 · Synthèse des FRAP validées',
          headers: ['Réf. FRAP', 'Thème', 'Criticité', 'Validation Direction'],
          rows: [
            ['FRAP-TRES-001', 'Manquant 75 000 FCFA & défaut visa Treichville', 'Critique', 'Validé'],
            ['FRAP-TRES-002', 'Dépassement plafond coffre Bouaké (2,85M)', 'Élevé', 'Validé'],
          ],
        },
        {
          title: 'table 3 · Suivi Rapport Provisoire & Réunion de clôture',
          headers: ['Jalon', 'Date', 'Participants', 'Réserves direction'],
          rows: [
            ['Transmission Rapport Provisoire', '02/03/2026', 'DAF, Trésorier, DAI', 'Aucune réserve factuelle'],
            ['Réunion de clôture', '09/03/2026', 'DG, DAF, DAI, SEK', 'Plans d’action datés T2 2026'],
          ],
        },
        {
          title: 'table 4 · Rapport Final & Archivage (14.6)',
          headers: ['Livrable', 'Destinataires', 'Score CI', 'Statut'],
          rows: [
            ['Rapport Final Audit Trésorerie 2026', 'Comité d’Audit & DG', 'Insuffisant (C)', 'Diffusé'],
          ],
        },
      ],
    })
  );

  // 2. E-cartographie/ (2 blocs multi-tables)
  const dirCarto = '04_Composants_Etape_de_Mission_par_Logiciel/E-cartographie';
  entries.push(
    buildUnifiedStepBlockEntry({
      relDir: dirCarto,
      baseName: 'cartographie_6_vues_transverses',
      softwareLabel: 'E-cartographie',
      stepTitle: '6 Cartographies Transverses E-audit',
      subtitle: 'Processus · Procédures · Risques · Contrôles · Recos · Documents',
      formatTag: 'Bloc E-cartographie · 6 tables',
      accent: '#991B1B',
      headBg: '#991B1B',
      topBarBg: '#4C0519',
      tables: [
        { title: 'table 1 · Cartographie des Processus', headers: ['Code', 'Macro-Processus', 'Sous-processus clé', 'Propriétaire'], rows: [['P-TRES', 'Gestion Trésorerie', 'Caisses agences & BCEAO', 'DAF'], ['P-CRED', 'Octroi Crédit', 'Instruction & Garanties', 'Dir. Engagements']] },
        { title: 'table 2 · Cartographie des Procédures', headers: ['Réf.', 'Procédure', 'Version', 'Application'], rows: [['PR-01', 'Manuel Caisses & Coffres', 'V3.2 (2026)', 'Réseau Agences'], ['PR-02', 'Rapprochements BCEAO J+5', 'V2.1 (2025)', 'Trésorerie Siège']] },
        { title: 'table 3 · Cartographie des Risques', headers: ['Ref risque', 'Risque', 'Probabilité', 'Impact', 'Évaluation'], rows: [['Risk-TRES-01', 'Détournement encaisses 571', 'Élevé', 'Critique', 'Critique'], ['Risk-DG-01', 'Non-conformité comités', 'Moyen', 'Élevé', 'Élevé']] },
        { title: 'table 4 · Cartographie des Contrôles', headers: ['Réf. Ctrl', 'Type', 'Dispositif DMR', 'Efficacité'], rows: [['CTR-N1-01', 'Niveau 1', 'Double visa quotidien caissier/chef', 'Partielle'], ['CTR-N2-04', 'Niveau 2', 'Revue mensuelle Conformité', 'Satisfaisante']] },
        { title: 'table 5 · Cartographie des Recommandations', headers: ['Réf. Reco', 'Action corrective', 'Échéance', 'Statut'], rows: [['REC-001', 'Séparation saisie comptable / caisse', '30/04/2026', 'En attente'], ['REC-002', 'Alerte plafond 17h30', '15/05/2026', 'Réalisé']] },
        { title: 'table 6 · Cartographie des Documents & Preuves', headers: ['X-Ref', 'Document probant', 'Format', 'Statut'], rows: [['[T01]', 'Brouillard de caisse Core Banking', 'XLSX', 'Archivé'], ['[T02]', 'PV Inventaires Treichville & Bouaké', 'PDF', 'Verrouillé']] },
      ],
    })
  );

  entries.push(
    buildUnifiedStepBlockEntry({
      relDir: dirCarto,
      baseName: 'cartographie_risques_evaluation_bale',
      softwareLabel: 'E-cartographie',
      stepTitle: 'Évaluation des Risques & Taxonomie Bâle (23 Colonnes)',
      subtitle: 'Identification · Cotation · Risques Brut/Net · Dispositif DMR N1/N2/N3',
      formatTag: 'Bloc Risk 23 col · 4 tables',
      accent: '#991B1B',
      headBg: '#991B1B',
      topBarBg: '#4C0519',
      tables: [
        { title: 'table 1 · Identification & Contexte (Col. 1–7)', headers: ['no', 'Cycle', 'Processus', 'Direction', 'Ref risque', 'Risque'], rows: [['1', 'Gouvernance et Pilotage', 'Conseil et Comités', 'DG', 'Risk-DG-01-2025', 'Non-conformité Circulaire 01-2017/CB/C'], ['2', 'Gouvernance et Pilotage', 'Délégations pouvoirs', 'DG', 'Risk-DG-02-2025', 'Engagements hors plafonds']] },
        { title: 'table 2 · Échelle Cotation Probabilité / Impact (Col. 8–10)', headers: ['Ref risque', 'Probabilité', 'Impact', 'Évaluation risque', 'Plan d’action'], rows: [['Risk-DG-01-2025', 'Moyen', 'Élevé', 'Élevé', 'Nommer administrateurs indépendants'], ['Risk-DG-02-2025', 'Moyen', 'Élevé', 'Élevé', 'Intégrer pouvoirs dans Core Banking']] },
        { title: 'table 3 · Dispositif de Maîtrise DMR N1 / N2 / N3 (Col. 11–18)', headers: ['Ref risque', 'Contrôle Niveau 1', 'Contrôle Niveau 2', 'Contrôle Niveau 3'], rows: [['Risk-DG-01-2025', 'Vérif trimestrielle PV par SG', 'Revue Conformité annuelle', 'Audit périodique gouvernance'], ['Risk-DG-02-2025', 'Double validation seuil', 'Contrôle semestriel SI', 'Audit échantillon contrats']] },
        { title: 'table 4 · Classification Bâle (Col. 19–23)', headers: ['Ref risque', 'Famille Bâle', 'Ligne de métier', 'Catégorie Bâle', 'Nature du risque'], rows: [['Risk-DG-01-2025', 'Risque Stratégique', 'Transverse', 'Gouvernance et pilotage', 'Risque de gouvernance'], ['Risk-DG-02-2025', 'Risque Opérationnel', 'Transverse', 'Exécution & processus', 'Risque juridique']] },
      ],
    })
  );

  // 3. E-controle/ (2 blocs multi-tables)
  const dirControle = '04_Composants_Etape_de_Mission_par_Logiciel/E-controle';
  entries.push(
    buildUnifiedStepBlockEntry({
      relDir: dirControle,
      baseName: 'controle_interne_sod_matrice',
      softwareLabel: 'E-contrôle',
      stepTitle: 'Contrôle Interne & Matrice SoD (Séparation des Tâches)',
      subtitle: 'Référentiel CI · Conflits Core Banking · Contrôles N1/N2/N3 · Plan de test',
      formatTag: 'Bloc E-contrôle · 4 tables',
      accent: '#1B663E',
      headBg: '#1B663E',
      topBarBg: '#153B24',
      tables: [
        { title: 'table 1 · Métadonnées Contrôle Interne', headers: ['Rubrique', 'Description'], rows: [['Dispositif', 'Matrice Séparation des Tâches (SoD) Trésorerie'], ['Référentiel', 'COSO 2013 & Règlement COBAC/UMOA'], ['Responsable', 'Direction Contrôle Permanent']] },
        { title: 'table 2 · Matrice des Conflits SoD (Maker / Checker)', headers: ['Profil SI', 'Saisie Caisse', 'Comptabilisation', 'Validation BCEAO', 'Verdict SoD'], rows: [['Caissier Agence', 'Autorisé', 'Conflit détecté', 'Bloqué', 'Non-satisfaisant'], ['Superviseur', 'Lecture seule', 'Autorisé', 'Autorisé', 'Satisfaisant']] },
        { title: 'table 3 · Contrôles clés N1 / N2 / N3', headers: ['Code', 'Niveau', 'Description du contrôle', 'Fréquence'], rows: [['CTR-101', 'Niveau 1', 'Double visa arrêté caisse quotidien', 'Quotidienne'], ['CTR-204', 'Niveau 2', 'Extraction droits Core Banking vs RH', 'Mensuelle'], ['CTR-301', 'Niveau 3', 'Audit inopiné & revue matrice SoD', 'Annuelle']] },
        { title: 'table 4 · Plan de test de permanence', headers: ['Test', 'Échantillon', 'Anomalies', 'Conclusion'], rows: [['TST-SOD-01', '45 utilisateurs agences', '2 cumuls relevés', 'Action immédiate']] },
      ],
    })
  );

  entries.push(
    buildUnifiedStepBlockEntry({
      relDir: dirControle,
      baseName: 'controle_permanent_conformite',
      softwareLabel: 'E-contrôle',
      stepTitle: 'Contrôle Permanent & Conformité Réglementaire UMOA',
      subtitle: 'Exigences BCEAO · Diligences KYC / LAB-FT · Tests de permanence mensuels',
      formatTag: 'Bloc Conformité · 3 tables',
      accent: '#1B663E',
      headBg: '#1B663E',
      topBarBg: '#153B24',
      tables: [
        { title: 'table 1 · Veille & Exigences BCEAO / UMOA', headers: ['Texte réglementaire', 'Obligation clé', 'Échéance', 'Pilote'], rows: [['Circulaire 01-2017/CB/C', 'Gouvernance & comités spécialisés', 'Trimestrielle', 'Secrétaire Général'], ['Loi Uniforme LAB-FT', 'Déclaration soupçon CENTIF & KYC', 'Continue', 'Resp. Conformité']] },
        { title: 'table 2 · Contrôles KYC & Dossiers Clients', headers: ['Segment', 'Dossiers testés', 'Conformes', 'Taux conformité'], rows: [['Entreprises & PME', '60 dossiers', '57 conformes', '95,0 %'], ['Personnes Politiquement Exposées', '25 dossiers', '25 conformes', '100,0 %']] },
        { title: 'table 3 · Synthèse Tests de Permanence T1 2026', headers: ['Mois', 'Contrôles planifiés', 'Exécutés', 'Taux réalisation'], rows: [['Janvier 2026', '42', '42', '100 %'], ['Février 2026', '42', '40', '95,2 %'], ['Mars 2026', '44', '44', '100 %']] },
      ],
    })
  );

  // 4. E-CIA_EXAM/ (séparé en Zone_de_cours/ et Zones_de_QCM/)
  entries.push(
    buildUnifiedStepBlockEntry({
      relDir: '04_Composants_Etape_de_Mission_par_Logiciel/E-CIA_EXAM/Zone_de_cours',
      baseName: 'cia_part2_et_part3_zone_cours',
      softwareLabel: 'E-CIA EXAM · Zone de cours',
      stepTitle: 'Zone de Cours CIA · Part 2 & Part 3 (Fiches & Normes CRIPP)',
      subtitle: 'Syllabus IIA 2026 · Fiches théoriques, tableaux comparatifs & cas pratiques',
      formatTag: 'Zone de cours · 4 tables',
      accent: '#6D28D9',
      headBg: '#6D28D9',
      topBarBg: '#3B125E',
      tables: [
        { title: 'table 1 · Métadonnées Unité d’étude CIA', headers: ['Rubrique', 'Description'], rows: [['Module', 'CIA Part 2 — Pratique de l’audit interne & Part 3'], ['Référentiel', 'Normes mondiales d’audit interne (CRIPP 2024/2026)'], ['Durée estimée', '6 heures · 4 fiches structurées']] },
        { title: 'table 2 · Fiche de synthèse — Les 5 Domaines CRIPP', headers: ['Domaine', 'Objet principal', 'Principes clés', 'Poids examen'], rows: [['Domaine I–II', 'Objectif, Éthique & Professionnalisme', 'Intégrité, Objectivité, Confidentialité', '20 %'], ['Domaine III', 'Gouvernance de l’audit interne', 'Charte, Indépendance, QAIP', '25 %'], ['Domaine IV–V', 'Gestion & Réalisation des missions', 'Planification, Preuves, FRAP, Suivi', '55 %']] },
        { title: 'table 3 · Formules & Ratios clés (CIA Part 3 Finance)', headers: ['Ratio', 'Formule', 'Interprétation audit', 'Seuil alerte'], rows: [['Liquidité générale', 'Actif circulant / Passif circulant', 'Capacité paiement court terme', '< 1,0'], ['Rotation stocks', 'Coût ventes / Stock moyen', 'Risque obsolescence / surstockage', '< 4,0 / an']] },
        { title: 'table 4 · Pièges fréquents Examen CIA', headers: ['Notion', 'Bonne pratique IIA', 'Erreur classique à éviter'], rows: [['Indépendance vs Objectivité', 'Indépendance = rattachement ; Objectivité = état d’esprit', 'Confondre les deux concepts'], ['Acceptation du risque', 'Seul le Management / Conseil décide d’accepter un risque', 'L’auditeur interne ne décide jamais d’accepter']] },
      ],
    })
  );

  entries.push(
    buildUnifiedStepBlockEntry({
      relDir: '04_Composants_Etape_de_Mission_par_Logiciel/E-CIA_EXAM/Zones_de_QCM',
      baseName: 'cia_banque_qcm_interactive',
      softwareLabel: 'E-CIA EXAM · Zones de QCM',
      stepTitle: 'Zones de QCM CIA · Banque d’Entraînement & Corrections',
      subtitle: 'Série chronométrée · Choix A/B/C/D · Justifications CRIPP & Diagnostic score',
      formatTag: 'Zones de QCM · 4 tables',
      accent: '#6D28D9',
      headBg: '#6D28D9',
      topBarBg: '#3B125E',
      tables: [
        { title: 'table 1 · Paramètres Session QCM CIA', headers: ['Rubrique', 'Description'], rows: [['Série', 'QCM-CIA-2026-S04 · Conduite de mission & Risques'], ['Candidat', 'OHA (Préparation Certification IIA)'], ['Objectif score', '≥ 80 % (Seuil de réussite IIA : 600/750)']] },
        { title: 'table 2 · Questions & Propositions A / B / C / D', headers: ['N°', 'Énoncé de la question', 'A', 'B', 'C', 'D'], rows: [['Q01', 'Quelle preuve d’audit offre le plus haut degré de fiabilité ?', 'Entretien verbal', 'Confirmation écrite d’un tiers indépendant', 'Calcul interne audité', 'Note de service interne'], ['Q02', 'Que doit faire le RAI si la Direction accepte un risque jugé inacceptable ?', 'Corriger lui-même', 'Discuter puis escalader au Conseil / Comité d’audit', 'Ignorer le constat', 'Bloquer les paiements']] },
        { title: 'table 3 · Grille de Correction & Justifications CRIPP', headers: ['N°', 'Bonne réponse', 'Justification normative CRIPP', 'Réf.'], rows: [['Q01', 'B · Confirmation tiers', 'Les preuves externes indépendantes sont plus probantes que les preuves internes.', 'Norme 14.1'], ['Q02', 'B · Escalader Conseil', 'Si le niveau de risque résiduel dépasse la tolérance, le RAI en discute puis informe le Conseil.', 'Norme 11.5']] },
        { title: 'table 4 · Score & Diagnostic de Progression', headers: ['Domaine évalué', 'Bonnes réponses', 'Score (%)', 'Verdict'], rows: [['Preuves & Tests terrain', '18 / 20', '90 %', 'Satisfaisant'], ['Gouvernance & Risques', '16 / 20', '80 %', 'Validé']] },
      ],
    })
  );

  // 5. E-REVISION/ (3 blocs multi-tables dont Feuille de révision 9 tables et Recos comptes 6 tables)
  const dirRev = '04_Composants_Etape_de_Mission_par_Logiciel/E-REVISION';
  entries.push(
    buildUnifiedStepBlockEntry({
      relDir: dirRev,
      baseName: 'revision_feuille_tresorerie_571_9_tables',
      softwareLabel: 'E-REVISION',
      stepTitle: 'Feuille de Révision Trésorerie · Compte 571 (FR-TRES-571)',
      subtitle: 'Révision comptable SYSCOHADA & ISA 330 · 9 tables liées groupées en 1 bloc',
      formatTag: 'Type 2 Révision · 9 tables complètes',
      accent: '#1D4ED8',
      headBg: '#1D4ED8',
      topBarBg: '#0F3A68',
      tables: [
        { title: 'table 0 - Signature worksheet', headers: ['Rubrique', 'Description'], rows: [['Client', 'Banque Atlantique UMOA'], ['Exercice', '2026'], ['Preparer', 'OHA (Réviseur Senior)'], ['Reviewer', 'M. SEK (Associé Signataire)']] },
        { title: 'table 1 · Identification Feuille de révision', headers: ['Rubrique', 'Description'], rows: [['Etape de mission', 'Feuille de révision Trésorerie'], ['Test', 'FR-TRES-571'], ['Reference', 'FR-TRES-571-2026'], ['Nature de test', 'Cadrage Balance / Grand-Livre / PV Caisse']] },
        { title: 'table 2 · Objectifs d’audit des comptes', headers: ['OBJECTIFS'], rows: [['Valider les assertions d’existence, exactitude et séparation des exercices sur les comptes 521 (Banques) et 571 (Caisses) au titre de la clôture SYSCOHADA.']] },
        { title: 'table 3 · Programme de révision', headers: ['no', 'travaux a effectuer'], rows: [['1', 'Rapprocher le solde de la Balance Générale 571 avec les PV d’inventaire physique de clôture.'], ['2', 'Vérifier les états de rapprochement bancaire BCEAO et apurer les suspens anciens.'], ['3', 'Contrôler les pièces justificatives des menues dépenses imputées en 6058.']] },
        { title: 'table 4 · Conclusion de révision', headers: ['Résultats des tests'], rows: [['Cadrage Balance vs PV fait ressortir un écart de 75 000 FCFA et 525 000 FCFA de sorties non justifiées (total 600 000 FCFA). Ajustement REC-CPT-001 proposé.']] },
        { title: 'table 5 · Tableau de cadrage des comptes 571 / 521', headers: ['N°', 'Compte', 'Libellé', 'Solde Comptable', 'Solde Inventaire', 'Ecart', 'Conclusion'], rows: [['1', '571 100', 'Caisse Siège Plateau', '1 200 000', '1 200 000', '0', 'Satisfaisant'], ['2', '571 200', 'Caisse Agence Treichville', '2 650 000', '2 575 000', '-75 000', 'Non-satisfaisant'], ['3', '521 100', 'Banque BCEAO Compte courant', '48 500 000', '48 500 000', '0', 'Satisfaisant']] },
        { title: 'table 6 - Cross references documentaire', headers: ['no', 'Cross references', 'Document', 'Client'], rows: [['1', '[BG-571]', 'Balance Générale & Grand-Livre 571', 'Banque Atlantique UMOA'], ['2', '[PV-CLOT]', 'PV Inventaire physique caisse', 'Banque Atlantique UMOA']] },
        { title: 'table 7 - Legendes', headers: ['Légende', 'Symboles'], rows: [['Pointé avec Balance & Pièce', '✓ / +'], ['Anomalie comptable à régulariser', '- / AJP']] },
        { title: 'table 8 - Revue manager', headers: ['no', 'Superviseur', 'Preparer'], rows: [['1', 'Valider écriture d’ajustement 600 000 FCFA dans le sommaire des anomalies.', 'Écriture reportée dans REC-CPT-001 (6 tables).']] },
      ],
    })
  );

  entries.push(
    buildUnifiedStepBlockEntry({
      relDir: dirRev,
      baseName: 'revision_syscohada_recos_comptes_6_tables',
      softwareLabel: 'E-REVISION',
      stepTitle: 'Recos Contrôle des Comptes & Écritures SYSCOHADA',
      subtitle: 'Norme ISA 330 / PCB UMOA · Recos revision-TRES-2026-001 · 6 tables groupées',
      formatTag: 'Type 3 Révision · 6 tables complètes',
      accent: '#1D4ED8',
      headBg: '#1D4ED8',
      topBarBg: '#0F3A68',
      tables: [
        { title: 'table 1 · Identification', headers: ['Rubrique', 'Description'], rows: [['Etape de mission', 'Recommendations comptables'], ['Norme', 'Norme ISA 330 / PCB UMOA'], ['Méthode', 'Méthode des régularisations des comptes par les assertions'], ['Reference', 'Recos revision-TRES-2026-001']] },
        { title: 'table 2 · Intitulé', headers: ['Rubrique', 'Description'], rows: [['Intitule', 'Dépenses de caisse et écart d’inventaire non appuyés par des pièces probantes (Compte 571)']] },
        { title: 'table 3 · Description', headers: ['Rubrique', 'Description'], rows: [['Description', 'Rapprochement de chaque décaissement du journal de caisse avec sa pièce originale et les PV d’inventaire physique.']] },
        { title: 'table 4 · Observation', headers: ['Rubrique', 'Description'], rows: [['Observation', 'Écart défavorable de 75 000 FCFA à Treichville et 525 000 FCFA de sorties sans pièces (total 600 000 FCFA).']] },
        { title: 'table 5 · Ajustement / Reclassement', headers: ['Rubrique', 'Description'], rows: [['Ajustement/Reclassement', 'Extourne des dépenses non justifiées et constatation d’une créance sur le caissier défaillant (75 000 FCFA).']] },
        { title: 'table 6 · Régularisation comptable SYSCOHADA', headers: ['Rubrique', 'Description'], rows: [['Regularisation comptable', 'Débit 571 000 (525 000 FCFA) + Débit 471 100 Mise en débet (75 000 FCFA) / Crédit 605 800 (600 000 FCFA).']] },
      ],
    })
  );

  entries.push(
    buildUnifiedStepBlockEntry({
      relDir: dirRev,
      baseName: 'revision_cac_cycles_circularisations',
      softwareLabel: 'E-REVISION',
      stepTitle: 'Dossier CAC · Seuil de Signification, Circularisations & Revue Analytique',
      subtitle: 'Commissariat aux Comptes SYSCOHADA · Normes ISA 320, 505 & 520 · 4 tables',
      formatTag: 'Bloc CAC · 4 tables',
      accent: '#1D4ED8',
      headBg: '#1D4ED8',
      topBarBg: '#0F3A68',
      tables: [
        { title: 'table 1 · Identification Dossier CAC', headers: ['Rubrique', 'Description'], rows: [['Mandat', 'Commissariat aux Comptes Exercice 2026'], ['Référentiel', 'SYSCOHADA Révisé & Normes ISA'], ['Signataire', 'Cabinet Associé CAC']] },
        { title: 'table 2 · Calcul du Seuil de Signification (ISA 320)', headers: ['Agrégat financier', 'Montant (FCFA)', 'Taux retenu', 'Seuil calculé'], rows: [['Résultat Net Comptable', '1 850 000 000', '5,0 %', '92 500 000'], ['Seuil de Planification (75%)', '92 500 000', '75,0 %', '69 375 000'], ['Seuil Remontée Anomalies (5%)', '92 500 000', '5,0 %', '4 625 000']] },
        { title: 'table 3 · Suivi des Circularisations (ISA 505)', headers: ['Tiers circularisé', 'Envoyées', 'Réponses reçues', 'Écart détecté'], rows: [['Banques & BCEAO', '8', '8 (100 %)', '0 FCFA'], ['Clients Grands Comptes', '25', '21 (84 %)', '1 250 000 FCFA (en cours)']] },
        { title: 'table 4 · Revue Analytique Cycles Clés (ISA 520)', headers: ['Cycle', 'N-1 (FCFA)', 'N (FCFA)', 'Variation (%)'], rows: [['Produit Net Bancaire', '14 200 M', '15 620 M', '+10,0 %'], ['Frais Généraux', '6 850 M', '7 120 M', '+3,9 %']] },
      ],
    })
  );

  // 6. E-audit_plan/ (2 blocs multi-tables)
  const dirPlan = '04_Composants_Etape_de_Mission_par_Logiciel/E-audit_plan';
  entries.push(
    buildUnifiedStepBlockEntry({
      relDir: dirPlan,
      baseName: 'plan_annuel_10_colonnes_08h',
      softwareLabel: 'E-audit Plan',
      stepTitle: 'Plan Annuel d’Audit 2026 · Tableau 10 Colonnes & Base 08h/j',
      subtitle: '12 Missions Industrielles · Budget 08h/jour · Indicateurs de charge',
      formatTag: 'Bloc Plan Annuel · 3 tables',
      accent: '#0F766E',
      headBg: '#0F766E',
      topBarBg: '#134E4A',
      tables: [
        { title: 'table 1 · Synthèse KPI Plan Annuel 2026', headers: ['Indicateur', 'Valeur', 'Commentaire'], rows: [['Nombre de missions', '12 missions', 'Couverture 100 % des cycles critiques'], ['Capacité budgétaire', '2 480 heures', '310 jours-homme (Base 08h/jour)'], ['Avancement global', '42,5 %', '4 missions en cours · 2 clôturées']] },
        { title: 'table 2 · Plan Annuel d’Audit (10 colonnes)', headers: ['N°', 'Mission', 'Entité', 'Chef', 'Début', 'Fin', 'Budget (h)', 'Statut'], rows: [['M01', 'Maintenance Préventive & GMAO', 'Usine Nord', 'SEK', '05/01/2026', '27/02/2026', '320 h', 'Réalisé'], ['M05', 'Achats Industriels & Sous-Traitance', 'Siège', 'TAK', '02/03/2026', '24/04/2026', '280 h', 'En cours'], ['M06', 'Cybersécurité OT / SCADA', 'DSI / Usine', 'JFK', '04/05/2026', '26/06/2026', '240 h', 'Planifié'], ['M09', 'Trésorerie & Paiements', 'Finance', 'OHA', '06/07/2026', '28/08/2026', '200 h', 'Validé']] },
        { title: 'table 3 · Allocation Ressources par Auditeur (Base 08h/j)', headers: ['Auditeur', 'Rôle', 'Heures affectées', 'Jours (08h/j)', 'Taux charge'], rows: [['SEK', 'Chef de mission', '680 h', '85 j', '88 %'], ['OHA', 'Auditeur Senior', '640 h', '80 j', '83 %'], ['JFK', 'Auditeur SI / OT', '600 h', '75 j', '78 %'], ['TAK', 'Auditeur Confirmé', '560 h', '70 j', '73 %']] },
      ],
    })
  );

  entries.push(
    buildUnifiedStepBlockEntry({
      relDir: dirPlan,
      baseName: 'plan_annuel_17_etapes_gantt_2_niveaux',
      softwareLabel: 'E-audit Plan',
      stepTitle: 'Planification 17 Étapes CRIPP & Gantt 2 Niveaux',
      subtitle: 'Gantt Plan Annuel + Gantt par Mission (Phase / Étape / Auditeur) + Écarts auto',
      formatTag: 'Bloc Gantt 2 niveaux · 3 tables',
      accent: '#0F766E',
      headBg: '#0F766E',
      topBarBg: '#134E4A',
      tables: [
        { title: 'table 1 · Métadonnées Gantt Mission M01', headers: ['Rubrique', 'Description'], rows: [['Mission', 'M01 · Maintenance Préventive & GMAO'], ['Normes CRIPP', '17 étapes structurées sur 3 phases'], ['Calcul charge', 'Automatique en jours ouvrés × 08h/j']] },
        { title: 'table 2 · Référentiel des 17 Étapes CRIPP (Extrait structuré)', headers: ['N°', 'Phase', 'Étape CRIPP', 'Norme', 'Heures'], rows: [['01–05', 'Phase de préparation', 'Planification, Lettre mission, Rencontre, CR, Ouverture', 'CRIPP 13.1', '56 h'], ['06–11', 'Phase de préparation', 'Collecte, Plan d’approche, QCI, TFFA, Orientation, Programme', 'CRIPP 13.2–13.6', '104 h'], ['12', 'Phase de réalisation', 'Phase de terrain-test (Feuille de couverture)', 'CRIPP 14.1', '96 h'], ['13–17', 'Phase de conclusion', 'FRAP 5C, Synthèse FRAP, Provisoire, Clôture, Final', 'CRIPP 14.3–15.1', '64 h']] },
        { title: 'table 3 · Gantt 2 Niveaux & Suivi des Écarts', headers: ['Niveau Gantt', 'Période prévue', 'Réalisé', 'Écart (j)', 'Statut'], rows: [['Niveau 1 · Annuel (M01 à M12)', 'Janv–Déc 2026', 'T1–T2 2026', '0 j', 'Conforme'], ['Niveau 2 · Mission M05 Prépa', '02/03–20/03', '02/03–23/03', '+1 j', 'Sous contrôle'], ['Niveau 2 · Mission M05 Terrain', '23/03–15/04', 'En cours', '0 j', 'En cours']] },
      ],
    })
  );

  return entries;
}
