import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BarChart3,
  BookOpen,
  Briefcase,
  Building2,
  CalendarPlus,
  CalendarRange,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  CopyPlus,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Filter,
  FolderKanban,
  GanttChart,
  Hash,
  Layers,
  ListTodo,
  Mail,
  Maximize2,
  Menu,
  Minimize2,
  Palette,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Share2,
  ShieldAlert,
  SlidersHorizontal,
  SquarePen,
  Target,
  Trash2,
  TrendingUp,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  Bar as RechartsBar,
  BarChart as RechartsBarChart,
  CartesianGrid as RechartsCartesianGrid,
  Cell as RechartsCell,
  Pie as RechartsPie,
  PieChart as RechartsPieChart,
  ResponsiveContainer as RechartsResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis as RechartsXAxis,
  YAxis as RechartsYAxis,
} from 'recharts';
import {
  AUDIT_PLAN_PHASES_ORDER,
  AUDIT_PLAN_SCHEDULE_META,
  AUDIT_PLAN_STEP_TASK_EXAMPLES,
  computeAuditPlanMetrics,
  computeWorkingDaysBetween,
  convertUnitToHours,
  extractPlanMissionsFromTrees,
  formatHoursInUnit,
  LiveAuditPlanMission,
} from '../data/auditPlanWorkflowData';
import {
  AuditPlanCustomRubrique,
  AuditPlanMissionMeta,
  AuditPlanScheduleStatus,
  AuditPlanSortDirection,
  AuditPlanSortField,
  AuditPlanTaskUnit,
  MethodologyAssessment,
  MissionTodoTask,
  TodoTaskStatus,
  WorkflowTreeNode,
} from '../types/workflow';
import {
  addWorkingDays,
  CRIPP_STANDARDS,
  DEFAULT_AUDITOR_PROFILES,
  round2,
  snapToWorkingDay,
  WORKDAY_HOURS,
} from '../utils/auditTodoOps';
import {
  buildDelayReminderSummaryForChefs,
  collectAuditPlanDestinations,
  computeAuditorWorkloadMatrix,
  CreatePlanMissionInput,
  downloadAuditPlanTemplateExcel,
  exportAuditPlanToExcel,
  generateUniquePlanCode,
  mapRawRowsToPlanInputs,
  ParsedPlanExcelSheetPreview,
  parsePlanExcelFileRawRows,
  sortPlanMissions,
} from '../utils/auditPlanOps';
import {
  applyWorkflowThemeToDocument,
  getWorkflowTheme,
  loadSavedWorkflowTheme,
  saveWorkflowTheme,
  WORKFLOW_THEMES,
  WorkflowThemeId,
} from '../utils/workflowTheme';
import {
  DescriptiveStatsCarouselModal,
  DescriptiveStatSlide,
} from './DescriptiveStatsCarouselModal';
import { DashboardSettingsModal } from './DashboardSettingsModal';
import { NavDestinationId, ThematicNavMenu } from './ThematicNavMenu';
import {
  DashboardWidgetDef,
  useDashboardFullscreen,
  useDashboardWidgets,
} from '../utils/dashboardVisibility';

export type AuditPlanPanelMode =
  | 'integrer'
  | 'dashboard'
  | 'integrale'
  | 'planification'
  | 'gantt-mission'
  | 'gantt-annuel'
  | 'add-mission'
  | 'import-excel'
  | 'new-exercice'
  | 'edit-all'
  | 'equipe'
  | 'replanifier'
  | 'steps-crud'
  | 'add-rubrique'
  | 'filter-sort';

interface AuditPlanWorkflowPanelProps {
  trees: WorkflowTreeNode[];
  scopeNodeId?: string;
  initialMode?: AuditPlanPanelMode;
  initialModeNonce?: number;
  openStatsNonce?: number;
  initialMissionId?: string;
  initialStepId?: string;
  userSignature: string;
  actionBanner?: string | null;
  checkedMissionIds?: string[];
  customRubriques?: AuditPlanCustomRubrique[];
  workflowThemeId?: WorkflowThemeId;
  onSelectWorkflowTheme?: (themeId: WorkflowThemeId) => void;
  onClose?: () => void;
  onInjectPlanMissions: (targetNodeId: string, count: number) => void;
  onUpdateStepDates: (
    stepNodeId: string,
    dateDebut: string,
    dateFin: string,
    dateFinReelle?: string
  ) => void;
  onUpdateMissionMeta?: (
    missionNodeId: string,
    patch: Partial<AuditPlanMissionMeta> & { titre?: string }
  ) => void;
  onAddTodoTask: (
    nodeId: string,
    input: {
      title: string;
      auditor: string;
      plannedDate: string;
      plannedEndDate?: string;
      actualEndDate?: string;
      plannedStartHour: number;
      plannedDurationHours: number;
      unit?: AuditPlanTaskUnit;
      actualHours?: number;
      status?: TodoTaskStatus;
      crippNormRef?: string;
      methodologyAssessment?: MethodologyAssessment;
    }
  ) => void;
  onUpdateTodoTask: (
    nodeId: string,
    taskId: string,
    patch: Partial<MissionTodoTask>,
    auditLabel?: string
  ) => void;
  onDeleteTodoTask: (nodeId: string, taskId: string) => void;
  onJumpToNode?: (nodeId: string) => void;
  onCreatePlanMission?: (
    input: CreatePlanMissionInput,
    targetNodeId?: string
  ) => string | null;
  onImportPlanMissionsBatch?: (
    inputs: CreatePlanMissionInput[],
    targetNodeId: string | undefined,
    mode: 'append' | 'replace'
  ) => string | null;
  onDuplicatePlanMission?: (missionNodeId: string) => string | null;
  onInitializePlanExercice?: (opts: {
    rootId: string;
    year: string;
    reconductMissionIds?: string[];
    resetProgress?: boolean;
  }) => { createdNatureId: string; reconductedCount: number } | null;
  onReallocateMissionTeam?: (
    missionNodeId: string,
    chefMission: string,
    auditeurs: string[],
    rebalanceTasks: boolean
  ) => void;
  onRescheduleMissionCascade?: (
    missionNodeId: string,
    opts: {
      mode: 'shift' | 'fit';
      newDateDebut: string;
      newDateFinPrevue?: string;
      shiftDays?: number;
      dureeSemaines?: number;
    }
  ) => void;
  onAddPlanStep?: (
    missionNodeId: string,
    phaseNodeId: string,
    input: {
      label: string;
      dateDebut: string;
      dateFin: string;
      assignee: string;
      crippNormRef?: string;
    }
  ) => string | null;
  onUpdatePlanStep?: (
    stepNodeId: string,
    patch: {
      label?: string;
      assignee?: string;
      dateDebut?: string;
      dateFin?: string;
      dateFinReelle?: string;
      progressionPct?: number;
    }
  ) => void;
  onDeletePlanStep?: (stepNodeId: string) => void;
  onReorderPlanStep?: (
    phaseNodeId: string,
    stepNodeId: string,
    direction: 'up' | 'down'
  ) => void;
  onAddPlanRubrique?: (input: {
    label: string;
    multiline?: boolean;
    initialValueForCurrent?: string;
    missionNodeId?: string;
  }) => void;
  onSortPlanMissions?: (
    field: AuditPlanSortField,
    direction: AuditPlanSortDirection,
    scopeNodeId?: string
  ) => void;
  onShareNodeById?: (nodeId: string) => void;
  onOpenFullPage?: (
    mode: AuditPlanPanelMode,
    missionId?: string,
    stepId?: string
  ) => void;
  onModeChange?: (mode: AuditPlanPanelMode) => void;
  compact?: boolean;
  fullscreenNav?: React.ReactNode;
}

const MONTHS_SHORT = [
  'Jan',
  'Fév',
  'Mar',
  'Avr',
  'Mai',
  'Juin',
  'Juil',
  'Août',
  'Sep',
  'Oct',
  'Nov',
  'Déc',
];

const PLAN_DASHBOARD_WIDGETS: DashboardWidgetDef[] = [
  {
    id: 'kpiBar',
    label: 'Bandeau KPI synthétique (4 cartes)',
    description: 'Missions & risques critiques, budget / heures pointées, tâches 08h/j et écart moyen.',
    group: 'En-tête',
  },
  {
    id: 'filterToolbar',
    label: 'Barre de filtrage Criticité & actions',
    description: 'Filtres rapides par criticité, raccourcis Gantt et export Excel.',
    group: 'Contrôles',
  },
  {
    id: 'statusDonut',
    label: 'Répartition par Statut Planning',
    description: 'Graphique en anneau interactif (En avance, Normal, En retard).',
    group: 'Ligne 1',
  },
  {
    id: 'riskMatrix',
    label: 'Matrice Criticité × Statut Planning',
    description: 'Tableau croisé interactif filtrant les missions par risque et statut.',
    group: 'Ligne 1',
  },
  {
    id: 'budgetChart',
    label: 'Budget vs Heures Pointées par Mission',
    description: 'Histogramme comparatif des heures budgétées et pointées (08h/j).',
    group: 'Ligne 2',
  },
  {
    id: 'auditorWorkload',
    label: 'Charge & Performance Auditeurs (08h/j)',
    description: 'Suivi de la charge horaire par auditeur et alertes de surcharge (>08h/j).',
    group: 'Ligne 2',
  },
  {
    id: 'directionSummary',
    label: 'Avancement par Direction auditée',
    description: 'Tableau de synthèse des missions, heures et retards par direction.',
    group: 'Ligne 3',
  },
  {
    id: 'missionsPortfolio',
    label: 'Portefeuille des missions',
    description: 'Liste détaillée des missions filtrées avec accès direct au Gantt.',
    group: 'Ligne 3',
  },
];

function dayOfYearForYear(isoDate: string, year = '2026'): number {
  const yr = (year.match(/\d{4}/)?.[0] || '2026');
  const start = new Date(`${yr}-01-01T12:00:00`).getTime();
  const target = new Date(`${isoDate}T12:00:00`).getTime();
  if (Number.isNaN(target)) return 0;
  return Math.max(0, Math.min(365, Math.round((target - start) / 86_400_000)));
}

function dayOfYear2026(isoDate: string): number {
  return dayOfYearForYear(isoDate, '2026');
}

