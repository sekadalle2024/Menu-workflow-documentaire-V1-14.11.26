export type WorkflowThemeId =
  | 'automatique'
  | 'blanc'
  | 'noir'
  | 'bleu'
  | 'vert'
  | 'violet'
  | 'graphite'
  | 'marron'
  | 'bordeaux'
  | 'rouge'
  | 'rose';

export interface WorkflowThemeDefinition {
  id: WorkflowThemeId;
  label: string;
  description: string;
  swatchHex: string;
  swatchBorderHex: string;
  isLight: boolean;
  isDarkSurface: boolean;
  // Dominant page, card & typography surfaces
  appBg: string;
  surfaceBg: string;
  surfaceMutedBg: string;
  surfaceBorder: string;
  cardAccentBorder: string;
  textPrimary: string;
  textSecondary: string;
  // Global TopBar dominant palette
  topBarBg: string;
  topBarText: string;
  topBarBorder: string;
  topBarBtnBg: string;
  topBarBtnText: string;
  topBarBtnBorder: string;
  // Panel & TreeView shell (RightSlidingMenu)
  panelBg: string;
  panelElevatedBg: string;
  panelBorder: string;
  panelText: string;
  panelMutedText: string;
  treeHoverBg: string;
  treeActiveBg: string;
  // Mission step top bar & accents
  stepTopBarBg: string;
  stepTopBarText: string;
  stepTopBarSubText: string;
  stepTopBarBorder: string;
  stepTopBarBtnBg: string;
  stepTopBarBtnHoverBg: string;
  stepTopBarBtnText: string;
  // Table headers & dividers (UI + .doc export)
  tableHeadBg: string;
  tableHeadText: string;
  tableHeadDivider: string;
  tableHeadBtnBg: string;
  tableHeadBtnText: string;
  tableHeadBtnHoverBg: string;
  // Primary buttons, top bar badges & sidebar active accents
  primaryBtnBg: string;
  primaryBtnHoverBg: string;
  primaryBtnText: string;
  primaryBtnBorder: string;
  badgeBg: string;
  badgeText: string;
  sidebarActiveBg: string;
  sidebarActiveBorder: string;
  sidebarActiveText: string;
}

export const WORKFLOW_THEME_STORAGE_KEY = 'eaudit_workflow_theme_v1';

