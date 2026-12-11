import { ProductDemoEntry } from '../types/productDemo';

export const PRODUCT_DEMO_BUCKET_LABELS: Record<
  ProductDemoEntry['bucket'],
  string
> = {
  pages: 'Pages, Composants & Boutons',
  special: 'Composants Spéciaux',
  workflows: 'Catégories & Workflows (12)',
  'mission-steps': 'Étapes de Mission (Tables 2–9)',
};

export const PRODUCT_DEMO_KIND_LABELS: Record<
  ProductDemoEntry['kind'],
  string
> = {
  page: 'Page',
  component: 'Composant',
  subcomponent: 'Sous-composant',
  button: 'Bouton',
  special: 'Spécial',
  'workflow-category': 'Catégorie',
  workflow: 'Workflow',
  'mission-step-group': 'Étape (2–9 tables)',
};

export const PRODUCT_DEMO_CATALOG: ProductDemoEntry[] = [
  // =========================================================================
  // 1. HIÉRARCHIE PAGES -> COMPOSANTS -> SOUS-COMPOSANTS -> BOUTONS
  // =========================================================================
  {
    id: 'page-workspace',
    title: 'Espace Mission (Chat & Workflows)',
    kind: 'page',
    bucket: 'pages',
    requiredTab: 'workspace',
    requiresRightMenu: false,
    nom: 'Espace Mission · EauditChatWorkspace',
    description:
      'Page principale de conduite des missions d’audit interne, CAC et contrôle permanent : historique de sessions à gauche, fil conversationnel et tables au centre, visionneuse documentaire latérale à droite.',
    pourquoi:
      'Centraliser dans un seul écran la rédaction assistée, l’exécution des workflows documentaires et la consultation immédiate des feuilles de travail.',
    fonctionnement:
      'Sélectionnez ou créez une mission dans la barre latérale, joignez des documents ou collections depuis le Menu coulissant, puis ouvrez leurs tables ou rapports Word A4 en vue scindée.',
    composantsEnCorrelation: [
      'Barre supérieure TopBar',
      'Barre latérale E-audit',
      'Zone de saisie E-audit',
      'Menu coulissant Workflows',
      'Visionneuse latérale SQLite & Word A4',
    ],
    boutonsActionsCles: [
      'Nouvelle mission',
      'Standard n8n / Multi-Workflow',
      'Menu Démarrer',
      'DOM (tables classées)',
    ],
  },
  {
    id: 'comp-topbar',
    title: 'Barre supérieure (TopBar)',
    kind: 'component',
    bucket: 'pages',
    parentId: 'page-workspace',
    targetSelector: '[data-demo-id="topbar-shell"]',
    requiredTab: 'workspace',
    nom: 'TopBar · Navigation & Thème global',
    description:
      'Bandeau supérieur fixe assurant le retour rapide vers l’Espace Mission, l’accès au sélecteur de thèmes, au tour de démonstration et à l’ouverture du Menu coulissant.',
    pourquoi:
      'Offrir des repères permanents et un changement de thème instantané quel que soit l’onglet applicatif actif.',
    fonctionnement:
      'Applique dynamiquement les jetons CSS de palette (.app-theme-shell, .wf-themed-scope) sur l’ensemble des fenêtres, tableaux et menus contextuels.',
    composantsEnCorrelation: [
      'Bouton Sélecteur de Thèmes',
      'Bouton Démo Produit',
      'Bouton Menu coulissant Workflows',
    ],
  },
  {
    id: 'btn-topbar-themes',
    title: 'Bouton Sélecteur de Thèmes',
    kind: 'button',
    bucket: 'pages',
    parentId: 'comp-topbar',
    targetSelector: '[data-demo-id="btn-topbar-themes"]',
    requiredTab: 'workspace',
    nom: 'Bouton Thèmes dominants (TopBar)',
    description:
      'Menu déroulant affichant les thèmes chromatiques de l’application (Gris clair, Gris foncé, Rouge Bordeaux, Bleu Océan, Vert Forêt, etc.).',
    pourquoi:
      'Adapter instantanément le contraste et l’identité visuelle des tableaux, menus contextuels et fenêtres de partage.',
    fonctionnement:
      'Un clic ouvre la liste des thèmes ; le choix met à jour localStorage et les variables CSS globales sans rechargement.',
    composantsEnCorrelation: [
      'Barre supérieure TopBar',
      'Menu contextuel (sous-menu Thèmes)',
      'Fenêtre collaborative Partager',
    ],
  },
  {
    id: 'btn-topbar-rightmenu',
    title: 'Bouton Menu coulissant Workflows',
    kind: 'button',
    bucket: 'pages',
    parentId: 'comp-topbar',
    targetSelector: '[data-page="dossier"]',
    requiredTab: 'workspace',
    nom: 'Bouton Ouverture Menu coulissant ([data-page="dossier"])',
    description:
      'Déclencheur principal ouvrant ou fermant le tiroir latéral droit contenant l’arborescence TreeView des workflows.',
    pourquoi:
      'Permettre l’accès en un clic à l’ensemble des dossiers d’audit, étapes et documents SQLite depuis n’importe quelle page.',
    fonctionnement:
      'Bascule isRightMenuOpen entre ouvert et fermé et restaure proprement l’écran si le mode Plein écran était actif.',
    composantsEnCorrelation: [
      'Menu coulissant Workflows (RightSlidingMenu)',
      'Espace Mission',
    ],
  },
  {
    id: 'comp-eaudit-sidebar',
    title: 'Barre latérale E-audit (Historique & Modes)',
    kind: 'component',
    bucket: 'pages',
    parentId: 'page-workspace',
    targetSelector: '[data-demo-id="eaudit-sidebar"]',
    requiredTab: 'workspace',
    nom: 'Barre latérale gauche E-audit',
    description:
      'Panneau latéral regroupant le lancement de nouvelle mission, le sélecteur Standard n8n / Multi-Workflow, les thèmes rapides, la recherche et les missions récentes.',
    pourquoi:
      'Naviguer rapidement entre plusieurs missions d’audit en cours tout en conservant le contexte des messages.',
    fonctionnement:
      'Filtrable par mot-clé en temps réel ; peut être replié pour libérer toute la largeur du chat ou de l’éditeur de tables.',
    composantsEnCorrelation: [
      'Bouton Nouvelle mission',
      'Sélecteur Standard n8n / Multi-Workflow',
      'Zone de saisie E-audit',
    ],
  },
  {
    id: 'btn-new-mission',
    title: 'Bouton + Nouvelle mission',
    kind: 'button',
    bucket: 'pages',
    parentId: 'comp-eaudit-sidebar',
    targetSelector: '[data-demo-id="btn-new-mission"]',
    requiredTab: 'workspace',
    nom: 'Bouton Nouvelle mission',
    description:
      'Réinitialise le fil de discussion courant pour démarrer une nouvelle séquence de travail vierge.',
    pourquoi:
      'Éviter de mélanger les pièces et tables de deux missions ou cycles distincts.',
    fonctionnement:
      'Vide les messages actifs et pièces attachées en conservant intactes les données enregistrées dans SQLite et dans l’arborescence.',
    composantsEnCorrelation: [
      'Barre latérale E-audit',
      'Zone de saisie E-audit',
    ],
  },
  {
    id: 'subcomp-engine-mode',
    title: 'Sélecteur Standard n8n / Multi-Workflow',
    kind: 'subcomponent',
    bucket: 'pages',
    parentId: 'comp-eaudit-sidebar',
    targetSelector: '[data-demo-id="engine-mode-tabs"]',
    requiredTab: 'workspace',
    nom: 'Sélecteur de mode d’exécution',
    description:
      'Bascule segmentée permettant de passer du pilotage standard par étape au mode multi-workflow coordonné.',
    pourquoi:
      'Adapter l’interface d’exécution selon qu’on traite une étape isolée ou une chaîne multi-workflows.',
    fonctionnement:
      'Affiche un badge contextuel dans l’en-tête du chat et tague les nouvelles sessions enregistrées.',
    composantsEnCorrelation: [
      'Barre latérale E-audit',
      'Fenêtre principale Chat',
    ],
  },
  {
    id: 'comp-chat-window',
    title: 'Fenêtre principale Chat & Cartes documentaires',
    kind: 'component',
    bucket: 'pages',
    parentId: 'page-workspace',
    targetSelector: '#eaudit-chat-window',
    requiredTab: 'workspace',
    nom: 'Fenêtre Chat & Cartes interactives (#eaudit-chat-window)',
    description:
      'Zone centrale affichant les messages, tableaux d’audit stylisés et cartes cliquables de documents, collections et dossiers.',
    pourquoi:
      'Visualiser instantanément les résultats structurés et ouvrir n’importe quel livrable sur le panneau latéral droit.',
    fonctionnement:
      'Chaque carte jointe ouvre ChatLateralDocViewer et synchronise l’édition des cellules vers la base SQLite v17.',
    composantsEnCorrelation: [
      'Bouton Indexation DOM',
      'Zone de saisie E-audit',
      'Visionneuse latérale MissionStepTableViewer',
    ],
  },
  {
    id: 'btn-dom-classifier',
    title: 'Bouton Indexation DOM (tables classées)',
    kind: 'button',
    bucket: 'pages',
    parentId: 'comp-chat-window',
    targetSelector: '[data-demo-id="btn-dom-classifier"]',
    requiredTab: 'workspace',
    nom: 'Bouton DOM ({totalTablesCount})',
    description:
      'Ouvre le tiroir d’indexation automatique classant toutes les tables HTML rendues dans les messages selon le plan du Dossier de Mission.',
    pourquoi:
      'Retrouver immédiatement une table parmi des dizaines d’échanges et naviguer vers son dossier.',
    fonctionnement:
      'Scanne #eaudit-chat-window, regroupe par rubrique (STRUCTURE_DOSSIER) et affiche le catalogue LeftWorkflowSidebar.',
    composantsEnCorrelation: [
      'Fenêtre principale Chat',
      'Barre latérale Catalogue Natures (LeftWorkflowSidebar)',
      'DossierTreeAccordion',
    ],
  },
  {
    id: 'page-right-sliding-menu',
    title: 'Menu coulissant Workflows (RightSlidingMenu)',
    kind: 'page',
    bucket: 'pages',
    parentId: 'page-workspace',
    requiredTab: 'workspace',
    requiresRightMenu: true,
    nom: 'Page / Tiroir Workflows documentaires',
    description:
      'Espace central de gestion documentaire : 4 racines (Workflow Personnel, Team Workflow, Service Audit & Risques, Base SQLite & Drive) et visionneuses intégrées.',
    pourquoi:
      'Gérer toute la documentation d’audit en mode docked, plein écran ou fenêtre transposable sans quitter la mission.',
    fonctionnement:
      'Combine l’arbre TreeView à droite avec l’éditeur de tables, Word A4, Dashboard Recos, Plan d’audit ou Export états à gauche.',
    composantsEnCorrelation: [
      'En-tête & Recherche TreeView',
      'Arborescence TreeView Multi-Workflows',
      'Menu contextuel unifié',
      'Fenêtre Partager collaborative',
    ],
  },
  {
    id: 'comp-right-menu-header',
    title: 'En-tête, Recherche & Actions globales TreeView',
    kind: 'component',
    bucket: 'pages',
    parentId: 'page-right-sliding-menu',
    targetSelector: '[data-demo-id="right-menu-header"]',
    requiredTab: 'workspace',
    requiresRightMenu: true,
    nom: 'Barre d’en-tête RightSlidingMenu',
    description:
      'Regroupe le titre du tiroir, le sélecteur de mode View (Docked / Plein écran / Transposable / 50-50), la recherche dans les workflows et les actions rapides.',
    pourquoi:
      'Filtrer instantanément des centaines de documents d’audit et redimensionner l’espace de travail selon l’écran.',
    fonctionnement:
      'La recherche en liste déplie automatiquement les branches correspondantes ; les boutons déclenchent Annuler/Rétablir, Déplier/Replier ou API Session.',
    composantsEnCorrelation: [
      'Menu coulissant Workflows',
      'Arborescence TreeView Multi-Workflows',
      'Configuration Session & Clés API',
    ],
  },
  {
    id: 'comp-right-menu-treeview',
    title: 'Arborescence TreeView Multi-Workflows',
    kind: 'component',
    bucket: 'pages',
    parentId: 'page-right-sliding-menu',
    targetSelector: '[data-demo-id="right-menu-treeview"]',
    requiredTab: 'workspace',
    requiresRightMenu: true,
    nom: 'TreeView hiérarchique documentaire',
    description:
      'Arbre multi-niveaux (Racine -> Exercice -> Workflow -> Phase / Cycle -> Section / Collection -> Document / Étape) avec cases à cocher, statuts et badges SQLite.',
    pourquoi:
      'Structurer chaque mission selon les normes IIA / SYSCOHADA et offrir un point d’entrée unique via clic droit.',
    fonctionnement:
      'Supporte la sélection multiple, le glisser-déposer de pièces, le clic droit vers le menu contextuel et le partage collaboratif.',
    composantsEnCorrelation: [
      'Menu contextuel unifié',
      'Visionneuse MissionStepTableViewer',
      'Fenêtre Partager collaborative',
    ],
  },
  {
    id: 'page-analytics-recos',
    title: 'Analytics Recos (Tableau de bord)',
    kind: 'page',
    bucket: 'pages',
    requiredTab: 'suivi-recos-analytics',
    requiresRightMenu: false,
    nom: 'Page Analytics Suivi des Recommandations',
    description:
      'Tableau de bord analytique consolidant les recommandations d’audit : taux de mise en œuvre, recos échues, criticités, directions et relances.',
    pourquoi:
      'Piloter l’apurement des recommandations avec la Direction Générale et le Comité d’Audit en temps réel.',
    fonctionnement:
      'Extrait les métadonnées des workflows Suivi Recos, applique filtres croisés, exporte en Excel/PDF, et permet le partage collaboratif avec les audités.',
    composantsEnCorrelation: [
      'Tableau de bord KPI & Filtres Recos',
      'Menu & Recherche (liste structurée)',
      'Tableau Recos',
      'Fenêtre Partager Suivi Recos',
    ],
  },
  {
    id: 'comp-recos-analytics-shell',
    title: 'Tableau de bord KPI, Widgets & Plein écran Recos',
    kind: 'component',
    bucket: 'pages',
    parentId: 'page-analytics-recos',
    targetSelector: '[data-demo-id="recos-analytics-root"]',
    requiredTab: 'suivi-recos-analytics',
    nom: 'Composant SuiviRecosAnalyticsDashboard',
    description:
      'Conteneur analytique doté de graphiques interactifs, tableaux filtrables, statistiques descriptives, mode plein écran et paramètres d’affichage des widgets.',
    pourquoi:
      'Personnaliser la vue présentée en comité en cochant uniquement les indicateurs pertinents.',
    fonctionnement:
      'Un clic sur un secteur ou une barre filtre l’ensemble des indicateurs ; les paramètres persistent localement.',
    composantsEnCorrelation: [
      'Analytics Recos',
      'États d’avancement & Exports',
    ],
  },
  {
    id: 'page-recos-table',
    title: 'Tableau Recos (Registre complet)',
    kind: 'page',
    bucket: 'pages',
    requiredTab: 'recos',
    requiresRightMenu: false,
    nom: 'Page Registre Tableau Recos',
    description:
      'Vue dédiée au registre des recommandations avec filtres multicritères, statistiques descriptives, paramétrage des blocs et export.',
    pourquoi:
      'Offrir un espace tabulaire épuré dédié au traitement opérationnel ligne par ligne des recommandations.',
    fonctionnement:
      'Synchronisé avec Analytics Recos ; permet de filtrer par statut, risque, direction ou cycle et de passer en plein écran.',
    composantsEnCorrelation: [
      'Registre & Paramètres Widgets Recos',
      'Analytics Recos',
    ],
  },
  {
    id: 'comp-recos-dashboard',
    title: 'Registre & Paramètres Widgets (RecosDashboard)',
    kind: 'component',
    bucket: 'pages',
    parentId: 'page-recos-table',
    targetSelector: '[data-demo-id="recos-dashboard-root"]',
    requiredTab: 'recos',
    nom: 'Composant RecosDashboard',
    description:
      'Tableau interactif des recommandations incluant le mode plein écran et la fenêtre de personnalisation des widgets visibles.',
    pourquoi:
      'Adapter rapidement l’interface entre revue de terrain et présentation synthétique.',
    fonctionnement:
      'Utilise useDashboardFullscreen et useDashboardWidgets pour mémoriser les blocs cochés/décochés.',
    composantsEnCorrelation: [
      'Tableau Recos',
      'Analytics Recos',
    ],
  },
  {
    id: 'page-audit-plan-dashboard',
    title: 'Dashboard, Gantt & Avancement Plan d’audit',
    kind: 'page',
    bucket: 'pages',
    requiredTab: 'audit-plan-dashboard',
    requiresRightMenu: false,
    nom: 'Page Pilotage Plan annuel d’audit',
    description:
      'Suite complète de pilotage du plan annuel : Dashboard KPI, Gantt par mission (Niv. 1), Gantt Plan annuel (Niv. 2), Planification des tâches et Statistiques descriptives.',
    pourquoi:
      'Assurer la traçabilité du plan d’audit annuel basé sur les risques conformément aux normes IIA.',
    fonctionnement:
      'Menu & Recherche unifié en liste pour basculer entre vues, créer/dupliquer des missions, ajuster les dates en cascade et partager des phases.',
    composantsEnCorrelation: [
      'Pilotage, Gantt & Avancement Plan d’audit',
      'Plan d’Audit & Temps (08h/j)',
      'États d’avancement & Exports',
    ],
  },
  {
    id: 'comp-audit-plan-panel',
    title: 'Composant Pilotage Plan d’audit (AuditPlanWorkflowPanel)',
    kind: 'component',
    bucket: 'pages',
    parentId: 'page-audit-plan-dashboard',
    targetSelector: '[data-demo-id="audit-plan-panel-root"]',
    requiredTab: 'audit-plan-dashboard',
    nom: 'Panneau AuditPlanWorkflowPanel',
    description:
      'Interface multifonction regroupant matrice criticité × planning, charge horaire des auditeurs (08h/j), diagrammes de Gantt et configuration des widgets visibles.',
    pourquoi:
      'Détecter les retards, surcharges d’équipe et réallouer les ressources sans quitter le plan annuel.',
    fonctionnement:
      'Chaque mission du plan pointe directement vers son dossier dans le TreeView Workflow via onJumpToNode.',
    composantsEnCorrelation: [
      'Dashboard Plan d’audit',
      'Plan d’Audit & Temps (08h/j)',
      'TreeView Workflow Plan annuel',
    ],
  },
  {
    id: 'page-audit-plan-exec',
    title: 'Plan d’Audit & Temps (08h/j)',
    kind: 'page',
    bucket: 'pages',
    requiredTab: 'audit-plan',
    requiresRightMenu: false,
    nom: 'Page Exécution & Pointage Horaire (AuditPlanExecutionView)',
    description:
      'Vue opérationnelle dédiée aux to-do listes par mission, pointage horaire régime 08h/jour ouvrable, suivi manager CRIPP et évaluation des auditeurs.',
    pourquoi:
      'Suivre le consommé réel vs budget jours-hommes et mesurer la productivité de l’équipe d’audit.',
    fonctionnement:
      'Propose des boutons Pointer Début / Fin sur chaque tâche, calcule les écarts de charge et synchronise l’avancement des missions.',
    composantsEnCorrelation: [
      'Module Pointage & To-Do Auditeurs',
      'Dashboard Plan d’audit',
    ],
  },
  {
    id: 'comp-audit-plan-exec',
    title: 'Module To-Do, Pointage 08h/j & Évaluation Auditeurs',
    kind: 'component',
    bucket: 'pages',
    parentId: 'page-audit-plan-exec',
    targetSelector: '[data-demo-id="audit-plan-exec-root"]',
    requiredTab: 'audit-plan',
    nom: 'Composant AuditPlanExecutionView',
    description:
      'Onglets spécialisés : Plan annuel 12 Missions, Dashboard, To-do & Pointage 08h/j, Gantt, Manager CRIPP et Évaluation & Formation.',
    pourquoi:
      'Relier directement les feuilles de temps quotidiennes au taux d’avancement du plan d’audit annuel.',
    fonctionnement:
      'Enregistre les pointages et statuts directement sur les nœuds WorkflowTreeNode concernés.',
    composantsEnCorrelation: [
      'Plan d’Audit & Temps (08h/j)',
      'Dashboard Plan d’audit',
    ],
  },
  {
    id: 'page-export-etats',
    title: 'États d’avancement & Exports',
    kind: 'page',
    bucket: 'pages',
    requiredTab: 'export-etats',
    requiresRightMenu: false,
    nom: 'Page Générateur d’États & Exports (ExportEtatsPanel)',
    description:
      'Centre d’exportation paramétrable pour produire des livrables Excel (.xlsx), Word (.docx) et PDF (.pdf) pour Suivi Recos, Plan d’audit, Documents et Étapes de mission.',
    pourquoi:
      'Produire des rapports propres, paginés et prêts pour les instances dirigeantes sans retraitement manuel.',
    fonctionnement:
      'Sélectionnez le type d’activité, cochez le périmètre ou les tables souhaitées, prévisualisez et lancez l’export.',
    composantsEnCorrelation: [
      'Générateur Excel/Word/PDF',
      'Analytics Recos',
      'Dashboard Plan d’audit',
    ],
  },
  {
    id: 'comp-export-etats',
    title: 'Générateur multi-formats Excel / Word / PDF',
    kind: 'component',
    bucket: 'pages',
    parentId: 'page-export-etats',
    targetSelector: '[data-demo-id="export-etats-root"]',
    requiredTab: 'export-etats',
    nom: 'Composant ExportEtatsPanel',
    description:
      'Interface unifiée adaptant automatiquement ses options selon qu’on exporte un tableau de bord ou une étape de mission.',
    pourquoi:
      'Garantir la cohérence entre les données affichées à l’écran et les exports bureautiques diffusés.',
    fonctionnement:
      'S’appuie sur etatExportEngine, missionStepExcelExporter et missionStepDocReportExporter.',
    composantsEnCorrelation: [
      'États d’avancement & Exports',
      'Visionneuse MissionStepTableViewer',
    ],
  },
  {
    id: 'page-postgres-drive',
    title: 'PostgreSQL & Drive (SQLite v17 aionui.db)',
    kind: 'page',
    bucket: 'pages',
    requiredTab: 'schema',
    requiresRightMenu: false,
    nom: 'Page Modèle Relationnel SQLite v17 & Projection Drive',
    description:
      'Explorateur technique des tables SQLite locales/serveur (users, conversations, messages, audit_log) et de la projection arborescente Drive.',
    pourquoi:
      'Vérifier la persistance réelle des données d’audit et visualiser la correspondance entre chemins Drive et enregistrements base de données.',
    fonctionnement:
      'Permet de basculer entre la vue SQLite v17 aionui.db et le schéma PostgreSQL cible, avec filtrage des lignes.',
    composantsEnCorrelation: [
      'Explorateur SQLite aionui.db',
      'Visionneuse MissionStepTableViewer',
    ],
  },
  {
    id: 'comp-postgres-drive',
    title: 'Explorateur SQLite v17 & Schéma PostgreSQL',
    kind: 'component',
    bucket: 'pages',
    parentId: 'page-postgres-drive',
    targetSelector: '[data-demo-id="postgres-drive-root"]',
    requiredTab: 'schema',
    nom: 'Composant PostgresDriveSchemaView',
    description:
      'Inspecteur des enregistrements SQLite synchronisés à chaque modification de table, document Word A4 ou message.',
    pourquoi:
      'Offrir une transparence totale sur l’état de persistance et faciliter le débogage ou l’audit SI.',
    fonctionnement:
      'Lit directement l’état aionui.db en mémoire et affiche les compteurs en temps réel.',
    composantsEnCorrelation: [
      'PostgreSQL & Drive',
      'Menu coulissant Workflows',
    ],
  },
  {
    id: 'page-deploy-script',
    title: 'Script Déployable',
    kind: 'page',
    bucket: 'pages',
    requiredTab: 'script',
    requiresRightMenu: false,
    nom: 'Page Script Déployable & Adaptations techniques',
    description:
      'Présentation des adaptations DOM/accessibilité et téléchargement du script déployable autonome.',
    pourquoi:
      'Documenter et exporter les scripts d’intégration front-end validés pour l’environnement cible.',
    fonctionnement:
      'Affiche le tableau comparatif module par module et propose l’export direct du script.',
    composantsEnCorrelation: [
      'Panneau Adaptations & Export Script',
      'Menu coulissant Workflows',
    ],
  },
  {
    id: 'comp-deploy-script',
    title: 'Tableau des adaptations & Export script',
    kind: 'component',
    bucket: 'pages',
    parentId: 'page-deploy-script',
    targetSelector: '[data-demo-id="deploy-script-root"]',
    requiredTab: 'script',
    nom: 'Composant DeployScriptView',
    description:
      'Vue structurée présentant chaque limitation résolue et permettant de télécharger le livrable.',
    pourquoi:
      'Tracer les choix techniques d’intégration DOM et fournir un point de téléchargement direct.',
    fonctionnement:
      'Génère le fichier script prêt à déployer via Blob côté navigateur.',
    composantsEnCorrelation: [
      'Script Déployable',
    ],
  },

  // =========================================================================
  // 2. COMPOSANTS SPÉCIAUX
  // =========================================================================
  {
    id: 'special-context-menu-unified',
    title: 'Menu contextuel (Unifié TreeView & Tables)',
    kind: 'special',
    bucket: 'special',
    targetSelector: '[data-demo-id="right-menu-treeview"]',
    requiredTab: 'workspace',
    requiresRightMenu: true,
    nom: 'Menu contextuel unifié · Clic droit / ⋮',
    description:
      'Menu flottant harmonisé au thème actif regroupant toutes les actions contextuelles sur un dossier, une collection, une étape ou une ligne de tableau.',
    pourquoi:
      'Éviter de multiplier les barres d’outils encombrantes en plaçant chaque action métier exactement sous le clic droit de l’utilisateur.',
    fonctionnement:
      'S’ouvre au clic droit (ou clic sur ⋮), se positionne automatiquement dans les limites de l’écran et adapte ses icônes et barre de défilement à la teinte du thème.',
    composantsEnCorrelation: [
      'Arborescence TreeView Multi-Workflows',
      'Sous-menus contextuels',
      'Workspace Invité Partagé',
    ],
    boutonsActionsCles: [
      'Ouvrir / Afficher',
      'Statut (À faire, En cours, En revue, Validé)',
      'Intégrer au Chat',
      'Partager (lien collaboratif)',
      'Importer / Exporter étape mission',
      'Renommer / Dupliquer / Verrouiller PIN',
    ],
  },
  {
    id: 'special-context-submenus',
    title: 'Menu contextuel (Par sous-menus spécialisés)',
    kind: 'special',
    bucket: 'special',
    parentId: 'special-context-menu-unified',
    targetSelector: '[data-demo-id="right-menu-header"]',
    requiredTab: 'workspace',
    requiresRightMenu: true,
    nom: 'Sous-menus contextuels hiérarchiques',
    description:
      'Regroupe les sous-menus spécialisés : Statut, Collection documentaire, Exporter état, Mode View, Thèmes, Importer/Exporter étape mission (Standard & [Modélisation design]).',
    pourquoi:
      'Garder le menu contextuel principal court, lisible et scannable tout en exposant des dizaines d’opérations avancées.',
    fonctionnement:
      'Chaque entrée munie d’un chevron déplie un sous-menu thématisé héritant de la même teinte de fond et de scrollbar (.wf-context-scroll).',
    composantsEnCorrelation: [
      'Menu contextuel unifié',
      'Sélecteur de Thèmes',
      'Modélisation Design (25 styles)',
    ],
  },
  {
    id: 'special-composer',
    title: 'Zone de saisie E-audit (Composer)',
    kind: 'special',
    bucket: 'special',
    targetSelector: '[data-demo-id="eaudit-composer"]',
    requiredTab: 'workspace',
    nom: 'Composant Zone de saisie inférieure',
    description:
      'Zone de commande conversationnelle recevant le texte d’audit, les puces de documents/collections intégrés, les raccourcis Démarrer, Clés API, Pièces jointes et Envoyer.',
    pourquoi:
      'Combiner saisie libre, contexte documentaire attaché et déclenchement rapide de modèles sans quitter le bas de l’écran.',
    fonctionnement:
      'Appuyer sur Entrée envoie le prompt ; cliquer sur une puce jointe ouvre immédiatement le document ou ses tables dans le panneau latéral droit.',
    composantsEnCorrelation: [
      'Menu Démarrer & Générateurs',
      'Configuration Session & Clés API',
      'Visionneuse latérale ChatLateralDocViewer',
    ],
    boutonsActionsCles: [
      'Démarrer',
      'Clés API',
      'Attacher un document (Paperclip)',
      'Envoyer',
    ],
  },
  {
    id: 'special-start-menu',
    title: 'Menu Démarrer & Catalogue Natures',
    kind: 'special',
    bucket: 'special',
    targetSelector: '[data-demo-id="btn-start-menu"]',
    requiredTab: 'workspace',
    nom: 'Composant Menu Démarrer',
    description:
      'Menu dépliant instantané proposant les générateurs d’étapes de mission prêts à l’emploi et le chargement d’une session démo complète en 3 étapes.',
    pourquoi:
      'Accélérer la prise en main et générer des livrables structurés dès la première seconde d’une mission.',
    fonctionnement:
      'Un clic sur « Démarrer » ouvre la liste des templates (SAMPLE_AUDIT_TEMPLATES) et insère immédiatement leurs tableaux dans le fil de mission.',
    composantsEnCorrelation: [
      'Zone de saisie E-audit',
      'Barre latérale Catalogue Natures (LeftWorkflowSidebar)',
    ],
  },
  {
    id: 'special-login-session',
    title: 'Configuration Session, Utilisateur & Clés API',
    kind: 'special',
    bucket: 'special',
    targetSelector: '[data-demo-id="btn-api-keys"]',
    requiredTab: 'workspace',
    nom: 'Composant Identification Session / Clés API',
    description:
      'Gestion de l’identité auditeur (Client, Email, Signature 3 lettres ex. OHA, Clé API Personnelle & Clé Team Workflow) utilisée dans toute la traçabilité.',
    pourquoi:
      'Identifier de manière fiable l’auteur de chaque validation, annotation, signature et modification collaborative.',
    fonctionnement:
      'Accessible via « Clés API » dans la zone de saisie ou depuis l’en-tête du Menu coulissant Workflows pour initialiser ou basculer la session.',
    composantsEnCorrelation: [
      'Zone de saisie E-audit',
      'Menu coulissant Workflows',
      'Base SQLite v17 (table users)',
    ],
  },

  // =========================================================================
  // 3. COMPOSANTS WORKFLOW (CATÉGORIES & 12 NATURES RÉELLES)
  // =========================================================================
  {
    id: 'wf-cat-racines',
    title: '4 Racines de Workflows (Personnel, Team, Service, SQLite)',
    kind: 'workflow-category',
    bucket: 'workflows',
    targetSelector: '[data-demo-id="right-menu-treeview"]',
    requiredTab: 'workspace',
    requiresRightMenu: true,
    nom: 'Architecture à 4 racines organisationnelles',
    description:
      'Séparation claire entre Workflow Personnel (auditeur), Team Workflow (équipe mission), Workflow Service Audit & Risques (référentiel direction) et projection SQLite/Drive.',
    pourquoi:
      'Garantir l’isolation des brouillons individuels tout en permettant le partage structuré au niveau de l’équipe et du service.',
    fonctionnement:
      'Chaque racine dispose de ses propres exercices chronologiques (2024, 2025, 2026) et règles de partage collaboratif.',
    composantsEnCorrelation: [
      'Arborescence TreeView',
      'Fenêtre Partage Service Audit',
      'Explorateur SQLite v17',
    ],
    categorieEtRole: 'Organisation multi-niveaux · Personnel / Équipe / Direction Audit',
  },
  {
    id: 'wf-perm-audit',
    title: 'Workflow Dossier permanent - Audit',
    kind: 'workflow',
    bucket: 'workflows',
    parentId: 'wf-cat-racines',
    requiresRightMenu: true,
    requiredTab: 'workspace',
    nom: 'Dossier permanent - Audit (100 documents / 12 rubriques)',
    description:
      'Référentiel structurel de l’entité auditée : identification, cadre légal, processus, contrôle interne, cartographie risques, SI, historique et outils.',
    pourquoi:
      'Capitaliser d’un exercice à l’autre la connaissance pérenne des entités et processus sans tout ressaisir à chaque mission.',
    fonctionnement:
      'Organisé en 12 activités thématiques numérotées (01 à 100) avec suivi de complétude et mise à jour continue.',
    composantsEnCorrelation: [
      'Workflow Dossier exercice - Audit',
      'Workflow Risk management',
    ],
    categorieEtRole: 'Audit Interne · Référentiel permanent',
  },
  {
    id: 'wf-ex-audit',
    title: 'Workflow Dossier exercice - Audit',
    kind: 'workflow',
    bucket: 'workflows',
    parentId: 'wf-cat-racines',
    requiresRightMenu: true,
    requiredTab: 'workspace',
    nom: 'Dossier exercice - Audit (Missions & 10 phases)',
    description:
      'Cœur opérationnel des missions d’audit annuel : gestion du dossier, cadrage, prise de connaissance, risques, programme, travaux, FRAP et rapport.',
    pourquoi:
      'Tracer l’ensemble des diligences d’audit terrain de la lettre de mission à la clôture selon le CRIPP.',
    fonctionnement:
      'Structuré en phases (Préparation, Réalisation, Conclusion) hébergeant des étapes multi-tables de Types 1 à 4.',
    composantsEnCorrelation: [
      'Étapes de mission E-audit (Types 1 à 4)',
      'Fenêtre Partager collaborative',
      'Suivi des Recommandations',
    ],
    categorieEtRole: 'Audit Interne · Dossier annuel de mission',
  },
  {
    id: 'wf-suivi-recos',
    title: 'Workflow Suivi recos',
    kind: 'workflow',
    bucket: 'workflows',
    parentId: 'wf-cat-racines',
    requiresRightMenu: true,
    requiredTab: 'workspace',
    nom: 'Workflow Suivi des Recommandations (Sections 6.1–6.10 & Recos)',
    description:
      'Consolide l’ensemble des recommandations issues des missions (ex. 2024 : 56 recos ; 2025 : 90 recos ; 2026 : sections 6.1–6.10).',
    pourquoi:
      'Éviter la perte des plans d’action après la clôture des missions et permettre aux audités de mettre à jour leurs statuts sans compte.',
    fonctionnement:
      'Chaque recommandation alimente automatiquement les pages Analytics Recos, Tableau Recos et le partage collaboratif audité.',
    composantsEnCorrelation: [
      'Analytics Recos',
      'Tableau Recos',
      'Partage collaboratif Suivi Recos',
    ],
    categorieEtRole: 'Suivi post-mission · Audit & Opérationnels',
  },
  {
    id: 'wf-plan-audit',
    title: 'Workflow Plan annuel d’audit',
    kind: 'workflow',
    bucket: 'workflows',
    parentId: 'wf-cat-racines',
    requiresRightMenu: true,
    requiredTab: 'workspace',
    nom: 'Workflow Plan annuel d’audit (Exercice 2026 · 12 Missions)',
    description:
      'Portefeuille annuel des missions planifiées par univers d’audit, criticité, équipe assignée, budget horaire et jalons calendaires.',
    pourquoi:
      'Piloter l’exécution du plan approuvé par le Comité d’Audit du cadrage jusqu’à l’achèvement.',
    fonctionnement:
      'Lié au Dashboard Plan d’audit, aux diagrammes Gantt Niv. 1 & 2 et au pointage horaire 08h/j.',
    composantsEnCorrelation: [
      'Dashboard, Gantt & Avancement Plan d’audit',
      'Plan d’Audit & Temps (08h/j)',
    ],
    categorieEtRole: 'Planification annuelle · Chef de l’Audit Interne',
  },
  {
    id: 'wf-risk-management',
    title: 'Workflow Risk management',
    kind: 'workflow',
    bucket: 'workflows',
    parentId: 'wf-cat-racines',
    requiresRightMenu: true,
    requiredTab: 'workspace',
    nom: 'Workflow Risk Management (Cartographie 9 cycles / 100 risques)',
    description:
      'Cartographie des risques structurée par cycles métiers (Gouvernance, Trésorerie, Achats, Engagements Crédit, SI & Cybersécurité…).',
    pourquoi:
      'Évaluer risques bruts, dispositifs de maîtrise et risques résiduels afin d’orienter le plan annuel par les risques.',
    fonctionnement:
      'Chaque risque inclut échelle probabilité × impact, contrôles associés et possibilité de tri ou transfert.',
    composantsEnCorrelation: [
      'Workflow Plan annuel d’audit',
      'Étapes Risk Management (cycles 1–9)',
    ],
    categorieEtRole: 'Gestion des risques · Cartographie & Surveillance',
  },
  {
    id: 'wf-perm-cac',
    title: 'Workflow Dossier permanent - CAC',
    kind: 'workflow',
    bucket: 'workflows',
    parentId: 'wf-cat-racines',
    requiresRightMenu: true,
    requiredTab: 'workspace',
    nom: 'Dossier permanent - Commissariat aux Comptes (100 docs)',
    description:
      'Documentation permanente légale et juridique pour les missions de Commissariat aux Comptes (statuts OHADA, gouvernance, conventions réglementées).',
    pourquoi:
      'Maintenir la conformité réglementaire ISA / OHADA du dossier permanent d’audit légal.',
    fonctionnement:
      'Classé par thèmes juridiques, fiscaux et comptables avec révision multi-exercices.',
    composantsEnCorrelation: [
      'Workflow Dossier exercice - CAC',
      'Workflow Manuel procédure - CAC',
    ],
    categorieEtRole: 'E-REVISION / CAC · Audit légal permanent',
  },
  {
    id: 'wf-ex-cac',
    title: 'Workflow Dossier exercice - CAC',
    kind: 'workflow',
    bucket: 'workflows',
    parentId: 'wf-cat-racines',
    requiresRightMenu: true,
    requiredTab: 'workspace',
    nom: 'Dossier exercice - CAC (Cycles SYSCOHADA & Circularisations)',
    description:
      'Travaux de certification annuelle : seuils de signification, circularisations externes, revue des cycles SYSCOHADA et rapports généraux/spéciaux.',
    pourquoi:
      'Documenter les assertions d’audit financier et l’opinion du commissaire aux comptes par cycle comptable.',
    fonctionnement:
      'Organisé par exercices annuels (2024, 2025, 2026) avec feuilles de test et synthèses.',
    composantsEnCorrelation: [
      'Workflow Dossier permanent - CAC',
      'Workflow Manuel procédure - CAC',
    ],
    categorieEtRole: 'E-REVISION / CAC · Audit légal annuel',
  },
  {
    id: 'wf-manuel-proc-cac',
    title: 'Workflow Manuel procédure - CAC',
    kind: 'workflow',
    bucket: 'workflows',
    parentId: 'wf-cat-racines',
    requiresRightMenu: true,
    requiredTab: 'workspace',
    nom: 'Manuel procédure - CAC (Tests de substance SYSCOHADA & ISA)',
    description:
      'Guides méthodologiques de tests de substance sur immobilisations, cut-off, provisions BCEAO, paie et confirmations externes.',
    pourquoi:
      'Standardiser la démarche de contrôle des comptes pour toute l’équipe de révision.',
    fonctionnement:
      'Chaque guide fournit les procédures détaillées ouvrables en document ou table de travail.',
    composantsEnCorrelation: [
      'Workflow Dossier exercice - CAC',
      'Workflow Manuel audit - CAC',
    ],
    categorieEtRole: 'E-REVISION / CAC · Guides techniques',
  },
  {
    id: 'wf-manuel-audit',
    title: 'Workflow Manuel audit - CAC',
    kind: 'workflow',
    bucket: 'workflows',
    parentId: 'wf-cat-racines',
    requiresRightMenu: true,
    requiredTab: 'workspace',
    nom: 'Manuel d’audit complet (Chapitres 0 à 24 & Outils IFACI)',
    description:
      'Référentiel normatif exhaustif : cadre, charte, conduite des missions (Ch. 5), assurance qualité QAIP, audit bancaire UMOA et annexes IFACI I à XVI.',
    pourquoi:
      'Offrir aux auditeurs un manuel opérationnel directement adossé aux Normes mondiales d’audit interne (CRIPP).',
    fonctionnement:
      'Structuré par chapitres et sous-sections cliquables intégrables dans le Chat ou exportables.',
    composantsEnCorrelation: [
      'Workflow Service audit interne',
      'Workflow Dossier exercice - Audit',
    ],
    categorieEtRole: 'Référentiel méthodologique · Normes IIA / CRIPP',
  },
  {
    id: 'wf-service-audit',
    title: 'Workflow Service audit interne',
    kind: 'workflow',
    bucket: 'workflows',
    parentId: 'wf-cat-racines',
    requiresRightMenu: true,
    requiredTab: 'workspace',
    nom: 'Workflow Service audit interne (Mandat, Éthique, Stratégie, QAIP)',
    description:
      'Pilotage institutionnel du service d’audit : mandat, éthique, stratégie, ressources, méthodologie et programme d’assurance qualité (100 docs).',
    pourquoi:
      'Centraliser la gouvernance interne de la fonction audit et permettre des partages ciblés entre collègues du service.',
    fonctionnement:
      'Relié à la fenêtre dédiée de partage interne du Service Audit & Risques (ServiceAuditShareModal).',
    composantsEnCorrelation: [
      'Fenêtre Partage Service Audit & Risques',
      'Workflow Manuel audit - CAC',
    ],
    categorieEtRole: 'Gouvernance interne · Direction Audit Interne',
  },
  {
    id: 'wf-examen-cia',
    title: 'Workflow Examen CIA',
    kind: 'workflow',
    bucket: 'workflows',
    parentId: 'wf-cat-racines',
    requiresRightMenu: true,
    requiredTab: 'workspace',
    nom: 'Workflow Préparation Certification CIA (Parties 1, 2 & 3)',
    description:
      'Parcours de révision structuré pour la certification Certified Internal Auditor : fiches synthétiques par domaine et banques de QCM commentées.',
    pourquoi:
      'Accompagner la montée en compétence et la certification professionnelle des auditeurs internes directement dans l’outil.',
    fonctionnement:
      'Regroupe les fiches Part 1 (2025) et Parts 2 & 3 + QCM (2026) ouvrables sous forme de fiches et tableaux interactifs.',
    composantsEnCorrelation: [
      'Étapes Examen CIA (Fiches & QCM)',
      'Workflow Manuel audit - CAC',
    ],
    categorieEtRole: 'Formation & Certification · IIA CIA',
  },
  {
    id: 'wf-doc-mission',
    title: 'Workflow Document mission & Cartographies',
    kind: 'workflow',
    bucket: 'workflows',
    parentId: 'wf-cat-racines',
    requiresRightMenu: true,
    requiredTab: 'workspace',
    nom: 'Document mission & 6 Cartographies transversales',
    description:
      'Arborescence complète des 6 cartographies clés (processus, procédures RACI, risques N/N-K, contrôles, conformité, incidents) et phases de mission.',
    pourquoi:
      'Relier les livrables de mission aux 6 cartographies structurantes de l’entreprise.',
    fonctionnement:
      'Permet l’ajout dynamique de collections, sous-sections, classeurs Excel multi-onglets et rapports Word A4.',
    composantsEnCorrelation: [
      'Étapes de mission E-audit (Types 1 à 4)',
      'Workspace Invité Partagé',
    ],
    categorieEtRole: 'Architecture documentaire · Cartographies & Missions',
  },

  // =========================================================================
  // 4. ÉTAPES DE MISSION PAR LOGICIEL (2 À 9 TABLES GROUPÉES EN UN BLOC)
  // =========================================================================
  {
    id: 'step-group-eaudit-type1',
    title: 'E-audit · Étapes Type 1 (Préparation / Clôture · 2 tables)',
    kind: 'mission-step-group',
    bucket: 'mission-steps',
    requiredTab: 'workspace',
    requiresRightMenu: true,
    nom: 'Étapes de mission Type 1 (2 tables structurées)',
    description:
      'Couvre les étapes de cadrage initial et de clôture (ex. Lettre de mission, Ordre de mission, Réunion d’ouverture, Fiche de clôture et archivage).',
    pourquoi:
      'Formaliser rapidement le mandat, le périmètre et les engagements sans alourdir la saisie.',
    fonctionnement:
      'Ouvre dans MissionStepTableViewer deux tables éditables (Rubrique/Description + Référentiel/Validation) avec bascule instantanée vers le Rapport Word A4 et export Word/Excel.',
    composantsEnCorrelation: [
      'MissionStepTableViewer',
      'Workflow Dossier exercice - Audit',
      'Base SQLite v17',
    ],
    tablesIncluses: [
      'Table 1 · Identification & Cadrage (Rubrique / Description)',
      'Table 2 · Critères, Interlocuteurs & Validation',
    ],
    categorieEtRole: 'Logiciel E-audit Missions · Format Type 1 (2 tables)',
  },
  {
    id: 'step-group-eaudit-type2',
    title: 'E-audit · Étapes Type 2 (Couverture, Programme & Tests · 7–8 tables)',
    kind: 'mission-step-group',
    bucket: 'mission-steps',
    requiredTab: 'workspace',
    requiresRightMenu: true,
    nom: 'Étapes de mission Type 2 (7 à 8 tables intégrées)',
    description:
      'Regroupe les feuilles techniques complètes : Cartographie des risques, QCI, Programme de travail, Feuille de couverture, Échantillonnage et Synthèse de révision.',
    pourquoi:
      'Assurer une piste d’audit complète reliant objectif de contrôle, risque, test réalisé, preuve et conclusion dans une seule étape.',
    fonctionnement:
      'Toutes les 7–8 tables sont regroupées par onglets dans le même écran, modifiables en direct, modulables via [Modélisation design] et synchronisables avec des intervenants externes.',
    composantsEnCorrelation: [
      'MissionStepTableViewer (onglets + Modélisation design)',
      'Fenêtre Partager étape',
      'Export Excel Multi-onglets',
    ],
    tablesIncluses: [
      'Table 1 · Fiche d’identification & Modélisation design',
      'Table 2 · Cartographie des risques & Cotation',
      'Table 3 · Programme de travail & Assertions',
      'Table 4 · Plan de sondage & Échantillon',
      'Table 5 · Résultats des tests & Écarts',
      'Table 6 · Fiabilité des preuves & Tickmarks',
      'Table 7 · Conclusion & Revue superviseur',
      'Table 8 · Journal d’historique / Pièces jointes',
    ],
    categorieEtRole: 'Logiciel E-audit Missions · Format Type 2 (7–8 tables)',
  },
  {
    id: 'step-group-eaudit-type3',
    title: 'E-audit · Étapes Type 3 (FRAP & Recommandations · 6 tables)',
    kind: 'mission-step-group',
    bucket: 'mission-steps',
    requiredTab: 'workspace',
    requiresRightMenu: true,
    nom: 'Étapes FRAP & Recommandations · Format Type 3 (6 tables)',
    description:
      'Structure normée des constats d’audit : Feuille de Révélation et d’Analyse de Problème (FRAP), arbre des causes, impact, recommandation et validation contradictoire.',
    pourquoi:
      'Standardiser la formulation des constats selon la méthode Fait / Cause / Conséquence / Recommandation.',
    fonctionnement:
      'Les 6 tables alimentent directement le projet de rapport d’audit et le workflow Suivi des Recommandations.',
    composantsEnCorrelation: [
      'MissionStepTableViewer',
      'Workflow Suivi recos',
      'Export Rapport Word A4',
    ],
    tablesIncluses: [
      'Table 1 · Identification & Référence FRAP',
      'Table 2 · Faits constatés & Preuves probantes',
      'Table 3 · Analyse des causes racines',
      'Table 4 · Conséquences & Criticité (Impact × Probabilité)',
      'Table 5 · Recommandation & Plan d’action',
      'Table 6 · Réponse audité & Validation contradictoire',
    ],
    categorieEtRole: 'Logiciel E-audit Missions · Format Type 3 (6 tables)',
  },
  {
    id: 'step-group-suivi-recos',
    title: 'Suivi des Recommandations · Étapes & Registre consolidé',
    kind: 'mission-step-group',
    bucket: 'mission-steps',
    requiredTab: 'suivi-recos-analytics',
    nom: 'Étapes Suivi des Recommandations (2–4 tables par fiche reco)',
    description:
      'Fiches de suivi individuel (Sections 6.1–6.10) et registres de 56 à 90 recommandations regroupant statut, délai initial, report, responsable, plan d’action et re-test.',
    pourquoi:
      'Permettre la mise à jour conjointe entre auditeurs et directions auditées tout en conservant la traçabilité des reports de délai.',
    fonctionnement:
      'Les fiches individuelles et le tableau consolidé partagent les mêmes métadonnées ; toute modification invité met à jour SQLite et le TreeView.',
    composantsEnCorrelation: [
      'Analytics Recos',
      'Tableau Recos',
      'Workspace Invité Suivi Recos',
    ],
    tablesIncluses: [
      'Table 1 · Fiche recommandation (Réf, Mission, Criticité)',
      'Table 2 · Plan d’action, Pilote & Échéance',
      'Table 3 · Preuves, Re-test d’audit & Historique reports',
    ],
    categorieEtRole: 'Logiciel Suivi des Recommandations',
  },
  {
    id: 'step-group-plan-audit',
    title: 'Plan annuel d’audit · Fiches Missions & Suivi 08h/j',
    kind: 'mission-step-group',
    bucket: 'mission-steps',
    requiredTab: 'audit-plan-dashboard',
    nom: 'Étapes Plan d’audit annuel (Tables Cadrage, Budget & Gantt)',
    description:
      'Regroupe les tables de planification par mission : périmètre, criticité, affectation auditeurs, budget jours-hommes (08h/j), jalons et suivi d’avancement.',
    pourquoi:
      'Piloter l’équilibre charge/capacité sur les 12 missions de l’exercice et suivre les dérives de planning.',
    fonctionnement:
      'Les fiches missions se synchronisent avec les diagrammes de Gantt Niv. 1/2 et les feuilles de pointage quotidien.',
    composantsEnCorrelation: [
      'Dashboard Plan d’audit',
      'Plan d’Audit & Temps (08h/j)',
    ],
    tablesIncluses: [
      'Table 1 · Identification mission & Univers d’audit',
      'Table 2 · Équipe, Budget heures (08h/j) & Pointage',
      'Table 3 · Jalons Préparation / Réalisation / Conclusion',
    ],
    categorieEtRole: 'Logiciel Plan annuel d’audit',
  },
  {
    id: 'step-group-risk-management',
    title: 'Risk Management · Cartographie Cycles 1–9',
    kind: 'mission-step-group',
    bucket: 'mission-steps',
    requiredTab: 'workspace',
    requiresRightMenu: true,
    nom: 'Étapes Cartographie des Risques (Tables Risques, Contrôles & Résiduels)',
    description:
      'Fiches d’évaluation des 9 cycles bancaires/métiers : identification du risque, cotation brute, évaluation du contrôle interne et calcul du risque résiduel.',
    pourquoi:
      'Objectiver la hiérarchisation des zones à risques pour déclencher les missions d’audit prioritaires.',
    fonctionnement:
      'Chaque cycle comporte ses fiches risques structurées exportables en matrice et triables par criticité ou niveau de maîtrise.',
    composantsEnCorrelation: [
      'Workflow Risk management',
      'Workflow Plan annuel d’audit',
    ],
    tablesIncluses: [
      'Table 1 · Identification Cycle, Processus & Risque brut',
      'Table 2 · Dispositifs de maîtrise & Contrôles clés',
      'Table 3 · Risque résiduel & Plan de traitement',
    ],
    categorieEtRole: 'Logiciel Risk Management',
  },
  {
    id: 'step-group-cac',
    title: 'E-REVISION / CAC · Cycles SYSCOHADA & Tests de substance',
    kind: 'mission-step-group',
    bucket: 'mission-steps',
    requiredTab: 'workspace',
    requiresRightMenu: true,
    nom: 'Étapes Audit Légal CAC (Tables Seuil, Circularisation & Substance)',
    description:
      'Regroupe les feuilles de révision des comptes SYSCOHADA révisé : détermination du seuil de signification, circularisations tiers/banques et tests de substance.',
    pourquoi:
      'Couvrir les assertions comptables (exhaustivité, existence, évaluation, séparation des exercices) avec des preuves traçables.',
    fonctionnement:
      'Utilise les mêmes Visionneuses multi-tables et export Excel/Word avec formats adaptés au Commissariat aux Comptes.',
    composantsEnCorrelation: [
      'Workflow Dossier exercice - CAC',
      'Workflow Manuel procédure - CAC',
    ],
    tablesIncluses: [
      'Table 1 · Fiche cycle SYSCOHADA & Seuil de signification',
      'Table 2 · Revue analytique & Contrôle de cohérence',
      'Table 3 · Tests de substance, Cut-off & Circularisations',
      'Table 4 · Synthèse des ajustements & Conclusion CAC',
    ],
    categorieEtRole: 'Logiciel E-REVISION / CAC',
  },
  {
    id: 'step-group-cia',
    title: 'Examen CIA · Fiches Part 1/2/3 & Banque de QCM',
    kind: 'mission-step-group',
    bucket: 'mission-steps',
    requiredTab: 'workspace',
    requiresRightMenu: true,
    nom: 'Étapes Révision Examen CIA (Fiches Notionnelles & Tables QCM)',
    description:
      'Contient les fiches structurées des 3 parties du programme CIA (Fondamentaux Part 1, Pratique de l’audit Part 2, Connaissances Business/SI/Finance Part 3) et banques de QCM.',
    pourquoi:
      'Offrir un support d’entraînement et de mémorisation actif intégré à la plateforme métier des auditeurs.',
    fonctionnement:
      'Chaque fiche ou banque de QCM s’ouvre sous forme de tableau structuré (Questions, Propositions, Réponse justifiée, Norme IIA liée) modifiable ou exportable.',
    composantsEnCorrelation: [
      'Workflow Examen CIA',
      'Workflow Manuel audit - CAC',
    ],
    tablesIncluses: [
      'Table 1 · Synthèse du domaine CIA & Normes associées',
      'Table 2 · Concepts clés, Formules & Points d’attention examen',
      'Table 3 · Banque de QCM CIA avec corrigé commenté',
    ],
    categorieEtRole: 'Logiciel Préparation Examen CIA',
  },
];
