import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Clipboard,
  ClipboardCheck,
  Copy,
  CopyPlus,
  Download,
  Eye,
  FileDown,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  FileUp,
  Folder,
  FolderOpen,
  FolderPlus,
  Layers,
  Lock,
  Menu,
  MessageSquareWarning,
  MoreVertical,
  MoveHorizontal,
  PanelRight,
  Pencil,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Table2,
  Trash2,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  buildFormatageDataForNode,
  normalizeWorkflowBaseTables,
  ParsedBaseTable,
  resolveMissionStepClassification,
} from '../data/missionStepsFormatData';
import type { MissionStepDocumentData } from '../types/missionStepDocument';
import { SharedRecoRowSnapshot, SharedWorkspaceRoom } from '../types/share';
import {
  ClientSessionConfig,
  RecoSourceMetadata,
  SourceDocFormat,
  WorkflowNodeStatus,
  WorkflowTreeNode,
} from '../types/workflow';
import {
  getStepDocumentFromSqlite,
  getStepTablesFromSqlite,
  importMissionStepFromDocFile,
  importMissionStepFromDocReportFile,
  importMissionStepFromExcelFile,
  loadEAuditSqliteDb,
  tablesToMarkdown,
} from '../utils/eAuditSqliteStore';
import { buildDefaultMissionStepReportDocument } from '../utils/missionStepDocumentModel';
import { exportMissionStepToDoc } from '../utils/missionStepDocExporter';
import { exportMissionStepReportToDoc } from '../utils/missionStepDocReportExporter';
import { exportMissionStepToExcel } from '../utils/missionStepExcelExporter';
import {
  detectNodePhaseKey,
  filterMissionTreeForStepAndPhases,
  filterNodeByAllowedPhases,
  findPreferredAuthorizedPhaseNode,
  getEnabledPhaseLabels,
  hasAnyAllowedPhase,
  isNodeInsideAuthorizedPhase,
  subtreeContainsPhaseNodes,
} from '../utils/sharePhaseTree';
import {
  fetchShareRoom,
  patchShareRoom,
  subscribeShareBroadcast,
} from '../utils/shareSyncClient';
import { parseImportedFiles } from '../utils/workflowArchive';
import {
  WORKFLOW_STATUS_LABELS,
  addChildNodeToTarget,
  addReviewNoteToNode,
  cloneNodeWithFreshIds,
  deleteNodesInTree,
  deleteReviewNoteInTree,
  findNodeById,
  findNodePath,
  insertNodesAtTarget,
  moveNodesByDirection,
  renameNodeInTree,
  resolveContainerTargetId,
  setNodesStatusInTree,
  toggleReviewNoteStatusInTree,
} from '../utils/workflowTreeOps';
import { MissionStepTableViewer } from './MissionStepTableViewer';
import {
  applyWorkflowThemeToDocument,
  getWorkflowTheme,
  loadSavedWorkflowTheme,
} from '../utils/workflowTheme';

type GuestPieceNatureId =
  | 'excel-workbook'
  | 'word-report'
  | 'step-type-1'
  | 'step-type-2'
  | 'step-type-3'
  | 'doc-source-docx'
  | 'doc-source-pdf'
  | 'doc-source-csv';

const GUEST_PIECE_NATURES: Array<{
  id: GuestPieceNatureId;
  label: string;
  ext: SourceDocFormat;
}> = [
  { id: 'excel-workbook', label: 'Classeur Excel (.xlsx · Multi-onglets)', ext: 'xlsx' },
  { id: 'word-report', label: 'Rapport Word A4 (.docx · Mode Page Word)', ext: 'docx' },
  { id: 'step-type-1', label: 'Étape standard (2 tables liées)', ext: 'docx' },
  { id: 'step-type-2', label: 'Feuille de couverture / révision (Multi-tables)', ext: 'docx' },
  { id: 'step-type-3', label: 'FRAP / Reco (6 tables liées)', ext: 'docx' },
  { id: 'doc-source-docx', label: 'Document source (.docx)', ext: 'docx' },
  { id: 'doc-source-pdf', label: 'Document source (.pdf)', ext: 'pdf' },
  { id: 'doc-source-csv', label: 'Document source (.csv)', ext: 'csv' },
];

function buildStarterExcelTablesForGuestNode(
  title: string,
  clientName: string,
  note?: string
): ParsedBaseTable[] {
  const ts = Date.now();
  return [
    {
      id: `tbl-xlsx-1-${ts}`,
      title: `${title} — Synthèse`,
      sheetName: 'Feuille 1 · Synthèse',
      headers: ['Rubrique', 'Description'],
      rows: [
        ['Document', title],
        ['Client / Exercice', `${clientName} · 2026`],
        ['Nature', 'Classeur Excel multi-onglets (.xlsx)'],
        ['Observations initiales', note?.trim() || 'À compléter collaborativement'],
      ],
    },
    {
      id: `tbl-xlsx-2-${ts}`,
      title: 'Données & Contrôles',
      sheetName: 'Feuille 2 · Analyses',
      headers: ['no', 'Élément / Compte', 'Valeur N', 'Valeur N-1', 'Écart', 'Observation'],
      rows: [
        ['1', 'Rubrique contrôle 01', '0', '0', '0', '—'],
        ['2', 'Rubrique contrôle 02', '0', '0', '0', '—'],
      ],
    },
  ];
}

interface SharedGuestWorkspaceProps {
  token: string;
  onExitGuestMode: () => void;
}

const GUEST_ACTOR_STORAGE_KEY = 'eaudit_guest_actor_name';

function findFirstStepNode(node: WorkflowTreeNode | undefined | null): WorkflowTreeNode | null {
  if (!node) return null;
  if (node.nodeType === 'document' && resolveMissionStepClassification(node).isStep) {
    return node;
  }
  if (node.children) {
    for (const child of node.children) {
      const found = findFirstStepNode(child);
      if (found) return found;
    }
  }
  return null;
}

function collectExpandableIds(
  node: WorkflowTreeNode | undefined | null,
  out = new Set<string>()
): Set<string> {
  if (!node) return out;
  if (node.children && node.children.length > 0) {
    out.add(node.id);
    node.children.forEach((c) => collectExpandableIds(c, out));
  }
  return out;
}

function readGuestFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',').pop() || '' : result;
      resolve(base64);
    };
    reader.onerror = () =>
      reject(new Error(`Impossible de lire le fichier « ${file.name} ».`));
    reader.readAsDataURL(file);
  });
}

interface ParsedImportedFileResponse {
  kind: 'word' | 'excel' | 'text';
  document?: MissionStepDocumentData;
  tables?: ParsedBaseTable[];
  sheets?: string[];
  textPreview?: string;
}

async function parseImportedFileViaServer(
  file: File,
  stepLabel?: string
): Promise<ParsedImportedFileResponse | null> {
  try {
    const fileBase64 = await readGuestFileAsBase64(file);
    const res = await fetch('/api/files/parse-imported', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fileName: file.name,
        fileBase64,
        stepLabel: stepLabel || file.name,
      }),
    });
    if (!res.ok) return null;
    return (await res.json()) as ParsedImportedFileResponse;
  } catch {
    return null;
  }
}

function filterWorkflowTreeByQuery(
  node: WorkflowTreeNode,
  rawQuery: string
): WorkflowTreeNode | null {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return node;
  const selfMatches =
    node.label.toLowerCase().includes(q) ||
    (node.owner || '').toLowerCase().includes(q);
  const filteredChildren = (node.children || [])
    .map((child) => filterWorkflowTreeByQuery(child, rawQuery))
    .filter((child): child is WorkflowTreeNode => Boolean(child));
  if (selfMatches || filteredChildren.length > 0) {
    return {
      ...node,
      children: filteredChildren.length > 0 ? filteredChildren : node.children,
    };
  }
  return null;
}

function isProtectedPhaseFolder(node: WorkflowTreeNode): boolean {
  if (node.nodeType === 'document' || node.nodeType === 'collection') return false;
  const norm = node.label
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
  return /^phase\s+(de\s+)?(preparation|realisation|conclusion)\b/.test(norm);
}

const STATUT_OPTIONS: Array<{
  label: 'Réalisé' | 'En attente' | 'Reporté' | 'Non réalisé';
  status: WorkflowNodeStatus;
}> = [
  { label: 'Non réalisé', status: 'todo' },
  { label: 'Reporté', status: 'in-progress' },
  { label: 'En attente', status: 'in-review' },
  { label: 'Réalisé', status: 'validated' },
];