export const WORKFLOW_THEMES: WorkflowThemeDefinition[] = [
  {
    id: 'automatique',
    label: 'Automatique',
    description: 'Ardoise nuit profonde & accent bleu vif',
    swatchHex: '#1D4ED8',
    swatchBorderHex: '#1E3A8A',
    isLight: false,
    isDarkSurface: true,
    appBg: '#111620',
    surfaceBg: '#1A212D',
    surfaceMutedBg: '#151B26',
    surfaceBorder: '#2C3545',
    cardAccentBorder: '#2C3545',
    textPrimary: '#F3F4F6',
    textSecondary: '#9CA3AF',
    topBarBg: '#151A23',
    topBarText: '#F8FAFC',
    topBarBorder: '#1D4ED8',
    topBarBtnBg: 'rgba(255,255,255,0.08)',
    topBarBtnText: '#F1F5F9',
    topBarBtnBorder: '#334155',
    panelBg: '#111620',
    panelElevatedBg: '#0B0F17',
    panelBorder: '#2C3545',
    panelText: '#F3F4F6',
    panelMutedText: '#9CA3AF',
    treeHoverBg: '#1E2736',
    treeActiveBg: '#1E3A8A',
    stepTopBarBg: '#172030',
    stepTopBarText: '#F8FAFC',
    stepTopBarSubText: '#93C5FD',
    stepTopBarBorder: '#2C3545',
    stepTopBarBtnBg: 'rgba(255,255,255,0.12)',
    stepTopBarBtnHoverBg: 'rgba(255,255,255,0.22)',
    stepTopBarBtnText: '#FFFFFF',
    tableHeadBg: '#1E3A8A',
    tableHeadText: '#FFFFFF',
    tableHeadDivider: '#1D4ED8',
    tableHeadBtnBg: 'rgba(255,255,255,0.16)',
    tableHeadBtnText: '#FFFFFF',
    tableHeadBtnHoverBg: 'rgba(255,255,255,0.26)',
    primaryBtnBg: '#1D4ED8',
    primaryBtnHoverBg: '#2563EB',
    primaryBtnText: '#FFFFFF',
    primaryBtnBorder: '#3B82F6',
    badgeBg: '#1E3A8A',
    badgeText: '#DBEAFE',
    sidebarActiveBg: '#1E293B',
    sidebarActiveBorder: '#3B82F6',
    sidebarActiveText: '#93C5FD',
  },
  {
    id: 'blanc',
    label: 'Clair',
    description: 'Thème clair épuré blanc & contraste ardoise',
    swatchHex: '#FFFFFF',
    swatchBorderHex: '#94A3B8',
    isLight: true,
    isDarkSurface: false,
    appBg: '#F3F4F6',
    surfaceBg: '#FFFFFF',
    surfaceMutedBg: '#F8FAFC',
    surfaceBorder: '#E2E8F0',
    cardAccentBorder: '#CBD5E1',
    textPrimary: '#0F172A',
    textSecondary: '#475569',
    topBarBg: '#FFFFFF',
    topBarText: '#0F172A',
    topBarBorder: '#CBD5E1',
    topBarBtnBg: '#F8FAFC',
    topBarBtnText: '#1E293B',
    topBarBtnBorder: '#CBD5E1',
    panelBg: '#FFFFFF',
    panelElevatedBg: '#F8FAFC',
    panelBorder: '#CBD5E1',
    panelText: '#0F172A',
    panelMutedText: '#475569',
    treeHoverBg: '#F1F5F9',
    treeActiveBg: '#E2E8F0',
    stepTopBarBg: '#FFFFFF',
    stepTopBarText: '#0F172A',
    stepTopBarSubText: '#475569',
    stepTopBarBorder: '#CBD5E1',
    stepTopBarBtnBg: '#F1F5F9',
    stepTopBarBtnHoverBg: '#E2E8F0',
    stepTopBarBtnText: '#0F172A',
    tableHeadBg: '#FFFFFF',
    tableHeadText: '#0F172A',
    tableHeadDivider: '#CBD5E1',
    tableHeadBtnBg: '#F1F5F9',
    tableHeadBtnText: '#0F172A',
    tableHeadBtnHoverBg: '#E2E8F0',
    primaryBtnBg: '#0F172A',
    primaryBtnHoverBg: '#1E293B',
    primaryBtnText: '#FFFFFF',
    primaryBtnBorder: '#0F172A',
    badgeBg: '#F1F5F9',
    badgeText: '#0F172A',
    sidebarActiveBg: '#F1F5F9',
    sidebarActiveBorder: '#475569',
    sidebarActiveText: '#0F172A',
  },
  {
    id: 'noir',
    label: 'Sombre',
    description: 'Noir carbone sombre & haute lisibilité',
    swatchHex: '#111827',
    swatchBorderHex: '#374151',
    isLight: false,
    isDarkSurface: true,
    appBg: '#0D1117',
    surfaceBg: '#161B22',
    surfaceMutedBg: '#12171E',
    surfaceBorder: '#2A313D',
    cardAccentBorder: '#2A313D',
    textPrimary: '#F9FAFB',
    textSecondary: '#9CA3AF',
    topBarBg: '#0D1117',
    topBarText: '#F9FAFB',
    topBarBorder: '#1F6FEB',
    topBarBtnBg: 'rgba(255,255,255,0.08)',
    topBarBtnText: '#F3F4F6',
    topBarBtnBorder: '#30363D',
    panelBg: '#09090B',
    panelElevatedBg: '#030712',
    panelBorder: '#27272A',
    panelText: '#F4F4F5',
    panelMutedText: '#A1A1AA',
    treeHoverBg: '#18181B',
    treeActiveBg: '#27272A',
    stepTopBarBg: '#111827',
    stepTopBarText: '#FFFFFF',
    stepTopBarSubText: '#D1D5DB',
    stepTopBarBorder: '#374151',
    stepTopBarBtnBg: 'rgba(255,255,255,0.14)',
    stepTopBarBtnHoverBg: 'rgba(255,255,255,0.24)',
    stepTopBarBtnText: '#FFFFFF',
    tableHeadBg: '#18181B',
    tableHeadText: '#FFFFFF',
    tableHeadDivider: '#3F3F46',
    tableHeadBtnBg: 'rgba(255,255,255,0.16)',
    tableHeadBtnText: '#FFFFFF',
    tableHeadBtnHoverBg: 'rgba(255,255,255,0.26)',
    primaryBtnBg: '#1F6FEB',
    primaryBtnHoverBg: '#1A5BC4',
    primaryBtnText: '#FFFFFF',
    primaryBtnBorder: '#388BFD',
    badgeBg: '#1E293B',
    badgeText: '#E2E8F0',
    sidebarActiveBg: '#1F2937',
    sidebarActiveBorder: '#388BFD',
    sidebarActiveText: '#F9FAFB',
  },
  {
    id: 'bleu',
    label: 'Océan',
    description: 'Bleu océan dominant & cartes bordées',
    swatchHex: '#1D4ED8',
    swatchBorderHex: '#1E3A8A',
    isLight: false,
    isDarkSurface: false,
    appBg: '#E1ECF7',
    surfaceBg: '#FFFFFF',
    surfaceMutedBg: '#EFF5FC',
    surfaceBorder: '#BFD3EA',
    cardAccentBorder: '#1D4ED8',
    textPrimary: '#0F172A',
    textSecondary: '#475569',
    topBarBg: '#0F3A68',
    topBarText: '#FFFFFF',
    topBarBorder: '#38BDF8',
    topBarBtnBg: 'rgba(255,255,255,0.12)',
    topBarBtnText: '#FFFFFF',
    topBarBtnBorder: 'rgba(255,255,255,0.24)',
    panelBg: '#0A1429',
    panelElevatedBg: '#050B18',
    panelBorder: '#1E3A8A',
    panelText: '#EFF6FF',
    panelMutedText: '#93C5FD',
    treeHoverBg: '#172554',
    treeActiveBg: '#1E3A8A',
    stepTopBarBg: '#1E3A8A',
    stepTopBarText: '#FFFFFF',
    stepTopBarSubText: '#BFDBFE',
    stepTopBarBorder: '#1E40AF',
    stepTopBarBtnBg: 'rgba(255,255,255,0.16)',
    stepTopBarBtnHoverBg: 'rgba(255,255,255,0.26)',
    stepTopBarBtnText: '#FFFFFF',
    tableHeadBg: '#1D4ED8',
    tableHeadText: '#FFFFFF',
    tableHeadDivider: '#1E40AF',
    tableHeadBtnBg: 'rgba(255,255,255,0.18)',
    tableHeadBtnText: '#FFFFFF',
    tableHeadBtnHoverBg: 'rgba(255,255,255,0.28)',
    primaryBtnBg: '#1D4ED8',
    primaryBtnHoverBg: '#1E40AF',
    primaryBtnText: '#FFFFFF',
    primaryBtnBorder: '#60A5FA',
    badgeBg: '#DBEAFE',
    badgeText: '#1E40AF',
    sidebarActiveBg: '#EFF6FF',
    sidebarActiveBorder: '#1D4ED8',
    sidebarActiveText: '#1E40AF',
  },
  {
    id: 'vert',
    label: 'Forêt',
    description: 'Vert forêt & fond sauge institutionnel',
    swatchHex: '#1B663E',
    swatchBorderHex: '#153B24',
    isLight: false,
    isDarkSurface: false,
    appBg: '#DCE7DD',
    surfaceBg: '#FFFFFF',
    surfaceMutedBg: '#EDF3EE',
    surfaceBorder: '#C3D6C6',
    cardAccentBorder: '#1B663E',
    textPrimary: '#13261A',
    textSecondary: '#476150',
    topBarBg: '#153B24',
    topBarText: '#FFFFFF',
    topBarBorder: '#84CC5A',
    topBarBtnBg: 'rgba(255,255,255,0.12)',
    topBarBtnText: '#FFFFFF',
    topBarBtnBorder: 'rgba(255,255,255,0.24)',
    panelBg: '#0B2416',
    panelElevatedBg: '#06160D',
    panelBorder: '#1B663E',
    panelText: '#ECFDF5',
    panelMutedText: '#86EFAC',
    treeHoverBg: '#144229',
    treeActiveBg: '#1B663E',
    stepTopBarBg: '#153B24',
    stepTopBarText: '#FFFFFF',
    stepTopBarSubText: '#BBF7D0',
    stepTopBarBorder: '#1B663E',
    stepTopBarBtnBg: 'rgba(255,255,255,0.16)',
    stepTopBarBtnHoverBg: 'rgba(255,255,255,0.26)',
    stepTopBarBtnText: '#FFFFFF',
    tableHeadBg: '#1B663E',
    tableHeadText: '#FFFFFF',
    tableHeadDivider: '#153B24',
    tableHeadBtnBg: 'rgba(255,255,255,0.18)',
    tableHeadBtnText: '#FFFFFF',
    tableHeadBtnHoverBg: 'rgba(255,255,255,0.28)',
    primaryBtnBg: '#1B663E',
    primaryBtnHoverBg: '#155031',
    primaryBtnText: '#FFFFFF',
    primaryBtnBorder: '#84CC5A',
    badgeBg: '#DCFCE7',
    badgeText: '#14532D',
    sidebarActiveBg: '#ECFDF5',
    sidebarActiveBorder: '#1B663E',
    sidebarActiveText: '#14532D',
  },
  {
    id: 'violet',
    label: 'Prune',
    description: 'Prune profond & fond lavande contrasté',
    swatchHex: '#6D28D9',
    swatchBorderHex: '#4C1D95',
    isLight: false,
    isDarkSurface: false,
    appBg: '#ECE3F5',
    surfaceBg: '#FFFFFF',
    surfaceMutedBg: '#F4EFFA',
    surfaceBorder: '#D4C2EA',
    cardAccentBorder: '#6D28D9',
    textPrimary: '#1E1030',
    textSecondary: '#5B4B73',
    topBarBg: '#3B125E',
    topBarText: '#FFFFFF',
    topBarBorder: '#C084FC',
    topBarBtnBg: 'rgba(255,255,255,0.12)',
    topBarBtnText: '#FFFFFF',
    topBarBtnBorder: 'rgba(255,255,255,0.24)',
    panelBg: '#160B29',
    panelElevatedBg: '#0D061A',
    panelBorder: '#5B21B6',
    panelText: '#F5F3FF',
    panelMutedText: '#C4B5FD',
    treeHoverBg: '#2E1065',
    treeActiveBg: '#4C1D95',
    stepTopBarBg: '#3B125E',
    stepTopBarText: '#FFFFFF',
    stepTopBarSubText: '#DDD6FE',
    stepTopBarBorder: '#6D28D9',
    stepTopBarBtnBg: 'rgba(255,255,255,0.16)',
    stepTopBarBtnHoverBg: 'rgba(255,255,255,0.26)',
    stepTopBarBtnText: '#FFFFFF',
    tableHeadBg: '#6D28D9',
    tableHeadText: '#FFFFFF',
    tableHeadDivider: '#4C1D95',
    tableHeadBtnBg: 'rgba(255,255,255,0.18)',
    tableHeadBtnText: '#FFFFFF',
    tableHeadBtnHoverBg: 'rgba(255,255,255,0.28)',
    primaryBtnBg: '#6D28D9',
    primaryBtnHoverBg: '#5B21B6',
    primaryBtnText: '#FFFFFF',
    primaryBtnBorder: '#A78BFA',
    badgeBg: '#EDE9FE',
    badgeText: '#5B21B6',
    sidebarActiveBg: '#F5F3FF',
    sidebarActiveBorder: '#6D28D9',
    sidebarActiveText: '#5B21B6',
  },
  {
    id: 'graphite',
    label: 'Graphite',
    description: 'Graphite minéral gris anthracite sombre',
    swatchHex: '#475569',
    swatchBorderHex: '#334155',
    isLight: false,
    isDarkSurface: true,
    appBg: '#1A1D23',
    surfaceBg: '#242831',
    surfaceMutedBg: '#1F232B',
    surfaceBorder: '#383F4C',
    cardAccentBorder: '#475569',
    textPrimary: '#F1F5F9',
    textSecondary: '#94A3B8',
    topBarBg: '#1F232B',
    topBarText: '#F8FAFC',
    topBarBorder: '#64748B',
    topBarBtnBg: 'rgba(255,255,255,0.09)',
    topBarBtnText: '#F1F5F9',
    topBarBtnBorder: '#475569',
    panelBg: '#14171D',
    panelElevatedBg: '#0E1015',
    panelBorder: '#334155',
    panelText: '#F1F5F9',
    panelMutedText: '#94A3B8',
    treeHoverBg: '#262B35',
    treeActiveBg: '#334155',
    stepTopBarBg: '#242831',
    stepTopBarText: '#F8FAFC',
    stepTopBarSubText: '#CBD5E1',
    stepTopBarBorder: '#475569',
    stepTopBarBtnBg: 'rgba(255,255,255,0.14)',
    stepTopBarBtnHoverBg: 'rgba(255,255,255,0.24)',
    stepTopBarBtnText: '#FFFFFF',
    tableHeadBg: '#334155',
    tableHeadText: '#FFFFFF',
    tableHeadDivider: '#1E293B',
    tableHeadBtnBg: 'rgba(255,255,255,0.16)',
    tableHeadBtnText: '#FFFFFF',
    tableHeadBtnHoverBg: 'rgba(255,255,255,0.26)',
    primaryBtnBg: '#475569',
    primaryBtnHoverBg: '#334155',
    primaryBtnText: '#FFFFFF',
    primaryBtnBorder: '#94A3B8',
    badgeBg: '#334155',
    badgeText: '#F1F5F9',
    sidebarActiveBg: '#262B35',
    sidebarActiveBorder: '#94A3B8',
    sidebarActiveText: '#F8FAFC',
  },
  {
    id: 'marron',
    label: 'Marron',
    description: 'Marron chocolat dominant & sable chaud',
    swatchHex: '#6F3B1B',
    swatchBorderHex: '#4A2511',
    isLight: false,
    isDarkSurface: false,
    appBg: '#EFE5DB',
    surfaceBg: '#FFFDFB',
    surfaceMutedBg: '#F7F0E9',
    surfaceBorder: '#DECBB8',
    cardAccentBorder: '#6F3B1B',
    textPrimary: '#2A180D',
    textSecondary: '#6B4C35',
    topBarBg: '#4A2511',
    topBarText: '#FFFFFF',
    topBarBorder: '#D97706',
    topBarBtnBg: 'rgba(255,255,255,0.12)',
    topBarBtnText: '#FFFFFF',
    topBarBtnBorder: 'rgba(255,255,255,0.25)',
    panelBg: '#1C1008',
    panelElevatedBg: '#120A04',
    panelBorder: '#5C3419',
    panelText: '#FEF3C7',
    panelMutedText: '#D6A984',
    treeHoverBg: '#331D0F',
    treeActiveBg: '#543016',
    stepTopBarBg: '#4A2511',
    stepTopBarText: '#FFFFFF',
    stepTopBarSubText: '#FDE68A',
    stepTopBarBorder: '#6F3B1B',
    stepTopBarBtnBg: 'rgba(255,255,255,0.16)',
    stepTopBarBtnHoverBg: 'rgba(255,255,255,0.26)',
    stepTopBarBtnText: '#FFFFFF',
    tableHeadBg: '#6F3B1B',
    tableHeadText: '#FFFFFF',
    tableHeadDivider: '#4A2511',
    tableHeadBtnBg: 'rgba(255,255,255,0.16)',
    tableHeadBtnText: '#FFFFFF',
    tableHeadBtnHoverBg: 'rgba(255,255,255,0.26)',
    primaryBtnBg: '#7C421E',
    primaryBtnHoverBg: '#623315',
    primaryBtnText: '#FFFFFF',
    primaryBtnBorder: '#D97706',
    badgeBg: '#FEF3C7',
    badgeText: '#572D14',
    sidebarActiveBg: '#FEF3C7',
    sidebarActiveBorder: '#6F3B1B',
    sidebarActiveText: '#572D14',
  },
  {
    id: 'bordeaux',
    label: 'Rouge Bordeaux',
    description: 'Rouge Bordeaux signature E-audit',
    swatchHex: '#8B0000',
    swatchBorderHex: '#5F0B14',
    isLight: false,
    isDarkSurface: false,
    appBg: '#F4E5E7',
    surfaceBg: '#FFFFFF',
    surfaceMutedBg: '#FAF1F2',
    surfaceBorder: '#E2C2C7',
    cardAccentBorder: '#8B0000',
    textPrimary: '#2A0A0E',
    textSecondary: '#6D3B42',
    topBarBg: '#5F0B14',
    topBarText: '#FFFFFF',
    topBarBorder: '#FB7185',
    topBarBtnBg: 'rgba(255,255,255,0.12)',
    topBarBtnText: '#FFFFFF',
    topBarBtnBorder: 'rgba(255,255,255,0.25)',
    panelBg: '#19070B',
    panelElevatedBg: '#110407',
    panelBorder: '#5C111E',
    panelText: '#FFF1F2',
    panelMutedText: '#FDA4AF',
    treeHoverBg: '#320A12',
    treeActiveBg: '#590E1A',
    stepTopBarBg: '#5F0B14',
    stepTopBarText: '#FFFFFF',
    stepTopBarSubText: '#FECDD3',
    stepTopBarBorder: '#4C0519',
    stepTopBarBtnBg: 'rgba(255,255,255,0.16)',
    stepTopBarBtnHoverBg: 'rgba(255,255,255,0.26)',
    stepTopBarBtnText: '#FFFFFF',
    tableHeadBg: '#8B0000',
    tableHeadText: '#FFFFFF',
    tableHeadDivider: '#5C0A0A',
    tableHeadBtnBg: 'rgba(255,255,255,0.16)',
    tableHeadBtnText: '#FFFFFF',
    tableHeadBtnHoverBg: 'rgba(255,255,255,0.26)',
    primaryBtnBg: '#8B0000',
    primaryBtnHoverBg: '#A10D0D',
    primaryBtnText: '#FFFFFF',
    primaryBtnBorder: '#F87171',
    badgeBg: '#FFE4E6',
    badgeText: '#881337',
    sidebarActiveBg: '#FFF1F2',
    sidebarActiveBorder: '#8B0000',
    sidebarActiveText: '#8B0000',
  },
  {
    id: 'rouge',
    label: 'Rouge',
    description: 'Rouge vif identité marque',
    swatchHex: '#DC2626',
    swatchBorderHex: '#991B1B',
    isLight: false,
    isDarkSurface: false,
    appBg: '#F9E6E6',
    surfaceBg: '#FFFFFF',
    surfaceMutedBg: '#FDF2F2',
    surfaceBorder: '#ECC4C4',
    cardAccentBorder: '#DC2626',
    textPrimary: '#2A0B0B',
    textSecondary: '#7F3535',
    topBarBg: '#991B1B',
    topBarText: '#FFFFFF',
    topBarBorder: '#F87171',
    topBarBtnBg: 'rgba(255,255,255,0.12)',
    topBarBtnText: '#FFFFFF',
    topBarBtnBorder: 'rgba(255,255,255,0.25)',
    panelBg: '#1E090B',
    panelElevatedBg: '#140507',
    panelBorder: '#7F1D1D',
    panelText: '#FEF2F2',
    panelMutedText: '#FCA5A5',
    treeHoverBg: '#3D0B10',
    treeActiveBg: '#6B1118',
    stepTopBarBg: '#991B1B',
    stepTopBarText: '#FFFFFF',
    stepTopBarSubText: '#FECACA',
    stepTopBarBorder: '#7F1D1D',
    stepTopBarBtnBg: 'rgba(255,255,255,0.16)',
    stepTopBarBtnHoverBg: 'rgba(255,255,255,0.26)',
    stepTopBarBtnText: '#FFFFFF',
    tableHeadBg: '#DC2626',
    tableHeadText: '#FFFFFF',
    tableHeadDivider: '#991B1B',
    tableHeadBtnBg: 'rgba(255,255,255,0.18)',
    tableHeadBtnText: '#FFFFFF',
    tableHeadBtnHoverBg: 'rgba(255,255,255,0.28)',
    primaryBtnBg: '#DC2626',
    primaryBtnHoverBg: '#B91C1C',
    primaryBtnText: '#FFFFFF',
    primaryBtnBorder: '#F87171',
    badgeBg: '#FEE2E2',
    badgeText: '#991B1B',
    sidebarActiveBg: '#FEF2F2',
    sidebarActiveBorder: '#DC2626',
    sidebarActiveText: '#991B1B',
  },
  {
    id: 'rose',
    label: 'Rose',
    description: 'Rose vif moderne & fond poudré',
    swatchHex: '#DB2777',
    swatchBorderHex: '#831843',
    isLight: false,
    isDarkSurface: false,
    appBg: '#FBE7F1',
    surfaceBg: '#FFFFFF',
    surfaceMutedBg: '#FDF2F8',
    surfaceBorder: '#F0C3D8',
    cardAccentBorder: '#DB2777',
    textPrimary: '#2D0A1B',
    textSecondary: '#7C3A58',
    topBarBg: '#831843',
    topBarText: '#FFFFFF',
    topBarBorder: '#F472B6',
    topBarBtnBg: 'rgba(255,255,255,0.12)',
    topBarBtnText: '#FFFFFF',
    topBarBtnBorder: 'rgba(255,255,255,0.25)',
    panelBg: '#230917',
    panelElevatedBg: '#15050E',
    panelBorder: '#831843',
    panelText: '#FDF2F8',
    panelMutedText: '#F9A8D4',
    treeHoverBg: '#3E0D28',
    treeActiveBg: '#6B1242',
    stepTopBarBg: '#9D174D',
    stepTopBarText: '#FFFFFF',
    stepTopBarSubText: '#FBCFE8',
    stepTopBarBorder: '#831843',
    stepTopBarBtnBg: 'rgba(255,255,255,0.16)',
    stepTopBarBtnHoverBg: 'rgba(255,255,255,0.26)',
    stepTopBarBtnText: '#FFFFFF',
    tableHeadBg: '#DB2777',
    tableHeadText: '#FFFFFF',
    tableHeadDivider: '#9D174D',
    tableHeadBtnBg: 'rgba(255,255,255,0.18)',
    tableHeadBtnText: '#FFFFFF',
    tableHeadBtnHoverBg: 'rgba(255,255,255,0.28)',
    primaryBtnBg: '#DB2777',
    primaryBtnHoverBg: '#BE185D',
    primaryBtnText: '#FFFFFF',
    primaryBtnBorder: '#F472B6',
    badgeBg: '#FCE7F3',
    badgeText: '#9D174D',
    sidebarActiveBg: '#FDF2F8',
    sidebarActiveBorder: '#DB2777',
    sidebarActiveText: '#9D174D',
  },
];