function formatDateFr(iso?: string): string {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

function formatVarianceText(ecartJours: number): string {
  if (ecartJours < 0) return `${ecartJours} j (avance)`;
  if (ecartJours > 0) return `+${ecartJours} j (retard)`;
  return '0 j (normal)';
}

function renderScheduleStatusBadge(status: AuditPlanScheduleStatus, ecartJours?: number) {
  const meta = AUDIT_PLAN_SCHEDULE_META[status];
  return (
    <span
      data-semantic-cell="true"
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${meta.badgeBg}`}
    >
      <span
        data-semantic-cell="true"
        className={`h-2 w-2 rounded-full ${meta.barBg}`}
        aria-hidden="true"
      />
      <span>{meta.label}</span>
      {ecartJours !== undefined && ecartJours !== 0 && (
        <span className="font-mono tabular-nums">
          ({ecartJours > 0 ? `+${ecartJours}j` : `${ecartJours}j`})
        </span>
      )}
    </span>
  );
}

export const AuditPlanWorkflowPanel: React.FC<AuditPlanWorkflowPanelProps> = ({
  trees,
  scopeNodeId,
  initialMode = 'integrer',
  initialModeNonce = 0,
  openStatsNonce = 0,
  initialMissionId,
  initialStepId,
  userSignature,
  actionBanner,
  checkedMissionIds = [],
  customRubriques = [],
  workflowThemeId,
  onSelectWorkflowTheme,
  onClose,
  onInjectPlanMissions,
  onUpdateStepDates,
  onUpdateMissionMeta,
  onAddTodoTask,
  onUpdateTodoTask,
  onDeleteTodoTask,
  onJumpToNode,
  onCreatePlanMission,
  onImportPlanMissionsBatch,
  onDuplicatePlanMission,
  onInitializePlanExercice,
  onReallocateMissionTeam,
  onRescheduleMissionCascade,
  onAddPlanStep,
  onUpdatePlanStep,
  onDeletePlanStep,
  onReorderPlanStep,
  onAddPlanRubrique,
  onSortPlanMissions,
  onShareNodeById,
  onOpenFullPage,
  onModeChange,
  compact = false,
  fullscreenNav,
}) => {
  const [localThemeId, setLocalThemeId] = useState<WorkflowThemeId>(() =>
    loadSavedWorkflowTheme()
  );
  const resolvedThemeId = workflowThemeId ?? localThemeId;
  const activeTheme = useMemo(
    () => getWorkflowTheme(resolvedThemeId),
    [resolvedThemeId]
  );
  const [themeMenuAnchor, setThemeMenuAnchor] = useState<
    'header' | 'gantt-mission' | 'gantt-annuel' | null
  >(null);
  const headerThemeRef = useRef<HTMLDivElement>(null);
  const ganttMissionThemeRef = useRef<HTMLDivElement>(null);
  const ganttAnnuelThemeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!themeMenuAnchor) return;
    const handleOutside = (ev: MouseEvent) => {
      const target = ev.target as Node;
      if (
        headerThemeRef.current?.contains(target) ||
        ganttMissionThemeRef.current?.contains(target) ||
        ganttAnnuelThemeRef.current?.contains(target)
      ) {
        return;
      }
      setThemeMenuAnchor(null);
    };
    const handleEsc = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setThemeMenuAnchor(null);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [themeMenuAnchor]);

  const handleSelectTheme = (id: WorkflowThemeId) => {
    setLocalThemeId(id);
    if (onSelectWorkflowTheme) {
      onSelectWorkflowTheme(id);
    } else {
      saveWorkflowTheme(id);
      applyWorkflowThemeToDocument(id);
    }
    setThemeMenuAnchor(null);
  };

  const [mode, setMode] = useState<AuditPlanPanelMode>(initialMode);
  const [showDescriptiveStats, setShowDescriptiveStats] = useState(false);
  const [showDashboardSettings, setShowDashboardSettings] = useState(false);
  const {
    containerRef: panelContainerRef,
    isFullscreen,
    toggleFullscreen,
  } = useDashboardFullscreen<HTMLElement>();
  const {
    visibleMap: dashVisibleMap,
    isVisible: isDashWidgetVisible,
    toggleWidget: toggleDashWidget,
    setAllVisible: setAllDashWidgetsVisible,
    resetDefaults: resetDashWidgetDefaults,
    visibleCount: dashVisibleCount,
    totalCount: dashTotalCount,
  } = useDashboardWidgets('audit-plan-dashboard', PLAN_DASHBOARD_WIDGETS);
  const [dashboardRiskFilter, setDashboardRiskFilter] = useState<
    'all' | AuditPlanMissionMeta['risque']
  >('all');
  const [dashboardMatrixCell, setDashboardMatrixCell] = useState<{
    risk: AuditPlanMissionMeta['risque'];
    status: AuditPlanScheduleStatus;
  } | null>(null);
  const [localBanner, setLocalBanner] = useState<string | null>(actionBanner || null);
  const [showMenuRecherche, setShowMenuRecherche] = useState(false);
  const menuRechercheRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showMenuRecherche) return;
    const onMouseDown = (ev: MouseEvent) => {
      if (menuRechercheRef.current && !menuRechercheRef.current.contains(ev.target as Node)) {
        setShowMenuRecherche(false);
      }
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setShowMenuRecherche(false);
    };
    document.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showMenuRecherche]);
  const [expandedAccordionIds, setExpandedAccordionIds] = useState<Set<string>>(
    () => new Set(['col-mission'])
  );
  const [activeAccordionId, setActiveAccordionId] = useState<string>('col-mission');
  const [editingAccordionId, setEditingAccordionId] = useState<string | null>(null);
  const [editCodeDraft, setEditCodeDraft] = useState('');
  const [editTitreDraft, setEditTitreDraft] = useState('');
  const [editSecteurDraft, setEditSecteurDraft] = useState('');
  const [editExerciceDraft, setEditExerciceDraft] = useState('');
  const [editDirectionDraft, setEditDirectionDraft] = useState('');
  const [editPerimetreDraft, setEditPerimetreDraft] = useState('');
  const [editObjectifDraft, setEditObjectifDraft] = useState('');
  const [editRisqueDraft, setEditRisqueDraft] = useState<AuditPlanMissionMeta['risque']>('Élevé');
  const [editChefDraft, setEditChefDraft] = useState('');
  const [editAuditeursDraft, setEditAuditeursDraft] = useState<string[]>([]);
  const [editDureeDraft, setEditDureeDraft] = useState<number>(3);
  const [editDebutDraft, setEditDebutDraft] = useState('');
  const [editFinPrevueDraft, setEditFinPrevueDraft] = useState('');
  const [editFinReelleDraft, setEditFinReelleDraft] = useState('');
  const [editProgDraft, setEditProgDraft] = useState<number>(0);
  const [editCustomDraft, setEditCustomDraft] = useState<Record<string, string>>({});
  const [injectCount, setInjectCount] = useState<number>(12);
  const [scheduleFilter, setScheduleFilter] = useState<'all' | AuditPlanScheduleStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [ganttUnit, setGanttUnit] = useState<AuditPlanTaskUnit>('jour');

  // Action 1 : Nouvelle mission (fiche guidée + 17 étapes auto)
  const planDestinations = useMemo(() => collectAuditPlanDestinations(trees), [trees]);
  const [newMissionDestId, setNewMissionDestId] = useState<string>('');
  const [newCode, setNewCode] = useState<string>('');
  const [newTitre, setNewTitre] = useState<string>('');
  const [newExercice, setNewExercice] = useState<string>('2026');
  const [newSecteur, setNewSecteur] = useState<string>('Industrie');
  const [newDirection, setNewDirection] = useState<string>('Direction Technique & Maintenance');
  const [newPerimetre, setNewPerimetre] = useState<string>('');
  const [newObjectif, setNewObjectif] = useState<string>('');
  const [newRisque, setNewRisque] = useState<AuditPlanMissionMeta['risque']>('Élevé');
  const [newNormeCripp, setNewNormeCripp] = useState<string>(CRIPP_STANDARDS[0]);
  const [newChef, setNewChef] = useState<string>(userSignature || 'SEK');
  const [newAuditeurs, setNewAuditeurs] = useState<string[]>(['SEK', 'JFK', 'TAK']);
  const [newStartDate, setNewStartDate] = useState<string>('2026-06-01');
  const [newDureeSemaines, setNewDureeSemaines] = useState<number>(3);

  // Action 2 : Import Excel / CSV
  const excelInputRef = useRef<HTMLInputElement | null>(null);
  const [excelFile, setExcelFile] = useState<File | null>(null);
  const [excelPreview, setExcelPreview] = useState<ParsedPlanExcelSheetPreview | null>(null);
  const [excelMapping, setExcelMapping] = useState<Record<string, string>>({});
  const [excelImportMode, setExcelImportMode] = useState<'append' | 'replace'>('append');
  const [excelDestId, setExcelDestId] = useState<string>('');
  const [excelError, setExcelError] = useState<string | null>(null);

  // Action 5 : Nouvel exercice Plan d'audit
  const [initRootId, setInitRootId] = useState<string>('root-workflow');
  const [initYear, setInitYear] = useState<string>('2027');
  const [initReconductIds, setInitReconductIds] = useState<string[]>([]);
  const [initResetProgress, setInitResetProgress] = useState<boolean>(true);

  // Action 6 : Édition globale complète (toutes les colonnes + rubriques perso)
  const [bulkFormNormeCripp, setBulkFormNormeCripp] = useState<string>('');
  const [bulkFormBudget, setBulkFormBudget] = useState<number>(120);
  const [bulkFormRealisees, setBulkFormRealisees] = useState<number>(0);

  // Action 7 : Équipe & charge 08h/j
  const [teamChefDraft, setTeamChefDraft] = useState<string>('SEK');
  const [teamAuditeursDraft, setTeamAuditeursDraft] = useState<string[]>(['SEK', 'JFK']);
  const [teamRebalanceTasks, setTeamRebalanceTasks] = useState<boolean>(true);
  const [customAuditorInput, setCustomAuditorInput] = useState<string>('');

  // Action 8 : Replanification en cascade
  const [cascadeMode, setCascadeMode] = useState<'shift' | 'fit'>('shift');
  const [cascadeShiftDays, setCascadeShiftDays] = useState<number>(5);
  const [cascadeStartDate, setCascadeStartDate] = useState<string>('2026-01-12');
  const [cascadeEndDate, setCascadeEndDate] = useState<string>('2026-01-30');
  const [cascadeWeeks, setCascadeWeeks] = useState<number>(3);

  // Action 9 : CRUD Étapes de mission
  const [newStepPhaseId, setNewStepPhaseId] = useState<string>('');
  const [newStepLabel, setNewStepLabel] = useState<string>('');
  const [newStepAssignee, setNewStepAssignee] = useState<string>('SEK');
  const [newStepStart, setNewStepStart] = useState<string>('2026-01-12');
  const [newStepEnd, setNewStepEnd] = useState<string>('2026-01-16');
  const [editingStepId, setEditingStepId] = useState<string | null>(null);
  const [stepEditLabel, setStepEditLabel] = useState<string>('');
  const [stepEditAssignee, setStepEditAssignee] = useState<string>('SEK');
  const [stepEditProg, setStepEditProg] = useState<number>(0);
  const [confirmDeleteStepId, setConfirmDeleteStepId] = useState<string | null>(null);

  // Action 10 : Ajouter rubrique personnalisée
  const [newRubLabel, setNewRubLabel] = useState<string>('');
  const [newRubMultiline, setNewRubMultiline] = useState<boolean>(false);
  const [newRubInitialVal, setNewRubInitialVal] = useState<string>('');

  // Action 15 : Filtrer, Trier & Actions groupées
  const [advFilterExercice, setAdvFilterExercice] = useState<string>('all');
  const [advFilterRisque, setAdvFilterRisque] = useState<string>('all');
  const [advFilterDirection, setAdvFilterDirection] = useState<string>('all');
  const [advFilterAuditor, setAdvFilterAuditor] = useState<string>('all');
  const [sortField, setSortField] = useState<AuditPlanSortField>('no');
  const [sortDir, setSortDir] = useState<AuditPlanSortDirection>('asc');
  const [batchSelectedIds, setBatchSelectedIds] = useState<Set<string>>(
    () => new Set(checkedMissionIds)
  );
  const [showRelancePreview, setShowRelancePreview] = useState<boolean>(false);

  // Résoudre la racine Plan annuel d'audit cible
  const planNatureNode = useMemo(() => {
    const findPlanNature = (nodes: WorkflowTreeNode[]): WorkflowTreeNode | null => {
      for (const n of nodes) {
        if (n.nodeType === 'nature' && n.natureId === 'plan-audit') {
          if (!scopeNodeId) return n;
          const contains = (sub: WorkflowTreeNode): boolean =>
            sub.id === scopeNodeId || Boolean(sub.children?.some(contains));
          if (contains(n)) return n;
        }
        if (n.children?.length) {
          const found = findPlanNature(n.children);
          if (found) return found;
        }
      }
      return null;
    };
    return findPlanNature(trees) || findPlanNature(trees.slice(0, 1));
  }, [trees, scopeNodeId]);

  const missions = useMemo(
    () => extractPlanMissionsFromTrees(trees, planNatureNode?.id || scopeNodeId),
    [trees, planNatureNode?.id, scopeNodeId]
  );

  const allPlanMissions = useMemo(
    () => extractPlanMissionsFromTrees(trees),
    [trees]
  );

  const metrics = useMemo(() => computeAuditPlanMetrics(missions), [missions]);

  const [selectedMissionId, setSelectedMissionId] = useState<string>(
    initialMissionId || missions[0]?.node.id || ''
  );

  const applyUserMode = (nextMode: AuditPlanPanelMode) => {
    setMode(nextMode);
    onModeChange?.(nextMode);
  };

  useEffect(() => {
    setMode(initialMode);
    setShowMenuRecherche(false);
  }, [initialMode, initialModeNonce, initialMissionId, initialStepId]);

  useEffect(() => {
    if (openStatsNonce > 0) {
      setShowDescriptiveStats(true);
    }
  }, [openStatsNonce]);

  useEffect(() => {
    setLocalBanner(actionBanner || null);
  }, [actionBanner, initialModeNonce]);

  useEffect(() => {
    if (initialMissionId && missions.some((m) => m.node.id === initialMissionId)) {
      setSelectedMissionId(initialMissionId);
      return;
    }
    setSelectedMissionId((prev) => {
      if (missions.some((m) => m.node.id === prev)) return prev;
      return missions[0]?.node.id || '';
    });
  }, [initialMissionId, missions]);

  const selectedMission: LiveAuditPlanMission | undefined = useMemo(
    () => missions.find((m) => m.node.id === selectedMissionId) || missions[0],
    [missions, selectedMissionId]
  );

  useEffect(() => {
    if (!newMissionDestId && (planNatureNode?.id || planDestinations[0]?.id)) {
      setNewMissionDestId(planNatureNode?.id || planDestinations[0]?.id || '');
    }
    if (!excelDestId && (planNatureNode?.id || planDestinations[0]?.id)) {
      setExcelDestId(planNatureNode?.id || planDestinations[0]?.id || '');
    }
  }, [planNatureNode?.id, planDestinations, newMissionDestId, excelDestId]);

  useEffect(() => {
    if (mode === 'add-mission' && !newCode) {
      setNewCode(generateUniquePlanCode(trees, newExercice, 'IND'));
    }
  }, [mode, newCode, newExercice, trees]);

  useEffect(() => {
    if (!selectedMission) return;
    const m = selectedMission.meta;
    const rawTitre = selectedMission.node.label.startsWith(`${m.code} · `)
      ? selectedMission.node.label.slice(`${m.code} · `.length)
      : selectedMission.node.label;
    setEditCodeDraft(m.code);
    setEditTitreDraft(rawTitre);
    setEditSecteurDraft(m.secteur);
    setEditExerciceDraft(m.exercice);
    setEditDirectionDraft(m.direction);
    setEditPerimetreDraft(m.perimetre);
    setEditObjectifDraft(m.objectif);
    setEditRisqueDraft(m.risque);
    setEditChefDraft(m.chefMission);
    setEditAuditeursDraft([...m.auditeurs]);
    setEditDureeDraft(m.dureeSemaines);
    setEditDebutDraft(m.dateDebut);
    setEditFinPrevueDraft(m.dateFinPrevue);
    setEditFinReelleDraft(m.dateFinReelle || m.dateFinPrevue);
    setEditProgDraft(m.progressionPct);
    setEditCustomDraft({ ...(m.customFields || {}) });
    setBulkFormNormeCripp(m.normeCripp);
    setBulkFormBudget(m.budgetHeures);
    setBulkFormRealisees(m.heuresRealisees);

    setTeamChefDraft(m.chefMission);
    setTeamAuditeursDraft([...m.auditeurs]);

    setCascadeStartDate(m.dateDebut);
    setCascadeEndDate(m.dateFinPrevue);
    setCascadeWeeks(m.dureeSemaines);

    if (selectedMission.phases[0]) {
      setNewStepPhaseId(selectedMission.phases[0].node.id);
      setNewStepStart(selectedMission.phases[0].dateDebut);
      setNewStepEnd(selectedMission.phases[0].dateFin);
      setNewStepAssignee(m.auditeurs[0] || m.chefMission);
    }
  }, [selectedMission]);

  useEffect(() => {
    setEditingAccordionId(null);
  }, [selectedMission?.node.id]);

  const toggleAccordionTab = (tabId: string) => {
    setActiveAccordionId(tabId);
    setExpandedAccordionIds((prev) => {
      const next = new Set(prev);
      if (next.has(tabId)) next.delete(tabId);
      else next.add(tabId);
      return next;
    });
  };

  const startEditingAccordionTab = (tabId: string) => {
    if (!selectedMission) return;
    const rawTitre = selectedMission.node.label.startsWith(`${selectedMission.meta.code} · `)
      ? selectedMission.node.label.slice(`${selectedMission.meta.code} · `.length)
      : selectedMission.node.label;
    setEditCodeDraft(selectedMission.meta.code);
    setEditTitreDraft(rawTitre);
    setEditSecteurDraft(selectedMission.meta.secteur);
    setEditExerciceDraft(selectedMission.meta.exercice);
    setEditDirectionDraft(selectedMission.meta.direction);
    setEditPerimetreDraft(selectedMission.meta.perimetre);
    setEditObjectifDraft(selectedMission.meta.objectif);
    setEditRisqueDraft(selectedMission.meta.risque);
    setEditChefDraft(selectedMission.meta.chefMission);
    setEditAuditeursDraft([...selectedMission.meta.auditeurs]);
    setEditDureeDraft(selectedMission.meta.dureeSemaines);
    setEditDebutDraft(selectedMission.meta.dateDebut);
    setEditFinPrevueDraft(selectedMission.meta.dateFinPrevue);
    setEditFinReelleDraft(
      selectedMission.meta.dateFinReelle || selectedMission.meta.dateFinPrevue
    );
    setEditProgDraft(selectedMission.meta.progressionPct);

    setActiveAccordionId(tabId);
    setExpandedAccordionIds((prev) => {
      const next = new Set(prev);
      next.add(tabId);
      return next;
    });
    setEditingAccordionId((prev) => (prev === tabId ? null : tabId));
  };

  // Sélection Phase / Étape dans le planificateur
  const [selectedPhaseId, setSelectedPhaseId] = useState<string>('');
  const [selectedStepId, setSelectedStepId] = useState<string>(initialStepId || '');

  useEffect(() => {
    if (!selectedMission) return;
    if (initialStepId) {
      const matchingPhase = selectedMission.phases.find((p) =>
        p.steps.some((s) => s.node.id === initialStepId)
      );
      if (matchingPhase) {
        setSelectedPhaseId(matchingPhase.node.id);
        setSelectedStepId(initialStepId);
        return;
      }
    }
    const validPhase =
      selectedMission.phases.find((p) => p.node.id === selectedPhaseId) ||
      selectedMission.phases[0];
    if (validPhase) {
      setSelectedPhaseId(validPhase.node.id);
      const validStep =
        validPhase.steps.find((s) => s.node.id === selectedStepId) || validPhase.steps[0];
      if (validStep) setSelectedStepId(validStep.node.id);
    }
  }, [selectedMission, selectedPhaseId, selectedStepId, initialStepId]);

  const selectedPhase = useMemo(
    () =>
      selectedMission?.phases.find((p) => p.node.id === selectedPhaseId) ||
      selectedMission?.phases[0],
    [selectedMission, selectedPhaseId]
  );

  const selectedStep = useMemo(
    () =>
      selectedPhase?.steps.find((s) => s.node.id === selectedStepId) ||
      selectedPhase?.steps[0],
    [selectedPhase, selectedStepId]
  );

  // État formulaire d'édition des dates d'étape
  const [stepStartDraft, setStepStartDraft] = useState('');
  const [stepEndDraft, setStepEndDraft] = useState('');
  const [stepRealEndDraft, setStepRealEndDraft] = useState('');

  useEffect(() => {
    if (!selectedStep) return;
    setStepStartDraft(selectedStep.dateDebut);
    setStepEndDraft(selectedStep.dateFin);
    setStepRealEndDraft(selectedStep.dateFinReelle);
  }, [selectedStep]);

  // État formulaire ajout tâche auditeur (Planification des tâches)
  const [taskPreset, setTaskPreset] = useState<string>(AUDIT_PLAN_STEP_TASK_EXAMPLES[0]);
  const [taskTitleDraft, setTaskTitleDraft] = useState<string>(AUDIT_PLAN_STEP_TASK_EXAMPLES[0]);
  const [taskAuditorDraft, setTaskAuditorDraft] = useState<string>(userSignature || 'SEK');
  const [taskUnitDraft, setTaskUnitDraft] = useState<AuditPlanTaskUnit>('heure');
  const [taskQuantityDraft, setTaskQuantityDraft] = useState<number>(4);
  const [taskStartDraft, setTaskStartDraft] = useState<string>('2026-01-12');
  const [taskStartHourDraft, setTaskStartHourDraft] = useState<number>(8);
  const [taskPlannedEndDraft, setTaskPlannedEndDraft] = useState<string>('2026-01-12');
  const [taskActualHoursDraft, setTaskActualHoursDraft] = useState<string>('');
  const [taskActualEndDraft, setTaskActualEndDraft] = useState<string>('');

  useEffect(() => {
    if (!selectedStep) return;
    setTaskStartDraft(selectedStep.dateDebut);
    setTaskPlannedEndDraft(selectedStep.dateFin);
    if (selectedMission?.meta.auditeurs.length) {
      setTaskAuditorDraft(selectedMission.meta.auditeurs[0]);
    }
  }, [selectedStep, selectedMission]);

  // Auto-calcul date de fin prévue si quantité/unité change
  const plannedTaskHoursComputed = useMemo(
    () => convertUnitToHours(taskQuantityDraft, taskUnitDraft),
    [taskQuantityDraft, taskUnitDraft]
  );

  const previewVarianceHours = useMemo(() => {
    const parsedActual = Number.parseFloat(taskActualHoursDraft);
    if (!Number.isNaN(parsedActual) && taskActualHoursDraft.trim() !== '') {
      return round2(parsedActual - plannedTaskHoursComputed);
    }
    if (taskActualEndDraft && taskPlannedEndDraft) {
      const daysDelta = computeWorkingDaysBetween(taskPlannedEndDraft, taskActualEndDraft);
      return round2(daysDelta * WORKDAY_HOURS);
    }
    return 0;
  }, [taskActualHoursDraft, plannedTaskHoursComputed, taskActualEndDraft, taskPlannedEndDraft]);

  // État dépliage Gantt Niveau 1 (Mission -> Phase -> Étape -> Auditeur -> Tâches)
  const [expandedGanttKeys, setExpandedGanttKeys] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    if (!selectedMission) return;
    const next = new Set<string>();
    next.add(`m:${selectedMission.node.id}`);
    selectedMission.phases.forEach((p) => {
      next.add(`p:${p.node.id}`);
      p.steps.slice(0, 3).forEach((s) => {
        next.add(`s:${s.node.id}`);
        selectedMission.meta.auditeurs.forEach((aud) => {
          next.add(`a:${s.node.id}:${aud}`);
        });
      });
    });
    setExpandedGanttKeys(next);
  }, [selectedMission?.node.id]);

  const toggleGanttKey = (key: string) => {
    setExpandedGanttKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const expandAllGanttMission = () => {
    if (!selectedMission) return;
    const next = new Set<string>([`m:${selectedMission.node.id}`]);
    selectedMission.phases.forEach((p) => {
      next.add(`p:${p.node.id}`);
      p.steps.forEach((s) => {
        next.add(`s:${s.node.id}`);
        const auds = new Set(s.tasks.map((t) => t.auditor));
        auds.forEach((a) => next.add(`a:${s.node.id}:${a}`));
      });
    });
    setExpandedGanttKeys(next);
  };

  const filteredMissions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return missions.filter((m) => {
      if (scheduleFilter !== 'all' && m.meta.statutProgression !== scheduleFilter) return false;
      if (!q) return true;
      return (
        m.meta.code.toLowerCase().includes(q) ||
        m.node.label.toLowerCase().includes(q) ||
        m.meta.direction.toLowerCase().includes(q) ||
        m.meta.objectif.toLowerCase().includes(q) ||
        m.meta.auditeurs.some((a) => a.toLowerCase().includes(q))
      );
    });
  }, [missions, scheduleFilter, searchQuery]);

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStep) return;
    const safeStart = snapToWorkingDay(taskStartDraft || selectedStep.dateDebut);
    const spanDays = Math.max(1, Math.ceil(plannedTaskHoursComputed / WORKDAY_HOURS));
    const autoEnd = addWorkingDays(safeStart, spanDays - 1);
    const plannedEnd = taskPlannedEndDraft ? snapToWorkingDay(taskPlannedEndDraft) : autoEnd;
    const parsedActual = Number.parseFloat(taskActualHoursDraft);
    const actualHrs =
      !Number.isNaN(parsedActual) && taskActualHoursDraft.trim() !== ''
        ? Math.max(0, round2(parsedActual))
        : undefined;

    onAddTodoTask(selectedStep.node.id, {
      title: taskTitleDraft.trim() || taskPreset,
      auditor: taskAuditorDraft || 'SEK',
      plannedDate: safeStart,
      plannedEndDate: plannedEnd,
      actualEndDate: taskActualEndDraft || undefined,
      plannedStartHour: taskStartHourDraft,
      plannedDurationHours: plannedTaskHoursComputed,
      unit: taskUnitDraft,
      actualHours: actualHrs,
      status: actualHrs !== undefined ? 'done' : 'in-progress',
      crippNormRef: 'Norme 13.6 — Programme de travail',
      methodologyAssessment: 'conforme',
    });
    setTaskActualHoursDraft('');
    setTaskActualEndDraft('');
  };

  const availableAuditorCodes = useMemo(() => {
    const set = new Set<string>(DEFAULT_AUDITOR_PROFILES.map((p) => p.code));
    missions.forEach((m) => {
      if (m.meta.chefMission) set.add(m.meta.chefMission);
      m.meta.auditeurs.forEach((a) => set.add(a));
    });
    return Array.from(set);
  }, [missions]);

  const workloadMatrix = useMemo(
    () => computeAuditorWorkloadMatrix(allPlanMissions),
    [allPlanMissions]
  );

  const advFilteredMissions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = missions.filter((m) => {
      if (scheduleFilter !== 'all' && m.meta.statutProgression !== scheduleFilter) return false;
      if (advFilterExercice !== 'all' && m.meta.exercice !== advFilterExercice) return false;
      if (advFilterRisque !== 'all' && m.meta.risque !== advFilterRisque) return false;
      if (advFilterDirection !== 'all' && m.meta.direction !== advFilterDirection) return false;
      if (
        advFilterAuditor !== 'all' &&
        m.meta.chefMission !== advFilterAuditor &&
        !m.meta.auditeurs.includes(advFilterAuditor)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        m.meta.code.toLowerCase().includes(q) ||
        m.node.label.toLowerCase().includes(q) ||
        m.meta.direction.toLowerCase().includes(q) ||
        m.meta.objectif.toLowerCase().includes(q) ||
        m.meta.auditeurs.some((a) => a.toLowerCase().includes(q))
      );
    });
    return sortPlanMissions(list, sortField, sortDir);
  }, [
    missions,
    scheduleFilter,
    searchQuery,
    advFilterExercice,
    advFilterRisque,
    advFilterDirection,
    advFilterAuditor,
    sortField,
    sortDir,
  ]);

  const dashboardMissions = useMemo(() => {
    return filteredMissions.filter((m) => {
      if (dashboardRiskFilter !== 'all' && m.meta.risque !== dashboardRiskFilter) {
        return false;
      }
      if (dashboardMatrixCell) {
        if (
          m.meta.risque !== dashboardMatrixCell.risk ||
          m.meta.statutProgression !== dashboardMatrixCell.status
        ) {
          return false;
        }
      }
      return true;
    });
  }, [filteredMissions, dashboardRiskFilter, dashboardMatrixCell]);

  const dashMetrics = useMemo(
    () => computeAuditPlanMetrics(dashboardMissions),
    [dashboardMissions]
  );

  const dashStatusSlices = useMemo(
    () => [
      {
        status: 'en-avance' as AuditPlanScheduleStatus,
        label: 'En avance',
        count: dashboardMissions.filter((m) => m.meta.statutProgression === 'en-avance').length,
        color: '#0284C7',
      },
      {
        status: 'normal' as AuditPlanScheduleStatus,
        label: 'Normal',
        count: dashboardMissions.filter((m) => m.meta.statutProgression === 'normal').length,
        color: '#16A34A',
      },
      {
        status: 'en-retard' as AuditPlanScheduleStatus,
        label: 'En retard',
        count: dashboardMissions.filter((m) => m.meta.statutProgression === 'en-retard').length,
        color: '#DC2626',
      },
    ],
    [dashboardMissions]
  );

  const dashWorkloadMatrix = useMemo(
    () => computeAuditorWorkloadMatrix(dashboardMissions),
    [dashboardMissions]
  );

  const dashDirectionSummary = useMemo(() => {
    const map = new Map<
      string,
      {
        direction: string;
        count: number;
        lateCount: number;
        aheadCount: number;
        totalProg: number;
        budgetHours: number;
        actualHours: number;
      }
    >();
    dashboardMissions.forEach((m) => {
      const key = m.meta.direction || 'Non affectée';
      const cur = map.get(key) || {
        direction: key,
        count: 0,
        lateCount: 0,
        aheadCount: 0,
        totalProg: 0,
        budgetHours: 0,
        actualHours: 0,
      };
      cur.count += 1;
      if (m.meta.statutProgression === 'en-retard') cur.lateCount += 1;
      if (m.meta.statutProgression === 'en-avance') cur.aheadCount += 1;
      cur.totalProg += m.meta.progressionPct;
      cur.budgetHours = round2(cur.budgetHours + m.meta.budgetHeures);
      cur.actualHours = round2(cur.actualHours + m.actualTaskHours);
      map.set(key, cur);
    });
    return Array.from(map.values())
      .map((d) => ({
        ...d,
        avgProg: d.count > 0 ? Math.round(d.totalProg / d.count) : 0,
      }))
      .sort((a, b) => b.count - a.count || b.lateCount - a.lateCount);
  }, [dashboardMissions]);

  const initialDashStatusSlices = useMemo(
    () => [
      {
        status: 'en-avance' as AuditPlanScheduleStatus,
        label: 'En avance',
        count: missions.filter((m) => m.meta.statutProgression === 'en-avance').length,
        color: '#0284C7',
      },
      {
        status: 'normal' as AuditPlanScheduleStatus,
        label: 'Normal',
        count: missions.filter((m) => m.meta.statutProgression === 'normal').length,
        color: '#16A34A',
      },
      {
        status: 'en-retard' as AuditPlanScheduleStatus,
        label: 'En retard',
        count: missions.filter((m) => m.meta.statutProgression === 'en-retard').length,
        color: '#DC2626',
      },
    ],
    [missions]
  );

  const initialDashWorkloadMatrix = useMemo(
    () => computeAuditorWorkloadMatrix(missions),
    [missions]
  );

  const initialDashDirectionSummary = useMemo(() => {
    const map = new Map<
      string,
      {
        direction: string;
        count: number;
        lateCount: number;
        aheadCount: number;
        totalProg: number;
        budgetHours: number;
        actualHours: number;
      }
    >();
    missions.forEach((m) => {
      const key = m.meta.direction || 'Non affectée';
      const cur = map.get(key) || {
        direction: key,
        count: 0,
        lateCount: 0,
        aheadCount: 0,
        totalProg: 0,
        budgetHours: 0,
        actualHours: 0,
      };
      cur.count += 1;
      if (m.meta.statutProgression === 'en-retard') cur.lateCount += 1;
      if (m.meta.statutProgression === 'en-avance') cur.aheadCount += 1;
      cur.totalProg += m.meta.progressionPct;
      cur.budgetHours = round2(cur.budgetHours + m.meta.budgetHeures);
      cur.actualHours = round2(cur.actualHours + m.actualTaskHours);
      map.set(key, cur);
    });
    return Array.from(map.values())
      .map((d) => ({
        ...d,
        avgProg: d.count > 0 ? Math.round(d.totalProg / d.count) : 0,
      }))
      .sort((a, b) => b.count - a.count || b.lateCount - a.lateCount);
  }, [missions]);

  const descriptiveStatsSlides = useMemo<DescriptiveStatSlide[]>(() => {
    const totalMissions = missions.length;
    const hoursDelta = round2(metrics.totalActualHours - metrics.totalBudgetHours);
    const hoursRatioPct =
      metrics.totalBudgetHours > 0
        ? Math.round((metrics.totalActualHours / metrics.totalBudgetHours) * 100)
        : 0;
    const tasksPct =
      metrics.totalTasks > 0
        ? Math.round((metrics.doneTasks / metrics.totalTasks) * 100)
        : 0;

    const topDirection = initialDashDirectionSummary[0];
    const overloadedAuditorsCount = initialDashWorkloadMatrix.filter(
      (a) => a.overloadedDays.length > 0
    ).length;

    return [
      {
        id: 'kpi-pilotage',
        category: 'Indicateurs clés · Vue exécutive',
        title: 'Bandeau KPI de Pilotage du Plan annuel',
        natureDescription:
          'Bandeau de 4 cartes synthétiques calculées en temps réel à partir des données initiales non filtrées du plan d’audit.',
        whatItExplains:
          'Il résume en un coup d’œil la volumétrie des missions et risques critiques, la consommation horaire par rapport au budget, l’avancement des tâches auditeurs (base 08h/j) et l’écart moyen de planning.',
        liveSummary: [
          `${metrics.nbMissions} mission(s) actives au plan initial dont ${metrics.criticalCount} classée(s) à risque Critique.`,
          `${metrics.totalActualHours}h pointées sur ${metrics.totalBudgetHours}h budgétées (${hoursRatioPct}% du budget consommé, écart net de ${hoursDelta > 0 ? `+${hoursDelta}h` : `${hoursDelta}h`}).`,
          `${metrics.doneTasks} / ${metrics.totalTasks} tâches auditeurs clôturées (${tasksPct}%), avec un écart moyen de ${metrics.avgVarianceDays > 0 ? `+${metrics.avgVarianceDays} j` : `${metrics.avgVarianceDays} j`}.`,
        ],
        interpretations: [
          {
            label: 'Écart moyen positif (+j) · Ex. +0,25 j',
            tone: 'critical',
            explanation:
              'Signale un glissement calendaire moyen (retard) sur les échéances planifiées. Plus la valeur positive est élevée, plus les missions dérapent par rapport aux dates de fin cibles.',
          },
          {
            label: 'Écart moyen négatif (-j) · Ex. -1,5 j',
            tone: 'negative',
            explanation:
              'Indique une avance calendaire moyenne : les missions progressent plus vite que le calendrier de référence prévu.',
          },
          {
            label: 'Écart nul (0 j) · Équilibre nominal',
            tone: 'positive',
            explanation:
              'La moyenne des missions suit exactement la trajectoire prévue au plan annuel (statut Normal).',
          },
          {
            label: 'Heures pointées vs Budget',
            tone: 'warning',
            explanation:
              'Si Heures pointées > Budget à mi-parcours, un risque de dépassement horaire existe ; si le ratio reste inférieur à l’avancement %, la productivité est favorable.',
          },
        ],
        renderVisual: () => (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="wf-theme-card rounded-xl border border-slate-200 bg-white p-4">
                <div className="text-[11px] font-medium text-slate-500">
                  Missions &amp; Risques critiques
                </div>
                <div className="mt-2 flex items-baseline gap-2.5">
                  <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                    {metrics.nbMissions}
                  </span>
                  <span className="text-xs font-semibold text-red-700 tabular-nums">
                    {metrics.criticalCount} critiques
                  </span>
                </div>
              </div>

              <div className="wf-theme-card rounded-xl border border-slate-200 bg-white p-4">
                <div className="text-[11px] font-medium text-slate-500">
                  Budget / Heures pointées
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                    {metrics.totalActualHours}h
                  </span>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    / {metrics.totalBudgetHours}h ({hoursRatioPct}%)
                  </span>
                </div>
              </div>

              <div className="wf-theme-card rounded-xl border border-slate-200 bg-white p-4">
                <div className="text-[11px] font-medium text-slate-500">
                  Tâches auditeurs (08h/j)
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                    {metrics.doneTasks}/{metrics.totalTasks}
                  </span>
                  <span className="text-xs text-slate-500">
                    clôturées ({tasksPct}%)
                  </span>
                </div>
              </div>

              <div className="wf-theme-card rounded-xl border border-slate-200 bg-white p-4">
                <div className="text-[11px] font-medium text-slate-500">
                  Écart moyen planning
                </div>
                <div className="mt-2 flex flex-wrap items-baseline gap-2">
                  <span
                    className={`font-mono text-2xl font-bold tabular-nums ${
                      metrics.avgVarianceDays > 0
                        ? 'text-red-700'
                        : metrics.avgVarianceDays < 0
                        ? 'text-sky-700'
                        : 'text-emerald-700'
                    }`}
                  >
                    {metrics.avgVarianceDays > 0
                      ? `+${metrics.avgVarianceDays} j`
                      : `${metrics.avgVarianceDays} j`}
                  </span>
                  <span className="text-xs text-slate-500">
                    ({metrics.countLate} en retard · {metrics.countAhead} en avance)
                  </span>
                </div>
              </div>
            </div>
          </div>
        ),
      },
      {
        id: 'statut-donut',
        category: 'Répartition statistique · Graphique en anneau',
        title: 'Répartition par Statut Planning',
        natureDescription:
          'Diagramme en anneau (Donut Chart) ventilant les missions initiales selon trois états exclusifs : En avance, Normal et En retard.',
        whatItExplains:
          'Il mesure la santé globale de tenue des délais du portefeuille d’audit et met en évidence la part exacte des missions en dérive calendaire.',
        liveSummary: [
          `Total initial : ${totalMissions} mission(s) · Avancement moyen pondéré : ${metrics.avgProgressionPct}%.`,
          ...initialDashStatusSlices.map((s) => {
            const pct =
              totalMissions > 0 ? Math.round((s.count / totalMissions) * 100) : 0;
            return `${s.label} : ${s.count} mission(s) soit ${pct}% du plan annuel.`;
          }),
        ],
        interpretations: [
          {
            label: 'État « En avance » (Bleu · Écart < 0j)',
            tone: 'negative',
            explanation:
              'La progression réelle constatée dépasse le rythme attendu à la date du jour : ressources disponibles ou livraison anticipée possible.',
          },
          {
            label: 'État « Normal » (Vert · Écart = 0j)',
            tone: 'positive',
            explanation:
              'La mission respecte les jalons prévus au planning sans dérive ni surcharge anormale.',
          },
          {
            label: 'État « En retard » (Rouge · Écart > 0j)',
            tone: 'critical',
            explanation:
              'Le taux d’avancement réel est inférieur à l’attendu ou la date de fin est dépassée : une action corrective ou un réallocation d’heures est nécessaire.',
          },
        ],
        renderVisual: () => (
          <div className="wf-theme-card rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-slate-900">
                  Répartition par Statut Planning (données initiales)
                </h4>
                <p className="text-[11px] text-slate-500">
                  Ensemble des missions du plan annuel avant filtrage
                </p>
              </div>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                Avancement moyen : {metrics.avgProgressionPct}%
              </span>
            </div>

            <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row">
              <div className="relative h-52 w-52 shrink-0">
                <RechartsResponsiveContainer width="100%" height="100%">
                  <RechartsPieChart>
                    <RechartsPie
                      data={initialDashStatusSlices}
                      dataKey="count"
                      nameKey="label"
                      innerRadius={56}
                      outerRadius={84}
                      paddingAngle={2}
                      isAnimationActive={false}
                    >
                      {initialDashStatusSlices.map((s) => (
                        <RechartsCell key={s.status} fill={s.color} />
                      ))}
                    </RechartsPie>
                    <RechartsTooltip
                      formatter={(val, name) => [
                        `${val ?? 0} mission(s)`,
                        String(name ?? ''),
                      ]}
                    />
                  </RechartsPieChart>
                </RechartsResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                    {totalMissions}
                  </span>
                  <span className="text-[10px] text-slate-500">Missions</span>
                </div>
              </div>

              <div className="w-full min-w-0 flex-1 space-y-2">
                {initialDashStatusSlices.map((s) => {
                  const pct =
                    totalMissions > 0
                      ? Math.round((s.count / totalMissions) * 100)
                      : 0;
                  return (
                    <div
                      key={s.status}
                      className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-sm"
                          style={{ backgroundColor: s.color }}
                          aria-hidden="true"
                        />
                        <span className="font-medium text-slate-800">
                          {s.label}
                        </span>
                      </span>
                      <span className="font-mono font-semibold text-slate-700 tabular-nums">
                        {s.count} ({pct}%)
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ),
      },
      {
        id: 'matrice-risque-statut',
        category: 'Analyse bivariée · Tableau de contingence',
        title: 'Matrice Criticité × Statut Planning',
        natureDescription:
          'Tableau croisé (heatmap) à double entrée mettant en relation le niveau de criticité de la mission (Critique, Élevé, Moyen, Faible) et son statut calendaire.',
        whatItExplains:
          'Elle permet d’identifier immédiatement la zone de danger maximal : les missions de criticité Critique ou Élevée actuellement « En retard ».',
        liveSummary: [
          `Total croisé : ${totalMissions} mission(s) réparties par criticité et statut initial.`,
          `Cellule la plus critique (Critique × En retard) : ${
            missions.filter(
              (m) =>
                m.meta.risque === 'Critique' &&
                m.meta.statutProgression === 'en-retard'
            ).length
          } mission(s).`,
          `Missions critiques sous contrôle (Normal ou En avance) : ${
            missions.filter(
              (m) =>
                m.meta.risque === 'Critique' &&
                m.meta.statutProgression !== 'en-retard'
            ).length
          } mission(s).`,
        ],
        interpretations: [
          {
            label: 'Colonne Rouge (« En retard ») sur ligne Critique / Élevé',
            tone: 'critical',
            explanation:
              'Priorité absolue d’arbitrage : un retard sur un processus critique expose l’organisation et requiert un renfort immédiat.',
          },
          {
            label: 'Colonne Verte (« Normal »)',
            tone: 'positive',
            explanation:
              'Missions respectant le calendrier fixé pour leur niveau d’exposition au risque.',
          },
          {
            label: 'Colonne Bleue (« En avance »)',
            tone: 'negative',
            explanation:
              'Missions ayant pris de l’avance ; les heures économisées peuvent être réallouées aux cellules rouges.',
          },
          {
            label: 'Cellule à 0 (neutre)',
            tone: 'neutral',
            explanation:
              'Aucune mission dans cette combinaison risque × statut sur les données initiales.',
          },
        ],
        renderVisual: () => (
          <div className="wf-theme-card rounded-xl border border-slate-200 bg-white p-4">
            <div>
              <h4 className="text-sm font-semibold text-slate-900">
                Matrice Criticité × Statut Planning (données initiales)
              </h4>
              <p className="text-[11px] text-slate-500">
                Effectif exact par niveau de criticité et état d’avancement
              </p>
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full border-separate border-spacing-1.5 text-xs">
                <thead>
                  <tr className="text-[11px] text-slate-500">
                    <th className="py-1 text-left font-medium">Criticité</th>
                    <th className="py-1 text-center font-medium">En retard</th>
                    <th className="py-1 text-center font-medium">Normal</th>
                    <th className="py-1 text-center font-medium">En avance</th>
                    <th className="py-1 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {(
                    ['Critique', 'Élevé', 'Moyen', 'Faible'] as AuditPlanMissionMeta['risque'][]
                  ).map((riskLevel) => {
                    const rowMissions = missions.filter(
                      (m) => m.meta.risque === riskLevel
                    );
                    if (
                      rowMissions.length === 0 &&
                      (riskLevel === 'Moyen' || riskLevel === 'Faible')
                    ) {
                      return null;
                    }
                    const cols: Array<{
                      status: AuditPlanScheduleStatus;
                      bg: string;
                      text: string;
                    }> = [
                      { status: 'en-retard', bg: '#DC2626', text: '#FFFFFF' },
                      { status: 'normal', bg: '#16A34A', text: '#FFFFFF' },
                      { status: 'en-avance', bg: '#0284C7', text: '#FFFFFF' },
                    ];
                    return (
                      <tr key={riskLevel}>
                        <td className="py-1 pr-2 font-medium text-slate-800">
                          {riskLevel}
                        </td>
                        {cols.map((col) => {
                          const cellCount = rowMissions.filter(
                            (m) => m.meta.statutProgression === col.status
                          ).length;
                          return (
                            <td key={col.status} className="text-center">
                              <div
                                data-semantic-cell="true"
                                style={
                                  cellCount > 0
                                    ? {
                                        backgroundColor: col.bg,
                                        color: col.text,
                                      }
                                    : {
                                        backgroundColor: activeTheme.isDarkSurface
                                          ? '#1F2937'
                                          : '#F1F5F9',
                                        color: activeTheme.isDarkSurface
                                          ? '#94A3B8'
                                          : '#64748B',
                                      }
                                }
                                className="w-full rounded-md py-2 font-mono font-semibold tabular-nums"
                              >
                                {cellCount}
                              </div>
                            </td>
                          );
                        })}
                        <td className="pl-2 text-right font-mono font-semibold text-slate-700 tabular-nums">
                          {rowMissions.length}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ),
      },
      {
        id: 'budget-vs-pointees',
        category: 'Comparaison budgétaire · Diagramme en barres groupées',
        title: 'Budget vs Heures Pointées par Mission',
        natureDescription:
          'Histogramme comparatif à deux barres juxtaposées par mission (Budget alloué vs Heures réellement pointées sur base 08h/j).',
        whatItExplains:
          'Il détecte mission par mission les sous-consommations (manque de pointage ou avance technique) et les dérapages budgétaires.',
        liveSummary: [
          `Volume cumulé initial : ${metrics.totalActualHours}h pointées face à ${metrics.totalBudgetHours}h budgétées.`,
          `Solde global de l’enveloppe : ${
            hoursDelta > 0
              ? `+${hoursDelta}h de dépassement net`
              : `${hoursDelta}h d’enveloppe restante`
          }.`,
          `Nombre de missions affichées dans l’aperçu : ${Math.min(12, missions.length)} sur ${missions.length}.`,
        ],
        interpretations: [
          {
            label: 'Barre « Pointées » > Barre « Budget » (écart +h)',
            tone: 'critical',
            explanation:
              'La mission consomme davantage de jours-homme que prévu : risque de surcoût ou de dérive de périmètre.',
          },
          {
            label: 'Barre « Pointées » < Barre « Budget » (écart -h)',
            tone: 'negative',
            explanation:
              'Soit la mission avance sous budget (efficience), soit les travaux/pointages ne sont pas encore totalement engagés.',
          },
          {
            label: 'Équilibre Budget ≈ Pointées à 100% d’avancement',
            tone: 'positive',
            explanation:
              'Le chiffrage initial de charge (08h/j) correspond fidèlement à l’effort réel terrain.',
          },
        ],
        renderVisual: () => (
          <div className="wf-theme-card rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-slate-900">
                  Budget vs Heures Pointées par Mission
                </h4>
                <p className="text-[11px] text-slate-500">
                  Comparatif base horaire (08h/j) sur les missions initiales
                </p>
              </div>
              <span className="font-mono text-xs text-slate-600 tabular-nums">
                {metrics.totalActualHours}h / {metrics.totalBudgetHours}h
              </span>
            </div>
            <div className="mt-3 h-64 w-full">
              <RechartsResponsiveContainer width="100%" height="100%">
                <RechartsBarChart
                  data={missions.slice(0, 12).map((m) => ({
                    code: m.meta.code,
                    budget: m.meta.budgetHeures,
                    actual: m.actualTaskHours,
                  }))}
                  margin={{ top: 8, right: 12, left: -10, bottom: 16 }}
                >
                  <RechartsCartesianGrid strokeDasharray="3 3" vertical={false} />
                  <RechartsXAxis
                    dataKey="code"
                    tick={{ fontSize: 10 }}
                    angle={-25}
                    textAnchor="end"
                    height={44}
                  />
                  <RechartsYAxis tick={{ fontSize: 10 }} />
                  <RechartsTooltip />
                  <RechartsBar
                    dataKey="budget"
                    name="Budget (h)"
                    fill={activeTheme.isLight ? '#94A3B8' : '#64748B'}
                    radius={[3, 3, 0, 0]}
                    isAnimationActive={false}
                  />
                  <RechartsBar
                    dataKey="actual"
                    name="Pointées (h)"
                    fill={
                      activeTheme.swatchHex === '#FFFFFF'
                        ? '#0F172A'
                        : activeTheme.swatchHex
                    }
                    radius={[3, 3, 0, 0]}
                    isAnimationActive={false}
                  />
                </RechartsBarChart>
              </RechartsResponsiveContainer>
            </div>
          </div>
        ),
      },
      {
        id: 'charge-auditeurs',
        category: 'Capacité des ressources · Référentiel 08h/j',
        title: 'Charge & Performance Auditeurs (08h/j)',
        natureDescription:
          'Classement individuel par auditeur comparant le total des heures pointées au volume d’heures planifiées et recensant les journées en surcharge (>08h/j).',
        whatItExplains:
          'Il révèle les goulots d’étranglement humains, la sous-utilisation ou la sur-allocation sur une même journée ouvrée.',
        liveSummary: [
          `${initialDashWorkloadMatrix.length} auditeur(s) mobilisé(s) sur les missions initiales du plan.`,
          `${overloadedAuditorsCount} auditeur(s) présentent au moins une journée en surcharge (>08h/j).`,
        ],
        interpretations: [
          {
            label: 'Écart positif (+Xh en rouge)',
            tone: 'critical',
            explanation:
              'L’auditeur a pointé plus d’heures que prévu : risque d’épuisement ou de sous-estimation des tâches affectées.',
          },
          {
            label: 'Écart négatif (-Xh en bleu)',
            tone: 'negative',
            explanation:
              'Heures pointées inférieures au planifié : marge disponible ou tâches planifiées non encore exécutées.',
          },
          {
            label: 'Écart nul (0h en vert) & 0 j >08h',
            tone: 'positive',
            explanation:
              'Planification équilibrée sans dépassement journalier au-delà de la capacité standard de 08h/j.',
          },
          {
            label: 'Indicateur « X j >08h »',
            tone: 'warning',
            explanation:
              'Nombre de jours calendaires où le cumul des tâches simultanées de l’auditeur excède 8 heures.',
          },
        ],
        renderVisual: () => (
          <div className="wf-theme-card rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-slate-900">
                  Charge &amp; Performance Auditeurs (08h/j)
                </h4>
                <p className="text-[11px] text-slate-500">
                  Heures pointées vs planifiées sur les données initiales
                </p>
              </div>
              <span className="font-mono text-[11px] text-slate-500">
                {initialDashWorkloadMatrix.length} auditeur(s)
              </span>
            </div>
            <div className="mt-3 max-h-64 space-y-2.5 overflow-y-auto pr-1">
              {initialDashWorkloadMatrix.length === 0 ? (
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-6 text-center text-xs text-slate-500">
                  Aucune charge auditeur sur le périmètre initial.
                </div>
              ) : (
                initialDashWorkloadMatrix.map((aud) => {
                  const varianceHours = round2(
                    aud.totalActualHours - aud.totalPlannedHours
                  );
                  const utilizationPct =
                    aud.totalPlannedHours > 0
                      ? Math.min(
                          100,
                          Math.round(
                            (aud.totalActualHours / aud.totalPlannedHours) * 100
                          )
                        )
                      : 0;
                  return (
                    <div
                      key={aud.auditor}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="font-mono font-bold text-slate-900">
                            {aud.auditor}
                          </span>
                          <span className="truncate text-[11px] text-slate-500">
                            {aud.missionsCount} mission(s)
                            {aud.overloadedDays.length > 0
                              ? ` · ${aud.overloadedDays.length} j >08h`
                              : ''}
                          </span>
                        </div>
                        <div className="shrink-0 font-mono text-[11px] tabular-nums">
                          <span className="font-semibold text-slate-900">
                            {aud.totalActualHours}h
                          </span>
                          <span className="text-slate-500">
                            {' '}
                            / {aud.totalPlannedHours}h
                          </span>{' '}
                          <span
                            className={
                              varianceHours > 0
                                ? 'font-semibold text-red-700'
                                : varianceHours < 0
                                ? 'font-semibold text-sky-700'
                                : 'font-semibold text-emerald-700'
                            }
                          >
                            (
                            {varianceHours > 0
                              ? `+${varianceHours}h`
                              : `${varianceHours}h`}
                            )
                          </span>
                        </div>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          data-semantic-cell="true"
                          className="h-full rounded-full"
                          style={{
                            width: `${utilizationPct}%`,
                            backgroundColor:
                              activeTheme.swatchHex === '#FFFFFF'
                                ? '#0F172A'
                                : activeTheme.swatchHex,
                          }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        ),
      },
      {
        id: 'synthese-directions',
        category: 'Ventilation organisationnelle · Tableau récapitulatif',
        title: 'Avancement par Direction auditée',
        natureDescription:
          'Tableau agrégé regroupant les missions initiales par direction auditée avec effectif, avancement moyen (%), heures réelles/budget et nombre de retards.',
        whatItExplains:
          'Il montre quelles entités ou directions concentrent le volume d’audit et les éventuels retards de restitution.',
        liveSummary: [
          `${initialDashDirectionSummary.length} direction(s) couverte(s) sur les données initiales.`,
          topDirection
            ? `Direction la plus auditée : ${topDirection.direction} (${topDirection.count} mission(s), ${topDirection.avgProg}% d’avancement moyen).`
            : 'Aucune direction renseignée.',
        ],
        interpretations: [
          {
            label: 'Colonne Retards = 0 (en vert)',
            tone: 'positive',
            explanation:
              'Toutes les missions rattachées à cette direction sont dans les délais (statut Normal ou En avance).',
          },
          {
            label: 'Colonne Retards > 0 (en rouge)',
            tone: 'critical',
            explanation:
              'Au moins une mission de la direction accuse un retard : un point de coordination avec le management de la direction est recommandé.',
          },
          {
            label: 'Ratio Heures (Réel / Bud.) & Avancement (%)',
            tone: 'neutral',
            explanation:
              'Comparer le % d’avancement moyen à la part d’heures consommées permet d’évaluer l’efficience par entité auditée.',
          },
        ],
        renderVisual: () => (
          <div className="wf-theme-card overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-4 py-3">
              <h4 className="text-sm font-semibold text-slate-900">
                Avancement par Direction auditée (données initiales)
              </h4>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead
                  style={{
                    backgroundColor: activeTheme.tableHeadBg,
                    color: activeTheme.tableHeadText,
                  }}
                  className="wf-table-head-row text-[11px] font-semibold"
                >
                  <tr>
                    <th className="px-3 py-2">Direction</th>
                    <th className="px-3 py-2 text-right">Missions</th>
                    <th className="px-3 py-2 text-right">Avanc. moy.</th>
                    <th className="px-3 py-2 text-right">Heures (Réel/Bud.)</th>
                    <th className="px-3 py-2 text-right">Retards</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {initialDashDirectionSummary.map((dir) => (
                    <tr key={dir.direction} className="hover:bg-slate-50">
                      <td className="px-3 py-2 font-medium text-slate-800">
                        {dir.direction}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">
                        {dir.count}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">
                        {dir.avgProg}%
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-[11px] text-slate-600 tabular-nums">
                        {dir.actualHours}h / {dir.budgetHours}h
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">
                        <span
                          className={
                            dir.lateCount > 0
                              ? 'font-semibold text-red-700'
                              : 'text-emerald-700'
                          }
                        >
                          {dir.lateCount}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ),
      },
      {
        id: 'gantt-etats-avancement',
        category: 'Gantt & États d’avancement · Niveaux 1 & 2',
        title: 'Gantt Planning & États d’avancement des missions',
        natureDescription:
          'Frise chronologique annuelle (Niv. 2) et détaillée par phase/étape/tâche (Niv. 1) comparant la période planifiée, l’avancement % et la date de fin réelle constatée.',
        whatItExplains:
          'Elle visualise l’étalement des missions sur l’exercice et quantifie les écarts calendaires en jours ouvrés (+j / -j / 0j) par rapport aux dates cibles.',
        liveSummary: [
          `${totalMissions} mission(s) positionnées sur le calendrier annuel (${metrics.countAhead} en avance, ${metrics.countNormal} normales, ${metrics.countLate} en retard).`,
          `Avancement global pondéré des états de mission : ${metrics.avgProgressionPct}% · Écart moyen : ${
            metrics.avgVarianceDays > 0
              ? `+${metrics.avgVarianceDays} j`
              : `${metrics.avgVarianceDays} j`
          }.`,
        ],
        interpretations: [
          {
            label: 'Barre Bleue · Statut « En avance » (-Xj)',
            tone: 'negative',
            explanation:
              'Écart négatif en jours : la mission progresse ou se clôture plus tôt que la date de fin prévue.',
          },
          {
            label: 'Barre Verte · Statut « Normal » (0j)',
            tone: 'positive',
            explanation:
              'La mission respecte exactement le calendrier planifié (0 jour de glissement).',
          },
          {
            label: 'Barre Rouge · Statut « En retard » (+Xj)',
            tone: 'critical',
            explanation:
              'Écart positif en jours : dépassement ou retard d’exécution nécessitant un rééquilibrage des tâches 08h/j.',
          },
          {
            label: 'Pourcentage d’avancement (0% → 100%)',
            tone: 'neutral',
            explanation:
              'Taux consolidé à partir des 17 étapes CRIPP et du pointage horaire réel de l’équipe.',
          },
        ],
        renderVisual: () => {
          const months = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];
          const getMonth = (iso: string) => {
            const m = Number.parseInt((iso || '').slice(5, 7), 10);
            return Number.isFinite(m) && m >= 1 && m <= 12 ? m - 1 : 0;
          };
          return (
            <div className="wf-theme-card overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                <h4 className="text-sm font-semibold text-slate-900">
                  Gantt &amp; États d’avancement ({totalMissions} missions initiales)
                </h4>
                <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                  Avanc. moy. {metrics.avgProgressionPct}%
                </span>
              </div>
              <div className="overflow-x-auto">
                <div className="min-w-[640px]">
                  <div
                    style={{
                      backgroundColor: activeTheme.tableHeadBg,
                      color: activeTheme.tableHeadText,
                    }}
                    className="wf-table-head-row grid grid-cols-12 border-b text-[10px] font-semibold"
                  >
                    <div className="col-span-4 px-3 py-1.5">Mission</div>
                    <div className="col-span-2 px-2 py-1.5 text-right">Avanc. / Écart</div>
                    <div className="col-span-6 grid grid-cols-12 px-1 py-1.5 text-center">
                      {months.map((mo) => (
                        <span key={mo}>{mo}</span>
                      ))}
                    </div>
                  </div>
                  <div className="max-h-64 divide-y divide-slate-200 overflow-y-auto">
                    {missions.slice(0, 12).map((m) => {
                      const sMo = getMonth(m.meta.dateDebut);
                      const eMo = Math.max(sMo, getMonth(m.meta.dateFinReelle || m.meta.dateFinPrevue));
                      const barBg =
                        m.meta.statutProgression === 'en-retard'
                          ? '#DC2626'
                          : m.meta.statutProgression === 'en-avance'
                          ? '#0284C7'
                          : '#16A34A';
                      return (
                        <div key={m.node.id} className="grid grid-cols-12 items-center text-[11px]">
                          <div className="col-span-4 truncate px-3 py-2 font-medium text-slate-800">
                            <span className="font-mono font-semibold text-slate-900">{m.meta.code}</span>{' '}
                            <span className="text-slate-600">{m.node.label.replace(`${m.meta.code} · `, '')}</span>
                          </div>
                          <div className="col-span-2 px-2 py-2 text-right font-mono text-[10px] tabular-nums">
                            <span className="font-semibold text-slate-900">{m.meta.progressionPct}%</span>{' '}
                            <span
                              className={
                                m.meta.statutProgression === 'en-retard'
                                  ? 'text-red-700 font-semibold'
                                  : m.meta.statutProgression === 'en-avance'
                                  ? 'text-sky-700 font-semibold'
                                  : 'text-emerald-700 font-semibold'
                              }
                            >
                              ({m.meta.ecartJours > 0 ? `+${m.meta.ecartJours}j` : `${m.meta.ecartJours}j`})
                            </span>
                          </div>
                          <div className="col-span-6 grid grid-cols-12 items-center gap-0.5 px-1 py-2">
                            {months.map((mo, idx) => {
                              const active = idx >= sMo && idx <= eMo;
                              return (
                                <div key={mo} className="h-3.5 px-0.5">
                                  {active && (
                                    <div
                                      data-semantic-cell="true"
                                      style={{ backgroundColor: barBg }}
                                      className="h-full w-full rounded-xs"
                                    />
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          );
        },
      },
    ];
  }, [
    missions,
    metrics,
    initialDashStatusSlices,
    initialDashWorkloadMatrix,
    initialDashDirectionSummary,
    activeTheme,
  ]);

  const ganttAnnualYear = useMemo(() => {
    const yrs = new Set(filteredMissions.map((m) => m.meta.exercice).filter(Boolean));
    if (yrs.size === 1) return Array.from(yrs)[0];
    return selectedMission?.meta.exercice || '2026';
  }, [filteredMissions, selectedMission?.meta.exercice]);

  const missionLinkColor = activeTheme.isDarkSurface ? '#7DD3FC' : activeTheme.primaryBtnBg;

  const renderThemeDropdownMenu = (anchor: 'header' | 'gantt-mission' | 'gantt-annuel') => {
    if (themeMenuAnchor !== anchor) return null;
    return (
      <div
        role="menu"
        aria-label="Choisir un thème Plan d'audit & Gantt"
        className="wf-theme-popover absolute right-0 top-full z-50 mt-1.5 w-64 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl"
      >
        <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
          Thèmes Plan d&apos;audit &amp; Gantt
        </div>
        <div className="max-h-72 overflow-y-auto space-y-0.5">
          {WORKFLOW_THEMES.map((t) => {
            const isSelected = t.id === activeTheme.id;
            return (
              <button
                key={t.id}
                type="button"
                role="menuitemradio"
                aria-checked={isSelected}
                onClick={() => handleSelectTheme(t.id)}
                className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-slate-100 font-semibold text-slate-900'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span
                  className="h-3.5 w-3.5 shrink-0 rounded-full border"
                  style={{
                    backgroundColor: t.swatchHex,
                    borderColor: t.swatchBorderHex,
                  }}
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1 truncate">{t.label}</span>
                {isSelected && (
                  <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <section
      ref={panelContainerRef}
      data-demo-id="audit-plan-panel-root"
      aria-label="Workflow Plan annuel d’audit"
      style={{
        backgroundColor: activeTheme.appBg,
        color: activeTheme.textPrimary,
        borderColor: activeTheme.surfaceBorder,
      }}
      className={`wf-themed-scope wf-dashboard-shell flex min-h-0 flex-1 flex-col ${
        isFullscreen
          ? 'fixed inset-0 z-[75] overflow-y-auto rounded-none border-0'
          : compact
          ? 'overflow-hidden border-b lg:border-b-0 lg:border-r'
          : 'min-h-[calc(100vh-98px)] rounded-xl border shadow-xs'
      }`}
    >
      {/* En-tête unifié 1 ligne : Titre + Métadonnées + Dashboard + Thème + Menu & Recherche + Fermer */}
      <div
        style={{
          backgroundColor: activeTheme.topBarBg,
          color: activeTheme.topBarText,
          borderBottomColor: activeTheme.topBarBorder,
        }}
        className="shrink-0 border-b px-4 py-2.5 transition-colors"
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium opacity-90">
              <CalendarRange
                className="h-3.5 w-3.5 shrink-0"
                style={{ color: activeTheme.isLight ? activeTheme.primaryBtnBg : '#7DD3FC' }}
                aria-hidden="true"
              />
              <span>
                Plan annuel d&apos;audit · Exercice {selectedMission?.meta.exercice || '2026'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {metrics.nbMissions} missions
              </span>
              {mode !== 'integrale' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {metrics.avgProgressionPct}% avancement
                  </span>
                  <span aria-hidden="true">·</span>
                  <span
                    data-semantic-cell="true"
                    className={`font-mono tabular-nums ${
                      activeTheme.isLight
                        ? metrics.totalVarianceHours > 0
                          ? 'text-red-700'
                          : 'text-emerald-700'
                        : 'text-amber-300'
                    }`}
                  >
                    {metrics.totalVarianceHours > 0
                      ? `+${metrics.totalVarianceHours}h`
                      : `${metrics.totalVarianceHours}h`}
                  </span>
                </>
              )}
            </div>
            <h2 className="mt-0.5 truncate font-display text-sm sm:text-base font-semibold">
              {mode === 'dashboard'
                ? `Dashboard Pilotage — Plan annuel d’audit (${ganttAnnualYear})`
                : mode === 'integrale'
                ? `Détail du plan — ${selectedMission?.node.label || 'Mission'}`
                : mode === 'gantt-annuel'
                ? `Gantt Plan annuel d’audit — Exercice ${ganttAnnualYear}`
                : mode === 'gantt-mission'
                ? `Gantt par Mission — ${selectedMission?.meta.code || 'Multi-Niveau'}`
                : mode === 'add-mission'
                ? 'Ajouter une nouvelle mission d’audit (17 étapes CRIPP auto)'
                : mode === 'import-excel'
                ? 'Importer / Intégrer un Plan annuel depuis Excel ou CSV'
                : mode === 'new-exercice'
                ? 'Initialiser un nouvel exercice du Plan annuel d’audit'
                : mode === 'edit-all'
                ? 'Modification complète des données de la mission'
                : mode === 'equipe'
                ? 'Affectation équipe d’auditeurs & Charge quotidienne 08h/j'
                : mode === 'replanifier'
                ? 'Replanification en cascade (Phases, 17 Étapes & Gantts)'
                : mode === 'steps-crud'
                ? 'Gestion CRUD des étapes & diligences de la mission'
                : mode === 'add-rubrique'
                ? 'Ajouter une rubrique / colonne personnalisée au Plan d’audit'
                : mode === 'filter-sort'
                ? 'Filtrage avancé, Tri multi-critères & Actions groupées'
                : 'Pilotage Plan d’Audit Annuel, Planification 08h/j & Gantt Multi-Niveau'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                applyUserMode(mode === 'dashboard' ? 'gantt-annuel' : 'dashboard');
                setShowMenuRecherche(false);
              }}
              style={
                mode === 'dashboard'
                  ? {
                      backgroundColor: activeTheme.primaryBtnBg,
                      color: activeTheme.primaryBtnText,
                      borderColor: activeTheme.primaryBtnBorder,
                    }
                  : {
                      backgroundColor: activeTheme.topBarBtnBg,
                      color: activeTheme.topBarBtnText,
                      borderColor: activeTheme.topBarBtnBorder,
                    }
              }
              title={
                mode === 'dashboard'
                  ? 'Passer au Gantt Plan annuel'
                  : 'Ouvrir le Dashboard Plan d’audit'
              }
              className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BarChart3 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Dashboard</span>
            </button>

            <div className="relative" ref={headerThemeRef}>
              <button
                type="button"
                aria-expanded={themeMenuAnchor === 'header'}
                aria-haspopup="menu"
                onClick={() =>
                  setThemeMenuAnchor((prev) => (prev === 'header' ? null : 'header'))
                }
                style={{
                  backgroundColor: activeTheme.topBarBtnBg,
                  color: activeTheme.topBarBtnText,
                  borderColor: activeTheme.topBarBtnBorder,
                }}
                title="Changer le thème du Plan d’audit et du Gantt"
                className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full border"
                  style={{
                    backgroundColor: activeTheme.swatchHex,
                    borderColor: activeTheme.swatchBorderHex,
                  }}
                  aria-hidden="true"
                />
                <Palette className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">{activeTheme.label}</span>
                <ChevronDown
                  className={`h-3 w-3 transition-transform ${
                    themeMenuAnchor === 'header' ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
              {renderThemeDropdownMenu('header')}
            </div>

            <button
              type="button"
              onClick={() => {
                setShowDescriptiveStats(true);
                setShowMenuRecherche(false);
              }}
              style={{
                backgroundColor: activeTheme.primaryBtnBg,
                color: activeTheme.primaryBtnText,
                borderColor: activeTheme.primaryBtnBorder,
              }}
              title="Ouvrir le guide Statistique descriptive"
              className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Statistique descriptive</span>
            </button>

            <div ref={menuRechercheRef} className="relative">
              <button
                type="button"
                aria-expanded={showMenuRecherche}
                onClick={() => setShowMenuRecherche((v) => !v)}
                style={
                  showMenuRecherche || searchQuery.trim().length > 0 || scheduleFilter !== 'all'
                    ? {
                        backgroundColor: activeTheme.primaryBtnBg,
                        color: activeTheme.primaryBtnText,
                        borderColor: activeTheme.primaryBtnBorder,
                      }
                    : {
                        backgroundColor: activeTheme.topBarBtnBg,
                        color: activeTheme.topBarBtnText,
                        borderColor: activeTheme.topBarBtnBorder,
                      }
                }
                className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Menu className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Menu &amp; Recherche</span>
                {(searchQuery.trim().length > 0 || scheduleFilter !== 'all') && (
                  <span className="rounded bg-white/20 px-1 font-mono text-[10px]">
                    filtre
                  </span>
                )}
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${
                    showMenuRecherche ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {showMenuRecherche && (
                <div
                  role="menu"
                  aria-label="Menu et recherche du Plan annuel d’audit"
                  style={{
                    backgroundColor: activeTheme.surfaceBg,
                    color: activeTheme.textPrimary,
                    borderColor: activeTheme.surfaceBorder,
                  }}
                  className="wf-theme-popover absolute right-0 top-full z-50 mt-1.5 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border text-xs shadow-2xl"
                >
                  {/* Recherche & Sélecteurs verticaux en tête de liste */}
                  <div
                    style={{ borderBottomColor: activeTheme.surfaceBorder }}
                    className="space-y-2 border-b p-2.5"
                  >
                    <div className="relative">
                      <Search
                        className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 opacity-60"
                        aria-hidden="true"
                      />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Rechercher mission, code, direction, auditeur..."
                        aria-label="Filtrer les missions du plan d’audit"
                        style={{
                          backgroundColor: activeTheme.surfaceMutedBg,
                          color: activeTheme.textPrimary,
                          borderColor: activeTheme.surfaceBorder,
                        }}
                        className="w-full rounded-md border py-1.5 pr-7 pl-8 text-xs focus:outline-2 focus:outline-blue-500"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          aria-label="Effacer la recherche"
                          className="absolute top-1/2 right-2 -translate-y-1/2 opacity-70 hover:opacity-100 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <select
                      value={scheduleFilter}
                      onChange={(e) =>
                        setScheduleFilter(e.target.value as 'all' | AuditPlanScheduleStatus)
                      }
                      aria-label="Filtrer par état de progression"
                      style={{
                        backgroundColor: activeTheme.surfaceMutedBg,
                        color: activeTheme.textPrimary,
                        borderColor: activeTheme.surfaceBorder,
                      }}
                      className="w-full rounded-md border px-2.5 py-1.5 text-xs"
                    >
                      <option value="all">Tous les états ({missions.length})</option>
                      <option value="en-avance">En avance ({metrics.countAhead})</option>
                      <option value="normal">Progression normale ({metrics.countNormal})</option>
                      <option value="en-retard">En retard ({metrics.countLate})</option>
                    </select>

                    {missions.length > 0 && (
                      <select
                        aria-label="Aller à une mission"
                        value={selectedMission?.node.id || ''}
                        onChange={(e) => {
                          setSelectedMissionId(e.target.value);
                          setShowMenuRecherche(false);
                        }}
                        style={{
                          backgroundColor: activeTheme.surfaceMutedBg,
                          color: activeTheme.textPrimary,
                          borderColor: activeTheme.surfaceBorder,
                        }}
                        className="w-full rounded-md border px-2.5 py-1.5 text-xs"
                      >
                        {missions.map((m) => (
                          <option key={m.node.id} value={m.node.id}>
                            {m.meta.code} · {m.node.label.replace(`${m.meta.code} · `, '')}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  {/* Liste verticale ordonnée */}
                  <div className="max-h-[min(520px,70vh)] overflow-y-auto">
                    {/* Vues principales */}
                    <div
                      role="tablist"
                      aria-label="Vues du Plan annuel d'audit"
                      style={{ borderBottomColor: activeTheme.surfaceBorder }}
                      className="border-b py-1"
                    >
                      <div
                        style={{ color: activeTheme.textSecondary }}
                        className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider"
                      >
                        Vues du Plan d&apos;audit
                      </div>
                      {(
                        [
                          { id: 'dashboard', label: 'Dashboard Plan d’audit', icon: BarChart3 },
                          { id: 'integrer', label: 'Intégrer le plan d’audit', icon: FileSpreadsheet },
                          { id: 'integrale', label: 'Plan d’audit intégrale', icon: FolderKanban },
                          { id: 'planification', label: 'Planification des tâches', icon: ListTodo },
                          { id: 'gantt-mission', label: 'Gantt par Mission (Niv. 1)', icon: Layers },
                          { id: 'gantt-annuel', label: 'Gantt Plan annuel (Niv. 2)', icon: GanttChart },
                        ] as Array<{
                          id: AuditPlanPanelMode;
                          label: string;
                          icon: React.ComponentType<{ className?: string }>;
                        }>
                      ).map((tab) => {
                        const Icon = tab.icon;
                        const isActive = mode === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            onClick={() => {
                              applyUserMode(tab.id);
                              setShowMenuRecherche(false);
                            }}
                            style={
                              isActive
                                ? { backgroundColor: activeTheme.surfaceMutedBg }
                                : undefined
                            }
                            className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition-colors cursor-pointer ${
                              activeTheme.isDarkSurface
                                ? 'hover:bg-white/10'
                                : 'hover:bg-black/5'
                            }`}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <Icon className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden="true" />
                              <span className={`truncate ${isActive ? 'font-semibold' : ''}`}>
                                {tab.label}
                              </span>
                            </span>
                            {isActive && (
                              <Check
                                className="h-3.5 w-3.5 shrink-0"
                                style={{ color: activeTheme.primaryBtnBg }}
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        );
                      })}

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setShowDescriptiveStats(true);
                          setShowMenuRecherche(false);
                        }}
                        className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left font-medium transition-colors cursor-pointer ${
                          activeTheme.isDarkSurface ? 'hover:bg-white/10' : 'hover:bg-black/5'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <BookOpen
                            className="h-3.5 w-3.5 shrink-0"
                            style={{ color: activeTheme.primaryBtnBg }}
                            aria-hidden="true"
                          />
                          <span>Statistique descriptive</span>
                        </span>
                        <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-50" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          if (mode !== 'dashboard') applyUserMode('dashboard');
                          setShowDashboardSettings(true);
                          setShowMenuRecherche(false);
                        }}
                        className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left font-medium transition-colors cursor-pointer ${
                          activeTheme.isDarkSurface ? 'hover:bg-white/10' : 'hover:bg-black/5'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <SlidersHorizontal
                            className="h-3.5 w-3.5 shrink-0"
                            style={{ color: activeTheme.primaryBtnBg }}
                            aria-hidden="true"
                          />
                          <span>Paramètres du Dashboard</span>
                        </span>
                        <span className="font-mono text-[10px] opacity-70 tabular-nums">
                          {dashVisibleCount}/{dashTotalCount}
                        </span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          void toggleFullscreen();
                          setShowMenuRecherche(false);
                        }}
                        className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left font-medium transition-colors cursor-pointer ${
                          activeTheme.isDarkSurface ? 'hover:bg-white/10' : 'hover:bg-black/5'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          {isFullscreen ? (
                            <Minimize2 className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden="true" />
                          ) : (
                            <Maximize2 className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden="true" />
                          )}
                          <span>{isFullscreen ? 'Quitter plein écran' : 'Mode plein écran'}</span>
                        </span>
                      </button>
                    </div>

                    {/* Actions CRUD & Pilotage */}
                    <div className="py-1">
                      <div
                        style={{ color: activeTheme.textSecondary }}
                        className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider"
                      >
                        Actions &amp; Pilotage
                      </div>
                      {(
                        [
                          { id: 'add-mission', label: '+ Mission', icon: Plus },
                          { id: 'import-excel', label: 'Importer Excel/CSV', icon: Upload },
                          { id: 'new-exercice', label: 'Nouvel exercice', icon: CalendarPlus },
                          { id: 'edit-all', label: 'Édition globale', icon: SquarePen },
                          { id: 'equipe', label: 'Équipe 08h/j', icon: Users },
                          { id: 'replanifier', label: 'Replanifier cascade', icon: RefreshCw },
                          { id: 'steps-crud', label: 'Étapes (CRUD)', icon: Layers },
                          { id: 'add-rubrique', label: '+ Rubrique', icon: Hash },
                          { id: 'filter-sort', label: 'Filtrer, Trier & Export', icon: Filter },
                        ] as Array<{
                          id: AuditPlanPanelMode;
                          label: string;
                          icon: React.ComponentType<{ className?: string }>;
                        }>
                      ).map((btn) => {
                        const Icon = btn.icon;
                        const isActive = mode === btn.id;
                        return (
                          <button
                            key={btn.id}
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              applyUserMode(btn.id);
                              setShowMenuRecherche(false);
                            }}
                            style={
                              isActive
                                ? { backgroundColor: activeTheme.surfaceMutedBg }
                                : undefined
                            }
                            className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition-colors cursor-pointer ${
                              activeTheme.isDarkSurface
                                ? 'hover:bg-white/10'
                                : 'hover:bg-black/5'
                            }`}
                          >
                            <span className="flex items-center gap-2.5">
                              <Icon className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden="true" />
                              <span className={isActive ? 'font-semibold' : ''}>{btn.label}</span>
                            </span>
                            {isActive && (
                              <Check
                                className="h-3.5 w-3.5 shrink-0"
                                style={{ color: activeTheme.primaryBtnBg }}
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        );
                      })}

                      {selectedMission && onDuplicatePlanMission && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            const dupId = onDuplicatePlanMission(selectedMission.node.id);
                            if (dupId) {
                              setSelectedMissionId(dupId);
                              setMode('integrale');
                              setLocalBanner(`Mission ${selectedMission.meta.code} dupliquée.`);
                            }
                            setShowMenuRecherche(false);
                          }}
                          className={`flex w-full items-center gap-2.5 px-3 py-2 text-left transition-colors cursor-pointer ${
                            activeTheme.isDarkSurface
                              ? 'hover:bg-white/10'
                              : 'hover:bg-black/5'
                          }`}
                        >
                          <CopyPlus className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden="true" />
                          <span>Dupliquer mission</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <ThematicNavMenu
              compact
              align="right"
              surfaceTone={activeTheme.isDarkSurface ? 'dark' : 'light'}
              overrideDestination={(() => {
                if (showDescriptiveStats) return 'plan-stats' as NavDestinationId;
                if (mode === 'dashboard') return 'plan-dashboard';
                if (mode === 'integrale') return 'plan-integrale';
                if (mode === 'planification' || mode === 'equipe') return 'plan-tasks';
                if (mode === 'gantt-mission') return 'plan-gantt-mission';
                if (mode === 'gantt-annuel') return 'plan-gantt-annuel';
                return 'plan-integrer';
              })()}
              onBeforeNavigate={() => {
                if (isFullscreen) {
                  void toggleFullscreen();
                }
                if (compact) {
                  onClose?.();
                }
              }}
            />

            {mode === 'dashboard' && (
              <button
                type="button"
                onClick={() => {
                  setShowDashboardSettings(true);
                  setShowMenuRecherche(false);
                }}
                aria-label="Paramètres des composants du dashboard"
                title="Afficher ou masquer les composants du dashboard"
                style={{
                  backgroundColor: activeTheme.topBarBtnBg,
                  color: activeTheme.topBarBtnText,
                  borderColor: activeTheme.topBarBtnBorder,
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden lg:inline">Paramètres</span>
                <span className="font-mono text-[10px] opacity-75 tabular-nums">
                  {dashVisibleCount}/{dashTotalCount}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              aria-pressed={isFullscreen}
              aria-label={isFullscreen ? 'Quitter le mode plein écran' : 'Passer en mode plein écran'}
              title={isFullscreen ? 'Quitter plein écran (Échap)' : 'Afficher en plein écran'}
              style={
                isFullscreen
                  ? {
                      backgroundColor: activeTheme.primaryBtnBg,
                      color: activeTheme.primaryBtnText,
                      borderColor: activeTheme.primaryBtnBorder,
                    }
                  : {
                      backgroundColor: activeTheme.topBarBtnBg,
                      color: activeTheme.topBarBtnText,
                      borderColor: activeTheme.topBarBtnBorder,
                    }
              }
              className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              <span className="hidden md:inline">
                {isFullscreen ? 'Quitter plein écran' : 'Plein écran'}
              </span>
            </button>

            {compact && onOpenFullPage && (
              <button
                type="button"
                onClick={() =>
                  onOpenFullPage(mode, selectedMission?.node.id, selectedStepId || undefined)
                }
                aria-label="Ouvrir cette vue en pleine page"
                title="Ouvrir dans l'onglet dédié"
                style={{
                  backgroundColor: activeTheme.topBarBtnBg,
                  color: activeTheme.topBarBtnText,
                  borderColor: activeTheme.topBarBtnBorder,
                }}
                className="inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-medium transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden xl:inline">Vue page</span>
              </button>
            )}

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Fermer le panneau Plan annuel d’audit"
                style={{
                  backgroundColor: activeTheme.topBarBtnBg,
                  color: activeTheme.topBarBtnText,
                  borderColor: activeTheme.topBarBtnBorder,
                }}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border hover:opacity-85 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Corps scrollable */}
      <div
        className={
          compact
            ? 'min-h-0 flex-1 overflow-y-auto p-4 space-y-4'
            : 'flex-1 p-5 sm:p-6 space-y-5'
        }
      >
        {localBanner && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs text-teal-900">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600" aria-hidden="true" />
              <span>{localBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setLocalBanner(null)}
              aria-label="Fermer la notification"
              className="rounded p-0.5 text-teal-700 hover:bg-teal-100 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
        {/* Bandeau KPI synthétique 4 colonnes (masqué dans Détail du plan ou si décoché en Dashboard) */}
        {mode !== 'integrale' && (mode !== 'dashboard' || isDashWidgetVisible('kpiBar')) && (() => {
          const activeKpi = mode === 'dashboard' ? dashMetrics : metrics;
          return (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="wf-theme-card rounded-lg border border-slate-200 bg-white px-3.5 py-2.5">
                <div className="text-[11px] text-slate-500">Missions &amp; Risques critiques</div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {activeKpi.nbMissions}
                  </span>
                  <span className="text-xs text-red-700 font-medium tabular-nums">
                    {activeKpi.criticalCount} critiques
                  </span>
                </div>
              </div>

              <div className="wf-theme-card rounded-lg border border-slate-200 bg-white px-3.5 py-2.5">
                <div className="text-[11px] text-slate-500">Budget / Heures pointées</div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {activeKpi.totalActualHours}h
                  </span>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    / {activeKpi.totalBudgetHours}h
                  </span>
                </div>
              </div>

              <div className="wf-theme-card rounded-lg border border-slate-200 bg-white px-3.5 py-2.5">
                <div className="text-[11px] text-slate-500">Tâches auditeurs (08h/j)</div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {activeKpi.doneTasks}/{activeKpi.totalTasks}
                  </span>
                  <span className="text-xs text-slate-500">clôturées</span>
                </div>
              </div>

              <div className="wf-theme-card rounded-lg border border-slate-200 bg-white px-3.5 py-2.5">
                <div className="text-[11px] text-slate-500">Écart moyen planning</div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span
                    className={`font-mono text-lg font-bold tabular-nums ${
                      activeKpi.avgVarianceDays > 0
                        ? 'text-red-700'
                        : activeKpi.avgVarianceDays < 0
                        ? 'text-sky-700'
                        : 'text-emerald-700'
                    }`}
                  >
                    {activeKpi.avgVarianceDays > 0
                      ? `+${activeKpi.avgVarianceDays} j`
                      : `${activeKpi.avgVarianceDays} j`}
                  </span>
                  <span className="text-xs text-slate-500">
                    ({activeKpi.countLate} en retard · {activeKpi.countAhead} en avance)
                  </span>
                </div>
              </div>
            </div>
          );
        })()}

        {/* ================================================================
            VUE 0 : DASHBOARD PLAN D'AUDIT (ANALYTICS, MATRICE RISQUE & CHARGE 08h/j)
        ================================================================ */}
        {mode === 'dashboard' && (
          <div className="space-y-4">
            {dashVisibleCount === 0 && (
              <div className="wf-theme-card flex flex-col items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
                <SlidersHorizontal className="h-7 w-7 text-slate-400" aria-hidden="true" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Tous les composants du dashboard sont masqués
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Ouvrez la fenêtre Paramètres pour cocher les indicateurs et graphiques à afficher.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDashboardSettings(true)}
                  style={{
                    backgroundColor: activeTheme.primaryBtnBg,
                    color: activeTheme.primaryBtnText,
                    borderColor: activeTheme.primaryBtnBorder,
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold hover:opacity-90 cursor-pointer"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Configurer les composants</span>
                </button>
              </div>
            )}

            {/* Barre d'actions & filtrage croisé Dashboard */}
            {isDashWidgetVisible('filterToolbar') && (
              <div className="wf-theme-card flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 font-semibold text-slate-700">Criticité :</span>
                {(
                  [
                    { id: 'all', label: `Toutes (${filteredMissions.length})` },
                    { id: 'Critique', label: 'Critique' },
                    { id: 'Élevé', label: 'Élevé' },
                    { id: 'Moyen', label: 'Moyen' },
                    { id: 'Faible', label: 'Faible' },
                  ] as Array<{ id: 'all' | AuditPlanMissionMeta['risque']; label: string }>
                ).map((rf) => {
                  const isActive = dashboardRiskFilter === rf.id;
                  return (
                    <button
                      key={rf.id}
                      type="button"
                      onClick={() => setDashboardRiskFilter(rf.id)}
                      style={
                        isActive
                          ? {
                              backgroundColor: activeTheme.primaryBtnBg,
                              color: activeTheme.primaryBtnText,
                              borderColor: activeTheme.primaryBtnBorder,
                            }
                          : undefined
                      }
                      className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                        isActive
                          ? ''
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {rf.label}
                    </button>
                  );
                })}

                {(scheduleFilter !== 'all' ||
                  dashboardRiskFilter !== 'all' ||
                  dashboardMatrixCell ||
                  searchQuery.trim().length > 0) && (
                  <button
                    type="button"
                    onClick={() => {
                      setScheduleFilter('all');
                      setDashboardRiskFilter('all');
                      setDashboardMatrixCell(null);
                      setSearchQuery('');
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span>Réinitialiser ({dashboardMissions.length})</span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowDescriptiveStats(true)}
                  style={{
                    backgroundColor: activeTheme.primaryBtnBg,
                    color: activeTheme.primaryBtnText,
                    borderColor: activeTheme.primaryBtnBorder,
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-semibold hover:opacity-90 cursor-pointer"
                >
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Statistique descriptive</span>
                </button>
                <button
                  type="button"
                  onClick={() => applyUserMode('gantt-annuel')}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <GanttChart className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Gantt Plan annuel</span>
                </button>
                <button
                  type="button"
                  onClick={() => applyUserMode('gantt-mission')}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Gantt par Mission</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportAuditPlanToExcel(dashboardMissions, customRubriques)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Exporter Excel</span>
                </button>
              </div>
            </div>
            )}

            {/* Ligne 1 Dashboard : Donut Statut Planning + Matrice Criticité × Statut */}
            {(isDashWidgetVisible('statusDonut') || isDashWidgetVisible('riskMatrix')) && (
              <div
                className={`grid grid-cols-1 gap-4 ${
                  isDashWidgetVisible('statusDonut') && isDashWidgetVisible('riskMatrix')
                    ? 'lg:grid-cols-2'
                    : ''
                }`}
              >
                {isDashWidgetVisible('statusDonut') && (
              <div className="wf-theme-card rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Répartition par Statut Planning
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Cliquer sur un secteur pour filtrer les missions
                    </p>
                  </div>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    Avancement moyen : {dashMetrics.avgProgressionPct}%
                  </span>
                </div>

                <div className="mt-3 flex flex-col items-center gap-4 sm:flex-row">
                  <div className="relative h-44 w-44 shrink-0">
                    <RechartsResponsiveContainer width="100%" height="100%">
                      <RechartsPieChart>
                        <RechartsPie
                          data={dashStatusSlices}
                          dataKey="count"
                          nameKey="label"
                          innerRadius={52}
                          outerRadius={76}
                          paddingAngle={2}
                          onClick={(_data, idx) => {
                            const slice = dashStatusSlices[idx];
                            if (!slice) return;
                            setScheduleFilter((prev) =>
                              prev === slice.status ? 'all' : slice.status
                            );
                          }}
                          className="cursor-pointer outline-none"
                        >
                          {dashStatusSlices.map((s) => (
                            <RechartsCell
                              key={s.status}
                              fill={s.color}
                              opacity={
                                scheduleFilter === 'all' || scheduleFilter === s.status
                                  ? 1
                                  : 0.35
                              }
                            />
                          ))}
                        </RechartsPie>
                        <RechartsTooltip
                          formatter={(val, name) => [`${val ?? 0} mission(s)`, String(name ?? '')]}
                        />
                      </RechartsPieChart>
                    </RechartsResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                      <span className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                        {dashboardMissions.length}
                      </span>
                      <span className="text-[10px] text-slate-500">Missions</span>
                    </div>
                  </div>

                  <div className="min-w-0 flex-1 space-y-2 w-full">
                    {dashStatusSlices.map((s) => {
                      const pct =
                        dashboardMissions.length > 0
                          ? Math.round((s.count / dashboardMissions.length) * 100)
                          : 0;
                      const active = scheduleFilter === s.status;
                      return (
                        <button
                          key={s.status}
                          type="button"
                          onClick={() =>
                            setScheduleFilter((prev) => (prev === s.status ? 'all' : s.status))
                          }
                          className={`flex w-full items-center justify-between rounded-md border px-2.5 py-1.5 text-xs transition-colors cursor-pointer ${
                            active
                              ? 'border-blue-500 bg-blue-50/60 font-semibold'
                              : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 rounded-sm shrink-0"
                              style={{ backgroundColor: s.color }}
                              aria-hidden="true"
                            />
                            <span className="text-slate-800">{s.label}</span>
                          </span>
                          <span className="font-mono text-slate-700 tabular-nums">
                            {s.count} ({pct}%)
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
                )}

                {/* Matrice Criticité × Statut Planning */}
                {isDashWidgetVisible('riskMatrix') && (
              <div className="wf-theme-card rounded-xl border border-slate-200 bg-white p-4">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Matrice Criticité × Statut Planning
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Cliquer sur une cellule pour filtrer le tableau et les graphes
                  </p>
                </div>

                <div className="mt-3 overflow-x-auto">
                  <table className="w-full border-separate border-spacing-1.5 text-xs">
                    <thead>
                      <tr className="text-[11px] text-slate-500">
                        <th className="text-left font-medium py-1">Criticité</th>
                        <th className="text-center font-medium py-1">En retard</th>
                        <th className="text-center font-medium py-1">Normal</th>
                        <th className="text-center font-medium py-1">En avance</th>
                        <th className="text-right font-medium py-1">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(['Critique', 'Élevé', 'Moyen', 'Faible'] as AuditPlanMissionMeta['risque'][]).map(
                        (riskLevel) => {
                          const rowMissions = filteredMissions.filter(
                            (m) => m.meta.risque === riskLevel
                          );
                          if (rowMissions.length === 0 && (riskLevel === 'Moyen' || riskLevel === 'Faible')) {
                            return null;
                          }
                          const cols: Array<{
                            status: AuditPlanScheduleStatus;
                            bg: string;
                            text: string;
                          }> = [
                            { status: 'en-retard', bg: '#DC2626', text: '#FFFFFF' },
                            { status: 'normal', bg: '#16A34A', text: '#FFFFFF' },
                            { status: 'en-avance', bg: '#0284C7', text: '#FFFFFF' },
                          ];
                          return (
                            <tr key={riskLevel}>
                              <td className="font-medium text-slate-800 pr-2 py-1">
                                {riskLevel}
                              </td>
                              {cols.map((col) => {
                                const cellCount = rowMissions.filter(
                                  (m) => m.meta.statutProgression === col.status
                                ).length;
                                const isSelectedCell =
                                  dashboardMatrixCell?.risk === riskLevel &&
                                  dashboardMatrixCell?.status === col.status;
                                return (
                                  <td key={col.status} className="text-center">
                                    <button
                                      type="button"
                                      data-semantic-cell="true"
                                      onClick={() =>
                                        setDashboardMatrixCell((prev) =>
                                          prev?.risk === riskLevel && prev?.status === col.status
                                            ? null
                                            : { risk: riskLevel, status: col.status }
                                        )
                                      }
                                      style={
                                        cellCount > 0
                                          ? {
                                              backgroundColor: col.bg,
                                              color: col.text,
                                              opacity:
                                                dashboardMatrixCell && !isSelectedCell ? 0.45 : 1,
                                            }
                                          : {
                                              backgroundColor: activeTheme.isDarkSurface
                                                ? '#1F2937'
                                                : '#F1F5F9',
                                              color: activeTheme.isDarkSurface
                                                ? '#94A3B8'
                                                : '#64748B',
                                            }
                                      }
                                      className={`w-full rounded-md py-2 font-mono font-semibold tabular-nums transition-all cursor-pointer ${
                                        isSelectedCell ? 'ring-2 ring-amber-400 ring-offset-1' : ''
                                      }`}
                                    >
                                      {cellCount}
                                    </button>
                                  </td>
                                );
                              })}
                              <td className="text-right font-mono font-semibold text-slate-700 pl-2 tabular-nums">
                                {rowMissions.length}
                              </td>
                            </tr>
                          );
                        }
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
                )}
              </div>
            )}

            {/* Ligne 2 Dashboard : Heures Budget vs Pointées par mission + Charge Auditeurs 08h/j */}
            {(isDashWidgetVisible('budgetChart') || isDashWidgetVisible('auditorWorkload')) && (
              <div
                className={`grid grid-cols-1 gap-4 ${
                  isDashWidgetVisible('budgetChart') && isDashWidgetVisible('auditorWorkload')
                    ? 'lg:grid-cols-2'
                    : ''
                }`}
              >
                {isDashWidgetVisible('budgetChart') && (
              <div className="wf-theme-card rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Budget vs Heures Pointées par Mission
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Comparatif base horaire (08h/j) sur les missions filtrées
                    </p>
                  </div>
                  <span className="font-mono text-xs text-slate-600 tabular-nums">
                    {dashMetrics.totalActualHours}h / {dashMetrics.totalBudgetHours}h
                  </span>
                </div>

                <div className="mt-3 h-64 w-full">
                  <RechartsResponsiveContainer width="100%" height="100%">
                    <RechartsBarChart
                      data={dashboardMissions.slice(0, 12).map((m) => ({
                        id: m.node.id,
                        code: m.meta.code,
                        budget: m.meta.budgetHeures,
                        actual: m.actualTaskHours,
                      }))}
                      margin={{ top: 8, right: 12, left: -10, bottom: 16 }}
                    >
                      <RechartsCartesianGrid strokeDasharray="3 3" vertical={false} />
                      <RechartsXAxis
                        dataKey="code"
                        tick={{ fontSize: 10 }}
                        angle={-25}
                        textAnchor="end"
                        height={44}
                      />
                      <RechartsYAxis tick={{ fontSize: 10 }} />
                      <RechartsTooltip />
                      <RechartsBar
                        dataKey="budget"
                        name="Budget (h)"
                        fill={activeTheme.isLight ? '#94A3B8' : '#64748B'}
                        radius={[3, 3, 0, 0]}
                      />
                      <RechartsBar
                        dataKey="actual"
                        name="Pointées (h)"
                        fill={activeTheme.swatchHex === '#FFFFFF' ? '#0F172A' : activeTheme.swatchHex}
                        radius={[3, 3, 0, 0]}
                        onClick={(_data, idx) => {
                          const target = dashboardMissions.slice(0, 12)[idx];
                          if (target) {
                            setSelectedMissionId(target.node.id);
                            setMode('gantt-mission');
                          }
                        }}
                        className="cursor-pointer"
                      />
                    </RechartsBarChart>
                  </RechartsResponsiveContainer>
                </div>
              </div>
                )}

                {isDashWidgetVisible('auditorWorkload') && (
              <div className="wf-theme-card rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Charge &amp; Performance Auditeurs (08h/j)
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Heures pointées vs planifiées et jours en surcharge (&gt;08h/j)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMode('equipe')}
                    style={{ color: missionLinkColor }}
                    className="text-[11px] font-medium hover:underline cursor-pointer"
                  >
                    Gérer équipes →
                  </button>
                </div>

                <div className="mt-3 space-y-2.5 max-h-64 overflow-y-auto pr-1">
                  {dashWorkloadMatrix.length === 0 ? (
                    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-6 text-center text-xs text-slate-500">
                      Aucune charge auditeur sur le périmètre filtré.
                    </div>
                  ) : (
                    dashWorkloadMatrix.map((aud) => {
                      const varianceHours = round2(aud.totalActualHours - aud.totalPlannedHours);
                      const utilizationPct =
                        aud.totalPlannedHours > 0
                          ? Math.min(100, Math.round((aud.totalActualHours / aud.totalPlannedHours) * 100))
                          : 0;
                      return (
                        <div
                          key={aud.auditor}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-mono font-bold text-slate-900">
                                {aud.auditor}
                              </span>
                              <span className="truncate text-[11px] text-slate-500">
                                {aud.missionsCount} mission(s)
                                {aud.overloadedDays.length > 0
                                  ? ` · ${aud.overloadedDays.length} j >08h`
                                  : ''}
                              </span>
                            </div>
                            <div className="font-mono text-[11px] tabular-nums shrink-0">
                              <span className="font-semibold text-slate-900">
                                {aud.totalActualHours}h
                              </span>
                              <span className="text-slate-500"> / {aud.totalPlannedHours}h</span>{' '}
                              <span
                                className={
                                  varianceHours > 0
                                    ? 'text-red-700 font-semibold'
                                    : varianceHours < 0
                                    ? 'text-sky-700 font-semibold'
                                    : 'text-emerald-700 font-semibold'
                                }
                              >
                                ({varianceHours > 0 ? `+${varianceHours}h` : `${varianceHours}h`})
                              </span>
                            </div>
                          </div>
                          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                            <div
                              data-semantic-cell="true"
                              className="h-full rounded-full transition-all"
                              style={{
                                width: `${utilizationPct}%`,
                                backgroundColor:
                                  activeTheme.swatchHex === '#FFFFFF'
                                    ? '#0F172A'
                                    : activeTheme.swatchHex,
                              }}
                            />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
                )}
              </div>
            )}

            {/* Ligne 3 Dashboard : Synthèse par Direction & Accès rapide Missions */}
            {(isDashWidgetVisible('directionSummary') || isDashWidgetVisible('missionsPortfolio')) && (
              <div
                className={`grid grid-cols-1 gap-4 ${
                  isDashWidgetVisible('directionSummary') && isDashWidgetVisible('missionsPortfolio')
                    ? 'lg:grid-cols-2'
                    : ''
                }`}
              >
                {isDashWidgetVisible('directionSummary') && (
              <div className="wf-theme-card overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="border-b border-slate-200 px-4 py-3">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Avancement par Direction auditée
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead
                      style={{
                        backgroundColor: activeTheme.tableHeadBg,
                        color: activeTheme.tableHeadText,
                      }}
                      className="wf-table-head-row text-[11px] font-semibold"
                    >
                      <tr>
                        <th className="px-3 py-2">Direction</th>
                        <th className="px-3 py-2 text-right">Missions</th>
                        <th className="px-3 py-2 text-right">Avanc. moy.</th>
                        <th className="px-3 py-2 text-right">Heures (Réel/Bud.)</th>
                        <th className="px-3 py-2 text-right">Retards</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {dashDirectionSummary.map((dir) => (
                        <tr key={dir.direction} className="hover:bg-slate-50">
                          <td className="px-3 py-2 font-medium text-slate-800">
                            {dir.direction}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">
                            {dir.count}
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">
                            {dir.avgProg}%
                          </td>
                          <td className="px-3 py-2 text-right font-mono text-[11px] text-slate-600 tabular-nums">
                            {dir.actualHours}h / {dir.budgetHours}h
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">
                            <span
                              className={
                                dir.lateCount > 0
                                  ? 'font-semibold text-red-700'
                                  : 'text-emerald-700'
                              }
                            >
                              {dir.lateCount}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
                )}

                {isDashWidgetVisible('missionsPortfolio') && (
              <div className="wf-theme-card overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Portefeuille des missions ({dashboardMissions.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setMode('integrer')}
                    style={{ color: missionLinkColor }}
                    className="text-[11px] font-medium hover:underline cursor-pointer"
                  >
                    Tableau 10 col. →
                  </button>
                </div>
                <div className="max-h-72 overflow-y-auto overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead
                      style={{
                        backgroundColor: activeTheme.tableHeadBg,
                        color: activeTheme.tableHeadText,
                      }}
                      className="wf-table-head-row sticky top-0 text-[11px] font-semibold"
                    >
                      <tr>
                        <th className="px-3 py-2">Mission</th>
                        <th className="px-3 py-2">Risque</th>
                        <th className="px-3 py-2 text-right">Avanc.</th>
                        <th className="px-3 py-2">Statut</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {dashboardMissions.map((m) => (
                        <tr key={m.node.id} className="hover:bg-slate-50">
                          <td className="px-3 py-2 max-w-[210px]">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedMissionId(m.node.id);
                                setMode('gantt-mission');
                              }}
                              style={{ color: missionLinkColor }}
                              className="block w-full truncate text-left font-medium hover:underline cursor-pointer"
                              title="Ouvrir le Gantt Niveau 1 de cette mission"
                            >
                              {m.meta.code} · {m.node.label.replace(`${m.meta.code} · `, '')}
                            </button>
                            <div className="truncate text-[10px] text-slate-500">
                              {m.meta.chefMission} · {formatDateFr(m.meta.dateDebut)} →{' '}
                              {formatDateFr(m.meta.dateFinPrevue)}
                            </div>
                          </td>
                          <td className="px-3 py-2 font-medium text-slate-700">
                            {m.meta.risque}
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">
                            {m.meta.progressionPct}%
                          </td>
                          <td className="px-3 py-2">
                            {renderScheduleStatusBadge(
                              m.meta.statutProgression,
                              m.meta.ecartJours
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ================================================================
            VUE 1 : INTÉGRER LE PLAN D'AUDIT (TABLEAU 10 COLONNES + GÉNÉRATEUR 10-15)
        ================================================================ */}
        {mode === 'integrer' && (
          <div className="space-y-3">
            <div className="wf-theme-card flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                  <span>Nb missions à injecter (10–15) :</span>
                  <input
                    type="number"
                    min={10}
                    max={15}
                    value={injectCount}
                    onChange={(e) =>
                      setInjectCount(
                        Math.min(15, Math.max(10, Number.parseInt(e.target.value, 10) || 12))
                      )
                    }
                    className="w-16 rounded-md border border-slate-300 bg-slate-50 px-2 py-1 text-center font-mono text-xs text-slate-900"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => {
                    if (planNatureNode) {
                      onInjectPlanMissions(planNatureNode.id, injectCount);
                    }
                  }}
                  disabled={!planNatureNode}
                  style={{
                    backgroundColor: activeTheme.primaryBtnBg,
                    color: activeTheme.primaryBtnText,
                    borderColor: activeTheme.primaryBtnBorder,
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium hover:opacity-90 disabled:opacity-40 cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Intégrer / Générer {injectCount} missions Industrie 2026</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowDescriptiveStats(true)}
                  style={{
                    backgroundColor: activeTheme.primaryBtnBg,
                    color: activeTheme.primaryBtnText,
                    borderColor: activeTheme.primaryBtnBorder,
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-semibold hover:opacity-90 cursor-pointer"
                >
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Statistique descriptive</span>
                </button>
                <button
                  type="button"
                  onClick={() => applyUserMode('dashboard')}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Dashboard</span>
                </button>
                <div className="flex items-center gap-3 text-[11px] text-slate-600 pl-1">
                  <span className="inline-flex items-center gap-1">
                    <span data-semantic-cell="true" className="h-2 w-2 rounded-xs bg-sky-500" aria-hidden="true" />
                    <span>En avance</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span data-semantic-cell="true" className="h-2 w-2 rounded-xs bg-emerald-500" aria-hidden="true" />
                    <span>Normal</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span data-semantic-cell="true" className="h-2 w-2 rounded-xs bg-red-500" aria-hidden="true" />
                    <span>En retard</span>
                  </span>
                </div>
              </div>
            </div>

            {/* Tableau 10+N colonnes du Plan annuel d'audit */}
            <div className="wf-theme-card overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="w-full min-w-[1040px] border-collapse text-left text-xs">
                <thead
                  style={{
                    backgroundColor: activeTheme.tableHeadBg,
                    color: activeTheme.tableHeadText,
                  }}
                  className="wf-table-head-row border-b text-[11px] font-semibold"
                >
                  <tr>
                    <th className="px-3 py-2.5">1. Code</th>
                    <th className="px-3 py-2.5">2. Mission d&apos;audit</th>
                    <th className="px-3 py-2.5">3. Direction</th>
                    <th className="px-3 py-2.5">4. Objectif principal</th>
                    <th className="px-3 py-2.5">5. Risque</th>
                    <th className="px-3 py-2.5">6. Équipe (Auditeurs)</th>
                    <th className="px-3 py-2.5 text-right">7. Durée</th>
                    <th className="px-3 py-2.5">8. Début</th>
                    <th className="px-3 py-2.5">9. Fin prévue</th>
                    <th className="px-3 py-2.5">10. Avancement &amp; Écart</th>
                    {customRubriques.map((rub) => (
                      <th key={rub.id} className="px-3 py-2.5 whitespace-nowrap">
                        {rub.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredMissions.map((m) => (
                    <tr
                      key={m.node.id}
                      className="transition-colors hover:bg-slate-50"
                    >
                      <td className="px-3 py-2 font-mono font-semibold text-slate-900 whitespace-nowrap">
                        {m.meta.code}
                      </td>
                      <td className="px-3 py-2 max-w-[230px]">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedMissionId(m.node.id);
                            setMode('integrale');
                          }}
                          style={{ color: missionLinkColor }}
                          className="text-left font-medium hover:underline cursor-pointer"
                        >
                          {m.node.label.replace(`${m.meta.code} · `, '')}
                        </button>
                      </td>
                      <td className="px-3 py-2 text-slate-700 max-w-[160px]">
                        {m.meta.direction}
                      </td>
                      <td className="px-3 py-2 text-slate-600 max-w-[240px]">
                        <span className="line-clamp-2" title={m.meta.objectif}>
                          {m.meta.objectif}
                        </span>
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <span
                          className={`font-medium ${
                            m.meta.risque === 'Critique'
                              ? 'text-red-700'
                              : m.meta.risque === 'Élevé'
                              ? 'text-amber-700'
                              : 'text-slate-700'
                          }`}
                        >
                          {m.meta.risque}
                        </span>
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-700 whitespace-nowrap">
                        {m.meta.nbAuditeurs} ({m.meta.auditeurs.join(', ')})
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                        {m.meta.dureeSemaines} sem.
                      </td>
                      <td className="px-3 py-2 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {formatDateFr(m.meta.dateDebut)}
                      </td>
                      <td className="px-3 py-2 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {formatDateFr(m.meta.dateFinPrevue)}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold tabular-nums text-slate-900">
                            {m.meta.progressionPct}%
                          </span>
                          {renderScheduleStatusBadge(m.meta.statutProgression, m.meta.ecartJours)}
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedMissionId(m.node.id);
                              setMode('gantt-mission');
                            }}
                            title="Voir le Gantt multi-niveau de cette mission"
                            className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-700 hover:border-blue-600 hover:text-blue-700 cursor-pointer"
                          >
                            Gantt
                          </button>
                        </div>
                      </td>
                      {customRubriques.map((rub) => (
                        <td key={rub.id} className="px-3 py-2 text-slate-700 max-w-[180px]">
                          {m.meta.customFields?.[rub.key] || '—'}
                        </td>
                      ))}
                    </tr>
                  ))}
                  {filteredMissions.length === 0 && (
                    <tr>
                      <td
                        colSpan={10 + customRubriques.length}
                        className="px-4 py-8 text-center text-slate-500"
                      >
                        Aucune mission ne correspond aux filtres. Cliquez sur « + Mission » ou « Intégrer / Générer » pour peupler le plan.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ================================================================
            VUE 2 : PLAN D'AUDIT INTÉGRALE (10 COLONNES CLÉS DU TABLEAU EXCEL, SANS METRICS NI GANTT)
        ================================================================ */}
        {mode === 'integrale' && selectedMission && (() => {
          const m = selectedMission.meta;
          const cleanMissionTitle = selectedMission.node.label.startsWith(`${m.code} · `)
            ? selectedMission.node.label.slice(`${m.code} · `.length)
            : selectedMission.node.label;

          const allTabIds = [
            'col-code',
            'col-mission',
            'col-direction',
            'col-objectif',
            'col-risque',
            'col-equipe',
            'col-duree',
            'col-debut',
            'col-fin',
            'col-avancement',
            ...customRubriques.map((r) => `rub:${r.key}`),
          ];

          const accordionTabs: Array<{
            id: string;
            label: string;
            icon: React.ComponentType<{ className?: string }>;
          }> = [
            { id: 'col-code', label: '1. Code', icon: Hash },
            { id: 'col-mission', label: '2. Mission d’audit', icon: Briefcase },
            { id: 'col-direction', label: '3. Direction', icon: Building2 },
            { id: 'col-objectif', label: '4. Objectif principal', icon: Target },
            { id: 'col-risque', label: '5. Risque', icon: ShieldAlert },
            { id: 'col-equipe', label: '6. Équipe (Auditeurs)', icon: Users },
            { id: 'col-duree', label: '7. Durée', icon: Clock },
            { id: 'col-debut', label: '8. Début', icon: CalendarRange },
            { id: 'col-fin', label: '9. Fin prévue', icon: CalendarRange },
            { id: 'col-avancement', label: '10. Avancement & Écart', icon: TrendingUp },
            ...customRubriques.map((r, idx) => ({
              id: `rub:${r.key}`,
              label: `${11 + idx}. ${r.label}`,
              icon: Layers,
            })),
          ];

          const renderFormButtons = () => (
            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                className="rounded-md bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800 cursor-pointer"
              >
                Enregistrer
              </button>
              <button
                type="button"
                onClick={() => setEditingAccordionId(null)}
                className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Annuler
              </button>
            </div>
          );

          const renderTabBody = (tabId: string) => {
            const isEditing = editingAccordionId === tabId;

            if (tabId === 'col-code') {
              if (isEditing) {
                return (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      onUpdateMissionMeta?.(selectedMission.node.id, {
                        code: editCodeDraft,
                        secteur: editSecteurDraft,
                        exercice: editExerciceDraft,
                      });
                      setEditingAccordionId(null);
                    }}
                    className="space-y-2.5 text-xs"
                  >
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <label className="block">
                        <span className="text-[11px] text-slate-500">Code</span>
                        <input
                          type="text"
                          value={editCodeDraft}
                          onChange={(e) => setEditCodeDraft(e.target.value)}
                          className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[11px] text-slate-500">Secteur</span>
                        <input
                          type="text"
                          value={editSecteurDraft}
                          onChange={(e) => setEditSecteurDraft(e.target.value)}
                          className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[11px] text-slate-500">Exercice</span>
                        <input
                          type="text"
                          value={editExerciceDraft}
                          onChange={(e) => setEditExerciceDraft(e.target.value)}
                          className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                        />
                      </label>
                    </div>
                    {renderFormButtons()}
                  </form>
                );
              }
              return (
                <div className="space-y-1 text-[13px] text-slate-700">
                  <div className="font-mono font-medium text-slate-900">{m.code}</div>
                  <div className="text-xs text-slate-500">
                    Mission n° {m.no} · Secteur {m.secteur} · Exercice {m.exercice}
                  </div>
                </div>
              );
            }

            if (tabId === 'col-mission') {
              if (isEditing) {
                return (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      onUpdateMissionMeta?.(selectedMission.node.id, {
                        titre: editTitreDraft,
                      });
                      setEditingAccordionId(null);
                    }}
                    className="space-y-2.5 text-xs"
                  >
                    <label className="block">
                      <span className="text-[11px] text-slate-500">Intitulé de la mission</span>
                      <input
                        type="text"
                        value={editTitreDraft}
                        onChange={(e) => setEditTitreDraft(e.target.value)}
                        className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </label>
                    {renderFormButtons()}
                  </form>
                );
              }
              return (
                <div className="text-[13px] text-slate-800">{cleanMissionTitle}</div>
              );
            }

            if (tabId === 'col-direction') {
              if (isEditing) {
                return (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      onUpdateMissionMeta?.(selectedMission.node.id, {
                        direction: editDirectionDraft,
                        perimetre: editPerimetreDraft,
                      });
                      setEditingAccordionId(null);
                    }}
                    className="space-y-2.5 text-xs"
                  >
                    <label className="block">
                      <span className="text-[11px] text-slate-500">Direction</span>
                      <input
                        type="text"
                        value={editDirectionDraft}
                        onChange={(e) => setEditDirectionDraft(e.target.value)}
                        className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] text-slate-500">Périmètre</span>
                      <textarea
                        rows={2}
                        value={editPerimetreDraft}
                        onChange={(e) => setEditPerimetreDraft(e.target.value)}
                        className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </label>
                    {renderFormButtons()}
                  </form>
                );
              }
              return (
                <div className="space-y-1 text-[13px] text-slate-700">
                  <div className="text-slate-900">{m.direction}</div>
                  {m.perimetre && (
                    <div className="text-xs text-slate-500">{m.perimetre}</div>
                  )}
                </div>
              );
            }

            if (tabId === 'col-objectif') {
              if (isEditing) {
                return (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      onUpdateMissionMeta?.(selectedMission.node.id, {
                        objectif: editObjectifDraft,
                      });
                      setEditingAccordionId(null);
                    }}
                    className="space-y-2.5 text-xs"
                  >
                    <label className="block">
                      <span className="text-[11px] text-slate-500">Objectif principal</span>
                      <textarea
                        rows={2}
                        value={editObjectifDraft}
                        onChange={(e) => setEditObjectifDraft(e.target.value)}
                        className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </label>
                    {renderFormButtons()}
                  </form>
                );
              }
              return (
                <div className="text-[13px] text-slate-700">{m.objectif}</div>
              );
            }

            if (tabId === 'col-risque') {
              if (isEditing) {
                return (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      onUpdateMissionMeta?.(selectedMission.node.id, {
                        risque: editRisqueDraft,
                      });
                      setEditingAccordionId(null);
                    }}
                    className="space-y-2.5 text-xs"
                  >
                    <label className="block max-w-xs">
                      <span className="text-[11px] text-slate-500">Niveau de risque</span>
                      <select
                        value={editRisqueDraft}
                        onChange={(e) =>
                          setEditRisqueDraft(e.target.value as AuditPlanMissionMeta['risque'])
                        }
                        className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                      >
                        <option value="Critique">Critique</option>
                        <option value="Élevé">Élevé</option>
                        <option value="Moyen">Moyen</option>
                        <option value="Faible">Faible</option>
                      </select>
                    </label>
                    {renderFormButtons()}
                  </form>
                );
              }
              return (
                <div className="text-[13px] font-medium text-slate-800">{m.risque}</div>
              );
            }

            if (tabId === 'col-equipe') {
              if (isEditing) {
                return (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const cleanAuds =
                        editAuditeursDraft.length > 0 ? editAuditeursDraft : [editChefDraft || 'SEK'];
                      onUpdateMissionMeta?.(selectedMission.node.id, {
                        chefMission: editChefDraft,
                        auditeurs: cleanAuds,
                        nbAuditeurs: cleanAuds.length,
                      });
                      setEditingAccordionId(null);
                    }}
                    className="space-y-2.5 text-xs"
                  >
                    <label className="block max-w-xs">
                      <span className="text-[11px] text-slate-500">Chef de mission</span>
                      <select
                        value={editChefDraft}
                        onChange={(e) => setEditChefDraft(e.target.value)}
                        className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      >
                        {DEFAULT_AUDITOR_PROFILES.map((p) => (
                          <option key={p.code} value={p.code}>
                            {p.code} · {p.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div>
                      <span className="block text-[11px] text-slate-500 mb-1">
                        Auditeurs affectés ({editAuditeursDraft.length})
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {DEFAULT_AUDITOR_PROFILES.map((p) => {
                          const checked = editAuditeursDraft.includes(p.code);
                          return (
                            <label
                              key={p.code}
                              className="inline-flex items-center gap-1.5 rounded border border-slate-200 bg-slate-50 px-2.5 py-1 cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setEditAuditeursDraft((prev) =>
                                    checked
                                      ? prev.filter((c) => c !== p.code)
                                      : [...prev, p.code]
                                  )
                                }
                                className="accent-blue-600"
                              />
                              <span className="font-mono">{p.code}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                    {renderFormButtons()}
                  </form>
                );
              }
              return (
                <div className="space-y-1 text-[13px] text-slate-700">
                  <div className="font-mono tabular-nums text-slate-900">
                    {m.nbAuditeurs} auditeurs · {m.auditeurs.join(', ')}
                  </div>
                  <div className="text-xs text-slate-500">
                    Chef de mission : {m.chefMission}
                  </div>
                </div>
              );
            }

            if (tabId === 'col-duree') {
              if (isEditing) {
                return (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      onUpdateMissionMeta?.(selectedMission.node.id, {
                        dureeSemaines: editDureeDraft,
                      });
                      setEditingAccordionId(null);
                    }}
                    className="space-y-2.5 text-xs"
                  >
                    <label className="block max-w-xs">
                      <span className="text-[11px] text-slate-500">Durée (semaines)</span>
                      <input
                        type="number"
                        min={1}
                        max={12}
                        value={editDureeDraft}
                        onChange={(e) =>
                          setEditDureeDraft(Math.max(1, Number.parseInt(e.target.value, 10) || 1))
                        }
                        className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
                      />
                    </label>
                    {renderFormButtons()}
                  </form>
                );
              }
              return (
                <div className="font-mono tabular-nums text-[13px] text-slate-800">
                  {m.dureeSemaines} semaine{m.dureeSemaines > 1 ? 's' : ''}
                </div>
              );
            }

            if (tabId === 'col-debut') {
              if (isEditing) {
                return (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      onUpdateMissionMeta?.(selectedMission.node.id, {
                        dateDebut: editDebutDraft,
                      });
                      setEditingAccordionId(null);
                    }}
                    className="space-y-2.5 text-xs"
                  >
                    <label className="block max-w-xs">
                      <span className="text-[11px] text-slate-500">Date de début</span>
                      <input
                        type="date"
                        value={editDebutDraft}
                        onChange={(e) => setEditDebutDraft(e.target.value)}
                        className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
                      />
                    </label>
                    {renderFormButtons()}
                  </form>
                );
              }
              return (
                <div className="font-mono tabular-nums text-[13px] text-slate-800">
                  {formatDateFr(m.dateDebut)}
                </div>
              );
            }

            if (tabId === 'col-fin') {
              if (isEditing) {
                return (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      onUpdateMissionMeta?.(selectedMission.node.id, {
                        dateFinPrevue: editFinPrevueDraft,
                        dateFinReelle: editFinReelleDraft,
                      });
                      setEditingAccordionId(null);
                    }}
                    className="space-y-2.5 text-xs"
                  >
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 max-w-md">
                      <label className="block">
                        <span className="text-[11px] text-slate-500">Date fin prévue</span>
                        <input
                          type="date"
                          value={editFinPrevueDraft}
                          onChange={(e) => setEditFinPrevueDraft(e.target.value)}
                          className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs text-slate-900"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[11px] text-slate-500">Date fin réelle / estimée</span>
                        <input
                          type="date"
                          value={editFinReelleDraft}
                          onChange={(e) => setEditFinReelleDraft(e.target.value)}
                          className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs text-slate-900"
                        />
                      </label>
                    </div>
                    {renderFormButtons()}
                  </form>
                );
              }
              return (
                <div className="space-y-1 text-[13px] font-mono tabular-nums text-slate-800">
                  <div>{formatDateFr(m.dateFinPrevue)}</div>
                  {m.dateFinReelle && m.dateFinReelle !== m.dateFinPrevue && (
                    <div className="text-xs text-slate-500">
                      Fin réelle / estimée : {formatDateFr(m.dateFinReelle)}
                    </div>
                  )}
                </div>
              );
            }

            if (tabId.startsWith('rub:')) {
              const rubKey = tabId.slice(4);
              const rub = customRubriques.find((r) => r.key === rubKey);
              const currentVal = m.customFields?.[rubKey] || '';
              if (isEditing && rub) {
                return (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      onUpdateMissionMeta?.(selectedMission.node.id, {
                        customFields: {
                          ...(m.customFields || {}),
                          [rubKey]: editCustomDraft[rubKey] ?? '',
                        },
                      });
                      setEditingAccordionId(null);
                    }}
                    className="space-y-2.5 text-xs"
                  >
                    <label className="block">
                      <span className="text-[11px] text-slate-500">{rub.label}</span>
                      {rub.multiline ? (
                        <textarea
                          rows={2}
                          value={editCustomDraft[rubKey] ?? currentVal}
                          onChange={(e) =>
                            setEditCustomDraft((prev) => ({ ...prev, [rubKey]: e.target.value }))
                          }
                          className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                        />
                      ) : (
                        <input
                          type="text"
                          value={editCustomDraft[rubKey] ?? currentVal}
                          onChange={(e) =>
                            setEditCustomDraft((prev) => ({ ...prev, [rubKey]: e.target.value }))
                          }
                          className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                        />
                      )}
                    </label>
                    {renderFormButtons()}
                  </form>
                );
              }
              return (
                <div className="text-[13px] text-slate-700 whitespace-pre-wrap">
                  {currentVal || '—'}
                </div>
              );
            }

            // col-avancement (10. Avancement & Écart)
            if (isEditing) {
              return (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    onUpdateMissionMeta?.(selectedMission.node.id, {
                      progressionPct: editProgDraft,
                      dateFinReelle: editFinReelleDraft,
                    });
                    setEditingAccordionId(null);
                  }}
                  className="space-y-2.5 text-xs"
                >
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 max-w-md">
                    <label className="block">
                      <span className="text-[11px] text-slate-500">Avancement (%)</span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={editProgDraft}
                        onChange={(e) =>
                          setEditProgDraft(
                            Math.min(100, Math.max(0, Number.parseInt(e.target.value, 10) || 0))
                          )
                        }
                        className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] text-slate-500">Date fin réelle / estimée</span>
                      <input
                        type="date"
                        value={editFinReelleDraft}
                        onChange={(e) => setEditFinReelleDraft(e.target.value)}
                        className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs text-slate-900"
                      />
                    </label>
                  </div>
                  {renderFormButtons()}
                </form>
              );
            }
            return (
              <div className="font-mono tabular-nums text-[13px] text-slate-800">
                Avancement : {m.progressionPct}% · Écart : {formatVarianceText(m.ecartJours)}
              </div>
            );
          };

          return (
            <div className="space-y-3">
              {/* Sélecteur simple de mission sans metrics ni gantt */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="text-xs font-medium text-slate-600">
                    Mission :
                  </label>
                  <select
                    value={selectedMission.node.id}
                    onChange={(e) => setSelectedMissionId(e.target.value)}
                    className="max-w-md rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-900"
                  >
                    {missions.map((mi) => (
                      <option key={mi.node.id} value={mi.node.id}>
                        {mi.node.label}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setExpandedAccordionIds((prev) =>
                      prev.size >= allTabIds.length ? new Set() : new Set(allTabIds)
                    )
                  }
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {expandedAccordionIds.size >= allTabIds.length
                    ? 'Tout replier'
                    : 'Tout déplier'}
                </button>
              </div>

              {/* Menu accordéon blanc épuré : les 10 colonnes clés du tableau Plan annuel d'audit */}
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white p-2.5 space-y-1">
                {accordionTabs.map((tab) => {
                  const Icon = tab.icon;
                  const isTabExpanded = expandedAccordionIds.has(tab.id);
                  const isTabHighlighted =
                    activeAccordionId === tab.id || editingAccordionId === tab.id;

                  return (
                    <div key={tab.id} className="rounded-lg">
                      <div
                        className={`flex items-center justify-between gap-3 rounded-lg px-3 py-2 transition-colors ${
                          isTabHighlighted ? 'bg-blue-50/75' : 'hover:bg-slate-50'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleAccordionTab(tab.id)}
                          aria-expanded={isTabExpanded}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                        >
                          {isTabExpanded ? (
                            <ChevronDown
                              className="h-4 w-4 shrink-0 text-slate-500"
                              aria-hidden="true"
                            />
                          ) : (
                            <ChevronRight
                              className="h-4 w-4 shrink-0 text-slate-400"
                              aria-hidden="true"
                            />
                          )}
                          <Icon
                            className={`h-4 w-4 shrink-0 ${
                              isTabHighlighted ? 'text-blue-600' : 'text-slate-500'
                            }`}
                            aria-hidden="true"
                          />
                          <span className="truncate text-sm font-medium text-slate-800">
                            {tab.label}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            startEditingAccordionTab(tab.id);
                          }}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap cursor-pointer"
                        >
                          <SquarePen className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                          <span>Modifier</span>
                        </button>
                      </div>

                      {isTabExpanded && (
                        <div className="ml-6 border-l border-slate-200 pl-6 pr-3 py-2.5 my-1">
                          {renderTabBody(tab.id)}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* ================================================================
            VUE 3 : PLANIFICATION DES TÂCHES (MISSION -> PHASE -> ÉTAPE + DATES + ÉCART AUTO)
        ================================================================ */}
        {mode === 'planification' && selectedMission && selectedPhase && selectedStep && (
          <div className="space-y-4">
            {/* Sélecteurs hiérarchiques : Mission / Phase (3) / Étape (17) */}
            <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-3.5 md:grid-cols-3 text-xs">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  1. Mission d&apos;audit
                </label>
                <select
                  value={selectedMission.node.id}
                  onChange={(e) => setSelectedMissionId(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-900"
                >
                  {missions.map((m) => (
                    <option key={m.node.id} value={m.node.id}>
                      {m.meta.code} · {m.node.label.replace(`${m.meta.code} · `, '')}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  2. Phase de mission (3 phases)
                </label>
                <select
                  value={selectedPhase.node.id}
                  onChange={(e) => {
                    const nextP = selectedMission.phases.find(
                      (p) => p.node.id === e.target.value
                    );
                    setSelectedPhaseId(e.target.value);
                    if (nextP?.steps[0]) setSelectedStepId(nextP.steps[0].node.id);
                  }}
                  className="w-full rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-900"
                >
                  {selectedMission.phases.map((p) => (
                    <option key={p.node.id} value={p.node.id}>
                      {p.phaseName} ({p.steps.length} étapes)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  3. Étape de mission
                </label>
                <select
                  value={selectedStep.node.id}
                  onChange={(e) => setSelectedStepId(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-900"
                >
                  {selectedPhase.steps.map((s) => (
                    <option key={s.node.id} value={s.node.id}>
                      {s.stepNumber}. {s.node.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Éditeur des dates de l'étape sélectionnée */}
            <div className="rounded-lg border border-slate-200 bg-white p-3.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                <span className="font-semibold text-slate-900">
                  Période de l&apos;étape : {selectedStep.stepNumber}. {selectedStep.node.label}
                </span>
                {renderScheduleStatusBadge(
                  selectedStep.statutProgression,
                  selectedStep.ecartJours
                )}
              </div>
              <div className="mt-3 flex flex-wrap items-end gap-3">
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">
                    Date début étape
                  </label>
                  <input
                    type="date"
                    value={stepStartDraft}
                    onChange={(e) => setStepStartDraft(e.target.value)}
                    className="rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">
                    Date fin prévue étape
                  </label>
                  <input
                    type="date"
                    value={stepEndDraft}
                    onChange={(e) => setStepEndDraft(e.target.value)}
                    className="rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">
                    Date fin réelle / révisée
                  </label>
                  <input
                    type="date"
                    value={stepRealEndDraft}
                    onChange={(e) => setStepRealEndDraft(e.target.value)}
                    className="rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-mono text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateStepDates(
                      selectedStep.node.id,
                      stepStartDraft,
                      stepEndDraft,
                      stepRealEndDraft
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Mettre à jour dates étape (impacte Gantts)</span>
                </button>
              </div>
            </div>

            {/* Formulaire ajout tâche quotidienne sur plage 08h/j */}
            <form
              onSubmit={handleCreateTask}
              className="rounded-lg border border-slate-200 bg-white p-4 space-y-3 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                <div className="font-semibold text-slate-900">
                  Ajouter une tâche quotidienne d&apos;audit (répartition base 08h / jour ouvrable)
                </div>
                <div className="font-mono text-[11px] text-slate-600 tabular-nums">
                  Équivalent : {plannedTaskHoursComputed}h · Écart simulé :{' '}
                  <span
                    className={
                      previewVarianceHours > 0
                        ? 'font-semibold text-red-700'
                        : previewVarianceHours < 0
                        ? 'font-semibold text-sky-700'
                        : 'font-semibold text-emerald-700'
                    }
                  >
                    {previewVarianceHours > 0
                      ? `+${previewVarianceHours}h`
                      : `${previewVarianceHours}h`}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">
                    Modèle de tâche spécifique (19 exemples)
                  </label>
                  <select
                    value={taskPreset}
                    onChange={(e) => {
                      setTaskPreset(e.target.value);
                      setTaskTitleDraft(e.target.value);
                    }}
                    className="w-full rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
                  >
                    {AUDIT_PLAN_STEP_TASK_EXAMPLES.map((ex) => (
                      <option key={ex} value={ex}>
                        {ex}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">
                    Intitulé de la tâche d&apos;audit
                  </label>
                  <input
                    type="text"
                    required
                    value={taskTitleDraft}
                    onChange={(e) => setTaskTitleDraft(e.target.value)}
                    placeholder="Intitulé de la tâche quotidienne..."
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-7">
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">Auditeur</label>
                  <select
                    value={taskAuditorDraft}
                    onChange={(e) => setTaskAuditorDraft(e.target.value)}
                    className="w-full rounded-md border border-slate-300 bg-slate-50 px-2 py-1.5 font-mono text-xs"
                  >
                    {DEFAULT_AUDITOR_PROFILES.map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.code}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">Unité</label>
                  <select
                    value={taskUnitDraft}
                    onChange={(e) =>
                      setTaskUnitDraft(e.target.value as AuditPlanTaskUnit)
                    }
                    className="w-full rounded-md border border-slate-300 bg-slate-50 px-2 py-1.5 text-xs"
                  >
                    <option value="heure">Heures</option>
                    <option value="jour">Jours (8h/j)</option>
                    <option value="semaine">Semaines (40h)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">
                    Durée prévue
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    value={taskQuantityDraft}
                    onChange={(e) =>
                      setTaskQuantityDraft(Number.parseFloat(e.target.value) || 1)
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">Date début</label>
                  <input
                    type="date"
                    value={taskStartDraft}
                    onChange={(e) => setTaskStartDraft(e.target.value)}
                    className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">
                    Date fin prévue
                  </label>
                  <input
                    type="date"
                    value={taskPlannedEndDraft}
                    onChange={(e) => setTaskPlannedEndDraft(e.target.value)}
                    className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">
                    Heure départ
                  </label>
                  <select
                    value={taskStartHourDraft}
                    onChange={(e) =>
                      setTaskStartHourDraft(Number.parseInt(e.target.value, 10) || 8)
                    }
                    className="w-full rounded-md border border-slate-300 bg-slate-50 px-2 py-1.5 font-mono text-xs"
                  >
                    {[8, 9, 10, 11, 13, 14, 15, 16].map((h) => (
                      <option key={h} value={h}>
                        {String(h).padStart(2, '0')}h00
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">
                    Heures réelles (opt.)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    placeholder="Auto"
                    value={taskActualHoursDraft}
                    onChange={(e) => setTaskActualHoursDraft(e.target.value)}
                    className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-2 text-[11px] text-slate-500">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    La répartition quotidienne par auditeur s&apos;inscrit dans la plage de 08 h / jour ouvrable et met à jour les deux niveaux de Gantt.
                  </span>
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ajouter la tâche</span>
                </button>
              </div>
            </form>

            {/* Liste des tâches planifiées sur l'étape */}
            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-100 text-[11px] font-semibold text-slate-700">
                  <tr>
                    <th className="px-3 py-2">Tâche d&apos;audit</th>
                    <th className="px-3 py-2">Auditeur</th>
                    <th className="px-3 py-2">Début → Fin prévue</th>
                    <th className="px-3 py-2 text-right">Prévu (08h/j)</th>
                    <th className="px-3 py-2 text-right">Réel (h)</th>
                    <th className="px-3 py-2 text-right">Écart auto</th>
                    <th className="px-3 py-2">Statut</th>
                    <th className="px-3 py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {selectedStep.tasks.map((task) => {
                    const variance = task.varianceHours;
                    const schedStatus: AuditPlanScheduleStatus =
                      task.scheduleStatus ||
                      (variance !== undefined && variance > 0
                        ? 'en-retard'
                        : variance !== undefined && variance < 0
                        ? 'en-avance'
                        : 'normal');
                    return (
                      <tr key={task.id} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2 font-medium text-slate-900">
                          {task.title}
                        </td>
                        <td className="px-3 py-2 font-mono text-slate-700">
                          {task.auditor}
                        </td>
                        <td className="px-3 py-2 font-mono tabular-nums text-slate-600">
                          {formatDateFr(task.plannedDate)} →{' '}
                          {formatDateFr(task.plannedEndDate || task.plannedDate)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">
                          {task.plannedDurationHours}h (
                          {formatHoursInUnit(
                            task.plannedDurationHours,
                            task.unit || 'heure'
                          )}
                          )
                        </td>
                        <td className="px-3 py-2 text-right">
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            value={
                              task.actualHours !== undefined ? task.actualHours : ''
                            }
                            placeholder={String(task.plannedDurationHours)}
                            aria-label={`Heures réelles pour ${task.title}`}
                            onChange={(e) => {
                              const v = Number.parseFloat(e.target.value);
                              if (Number.isNaN(v)) return;
                              onUpdateTodoTask(
                                selectedStep.node.id,
                                task.id,
                                { actualHours: round2(Math.max(0, v)), status: 'done' },
                                'Heures réelles plan d’audit ajustées'
                              );
                            }}
                            className="w-16 rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 text-right font-mono text-xs"
                          />
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">
                          <span className={AUDIT_PLAN_SCHEDULE_META[schedStatus].textClass}>
                            {variance === undefined
                              ? '0h'
                              : variance > 0
                              ? `+${variance}h`
                              : `${variance}h`}
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          <select
                            value={task.status}
                            onChange={(e) =>
                              onUpdateTodoTask(
                                selectedStep.node.id,
                                task.id,
                                { status: e.target.value as TodoTaskStatus },
                                'Statut tâche mis à jour'
                              )
                            }
                            aria-label={`Statut pour ${task.title}`}
                            className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px]"
                          >
                            <option value="todo">À faire</option>
                            <option value="in-progress">En cours</option>
                            <option value="done">Terminé</option>
                            <option value="blocked">Bloqué</option>
                          </select>
                        </td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              onDeleteTodoTask(selectedStep.node.id, task.id)
                            }
                            aria-label={`Supprimer ${task.title}`}
                            className="inline-flex items-center justify-center rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {selectedStep.tasks.length === 0 && (
                    <tr>
                      <td colSpan={8} className="px-4 py-6 text-center text-slate-500">
                        Aucune tâche sur cette étape. Utilisez le formulaire ci-dessus pour ajouter les tâches quotidiennes des auditeurs.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ================================================================
            VUE 4 : GANTT NIVEAU 1 — GANTT PAR MISSION (MISSION -> PHASE -> ÉTAPE -> AUDITEUR -> TÂCHES 08H/J)
        ================================================================ */}
        {mode === 'gantt-mission' && selectedMission && (
          <div className="space-y-3">
            <div className="wf-theme-card flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3.5 text-xs">
              <div className="flex flex-wrap items-center gap-2.5">
                <label className="font-medium text-slate-700">Mission :</label>
                <select
                  value={selectedMission.node.id}
                  onChange={(e) => setSelectedMissionId(e.target.value)}
                  className="max-w-sm rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-900"
                >
                  {missions.map((m) => (
                    <option key={m.node.id} value={m.node.id}>
                      {m.node.label}
                    </option>
                  ))}
                </select>
                {renderScheduleStatusBadge(
                  selectedMission.meta.statutProgression,
                  selectedMission.meta.ecartJours
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center rounded-md bg-slate-100 p-0.5">
                  {(
                    [
                      { id: 'heure', label: 'Heures (08h/j)' },
                      { id: 'jour', label: 'Jours' },
                      { id: 'semaine', label: 'Semaines' },
                    ] as Array<{ id: AuditPlanTaskUnit; label: string }>
                  ).map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => setGanttUnit(u.id)}
                      style={
                        ganttUnit === u.id
                          ? {
                              backgroundColor: activeTheme.primaryBtnBg,
                              color: activeTheme.primaryBtnText,
                            }
                          : undefined
                      }
                      className={`rounded px-2 py-1 text-[11px] font-medium cursor-pointer ${
                        ganttUnit === u.id
                          ? 'shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {u.label}
                    </button>
                  ))}
                </div>

                <div className="relative" ref={ganttMissionThemeRef}>
                  <button
                    type="button"
                    aria-expanded={themeMenuAnchor === 'gantt-mission'}
                    onClick={() =>
                      setThemeMenuAnchor((prev) =>
                        prev === 'gantt-mission' ? null : 'gantt-mission'
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full border"
                      style={{
                        backgroundColor: activeTheme.swatchHex,
                        borderColor: activeTheme.swatchBorderHex,
                      }}
                      aria-hidden="true"
                    />
                    <span>Thème : {activeTheme.label}</span>
                    <ChevronDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                  {renderThemeDropdownMenu('gantt-mission')}
                </div>

                <button
                  type="button"
                  onClick={expandAllGanttMission}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Tout déplier
                </button>
                <button
                  type="button"
                  onClick={() => setExpandedGanttKeys(new Set([`m:${selectedMission.node.id}`]))}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Replier étapes
                </button>
                <button
                  type="button"
                  onClick={() => setShowDescriptiveStats(true)}
                  style={{
                    backgroundColor: activeTheme.primaryBtnBg,
                    color: activeTheme.primaryBtnText,
                    borderColor: activeTheme.primaryBtnBorder,
                  }}
                  className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-semibold hover:opacity-90 cursor-pointer"
                >
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Statistique descriptive</span>
                </button>
                <button
                  type="button"
                  onClick={() => applyUserMode('dashboard')}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Dashboard</span>
                </button>
              </div>
            </div>

            {/* Gantt Hiérarchique Multi-Niveau */}
            {(() => {
              const mStartDay = dayOfYear2026(selectedMission.meta.dateDebut);
              const mEndRef =
                selectedMission.meta.dateFinReelle &&
                selectedMission.meta.dateFinReelle > selectedMission.meta.dateFinPrevue
                  ? selectedMission.meta.dateFinReelle
                  : selectedMission.meta.dateFinPrevue;
              const mEndDay = Math.max(mStartDay + 14, dayOfYear2026(mEndRef) + 2);
              const totalSpan = Math.max(15, mEndDay - mStartDay + 1);

              const pctPos = (iso: string) => {
                const d = dayOfYear2026(iso);
                return Math.max(0, Math.min(100, ((d - mStartDay) / totalSpan) * 100));
              };
              const pctWidth = (startIso: string, endIso: string) => {
                const s = dayOfYear2026(startIso);
                const e = Math.max(s + 1, dayOfYear2026(endIso) + 1);
                return Math.max(2.5, Math.min(100, ((e - s) / totalSpan) * 100));
              };

              const mKey = `m:${selectedMission.node.id}`;
              const isMissionOpen = expandedGanttKeys.has(mKey);
              const weekLabels = Array.from(
                { length: Math.max(3, Math.ceil(totalSpan / 7)) },
                (_, idx) => `Sem. ${idx + 1}`
              );

              return (
                <div className="wf-theme-card overflow-x-auto rounded-lg border border-slate-200 bg-white">
                  <div className="min-w-[880px]">
                    {/* En-tête Timeline Mission */}
                    <div
                      style={{
                        backgroundColor: activeTheme.tableHeadBg,
                        color: activeTheme.tableHeadText,
                        borderBottomColor: activeTheme.tableHeadDivider,
                      }}
                      className="wf-table-head-row grid grid-cols-12 border-b text-[11px] font-semibold"
                    >
                      <div className="col-span-5 border-r px-3 py-2">
                        Hiérarchie : Mission → Phase → Étape → Auditeur (08h/j) → Tâches
                      </div>
                      <div className="col-span-2 border-r px-2 py-2 text-right font-mono">
                        Charge / Écart
                      </div>
                      <div
                        className="col-span-5 grid px-2 py-2"
                        style={{ gridTemplateColumns: `repeat(${weekLabels.length}, minmax(0, 1fr))` }}
                      >
                        {weekLabels.map((wl) => (
                          <div
                            key={wl}
                            style={{ borderColor: activeTheme.tableHeadDivider }}
                            className="border-l pl-1 font-mono text-[10px] opacity-90"
                          >
                            {wl}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Ligne Niveau Mission */}
                    <div className="grid grid-cols-12 items-center border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-900">
                      <div className="col-span-5 flex items-center gap-1.5 border-r border-slate-200 px-2.5 py-2">
                        <button
                          type="button"
                          onClick={() => toggleGanttKey(mKey)}
                          className="rounded p-0.5 hover:bg-slate-200 cursor-pointer"
                          aria-label="Déplier la mission"
                        >
                          {isMissionOpen ? (
                            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </button>
                        <span className="truncate">{selectedMission.node.label}</span>
                      </div>
                      <div className="col-span-2 border-r border-slate-200 px-2 py-2 text-right font-mono text-[11px] tabular-nums">
                        {formatHoursInUnit(selectedMission.plannedTaskHours, ganttUnit)} ·{' '}
                        <span className={AUDIT_PLAN_SCHEDULE_META[selectedMission.meta.statutProgression].textClass}>
                          {selectedMission.meta.ecartJours > 0
                            ? `+${selectedMission.meta.ecartJours}j`
                            : `${selectedMission.meta.ecartJours}j`}
                        </span>
                      </div>
                      <div className="col-span-5 relative h-7 px-2 flex items-center">
                        <div
                          data-semantic-cell="true"
                          className={`relative h-4 rounded-sm ${AUDIT_PLAN_SCHEDULE_META[selectedMission.meta.statutProgression].barBg} text-[10px] text-white flex items-center px-1.5 font-mono truncate`}
                          style={{
                            marginLeft: `${pctPos(selectedMission.meta.dateDebut)}%`,
                            width: `${pctWidth(
                              selectedMission.meta.dateDebut,
                              selectedMission.meta.dateFinReelle || selectedMission.meta.dateFinPrevue
                            )}%`,
                          }}
                        >
                          {selectedMission.meta.progressionPct}%
                        </div>
                      </div>
                    </div>

                    {/* Lignes Phases */}
                    {isMissionOpen &&
                      selectedMission.phases.map((phase) => {
                        const pKey = `p:${phase.node.id}`;
                        const isPhaseOpen = expandedGanttKeys.has(pKey);
                        const phaseMeta = AUDIT_PLAN_SCHEDULE_META[phase.statutProgression];
                        return (
                          <React.Fragment key={phase.node.id}>
                            <div className="grid grid-cols-12 items-center border-b border-slate-100 bg-white text-xs font-medium text-slate-900">
                              <div className="col-span-5 flex items-center gap-1.5 border-r border-slate-200 pl-6 pr-2 py-1.5">
                                <button
                                  type="button"
                                  onClick={() => toggleGanttKey(pKey)}
                                  className="rounded p-0.5 hover:bg-slate-100 cursor-pointer"
                                  aria-label={`Déplier ${phase.phaseName}`}
                                >
                                  {isPhaseOpen ? (
                                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                                  ) : (
                                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                                  )}
                                </button>
                                <span className="truncate">{phase.phaseName}</span>
                              </div>
                              <div className="col-span-2 border-r border-slate-200 px-2 py-1.5 text-right font-mono text-[11px] tabular-nums text-slate-600">
                                {phase.steps.length} étapes ·{' '}
                                <span className={phaseMeta.textClass}>
                                  {phase.ecartJours > 0 ? `+${phase.ecartJours}j` : `${phase.ecartJours}j`}
                                </span>
                              </div>
                              <div className="col-span-5 relative h-6 px-2 flex items-center">
                                <div
                                  data-semantic-cell="true"
                                  className={`h-3 rounded-sm ${phaseMeta.barBg} opacity-90`}
                                  style={{
                                    marginLeft: `${pctPos(phase.dateDebut)}%`,
                                    width: `${pctWidth(phase.dateDebut, phase.dateFinReelle)}%`,
                                  }}
                                  title={`${phase.phaseName} : ${formatDateFr(phase.dateDebut)} → ${formatDateFr(phase.dateFinReelle)}`}
                                />
                              </div>
                            </div>

                            {/* Lignes Étapes */}
                            {isPhaseOpen &&
                              phase.steps.map((step) => {
                                const sKey = `s:${step.node.id}`;
                                const isStepOpen = expandedGanttKeys.has(sKey);
                                const stepMeta = AUDIT_PLAN_SCHEDULE_META[step.statutProgression];

                                // Grouper les tâches par auditeur (SEK, JFK, TAK, OHA...)
                                const byAuditor = new Map<string, MissionTodoTask[]>();
                                step.tasks.forEach((t) => {
                                  const arr = byAuditor.get(t.auditor) || [];
                                  arr.push(t);
                                  byAuditor.set(t.auditor, arr);
                                });

                                return (
                                  <React.Fragment key={step.node.id}>
                                    <div className="grid grid-cols-12 items-center border-b border-slate-100 bg-slate-50/40 text-xs text-slate-800">
                                      <div className="col-span-5 flex items-center gap-1.5 border-r border-slate-200 pl-10 pr-2 py-1.5">
                                        <button
                                          type="button"
                                          onClick={() => toggleGanttKey(sKey)}
                                          className="rounded p-0.5 hover:bg-slate-200 cursor-pointer"
                                          aria-label={`Déplier l'étape ${step.node.label}`}
                                        >
                                          {isStepOpen ? (
                                            <ChevronDown className="h-3 w-3" aria-hidden="true" />
                                          ) : (
                                            <ChevronRight className="h-3 w-3" aria-hidden="true" />
                                          )}
                                        </button>
                                        <span className="truncate" title={step.node.label}>
                                          {step.stepNumber}. {step.node.label}
                                        </span>
                                      </div>
                                      <div className="col-span-2 border-r border-slate-200 px-2 py-1.5 text-right font-mono text-[10px] tabular-nums text-slate-600">
                                        {byAuditor.size} aud. · {step.tasks.length} tâches
                                      </div>
                                      <div className="col-span-5 relative h-6 px-2 flex items-center">
                                        <div
                                          data-semantic-cell="true"
                                          className={`h-2.5 rounded-sm ${stepMeta.barBg} opacity-80`}
                                          style={{
                                            marginLeft: `${pctPos(step.dateDebut)}%`,
                                            width: `${pctWidth(step.dateDebut, step.dateFinReelle)}%`,
                                          }}
                                          title={`${step.node.label} : ${formatDateFr(step.dateDebut)} → ${formatDateFr(step.dateFinReelle)}`}
                                        />
                                      </div>
                                    </div>

                                    {/* Lignes Auditeurs -> Tâches (base 08h/jour) */}
                                    {isStepOpen &&
                                      Array.from(byAuditor.entries()).map(([auditor, audTasks]) => {
                                        const aKey = `a:${step.node.id}:${auditor}`;
                                        const isAudOpen = expandedGanttKeys.has(aKey);
                                        const audPlanned = round2(
                                          audTasks.reduce((s, t) => s + t.plannedDurationHours, 0)
                                        );
                                        const audVar = round2(
                                          audTasks.reduce((s, t) => s + (t.varianceHours || 0), 0)
                                        );
                                        const audStatus: AuditPlanScheduleStatus =
                                          audVar > 0
                                            ? 'en-retard'
                                            : audVar < 0
                                            ? 'en-avance'
                                            : 'normal';
                                        const audMeta = AUDIT_PLAN_SCHEDULE_META[audStatus];

                                        return (
                                          <React.Fragment key={aKey}>
                                            <div className="grid grid-cols-12 items-center border-b border-slate-100 bg-white text-[11px] text-slate-800">
                                              <div className="col-span-5 flex items-center gap-1.5 border-r border-slate-200 pl-14 pr-2 py-1">
                                                <button
                                                  type="button"
                                                  onClick={() => toggleGanttKey(aKey)}
                                                  className="rounded p-0.5 hover:bg-slate-100 cursor-pointer"
                                                  aria-label={`Déplier auditeur ${auditor}`}
                                                >
                                                  {isAudOpen ? (
                                                    <ChevronDown className="h-3 w-3" aria-hidden="true" />
                                                  ) : (
                                                    <ChevronRight className="h-3 w-3" aria-hidden="true" />
                                                  )}
                                                </button>
                                                <Users className="h-3 w-3 text-slate-500" aria-hidden="true" />
                                                <span className="font-mono font-semibold text-slate-900">
                                                  {auditor}
                                                </span>
                                                <span className="text-slate-500">
                                                  ({audTasks.length} tâches · plage 08h/j)
                                                </span>
                                              </div>
                                              <div className="col-span-2 border-r border-slate-200 px-2 py-1 text-right font-mono text-[10px] tabular-nums">
                                                {formatHoursInUnit(audPlanned, ganttUnit)} ·{' '}
                                                <span className={audMeta.textClass}>
                                                  {audVar > 0 ? `+${audVar}h` : `${audVar}h`}
                                                </span>
                                              </div>
                                                <div className="col-span-5 relative h-5 px-2 flex items-center">
                                                  <div
                                                    data-semantic-cell="true"
                                                    className={`h-2 rounded-sm ${audMeta.barBg} opacity-75`}
                                                    style={{
                                                      marginLeft: `${pctPos(audTasks[0].plannedDate)}%`,
                                                      width: `${pctWidth(
                                                        audTasks[0].plannedDate,
                                                        audTasks[audTasks.length - 1].plannedEndDate ||
                                                          audTasks[audTasks.length - 1].plannedDate
                                                      )}%`,
                                                    }}
                                                  />
                                                </div>
                                              </div>

                                            {/* Tâches quotidiennes de l'auditeur */}
                                            {isAudOpen &&
                                              audTasks.map((t) => {
                                                const tVar = t.varianceHours || 0;
                                                const tStatus: AuditPlanScheduleStatus =
                                                  t.scheduleStatus ||
                                                  (tVar > 0
                                                    ? 'en-retard'
                                                    : tVar < 0
                                                    ? 'en-avance'
                                                    : 'normal');
                                                const tMeta = AUDIT_PLAN_SCHEDULE_META[tStatus];
                                                const tEnd = t.actualEndDate || t.plannedEndDate || t.plannedDate;

                                                return (
                                                  <div
                                                    key={t.id}
                                                    className="grid grid-cols-12 items-center border-b border-slate-100/80 bg-slate-50/30 text-[11px] text-slate-700"
                                                  >
                                                    <div className="col-span-5 flex items-center gap-2 border-r border-slate-200 pl-20 pr-2 py-1">
                                                      <span
                                                        data-semantic-cell="true"
                                                        className={`h-2 w-2 shrink-0 rounded-full ${tMeta.barBg}`}
                                                        aria-hidden="true"
                                                      />
                                                      <span className="truncate" title={t.title}>
                                                        {t.title}
                                                      </span>
                                                    </div>
                                                    <div className="col-span-2 border-r border-slate-200 px-2 py-1 text-right font-mono text-[10px] tabular-nums">
                                                      {formatHoursInUnit(t.plannedDurationHours, ganttUnit)} ·{' '}
                                                      <span className={tMeta.textClass}>
                                                        {tVar > 0 ? `+${tVar}h` : `${tVar}h`}
                                                      </span>
                                                    </div>
                                                    <div className="col-span-5 relative h-5 px-2 flex items-center">
                                                      <div
                                                        data-semantic-cell="true"
                                                        className={`h-2.5 rounded-sm ${tMeta.barBg} text-[9px] text-white px-1 font-mono flex items-center truncate`}
                                                        style={{
                                                          marginLeft: `${pctPos(t.plannedDate)}%`,
                                                          width: `${pctWidth(t.plannedDate, tEnd)}%`,
                                                        }}
                                                        title={`${t.title} (${t.plannedStartHour}h · ${t.plannedDurationHours}h prévus · écart ${tVar}h)`}
                                                      >
                                                        {String(t.plannedStartHour).padStart(2, '0')}h
                                                      </div>
                                                    </div>
                                                  </div>
                                                );
                                              })}
                                          </React.Fragment>
                                        );
                                      })}
                                  </React.Fragment>
                                );
                              })}
                          </React.Fragment>
                        );
                      })}
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* ================================================================
            VUE 5 : GANTT NIVEAU 2 — GANTT PLAN ANNUEL D'AUDIT (EXERCICE DYNAMIQUE)
        ================================================================ */}
        {mode === 'gantt-annuel' && (
          <div className="space-y-3">
            <div className="wf-theme-card flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3.5 text-xs">
              <div className="flex items-center gap-2">
                <GanttChart
                  className="h-4 w-4 shrink-0"
                  style={{ color: missionLinkColor }}
                  aria-hidden="true"
                />
                <span className="font-semibold text-slate-900">
                  Gantt Plan annuel d&apos;audit — Exercice {ganttAnnualYear} ({filteredMissions.length} missions)
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: 'all', label: `Toutes (${missions.length})` },
                    { id: 'en-avance', label: `En avance (${metrics.countAhead})` },
                    { id: 'normal', label: `Normal (${metrics.countNormal})` },
                    { id: 'en-retard', label: `En retard (${metrics.countLate})` },
                  ] as Array<{ id: 'all' | AuditPlanScheduleStatus; label: string }>
                ).map((f) => {
                  const isActive = scheduleFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setScheduleFilter(f.id)}
                      style={
                        isActive
                          ? {
                              backgroundColor: activeTheme.primaryBtnBg,
                              color: activeTheme.primaryBtnText,
                              borderColor: activeTheme.primaryBtnBorder,
                            }
                          : undefined
                      }
                      className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                        isActive
                          ? ''
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}

                <div className="relative" ref={ganttAnnuelThemeRef}>
                  <button
                    type="button"
                    aria-expanded={themeMenuAnchor === 'gantt-annuel'}
                    onClick={() =>
                      setThemeMenuAnchor((prev) =>
                        prev === 'gantt-annuel' ? null : 'gantt-annuel'
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full border"
                      style={{
                        backgroundColor: activeTheme.swatchHex,
                        borderColor: activeTheme.swatchBorderHex,
                      }}
                      aria-hidden="true"
                    />
                    <span>Thème : {activeTheme.label}</span>
                    <ChevronDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                  {renderThemeDropdownMenu('gantt-annuel')}
                </div>

                <button
                  type="button"
                  onClick={() => setShowDescriptiveStats(true)}
                  style={{
                    backgroundColor: activeTheme.primaryBtnBg,
                    color: activeTheme.primaryBtnText,
                    borderColor: activeTheme.primaryBtnBorder,
                  }}
                  className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-semibold hover:opacity-90 cursor-pointer"
                >
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Statistique descriptive</span>
                </button>

                <button
                  type="button"
                  onClick={() => applyUserMode('dashboard')}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Dashboard</span>
                </button>
              </div>
            </div>

            <div className="wf-theme-card overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <div className="min-w-[1000px]">
                {/* En-tête 12 mois */}
                <div
                  style={{
                    backgroundColor: activeTheme.tableHeadBg,
                    color: activeTheme.tableHeadText,
                    borderBottomColor: activeTheme.tableHeadDivider,
                  }}
                  className="wf-table-head-row grid grid-cols-12 border-b text-[11px] font-semibold"
                >
                  <div className="col-span-4 border-r px-3 py-2">
                    Mission (Code · Direction · Auditeurs)
                  </div>
                  <div className="col-span-2 border-r px-2 py-2 text-right font-mono">
                    Avanc. / Écart
                  </div>
                  <div className="col-span-6 grid grid-cols-12">
                    {MONTHS_SHORT.map((mo, idx) => (
                      <div
                        key={`${ganttAnnualYear}-${idx + 1}`}
                        style={{ borderColor: activeTheme.tableHeadDivider }}
                        className="border-l py-2 text-center font-mono text-[10px]"
                      >
                        {mo}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Lignes des missions sur la ligne de temps */}
                <div className="divide-y divide-slate-200">
                  {filteredMissions.map((m) => {
                    const startDoy = dayOfYearForYear(m.meta.dateDebut, ganttAnnualYear);
                    const endRef =
                      m.meta.dateFinReelle && m.meta.dateFinReelle > m.meta.dateFinPrevue
                        ? m.meta.dateFinReelle
                        : m.meta.dateFinPrevue;
                    const endDoy = Math.max(startDoy + 7, dayOfYearForYear(endRef, ganttAnnualYear));
                    const leftPct = (startDoy / 365) * 100;
                    const widthPct = Math.max(3, ((endDoy - startDoy) / 365) * 100);
                    const schedMeta = AUDIT_PLAN_SCHEDULE_META[m.meta.statutProgression];

                    return (
                      <div
                        key={m.node.id}
                        className="grid grid-cols-12 items-center text-xs hover:bg-slate-50"
                      >
                        <div className="col-span-4 border-r border-slate-200 px-3 py-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedMissionId(m.node.id);
                              setMode('gantt-mission');
                            }}
                            style={{ color: missionLinkColor }}
                            className="block w-full truncate text-left font-medium hover:underline cursor-pointer"
                            title="Cliquer pour ouvrir le Gantt Niveau 1 de cette mission"
                          >
                            {m.node.label}
                          </button>
                          <div className="mt-0.5 truncate text-[11px] text-slate-500">
                            {m.meta.direction} · Équipe : {m.meta.auditeurs.join(', ')} ({m.meta.dureeSemaines} sem.)
                          </div>
                        </div>

                        <div className="col-span-2 border-r border-slate-200 px-2 py-2 text-right">
                          <div className="font-mono font-semibold tabular-nums text-slate-900">
                            {m.meta.progressionPct}%
                          </div>
                          <div className={`font-mono text-[10px] tabular-nums ${schedMeta.textClass}`}>
                            {schedMeta.shortLabel} (
                            {m.meta.ecartJours > 0 ? `+${m.meta.ecartJours}j` : `${m.meta.ecartJours}j`})
                          </div>
                        </div>

                        <div
                          style={{
                            backgroundImage: activeTheme.isDarkSurface
                              ? 'linear-gradient(to right, rgba(148,163,184,0.18) 1px, transparent 1px)'
                              : 'linear-gradient(to right, rgba(226,232,240,0.55) 1px, transparent 1px)',
                            backgroundSize: '8.3333% 100%',
                          }}
                          className="col-span-6 relative h-10 flex items-center"
                        >
                          <button
                            type="button"
                            data-semantic-cell="true"
                            onClick={() => {
                              setSelectedMissionId(m.node.id);
                              setMode('gantt-mission');
                            }}
                            style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                            title={`${m.node.label} · ${formatDateFr(m.meta.dateDebut)} → ${formatDateFr(
                              endRef
                            )} · ${schedMeta.label}`}
                            className={`absolute h-5 rounded-sm ${schedMeta.barBg} px-1.5 text-left font-mono text-[10px] font-semibold text-white shadow-xs transition-opacity hover:opacity-90 cursor-pointer truncate`}
                          >
                            {m.meta.code}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================
            ACTION 1 : AJOUTER UNE MISSION D'AUDIT (FICHE GUIDÉE + 17 ÉTAPES CRIPP AUTO)
        ================================================================ */}
        {mode === 'add-mission' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!onCreatePlanMission) return;
              const createdId = onCreatePlanMission(
                {
                  code: newCode.trim() || undefined,
                  titre: newTitre.trim() || `Mission d'audit ${newCode}`,
                  secteur: newSecteur,
                  exercice: newExercice,
                  direction: newDirection,
                  objectif: newObjectif,
                  perimetre: newPerimetre,
                  risque: newRisque,
                  normeCripp: newNormeCripp,
                  chefMission: newChef,
                  auditeurs: newAuditeurs.length > 0 ? newAuditeurs : [newChef],
                  startDate: newStartDate,
                  dureeSemaines: newDureeSemaines,
                },
                newMissionDestId || planNatureNode?.id
              );
              if (createdId) {
                setSelectedMissionId(createdId);
                setNewCode('');
                setNewTitre('');
                setNewPerimetre('');
                setNewObjectif('');
                setMode('integrale');
                setLocalBanner('Mission créée avec ses 3 phases, 17 étapes CRIPP et 4 outils.');
              }
            }}
            className="rounded-xl border border-slate-200 bg-white p-4 space-y-4 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Créer une mission d&apos;audit (génération auto des 17 étapes &amp; Gantt)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Structure complète : Phase de préparation (11 étapes), Réalisation, Conclusion (5 étapes) et 4 Outils.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMode('integrer')}
                className="rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Retour au tableau
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="block sm:col-span-2">
                <span className="text-[11px] font-medium text-slate-600">
                  Destination Plan annuel d&apos;audit
                </span>
                <select
                  value={newMissionDestId}
                  onChange={(e) => setNewMissionDestId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
                >
                  {planDestinations.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-[11px] font-medium text-slate-600">Code mission</span>
                <input
                  type="text"
                  required
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value)}
                  placeholder="IND-26-13"
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                />
              </label>

              <label className="block">
                <span className="text-[11px] font-medium text-slate-600">Exercice / Secteur</span>
                <div className="mt-1 flex gap-1.5">
                  <input
                    type="text"
                    value={newExercice}
                    onChange={(e) => setNewExercice(e.target.value)}
                    className="w-20 rounded-md border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs"
                  />
                  <input
                    type="text"
                    value={newSecteur}
                    onChange={(e) => setNewSecteur(e.target.value)}
                    className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs"
                  />
                </div>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="text-[11px] font-medium text-slate-600">
                  Intitulé de la mission *
                </span>
                <input
                  type="text"
                  required
                  value={newTitre}
                  onChange={(e) => setNewTitre(e.target.value)}
                  placeholder="Ex : Audit Cybersécurité ERP & Gestion des Accès"
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </label>

              <label className="block">
                <span className="text-[11px] font-medium text-slate-600">Direction auditée</span>
                <input
                  type="text"
                  value={newDirection}
                  onChange={(e) => setNewDirection(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="text-[11px] font-medium text-slate-600">Objectif principal</span>
                <textarea
                  rows={2}
                  value={newObjectif}
                  onChange={(e) => setNewObjectif(e.target.value)}
                  placeholder="Objectif d'évaluation et maîtrise des risques..."
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </label>

              <label className="block">
                <span className="text-[11px] font-medium text-slate-600">Périmètre couvert</span>
                <textarea
                  rows={2}
                  value={newPerimetre}
                  onChange={(e) => setNewPerimetre(e.target.value)}
                  placeholder="Sites, processus, systèmes ou flux..."
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <label className="block">
                <span className="text-[11px] font-medium text-slate-600">Niveau de risque</span>
                <select
                  value={newRisque}
                  onChange={(e) =>
                    setNewRisque(e.target.value as AuditPlanMissionMeta['risque'])
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="Critique">Critique</option>
                  <option value="Élevé">Élevé</option>
                  <option value="Moyen">Moyen</option>
                  <option value="Faible">Faible</option>
                </select>
              </label>

              <label className="block">
                <span className="text-[11px] font-medium text-slate-600">Date début</span>
                <input
                  type="date"
                  value={newStartDate}
                  onChange={(e) => setNewStartDate(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                />
              </label>

              <label className="block">
                <span className="text-[11px] font-medium text-slate-600">Durée (semaines)</span>
                <input
                  type="number"
                  min={1}
                  max={26}
                  value={newDureeSemaines}
                  onChange={(e) =>
                    setNewDureeSemaines(Math.max(1, Number.parseInt(e.target.value, 10) || 1))
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                />
              </label>

              <label className="block">
                <span className="text-[11px] font-medium text-slate-600">Chef de mission</span>
                <select
                  value={newChef}
                  onChange={(e) => setNewChef(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                >
                  {availableAuditorCodes.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="text-[11px] font-medium text-slate-600">Norme CRIPP associée</span>
                <select
                  value={newNormeCripp}
                  onChange={(e) => setNewNormeCripp(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  {CRIPP_STANDARDS.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>

              <div>
                <span className="block text-[11px] font-medium text-slate-600 mb-1">
                  Équipe d&apos;auditeurs affectée ({newAuditeurs.length})
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {availableAuditorCodes.map((c) => {
                    const checked = newAuditeurs.includes(c);
                    return (
                      <label
                        key={c}
                        className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setNewAuditeurs((prev) =>
                              checked ? prev.filter((x) => x !== c) : [...prev, c]
                            )
                          }
                          className="accent-blue-600"
                        />
                        <span className="font-mono text-[11px]">{c}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setMode('integrer')}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={!onCreatePlanMission}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-40 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Créer la mission (17 étapes auto)</span>
              </button>
            </div>
          </form>
        )}

        {/* ================================================================
            ACTION 2 : IMPORTER UN PLAN D'AUDIT EXCEL / CSV (MAPPING + APERÇU)
        ================================================================ */}
        {mode === 'import-excel' && (
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Importer un Plan annuel d&apos;audit depuis Excel (.xlsx) ou CSV
                </h3>
                <p className="text-[11px] text-slate-500">
                  Correspondance automatique des colonnes, aperçu des lignes et choix Ajouter ou Remplacer.
                </p>
              </div>
              <button
                type="button"
                onClick={() => downloadAuditPlanTemplateExcel(customRubriques)}
                className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Télécharger modèle Excel vierge</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block">
                <span className="text-[11px] font-medium text-slate-600">Dossier cible</span>
                <select
                  value={excelDestId}
                  onChange={(e) => setExcelDestId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs"
                >
                  {planDestinations.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-[11px] font-medium text-slate-600">Mode d&apos;intégration</span>
                <select
                  value={excelImportMode}
                  onChange={(e) =>
                    setExcelImportMode(e.target.value as 'append' | 'replace')
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="append">Ajouter aux missions existantes</option>
                  <option value="replace">Remplacer les missions du dossier cible</option>
                </select>
              </label>

              <div>
                <span className="block text-[11px] font-medium text-slate-600 mb-1">
                  Fichier Excel / CSV
                </span>
                <input
                  ref={excelInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setExcelError(null);
                    try {
                      const preview = await parsePlanExcelFileRawRows(
                        file,
                        undefined,
                        customRubriques
                      );
                      setExcelFile(file);
                      setExcelPreview(preview);
                      setExcelMapping(preview.autoMapping);
                    } catch {
                      setExcelError("Impossible de lire ce fichier Excel ou CSV.");
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => excelInputRef.current?.click()}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-blue-400 bg-blue-50/70 px-3 py-1.5 text-xs font-medium text-blue-800 hover:bg-blue-100 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{excelFile ? excelFile.name : 'Choisir un fichier .xlsx / .csv'}</span>
                </button>
              </div>
            </div>

            {excelError && (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {excelError}
              </div>
            )}

            {excelPreview && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-slate-700">Onglet :</span>
                    <select
                      value={excelPreview.activeSheet}
                      onChange={async (e) => {
                        if (!excelFile) return;
                        const next = await parsePlanExcelFileRawRows(
                          excelFile,
                          e.target.value,
                          customRubriques
                        );
                        setExcelPreview(next);
                        setExcelMapping(next.autoMapping);
                      }}
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                    >
                      {excelPreview.sheetNames.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                    <span className="text-slate-500">
                      ({excelPreview.rows.length} ligne(s) détectée(s))
                    </span>
                  </div>
                </div>

                {/* Mapping des colonnes */}
                <div className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2 lg:grid-cols-3">
                  {excelPreview.headers.map((h) => (
                    <div key={h} className="flex items-center justify-between gap-2 rounded bg-white px-2.5 py-1.5 border border-slate-200">
                      <span className="truncate font-medium text-slate-700" title={h}>
                        {h}
                      </span>
                      <select
                        value={excelMapping[h] || ''}
                        onChange={(e) =>
                          setExcelMapping((prev) => ({ ...prev, [h]: e.target.value }))
                        }
                        className="max-w-[160px] rounded border border-slate-300 bg-slate-50 px-1.5 py-1 text-[11px]"
                      >
                        <option value="">(Ignorer)</option>
                        <option value="code">Code mission</option>
                        <option value="titre">Intitulé Mission</option>
                        <option value="direction">Direction</option>
                        <option value="objectif">Objectif</option>
                        <option value="perimetre">Périmètre</option>
                        <option value="risque">Risque</option>
                        <option value="chefMission">Chef de mission</option>
                        <option value="auditeurs">Équipe / Auditeurs</option>
                        <option value="dureeSemaines">Durée (sem.)</option>
                        <option value="dateDebut">Date début</option>
                        <option value="progressionPct">Avancement (%)</option>
                        <option value="normeCripp">Norme CRIPP</option>
                        <option value="secteur">Secteur</option>
                        <option value="exercice">Exercice</option>
                        {customRubriques.map((rub) => (
                          <option key={rub.id} value={`custom:${rub.key}`}>
                            + {rub.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>

                {/* Aperçu 5 premières lignes */}
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full border-collapse text-left text-[11px]">
                    <thead className="bg-slate-100 text-slate-700">
                      <tr>
                        {excelPreview.headers.map((h) => (
                          <th key={h} className="px-2.5 py-1.5 whitespace-nowrap">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {excelPreview.rows.slice(0, 5).map((r, rIdx) => (
                        <tr key={rIdx}>
                          {r.map((cell, cIdx) => (
                            <td key={cIdx} className="px-2.5 py-1.5 max-w-[180px] truncate">
                              {cell || '—'}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setMode('integrer')}
                    className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="button"
                    disabled={!onImportPlanMissionsBatch}
                    onClick={() => {
                      if (!onImportPlanMissionsBatch || !excelPreview) return;
                      const mapped = mapRawRowsToPlanInputs(
                        excelPreview.headers,
                        excelPreview.rows,
                        excelMapping
                      );
                      if (mapped.length === 0) {
                        setExcelError('Aucune ligne valide détectée avec le mapping sélectionné.');
                        return;
                      }
                      const firstId = onImportPlanMissionsBatch(
                        mapped,
                        excelDestId || planNatureNode?.id,
                        excelImportMode
                      );
                      if (firstId) setSelectedMissionId(firstId);
                      setMode('integrer');
                      setLocalBanner(
                        `${mapped.length} mission(s) importée(s) depuis « ${excelFile?.name || 'Excel'} » avec leurs 17 étapes.`
                      );
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md bg-emerald-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Importer {excelPreview.rows.length} ligne(s) dans le Plan</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================================================================
            ACTION 5 : INITIALISER UN NOUVEL EXERCICE DE PLAN D'AUDIT (EX. 2027)
        ================================================================ */}
        {mode === 'new-exercice' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!onInitializePlanExercice) return;
              const res = onInitializePlanExercice({
                rootId: initRootId,
                year: initYear,
                reconductMissionIds: initReconductIds,
                resetProgress: initResetProgress,
              });
              if (res) {
                setMode('integrer');
                setLocalBanner(
                  `Exercice ${initYear} initialisé (${res.reconductedCount} mission(s) reconduite(s)).`
                );
              }
            }}
            className="rounded-xl border border-slate-200 bg-white p-4 space-y-4 text-xs"
          >
            <div className="border-b border-slate-100 pb-2.5">
              <h3 className="text-sm font-semibold text-slate-900">
                Initialiser un nouvel exercice du Plan annuel d&apos;audit (ex. Plan 2027)
              </h3>
              <p className="text-[11px] text-slate-500">
                Crée l&apos;exercice annuel dans le pôle choisi avec possibilité de reconduire des missions N → N+1.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block sm:col-span-2">
                <span className="text-[11px] font-medium text-slate-600">Pôle Workflow cible</span>
                <select
                  value={initRootId}
                  onChange={(e) => setInitRootId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs"
                >
                  {trees.map((root) => (
                    <option key={root.id} value={root.id}>
                      {root.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-[11px] font-medium text-slate-600">Année de l&apos;exercice</span>
                <input
                  type="text"
                  required
                  value={initYear}
                  onChange={(e) => setInitYear(e.target.value)}
                  placeholder="2027"
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                />
              </label>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-slate-700">
                  Missions existantes à reconduire en {initYear} (optionnel : {initReconductIds.length} cochée(s))
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setInitReconductIds(allPlanMissions.map((m) => m.node.id))
                    }
                    className="rounded border border-slate-200 px-2 py-0.5 text-[11px] hover:bg-slate-50 cursor-pointer"
                  >
                    Tout cocher
                  </button>
                  <button
                    type="button"
                    onClick={() => setInitReconductIds([])}
                    className="rounded border border-slate-200 px-2 py-0.5 text-[11px] hover:bg-slate-50 cursor-pointer"
                  >
                    Plan vierge (0)
                  </button>
                </div>
              </div>

              <div className="max-h-48 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-2 space-y-1">
                {allPlanMissions.map((m) => {
                  const checked = initReconductIds.includes(m.node.id);
                  return (
                    <label
                      key={m.node.id}
                      className="flex items-center justify-between gap-2 rounded bg-white px-2.5 py-1.5 border border-slate-200 cursor-pointer"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setInitReconductIds((prev) =>
                              checked ? prev.filter((id) => id !== m.node.id) : [...prev, m.node.id]
                            )
                          }
                          className="accent-blue-600"
                        />
                        <span className="truncate font-medium text-slate-800">{m.node.label}</span>
                      </span>
                      <span className="font-mono text-[10px] text-slate-500 shrink-0">
                        {m.meta.exercice} · {m.meta.dureeSemaines} sem.
                      </span>
                    </label>
                  );
                })}
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={initResetProgress}
                  onChange={(e) => setInitResetProgress(e.target.checked)}
                  className="accent-blue-600"
                />
                <span>Réinitialiser l&apos;avancement à 0% et décaler les dates vers {initYear}</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-2">
              <button
                type="button"
                onClick={() => setMode('integrer')}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={!onInitializePlanExercice}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-800 cursor-pointer"
              >
                <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Créer l&apos;exercice {initYear}</span>
              </button>
            </div>
          </form>
        )}

        {/* ================================================================
            ACTION 6 : MODIFIER TOUTES LES DONNÉES DE LA MISSION (ÉDITION GLOBALE)
        ================================================================ */}
        {mode === 'edit-all' && selectedMission && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onUpdateMissionMeta?.(selectedMission.node.id, {
                code: editCodeDraft,
                titre: editTitreDraft,
                secteur: editSecteurDraft,
                exercice: editExerciceDraft,
                direction: editDirectionDraft,
                perimetre: editPerimetreDraft,
                objectif: editObjectifDraft,
                risque: editRisqueDraft,
                normeCripp: bulkFormNormeCripp,
                chefMission: editChefDraft,
                auditeurs:
                  editAuditeursDraft.length > 0 ? editAuditeursDraft : [editChefDraft || 'SEK'],
                dureeSemaines: editDureeDraft,
                dateDebut: editDebutDraft,
                dateFinPrevue: editFinPrevueDraft,
                dateFinReelle: editFinReelleDraft,
                budgetHeures: bulkFormBudget,
                heuresRealisees: bulkFormRealisees,
                progressionPct: editProgDraft,
                customFields: editCustomDraft,
              });
              setMode('integrale');
              setLocalBanner(`Fiche mission ${editCodeDraft} enregistrée (toutes rubriques).`);
            }}
            className="rounded-xl border border-slate-200 bg-white p-4 space-y-4 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-900">Mission :</span>
                <select
                  value={selectedMission.node.id}
                  onChange={(e) => setSelectedMissionId(e.target.value)}
                  className="max-w-md rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-medium"
                >
                  {missions.map((mi) => (
                    <option key={mi.node.id} value={mi.node.id}>
                      {mi.node.label}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => setMode('integrale')}
                className="rounded-md border border-slate-200 px-2.5 py-1 text-[11px] text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Retour fiche accordéon
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <label className="block">
                <span className="text-[11px] text-slate-500">1. Code</span>
                <input
                  type="text"
                  value={editCodeDraft}
                  onChange={(e) => setEditCodeDraft(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-[11px] text-slate-500">2. Intitulé mission</span>
                <input
                  type="text"
                  value={editTitreDraft}
                  onChange={(e) => setEditTitreDraft(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-slate-500">Exercice / Secteur</span>
                <div className="mt-1 flex gap-1.5">
                  <input
                    type="text"
                    value={editExerciceDraft}
                    onChange={(e) => setEditExerciceDraft(e.target.value)}
                    className="w-20 rounded-md border border-slate-300 px-2 py-1.5 font-mono text-xs"
                  />
                  <input
                    type="text"
                    value={editSecteurDraft}
                    onChange={(e) => setEditSecteurDraft(e.target.value)}
                    className="min-w-0 flex-1 rounded-md border border-slate-300 px-2 py-1.5 text-xs"
                  />
                </div>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="text-[11px] text-slate-500">3. Direction</span>
                <input
                  type="text"
                  value={editDirectionDraft}
                  onChange={(e) => setEditDirectionDraft(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-slate-500">Périmètre</span>
                <input
                  type="text"
                  value={editPerimetreDraft}
                  onChange={(e) => setEditPerimetreDraft(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </label>
            </div>

            <label className="block">
              <span className="text-[11px] text-slate-500">4. Objectif principal</span>
              <textarea
                rows={2}
                value={editObjectifDraft}
                onChange={(e) => setEditObjectifDraft(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <label className="block">
                <span className="text-[11px] text-slate-500">5. Risque</span>
                <select
                  value={editRisqueDraft}
                  onChange={(e) =>
                    setEditRisqueDraft(e.target.value as AuditPlanMissionMeta['risque'])
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                >
                  <option value="Critique">Critique</option>
                  <option value="Élevé">Élevé</option>
                  <option value="Moyen">Moyen</option>
                  <option value="Faible">Faible</option>
                </select>
              </label>
              <label className="block sm:col-span-2">
                <span className="text-[11px] text-slate-500">Norme CRIPP</span>
                <input
                  type="text"
                  value={bulkFormNormeCripp}
                  onChange={(e) => setBulkFormNormeCripp(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-slate-500">Chef de mission</span>
                <select
                  value={editChefDraft}
                  onChange={(e) => setEditChefDraft(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                >
                  {availableAuditorCodes.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
              <label className="block">
                <span className="text-[11px] text-slate-500">7. Durée (sem.)</span>
                <input
                  type="number"
                  min={1}
                  max={26}
                  value={editDureeDraft}
                  onChange={(e) =>
                    setEditDureeDraft(Math.max(1, Number.parseInt(e.target.value, 10) || 1))
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 font-mono text-xs"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-slate-500">8. Début</span>
                <input
                  type="date"
                  value={editDebutDraft}
                  onChange={(e) => setEditDebutDraft(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 font-mono text-xs"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-slate-500">9. Fin prévue</span>
                <input
                  type="date"
                  value={editFinPrevueDraft}
                  onChange={(e) => setEditFinPrevueDraft(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 font-mono text-xs"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-slate-500">Fin réelle</span>
                <input
                  type="date"
                  value={editFinReelleDraft}
                  onChange={(e) => setEditFinReelleDraft(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 font-mono text-xs"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-slate-500">Budget (h)</span>
                <input
                  type="number"
                  min={0}
                  value={bulkFormBudget}
                  onChange={(e) =>
                    setBulkFormBudget(Number.parseFloat(e.target.value) || 0)
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 font-mono text-xs"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-slate-500">10. Avancement (%)</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={editProgDraft}
                  onChange={(e) =>
                    setEditProgDraft(
                      Math.min(100, Math.max(0, Number.parseInt(e.target.value, 10) || 0))
                    )
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 font-mono text-xs"
                />
              </label>
            </div>

            {customRubriques.length > 0 && (
              <div className="space-y-2 border-t border-slate-100 pt-3">
                <div className="text-[11px] font-semibold text-violet-800">
                  Rubriques personnalisées ({customRubriques.length})
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {customRubriques.map((rub) => (
                    <label key={rub.id} className="block">
                      <span className="text-[11px] text-slate-500">{rub.label}</span>
                      {rub.multiline ? (
                        <textarea
                          rows={2}
                          value={editCustomDraft[rub.key] || ''}
                          onChange={(e) =>
                            setEditCustomDraft((prev) => ({
                              ...prev,
                              [rub.key]: e.target.value,
                            }))
                          }
                          className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                        />
                      ) : (
                        <input
                          type="text"
                          value={editCustomDraft[rub.key] || ''}
                          onChange={(e) =>
                            setEditCustomDraft((prev) => ({
                              ...prev,
                              [rub.key]: e.target.value,
                            }))
                          }
                          className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                        />
                      )}
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-2">
              <button
                type="button"
                onClick={() => setMode('integrale')}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-4 py-1.5 text-xs font-medium text-white hover:bg-blue-800 cursor-pointer"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Enregistrer toutes les modifications</span>
              </button>
            </div>
          </form>
        )}

        {/* ================================================================
            ACTION 7 : AFFECTER / RÉALLOUER L'ÉQUIPE & CHARGE 08H/J
        ================================================================ */}
        {mode === 'equipe' && selectedMission && (
          <div className="space-y-4 text-xs">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onReallocateMissionTeam?.(
                  selectedMission.node.id,
                  teamChefDraft,
                  teamAuditeursDraft,
                  teamRebalanceTasks
                );
                setLocalBanner(
                  `Équipe réallouée pour ${selectedMission.meta.code} (Chef : ${teamChefDraft}).`
                );
              }}
              className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Réallocation Chef de mission &amp; Auditeurs (base 08h/j)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Détecte automatiquement les journées en surcharge (&gt; 8h/j) à travers tout le Plan d&apos;audit.
                  </p>
                </div>
                <select
                  value={selectedMission.node.id}
                  onChange={(e) => setSelectedMissionId(e.target.value)}
                  className="max-w-sm rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium"
                >
                  {missions.map((mi) => (
                    <option key={mi.node.id} value={mi.node.id}>
                      {mi.node.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="block">
                  <span className="text-[11px] font-medium text-slate-600">Chef de mission</span>
                  <select
                    value={teamChefDraft}
                    onChange={(e) => setTeamChefDraft(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                  >
                    {Array.from(new Set([...availableAuditorCodes, ...teamAuditeursDraft])).map(
                      (c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      )
                    )}
                  </select>
                </label>

                <div className="sm:col-span-2">
                  <span className="block text-[11px] font-medium text-slate-600 mb-1">
                    Auditeurs affectés ({teamAuditeursDraft.length})
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {Array.from(new Set([...availableAuditorCodes, ...teamAuditeursDraft])).map(
                      (c) => {
                        const checked = teamAuditeursDraft.includes(c);
                        return (
                          <label
                            key={c}
                            className="inline-flex items-center gap-1.5 rounded border border-slate-200 bg-slate-50 px-2.5 py-1 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setTeamAuditeursDraft((prev) =>
                                  checked ? prev.filter((x) => x !== c) : [...prev, c]
                                )
                              }
                              className="accent-blue-600"
                            />
                            <span className="font-mono">{c}</span>
                          </label>
                        );
                      }
                    )}

                    <div className="inline-flex items-center gap-1">
                      <input
                        type="text"
                        value={customAuditorInput}
                        onChange={(e) => setCustomAuditorInput(e.target.value.toUpperCase())}
                        placeholder="Trigramme..."
                        maxLength={6}
                        className="w-24 rounded border border-slate-300 px-2 py-1 font-mono text-[11px]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const code = customAuditorInput.trim().toUpperCase();
                          if (!code) return;
                          setTeamAuditeursDraft((prev) =>
                            prev.includes(code) ? prev : [...prev, code]
                          );
                          setCustomAuditorInput('');
                        }}
                        className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium hover:bg-slate-50 cursor-pointer"
                      >
                        + Ajouter
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={teamRebalanceTasks}
                    onChange={(e) => setTeamRebalanceTasks(e.target.checked)}
                    className="accent-blue-600"
                  />
                  <span>
                    Rééquilibrer automatiquement les étapes et tâches ouvertes entre les auditeurs affectés
                  </span>
                </label>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-800 cursor-pointer"
                >
                  <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Enregistrer l&apos;équipe</span>
                </button>
              </div>
            </form>

            {/* Matrice de charge 08h/j & conflits par auditeur */}
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-100 text-[11px] font-semibold text-slate-700">
                  <tr>
                    <th className="px-3 py-2">Auditeur</th>
                    <th className="px-3 py-2 text-right">Missions</th>
                    <th className="px-3 py-2 text-right">Heures planifiées</th>
                    <th className="px-3 py-2 text-right">Heures réelles</th>
                    <th className="px-3 py-2">Surcharges (&gt; 8h/jour ouvrable)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {workloadMatrix.map((row) => (
                    <tr key={row.auditor} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2 font-medium text-slate-900">
                        <span className="font-mono font-semibold">{row.auditor}</span> ·{' '}
                        <span className="text-slate-600">{row.name}</span>
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">
                        {row.missionsCount} ({row.missionCodes.slice(0, 4).join(', ')}
                        {row.missionCodes.length > 4 ? '...' : ''})
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">
                        {row.totalPlannedHours}h
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">
                        {row.totalActualHours}h
                      </td>
                      <td className="px-3 py-2">
                        {row.overloadedDays.length === 0 ? (
                          <span className="text-emerald-700 font-medium">
                            Capacité 08h/j respectée
                          </span>
                        ) : (
                          <span className="text-red-700 font-medium">
                            {row.overloadedDays.length} jour(s) en surcharge (max{' '}
                            {Math.max(...row.overloadedDays.map((d) => d.hours))}h le{' '}
                            {formatDateFr(row.overloadedDays[0].date)})
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ================================================================
            ACTION 8 : REPLANIFIER LES DATES & RECALCULER EN CASCADE
        ================================================================ */}
        {mode === 'replanifier' && selectedMission && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onRescheduleMissionCascade?.(selectedMission.node.id, {
                mode: cascadeMode,
                newDateDebut: cascadeStartDate,
                newDateFinPrevue: cascadeEndDate,
                shiftDays: cascadeMode === 'shift' ? cascadeShiftDays : undefined,
                dureeSemaines: cascadeMode === 'fit' ? cascadeWeeks : undefined,
              });
              setLocalBanner(
                `Dates replanifiées en cascade sur les 3 phases, 17 étapes et tâches de ${selectedMission.meta.code}.`
              );
            }}
            className="rounded-xl border border-slate-200 bg-white p-4 space-y-4 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Replanification en cascade (Mission → 3 Phases → 17 Étapes → Tâches 08h/j)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Cale automatiquement chaque date sur les jours ouvrables et met à jour les Gantts Niv. 1 &amp; 2.
                </p>
              </div>
              <select
                value={selectedMission.node.id}
                onChange={(e) => setSelectedMissionId(e.target.value)}
                className="max-w-sm rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium"
              >
                {missions.map((mi) => (
                  <option key={mi.node.id} value={mi.node.id}>
                    {mi.node.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex items-start gap-2 rounded-lg border border-slate-200 p-3 cursor-pointer hover:bg-slate-50">
                <input
                  type="radio"
                  name="cascadeMode"
                  checked={cascadeMode === 'shift'}
                  onChange={() => setCascadeMode('shift')}
                  className="mt-0.5 accent-blue-600"
                />
                <div>
                  <div className="font-semibold text-slate-900">
                    Décaler toute la mission (Shift +/- N jours ouvrables)
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Conserve les durées et écarts relatifs de chaque phase, étape et tâche.
                  </div>
                </div>
              </label>

              <label className="flex items-start gap-2 rounded-lg border border-slate-200 p-3 cursor-pointer hover:bg-slate-50">
                <input
                  type="radio"
                  name="cascadeMode"
                  checked={cascadeMode === 'fit'}
                  onChange={() => setCascadeMode('fit')}
                  className="mt-0.5 accent-blue-600"
                />
                <div>
                  <div className="font-semibold text-slate-900">
                    Recalculer proportionnellement (Nouvelle plage début → fin)
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Redistribue les 3 phases (35% Prép / 40% Réal / 25% Concl) et les étapes sur la nouvelle durée.
                  </div>
                </div>
              </label>
            </div>

            {cascadeMode === 'shift' ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 max-w-xl">
                <label className="block">
                  <span className="text-[11px] text-slate-600">
                    Décalage en jours ouvrables (ex: +5 ou -5)
                  </span>
                  <input
                    type="number"
                    value={cascadeShiftDays}
                    onChange={(e) =>
                      setCascadeShiftDays(Number.parseInt(e.target.value, 10) || 0)
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                  />
                </label>
                <div className="rounded-md bg-slate-50 px-3 py-2 border border-slate-200">
                  <div className="text-[11px] text-slate-500">Aperçu nouvelle période</div>
                  <div className="mt-0.5 font-mono font-semibold text-slate-900">
                    {formatDateFr(addWorkingDays(selectedMission.meta.dateDebut, cascadeShiftDays))} →{' '}
                    {formatDateFr(addWorkingDays(selectedMission.meta.dateFinPrevue, cascadeShiftDays))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 max-w-2xl">
                <label className="block">
                  <span className="text-[11px] text-slate-600">Nouvelle date début</span>
                  <input
                    type="date"
                    value={cascadeStartDate}
                    onChange={(e) => setCascadeStartDate(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-slate-600">Nouvelle date fin prévue</span>
                  <input
                    type="date"
                    value={cascadeEndDate}
                    onChange={(e) => setCascadeEndDate(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-slate-600">Durée cible (semaines)</span>
                  <input
                    type="number"
                    min={1}
                    max={26}
                    value={cascadeWeeks}
                    onChange={(e) =>
                      setCascadeWeeks(Math.max(1, Number.parseInt(e.target.value, 10) || 1))
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                  />
                </label>
              </div>
            )}

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-2">
              <button
                type="submit"
                disabled={!onRescheduleMissionCascade}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-4 py-1.5 text-xs font-medium text-white hover:bg-blue-800 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Appliquer la replanification en cascade</span>
              </button>
            </div>
          </form>
        )}

        {/* ================================================================
            ACTION 9 : GÉRER LES ÉTAPES ET TÂCHES DE LA MISSION (CRUD ÉTAPES)
        ================================================================ */}
        {mode === 'steps-crud' && selectedMission && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-900">Mission :</span>
                <select
                  value={selectedMission.node.id}
                  onChange={(e) => setSelectedMissionId(e.target.value)}
                  className="max-w-md rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium"
                >
                  {missions.map((mi) => (
                    <option key={mi.node.id} value={mi.node.id}>
                      {mi.node.label}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => setMode('planification')}
                className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-800 hover:bg-blue-100 cursor-pointer"
              >
                <ListTodo className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Gérer les tâches 08h/j</span>
              </button>
            </div>

            {/* Formulaire ajout d'une étape personnalisée */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!onAddPlanStep || !newStepLabel.trim() || !newStepPhaseId) return;
                const createdStepId = onAddPlanStep(selectedMission.node.id, newStepPhaseId, {
                  label: newStepLabel.trim(),
                  dateDebut: newStepStart,
                  dateFin: newStepEnd,
                  assignee: newStepAssignee,
                });
                if (createdStepId) {
                  setNewStepLabel('');
                  setLocalBanner('Nouvelle étape ajoutée à la mission.');
                }
              }}
              className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
            >
              <div className="font-semibold text-slate-900">
                Ajouter une nouvelle étape dans une phase
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-5">
                <label className="block">
                  <span className="text-[11px] text-slate-500">Phase</span>
                  <select
                    value={newStepPhaseId}
                    onChange={(e) => setNewStepPhaseId(e.target.value)}
                    className="mt-1 w-full rounded border border-slate-300 bg-slate-50 px-2 py-1.5 text-xs"
                  >
                    {selectedMission.phases.map((p) => (
                      <option key={p.node.id} value={p.node.id}>
                        {p.phaseName}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block sm:col-span-2">
                  <span className="text-[11px] text-slate-500">Intitulé de l&apos;étape *</span>
                  <input
                    type="text"
                    required
                    value={newStepLabel}
                    onChange={(e) => setNewStepLabel(e.target.value)}
                    placeholder="Ex : Audit flash conformité fournisseur..."
                    className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                </label>

                <label className="block">
                  <span className="text-[11px] text-slate-500">Auditeur</span>
                  <select
                    value={newStepAssignee}
                    onChange={(e) => setNewStepAssignee(e.target.value)}
                    className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs"
                  >
                    {availableAuditorCodes.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="flex items-end">
                  <button
                    type="submit"
                    disabled={!onAddPlanStep}
                    className="inline-flex w-full items-center justify-center gap-1 rounded-md bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Ajouter étape</span>
                  </button>
                </div>
              </div>
            </form>

            {/* Liste des phases & étapes avec Renommer / Monter / Descendre / Supprimer */}
            {selectedMission.phases.map((phase) => (
              <div
                key={phase.node.id}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white"
              >
                <div className="flex items-center justify-between border-b border-slate-200 bg-slate-100 px-3.5 py-2">
                  <span className="font-semibold text-slate-900">
                    {phase.phaseName} ({phase.steps.length} étapes)
                  </span>
                  <span className="font-mono text-[11px] text-slate-600">
                    {formatDateFr(phase.dateDebut)} → {formatDateFr(phase.dateFin)} ·{' '}
                    {phase.progressionPct}%
                  </span>
                </div>
                <div className="divide-y divide-slate-200">
                  {phase.steps.map((step, idx) => {
                    const isEditingStep = editingStepId === step.node.id;
                    return (
                      <div
                        key={step.node.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 hover:bg-slate-50"
                      >
                        {isEditingStep ? (
                          <div className="flex flex-1 flex-wrap items-center gap-2">
                            <input
                              type="text"
                              value={stepEditLabel}
                              onChange={(e) => setStepEditLabel(e.target.value)}
                              className="min-w-[220px] flex-1 rounded border border-slate-300 px-2 py-1 text-xs"
                            />
                            <select
                              value={stepEditAssignee}
                              onChange={(e) => setStepEditAssignee(e.target.value)}
                              className="rounded border border-slate-300 px-2 py-1 font-mono text-xs"
                            >
                              {availableAuditorCodes.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={stepEditProg}
                              onChange={(e) =>
                                setStepEditProg(
                                  Math.min(
                                    100,
                                    Math.max(0, Number.parseInt(e.target.value, 10) || 0)
                                  )
                                )
                              }
                              className="w-16 rounded border border-slate-300 px-2 py-1 font-mono text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                onUpdatePlanStep?.(step.node.id, {
                                  label: stepEditLabel,
                                  assignee: stepEditAssignee,
                                  progressionPct: stepEditProg,
                                });
                                setEditingStepId(null);
                              }}
                              className="rounded bg-blue-700 px-2.5 py-1 text-[11px] font-medium text-white cursor-pointer"
                            >
                              Valider
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingStepId(null)}
                              className="rounded border border-slate-300 px-2 py-1 text-[11px] cursor-pointer"
                            >
                              Annuler
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="min-w-0 flex-1">
                              <div className="font-medium text-slate-900">
                                {step.stepNumber}. {step.node.label}
                              </div>
                              <div className="text-[11px] text-slate-500 font-mono">
                                Resp: {step.node.assignee || step.node.owner || 'SEK'} ·{' '}
                                {formatDateFr(step.dateDebut)} → {formatDateFr(step.dateFin)} ·{' '}
                                {step.progressionPct}% · {step.tasks.length} tâche(s)
                              </div>
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedPhaseId(phase.node.id);
                                  setSelectedStepId(step.node.id);
                                  setMode('planification');
                                }}
                                className="rounded border border-slate-200 px-2 py-1 text-[11px] text-blue-700 hover:bg-blue-50 cursor-pointer"
                              >
                                Tâches ({step.tasks.length})
                              </button>
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() =>
                                  onReorderPlanStep?.(phase.node.id, step.node.id, 'up')
                                }
                                aria-label="Monter l'étape"
                                className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowUp className="h-3 w-3" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === phase.steps.length - 1}
                                onClick={() =>
                                  onReorderPlanStep?.(phase.node.id, step.node.id, 'down')
                                }
                                aria-label="Descendre l'étape"
                                className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowDown className="h-3 w-3" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingStepId(step.node.id);
                                  setStepEditLabel(step.node.label);
                                  setStepEditAssignee(
                                    step.node.assignee || step.node.owner || 'SEK'
                                  );
                                  setStepEditProg(step.progressionPct);
                                }}
                                aria-label="Modifier l'étape"
                                className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-100 cursor-pointer"
                              >
                                <SquarePen className="h-3 w-3" aria-hidden="true" />
                              </button>
                              {confirmDeleteStepId === step.node.id ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeletePlanStep?.(step.node.id);
                                    setConfirmDeleteStepId(null);
                                  }}
                                  className="rounded bg-red-600 px-2 py-1 text-[10px] font-medium text-white cursor-pointer"
                                >
                                  Confirmer
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteStepId(step.node.id)}
                                  aria-label="Supprimer l'étape"
                                  className="rounded border border-slate-200 p-1 text-red-600 hover:bg-red-50 cursor-pointer"
                                >
                                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ================================================================
            ACTION 10 : AJOUTER UNE RUBRIQUE / COLONNE PERSONNALISÉE
        ================================================================ */}
        {mode === 'add-rubrique' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!onAddPlanRubrique || !newRubLabel.trim()) return;
              onAddPlanRubrique({
                label: newRubLabel.trim(),
                multiline: newRubMultiline,
                initialValueForCurrent: newRubInitialVal.trim() || undefined,
                missionNodeId: selectedMission?.node.id,
              });
              setNewRubLabel('');
              setNewRubInitialVal('');
              setMode('integrale');
              setLocalBanner(
                `Rubrique « ${newRubLabel.trim()} » ajoutée à toutes les missions du Plan d'audit.`
              );
            }}
            className="rounded-xl border border-slate-200 bg-white p-4 space-y-4 text-xs max-w-2xl"
          >
            <div className="border-b border-slate-100 pb-2.5">
              <h3 className="text-sm font-semibold text-slate-900">
                Ajouter une rubrique / colonne personnalisée au Plan d&apos;audit
              </h3>
              <p className="text-[11px] text-slate-500">
                Cette rubrique apparaîtra immédiatement dans le tableau du Plan (10+N col.), dans la fiche accordéon et dans l&apos;export Excel.
              </p>
            </div>

            <label className="block">
              <span className="text-[11px] font-medium text-slate-600">
                Libellé de la nouvelle rubrique *
              </span>
              <input
                type="text"
                required
                value={newRubLabel}
                onChange={(e) => setNewRubLabel(e.target.value)}
                placeholder="Ex : Budget Déplacement, Entité / Filiale, Validation Comité d'Audit..."
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </label>

            {selectedMission && (
              <label className="block">
                <span className="text-[11px] font-medium text-slate-600">
                  Valeur initiale pour {selectedMission.meta.code} (optionnel)
                </span>
                <input
                  type="text"
                  value={newRubInitialVal}
                  onChange={(e) => setNewRubInitialVal(e.target.value)}
                  placeholder="Ex : Validé COMEX Q1"
                  className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </label>
            )}

            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={newRubMultiline}
                onChange={(e) => setNewRubMultiline(e.target.checked)}
                className="accent-blue-600"
              />
              <span>Champ texte multi-lignes</span>
            </label>

            {customRubriques.length > 0 && (
              <div className="rounded-lg bg-slate-50 p-3 border border-slate-200">
                <div className="text-[11px] font-semibold text-slate-700 mb-1">
                  Rubriques déjà actives ({customRubriques.length})
                </div>
                <div className="flex flex-wrap gap-1.5 text-[11px] text-slate-700">
                  {customRubriques.map((r) => (
                    <span
                      key={r.id}
                      className="rounded border border-slate-200 bg-white px-2 py-0.5"
                    >
                      {r.label}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-2">
              <button
                type="button"
                onClick={() => setMode('integrale')}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={!onAddPlanRubrique}
                className="inline-flex items-center gap-1.5 rounded-md bg-violet-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-violet-800 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Créer la rubrique globale</span>
              </button>
            </div>
          </form>
        )}

        {/* ================================================================
            ACTION 15 : FILTRER, TRIER MULTI-CRITÈRES & ACTIONS GROUPÉES
        ================================================================ */}
        {mode === 'filter-sort' && (() => {
          const allExercices = Array.from(new Set(missions.map((m) => m.meta.exercice)));
          const allDirections = Array.from(new Set(missions.map((m) => m.meta.direction)));
          const selectedMissionsList =
            batchSelectedIds.size > 0
              ? advFilteredMissions.filter((m) => batchSelectedIds.has(m.node.id))
              : advFilteredMissions;
          const delayGroups = buildDelayReminderSummaryForChefs(selectedMissionsList);

          return (
            <div className="space-y-4 text-xs">
              {/* Critères de filtrage et tri */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                  <div className="font-semibold text-slate-900">
                    Filtrage multi-critères &amp; Tri ({advFilteredMissions.length} / {missions.length} missions)
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setScheduleFilter('all');
                        setAdvFilterExercice('all');
                        setAdvFilterRisque('all');
                        setAdvFilterDirection('all');
                        setAdvFilterAuditor('all');
                        setSortField('no');
                        setSortDir('asc');
                      }}
                      className="rounded border border-slate-200 px-2.5 py-1 text-[11px] hover:bg-slate-50 cursor-pointer"
                    >
                      Réinitialiser
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Mot-clé, code, objectif..."
                    className="rounded border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs"
                  />
                  <select
                    value={advFilterExercice}
                    onChange={(e) => setAdvFilterExercice(e.target.value)}
                    className="rounded border border-slate-300 px-2 py-1.5 text-xs"
                  >
                    <option value="all">Tous exercices</option>
                    {allExercices.map((ex) => (
                      <option key={ex} value={ex}>
                        Exercice {ex}
                      </option>
                    ))}
                  </select>
                  <select
                    value={advFilterRisque}
                    onChange={(e) => setAdvFilterRisque(e.target.value)}
                    className="rounded border border-slate-300 px-2 py-1.5 text-xs"
                  >
                    <option value="all">Tous risques</option>
                    <option value="Critique">Critique</option>
                    <option value="Élevé">Élevé</option>
                    <option value="Moyen">Moyen</option>
                    <option value="Faible">Faible</option>
                  </select>
                  <select
                    value={advFilterDirection}
                    onChange={(e) => setAdvFilterDirection(e.target.value)}
                    className="rounded border border-slate-300 px-2 py-1.5 text-xs"
                  >
                    <option value="all">Toutes directions</option>
                    {allDirections.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                  <select
                    value={advFilterAuditor}
                    onChange={(e) => setAdvFilterAuditor(e.target.value)}
                    className="rounded border border-slate-300 font-mono px-2 py-1.5 text-xs"
                  >
                    <option value="all">Tous auditeurs</option>
                    {availableAuditorCodes.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                  <select
                    value={scheduleFilter}
                    onChange={(e) =>
                      setScheduleFilter(e.target.value as 'all' | AuditPlanScheduleStatus)
                    }
                    className="rounded border border-slate-300 px-2 py-1.5 text-xs"
                  >
                    <option value="all">Tous états</option>
                    <option value="en-avance">En avance</option>
                    <option value="normal">Normal</option>
                    <option value="en-retard">En retard</option>
                  </select>
                </div>

                {/* Tri + Actions groupées */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-slate-700">Trier par :</span>
                    <select
                      value={sortField}
                      onChange={(e) =>
                        setSortField(e.target.value as AuditPlanSortField)
                      }
                      className="rounded border border-slate-300 px-2 py-1 text-xs"
                    >
                      <option value="no">Numéro</option>
                      <option value="code">Code mission</option>
                      <option value="risque">Criticité risque</option>
                      <option value="dateDebut">Date début</option>
                      <option value="dateFinPrevue">Date fin prévue</option>
                      <option value="progressionPct">Avancement (%)</option>
                      <option value="ecartJours">Écart (jours)</option>
                      <option value="direction">Direction</option>
                      <option value="chefMission">Chef de mission</option>
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'))
                      }
                      className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-xs hover:bg-slate-50 cursor-pointer"
                    >
                      <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                      <span>{sortDir === 'asc' ? 'Croissant' : 'Décroissant'}</span>
                    </button>
                    {onSortPlanMissions && (
                      <button
                        type="button"
                        onClick={() => {
                          onSortPlanMissions(sortField, sortDir, planNatureNode?.id);
                          setLocalBanner(`Arborescence triée (${sortField} · ${sortDir}).`);
                        }}
                        className="rounded bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-slate-900 cursor-pointer"
                      >
                        Appliquer tri dans l&apos;arbre
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        void exportAuditPlanToExcel(
                          selectedMissionsList,
                          customRubriques,
                          batchSelectedIds.size > 0 ? 'selection' : 'filtre',
                          `Plan annuel d'audit (${selectedMissionsList.length} missions)`
                        );
                        setLocalBanner(
                          `Export Excel multi-onglets généré (${selectedMissionsList.length} missions).`
                        );
                      }}
                      className="inline-flex items-center gap-1.5 rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 cursor-pointer"
                    >
                      <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        Exporter Excel multi-onglets ({selectedMissionsList.length})
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowRelancePreview((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-800 hover:bg-rose-100 cursor-pointer"
                    >
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Relancer Chefs de mission ({delayGroups.length})</span>
                    </button>

                    {onShareNodeById && (selectedMissionsList[0]?.node.id || planNatureNode?.id) && (
                      <button
                        type="button"
                        onClick={() =>
                          onShareNodeById(
                            selectedMissionsList[0]?.node.id || planNatureNode!.id
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-md border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-medium text-sky-800 hover:bg-sky-100 cursor-pointer"
                      >
                        <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Partager par URL</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Aperçu Relance Chefs de mission en retard */}
              {showRelancePreview && (
                <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-rose-900">
                      Récapitulatif des missions / tâches en retard par Chef de mission ({delayGroups.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowRelancePreview(false)}
                      className="text-[11px] text-rose-700 hover:underline cursor-pointer"
                    >
                      Fermer
                    </button>
                  </div>
                  {delayGroups.length === 0 ? (
                    <div className="text-slate-600">
                      Aucune mission en retard dans la sélection actuelle.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {delayGroups.map((g) => {
                        const bodyText = `Bonjour ${g.chefMission},\n\nPoint de suivi Plan annuel d'audit :\n${g.delayedMissions
                          .map(
                            (dm) =>
                              `- ${dm.code} (${dm.titre}) : +${dm.ecartJours}j de retard (${dm.progressionPct}%, fin prévue ${formatDateFr(dm.dateFinPrevue)})`
                          )
                          .join('\n')}\n\nMerci de mettre à jour l'avancement dans E-audit Workflow.`;
                        return (
                          <div
                            key={g.chefMission}
                            className="rounded-lg border border-rose-200 bg-white p-3 space-y-1.5"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-slate-900">
                                {g.auditorName}
                              </span>
                              <span className="font-mono text-[11px] text-red-700">
                                {g.delayedMissions.length} mission(s) · {g.delayedTasksCount} tâche(s)
                              </span>
                            </div>
                            <ul className="text-[11px] text-slate-600 list-disc pl-4">
                              {g.delayedMissions.map((dm) => (
                                <li key={dm.code}>
                                  {dm.code} · {dm.titre} (+{dm.ecartJours}j)
                                </li>
                              ))}
                            </ul>
                            <div className="pt-1 flex gap-2">
                              <a
                                href={`mailto:?subject=${encodeURIComponent(
                                  `[E-audit Workflow] Relance Plan d'audit — ${g.chefMission}`
                                )}&body=${encodeURIComponent(bodyText)}`}
                                className="inline-flex items-center gap-1 rounded bg-rose-700 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-rose-800"
                              >
                                <Send className="h-3 w-3" aria-hidden="true" />
                                <span>Ouvrir email</span>
                              </a>
                              <button
                                type="button"
                                onClick={() => {
                                  void navigator.clipboard?.writeText(bodyText);
                                  setLocalBanner(
                                    `Texte de relance pour ${g.chefMission} copié dans le presse-papiers.`
                                  );
                                }}
                                className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] text-slate-700 hover:bg-slate-50 cursor-pointer"
                              >
                                Copier message
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Tableau sélectionnable */}
              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-100 text-[11px] font-semibold text-slate-700">
                    <tr>
                      <th className="px-3 py-2 w-8">
                        <input
                          type="checkbox"
                          aria-label="Tout sélectionner"
                          checked={
                            advFilteredMissions.length > 0 &&
                            advFilteredMissions.every((m) => batchSelectedIds.has(m.node.id))
                          }
                          onChange={(e) => {
                            if (e.target.checked) {
                              setBatchSelectedIds(
                                new Set(advFilteredMissions.map((m) => m.node.id))
                              );
                            } else {
                              setBatchSelectedIds(new Set());
                            }
                          }}
                          className="accent-blue-600"
                        />
                      </th>
                      <th className="px-3 py-2">Code</th>
                      <th className="px-3 py-2">Mission</th>
                      <th className="px-3 py-2">Direction</th>
                      <th className="px-3 py-2">Risque</th>
                      <th className="px-3 py-2">Chef</th>
                      <th className="px-3 py-2">Période</th>
                      <th className="px-3 py-2 text-right">Avancement</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {advFilteredMissions.map((m) => {
                      const isSel = batchSelectedIds.has(m.node.id);
                      return (
                        <tr key={m.node.id} className="hover:bg-blue-50/40">
                          <td className="px-3 py-2">
                            <input
                              type="checkbox"
                              checked={isSel}
                              onChange={() =>
                                setBatchSelectedIds((prev) => {
                                  const next = new Set(prev);
                                  if (next.has(m.node.id)) next.delete(m.node.id);
                                  else next.add(m.node.id);
                                  return next;
                                })
                              }
                              className="accent-blue-600"
                            />
                          </td>
                          <td className="px-3 py-2 font-mono font-semibold text-slate-900">
                            {m.meta.code}
                          </td>
                          <td className="px-3 py-2">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedMissionId(m.node.id);
                                setMode('integrale');
                              }}
                              className="text-left font-medium text-blue-800 hover:underline cursor-pointer"
                            >
                              {m.node.label.replace(`${m.meta.code} · `, '')}
                            </button>
                          </td>
                          <td className="px-3 py-2 text-slate-700">{m.meta.direction}</td>
                          <td className="px-3 py-2">{m.meta.risque}</td>
                          <td className="px-3 py-2 font-mono">{m.meta.chefMission}</td>
                          <td className="px-3 py-2 font-mono text-[11px] text-slate-600">
                            {formatDateFr(m.meta.dateDebut)} → {formatDateFr(m.meta.dateFinPrevue)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-semibold">
                            {m.meta.progressionPct}% ·{' '}
                            <span
                              className={
                                AUDIT_PLAN_SCHEDULE_META[m.meta.statutProgression].textClass
                              }
                            >
                              {m.meta.ecartJours > 0
                                ? `+${m.meta.ecartJours}j`
                                : `${m.meta.ecartJours}j`}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}
      </div>

      <DescriptiveStatsCarouselModal
        isOpen={showDescriptiveStats}
        onClose={() => setShowDescriptiveStats(false)}
        title={`Plan annuel d'audit (${ganttAnnualYear})`}
        subtitle="Compréhension guidée des indicateurs, graphes, Gantt, valeurs positives/négatives et statuts"
        slides={descriptiveStatsSlides}
        workflowThemeId={resolvedThemeId}
        initialSlideIndex={
          mode === 'gantt-annuel' || mode === 'gantt-mission' || mode === 'integrer'
            ? 6
            : 0
        }
      />

      <DashboardSettingsModal
        isOpen={showDashboardSettings}
        onClose={() => setShowDashboardSettings(false)}
        title={`Dashboard Plan annuel d'audit (${ganttAnnualYear})`}
        widgets={PLAN_DASHBOARD_WIDGETS}
        visibleMap={dashVisibleMap}
        onToggleWidget={toggleDashWidget}
        onSetAllVisible={setAllDashWidgetsVisible}
        onResetDefaults={resetDashWidgetDefaults}
        workflowThemeId={resolvedThemeId}
      />
    </section>
  );
};
