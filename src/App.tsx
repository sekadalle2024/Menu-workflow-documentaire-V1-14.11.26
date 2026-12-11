import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, Share2, X } from 'lucide-react';
import { AuditPlanExecutionView } from './components/AuditPlanExecutionView';
import {
  AuditPlanPanelMode,
  AuditPlanWorkflowPanel,
} from './components/AuditPlanWorkflowPanel';
import { DeployScriptView } from './components/DeployScriptView';
import { DossierTreeAccordion } from './components/DossierTreeAccordion';
import { EauditChatWorkspace } from './components/EauditChatWorkspace';
import { ExportEtatsPanel } from './components/ExportEtatsPanel';
import { LeftWorkflowSidebar } from './components/LeftWorkflowSidebar';
import { PostgresDriveSchemaView } from './components/PostgresDriveSchemaView';
import { RightSlidingMenu } from './components/RightSlidingMenu';
import { ServiceAuditShareModal } from './components/ServiceAuditShareModal';
import { ShareCollabModal } from './components/ShareCollabModal';
import { SharedGuestWorkspace } from './components/SharedGuestWorkspace';
import {
  extractRecoAnalyticsRows,
  SuiviRecosAnalyticsDashboard,
} from './components/SuiviRecosAnalyticsDashboard';
import { TopBar } from './components/TopBar';
import {
  NavDestinationId,
  NavigationProvider,
  ThematicNavMenu,
} from './components/ThematicNavMenu';
import { ProductDemoTourOverlay } from './components/ProductDemoTourOverlay';
import { RecosDashboard } from './features/recos';
import {
  INITIAL_AUDIT_MESSAGES,
  SAMPLE_AUDIT_TEMPLATES,
  STRUCTURE_DOSSIER,
} from './data/dossierStructure';
import {
  INITIAL_CLIENT_SESSION,
  WORKFLOW_SIDEBAR_ITEMS,
  createFullNatureWorkflowNode,
  createInitialWorkflowTrees,
} from './data/workflowCatalog';
import {
  buildInitialSuiviRecosWordBodies,
  updateRecoMetaInTree,
} from './data/suiviRecosSimulation';
import {
  addBlankRiskInTree,
  deleteRiskInTree,
  duplicateRiskInTree,
  sortRisksInTrees,
  transferRiskInTree,
  updateRiskMetaInTree,
} from './data/riskManagementData';
import {
  FeuilleCouvertureDocument,
  generateCollectionDataJson,
  generateRandomFeuilleCouvertureJson,
  IntegratedCollectionDocument,
} from './data/feuilleCouvertureTemplates';
import {
  AccordionMode,
  ActiveWorkspaceTab,
  AuditChatMessage,
  ChatContextItemKind,
  ChatIntegratedItem,
  ClassifiedTableItem,
  DossierTreeNode,
} from './types/dossier';
import {
  AuditPlanCustomRubrique,
  AuditPlanMissionMeta,
  AuditPlanSortDirection,
  AuditPlanSortField,
  ClientSessionConfig,
  MissionTodoTask,
  RecoCustomRubrique,
  RecoSortDirection,
  RecoSortField,
  RecoSourceMetadata,
  RiskCustomRubrique,
  RiskManagementMetadata,
  RiskSortDirection,
  RiskSortField,
  WorkflowNatureId,
  WorkflowNodeStatus,
  WorkflowTreeNode,
  WorkflowViewMode,
} from './types/workflow';
import {
  addPlanStepInTree,
  createPlanMissionInTree,
  CreatePlanMissionInput,
  deletePlanStepInTree,
  duplicatePlanMissionInTree,
  importPlanMissionsBatchInTree,
  initializeAuditPlanExerciceInTree,
  reallocateMissionTeamInTree,
  reorderPlanStepInTree,
  rescheduleMissionCascadeInTree,
  sortPlanMissionsInTrees,
  updatePlanStepInTree,
} from './utils/auditPlanOps';
import {
  addBlankRecoInTree,
  batchUpdateRecosStatusInTree,
  closeAndLockRecoInTree,
  deleteRecosInTree,
  duplicateRecoInTree,
  findOrCreateRecoCollectionInTree,
  importRecosBatchInTree,
  recordRecoDelayReportInTree,
  sortRecosInTrees,
  transferOrReassignRecosInTree,
} from './utils/suiviRecosOps';
import {
  addTodoTaskOnNode,
  clockInTodoTaskOnNode,
  clockOutTodoTaskOnNode,
  deleteTodoTaskOnNode,
  NewTodoTaskInput,
  updateTodoTaskOnNode,
} from './utils/auditTodoOps';
import {
  collectAllExpandableIds,
  collectAllNodeIds,
  collectSubtreeDossierExpandableIds,
  findSiblingIds,
  getInitialExpandedIds,
  scanDomForAuditTables,
  toggleNodeChecked,
} from './utils/dossierClassifier';
import {
  addChildNodeToTarget,
  addCrossReferenceToNode,
  addExistingNodesToCollection,
  addReviewNoteToNode,
  addWorkflowToExercice,
  appendAuditTrailToNodes,
  applySignatureToNodes,
  assignNodesInTree,
  collectAllExpandableWorkflowIds,
  collectAllWorkflowNodeIds,
  collectDocumentsInNode,
  collectSubtreeExpandableIds,
  createBlankWorkflowNode,
  deleteNodesInTree,
  deleteReviewNoteInTree,
  duplicateNodesInTree,
  filterTopLevelSelectedIds,
  findNodeById,
  findNodeIdsByNatureId,
  findNodePath,
  generateRandomAuditDocumentName,
  hasLockedNodeInIds,
  insertNodesAtTarget,
  isNodeLockedOrWithinLockedAncestor,
  isWorkflowRootId,
  lockNodesInTree,
  mergeCollectionsInTree,
  moveNodesByDirection,
  moveNodesToTarget,
  NodeMoveDirection,
  pasteNodesToTarget,
  removeCrossReferenceFromNode,
  renameNodeInTree,
  resolveContainerTargetId,
  resolveRootIdForTarget,
  restoreNodeVersionSnapshot,
  ROOT_SERVICE_AUDIT_ID,
  ROOT_TEAM_WORKFLOW_ID,
  saveNodeVersionSnapshot,
  setNodesStatusInTree,
  sortExercicesChronologically,
  toggleManagerReviewInTree,
  toggleReviewNoteStatusInTree,
  toggleWorkflowNodeCheck,
  transferNodesToTarget,
  unlockNodeInTree,
  WORKFLOW_STATUS_LABELS,
} from './utils/workflowTreeOps';
import {
  buildArchiveZipBlob,
  parseImportedDirectory,
  parseImportedFiles,
} from './utils/workflowArchive';
import {
  injectMissionsIntoPlanNode,
  updatePlanMissionMetaInTree,
  updatePlanStepDatesInTree,
} from './data/auditPlanWorkflowData';
import {
  ExportActivityType,
  ExportFormatKind,
} from './utils/etatExportEngine';
import {
  buildFormatageDataForNode,
  ParsedBaseTable,
  resolveMissionStepClassification,
} from './data/missionStepsFormatData';
import type { MissionStepDocumentData } from './types/missionStepDocument';
import {
  appendMessageToSqliteChat,
  getStepDocumentFromSqlite,
  getStepTablesFromSqlite,
  hydrateClientSqliteFromServer,
  loadEAuditSqliteDb,
  syncServiceAuditDocsToClientSqlite,
  tablesToMarkdown,
  updateStepDocumentInSqlite,
  updateStepTablesInSqlite,
} from './utils/eAuditSqliteStore';
import {
  SharedPhasesConfig,
  SharedRecoRowSnapshot,
  SharedWorkspaceRoom,
} from './types/share';
import {
  createOrSyncShareRoom,
  deterministicTokenForTarget,
  fetchOwnerShareRooms,
  fetchShareRoom,
  patchShareRoom,
  subscribeShareBroadcast,
} from './utils/shareSyncClient';
import {
  collectSubtreeNodeIds,
  EMPTY_SHARED_PHASES,
  filterMissionTreeForStepAndPhases,
  filterNodeByAllowedPhases,
  findMissionContainerForStep,
  getEnabledPhaseLabels,
  mergeAuthorizedPhaseChangesIntoTrees,
  subtreeContainsPhaseNodes,
} from './utils/sharePhaseTree';
import {
  applyWorkflowThemeToDocument,
  getWorkflowTheme,
  loadSavedWorkflowTheme,
  saveWorkflowTheme,
  WorkflowThemeId,
} from './utils/workflowTheme';
import {
  collectWordBodiesForSubtree as collectSarWordBodiesForSubtree,
  type ServiceAuditShareRecord,
} from './utils/serviceAuditWorkflowOps';

interface HistorySnapshot {
  trees: WorkflowTreeNode[];
  wordBodies: Record<string, string>;
  label: string;
}

