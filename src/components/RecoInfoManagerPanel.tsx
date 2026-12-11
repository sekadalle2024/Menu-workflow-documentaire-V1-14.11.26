import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRightLeft,
  ArrowUpDown,
  Briefcase,
  Building2,
  CalendarRange,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Clock,
  Copy,
  CopyPlus,
  Download,
  FileSpreadsheet,
  FileText,
  FileUp,
  Filter,
  FolderKanban,
  Hash,
  Layers,
  Link2,
  Lock,
  Mail,
  Menu,
  Plus,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  SquarePen,
  Table2,
  Target,
  Trash2,
  TrendingUp,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import {
  extractSuiviRecosFromTrees,
  LiveSuiviRecoEntry,
  SUIVI_RECOS_2024_DATA,
  SUIVI_RECOS_2025_DATA,
} from '../data/suiviRecosSimulation';
import {
  ClientSessionConfig,
  RecoCustomRubrique,
  RecoSortDirection,
  RecoSortField,
  RecoSourceMetadata,
  WorkflowNodeStatus,
  WorkflowTreeNode,
} from '../types/workflow';
import {
  exportTableToExcelXlsx,
  sanitizeFilenameSegment,
} from '../utils/etatExportEngine';
import {
  collectSuiviRecoDestinations,
  collectWorkflowStepCandidates,
  getProofCountForRecoNode,
  getTodayFrDate,
  mapRawRowsToRecos,
  ParsedExcelSheetPreview,
  parseCandidateRecosFromWordFile,
  parseExcelFileRawRows,
  sortRecoEntries,
  WorkflowStepCandidateRecoSource,
} from '../utils/suiviRecosOps';

export type RecoPanelViewMode =
  | 'accordeon'
  | 'source-file'
  | 'echues'
  | 'blank-new'
  | 'edit-all'
  | 'import-excel'
  | 'import-word'
  | 'report-delai'
  | 'plan-diligences'
  | 'add-rubrique'
  | 'transfer'
  | 'filter-sort'
  | 'cloture';
export type RecoSourceSubTab = 'ligne' | 'fichier';