export const SharedGuestWorkspace: React.FC<SharedGuestWorkspaceProps> = ({
  token,
  onExitGuestMode,
}) => {
  const [room, setRoom] = useState<SharedWorkspaceRoom | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    applyWorkflowThemeToDocument(room?.workflowThemeId ?? loadSavedWorkflowTheme());
  }, [room?.workflowThemeId]);

  const activeTheme = useMemo(
    () => getWorkflowTheme(room?.workflowThemeId ?? loadSavedWorkflowTheme()),
    [room?.workflowThemeId]
  );
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [guestActor, setGuestActor] = useState<string>(() => {
    if (typeof window === 'undefined') return 'Collaborateur / Opérationnel';
    return (
      window.sessionStorage.getItem(GUEST_ACTOR_STORAGE_KEY) ||
      'Collaborateur / Opérationnel'
    );
  });

  // Pour workflow-dossier : nœud sélectionné & nœuds dépliés
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());

  // Formulaires collaboratifs TreeView (Collection, Pièce, Sous-section, Renommage, Suppression, Contenu pièce, Menu contextuel)
  const [creationMode, setCreationMode] = useState<
    'collection' | 'piece' | 'sous-section' | null
  >(null);
  const [creationTargetId, setCreationTargetId] = useState<string | null>(null);
  const [newCollectionLabel, setNewCollectionLabel] = useState('');
  const [newSubSectionLabel, setNewSubSectionLabel] = useState('');
  const [newPieceLabel, setNewPieceLabel] = useState('');
  const [newPieceNature, setNewPieceNature] =
    useState<GuestPieceNatureId>('excel-workbook');
  const [newPieceNote, setNewPieceNote] = useState('');
  const [renamingNodeId, setRenamingNodeId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteNodeId, setConfirmDeleteNodeId] = useState<string | null>(null);
  const [clipboardNodeId, setClipboardNodeId] = useState<string | null>(null);
  const [notesInspectorNodeId, setNotesInspectorNodeId] = useState<string | null>(null);
  const [newReviewNoteDraft, setNewReviewNoteDraft] = useState('');
  const [docBodyDraft, setDocBodyDraft] = useState('');
  const [docBodyDirty, setDocBodyDirty] = useState(false);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    node: WorkflowTreeNode;
  } | null>(null);

  // Pour suivi-recos : ligne sélectionnée pour édition détaillée
  const [editingRecoCell, setEditingRecoCell] = useState<{
    nodeId: string;
    field: keyof RecoSourceMetadata;
    draft: string;
  } | null>(null);
  const [recoSearch, setRecoSearch] = useState('');
  const [showWorkflowPane, setShowWorkflowPane] = useState(true);
  const [showGuestSidebarMenu, setShowGuestSidebarMenu] = useState(false);
  const [guestTreeSearch, setGuestTreeSearch] = useState('');
  const [showStepImportSubmenu, setShowStepImportSubmenu] = useState(false);
  const [showStepExportSubmenu, setShowStepExportSubmenu] = useState(false);
  const [guestStepInitialViewMode, setGuestStepInitialViewMode] = useState<
    'tables' | 'document' | undefined
  >(undefined);
  const [guestTreeWidthPx, setGuestTreeWidthPx] = useState<number>(() => {
    if (typeof window === 'undefined') return 420;
    try {
      const saved = Number.parseInt(
        window.localStorage.getItem('eaudit_guest_treeview_width_v1') || '',
        10
      );
      if (Number.isFinite(saved) && saved >= 240 && saved <= 860) return saved;
    } catch {
      // ignore storage errors
    }
    return 420;
  });
  const [isResizingGuestSplit, setIsResizingGuestSplit] = useState(false);
  const [recoContextMenu, setRecoContextMenu] = useState<{
    x: number;
    y: number;
    row: SharedRecoRowSnapshot & { lastEditedBy?: string };
    field?: keyof RecoSourceMetadata;
  } | null>(null);

  const mutationSeqRef = useRef(0);
  const isPatchingRef = useRef(false);
  const guestSplitContainerRef = useRef<HTMLDivElement | null>(null);
  const guestSidebarMenuRef = useRef<HTMLDivElement | null>(null);
  const fileUploadInputRef = useRef<HTMLInputElement | null>(null);
  const importTargetIdRef = useRef<string | null>(null);
  const replaceDocUploadInputRef = useRef<HTMLInputElement | null>(null);
  const replaceDocTargetNodeRef = useRef<WorkflowTreeNode | null>(null);
  const stepDocUploadInputRef = useRef<HTMLInputElement | null>(null);
  const stepReportDocUploadInputRef = useRef<HTMLInputElement | null>(null);
  const stepExcelUploadInputRef = useRef<HTMLInputElement | null>(null);
  const stepDocTargetNodeRef = useRef<WorkflowTreeNode | null>(null);
  const stepImportOptionsRef = useRef<{
    designMode: 'auto' | 'with-design' | 'without-design';
  }>({ designMode: 'auto' });
  const contextMenuRef = useRef<HTMLDivElement | null>(null);
  const recoContextMenuRef = useRef<HTMLDivElement | null>(null);
  const knownFolderIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(GUEST_ACTOR_STORAGE_KEY, guestActor);
    }
  }, [guestActor]);

  useEffect(() => {
    if (!contextMenu && !recoContextMenu && !showGuestSidebarMenu) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        contextMenu &&
        contextMenuRef.current &&
        !contextMenuRef.current.contains(e.target as Node)
      ) {
        setContextMenu(null);
      }
      if (
        recoContextMenu &&
        recoContextMenuRef.current &&
        !recoContextMenuRef.current.contains(e.target as Node)
      ) {
        setRecoContextMenu(null);
      }
      if (
        showGuestSidebarMenu &&
        guestSidebarMenuRef.current &&
        !guestSidebarMenuRef.current.contains(e.target as Node)
      ) {
        setShowGuestSidebarMenu(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setContextMenu(null);
        setRecoContextMenu(null);
        setShowGuestSidebarMenu(false);
      }
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [contextMenu, recoContextMenu, showGuestSidebarMenu]);

  const loadRoom = useCallback(
    async (isInitial = false) => {
      if (!isInitial && isPatchingRef.current) return;
      const startSeq = mutationSeqRef.current;
      if (isInitial) setLoading(true);
      const fetched = await fetchShareRoom(token);
      if (!isInitial && (isPatchingRef.current || startSeq !== mutationSeqRef.current)) {
        return;
      }
      if (fetched) {
        setRoom((prev) => {
          if (prev && fetched.updatedAt <= prev.updatedAt) return prev;
          return fetched;
        });
        if (isInitial) {
          if (fetched.shareType === 'mission-step' && (fetched.node || fetched.nodeId)) {
            const stepTargetId = fetched.nodeId || fetched.node?.id || null;
            setSelectedNodeId(stepTargetId);
            if (fetched.includeMissionWorkflow && fetched.missionTree) {
              const visible = filterMissionTreeForStepAndPhases(
                fetched.missionTree,
                stepTargetId || '',
                fetched.allowedPhases
              );
              const allExp = collectExpandableIds(visible);
              knownFolderIdsRef.current = new Set(allExp);
              setExpandedIds(allExp);
            }
          } else if (fetched.shareType === 'workflow-dossier' && fetched.node) {
            const visible = filterNodeByAllowedPhases(fetched.node, fetched.allowedPhases);
            const allExp = collectExpandableIds(visible);
            knownFolderIdsRef.current = new Set(allExp);
            setExpandedIds(allExp);
            const initialSelection =
              findFirstStepNode(visible) ??
              findPreferredAuthorizedPhaseNode(visible, fetched.allowedPhases) ??
              visible;
            setSelectedNodeId(initialSelection.id);
          }
        }
      } else if (isInitial) {
        setRoom(null);
      }
      if (isInitial) setLoading(false);
    },
    [token]
  );

  useEffect(() => {
    void loadRoom(true);
    const unsub = subscribeShareBroadcast((incoming) => {
      if (incoming.token === token && !isPatchingRef.current) {
        setRoom((prev) => {
          if (prev && incoming.updatedAt <= prev.updatedAt) return prev;
          return incoming;
        });
      }
    });
    const timer = window.setInterval(() => {
      void loadRoom(false);
    }, 2500);
    return () => {
      unsub();
      window.clearInterval(timer);
    };
  }, [token, loadRoom]);

  const guestSession: ClientSessionConfig = useMemo(
    () => ({
      email: room?.ownerEmail || 'collaborateur@externe.local',
      client: room?.clientName || 'Espace collaboratif',
      userSignature: room?.ownerSignature || 'EXT',
      userApiKey: '',
      teamApiKey: '',
      userWorkflowVisible: true,
      teamWorkflowVisible: true,
      serviceAuditWorkflowVisible: true,
    }),
    [room?.ownerEmail, room?.clientName, room?.ownerSignature]
  );

  const visibleWorkflowTree = useMemo(() => {
    if (!room) return null;
    if (room.shareType === 'workflow-dossier') {
      return room.node
        ? filterNodeByAllowedPhases(room.node, room.allowedPhases)
        : null;
    }
    if (room.shareType === 'mission-step') {
      if (!room.includeMissionWorkflow || !room.missionTree) return null;
      const stepId = room.nodeId || room.node?.id || '';
      return filterMissionTreeForStepAndPhases(
        room.missionTree,
        stepId,
        room.allowedPhases
      );
    }
    return null;
  }, [
    room?.shareType,
    room?.node,
    room?.nodeId,
    room?.includeMissionWorkflow,
    room?.missionTree,
    room?.allowedPhases,
  ]);

  const displayedWorkflowTree = useMemo(() => {
    if (!visibleWorkflowTree) return null;
    if (!guestTreeSearch.trim()) return visibleWorkflowTree;
    return filterWorkflowTreeByQuery(visibleWorkflowTree, guestTreeSearch);
  }, [visibleWorkflowTree, guestTreeSearch]);

  const showWorkflowSplit = useMemo(() => {
    if (!room) return false;
    return room.shareType === 'workflow-dossier' || room.shareType === 'mission-step';
  }, [room]);

  const isPhasedWorkflow = useMemo(() => {
    if (!room) return false;
    if (room.shareType === 'workflow-dossier' && room.node) {
      return Boolean(room.allowedPhases) || subtreeContainsPhaseNodes(room.node);
    }
    if (
      room.shareType === 'mission-step' &&
      room.includeMissionWorkflow &&
      room.missionTree
    ) {
      return Boolean(room.allowedPhases) || subtreeContainsPhaseNodes(room.missionTree);
    }
    return false;
  }, [room]);

  const hasPendingPhaseValidation = useMemo(() => {
    if (!room || room.shareType !== 'workflow-dossier' || !isPhasedWorkflow) {
      return false;
    }
    return !hasAnyAllowedPhase(room.allowedPhases);
  }, [isPhasedWorkflow, room]);

  const enabledPhaseLabels = useMemo(
    () => getEnabledPhaseLabels(room?.allowedPhases),
    [room?.allowedPhases]
  );

  // Déplier automatiquement les nouveaux dossiers/phases validés par le propriétaire
  useEffect(() => {
    if (!visibleWorkflowTree) return;
    const currentExpandable = collectExpandableIds(visibleWorkflowTree);
    const newlyDiscovered: string[] = [];
    currentExpandable.forEach((id) => {
      if (!knownFolderIdsRef.current.has(id)) {
        newlyDiscovered.push(id);
        knownFolderIdsRef.current.add(id);
      }
    });
    if (newlyDiscovered.length > 0) {
      setExpandedIds((prev) => {
        const next = new Set(prev);
        newlyDiscovered.forEach((id) => next.add(id));
        return next;
      });
    }
  }, [visibleWorkflowTree]);

  const activeNode: WorkflowTreeNode | null = useMemo(() => {
    if (!room) return null;
    if (visibleWorkflowTree && selectedNodeId) {
      const found = findNodeById([visibleWorkflowTree], selectedNodeId);
      if (found) return found;
    }
    if (room.shareType === 'mission-step') {
      const stepId = room.nodeId || room.node?.id;
      if (visibleWorkflowTree && stepId) {
        const stepInTree = findNodeById([visibleWorkflowTree], stepId);
        if (stepInTree) return stepInTree;
      }
      return room.node ?? null;
    }
    if (!visibleWorkflowTree) return null;
    return (
      findFirstStepNode(visibleWorkflowTree) ??
      findPreferredAuthorizedPhaseNode(visibleWorkflowTree, room.allowedPhases) ??
      visibleWorkflowTree
    );
  }, [room, visibleWorkflowTree, selectedNodeId]);

  const activeIsSpreadsheetOrStep = useMemo(() => {
    if (!activeNode || !room || activeNode.nodeType !== 'document') return false;
    return (
      resolveMissionStepClassification(activeNode).isStep ||
      (room.tablesByNodeId?.[activeNode.id]?.length ?? 0) > 0 ||
      Boolean(room.stepDocumentsByNodeId?.[activeNode.id]) ||
      activeNode.sourceDocFormat === 'xlsx' ||
      activeNode.missionStepKey === 'excel-workbook' ||
      activeNode.missionStepKey === 'word-report'
    );
  }, [activeNode, room]);

  const activeStepTables: ParsedBaseTable[] = useMemo(() => {
    if (!activeNode || !room || !activeIsSpreadsheetOrStep) return [];
    const saved = room.tablesByNodeId?.[activeNode.id];
    if (saved && saved.length > 0) {
      return normalizeWorkflowBaseTables(saved);
    }
    if (
      activeNode.sourceDocFormat === 'xlsx' ||
      activeNode.missionStepKey === 'excel-workbook'
    ) {
      return normalizeWorkflowBaseTables(
        buildStarterExcelTablesForGuestNode(
          activeNode.label,
          room.clientName,
          room.wordBodies?.[activeNode.id]
        )
      );
    }
    return normalizeWorkflowBaseTables(
      buildFormatageDataForNode(activeNode, room.clientName, '2026').baseTables
    );
  }, [activeNode, activeIsSpreadsheetOrStep, room?.tablesByNodeId, room?.clientName, room?.wordBodies]);

  const resolvedStepInitialViewMode: 'tables' | 'document' | undefined = useMemo(() => {
    if (guestStepInitialViewMode) return guestStepInitialViewMode;
    if (
      activeNode &&
      (activeNode.missionStepKey === 'word-report' ||
        room?.stepDocumentsByNodeId?.[activeNode.id]?.sourceFileName)
    ) {
      return 'document';
    }
    return undefined;
  }, [guestStepInitialViewMode, activeNode, room?.stepDocumentsByNodeId]);

  const notesInspectorNode: WorkflowTreeNode | null = useMemo(() => {
    if (!notesInspectorNodeId || !visibleWorkflowTree) return null;
    return findNodeById([visibleWorkflowTree], notesInspectorNodeId);
  }, [notesInspectorNodeId, visibleWorkflowTree]);

  // Cible autorisée pour la création de collections / ajout de pièces dans la TreeView
  const targetContainerNode: WorkflowTreeNode | null = useMemo(() => {
    if (!visibleWorkflowTree || !room || hasPendingPhaseValidation) return null;
    if (
      creationTargetId &&
      isNodeInsideAuthorizedPhase(visibleWorkflowTree, creationTargetId, room.allowedPhases)
    ) {
      const explicitTarget = findNodeById([visibleWorkflowTree], creationTargetId);
      if (explicitTarget) {
        if (explicitTarget.nodeType === 'document') {
          const cid = resolveContainerTargetId([visibleWorkflowTree], explicitTarget.id);
          return findNodeById([visibleWorkflowTree], cid) ?? explicitTarget;
        }
        return explicitTarget;
      }
    }
    if (
      activeNode &&
      isNodeInsideAuthorizedPhase(visibleWorkflowTree, activeNode.id, room.allowedPhases)
    ) {
      if (activeNode.nodeType === 'document') {
        const containerId = resolveContainerTargetId([visibleWorkflowTree], activeNode.id);
        return findNodeById([visibleWorkflowTree], containerId) ?? activeNode;
      }
      return activeNode;
    }
    if (hasAnyAllowedPhase(room.allowedPhases)) {
      return findPreferredAuthorizedPhaseNode(visibleWorkflowTree, room.allowedPhases);
    }
    return null;
  }, [visibleWorkflowTree, room, hasPendingPhaseValidation, creationTargetId, activeNode]);

  // Synchroniser le brouillon du document non-étape sélectionné quand on change de nœud
  useEffect(() => {
    if (!activeNode || !room) return;
    if (
      activeNode.nodeType === 'document' &&
      !resolveMissionStepClassification(activeNode).isStep
    ) {
      const serverBody =
        room.wordBodies?.[activeNode.id] ??
        `Pièce : ${activeNode.label}\nAjoutée dans le dossier collaboratif (${room.clientName}).`;
      setDocBodyDraft(serverBody);
      setDocBodyDirty(false);
    }
  }, [activeNode?.id]);

  // Si un patch externe met à jour le document non-étape et qu'il n'est pas en cours d'édition
  useEffect(() => {
    if (!activeNode || !room || docBodyDirty) return;
    if (
      activeNode.nodeType === 'document' &&
      !resolveMissionStepClassification(activeNode).isStep
    ) {
      const serverBody = room.wordBodies?.[activeNode.id];
      if (typeof serverBody === 'string' && serverBody !== docBodyDraft) {
        setDocBodyDraft(serverBody);
      }
    }
  }, [room?.wordBodies, activeNode?.id, docBodyDirty]);

  const showToast = (msg: string) => {
    setSyncMessage(msg);
    window.setTimeout(() => setSyncMessage(null), 3400);
  };

  const handleStartGuestSplitResize = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !guestSplitContainerRef.current) return;
    e.preventDefault();
    e.stopPropagation();

    const containerRect = guestSplitContainerRef.current.getBoundingClientRect();
    setIsResizingGuestSplit(true);
    document.body.style.cursor = 'ew-resize';
    document.body.style.userSelect = 'none';

    let latestWidth = guestTreeWidthPx;

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const minTreeWidth = 240;
      const minLeftWidth = 340;
      const maxTreeWidth = Math.max(
        minTreeWidth,
        Math.min(860, Math.round(containerRect.width - minLeftWidth))
      );
      const raw = Math.round(containerRect.right - moveEvent.clientX);
      latestWidth = Math.max(minTreeWidth, Math.min(maxTreeWidth, raw));
      setGuestTreeWidthPx(latestWidth);
    };

    const handlePointerUp = () => {
      setIsResizingGuestSplit(false);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      try {
        window.localStorage.setItem('eaudit_guest_treeview_width_v1', String(latestWidth));
      } catch {
        // ignore storage errors
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
  };

  const handleGuestStepTablesChange = async (
    targetNode: WorkflowTreeNode,
    nextTables: ParsedBaseTable[],
    reason: string
  ) => {
    if (!room || !room.active || !room.allowEdit) {
      setErrorBanner('Modification refusée : accès en lecture seule ou partage désactivé.');
      return;
    }
    setErrorBanner(null);
    mutationSeqRef.current += 1;
    isPatchingRef.current = true;
    const actor = guestActor.trim() || 'Collaborateur invité';
    const optimistic: SharedWorkspaceRoom = {
      ...room,
      tablesByNodeId: {
        ...room.tablesByNodeId,
        [targetNode.id]: nextTables,
      },
      updatedAt: Math.max(Date.now(), room.updatedAt + 1),
      lastModifiedBy: actor,
    };
    setRoom(optimistic);

    try {
      const updated = await patchShareRoom(room.token, {
        tablesByNodeId: {
          [targetNode.id]: nextTables,
        },
        actor,
        changeSummary: `${targetNode.label} : ${reason}`,
      });
      if (updated) {
        setRoom(updated);
        showToast(
          `Modification intégrée chez ${room.ownerName} (${new Date().toLocaleTimeString('fr-FR')})`
        );
      }
    } finally {
      isPatchingRef.current = false;
    }
  };

  const handleGuestStepDocumentChange = async (
    targetNode: WorkflowTreeNode,
    nextDoc: MissionStepDocumentData,
    reason: string
  ) => {
    if (!room || !room.active || !room.allowEdit) {
      setErrorBanner('Modification refusée : accès en lecture seule ou partage désactivé.');
      return;
    }
    setErrorBanner(null);
    mutationSeqRef.current += 1;
    isPatchingRef.current = true;
    const actor = guestActor.trim() || 'Collaborateur invité';
    const optimistic: SharedWorkspaceRoom = {
      ...room,
      stepDocumentsByNodeId: {
        ...(room.stepDocumentsByNodeId || {}),
        [targetNode.id]: nextDoc,
      },
      updatedAt: Math.max(Date.now(), room.updatedAt + 1),
      lastModifiedBy: actor,
    };
    setRoom(optimistic);

    try {
      const updated = await patchShareRoom(room.token, {
        stepDocumentsByNodeId: {
          [targetNode.id]: nextDoc,
        },
        actor,
        changeSummary: `${targetNode.label} : ${reason}`,
      });
      if (updated) {
        setRoom(updated);
        showToast(
          `Rapport Word synchronisé chez ${room.ownerName} (${new Date().toLocaleTimeString('fr-FR')})`
        );
      }
    } finally {
      isPatchingRef.current = false;
    }
  };

  const handleGuestStepTablesAndDocChange = async (
    targetNode: WorkflowTreeNode,
    nextTables: ParsedBaseTable[],
    nextDoc: MissionStepDocumentData | null | undefined,
    reason: string,
    wordBodyText?: string
  ) => {
    if (!room || !room.active || !room.allowEdit) {
      setErrorBanner('Modification refusée : accès en lecture seule ou partage désactivé.');
      return;
    }
    setErrorBanner(null);
    mutationSeqRef.current += 1;
    isPatchingRef.current = true;
    const actor = guestActor.trim() || 'Collaborateur invité';
    const optimistic: SharedWorkspaceRoom = {
      ...room,
      tablesByNodeId: {
        ...room.tablesByNodeId,
        [targetNode.id]: nextTables,
      },
      stepDocumentsByNodeId: nextDoc
        ? {
            ...(room.stepDocumentsByNodeId || {}),
            [targetNode.id]: nextDoc,
          }
        : room.stepDocumentsByNodeId,
      wordBodies: wordBodyText
        ? {
            ...(room.wordBodies || {}),
            [targetNode.id]: wordBodyText,
          }
        : room.wordBodies,
      updatedAt: Math.max(Date.now(), room.updatedAt + 1),
      lastModifiedBy: actor,
    };
    setRoom(optimistic);

    try {
      const updated = await patchShareRoom(room.token, {
        tablesByNodeId: {
          [targetNode.id]: nextTables,
        },
        ...(nextDoc
          ? {
              stepDocumentsByNodeId: {
                [targetNode.id]: nextDoc,
              },
            }
          : {}),
        ...(wordBodyText
          ? {
              wordBodies: {
                [targetNode.id]: wordBodyText,
              },
            }
          : {}),
        actor,
        changeSummary: `${targetNode.label} : ${reason}`,
      });
      if (updated) {
        setRoom(updated);
        showToast(
          `Document importé et synchronisé chez ${room.ownerName} (${new Date().toLocaleTimeString('fr-FR')})`
        );
      }
    } finally {
      isPatchingRef.current = false;
    }
  };

  const handleGuestStepDocUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    const targetNode = stepDocTargetNodeRef.current;
    const importOpts = stepImportOptionsRef.current;
    e.target.value = '';
    if (!file || !targetNode || !room || !room.allowEdit) return;
    const actor = guestActor.trim() || 'Collaborateur invité';
    try {
      const result = await importMissionStepFromDocFile(
        file,
        targetNode,
        room.clientName,
        actor,
        importOpts
      );
      const modeTag =
        importOpts.designMode === 'with-design' ? ' · [Modélisation design]' : '';
      await handleGuestStepTablesChange(
        targetNode,
        result.tables,
        `Import .doc (${file.name} · ${result.tables.length} tables${modeTag})`
      );
      setSelectedNodeId(targetNode.id);
    } catch (err) {
      setErrorBanner(
        err instanceof Error
          ? err.message
          : `Impossible d'importer le fichier « ${file.name} ».`
      );
    }
  };

  const handleGuestStepExcelUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    const targetNode = stepDocTargetNodeRef.current;
    const importOpts = stepImportOptionsRef.current;
    e.target.value = '';
    if (!file || !targetNode || !room || !room.allowEdit) return;
    const actor = guestActor.trim() || 'Collaborateur invité';
    try {
      const result = await importMissionStepFromExcelFile(
        file,
        targetNode,
        room.clientName,
        actor,
        importOpts
      );
      const modeTag =
        importOpts.designMode === 'with-design' ? ' · [Modélisation design]' : '';
      await handleGuestStepTablesChange(
        targetNode,
        result.tables,
        `Import Excel (${file.name} · ${result.tables.length} tables${modeTag})`
      );
      setSelectedNodeId(targetNode.id);
    } catch (err) {
      setErrorBanner(
        err instanceof Error
          ? err.message
          : `Impossible d'importer le fichier Excel « ${file.name} ».`
      );
    }
  };

  const handleGuestStepReportDocUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    const targetNode = stepDocTargetNodeRef.current;
    const importOpts = stepImportOptionsRef.current;
    e.target.value = '';
    if (!file || !targetNode || !room || !room.allowEdit) return;
    const actor = guestActor.trim() || 'Collaborateur invité';
    try {
      const result = await importMissionStepFromDocReportFile(
        file,
        targetNode,
        room.clientName,
        actor,
        importOpts
      );
      const modeTag =
        importOpts.designMode === 'with-design' ? ' · [Modélisation design]' : '';
      setGuestStepInitialViewMode('document');
      await handleGuestStepTablesAndDocChange(
        targetNode,
        result.tables,
        result.document ?? null,
        `Import Rapport Word (${file.name} · ${result.tables.length} tables${modeTag})`
      );
      setSelectedNodeId(targetNode.id);
    } catch (err) {
      setErrorBanner(
        err instanceof Error
          ? err.message
          : `Impossible d'importer le rapport Word « ${file.name} ».`
      );
    }
  };

  const handleExportGuestStepToDoc = (
    targetNode: WorkflowTreeNode,
    designMode: 'auto' | 'with-design' | 'without-design' = 'auto'
  ) => {
    if (!room) return;
    try {
      const explicitTables = room.tablesByNodeId?.[targetNode.id];
      const tables = explicitTables && explicitTables.length > 0
        ? normalizeWorkflowBaseTables(explicitTables)
        : normalizeWorkflowBaseTables(
            getStepTablesFromSqlite(
              loadEAuditSqliteDb(guestSession),
              targetNode,
              guestSession.client
            ).tables
          );
      const res = exportMissionStepToDoc({
        node: targetNode,
        tables,
        session: guestSession,
        designMode,
      });
      showToast(`Export .doc généré : ${res.filename}`);
    } catch (err) {
      setErrorBanner(
        err instanceof Error
          ? err.message
          : "Impossible d'exporter cette étape de mission en .doc."
      );
    }
  };

  const handleExportGuestStepToDocReport = (
    targetNode: WorkflowTreeNode,
    designMode: 'auto' | 'with-design' | 'without-design' = 'auto'
  ) => {
    if (!room) return;
    try {
      const db = loadEAuditSqliteDb(guestSession);
      const explicitTables = room.tablesByNodeId?.[targetNode.id];
      const tables = explicitTables && explicitTables.length > 0
        ? normalizeWorkflowBaseTables(explicitTables)
        : normalizeWorkflowBaseTables(
            getStepTablesFromSqlite(db, targetNode, guestSession.client).tables
          );
      const documentData = getStepDocumentFromSqlite(db, targetNode);
      const res = exportMissionStepReportToDoc({
        node: targetNode,
        tables,
        document: documentData,
        session: guestSession,
        designMode,
      });
      showToast(`Export Rapport .doc généré : ${res.filename}`);
    } catch (err) {
      setErrorBanner(
        err instanceof Error
          ? err.message
          : "Impossible d'exporter le rapport Word (.doc) de cette étape."
      );
    }
  };

  const handleExportGuestStepToExcel = async (
    targetNode: WorkflowTreeNode,
    designMode: 'auto' | 'with-design' | 'without-design' = 'auto'
  ) => {
    if (!room) return;
    try {
      const explicitTables = room.tablesByNodeId?.[targetNode.id];
      const tables = explicitTables && explicitTables.length > 0
        ? normalizeWorkflowBaseTables(explicitTables)
        : normalizeWorkflowBaseTables(
            getStepTablesFromSqlite(
              loadEAuditSqliteDb(guestSession),
              targetNode,
              guestSession.client
            ).tables
          );
      const res = await exportMissionStepToExcel({
        node: targetNode,
        tables,
        session: guestSession,
        designMode,
      });
      showToast(`Export Excel généré : ${res.filename}`);
    } catch (err) {
      setErrorBanner(
        err instanceof Error
          ? err.message
          : "Impossible d'exporter cette étape de mission en Excel."
      );
    }
  };

  const handleGuestTreeMutation = async (
    nextTreeNode: WorkflowTreeNode,
    changeSummary: string,
    wordBodiesPatch?: Record<string, string>,
    nextSelectedId?: string,
    expandAlsoIds?: string[],
    tablesPatch?: Record<string, ParsedBaseTable[]>,
    stepDocumentsPatch?: Record<string, MissionStepDocumentData>
  ) => {
    if (!room || !room.active || !room.allowEdit) {
      setErrorBanner('Action refusée : accès en lecture seule ou partage désactivé.');
      return;
    }
    if (hasPendingPhaseValidation) {
      setErrorBanner(
        'Action bloquée : le propriétaire doit d’abord valider au moins une phase.'
      );
      return;
    }
    setErrorBanner(null);
    mutationSeqRef.current += 1;
    isPatchingRef.current = true;
    const actor = guestActor.trim() || 'Collaborateur invité';

    if (expandAlsoIds && expandAlsoIds.length > 0) {
      setExpandedIds((prev) => {
        const next = new Set(prev);
        expandAlsoIds.forEach((id) => {
          next.add(id);
          knownFolderIdsRef.current.add(id);
        });
        return next;
      });
    }
    if (nextSelectedId) {
      setSelectedNodeId(nextSelectedId);
    }

    const isMissionStepWorkflow = room.shareType === 'mission-step';
    const updatedPrimaryStepNode =
      isMissionStepWorkflow && room.nodeId
        ? findNodeById([nextTreeNode], room.nodeId) ?? room.node
        : undefined;

    const optimistic: SharedWorkspaceRoom = {
      ...room,
      ...(isMissionStepWorkflow
        ? {
            missionTree: nextTreeNode,
            ...(updatedPrimaryStepNode ? { node: updatedPrimaryStepNode } : {}),
          }
        : { node: nextTreeNode }),
      wordBodies: wordBodiesPatch
        ? { ...(room.wordBodies || {}), ...wordBodiesPatch }
        : room.wordBodies,
      tablesByNodeId: tablesPatch
        ? { ...room.tablesByNodeId, ...tablesPatch }
        : room.tablesByNodeId,
      stepDocumentsByNodeId: stepDocumentsPatch
        ? { ...(room.stepDocumentsByNodeId || {}), ...stepDocumentsPatch }
        : room.stepDocumentsByNodeId,
      updatedAt: Math.max(Date.now(), room.updatedAt + 1),
      lastModifiedBy: actor,
    };
    setRoom(optimistic);

    try {
      const updated = await patchShareRoom(room.token, {
        ...(isMissionStepWorkflow
          ? {
              missionTree: nextTreeNode,
              ...(updatedPrimaryStepNode ? { node: updatedPrimaryStepNode } : {}),
            }
          : { node: nextTreeNode }),
        wordBodies: wordBodiesPatch,
        tablesByNodeId: tablesPatch,
        stepDocumentsByNodeId: stepDocumentsPatch,
        actor,
        changeSummary,
      });
      if (updated) {
        setRoom(updated);
        showToast(`Workflow synchronisé chez ${room.ownerName}`);
      }
    } finally {
      isPatchingRef.current = false;
    }
  };

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!visibleWorkflowTree || !targetContainerNode || !room) return;
    const label = newCollectionLabel.trim();
    if (!label) return;

    const actor = guestActor.trim() || 'Collaborateur invité';
    const sig = actor.slice(0, 6).toUpperCase() || 'EXT';
    const colId = `col-guest-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newCol: WorkflowTreeNode = {
      id: colId,
      label,
      nodeType: 'collection',
      natureId: targetContainerNode.natureId || 'ex-audit',
      owner: sig,
      ownerEmail: room.ownerEmail,
      status: 'todo',
      children: [],
      auditTrail: [
        {
          id: `aud-${Date.now()}`,
          timestamp: new Date().toISOString(),
          actor,
          action: 'Création collection (invité)',
          detail: label,
        },
      ],
    };

    const nextTrees = addChildNodeToTarget(
      [visibleWorkflowTree],
      targetContainerNode.id,
      newCol
    );
    setNewCollectionLabel('');
    setCreationMode(null);
    setCreationTargetId(null);
    await handleGuestTreeMutation(
      nextTrees[0],
      `Collection créée dans « ${targetContainerNode.label} » : ${label}`,
      undefined,
      colId,
      [targetContainerNode.id, colId]
    );
  };

  const handleCreateSubSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!visibleWorkflowTree || !targetContainerNode || !room) return;
    const label = newSubSectionLabel.trim();
    if (!label) return;

    const actor = guestActor.trim() || 'Collaborateur invité';
    const sig = actor.slice(0, 6).toUpperCase() || 'EXT';
    const subId = `sub-guest-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newSub: WorkflowTreeNode = {
      id: subId,
      label,
      nodeType: 'sous-section',
      natureId: targetContainerNode.natureId || 'ex-audit',
      owner: sig,
      ownerEmail: room.ownerEmail,
      status: 'todo',
      children: [],
      auditTrail: [
        {
          id: `aud-${Date.now()}`,
          timestamp: new Date().toISOString(),
          actor,
          action: 'Création sous-section (invité)',
          detail: label,
        },
      ],
    };

    const nextTrees = addChildNodeToTarget(
      [visibleWorkflowTree],
      targetContainerNode.id,
      newSub
    );
    setNewSubSectionLabel('');
    setCreationMode(null);
    setCreationTargetId(null);
    await handleGuestTreeMutation(
      nextTrees[0],
      `Sous-section créée dans « ${targetContainerNode.label} » : ${label}`,
      undefined,
      subId,
      [targetContainerNode.id, subId]
    );
  };

  const handleCreatePiece = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!visibleWorkflowTree || !targetContainerNode || !room) return;
    const rawLabel = newPieceLabel.trim();
    if (!rawLabel) return;

    const natureMeta =
      GUEST_PIECE_NATURES.find((n) => n.id === newPieceNature) ?? GUEST_PIECE_NATURES[0];
    const hasExt = /\.(docx|xlsx|pdf|txt|csv|md)$/i.test(rawLabel);
    const label =
      newPieceNature === 'step-type-1' ||
      newPieceNature === 'step-type-2' ||
      newPieceNature === 'step-type-3'
        ? rawLabel
        : hasExt
        ? rawLabel
        : `${rawLabel}.${natureMeta.ext}`;

    const actor = guestActor.trim() || 'Collaborateur invité';
    const sig = actor.slice(0, 6).toUpperCase() || 'EXT';
    const docId = `doc-guest-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const bodyContent =
      newPieceNote.trim() ||
      `Pièce ajoutée par ${actor} dans « ${targetContainerNode.label} » le ${new Date().toLocaleDateString('fr-FR')}.`;

    let isStep = false;
    let formatType: 1 | 2 | 3 | 4 = 4;
    let stepKey: WorkflowTreeNode['missionStepKey'] = 'doc-source';
    let sourceFmt: SourceDocFormat = natureMeta.ext;

    if (newPieceNature === 'excel-workbook') {
      isStep = true;
      formatType = 2;
      stepKey = 'excel-workbook';
      sourceFmt = 'xlsx';
    } else if (newPieceNature === 'word-report') {
      isStep = true;
      formatType = 1;
      stepKey = 'word-report';
      sourceFmt = 'docx';
    } else if (newPieceNature === 'step-type-1') {
      isStep = true;
      formatType = 1;
      stepKey = 'programme-travail';
      sourceFmt = 'docx';
    } else if (newPieceNature === 'step-type-2') {
      isStep = true;
      formatType = 2;
      stepKey = 'rencontre-direction';
      sourceFmt = 'docx';
    } else if (newPieceNature === 'step-type-3') {
      isStep = true;
      formatType = 3;
      stepKey = 'frap';
      sourceFmt = 'docx';
    }

    const newDoc: WorkflowTreeNode = {
      id: docId,
      label,
      nodeType: 'document',
      natureId: targetContainerNode.natureId || 'ex-audit',
      missionPhase: targetContainerNode.missionPhase,
      driveId: `1drv_${Math.random().toString(36).slice(2, 10)}`,
      owner: sig,
      ownerEmail: room.ownerEmail,
      status: 'todo',
      isMissionStep: isStep,
      missionStepFormatType: formatType,
      missionStepKey: stepKey,
      sourceDocFormat: sourceFmt,
      auditTrail: [
        {
          id: `aud-${Date.now()}`,
          timestamp: new Date().toISOString(),
          actor,
          action: 'Ajout document (invité)',
          detail: `${label} (${natureMeta.label})`,
        },
      ],
    };

    let tablesPatch: Record<string, ParsedBaseTable[]> | undefined;
    let stepDocsPatch: Record<string, MissionStepDocumentData> | undefined;

    if (newPieceNature === 'excel-workbook') {
      const xlsxTables = normalizeWorkflowBaseTables(
        buildStarterExcelTablesForGuestNode(label, room.clientName, bodyContent)
      );
      tablesPatch = { [docId]: xlsxTables };
      setGuestStepInitialViewMode('tables');
    } else if (newPieceNature === 'word-report') {
      const starterTables = normalizeWorkflowBaseTables([
        {
          id: `tbl-word-1-${Date.now()}`,
          title: 'Informations générales du rapport',
          headers: ['Rubrique', 'Description'],
          rows: [
            ['Document', label],
            ['Mission / Client', room.clientName],
            ['Auteur', actor],
            ['Objet', bodyContent],
          ],
        },
      ]);
      const starterDoc = buildDefaultMissionStepReportDocument(
        newDoc,
        starterTables,
        room.clientName,
        bodyContent
      );
      tablesPatch = { [docId]: starterTables };
      stepDocsPatch = { [docId]: starterDoc };
      setGuestStepInitialViewMode('document');
    } else if (
      newPieceNature === 'step-type-1' ||
      newPieceNature === 'step-type-2' ||
      newPieceNature === 'step-type-3'
    ) {
      const generated = buildFormatageDataForNode(newDoc, room.clientName, '2026');
      tablesPatch = {
        [docId]: normalizeWorkflowBaseTables(generated.baseTables),
      };
      setGuestStepInitialViewMode('tables');
    } else {
      setGuestStepInitialViewMode(undefined);
    }

    const nextTrees = addChildNodeToTarget(
      [visibleWorkflowTree],
      targetContainerNode.id,
      newDoc
    );
    setNewPieceLabel('');
    setNewPieceNote('');
    setCreationMode(null);
    setCreationTargetId(null);
    await handleGuestTreeMutation(
      nextTrees[0],
      `Document (${natureMeta.label}) ajouté dans « ${targetContainerNode.label} » : ${label}`,
      { [docId]: bodyContent },
      docId,
      [targetContainerNode.id],
      tablesPatch,
      stepDocsPatch
    );
  };

  const handleImportPiecesFiles = async (files: FileList | null) => {
    if (!files || files.length === 0 || !visibleWorkflowTree || !room) {
      return;
    }
    const preferredTarget =
      (importTargetIdRef.current
        ? findNodeById([visibleWorkflowTree], importTargetIdRef.current)
        : null) ?? targetContainerNode;
    importTargetIdRef.current = null;
    if (!preferredTarget) return;

    const fileArr = Array.from(files);
    const actor = guestActor.trim() || 'Collaborateur invité';
    const sig = actor.slice(0, 6).toUpperCase() || 'EXT';
    try {
      const { nodes: importedNodes, restoredWordBodies } = await parseImportedFiles(
        fileArr,
        sig,
        room.ownerEmail
      );
      if (importedNodes.length === 0) {
        setErrorBanner('Aucun fichier valide sélectionné.');
        return;
      }

      const fileByName = new Map<string, File>();
      fileArr.forEach((f) => fileByName.set(f.name.toLowerCase(), f));

      const enrichedBodies: Record<string, string> = { ...restoredWordBodies };
      const tablesPatch: Record<string, ParsedBaseTable[]> = {};
      const stepDocsPatch: Record<string, MissionStepDocumentData> = {};
      let firstImportedViewMode: 'tables' | 'document' | undefined;

      const enrichNodeFromSourceFile = async (n: WorkflowTreeNode): Promise<WorkflowTreeNode> => {
        const mappedChildren = n.children
          ? await Promise.all(n.children.map((c) => enrichNodeFromSourceFile(c)))
          : undefined;

        if (n.nodeType !== 'document') {
          return { ...n, children: mappedChildren };
        }

        const lower = n.label.toLowerCase();
        const isExcel =
          n.sourceDocFormat === 'xlsx' || /\.(xlsx|xls|xlsm|ods|csv)$/i.test(lower);
        const isWord = /\.(docx|doc|rtf)$/i.test(lower);
        const matchedFile =
          fileByName.get(lower) ??
          (fileArr.length === 1 && importedNodes.length === 1 ? fileArr[0] : undefined);

        let nextIsStep = n.isMissionStep ?? false;
        let nextFormatType: 1 | 2 | 3 | 4 = n.missionStepFormatType ?? 4;
        let nextStepKey = n.missionStepKey ?? 'doc-source';
        let nextSourceFmt: SourceDocFormat | undefined = n.sourceDocFormat;

        if (matchedFile && (isExcel || isWord)) {
          const parsed = await parseImportedFileViaServer(matchedFile, n.label);
          if (parsed?.kind === 'excel' && parsed.tables && parsed.tables.length > 0) {
            const norm = normalizeWorkflowBaseTables(parsed.tables);
            tablesPatch[n.id] = norm;
            enrichedBodies[n.id] = parsed.textPreview || tablesToMarkdown(norm);
            nextIsStep = true;
            nextFormatType = 2;
            nextStepKey = 'excel-workbook';
            nextSourceFmt = 'xlsx';
            if (!firstImportedViewMode) firstImportedViewMode = 'tables';
          } else if (parsed?.kind === 'word') {
            const parsedTables = normalizeWorkflowBaseTables(parsed.tables || []);
            if (parsed.document && parsed.document.blocks?.length > 0) {
              stepDocsPatch[n.id] = parsed.document;
              tablesPatch[n.id] =
                parsedTables.length > 0
                  ? parsedTables
                  : normalizeWorkflowBaseTables([
                      {
                        id: `tbl-word-imp-${Date.now()}`,
                        title: n.label,
                        headers: ['Rubrique', 'Description'],
                        rows: [
                          ['Document importé', matchedFile.name],
                          ['Client / Mission', room.clientName],
                          ['Importé par', actor],
                        ],
                      },
                    ]);
              nextIsStep = true;
              nextFormatType = 1;
              nextStepKey = 'word-report';
              nextSourceFmt = 'docx';
              if (!firstImportedViewMode) firstImportedViewMode = 'document';
            } else if (parsedTables.length > 0) {
              tablesPatch[n.id] = parsedTables;
              nextIsStep = true;
              nextFormatType = 2;
              nextStepKey = 'rencontre-direction';
              nextSourceFmt = 'docx';
              if (!firstImportedViewMode) firstImportedViewMode = 'tables';
            }
            if (parsed.textPreview) {
              enrichedBodies[n.id] = parsed.textPreview;
            }
          }
        }

        if (isExcel && !tablesPatch[n.id]) {
          tablesPatch[n.id] = normalizeWorkflowBaseTables(
            buildStarterExcelTablesForGuestNode(
              n.label,
              room.clientName,
              enrichedBodies[n.id]
            )
          );
          nextIsStep = true;
          nextFormatType = 2;
          nextStepKey = 'excel-workbook';
          nextSourceFmt = 'xlsx';
          if (!firstImportedViewMode) firstImportedViewMode = 'tables';
        }

        if (!enrichedBodies[n.id]) {
          enrichedBodies[n.id] = `Pièce importée par ${actor} (${new Date().toLocaleString('fr-FR')}) dans « ${preferredTarget.label} ».`;
        }

        return {
          ...n,
          isMissionStep: nextIsStep,
          missionStepFormatType: nextFormatType,
          missionStepKey: nextStepKey,
          sourceDocFormat: nextSourceFmt,
          auditTrail: [
            ...(n.auditTrail || []),
            {
              id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              timestamp: new Date().toISOString(),
              actor,
              action: 'Import pièce (invité)',
              detail: n.label,
            },
          ],
          children: mappedChildren,
        };
      };

      const taggedNodes = await Promise.all(
        importedNodes.map((n) => enrichNodeFromSourceFile(n))
      );
      const nextTrees = insertNodesAtTarget(
        [visibleWorkflowTree],
        preferredTarget.id,
        taggedNodes
      );
      setGuestStepInitialViewMode(firstImportedViewMode);
      await handleGuestTreeMutation(
        nextTrees[0],
        `${taggedNodes.length} pièce(s) importée(s) dans « ${preferredTarget.label} »`,
        enrichedBodies,
        taggedNodes[0].id,
        [preferredTarget.id],
        Object.keys(tablesPatch).length > 0 ? tablesPatch : undefined,
        Object.keys(stepDocsPatch).length > 0 ? stepDocsPatch : undefined
      );
    } catch {
      setErrorBanner("Erreur lors de l'importation des pièces.");
    }
  };

  const handleReplaceGuestDocumentFromFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    const targetNode = replaceDocTargetNodeRef.current;
    e.target.value = '';
    replaceDocTargetNodeRef.current = null;
    if (!file || !targetNode || !visibleWorkflowTree || !room || !room.allowEdit) return;

    const actor = guestActor.trim() || 'Collaborateur invité';
    try {
      const lower = file.name.toLowerCase();
      if (/\.(txt|md|json)$/i.test(lower)) {
        const txt = await file.text();
        await handleGuestTreeMutation(
          visibleWorkflowTree,
          `Contenu mis à jour depuis « ${file.name} » pour ${targetNode.label}`,
          { [targetNode.id]: txt },
          targetNode.id
        );
        return;
      }

      const parsed = await parseImportedFileViaServer(file, targetNode.label);
      if (!parsed) {
        setErrorBanner(`Impossible d'extraire le contenu de « ${file.name} ».`);
        return;
      }

      if (parsed.kind === 'excel' && parsed.tables && parsed.tables.length > 0) {
        const norm = normalizeWorkflowBaseTables(parsed.tables);
        setGuestStepInitialViewMode('tables');
        await handleGuestStepTablesAndDocChange(
          targetNode,
          norm,
          null,
          `Import Excel dans pièce (${file.name} · ${norm.length} table(s))`,
          parsed.textPreview
        );
        setSelectedNodeId(targetNode.id);
        return;
      }

      if (parsed.kind === 'word') {
        const normTables = normalizeWorkflowBaseTables(
          parsed.tables && parsed.tables.length > 0
            ? parsed.tables
            : [
                {
                  id: `tbl-word-rep-${Date.now()}`,
                  title: targetNode.label,
                  headers: ['Rubrique', 'Description'],
                  rows: [
                    ['Fichier source', file.name],
                    ['Client', room.clientName],
                    ['Importé par', actor],
                  ],
                },
              ]
        );
        const targetIsStep = resolveMissionStepClassification(targetNode).isStep;
        if (!targetIsStep && parsed.document?.blocks?.length) {
          const upgradeNode = (n: WorkflowTreeNode): WorkflowTreeNode => {
            if (n.id === targetNode.id) {
              return {
                ...n,
                isMissionStep: true,
                missionStepFormatType: 1,
                missionStepKey: 'word-report',
                sourceDocFormat: 'docx',
              };
            }
            return n.children ? { ...n, children: n.children.map(upgradeNode) } : n;
          };
          setGuestStepInitialViewMode('document');
          await handleGuestTreeMutation(
            upgradeNode(visibleWorkflowTree),
            `Contenu Word importé dans « ${targetNode.label} » (${file.name})`,
            parsed.textPreview ? { [targetNode.id]: parsed.textPreview } : undefined,
            targetNode.id,
            undefined,
            { [targetNode.id]: normTables },
            { [targetNode.id]: parsed.document }
          );
        } else {
          setGuestStepInitialViewMode('document');
          await handleGuestStepTablesAndDocChange(
            targetNode,
            normTables,
            parsed.document ?? null,
            `Import Word dans pièce (${file.name})`,
            parsed.textPreview
          );
          setSelectedNodeId(targetNode.id);
        }
        return;
      }

      if (parsed.textPreview) {
        await handleGuestTreeMutation(
          visibleWorkflowTree,
          `Contenu importé dans « ${targetNode.label} » (${file.name})`,
          { [targetNode.id]: parsed.textPreview },
          targetNode.id
        );
      }
    } catch (err) {
      setErrorBanner(
        err instanceof Error
          ? err.message
          : `Impossible d'importer le fichier « ${file.name} ».`
      );
    }
  };

  const handleRenameGuestNode = async (node: WorkflowTreeNode) => {
    if (!visibleWorkflowTree || !room) return;
    const nextLabel = renameDraft.trim();
    setRenamingNodeId(null);
    if (!nextLabel || nextLabel === node.label) return;
    const nextTrees = renameNodeInTree([visibleWorkflowTree], node.id, nextLabel);
    await handleGuestTreeMutation(
      nextTrees[0],
      `Renommage : « ${node.label} » → « ${nextLabel} »`
    );
  };

  const handleSetGuestNodeStatus = async (
    node: WorkflowTreeNode,
    nextStatus: WorkflowNodeStatus
  ) => {
    if (!visibleWorkflowTree || !room) return;
    const actor = guestActor.trim() || 'Collaborateur invité';
    const nextTrees = setNodesStatusInTree(
      [visibleWorkflowTree],
      new Set([node.id]),
      nextStatus,
      actor
    );
    await handleGuestTreeMutation(
      nextTrees[0],
      `Statut « ${node.label} » → ${WORKFLOW_STATUS_LABELS[nextStatus]}`
    );
  };

  const cloneGuestSubtreeWithAssets = (
    node: WorkflowTreeNode,
    sig: string,
    labelSuffix = ' (copie)'
  ) => {
    const cloned = cloneNodeWithFreshIds(node, sig);
    if (labelSuffix) {
      cloned.label = `${node.label}${labelSuffix}`;
    }
    const wordBodiesPatch: Record<string, string> = {};
    const tablesPatch: Record<string, ParsedBaseTable[]> = {};
    const stepDocsPatch: Record<string, MissionStepDocumentData> = {};

    const mapAssets = (src: WorkflowTreeNode, dst: WorkflowTreeNode) => {
      if (room?.wordBodies?.[src.id]) {
        wordBodiesPatch[dst.id] = room.wordBodies[src.id];
      }
      if (room?.tablesByNodeId?.[src.id]) {
        tablesPatch[dst.id] = room.tablesByNodeId[src.id];
      }
      if (room?.stepDocumentsByNodeId?.[src.id]) {
        stepDocsPatch[dst.id] = room.stepDocumentsByNodeId[src.id];
      }
      if (src.children && dst.children) {
        src.children.forEach((sc, idx) => {
          const dc = dst.children?.[idx];
          if (dc) mapAssets(sc, dc);
        });
      }
    };
    mapAssets(node, cloned);

    return { cloned, wordBodiesPatch, tablesPatch, stepDocsPatch };
  };

  const handleDuplicateGuestNode = async (node: WorkflowTreeNode) => {
    if (!visibleWorkflowTree || !room) return;
    const path = findNodePath([visibleWorkflowTree], node.id);
    if (!path || path.length < 2) return;
    const parent = path[path.length - 2];
    const actor = guestActor.trim() || 'Collaborateur invité';
    const sig = actor.slice(0, 6).toUpperCase() || 'EXT';
    const { cloned, wordBodiesPatch, tablesPatch, stepDocsPatch } =
      cloneGuestSubtreeWithAssets(node, sig, ' (copie)');

    const insertAfterTarget = (list: WorkflowTreeNode[]): WorkflowTreeNode[] =>
      list.map((item) => {
        if (item.id === parent.id) {
          const children = [...(item.children || [])];
          const idx = children.findIndex((c) => c.id === node.id);
          children.splice(idx >= 0 ? idx + 1 : children.length, 0, cloned);
          return { ...item, children };
        }
        if (item.children?.length) {
          return { ...item, children: insertAfterTarget(item.children) };
        }
        return item;
      });

    const nextTrees = insertAfterTarget([visibleWorkflowTree]);
    await handleGuestTreeMutation(
      nextTrees[0],
      `Duplication dans phase autorisée : « ${node.label} » → « ${cloned.label} »`,
      Object.keys(wordBodiesPatch).length > 0 ? wordBodiesPatch : undefined,
      cloned.id,
      [parent.id],
      Object.keys(tablesPatch).length > 0 ? tablesPatch : undefined,
      Object.keys(stepDocsPatch).length > 0 ? stepDocsPatch : undefined
    );
  };

  const handlePasteGuestNode = async (targetContainerId: string) => {
    if (!visibleWorkflowTree || !room || !clipboardNodeId) return;
    const srcNode = findNodeById([visibleWorkflowTree], clipboardNodeId);
    const targetNode = findNodeById([visibleWorkflowTree], targetContainerId);
    if (!srcNode || !targetNode) {
      setClipboardNodeId(null);
      setErrorBanner('Élément copié introuvable dans l’arborescence.');
      return;
    }
    const actor = guestActor.trim() || 'Collaborateur invité';
    const sig = actor.slice(0, 6).toUpperCase() || 'EXT';
    const { cloned, wordBodiesPatch, tablesPatch, stepDocsPatch } =
      cloneGuestSubtreeWithAssets(srcNode, sig, ' (copie)');

    const nextTrees = addChildNodeToTarget(
      [visibleWorkflowTree],
      targetNode.id,
      cloned
    );
    await handleGuestTreeMutation(
      nextTrees[0],
      `Collage dans « ${targetNode.label} » : « ${cloned.label} »`,
      Object.keys(wordBodiesPatch).length > 0 ? wordBodiesPatch : undefined,
      cloned.id,
      [targetNode.id],
      Object.keys(tablesPatch).length > 0 ? tablesPatch : undefined,
      Object.keys(stepDocsPatch).length > 0 ? stepDocsPatch : undefined
    );
  };

  const handleMoveGuestNodeDirection = async (
    node: WorkflowTreeNode,
    direction: 'up' | 'down' | 'left' | 'right'
  ) => {
    if (!visibleWorkflowTree || !room || !room.allowEdit) return;
    if (
      node.id === visibleWorkflowTree.id ||
      isProtectedPhaseFolder(node) ||
      node.locked
    ) {
      return;
    }

    const path = findNodePath([visibleWorkflowTree], node.id);
    if (!path || path.length < 2) return;
    const parent = path[path.length - 2];
    const grandParent = path.length >= 3 ? path[path.length - 3] : null;
    const siblings = parent.children || [];
    const idx = siblings.findIndex((c) => c.id === node.id);

    const parentIsPhaseOrRoot =
      parent.id === visibleWorkflowTree.id ||
      isProtectedPhaseFolder(parent) ||
      detectNodePhaseKey(parent) !== null;

    if (direction === 'left' && parentIsPhaseOrRoot) {
      setErrorBanner(
        'Déplacement limité : impossible de sortir cet élément de sa phase autorisée.'
      );
      return;
    }
    if (
      direction === 'up' &&
      idx === 0 &&
      (parentIsPhaseOrRoot ||
        !grandParent ||
        !isNodeInsideAuthorizedPhase(visibleWorkflowTree, grandParent.id, room.allowedPhases))
    ) {
      setErrorBanner('Élément déjà en première position dans ce dossier autorisé.');
      return;
    }
    if (
      direction === 'down' &&
      idx === siblings.length - 1 &&
      (parentIsPhaseOrRoot ||
        !grandParent ||
        !isNodeInsideAuthorizedPhase(visibleWorkflowTree, grandParent.id, room.allowedPhases))
    ) {
      setErrorBanner('Élément déjà en dernière position dans ce dossier autorisé.');
      return;
    }

    const res = moveNodesByDirection([visibleWorkflowTree], [node.id], direction);
    if (!res.movedCount || res.trees.length === 0) {
      setErrorBanner(res.error || 'Déplacement impossible dans cette direction.');
      return;
    }

    if (
      !isNodeInsideAuthorizedPhase(res.trees[0], node.id, room.allowedPhases)
    ) {
      setErrorBanner(
        'Déplacement bloqué : l’élément doit rester dans une phase autorisée.'
      );
      return;
    }

    const dirLabels: Record<'up' | 'down' | 'left' | 'right', string> = {
      up: 'monté',
      down: 'descendu',
      left: 'déplacé à gauche',
      right: 'déplacé à droite',
    };
    await handleGuestTreeMutation(
      res.trees[0],
      `Élément ${dirLabels[direction]} : « ${node.label} »`,
      undefined,
      node.id,
      res.expandedParentIds
    );
  };

  const handleAddGuestReviewNote = async (nodeId: string, text: string) => {
    if (!visibleWorkflowTree || !room || !room.allowEdit) return;
    const clean = text.trim();
    if (!clean) return;
    const targetNode = findNodeById([visibleWorkflowTree], nodeId);
    if (!targetNode) return;
    const actor = guestActor.trim() || 'Collaborateur invité';
    const nextTrees = addReviewNoteToNode([visibleWorkflowTree], nodeId, actor, clean);
    setNewReviewNoteDraft('');
    await handleGuestTreeMutation(
      nextTrees[0],
      `Note de revue ajoutée sur « ${targetNode.label} »`,
      undefined,
      nodeId
    );
  };

  const handleToggleGuestReviewNote = async (nodeId: string, noteId: string) => {
    if (!visibleWorkflowTree || !room || !room.allowEdit) return;
    const targetNode = findNodeById([visibleWorkflowTree], nodeId);
    if (!targetNode) return;
    const actor = guestActor.trim() || 'Collaborateur invité';
    const nextTrees = toggleReviewNoteStatusInTree(
      [visibleWorkflowTree],
      nodeId,
      noteId,
      actor
    );
    await handleGuestTreeMutation(
      nextTrees[0],
      `Note de revue mise à jour sur « ${targetNode.label} »`,
      undefined,
      nodeId
    );
  };

  const handleDeleteGuestReviewNote = async (nodeId: string, noteId: string) => {
    if (!visibleWorkflowTree || !room || !room.allowEdit) return;
    const targetNode = findNodeById([visibleWorkflowTree], nodeId);
    if (!targetNode) return;
    const actor = guestActor.trim() || 'Collaborateur invité';
    const nextTrees = deleteReviewNoteInTree([visibleWorkflowTree], nodeId, noteId, actor);
    await handleGuestTreeMutation(
      nextTrees[0],
      `Note de revue supprimée sur « ${targetNode.label} »`,
      undefined,
      nodeId
    );
  };

  const handleDownloadGuestNode = (node: WorkflowTreeNode) => {
    if (!room) return;
    const isStep =
      node.nodeType === 'document' && resolveMissionStepClassification(node).isStep;
    let content = `# ${node.label}\n`;
    content += `Client : ${room.clientName}\n`;
    content += `Propriétaire : ${room.ownerName} [${room.ownerSignature}]\n\n`;

    if (isStep) {
      const tbls = normalizeWorkflowBaseTables(
        room.tablesByNodeId?.[node.id] ||
          buildFormatageDataForNode(node, room.clientName, '2026').baseTables
      );
      content += tablesToMarkdown(tbls);
    } else if (node.nodeType === 'document') {
      content +=
        room.wordBodies?.[node.id] ||
        `Document : ${node.label}\nStatut : ${WORKFLOW_STATUS_LABELS[node.status || 'todo']}`;
    } else {
      const lines: string[] = [];
      const walk = (n: WorkflowTreeNode, lvl: number) => {
        lines.push(`${'  '.repeat(lvl)}- ${n.label} [${WORKFLOW_STATUS_LABELS[n.status || 'todo']}]`);
        n.children?.forEach((c) => walk(c, lvl + 1));
      };
      walk(node, 0);
      content += lines.join('\n');
    }

    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = node.label.replace(/[^a-zA-Z0-9À-ÿ._-]+/g, '_').slice(0, 60);
    a.href = url;
    a.download = `${safeName || 'workflow-doc'}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Document exporté : ${a.download}`);
  };

  const handleDeleteGuestNode = async (node: WorkflowTreeNode) => {
    if (!visibleWorkflowTree || !room) return;
    setConfirmDeleteNodeId(null);
    if (notesInspectorNodeId === node.id) {
      setNotesInspectorNodeId(null);
    }
    if (clipboardNodeId === node.id) {
      setClipboardNodeId(null);
    }
    const nextTrees = deleteNodesInTree([visibleWorkflowTree], new Set([node.id]));
    const fallback =
      room.shareType === 'mission-step'
        ? findNodeById([nextTrees[0]], room.nodeId || '') ??
          findPreferredAuthorizedPhaseNode(nextTrees[0], room.allowedPhases)
        : findPreferredAuthorizedPhaseNode(nextTrees[0], room.allowedPhases);
    await handleGuestTreeMutation(
      nextTrees[0],
      `Suppression dans phase autorisée : « ${node.label} »`,
      undefined,
      selectedNodeId === node.id ? fallback?.id : selectedNodeId ?? undefined
    );
  };

  const handleSaveDocBody = async () => {
    if (!room || !activeNode || activeNode.nodeType !== 'document') return;
    if (!room.active || !room.allowEdit) {
      setErrorBanner('Modification refusée : accès en lecture seule.');
      return;
    }
    setErrorBanner(null);
    mutationSeqRef.current += 1;
    isPatchingRef.current = true;
    const actor = guestActor.trim() || 'Collaborateur invité';
    const optimistic: SharedWorkspaceRoom = {
      ...room,
      wordBodies: {
        ...(room.wordBodies || {}),
        [activeNode.id]: docBodyDraft,
      },
      updatedAt: Math.max(Date.now(), room.updatedAt + 1),
      lastModifiedBy: actor,
    };
    setRoom(optimistic);
    setDocBodyDirty(false);

    try {
      const updated = await patchShareRoom(room.token, {
        wordBodies: { [activeNode.id]: docBodyDraft },
        actor,
        changeSummary: `Contenu pièce mis à jour : ${activeNode.label}`,
      });
      if (updated) {
        setRoom(updated);
        showToast(`Contenu de « ${activeNode.label} » synchronisé`);
      }
    } finally {
      isPatchingRef.current = false;
    }
  };

  const handleGuestRecoPatch = async (
    row: SharedRecoRowSnapshot,
    recoMetaPatch: Partial<RecoSourceMetadata>,
    nextStatus?: WorkflowNodeStatus,
    summaryLabel?: string
  ) => {
    if (!room || !room.active || !room.allowEdit) {
      setErrorBanner('Modification refusée : accès en lecture seule ou partage désactivé.');
      return;
    }
    setErrorBanner(null);
    mutationSeqRef.current += 1;
    isPatchingRef.current = true;
    const actor = guestActor.trim() || 'Opérationnel invité';
    const prevUpdate = room.recoUpdatesByNodeId?.[row.nodeId];
    const nextUpdate = {
      recoMeta: {
        ...(prevUpdate?.recoMeta || {}),
        ...recoMetaPatch,
      },
      status: nextStatus ?? prevUpdate?.status ?? row.status,
      updatedAt: Date.now(),
      actor,
    };

    try {
      const updated = await patchShareRoom(room.token, {
        recoUpdatesByNodeId: {
          [row.nodeId]: nextUpdate,
        },
        actor,
        changeSummary:
          summaryLabel || `Mise à jour ${row.record.refRecos} (${row.record.direction})`,
      });
      if (updated) {
        setRoom(updated);
        showToast(`Suivi des recos mis à jour chez ${room.ownerName}`);
      }
    } finally {
      isPatchingRef.current = false;
    }
  };

  if (loading) {
    return (
      <div
        className="app-theme-shell wf-themed-scope flex min-h-screen items-center justify-center"
        style={{ backgroundColor: activeTheme.appBg, color: activeTheme.textPrimary }}
      >
        <div
          className="flex items-center gap-3 rounded-xl border px-6 py-4 text-sm shadow-lg"
          style={{
            backgroundColor: activeTheme.surfaceBg,
            borderColor: activeTheme.surfaceBorder,
            color: activeTheme.textPrimary,
          }}
        >
          <RefreshCw
            className="h-4 w-4 animate-spin"
            style={{ color: activeTheme.primaryBtnBg }}
            aria-hidden="true"
          />
          <span>Chargement de l&apos;espace collaboratif partagé...</span>
        </div>
      </div>
    );
  }

  if (!room) {
    return (
      <div
        className="app-theme-shell wf-themed-scope flex min-h-screen items-center justify-center p-6"
        style={{ backgroundColor: activeTheme.appBg, color: activeTheme.textPrimary }}
      >
        <div
          className="max-w-md rounded-xl border p-6 text-center shadow-xl"
          style={{
            backgroundColor: activeTheme.surfaceBg,
            borderColor: activeTheme.surfaceBorder,
          }}
        >
          <AlertTriangle className="mx-auto h-10 w-10 text-amber-500" aria-hidden="true" />
          <h1 className="mt-3 font-display text-lg font-semibold">
            Lien de partage introuvable
          </h1>
          <p className="mt-2 text-xs" style={{ color: activeTheme.textSecondary }}>
            Ce lien collaboratif (<span className="font-mono">{token}</span>) n&apos;existe plus ou a été supprimé par son propriétaire.
          </p>
          <button
            type="button"
            onClick={onExitGuestMode}
            className="mt-5 inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-opacity hover:opacity-90 cursor-pointer"
            style={{
              backgroundColor: activeTheme.primaryBtnBg,
              color: activeTheme.primaryBtnText,
            }}
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Revenir à l&apos;application</span>
          </button>
        </div>
      </div>
    );
  }

  if (!room.active) {
    return (
      <div
        className="app-theme-shell wf-themed-scope flex min-h-screen items-center justify-center p-6"
        style={{ backgroundColor: activeTheme.appBg, color: activeTheme.textPrimary }}
      >
        <div
          className="max-w-md rounded-xl border p-6 text-center shadow-xl"
          style={{
            backgroundColor: activeTheme.surfaceBg,
            borderColor: activeTheme.surfaceBorder,
          }}
        >
          <Lock className="mx-auto h-10 w-10 text-amber-500" aria-hidden="true" />
          <h1 className="mt-3 font-display text-lg font-semibold">
            Partage temporairement désactivé
          </h1>
          <p className="mt-2 text-xs" style={{ color: activeTheme.textSecondary }}>
            Le propriétaire ({room.ownerName}) a suspendu l&apos;accès à « {room.title} ».
          </p>
          <button
            type="button"
            onClick={onExitGuestMode}
            className="mt-5 inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-opacity hover:opacity-90 cursor-pointer"
            style={{
              backgroundColor: activeTheme.primaryBtnBg,
              color: activeTheme.primaryBtnText,
            }}
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Fermer la vue partagée</span>
          </button>
        </div>
      </div>
    );
  }

  const openContextMenuAt = (
    clientX: number,
    clientY: number,
    node: WorkflowTreeNode
  ) => {
    const menuWidth = 272;
    const menuHeight =
      typeof window !== 'undefined'
        ? Math.min(460, Math.round(window.innerHeight * 0.68))
        : 420;
    const maxX =
      typeof window !== 'undefined' ? window.innerWidth - menuWidth - 12 : clientX;
    const maxY =
      typeof window !== 'undefined' ? window.innerHeight - menuHeight - 12 : clientY;
    setShowStepImportSubmenu(false);
    setShowStepExportSubmenu(false);
    setContextMenu({
      x: Math.max(12, Math.min(clientX, maxX)),
      y: Math.max(12, Math.min(clientY, maxY)),
      node,
    });
  };

  const renderTreeNode = (node: WorkflowTreeNode, depth = 0): React.ReactNode => {
    const hasChildren = Boolean(node.children && node.children.length > 0);
    const isExpanded =
      guestTreeSearch.trim().length > 0 ? true : expandedIds.has(node.id);
    const isSelected = activeNode?.id === node.id;
    const isContextTarget = contextMenu?.node.id === node.id;
    const isSharedPrimaryStep =
      room.shareType === 'mission-step' &&
      (node.id === room.nodeId || node.id === room.node?.id);
    const isStep = resolveMissionStepClassification(node).isStep;
    const hasCustomData = Boolean(
      room.tablesByNodeId?.[node.id] || room.stepDocumentsByNodeId?.[node.id]
    );
    const inAuthorizedPhase =
      Boolean(visibleWorkflowTree) &&
      isNodeInsideAuthorizedPhase(visibleWorkflowTree!, node.id, room.allowedPhases);
    const isPhaseFolder = isProtectedPhaseFolder(node);
    const canCrudRow =
      room.allowEdit &&
      inAuthorizedPhase &&
      !node.locked &&
      !isPhaseFolder &&
      depth > 0 &&
      (node.nodeType === 'collection' ||
        node.nodeType === 'document' ||
        node.nodeType === 'sous-section' ||
        node.nodeType === 'section');
    const canRename = canCrudRow;
    const canDelete = canCrudRow && !isSharedPrimaryStep;
    const totalNotes = node.reviewNotes?.length || 0;
    const openNotesCount =
      node.reviewNotes?.filter((n) => n.status === 'open').length || 0;

    const isRenamingThis = renamingNodeId === node.id;
    const isConfirmDeleteThis = confirmDeleteNodeId === node.id;

    return (
      <div key={node.id}>
        <div
          style={{
            paddingLeft: `${depth * 14 + 8}px`,
            backgroundColor: isContextTarget
              ? activeTheme.treeActiveBg
              : isSelected
              ? activeTheme.treeActiveBg
              : undefined,
            color: activeTheme.panelText,
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
            openContextMenuAt(e.clientX, e.clientY, node);
          }}
          className={`group flex items-center gap-1.5 rounded-md py-1.5 pr-2 text-xs transition-colors ${
            isContextTarget || isSelected
              ? 'ring-1 ring-current/25 font-medium'
              : 'hover:bg-[var(--wf-tree-hover)]'
          }`}
        >
          <button
            type="button"
            disabled={!hasChildren}
            onClick={() => {
              if (!hasChildren) return;
              setExpandedIds((prev) => {
                const next = new Set(prev);
                if (next.has(node.id)) next.delete(node.id);
                else next.add(node.id);
                return next;
              });
            }}
            style={{ color: activeTheme.panelMutedText }}
            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded ${
              hasChildren ? 'hover:opacity-80 cursor-pointer' : 'opacity-30'
            }`}
          >
            {hasChildren ? (
              isExpanded ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )
            ) : (
              <span
                className="h-1 w-1 rounded-full opacity-40"
                style={{ backgroundColor: activeTheme.panelMutedText }}
              />
            )}
          </button>

          {isRenamingThis ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleRenameGuestNode(node);
              }}
              className="flex min-w-0 flex-1 items-center gap-1"
            >
              <input
                type="text"
                autoFocus
                value={renameDraft}
                onChange={(e) => setRenameDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setRenamingNodeId(null);
                }}
                style={{
                  backgroundColor: activeTheme.panelElevatedBg,
                  borderColor: activeTheme.primaryBtnBg,
                  color: activeTheme.panelText,
                }}
                className="min-w-0 flex-1 rounded border px-1.5 py-0.5 text-xs focus:outline-none"
              />
              <button
                type="submit"
                style={{
                  backgroundColor: activeTheme.primaryBtnBg,
                  color: activeTheme.primaryBtnText,
                }}
                className="rounded px-1.5 py-0.5 text-[10px] font-semibold cursor-pointer"
              >
                OK
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setGuestStepInitialViewMode(undefined);
                setSelectedNodeId(node.id);
                if (hasChildren && !isExpanded) {
                  setExpandedIds((prev) => {
                    const next = new Set(prev);
                    next.add(node.id);
                    return next;
                  });
                }
              }}
              className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
            >
              {node.nodeType === 'collection' ? (
                <Layers className="h-3.5 w-3.5 shrink-0 text-violet-400" />
              ) : node.nodeType === 'document' ? (
                node.sourceDocFormat === 'xlsx' || node.label.toLowerCase().endsWith('.xlsx') ? (
                  <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                ) : node.missionStepKey === 'word-report' ? (
                  <BookOpen className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                ) : (
                  <FileText
                    className={`h-3.5 w-3.5 shrink-0 ${
                      isStep ? 'text-emerald-400' : 'text-sky-400'
                    }`}
                  />
                )
              ) : isExpanded ? (
                <FolderOpen className="h-3.5 w-3.5 shrink-0 text-blue-400" />
              ) : (
                <Folder
                  className="h-3.5 w-3.5 shrink-0"
                  style={{ color: activeTheme.panelMutedText }}
                />
              )}
              <span className="min-w-0 flex-1 truncate">{node.label}</span>
              {isSharedPrimaryStep && (
                <span
                  className="shrink-0 rounded px-1 py-0.5 font-mono text-[9px] font-semibold"
                  style={{
                    backgroundColor: activeTheme.badgeBg,
                    color: activeTheme.badgeText,
                  }}
                >
                  PARTAGÉE
                </span>
              )}
              {node.nodeType === 'collection' && (
                <span className="shrink-0 rounded bg-violet-500/20 px-1 py-0.5 font-mono text-[9px] text-violet-400 tabular-nums">
                  {node.children?.length || 0}
                </span>
              )}
              {node.status && node.status !== 'todo' && (
                <span
                  title={`Statut : ${WORKFLOW_STATUS_LABELS[node.status]}`}
                  className={`shrink-0 rounded px-1 py-0.5 text-[9px] font-semibold ${
                    node.status === 'validated'
                      ? 'bg-emerald-500/20 text-emerald-400'
                      : node.status === 'in-review'
                      ? 'bg-amber-500/20 text-amber-400'
                      : 'bg-sky-500/20 text-sky-400'
                  }`}
                >
                  {WORKFLOW_STATUS_LABELS[node.status]}
                </span>
              )}
              {totalNotes > 0 && (
                <span
                  role="button"
                  tabIndex={0}
                  title={`${totalNotes} note(s) de revue (${openNotesCount} ouverte(s))`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setNotesInspectorNodeId(node.id);
                    setNewReviewNoteDraft('');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      e.stopPropagation();
                      setNotesInspectorNodeId(node.id);
                      setNewReviewNoteDraft('');
                    }
                  }}
                  className={`inline-flex shrink-0 items-center gap-0.5 rounded px-1 py-0.5 font-mono text-[9px] font-semibold cursor-pointer ${
                    openNotesCount > 0
                      ? 'bg-amber-500/20 text-amber-400'
                      : 'bg-emerald-500/20 text-emerald-400'
                  }`}
                >
                  <MessageSquareWarning className="h-2.5 w-2.5" aria-hidden="true" />
                  <span>{openNotesCount > 0 ? openNotesCount : totalNotes}</span>
                </span>
              )}
              {hasCustomData && (
                <span
                  title="Tables disponibles / modifiées"
                  className="h-2 w-2 shrink-0 rounded-full bg-emerald-400"
                />
              )}
            </button>
          )}

          {!isRenamingThis && (
            <div className="flex shrink-0 items-center gap-0.5">
              {isConfirmDeleteThis ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void handleDeleteGuestNode(node)}
                    className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-semibold text-white cursor-pointer"
                  >
                    Suppr.
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteNodeId(null)}
                    style={{
                      backgroundColor: activeTheme.panelElevatedBg,
                      color: activeTheme.panelText,
                    }}
                    className="rounded px-1.5 py-0.5 text-[10px] cursor-pointer"
                  >
                    Non
                  </button>
                </div>
              ) : (
                <div className="hidden items-center gap-0.5 group-hover:flex">
                  <button
                    type="button"
                    title="Notes de revue"
                    onClick={(e) => {
                      e.stopPropagation();
                      setNotesInspectorNodeId(node.id);
                      setNewReviewNoteDraft('');
                    }}
                    style={{ color: activeTheme.panelMutedText }}
                    className="rounded p-1 hover:bg-[var(--wf-tree-hover)] hover:text-amber-400 cursor-pointer"
                  >
                    <MessageSquareWarning className="h-3 w-3" aria-hidden="true" />
                  </button>
                  {canRename && (
                    <button
                      type="button"
                      title="Renommer"
                      onClick={(e) => {
                        e.stopPropagation();
                        setRenamingNodeId(node.id);
                        setRenameDraft(node.label);
                      }}
                      style={{ color: activeTheme.panelMutedText }}
                      className="rounded p-1 hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                    >
                      <Pencil className="h-3 w-3" aria-hidden="true" />
                    </button>
                  )}
                  {canDelete && (
                    <button
                      type="button"
                      title="Supprimer"
                      onClick={(e) => {
                        e.stopPropagation();
                        setConfirmDeleteNodeId(node.id);
                      }}
                      style={{ color: activeTheme.panelMutedText }}
                      className="rounded p-1 hover:bg-red-500/20 hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    title="Menu contextuel (actions workflow)"
                    onClick={(e) => {
                      e.stopPropagation();
                      const rect = e.currentTarget.getBoundingClientRect();
                      openContextMenuAt(rect.right - 220, rect.bottom + 4, node);
                    }}
                    style={{ color: activeTheme.panelMutedText }}
                    className="rounded p-1 hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                  >
                    <MoreVertical className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {hasChildren && isExpanded && (
          <div>{node.children!.map((child) => renderTreeNode(child, depth + 1))}</div>
        )}
      </div>
    );
  };

  const mergedRecoRows = (room.recoRowsSnapshot || [])
    .map((baseRow) => {
      const upd = room.recoUpdatesByNodeId?.[baseRow.nodeId];
      const mergedRecord: RecoSourceMetadata = {
        ...baseRow.record,
        ...(upd?.recoMeta || {}),
      };
      const mergedStatus = upd?.status ?? baseRow.status;
      return {
        ...baseRow,
        record: mergedRecord,
        status: mergedStatus,
        lastEditedBy: upd?.actor,
      };
    })
    .filter((row) => {
      const q = recoSearch.trim().toLowerCase();
      if (!q) return true;
      return `${row.record.refRecos} ${row.record.intituleRecos} ${row.record.direction} ${row.record.responsable} ${row.record.planAction}`
        .toLowerCase()
        .includes(q);
    });

  const activeIsStep = Boolean(
    activeNode && resolveMissionStepClassification(activeNode).isStep
  );

  const isSplitViewActive = showWorkflowSplit && showWorkflowPane;

  return (
    <div
      className="app-theme-shell wf-themed-scope flex h-screen flex-col"
      style={{ backgroundColor: activeTheme.appBg, color: activeTheme.textPrimary }}
    >
      <input
        ref={stepDocUploadInputRef}
        type="file"
        accept=".doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        className="hidden"
        onChange={(e) => {
          void handleGuestStepDocUpload(e);
        }}
      />
      <input
        ref={stepReportDocUploadInputRef}
        type="file"
        accept=".doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        className="hidden"
        onChange={(e) => {
          void handleGuestStepReportDocUpload(e);
        }}
      />
      <input
        ref={stepExcelUploadInputRef}
        type="file"
        accept=".xlsx,.xls,.xlsm,.ods,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
        className="hidden"
        onChange={(e) => {
          void handleGuestStepExcelUpload(e);
        }}
      />
      <input
        ref={replaceDocUploadInputRef}
        type="file"
        accept=".doc,.docx,.xlsx,.xls,.xlsm,.ods,.csv,.txt,.md,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
        className="hidden"
        onChange={(e) => {
          void handleReplaceGuestDocumentFromFile(e);
        }}
      />
      {/* Bandeau supérieur uniquement lorsque la TreeView latérale est masquée ou pour Suivi des Recos */}
      {!isSplitViewActive && (
        <header
          className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5 text-xs"
          style={{
            backgroundColor: activeTheme.topBarBg,
            borderColor: activeTheme.topBarBorder,
            color: activeTheme.topBarText,
          }}
        >
          <div className="flex min-w-0 items-center gap-3">
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border"
              style={{
                backgroundColor: activeTheme.badgeBg,
                borderColor: activeTheme.surfaceBorder,
                color: activeTheme.badgeText,
              }}
            >
              <Users className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display text-sm font-semibold truncate">
                  {room.title}
                </span>
                <span
                  className="text-[11px] font-medium"
                  style={{ color: activeTheme.textSecondary }}
                >
                  · {room.allowEdit ? 'Édition synchronisée' : 'Lecture seule'}
                </span>
                {(room.shareType === 'workflow-dossier' ||
                  (room.shareType === 'mission-step' && room.includeMissionWorkflow)) &&
                  enabledPhaseLabels.length > 0 && (
                    <span
                      className="text-[11px]"
                      style={{ color: activeTheme.textSecondary }}
                    >
                      · {enabledPhaseLabels.join(' · ')}
                    </span>
                  )}
              </div>
              <p
                className="mt-0.5 truncate text-[11px]"
                style={{ color: activeTheme.textSecondary }}
              >
                Partagé par <strong style={{ color: activeTheme.topBarText }}>{room.ownerName}</strong> [{room.ownerSignature}] · {room.clientName}
                {room.subtitle ? ` · ${room.subtitle}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label
              className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px]"
              style={{
                backgroundColor: activeTheme.surfaceBg,
                borderColor: activeTheme.surfaceBorder,
                color: activeTheme.textPrimary,
              }}
            >
              <UserCheck
                className="h-3.5 w-3.5"
                style={{ color: activeTheme.primaryBtnBg }}
                aria-hidden="true"
              />
              <span className="hidden sm:inline" style={{ color: activeTheme.textSecondary }}>
                Intervenant :
              </span>
              <input
                type="text"
                value={guestActor}
                onChange={(e) => setGuestActor(e.target.value)}
                placeholder="Votre nom / service"
                className="w-40 bg-transparent text-xs font-medium focus:outline-none"
                style={{ color: activeTheme.textPrimary }}
              />
            </label>

            {syncMessage && (
              <span
                className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium"
                style={{
                  backgroundColor: activeTheme.badgeBg,
                  borderColor: activeTheme.primaryBtnBg,
                  color: activeTheme.badgeText,
                }}
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                {syncMessage}
              </span>
            )}

            {errorBanner && (
              <span className="inline-flex items-center gap-1 rounded-md border border-red-500/50 bg-red-500/15 px-2.5 py-1 text-[11px] font-medium text-red-400">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                {errorBanner}
              </span>
            )}

            {(room.shareType === 'mission-step' || room.shareType === 'workflow-dossier') && (
              <button
                type="button"
                onClick={() => setShowWorkflowPane(true)}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-opacity hover:opacity-90 whitespace-nowrap cursor-pointer"
                style={{
                  backgroundColor: activeTheme.primaryBtnBg,
                  color: activeTheme.primaryBtnText,
                }}
              >
                <PanelRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Afficher workflow</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void loadRoom(false)}
              className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-opacity hover:opacity-85 whitespace-nowrap cursor-pointer"
              style={{
                backgroundColor: activeTheme.topBarBtnBg,
                borderColor: activeTheme.topBarBtnBorder,
                color: activeTheme.topBarBtnText,
              }}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Actualiser</span>
            </button>

            <button
              type="button"
              onClick={onExitGuestMode}
              className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-opacity hover:opacity-85 whitespace-nowrap cursor-pointer"
              style={{
                backgroundColor: activeTheme.topBarBtnBg,
                borderColor: activeTheme.topBarBtnBorder,
                color: activeTheme.topBarBtnText,
              }}
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Quitter vue partagée</span>
            </button>
          </div>
        </header>
      )}

      {/* Corps principal : tables pleine hauteur à gauche + séparateur redimensionnable + TreeView workflow à droite */}
      {showWorkflowSplit && (
        <div
          ref={guestSplitContainerRef}
          className="flex min-h-0 flex-1 flex-col lg:flex-row"
        >
          {/* Gauche : Tables / Documents sur toute la hauteur */}
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            {hasPendingPhaseValidation ? (
              <div
                className="flex flex-1 flex-col items-center justify-center p-6 text-center"
                style={{ backgroundColor: activeTheme.appBg }}
              >
                <div
                  className="max-w-lg rounded-xl border p-6 shadow-xl"
                  style={{
                    backgroundColor: activeTheme.surfaceBg,
                    borderColor: activeTheme.surfaceBorder,
                  }}
                >
                  <Lock
                    className="mx-auto h-10 w-10"
                    style={{ color: activeTheme.primaryBtnBg }}
                    aria-hidden="true"
                  />
                  <h2 className="mt-3 font-display text-base font-semibold">
                    En attente de validation des phases par le propriétaire
                  </h2>
                  <p
                    className="mt-2 text-xs leading-relaxed"
                    style={{ color: activeTheme.textSecondary }}
                  >
                    <strong style={{ color: activeTheme.textPrimary }}>{room.ownerName}</strong> doit valider les phases partagées (<em>Phase de préparation</em>, <em>Phase de réalisation</em>, <em>Phase de conclusion</em>) dans la fenêtre de partage.
                  </p>
                </div>
              </div>
            ) : activeNode && activeIsSpreadsheetOrStep ? (
              <MissionStepTableViewer
                node={activeNode}
                session={guestSession}
                isLocked={!room.allowEdit}
                hideSendToChat
                flushTop
                compactHeader
                initialViewMode={resolvedStepInitialViewMode}
                externalTables={activeStepTables}
                onExternalTablesChange={(nextTables, reason) =>
                  void handleGuestStepTablesChange(activeNode, nextTables, reason)
                }
                externalDocument={room.stepDocumentsByNodeId?.[activeNode.id] ?? null}
                onExternalDocumentChange={(nextDoc, reason) =>
                  void handleGuestStepDocumentChange(activeNode, nextDoc, reason)
                }
                onSendStepToChat={() => undefined}
                onClose={() => {
                  if (
                    room.shareType === 'mission-step' &&
                    activeNode.id !== (room.nodeId || room.node?.id)
                  ) {
                    setSelectedNodeId(room.nodeId || room.node?.id || null);
                  } else if (room.shareType === 'workflow-dossier') {
                    setSelectedNodeId(null);
                  } else {
                    onExitGuestMode();
                  }
                }}
              />
            ) : activeNode && activeNode.nodeType === 'collection' ? (
              <div
                className="flex flex-1 flex-col overflow-hidden p-5"
                style={{ backgroundColor: activeTheme.appBg }}
              >
                <div
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-5 py-4"
                  style={{
                    backgroundColor: activeTheme.surfaceBg,
                    borderColor: activeTheme.surfaceBorder,
                  }}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-lg border"
                      style={{
                        backgroundColor: activeTheme.badgeBg,
                        borderColor: activeTheme.surfaceBorder,
                        color: activeTheme.badgeText,
                      }}
                    >
                      <Layers className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h2 className="font-display text-base font-semibold">
                        {activeNode.label}
                      </h2>
                      <p
                        className="mt-0.5 text-xs"
                        style={{ color: activeTheme.textSecondary }}
                      >
                        Collection ({activeNode.children?.length || 0} pièce(s)) · Synchronisée avec {room.ownerName}
                      </p>
                    </div>
                  </div>
                  {room.allowEdit && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCreationMode('piece');
                          setNewPieceLabel('');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-opacity hover:opacity-90 whitespace-nowrap cursor-pointer"
                        style={{
                          backgroundColor: activeTheme.primaryBtnBg,
                          color: activeTheme.primaryBtnText,
                        }}
                      >
                        <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>+ Ajouter une pièce / document</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => fileUploadInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-opacity hover:opacity-85 whitespace-nowrap cursor-pointer"
                        style={{
                          backgroundColor: activeTheme.surfaceMutedBg,
                          borderColor: activeTheme.surfaceBorder,
                          color: activeTheme.textPrimary,
                        }}
                      >
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Importer fichiers</span>
                      </button>
                    </div>
                  )}
                </div>

                <div
                  className="wf-context-scroll mt-4 flex-1 overflow-y-auto rounded-xl border p-4"
                  style={{
                    backgroundColor: activeTheme.surfaceBg,
                    borderColor: activeTheme.surfaceBorder,
                  }}
                >
                  {!activeNode.children || activeNode.children.length === 0 ? (
                    <div
                      className="flex h-full min-h-[220px] flex-col items-center justify-center text-center"
                      style={{ color: activeTheme.textSecondary }}
                    >
                      <FileText className="h-9 w-9 opacity-50" aria-hidden="true" />
                      <p
                        className="mt-2 text-sm font-medium"
                        style={{ color: activeTheme.textPrimary }}
                      >
                        Collection vide
                      </p>
                      <p className="mt-1 max-w-md text-xs">
                        Ajoutez ou importez des pièces, classeurs Excel ou rapports Word dans cette collection.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {activeNode.children.map((child) => (
                        <button
                          key={child.id}
                          type="button"
                          onClick={() => {
                            setGuestStepInitialViewMode(undefined);
                            setSelectedNodeId(child.id);
                          }}
                          className="flex items-start gap-3 rounded-lg border p-3 text-left transition-opacity hover:opacity-90 cursor-pointer"
                          style={{
                            backgroundColor: activeTheme.surfaceMutedBg,
                            borderColor: activeTheme.surfaceBorder,
                          }}
                        >
                          <FileText
                            className="mt-0.5 h-4 w-4 shrink-0"
                            style={{ color: activeTheme.primaryBtnBg }}
                            aria-hidden="true"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-semibold">
                              {child.label}
                            </div>
                            <div
                              className="mt-0.5 text-[11px]"
                              style={{ color: activeTheme.textSecondary }}
                            >
                              {child.owner ? `Par ${child.owner}` : 'Document'}
                              {child.sourceDocFormat ? ` · .${child.sourceDocFormat}` : ''}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : activeNode && activeNode.nodeType === 'document' ? (() => {
              const lowerName = activeNode.label.toLowerCase();
              const inferredExt: 'xlsx' | 'pdf' | 'csv' | 'docx' =
                activeNode.sourceDocFormat === 'xlsx' || lowerName.endsWith('.xlsx')
                  ? 'xlsx'
                  : activeNode.sourceDocFormat === 'pdf' || lowerName.endsWith('.pdf')
                  ? 'pdf'
                  : activeNode.sourceDocFormat === 'csv' || lowerName.endsWith('.csv')
                  ? 'csv'
                  : 'docx';
              const headerBg =
                inferredExt === 'xlsx' || inferredExt === 'csv'
                  ? 'bg-[#217346]'
                  : inferredExt === 'pdf'
                  ? 'bg-[#B91C1C]'
                  : 'bg-[#185ABD]';
              const badgeText =
                inferredExt === 'xlsx'
                  ? 'XLSX'
                  : inferredExt === 'csv'
                  ? 'CSV'
                  : inferredExt === 'pdf'
                  ? 'PDF'
                  : 'W';
              const displayFileName = lowerName.endsWith(`.${inferredExt}`)
                ? activeNode.label
                : `${activeNode.label}.${inferredExt}`;
              const sourcePayload = buildFormatageDataForNode(
                activeNode,
                room.clientName,
                '2026'
              );

              return (
                <div
                  className="flex flex-1 flex-col overflow-hidden p-4"
                  style={{ backgroundColor: activeTheme.appBg }}
                >
                  <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-300 bg-white text-slate-900 shadow-lg">
                    <div
                      className={`flex shrink-0 items-center justify-between gap-2 ${headerBg} px-4 py-2 text-xs text-white`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="inline-flex h-5 min-w-[24px] shrink-0 items-center justify-center rounded bg-white/15 px-1.5 font-mono text-[10px] font-bold">
                          {badgeText}
                        </span>
                        <span className="truncate font-medium" title={displayFileName}>
                          {displayFileName}
                        </span>
                        <span className="hidden text-[11px] opacity-85 sm:inline">
                          · Document source .{inferredExt}
                        </span>
                      </div>
                      {room.allowEdit && (
                        <button
                          type="button"
                          onClick={() => void handleSaveDocBody()}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded bg-white/20 px-3 py-1 text-[11px] font-semibold text-white hover:bg-white/30 cursor-pointer"
                        >
                          <Save className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Enregistrer</span>
                        </button>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-100 px-4 py-1.5 text-[11px] text-slate-600">
                      <div className="flex items-center gap-2">
                        {inferredExt === 'pdf' ? (
                          <span className="rounded border border-red-300 bg-red-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-red-800">
                            Document PDF · Pièce probante
                          </span>
                        ) : inferredExt === 'csv' ? (
                          <span className="rounded border border-emerald-300 bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-800">
                            Données structurées CSV
                          </span>
                        ) : (
                          <>
                            <span className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-sans">
                              Calibri · 11
                            </span>
                            <span className="font-bold">G</span>
                            <span className="italic">I</span>
                            <span className="underline">S</span>
                            <span className="ml-2 hidden text-[10px] text-slate-500 sm:inline">
                              Mise en page · A4 Portrait
                            </span>
                          </>
                        )}
                      </div>
                      <span className="font-mono text-[10px] text-slate-500">
                        Auteur : {activeNode.owner || room.ownerSignature}
                      </span>
                    </div>

                    <div className="flex-1 overflow-y-auto bg-slate-200/80 p-4 lg:p-6">
                      <div className="mx-auto flex min-h-[480px] max-w-[840px] flex-col rounded border border-slate-300 bg-white px-8 py-7 shadow-md lg:min-h-full lg:px-10 lg:py-8">
                        <div className="border-b border-slate-200 pb-3">
                          <div className="text-base font-bold text-slate-900">
                            {activeNode.label}
                          </div>
                          <div className="mt-1 text-xs text-slate-500">
                            Réf. Drive : {activeNode.driveId || 'N/A'} · Client : {room.clientName} · Format : .{inferredExt}
                          </div>
                        </div>

                        {sourcePayload && sourcePayload.baseTables.length > 0 && (
                          <div className="mt-4 space-y-4">
                            {sourcePayload.baseTables.map((tbl) => (
                              <div
                                key={tbl.id}
                                className="overflow-hidden rounded-lg border border-slate-300/90 bg-white shadow-sm"
                              >
                                <div className="overflow-x-auto">
                                  <table className="w-full border-collapse text-left text-xs">
                                    <thead>
                                      <tr className="wf-table-head-row divide-x text-[12px] font-semibold">
                                        {tbl.headers.map((h, i) => (
                                          <th key={i} className="px-3.5 py-2 whitespace-nowrap">
                                            {h}
                                          </th>
                                        ))}
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200 bg-white">
                                      {tbl.rows.map((r, rIdx) => (
                                        <tr key={rIdx} className="divide-x divide-slate-200 bg-white">
                                          {r.map((cell, cIdx) => (
                                            <td key={cIdx} className="px-3.5 py-2 text-slate-800">
                                              {cell || '—'}
                                            </td>
                                          ))}
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        <textarea
                          rows={sourcePayload && sourcePayload.baseTables.length > 0 ? 7 : 18}
                          readOnly={!room.allowEdit}
                          value={docBodyDraft}
                          onChange={(e) => {
                            setDocBodyDraft(e.target.value);
                            setDocBodyDirty(true);
                          }}
                          placeholder="Saisissez le contenu ou les observations de cette pièce..."
                          className="mt-4 min-h-[160px] w-full flex-1 resize-none border-0 bg-transparent text-sm leading-relaxed text-slate-800 placeholder:text-slate-400 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })() : (
              <div
                className="flex flex-1 flex-col items-center justify-center p-6 text-center"
                style={{
                  backgroundColor: activeTheme.appBg,
                  color: activeTheme.textSecondary,
                }}
              >
                <Table2 className="h-10 w-10 opacity-50" aria-hidden="true" />
                <p
                  className="mt-3 text-sm font-medium"
                  style={{ color: activeTheme.textPrimary }}
                >
                  {activeNode
                    ? `Dossier sélectionné : ${activeNode.label}`
                    : 'Sélectionnez une phase, collection ou étape dans l’arborescence'}
                </p>
                <p className="mt-1 max-w-md text-xs">
                  Dans les phases validées par {room.ownerName} ({enabledPhaseLabels.join(', ') || 'autorisées'}), ouvrez les étapes de mission, créez des collections et ajoutez des pièces.
                </p>
                {room.allowEdit && targetContainerNode && (
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCreationMode('collection');
                        setNewCollectionLabel('');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-opacity hover:opacity-90 cursor-pointer"
                      style={{
                        backgroundColor: activeTheme.surfaceBg,
                        borderColor: activeTheme.surfaceBorder,
                        color: activeTheme.textPrimary,
                      }}
                    >
                      <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>+ Créer une collection</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCreationMode('piece');
                        setNewPieceLabel('');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-opacity hover:opacity-90 cursor-pointer"
                      style={{
                        backgroundColor: activeTheme.primaryBtnBg,
                        color: activeTheme.primaryBtnText,
                      }}
                    >
                      <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>+ Ajouter un document</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Ligne de séparation interactive avec flèche de redimensionnement manuelle */}
          {showWorkflowPane && (
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Redimensionner la fenêtre des étapes de mission et le menu TreeView"
              aria-valuemin={240}
              aria-valuemax={860}
              aria-valuenow={guestTreeWidthPx}
              tabIndex={0}
              title="Glisser vers la gauche ou la droite pour élargir/rétrécir la fenêtre des étapes ou la TreeView (double-clic pour réinitialiser)"
              onPointerDown={handleStartGuestSplitResize}
              onDoubleClick={() => {
                setGuestTreeWidthPx(420);
                try {
                  window.localStorage.setItem('eaudit_guest_treeview_width_v1', '420');
                } catch {
                  // ignore
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  setGuestTreeWidthPx((w) => {
                    const next = Math.min(860, w + 24);
                    try {
                      window.localStorage.setItem('eaudit_guest_treeview_width_v1', String(next));
                    } catch {
                      // ignore
                    }
                    return next;
                  });
                } else if (e.key === 'ArrowRight') {
                  e.preventDefault();
                  setGuestTreeWidthPx((w) => {
                    const next = Math.max(240, w - 24);
                    try {
                      window.localStorage.setItem('eaudit_guest_treeview_width_v1', String(next));
                    } catch {
                      // ignore
                    }
                    return next;
                  });
                }
              }}
              className="hidden lg:flex relative z-30 w-2.5 shrink-0 select-none items-center justify-center cursor-ew-resize group transition-colors"
              style={{
                backgroundColor: isResizingGuestSplit
                  ? activeTheme.badgeBg
                  : activeTheme.surfaceMutedBg,
              }}
            >
              <div
                className="h-full w-[1.5px] transition-colors"
                style={{
                  backgroundColor: isResizingGuestSplit
                    ? activeTheme.primaryBtnBg
                    : activeTheme.surfaceBorder,
                }}
              />
              <div
                className="absolute flex h-12 w-5 items-center justify-center rounded-full border shadow-lg transition-all"
                style={{
                  backgroundColor: isResizingGuestSplit
                    ? activeTheme.primaryBtnBg
                    : activeTheme.surfaceBg,
                  borderColor: isResizingGuestSplit
                    ? activeTheme.primaryBtnBg
                    : activeTheme.surfaceBorder,
                  color: isResizingGuestSplit
                    ? activeTheme.primaryBtnText
                    : activeTheme.textPrimary,
                }}
              >
                <MoveHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              </div>
            </div>
          )}

          {/* Droite : Barre compacte "Menu & Recherche" en haut + TreeView workflow pleine profondeur */}
          {showWorkflowPane && (
            <aside
              aria-label="Arborescence partagée"
              style={{
                '--guest-tree-width': `${guestTreeWidthPx}px`,
                backgroundColor: activeTheme.panelBg,
                borderColor: activeTheme.panelBorder,
                color: activeTheme.panelText,
              } as React.CSSProperties}
              className="wf-sliding-aside wf-theme-chrome flex min-h-[280px] w-full flex-1 flex-col border-t lg:w-[var(--guest-tree-width)] lg:flex-none min-w-0 lg:border-t-0"
            >
              {/* Input caché pour l'import de fichiers dans le dossier cible */}
              <input
                ref={fileUploadInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  void handleImportPiecesFiles(e.target.files);
                  e.target.value = '';
                }}
              />

              {/* Barre compacte unifiée "Menu & Recherche" (modèle RightSlidingMenu) */}
              <div
                className="relative shrink-0 border-b px-3 py-2 text-xs"
                style={{
                  backgroundColor: activeTheme.panelElevatedBg,
                  borderColor: activeTheme.panelBorder,
                  color: activeTheme.panelText,
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div ref={guestSidebarMenuRef} className="relative min-w-0">
                    <button
                      type="button"
                      aria-expanded={showGuestSidebarMenu}
                      onClick={() => setShowGuestSidebarMenu((v) => !v)}
                      style={
                        showGuestSidebarMenu || guestTreeSearch.trim().length > 0
                          ? {
                              backgroundColor: activeTheme.treeActiveBg,
                              borderColor: activeTheme.primaryBtnBg,
                              color: activeTheme.panelText,
                            }
                          : {
                              backgroundColor: activeTheme.panelBg,
                              borderColor: activeTheme.panelBorder,
                              color: activeTheme.panelText,
                            }
                      }
                      className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-opacity hover:opacity-90 cursor-pointer"
                    >
                      <Menu
                        className="h-3.5 w-3.5 shrink-0"
                        style={{ color: activeTheme.primaryBtnBg }}
                        aria-hidden="true"
                      />
                      <span className="truncate">Menu &amp; Recherche</span>
                      {guestTreeSearch.trim().length > 0 && (
                        <span
                          className="rounded px-1 font-mono text-[10px]"
                          style={{
                            backgroundColor: activeTheme.badgeBg,
                            color: activeTheme.badgeText,
                          }}
                        >
                          filtre
                        </span>
                      )}
                      <ChevronDown
                        className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                          showGuestSidebarMenu ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    {showGuestSidebarMenu && (
                      <div
                        role="menu"
                        aria-label="Menu de l'espace partagé"
                        style={{
                          backgroundColor: activeTheme.panelElevatedBg,
                          borderColor: activeTheme.panelBorder,
                          color: activeTheme.panelText,
                        }}
                        className="wf-context-menu wf-context-scroll absolute left-0 top-full z-[92] mt-1.5 w-[min(340px,calc(100vw-2rem))] max-h-[min(540px,74vh)] overflow-y-auto rounded-xl border shadow-2xl divide-y divide-white/10"
                      >
                        {/* Recherche TreeView */}
                        <div className="space-y-2 p-2.5">
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="truncate font-semibold" title={room.title}>
                              {room.title}
                            </span>
                            <span
                              className="shrink-0 font-mono text-[10px]"
                              style={{ color: activeTheme.panelMutedText }}
                            >
                              {room.ownerSignature} · {room.allowEdit ? 'Édition' : 'Lecture'}
                            </span>
                          </div>
                          <div className="relative">
                            <Search
                              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2"
                              style={{ color: activeTheme.panelMutedText }}
                              aria-hidden="true"
                            />
                            <input
                              type="text"
                              autoFocus
                              value={guestTreeSearch}
                              onChange={(e) => setGuestTreeSearch(e.target.value)}
                              placeholder="Rechercher un dossier, une étape, une pièce..."
                              style={{
                                backgroundColor: activeTheme.panelBg,
                                borderColor: activeTheme.panelBorder,
                                color: activeTheme.panelText,
                              }}
                              className="w-full rounded-md border py-1.5 pr-7 pl-8 text-xs focus:outline-none"
                            />
                            {guestTreeSearch && (
                              <button
                                type="button"
                                onClick={() => setGuestTreeSearch('')}
                                aria-label="Effacer la recherche"
                                style={{ color: activeTheme.panelMutedText }}
                                className="absolute top-1/2 right-2 -translate-y-1/2 hover:opacity-80 cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Infos de session & Intervenant */}
                        <div className="space-y-2 p-2.5">
                          <p
                            className="text-[11px]"
                            style={{ color: activeTheme.panelMutedText }}
                          >
                            Partagé par <strong style={{ color: activeTheme.panelText }}>{room.ownerName}</strong> · {room.clientName}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className="rounded border px-1.5 py-0.5 text-[10px] font-semibold"
                              style={{
                                backgroundColor: activeTheme.badgeBg,
                                borderColor: activeTheme.panelBorder,
                                color: activeTheme.badgeText,
                              }}
                            >
                              Sans compte
                            </span>
                            <span
                              className="inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold"
                              style={{
                                backgroundColor: activeTheme.panelBg,
                                borderColor: activeTheme.panelBorder,
                                color: activeTheme.panelText,
                              }}
                            >
                              {room.allowEdit ? (
                                <>
                                  <ShieldCheck className="h-2.5 w-2.5 text-emerald-400" aria-hidden="true" />
                                  <span>Édition synchronisée</span>
                                </>
                              ) : (
                                <>
                                  <Lock className="h-2.5 w-2.5 text-amber-400" aria-hidden="true" />
                                  <span>Lecture seule</span>
                                </>
                              )}
                            </span>
                            {enabledPhaseLabels.length > 0 && (
                              <span
                                className="rounded border px-1.5 py-0.5 text-[10px]"
                                style={{
                                  backgroundColor: activeTheme.panelBg,
                                  borderColor: activeTheme.panelBorder,
                                  color: activeTheme.panelMutedText,
                                }}
                              >
                                {enabledPhaseLabels.join(' · ')}
                              </span>
                            )}
                          </div>
                          <label
                            className="flex items-center gap-1.5 rounded border px-2 py-1 text-[11px]"
                            style={{
                              backgroundColor: activeTheme.panelBg,
                              borderColor: activeTheme.panelBorder,
                              color: activeTheme.panelText,
                            }}
                          >
                            <UserCheck
                              className="h-3 w-3 shrink-0"
                              style={{ color: activeTheme.primaryBtnBg }}
                              aria-hidden="true"
                            />
                            <span
                              className="shrink-0 text-[10px]"
                              style={{ color: activeTheme.panelMutedText }}
                            >
                              Intervenant :
                            </span>
                            <input
                              type="text"
                              value={guestActor}
                              onChange={(e) => setGuestActor(e.target.value)}
                              placeholder="Votre nom / service"
                              className="min-w-0 flex-1 bg-transparent text-[11px] font-medium focus:outline-none"
                              style={{ color: activeTheme.panelText }}
                            />
                          </label>
                        </div>

                        {/* Actions création & import dans le dossier cible */}
                        {!hasPendingPhaseValidation &&
                          room.allowEdit &&
                          targetContainerNode &&
                          (room.shareType !== 'mission-step' ||
                            (room.includeMissionWorkflow && visibleWorkflowTree)) && (
                            <div className="py-1.5 px-1.5 space-y-0.5">
                              <div
                                className="truncate px-2 py-1 text-[10px]"
                                style={{ color: activeTheme.panelMutedText }}
                              >
                                Dossier cible :{' '}
                                <strong style={{ color: activeTheme.panelText }}>
                                  {targetContainerNode.label}
                                </strong>
                              </div>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setCreationTargetId(targetContainerNode.id);
                                  setCreationMode('collection');
                                  setNewCollectionLabel('');
                                  setShowGuestSidebarMenu(false);
                                }}
                                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                              >
                                <FolderPlus className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
                                <span>+ Créer une collection</span>
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setCreationTargetId(targetContainerNode.id);
                                  setCreationMode('piece');
                                  setNewPieceLabel('');
                                  setShowGuestSidebarMenu(false);
                                }}
                                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                              >
                                <FilePlus2 className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                                <span>+ Ajouter une pièce / document</span>
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setCreationTargetId(targetContainerNode.id);
                                  setCreationMode('sous-section');
                                  setNewSubSectionLabel('');
                                  setShowGuestSidebarMenu(false);
                                }}
                                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                              >
                                <Folder className="h-3.5 w-3.5 text-indigo-400" aria-hidden="true" />
                                <span>+ Ajouter une sous-section</span>
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  importTargetIdRef.current = targetContainerNode.id;
                                  setShowGuestSidebarMenu(false);
                                  fileUploadInputRef.current?.click();
                                }}
                                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                              >
                                <Upload className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                                <span>Importer des fichiers (.docx, .xlsx...)</span>
                              </button>
                            </div>
                          )}

                        {/* Navigation rapide & dépliage */}
                        <div className="py-1.5 px-1.5 space-y-0.5">
                          {room.shareType === 'mission-step' &&
                            room.nodeId &&
                            activeNode?.id !== room.nodeId && (
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setSelectedNodeId(room.nodeId || null);
                                  setShowGuestSidebarMenu(false);
                                }}
                                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                              >
                                <Eye className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                                <span>Revenir à l&apos;étape partagée</span>
                              </button>
                            )}
                          {visibleWorkflowTree && (
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setExpandedIds(collectExpandableIds(visibleWorkflowTree));
                                setShowGuestSidebarMenu(false);
                              }}
                              className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                            >
                              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Tout déplier</span>
                            </button>
                          )}
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setExpandedIds(new Set());
                              setShowGuestSidebarMenu(false);
                            }}
                            className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                          >
                            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Tout replier</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      title="Actualiser"
                      onClick={() => void loadRoom(false)}
                      style={{
                        backgroundColor: activeTheme.panelBg,
                        borderColor: activeTheme.panelBorder,
                        color: activeTheme.panelText,
                      }}
                      className="inline-flex items-center gap-1 rounded border px-2 py-1 text-[10px] font-medium hover:opacity-85 whitespace-nowrap cursor-pointer"
                    >
                      <RefreshCw className="h-3 w-3" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      title="Masquer la TreeView pour agrandir les tables"
                      onClick={() => setShowWorkflowPane(false)}
                      style={{
                        backgroundColor: activeTheme.badgeBg,
                        borderColor: activeTheme.panelBorder,
                        color: activeTheme.badgeText,
                      }}
                      className="inline-flex items-center gap-1 rounded border px-2 py-1 text-[10px] font-medium hover:opacity-85 whitespace-nowrap cursor-pointer"
                    >
                      <PanelRight className="h-3 w-3" aria-hidden="true" />
                      <span>Masquer</span>
                    </button>
                    <button
                      type="button"
                      title="Quitter vue partagée"
                      onClick={onExitGuestMode}
                      style={{
                        backgroundColor: activeTheme.panelBg,
                        borderColor: activeTheme.panelBorder,
                        color: activeTheme.panelText,
                      }}
                      className="inline-flex items-center gap-1 rounded border px-2 py-1 text-[10px] font-medium hover:opacity-85 whitespace-nowrap cursor-pointer"
                    >
                      <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {(syncMessage || errorBanner) && (
                  <div className="mt-1.5 space-y-1">
                    {syncMessage && (
                      <div
                        className="flex items-center gap-1 rounded border px-2 py-1 text-[10px] font-medium"
                        style={{
                          backgroundColor: activeTheme.badgeBg,
                          borderColor: activeTheme.primaryBtnBg,
                          color: activeTheme.badgeText,
                        }}
                      >
                        <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span className="truncate">{syncMessage}</span>
                      </div>
                    )}
                    {errorBanner && (
                      <div className="flex items-center gap-1 rounded border border-red-500/50 bg-red-500/15 px-2 py-1 text-[10px] font-medium text-red-400">
                        <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span className="truncate">{errorBanner}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Formulaire création Collection (affiché uniquement si actif) */}
                {creationMode === 'collection' && targetContainerNode && (
                  <form
                    onSubmit={(e) => void handleCreateCollection(e)}
                    className="mt-2 space-y-2 rounded-lg border p-2.5 text-xs"
                    style={{
                      backgroundColor: activeTheme.panelBg,
                      borderColor: activeTheme.primaryBtnBg,
                      color: activeTheme.panelText,
                    }}
                  >
                    <div className="text-[11px] font-semibold">
                      Nouvelle collection dans « {targetContainerNode.label} »
                    </div>
                    <input
                      type="text"
                      autoFocus
                      value={newCollectionLabel}
                      onChange={(e) => setNewCollectionLabel(e.target.value)}
                      placeholder="Ex : Pièces justificatives clôture T1"
                      style={{
                        backgroundColor: activeTheme.panelElevatedBg,
                        borderColor: activeTheme.panelBorder,
                        color: activeTheme.panelText,
                      }}
                      className="w-full rounded border px-2.5 py-1.5 text-xs focus:outline-none"
                    />
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setCreationMode(null);
                          setCreationTargetId(null);
                        }}
                        style={{
                          borderColor: activeTheme.panelBorder,
                          color: activeTheme.panelText,
                        }}
                        className="rounded border px-2.5 py-1 text-[11px] cursor-pointer"
                      >
                        Annuler
                      </button>
                      <button
                        type="submit"
                        style={{
                          backgroundColor: activeTheme.primaryBtnBg,
                          color: activeTheme.primaryBtnText,
                        }}
                        className="rounded px-3 py-1 text-[11px] font-semibold cursor-pointer"
                      >
                        Créer
                      </button>
                    </div>
                  </form>
                )}

                {/* Formulaire création Sous-section (affiché uniquement si actif) */}
                {creationMode === 'sous-section' && targetContainerNode && (
                  <form
                    onSubmit={(e) => void handleCreateSubSection(e)}
                    className="mt-2 space-y-2 rounded-lg border p-2.5 text-xs"
                    style={{
                      backgroundColor: activeTheme.panelBg,
                      borderColor: activeTheme.primaryBtnBg,
                      color: activeTheme.panelText,
                    }}
                  >
                    <div className="text-[11px] font-semibold">
                      Nouvelle sous-section dans « {targetContainerNode.label} »
                    </div>
                    <input
                      type="text"
                      autoFocus
                      value={newSubSectionLabel}
                      onChange={(e) => setNewSubSectionLabel(e.target.value)}
                      placeholder="Ex : Sous-dossier justificatifs"
                      style={{
                        backgroundColor: activeTheme.panelElevatedBg,
                        borderColor: activeTheme.panelBorder,
                        color: activeTheme.panelText,
                      }}
                      className="w-full rounded border px-2.5 py-1.5 text-xs focus:outline-none"
                    />
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setCreationMode(null);
                          setCreationTargetId(null);
                        }}
                        style={{
                          borderColor: activeTheme.panelBorder,
                          color: activeTheme.panelText,
                        }}
                        className="rounded border px-2.5 py-1 text-[11px] cursor-pointer"
                      >
                        Annuler
                      </button>
                      <button
                        type="submit"
                        style={{
                          backgroundColor: activeTheme.primaryBtnBg,
                          color: activeTheme.primaryBtnText,
                        }}
                        className="rounded px-3 py-1 text-[11px] font-semibold cursor-pointer"
                      >
                        Créer
                      </button>
                    </div>
                  </form>
                )}

                {/* Formulaire ajout Pièce / Document (affiché uniquement si actif) */}
                {creationMode === 'piece' && targetContainerNode && (
                  <form
                    onSubmit={(e) => void handleCreatePiece(e)}
                    className="mt-2 space-y-2 rounded-lg border p-3 text-xs"
                    style={{
                      backgroundColor: activeTheme.panelBg,
                      borderColor: activeTheme.primaryBtnBg,
                      color: activeTheme.panelText,
                    }}
                  >
                    <div className="text-[11px] font-semibold">
                      Nouveau document dans « {targetContainerNode.label} »
                    </div>
                    <input
                      type="text"
                      autoFocus
                      value={newPieceLabel}
                      onChange={(e) => setNewPieceLabel(e.target.value)}
                      placeholder="Nom du fichier ou de l'étape..."
                      className="w-full rounded border px-2.5 py-1.5 text-xs focus:outline-none"
                      style={{
                        backgroundColor: activeTheme.panelElevatedBg,
                        borderColor: activeTheme.panelBorder,
                        color: activeTheme.panelText,
                      }}
                    />
                    <select
                      value={newPieceNature}
                      onChange={(e) =>
                        setNewPieceNature(e.target.value as GuestPieceNatureId)
                      }
                      aria-label="Nature du document à créer"
                      className="w-full rounded border px-2 py-1.5 text-[11px] focus:outline-none"
                      style={{
                        backgroundColor: activeTheme.panelElevatedBg,
                        borderColor: activeTheme.panelBorder,
                        color: activeTheme.panelText,
                      }}
                    >
                      {GUEST_PIECE_NATURES.map((nat) => (
                        <option key={nat.id} value={nat.id}>
                          {nat.label}
                        </option>
                      ))}
                    </select>
                    <textarea
                      rows={2}
                      value={newPieceNote}
                      onChange={(e) => setNewPieceNote(e.target.value)}
                      placeholder="Objet / description initiale (optionnel)..."
                      className="w-full rounded border px-2.5 py-1.5 text-[11px] focus:outline-none"
                      style={{
                        backgroundColor: activeTheme.panelElevatedBg,
                        borderColor: activeTheme.panelBorder,
                        color: activeTheme.panelText,
                      }}
                    />
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setCreationMode(null);
                          setCreationTargetId(null);
                        }}
                        className="rounded border px-2.5 py-1 text-[11px] cursor-pointer"
                        style={{
                          borderColor: activeTheme.panelBorder,
                          color: activeTheme.panelText,
                        }}
                      >
                        Annuler
                      </button>
                      <button
                        type="submit"
                        className="rounded px-3 py-1 text-[11px] font-semibold cursor-pointer"
                        style={{
                          backgroundColor: activeTheme.primaryBtnBg,
                          color: activeTheme.primaryBtnText,
                        }}
                      >
                        Créer
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Panneau Notes de revue (collaboratif & synchronisé) */}
              {notesInspectorNode && (() => {
                const notesInAuthorizedPhase =
                  visibleWorkflowTree &&
                  (isNodeInsideAuthorizedPhase(
                    visibleWorkflowTree,
                    notesInspectorNode.id,
                    room.allowedPhases
                  ) ||
                    (room.shareType === 'mission-step' &&
                      (notesInspectorNode.id === room.nodeId ||
                        notesInspectorNode.id === room.node?.id)));
                const canEditNotes = Boolean(
                  room.allowEdit &&
                    notesInAuthorizedPhase &&
                    !notesInspectorNode.locked
                );
                const notes = notesInspectorNode.reviewNotes || [];
                return (
                  <div
                    className="border-b px-3 py-2.5 text-xs"
                    style={{
                      backgroundColor: activeTheme.panelElevatedBg,
                      borderColor: activeTheme.primaryBtnBg,
                      color: activeTheme.panelText,
                    }}
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <MessageSquareWarning
                          className="h-3.5 w-3.5 shrink-0 text-amber-400"
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <div className="text-[11px] font-semibold">
                            Notes de revue ({notes.length})
                          </div>
                          <div
                            className="truncate text-[10px]"
                            style={{ color: activeTheme.panelMutedText }}
                          >
                            {notesInspectorNode.label}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setNotesInspectorNodeId(null)}
                        aria-label="Fermer les notes de revue"
                        style={{ color: activeTheme.panelMutedText }}
                        className="rounded p-1 hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!newReviewNoteDraft.trim() || !canEditNotes) return;
                        void handleAddGuestReviewNote(
                          notesInspectorNode.id,
                          newReviewNoteDraft
                        );
                      }}
                      className="flex items-center gap-1.5"
                    >
                      <input
                        type="text"
                        disabled={!canEditNotes}
                        value={newReviewNoteDraft}
                        onChange={(e) => setNewReviewNoteDraft(e.target.value)}
                        placeholder={
                          canEditNotes
                            ? 'Ajouter une note de revue ou remarque...'
                            : 'Lecture seule sur cet élément'
                        }
                        style={{
                          backgroundColor: activeTheme.panelBg,
                          borderColor: activeTheme.panelBorder,
                          color: activeTheme.panelText,
                        }}
                        className="min-w-0 flex-1 rounded border px-2 py-1 text-[11px] focus:outline-none disabled:opacity-50"
                      />
                      <button
                        type="submit"
                        disabled={!canEditNotes || !newReviewNoteDraft.trim()}
                        style={{
                          backgroundColor: activeTheme.primaryBtnBg,
                          color: activeTheme.primaryBtnText,
                        }}
                        className="rounded px-2.5 py-1 text-[11px] font-semibold hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                      >
                        Ajouter
                      </button>
                    </form>

                    <div className="wf-context-scroll mt-2 max-h-44 space-y-1.5 overflow-y-auto pr-1">
                      {notes.length === 0 ? (
                        <div
                          className="rounded border border-dashed py-2.5 text-center text-[10px]"
                          style={{
                            borderColor: activeTheme.panelBorder,
                            color: activeTheme.panelMutedText,
                          }}
                        >
                          Aucune note de revue sur cet élément.
                        </div>
                      ) : (
                        notes.map((rn) => (
                          <div
                            key={rn.id}
                            style={{
                              backgroundColor: activeTheme.panelBg,
                              borderColor:
                                rn.status === 'resolved'
                                  ? 'rgba(16,185,129,0.4)'
                                  : 'rgba(245,158,11,0.45)',
                            }}
                            className="flex items-start justify-between gap-2 rounded border px-2 py-1.5"
                          >
                            <div className="min-w-0 flex-1">
                              <div
                                className="flex flex-wrap items-center gap-1.5 text-[10px]"
                                style={{ color: activeTheme.panelMutedText }}
                              >
                                <span
                                  className="font-mono font-semibold"
                                  style={{ color: activeTheme.panelText }}
                                >
                                  {rn.author}
                                </span>
                                <span>
                                  · {new Date(rn.createdAt).toLocaleDateString('fr-FR')}
                                </span>
                                <span
                                  className={
                                    rn.status === 'resolved'
                                      ? 'text-emerald-400 font-semibold'
                                      : 'text-amber-400 font-semibold'
                                  }
                                >
                                  {rn.status === 'resolved' ? 'Levé' : 'Ouvert'}
                                </span>
                              </div>
                              <p
                                className={`mt-0.5 break-words text-[11px] ${
                                  rn.status === 'resolved'
                                    ? 'line-through opacity-70'
                                    : ''
                                }`}
                              >
                                {rn.text}
                              </p>
                            </div>
                            {canEditNotes && (
                              <div className="flex shrink-0 items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleToggleGuestReviewNote(
                                      notesInspectorNode.id,
                                      rn.id
                                    )
                                  }
                                  style={{
                                    backgroundColor: activeTheme.panelElevatedBg,
                                    borderColor: activeTheme.panelBorder,
                                    color: activeTheme.panelText,
                                  }}
                                  className="rounded border px-1.5 py-0.5 text-[10px] hover:opacity-85 cursor-pointer"
                                >
                                  {rn.status === 'open' ? 'Lever' : 'Rouvrir'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleDeleteGuestReviewNote(
                                      notesInspectorNode.id,
                                      rn.id
                                    )
                                  }
                                  aria-label="Supprimer cette note"
                                  style={{ color: activeTheme.panelMutedText }}
                                  className="rounded p-1 hover:bg-red-500/20 hover:text-red-400 cursor-pointer"
                                >
                                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                                </button>
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })()}

              <div
                onScroll={() => contextMenu && setContextMenu(null)}
                className="wf-context-scroll wf-theme-scroll flex-1 space-y-0.5 overflow-y-auto p-3"
              >
                {room.shareType === 'mission-step' &&
                (!room.includeMissionWorkflow || !visibleWorkflowTree) ? (
                  <div className="flex h-full min-h-[220px] flex-col items-center justify-center p-4 text-center">
                    <div
                      className="max-w-md rounded-xl border p-5 shadow-lg"
                      style={{
                        backgroundColor: activeTheme.panelElevatedBg,
                        borderColor: activeTheme.panelBorder,
                        color: activeTheme.panelText,
                      }}
                    >
                      <Lock
                        className="mx-auto h-8 w-8"
                        style={{ color: activeTheme.primaryBtnBg }}
                        aria-hidden="true"
                      />
                      <h3 className="mt-3 text-sm font-semibold">
                        Workflow documentaire lié en attente d&apos;autorisation
                      </h3>
                      <p
                        className="mt-2 text-xs leading-relaxed"
                        style={{ color: activeTheme.panelMutedText }}
                      >
                        Le propriétaire (<strong style={{ color: activeTheme.panelText }}>{room.ownerName}</strong>) n&apos;a pas encore validé l&apos;accès à la TreeView du workflow de la mission pour cette étape.
                      </p>
                      <p
                        className="mt-2 text-[11px]"
                        style={{ color: activeTheme.panelMutedText }}
                      >
                        Dans la fenêtre <strong>Partager</strong>, cochez <em>« Donner accès au workflow documentaire lié à la mission »</em> et les phases autorisées, puis cliquez sur <em>« Valider l&apos;accès &amp; les phases »</em>.
                      </p>
                      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => void loadRoom(false)}
                          style={{
                            backgroundColor: activeTheme.primaryBtnBg,
                            color: activeTheme.primaryBtnText,
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold hover:opacity-90 cursor-pointer"
                        >
                          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Actualiser</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowWorkflowPane(false)}
                          style={{
                            backgroundColor: activeTheme.panelBg,
                            borderColor: activeTheme.panelBorder,
                            color: activeTheme.panelText,
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-medium hover:opacity-85 cursor-pointer"
                        >
                          <span>Masquer ce panneau</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : hasPendingPhaseValidation ? (
                  <div
                    className="rounded-lg border p-3 text-center text-[11px]"
                    style={{
                      backgroundColor: activeTheme.panelElevatedBg,
                      borderColor: activeTheme.panelBorder,
                      color: activeTheme.panelMutedText,
                    }}
                  >
                    Aucune phase validée par le propriétaire pour le moment.
                  </div>
                ) : displayedWorkflowTree ? (
                  <>
                    {room.shareType === 'mission-step' &&
                      !hasAnyAllowedPhase(room.allowedPhases) && (
                        <div
                          className="mb-2 rounded-lg border px-2.5 py-2 text-[11px]"
                          style={{
                            backgroundColor: activeTheme.badgeBg,
                            borderColor: activeTheme.panelBorder,
                            color: activeTheme.badgeText,
                          }}
                        >
                          Workflow lié actif pour l&apos;étape. Les phases supplémentaires apparaîtront ici dès validation par {room.ownerName}.
                        </div>
                      )}
                    {renderTreeNode(displayedWorkflowTree, 0)}
                  </>
                ) : guestTreeSearch.trim() ? (
                  <div
                    className="rounded-lg border p-3 text-center text-[11px]"
                    style={{
                      backgroundColor: activeTheme.panelElevatedBg,
                      borderColor: activeTheme.panelBorder,
                      color: activeTheme.panelMutedText,
                    }}
                  >
                    Aucun résultat pour « {guestTreeSearch} ».
                  </div>
                ) : null}
              </div>
            </aside>
          )}
        </div>
      )}

      {/* Menu contextuel clic droit sur les données du workflow partagé */}
      {contextMenu && visibleWorkflowTree && (() => {
        const ctxNode = contextMenu.node;
        const inAuthorizedPhase = isNodeInsideAuthorizedPhase(
          visibleWorkflowTree,
          ctxNode.id,
          room.allowedPhases
        );
        const isSharedPrimaryStep =
          room.shareType === 'mission-step' &&
          (ctxNode.id === room.nodeId || ctxNode.id === room.node?.id);
        const isStep = resolveMissionStepClassification(ctxNode).isStep;
        const isPhaseFolder = isProtectedPhaseFolder(ctxNode);
        const isRootTreeNode = ctxNode.id === visibleWorkflowTree.id;
        const containerId = resolveContainerTargetId(
          [visibleWorkflowTree],
          ctxNode.id
        );
        const canCreateInside =
          room.allowEdit && inAuthorizedPhase && !ctxNode.locked;
        const canChangeStatus =
          room.allowEdit &&
          (inAuthorizedPhase || isSharedPrimaryStep) &&
          !ctxNode.locked &&
          ctxNode.nodeType !== 'root';
        const canRenameOrDup =
          room.allowEdit &&
          inAuthorizedPhase &&
          !ctxNode.locked &&
          !isPhaseFolder &&
          !isRootTreeNode &&
          (ctxNode.nodeType === 'collection' ||
            ctxNode.nodeType === 'document' ||
            ctxNode.nodeType === 'sous-section' ||
            ctxNode.nodeType === 'section');
        const canDeleteCtx = canRenameOrDup && !isSharedPrimaryStep;
        const canCopyCtx = !isPhaseFolder && !isRootTreeNode;
        const clipboardNode = clipboardNodeId
          ? findNodeById([visibleWorkflowTree], clipboardNodeId)
          : null;
        const ctxNotesCount = ctxNode.reviewNotes?.length || 0;

        return (
          <div
            ref={contextMenuRef}
            role="menu"
            aria-label={`Actions pour ${ctxNode.label}`}
            style={{
              left: `${contextMenu.x}px`,
              top: `${contextMenu.y}px`,
              maxHeight:
                typeof window !== 'undefined'
                  ? `${Math.max(200, Math.min(520, window.innerHeight - contextMenu.y - 12))}px`
                  : '72vh',
              backgroundColor: activeTheme.panelElevatedBg,
              borderColor: activeTheme.panelBorder,
              color: activeTheme.panelText,
            }}
            className="wf-context-menu wf-context-scroll fixed z-[95] w-[272px] overflow-y-auto rounded-xl border p-1.5 text-xs shadow-2xl"
          >
            <div
              className="border-b px-2.5 py-2"
              style={{ borderColor: activeTheme.panelBorder }}
            >
              <div className="truncate font-semibold">{ctxNode.label}</div>
              <div
                className="mt-0.5 flex items-center gap-1.5 text-[10px]"
                style={{ color: activeTheme.panelMutedText }}
              >
                <span className="uppercase">{ctxNode.nodeType}</span>
                <span>·</span>
                <span
                  className={
                    inAuthorizedPhase || isSharedPrimaryStep
                      ? 'text-emerald-400'
                      : 'text-amber-400'
                  }
                >
                  {inAuthorizedPhase
                    ? 'Phase autorisée'
                    : isSharedPrimaryStep
                    ? 'Étape partagée'
                    : 'Lecture / Hors phase'}
                </span>
              </div>
            </div>

            <div className="py-1 space-y-0.5">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setGuestStepInitialViewMode(undefined);
                  setSelectedNodeId(ctxNode.id);
                  if (ctxNode.children?.length) {
                    setExpandedIds((prev) => {
                      const next = new Set(prev);
                      next.add(ctxNode.id);
                      return next;
                    });
                  }
                  setContextMenu(null);
                }}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left hover:bg-[var(--wf-tree-hover)] cursor-pointer"
              >
                <Eye className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                <span>Ouvrir / Afficher à gauche</span>
              </button>

              {ctxNode.nodeType === 'document' &&
                room.allowEdit &&
                (inAuthorizedPhase || isSharedPrimaryStep) &&
                !ctxNode.locked && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      replaceDocTargetNodeRef.current = ctxNode;
                      setContextMenu(null);
                      replaceDocUploadInputRef.current?.click();
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                    <span>Importer un fichier dans cette pièce</span>
                  </button>
                )}

              {isStep &&
                room.allowEdit &&
                (inAuthorizedPhase || isSharedPrimaryStep) &&
                !ctxNode.locked && (
                  <div>
                    <button
                      type="button"
                      role="menuitem"
                      aria-expanded={showStepImportSubmenu}
                      onClick={() => {
                        setShowStepExportSubmenu(false);
                        setShowStepImportSubmenu((v) => !v);
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <FileUp className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                        <span>Importer étape mission</span>
                      </span>
                      <ChevronRight
                        className={`h-3.5 w-3.5 transition-transform ${
                          showStepImportSubmenu ? 'rotate-90' : ''
                        }`}
                        style={{ color: activeTheme.panelMutedText }}
                        aria-hidden="true"
                      />
                    </button>

                    {showStepImportSubmenu && (
                      <div
                        role="menu"
                        aria-label="Sous-menu format import étape de mission"
                        style={{
                          backgroundColor: activeTheme.panelBg,
                          borderColor: activeTheme.panelBorder,
                        }}
                        className="mx-1.5 my-1 space-y-0.5 rounded-lg border p-1"
                      >
                        <div
                          className="px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide"
                          style={{ color: activeTheme.panelMutedText }}
                        >
                          Standard
                        </div>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            stepDocTargetNodeRef.current = ctxNode;
                            stepImportOptionsRef.current = { designMode: 'without-design' };
                            setContextMenu(null);
                            stepDocUploadInputRef.current?.click();
                          }}
                          className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-[11px] hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                        >
                          <FileText className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                          <span>Word · Tables (.doc / .docx)</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            stepDocTargetNodeRef.current = ctxNode;
                            stepImportOptionsRef.current = { designMode: 'without-design' };
                            setContextMenu(null);
                            stepReportDocUploadInputRef.current?.click();
                          }}
                          className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-[11px] hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                        >
                          <BookOpen className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
                          <span>Word · Rapport (.doc / .docx)</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            stepDocTargetNodeRef.current = ctxNode;
                            stepImportOptionsRef.current = { designMode: 'without-design' };
                            setContextMenu(null);
                            stepExcelUploadInputRef.current?.click();
                          }}
                          className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-[11px] hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                        >
                          <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                          <span>Excel (.xlsx / .xls)</span>
                        </button>
                        <div
                          className="my-0.5 border-t"
                          style={{ borderColor: activeTheme.panelBorder }}
                        />
                        <div className="px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-amber-400">
                          Avec [Modélisation design]
                        </div>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            stepDocTargetNodeRef.current = ctxNode;
                            stepImportOptionsRef.current = { designMode: 'with-design' };
                            setContextMenu(null);
                            stepDocUploadInputRef.current?.click();
                          }}
                          className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-[11px] hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                        >
                          <FileText className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                          <span>Word · Tables + Design</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            stepDocTargetNodeRef.current = ctxNode;
                            stepImportOptionsRef.current = { designMode: 'with-design' };
                            setContextMenu(null);
                            stepReportDocUploadInputRef.current?.click();
                          }}
                          className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-[11px] hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                        >
                          <BookOpen className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
                          <span>Word · Rapport + Design</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            stepDocTargetNodeRef.current = ctxNode;
                            stepImportOptionsRef.current = { designMode: 'with-design' };
                            setContextMenu(null);
                            stepExcelUploadInputRef.current?.click();
                          }}
                          className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-[11px] hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                        >
                          <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                          <span>Excel + Design (.xlsx)</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

              {isStep && (
                <div>
                  <button
                    type="button"
                    role="menuitem"
                    aria-expanded={showStepExportSubmenu}
                    onClick={() => {
                      setShowStepImportSubmenu(false);
                      setShowStepExportSubmenu((v) => !v);
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <FileDown className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
                      <span>Exporter étape mission</span>
                    </span>
                    <ChevronRight
                      className={`h-3.5 w-3.5 transition-transform ${
                        showStepExportSubmenu ? 'rotate-90' : ''
                      }`}
                      style={{ color: activeTheme.panelMutedText }}
                      aria-hidden="true"
                    />
                  </button>

                  {showStepExportSubmenu && (
                    <div
                      role="menu"
                      aria-label="Sous-menu format export étape de mission"
                      style={{
                        backgroundColor: activeTheme.panelBg,
                        borderColor: activeTheme.panelBorder,
                      }}
                      className="mx-1.5 my-1 space-y-0.5 rounded-lg border p-1"
                    >
                      <div
                        className="px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide"
                        style={{ color: activeTheme.panelMutedText }}
                      >
                        Standard
                      </div>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setContextMenu(null);
                          handleExportGuestStepToDoc(ctxNode, 'without-design');
                        }}
                        className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-[11px] hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                      >
                        <FileText className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                        <span>Word · Tables (.doc)</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setContextMenu(null);
                          handleExportGuestStepToDocReport(ctxNode, 'without-design');
                        }}
                        className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-[11px] hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                      >
                        <BookOpen className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
                        <span>Word · Rapport (.doc)</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setContextMenu(null);
                          void handleExportGuestStepToExcel(ctxNode, 'without-design');
                        }}
                        className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-[11px] hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                      >
                        <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                        <span>Excel (.xlsx)</span>
                      </button>
                      <div
                        className="my-0.5 border-t"
                        style={{ borderColor: activeTheme.panelBorder }}
                      />
                      <div className="px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-amber-400">
                        Avec [Modélisation design]
                      </div>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setContextMenu(null);
                          handleExportGuestStepToDoc(ctxNode, 'with-design');
                        }}
                        className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-[11px] hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                      >
                        <FileText className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                        <span>Word · Tables + Design</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setContextMenu(null);
                          handleExportGuestStepToDocReport(ctxNode, 'with-design');
                        }}
                        className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-[11px] hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                      >
                        <BookOpen className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
                        <span>Word · Rapport + Design</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setContextMenu(null);
                          void handleExportGuestStepToExcel(ctxNode, 'with-design');
                        }}
                        className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-[11px] hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                      >
                        <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                        <span>Excel + Design (.xlsx)</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {canCreateInside && (
                <>
                  <div
                    className="my-1 border-t"
                    style={{ borderColor: activeTheme.panelBorder }}
                  />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setCreationTargetId(containerId);
                      setCreationMode('collection');
                      setNewCollectionLabel('');
                      setExpandedIds((prev) => new Set(prev).add(containerId));
                      setContextMenu(null);
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                  >
                    <FolderPlus className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
                    <span>Nouvelle collection ici</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setCreationTargetId(containerId);
                      setCreationMode('piece');
                      setNewPieceLabel('');
                      setExpandedIds((prev) => new Set(prev).add(containerId));
                      setContextMenu(null);
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                  >
                    <FilePlus2 className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                    <span>Ajouter une pièce / document</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setCreationTargetId(containerId);
                      setCreationMode('sous-section');
                      setNewSubSectionLabel('');
                      setExpandedIds((prev) => new Set(prev).add(containerId));
                      setContextMenu(null);
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                  >
                    <Folder className="h-3.5 w-3.5 text-indigo-400" aria-hidden="true" />
                    <span>Ajouter une sous-section</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      importTargetIdRef.current = containerId;
                      setContextMenu(null);
                      fileUploadInputRef.current?.click();
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                    <span>Importer fichier(s) ici</span>
                  </button>
                </>
              )}

              {canChangeStatus && (
                <>
                  <div
                    className="my-1 border-t"
                    style={{ borderColor: activeTheme.panelBorder }}
                  />
                  <div
                    className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide"
                    style={{ color: activeTheme.panelMutedText }}
                  >
                    Statut ({WORKFLOW_STATUS_LABELS[ctxNode.status || 'todo']})
                  </div>
                  <div className="grid grid-cols-2 gap-1 px-2 pb-1">
                    {(['todo', 'in-progress', 'in-review', 'validated'] as WorkflowNodeStatus[]).map(
                      (st) => {
                        const isCur = (ctxNode.status || 'todo') === st;
                        return (
                          <button
                            key={st}
                            type="button"
                            onClick={() => {
                              setContextMenu(null);
                              void handleSetGuestNodeStatus(ctxNode, st);
                            }}
                            style={
                              isCur
                                ? {
                                    backgroundColor: activeTheme.primaryBtnBg,
                                    color: activeTheme.primaryBtnText,
                                  }
                                : {
                                    backgroundColor: activeTheme.panelBg,
                                    color: activeTheme.panelText,
                                  }
                            }
                            className="rounded px-2 py-1 text-left text-[10px] font-semibold hover:opacity-85 cursor-pointer"
                          >
                            {WORKFLOW_STATUS_LABELS[st]}
                          </button>
                        );
                      }
                    )}
                  </div>
                </>
              )}

              <div
                className="my-1 border-t"
                style={{ borderColor: activeTheme.panelBorder }}
              />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setNotesInspectorNodeId(ctxNode.id);
                  setNewReviewNoteDraft('');
                  setContextMenu(null);
                }}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left hover:bg-[var(--wf-tree-hover)] cursor-pointer"
              >
                <MessageSquareWarning className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                <span>
                  Notes de revue{ctxNotesCount > 0 ? ` (${ctxNotesCount})` : ''}
                </span>
              </button>

              {canRenameOrDup && (
                <>
                  <div
                    className="my-1 border-t"
                    style={{ borderColor: activeTheme.panelBorder }}
                  />
                  <div
                    className="px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide"
                    style={{ color: activeTheme.panelMutedText }}
                  >
                    Position &amp; Hiérarchie
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setContextMenu(null);
                      void handleMoveGuestNodeDirection(ctxNode, 'up');
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                  >
                    <ArrowUp
                      className="h-3.5 w-3.5"
                      style={{ color: activeTheme.panelMutedText }}
                      aria-hidden="true"
                    />
                    <span>Monter</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setContextMenu(null);
                      void handleMoveGuestNodeDirection(ctxNode, 'down');
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                  >
                    <ArrowDown
                      className="h-3.5 w-3.5"
                      style={{ color: activeTheme.panelMutedText }}
                      aria-hidden="true"
                    />
                    <span>Descendre</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setContextMenu(null);
                      void handleMoveGuestNodeDirection(ctxNode, 'left');
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                  >
                    <ArrowLeft
                      className="h-3.5 w-3.5"
                      style={{ color: activeTheme.panelMutedText }}
                      aria-hidden="true"
                    />
                    <span>Mouvement gauche</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setContextMenu(null);
                      void handleMoveGuestNodeDirection(ctxNode, 'right');
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                  >
                    <ArrowRight
                      className="h-3.5 w-3.5"
                      style={{ color: activeTheme.panelMutedText }}
                      aria-hidden="true"
                    />
                    <span>Mouvement droit</span>
                  </button>
                </>
              )}

              <div
                className="my-1 border-t"
                style={{ borderColor: activeTheme.panelBorder }}
              />
              {canCopyCtx && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setClipboardNodeId(ctxNode.id);
                    setContextMenu(null);
                    showToast(`Copié : « ${ctxNode.label} »`);
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                >
                  <Copy
                    className="h-3.5 w-3.5"
                    style={{ color: activeTheme.panelMutedText }}
                    aria-hidden="true"
                  />
                  <span>Copier</span>
                </button>
              )}

              {canCreateInside && clipboardNode && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setContextMenu(null);
                    void handlePasteGuestNode(containerId);
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                >
                  <Clipboard className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  <span className="truncate">Coller ici ({clipboardNode.label})</span>
                </button>
              )}

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  handleDownloadGuestNode(ctxNode);
                  setContextMenu(null);
                }}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left hover:bg-[var(--wf-tree-hover)] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                <span>Télécharger (.md)</span>
              </button>

              {canRenameOrDup && (
                <>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setContextMenu(null);
                      void handleDuplicateGuestNode(ctxNode);
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                  >
                    <CopyPlus
                      className="h-3.5 w-3.5"
                      style={{ color: activeTheme.panelMutedText }}
                      aria-hidden="true"
                    />
                    <span>Dupliquer</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setRenamingNodeId(ctxNode.id);
                      setRenameDraft(ctxNode.label);
                      setContextMenu(null);
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                    <span>Renommer</span>
                  </button>
                </>
              )}

              {canDeleteCtx && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setConfirmDeleteNodeId(ctxNode.id);
                    setContextMenu(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-red-400 hover:bg-red-500/15 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5 text-red-400" aria-hidden="true" />
                  <span>Supprimer</span>
                </button>
              )}
            </div>
          </div>
        );
      })()}

      {(room.shareType === 'suivi-recos' || room.shareType === 'audit-plan') && (
        <div
          className="flex min-h-0 flex-1 flex-col"
          style={{
            backgroundColor: activeTheme.appBg,
            color: activeTheme.textPrimary,
          }}
        >
          <div
            className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3 text-xs"
            style={{
              backgroundColor: activeTheme.surfaceBg,
              borderColor: activeTheme.surfaceBorder,
            }}
          >
            <div className="flex items-center gap-2">
              <ClipboardCheck
                className="h-4 w-4"
                style={{ color: activeTheme.primaryBtnBg }}
                aria-hidden="true"
              />
              <span className="font-semibold">
                Registre collaboratif Suivi des Recommandations ({mergedRecoRows.length} recos)
              </span>
              <span style={{ color: activeTheme.textSecondary }}>
                · Double-clic ou clic droit / ⋮ sur une ligne pour mettre à jour les tables du propriétaire
              </span>
            </div>
            <input
              type="text"
              value={recoSearch}
              onChange={(e) => setRecoSearch(e.target.value)}
              placeholder="Filtrer réf, direction, responsable..."
              style={{
                backgroundColor: activeTheme.surfaceMutedBg,
                borderColor: activeTheme.surfaceBorder,
                color: activeTheme.textPrimary,
              }}
              className="w-64 rounded-md border px-3 py-1.5 text-xs focus:outline-none"
            />
          </div>

          <div
            onScroll={() => recoContextMenu && setRecoContextMenu(null)}
            className="flex-1 overflow-auto p-4 lg:p-5"
            style={{ backgroundColor: activeTheme.appBg }}
          >
            <div className="overflow-x-auto rounded-lg border border-slate-300/90 bg-white shadow-[0_6px_18px_-3px_rgba(15,23,42,0.22),0_3px_8px_-2px_rgba(15,23,42,0.14)]">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="wf-table-head-row divide-x text-[12px] font-semibold">
                    <th className="px-3.5 py-2.5 whitespace-nowrap">N° / Réf</th>
                    <th className="px-3.5 py-2.5 whitespace-nowrap">Mission &amp; Direction</th>
                    <th className="px-3.5 py-2.5">Recommandation</th>
                    <th className="px-3.5 py-2.5 whitespace-nowrap">Risque</th>
                    <th className="px-3.5 py-2.5 whitespace-nowrap">Statut (Sync)</th>
                    <th className="px-3.5 py-2.5 whitespace-nowrap">Délai</th>
                    <th className="px-3.5 py-2.5 whitespace-nowrap">Report délai</th>
                    <th className="px-3.5 py-2.5">Plan d&apos;action</th>
                    <th className="px-3.5 py-2.5">Commentaire audité / opérationnel</th>
                    <th className="px-3.5 py-2.5 whitespace-nowrap">Responsable</th>
                    <th className="w-8 px-1.5 py-2.5 text-right font-normal text-white/80">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {mergedRecoRows.map((row) => {
                    const openRecoRowMenu = (
                      clientX: number,
                      clientY: number,
                      field?: keyof RecoSourceMetadata
                    ) => {
                      const menuWidth = 248;
                      const menuHeight = 320;
                      const maxX =
                        typeof window !== 'undefined'
                          ? window.innerWidth - menuWidth - 12
                          : clientX;
                      const maxY =
                        typeof window !== 'undefined'
                          ? window.innerHeight - menuHeight - 12
                          : clientY;
                      setRecoContextMenu({
                        x: Math.max(12, Math.min(clientX, maxX)),
                        y: Math.max(12, Math.min(clientY, maxY)),
                        row,
                        field,
                      });
                    };

                    const renderEditableCell = (
                      field: keyof RecoSourceMetadata,
                      value: string,
                      placeholder = '—'
                    ) => {
                      const isEditing =
                        editingRecoCell?.nodeId === row.nodeId &&
                        editingRecoCell?.field === field;
                      if (isEditing) {
                        return (
                          <div className="flex flex-col gap-1">
                            <textarea
                              rows={2}
                              autoFocus
                              value={editingRecoCell.draft}
                              onChange={(e) =>
                                setEditingRecoCell({
                                  ...editingRecoCell,
                                  draft: e.target.value,
                                })
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                  e.preventDefault();
                                  const val = editingRecoCell.draft;
                                  setEditingRecoCell(null);
                                  void handleGuestRecoPatch(
                                    row,
                                    { [field]: val },
                                    undefined,
                                    `${row.record.refRecos} · ${String(field)} modifié`
                                  );
                                } else if (e.key === 'Escape') {
                                  setEditingRecoCell(null);
                                }
                              }}
                              className="w-full min-w-[160px] rounded border border-blue-600 bg-white px-2 py-1 text-xs text-slate-900 focus:outline-none"
                            />
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  const val = editingRecoCell.draft;
                                  setEditingRecoCell(null);
                                  void handleGuestRecoPatch(
                                    row,
                                    { [field]: val },
                                    undefined,
                                    `${row.record.refRecos} · ${String(field)} modifié`
                                  );
                                }}
                                className="rounded bg-blue-700 px-2 py-0.5 text-[10px] font-semibold text-white cursor-pointer"
                              >
                                Enregistrer
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingRecoCell(null)}
                                className="rounded border border-slate-300 px-2 py-0.5 text-[10px] text-slate-600 cursor-pointer"
                              >
                                Annuler
                              </button>
                            </div>
                          </div>
                        );
                      }
                      return (
                        <div
                          onContextMenu={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            openRecoRowMenu(e.clientX, e.clientY, field);
                          }}
                          onDoubleClick={() => {
                            if (!room.allowEdit) return;
                            setEditingRecoCell({
                              nodeId: row.nodeId,
                              field,
                              draft: value || '',
                            });
                          }}
                          title={
                            room.allowEdit
                              ? 'Double-clic pour modifier · Clic droit pour menu contextuel'
                              : 'Clic droit pour copier'
                          }
                          className={`min-h-[24px] rounded px-1.5 py-0.5 transition-colors ${
                            room.allowEdit
                              ? 'cursor-text hover:bg-[#EAF4FF] hover:ring-1 hover:ring-inset hover:ring-sky-500'
                              : ''
                          }`}
                        >
                          {value || placeholder}
                        </div>
                      );
                    };

                    const isRecoContextActive =
                      recoContextMenu?.row.nodeId === row.nodeId;

                    return (
                      <tr
                        key={row.nodeId}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          openRecoRowMenu(e.clientX, e.clientY);
                        }}
                        className={`group divide-x divide-slate-200 align-top ${
                          isRecoContextActive
                            ? 'bg-[#EAF4FF] ring-1 ring-inset ring-sky-500'
                            : 'bg-white hover:bg-sky-50/40'
                        }`}
                      >
                        <td className="px-3 py-2 font-mono whitespace-nowrap">
                          <div className="font-semibold text-slate-900">
                            #{row.record.no} · {row.record.refRecos}
                          </div>
                          <div className="text-[10px] text-slate-500">{row.exerciceLabel}</div>
                        </td>
                        <td className="px-3 py-2">
                          <div className="font-medium text-slate-800">{row.missionLabel}</div>
                          <div className="text-[11px] text-slate-500">{row.record.direction}</div>
                        </td>
                        <td className="max-w-xs px-3 py-2 text-slate-800">
                          {row.record.intituleRecos}
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                              row.record.evaluationRisque.toLowerCase() === 'critique'
                                ? 'bg-red-100 text-red-800'
                                : row.record.evaluationRisque.toLowerCase() === 'majeur'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {row.record.evaluationRisque}
                          </span>
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          <select
                            disabled={!room.allowEdit}
                            value={row.record.statut}
                            onChange={(e) => {
                              const nextStatutLabel = e.target.value as
                                | 'Réalisé'
                                | 'En attente'
                                | 'Reporté'
                                | 'Non réalisé';
                              const mapped = STATUT_OPTIONS.find(
                                (s) => s.label === nextStatutLabel
                              );
                              void handleGuestRecoPatch(
                                row,
                                { statut: nextStatutLabel },
                                mapped?.status,
                                `${row.record.refRecos} → Statut « ${nextStatutLabel} »`
                              );
                            }}
                            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-900 disabled:bg-slate-100"
                          >
                            {STATUT_OPTIONS.map((opt) => (
                              <option key={opt.label} value={opt.label}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-3 py-2 font-mono whitespace-nowrap">
                          {renderEditableCell('delai', row.record.delai)}
                        </td>
                        <td className="px-3 py-2 font-mono whitespace-nowrap">
                          {renderEditableCell('reportDelai', row.record.reportDelai, 'Aucun')}
                        </td>
                        <td className="max-w-xs px-3 py-2">
                          {renderEditableCell('planAction', row.record.planAction)}
                        </td>
                        <td className="max-w-xs px-3 py-2">
                          {renderEditableCell(
                            'commentaireAudite',
                            row.record.commentaireAudite,
                            'Double-clic pour commenter...'
                          )}
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap text-slate-700">
                          <div>{row.record.responsable}</div>
                          {row.lastEditedBy && (
                            <div className="text-[10px] text-emerald-700">
                              Màj : {row.lastEditedBy}
                            </div>
                          )}
                        </td>
                        <td className="px-1.5 py-2 text-right">
                          <button
                            type="button"
                            title="Menu contextuel de la recommandation"
                            onClick={(e) => {
                              e.stopPropagation();
                              const rect = e.currentTarget.getBoundingClientRect();
                              openRecoRowMenu(rect.right - 220, rect.bottom + 4);
                            }}
                            className="rounded p-1 text-slate-400 opacity-75 hover:bg-slate-200 hover:text-slate-800 group-hover:opacity-100 cursor-pointer"
                          >
                            <MoreVertical className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Menu contextuel sur les lignes du tableau partagé Suivi des Recommandations */}
      {recoContextMenu && (
        <div
          ref={recoContextMenuRef}
          role="menu"
          aria-label={`Menu contextuel ${recoContextMenu.row.record.refRecos}`}
          style={{
            left: `${recoContextMenu.x}px`,
            top: `${recoContextMenu.y}px`,
            maxHeight:
              typeof window !== 'undefined'
                ? `${Math.max(200, Math.min(480, window.innerHeight - recoContextMenu.y - 12))}px`
                : '72vh',
            backgroundColor: activeTheme.panelElevatedBg,
            borderColor: activeTheme.panelBorder,
            color: activeTheme.panelText,
          }}
          className="wf-context-menu wf-context-scroll fixed z-[95] w-60 overflow-y-auto rounded-xl border p-1.5 text-xs shadow-2xl"
        >
          <div
            className="border-b px-2.5 py-1.5"
            style={{ borderColor: activeTheme.panelBorder }}
          >
            <div className="truncate font-semibold">
              #{recoContextMenu.row.record.no} · {recoContextMenu.row.record.refRecos}
            </div>
            <div
              className="truncate text-[10px]"
              style={{ color: activeTheme.panelMutedText }}
            >
              {recoContextMenu.row.record.direction}
            </div>
          </div>

          <div className="py-1 space-y-0.5">
            {room.allowEdit && (
              <>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    const targetRow = recoContextMenu.row;
                    setEditingRecoCell({
                      nodeId: targetRow.nodeId,
                      field: 'planAction',
                      draft: targetRow.record.planAction || '',
                    });
                    setRecoContextMenu(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                  <span>Modifier le plan d&apos;action</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    const targetRow = recoContextMenu.row;
                    setEditingRecoCell({
                      nodeId: targetRow.nodeId,
                      field: 'commentaireAudite',
                      draft: targetRow.record.commentaireAudite || '',
                    });
                    setRecoContextMenu(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                  <span>Modifier commentaire audité</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    const targetRow = recoContextMenu.row;
                    setEditingRecoCell({
                      nodeId: targetRow.nodeId,
                      field: 'delai',
                      draft: targetRow.record.delai || '',
                    });
                    setRecoContextMenu(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  <span>Modifier le délai</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    const targetRow = recoContextMenu.row;
                    setEditingRecoCell({
                      nodeId: targetRow.nodeId,
                      field: 'reportDelai',
                      draft: targetRow.record.reportDelai || '',
                    });
                    setRecoContextMenu(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left hover:bg-[var(--wf-tree-hover)] cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
                  <span>Modifier le report de délai</span>
                </button>

                <div
                  className="my-1 border-t"
                  style={{ borderColor: activeTheme.panelBorder }}
                />
                <div
                  className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide"
                  style={{ color: activeTheme.panelMutedText }}
                >
                  Statut ({recoContextMenu.row.record.statut})
                </div>
                <div className="grid grid-cols-2 gap-1 px-2 pb-1">
                  {STATUT_OPTIONS.map((opt) => {
                    const isCur = recoContextMenu.row.record.statut === opt.label;
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => {
                          const targetRow = recoContextMenu.row;
                          setRecoContextMenu(null);
                          void handleGuestRecoPatch(
                            targetRow,
                            { statut: opt.label },
                            opt.status,
                            `${targetRow.record.refRecos} → Statut « ${opt.label} »`
                          );
                        }}
                        style={
                          isCur
                            ? {
                                backgroundColor: activeTheme.primaryBtnBg,
                                color: activeTheme.primaryBtnText,
                              }
                            : {
                                backgroundColor: activeTheme.panelBg,
                                color: activeTheme.panelText,
                              }
                        }
                        className="rounded px-2 py-1 text-left text-[10px] font-semibold hover:opacity-85 cursor-pointer"
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            <div
              className="my-1 border-t"
              style={{ borderColor: activeTheme.panelBorder }}
            />
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                const r = recoContextMenu.row.record;
                const txt = `${r.refRecos} | ${r.direction} | ${r.intituleRecos} | Statut: ${r.statut}`;
                void navigator.clipboard?.writeText(txt).catch(() => undefined);
                setRecoContextMenu(null);
                showToast(`Référence ${r.refRecos} copiée`);
              }}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left hover:bg-[var(--wf-tree-hover)] cursor-pointer"
            >
              <Copy
                className="h-3.5 w-3.5"
                style={{ color: activeTheme.panelMutedText }}
                aria-hidden="true"
              />
              <span>Copier la recommandation</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