function markNodesWithSqliteData(
  nodes: WorkflowTreeNode[],
  nodeIds: Set<string>
): WorkflowTreeNode[] {
  let changed = false;
  const next = nodes.map((n) => {
    let updated = n;
    if (nodeIds.has(n.id) && n.sqliteHasData !== true) {
      updated = { ...updated, sqliteHasData: true };
      changed = true;
    }
    if (updated.children && updated.children.length > 0) {
      const nextChildren = markNodesWithSqliteData(updated.children, nodeIds);
      if (nextChildren !== updated.children) {
        updated = { ...updated, children: nextChildren };
        changed = true;
      }
    }
    return updated;
  });
  return changed ? next : nodes;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveWorkspaceTab>(() =>
    typeof window !== 'undefined' && window.location.hash === '#recos'
      ? 'recos'
      : 'workspace'
  );
  const [isRightMenuOpen, setIsRightMenuOpen] = useState(
    () => !(typeof window !== 'undefined' && window.location.hash === '#recos')
  );
  const [workflowViewMode, setWorkflowViewMode] = useState<WorkflowViewMode>(() => {
    if (typeof window === 'undefined') return 'standard';
    try {
      const saved = window.localStorage.getItem('eaudit_workflow_view_mode_v1');
      if (saved === 'standard' || saved === 'fullscreen' || saved === 'transposable') {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return 'standard';
  });
  const [openApiPanelNonce, setOpenApiPanelNonce] = useState(0);
  const [isDomDrawerOpen, setIsDomDrawerOpen] = useState(false);
  const [fullPagePlanState, setFullPagePlanState] = useState<{
    mode: AuditPlanPanelMode;
    scopeNodeId?: string;
    missionId?: string;
    stepId?: string;
    banner?: string | null;
    nonce: number;
  }>({
    mode: 'dashboard',
    nonce: 0,
  });
  const [fullPageExportEtatState, setFullPageExportEtatState] = useState<{
    activity: ExportActivityType;
    mode: ExportFormatKind;
    scopeNodeId?: string;
    nonce: number;
  }>({
    activity: 'suivi-recos',
    mode: 'table',
    nonce: 0,
  });
  const [chatEngineSyncState, setChatEngineSyncState] = useState<{
    mode: 'standard-n8n' | 'multi-workflow';
    nonce: number;
  }>({ mode: 'standard-n8n', nonce: 0 });
  const [planStatsOpenNonce, setPlanStatsOpenNonce] = useState(0);
  const [recosStatsOpenNonce, setRecosStatsOpenNonce] = useState(0);
  const [navContextHint, setNavContextHint] = useState<NavDestinationId | null>(null);
  const [navSequence, setNavSequence] = useState(0);

  const handleFullPagePlanModeChange = useCallback((nextMode: AuditPlanPanelMode) => {
    setFullPagePlanState((prev) =>
      prev.mode === nextMode ? prev : { ...prev, mode: nextMode }
    );
    if (nextMode === 'dashboard') {
      setActiveTab((curr) =>
        curr === 'audit-plan-dashboard' ? curr : 'audit-plan-dashboard'
      );
    } else if (nextMode === 'gantt-annuel' || nextMode === 'gantt-mission') {
      setActiveTab((curr) =>
        curr === 'audit-plan-gantt' ? curr : 'audit-plan-gantt'
      );
    } else if (
      nextMode === 'integrer' ||
      nextMode === 'planification' ||
      nextMode === 'filter-sort'
    ) {
      setActiveTab((curr) =>
        curr === 'audit-plan-avancement' ? curr : 'audit-plan-avancement'
      );
    }
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      if (window.location.hash === '#recos') {
        setActiveTab('recos');
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // État du chat E-audit & classification DOM du dossier de mission
  const [messages, setMessages] = useState<AuditChatMessage[]>([]);
  const [attachedChatItems, setAttachedChatItems] = useState<ChatIntegratedItem[]>([]);
  const [missionExpandedIds, setMissionExpandedIds] = useState<Set<string>>(() =>
    getInitialExpandedIds(STRUCTURE_DOSSIER)
  );
  const [accordionMode, setAccordionMode] = useState<AccordionMode>('multi');
  const [classifiedByRubrique, setClassifiedByRubrique] = useState<
    Map<string, ClassifiedTableItem[]>
  >(() => new Map());
  const [activeTableId, setActiveTableId] = useState<string | null>(null);
  const [missionCheckedIds, setMissionCheckedIds] = useState<Set<string>>(() => new Set());

  // État des 10 Workflows (Workflow + Team Workflow) du Menu Coulissant
  const [workflowTrees, setWorkflowTrees] = useState<WorkflowTreeNode[]>(() =>
    createInitialWorkflowTrees()
  );
  const [wfExpandedIds, setWfExpandedIds] = useState<Set<string>>(
    () =>
      new Set([
        'root-workflow',
        'root-team-workflow',
        'root-service-audit-risques',
        'sar-ex-2025',
        'sar-ex-2026',
        'user-ex-2025',
        'user-2025-suivi-recos',
        'user-ex-2026',
        'user-2026-ex-audit',
        'user-2026-ex-audit-tresorerie',
        'user-2026-ex-audit-tres-prep',
        'user-2026-ex-audit-tres-real',
        'user-2026-ex-audit-tres-conc',
        'user-2026-plan-audit',
        'user-2026-risk-management',
        'user-2026-rm-carto',
        'team-ex-2026',
        'team-2026-ex-audit',
        'team-2026-ex-audit-tresorerie',
      ])
  );
  const [wfCheckedIds, setWfCheckedIds] = useState<Set<string>>(() => new Set());
  const [activatedSourceIds, setActivatedSourceIds] = useState<string[]>([]);
  const [moveSourceIds, setMoveSourceIds] = useState<string[]>([]);
  const [clipboardIds, setClipboardIds] = useState<string[]>([]);
  const [session, setSession] = useState<ClientSessionConfig>(INITIAL_CLIENT_SESSION);
  const [activeNatureId, setActiveNatureId] = useState<WorkflowNatureId | null>('ex-audit');
  const [activeSubMenuId, setActiveSubMenuId] = useState<string | null>(null);
  const [highlightedNodeId, setHighlightedNodeId] = useState<string | null>(null);
  const [wfStatusMessage, setWfStatusMessage] = useState<string | null>(null);
  const [openedWordDoc, setOpenedWordDoc] = useState<WorkflowTreeNode | null>(null);
  const [wordBodies, setWordBodies] = useState<Record<string, string>>(() =>
    buildInitialSuiviRecosWordBodies()
  );
  const [integratedDataDoc, setIntegratedDataDoc] = useState<{
    node: WorkflowTreeNode;
    data: FeuilleCouvertureDocument;
  } | null>(null);
  const [integratedCollectionDoc, setIntegratedCollectionDoc] = useState<{
    node: WorkflowTreeNode;
    data: IntegratedCollectionDocument;
  } | null>(null);
  const [undoStack, setUndoStack] = useState<HistorySnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<HistorySnapshot[]>([]);
  const [riskCustomRubriques, setRiskCustomRubriques] = useState<RiskCustomRubrique[]>([]);
  const [recoCustomRubriques, setRecoCustomRubriques] = useState<RecoCustomRubrique[]>([]);
  const [planCustomRubriques, setPlanCustomRubriques] = useState<AuditPlanCustomRubrique[]>([]);

  // Collaboration sans compte (Partage par URL)
  const [guestShareToken, setGuestShareToken] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('share');
  });
  const [shareModalRoom, setShareModalRoom] = useState<SharedWorkspaceRoom | null>(null);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [sqliteRefreshNonce, setSqliteRefreshNonce] = useState(0);
  const [workflowThemeId, setWorkflowThemeId] = useState<WorkflowThemeId>(() =>
    loadSavedWorkflowTheme()
  );
  const [sarKnownUsers, setSarKnownUsers] = useState<
    Array<{ email: string; signature: string; name: string }>
  >([]);
  const [sarIncomingShares, setSarIncomingShares] = useState<ServiceAuditShareRecord[]>([]);
  const [sarOutgoingShares, setSarOutgoingShares] = useState<ServiceAuditShareRecord[]>([]);
  const [sarDocsByNature, setSarDocsByNature] = useState<Record<string, number>>({});
  const [isSarShareModalOpen, setIsSarShareModalOpen] = useState(false);
  const [sarShareTargetNode, setSarShareTargetNode] = useState<WorkflowTreeNode | null>(null);
  const [isProductDemoOpen, setIsProductDemoOpen] = useState(false);

  useEffect(() => {
    applyWorkflowThemeToDocument(workflowThemeId);
  }, [workflowThemeId]);

  useEffect(() => {
    let cancelled = false;
    void hydrateClientSqliteFromServer(session).then((hydratedIds) => {
      if (cancelled || hydratedIds.length === 0) return;
      const idSet = new Set(hydratedIds);
      setWorkflowTrees((prev) => markNodesWithSqliteData(prev, idSet));
      setSqliteRefreshNonce((n) => n + 1);
    });
    return () => {
      cancelled = true;
    };
    // Hydrate persisted SQLite mission steps from aionui.db on startup
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const chatContainerRef = useRef<HTMLDivElement | null>(null);
  const highlightTimeoutRef = useRef<number | null>(null);
  const statusTimeoutRef = useRef<number | null>(null);
  const appliedShareTimestampsRef = useRef<Record<string, number>>({});

  const flashStatus = useCallback((msg: string) => {
    setWfStatusMessage(msg);
    if (statusTimeoutRef.current) window.clearTimeout(statusTimeoutRef.current);
    statusTimeoutRef.current = window.setTimeout(() => setWfStatusMessage(null), 3500);
  }, []);

  const handleSelectWorkflowTheme = useCallback(
    (nextThemeId: WorkflowThemeId) => {
      setWorkflowThemeId(nextThemeId);
      saveWorkflowTheme(nextThemeId);
      applyWorkflowThemeToDocument(nextThemeId);
      const def = getWorkflowTheme(nextThemeId);
      flashStatus(`Thème des workflows appliqué : ${def.label}`);
    },
    [flashStatus]
  );

  const handleChangeWorkflowViewMode = useCallback(
    (nextMode: WorkflowViewMode) => {
      setWorkflowViewMode(nextMode);
      try {
        window.localStorage.setItem('eaudit_workflow_view_mode_v1', nextMode);
      } catch {
        // ignore storage errors
      }
      if (typeof document !== 'undefined') {
        if (nextMode === 'fullscreen') {
          if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
            void document.documentElement.requestFullscreen().catch(() => {});
          }
        } else if (document.fullscreenElement && document.exitFullscreen) {
          void document.exitFullscreen().catch(() => {});
        }
      }
      const labels: Record<WorkflowViewMode, string> = {
        standard: 'View standard (étapes à gauche · workflows à droite)',
        fullscreen: 'View full screen (plein écran au-dessus du chat)',
        transposable: 'View transposable (fenêtre déplaçable à 80% du chat)',
      };
      flashStatus(`Mode view activé : ${labels[nextMode]}`);
    },
    [flashStatus]
  );

  const pushUndoSnapshot = useCallback(
    (label: string) => {
      setUndoStack((prev) => [
        ...prev.slice(-39),
        { trees: workflowTrees, wordBodies, label },
      ]);
      setRedoStack([]);
    },
    [workflowTrees, wordBodies]
  );

  // Persistance SQLite par utilisateur pour "Workflow service audit & risques"
  const sarHydratedEmailRef = useRef<string | null>(null);
  const sarLastSavedDigestRef = useRef<string>('');
  const sarSessionRef = useRef(session);
  sarSessionRef.current = session;

  const currentSarRoot = useMemo(
    () => workflowTrees.find((t) => t.id === ROOT_SERVICE_AUDIT_ID) || null,
    [workflowTrees]
  );

  const currentSarScopedWordBodies = useMemo(
    () =>
      currentSarRoot
        ? collectSarWordBodiesForSubtree(currentSarRoot, wordBodies)
        : {},
    [currentSarRoot, wordBodies]
  );

  const currentSarDigest = useMemo(
    () =>
      currentSarRoot
        ? JSON.stringify({
            tree: currentSarRoot,
            wordBodies: currentSarScopedWordBodies,
          })
        : '',
    [currentSarRoot, currentSarScopedWordBodies]
  );

  useEffect(() => {
    if (guestShareToken) return;
    const email = (session.email || 'ohada.finance@gmail.com').trim().toLowerCase();
    let cancelled = false;
    sarHydratedEmailRef.current = null;

    const params = new URLSearchParams({
      userEmail: email,
      userSignature: session.userSignature || 'OHA',
      clientName: session.client || 'Banque Atlantique UMOA',
    });

    void fetch(`/api/service-audit-workflow?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data || !data.tree) return;
        const serverRoot = data.tree as WorkflowTreeNode;
        const serverWordBodies = (data.wordBodies || {}) as Record<string, string>;
        const scopedWb = collectSarWordBodiesForSubtree(serverRoot, serverWordBodies);
        sarLastSavedDigestRef.current = JSON.stringify({
          tree: serverRoot,
          wordBodies: scopedWb,
        });
        sarHydratedEmailRef.current = email;

        setWorkflowTrees((prev) => {
          const exists = prev.some((t) => t.id === ROOT_SERVICE_AUDIT_ID);
          if (exists) {
            return prev.map((t) => (t.id === ROOT_SERVICE_AUDIT_ID ? serverRoot : t));
          }
          return [...prev, serverRoot];
        });
        if (Object.keys(scopedWb).length > 0) {
          setWordBodies((prev) => ({ ...prev, ...scopedWb }));
        }
        setSarKnownUsers(Array.isArray(data.knownUsers) ? data.knownUsers : []);
        setSarIncomingShares(
          Array.isArray(data.incomingShares) ? data.incomingShares : []
        );
        setSarOutgoingShares(
          Array.isArray(data.outgoingShares) ? data.outgoingShares : []
        );
        setSarDocsByNature(
          data.docsByNature && typeof data.docsByNature === 'object'
            ? data.docsByNature
            : {}
        );
        syncServiceAuditDocsToClientSqlite(
          serverRoot,
          scopedWb,
          sarSessionRef.current
        );
        setSqliteRefreshNonce((n) => n + 1);
      })
      .catch(() => {
        sarHydratedEmailRef.current = email;
      });

    return () => {
      cancelled = true;
    };
  }, [guestShareToken, session.email, session.userSignature, session.client]);

  useEffect(() => {
    if (guestShareToken || !currentSarRoot || !currentSarDigest) return;
    const email = (session.email || 'ohada.finance@gmail.com').trim().toLowerCase();
    if (sarHydratedEmailRef.current !== email) return;
    if (currentSarDigest === sarLastSavedDigestRef.current) return;

    const timer = window.setTimeout(() => {
      const digestAtSend = currentSarDigest;
      void fetch('/api/service-audit-workflow', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userEmail: email,
          userSignature: session.userSignature,
          clientName: session.client,
          tree: currentSarRoot,
          wordBodies: currentSarScopedWordBodies,
          action: 'sync_service_audit_workflow',
        }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          sarLastSavedDigestRef.current = digestAtSend;
          if (data) {
            if (Array.isArray(data.knownUsers)) setSarKnownUsers(data.knownUsers);
            if (Array.isArray(data.incomingShares)) {
              setSarIncomingShares(data.incomingShares);
            }
            if (Array.isArray(data.outgoingShares)) {
              setSarOutgoingShares(data.outgoingShares);
            }
            if (data.docsByNature && typeof data.docsByNature === 'object') {
              setSarDocsByNature(data.docsByNature);
            }
          }
          syncServiceAuditDocsToClientSqlite(
            currentSarRoot,
            currentSarScopedWordBodies,
            sarSessionRef.current
          );
          setSqliteRefreshNonce((n) => n + 1);
        })
        .catch(() => {});
    }, 350);

    return () => window.clearTimeout(timer);
  }, [
    guestShareToken,
    currentSarRoot,
    currentSarScopedWordBodies,
    currentSarDigest,
    session.email,
    session.userSignature,
    session.client,
  ]);

  const handleResetServiceAuditWorkflow = useCallback(async () => {
    const email = (session.email || 'ohada.finance@gmail.com').trim().toLowerCase();
    pushUndoSnapshot('Réinitialisation Workflow service audit & risques');
    try {
      const res = await fetch('/api/service-audit-workflow/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userEmail: email,
          userSignature: session.userSignature,
          clientName: session.client,
        }),
      });
      if (!res.ok) {
        flashStatus(
          'Erreur lors de la réinitialisation de Workflow service audit & risques.'
        );
        return;
      }
      const data = await res.json();
      const blankRoot = data.tree as WorkflowTreeNode;
      const oldIds = currentSarRoot
        ? collectSubtreeNodeIds(currentSarRoot)
        : new Set<string>();

      sarLastSavedDigestRef.current = JSON.stringify({
        tree: blankRoot,
        wordBodies: {},
      });
      sarHydratedEmailRef.current = email;

      setWorkflowTrees((prev) =>
        prev.map((t) => (t.id === ROOT_SERVICE_AUDIT_ID ? blankRoot : t))
      );
      if (oldIds.size > 0) {
        setWordBodies((prev) => {
          const next = { ...prev };
          oldIds.forEach((id) => {
            delete next[id];
          });
          return next;
        });
      }
      setSarDocsByNature(data.docsByNature || {});
      setWfExpandedIds((prev) => {
        const next = new Set(prev);
        next.add(ROOT_SERVICE_AUDIT_ID);
        blankRoot.children?.forEach((ex) => next.add(ex.id));
        return next;
      });
      syncServiceAuditDocsToClientSqlite(blankRoot, {}, session);
      setSqliteRefreshNonce((n) => n + 1);
      flashStatus(
        'Workflow service audit & risques réinitialisé : structure vierge (exercices, 7 dossiers × 3 collections, 0 document).'
      );
    } catch {
      flashStatus(
        'Impossible de contacter SQLite pour réinitialiser Workflow service audit & risques.'
      );
    }
  }, [currentSarRoot, pushUndoSnapshot, session, flashStatus]);

  const handleSarShareSuccess = useCallback(
    (result: {
      share: ServiceAuditShareRecord;
      recipientTree?: WorkflowTreeNode;
      recipientWordBodies?: Record<string, string>;
      collaboratorNodeId?: string;
    }) => {
      const currentEmail = (session.email || 'ohada.finance@gmail.com')
        .trim()
        .toLowerCase();
      setSarOutgoingShares((prev) => [
        result.share,
        ...prev.filter((s) => s.id !== result.share.id),
      ]);

      if (
        result.share.recipientEmail.toLowerCase() === currentEmail &&
        result.recipientTree
      ) {
        const nextRoot = result.recipientTree;
        const extraWb = result.recipientWordBodies || {};
        const mergedWb = {
          ...collectSarWordBodiesForSubtree(nextRoot, wordBodies),
          ...extraWb,
        };
        sarLastSavedDigestRef.current = JSON.stringify({
          tree: nextRoot,
          wordBodies: mergedWb,
        });
        setWorkflowTrees((prev) =>
          prev.map((t) => (t.id === ROOT_SERVICE_AUDIT_ID ? nextRoot : t))
        );
        if (Object.keys(extraWb).length > 0) {
          setWordBodies((prev) => ({ ...prev, ...extraWb }));
        }
        setSarIncomingShares((prev) => [
          result.share,
          ...prev.filter((s) => s.id !== result.share.id),
        ]);
        if (result.collaboratorNodeId) {
          const cid = result.collaboratorNodeId;
          setWfExpandedIds((prev) => {
            const next = new Set(prev);
            const path = findNodePath([nextRoot], cid);
            path?.forEach((p) => next.add(p.id));
            next.add(cid);
            return next;
          });
          setHighlightedNodeId(cid);
        }
        syncServiceAuditDocsToClientSqlite(nextRoot, mergedWb, session);
        setSqliteRefreshNonce((n) => n + 1);
      }

      flashStatus(
        `Section « ${result.share.dossierLabel} » partagée vers ${result.share.recipientEmail} sous [${result.share.collaboratorLabel}].`
      );
    },
    [session, wordBodies, flashStatus]
  );

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const last = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [
      ...prev.slice(-39),
      { trees: workflowTrees, wordBodies, label: last.label },
    ]);
    setWorkflowTrees(last.trees);
    setWordBodies(last.wordBodies);
    setOpenedWordDoc((prev) => (prev ? findNodeById(last.trees, prev.id) : null));
    flashStatus(`Annulé : ${last.label}`);
  }, [undoStack, workflowTrees, wordBodies, flashStatus]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [
      ...prev.slice(-39),
      { trees: workflowTrees, wordBodies, label: next.label },
    ]);
    setWorkflowTrees(next.trees);
    setWordBodies(next.wordBodies);
    setOpenedWordDoc((prev) => (prev ? findNodeById(next.trees, prev.id) : null));
    flashStatus(`Rétabli : ${next.label}`);
  }, [redoStack, workflowTrees, wordBodies, flashStatus]);

  const runDomScan = useCallback(() => {
    const map = scanDomForAuditTables(chatContainerRef.current);
    setClassifiedByRubrique(map);
  }, []);

  useEffect(() => {
    if (activeTab === 'workspace') {
      const raf = requestAnimationFrame(() => runDomScan());
      return () => cancelAnimationFrame(raf);
    }
  }, [messages, activeTab, runDomScan]);

  useEffect(() => {
    const handleCustomToggle = () => setIsRightMenuOpen((prev) => !prev);
    document.addEventListener('dossier:toggle', handleCustomToggle);
    return () => document.removeEventListener('dossier:toggle', handleCustomToggle);
  }, []);

  const { totalTables, rubriquesCount } = useMemo(() => {
    let total = 0;
    classifiedByRubrique.forEach((items) => {
      total += items.length;
    });
    return { totalTables: total, rubriquesCount: classifiedByRubrique.size };
  }, [classifiedByRubrique]);

  // Handlers Mission TreeView (bloc inline)
  const handleToggleMissionNode = useCallback(
    (nodeId: string, level: number) => {
      setMissionExpandedIds((prev) => {
        const next = new Set(prev);
        const willOpen = !next.has(nodeId);
        if (accordionMode === 'single' && willOpen) {
          findSiblingIds(STRUCTURE_DOSSIER, nodeId).forEach((sib) => {
            if (sib !== nodeId) next.delete(sib);
          });
        }
        if (willOpen) next.add(nodeId);
        else next.delete(nodeId);
        return next;
      });
      void level;
    },
    [accordionMode]
  );

  const handleNavigateToTable = useCallback((item: ClassifiedTableItem) => {
    setActiveTableId(item.id);
    if (!item.element) return;
    item.element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    item.element.classList.remove('audit-table-highlighted');
    void item.element.offsetWidth;
    item.element.classList.add('audit-table-highlighted');
    if (highlightTimeoutRef.current) window.clearTimeout(highlightTimeoutRef.current);
    highlightTimeoutRef.current = window.setTimeout(() => {
      item.element.classList.remove('audit-table-highlighted');
      setActiveTableId(null);
    }, 2200);
  }, []);

  // Handlers Barre latérale gauche -> activation Menu coulissant droit
  const expandPathToNode = useCallback(
    (targetIds: string[]) => {
      setWfExpandedIds((prev) => {
        const next = new Set(prev);
        targetIds.forEach((tid) => {
          const path = findNodePath(workflowTrees, tid);
          path?.forEach((p) => next.add(p.id));
        });
        return next;
      });
    },
    [workflowTrees]
  );

  const handleActivateWorkflowNature = useCallback(
    (natureId: WorkflowNatureId) => {
      setActiveNatureId(natureId);
      setActiveSubMenuId(null);
      const matchingIds = findNodeIdsByNatureId(workflowTrees, natureId);
      if (matchingIds.length > 0) {
        expandPathToNode(matchingIds);
        const primaryUserNode = matchingIds.find((id) => id.startsWith('user-')) ?? matchingIds[0];
        setHighlightedNodeId(primaryUserNode);
      }
      setIsRightMenuOpen(true);
    },
    [workflowTrees, expandPathToNode]
  );

  const handleActivateWorkflowSubItem = useCallback(
    (natureId: WorkflowNatureId, subMenuId: string, targetNodeSuffix: string) => {
      setActiveNatureId(natureId);
      setActiveSubMenuId(subMenuId);
      const userTarget = `user-${targetNodeSuffix}`;
      const teamTarget = `team-${targetNodeSuffix}`;
      expandPathToNode([userTarget, teamTarget]);
      setHighlightedNodeId(userTarget);
      setIsRightMenuOpen(true);
    },
    [expandPathToNode]
  );

  // Handlers Menu Coulissant (Workflow & Team Workflow)
  const handleToggleWfExpand = useCallback((id: string) => {
    setWfExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleExpandWfBranch = useCallback((node: WorkflowTreeNode) => {
    const ids = collectSubtreeExpandableIds(node);
    setWfExpandedIds((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => next.add(id));
      return next;
    });
  }, []);

  const handleCollapseWfBranch = useCallback((node: WorkflowTreeNode) => {
    const ids = collectSubtreeExpandableIds(node);
    setWfExpandedIds((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => next.delete(id));
      return next;
    });
  }, []);

  const handleToggleWfCheck = useCallback((node: WorkflowTreeNode) => {
    setWfCheckedIds((prev) => toggleWorkflowNodeCheck(node, prev));
  }, []);

  const handleActivateSource = useCallback(
    (fallbackNodeId?: string) => {
      const checkedTopLevel = filterTopLevelSelectedIds(workflowTrees, wfCheckedIds);
      const selected =
        checkedTopLevel.length > 0
          ? checkedTopLevel
          : fallbackNodeId && !isWorkflowRootId(fallbackNodeId)
          ? [fallbackNodeId]
          : [];
      if (selected.length === 0) return;
      if (hasLockedNodeInIds(workflowTrees, selected)) {
        flashStatus('Action bloquée : un élément verrouillé nécessite son code PIN.');
        return;
      }
      setActivatedSourceIds(selected);
      setWfCheckedIds(new Set());
      flashStatus(
        `${selected.length} élément(s) activé(s) en mémoire. Clic droit sur la destination puis « Transférer ici ».`
      );
    },
    [workflowTrees, wfCheckedIds, flashStatus]
  );

  const handleTransferToTarget = useCallback(
    (targetId: string) => {
      if (!targetId) return;
      const checkedTopLevel = filterTopLevelSelectedIds(workflowTrees, wfCheckedIds);
      const sources =
        activatedSourceIds.length > 0
          ? filterTopLevelSelectedIds(workflowTrees, activatedSourceIds)
          : checkedTopLevel;
      if (sources.length === 0) return;
      if (
        hasLockedNodeInIds(workflowTrees, sources) ||
        isNodeLockedOrWithinLockedAncestor(workflowTrees, targetId)
      ) {
        flashStatus('Transfert bloqué : élément ou destination verrouillé par code PIN.');
        return;
      }

      const targetNode = findNodeById(workflowTrees, targetId);
      pushUndoSnapshot('Transfert');
      setWorkflowTrees((prev) =>
        transferNodesToTarget(prev, sources, targetId, session.userSignature)
      );
      setWfExpandedIds((prev) => {
        const next = new Set(prev);
        const path = findNodePath(workflowTrees, targetId);
        path?.forEach((n) => next.add(n.id));
        next.add(targetId);
        return next;
      });
      setActivatedSourceIds([]);
      setWfCheckedIds(new Set());
      flashStatus(
        `${sources.length} élément(s) transféré(s) vers « ${targetNode?.label || 'destination'} » (source conservée, signature ${session.userSignature}).`
      );
    },
    [activatedSourceIds, wfCheckedIds, workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleOpenWordDoc = useCallback(
    (docNode: WorkflowTreeNode) => {
      if (isNodeLockedOrWithinLockedAncestor(workflowTrees, docNode.id) || docNode.locked) {
        flashStatus('Ouverture bloquée : élément verrouillé par code PIN.');
        return;
      }
      setIntegratedDataDoc(null);
      setIntegratedCollectionDoc(null);
      setOpenedWordDoc(docNode);
      setHighlightedNodeId(docNode.id);
      flashStatus(`Document Word simulé ouvert : « ${docNode.label}.docx »`);
    },
    [workflowTrees, flashStatus]
  );

  const handleIntegrateData = useCallback(
    (docNode: WorkflowTreeNode) => {
      if (isNodeLockedOrWithinLockedAncestor(workflowTrees, docNode.id) || docNode.locked) {
        flashStatus('Action bloquée : élément verrouillé par code PIN.');
        return;
      }
      const generated = generateRandomFeuilleCouvertureJson(docNode.label, docNode.driveId);
      const ref =
        generated['Etape mission - Feuille couverture'].find((e) => 'table 1' in e)?.['table 1']?.[0]
          ?.Reference || 'Feuille couverture';
      setOpenedWordDoc(null);
      setIntegratedCollectionDoc(null);
      setIntegratedDataDoc({ node: docNode, data: generated });
      setHighlightedNodeId(docNode.id);
      flashStatus(`Data JSON collectée pour « ${docNode.label} » (${ref.split(' - ')[0]}).`);
    },
    [workflowTrees, flashStatus]
  );

  const handleRegenerateIntegratedData = useCallback(() => {
    setIntegratedDataDoc((prev) => {
      if (!prev) return null;
      const generated = generateRandomFeuilleCouvertureJson(prev.node.label, prev.node.driveId);
      const ref =
        generated['Etape mission - Feuille couverture'].find((e) => 'table 1' in e)?.['table 1']?.[0]
          ?.Reference || 'Feuille couverture';
      flashStatus(`Nouveau JSON généré aléatoirement (${ref.split(' - ')[0]}).`);
      return { node: prev.node, data: generated };
    });
  }, [flashStatus]);

  const handleIntegrateCollection = useCallback(
    (collectionNode: WorkflowTreeNode) => {
      if (
        isNodeLockedOrWithinLockedAncestor(workflowTrees, collectionNode.id) ||
        collectionNode.locked
      ) {
        flashStatus('Action bloquée : cette collection est verrouillée par code PIN.');
        return;
      }
      const latestNode = findNodeById(workflowTrees, collectionNode.id) ?? collectionNode;
      const docs = collectDocumentsInNode(latestNode);
      const generated = generateCollectionDataJson(latestNode.id, latestNode.label, docs);
      setOpenedWordDoc(null);
      setIntegratedDataDoc(null);
      setIntegratedCollectionDoc({ node: latestNode, data: generated });
      setHighlightedNodeId(latestNode.id);
      flashStatus(
        `Collection intégrée : « ${latestNode.label} » (${docs.length} document(s), ${generated.tablesConsolidees.length} table(s) consolidée(s)).`
      );
    },
    [workflowTrees, flashStatus]
  );

  const handleRegenerateIntegratedCollection = useCallback(() => {
    setIntegratedCollectionDoc((prev) => {
      if (!prev) return null;
      const latestNode = findNodeById(workflowTrees, prev.node.id) ?? prev.node;
      const docs = collectDocumentsInNode(latestNode);
      const generated = generateCollectionDataJson(latestNode.id, latestNode.label, docs);
      flashStatus(`Données de la collection « ${latestNode.label} » régénérées.`);
      return { node: latestNode, data: generated };
    });
  }, [workflowTrees, flashStatus]);

  const buildChatIntegratedItem = useCallback(
    (node: WorkflowTreeNode, kind: ChatContextItemKind): ChatIntegratedItem => {
      const docs = kind === 'document' ? [node] : collectDocumentsInNode(node);
      const docCount = kind === 'document' ? 1 : docs.length;
      const lowerLabel = node.label.toLowerCase();
      const nodeFormat = node.sourceDocFormat;
      const sourceDocFormat: 'docx' | 'xlsx' | 'pdf' | undefined =
        kind === 'document'
          ? nodeFormat === 'pdf'
            ? 'pdf'
            : nodeFormat === 'xlsx' || nodeFormat === 'csv'
            ? 'xlsx'
            : nodeFormat === 'docx'
            ? 'docx'
            : lowerLabel.endsWith('.xlsx') ||
              lowerLabel.endsWith('.xls') ||
              lowerLabel.endsWith('.csv') ||
              lowerLabel.includes('matrice') ||
              lowerLabel.includes('tableau')
            ? 'xlsx'
            : lowerLabel.endsWith('.pdf')
            ? 'pdf'
            : 'docx'
          : undefined;
      const sizeLabel =
        kind === 'document'
          ? `${Math.max(12, Math.round((wordBodies[node.id]?.length || 900) / 60))} Ko`
          : `${docCount} doc${docCount > 1 ? 's' : ''}`;

      return {
        id: `chat-ctx-${node.id}-${kind}`,
        nodeId: node.id,
        label: node.label,
        kind,
        docCount,
        sourceDocFormat,
        phase: node.missionPhase,
        driveId: node.driveId,
        sizeLabel,
      };
    },
    [wordBodies]
  );

  const handleIntegrateNodesToChat = useCallback(
    (nodes: WorkflowTreeNode[], kind: ChatContextItemKind) => {
      const unlockedNodes = nodes.filter(
        (n) => !isNodeLockedOrWithinLockedAncestor(workflowTrees, n.id) && !n.locked
      );
      if (unlockedNodes.length === 0) {
        if (nodes.length > 0) {
          flashStatus('Intégration bloquée : élément verrouillé par code PIN.');
        }
        return;
      }

      const nextItems = unlockedNodes.map((n) => buildChatIntegratedItem(n, kind));
      setAttachedChatItems((prev) => {
        const merged = [...prev];
        nextItems.forEach((item) => {
          const existingIdx = merged.findIndex(
            (x) => x.nodeId === item.nodeId && x.kind === item.kind
          );
          if (existingIdx >= 0) {
            merged[existingIdx] = item;
          } else {
            merged.push(item);
          }
        });
        return merged;
      });
      setActiveTab('workspace');
      setIsRightMenuOpen(false);

      const kindLabel =
        kind === 'collection'
          ? 'Collection documentaire'
          : kind === 'dossier'
          ? 'Dossier'
          : 'Document';
      if (nextItems.length === 1) {
        flashStatus(`${kindLabel} « ${nextItems[0].label} » intégré(e) dans la zone de saisie du chat.`);
      } else {
        flashStatus(`${nextItems.length} élément(s) (${kindLabel}) intégré(s) dans la zone de saisie du chat.`);
      }
    },
    [workflowTrees, buildChatIntegratedItem, flashStatus]
  );

  const handleOpenDocumentInChat = useCallback(
    (docNode: WorkflowTreeNode) => {
      const inferredKind: ChatContextItemKind =
        docNode.nodeType === 'collection'
          ? 'collection'
          : docNode.nodeType === 'document'
          ? 'document'
          : 'dossier';
      handleIntegrateNodesToChat([docNode], inferredKind);
    },
    [handleIntegrateNodesToChat]
  );

  const handleDownloadNodes = useCallback(
    (fallbackNodeId?: string) => {
      const targetIds =
        wfCheckedIds.size > 0
          ? Array.from(wfCheckedIds)
          : fallbackNodeId
          ? [fallbackNodeId]
          : [];
      const selectedNodes = targetIds
        .map((id) => findNodeById(workflowTrees, id))
        .filter((n): n is WorkflowTreeNode => Boolean(n));
      if (selectedNodes.length === 0) return;

      const payload = {
        exportedAt: new Date().toISOString(),
        client: session.client,
        ownerEmail: session.email,
        selection: selectedNodes,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `workflow-export-${Date.now()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      flashStatus(`document telecharge (${selectedNodes.length} élément(s) · ${selectedNodes[0].label})`);
    },
    [wfCheckedIds, workflowTrees, session.client, session.email, flashStatus]
  );

  const handleExportArchive = useCallback(
    async (fallbackNodeId?: string) => {
      const checkedTopLevel = filterTopLevelSelectedIds(workflowTrees, wfCheckedIds);
      const targetIds =
        checkedTopLevel.length > 0
          ? checkedTopLevel
          : fallbackNodeId
          ? [fallbackNodeId]
          : [];
      const selectedNodes = targetIds
        .map((id) => findNodeById(workflowTrees, id))
        .filter((n): n is WorkflowTreeNode => Boolean(n));
      if (selectedNodes.length === 0) return;

      const hasLocked = selectedNodes.some((n) =>
        n.nodeType === 'root' ? false : hasLockedNodeInIds(workflowTrees, [n.id])
      );
      if (hasLocked) {
        flashStatus('Export bloqué : un élément verrouillé nécessite son code PIN.');
        return;
      }

      try {
        const { blob, filename } = await buildArchiveZipBlob(selectedNodes, wordBodies, {
          client: session.client,
          email: session.email,
          signature: session.userSignature,
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        flashStatus(`Archive exportée dans les téléchargements : ${filename}`);
      } catch {
        flashStatus("Erreur lors de la création de l'archive ZIP.");
      }
    },
    [
      wfCheckedIds,
      workflowTrees,
      wordBodies,
      session.client,
      session.email,
      session.userSignature,
      flashStatus,
    ]
  );

  const handleImportFilesToNode = useCallback(
    async (targetId: string, files: FileList) => {
      if (!targetId || files.length === 0) return;
      if (isNodeLockedOrWithinLockedAncestor(workflowTrees, targetId)) {
        flashStatus('Import bloqué : la destination est verrouillée par code PIN.');
        return;
      }
      try {
        const { nodes: importedNodes, restoredWordBodies } = await parseImportedFiles(
          files,
          session.userSignature,
          session.email
        );
        if (importedNodes.length === 0) {
          flashStatus('Aucun fichier ou dossier valide détecté dans la sélection.');
          return;
        }
        const targetNode = findNodeById(workflowTrees, targetId);
        pushUndoSnapshot('Import fichier(s)');
        setWorkflowTrees((prev) =>
          sortExercicesChronologically(insertNodesAtTarget(prev, targetId, importedNodes))
        );
        if (Object.keys(restoredWordBodies).length > 0) {
          setWordBodies((prev) => ({ ...prev, ...restoredWordBodies }));
        }
        setWfExpandedIds((prev) => {
          const next = new Set(prev);
          const path = findNodePath(workflowTrees, targetId);
          path?.forEach((p) => next.add(p.id));
          next.add(targetId);
          return next;
        });
        setHighlightedNodeId(importedNodes[0].id);
        flashStatus(
          `${importedNodes.length} élément(s) importé(s) sous « ${targetNode?.label || 'destination'} ».`
        );
      } catch {
        flashStatus("Impossible d'importer cette archive ou ce fichier.");
      }
    },
    [workflowTrees, session.userSignature, session.email, pushUndoSnapshot, flashStatus]
  );

  const handleImportDirectoryToNode = useCallback(
    async (targetId: string, files: FileList) => {
      if (!targetId || files.length === 0) return;
      if (isNodeLockedOrWithinLockedAncestor(workflowTrees, targetId)) {
        flashStatus('Import dossier bloqué : la destination est verrouillée par code PIN.');
        return;
      }
      try {
        const { nodes: importedNodes, restoredWordBodies } = await parseImportedDirectory(
          files,
          session.userSignature,
          session.email
        );
        if (importedNodes.length === 0) {
          flashStatus('Le dossier sélectionné ne contient aucun élément importable.');
          return;
        }
        const targetNode = findNodeById(workflowTrees, targetId);
        pushUndoSnapshot('Import dossier');
        setWorkflowTrees((prev) =>
          sortExercicesChronologically(insertNodesAtTarget(prev, targetId, importedNodes))
        );
        if (Object.keys(restoredWordBodies).length > 0) {
          setWordBodies((prev) => ({ ...prev, ...restoredWordBodies }));
        }
        setWfExpandedIds((prev) => {
          const next = new Set(prev);
          const path = findNodePath(workflowTrees, targetId);
          path?.forEach((p) => next.add(p.id));
          next.add(targetId);
          importedNodes.forEach((n) => next.add(n.id));
          return next;
        });
        setHighlightedNodeId(importedNodes[0].id);
        flashStatus(
          `Dossier « ${importedNodes[0].label} » importé sous « ${targetNode?.label || 'destination'} ».`
        );
      } catch {
        flashStatus("Impossible d'importer ce dossier.");
      }
    },
    [workflowTrees, session.userSignature, session.email, pushUndoSnapshot, flashStatus]
  );

  const handleDuplicateNodes = useCallback(
    (fallbackNodeId?: string) => {
      const checkedTopLevel = filterTopLevelSelectedIds(workflowTrees, wfCheckedIds);
      const targetIds =
        checkedTopLevel.length > 0
          ? new Set(checkedTopLevel)
          : fallbackNodeId && !isWorkflowRootId(fallbackNodeId)
          ? new Set([fallbackNodeId])
          : new Set<string>();
      if (targetIds.size === 0) return;
      if (hasLockedNodeInIds(workflowTrees, targetIds)) {
        flashStatus('Duplication bloquée : un élément verrouillé ne peut pas être dupliqué.');
        return;
      }
      pushUndoSnapshot('Duplication');
      setWorkflowTrees((prev) => duplicateNodesInTree(prev, targetIds));
      flashStatus('Élément(s) dupliqué(s) dans l’arborescence.');
    },
    [workflowTrees, wfCheckedIds, pushUndoSnapshot, flashStatus]
  );

  const handleDeleteNodes = useCallback(
    (fallbackNodeId?: string) => {
      const checkedNonRoot = Array.from(wfCheckedIds).filter(
        (id) => !isWorkflowRootId(id)
      );
      const targetIds =
        checkedNonRoot.length > 0
          ? new Set(checkedNonRoot)
          : fallbackNodeId && !isWorkflowRootId(fallbackNodeId)
          ? new Set([fallbackNodeId])
          : new Set<string>();
      if (targetIds.size === 0) return;
      if (hasLockedNodeInIds(workflowTrees, targetIds)) {
        flashStatus('Suppression bloquée : un élément verrouillé nécessite son code PIN.');
        return;
      }
      pushUndoSnapshot('Suppression');
      setWorkflowTrees((prev) => deleteNodesInTree(prev, targetIds));
      setWfCheckedIds((prev) => {
        const next = new Set(prev);
        targetIds.forEach((id) => next.delete(id));
        return next;
      });
      setActivatedSourceIds((prev) => prev.filter((id) => !targetIds.has(id)));
      setMoveSourceIds((prev) => prev.filter((id) => !targetIds.has(id)));
      setClipboardIds((prev) => prev.filter((id) => !targetIds.has(id)));
      setOpenedWordDoc((prev) => (prev && targetIds.has(prev.id) ? null : prev));
      setIntegratedDataDoc((prev) => (prev && targetIds.has(prev.node.id) ? null : prev));
      setIntegratedCollectionDoc((prev) => (prev && targetIds.has(prev.node.id) ? null : prev));
      flashStatus('Élément(s) supprimé(s) de la vue.');
    },
    [workflowTrees, wfCheckedIds, pushUndoSnapshot, flashStatus]
  );

  const handleExportCollectionArchive = useCallback(
    async (collectionNode: WorkflowTreeNode) => {
      const target = findNodeById(workflowTrees, collectionNode.id) ?? collectionNode;
      if (hasLockedNodeInIds(workflowTrees, [target.id])) {
        flashStatus('Export collection bloqué : déverrouillez d’abord cette collection.');
        return;
      }
      try {
        const { blob, filename } = await buildArchiveZipBlob([target], wordBodies, {
          client: session.client,
          email: session.email,
          signature: session.userSignature,
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        flashStatus(`Collection « ${target.label} » exportée dans les téléchargements : ${filename}`);
      } catch {
        flashStatus("Erreur lors de l'export de la collection.");
      }
    },
    [workflowTrees, wordBodies, session.client, session.email, session.userSignature, flashStatus]
  );

  const handleMergeCollections = useCallback(
    (sourceCollectionId: string, targetCollectionId: string, removeSource = true) => {
      const res = mergeCollectionsInTree(
        workflowTrees,
        sourceCollectionId,
        targetCollectionId,
        session.userSignature,
        wordBodies,
        removeSource
      );
      if (res.error) {
        flashStatus(res.error);
        return;
      }
      pushUndoSnapshot('Fusion de collections');
      setWorkflowTrees(res.trees);
      if (Object.keys(res.copiedWordBodies).length > 0) {
        setWordBodies((prev) => ({ ...prev, ...res.copiedWordBodies }));
      }
      setWfExpandedIds((prev) => {
        const next = new Set(prev);
        const path = findNodePath(res.trees, targetCollectionId);
        path?.forEach((p) => next.add(p.id));
        next.add(targetCollectionId);
        return next;
      });
      setHighlightedNodeId(targetCollectionId);
      flashStatus(`Collections fusionnées (${res.mergedItemsCount} élément(s) regroupé(s)).`);
    },
    [workflowTrees, wordBodies, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleAddExistingToCollection = useCallback(
    (sourceIds: string[], targetCollectionId: string) => {
      const res = addExistingNodesToCollection(
        workflowTrees,
        sourceIds,
        targetCollectionId,
        wordBodies,
        session.userSignature
      );
      if (res.error) {
        flashStatus(res.error);
        return;
      }
      pushUndoSnapshot('Ajout dans collection');
      setWorkflowTrees(res.trees);
      if (Object.keys(res.copiedWordBodies).length > 0) {
        setWordBodies((prev) => ({ ...prev, ...res.copiedWordBodies }));
      }
      setWfExpandedIds((prev) => {
        const next = new Set(prev);
        const path = findNodePath(res.trees, targetCollectionId);
        path?.forEach((p) => next.add(p.id));
        next.add(targetCollectionId);
        return next;
      });
      setWfCheckedIds(new Set());
      setHighlightedNodeId(targetCollectionId);
      flashStatus(`${res.addedCount} élément(s) ajouté(s) dans la collection.`);
    },
    [workflowTrees, wordBodies, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleRenameNode = useCallback(
    (nodeId: string, newLabel: string) => {
      const target = findNodeById(workflowTrees, nodeId);
      if (target?.locked) {
        flashStatus('Renommage bloqué : déverrouillez d’abord cet élément avec son code PIN.');
        return;
      }
      pushUndoSnapshot(`Renommage « ${newLabel} »`);
      setWorkflowTrees((prev) =>
        sortExercicesChronologically(
          appendAuditTrailToNodes(
            renameNodeInTree(prev, nodeId, newLabel),
            new Set([nodeId]),
            session.userSignature,
            'Renommé',
            newLabel
          )
        )
      );
      setOpenedWordDoc((prev) => (prev && prev.id === nodeId ? { ...prev, label: newLabel } : prev));
      flashStatus(`Renommé en « ${newLabel} ».`);
    },
    [workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleSignNodes = useCallback(
    (fallbackNodeId?: string) => {
      const checkedTop = filterTopLevelSelectedIds(workflowTrees, wfCheckedIds);
      const targets =
        checkedTop.length > 0
          ? checkedTop
          : fallbackNodeId && !isWorkflowRootId(fallbackNodeId)
          ? [fallbackNodeId]
          : [];
      if (targets.length === 0) return;
      if (hasLockedNodeInIds(workflowTrees, targets)) {
        flashStatus('Action Signature bloquée : élément verrouillé par code PIN.');
        return;
      }

      const result = applySignatureToNodes(workflowTrees, targets, session.userSignature);
      if (result.signedCount === 0) {
        flashStatus('Aucun élément éligible à intégrer sous votre signature.');
        return;
      }
      pushUndoSnapshot(`Signature [${session.userSignature}]`);
      setWorkflowTrees(
        appendAuditTrailToNodes(
          result.trees,
          new Set(targets),
          session.userSignature,
          'Signature intégrée',
          `[${session.userSignature}]`
        )
      );
      setWfExpandedIds((prev) => {
        const next = new Set(prev);
        result.signatureFolderIds.forEach((id) => {
          const path = findNodePath(result.trees, id);
          path?.forEach((p) => next.add(p.id));
          next.add(id);
        });
        return next;
      });
      setWfCheckedIds(new Set());
      flashStatus(
        `${result.signedCount} élément(s) intégré(s) sous la signature [${session.userSignature}].`
      );
    },
    [workflowTrees, wfCheckedIds, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleLockNodes = useCallback(
    (targetIds: string[], pin: string) => {
      const idSet = new Set(targetIds);
      if (idSet.size === 0) return;
      pushUndoSnapshot('Verrouillage PIN');
      setWorkflowTrees((prev) => {
        const nextTrees = appendAuditTrailToNodes(
          lockNodesInTree(prev, idSet, pin),
          idSet,
          session.userSignature,
          'Verrouillé par code PIN'
        );
        setOpenedWordDoc((opened) =>
          opened && isNodeLockedOrWithinLockedAncestor(nextTrees, opened.id) ? null : opened
        );
        setIntegratedDataDoc((opened) =>
          opened && isNodeLockedOrWithinLockedAncestor(nextTrees, opened.node.id) ? null : opened
        );
        setIntegratedCollectionDoc((opened) =>
          opened && isNodeLockedOrWithinLockedAncestor(nextTrees, opened.node.id) ? null : opened
        );
        return nextTrees;
      });
      setWfCheckedIds(new Set());
      flashStatus(`Verrouillé (${idSet.size} élément(s)) avec code PIN à 4 chiffres.`);
    },
    [session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleUnlockNode = useCallback(
    (nodeId: string, pin: string): boolean => {
      const res = unlockNodeInTree(workflowTrees, nodeId, pin);
      if (!res.unlocked) {
        return false;
      }
      pushUndoSnapshot('Déverrouillage PIN');
      setWorkflowTrees(
        appendAuditTrailToNodes(
          res.trees,
          new Set([nodeId]),
          session.userSignature,
          'Déverrouillé par code PIN'
        )
      );
      setOpenedWordDoc((prev) =>
        prev && prev.id === nodeId ? { ...prev, locked: false, lockPin: undefined } : prev
      );
      flashStatus('Élément déverrouillé — le cadenas a disparu et le fichier est modifiable.');
      return true;
    },
    [workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleToggleManagerReview = useCallback(
    (fallbackNodeId?: string) => {
      const checkedNonRoot = Array.from(wfCheckedIds).filter(
        (id) => !isWorkflowRootId(id)
      );
      const idSet =
        checkedNonRoot.length > 0
          ? new Set(checkedNonRoot)
          : fallbackNodeId && !isWorkflowRootId(fallbackNodeId)
          ? new Set([fallbackNodeId])
          : new Set<string>();
      if (idSet.size === 0) return;

      pushUndoSnapshot('Revue manager');
      setWorkflowTrees((prev) =>
        appendAuditTrailToNodes(
          toggleManagerReviewInTree(prev, idSet),
          idSet,
          session.userSignature,
          'Revue manager basculée'
        )
      );
      setOpenedWordDoc((prev) =>
        prev && idSet.has(prev.id)
          ? { ...prev, managerReviewed: !prev.managerReviewed }
          : prev
      );
      flashStatus('Icône « Revue manager » mise à jour.');
    },
    [wfCheckedIds, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleToggleSingleNodeManagerReview = useCallback(
    (nodeId: string) => {
      if (!nodeId || isWorkflowRootId(nodeId)) return;
      if (isNodeLockedOrWithinLockedAncestor(workflowTrees, nodeId)) {
        flashStatus('Action bloquée : élément verrouillé par code PIN.');
        return;
      }
      const idSet = new Set([nodeId]);
      pushUndoSnapshot('Revue manager');
      setWorkflowTrees((prev) =>
        appendAuditTrailToNodes(
          toggleManagerReviewInTree(prev, idSet),
          idSet,
          session.userSignature,
          'Revue manager basculée'
        )
      );
      setOpenedWordDoc((prev) =>
        prev && idSet.has(prev.id)
          ? { ...prev, managerReviewed: !prev.managerReviewed }
          : prev
      );
      flashStatus('Revue manager mise à jour.');
    },
    [workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleStartMoveNodes = useCallback(
    (fallbackNodeId?: string) => {
      const checkedTop = filterTopLevelSelectedIds(workflowTrees, wfCheckedIds);
      const sources =
        checkedTop.length > 0
          ? checkedTop
          : fallbackNodeId && !isWorkflowRootId(fallbackNodeId)
          ? [fallbackNodeId]
          : [];
      if (sources.length === 0) return;
      if (hasLockedNodeInIds(workflowTrees, sources)) {
        flashStatus('Déplacement bloqué : déverrouillez d’abord cet élément.');
        return;
      }
      setMoveSourceIds(sources);
      setWfCheckedIds(new Set());
      flashStatus(
        `${sources.length} élément(s) prêt(s) à déplacer. Glissez ou clic droit sur l’emplacement → « Déposer ici ».`
      );
    },
    [workflowTrees, wfCheckedIds, flashStatus]
  );

  const handleMoveToTarget = useCallback(
    (destinationId: string, explicitSourceId?: string) => {
      const sources = explicitSourceId ? [explicitSourceId] : moveSourceIds;
      if (sources.length === 0 || !destinationId) return;

      const res = moveNodesToTarget(workflowTrees, sources, destinationId);
      if (res.error) {
        flashStatus(res.error);
        return;
      }
      if (res.movedCount === 0) return;

      pushUndoSnapshot('Déplacement');
      const destNode = findNodeById(res.trees, destinationId);
      setWorkflowTrees(
        appendAuditTrailToNodes(
          res.trees,
          new Set(sources),
          session.userSignature,
          'Déplacé',
          `Vers « ${destNode?.label || 'destination'} »`
        )
      );
      setWfExpandedIds((prev) => {
        const next = new Set(prev);
        const path = findNodePath(res.trees, destinationId);
        path?.forEach((p) => next.add(p.id));
        next.add(destinationId);
        return next;
      });
      setMoveSourceIds([]);
      setWfCheckedIds(new Set());
      flashStatus(
        `${res.movedCount} élément(s) déplacé(s) vers « ${destNode?.label || 'destination'} » (supprimé de la source).`
      );
    },
    [moveSourceIds, workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleMoveNodesByDirection = useCallback(
    (direction: NodeMoveDirection, fallbackNodeId?: string) => {
      const checkedTop = filterTopLevelSelectedIds(workflowTrees, wfCheckedIds);
      const sources =
        checkedTop.length > 0
          ? checkedTop
          : fallbackNodeId && !isWorkflowRootId(fallbackNodeId)
          ? [fallbackNodeId]
          : [];
      if (sources.length === 0) return;

      const res = moveNodesByDirection(workflowTrees, sources, direction);
      if (res.error) {
        flashStatus(res.error);
        return;
      }
      if (res.movedCount === 0) return;

      const directionLabels: Record<NodeMoveDirection, string> = {
        up: 'Mouvement haut',
        down: 'Mouvement bas',
        left: 'Mouvement gauche',
        right: 'Mouvement droit',
      };
      pushUndoSnapshot(directionLabels[direction]);
      setWorkflowTrees(
        appendAuditTrailToNodes(
          res.trees,
          new Set(res.movedIds),
          session.userSignature,
          directionLabels[direction]
        )
      );
      setWfExpandedIds((prev) => {
        const next = new Set(prev);
        res.expandedParentIds.forEach((eid) => {
          const path = findNodePath(res.trees, eid);
          path?.forEach((p) => next.add(p.id));
          next.add(eid);
        });
        res.movedIds.forEach((mid) => {
          const path = findNodePath(res.trees, mid);
          path?.slice(0, -1).forEach((p) => next.add(p.id));
        });
        return next;
      });
      if (res.movedIds[0]) {
        setHighlightedNodeId(res.movedIds[0]);
      }

      flashStatus(`${directionLabels[direction]} effectué (${res.movedCount} élément(s)).`);
    },
    [workflowTrees, wfCheckedIds, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleCopyPasteAction = useCallback(
    (fallbackNodeId?: string) => {
      const checkedTop = filterTopLevelSelectedIds(workflowTrees, wfCheckedIds);

      // Phase 1 : Copie dans le presse-papier
      if (clipboardIds.length === 0) {
        const sources =
          checkedTop.length > 0
            ? checkedTop
            : fallbackNodeId && !isWorkflowRootId(fallbackNodeId)
            ? [fallbackNodeId]
            : [];
        if (sources.length === 0) return;
        if (hasLockedNodeInIds(workflowTrees, sources)) {
          flashStatus('Copie bloquée : un élément verrouillé ne peut pas être copié.');
          return;
        }
        setClipboardIds(sources);
        setWfCheckedIds(new Set());
        flashStatus(
          `${sources.length} élément(s) copié(s). Sélectionnez la destination et cliquez à nouveau sur « Copie / Paste ».`
        );
        return;
      }

      // Phase 2 : Collage vers la destination sélectionnée (case cochée ou clic contextuel)
      const destId = checkedTop[0] || fallbackNodeId;
      if (!destId) return;
      const res = pasteNodesToTarget(workflowTrees, clipboardIds, destId);
      if (res.error) {
        flashStatus(res.error);
        return;
      }
      if (res.pastedCount === 0) return;

      pushUndoSnapshot('Collage');
      const destNode = findNodeById(workflowTrees, destId);
      setWorkflowTrees(res.trees);
      setWfExpandedIds((prev) => {
        const next = new Set(prev);
        const path = findNodePath(res.trees, destId);
        path?.forEach((p) => next.add(p.id));
        next.add(destId);
        return next;
      });
      setClipboardIds([]);
      setWfCheckedIds(new Set());
      flashStatus(
        `${res.pastedCount} élément(s) collé(s) ${
          destNode?.nodeType === 'document' ? 'après' : 'dans'
        } « ${destNode?.label || 'destination'} ».`
      );
    },
    [workflowTrees, wfCheckedIds, clipboardIds, pushUndoSnapshot, flashStatus]
  );

  const handleAddChildToNode = useCallback(
    (
      targetId: string,
      label: string,
      kind: 'document' | 'section' | 'sous-section' | 'exercice' | 'sub-exercice' | 'collection'
    ) => {
      if (!targetId) return;
      const effectiveTargetId =
        kind === 'exercice'
          ? resolveRootIdForTarget(workflowTrees, targetId)
          : kind === 'document'
          ? resolveContainerTargetId(workflowTrees, targetId)
          : targetId;
      const nodeType = kind === 'sub-exercice' ? 'exercice' : kind;
      const newChild: WorkflowTreeNode = {
        id: `node-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label,
        nodeType,
        driveId: nodeType === 'document' ? `1drv_${Math.random().toString(36).slice(2, 10)}` : undefined,
        owner: session.userSignature,
        ownerEmail: session.email,
        status: 'todo',
        auditTrail: [
          {
            id: `aud-${Date.now()}`,
            timestamp: new Date().toISOString(),
            actor: session.userSignature,
            action: 'Création',
            detail: label,
          },
        ],
        children: nodeType === 'document' ? undefined : [],
      };
      pushUndoSnapshot(`Ajout « ${label} »`);
      setWorkflowTrees((prev) =>
        sortExercicesChronologically(addChildNodeToTarget(prev, effectiveTargetId, newChild))
      );
      setWfExpandedIds((prev) => {
        const next = new Set(prev);
        const path = findNodePath(workflowTrees, effectiveTargetId);
        path?.forEach((p) => next.add(p.id));
        next.add(effectiveTargetId);
        return next;
      });
      setHighlightedNodeId(newChild.id);
      flashStatus(
        nodeType === 'collection'
          ? `Collection documentaire créée : « ${label} ».`
          : `Ajouté en dernière position : « ${label} ».`
      );
    },
    [workflowTrees, session.userSignature, session.email, pushUndoSnapshot, flashStatus]
  );

  const handleAddRandomDocument = useCallback(
    (targetId: string) => {
      const randomLabel = generateRandomAuditDocumentName();
      handleAddChildToNode(targetId, randomLabel, 'document');
    },
    [handleAddChildToNode]
  );

  const handleAddBlankWorkflow = useCallback(
    (targetNodeId?: string) => {
      const blank = createBlankWorkflowNode('Workflow domaine');
      const result = addWorkflowToExercice(workflowTrees, targetNodeId, blank);
      pushUndoSnapshot('Ajout workflow vierge');
      setWorkflowTrees(sortExercicesChronologically(result.trees));
      setWfExpandedIds((prev) => {
        const next = new Set(prev);
        next.add(result.rootId);
        next.add(result.targetExerciceId);
        next.add(blank.id);
        blank.children?.forEach((c) => next.add(c.id));
        return next;
      });
      setHighlightedNodeId(blank.id);
      flashStatus('Workflow vierge « Workflow domaine » ajouté (3 sections, 4 sous-sections).');
    },
    [workflowTrees, pushUndoSnapshot, flashStatus]
  );

  const handleAddNatureWorkflow = useCallback(
    (natureId: WorkflowNatureId, targetNodeId?: string) => {
      const meta = WORKFLOW_SIDEBAR_ITEMS.find((i) => i.id === natureId);
      if (!meta) return;
      const rootId = resolveRootIdForTarget(workflowTrees, targetNodeId);
      const scope =
        rootId === ROOT_TEAM_WORKFLOW_ID
          ? 'team'
          : rootId === ROOT_SERVICE_AUDIT_ID
          ? 'sar'
          : 'user';
      const node = createFullNatureWorkflowNode(natureId, scope);
      const result = addWorkflowToExercice(workflowTrees, targetNodeId, node);
      pushUndoSnapshot(`Ajout workflow « ${meta.label} »`);
      setWorkflowTrees(sortExercicesChronologically(result.trees));
      setWfExpandedIds((prev) => {
        const next = new Set(prev);
        next.add(result.rootId);
        next.add(result.targetExerciceId);
        next.add(node.id);
        return next;
      });
      setHighlightedNodeId(node.id);
      flashStatus(`Workflow « ${meta.label} » ajouté avec sa structure complète.`);
    },
    [workflowTrees, pushUndoSnapshot, flashStatus]
  );

  const handleSetNodesStatus = useCallback(
    (status: WorkflowNodeStatus, fallbackNodeId?: string) => {
      const checkedNonRoot = Array.from(wfCheckedIds).filter(
        (id) => !isWorkflowRootId(id)
      );
      const idSet =
        checkedNonRoot.length > 0
          ? new Set(checkedNonRoot)
          : fallbackNodeId && !isWorkflowRootId(fallbackNodeId)
          ? new Set([fallbackNodeId])
          : new Set<string>();
      if (idSet.size === 0) return;
      if (hasLockedNodeInIds(workflowTrees, idSet)) {
        flashStatus('Action bloquée : un élément verrouillé nécessite son code PIN.');
        return;
      }
      pushUndoSnapshot(`Statut → ${WORKFLOW_STATUS_LABELS[status]}`);
      setWorkflowTrees((prev) =>
        setNodesStatusInTree(prev, idSet, status, session.userSignature)
      );
      flashStatus(
        `Statut mis à jour : « ${WORKFLOW_STATUS_LABELS[status]} » (${idSet.size} élément(s)).`
      );
    },
    [workflowTrees, wfCheckedIds, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleSetSingleNodeStatus = useCallback(
    (status: WorkflowNodeStatus, nodeId: string) => {
      if (!nodeId || isWorkflowRootId(nodeId)) return;
      const idSet = new Set([nodeId]);
      if (hasLockedNodeInIds(workflowTrees, idSet)) {
        flashStatus('Action bloquée : un élément verrouillé nécessite son code PIN.');
        return;
      }
      pushUndoSnapshot(`Statut → ${WORKFLOW_STATUS_LABELS[status]}`);
      setWorkflowTrees((prev) =>
        setNodesStatusInTree(prev, idSet, status, session.userSignature)
      );
      flashStatus(`Statut mis à jour : « ${WORKFLOW_STATUS_LABELS[status]} ».`);
    },
    [workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleAddReviewNote = useCallback(
    (nodeId: string, text: string) => {
      if (isNodeLockedOrWithinLockedAncestor(workflowTrees, nodeId)) {
        flashStatus('Action bloquée : élément verrouillé par code PIN.');
        return;
      }
      pushUndoSnapshot('Ajout note de revue');
      setWorkflowTrees((prev) =>
        addReviewNoteToNode(prev, nodeId, session.userSignature, text)
      );
      flashStatus('Note de revue ajoutée.');
    },
    [workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleToggleReviewNote = useCallback(
    (nodeId: string, noteId: string) => {
      if (isNodeLockedOrWithinLockedAncestor(workflowTrees, nodeId)) {
        flashStatus('Action bloquée : élément verrouillé par code PIN.');
        return;
      }
      pushUndoSnapshot('Statut note de revue');
      setWorkflowTrees((prev) =>
        toggleReviewNoteStatusInTree(prev, nodeId, noteId, session.userSignature)
      );
      flashStatus('Statut de la note de revue mis à jour.');
    },
    [workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleDeleteReviewNote = useCallback(
    (nodeId: string, noteId: string) => {
      if (isNodeLockedOrWithinLockedAncestor(workflowTrees, nodeId)) {
        flashStatus('Action bloquée : élément verrouillé par code PIN.');
        return;
      }
      pushUndoSnapshot('Suppression note de revue');
      setWorkflowTrees((prev) =>
        deleteReviewNoteInTree(prev, nodeId, noteId, session.userSignature)
      );
      flashStatus('Note de revue supprimée.');
    },
    [workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleSaveVersion = useCallback(
    (nodeId: string, summary: string) => {
      if (isNodeLockedOrWithinLockedAncestor(workflowTrees, nodeId)) {
        flashStatus('Action bloquée : élément verrouillé par code PIN.');
        return;
      }
      const res = saveNodeVersionSnapshot(
        workflowTrees,
        nodeId,
        session.userSignature,
        summary,
        wordBodies[nodeId] ?? ''
      );
      pushUndoSnapshot(`Sauvegarde ${res.versionLabel || 'version'}`);
      setWorkflowTrees(res.trees);
      flashStatus(`Version ${res.versionLabel || ''} enregistrée.`);
    },
    [workflowTrees, wordBodies, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleRestoreVersion = useCallback(
    (nodeId: string, versionId: string) => {
      if (isNodeLockedOrWithinLockedAncestor(workflowTrees, nodeId)) {
        flashStatus('Restauration bloquée : élément verrouillé par code PIN.');
        return;
      }
      const res = restoreNodeVersionSnapshot(
        workflowTrees,
        nodeId,
        versionId,
        session.userSignature
      );
      if (!res.versionLabel) return;
      pushUndoSnapshot(`Restauration ${res.versionLabel}`);
      setWorkflowTrees(res.trees);
      if (res.restoredBody !== undefined) {
        setWordBodies((prev) => ({ ...prev, [nodeId]: res.restoredBody! }));
      }
      setOpenedWordDoc((prev) =>
        prev && prev.id === nodeId && res.restoredLabel
          ? { ...prev, label: res.restoredLabel }
          : prev
      );
      flashStatus(`Version ${res.versionLabel} restaurée.`);
    },
    [workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleAddCrossRef = useCallback(
    (sourceId: string, targetRefId: string) => {
      if (isNodeLockedOrWithinLockedAncestor(workflowTrees, sourceId)) {
        flashStatus('Action bloquée : élément verrouillé par code PIN.');
        return;
      }
      const targetNode = findNodeById(workflowTrees, targetRefId);
      pushUndoSnapshot('Référence croisée');
      setWorkflowTrees((prev) =>
        addCrossReferenceToNode(
          prev,
          sourceId,
          targetRefId,
          session.userSignature,
          targetNode?.label || targetRefId
        )
      );
      flashStatus(`Référence croisée liée à « ${targetNode?.label || targetRefId} ».`);
    },
    [workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleRemoveCrossRef = useCallback(
    (sourceId: string, targetRefId: string) => {
      if (isNodeLockedOrWithinLockedAncestor(workflowTrees, sourceId)) {
        flashStatus('Action bloquée : élément verrouillé par code PIN.');
        return;
      }
      const targetNode = findNodeById(workflowTrees, targetRefId);
      pushUndoSnapshot('Suppression référence croisée');
      setWorkflowTrees((prev) =>
        removeCrossReferenceFromNode(
          prev,
          sourceId,
          targetRefId,
          session.userSignature,
          targetNode?.label
        )
      );
      flashStatus('Référence croisée retirée.');
    },
    [workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleAssignNodes = useCallback(
    (targetIds: string[], assignee: string, dueDate: string) => {
      const idSet = new Set(targetIds);
      if (idSet.size === 0) return;
      if (hasLockedNodeInIds(workflowTrees, idSet)) {
        flashStatus('Action bloquée : élément verrouillé par code PIN.');
        return;
      }
      pushUndoSnapshot('Assignation / Échéance');
      setWorkflowTrees((prev) =>
        assignNodesInTree(prev, idSet, assignee, dueDate, session.userSignature)
      );
      flashStatus(
        assignee.trim()
          ? `Assigné à ${assignee.trim()}${dueDate ? ` (échéance ${dueDate})` : ''}.`
          : 'Assignation effacée.'
      );
    },
    [workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleJumpToNode = useCallback(
    (targetId: string) => {
      const path = findNodePath(workflowTrees, targetId);
      if (path) {
        setWfExpandedIds((prev) => {
          const next = new Set(prev);
          path.slice(0, -1).forEach((p) => next.add(p.id));
          return next;
        });
      }
      setHighlightedNodeId(targetId);
    },
    [workflowTrees]
  );

  const handleNavigateCrossRef = useCallback(
    (targetId: string) => {
      const targetNode = findNodeById(workflowTrees, targetId);
      if (!targetNode) {
        flashStatus('Élément référencé introuvable dans l’arborescence.');
        return;
      }
      const path = findNodePath(workflowTrees, targetId);
      if (path) {
        setWfExpandedIds((prev) => {
          const next = new Set(prev);
          path.forEach((p) => next.add(p.id));
          return next;
        });
      }
      setHighlightedNodeId(targetNode.id);
      if (targetNode.nodeType !== 'root') {
        setWfCheckedIds(new Set([targetNode.id]));
      }
      const locked =
        isNodeLockedOrWithinLockedAncestor(workflowTrees, targetNode.id) ||
        Boolean(targetNode.locked);
      if (locked) {
        flashStatus(
          `Référence croisée sélectionnée : « ${targetNode.label} » (verrouillé par code PIN).`
        );
        return;
      }
      if (targetNode.nodeType !== 'root') {
        setIntegratedDataDoc(null);
        setIntegratedCollectionDoc(null);
        setOpenedWordDoc(targetNode);
        flashStatus(
          `Cross-référence ouverte : « ${targetNode.label} » (sélectionné et affiché).`
        );
      } else {
        flashStatus(`Cross-référence affichée : « ${targetNode.label} ».`);
      }
    },
    [workflowTrees, flashStatus]
  );

  const handleAddTodoTask = useCallback(
    (nodeId: string, input: NewTodoTaskInput) => {
      const res = addTodoTaskOnNode(workflowTrees, nodeId, input, session.userSignature);
      if (res.error) {
        flashStatus(res.error);
        return;
      }
      pushUndoSnapshot(`Tâche To-do « ${input.title} »`);
      setWorkflowTrees(res.trees);
      flashStatus(`Tâche planifiée (08h/j) : « ${input.title} ».`);
    },
    [workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleUpdateTodoTask = useCallback(
    (
      nodeId: string,
      taskId: string,
      patch: Partial<MissionTodoTask>,
      auditLabel = 'Tâche To-do mise à jour'
    ) => {
      const res = updateTodoTaskOnNode(
        workflowTrees,
        nodeId,
        taskId,
        patch,
        session.userSignature,
        auditLabel
      );
      if (res.error) {
        flashStatus(res.error);
        return;
      }
      pushUndoSnapshot(auditLabel);
      setWorkflowTrees(res.trees);
      flashStatus(auditLabel);
    },
    [workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleDeleteTodoTask = useCallback(
    (nodeId: string, taskId: string) => {
      const res = deleteTodoTaskOnNode(workflowTrees, nodeId, taskId, session.userSignature);
      if (res.error) {
        flashStatus(res.error);
        return;
      }
      pushUndoSnapshot('Suppression tâche To-do');
      setWorkflowTrees(res.trees);
      flashStatus('Tâche To-do supprimée.');
    },
    [workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleClockInTodoTask = useCallback(
    (nodeId: string, taskId: string) => {
      const res = clockInTodoTaskOnNode(workflowTrees, nodeId, taskId, session.userSignature);
      if (res.error) {
        flashStatus(res.error);
        return;
      }
      pushUndoSnapshot('Pointage début tâche');
      setWorkflowTrees(res.trees);
      flashStatus('Pointage début enregistré — tâche en cours.');
    },
    [workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleClockOutTodoTask = useCallback(
    (nodeId: string, taskId: string) => {
      const res = clockOutTodoTaskOnNode(workflowTrees, nodeId, taskId, session.userSignature);
      if (res.error) {
        flashStatus(res.error);
        return;
      }
      pushUndoSnapshot('Pointage fin tâche');
      setWorkflowTrees(res.trees);
      flashStatus('Pointage fin enregistré — écart horaire calculé.');
    },
    [workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleInjectPlanMissions = useCallback(
    (targetNodeId: string, count: number) => {
      const res = injectMissionsIntoPlanNode(
        workflowTrees,
        targetNodeId,
        count,
        session.userSignature
      );
      pushUndoSnapshot(`Injection ${res.injectedCount} missions Plan d’audit`);
      setWorkflowTrees(res.trees);
      if (res.targetNatureId) {
        setWfExpandedIds((prev) => {
          const next = new Set(prev);
          next.add(res.targetNatureId!);
          return next;
        });
      }
      flashStatus(
        `Plan annuel d’audit intégré : ${res.injectedCount} missions Industrie 2026 injectées (moy. 3 sem., 3 auditeurs).`
      );
    },
    [workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleUpdatePlanStepDates = useCallback(
    (
      stepNodeId: string,
      dateDebut: string,
      dateFin: string,
      dateFinReelle?: string
    ) => {
      pushUndoSnapshot('Mise à jour dates étape Plan d’audit');
      setWorkflowTrees((prev) =>
        updatePlanStepDatesInTree(
          prev,
          stepNodeId,
          dateDebut,
          dateFin,
          dateFinReelle,
          session.userSignature
        )
      );
      flashStatus(
        `Dates de l’étape mises à jour (${dateDebut} → ${dateFin}) — Gantts recalculés.`
      );
    },
    [session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleUpdatePlanMissionMeta = useCallback(
    (
      missionNodeId: string,
      patch: Partial<AuditPlanMissionMeta> & { titre?: string }
    ) => {
      pushUndoSnapshot('Modification fiche mission Plan d’audit');
      setWorkflowTrees((prev) =>
        updatePlanMissionMetaInTree(prev, missionNodeId, patch, session.userSignature)
      );
      flashStatus('Informations de la mission mises à jour dans le Plan annuel d’audit.');
    },
    [session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleCreatePlanMission = useCallback(
    (input: CreatePlanMissionInput, targetNodeId?: string): string | null => {
      const result = createPlanMissionInTree(
        workflowTrees,
        input,
        targetNodeId,
        session.userSignature
      );
      if (!result.createdMissionId) {
        if (result.error) flashStatus(result.error);
        return null;
      }
      pushUndoSnapshot('Ajout mission Plan annuel d’audit');
      setWorkflowTrees(result.trees);
      const path = findNodePath(result.trees, result.createdMissionId) || [];
      setWfExpandedIds((prev) => {
        const next = new Set(prev);
        path.forEach((p) => next.add(p.id));
        next.add(result.createdMissionId!);
        return next;
      });
      setHighlightedNodeId(result.createdMissionId);
      flashStatus(`Mission créée dans le Plan annuel d’audit (${input.code || input.titre}).`);
      return result.createdMissionId;
    },
    [workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleImportPlanMissionsBatch = useCallback(
    (
      inputs: CreatePlanMissionInput[],
      targetNodeId: string | undefined,
      mode: 'append' | 'replace'
    ): string | null => {
      const result = importPlanMissionsBatchInTree(
        workflowTrees,
        inputs,
        targetNodeId,
        mode,
        session.userSignature
      );
      if (result.importedCount === 0) {
        flashStatus(result.error || 'Aucune mission valide importée.');
        return null;
      }
      pushUndoSnapshot(
        mode === 'replace'
          ? `Remplacement Plan d’audit (${result.importedCount} missions)`
          : `Import Excel Plan d’audit (${result.importedCount} missions)`
      );
      setWorkflowTrees(result.trees);
      if (result.firstMissionId) {
        const path = findNodePath(result.trees, result.firstMissionId) || [];
        setWfExpandedIds((prev) => {
          const next = new Set(prev);
          path.forEach((p) => next.add(p.id));
          return next;
        });
        setHighlightedNodeId(result.firstMissionId);
      }
      flashStatus(
        `${result.importedCount} mission(s) intégrée(s) dans le Plan annuel d’audit.`
      );
      return result.firstMissionId;
    },
    [workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleDuplicatePlanMission = useCallback(
    (missionNodeId: string): string | null => {
      const result = duplicatePlanMissionInTree(
        workflowTrees,
        missionNodeId,
        session.userSignature
      );
      if (!result.duplicatedMissionId) {
        if (result.error) flashStatus(result.error);
        return null;
      }
      pushUndoSnapshot('Duplication mission Plan annuel d’audit');
      setWorkflowTrees(result.trees);
      const path = findNodePath(result.trees, result.duplicatedMissionId) || [];
      setWfExpandedIds((prev) => {
        const next = new Set(prev);
        path.forEach((p) => next.add(p.id));
        next.add(result.duplicatedMissionId!);
        return next;
      });
      setHighlightedNodeId(result.duplicatedMissionId);
      flashStatus('Mission dupliquée avec toutes ses phases, étapes et tâches.');
      return result.duplicatedMissionId;
    },
    [workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleInitializePlanExercice = useCallback(
    (opts: {
      rootId: string;
      year: string;
      reconductMissionIds?: string[];
      resetProgress?: boolean;
    }): { createdNatureId: string; reconductedCount: number } | null => {
      const result = initializeAuditPlanExerciceInTree(
        workflowTrees,
        opts,
        session.userSignature
      );
      if (result.error || !result.createdNatureId) {
        if (result.error) flashStatus(result.error);
        return null;
      }
      pushUndoSnapshot(`Initialisation Plan d’audit ${opts.year}`);
      setWorkflowTrees(result.trees);
      const path = findNodePath(result.trees, result.createdNatureId) || [];
      setWfExpandedIds((prev) => {
        const next = new Set(prev);
        next.add(opts.rootId);
        path.forEach((p) => next.add(p.id));
        next.add(result.createdNatureId);
        return next;
      });
      setHighlightedNodeId(result.createdNatureId);
      flashStatus(
        `Exercice ${opts.year} initialisé (${result.reconductedCount} mission(s) reconduite(s)).`
      );
      return {
        createdNatureId: result.createdNatureId,
        reconductedCount: result.reconductedCount,
      };
    },
    [workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleReallocateMissionTeam = useCallback(
    (
      missionNodeId: string,
      chefMission: string,
      auditeurs: string[],
      rebalanceTasks: boolean
    ) => {
      const result = reallocateMissionTeamInTree(
        workflowTrees,
        missionNodeId,
        chefMission,
        auditeurs,
        rebalanceTasks,
        session.userSignature
      );
      if (!result.updated) {
        if (result.error) flashStatus(result.error);
        return;
      }
      pushUndoSnapshot('Réallocation équipe mission Plan d’audit');
      setWorkflowTrees(result.trees);
      flashStatus(
        `Équipe mise à jour (Chef : ${chefMission} · ${auditeurs.length} auditeur(s)).`
      );
    },
    [workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleRescheduleMissionCascade = useCallback(
    (
      missionNodeId: string,
      opts: {
        mode: 'shift' | 'fit';
        newDateDebut: string;
        newDateFinPrevue?: string;
        shiftDays?: number;
        dureeSemaines?: number;
      }
    ) => {
      const result = rescheduleMissionCascadeInTree(
        workflowTrees,
        missionNodeId,
        opts,
        session.userSignature
      );
      if (!result.updated) {
        if (result.error) flashStatus(result.error);
        return;
      }
      pushUndoSnapshot('Replanification en cascade Plan d’audit');
      setWorkflowTrees(result.trees);
      flashStatus('Dates de la mission, phases, étapes et tâches recalculées en cascade.');
    },
    [workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleAddPlanStep = useCallback(
    (
      missionNodeId: string,
      phaseNodeId: string,
      input: {
        label: string;
        dateDebut: string;
        dateFin: string;
        assignee: string;
        crippNormRef?: string;
      }
    ): string | null => {
      const result = addPlanStepInTree(
        workflowTrees,
        missionNodeId,
        phaseNodeId,
        input,
        session.userSignature
      );
      if (!result.createdStepId) {
        if (result.error) flashStatus(result.error);
        return null;
      }
      pushUndoSnapshot('Ajout étape mission Plan d’audit');
      setWorkflowTrees(result.trees);
      setWfExpandedIds((prev) => {
        const next = new Set(prev);
        next.add(missionNodeId);
        next.add(phaseNodeId);
        next.add(result.createdStepId!);
        return next;
      });
      flashStatus(`Étape « ${input.label} » ajoutée à la mission.`);
      return result.createdStepId;
    },
    [workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleUpdatePlanStep = useCallback(
    (
      stepNodeId: string,
      patch: {
        label?: string;
        assignee?: string;
        dateDebut?: string;
        dateFin?: string;
        dateFinReelle?: string;
        progressionPct?: number;
      }
    ) => {
      const result = updatePlanStepInTree(
        workflowTrees,
        stepNodeId,
        patch,
        session.userSignature
      );
      if (!result.updated) {
        if (result.error) flashStatus(result.error);
        return;
      }
      pushUndoSnapshot('Modification étape mission Plan d’audit');
      setWorkflowTrees(result.trees);
      flashStatus('Étape de mission mise à jour.');
    },
    [workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleDeletePlanStep = useCallback(
    (stepNodeId: string) => {
      const result = deletePlanStepInTree(workflowTrees, stepNodeId);
      if (!result.deletedLabel) {
        if (result.error) flashStatus(result.error);
        return;
      }
      pushUndoSnapshot('Suppression étape mission Plan d’audit');
      setWorkflowTrees(result.trees);
      flashStatus(`Étape « ${result.deletedLabel} » supprimée.`);
    },
    [workflowTrees, pushUndoSnapshot, flashStatus]
  );

  const handleReorderPlanStep = useCallback(
    (phaseNodeId: string, stepNodeId: string, direction: 'up' | 'down') => {
      pushUndoSnapshot('Réordonnancement étape Plan d’audit');
      setWorkflowTrees((prev) =>
        reorderPlanStepInTree(prev, phaseNodeId, stepNodeId, direction)
      );
    },
    [pushUndoSnapshot]
  );

  const handleAddPlanRubrique = useCallback(
    (input: {
      label: string;
      multiline?: boolean;
      initialValueForCurrent?: string;
      missionNodeId?: string;
    }) => {
      const cleanLabel = input.label.trim();
      if (!cleanLabel) return;
      const slug = cleanLabel
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 32);
      const key = `${slug || 'rub_plan'}_${Date.now().toString(36)}`;
      const newRubrique: AuditPlanCustomRubrique = {
        id: `pa-rub-${Date.now().toString(36)}`,
        key,
        label: cleanLabel,
        header: cleanLabel,
        multiline: input.multiline,
      };
      setPlanCustomRubriques((prev) => [...prev, newRubrique]);
      if (input.initialValueForCurrent && input.missionNodeId) {
        pushUndoSnapshot('Ajout rubrique personnalisée Plan d’audit');
        setWorkflowTrees((prev) =>
          updatePlanMissionMetaInTree(
            prev,
            input.missionNodeId!,
            { customFields: { [key]: input.initialValueForCurrent! } },
            session.userSignature
          )
        );
      }
      flashStatus(`Rubrique « ${cleanLabel} » ajoutée à toutes les missions du Plan.`);
    },
    [session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleSortPlanMissions = useCallback(
    (
      field: AuditPlanSortField,
      direction: AuditPlanSortDirection,
      scopeNodeId?: string
    ) => {
      pushUndoSnapshot(`Tri des missions Plan d’audit (${field})`);
      setWorkflowTrees((prev) =>
        sortPlanMissionsInTrees(prev, field, direction, scopeNodeId)
      );
      flashStatus(`Missions du Plan d’audit triées (${field} · ${direction}).`);
    },
    [pushUndoSnapshot, flashStatus]
  );

  const handleUpdateRecoMeta = useCallback(
    (recoNodeId: string, patch: Partial<RecoSourceMetadata>) => {
      pushUndoSnapshot('Modification fiche Suivi Recos');
      setWorkflowTrees((prev) =>
        updateRecoMetaInTree(prev, recoNodeId, patch, session.userSignature)
      );
      flashStatus('Informations de la recommandation mises à jour.');
    },
    [session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleAddBlankReco = useCallback(
    (targetNodeId?: string): string | null => {
      const result = addBlankRecoInTree(
        workflowTrees,
        targetNodeId,
        session.userSignature
      );
      if (!result.createdNodeId) return null;
      pushUndoSnapshot('Ajout recommandation (vierge)');
      setWorkflowTrees(result.trees);
      const path = findNodePath(result.trees, result.createdNodeId) || [];
      setWfExpandedIds((prev) => {
        const next = new Set(prev);
        path.forEach((p) => next.add(p.id));
        next.add(result.createdNodeId!);
        return next;
      });
      setHighlightedNodeId(result.createdNodeId);
      flashStatus('Nouvelle recommandation ajoutée.');
      return result.createdNodeId;
    },
    [workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleDuplicateReco = useCallback(
    (recoNodeId: string): string | null => {
      const result = duplicateRecoInTree(
        workflowTrees,
        recoNodeId,
        session.userSignature
      );
      if (!result.duplicatedNodeId) return null;
      pushUndoSnapshot('Duplication recommandation');
      setWorkflowTrees(result.trees);
      const path = findNodePath(result.trees, result.duplicatedNodeId) || [];
      setWfExpandedIds((prev) => {
        const next = new Set(prev);
        path.forEach((p) => next.add(p.id));
        next.add(result.duplicatedNodeId!);
        return next;
      });
      setHighlightedNodeId(result.duplicatedNodeId);
      flashStatus('Recommandation dupliquée avec sa collection de preuves.');
      return result.duplicatedNodeId;
    },
    [workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleDeleteRecos = useCallback(
    (recoNodeIds: string[]): string | null => {
      const result = deleteRecosInTree(workflowTrees, recoNodeIds);
      if (result.deletedLabels.length === 0) {
        if (result.skippedLockedCount > 0) {
          flashStatus('Suppression bloquée : recommandation verrouillée par code PIN.');
        }
        return result.nextRecoNodeId;
      }
      pushUndoSnapshot(`Suppression de ${result.deletedLabels.length} recommandation(s)`);
      setWorkflowTrees(result.trees);
      setWfCheckedIds((prev) => {
        const next = new Set(prev);
        recoNodeIds.forEach((id) => next.delete(id));
        return next;
      });
      if (result.nextRecoNodeId) {
        const path = findNodePath(result.trees, result.nextRecoNodeId) || [];
        setWfExpandedIds((prev) => {
          const next = new Set(prev);
          path.forEach((p) => next.add(p.id));
          return next;
        });
        setHighlightedNodeId(result.nextRecoNodeId);
      }
      flashStatus(
        `${result.deletedLabels.length} recommandation(s) supprimée(s).`
      );
      return result.nextRecoNodeId;
    },
    [workflowTrees, pushUndoSnapshot, flashStatus]
  );

  const handleImportRecosBatch = useCallback(
    (
      records: RecoSourceMetadata[],
      targetNodeId: string | undefined,
      mode: 'append' | 'replace'
    ): string | null => {
      const result = importRecosBatchInTree(
        workflowTrees,
        records,
        targetNodeId,
        mode,
        session.userSignature
      );
      if (result.importedCount === 0) {
        flashStatus('Aucune recommandation valide importée.');
        return null;
      }
      pushUndoSnapshot(
        mode === 'replace'
          ? `Remplacement (${result.importedCount} recos)`
          : `Intégration (${result.importedCount} recos)`
      );
      setWorkflowTrees(result.trees);
      if (result.firstCreatedNodeId) {
        const path = findNodePath(result.trees, result.firstCreatedNodeId) || [];
        setWfExpandedIds((prev) => {
          const next = new Set(prev);
          path.forEach((p) => next.add(p.id));
          return next;
        });
        setHighlightedNodeId(result.firstCreatedNodeId);
      }
      flashStatus(
        `${result.importedCount} recommandation(s) intégrée(s) dans Suivi des recos.`
      );
      return result.firstCreatedNodeId;
    },
    [workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleBatchUpdateRecosStatus = useCallback(
    (
      recoNodeIds: string[],
      nextStatut: 'Non réalisé' | 'En attente' | 'Reporté' | 'Réalisé',
      note?: string
    ) => {
      const result = batchUpdateRecosStatusInTree(
        workflowTrees,
        recoNodeIds,
        nextStatut,
        session.userSignature,
        note
      );
      if (result.updatedCount === 0) {
        if (result.skippedLockedCount > 0) {
          flashStatus('Mise à jour bloquée : recommandation verrouillée par PIN.');
        }
        return;
      }
      pushUndoSnapshot(`Statut recos → ${nextStatut}`);
      setWorkflowTrees(result.trees);
      flashStatus(
        `${result.updatedCount} recommandation(s) passée(s) au statut « ${nextStatut} ».`
      );
    },
    [workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleRecordRecoDelayReport = useCallback(
    (
      recoNodeId: string,
      input: {
        reportDelai: string;
        motif: string;
        validator: string;
        setStatusReporte: boolean;
      }
    ) => {
      const result = recordRecoDelayReportInTree(
        workflowTrees,
        recoNodeId,
        input,
        session.userSignature
      );
      if (!result.updated) return;
      pushUndoSnapshot(`Report délai → ${input.reportDelai}`);
      setWorkflowTrees(result.trees);
      flashStatus(`Report de délai enregistré (${input.reportDelai}).`);
    },
    [workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleAddRecoRubrique = useCallback(
    (input: {
      label: string;
      multiline?: boolean;
      initialValueForCurrent?: string;
      recoNodeId: string;
    }) => {
      const cleanLabel = input.label.trim();
      if (!cleanLabel) return;
      const slug = cleanLabel
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 32);
      const key = `${slug || 'rub_reco'}_${Date.now().toString(36)}`;
      const newRubrique: RecoCustomRubrique = {
        id: `sr-rub-${Date.now().toString(36)}`,
        key,
        label: cleanLabel,
        header: cleanLabel,
        multiline: input.multiline,
      };
      setRecoCustomRubriques((prev) => [...prev, newRubrique]);
      if (input.initialValueForCurrent && input.recoNodeId) {
        pushUndoSnapshot('Ajout rubrique personnalisée Suivi Recos');
        setWorkflowTrees((prev) =>
          updateRecoMetaInTree(
            prev,
            input.recoNodeId,
            { customFields: { [key]: input.initialValueForCurrent! } },
            session.userSignature
          )
        );
      }
      flashStatus(`Rubrique « ${cleanLabel} » ajoutée à toutes les recommandations.`);
    },
    [session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleTransferOrReassignRecos = useCallback(
    (
      recoNodeIds: string[],
      opts: {
        destinationNodeId?: string;
        responsable?: string;
        emailAudite?: string;
        emailAuditeur?: string;
      }
    ) => {
      const result = transferOrReassignRecosInTree(
        workflowTrees,
        recoNodeIds,
        opts,
        session.userSignature
      );
      if (result.updatedCount === 0) {
        flashStatus('Transfert ignoré : recommandation verrouillée ou introuvable.');
        return;
      }
      pushUndoSnapshot('Transfert / Réaffectation reco');
      setWorkflowTrees(result.trees);
      if (recoNodeIds[0]) {
        const path = findNodePath(result.trees, recoNodeIds[0]) || [];
        setWfExpandedIds((prev) => {
          const next = new Set(prev);
          path.forEach((p) => next.add(p.id));
          return next;
        });
        setHighlightedNodeId(recoNodeIds[0]);
      }
      flashStatus(
        `${result.updatedCount} recommandation(s) mise(s) à jour (${result.movedCount} déplacée(s)).`
      );
    },
    [workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleCloseAndLockReco = useCallback(
    (
      recoNodeId: string,
      opts: { pin?: string; closingNote?: string; bypassProofCheck?: boolean }
    ): { closed: boolean; error?: string } => {
      const result = closeAndLockRecoInTree(
        workflowTrees,
        recoNodeId,
        opts,
        session.userSignature
      );
      if (!result.closed) {
        return { closed: false, error: result.error };
      }
      pushUndoSnapshot('Clôture probante recommandation');
      setWorkflowTrees(result.trees);
      flashStatus(
        `Recommandation clôturée en « Réalisé »${opts.pin ? ' et verrouillée par PIN' : ''}.`
      );
      return { closed: true };
    },
    [workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleSortRecos = useCallback(
    (field: RecoSortField, direction: RecoSortDirection, scopeNodeId?: string) => {
      pushUndoSnapshot(`Tri des recos (${field})`);
      setWorkflowTrees((prev) => sortRecosInTrees(prev, field, direction, scopeNodeId));
      flashStatus(`Recommandations triées dans l’arborescence (${field} · ${direction}).`);
    },
    [pushUndoSnapshot, flashStatus]
  );

  const handleFindOrCreateRecoCollection = useCallback(
    (recoNodeId: string): string | null => {
      const res = findOrCreateRecoCollectionInTree(
        workflowTrees,
        recoNodeId,
        session.userSignature
      );
      if (!res.collectionId) return null;
      if (res.trees !== workflowTrees) {
        pushUndoSnapshot('Création collection preuves Reco');
        setWorkflowTrees(res.trees);
      }
      setWfExpandedIds((prev) => {
        const next = new Set(prev);
        next.add(recoNodeId);
        next.add(res.collectionId!);
        return next;
      });
      return res.collectionId;
    },
    [workflowTrees, session.userSignature, pushUndoSnapshot]
  );

  const handleImportProofToReco = useCallback(
    async (recoNodeId: string, files: FileList) => {
      if (!recoNodeId || files.length === 0) return;
      if (isNodeLockedOrWithinLockedAncestor(workflowTrees, recoNodeId)) {
        flashStatus('Dépôt de preuve bloqué : recommandation verrouillée par PIN.');
        return;
      }
      const { trees: ensuredTrees, collectionId } = findOrCreateRecoCollectionInTree(
        workflowTrees,
        recoNodeId,
        session.userSignature
      );
      if (!collectionId) return;
      try {
        const { nodes: importedNodes, restoredWordBodies } = await parseImportedFiles(
          files,
          session.userSignature,
          session.email
        );
        if (importedNodes.length === 0) {
          flashStatus('Aucun fichier valide sélectionné comme preuve.');
          return;
        }
        pushUndoSnapshot('Dépôt preuve(s) dans collection Reco');
        setWorkflowTrees(
          sortExercicesChronologically(
            insertNodesAtTarget(ensuredTrees, collectionId, importedNodes)
          )
        );
        if (Object.keys(restoredWordBodies).length > 0) {
          setWordBodies((prev) => ({ ...prev, ...restoredWordBodies }));
        }
        setWfExpandedIds((prev) => {
          const next = new Set(prev);
          const path = findNodePath(ensuredTrees, collectionId);
          path?.forEach((p) => next.add(p.id));
          next.add(recoNodeId);
          next.add(collectionId);
          return next;
        });
        setHighlightedNodeId(importedNodes[0].id);
        flashStatus(
          `${importedNodes.length} pièce(s) justificative(s) déposée(s) dans la collection.`
        );
      } catch {
        flashStatus("Impossible d'importer cette pièce justificative.");
      }
    },
    [workflowTrees, session.userSignature, session.email, pushUndoSnapshot, flashStatus]
  );

  const handleUpdateRiskMeta = useCallback(
    (riskNodeId: string, patch: Partial<RiskManagementMetadata>) => {
      pushUndoSnapshot('Modification fiche Risk management');
      setWorkflowTrees((prev) =>
        updateRiskMetaInTree(prev, riskNodeId, patch, session.userSignature)
      );
      flashStatus('Informations du risque mises à jour dans la cartographie.');
    },
    [session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleAddRisk = useCallback(
    (targetNodeId?: string): string | null => {
      const result = addBlankRiskInTree(
        workflowTrees,
        targetNodeId,
        session.userSignature
      );
      if (!result.createdNodeId) return null;
      pushUndoSnapshot('Ajout risque (fiche vierge)');
      setWorkflowTrees(result.trees);
      const path = findNodePath(result.trees, result.createdNodeId) || [];
      setWfExpandedIds((prev) => {
        const next = new Set(prev);
        path.forEach((p) => next.add(p.id));
        return next;
      });
      setHighlightedNodeId(result.createdNodeId);
      flashStatus('Nouveau risque ajouté (page de détail vierge créée).');
      return result.createdNodeId;
    },
    [workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleDeleteRisk = useCallback(
    (riskNodeId: string): string | null => {
      const result = deleteRiskInTree(workflowTrees, riskNodeId);
      if (!result.deletedLabel) return result.nextRiskNodeId;
      pushUndoSnapshot('Suppression risque');
      setWorkflowTrees(result.trees);
      if (result.nextRiskNodeId) {
        const path = findNodePath(result.trees, result.nextRiskNodeId) || [];
        setWfExpandedIds((prev) => {
          const next = new Set(prev);
          path.forEach((p) => next.add(p.id));
          return next;
        });
        setHighlightedNodeId(result.nextRiskNodeId);
      }
      flashStatus(
        `Risque supprimé (« ${result.deletedLabel} »)${
          result.nextRiskNodeId ? ' — redirection vers le risque suivant.' : '.'
        }`
      );
      return result.nextRiskNodeId;
    },
    [workflowTrees, pushUndoSnapshot, flashStatus]
  );

  const handleDuplicateRisk = useCallback(
    (riskNodeId: string): string | null => {
      const result = duplicateRiskInTree(
        workflowTrees,
        riskNodeId,
        session.userSignature
      );
      if (!result.duplicatedNodeId) return null;
      pushUndoSnapshot('Duplication risque');
      setWorkflowTrees(result.trees);
      const path = findNodePath(result.trees, result.duplicatedNodeId) || [];
      setWfExpandedIds((prev) => {
        const next = new Set(prev);
        path.forEach((p) => next.add(p.id));
        return next;
      });
      setHighlightedNodeId(result.duplicatedNodeId);
      flashStatus('Risque dupliqué dans la cartographie.');
      return result.duplicatedNodeId;
    },
    [workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleTransferRisk = useCallback(
    (riskNodeId: string, destinationDirectionNodeId: string): boolean => {
      const result = transferRiskInTree(
        workflowTrees,
        riskNodeId,
        destinationDirectionNodeId,
        session.userSignature
      );
      if (!result.transferred) return false;
      pushUndoSnapshot('Transfert risque');
      setWorkflowTrees(result.trees);
      const path = findNodePath(result.trees, riskNodeId) || [];
      setWfExpandedIds((prev) => {
        const next = new Set(prev);
        path.forEach((p) => next.add(p.id));
        return next;
      });
      setHighlightedNodeId(riskNodeId);
      flashStatus('Risque transféré vers la destination sélectionnée.');
      return true;
    },
    [workflowTrees, session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleAddRiskRubrique = useCallback(
    (input: {
      label: string;
      multiline?: boolean;
      initialValueForCurrent?: string;
      riskNodeId: string;
    }) => {
      const cleanLabel = input.label.trim();
      if (!cleanLabel) return;
      const slug = cleanLabel
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 32);
      const key = `${slug || 'rubrique'}_${Date.now().toString(36)}`;
      const newRubrique: RiskCustomRubrique = {
        id: `rm-rub-${Date.now().toString(36)}`,
        key,
        label: cleanLabel,
        header: cleanLabel,
        multiline: input.multiline,
      };
      setRiskCustomRubriques((prev) => [...prev, newRubrique]);
      if (input.initialValueForCurrent && input.riskNodeId) {
        pushUndoSnapshot('Ajout rubrique globale Risk management');
        setWorkflowTrees((prev) =>
          updateRiskMetaInTree(
            prev,
            input.riskNodeId,
            { customFields: { [key]: input.initialValueForCurrent! } },
            session.userSignature
          )
        );
      }
      flashStatus(`Rubrique « ${cleanLabel} » ajoutée à l’ensemble des risques.`);
    },
    [session.userSignature, pushUndoSnapshot, flashStatus]
  );

  const handleSortRisks = useCallback(
    (field: RiskSortField, direction: RiskSortDirection, scopeNodeId?: string) => {
      pushUndoSnapshot(`Tri des risques (${field})`);
      setWorkflowTrees((prev) => sortRisksInTrees(prev, field, direction, scopeNodeId));
      flashStatus(`Risques triés dans l’arborescence (${field} · ${direction}).`);
    },
    [pushUndoSnapshot, flashStatus]
  );

  const handleInitClient = useCallback(() => {
    setSession(INITIAL_CLIENT_SESSION);
    setWorkflowTrees(createInitialWorkflowTrees());
    flashStatus('Client initialisé : 10 workflows standard et clés API restaurés.');
  }, [flashStatus]);

  const handleClearClientKeys = useCallback(() => {
    setSession((prev) => ({
      ...prev,
      userApiKey: '',
      teamApiKey: '',
      userWorkflowVisible: false,
      teamWorkflowVisible: false,
      serviceAuditWorkflowVisible: true,
    }));
    setWfCheckedIds(new Set());
    setActivatedSourceIds([]);
    flashStatus('Clés API effacées du front-end (données conservées côté serveur).');
  }, [flashStatus]);

  // Handlers Chat Workspace
  const handleAppendTemplate = useCallback((templateId: string) => {
    const tpl = SAMPLE_AUDIT_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    const now = new Date();
    const timestamp = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    setMessages((prev) => [
      ...prev,
      { ...tpl.message, id: `msg-${Date.now()}`, timestamp },
    ]);
  }, []);

  const handleSendChatPrompt = useCallback(
    (promptText: string, attachedItems: ChatIntegratedItem[]) => {
      const now = new Date();
      const timestamp = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const primaryItem = attachedItems[0] ?? null;
      const contextLabels = attachedItems.map((it) => it.label).join(' ');
      const lower = `${promptText} ${contextLabels}`.toLowerCase();

      let etape = 'Programme de travail';
      let norme = 'Norme 13.6 — Programme de travail';
      let ref = `PRG-${Math.floor(100 + Math.random() * 900)}`;

      if (lower.includes('frap') || lower.includes('problème') || lower.includes('anomalie')) {
        etape = 'FRAP';
        norme = 'Norme 14.3 — Communication des résultats';
        ref = `FRAP-${Math.floor(100 + Math.random() * 900)}`;
      } else if (lower.includes('risque') || lower.includes('carto')) {
        etape = 'Cartographie des risques';
        norme = 'Norme 13.2 — Évaluation des risques';
        ref = `RISK-${Math.floor(100 + Math.random() * 900)}`;
      } else if (lower.includes('qci') || lower.includes('contrôle')) {
        etape = 'Questionnaire de contrôle interne';
        norme = 'Norme 13.4 — Critères d’évaluation';
        ref = `QCI-${Math.floor(100 + Math.random() * 900)}`;
      } else if (lower.includes('rapport final')) {
        etape = 'Rapport final';
        norme = 'Norme 15.1 — Communication finale';
        ref = `RF-${Math.floor(100 + Math.random() * 900)}`;
      }

      const resolvedDocCount = attachedItems.reduce((sum, item) => {
        if (item.kind === 'document') return sum + 1;
        const node = findNodeById(workflowTrees, item.nodeId);
        return sum + (node ? Math.max(item.docCount, collectDocumentsInNode(node).length) : item.docCount);
      }, 0);

      const userMsg: AuditChatMessage = {
        id: `msg-u-${Date.now()}`,
        role: 'user',
        author: `${session.userSignature} · ${session.email}`,
        timestamp,
        content: promptText,
        attachments: attachedItems.length > 0 ? [...attachedItems] : undefined,
      };

      const summaryRows: string[][] =
        attachedItems.length > 0
          ? attachedItems.map((item, idx) => {
              const node = findNodeById(workflowTrees, item.nodeId);
              const count =
                item.kind === 'document'
                  ? 1
                  : node
                  ? collectDocumentsInNode(node).length
                  : item.docCount;
              const typeBadge =
                item.kind === 'collection'
                  ? `Collection (${count} doc.)`
                  : item.kind === 'dossier'
                  ? `Dossier (${count} doc.)`
                  : `Document (${(item.sourceDocFormat || 'docx').toUpperCase()})`;
              return [
                item.phase || etape,
                norme,
                `${item.label} · ${typeBadge}`,
                `${ref}-${idx + 1}`,
              ];
            })
          : [[etape, norme, 'Conversation nod n8n', ref]];

      const assistantMsg: AuditChatMessage = {
        id: `msg-a-${Date.now() + 1}`,
        role: 'assistant',
        author: 'Assistant Mission Audit',
        timestamp,
        content:
          attachedItems.length > 0
            ? `Analyse consolidée effectuée sur ${attachedItems.length} contexte(s) intégré(s) (${resolvedDocCount} document(s) navigable(s) dans le panneau latéral droit) :`
            : `Synthèse générée pour votre requête « ${promptText} » :`,
        table: {
          caption:
            attachedItems.length > 0
              ? `${etape} — ${primaryItem?.label}${attachedItems.length > 1 ? ` (+${attachedItems.length - 1})` : ''}`
              : `${etape} — ${ref}`,
          headers: ['Etape de mission', 'Norme', 'Source intégrée', 'Reference'],
          rows: summaryRows,
        },
      };

      setMessages((prev) => [...prev, userMsg, assistantMsg]);
      setAttachedChatItems([]);
    },
    [workflowTrees, session.userSignature, session.email]
  );

  const handleSendMissionStepToChat = useCallback(
    (stepNode: WorkflowTreeNode, tables: ParsedBaseTable[]) => {
      if (isNodeLockedOrWithinLockedAncestor(workflowTrees, stepNode.id) || stepNode.locked) {
        flashStatus('Envoi bloqué : étape verrouillée par code PIN.');
        return;
      }
      const now = new Date();
      const timestamp = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const fmtPayload = buildFormatageDataForNode(stepNode);

      const userMsg: AuditChatMessage = {
        id: `msg-u-step-${Date.now()}`,
        role: 'user',
        author: `${session.userSignature} · ${session.email}`,
        timestamp,
        content: `Ouvrir étape de mission : ${stepNode.label} (${fmtPayload.phase} · ${fmtPayload.formatLabel})`,
      };

      const tableMessages: AuditChatMessage[] = tables.map((tbl, idx) => ({
        id: `msg-a-step-${Date.now()}-${idx}`,
        role: 'assistant',
        author: 'E-audit / Formatage data (SQLite v17)',
        timestamp,
        content:
          idx === 0
            ? `[Formatage data · Type ${fmtPayload.formatType}] ${stepNode.label} — ${tbl.title} (${fmtPayload.norme})`
            : `${stepNode.label} — ${tbl.title} :`,
        table: {
          caption: `${stepNode.label} · ${tbl.title} (${fmtPayload.reference})`,
          headers: tbl.headers,
          rows: tbl.rows,
        },
      }));

      setMessages((prev) => [...prev, userMsg, ...tableMessages]);
      appendMessageToSqliteChat(
        stepNode.sqliteConversationId || 'conv_tres_2026_mission',
        'user_admin_oha',
        `### ${stepNode.label} (${fmtPayload.formatLabel})`,
        tables,
        {
          workflowId: stepNode.id,
          executionId: `exec_${Date.now()}`,
          stepKey: fmtPayload.stepKey,
          formatType: fmtPayload.formatType,
          reference: fmtPayload.reference,
          nodeId: stepNode.id,
        }
      );

      setActiveTab('workspace');
      setIsRightMenuOpen(false);
      flashStatus(
        `Étape « ${stepNode.label} » (${tables.length} table(s)) intégrée dans le Chat et enregistrée dans SQLite v17.`
      );
    },
    [workflowTrees, session.userSignature, session.email, flashStatus]
  );

  const ownerActorLabel = useMemo(
    () => `Propriétaire (${session.userSignature})`,
    [session.userSignature]
  );

  const collectStepTablesForSubtree = useCallback(
    (rootNode: WorkflowTreeNode): Record<string, ParsedBaseTable[]> => {
      const db = loadEAuditSqliteDb(session);
      const map: Record<string, ParsedBaseTable[]> = {};
      const walk = (n: WorkflowTreeNode) => {
        if (n.nodeType === 'document' && resolveMissionStepClassification(n).isStep) {
          map[n.id] = getStepTablesFromSqlite(db, n, session.client).tables;
        }
        n.children?.forEach(walk);
      };
      walk(rootNode);
      return map;
    },
    [session]
  );

  const collectStepDocumentsForSubtree = useCallback(
    (rootNode: WorkflowTreeNode): Record<string, MissionStepDocumentData> => {
      const db = loadEAuditSqliteDb(session);
      const map: Record<string, MissionStepDocumentData> = {};
      const walk = (n: WorkflowTreeNode) => {
        if (n.nodeType === 'document') {
          const doc = getStepDocumentFromSqlite(db, n);
          if (doc) map[n.id] = doc;
        }
        n.children?.forEach(walk);
      };
      walk(rootNode);
      return map;
    },
    [session]
  );

  const collectWordBodiesForSubtree = useCallback(
    (rootNode: WorkflowTreeNode): Record<string, string> => {
      const ids = collectSubtreeNodeIds(rootNode);
      const map: Record<string, string> = {};
      ids.forEach((id) => {
        if (typeof wordBodies[id] === 'string') {
          map[id] = wordBodies[id];
        }
      });
      return map;
    },
    [wordBodies]
  );

  const buildRecoSnapshotList = useCallback(
    (
      scopeRootId:
        | 'root-workflow'
        | 'root-team-workflow'
        | 'root-service-audit-risques' = 'root-workflow'
    ): SharedRecoRowSnapshot[] => {
      return extractRecoAnalyticsRows(workflowTrees, scopeRootId).map((r) => ({
        nodeId: r.node.id,
        label: r.node.label,
        status: r.node.status || 'todo',
        missionLabel: r.missionLabel,
        exerciceLabel: r.exerciceLabel,
        record: r.record,
      }));
    },
    [workflowTrees]
  );

  const handleOpenShareForMissionStep = useCallback(
    async (stepNode: WorkflowTreeNode, currentTables?: ParsedBaseTable[]) => {
      const db = loadEAuditSqliteDb(session);
      const tables =
        currentTables && currentTables.length > 0
          ? currentTables
          : getStepTablesFromSqlite(db, stepNode, session.client).tables;
      const token = deterministicTokenForTarget(
        'mission-step',
        session.userSignature,
        stepNode.id
      );

      const existingRoom = await fetchShareRoom(token);
      const missionContainer = findMissionContainerForStep(workflowTrees, stepNode.id);
      const hasExistingValidation = Boolean(existingRoom?.phasesValidatedAt);
      const includeWorkflow = hasExistingValidation
        ? Boolean(existingRoom?.includeMissionWorkflow)
        : existingRoom?.includeMissionWorkflow;
      const initialAllowedPhases = hasExistingValidation
        ? existingRoom?.allowedPhases ?? EMPTY_SHARED_PHASES
        : existingRoom?.allowedPhases;

      const filteredMissionTree =
        includeWorkflow && missionContainer
          ? filterMissionTreeForStepAndPhases(
              missionContainer,
              stepNode.id,
              initialAllowedPhases
            )
          : undefined;

      const tablesByNodeId: Record<string, ParsedBaseTable[]> = {
        ...(filteredMissionTree
          ? collectStepTablesForSubtree(filteredMissionTree)
          : {}),
        [stepNode.id]: tables,
      };
      const sharedWordBodies = filteredMissionTree
        ? collectWordBodiesForSubtree(filteredMissionTree)
        : undefined;
      const stepDoc = getStepDocumentFromSqlite(db, stepNode);
      const stepDocumentsByNodeId: Record<string, MissionStepDocumentData> = {
        ...(filteredMissionTree ? collectStepDocumentsForSubtree(filteredMissionTree) : {}),
        ...(stepDoc ? { [stepNode.id]: stepDoc } : {}),
      };

      const stepSubtitle = missionContainer
        ? `${stepNode.missionPhase || 'Étape de mission'} · ${missionContainer.label}`
        : stepNode.missionPhase || 'Étape de mission';

      const room = await createOrSyncShareRoom({
        token,
        active: existingRoom?.active ?? true,
        allowEdit: existingRoom?.allowEdit ?? true,
        shareType: 'mission-step',
        title: stepNode.label,
        subtitle: stepSubtitle,
        ownerName: session.userSignature,
        ownerEmail: session.email,
        ownerSignature: session.userSignature,
        clientName: session.client,
        workflowThemeId,
        nodeId: stepNode.id,
        node: stepNode,
        includeMissionWorkflow: includeWorkflow,
        missionRootNodeId: missionContainer?.id ?? existingRoom?.missionRootNodeId,
        missionTree: filteredMissionTree,
        allowedPhases: initialAllowedPhases,
        phasesValidatedAt: existingRoom?.phasesValidatedAt,
        wordBodies: sharedWordBodies,
        tablesByNodeId,
        stepDocumentsByNodeId,
        recoUpdatesByNodeId: {},
        lastModifiedBy: ownerActorLabel,
      });
      appliedShareTimestampsRef.current[room.token] = room.updatedAt;
      setShareModalRoom(room);
      setIsShareModalOpen(true);
    },
    [
      session,
      ownerActorLabel,
      workflowThemeId,
      workflowTrees,
      collectStepTablesForSubtree,
      collectStepDocumentsForSubtree,
      collectWordBodiesForSubtree,
    ]
  );

  const handleOpenShareForSuiviRecos = useCallback(
    async (
      scopeRootId:
        | 'root-workflow'
        | 'root-team-workflow'
        | 'root-service-audit-risques' = 'root-workflow'
    ) => {
      const snapshot = buildRecoSnapshotList(scopeRootId);
      const token = deterministicTokenForTarget(
        'suivi-recos',
        session.userSignature,
        scopeRootId
      );
      const room = await createOrSyncShareRoom({
        token,
        active: true,
        allowEdit: true,
        shareType: 'suivi-recos',
        title: 'Suivi des Recommandations',
        subtitle:
          scopeRootId === 'root-team-workflow'
            ? 'Team Workflow · Auditeurs & Opérationnels'
            : scopeRootId === 'root-service-audit-risques'
            ? 'Workflow service audit & risques · Auditeurs & Opérationnels'
            : 'Workflow Personnel · Auditeurs & Opérationnels',
        ownerName: session.userSignature,
        ownerEmail: session.email,
        ownerSignature: session.userSignature,
        clientName: session.client,
        workflowThemeId,
        nodeId: scopeRootId,
        tablesByNodeId: {},
        recoUpdatesByNodeId: {},
        recoRowsSnapshot: snapshot,
        lastModifiedBy: ownerActorLabel,
      });
      appliedShareTimestampsRef.current[room.token] = room.updatedAt;
      setShareModalRoom(room);
      setIsShareModalOpen(true);
    },
    [buildRecoSnapshotList, session, workflowThemeId, ownerActorLabel]
  );

  const handleOpenShareForWorkflowNode = useCallback(
    async (targetNode: WorkflowTreeNode) => {
      if (resolveMissionStepClassification(targetNode).isStep) {
        await handleOpenShareForMissionStep(targetNode);
        return;
      }
      if (targetNode.natureId === 'suivi-recos') {
        const rootNodeId = findNodePath(workflowTrees, targetNode.id)?.[0]?.id;
        const resolvedScope:
          | 'root-workflow'
          | 'root-team-workflow'
          | 'root-service-audit-risques' =
          rootNodeId === ROOT_TEAM_WORKFLOW_ID || targetNode.id.startsWith('team-')
            ? 'root-team-workflow'
            : rootNodeId === ROOT_SERVICE_AUDIT_ID || targetNode.id.startsWith('sar-')
            ? 'root-service-audit-risques'
            : 'root-workflow';
        await handleOpenShareForSuiviRecos(resolvedScope);
        return;
      }

      const token = deterministicTokenForTarget(
        'workflow-dossier',
        session.userSignature,
        targetNode.id
      );
      const existingRoom = await fetchShareRoom(token);
      const isPhased = subtreeContainsPhaseNodes(targetNode);
      const initialAllowedPhases: SharedPhasesConfig | undefined =
        existingRoom?.allowedPhases ?? (isPhased ? EMPTY_SHARED_PHASES : undefined);

      const filteredNode = filterNodeByAllowedPhases(targetNode, initialAllowedPhases);
      const tablesByNodeId = collectStepTablesForSubtree(filteredNode);
      const stepDocumentsByNodeId = collectStepDocumentsForSubtree(filteredNode);
      const sharedWordBodies = collectWordBodiesForSubtree(filteredNode);

      const room = await createOrSyncShareRoom({
        token,
        active: existingRoom?.active ?? true,
        allowEdit: existingRoom?.allowEdit ?? true,
        shareType: 'workflow-dossier',
        title: targetNode.label,
        subtitle: 'Workflow collaboratif · Étapes, Phases & Collections',
        ownerName: session.userSignature,
        ownerEmail: session.email,
        ownerSignature: session.userSignature,
        clientName: session.client,
        workflowThemeId,
        nodeId: targetNode.id,
        node: filteredNode,
        allowedPhases: initialAllowedPhases,
        phasesValidatedAt: existingRoom?.phasesValidatedAt,
        wordBodies: sharedWordBodies,
        tablesByNodeId,
        stepDocumentsByNodeId,
        recoUpdatesByNodeId: {},
        lastModifiedBy: ownerActorLabel,
      });
      appliedShareTimestampsRef.current[room.token] = room.updatedAt;
      setShareModalRoom(room);
      setIsShareModalOpen(true);
    },
    [
      workflowTrees,
      handleOpenShareForMissionStep,
      handleOpenShareForSuiviRecos,
      collectStepTablesForSubtree,
      collectStepDocumentsForSubtree,
      collectWordBodiesForSubtree,
      session,
      workflowThemeId,
      ownerActorLabel,
    ]
  );

  const handleValidateSharePhases = useCallback(
    async (
      room: SharedWorkspaceRoom,
      nextPhases: SharedPhasesConfig,
      includeWorkflow: boolean
    ): Promise<SharedWorkspaceRoom | null> => {
      let sourceTrees = workflowTrees;

      if (room.shareType === 'mission-step') {
        if (room.missionTree && room.includeMissionWorkflow) {
          const preMerge = mergeAuthorizedPhaseChangesIntoTrees(
            workflowTrees,
            room.missionTree,
            room.allowedPhases,
            room.nodeId
          );
          if (preMerge.changed) {
            sourceTrees = preMerge.trees;
            setWorkflowTrees(preMerge.trees);
          }
        }

        const stepId = room.nodeId || room.node?.id || '';
        const stepNode =
          (stepId ? findNodeById(sourceTrees, stepId) : null) ?? room.node;
        const missionNode =
          (room.missionRootNodeId
            ? findNodeById(sourceTrees, room.missionRootNodeId)
            : null) ??
          (stepId ? findMissionContainerForStep(sourceTrees, stepId) : null);

        const enabledLabels = getEnabledPhaseLabels(nextPhases);

        if (includeWorkflow && missionNode) {
          const filteredMission = filterMissionTreeForStepAndPhases(
            missionNode,
            stepId,
            nextPhases
          );
          const tablesByNodeId = collectStepTablesForSubtree(filteredMission);
          if (stepNode && !tablesByNodeId[stepNode.id]) {
            const db = loadEAuditSqliteDb(session);
            tablesByNodeId[stepNode.id] = getStepTablesFromSqlite(
              db,
              stepNode,
              session.client
            ).tables;
          }
          const scopedWordBodies = collectWordBodiesForSubtree(filteredMission);

          const updated = await patchShareRoom(room.token, {
            includeMissionWorkflow: true,
            missionRootNodeId: missionNode.id,
            missionTree: filteredMission,
            allowedPhases: nextPhases,
            phasesValidatedAt: Date.now(),
            tablesByNodeId,
            wordBodies: scopedWordBodies,
            isOwnerUpdate: true,
            actor: ownerActorLabel,
            changeSummary:
              enabledLabels.length > 0
                ? `Accès workflow lié & phases validées : ${enabledLabels.join(', ')}`
                : 'Workflow lié activé pour l’étape (aucune phase supplémentaire cochée)',
          });
          if (updated) {
            appliedShareTimestampsRef.current[updated.token] = updated.updatedAt;
            setShareModalRoom(updated);
            flashStatus(
              enabledLabels.length > 0
                ? `Workflow lié & phases validées : ${enabledLabels.join(' · ')}`
                : "Workflow lié activé pour l'étape partagée."
            );
          }
          return updated;
        }

        const updated = await patchShareRoom(room.token, {
          includeMissionWorkflow: false,
          missionTree: null,
          allowedPhases: EMPTY_SHARED_PHASES,
          phasesValidatedAt: Date.now(),
          isOwnerUpdate: true,
          actor: ownerActorLabel,
          changeSummary:
            'Accès au workflow lié désactivé (tables de l’étape uniquement)',
        });
        if (updated) {
          appliedShareTimestampsRef.current[updated.token] = updated.updatedAt;
          setShareModalRoom(updated);
          flashStatus('Accès restreint aux tables de l’étape uniquement.');
        }
        return updated;
      }

      if (room.node && room.allowedPhases) {
        const preMerge = mergeAuthorizedPhaseChangesIntoTrees(
          workflowTrees,
          room.node,
          room.allowedPhases
        );
        if (preMerge.changed) {
          sourceTrees = preMerge.trees;
          setWorkflowTrees(preMerge.trees);
        }
      }

      const targetNode =
        (room.nodeId ? findNodeById(sourceTrees, room.nodeId) : null) ?? room.node;
      if (!targetNode) return null;

      const filteredNode = filterNodeByAllowedPhases(targetNode, nextPhases);
      const tablesByNodeId = collectStepTablesForSubtree(filteredNode);
      const scopedWordBodies = collectWordBodiesForSubtree(filteredNode);
      const enabledLabels = getEnabledPhaseLabels(nextPhases);

      const updated = await patchShareRoom(room.token, {
        allowedPhases: nextPhases,
        phasesValidatedAt: Date.now(),
        node: filteredNode,
        tablesByNodeId,
        wordBodies: scopedWordBodies,
        isOwnerUpdate: true,
        actor: ownerActorLabel,
        changeSummary:
          enabledLabels.length > 0
            ? `Phases validées par le propriétaire : ${enabledLabels.join(', ')}`
            : 'Accès aux phases suspendu par le propriétaire',
      });
      if (updated) {
        appliedShareTimestampsRef.current[updated.token] = updated.updatedAt;
        setShareModalRoom(updated);
        flashStatus(
          enabledLabels.length > 0
            ? `Phases validées pour le partage : ${enabledLabels.join(' · ')}`
            : 'Aucune phase validée pour les invités.'
        );
      }
      return updated;
    },
    [
      workflowTrees,
      session,
      collectStepTablesForSubtree,
      collectWordBodiesForSubtree,
      ownerActorLabel,
      flashStatus,
    ]
  );

  const integrateGuestRoomChanges = useCallback(
    (room: SharedWorkspaceRoom) => {
      setShareModalRoom((prev) =>
        prev && prev.token === room.token && room.updatedAt > prev.updatedAt
          ? room
          : prev
      );

      const lastApplied = appliedShareTimestampsRef.current[room.token] ?? 0;
      if (room.updatedAt <= lastApplied) return;
      appliedShareTimestampsRef.current[room.token] = room.updatedAt;

      if (room.lastModifiedBy === ownerActorLabel) return;

      let tablesIntegratedCount = 0;
      const db = loadEAuditSqliteDb(session);
      const updatedSqliteNodeIds = new Set<string>();

      const guestTreeToMerge =
        room.shareType === 'workflow-dossier'
          ? room.node
          : room.shareType === 'mission-step' && room.includeMissionWorkflow
          ? room.missionTree
          : undefined;

      const resolveAnyGuestStepNode = (stepNodeId: string): WorkflowTreeNode | null | undefined =>
        findNodeById(workflowTrees, stepNodeId) ??
        (guestTreeToMerge ? findNodeById([guestTreeToMerge], stepNodeId) : undefined) ??
        (room.node ? findNodeById([room.node], stepNodeId) : undefined) ??
        (room.missionTree ? findNodeById([room.missionTree], stepNodeId) : undefined);

      Object.entries(room.tablesByNodeId || {}).forEach(([stepNodeId, nextTables]) => {
        if (!Array.isArray(nextTables) || nextTables.length === 0) return;
        const stepNode = resolveAnyGuestStepNode(stepNodeId);
        if (!stepNode) return;

        const current = getStepTablesFromSqlite(db, stepNode, session.client).tables;
        const nextDoc = room.stepDocumentsByNodeId?.[stepNodeId] ?? null;
        const currentDoc = getStepDocumentFromSqlite(db, stepNode);
        const tablesDiffer = tablesToMarkdown(current) !== tablesToMarkdown(nextTables);
        const docDiffers = Boolean(
          nextDoc && JSON.stringify(currentDoc) !== JSON.stringify(nextDoc)
        );

        if (tablesDiffer || docDiffers) {
          if (nextDoc) {
            updateStepDocumentInSqlite(
              stepNode,
              nextTables,
              nextDoc,
              'collab_guest',
              `Édition collaborative Word/Tables (${room.lastModifiedBy || 'Invité'})`,
              session.client
            );
          } else {
            updateStepTablesInSqlite(
              stepNode,
              nextTables,
              'collab_guest',
              `Édition collaborative (${room.lastModifiedBy || 'Invité'})`,
              session.client
            );
          }
          tablesIntegratedCount += 1;
          updatedSqliteNodeIds.add(stepNodeId);
        }
      });

      Object.entries(room.stepDocumentsByNodeId || {}).forEach(([stepNodeId, nextDoc]) => {
        if (!nextDoc || updatedSqliteNodeIds.has(stepNodeId)) return;
        const stepNode = resolveAnyGuestStepNode(stepNodeId);
        if (!stepNode) return;
        const currentDoc = getStepDocumentFromSqlite(db, stepNode);
        if (JSON.stringify(currentDoc) !== JSON.stringify(nextDoc)) {
          const currentTables =
            room.tablesByNodeId?.[stepNodeId] && room.tablesByNodeId[stepNodeId].length > 0
              ? room.tablesByNodeId[stepNodeId]
              : getStepTablesFromSqlite(db, stepNode, session.client).tables;
          updateStepDocumentInSqlite(
            stepNode,
            currentTables,
            nextDoc,
            'collab_guest',
            `Rapport Word A4 modifié (${room.lastModifiedBy || 'Invité'})`,
            session.client
          );
          tablesIntegratedCount += 1;
          updatedSqliteNodeIds.add(stepNodeId);
        }
      });

      if (tablesIntegratedCount > 0) {
        setSqliteRefreshNonce((n) => n + 1);
      }

      let treePhasesUpdatedCount = 0;
      let wordBodiesIntegratedCount = 0;
      let workingTrees = workflowTrees;
      const newlyAddedToExpand: string[] = [];

      if (guestTreeToMerge) {
        const treeMerge = mergeAuthorizedPhaseChangesIntoTrees(
          workingTrees,
          guestTreeToMerge,
          room.allowedPhases,
          room.shareType === 'mission-step' ? room.nodeId : undefined
        );
        if (treeMerge.changed) {
          workingTrees = treeMerge.trees;
          treePhasesUpdatedCount = treeMerge.updatedPhaseLabels.length;
          newlyAddedToExpand.push(...treeMerge.newlyAddedNodeIds);
        }

        const wordBodiesPatch: Record<string, string> = {};
        Object.entries(room.wordBodies || {}).forEach(([docId, content]) => {
          if (
            treeMerge.authorizedDocIds.has(docId) &&
            typeof content === 'string' &&
            wordBodies[docId] !== content
          ) {
            wordBodiesPatch[docId] = content;
          }
        });
        wordBodiesIntegratedCount = Object.keys(wordBodiesPatch).length;
        if (wordBodiesIntegratedCount > 0) {
          setWordBodies((prev) => ({ ...prev, ...wordBodiesPatch }));
        }
      }

      if (updatedSqliteNodeIds.size > 0) {
        const markSqliteData = (nodes: WorkflowTreeNode[]): WorkflowTreeNode[] =>
          nodes.map((n) => {
            const nextChildren = n.children ? markSqliteData(n.children) : undefined;
            if (updatedSqliteNodeIds.has(n.id) && !n.sqliteHasData) {
              return { ...n, sqliteHasData: true, children: nextChildren };
            }
            return nextChildren ? { ...n, children: nextChildren } : n;
          });
        workingTrees = markSqliteData(workingTrees);
      }

      const recoEntries = Object.entries(room.recoUpdatesByNodeId || {});
      let recosIntegratedCount = 0;
      if (recoEntries.length > 0 || treePhasesUpdatedCount > 0 || updatedSqliteNodeIds.size > 0) {
        let nextTrees = workingTrees;
        recoEntries.forEach(([recoNodeId, patch]) => {
          if (!patch) return;
          if (patch.recoMeta && Object.keys(patch.recoMeta).length > 0) {
            nextTrees = updateRecoMetaInTree(
              nextTrees,
              recoNodeId,
              patch.recoMeta,
              room.lastModifiedBy || 'EXT'
            );
            recosIntegratedCount += 1;
          }
          if (patch.status) {
            nextTrees = setNodesStatusInTree(
              nextTrees,
              new Set([recoNodeId]),
              patch.status,
              room.lastModifiedBy || 'EXT'
            );
          }
        });
        setWorkflowTrees(nextTrees);
        if (newlyAddedToExpand.length > 0) {
          setWfExpandedIds((prev) => {
            const next = new Set(prev);
            newlyAddedToExpand.forEach((addedId) => {
              const path = findNodePath(nextTrees, addedId);
              path?.forEach((p) => next.add(p.id));
            });
            return next;
          });
        }
      }

      if (
        tablesIntegratedCount > 0 ||
        recosIntegratedCount > 0 ||
        treePhasesUpdatedCount > 0 ||
        wordBodiesIntegratedCount > 0
      ) {
        const parts: string[] = [];
        if (tablesIntegratedCount > 0) parts.push(`${tablesIntegratedCount} document(s) SQLite`);
        if (treePhasesUpdatedCount > 0) parts.push(`${treePhasesUpdatedCount} phase(s) TreeView`);
        if (wordBodiesIntegratedCount > 0) parts.push(`${wordBodiesIntegratedCount} pièce(s)`);
        if (recosIntegratedCount > 0) parts.push(`${recosIntegratedCount} reco(s)`);
        flashStatus(
          `Collaboration intégrée (${room.lastModifiedBy || 'Invité'}) : ${parts.join(', ')} mise(s) à jour.`
        );
      }
    },
    [ownerActorLabel, session, workflowTrees, wordBodies, flashStatus]
  );

  useEffect(() => {
    if (guestShareToken) return;

    const syncAll = async () => {
      const rooms = await fetchOwnerShareRooms(session.email);
      rooms.forEach((r) => integrateGuestRoomChanges(r));
    };

    void syncAll();
    const unsub = subscribeShareBroadcast((room) => {
      if (room.ownerEmail.toLowerCase() === session.email.toLowerCase()) {
        integrateGuestRoomChanges(room);
      }
    });
    const timer = window.setInterval(() => {
      void syncAll();
    }, 2500);
    window.addEventListener('focus', syncAll);

    return () => {
      unsub();
      window.clearInterval(timer);
      window.removeEventListener('focus', syncAll);
    };
  }, [guestShareToken, session.email, integrateGuestRoomChanges]);

  if (guestShareToken) {
    return (
      <SharedGuestWorkspace
        token={guestShareToken}
        onExitGuestMode={() => {
          setGuestShareToken(null);
          if (typeof window !== 'undefined') {
            const url = new URL(window.location.href);
            url.searchParams.delete('share');
            window.history.replaceState({}, '', url.toString());
          }
        }}
      />
    );
  }

  const activeNavDestination: NavDestinationId = useMemo(() => {
    if (isProductDemoOpen) return 'mission-demo';
    if (activeTab === 'suivi-recos-analytics') {
      return navContextHint === 'recos-stats' ? 'recos-stats' : 'recos-analytics';
    }
    if (activeTab === 'recos') return 'recos-table';
    if (activeTab === 'audit-plan-dashboard') {
      return navContextHint === 'plan-stats' ? 'plan-stats' : 'plan-dashboard';
    }
    if (activeTab === 'audit-plan-gantt') {
      return fullPagePlanState.mode === 'gantt-mission'
        ? 'plan-gantt-mission'
        : 'plan-gantt-annuel';
    }
    if (activeTab === 'audit-plan-avancement') {
      if (fullPagePlanState.mode === 'integrale') return 'plan-integrale';
      if (fullPagePlanState.mode === 'planification') return 'plan-tasks';
      return 'plan-integrer';
    }
    if (activeTab === 'audit-plan') return 'plan-execution';
    if (activeTab === 'export-etats') {
      return fullPageExportEtatState.activity === 'plan-audit'
        ? 'plan-export'
        : fullPageExportEtatState.activity === 'suivi-recos'
        ? 'recos-export'
        : 'mission-export';
    }
    if (activeTab === 'schema') return 'mission-schema';
    if (activeTab === 'script') return 'mission-script';
    if (isDomDrawerOpen) return 'chat-dom';
    if (isRightMenuOpen) {
      if (
        navContextHint === 'recos-tree' ||
        navContextHint === 'mission-exercice' ||
        navContextHint === 'mission-perm' ||
        navContextHint === 'mission-tree'
      ) {
        return navContextHint;
      }
      return 'mission-tree';
    }
    if (
      navContextHint === 'chat-standard' ||
      navContextHint === 'chat-multi' ||
      navContextHint === 'chat-new'
    ) {
      return navContextHint;
    }
    return chatEngineSyncState.mode === 'multi-workflow'
      ? 'chat-multi'
      : 'chat-standard';
  }, [
    isProductDemoOpen,
    activeTab,
    navContextHint,
    fullPagePlanState.mode,
    fullPageExportEtatState.activity,
    isDomDrawerOpen,
    isRightMenuOpen,
    chatEngineSyncState.mode,
  ]);

  const handleSelectNavDestination = useCallback(
    (dest: NavDestinationId) => {
      setNavContextHint(dest);
      setNavSequence((n) => n + 1);

      const leaveFullscreenDrawer = () => {
        setIsRightMenuOpen(false);
        if (typeof document !== 'undefined' && document.fullscreenElement) {
          void document.exitFullscreen().catch(() => {});
        }
      };

      if (dest !== 'chat-dom') {
        setIsDomDrawerOpen(false);
      }

      switch (dest) {
        case 'chat-standard':
          setActiveTab('workspace');
          leaveFullscreenDrawer();
          setChatEngineSyncState({ mode: 'standard-n8n', nonce: Date.now() });
          break;
        case 'chat-multi':
          setActiveTab('workspace');
          leaveFullscreenDrawer();
          setChatEngineSyncState({ mode: 'multi-workflow', nonce: Date.now() });
          break;
        case 'chat-dom':
          setActiveTab('workspace');
          leaveFullscreenDrawer();
          setIsDomDrawerOpen(true);
          break;
        case 'chat-new':
          setActiveTab('workspace');
          leaveFullscreenDrawer();
          setMessages([]);
          setAttachedChatItems([]);
          setActiveTableId(null);
          break;

        case 'plan-dashboard':
          setFullPagePlanState((prev) => ({
            ...prev,
            mode: 'dashboard',
            nonce: Date.now(),
          }));
          setActiveTab('audit-plan-dashboard');
          leaveFullscreenDrawer();
          break;
        case 'plan-stats':
          if (activeTab !== 'audit-plan-dashboard') {
            setFullPagePlanState((prev) => ({
              ...prev,
              mode: 'dashboard',
              nonce: Date.now(),
            }));
            setActiveTab('audit-plan-dashboard');
          }
          setPlanStatsOpenNonce(Date.now());
          leaveFullscreenDrawer();
          break;
        case 'plan-integrale':
          setFullPagePlanState((prev) => ({
            ...prev,
            mode: 'integrale',
            nonce: Date.now(),
          }));
          setActiveTab('audit-plan-avancement');
          leaveFullscreenDrawer();
          break;
        case 'plan-integrer':
          setFullPagePlanState((prev) => ({
            ...prev,
            mode: 'integrer',
            nonce: Date.now(),
          }));
          setActiveTab('audit-plan-avancement');
          leaveFullscreenDrawer();
          break;
        case 'plan-tasks':
          setFullPagePlanState((prev) => ({
            ...prev,
            mode: 'planification',
            nonce: Date.now(),
          }));
          setActiveTab('audit-plan-avancement');
          leaveFullscreenDrawer();
          break;
        case 'plan-gantt-mission':
          setFullPagePlanState((prev) => ({
            ...prev,
            mode: 'gantt-mission',
            nonce: Date.now(),
          }));
          setActiveTab('audit-plan-gantt');
          leaveFullscreenDrawer();
          break;
        case 'plan-gantt-annuel':
          setFullPagePlanState((prev) => ({
            ...prev,
            mode: 'gantt-annuel',
            nonce: Date.now(),
          }));
          setActiveTab('audit-plan-gantt');
          leaveFullscreenDrawer();
          break;
        case 'plan-execution':
          setActiveTab('audit-plan');
          leaveFullscreenDrawer();
          break;
        case 'plan-export':
          setFullPageExportEtatState({
            activity: 'plan-audit',
            mode: 'table',
            nonce: Date.now(),
          });
          setActiveTab('export-etats');
          leaveFullscreenDrawer();
          break;

        case 'recos-analytics':
          setActiveTab('suivi-recos-analytics');
          leaveFullscreenDrawer();
          break;
        case 'recos-stats':
          setActiveTab('suivi-recos-analytics');
          setRecosStatsOpenNonce(Date.now());
          leaveFullscreenDrawer();
          break;
        case 'recos-table':
          setActiveTab('recos');
          leaveFullscreenDrawer();
          break;
        case 'recos-export':
          setFullPageExportEtatState({
            activity: 'suivi-recos',
            mode: 'table',
            nonce: Date.now(),
          });
          setActiveTab('export-etats');
          leaveFullscreenDrawer();
          break;
        case 'recos-tree':
          setActiveTab('workspace');
          handleJumpToNode('user-2025-suivi-recos');
          setIsRightMenuOpen(true);
          break;

        case 'mission-workspace':
          setActiveTab('workspace');
          leaveFullscreenDrawer();
          break;
        case 'mission-tree':
          setActiveTab('workspace');
          setIsRightMenuOpen(true);
          break;
        case 'mission-exercice':
          setActiveTab('workspace');
          handleJumpToNode('user-2026-ex-audit');
          setIsRightMenuOpen(true);
          break;
        case 'mission-perm':
          setActiveTab('workspace');
          handleJumpToNode('user-2026-risk-management');
          setIsRightMenuOpen(true);
          break;
        case 'mission-export':
          setFullPageExportEtatState({
            activity: 'etape-mission',
            mode: 'table',
            nonce: Date.now(),
          });
          setActiveTab('export-etats');
          leaveFullscreenDrawer();
          break;
        case 'mission-schema':
          setActiveTab('schema');
          leaveFullscreenDrawer();
          break;
        case 'mission-script':
          setActiveTab('script');
          leaveFullscreenDrawer();
          break;
        case 'mission-demo':
          setIsProductDemoOpen(true);
          break;
      }
    },
    [activeTab, handleJumpToNode]
  );

  return (
    <NavigationProvider
      workflowThemeId={workflowThemeId}
      activeDestination={activeNavDestination}
      onSelectDestination={handleSelectNavDestination}
      navSequence={navSequence}
    >
      <div className="min-h-screen app-theme-shell wf-themed-scope">
        <TopBar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          isPanelOpen={isRightMenuOpen}
          workflowThemeId={workflowThemeId}
          onSelectWorkflowTheme={handleSelectWorkflowTheme}
          onOpenProductDemo={() => setIsProductDemoOpen(true)}
          activeNavDestination={activeNavDestination}
          onSelectNavDestination={handleSelectNavDestination}
          onTogglePanel={() => {
            setIsRightMenuOpen((prev) => {
              const next = !prev;
              if (!next && typeof document !== 'undefined' && document.fullscreenElement) {
                void document.exitFullscreen().catch(() => {});
              }
              return next;
            });
          }}
        />

      {activeTab === 'recos' ? (
        <main className="min-h-[calc(100vh-57px)] w-full">
          <RecosDashboard
            className="min-h-[calc(100vh-57px)]"
            onOpenAnalyticsDashboard={() => setActiveTab('suivi-recos-analytics')}
          />
        </main>
      ) : activeTab === 'suivi-recos-analytics' ? (
        <main className="min-h-[calc(100vh-57px)] w-full px-4 py-4 sm:px-6 sm:py-5">
          <SuiviRecosAnalyticsDashboard
            trees={workflowTrees}
            workflowThemeId={workflowThemeId}
            openStatsNonce={recosStatsOpenNonce}
            onToggleManagerReview={handleToggleSingleNodeManagerReview}
            onSetNodeStatus={handleSetSingleNodeStatus}
            onAddReviewNote={handleAddReviewNote}
            onToggleReviewNote={handleToggleReviewNote}
            onDeleteReviewNote={handleDeleteReviewNote}
            onUpdateRecoMeta={handleUpdateRecoMeta}
            onShareSuiviRecos={(scopeId) => void handleOpenShareForSuiviRecos(scopeId)}
            onOpenPlanDashboard={() => setActiveTab('audit-plan-dashboard')}
            onOpenWordDoc={(docNode) => {
              handleJumpToNode(docNode.id);
              handleOpenWordDoc(docNode);
              setIsRightMenuOpen(true);
            }}
            onIntegrateCollection={(colNode) => {
              handleJumpToNode(colNode.id);
              handleIntegrateCollection(colNode);
              setIsRightMenuOpen(true);
            }}
            onOpenNodeInWorkflow={(nodeId) => {
              handleJumpToNode(nodeId);
              setIsRightMenuOpen(true);
            }}
          />
        </main>
      ) : activeTab === 'audit-plan-dashboard' ||
        activeTab === 'audit-plan-gantt' ||
        activeTab === 'audit-plan-avancement' ? (
        <main className="min-h-[calc(100vh-57px)] w-full px-4 py-4 sm:px-6 sm:py-5">
          <AuditPlanWorkflowPanel
            key={`fullpage-plan-${fullPagePlanState.nonce}`}
            trees={workflowTrees}
            scopeNodeId={fullPagePlanState.scopeNodeId}
            initialMode={
              fullPagePlanState.nonce > 0
                ? fullPagePlanState.mode
                : activeTab === 'audit-plan-dashboard'
                ? 'dashboard'
                : activeTab === 'audit-plan-gantt'
                ? 'gantt-annuel'
                : 'integrer'
            }
            initialModeNonce={fullPagePlanState.nonce}
            openStatsNonce={planStatsOpenNonce}
            initialMissionId={fullPagePlanState.missionId}
            initialStepId={fullPagePlanState.stepId}
            userSignature={session.userSignature}
            actionBanner={fullPagePlanState.banner}
            customRubriques={planCustomRubriques}
            workflowThemeId={workflowThemeId}
            onSelectWorkflowTheme={handleSelectWorkflowTheme}
            onModeChange={handleFullPagePlanModeChange}
            onClose={() => setActiveTab('workspace')}
            onInjectPlanMissions={handleInjectPlanMissions}
            onUpdateStepDates={handleUpdatePlanStepDates}
            onUpdateMissionMeta={handleUpdatePlanMissionMeta}
            onAddTodoTask={handleAddTodoTask}
            onUpdateTodoTask={handleUpdateTodoTask}
            onDeleteTodoTask={handleDeleteTodoTask}
            onJumpToNode={(nodeId) => {
              handleJumpToNode(nodeId);
              setIsRightMenuOpen(true);
            }}
            onCreatePlanMission={handleCreatePlanMission}
            onImportPlanMissionsBatch={handleImportPlanMissionsBatch}
            onDuplicatePlanMission={handleDuplicatePlanMission}
            onInitializePlanExercice={handleInitializePlanExercice}
            onReallocateMissionTeam={handleReallocateMissionTeam}
            onRescheduleMissionCascade={handleRescheduleMissionCascade}
            onAddPlanStep={handleAddPlanStep}
            onUpdatePlanStep={handleUpdatePlanStep}
            onDeletePlanStep={handleDeletePlanStep}
            onReorderPlanStep={handleReorderPlanStep}
            onAddPlanRubrique={handleAddPlanRubrique}
            onSortPlanMissions={handleSortPlanMissions}
            onShareNodeById={(nodeId) => {
              const target = findNodeById(workflowTrees, nodeId);
              if (target) void handleOpenShareForWorkflowNode(target);
            }}
          />
        </main>
      ) : activeTab === 'audit-plan' ? (
        <main className="min-h-[calc(100vh-57px)] w-full px-4 py-4 sm:px-6 sm:py-5">
          <AuditPlanExecutionView
            trees={workflowTrees}
            userSignature={session.userSignature}
            workflowThemeId={workflowThemeId}
            onSelectWorkflowTheme={handleSelectWorkflowTheme}
            onAddTodoTask={handleAddTodoTask}
            onUpdateTodoTask={handleUpdateTodoTask}
            onDeleteTodoTask={handleDeleteTodoTask}
            onClockInTodoTask={handleClockInTodoTask}
            onClockOutTodoTask={handleClockOutTodoTask}
            onInjectPlanMissions={handleInjectPlanMissions}
            onUpdatePlanStepDates={handleUpdatePlanStepDates}
            onUpdatePlanMissionMeta={handleUpdatePlanMissionMeta}
            onOpenNodeInWorkflow={(nodeId) => {
              handleJumpToNode(nodeId);
              setIsRightMenuOpen(true);
            }}
          />
        </main>
      ) : activeTab === 'export-etats' ? (
        <main className="min-h-[calc(100vh-57px)] w-full px-4 py-4 sm:px-6 sm:py-5">
          <ExportEtatsPanel
            key={fullPageExportEtatState.nonce}
            compact={false}
            trees={workflowTrees}
            wordBodies={wordBodies}
            initialActivity={fullPageExportEtatState.activity}
            initialMode={fullPageExportEtatState.mode}
            scopeNodeId={fullPageExportEtatState.scopeNodeId}
            clientName={session.client}
            userSignature={session.userSignature}
            workflowThemeId={workflowThemeId}
            onOpenDashboard={(target) =>
              setActiveTab(
                target === 'suivi-recos'
                  ? 'suivi-recos-analytics'
                  : 'audit-plan-dashboard'
              )
            }
            onClose={() => setActiveTab('workspace')}
            onStatusMessage={flashStatus}
          />
        </main>
      ) : activeTab === 'workspace' ? (
        <main className="relative w-full">
          <EauditChatWorkspace
            messages={messages}
            onAppendTemplate={handleAppendTemplate}
            onLoadDemoConversation={() => {
              setMessages(INITIAL_AUDIT_MESSAGES);
              setActiveTableId(null);
            }}
            onSendChatPrompt={handleSendChatPrompt}
            onNewMission={() => {
              setMessages([]);
              setAttachedChatItems([]);
              setActiveTableId(null);
            }}
            onSelectHistoryMission={(historyMsgs) => {
              setMessages(historyMsgs);
              setActiveTableId(null);
            }}
            chatContainerRef={chatContainerRef}
            attachedItems={attachedChatItems}
            onRemoveAttachedItem={(itemId) =>
              setAttachedChatItems((prev) => prev.filter((it) => it.id !== itemId))
            }
            onReattachNode={(node, kind) => handleIntegrateNodesToChat([node], kind)}
            workflowTrees={workflowTrees}
            wordBodies={wordBodies}
            sqliteRefreshNonce={sqliteRefreshNonce}
            onSqliteSynced={(detail, stepNode, nextTables) => {
              flashStatus(detail);
              if (stepNode) {
                setWorkflowTrees((prev) =>
                  markNodesWithSqliteData(prev, new Set([stepNode.id]))
                );
                setSqliteRefreshNonce((n) => n + 1);
              }
              if (stepNode && nextTables) {
                void fetchOwnerShareRooms(session.email).then((rooms) => {
                  rooms.forEach((r) => {
                    if (
                      r.active &&
                      (r.nodeId === stepNode.id ||
                        Boolean(r.tablesByNodeId?.[stepNode.id]))
                    ) {
                      void patchShareRoom(r.token, {
                        tablesByNodeId: { [stepNode.id]: nextTables },
                        isOwnerUpdate: true,
                        actor: ownerActorLabel,
                        changeSummary: `Mise à jour propriétaire : ${stepNode.label}`,
                      }).then((updated) => {
                        if (updated) {
                          appliedShareTimestampsRef.current[updated.token] =
                            updated.updatedAt;
                        }
                      });
                    }
                  });
                });
              }
            }}
            onShareStep={(node, tables) =>
              void handleOpenShareForMissionStep(node, tables)
            }
            session={session}
            totalTablesCount={totalTables}
            workflowViewMode={workflowViewMode}
            workflowThemeId={workflowThemeId}
            onSelectWorkflowTheme={handleSelectWorkflowTheme}
            onOpenWorkflows={(openApi) => {
              setIsRightMenuOpen(true);
              if (openApi) {
                setOpenApiPanelNonce((n) => n + 1);
              }
            }}
            onOpenDomClassifier={() => setIsDomDrawerOpen(true)}
            externalEngineMode={chatEngineSyncState}
          />

          {/* Tiroir DOM & Catalogue Workflows à la demande */}
          {isDomDrawerOpen && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Classification DOM et catalogue workflows"
              className="fixed inset-0 z-40 flex justify-end bg-slate-950/35 backdrop-blur-[1px]"
              onClick={() => setIsDomDrawerOpen(false)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="flex h-full w-full max-w-4xl flex-col bg-slate-50 shadow-2xl"
              >
                <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3.5">
                  <div>
                    <h2 className="font-display text-base font-semibold text-slate-900">
                      Dossier de Mission (DOM) &amp; Catalogue Workflows
                    </h2>
                    <p className="text-xs text-slate-500">
                      <span className="font-mono font-semibold text-blue-700 tabular-nums">
                        {totalTables}
                      </span>{' '}
                      table(s) classée(s) ·{' '}
                      <span className="font-mono font-semibold text-slate-800 tabular-nums">
                        {rubriquesCount}
                      </span>{' '}
                      rubrique(s) active(s)
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <ThematicNavMenu
                      compact
                      align="right"
                      surfaceTone="light"
                      overrideDestination="chat-dom"
                      onBeforeNavigate={() => setIsDomDrawerOpen(false)}
                    />
                    <button
                      type="button"
                      onClick={runDomScan}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Analyser DOM</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const targetNode =
                          findNodeById(workflowTrees, 'user-2026-ex-audit') ??
                          workflowTrees[0];
                        if (targetNode) {
                          void handleOpenShareForWorkflowNode(targetNode);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                    >
                      <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Partager</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsDomDrawerOpen(false)}
                      aria-label="Fermer le tiroir DOM"
                      className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-5 lg:flex-row">
                  <LeftWorkflowSidebar
                    activeNatureId={activeNatureId}
                    activeSubMenuId={activeSubMenuId}
                    workflowThemeId={workflowThemeId}
                    onSelectWorkflowTheme={handleSelectWorkflowTheme}
                    onActivateWorkflowNature={(nat) => {
                      setIsDomDrawerOpen(false);
                      handleActivateWorkflowNature(nat);
                    }}
                    onActivateWorkflowSubItem={(nat, sub, suffix) => {
                      setIsDomDrawerOpen(false);
                      handleActivateWorkflowSubItem(nat, sub, suffix);
                    }}
                  />

                  <section
                    id="accordeon-direct"
                    aria-label="Indexation automatique des étapes de mission"
                    className="flex min-h-[520px] flex-1 flex-col rounded-xl border border-slate-200 bg-white"
                  >
                    <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-3.5">
                      <div>
                        <h3 className="font-display text-sm font-semibold text-slate-900">
                          Dossier de Mission (DOM)
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Classification en temps réel des tables du chat.
                        </p>
                      </div>
                      <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums">
                        {totalTables} classées
                      </span>
                    </div>
                    <div className="flex-1 overflow-hidden p-4">
                      <DossierTreeAccordion
                        nodes={STRUCTURE_DOSSIER}
                        expandedIds={missionExpandedIds}
                        onToggleNode={handleToggleMissionNode}
                        onExpandBranch={(node) => {
                          const ids = collectSubtreeDossierExpandableIds(
                            node,
                            classifiedByRubrique
                          );
                          setMissionExpandedIds((prev) => {
                            const next = new Set(prev);
                            ids.forEach((id) => next.add(id));
                            return next;
                          });
                        }}
                        onCollapseBranch={(node) => {
                          const ids = collectSubtreeDossierExpandableIds(
                            node,
                            classifiedByRubrique
                          );
                          setMissionExpandedIds((prev) => {
                            const next = new Set(prev);
                            ids.forEach((id) => next.delete(id));
                            return next;
                          });
                        }}
                        onExpandAll={() =>
                          setMissionExpandedIds(
                            collectAllExpandableIds(STRUCTURE_DOSSIER)
                          )
                        }
                        onCollapseAll={() => setMissionExpandedIds(new Set())}
                        accordionMode={accordionMode}
                        onChangeAccordionMode={setAccordionMode}
                        classifiedByRubrique={classifiedByRubrique}
                        onNavigateToTable={(item) => {
                          setIsDomDrawerOpen(false);
                          handleNavigateToTable(item);
                        }}
                        activeTableId={activeTableId}
                        checkedIds={missionCheckedIds}
                        onToggleCheckNode={(node: DossierTreeNode) =>
                          setMissionCheckedIds((prev) =>
                            toggleNodeChecked(node, prev, classifiedByRubrique)
                          )
                        }
                        onToggleCheckItem={(itemId: string) =>
                          setMissionCheckedIds((prev) => {
                            const next = new Set(prev);
                            if (next.has(itemId)) next.delete(itemId);
                            else next.add(itemId);
                            return next;
                          })
                        }
                        onSelectAll={() => {
                          const next = new Set<string>(
                            collectAllNodeIds(STRUCTURE_DOSSIER)
                          );
                          classifiedByRubrique.forEach((items) =>
                            items.forEach((it) => next.add(it.id))
                          );
                          setMissionCheckedIds(next);
                        }}
                        onClearSelection={() => setMissionCheckedIds(new Set())}
                      />
                    </div>
                  </section>
                </div>
              </div>
            </div>
          )}
        </main>
      ) : (
        <main className="mx-auto max-w-[1440px] px-6 py-6">
          <div className="flex flex-col items-start gap-6 lg:flex-row">
            <LeftWorkflowSidebar
              activeNatureId={activeNatureId}
              activeSubMenuId={activeSubMenuId}
              workflowThemeId={workflowThemeId}
              onSelectWorkflowTheme={handleSelectWorkflowTheme}
              onActivateWorkflowNature={handleActivateWorkflowNature}
              onActivateWorkflowSubItem={handleActivateWorkflowSubItem}
            />

            <div className="min-w-0 flex-1 w-full">
            {activeTab === 'schema' && (
              <PostgresDriveSchemaView trees={workflowTrees} session={session} />
            )}

              {activeTab === 'script' && <DeployScriptView />}
            </div>
          </div>
        </main>
      )}

      <RightSlidingMenu
        isOpen={isRightMenuOpen}
        onClose={() => {
          setIsRightMenuOpen(false);
          if (typeof document !== 'undefined' && document.fullscreenElement) {
            void document.exitFullscreen().catch(() => {});
          }
        }}
        viewMode={workflowViewMode}
        onChangeViewMode={handleChangeWorkflowViewMode}
        openApiPanelNonce={openApiPanelNonce}
        trees={workflowTrees}
        expandedIds={wfExpandedIds}
        onToggleExpand={handleToggleWfExpand}
        onExpandBranch={handleExpandWfBranch}
        onCollapseBranch={handleCollapseWfBranch}
        onExpandAll={() =>
          setWfExpandedIds(collectAllExpandableWorkflowIds(workflowTrees))
        }
        onCollapseAll={() => setWfExpandedIds(new Set())}
        checkedIds={wfCheckedIds}
        onToggleCheck={handleToggleWfCheck}
        onSelectAll={() =>
          setWfCheckedIds(new Set(collectAllWorkflowNodeIds(workflowTrees)))
        }
        onClearChecked={() => setWfCheckedIds(new Set())}
        activatedSourceIds={activatedSourceIds}
        onActivateSource={handleActivateSource}
        onClearActivatedSource={() => setActivatedSourceIds([])}
        onTransferToTarget={handleTransferToTarget}
        moveSourceIds={moveSourceIds}
        onStartMoveNodes={handleStartMoveNodes}
        onMoveToTarget={handleMoveToTarget}
        onMoveNodesByDirection={handleMoveNodesByDirection}
        onClearMoveSource={() => setMoveSourceIds([])}
        clipboardIds={clipboardIds}
        onCopyPasteAction={handleCopyPasteAction}
        onClearClipboard={() => setClipboardIds([])}
        onSignNodes={handleSignNodes}
        onLockNodes={handleLockNodes}
        onUnlockNode={handleUnlockNode}
        onToggleManagerReview={handleToggleManagerReview}
        openedWordDoc={openedWordDoc}
        wordBodies={wordBodies}
        onUpdateWordBody={(docId, content) =>
          setWordBodies((prev) => ({ ...prev, [docId]: content }))
        }
        onOpenWordDoc={handleOpenWordDoc}
        onCloseWordDoc={() => setOpenedWordDoc(null)}
        integratedDataDoc={integratedDataDoc}
        onIntegrateData={handleIntegrateData}
        onRegenerateIntegratedData={handleRegenerateIntegratedData}
        onCloseIntegratedData={() => setIntegratedDataDoc(null)}
        integratedCollectionDoc={integratedCollectionDoc}
        onIntegrateCollection={handleIntegrateCollection}
        onRegenerateIntegratedCollection={handleRegenerateIntegratedCollection}
        onCloseIntegratedCollection={() => setIntegratedCollectionDoc(null)}
        onExportCollectionArchive={handleExportCollectionArchive}
        onMergeCollections={handleMergeCollections}
        onAddExistingToCollection={handleAddExistingToCollection}
        onOpenDocumentInChat={handleOpenDocumentInChat}
        onIntegrateToChat={handleIntegrateNodesToChat}
        onSendMissionStepToChat={handleSendMissionStepToChat}
        sqliteRefreshNonce={sqliteRefreshNonce}
        onShareNode={(node) => void handleOpenShareForWorkflowNode(node)}
        onShareMissionStep={(node, tables) =>
          void handleOpenShareForMissionStep(node, tables)
        }
        onSqliteSynced={(detail, stepNode, nextTables) => {
          flashStatus(detail);
          if (stepNode) {
            setWorkflowTrees((prev) =>
              markNodesWithSqliteData(prev, new Set([stepNode.id]))
            );
            setSqliteRefreshNonce((n) => n + 1);
          }
          if (stepNode && nextTables) {
            void fetchOwnerShareRooms(session.email).then((rooms) => {
              rooms.forEach((r) => {
                if (
                  r.active &&
                  (r.nodeId === stepNode.id ||
                    Boolean(r.tablesByNodeId?.[stepNode.id]))
                ) {
                  void patchShareRoom(r.token, {
                    tablesByNodeId: { [stepNode.id]: nextTables },
                    isOwnerUpdate: true,
                    actor: ownerActorLabel,
                    changeSummary: `Mise à jour propriétaire : ${stepNode.label}`,
                  }).then((updated) => {
                    if (updated) {
                      appliedShareTimestampsRef.current[updated.token] =
                        updated.updatedAt;
                    }
                  });
                }
              });
            });
          }
        }}
        onDownloadNodes={handleDownloadNodes}
        onExportArchive={handleExportArchive}
        onImportFilesToNode={handleImportFilesToNode}
        onImportDirectoryToNode={handleImportDirectoryToNode}
        onDuplicateNodes={handleDuplicateNodes}
        onDeleteNodes={handleDeleteNodes}
        onRenameNode={handleRenameNode}
        onAddChildToNode={handleAddChildToNode}
        onAddRandomDocument={handleAddRandomDocument}
        onAddBlankWorkflow={handleAddBlankWorkflow}
        onAddNatureWorkflow={handleAddNatureWorkflow}
        session={session}
        onUpdateSession={setSession}
        onInitClient={handleInitClient}
        onClearClientKeys={handleClearClientKeys}
        highlightedNodeId={highlightedNodeId}
        statusMessage={wfStatusMessage}
        canUndo={undoStack.length > 0}
        undoLabel={undoStack[undoStack.length - 1]?.label}
        canRedo={redoStack.length > 0}
        redoLabel={redoStack[redoStack.length - 1]?.label}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onSetNodesStatus={handleSetNodesStatus}
        onAddReviewNote={handleAddReviewNote}
        onToggleReviewNote={handleToggleReviewNote}
        onDeleteReviewNote={handleDeleteReviewNote}
        onSaveVersion={handleSaveVersion}
        onRestoreVersion={handleRestoreVersion}
        onAddCrossRef={handleAddCrossRef}
        onRemoveCrossRef={handleRemoveCrossRef}
        onAssignNodes={handleAssignNodes}
        onJumpToNode={handleJumpToNode}
        onNavigateCrossRef={handleNavigateCrossRef}
        onAddTodoTask={handleAddTodoTask}
        onUpdateTodoTask={handleUpdateTodoTask}
        onDeleteTodoTask={handleDeleteTodoTask}
        onClockInTodoTask={handleClockInTodoTask}
        onClockOutTodoTask={handleClockOutTodoTask}
        onInjectPlanMissions={handleInjectPlanMissions}
        onUpdatePlanStepDates={handleUpdatePlanStepDates}
        onUpdatePlanMissionMeta={handleUpdatePlanMissionMeta}
        planCustomRubriques={planCustomRubriques}
        onCreatePlanMission={handleCreatePlanMission}
        onImportPlanMissionsBatch={handleImportPlanMissionsBatch}
        onDuplicatePlanMission={handleDuplicatePlanMission}
        onInitializePlanExercice={handleInitializePlanExercice}
        onReallocateMissionTeam={handleReallocateMissionTeam}
        onRescheduleMissionCascade={handleRescheduleMissionCascade}
        onAddPlanStep={handleAddPlanStep}
        onUpdatePlanStep={handleUpdatePlanStep}
        onDeletePlanStep={handleDeletePlanStep}
        onReorderPlanStep={handleReorderPlanStep}
        onAddPlanRubrique={handleAddPlanRubrique}
        onSortPlanMissions={handleSortPlanMissions}
        onUpdateRecoMeta={handleUpdateRecoMeta}
        recoCustomRubriques={recoCustomRubriques}
        onAddBlankReco={handleAddBlankReco}
        onDuplicateReco={handleDuplicateReco}
        onDeleteRecos={handleDeleteRecos}
        onImportRecosBatch={handleImportRecosBatch}
        onBatchUpdateRecosStatus={handleBatchUpdateRecosStatus}
        onRecordRecoDelayReport={handleRecordRecoDelayReport}
        onAddRecoRubrique={handleAddRecoRubrique}
        onTransferOrReassignRecos={handleTransferOrReassignRecos}
        onCloseAndLockReco={handleCloseAndLockReco}
        onSortRecos={handleSortRecos}
        onFindOrCreateRecoCollection={handleFindOrCreateRecoCollection}
        onImportProofToReco={handleImportProofToReco}
        onUpdateRiskMeta={handleUpdateRiskMeta}
        riskCustomRubriques={riskCustomRubriques}
        onAddRisk={handleAddRisk}
        onDeleteRisk={handleDeleteRisk}
        onDuplicateRisk={handleDuplicateRisk}
        onTransferRisk={handleTransferRisk}
        onAddRiskRubrique={handleAddRiskRubrique}
        onSortRisks={handleSortRisks}
        onOpenAuditPlanTab={() => {
          setActiveTab('audit-plan');
          setIsRightMenuOpen(false);
          if (typeof document !== 'undefined' && document.fullscreenElement) {
            void document.exitFullscreen().catch(() => {});
          }
        }}
        onOpenAuditPlanFullPage={(opts) => {
          setFullPagePlanState({
            mode: opts.mode,
            scopeNodeId: opts.scopeNodeId,
            missionId: opts.missionId,
            stepId: opts.stepId,
            banner: opts.banner ?? null,
            nonce: Date.now(),
          });
          if (opts.mode === 'dashboard') {
            setActiveTab('audit-plan-dashboard');
          } else if (opts.mode === 'gantt-mission' || opts.mode === 'gantt-annuel') {
            setActiveTab('audit-plan-gantt');
          } else {
            setActiveTab('audit-plan-avancement');
          }
          setIsRightMenuOpen(false);
          if (typeof document !== 'undefined' && document.fullscreenElement) {
            void document.exitFullscreen().catch(() => {});
          }
        }}
        onOpenExportEtatFullPage={(opts) => {
          setFullPageExportEtatState({
            activity: opts.activity,
            mode: opts.mode,
            scopeNodeId: opts.scopeNodeId,
            nonce: Date.now(),
          });
          setActiveTab('export-etats');
          setIsRightMenuOpen(false);
          if (typeof document !== 'undefined' && document.fullscreenElement) {
            void document.exitFullscreen().catch(() => {});
          }
        }}
        onOpenSuiviRecosAnalyticsTab={() => {
          setActiveTab('suivi-recos-analytics');
          setIsRightMenuOpen(false);
          if (typeof document !== 'undefined' && document.fullscreenElement) {
            void document.exitFullscreen().catch(() => {});
          }
        }}
        onOpenWorkspaceTab={() => {
          setActiveTab('workspace');
          setIsRightMenuOpen(false);
        }}
        onOpenRecosTab={() => {
          setActiveTab('recos');
          setIsRightMenuOpen(false);
        }}
        onOpenSchemaTab={() => {
          setActiveTab('schema');
          setIsRightMenuOpen(false);
        }}
        onOpenScriptTab={() => {
          setActiveTab('script');
          setIsRightMenuOpen(false);
        }}
        onOpenDomDrawer={() => {
          setActiveTab('workspace');
          setIsRightMenuOpen(false);
          setIsDomDrawerOpen(true);
        }}
        workflowThemeId={workflowThemeId}
        onSelectWorkflowTheme={handleSelectWorkflowTheme}
        onResetServiceAuditWorkflow={() => void handleResetServiceAuditWorkflow()}
        onOpenShareServiceAuditModal={(node) => {
          setSarShareTargetNode(node ?? null);
          setIsSarShareModalOpen(true);
        }}
      />

      <ShareCollabModal
        room={shareModalRoom}
        isOpen={isShareModalOpen}
        workflowThemeId={workflowThemeId}
        onClose={() => setIsShareModalOpen(false)}
        onUpdateRoom={(nextRoom) => {
          appliedShareTimestampsRef.current[nextRoom.token] = nextRoom.updatedAt;
          setShareModalRoom(nextRoom);
        }}
        onValidatePhases={handleValidateSharePhases}
        onPreviewGuest={(token) => setGuestShareToken(token)}
      />

      <ServiceAuditShareModal
        isOpen={isSarShareModalOpen}
        workflowThemeId={workflowThemeId}
        onClose={() => setIsSarShareModalOpen(false)}
        sarRoot={currentSarRoot}
        initialTargetNode={sarShareTargetNode}
        wordBodies={wordBodies}
        session={session}
        knownUsers={sarKnownUsers}
        incomingShares={sarIncomingShares}
        outgoingShares={sarOutgoingShares}
        docsByNature={sarDocsByNature}
        onShareSuccess={handleSarShareSuccess}
        onOpenUrlShare={(node) => {
          setIsSarShareModalOpen(false);
          void handleOpenShareForWorkflowNode(node);
        }}
      />

      <ProductDemoTourOverlay
        isOpen={isProductDemoOpen}
        onClose={() => setIsProductDemoOpen(false)}
        activeTab={activeTab}
        isRightMenuOpen={isRightMenuOpen}
        onNavigateForDemo={(tab, openRightMenu) => {
          setActiveTab(tab);
          if (typeof openRightMenu === 'boolean') {
            setIsRightMenuOpen(openRightMenu);
          }
        }}
      />
    </div>
    </NavigationProvider>
  );
}