export function isValidWorkflowThemeId(val: unknown): val is WorkflowThemeId {
  return (
    typeof val === 'string' &&
    WORKFLOW_THEMES.some((t) => t.id === val)
  );
}

export function getWorkflowTheme(
  themeId?: WorkflowThemeId | string | null
): WorkflowThemeDefinition {
  const defaultTheme =
    WORKFLOW_THEMES.find((t) => t.id === 'bordeaux') ?? WORKFLOW_THEMES[0];
  if (isValidWorkflowThemeId(themeId)) {
    return WORKFLOW_THEMES.find((t) => t.id === themeId) ?? defaultTheme;
  }
  return defaultTheme;
}

export function loadSavedWorkflowTheme(): WorkflowThemeId {
  if (typeof window === 'undefined') return 'bordeaux';
  try {
    const raw = window.localStorage.getItem(WORKFLOW_THEME_STORAGE_KEY);
    if (isValidWorkflowThemeId(raw)) return raw;
  } catch {
    // ignore storage errors
  }
  return 'bordeaux';
}

export function saveWorkflowTheme(themeId: WorkflowThemeId): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(WORKFLOW_THEME_STORAGE_KEY, themeId);
  } catch {
    // ignore storage errors
  }
}

export function applyWorkflowThemeToDocument(themeId: WorkflowThemeId): void {
  if (typeof document === 'undefined') return;
  const theme = getWorkflowTheme(themeId);
  const root = document.documentElement;
  root.setAttribute('data-workflow-theme', theme.id);
  root.setAttribute('data-surface-mode', theme.isDarkSurface ? 'dark' : 'light');
  root.style.colorScheme = theme.isDarkSurface ? 'dark' : 'light';

  // Dominant page & card surfaces
  root.style.setProperty('--app-bg', theme.appBg);
  root.style.setProperty('--app-surface', theme.surfaceBg);
  root.style.setProperty('--app-surface-muted', theme.surfaceMutedBg);
  root.style.setProperty('--app-border', theme.surfaceBorder);
  root.style.setProperty('--app-card-accent', theme.cardAccentBorder);
  root.style.setProperty('--app-text', theme.textPrimary);
  root.style.setProperty('--app-text-muted', theme.textSecondary);
  root.style.setProperty('--app-topbar-bg', theme.topBarBg);
  root.style.setProperty('--app-topbar-text', theme.topBarText);
  root.style.setProperty('--app-topbar-border', theme.topBarBorder);
  root.style.setProperty('--app-topbar-btn-bg', theme.topBarBtnBg);
  root.style.setProperty('--app-topbar-btn-text', theme.topBarBtnText);
  root.style.setProperty('--app-topbar-btn-border', theme.topBarBtnBorder);

  // Workflow chrome, step bar, table headers & primary buttons
  root.style.setProperty('--wf-panel-bg', theme.panelBg);
  root.style.setProperty('--wf-panel-elevated', theme.panelElevatedBg);
  root.style.setProperty('--wf-panel-border', theme.panelBorder);
  root.style.setProperty('--wf-panel-text', theme.panelText);
  root.style.setProperty('--wf-panel-muted', theme.panelMutedText);
  root.style.setProperty('--wf-tree-hover', theme.treeHoverBg);
  root.style.setProperty('--wf-tree-active', theme.treeActiveBg);
  root.style.setProperty('--wf-step-bar-bg', theme.stepTopBarBg);
  root.style.setProperty('--wf-step-bar-text', theme.stepTopBarText);
  root.style.setProperty('--wf-step-bar-sub', theme.stepTopBarSubText);
  root.style.setProperty('--wf-step-bar-border', theme.stepTopBarBorder);
  root.style.setProperty('--wf-step-bar-btn-bg', theme.stepTopBarBtnBg);
  root.style.setProperty('--wf-step-bar-btn-hover', theme.stepTopBarBtnHoverBg);
  root.style.setProperty('--wf-step-bar-btn-text', theme.stepTopBarBtnText);
  root.style.setProperty('--wf-table-head-bg', theme.tableHeadBg);
  root.style.setProperty('--wf-table-head-text', theme.tableHeadText);
  root.style.setProperty('--wf-table-head-divider', theme.tableHeadDivider);
  root.style.setProperty('--wf-table-head-btn-bg', theme.tableHeadBtnBg);
  root.style.setProperty('--wf-table-head-btn-text', theme.tableHeadBtnText);
  root.style.setProperty('--wf-table-head-btn-hover', theme.tableHeadBtnHoverBg);
  root.style.setProperty('--wf-primary', theme.primaryBtnBg);
  root.style.setProperty('--wf-primary-hover', theme.primaryBtnHoverBg);
  root.style.setProperty('--wf-primary-text', theme.primaryBtnText);
  root.style.setProperty('--wf-primary-border', theme.primaryBtnBorder);
  root.style.setProperty('--wf-badge-bg', theme.badgeBg);
  root.style.setProperty('--wf-badge-text', theme.badgeText);
  root.style.setProperty('--wf-swatch', theme.isLight ? '#94A3B8' : theme.swatchHex);
  root.style.setProperty('--wf-sidebar-active-bg', theme.sidebarActiveBg);
  root.style.setProperty('--wf-sidebar-active-border', theme.sidebarActiveBorder);
  root.style.setProperty('--wf-sidebar-active-text', theme.sidebarActiveText);
}
