import { ActiveWorkspaceTab } from './dossier';

export type ProductDemoHierarchyKind =
  | 'page'
  | 'component'
  | 'subcomponent'
  | 'button'
  | 'special'
  | 'workflow-category'
  | 'workflow'
  | 'mission-step-group';

export type ProductDemoGroupBucket =
  | 'pages'
  | 'special'
  | 'workflows'
  | 'mission-steps';

export type ProductDemoDockPosition = 'left' | 'right' | 'top';

export interface ProductDemoEntry {
  id: string;
  title: string;
  kind: ProductDemoHierarchyKind;
  bucket: ProductDemoGroupBucket;
  parentId?: string;
  /** Sélecteur CSS DOM réel à mettre en valeur (ignoré pour le flou si kind === 'page') */
  targetSelector?: string;
  /** Onglet applicatif requis pour afficher cet élément */
  requiredTab?: ActiveWorkspaceTab;
  /** Ouvre le menu coulissant droit si nécessaire */
  requiresRightMenu?: boolean;
  /** Sections d'accordéon obligatoires (minimum 5) */
  nom: string;
  description: string;
  pourquoi: string;
  fonctionnement: string;
  composantsEnCorrelation: string[];
  /** Sections d'accordéon contextuelles additionnelles */
  boutonsActionsCles?: string[];
  tablesIncluses?: string[];
  categorieEtRole?: string;
}