function getTodayIsoLocal(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseRecoDateToLocalMidnight(raw: string): Date | null {
  const clean = (raw || '').trim();
  if (!clean) return null;
  const normalizedLower = clean.toLowerCase();
  if (
    normalizedLower === 'néant' ||
    normalizedLower === 'neant' ||
    normalizedLower === '-' ||
    normalizedLower === '—' ||
    normalizedLower === 'n/a'
  ) {
    return null;
  }

  const frMatch = clean.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (frMatch) {
    const day = Number.parseInt(frMatch[1], 10);
    const month = Number.parseInt(frMatch[2], 10);
    const year = Number.parseInt(frMatch[3], 10);
    const dt = new Date(year, month - 1, day);
    if (
      dt.getFullYear() === year &&
      dt.getMonth() === month - 1 &&
      dt.getDate() === day
    ) {
      return dt;
    }
    return null;
  }

  const isoMatch = clean.match(/^(\d{4})[/.-](\d{1,2})[/.-](\d{1,2})$/);
  if (isoMatch) {
    const year = Number.parseInt(isoMatch[1], 10);
    const month = Number.parseInt(isoMatch[2], 10);
    const day = Number.parseInt(isoMatch[3], 10);
    const dt = new Date(year, month - 1, day);
    if (
      dt.getFullYear() === year &&
      dt.getMonth() === month - 1 &&
      dt.getDate() === day
    ) {
      return dt;
    }
  }
  return null;
}

function formatFrDate(dt: Date): string {
  const d = String(dt.getDate()).padStart(2, '0');
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const y = dt.getFullYear();
  return `${d}/${m}/${y}`;
}

interface RecoInfoManagerPanelProps {
  node: WorkflowTreeNode;
  record: RecoSourceMetadata;
  isLocked: boolean;
  trees?: WorkflowTreeNode[];
  scopeNodeId?: string;
  initialView?: RecoPanelViewMode;
  initialViewNonce?: number;
  openRelanceNonce?: number;
  actionBanner?: string | null;
  customRubriques?: RecoCustomRubrique[];
  checkedRecoIds?: string[];
  session?: ClientSessionConfig;
  onClose: () => void;
  onSelectRecoNode?: (nodeId: string) => void;
  onUpdateRecoMeta?: (recoNodeId: string, patch: Partial<RecoSourceMetadata>) => void;
  onAddBlankReco?: () => void;
  onDuplicateReco?: (recoNodeId: string) => void;
  onDeleteRecos?: (recoNodeIds: string[]) => void;
  onImportRecosBatch?: (
    records: RecoSourceMetadata[],
    targetNodeId: string | undefined,
    mode: 'append' | 'replace'
  ) => void;
  onBatchUpdateStatus?: (
    recoNodeIds: string[],
    nextStatut: 'Non réalisé' | 'En attente' | 'Reporté' | 'Réalisé',
    note?: string
  ) => void;
  onRecordDelayReport?: (
    recoNodeId: string,
    input: {
      reportDelai: string;
      motif: string;
      validator: string;
      setStatusReporte: boolean;
    }
  ) => void;
  onAddCustomRubrique?: (input: {
    label: string;
    multiline?: boolean;
    initialValueForCurrent?: string;
    recoNodeId: string;
  }) => void;
  onTransferOrReassignRecos?: (
    recoNodeIds: string[],
    opts: {
      destinationNodeId?: string;
      responsable?: string;
      emailAudite?: string;
      emailAuditeur?: string;
    }
  ) => void;
  onCloseAndLockReco?: (
    recoNodeId: string,
    opts: { pin?: string; closingNote?: string; bypassProofCheck?: boolean }
  ) => { closed: boolean; error?: string };
  onSortRecos?: (
    field: RecoSortField,
    direction: RecoSortDirection,
    scopeNodeId?: string
  ) => void;
  onTriggerProofUpload?: (recoNodeId: string) => void;
  onOpenProofCrossRef?: (recoNodeId: string) => void;
  onShareRecos?: (targetNodeId?: string) => void;
  onToggleManagerReview?: (nodeId: string) => void;
  onSetNodeStatus?: (status: WorkflowNodeStatus, nodeId: string) => void;
  onAddReviewNote?: (nodeId: string, text: string) => void;
  onToggleReviewNote?: (nodeId: string, noteId: string) => void;
  onDeleteReviewNote?: (nodeId: string, noteId: string) => void;
  onOpenWordDoc?: (node: WorkflowTreeNode) => void;
  onIntegrateCollection?: (collectionNode: WorkflowTreeNode) => void;
  onExpandBranch?: (node: WorkflowTreeNode) => void;
}

const SOURCE_COLUMNS: Array<{ header: string; key: Exclude<keyof RecoSourceMetadata, 'customFields'>; multiline?: boolean }> = [
  { header: 'no', key: 'no' },
  { header: 'Intitule', key: 'intitule' },
  { header: 'Observation', key: 'observation', multiline: true },
  { header: 'Constat', key: 'constat', multiline: true },
  { header: 'Risque', key: 'risque', multiline: true },
  { header: 'Recommandation', key: 'recommandation', multiline: true },
  { header: 'Commentaire audite', key: 'commentaireAudite', multiline: true },
  { header: 'Commentaire auditeur', key: 'commentaireAuditeur', multiline: true },
  { header: 'Plan action', key: 'planAction', multiline: true },
  { header: 'Responsable', key: 'responsable' },
  { header: 'Delai', key: 'delai' },
  { header: 'Evaluation Risque', key: 'evaluationRisque' },
  { header: 'Mission', key: 'mission' },
  { header: 'statut', key: 'statut' },
  { header: 'Document', key: 'document' },
  { header: 'Direction', key: 'direction' },
  { header: 'Processus', key: 'processus' },
  { header: 'Email audite', key: 'emailAudite' },
  { header: 'Email auditeur', key: 'emailAuditeur' },
  { header: 'Report delai', key: 'reportDelai' },
  { header: 'Ref recos', key: 'refRecos' },
  { header: 'Intitule recos', key: 'intituleRecos' },
];

const RECO_SORT_FIELD_LABELS: Record<RecoSortField, string> = {
  no: 'N° séquentiel',
  refRecos: 'Référence Reco',
  evaluationRisque: 'Criticité (Éval. Risque)',
  delai: 'Échéance retenue',
  statut: 'Statut',
  direction: 'Direction',
  responsable: 'Responsable',
};

export const RecoInfoManagerPanel: React.FC<RecoInfoManagerPanelProps> = ({
  node,
  record,
  isLocked,
  trees,
  scopeNodeId,
  initialView = 'accordeon',
  initialViewNonce,
  openRelanceNonce = 0,
  actionBanner,
  customRubriques = [],
  checkedRecoIds = [],
  session,
  onClose,
  onSelectRecoNode,
  onUpdateRecoMeta,
  onAddBlankReco,
  onDuplicateReco,
  onDeleteRecos,
  onImportRecosBatch,
  onBatchUpdateStatus,
  onRecordDelayReport,
  onAddCustomRubrique,
  onTransferOrReassignRecos,
  onCloseAndLockReco,
  onSortRecos,
  onTriggerProofUpload,
  onOpenProofCrossRef,
  onShareRecos,
}) => {
  const [viewMode, setViewMode] = useState<RecoPanelViewMode>(initialView);
  const [sourceSubTab, setSourceSubTab] = useState<RecoSourceSubTab>('ligne');
  const [sourceYearFilter, setSourceYearFilter] = useState<string>('all');
  const [sourceSearch, setSourceSearch] = useState('');
  const [copiedRow, setCopiedRow] = useState(false);
  const [localBanner, setLocalBanner] = useState<string | null>(null);
  const [showMenuRecherche, setShowMenuRecherche] = useState(false);
  const [showMenuStatusSubmenu, setShowMenuStatusSubmenu] = useState(false);
  const [quickRecoSearch, setQuickRecoSearch] = useState('');
  const menuRechercheRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showMenuRecherche) return;
    const onMouseDown = (e: MouseEvent) => {
      if (menuRechercheRef.current && !menuRechercheRef.current.contains(e.target as Node)) {
        setShowMenuRecherche(false);
        setShowMenuStatusSubmenu(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowMenuRecherche(false);
        setShowMenuStatusSubmenu(false);
      }
    };
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showMenuRecherche]);

  // États spécifiques à la vue Table des recos échues
  const [cutoffDateIso, setCutoffDateIso] = useState<string>(() => getTodayIsoLocal());
  const [overdueYearFilter, setOverdueYearFilter] = useState<'all' | '2025' | '2024'>('all');
  const [overdueRiskFilter, setOverdueRiskFilter] = useState<
    'all' | 'Critique' | 'Majeur' | 'Modéré' | 'Mineur'
  >('all');
  const [overdueStatusFilter, setOverdueStatusFilter] = useState<
    'all-open' | 'Non réalisé' | 'Reporté' | 'En attente'
  >('all-open');
  const [overdueSearch, setOverdueSearch] = useState('');
  const [overdueSortBy, setOverdueSortBy] = useState<
    'days-desc' | 'days-asc' | 'risk' | 'ref'
  >('days-desc');
  const [copiedOverdue, setCopiedOverdue] = useState(false);
  const [isExportingOverdue, setIsExportingOverdue] = useState(false);
  const [selectedOverdueKeys, setSelectedOverdueKeys] = useState<Set<string>>(() => new Set());
  const [showRelanceModal, setShowRelanceModal] = useState(false);
  const [showRelanceCustomOptions, setShowRelanceCustomOptions] = useState(false);
  const [relanceGroupByRecipient, setRelanceGroupByRecipient] = useState(true);
  const [relanceSubjectTemplate, setRelanceSubjectTemplate] = useState('');
  const [relanceIntroTemplate, setRelanceIntroTemplate] = useState('');
  const [relanceClosingTemplate, setRelanceClosingTemplate] = useState(
    "Nous vous prions de bien vouloir nous transmettre, sous 48 heures ouvrées, l'état d'avancement actualisé accompagné des pièces justificatives attendues ou, à défaut, un plan de rattrapage daté et validé."
  );
  const [isSendingRelance, setIsSendingRelance] = useState(false);
  const [relanceResult, setRelanceResult] = useState<{
    ok: boolean;
    message: string;
    details?: Array<{
      recipientEmail?: string | null;
      responsable?: string | null;
      refSummary?: string | null;
      status?: string;
      reason?: string;
    }>;
  } | null>(null);

  const [expandedAccordionIds, setExpandedAccordionIds] = useState<Set<string>>(
    () => new Set(['col-intitule'])
  );
  const [activeAccordionId, setActiveAccordionId] = useState<string>('col-intitule');
  const [editingAccordionId, setEditingAccordionId] = useState<string | null>(null);

  // Drafts d'édition des 10 colonnes clés
  const [editNoDraft, setEditNoDraft] = useState<number>(record.no);
  const [editRefDraft, setEditRefDraft] = useState(record.refRecos);
  const [editIntituleRecosDraft, setEditIntituleRecosDraft] = useState(record.intituleRecos);
  const [editIntituleDraft, setEditIntituleDraft] = useState(record.intitule);
  const [editMissionDraft, setEditMissionDraft] = useState(record.mission);
  const [editDirectionDraft, setEditDirectionDraft] = useState(record.direction);
  const [editProcessusDraft, setEditProcessusDraft] = useState(record.processus);
  const [editEvalRisqueDraft, setEditEvalRisqueDraft] = useState(record.evaluationRisque);
  const [editRisqueDraft, setEditRisqueDraft] = useState(record.risque);
  const [editRecoDraft, setEditRecoDraft] = useState(record.recommandation);
  const [editPlanDraft, setEditPlanDraft] = useState(record.planAction);
  const [editResponsableDraft, setEditResponsableDraft] = useState(record.responsable);
  const [editEmailAuditeDraft, setEditEmailAuditeDraft] = useState(record.emailAudite);
  const [editDelaiDraft, setEditDelaiDraft] = useState(record.delai);
  const [editReportDraft, setEditReportDraft] = useState(record.reportDelai);
  const [editStatutDraft, setEditStatutDraft] = useState(record.statut);
  const [editDocDraft, setEditDocDraft] = useState(record.document);
  const [editCustomDraft, setEditCustomDraft] = useState('');

  // États pour les nouveaux modes CRUD / Import / Report / Rubrique / Transfert / Filtre / Clôture
  const [bulkDraft, setBulkDraft] = useState<Record<string, string>>({});
  const [bulkCustomDraft, setBulkCustomDraft] = useState<Record<string, string>>({});

  // Plan d'action & Diligences (#9)
  const [planDilPlanDraft, setPlanDilPlanDraft] = useState('');
  const [planDilAuditeDraft, setPlanDilAuditeDraft] = useState('');
  const [planDilAuditeurDraft, setPlanDilAuditeurDraft] = useState('');
  const [planDilDocDraft, setPlanDilDocDraft] = useState('');

  // Report de délai (#7)
  const [delayNewDate, setDelayNewDate] = useState('');
  const [delayMotif, setDelayMotif] = useState('');
  const [delayValidator, setDelayValidator] = useState('');
  const [delaySetReporte, setDelaySetReporte] = useState(true);

  // Ajouter rubrique personnalisée (#8)
  const [newRubLabel, setNewRubLabel] = useState('');
  const [newRubMultiline, setNewRubMultiline] = useState(false);
  const [newRubInitialVal, setNewRubInitialVal] = useState('');

  // Importer Excel (#2)
  const excelInputRef = useRef<HTMLInputElement | null>(null);
  const [excelFile, setExcelFile] = useState<File | null>(null);
  const [excelPreview, setExcelPreview] = useState<ParsedExcelSheetPreview | null>(null);
  const [excelMapping, setExcelMapping] = useState<Record<string, keyof RecoSourceMetadata | ''>>({});
  const [excelImportMode, setExcelImportMode] = useState<'append' | 'replace'>('append');
  const [excelTargetId, setExcelTargetId] = useState<string>('');
  const [excelError, setExcelError] = useState<string | null>(null);
  const [isParsingExcel, setIsParsingExcel] = useState(false);

  // Importer depuis Word / Étape de mission (#3)
  const wordImportInputRef = useRef<HTMLInputElement | null>(null);
  const [wordSourceMode, setWordSourceMode] = useState<'step' | 'file'>('step');
  const [selectedStepSourceId, setSelectedStepSourceId] = useState<string>('');
  const [wordFileCandidates, setWordFileCandidates] = useState<RecoSourceMetadata[]>([]);
  const [wordFileName, setWordFileName] = useState<string>('');
  const [selectedCandidateIdxs, setSelectedCandidateIdxs] = useState<Set<number>>(() => new Set());
  const [wordImportMode, setWordImportMode] = useState<'append' | 'replace'>('append');
  const [wordTargetId, setWordTargetId] = useState<string>('');
  const [wordError, setWordError] = useState<string | null>(null);
  const [isParsingWord, setIsParsingWord] = useState(false);

  // Transférer / Réaffecter (#10)
  const [transferDestId, setTransferDestId] = useState<string>('');
  const [transferResp, setTransferResp] = useState('');
  const [transferEmailAudite, setTransferEmailAudite] = useState('');
  const [transferEmailAuditeur, setTransferEmailAuditeur] = useState('');
  const [transferApplyToChecked, setTransferApplyToChecked] = useState(false);

  // Filtrer & Trier multi-critères (#14)
  const [mfSearch, setMfSearch] = useState('');
  const [mfStatut, setMfStatut] = useState('all');
  const [mfCrit, setMfCrit] = useState('all');
  const [mfDirection, setMfDirection] = useState('all');
  const [mfResponsable, setMfResponsable] = useState('all');
  const [mfMission, setMfMission] = useState('all');
  const [mfExercice, setMfExercice] = useState('all');
  const [mfEcheance, setMfEcheance] = useState<'all' | 'echues' | '30j' | 'avenir'>('all');
  const [sortField, setSortField] = useState<RecoSortField>('no');
  const [sortDir, setSortDir] = useState<RecoSortDirection>('asc');

  // Clôture / Verrouillage probant (#12)
  const [closurePin, setClosurePin] = useState('');
  const [closureNote, setClosureNote] = useState('');
  const [closureBypassProof, setClosureBypassProof] = useState(false);
  const [closureError, setClosureError] = useState<string | null>(null);

  // Confirm delete banner
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  useEffect(() => {
    setViewMode(initialView);
    setConfirmDeleteOpen(false);
    setClosureError(null);
    setLocalBanner(null);
    setShowMenuRecherche(false);

    if (initialView === 'blank-new' || initialView === 'edit-all') {
      const nextBulk: Record<string, string> = {};
      SOURCE_COLUMNS.forEach((col) => {
        nextBulk[String(col.key)] = String(record[col.key] ?? '');
      });
      const nextCustom: Record<string, string> = {};
      customRubriques.forEach((r) => {
        nextCustom[r.key] = record.customFields?.[r.key] ?? '';
      });
      setBulkDraft(nextBulk);
      setBulkCustomDraft(nextCustom);
    } else if (initialView === 'plan-diligences') {
      setPlanDilPlanDraft(record.planAction || '');
      setPlanDilAuditeDraft(record.commentaireAudite || '');
      setPlanDilAuditeurDraft(record.commentaireAuditeur || '');
      setPlanDilDocDraft(record.document || '');
    } else if (initialView === 'report-delai') {
      setDelayNewDate(
        record.reportDelai && record.reportDelai !== 'Néant'
          ? record.reportDelai
          : getTodayFrDate()
      );
      setDelayMotif('');
      setDelayValidator('');
      setDelaySetReporte(true);
    } else if (initialView === 'transfer') {
      setTransferResp(record.responsable || '');
      setTransferEmailAudite(record.emailAudite || '');
      setTransferEmailAuditeur(record.emailAuditeur || '');
      setTransferApplyToChecked(checkedRecoIds.length > 1);
    }
  }, [initialView, initialViewNonce, node.id]);

  useEffect(() => {
    if (openRelanceNonce > 0) {
      setViewMode('echues');
      setShowRelanceModal(true);
      setRelanceResult(null);
    }
  }, [openRelanceNonce]);

  useEffect(() => {
    setEditingAccordionId(null);
  }, [node.id]);

  const destinationOptions = useMemo(
    () => (trees ? collectSuiviRecoDestinations(trees) : []),
    [trees]
  );

  useEffect(() => {
    if (!excelTargetId && destinationOptions.length > 0) {
      setExcelTargetId(scopeNodeId || destinationOptions[0].id);
    }
    if (!wordTargetId && destinationOptions.length > 0) {
      setWordTargetId(scopeNodeId || destinationOptions[0].id);
    }
    if (!transferDestId && destinationOptions.length > 0) {
      setTransferDestId(destinationOptions[0].id);
    }
  }, [destinationOptions, excelTargetId, wordTargetId, transferDestId, scopeNodeId]);

  const workflowStepSources: WorkflowStepCandidateRecoSource[] = useMemo(() => {
    if (viewMode !== 'import-word' || !trees || !session) return [];
    return collectWorkflowStepCandidates(trees, session);
  }, [viewMode, trees, session]);

  useEffect(() => {
    if (
      viewMode === 'import-word' &&
      wordSourceMode === 'step' &&
      workflowStepSources.length > 0
    ) {
      const current =
        workflowStepSources.find((s) => s.stepNodeId === selectedStepSourceId) ??
        workflowStepSources[0];
      if (current.stepNodeId !== selectedStepSourceId) {
        setSelectedStepSourceId(current.stepNodeId);
        setSelectedCandidateIdxs(
          new Set(current.candidates.map((_, idx) => idx))
        );
      }
    }
  }, [viewMode, wordSourceMode, workflowStepSources, selectedStepSourceId]);

  const proofCount = useMemo(() => getProofCountForRecoNode(node), [node]);

  const liveEntries: LiveSuiviRecoEntry[] = useMemo(() => {
    if (!trees || trees.length === 0) return [];
    const scoped = extractSuiviRecosFromTrees(trees, scopeNodeId);
    if (scoped.some((e) => e.node.id === node.id)) return scoped;
    return extractSuiviRecosFromTrees(trees);
  }, [trees, scopeNodeId, node.id]);

  const filterFacetOptions = useMemo(() => {
    const statuts = new Set<string>();
    const crits = new Set<string>();
    const dirs = new Set<string>();
    const resps = new Set<string>();
    const missions = new Set<string>();
    const exercices = new Set<string>();
    liveEntries.forEach(({ record: r, exerciceLabel }) => {
      if (r.statut.trim()) statuts.add(r.statut.trim());
      if (r.evaluationRisque.trim()) crits.add(r.evaluationRisque.trim());
      if (r.direction.trim()) dirs.add(r.direction.trim());
      if (r.responsable.trim()) resps.add(r.responsable.trim());
      if (r.mission.trim()) missions.add(r.mission.trim());
      if (exerciceLabel.trim()) exercices.add(exerciceLabel.trim());
    });
    return {
      statuts: Array.from(statuts),
      crits: Array.from(crits),
      dirs: Array.from(dirs).sort(),
      resps: Array.from(resps).sort(),
      missions: Array.from(missions).sort(),
      exercices: Array.from(exercices).sort().reverse(),
    };
  }, [liveEntries]);

  const filteredAndSortedEntries = useMemo(() => {
    const q = mfSearch.trim().toLowerCase();
    const today = new Date();
    const todayMid = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    const in30Days = todayMid + 30 * 86400000;

    const filtered = liveEntries.filter(({ record: r, exerciceLabel }) => {
      if (mfStatut !== 'all' && r.statut.trim() !== mfStatut) return false;
      if (mfCrit !== 'all' && r.evaluationRisque.trim() !== mfCrit) return false;
      if (mfDirection !== 'all' && r.direction.trim() !== mfDirection) return false;
      if (mfResponsable !== 'all' && r.responsable.trim() !== mfResponsable) return false;
      if (mfMission !== 'all' && r.mission.trim() !== mfMission) return false;
      if (mfExercice !== 'all' && exerciceLabel.trim() !== mfExercice) return false;

      if (mfEcheance !== 'all') {
        const effStr =
          r.reportDelai && r.reportDelai.trim().toLowerCase() !== 'néant'
            ? r.reportDelai
            : r.delai;
        const dt = parseRecoDateToLocalMidnight(effStr);
        const dtTime = dt ? dt.getTime() : null;
        const isDone = r.statut.trim().toLowerCase() === 'réalisé';
        if (mfEcheance === 'echues' && (isDone || dtTime === null || dtTime >= todayMid)) {
          return false;
        }
        if (
          mfEcheance === '30j' &&
          (isDone || dtTime === null || dtTime < todayMid || dtTime > in30Days)
        ) {
          return false;
        }
        if (mfEcheance === 'avenir' && (dtTime === null || dtTime <= in30Days)) {
          return false;
        }
      }

      if (!q) return true;
      return (
        r.refRecos.toLowerCase().includes(q) ||
        r.intituleRecos.toLowerCase().includes(q) ||
        r.intitule.toLowerCase().includes(q) ||
        r.mission.toLowerCase().includes(q) ||
        r.direction.toLowerCase().includes(q) ||
        r.processus.toLowerCase().includes(q) ||
        r.responsable.toLowerCase().includes(q) ||
        r.recommandation.toLowerCase().includes(q) ||
        r.planAction.toLowerCase().includes(q) ||
        String(r.no).includes(q)
      );
    });

    return sortRecoEntries(filtered, sortField, sortDir);
  }, [
    liveEntries,
    mfSearch,
    mfStatut,
    mfCrit,
    mfDirection,
    mfResponsable,
    mfMission,
    mfExercice,
    mfEcheance,
    sortField,
    sortDir,
  ]);

  const excelMappedPreviewRecos = useMemo(() => {
    if (!excelPreview) return [];
    return mapRawRowsToRecos(
      excelPreview.headers,
      excelPreview.rows,
      excelMapping,
      1,
      record.mission || 'Mission importée Excel'
    );
  }, [excelPreview, excelMapping, record.mission]);

  const activeWordCandidates = useMemo(() => {
    if (wordSourceMode === 'file') return wordFileCandidates;
    const src =
      workflowStepSources.find((s) => s.stepNodeId === selectedStepSourceId) ??
      workflowStepSources[0];
    return src?.candidates ?? [];
  }, [wordSourceMode, wordFileCandidates, workflowStepSources, selectedStepSourceId]);

  const handleExcelFileSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setExcelFile(file);
    setExcelError(null);
    setIsParsingExcel(true);
    try {
      const parsed = await parseExcelFileRawRows(file);
      setExcelPreview(parsed);
      setExcelMapping(parsed.autoMapping);
    } catch (err) {
      setExcelError(
        err instanceof Error ? err.message : 'Erreur de lecture Excel/CSV.'
      );
      setExcelPreview(null);
    } finally {
      setIsParsingExcel(false);
    }
  };

  const handleExcelSheetSwitch = async (sheetName: string) => {
    if (!excelFile) return;
    setIsParsingExcel(true);
    setExcelError(null);
    try {
      const parsed = await parseExcelFileRawRows(excelFile, sheetName);
      setExcelPreview(parsed);
      setExcelMapping(parsed.autoMapping);
    } catch (err) {
      setExcelError(
        err instanceof Error ? err.message : 'Impossible de charger cette feuille.'
      );
    } finally {
      setIsParsingExcel(false);
    }
  };

  const handleWordFileSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setWordFileName(file.name);
    setWordSourceMode('file');
    setWordError(null);
    setIsParsingWord(true);
    try {
      const candidates = await parseCandidateRecosFromWordFile(
        file,
        session?.client || 'Banque Atlantique UMOA',
        session?.userSignature || 'OHA'
      );
      setWordFileCandidates(candidates);
      setSelectedCandidateIdxs(new Set(candidates.map((_, i) => i)));
      if (candidates.length === 0) {
        setWordError(
          `Aucune recommandation structurée détectée dans « ${file.name} » (vérifiez la présence de tableaux ou de paragraphes préfixés "Recommandation :").`
        );
      }
    } catch (err) {
      setWordError(
        err instanceof Error ? err.message : 'Impossible d’analyser ce document Word.'
      );
    } finally {
      setIsParsingWord(false);
    }
  };

  const handleExportFilteredExcel = async (entriesToExport: LiveSuiviRecoEntry[], suffix: string) => {
    const allHeaders = [
      ...SOURCE_COLUMNS.map((c) => c.header),
      ...customRubriques.map((r) => r.header),
    ];
    await exportTableToExcelXlsx({
      filename: `suivi_recos_${sanitizeFilenameSegment(suffix)}_${getTodayIsoLocal()}.xlsx`,
      sheetName: 'Suivi des recos',
      title: `Export Suivi des recommandations (${entriesToExport.length} ligne(s))`,
      headers: allHeaders,
      rows: entriesToExport.map(({ record: r }) => [
        ...SOURCE_COLUMNS.map((c) => String(r[c.key] ?? '')),
        ...customRubriques.map((rub) => r.customFields?.[rub.key] ?? ''),
      ]),
      metadataPairs: [
        ['Date d’export', getTodayIsoLocal()],
        ['Recommandations exportées', entriesToExport.length],
      ],
    });
    setLocalBanner(`Export Excel généré (${entriesToExport.length} recommandation(s)).`);
  };

  const sourceRows: Array<{
    record: RecoSourceMetadata;
    year: string;
    nodeId?: string;
  }> = useMemo(() => {
    const q = sourceSearch.trim().toLowerCase();
    const rows =
      liveEntries.length > 0
        ? liveEntries.map((entry) => ({
            record: entry.record,
            year: entry.exerciceLabel.match(/\d{4}/)?.[0] ||
              (entry.record.refRecos.match(/\d{4}/)?.[0] ?? '2025'),
            nodeId: entry.node.id,
          }))
        : [
            ...SUIVI_RECOS_2025_DATA.map((r) => ({ record: r, year: '2025' })),
            ...SUIVI_RECOS_2024_DATA.map((r) => ({ record: r, year: '2024' })),
          ];

    return rows.filter((item) => {
      if (sourceYearFilter !== 'all' && item.year !== sourceYearFilter) return false;
      if (!q) return true;
      const r = item.record;
      return (
        r.refRecos.toLowerCase().includes(q) ||
        r.intituleRecos.toLowerCase().includes(q) ||
        r.intitule.toLowerCase().includes(q) ||
        r.mission.toLowerCase().includes(q) ||
        r.direction.toLowerCase().includes(q) ||
        r.responsable.toLowerCase().includes(q) ||
        r.statut.toLowerCase().includes(q)
      );
    });
  }, [liveEntries, sourceYearFilter, sourceSearch]);

  const referenceDate = useMemo(() => {
    const parsed = parseRecoDateToLocalMidnight(cutoffDateIso);
    if (parsed) return parsed;
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }, [cutoffDateIso]);

  const allOverdueRows = useMemo(() => {
    const baseRows: Array<{
      record: RecoSourceMetadata;
      year: '2025' | '2024';
      nodeId?: string;
    }> =
      liveEntries.length > 0
        ? liveEntries.map((entry) => ({
            record: entry.record,
            year: (entry.record.refRecos.includes('2024') ||
            entry.exerciceLabel.includes('2024')
              ? '2024'
              : '2025') as '2025' | '2024',
            nodeId: entry.node.id,
          }))
        : [
            ...SUIVI_RECOS_2025_DATA.map((r) => ({ record: r, year: '2025' as const })),
            ...SUIVI_RECOS_2024_DATA.map((r) => ({ record: r, year: '2024' as const })),
          ];

    const refTime = referenceDate.getTime();
    const list: Array<{
      record: RecoSourceMetadata;
      year: '2025' | '2024';
      nodeId?: string;
      effectiveDeadlineStr: string;
      isReportedDeadline: boolean;
      daysOverdue: number;
    }> = [];

    for (const item of baseRows) {
      const r = item.record;
      if ((r.statut || '').trim().toLowerCase() === 'réalisé') continue;

      const repDate = parseRecoDateToLocalMidnight(r.reportDelai);
      const initDate = parseRecoDateToLocalMidnight(r.delai);
      const effectiveDate = repDate ?? initDate;
      if (!effectiveDate) continue;

      if (effectiveDate.getTime() < refTime) {
        const daysOverdue = Math.max(
          1,
          Math.round((refTime - effectiveDate.getTime()) / 86400000)
        );
        list.push({
          record: r,
          year: item.year,
          nodeId: item.nodeId,
          effectiveDeadlineStr: formatFrDate(effectiveDate),
          isReportedDeadline: Boolean(repDate),
          daysOverdue,
        });
      }
    }

    return list;
  }, [liveEntries, referenceDate]);

  const filteredOverdueRows = useMemo(() => {
    const q = overdueSearch.trim().toLowerCase();
    const riskRank: Record<string, number> = {
      Critique: 4,
      Majeur: 3,
      Modéré: 2,
      Mineur: 1,
    };

    const filtered = allOverdueRows.filter((item) => {
      const r = item.record;
      if (overdueYearFilter !== 'all' && item.year !== overdueYearFilter) return false;
      if (overdueRiskFilter !== 'all' && r.evaluationRisque !== overdueRiskFilter) {
        return false;
      }
      if (overdueStatusFilter !== 'all-open' && r.statut !== overdueStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        r.refRecos.toLowerCase().includes(q) ||
        r.intituleRecos.toLowerCase().includes(q) ||
        r.intitule.toLowerCase().includes(q) ||
        r.mission.toLowerCase().includes(q) ||
        r.direction.toLowerCase().includes(q) ||
        r.processus.toLowerCase().includes(q) ||
        r.responsable.toLowerCase().includes(q) ||
        r.statut.toLowerCase().includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      if (overdueSortBy === 'days-asc') return a.daysOverdue - b.daysOverdue;
      if (overdueSortBy === 'risk') {
        const diff =
          (riskRank[b.record.evaluationRisque] ?? 0) -
          (riskRank[a.record.evaluationRisque] ?? 0);
        return diff !== 0 ? diff : b.daysOverdue - a.daysOverdue;
      }
      if (overdueSortBy === 'ref') {
        return a.record.refRecos.localeCompare(b.record.refRecos, 'fr');
      }
      return b.daysOverdue - a.daysOverdue;
    });
  }, [
    allOverdueRows,
    overdueYearFilter,
    overdueRiskFilter,
    overdueStatusFilter,
    overdueSearch,
    overdueSortBy,
  ]);

  const overdueStats = useMemo(() => {
    const total = filteredOverdueRows.length;
    const critical = filteredOverdueRows.filter(
      (r) => r.record.evaluationRisque === 'Critique'
    ).length;
    const withReport = filteredOverdueRows.filter((r) => r.isReportedDeadline).length;
    const maxDays = filteredOverdueRows.reduce(
      (max, r) => Math.max(max, r.daysOverdue),
      0
    );
    const avgDays =
      total > 0
        ? Math.round(
            filteredOverdueRows.reduce((acc, r) => acc + r.daysOverdue, 0) / total
          )
        : 0;
    return { total, critical, withReport, maxDays, avgDays };
  }, [filteredOverdueRows]);

  const handleCopyOverdueTable = async () => {
    const headers = [
      'N°',
      'Réf. Recos',
      'Intitulé Recos',
      'Mission',
      'Direction',
      'Responsable',
      'Délai initial',
      'Report délai',
      'Échéance retenue',
      'Retard (jours)',
      'Criticité',
      'Statut',
    ];
    const headerRow = `| ${headers.join(' | ')} |`;
    const sepRow = `| ${headers.map(() => '---').join(' | ')} |`;
    const bodyRows = filteredOverdueRows.map((item) => {
      const r = item.record;
      const cells = [
        r.no,
        r.refRecos,
        r.intituleRecos,
        r.mission,
        r.direction,
        r.responsable,
        r.delai,
        r.reportDelai,
        item.effectiveDeadlineStr,
        `${item.daysOverdue} j`,
        r.evaluationRisque,
        r.statut,
      ].map((v) => String(v ?? '').replace(/\|/g, '/'));
      return `| ${cells.join(' | ')} |`;
    });
    const md = `${headerRow}\n${sepRow}\n${bodyRows.join('\n')}`;
    try {
      await navigator.clipboard.writeText(md);
      setCopiedOverdue(true);
      window.setTimeout(() => setCopiedOverdue(false), 1800);
    } catch {
      setCopiedOverdue(false);
    }
  };

  const handleExportOverdueExcel = async () => {
    if (isExportingOverdue) return;
    setIsExportingOverdue(true);
    try {
      const dateSlug = sanitizeFilenameSegment(cutoffDateIso || getTodayIsoLocal());
      await exportTableToExcelXlsx({
        filename: `recos_echues_${dateSlug}.xlsx`,
        sheetName: 'Recos échues',
        title: `Table des recommandations échues au ${formatFrDate(referenceDate)}`,
        headers: [
          'N°',
          'Exercice',
          'Réf. Recos',
          'Intitulé Recos',
          'Intitulé complet',
          'Mission',
          'Direction',
          'Processus',
          'Responsable (Audité)',
          'Email audité',
          'Auditeur',
          'Délai initial',
          'Report délai',
          'Échéance retenue',
          'Retard (jours)',
          'Criticité',
          'Statut',
          'Recommandation',
          'Plan action',
        ],
        rows: filteredOverdueRows.map((item) => {
          const r = item.record;
          return [
            r.no,
            item.year,
            r.refRecos,
            r.intituleRecos,
            r.intitule,
            r.mission,
            r.direction,
            r.processus,
            r.responsable,
            r.emailAudite,
            r.emailAuditeur,
            r.delai,
            r.reportDelai,
            item.effectiveDeadlineStr,
            item.daysOverdue,
            r.evaluationRisque,
            r.statut,
            r.recommandation,
            r.planAction,
          ];
        }),
        preferredWidths: [
          7, 10, 20, 32, 40, 30, 26, 26, 24, 26, 24, 14, 14, 16, 14, 12, 14, 42, 42,
        ],
        metadataPairs: [
          ['Date du jour / référence', formatFrDate(referenceDate)],
          ['Recommandations échues exportées', filteredOverdueRows.length],
          ['Critiques échues', overdueStats.critical],
          ['Reports déjà dépassés', overdueStats.withReport],
          ['Retard maximal (jours)', overdueStats.maxDays],
          ['Retard moyen (jours)', overdueStats.avgDays],
          ['Filtre exercice', overdueYearFilter === 'all' ? 'Tous' : overdueYearFilter],
          ['Filtre criticité', overdueRiskFilter === 'all' ? 'Toutes' : overdueRiskFilter],
          ['Filtre statut', overdueStatusFilter === 'all-open' ? 'Tous non réalisés' : overdueStatusFilter],
        ],
      });
    } finally {
      setIsExportingOverdue(false);
    }
  };

  const getOverdueKey = (item: { year: '2025' | '2024'; record: RecoSourceMetadata }) =>
    `${item.year}-${item.record.no}-${item.record.refRecos}`;

  const targetedOverdueRows = useMemo(() => {
    if (selectedOverdueKeys.size === 0) return filteredOverdueRows;
    const picked = filteredOverdueRows.filter((item) =>
      selectedOverdueKeys.has(getOverdueKey(item))
    );
    return picked.length > 0 ? picked : filteredOverdueRows;
  }, [filteredOverdueRows, selectedOverdueKeys]);

  const allVisibleOverdueSelected = useMemo(
    () =>
      filteredOverdueRows.length > 0 &&
      filteredOverdueRows.every((item) => selectedOverdueKeys.has(getOverdueKey(item))),
    [filteredOverdueRows, selectedOverdueKeys]
  );

  const relancePreviewSample = useMemo(() => {
    const first = targetedOverdueRows[0];
    if (!first) return null;
    const r = first.record;
    const refDateStr = formatFrDate(referenceDate);
    const sameRecipientRows = relanceGroupByRecipient
      ? targetedOverdueRows.filter(
          (row) =>
            (row.record.emailAudite || '').toLowerCase() ===
            (r.emailAudite || '').toLowerCase()
        )
      : [first];
    const uniqueRefs = Array.from(
      new Set(sameRecipientRows.map((x) => x.record.refRecos).filter(Boolean))
    );
    const refs = uniqueRefs.join(', ');
    const maxDelay = Math.max(...sameRecipientRows.map((x) => x.daysOverdue));
    const defaultSubj =
      sameRecipientRows.length > 1
        ? `[RELANCE AUDIT INTERNE] ${sameRecipientRows.length} recommandations échues au ${refDateStr} (${refs}) — Retard max ${maxDelay} j`
        : `[RELANCE AUDIT INTERNE] Recommandation échue ${r.refRecos} — ${first.daysOverdue} jour(s) de retard (${r.evaluationRisque})`;
    const subject = relanceSubjectTemplate.trim()
      ? relanceSubjectTemplate
          .replace(/\{\{refRecos\}\}/g, refs)
          .replace(/\{\{daysOverdue\}\}/g, String(maxDelay))
          .replace(/\{\{referenceDate\}\}/g, refDateStr)
          .replace(/\{\{responsable\}\}/g, r.responsable)
      : defaultSubj;
    const intro =
      relanceIntroTemplate.trim() ||
      (sameRecipientRows.length > 1
        ? `Dans le cadre du suivi périodique des recommandations d'audit interne arrêté à la date du ${refDateStr}, nous constatons que ${sameRecipientRows.length} recommandations dont vous assurez le pilotage présentent une échéance dépassée à ce jour.`
        : `Dans le cadre du suivi périodique des recommandations d'audit interne arrêté à la date du ${refDateStr}, nous vous informons que la recommandation ${r.refRecos} dont vous êtes responsable présente une échéance dépassée de ${first.daysOverdue} jour(s).`);
    return {
      to: r.emailAudite,
      cc: Array.from(
        new Set(sameRecipientRows.map((x) => x.record.emailAuditeur).filter(Boolean))
      ).join(', '),
      responsable: r.responsable,
      subject,
      intro,
      rows: sameRecipientRows,
    };
  }, [
    targetedOverdueRows,
    referenceDate,
    relanceGroupByRecipient,
    relanceSubjectTemplate,
    relanceIntroTemplate,
  ]);

  const handleDispatchRelanceN8n = async (dryRun: boolean) => {
    if (targetedOverdueRows.length === 0 || isSendingRelance) return;
    setIsSendingRelance(true);
    setRelanceResult(null);
    try {
      const res = await fetch('/api/suivi-recos/n8n-relance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'manual',
          dryRun,
          groupByRecipient: relanceGroupByRecipient,
          senderEmail: 'ohada.finance@gmail.com',
          senderName: 'Audit Interne · E-audit Pro',
          referenceDate: formatFrDate(referenceDate),
          customSubject: relanceSubjectTemplate.trim(),
          customIntro: relanceIntroTemplate.trim(),
          customClosing: relanceClosingTemplate.trim(),
          items: targetedOverdueRows.map((item) => ({
            no: item.record.no,
            refRecos: item.record.refRecos,
            intituleRecos: item.record.intituleRecos,
            intitule: item.record.intitule,
            mission: item.record.mission,
            direction: item.record.direction,
            processus: item.record.processus,
            responsable: item.record.responsable,
            emailAudite: item.record.emailAudite,
            emailAuditeur: item.record.emailAuditeur,
            delai: item.record.delai,
            reportDelai: item.record.reportDelai,
            effectiveDeadline: item.effectiveDeadlineStr,
            daysOverdue: item.daysOverdue,
            evaluationRisque: item.record.evaluationRisque,
            statut: item.record.statut,
            recommandation: item.record.recommandation,
            planAction: item.record.planAction,
            document: item.record.document,
          })),
        }),
      });

      const data = (await res.json().catch(() => null)) as {
        error?: string;
        response?: {
          sentCount?: number;
          simulatedCount?: number;
          skippedCount?: number;
          errorCount?: number;
          totalBatches?: number;
          results?: Array<{
            recipientEmail?: string | null;
            responsable?: string | null;
            refSummary?: string | null;
            status?: string;
            reason?: string;
          }>;
        };
      } | null;

      if (!res.ok) {
        setRelanceResult({
          ok: false,
          message:
            data?.error ||
            `Erreur HTTP ${res.status} lors de l'appel au workflow n8n.`,
        });
        return;
      }

      const rPayload = data?.response;
      if (rPayload && typeof rPayload === 'object') {
        const summaryMsg = dryRun
          ? `Simulation réussie : ${rPayload.simulatedCount ?? 0} lot(s) d'email préparé(s), ${rPayload.skippedCount ?? 0} ignoré(s).`
          : `Relance exécutée : ${rPayload.sentCount ?? 0} email(s) envoyé(s) via ohada.finance@gmail.com, ${rPayload.errorCount ?? 0} erreur(s), ${rPayload.skippedCount ?? 0} ignoré(s).`;
        setRelanceResult({
          ok: (rPayload.errorCount ?? 0) === 0,
          message: summaryMsg,
          details: Array.isArray(rPayload.results) ? rPayload.results : undefined,
        });
      } else {
        setRelanceResult({
          ok: true,
          message: dryRun
            ? 'Simulation n8n exécutée avec succès.'
            : 'Webhook n8n déclenché avec succès.',
        });
      }
    } catch (err) {
      setRelanceResult({
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : 'Erreur réseau lors du déclenchement de la relance n8n.',
      });
    } finally {
      setIsSendingRelance(false);
    }
  };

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
    setEditNoDraft(record.no);
    setEditRefDraft(record.refRecos);
    setEditIntituleRecosDraft(record.intituleRecos);
    setEditIntituleDraft(record.intitule);
    setEditMissionDraft(record.mission);
    setEditDirectionDraft(record.direction);
    setEditProcessusDraft(record.processus);
    setEditEvalRisqueDraft(record.evaluationRisque);
    setEditRisqueDraft(record.risque);
    setEditRecoDraft(record.recommandation);
    setEditPlanDraft(record.planAction);
    setEditResponsableDraft(record.responsable);
    setEditEmailAuditeDraft(record.emailAudite);
    setEditDelaiDraft(record.delai);
    setEditReportDraft(record.reportDelai);
    setEditStatutDraft(record.statut);
    setEditDocDraft(record.document);
    const matchedRub = customRubriques.find((r) => r.id === tabId);
    if (matchedRub) {
      setEditCustomDraft(record.customFields?.[matchedRub.key] ?? '');
    }

    setActiveAccordionId(tabId);
    setExpandedAccordionIds((prev) => {
      const next = new Set(prev);
      next.add(tabId);
      return next;
    });
    setEditingAccordionId((prev) => (prev === tabId ? null : tabId));
  };

  const markdownLine = useMemo(() => {
    const headers = [
      ...SOURCE_COLUMNS.map((c) => c.header),
      ...customRubriques.map((r) => r.header),
    ];
    const headerRow = `| ${headers.join(' | ')} |`;
    const sepRow = `| ${headers.map(() => '---').join(' | ')} |`;
    const vals = [
      ...SOURCE_COLUMNS.map((c) =>
        String(record[c.key] ?? '').replace(/\|/g, '/')
      ),
      ...customRubriques.map((r) =>
        String(record.customFields?.[r.key] ?? '').replace(/\|/g, '/')
      ),
    ];
    const valRow = `| ${vals.join(' | ')} |`;
    return `${headerRow}\n${sepRow}\n${valRow}`;
  }, [record, customRubriques]);

  const handleCopySourceLine = async () => {
    try {
      await navigator.clipboard.writeText(markdownLine);
      setCopiedRow(true);
      window.setTimeout(() => setCopiedRow(false), 1800);
    } catch {
      setCopiedRow(false);
    }
  };

  const allTabIds = [
    'col-ref',
    'col-intitule',
    'col-mission',
    'col-direction',
    'col-risque',
    'col-recommandation',
    'col-plan',
    'col-responsable',
    'col-delai',
    'col-statut',
    ...customRubriques.map((r) => r.id),
  ];

  const accordionTabs: Array<{
    id: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'col-ref', label: '1. N° & Référence', icon: Hash },
    { id: 'col-intitule', label: '2. Intitulé de la recommandation', icon: FileText },
    { id: 'col-mission', label: '3. Mission', icon: Briefcase },
    { id: 'col-direction', label: '4. Direction & Processus', icon: Building2 },
    { id: 'col-risque', label: '5. Évaluation du risque', icon: ShieldAlert },
    { id: 'col-recommandation', label: '6. Recommandation', icon: Target },
    { id: 'col-plan', label: '7. Plan d’action', icon: ClipboardList },
    { id: 'col-responsable', label: '8. Responsable', icon: UserCheck },
    { id: 'col-delai', label: '9. Délai & Report', icon: CalendarRange },
    { id: 'col-statut', label: '10. Statut & Document attendu', icon: TrendingUp },
    ...customRubriques.map((r, idx) => ({
      id: r.id,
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

    const customRub = customRubriques.find((r) => r.id === tabId);
    if (customRub) {
      const currentVal = record.customFields?.[customRub.key] ?? '';
      if (isEditing) {
        return (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onUpdateRecoMeta?.(node.id, {
                customFields: { [customRub.key]: editCustomDraft },
              });
              setEditingAccordionId(null);
            }}
            className="space-y-2.5 text-xs"
          >
            <label className="block">
              <span className="text-[11px] text-slate-500">{customRub.label}</span>
              {customRub.multiline ? (
                <textarea
                  rows={3}
                  value={editCustomDraft}
                  onChange={(e) => setEditCustomDraft(e.target.value)}
                  className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                />
              ) : (
                <input
                  type="text"
                  value={editCustomDraft}
                  onChange={(e) => setEditCustomDraft(e.target.value)}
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
          {currentVal || <span className="italic text-slate-400">Non renseigné</span>}
        </div>
      );
    }

    if (tabId === 'col-ref') {
      if (isEditing) {
        return (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onUpdateRecoMeta?.(node.id, {
                no: editNoDraft,
                refRecos: editRefDraft,
              });
              setEditingAccordionId(null);
            }}
            className="space-y-2.5 text-xs"
          >
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 max-w-md">
              <label className="block">
                <span className="text-[11px] text-slate-500">N°</span>
                <input
                  type="number"
                  min={1}
                  value={editNoDraft}
                  onChange={(e) =>
                    setEditNoDraft(Math.max(1, Number.parseInt(e.target.value, 10) || 1))
                  }
                  className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-slate-500">Réf recos</span>
                <input
                  type="text"
                  value={editRefDraft}
                  onChange={(e) => setEditRefDraft(e.target.value)}
                  className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
                />
              </label>
            </div>
            {renderFormButtons()}
          </form>
        );
      }
      return (
        <div className="space-y-1 text-[13px] text-slate-700">
          <div className="font-mono font-medium text-slate-900">{record.refRecos}</div>
          <div className="font-mono text-xs text-slate-500 tabular-nums">
            Ligne n° {record.no}
          </div>
        </div>
      );
    }

    if (tabId === 'col-intitule') {
      if (isEditing) {
        return (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onUpdateRecoMeta?.(node.id, {
                intituleRecos: editIntituleRecosDraft,
                intitule: editIntituleDraft,
              });
              setEditingAccordionId(null);
            }}
            className="space-y-2.5 text-xs"
          >
            <label className="block">
              <span className="text-[11px] text-slate-500">Intitulé recos</span>
              <input
                type="text"
                value={editIntituleRecosDraft}
                onChange={(e) => setEditIntituleRecosDraft(e.target.value)}
                className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-slate-500">Intitulé détaillé</span>
              <input
                type="text"
                value={editIntituleDraft}
                onChange={(e) => setEditIntituleDraft(e.target.value)}
                className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              />
            </label>
            {renderFormButtons()}
          </form>
        );
      }
      return (
        <div className="space-y-1 text-[13px] text-slate-800">
          <div className="font-medium text-slate-900">{record.intituleRecos}</div>
          {record.intitule && record.intitule !== record.intituleRecos && (
            <div className="text-xs text-slate-500">{record.intitule}</div>
          )}
        </div>
      );
    }

    if (tabId === 'col-mission') {
      if (isEditing) {
        return (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onUpdateRecoMeta?.(node.id, { mission: editMissionDraft });
              setEditingAccordionId(null);
            }}
            className="space-y-2.5 text-xs"
          >
            <label className="block">
              <span className="text-[11px] text-slate-500">Mission</span>
              <input
                type="text"
                value={editMissionDraft}
                onChange={(e) => setEditMissionDraft(e.target.value)}
                className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              />
            </label>
            {renderFormButtons()}
          </form>
        );
      }
      return <div className="text-[13px] text-slate-800">{record.mission}</div>;
    }

    if (tabId === 'col-direction') {
      if (isEditing) {
        return (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onUpdateRecoMeta?.(node.id, {
                direction: editDirectionDraft,
                processus: editProcessusDraft,
              });
              setEditingAccordionId(null);
            }}
            className="space-y-2.5 text-xs"
          >
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="block">
                <span className="text-[11px] text-slate-500">Direction</span>
                <input
                  type="text"
                  value={editDirectionDraft}
                  onChange={(e) => setEditDirectionDraft(e.target.value)}
                  className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-slate-500">Processus</span>
                <input
                  type="text"
                  value={editProcessusDraft}
                  onChange={(e) => setEditProcessusDraft(e.target.value)}
                  className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                />
              </label>
            </div>
            {renderFormButtons()}
          </form>
        );
      }
      return (
        <div className="space-y-1 text-[13px] text-slate-700">
          <div className="text-slate-900">{record.direction}</div>
          {record.processus && (
            <div className="text-xs text-slate-500">Processus : {record.processus}</div>
          )}
        </div>
      );
    }

    if (tabId === 'col-risque') {
      if (isEditing) {
        return (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onUpdateRecoMeta?.(node.id, {
                evaluationRisque: editEvalRisqueDraft,
                risque: editRisqueDraft,
              });
              setEditingAccordionId(null);
            }}
            className="space-y-2.5 text-xs"
          >
            <label className="block max-w-xs">
              <span className="text-[11px] text-slate-500">Évaluation du risque</span>
              <select
                value={editEvalRisqueDraft}
                onChange={(e) => setEditEvalRisqueDraft(e.target.value)}
                className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              >
                <option value="Critique">Critique</option>
                <option value="Majeur">Majeur</option>
                <option value="Modéré">Modéré</option>
              </select>
            </label>
            <label className="block">
              <span className="text-[11px] text-slate-500">Description du risque</span>
              <textarea
                rows={2}
                value={editRisqueDraft}
                onChange={(e) => setEditRisqueDraft(e.target.value)}
                className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              />
            </label>
            {renderFormButtons()}
          </form>
        );
      }
      return (
        <div className="space-y-1 text-[13px] text-slate-700">
          <div className="font-medium text-slate-900">{record.evaluationRisque}</div>
          {record.risque && (
            <div className="text-xs text-slate-500">{record.risque}</div>
          )}
        </div>
      );
    }

    if (tabId === 'col-recommandation') {
      if (isEditing) {
        return (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onUpdateRecoMeta?.(node.id, { recommandation: editRecoDraft });
              setEditingAccordionId(null);
            }}
            className="space-y-2.5 text-xs"
          >
            <label className="block">
              <span className="text-[11px] text-slate-500">Recommandation</span>
              <textarea
                rows={3}
                value={editRecoDraft}
                onChange={(e) => setEditRecoDraft(e.target.value)}
                className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              />
            </label>
            {renderFormButtons()}
          </form>
        );
      }
      return <div className="text-[13px] text-slate-700">{record.recommandation}</div>;
    }

    if (tabId === 'col-plan') {
      if (isEditing) {
        return (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onUpdateRecoMeta?.(node.id, { planAction: editPlanDraft });
              setEditingAccordionId(null);
            }}
            className="space-y-2.5 text-xs"
          >
            <label className="block">
              <span className="text-[11px] text-slate-500">Plan d&apos;action</span>
              <textarea
                rows={2}
                value={editPlanDraft}
                onChange={(e) => setEditPlanDraft(e.target.value)}
                className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              />
            </label>
            {renderFormButtons()}
          </form>
        );
      }
      return <div className="text-[13px] text-slate-700">{record.planAction}</div>;
    }

    if (tabId === 'col-responsable') {
      if (isEditing) {
        return (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onUpdateRecoMeta?.(node.id, {
                responsable: editResponsableDraft,
                emailAudite: editEmailAuditeDraft,
              });
              setEditingAccordionId(null);
            }}
            className="space-y-2.5 text-xs"
          >
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="block">
                <span className="text-[11px] text-slate-500">Responsable</span>
                <input
                  type="text"
                  value={editResponsableDraft}
                  onChange={(e) => setEditResponsableDraft(e.target.value)}
                  className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-slate-500">Email audité</span>
                <input
                  type="email"
                  value={editEmailAuditeDraft}
                  onChange={(e) => setEditEmailAuditeDraft(e.target.value)}
                  className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
                />
              </label>
            </div>
            {renderFormButtons()}
          </form>
        );
      }
      return (
        <div className="space-y-1 text-[13px] text-slate-700">
          <div className="text-slate-900">{record.responsable}</div>
          <div className="font-mono text-xs text-slate-500">
            {record.emailAudite} · Auditeur : {record.emailAuditeur}
          </div>
        </div>
      );
    }

    if (tabId === 'col-delai') {
      if (isEditing) {
        return (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onUpdateRecoMeta?.(node.id, {
                delai: editDelaiDraft,
                reportDelai: editReportDraft,
              });
              setEditingAccordionId(null);
            }}
            className="space-y-2.5 text-xs"
          >
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 max-w-md">
              <label className="block">
                <span className="text-[11px] text-slate-500">Délai initial (jj/mm/aaaa)</span>
                <input
                  type="text"
                  value={editDelaiDraft}
                  onChange={(e) => setEditDelaiDraft(e.target.value)}
                  className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-slate-500">Report délai</span>
                <input
                  type="text"
                  value={editReportDraft}
                  onChange={(e) => setEditReportDraft(e.target.value)}
                  className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
                />
              </label>
            </div>
            {renderFormButtons()}
          </form>
        );
      }
      return (
        <div className="space-y-1 font-mono tabular-nums text-[13px] text-slate-800">
          <div>Délai initial : {record.delai}</div>
          <div className="text-xs text-slate-500">
            Report délai : {record.reportDelai || 'Néant'}
          </div>
        </div>
      );
    }

    // col-statut (10. Statut & Document attendu)
    if (isEditing) {
      return (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onUpdateRecoMeta?.(node.id, {
              statut: editStatutDraft,
              document: editDocDraft,
            });
            setEditingAccordionId(null);
          }}
          className="space-y-2.5 text-xs"
        >
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label className="block">
              <span className="text-[11px] text-slate-500">Statut</span>
              <select
                value={editStatutDraft}
                onChange={(e) => setEditStatutDraft(e.target.value)}
                className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              >
                <option value="Réalisé">Réalisé</option>
                <option value="En attente">En attente</option>
                <option value="Reporté">Reporté</option>
                <option value="Non réalisé">Non réalisé</option>
              </select>
            </label>
            <label className="block">
              <span className="text-[11px] text-slate-500">Document attendu</span>
              <input
                type="text"
                value={editDocDraft}
                onChange={(e) => setEditDocDraft(e.target.value)}
                className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              />
            </label>
          </div>
          {renderFormButtons()}
        </form>
      );
    }
    return (
      <div className="space-y-1 text-[13px] text-slate-700">
        <div className="font-medium text-slate-900">{record.statut}</div>
        {record.document && (
          <div className="text-xs text-slate-500">Document : {record.document}</div>
        )}
      </div>
    );
  };

  const openBulkEditor = (targetMode: 'edit-all' | 'blank-new') => {
    const nextBulk: Record<string, string> = {};
    SOURCE_COLUMNS.forEach((col) => {
      nextBulk[String(col.key)] = String(record[col.key] ?? '');
    });
    const nextCustom: Record<string, string> = {};
    customRubriques.forEach((r) => {
      nextCustom[r.key] = record.customFields?.[r.key] ?? '';
    });
    setBulkDraft(nextBulk);
    setBulkCustomDraft(nextCustom);
    setViewMode(targetMode);
  };

  const targetActionIds = useMemo(
    () => (checkedRecoIds.length > 0 ? checkedRecoIds : [node.id]),
    [checkedRecoIds, node.id]
  );

  return (
    <section
      aria-label={`Détail du suivi des recos : ${record.refRecos}`}
      className="flex min-h-0 flex-1 flex-col overflow-hidden border-b border-slate-700 bg-slate-50 text-slate-900 lg:border-b-0 lg:border-r lg:border-slate-800"
    >
      {/* En-tête blanc sobre 1 ligne : Métadonnées + Titre + Menu & Recherche + Fermer */}
      <div className="shrink-0 border-b border-slate-200 bg-white px-4 py-2.5 text-slate-900">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-slate-500">
              <span className="truncate">
                Suivi des recos · Ligne n° <span className="font-mono tabular-nums">{record.no}</span> ·{' '}
                <span className="font-mono text-slate-700">{record.refRecos}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span
                className={`font-semibold ${
                  record.statut === 'Réalisé'
                    ? 'text-emerald-700'
                    : record.statut === 'Reporté'
                    ? 'text-amber-700'
                    : record.statut === 'En attente'
                    ? 'text-sky-700'
                    : 'text-rose-700'
                }`}
              >
                {record.statut}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-slate-600">
                {proofCount} preuve(s)
              </span>
              {isLocked && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-800">
                    <Lock className="h-3 w-3" aria-hidden="true" /> Verrouillée
                  </span>
                </>
              )}
            </div>
            <h2 className="mt-0.5 truncate text-sm sm:text-base font-semibold text-slate-900">
              {viewMode === 'source-file'
                ? `Détail informations sources (${SOURCE_COLUMNS.length + customRubriques.length} colonnes)`
                : viewMode === 'echues'
                ? `Table des recommandations échues au ${formatFrDate(referenceDate)}`
                : viewMode === 'blank-new'
                ? `Nouvelle recommandation — ${record.refRecos}`
                : viewMode === 'edit-all'
                ? `Édition globale (${SOURCE_COLUMNS.length + customRubriques.length} col.) — ${record.refRecos}`
                : viewMode === 'import-excel'
                ? 'Importer / Intégrer des recos depuis Excel / CSV'
                : viewMode === 'import-word'
                ? 'Extraire des recos depuis un rapport Word ou une étape de mission'
                : viewMode === 'report-delai'
                ? `Report de délai — ${record.refRecos}`
                : viewMode === 'plan-diligences'
                ? `Plan d'action & Diligences — ${record.refRecos}`
                : viewMode === 'add-rubrique'
                ? 'Ajouter une rubrique / colonne personnalisée'
                : viewMode === 'transfer'
                ? `Transférer / Réaffecter — ${targetActionIds.length} reco(s)`
                : viewMode === 'filter-sort'
                ? `Filtrer, trier & rechercher (${filteredAndSortedEntries.length}/${liveEntries.length})`
                : viewMode === 'cloture'
                ? `Clôture probante & Archivage — ${record.refRecos}`
                : `Détail du suivi des recos — ${record.refRecos} - ${record.intituleRecos}`}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div ref={menuRechercheRef} className="relative">
              <button
                type="button"
                aria-expanded={showMenuRecherche}
                onClick={() => {
                  setShowMenuRecherche((v) => !v);
                  setShowMenuStatusSubmenu(false);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  showMenuRecherche ||
                  viewMode !== 'accordeon' ||
                  quickRecoSearch.trim().length > 0
                    ? 'border-blue-600 bg-blue-50 text-blue-800 hover:bg-blue-100'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Menu className="h-3.5 w-3.5 shrink-0 text-blue-700" aria-hidden="true" />
                <span>Menu &amp; Recherche</span>
                {viewMode !== 'accordeon' && (
                  <span className="rounded bg-blue-700/10 px-1 font-mono text-[10px] text-blue-800">
                    vue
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
                  aria-label="Menu et recherche du suivi des recommandations"
                  className="absolute right-0 top-full z-50 mt-1.5 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-slate-200 bg-white text-xs text-slate-800 shadow-2xl"
                >
                  {/* Recherche & Sélecteur rapide en tête de liste */}
                  <div className="space-y-2 border-b border-slate-200 p-2.5">
                    <div className="relative">
                      <Search
                        className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        type="text"
                        value={quickRecoSearch}
                        onChange={(e) => setQuickRecoSearch(e.target.value)}
                        placeholder="Rechercher une reco (réf., intitulé, direction)..."
                        aria-label="Rechercher une recommandation"
                        className="w-full rounded-md border border-slate-300 bg-slate-50 py-1.5 pr-7 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-2 focus:outline-blue-600"
                      />
                      {quickRecoSearch && (
                        <button
                          type="button"
                          onClick={() => setQuickRecoSearch('')}
                          aria-label="Effacer la recherche"
                          className="absolute top-1/2 right-2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    {liveEntries.length > 0 && onSelectRecoNode && (
                      <select
                        aria-label="Sélectionner une recommandation"
                        value={node.id}
                        onChange={(e) => {
                          onSelectRecoNode(e.target.value);
                          setShowMenuRecherche(false);
                        }}
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900"
                      >
                        {liveEntries
                          .filter((entry) => {
                            const q = quickRecoSearch.trim().toLowerCase();
                            if (!q) return true;
                            const r = entry.record;
                            return (
                              entry.node.id === node.id ||
                              r.refRecos.toLowerCase().includes(q) ||
                              r.intituleRecos.toLowerCase().includes(q) ||
                              r.direction.toLowerCase().includes(q) ||
                              r.responsable.toLowerCase().includes(q) ||
                              r.statut.toLowerCase().includes(q)
                            );
                          })
                          .map((entry) => (
                            <option key={entry.node.id} value={entry.node.id}>
                              {entry.record.refRecos} - {entry.record.intituleRecos}
                            </option>
                          ))}
                      </select>
                    )}
                  </div>

                  {/* Liste verticale ordonnée */}
                  <div className="max-h-[min(520px,70vh)] overflow-y-auto divide-y divide-slate-200">
                    {!isLocked && onBatchUpdateStatus && (
                      <div className="py-1">
                        <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                          Statut rapide
                        </div>
                        <button
                          type="button"
                          aria-expanded={showMenuStatusSubmenu}
                          onClick={() => setShowMenuStatusSubmenu((v) => !v)}
                          className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-slate-50 cursor-pointer"
                        >
                          <span>Statut actuel</span>
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
                            <span>{record.statut}</span>
                            <ChevronDown
                              className={`h-3.5 w-3.5 transition-transform ${
                                showMenuStatusSubmenu ? 'rotate-180' : ''
                              }`}
                              aria-hidden="true"
                            />
                          </span>
                        </button>
                        {showMenuStatusSubmenu && (
                          <div className="border-t border-slate-200 bg-slate-50 py-1 pl-3">
                            {(['Non réalisé', 'En attente', 'Reporté', 'Réalisé'] as const).map(
                              (st) => (
                                <button
                                  key={st}
                                  type="button"
                                  role="menuitemradio"
                                  aria-checked={record.statut === st}
                                  onClick={() => {
                                    onBatchUpdateStatus(targetActionIds, st);
                                    setLocalBanner(
                                      `Statut mis à jour → ${st} (${targetActionIds.length} reco(s)).`
                                    );
                                    setShowMenuStatusSubmenu(false);
                                    setShowMenuRecherche(false);
                                  }}
                                  className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-[11px] hover:bg-slate-100 cursor-pointer"
                                >
                                  <span className={record.statut === st ? 'font-semibold' : ''}>
                                    {st}
                                  </span>
                                  {record.statut === st && (
                                    <Check
                                      className="h-3.5 w-3.5 shrink-0 text-emerald-600"
                                      aria-hidden="true"
                                    />
                                  )}
                                </button>
                              )
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Vues */}
                    <div className="py-1">
                      <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                        Vues
                      </div>
                      <button
                        type="button"
                        role="menuitemradio"
                        aria-checked={viewMode === 'accordeon'}
                        onClick={() => {
                          setViewMode('accordeon');
                          setShowMenuRecherche(false);
                        }}
                        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-slate-50 cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5">
                          <FolderKanban className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                          <span className={viewMode === 'accordeon' ? 'font-semibold' : ''}>
                            Accordéon
                          </span>
                        </span>
                        {viewMode === 'accordeon' && (
                          <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                        )}
                      </button>

                      {viewMode === 'accordeon' && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setExpandedAccordionIds((prev) =>
                              prev.size >= allTabIds.length ? new Set() : new Set(allTabIds)
                            );
                            setShowMenuRecherche(false);
                          }}
                          className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-slate-50 cursor-pointer"
                        >
                          <Layers className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                          <span>
                            {expandedAccordionIds.size >= allTabIds.length
                              ? 'Tout replier'
                              : 'Tout déplier'}
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        role="menuitemradio"
                        aria-checked={viewMode === 'source-file'}
                        onClick={() => {
                          setViewMode('source-file');
                          setShowMenuRecherche(false);
                        }}
                        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-slate-50 cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5">
                          <Table2 className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                          <span className={viewMode === 'source-file' ? 'font-semibold' : ''}>
                            Sources
                          </span>
                        </span>
                        <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                          {SOURCE_COLUMNS.length + customRubriques.length}
                        </span>
                      </button>

                      <button
                        type="button"
                        role="menuitemradio"
                        aria-checked={viewMode === 'echues'}
                        onClick={() => {
                          setViewMode('echues');
                          setShowMenuRecherche(false);
                        }}
                        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-slate-50 cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5">
                          <Clock className="h-3.5 w-3.5 shrink-0 text-rose-600" aria-hidden="true" />
                          <span className={viewMode === 'echues' ? 'font-semibold text-rose-700' : ''}>
                            Échues
                          </span>
                        </span>
                        <span className="font-mono text-[11px] text-rose-700 tabular-nums">
                          {allOverdueRows.length}
                        </span>
                      </button>
                    </div>

                    {/* Actions */}
                    <div className="py-1">
                      <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                        Actions
                      </div>
                      {onAddBlankReco && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            onAddBlankReco();
                            setShowMenuRecherche(false);
                          }}
                          className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-slate-50 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                          <span>Nouvelle reco</span>
                        </button>
                      )}

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setViewMode('import-excel');
                          setShowMenuRecherche(false);
                        }}
                        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-slate-50 cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5">
                          <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                          <span className={viewMode === 'import-excel' ? 'font-semibold' : ''}>
                            Importer Excel / CSV
                          </span>
                        </span>
                        {viewMode === 'import-excel' && (
                          <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                        )}
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setViewMode('import-word');
                          setShowMenuRecherche(false);
                        }}
                        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-slate-50 cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5">
                          <FileUp className="h-3.5 w-3.5 shrink-0 text-sky-600" aria-hidden="true" />
                          <span className={viewMode === 'import-word' ? 'font-semibold' : ''}>
                            Importer Word / Étape
                          </span>
                        </span>
                        {viewMode === 'import-word' && (
                          <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                        )}
                      </button>

                      {!isLocked && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            openBulkEditor('edit-all');
                            setShowMenuRecherche(false);
                          }}
                          className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-slate-50 cursor-pointer"
                        >
                          <span className="flex items-center gap-2.5">
                            <SquarePen className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                            <span>Éditer</span>
                          </span>
                          <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                            {SOURCE_COLUMNS.length + customRubriques.length} col.
                          </span>
                        </button>
                      )}

                      {!isLocked && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setPlanDilPlanDraft(record.planAction || '');
                            setPlanDilAuditeDraft(record.commentaireAudite || '');
                            setPlanDilAuditeurDraft(record.commentaireAuditeur || '');
                            setPlanDilDocDraft(record.document || '');
                            setViewMode('plan-diligences');
                            setShowMenuRecherche(false);
                          }}
                          className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-slate-50 cursor-pointer"
                        >
                          <span className="flex items-center gap-2.5">
                            <ClipboardList className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                            <span>Plan &amp; Diligences</span>
                          </span>
                          {viewMode === 'plan-diligences' && (
                            <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                          )}
                        </button>
                      )}

                      {!isLocked && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setDelayNewDate(
                              record.reportDelai && record.reportDelai !== 'Néant'
                                ? record.reportDelai
                                : getTodayFrDate()
                            );
                            setViewMode('report-delai');
                            setShowMenuRecherche(false);
                          }}
                          className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-slate-50 cursor-pointer"
                        >
                          <span className="flex items-center gap-2.5">
                            <CalendarRange className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
                            <span>Report délai</span>
                          </span>
                          {viewMode === 'report-delai' && (
                            <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                          )}
                        </button>
                      )}

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setViewMode('add-rubrique');
                          setShowMenuRecherche(false);
                        }}
                        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-slate-50 cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5">
                          <Layers className="h-3.5 w-3.5 shrink-0 text-violet-600" aria-hidden="true" />
                          <span>+ Rubrique</span>
                        </span>
                        {viewMode === 'add-rubrique' && (
                          <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                        )}
                      </button>

                      {!isLocked && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setTransferResp(record.responsable || '');
                            setTransferEmailAudite(record.emailAudite || '');
                            setTransferEmailAuditeur(record.emailAuditeur || '');
                            setViewMode('transfer');
                            setShowMenuRecherche(false);
                          }}
                          className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-slate-50 cursor-pointer"
                        >
                          <span className="flex items-center gap-2.5">
                            <ArrowRightLeft className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                            <span>Transférer</span>
                          </span>
                          {viewMode === 'transfer' && (
                            <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                          )}
                        </button>
                      )}

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setViewMode('filter-sort');
                          setShowMenuRecherche(false);
                        }}
                        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-slate-50 cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5">
                          <Filter className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                          <span>Filtrer &amp; Trier</span>
                        </span>
                        {viewMode === 'filter-sort' && (
                          <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                        )}
                      </button>

                      {!isLocked && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setViewMode('cloture');
                            setShowMenuRecherche(false);
                          }}
                          className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-slate-50 cursor-pointer"
                        >
                          <span className="flex items-center gap-2.5">
                            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                            <span>Clôturer</span>
                          </span>
                          {viewMode === 'cloture' && (
                            <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                          )}
                        </button>
                      )}

                      {onDuplicateReco && !isLocked && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            onDuplicateReco(node.id);
                            setShowMenuRecherche(false);
                          }}
                          title="Dupliquer cette recommandation"
                          className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-slate-50 cursor-pointer"
                        >
                          <CopyPlus className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                          <span>Dupliquer</span>
                        </button>
                      )}

                      {onDeleteRecos && !isLocked && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setConfirmDeleteOpen((v) => !v);
                            setShowMenuRecherche(false);
                          }}
                          title="Supprimer cette recommandation"
                          className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-rose-700 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>Supprimer</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer le détail du suivi des recos"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {(localBanner || actionBanner) && (
          <div className="mt-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-900">
            {localBanner || actionBanner}
          </div>
        )}

        {confirmDeleteOpen && onDeleteRecos && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-900">
            <span>
              Confirmer la suppression de{' '}
              <strong>
                {checkedRecoIds.length > 1
                  ? `${checkedRecoIds.length} recommandations cochées`
                  : `${record.refRecos} - ${record.intituleRecos}`}
              </strong>{' '}
              ? (Annulable par Ctrl+Z)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteOpen(false);
                  onDeleteRecos(targetActionIds);
                }}
                className="rounded bg-rose-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-800 cursor-pointer"
              >
                Supprimer définitivement
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Inputs fichiers cachés pour Import Excel / Word */}
      <input
        ref={excelInputRef}
        type="file"
        accept=".xlsx,.xls,.csv,.ods"
        onChange={handleExcelFileSelected}
        className="hidden"
      />
      <input
        ref={wordImportInputRef}
        type="file"
        accept=".doc,.docx,.txt,.md,.html,.htm"
        onChange={handleWordFileSelected}
        className="hidden"
      />

      {/* Corps scrollable */}
      <div className="min-h-0 flex-1 overflow-y-auto p-4 space-y-3">
        {viewMode === 'accordeon' ? (
          <>
            {/* Menu accordéon blanc épuré sans surcharge */}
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

                      {!isLocked && onUpdateRecoMeta && (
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
                      )}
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
          </>
        ) : viewMode === 'source-file' ? (
          /* VUE DÉTAIL INFORMATIONS SOURCES DU FICHIER DE SUIVI DES RECOS (22 + N COLONNES) */
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5">
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setSourceSubTab('ligne')}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    sourceSubTab === 'ligne'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Fiche source · {record.refRecos} ({SOURCE_COLUMNS.length + customRubriques.length} col.)
                </button>
                <button
                  type="button"
                  onClick={() => setSourceSubTab('fichier')}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    sourceSubTab === 'fichier'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Table complète du fichier ({sourceRows.length} lignes)
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {sourceSubTab === 'fichier' && (
                  <button
                    type="button"
                    onClick={() =>
                      void handleExportFilteredExcel(
                        sourceRows.map((s, i) => ({
                          node: liveEntries[i]?.node || node,
                          record: s.record,
                          missionLabel: s.record.mission,
                          exerciceLabel: s.year,
                        })),
                        'table_sources'
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700 bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Exporter Excel (.xlsx)</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCopySourceLine}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {copiedRow ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                      <span>Ligne copiée</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                      <span>Copier la ligne source</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {sourceSubTab === 'ligne' ? (
              <div className="overflow-hidden rounded-lg border border-slate-300/90 bg-white shadow-[0_6px_18px_-3px_rgba(15,23,42,0.22),0_3px_8px_-2px_rgba(15,23,42,0.14)]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="wf-table-head-row divide-x text-[12px] font-semibold">
                      <th className="w-12 px-3.5 py-2.5 font-mono">N°</th>
                      <th className="w-48 px-3.5 py-2.5">Rubrique</th>
                      <th className="px-3.5 py-2.5">Description</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {SOURCE_COLUMNS.map((col, idx) => {
                      const val = String(record[col.key] ?? '');
                      return (
                        <tr key={col.key} className="divide-x divide-slate-200 bg-white">
                          <td className="px-3.5 py-2.5 font-mono text-[11px] text-slate-500 tabular-nums transition-colors hover:bg-[#EAF4FF]">
                            {idx + 1}
                          </td>
                          <td className="px-3.5 py-2.5 font-medium text-slate-700 whitespace-nowrap transition-colors hover:bg-[#EAF4FF]">
                            {col.header}
                          </td>
                          <td className="px-3.5 py-2.5 text-slate-900 leading-relaxed transition-colors hover:bg-[#EAF4FF] hover:ring-1 hover:ring-inset hover:ring-sky-500">
                            {val || '—'}
                          </td>
                        </tr>
                      );
                    })}
                    {customRubriques.map((rub, idx) => {
                      const val = record.customFields?.[rub.key] ?? '';
                      return (
                        <tr key={rub.id} className="divide-x divide-slate-200 bg-violet-50/35">
                          <td className="px-3.5 py-2.5 font-mono text-[11px] text-violet-600 tabular-nums">
                            {SOURCE_COLUMNS.length + idx + 1}
                          </td>
                          <td className="px-3.5 py-2.5 font-medium text-violet-800 whitespace-nowrap">
                            {rub.header}
                          </td>
                          <td className="px-3.5 py-2.5 text-slate-900 leading-relaxed">
                            {val || '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5">
                  <div className="relative min-w-[220px] flex-1">
                    <Search
                      className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={sourceSearch}
                      onChange={(e) => setSourceSearch(e.target.value)}
                      placeholder="Rechercher référence, intitulé, mission, direction, responsable..."
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 text-xs">
                    {Array.from(
                      new Set([
                        'all',
                        '2026',
                        '2025',
                        '2024',
                        ...filterFacetOptions.exercices
                          .map((ex) => ex.match(/\d{4}/)?.[0] || '')
                          .filter(Boolean),
                      ])
                    ).map((yr) => (
                      <button
                        key={yr}
                        type="button"
                        onClick={() => setSourceYearFilter(yr)}
                        className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                          sourceYearFilter === yr
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {yr === 'all' ? 'Toutes' : yr}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto rounded-lg border border-slate-300/90 bg-white shadow-[0_6px_18px_-3px_rgba(15,23,42,0.22),0_3px_8px_-2px_rgba(15,23,42,0.14)]">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="wf-table-head-row divide-x text-[12px] font-semibold">
                        {SOURCE_COLUMNS.map((col, idx) => (
                          <th
                            key={col.key}
                            className="px-3 py-2.5 whitespace-nowrap"
                          >
                            <span className="mr-1 font-mono text-[10px] text-white/75">
                              {idx + 1}.
                            </span>
                            {col.header}
                          </th>
                        ))}
                        {customRubriques.map((rub, idx) => (
                          <th
                            key={rub.id}
                            className="px-3 py-2.5 whitespace-nowrap"
                          >
                            <span className="mr-1 font-mono text-[10px] text-white/75">
                              {SOURCE_COLUMNS.length + idx + 1}.
                            </span>
                            {rub.header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                      {sourceRows.length === 0 ? (
                        <tr>
                          <td
                            colSpan={SOURCE_COLUMNS.length + customRubriques.length}
                            className="px-4 py-6 text-center text-xs text-slate-500"
                          >
                            Aucune ligne source ne correspond au filtre.
                          </td>
                        </tr>
                      ) : (
                        sourceRows.map((item) => {
                          const r = item.record;
                          const isCurrent =
                            r.refRecos === record.refRecos && r.no === record.no;
                          return (
                            <tr
                              key={`${item.year}-${r.no}-${r.refRecos}`}
                              onClick={() => {
                                if (item.nodeId && onSelectRecoNode) {
                                  onSelectRecoNode(item.nodeId);
                                }
                                setSourceSubTab('ligne');
                              }}
                              className={`divide-x divide-slate-200 transition-colors ${
                                item.nodeId && onSelectRecoNode
                                  ? 'cursor-pointer'
                                  : ''
                              } ${isCurrent ? 'bg-[#EAF4FF]' : 'bg-white'}`}
                            >
                              {SOURCE_COLUMNS.map((col) => {
                                const val = String(r[col.key] ?? '');
                                const isLong = val.length > 42;
                                return (
                                  <td
                                    key={col.key}
                                    className={`px-3 py-2.5 align-top text-slate-800 transition-colors hover:bg-[#EAF4FF] hover:ring-1 hover:ring-inset hover:ring-sky-500 ${
                                      isLong ? 'min-w-[220px]' : 'whitespace-nowrap'
                                    }`}
                                  >
                                    {val || '—'}
                                  </td>
                                );
                              })}
                              {customRubriques.map((rub) => {
                                const val = r.customFields?.[rub.key] ?? '';
                                return (
                                  <td
                                    key={rub.id}
                                    className="px-3 py-2.5 align-top text-slate-800 whitespace-nowrap"
                                  >
                                    {val || '—'}
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        ) : viewMode === 'blank-new' || viewMode === 'edit-all' ? (
          /* VUE 1 & 5 : AJOUT VIERGE OU ÉDITION GLOBALE 22+N COLONNES */
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!onUpdateRecoMeta) return;
              const parsedNo = Number.parseInt(bulkDraft.no || String(record.no), 10);
              onUpdateRecoMeta(node.id, {
                no: Number.isFinite(parsedNo) && parsedNo > 0 ? parsedNo : record.no,
                intitule: bulkDraft.intitule ?? '',
                observation: bulkDraft.observation ?? '',
                constat: bulkDraft.constat ?? '',
                risque: bulkDraft.risque ?? '',
                recommandation: bulkDraft.recommandation ?? '',
                commentaireAudite: bulkDraft.commentaireAudite ?? '',
                commentaireAuditeur: bulkDraft.commentaireAuditeur ?? '',
                planAction: bulkDraft.planAction ?? '',
                responsable: bulkDraft.responsable ?? '',
                delai: bulkDraft.delai ?? '',
                evaluationRisque: bulkDraft.evaluationRisque ?? 'Majeur',
                mission: bulkDraft.mission ?? '',
                statut: bulkDraft.statut ?? 'Non réalisé',
                document: bulkDraft.document ?? '',
                direction: bulkDraft.direction ?? '',
                processus: bulkDraft.processus ?? '',
                emailAudite: bulkDraft.emailAudite ?? '',
                emailAuditeur: bulkDraft.emailAuditeur ?? '',
                reportDelai: bulkDraft.reportDelai ?? 'Néant',
                refRecos: bulkDraft.refRecos ?? record.refRecos,
                intituleRecos: bulkDraft.intituleRecos ?? '',
                customFields: { ...bulkCustomDraft },
              });
              setLocalBanner(
                `Fiche ${bulkDraft.refRecos || record.refRecos} enregistrée (${SOURCE_COLUMNS.length + customRubriques.length} colonnes).`
              );
              setViewMode('accordeon');
            }}
            className="rounded-xl border border-slate-200 bg-white p-4 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  {viewMode === 'blank-new'
                    ? 'Formulaire complet — Nouvelle recommandation'
                    : `Édition globale — ${record.refRecos}`}
                </h3>
                <p className="text-xs text-slate-500">
                  Renseignez les {SOURCE_COLUMNS.length} rubriques sources
                  {customRubriques.length > 0
                    ? ` + ${customRubriques.length} rubrique(s) personnalisée(s)`
                    : ''}{' '}
                  puis validez.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setViewMode('accordeon')}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={isLocked}
                  className="rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-40 cursor-pointer"
                >
                  Enregistrer les données
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {SOURCE_COLUMNS.map((col, idx) => {
                const k = String(col.key);
                const val = bulkDraft[k] ?? String(record[col.key] ?? '');
                if (col.key === 'statut') {
                  return (
                    <label key={k} className="block text-xs">
                      <span className="font-medium text-slate-600">
                        {idx + 1}. {col.header}
                      </span>
                      <select
                        value={val || 'Non réalisé'}
                        onChange={(e) =>
                          setBulkDraft((prev) => ({ ...prev, [k]: e.target.value }))
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
                      >
                        <option value="Non réalisé">Non réalisé</option>
                        <option value="En attente">En attente</option>
                        <option value="Reporté">Reporté</option>
                        <option value="Réalisé">Réalisé</option>
                      </select>
                    </label>
                  );
                }
                if (col.key === 'evaluationRisque') {
                  return (
                    <label key={k} className="block text-xs">
                      <span className="font-medium text-slate-600">
                        {idx + 1}. {col.header}
                      </span>
                      <select
                        value={val || 'Majeur'}
                        onChange={(e) =>
                          setBulkDraft((prev) => ({ ...prev, [k]: e.target.value }))
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
                      >
                        <option value="Critique">Critique</option>
                        <option value="Majeur">Majeur</option>
                        <option value="Modéré">Modéré</option>
                        <option value="Mineur">Mineur</option>
                      </select>
                    </label>
                  );
                }
                if (col.multiline) {
                  return (
                    <label key={k} className="block text-xs md:col-span-2">
                      <span className="font-medium text-slate-600">
                        {idx + 1}. {col.header}
                      </span>
                      <textarea
                        rows={2}
                        value={val}
                        onChange={(e) =>
                          setBulkDraft((prev) => ({ ...prev, [k]: e.target.value }))
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
                      />
                    </label>
                  );
                }
                return (
                  <label key={k} className="block text-xs">
                    <span className="font-medium text-slate-600">
                      {idx + 1}. {col.header}
                    </span>
                    <input
                      type={col.key === 'no' ? 'number' : 'text'}
                      value={val}
                      onChange={(e) =>
                        setBulkDraft((prev) => ({ ...prev, [k]: e.target.value }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
                    />
                  </label>
                );
              })}

              {customRubriques.map((rub, idx) => (
                <label
                  key={rub.id}
                  className={`block text-xs ${rub.multiline ? 'md:col-span-2' : ''}`}
                >
                  <span className="font-medium text-violet-700">
                    {SOURCE_COLUMNS.length + idx + 1}. {rub.label} (Rubrique personnalisée)
                  </span>
                  {rub.multiline ? (
                    <textarea
                      rows={2}
                      value={bulkCustomDraft[rub.key] ?? ''}
                      onChange={(e) =>
                        setBulkCustomDraft((prev) => ({
                          ...prev,
                          [rub.key]: e.target.value,
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-violet-300 bg-violet-50/40 px-2.5 py-1.5 text-xs text-slate-900"
                    />
                  ) : (
                    <input
                      type="text"
                      value={bulkCustomDraft[rub.key] ?? ''}
                      onChange={(e) =>
                        setBulkCustomDraft((prev) => ({
                          ...prev,
                          [rub.key]: e.target.value,
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-violet-300 bg-violet-50/40 px-2.5 py-1.5 text-xs text-slate-900"
                    />
                  )}
                </label>
              ))}
            </div>
          </form>
        ) : viewMode === 'plan-diligences' ? (
          /* VUE 9 : PLAN D'ACTION & DILIGENCES */
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onUpdateRecoMeta?.(node.id, {
                planAction: planDilPlanDraft,
                commentaireAudite: planDilAuditeDraft,
                commentaireAuditeur: planDilAuditeurDraft,
                document: planDilDocDraft,
              });
              setLocalBanner(
                `Plan d'action & diligences enregistrés pour ${record.refRecos}.`
              );
              setViewMode('accordeon');
            }}
            className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Plan d&apos;action &amp; Diligences — {record.refRecos}
                </h3>
                <p className="text-xs text-slate-500">
                  Suivez le plan de remédiation, les réponses de l&apos;audité, les diligences de l&apos;auditeur et les livrables attendus.
                </p>
              </div>
            </div>

            <label className="block text-xs">
              <span className="font-medium text-slate-700">Plan d&apos;action correctif</span>
              <textarea
                rows={3}
                value={planDilPlanDraft}
                onChange={(e) => setPlanDilPlanDraft(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
              />
            </label>

            <label className="block text-xs">
              <span className="font-medium text-slate-700">Commentaire de l&apos;audité</span>
              <textarea
                rows={2}
                value={planDilAuditeDraft}
                onChange={(e) => setPlanDilAuditeDraft(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
              />
            </label>

            <label className="block text-xs">
              <span className="font-medium text-slate-700">
                Commentaire &amp; diligences de l&apos;auditeur
              </span>
              <textarea
                rows={3}
                value={planDilAuditeurDraft}
                onChange={(e) => setPlanDilAuditeurDraft(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
              />
            </label>

            <label className="block text-xs">
              <span className="font-medium text-slate-700">
                Document / preuve justificative attendue
              </span>
              <input
                type="text"
                value={planDilDocDraft}
                onChange={(e) => setPlanDilDocDraft(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
              />
            </label>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setViewMode('accordeon')}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={isLocked}
                className="rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-40 cursor-pointer"
              >
                Enregistrer les diligences
              </button>
            </div>
          </form>
        ) : viewMode === 'report-delai' ? (
          /* VUE 7 : ENREGISTRER UN REPORT DE DÉLAI (DÉLAI INITIAL PRÉSERVÉ) */
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!onRecordDelayReport) return;
              onRecordDelayReport(node.id, {
                reportDelai: delayNewDate,
                motif: delayMotif,
                validator: delayValidator,
                setStatusReporte: delaySetReporte,
              });
              setLocalBanner(
                `Report de délai enregistré (${record.delai} → ${delayNewDate}) avec piste d'audit.`
              );
              setViewMode('accordeon');
            }}
            className="rounded-xl border border-amber-200 bg-white p-4 space-y-3"
          >
            <div className="border-b border-slate-200 pb-2.5">
              <h3 className="text-sm font-semibold text-slate-900">
                Enregistrer un report de délai — {record.refRecos}
              </h3>
              <p className="text-xs text-slate-500">
                Le délai initial est conservé intact pour le calcul des retards ; la nouvelle date est consignée dans « Report délai » et dans la piste d&apos;audit.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                <div className="text-[11px] text-slate-500">Délai initial (inchangé)</div>
                <div className="mt-0.5 font-mono font-semibold text-slate-900">
                  {record.delai || '—'}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                <div className="text-[11px] text-slate-500">Report actuel</div>
                <div className="mt-0.5 font-mono font-semibold text-amber-800">
                  {record.reportDelai || 'Néant'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="font-medium text-slate-700">
                  Nouvelle échéance reportée (jj/mm/aaaa)
                </span>
                <input
                  type="text"
                  required
                  value={delayNewDate}
                  onChange={(e) => setDelayNewDate(e.target.value)}
                  placeholder="31/12/2026"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-900"
                />
              </label>

              <label className="block text-xs">
                <span className="font-medium text-slate-700">Validateur (Direction / Comité)</span>
                <input
                  type="text"
                  value={delayValidator}
                  onChange={(e) => setDelayValidator(e.target.value)}
                  placeholder="Ex. Comité d’Audit / DG"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
                />
              </label>
            </div>

            <label className="block text-xs">
              <span className="font-medium text-slate-700">Motif du report</span>
              <textarea
                rows={2}
                value={delayMotif}
                onChange={(e) => setDelayMotif(e.target.value)}
                placeholder="Justification opérationnelle ou contrainte fournisseur..."
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
              />
            </label>

            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={delaySetReporte}
                onChange={(e) => setDelaySetReporte(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300"
              />
              <span>Passer automatiquement le statut à « Reporté »</span>
            </label>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setViewMode('accordeon')}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={isLocked}
                className="rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-40 cursor-pointer"
              >
                Valider le report
              </button>
            </div>
          </form>
        ) : viewMode === 'import-excel' ? (
          /* VUE 2 : IMPORTER / INTÉGRER DES RECOS DEPUIS EXCEL / CSV */
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Importer / Intégrer des recommandations depuis Excel ou CSV
                </h3>
                <p className="text-xs text-slate-500">
                  Chargez un fichier `.xlsx`, `.xls` ou `.csv`, vérifiez le mapping vers les 22 colonnes et choisissez d&apos;ajouter aux recos existantes ou de remplacer le périmètre.
                </p>
              </div>
              <button
                type="button"
                onClick={() => excelInputRef.current?.click()}
                disabled={isParsingExcel}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {isParsingExcel
                    ? 'Analyse...'
                    : excelFile
                    ? `Changer de fichier (${excelFile.name})`
                    : 'Choisir un fichier Excel / CSV'}
                </span>
              </button>
            </div>

            {excelError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                {excelError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="font-medium text-slate-700">Destination dans l&apos;arborescence</span>
                <select
                  value={excelTargetId}
                  onChange={(e) => setExcelTargetId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
                >
                  {destinationOptions.map((d) => (
                    <option key={d.id} value={d.id}>
                      [{d.rootLabel}] {d.exerciceLabel} · {d.label}
                    </option>
                  ))}
                </select>
              </label>

              <div className="text-xs">
                <span className="font-medium text-slate-700">Mode d&apos;intégration</span>
                <div className="mt-1 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setExcelImportMode('append')}
                    className={`flex-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                      excelImportMode === 'append'
                        ? 'border-blue-700 bg-blue-50 text-blue-900'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    Ajouter aux recos existantes
                  </button>
                  <button
                    type="button"
                    onClick={() => setExcelImportMode('replace')}
                    className={`flex-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                      excelImportMode === 'replace'
                        ? 'border-rose-700 bg-rose-50 text-rose-900'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    Remplacer le périmètre
                  </button>
                </div>
              </div>
            </div>

            {excelPreview && (
              <>
                {excelPreview.sheetNames.length > 1 && (
                  <label className="block text-xs max-w-xs">
                    <span className="font-medium text-slate-700">Feuille du classeur</span>
                    <select
                      value={excelPreview.activeSheet}
                      onChange={(e) => void handleExcelSheetSwitch(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
                    >
                      {excelPreview.sheetNames.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <div className="rounded-lg border border-slate-200 overflow-hidden">
                  <div className="bg-slate-100 px-3 py-1.5 text-[11px] font-semibold text-slate-700">
                    Correspondance des colonnes ({excelPreview.headers.length} détectées)
                  </div>
                  <div className="max-h-48 overflow-y-auto divide-y divide-slate-200">
                    {excelPreview.headers.map((h) => (
                      <div
                        key={h}
                        className="flex items-center justify-between gap-2 px-3 py-1.5 text-xs"
                      >
                        <span className="font-medium text-slate-800 truncate">{h}</span>
                        <select
                          value={excelMapping[h] ?? ''}
                          onChange={(e) =>
                            setExcelMapping((prev) => ({
                              ...prev,
                              [h]: e.target.value as keyof RecoSourceMetadata | '',
                            }))
                          }
                          className="w-56 rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                        >
                          <option value="">— Ignorer / Annexer à Observation —</option>
                          {SOURCE_COLUMNS.map((c) => (
                            <option key={c.key} value={c.key}>
                              {c.header}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200 overflow-x-auto">
                  <div className="bg-slate-100 px-3 py-1.5 text-[11px] font-semibold text-slate-700">
                    Aperçu avant intégration ({excelMappedPreviewRecos.length} reco(s) prête(s))
                  </div>
                  <table className="w-full border-collapse text-left text-[11px]">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                        <th className="px-2.5 py-1.5">Réf.</th>
                        <th className="px-2.5 py-1.5">Intitulé</th>
                        <th className="px-2.5 py-1.5">Direction</th>
                        <th className="px-2.5 py-1.5">Responsable</th>
                        <th className="px-2.5 py-1.5">Délai</th>
                        <th className="px-2.5 py-1.5">Statut</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {excelMappedPreviewRecos.slice(0, 8).map((rec, idx) => (
                        <tr key={idx}>
                          <td className="px-2.5 py-1 font-mono">{rec.refRecos}</td>
                          <td className="px-2.5 py-1 max-w-[220px] truncate">{rec.intituleRecos}</td>
                          <td className="px-2.5 py-1">{rec.direction}</td>
                          <td className="px-2.5 py-1">{rec.responsable}</td>
                          <td className="px-2.5 py-1 font-mono">{rec.delai}</td>
                          <td className="px-2.5 py-1">{rec.statut}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setViewMode('accordeon')}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="button"
                    disabled={excelMappedPreviewRecos.length === 0 || !onImportRecosBatch}
                    onClick={() => {
                      if (!onImportRecosBatch) return;
                      onImportRecosBatch(
                        excelMappedPreviewRecos,
                        excelTargetId || undefined,
                        excelImportMode
                      );
                      setLocalBanner(
                        `${excelMappedPreviewRecos.length} recommandation(s) intégrée(s) depuis Excel/CSV.`
                      );
                      setViewMode('accordeon');
                    }}
                    className="rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-40 cursor-pointer"
                  >
                    Intégrer {excelMappedPreviewRecos.length} reco(s)
                  </button>
                </div>
              </>
            )}
          </div>
        ) : viewMode === 'import-word' ? (
          /* VUE 3 : EXTRAIRE DEPUIS UN RAPPORT WORD OU UNE ÉTAPE DE MISSION */
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Extraire des recommandations (Étape de mission FRAP/Rapport ou fichier Word)
                </h3>
                <p className="text-xs text-slate-500">
                  Détection automatique dans les tableaux HTML/SQLite des étapes ou dans les fichiers `.docx / .doc / .txt`.
                </p>
              </div>
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 text-xs">
                <button
                  type="button"
                  onClick={() => setWordSourceMode('step')}
                  className={`rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                    wordSourceMode === 'step'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  Étape de mission (SQLite)
                </button>
                <button
                  type="button"
                  onClick={() => setWordSourceMode('file')}
                  className={`rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                    wordSourceMode === 'file'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  Fichier Word / Texte
                </button>
              </div>
            </div>

            {wordSourceMode === 'step' ? (
              workflowStepSources.length === 0 ? (
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-4 text-center text-xs text-slate-600">
                  Aucune étape de mission existante contenant des recommandations détectées dans SQLite. Utilisez l&apos;onglet « Fichier Word / Texte ».
                </div>
              ) : (
                <label className="block text-xs">
                  <span className="font-medium text-slate-700">
                    Étape source ({workflowStepSources.length} détectée(s))
                  </span>
                  <select
                    value={selectedStepSourceId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setSelectedStepSourceId(id);
                      const found = workflowStepSources.find((s) => s.stepNodeId === id);
                      setSelectedCandidateIdxs(
                        new Set((found?.candidates || []).map((_, idx) => idx))
                      );
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
                  >
                    {workflowStepSources.map((src) => (
                      <option key={src.stepNodeId} value={src.stepNodeId}>
                        {src.exerciceLabel} · {src.missionLabel} → {src.stepLabel} ({src.candidates.length} reco(s))
                      </option>
                    ))}
                  </select>
                </label>
              )
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-sky-300 bg-sky-50/40 px-3 py-3">
                <span className="text-xs text-slate-700">
                  {wordFileName
                    ? `Fichier analysé : ${wordFileName} (${wordFileCandidates.length} reco(s))`
                    : 'Sélectionnez un rapport Word (.doc/.docx) ou texte (.txt/.md).'}
                </span>
                <button
                  type="button"
                  disabled={isParsingWord}
                  onClick={() => wordImportInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 cursor-pointer"
                >
                  <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isParsingWord ? 'Analyse...' : 'Charger un fichier Word'}</span>
                </button>
              </div>
            )}

            {wordError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                {wordError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="font-medium text-slate-700">Destination dans Suivi des recos</span>
                <select
                  value={wordTargetId}
                  onChange={(e) => setWordTargetId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
                >
                  {destinationOptions.map((d) => (
                    <option key={d.id} value={d.id}>
                      [{d.rootLabel}] {d.exerciceLabel} · {d.label}
                    </option>
                  ))}
                </select>
              </label>

              <div className="text-xs">
                <span className="font-medium text-slate-700">Mode d&apos;intégration</span>
                <div className="mt-1 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setWordImportMode('append')}
                    className={`flex-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                      wordImportMode === 'append'
                        ? 'border-blue-700 bg-blue-50 text-blue-900'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    Ajouter aux existantes
                  </button>
                  <button
                    type="button"
                    onClick={() => setWordImportMode('replace')}
                    className={`flex-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                      wordImportMode === 'replace'
                        ? 'border-rose-700 bg-rose-50 text-rose-900'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    Remplacer le périmètre
                  </button>
                </div>
              </div>
            </div>

            {activeWordCandidates.length > 0 && (
              <div className="rounded-lg border border-slate-200 overflow-hidden">
                <div className="flex items-center justify-between bg-slate-100 px-3 py-1.5 text-[11px] font-semibold text-slate-700">
                  <span>
                    Recommandations extraites ({selectedCandidateIdxs.size}/{activeWordCandidates.length} sélectionnées)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedCandidateIdxs.size === activeWordCandidates.length) {
                        setSelectedCandidateIdxs(new Set());
                      } else {
                        setSelectedCandidateIdxs(
                          new Set(activeWordCandidates.map((_, i) => i))
                        );
                      }
                    }}
                    className="text-blue-700 hover:underline cursor-pointer"
                  >
                    {selectedCandidateIdxs.size === activeWordCandidates.length
                      ? 'Tout décocher'
                      : 'Tout cocher'}
                  </button>
                </div>
                <div className="max-h-60 overflow-y-auto divide-y divide-slate-200">
                  {activeWordCandidates.map((cand, idx) => {
                    const checked = selectedCandidateIdxs.has(idx);
                    return (
                      <label
                        key={idx}
                        className="flex items-start gap-2.5 px-3 py-2 text-xs hover:bg-slate-50 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            setSelectedCandidateIdxs((prev) => {
                              const next = new Set(prev);
                              if (e.target.checked) next.add(idx);
                              else next.delete(idx);
                              return next;
                            });
                          }}
                          className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="font-medium text-slate-900">
                            <span className="font-mono text-blue-700">{cand.refRecos}</span> ·{' '}
                            {cand.intituleRecos}
                          </div>
                          {cand.recommandation && (
                            <div className="mt-0.5 text-[11px] text-slate-600 line-clamp-2">
                              {cand.recommandation}
                            </div>
                          )}
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setViewMode('accordeon')}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={selectedCandidateIdxs.size === 0 || !onImportRecosBatch}
                onClick={() => {
                  if (!onImportRecosBatch) return;
                  const chosen = activeWordCandidates.filter((_, i) =>
                    selectedCandidateIdxs.has(i)
                  );
                  if (chosen.length === 0) return;
                  onImportRecosBatch(
                    chosen,
                    wordTargetId || undefined,
                    wordImportMode
                  );
                  setLocalBanner(
                    `${chosen.length} recommandation(s) intégrée(s) depuis l'extraction Word/Étape.`
                  );
                  setViewMode('accordeon');
                }}
                className="rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-40 cursor-pointer"
              >
                Intégrer {selectedCandidateIdxs.size} reco(s)
              </button>
            </div>
          </div>
        ) : viewMode === 'add-rubrique' ? (
          /* VUE 8 : AJOUTER UNE RUBRIQUE / COLONNE PERSONNALISÉE */
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!onAddCustomRubrique || !newRubLabel.trim()) return;
              onAddCustomRubrique({
                label: newRubLabel.trim(),
                multiline: newRubMultiline,
                initialValueForCurrent: newRubInitialVal.trim(),
                recoNodeId: node.id,
              });
              setLocalBanner(
                `Rubrique « ${newRubLabel.trim()} » ajoutée aux ${SOURCE_COLUMNS.length + customRubriques.length + 1} colonnes du suivi.`
              );
              setNewRubLabel('');
              setNewRubInitialVal('');
              setNewRubMultiline(false);
              setViewMode('accordeon');
            }}
            className="rounded-xl border border-violet-200 bg-white p-4 space-y-3"
          >
            <div className="border-b border-slate-200 pb-2.5">
              <h3 className="text-sm font-semibold text-slate-900">
                Ajouter une rubrique / colonne personnalisée
              </h3>
              <p className="text-xs text-slate-500">
                La nouvelle colonne s&apos;ajoute dynamiquement à l&apos;accordéon, à la table sources (22+N colonnes) et aux exports Excel.
              </p>
            </div>

            {customRubriques.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 rounded-lg bg-violet-50/70 px-3 py-2 text-[11px] text-violet-900">
                <span className="font-semibold">Rubriques actives :</span>
                {customRubriques.map((r) => (
                  <span
                    key={r.id}
                    className="rounded border border-violet-200 bg-white px-2 py-0.5 font-medium"
                  >
                    {r.label}
                  </span>
                ))}
              </div>
            )}

            <label className="block text-xs">
              <span className="font-medium text-slate-700">Nom de la nouvelle rubrique</span>
              <input
                type="text"
                required
                value={newRubLabel}
                onChange={(e) => setNewRubLabel(e.target.value)}
                placeholder="Ex. Direction sponsor, Budget estimé, Criticité résiduelle..."
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
              />
            </label>

            <label className="block text-xs">
              <span className="font-medium text-slate-700">
                Valeur initiale pour {record.refRecos} (optionnel)
              </span>
              <input
                type="text"
                value={newRubInitialVal}
                onChange={(e) => setNewRubInitialVal(e.target.value)}
                placeholder="Sera enregistrée immédiatement sur cette recommandation"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
              />
            </label>

            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={newRubMultiline}
                onChange={(e) => setNewRubMultiline(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300"
              />
              <span>Champ texte multiligne (textarea)</span>
            </label>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setViewMode('accordeon')}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="rounded-lg bg-violet-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-violet-800 cursor-pointer"
              >
                Créer la rubrique
              </button>
            </div>
          </form>
        ) : viewMode === 'transfer' ? (
          /* VUE 10 : TRANSFÉRER / RÉAFFECTER UNE OU PLUSIEURS RECOS */
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!onTransferOrReassignRecos) return;
              const ids =
                transferApplyToChecked && checkedRecoIds.length > 0
                  ? checkedRecoIds
                  : [node.id];
              onTransferOrReassignRecos(ids, {
                destinationNodeId: transferDestId || undefined,
                responsable: transferResp,
                emailAudite: transferEmailAudite,
                emailAuditeur: transferEmailAuditeur,
              });
              setLocalBanner(
                `${ids.length} recommandation(s) transférée(s) / réaffectée(s).`
              );
              setViewMode('accordeon');
            }}
            className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
          >
            <div className="border-b border-slate-200 pb-2.5">
              <h3 className="text-sm font-semibold text-slate-900">
                Transférer / Réaffecter — {record.refRecos}
              </h3>
              <p className="text-xs text-slate-500">
                Déplacez vers une autre mission/exercice ou mettez à jour le responsable et les emails de suivi.
              </p>
            </div>

            {checkedRecoIds.length > 1 && (
              <label className="flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-medium text-blue-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={transferApplyToChecked}
                  onChange={(e) => setTransferApplyToChecked(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300"
                />
                <span>
                  Appliquer aux {checkedRecoIds.length} recommandations cochées dans l&apos;arborescence
                </span>
              </label>
            )}

            <label className="block text-xs">
              <span className="font-medium text-slate-700">Mission / Nature de destination</span>
              <select
                value={transferDestId}
                onChange={(e) => setTransferDestId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
              >
                <option value="">— Conserver l&apos;emplacement actuel (réaffectation seule) —</option>
                {destinationOptions.map((d) => (
                  <option key={d.id} value={d.id}>
                    [{d.rootLabel}] {d.exerciceLabel} · {d.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block text-xs">
                <span className="font-medium text-slate-700">Nouveau responsable (audité)</span>
                <input
                  type="text"
                  value={transferResp}
                  onChange={(e) => setTransferResp(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
                />
              </label>
              <label className="block text-xs">
                <span className="font-medium text-slate-700">Email audité</span>
                <input
                  type="email"
                  value={transferEmailAudite}
                  onChange={(e) => setTransferEmailAudite(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-900"
                />
              </label>
              <label className="block text-xs">
                <span className="font-medium text-slate-700">Email auditeur</span>
                <input
                  type="email"
                  value={transferEmailAuditeur}
                  onChange={(e) => setTransferEmailAuditeur(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-900"
                />
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setViewMode('accordeon')}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={isLocked}
                className="rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-40 cursor-pointer"
              >
                Confirmer le transfert
              </button>
            </div>
          </form>
        ) : viewMode === 'filter-sort' ? (
          /* VUE 14 & 15 : FILTRER, TRIER, RECHERCHER MULTI-CRITÈRES & ACTIONS GROUPÉES */
          <div className="space-y-3">
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="relative min-w-[220px] flex-1">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={mfSearch}
                    onChange={(e) => setMfSearch(e.target.value)}
                    placeholder="Recherche libre (réf., intitulé, plan d'action, responsable, mission...)"
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-8 text-xs text-slate-900"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMfSearch('');
                      setMfStatut('all');
                      setMfCrit('all');
                      setMfDirection('all');
                      setMfResponsable('all');
                      setMfMission('all');
                      setMfExercice('all');
                      setMfEcheance('all');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Réinitialiser</span>
                  </button>
                  <button
                    type="button"
                    disabled={filteredAndSortedEntries.length === 0}
                    onClick={() =>
                      void handleExportFilteredExcel(filteredAndSortedEntries, 'filtre')
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-40 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Exporter Excel ({filteredAndSortedEntries.length})</span>
                  </button>
                  {onShareRecos && (
                    <button
                      type="button"
                      onClick={() => onShareRecos(scopeNodeId || node.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-medium text-blue-800 hover:bg-blue-100 cursor-pointer"
                    >
                      <span>Partager</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <select
                  value={mfStatut}
                  onChange={(e) => setMfStatut(e.target.value)}
                  aria-label="Filtre statut"
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs text-slate-800"
                >
                  <option value="all">Tous statuts</option>
                  {filterFacetOptions.statuts.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <select
                  value={mfCrit}
                  onChange={(e) => setMfCrit(e.target.value)}
                  aria-label="Filtre criticité"
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs text-slate-800"
                >
                  <option value="all">Toutes criticités</option>
                  {filterFacetOptions.crits.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  value={mfDirection}
                  onChange={(e) => setMfDirection(e.target.value)}
                  aria-label="Filtre direction"
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs text-slate-800"
                >
                  <option value="all">Toutes directions</option>
                  {filterFacetOptions.dirs.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <select
                  value={mfResponsable}
                  onChange={(e) => setMfResponsable(e.target.value)}
                  aria-label="Filtre responsable"
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs text-slate-800"
                >
                  <option value="all">Tous responsables</option>
                  {filterFacetOptions.resps.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <select
                  value={mfMission}
                  onChange={(e) => setMfMission(e.target.value)}
                  aria-label="Filtre mission"
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs text-slate-800"
                >
                  <option value="all">Toutes missions</option>
                  {filterFacetOptions.missions.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
                <select
                  value={mfExercice}
                  onChange={(e) => setMfExercice(e.target.value)}
                  aria-label="Filtre exercice"
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs text-slate-800"
                >
                  <option value="all">Tous exercices</option>
                  {filterFacetOptions.exercices.map((ex) => (
                    <option key={ex} value={ex}>
                      {ex}
                    </option>
                  ))}
                </select>
                <select
                  value={mfEcheance}
                  onChange={(e) =>
                    setMfEcheance(e.target.value as 'all' | 'echues' | '30j' | 'avenir')
                  }
                  aria-label="Filtre échéance"
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs text-slate-800"
                >
                  <option value="all">Toutes échéances</option>
                  <option value="echues">Échues à ce jour</option>
                  <option value="30j">À échoir sous 30 jours</option>
                  <option value="avenir">Au-delà de 30 jours</option>
                </select>

                <div className="flex items-center gap-1">
                  <select
                    value={sortField}
                    onChange={(e) => setSortField(e.target.value as RecoSortField)}
                    aria-label="Critère de tri"
                    className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs text-slate-800"
                  >
                    {(Object.keys(RECO_SORT_FIELD_LABELS) as RecoSortField[]).map((k) => (
                      <option key={k} value={k}>
                        Tri : {RECO_SORT_FIELD_LABELS[k]}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
                    title="Inverser le sens du tri"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs">
                <div className="text-slate-600">
                  <strong>{filteredAndSortedEntries.length}</strong> recommandation(s) affichée(s)
                  {checkedRecoIds.length > 0 && (
                    <span className="ml-2 rounded bg-blue-50 px-2 py-0.5 font-medium text-blue-800">
                      {checkedRecoIds.length} cochée(s) dans l&apos;arbre
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {onBatchUpdateStatus && !isLocked && (
                    <div className="flex items-center gap-1">
                      <span className="text-[11px] text-slate-500">Lot ({targetActionIds.length}) :</span>
                      {(['En attente', 'Reporté', 'Réalisé'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => {
                            onBatchUpdateStatus(targetActionIds, st);
                            setLocalBanner(
                              `${targetActionIds.length} reco(s) passée(s) à « ${st} ».`
                            );
                          }}
                          className="rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-800 cursor-pointer"
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  )}
                  {onSortRecos && (
                    <button
                      type="button"
                      onClick={() => {
                        onSortRecos(sortField, sortDir, scopeNodeId);
                        setLocalBanner(
                          `Arborescence triée par ${RECO_SORT_FIELD_LABELS[sortField]} (${sortDir}).`
                        );
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-blue-700 bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
                    >
                      <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Appliquer le tri dans l&apos;arborescence</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-300/90 bg-white">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="wf-table-head-row divide-x text-[12px] font-semibold">
                    <th className="px-3 py-2 font-mono">N°</th>
                    <th className="px-3 py-2">Réf.</th>
                    <th className="px-3 py-2">Intitulé</th>
                    <th className="px-3 py-2">Direction</th>
                    <th className="px-3 py-2">Responsable</th>
                    <th className="px-3 py-2">Échéance</th>
                    <th className="px-3 py-2">Criticité</th>
                    <th className="px-3 py-2">Statut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredAndSortedEntries.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-6 text-center text-slate-500">
                        Aucune recommandation ne correspond aux filtres.
                      </td>
                    </tr>
                  ) : (
                    filteredAndSortedEntries.map(({ node: itemNode, record: r }) => (
                      <tr
                        key={itemNode.id}
                        onClick={() => {
                          onSelectRecoNode?.(itemNode.id);
                          setViewMode('accordeon');
                        }}
                        className={`divide-x divide-slate-200 hover:bg-[#EAF4FF] cursor-pointer ${
                          itemNode.id === node.id ? 'bg-[#EAF4FF]' : 'bg-white'
                        }`}
                      >
                        <td className="px-3 py-2 font-mono text-slate-500">{r.no}</td>
                        <td className="px-3 py-2 font-mono font-semibold text-slate-900 whitespace-nowrap">
                          {r.refRecos}
                        </td>
                        <td className="px-3 py-2 text-slate-800">{r.intituleRecos}</td>
                        <td className="px-3 py-2 text-slate-700 whitespace-nowrap">{r.direction}</td>
                        <td className="px-3 py-2 text-slate-700 whitespace-nowrap">{r.responsable}</td>
                        <td className="px-3 py-2 font-mono whitespace-nowrap">
                          {r.reportDelai && r.reportDelai !== 'Néant' ? r.reportDelai : r.delai}
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">{r.evaluationRisque}</td>
                        <td className="px-3 py-2 whitespace-nowrap">{r.statut}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : viewMode === 'cloture' ? (
          /* VUE 12 & 13 : CLÔTURE / ARCHIVAGE PROBANT & PREUVES EN COLLECTION */
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!onCloseAndLockReco) return;
              const res = onCloseAndLockReco(node.id, {
                pin: closurePin.trim() || undefined,
                closingNote: closureNote.trim() || undefined,
                bypassProofCheck: closureBypassProof,
              });
              if (!res.closed) {
                setClosureError(
                  res.error || 'Impossible de clôturer cette recommandation.'
                );
                return;
              }
              setClosureError(null);
              setClosurePin('');
              setLocalBanner(
                `Recommandation ${record.refRecos} clôturée en « Réalisé »${
                  closurePin.trim() ? ' et verrouillée par code PIN' : ''
                }.`
              );
              setViewMode('accordeon');
            }}
            className="rounded-xl border border-emerald-200 bg-white p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Clôture probante &amp; Archivage — {record.refRecos}
                </h3>
                <p className="text-xs text-slate-500">
                  Vérifie la présence de pièces probantes dans la collection enfant avant validation définitive et verrouillage optionnel par PIN.
                </p>
              </div>
              <span
                className={`rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold ${
                  proofCount > 0
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-amber-300 bg-amber-50 text-amber-800'
                }`}
              >
                {proofCount} preuve(s) en collection
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onTriggerProofUpload && (
                <button
                  type="button"
                  onClick={() => onTriggerProofUpload(node.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-800 hover:bg-blue-100 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Déposer une preuve dans Collection - {record.refRecos}</span>
                </button>
              )}
              {onOpenProofCrossRef && (
                <button
                  type="button"
                  onClick={() => onOpenProofCrossRef(node.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Link2 className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
                  <span>Lier un doc Workflow (Cross-réf.)</span>
                </button>
              )}
            </div>

            {proofCount === 0 && (
              <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 space-y-2">
                <div className="font-semibold">
                  Aucune pièce justificative détectée dans Collection - {record.refRecos}.
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={closureBypassProof}
                    onChange={(e) => setClosureBypassProof(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-amber-400"
                  />
                  <span>
                    Forcer la clôture sans pièce déposée (sur appréciation du responsable d&apos;audit)
                  </span>
                </label>
              </div>
            )}

            {closureError && (
              <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                {closureError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="font-medium text-slate-700">
                  Code PIN de verrouillage 4 chiffres (optionnel)
                </span>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={closurePin}
                  onChange={(e) => setClosurePin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="Laisser vide pour ne pas verrouiller"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-900"
                />
              </label>

              <label className="block text-xs">
                <span className="font-medium text-slate-700">Visa de clôture / Commentaire</span>
                <input
                  type="text"
                  value={closureNote}
                  onChange={(e) => setClosureNote(e.target.value)}
                  placeholder="Ex. Pièce vérifiée en séance du..."
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
                />
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setViewMode('accordeon')}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={isLocked || !onCloseAndLockReco}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-40 cursor-pointer"
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clôturer en « Réalisé »</span>
              </button>
            </div>
          </form>
        ) : (
          /* VUE TABLE DES RECOMMANDATIONS ÉCHUES PAR RAPPORT À LA DATE DU JOUR */
          <div className="space-y-3">
            {/* Barre unifiée : Date de référence + Indicateurs clés + Actions + Filtres */}
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                    <CalendarRange className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                    <span>Au</span>
                    <input
                      type="date"
                      value={cutoffDateIso}
                      onChange={(e) => setCutoffDateIso(e.target.value || getTodayIsoLocal())}
                      aria-label="Date de référence"
                      className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 font-mono text-xs text-slate-900 focus:border-rose-600 focus:bg-white focus:outline-none"
                    />
                  </label>

                  {cutoffDateIso !== getTodayIsoLocal() && (
                    <button
                      type="button"
                      onClick={() => setCutoffDateIso(getTodayIsoLocal())}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      <span>Aujourd&apos;hui</span>
                    </button>
                  )}

                  {/* Indicateurs synthétiques compacts en ligne */}
                  <div className="flex flex-wrap items-center gap-2 border-l border-slate-200 pl-3 text-xs">
                    <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 px-2 py-0.5 font-medium text-rose-800 border border-rose-200/80">
                      <span className="font-mono font-bold tabular-nums">{overdueStats.total}</span>
                      <span>échues</span>
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md bg-red-50 px-2 py-0.5 font-medium text-red-800 border border-red-200/80">
                      <span className="font-mono font-bold tabular-nums">{overdueStats.critical}</span>
                      <span>critiques</span>
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 font-medium text-amber-800 border border-amber-200/80">
                      <span className="font-mono font-bold tabular-nums">{overdueStats.withReport}</span>
                      <span>reports dépassés</span>
                    </span>
                    <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-slate-500 font-mono tabular-nums pl-1">
                      Moy. {overdueStats.avgDays}j · Max {overdueStats.maxDays}j
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRelanceResult(null);
                      setShowRelanceCustomOptions(false);
                      setShowRelanceModal(true);
                    }}
                    disabled={filteredOverdueRows.length === 0}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                  >
                    <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Relancer par email</span>
                    <span className="rounded bg-white/20 px-1.5 py-0.5 font-mono text-[10px] tabular-nums">
                      {selectedOverdueKeys.size > 0
                        ? `${targetedOverdueRows.length} sélect.`
                        : filteredOverdueRows.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyOverdueTable}
                    disabled={filteredOverdueRows.length === 0}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                  >
                    {copiedOverdue ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                        <span>Copiée</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                        <span>Copier</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleExportOverdueExcel()}
                    disabled={filteredOverdueRows.length === 0 || isExportingOverdue}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isExportingOverdue ? 'Export...' : 'Excel'}</span>
                  </button>
                </div>
              </div>

              {/* Barre compacte de recherche, filtres et tri */}
              <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5">
                <div className="relative min-w-[180px] flex-1">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={overdueSearch}
                    onChange={(e) => setOverdueSearch(e.target.value)}
                    placeholder="Rechercher réf., intitulé, direction, responsable..."
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-7 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-rose-600 focus:bg-white focus:outline-none"
                  />
                  {overdueSearch && (
                    <button
                      type="button"
                      onClick={() => setOverdueSearch('')}
                      aria-label="Effacer la recherche"
                      className="absolute top-1/2 right-2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <select
                  value={overdueYearFilter}
                  onChange={(e) =>
                    setOverdueYearFilter(e.target.value as 'all' | '2025' | '2024')
                  }
                  aria-label="Filtrer par exercice"
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs text-slate-800"
                >
                  <option value="all">Exercice : Tous</option>
                  <option value="2025">2025</option>
                  <option value="2024">2024</option>
                </select>

                <select
                  value={overdueRiskFilter}
                  onChange={(e) =>
                    setOverdueRiskFilter(
                      e.target.value as 'all' | 'Critique' | 'Majeur' | 'Modéré' | 'Mineur'
                    )
                  }
                  aria-label="Filtrer par criticité"
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs text-slate-800"
                >
                  <option value="all">Criticité : Toutes</option>
                  <option value="Critique">Critique</option>
                  <option value="Majeur">Majeur</option>
                  <option value="Modéré">Modéré</option>
                  <option value="Mineur">Mineur</option>
                </select>

                <select
                  value={overdueStatusFilter}
                  onChange={(e) =>
                    setOverdueStatusFilter(
                      e.target.value as 'all-open' | 'Non réalisé' | 'Reporté' | 'En attente'
                    )
                  }
                  aria-label="Filtrer par statut"
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs text-slate-800"
                >
                  <option value="all-open">Statut : Ouverts</option>
                  <option value="Non réalisé">Non réalisé</option>
                  <option value="Reporté">Reporté</option>
                  <option value="En attente">En attente</option>
                </select>

                <select
                  value={overdueSortBy}
                  onChange={(e) =>
                    setOverdueSortBy(
                      e.target.value as 'days-desc' | 'days-asc' | 'risk' | 'ref'
                    )
                  }
                  aria-label="Trier les recommandations échues"
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs text-slate-800"
                >
                  <option value="days-desc">Tri : Retard ↓</option>
                  <option value="days-asc">Tri : Retard ↑</option>
                  <option value="risk">Tri : Criticité</option>
                  <option value="ref">Tri : Référence</option>
                </select>

                {selectedOverdueKeys.size > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedOverdueKeys(new Set())}
                    className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-medium text-blue-800 hover:bg-blue-100 cursor-pointer"
                  >
                    <span>{selectedOverdueKeys.size} sélect.</span>
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            {/* Table épurée et lisible des recos échues (7 colonnes structurées sans surcharge) */}
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 z-10">
                  <tr className="wf-table-head-row text-[11.5px] font-semibold">
                    <th className="w-9 px-2.5 py-2.5 text-center whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={allVisibleOverdueSelected}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedOverdueKeys(
                              new Set(filteredOverdueRows.map((it) => getOverdueKey(it)))
                            );
                          } else {
                            setSelectedOverdueKeys(new Set());
                          }
                        }}
                        aria-label="Sélectionner toutes les recos échues"
                        className="h-3.5 w-3.5 rounded border-slate-300 cursor-pointer"
                      />
                    </th>
                    <th className="px-3 py-2.5 whitespace-nowrap">Réf. &amp; Mission</th>
                    <th className="px-3 py-2.5 min-w-[200px]">Recommandation</th>
                    <th className="px-3 py-2.5 min-w-[140px]">Direction &amp; Porteur</th>
                    <th className="px-3 py-2.5 whitespace-nowrap">Échéance</th>
                    <th className="px-3 py-2.5 text-right whitespace-nowrap">Retard</th>
                    <th className="px-3 py-2.5 whitespace-nowrap">Criticité &amp; Statut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 bg-white">
                  {filteredOverdueRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-10 text-center text-xs text-slate-500"
                      >
                        Aucune recommandation échue par rapport au{' '}
                        {formatFrDate(referenceDate)} pour les filtres sélectionnés.
                      </td>
                    </tr>
                  ) : (
                    filteredOverdueRows.map((item) => {
                      const r = item.record;
                      const rowKey = getOverdueKey(item);
                      const isRowChecked = selectedOverdueKeys.has(rowKey);
                      const isCurrent =
                        r.refRecos === record.refRecos && r.no === record.no;
                      const riskBadgeClass =
                        r.evaluationRisque === 'Critique'
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : r.evaluationRisque === 'Majeur'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : r.evaluationRisque === 'Modéré'
                          ? 'bg-sky-50 text-sky-800 border-sky-200'
                          : 'bg-slate-100 text-slate-700 border-slate-200';
                      const statutBadgeClass =
                        r.statut === 'Non réalisé'
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : r.statut === 'Reporté'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-sky-50 text-sky-700 border-sky-200';
                      const delayPillClass =
                        item.daysOverdue >= 365
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : item.daysOverdue >= 90
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200';

                      return (
                        <tr
                          key={rowKey}
                          onClick={() => {
                            if (item.nodeId && onSelectRecoNode) {
                              onSelectRecoNode(item.nodeId);
                              setViewMode('accordeon');
                            }
                          }}
                          title="Cliquer pour ouvrir cette recommandation dans la vue accordéon"
                          className={`transition-colors hover:bg-blue-50/70 ${
                            item.nodeId && onSelectRecoNode ? 'cursor-pointer' : ''
                          } ${
                            isRowChecked || isCurrent
                              ? 'bg-blue-50/80'
                              : 'even:bg-slate-50/40'
                          }`}
                        >
                          <td
                            onClick={(e) => e.stopPropagation()}
                            className="px-2.5 py-2.5 text-center align-top whitespace-nowrap"
                          >
                            <input
                              type="checkbox"
                              checked={isRowChecked}
                              onChange={(e) => {
                                setSelectedOverdueKeys((prev) => {
                                  const next = new Set(prev);
                                  if (e.target.checked) next.add(rowKey);
                                  else next.delete(rowKey);
                                  return next;
                                });
                              }}
                              aria-label={`Sélectionner ${r.refRecos}`}
                              className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 cursor-pointer"
                            />
                          </td>
                          <td className="px-3 py-2.5 align-top">
                            <div className="flex items-center gap-1.5 whitespace-nowrap">
                              <span className="font-mono font-semibold text-slate-900">
                                {r.refRecos}
                              </span>
                              <span className="font-mono text-[10px] text-slate-400">
                                #{r.no}
                              </span>
                            </div>
                            <div
                              title={r.mission}
                              className="mt-0.5 max-w-[190px] truncate text-[11px] text-slate-500"
                            >
                              {r.mission}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 align-top leading-snug">
                            <div
                              title={r.intituleRecos}
                              className="font-medium text-slate-900 line-clamp-2"
                            >
                              {r.intituleRecos}
                            </div>
                            {r.intitule && r.intitule !== r.intituleRecos && (
                              <div
                                title={r.intitule}
                                className="mt-0.5 text-[11px] text-slate-500 line-clamp-1"
                              >
                                {r.intitule}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 align-top">
                            <div
                              title={r.direction}
                              className="max-w-[165px] truncate font-medium text-slate-800"
                            >
                              {r.direction}
                            </div>
                            <div
                              title={r.responsable}
                              className="mt-0.5 max-w-[165px] truncate text-[11px] text-slate-500"
                            >
                              {r.responsable}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 align-top whitespace-nowrap">
                            <div className="flex items-center gap-1 font-mono font-semibold text-slate-900 tabular-nums">
                              <span>{item.effectiveDeadlineStr}</span>
                              {item.isReportedDeadline && (
                                <span className="rounded bg-amber-100 px-1 py-0.5 font-sans text-[9px] font-semibold text-amber-800">
                                  rep.
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 font-mono text-[10.5px] text-slate-400 tabular-nums">
                              Init : {r.delai}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-right align-top whitespace-nowrap">
                            <span
                              className={`inline-block rounded-md border px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums ${delayPillClass}`}
                            >
                              +{item.daysOverdue} j
                            </span>
                          </td>
                          <td className="px-3 py-2.5 align-top whitespace-nowrap">
                            <div className="flex flex-wrap items-center gap-1">
                              <span
                                className={`inline-block rounded border px-1.5 py-0.5 text-[10.5px] font-semibold ${riskBadgeClass}`}
                              >
                                {r.evaluationRisque}
                              </span>
                              <span
                                className={`inline-block rounded border px-1.5 py-0.5 text-[10.5px] font-medium ${statutBadgeClass}`}
                              >
                                {r.statut}
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Fenêtre modale épurée de relance par email */}
            {showRelanceModal && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Relancer par email"
                onClick={() => setShowRelanceModal(false)}
                className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[1px]"
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
                >
                  {/* En-tête sobre */}
                  <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Mail className="h-4 w-4 text-rose-700" aria-hidden="true" />
                        <h3 className="text-sm font-semibold text-slate-900">
                          Relancer par email
                        </h3>
                        <span className="rounded-md bg-rose-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-rose-800 border border-rose-200 tabular-nums">
                          {targetedOverdueRows.length} reco(s)
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        Expéditeur : ohada.finance@gmail.com ·{' '}
                        {
                          new Set(
                            targetedOverdueRows
                              .map((x) => (x.record.emailAudite || '').toLowerCase())
                              .filter(Boolean)
                          ).size
                        }{' '}
                        destinataire(s)
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowRelanceModal(false)}
                      aria-label="Fermer la fenêtre de relance"
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  {/* Corps épuré */}
                  <div className="flex-1 space-y-3.5 overflow-y-auto px-5 py-4 text-xs">
                    {/* Option de regroupement */}
                    <label className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 cursor-pointer">
                      <span className="flex items-center gap-2 font-medium text-slate-800">
                        <input
                          type="checkbox"
                          checked={relanceGroupByRecipient}
                          onChange={(e) => setRelanceGroupByRecipient(e.target.checked)}
                          className="h-3.5 w-3.5 rounded border-slate-300 text-rose-700"
                        />
                        <span>Grouper les recommandations par destinataire</span>
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {relanceGroupByRecipient ? '1 email / audité' : '1 email / reco'}
                      </span>
                    </label>

                    {/* Aperçu synthétique du mail */}
                    {relancePreviewSample && (
                      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                          <span className="font-semibold uppercase tracking-wide">
                            Aperçu du message (1er destinataire)
                          </span>
                          <span className="font-mono">
                            {relancePreviewSample.rows.length} reco(s)
                          </span>
                        </div>

                        <div className="space-y-1 text-[11.5px] text-slate-700">
                          <div>
                            <span className="text-slate-500">À :</span>{' '}
                            <strong className="font-medium text-slate-900">
                              {relancePreviewSample.to || '—'}
                            </strong>{' '}
                            <span className="text-slate-500">
                              ({relancePreviewSample.responsable})
                            </span>
                          </div>
                          {relancePreviewSample.cc && (
                            <div>
                              <span className="text-slate-500">Cc :</span>{' '}
                              <span>{relancePreviewSample.cc}</span>
                            </div>
                          )}
                          <div className="text-slate-900">
                            <span className="text-slate-500">Objet :</span>{' '}
                            <span className="font-medium">{relancePreviewSample.subject}</span>
                          </div>
                        </div>

                        <div className="rounded-lg border border-slate-200 bg-white p-3 text-[11.5px] text-slate-700 space-y-2 leading-relaxed">
                          <p>
                            Bonjour <strong>{relancePreviewSample.responsable}</strong>,
                          </p>
                          <p>{relancePreviewSample.intro}</p>
                          <div className="rounded-md bg-rose-50 px-2.5 py-1.5 font-mono text-[11px] text-rose-900">
                            {Array.from(
                              new Set(
                                relancePreviewSample.rows.map((x) => x.record.refRecos)
                              )
                            ).join(' · ')}
                          </div>
                          <p>{relanceClosingTemplate}</p>
                        </div>
                      </div>
                    )}

                    {/* Personnalisation optionnelle repliée par défaut */}
                    <div className="rounded-xl border border-slate-200 bg-white">
                      <button
                        type="button"
                        aria-expanded={showRelanceCustomOptions}
                        onClick={() => setShowRelanceCustomOptions((v) => !v)}
                        className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <span>Personnaliser l&apos;objet ou le texte (optionnel)</span>
                        <ChevronDown
                          className={`h-4 w-4 text-slate-400 transition-transform ${
                            showRelanceCustomOptions ? 'rotate-180' : ''
                          }`}
                          aria-hidden="true"
                        />
                      </button>

                      {showRelanceCustomOptions && (
                        <div className="space-y-2.5 border-t border-slate-200 p-3.5">
                          <label className="block">
                            <span className="text-[11px] font-medium text-slate-600">
                              Objet personnalisé
                            </span>
                            <input
                              type="text"
                              value={relanceSubjectTemplate}
                              onChange={(e) => setRelanceSubjectTemplate(e.target.value)}
                              placeholder="Laisser vide pour l'objet standard dynamique"
                              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-rose-600"
                            />
                          </label>

                          <label className="block">
                            <span className="text-[11px] font-medium text-slate-600">
                              Introduction personnalisée
                            </span>
                            <textarea
                              rows={2}
                              value={relanceIntroTemplate}
                              onChange={(e) => setRelanceIntroTemplate(e.target.value)}
                              placeholder="Laisser vide pour l'introduction standard"
                              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-rose-600"
                            />
                          </label>

                          <label className="block">
                            <span className="text-[11px] font-medium text-slate-600">
                              Formule de clôture
                            </span>
                            <textarea
                              rows={2}
                              value={relanceClosingTemplate}
                              onChange={(e) => setRelanceClosingTemplate(e.target.value)}
                              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-rose-600"
                            />
                          </label>
                        </div>
                      )}
                    </div>

                    {relanceResult && (
                      <div
                        className={`rounded-lg border px-3 py-2.5 text-xs ${
                          relanceResult.ok
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                            : 'border-rose-200 bg-rose-50 text-rose-900'
                        }`}
                      >
                        <div className="font-semibold">{relanceResult.message}</div>
                        {relanceResult.details && relanceResult.details.length > 0 && (
                          <ul className="mt-1.5 space-y-0.5 text-[11px]">
                            {relanceResult.details.slice(0, 6).map((d, idx) => (
                              <li key={idx}>
                                • <strong>{d.recipientEmail || 'Sans email'}</strong> ({d.refSummary}) :{' '}
                                {d.status} — {d.reason}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Pied de fenêtre épuré */}
                  <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/80 px-5 py-3">
                    <span className="text-[11px] text-slate-500">
                      Workflow n8n · Gmail OAuth2
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isSendingRelance}
                        onClick={() => void handleDispatchRelanceN8n(true)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                      >
                        {isSendingRelance ? 'Traitement...' : 'Simuler'}
                      </button>
                      <button
                        type="button"
                        disabled={isSendingRelance}
                        onClick={() => void handleDispatchRelanceN8n(false)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-rose-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-40 cursor-pointer"
                      >
                        <Send className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {isSendingRelance ? 'Envoi...' : 'Envoyer les relances'}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
