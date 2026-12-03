import React, { useMemo, useState } from 'react';
import {
  ArrowDownToLine,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderTree,
  KeyRound,
  Layers,
  LogOut,
  Menu,
  Monitor,
  Moon,
  Paperclip,
  Play,
  Plus,
  Search,
  Send,
  Shield,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { SAMPLE_AUDIT_TEMPLATES } from '../data/dossierStructure';
import {
  normalizeWorkflowBaseTables,
  ParsedBaseTable,
} from '../data/missionStepsFormatData';
import {
  AuditChatMessage,
  ChatContextItemKind,
  ChatIntegratedItem,
} from '../types/dossier';
import {
  ClientSessionConfig,
  WorkflowTreeNode,
  WorkflowViewMode,
} from '../types/workflow';
import {
  getStepDocumentFromSqlite,
  getStepTablesFromSqlite,
  loadEAuditSqliteDb,
} from '../utils/eAuditSqliteStore';
import { exportMissionStepReportToDoc } from '../utils/missionStepDocReportExporter';
import {
  buildDefaultMissionStepReportDocument,
  syncDocumentWithTables,
} from '../utils/missionStepDocumentModel';
import {
  collectDocumentsInNode,
  findNodeById,
} from '../utils/workflowTreeOps';
import {
  ChatLateralDocViewer,
  resolveNavigableDocumentsForItems,
} from './ChatLateralDocViewer';

export interface EauditMissionHistoryEntry {
  id: string;
  title: string;
  createdAt: string;
  mode: 'standard-n8n' | 'multi-workflow';
  messages: AuditChatMessage[];
}

interface EauditChatWorkspaceProps {
  messages: AuditChatMessage[];
  onAppendTemplate: (templateId: string) => void;
  onLoadDemoConversation: () => void;
  onSendChatPrompt: (
    promptText: string,
    attachedItems: ChatIntegratedItem[]
  ) => void;
  onNewMission: () => void;
  onSelectHistoryMission?: (messages: AuditChatMessage[]) => void;
  chatContainerRef: React.RefObject<HTMLDivElement | null>;
  attachedItems: ChatIntegratedItem[];
  onRemoveAttachedItem: (itemId: string) => void;
  onReattachNode: (node: WorkflowTreeNode, kind: ChatContextItemKind) => void;
  workflowTrees: WorkflowTreeNode[];
  wordBodies: Record<string, string>;
  sqliteRefreshNonce: number;
  onSqliteSynced?: (
    detail: string,
    node?: WorkflowTreeNode,
    nextTables?: ParsedBaseTable[]
  ) => void;
  onShareStep?: (node: WorkflowTreeNode, tables: ParsedBaseTable[]) => void;
  session: ClientSessionConfig;
  totalTablesCount: number;
  workflowViewMode: WorkflowViewMode;
  onOpenWorkflows: (openApi?: boolean) => void;
  onOpenDomClassifier: () => void;
}

const EauditEmblem: React.FC<{ size?: 'sm' | 'lg' }> = ({ size = 'sm' }) => {
  const boxClass =
    size === 'lg'
      ? 'h-16 w-16 rounded-2xl shadow-[0_10px_28px_-6px_rgba(220,38,38,0.28)] ring-1 ring-amber-400/60'
      : 'h-7 w-7 rounded-lg shadow-xs ring-1 ring-amber-400/60';
  return (
    <img
      src="/assets/aistudio/logo_e4805bde.png"
      alt="Logo E-audit Workflow"
      className={`${boxClass} shrink-0 object-cover`}
    />
  );
};

function renderAttachmentIcon(item: ChatIntegratedItem, className = 'h-4 w-4 shrink-0') {
  if (item.kind === 'collection') {
    return <Layers className={`${className} text-violet-600`} aria-hidden="true" />;
  }
  if (item.kind === 'dossier') {
    return <Folder className={`${className} text-amber-600`} aria-hidden="true" />;
  }
  if (item.sourceDocFormat === 'xlsx') {
    return <FileSpreadsheet className={`${className} text-emerald-600`} aria-hidden="true" />;
  }
  return <FileText className={`${className} text-[#7A1C1C]`} aria-hidden="true" />;
}

function formatAttachmentMeta(item: ChatIntegratedItem): string {
  if (item.kind === 'collection') {
    return `Collection · ${item.docCount} doc`;
  }
  if (item.kind === 'dossier') {
    return `Dossier · ${item.docCount} doc`;
  }
  const fmt = (item.sourceDocFormat || 'docx').toUpperCase();
  return item.sizeLabel ? `${fmt} · ${item.sizeLabel}` : fmt;
}

export const EauditChatWorkspace: React.FC<EauditChatWorkspaceProps> = ({
  messages,
  onAppendTemplate,
  onLoadDemoConversation,
  onSendChatPrompt,
  onNewMission,
  onSelectHistoryMission,
  chatContainerRef,
  attachedItems,
  onRemoveAttachedItem,
  onReattachNode,
  workflowTrees,
  wordBodies,
  sqliteRefreshNonce,
  onSqliteSynced,
  onShareStep,
  session,
  totalTablesCount,
  workflowViewMode,
  onOpenWorkflows,
  onOpenDomClassifier,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [engineMode, setEngineMode] = useState<'standard-n8n' | 'multi-workflow'>(
    'standard-n8n'
  );
  const [historyQuery, setHistoryQuery] = useState('');
  const [savedMissions, setSavedMissions] = useState<EauditMissionHistoryEntry[]>([]);
  const [activeHistoryId, setActiveHistoryId] = useState<string | null>(null);
  const [promptInput, setPromptInput] = useState('');
  const [showStartMenu, setShowStartMenu] = useState(false);

  const [lateralViewer, setLateralViewer] = useState<{
    items: ChatIntegratedItem[];
    activeItemId: string;
    activeDocNodeId: string;
  } | null>(null);
  const [isLateralFullscreen, setIsLateralFullscreen] = useState(false);

  const filteredHistory = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    if (!q) return savedMissions;
    return savedMissions.filter((m) => m.title.toLowerCase().includes(q));
  }, [savedMissions, historyQuery]);

  const archiveCurrentMissionIfNeeded = () => {
    if (messages.length === 0) return;
    const firstUser = messages.find((m) => m.role === 'user');
    const rawTitle = firstUser?.content || messages[0]?.author || 'Mission E-audit';
    const title = rawTitle.length > 48 ? `${rawTitle.slice(0, 48)}…` : rawTitle;
    const timestamp = new Date().toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    });

    setSavedMissions((prev) => {
      if (activeHistoryId && prev.some((item) => item.id === activeHistoryId)) {
        return prev.map((item) =>
          item.id === activeHistoryId
            ? { ...item, title, messages: [...messages], mode: engineMode }
            : item
        );
      }
      const nextEntry: EauditMissionHistoryEntry = {
        id: `mission-${Date.now()}`,
        title,
        createdAt: timestamp,
        mode: engineMode,
        messages: [...messages],
      };
      return [nextEntry, ...prev];
    });
  };

  const handleStartNewMission = () => {
    archiveCurrentMissionIfNeeded();
    setActiveHistoryId(null);
    setShowStartMenu(false);
    setLateralViewer(null);
    setIsLateralFullscreen(false);
    onNewMission();
  };

  const handleSelectMissionFromHistory = (entry: EauditMissionHistoryEntry) => {
    setActiveHistoryId(entry.id);
    setEngineMode(entry.mode);
    setLateralViewer(null);
    setIsLateralFullscreen(false);
    onSelectHistoryMission?.(entry.messages);
  };

  const submitCurrentPrompt = () => {
    const trimmed = promptInput.trim();
    if (!trimmed && attachedItems.length === 0) return;
    setShowStartMenu(false);
    const defaultPrompt =
      attachedItems.length === 1
        ? `Analyser et exploiter « ${attachedItems[0].label} »`
        : `Analyser et synthétiser les ${attachedItems.length} éléments intégrés`;
    onSendChatPrompt(trimmed || defaultPrompt, attachedItems);
    setPromptInput('');
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitCurrentPrompt();
  };

  const openItemInLateralViewer = (
    itemsScope: ChatIntegratedItem[],
    clickedItem: ChatIntegratedItem
  ) => {
    const resolved = resolveNavigableDocumentsForItems(
      itemsScope,
      clickedItem.id,
      workflowTrees
    );
    const matchingForClicked =
      clickedItem.kind === 'document'
        ? resolved.find((d) => d.node.id === clickedItem.nodeId) ?? resolved[0]
        : resolved[0];

    setLateralViewer({
      items: itemsScope,
      activeItemId: clickedItem.id,
      activeDocNodeId: matchingForClicked?.node.id ?? clickedItem.nodeId,
    });
  };

  const handleReattachFromCard = (item: ChatIntegratedItem) => {
    const liveNode = findNodeById(workflowTrees, item.nodeId);
    if (liveNode) {
      onReattachNode(liveNode, item.kind);
    }
  };

  const handleDownloadFromCard = (item: ChatIntegratedItem) => {
    const liveNode = findNodeById(workflowTrees, item.nodeId);
    if (!liveNode) return;

    const firstDoc =
      liveNode.nodeType === 'document'
        ? liveNode
        : collectDocumentsInNode(liveNode)[0];

    if (firstDoc && item.kind === 'document') {
      const db = loadEAuditSqliteDb(session);
      const loaded = getStepTablesFromSqlite(db, firstDoc, session.client);
      const tables = normalizeWorkflowBaseTables(loaded.tables);
      const savedDoc = getStepDocumentFromSqlite(db, firstDoc);
      const docData = savedDoc
        ? syncDocumentWithTables(savedDoc, tables)
        : buildDefaultMissionStepReportDocument(
            firstDoc,
            tables,
            session.client,
            wordBodies[firstDoc.id]
          );
      exportMissionStepReportToDoc({
        node: firstDoc,
        tables,
        document: docData,
        session,
        designMode: 'auto',
      });
      return;
    }

    const docs = collectDocumentsInNode(liveNode);
    const payload = {
      exportedAt: new Date().toISOString(),
      kind: item.kind,
      label: liveNode.label,
      documentsCount: docs.length,
      documents: docs.map((d) => ({ id: d.id, label: d.label, format: d.sourceDocFormat || 'docx' })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${liveNode.label.replace(/[^a-zA-Z0-9_-]+/g, '_')}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const viewModeLabel =
    workflowViewMode === 'fullscreen'
      ? 'Full screen'
      : workflowViewMode === 'transposable'
      ? 'Transposable 80%'
      : 'Standard';

  const isSplitOpen = lateralViewer !== null && !isLateralFullscreen;

  return (
    <section
      id="mission-workspace"
      aria-label="Interface E-audit et chat documentaire"
      className="flex h-[calc(100vh-57px)] w-full overflow-hidden bg-white text-slate-900"
    >
      {/* Barre latérale gauche E-audit (historique & nouvelle mission) */}
      {sidebarOpen && (
        <aside
          aria-label="Barre latérale E-audit"
          className="flex w-[256px] shrink-0 flex-col border-r border-slate-200/80 bg-[#FAF8F7]"
        >
          {/* En-tête logo E-audit */}
          <div className="flex items-center justify-between gap-2 px-4 pt-3.5 pb-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <EauditEmblem size="sm" />
              <div className="min-w-0 leading-tight">
                <div className="font-display truncate text-[14px] font-bold text-slate-900">
                  E-audit Workflow
                </div>
                <div className="truncate text-[9px] font-semibold tracking-wider text-slate-500 uppercase">
                  Audit &amp; Contrôle
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              title="Masquer la barre latérale"
              aria-label="Masquer la barre latérale E-audit"
              className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900 cursor-pointer"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Bouton + Nouvelle mission */}
          <div className="px-3 pb-2.5">
            <button
              type="button"
              onClick={handleStartNewMission}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#7A1C1C] px-3.5 py-2.5 text-[13px] font-semibold text-white shadow-xs transition-colors hover:bg-[#641515] cursor-pointer"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Nouvelle mission</span>
            </button>
          </div>

          {/* Sélecteur segmenté Standard n8n | Multi-Workflow */}
          <div className="px-3 pb-2.5">
            <div
              role="tablist"
              aria-label="Mode d'exécution E-audit"
              className="grid grid-cols-2 rounded-lg bg-slate-200/80 p-0.5 text-[11px]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={engineMode === 'standard-n8n'}
                onClick={() => setEngineMode('standard-n8n')}
                className={`rounded-md px-2 py-1.5 font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  engineMode === 'standard-n8n'
                    ? 'bg-white text-slate-900 shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Standard n8n
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={engineMode === 'multi-workflow'}
                onClick={() => setEngineMode('multi-workflow')}
                className={`rounded-md px-2 py-1.5 font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  engineMode === 'multi-workflow'
                    ? 'bg-white text-slate-900 shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Multi-Workflow
              </button>
            </div>
          </div>

          {/* Champ de recherche historique */}
          <div className="px-3 pb-3">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={historyQuery}
                onChange={(e) => setHistoryQuery(e.target.value)}
                placeholder="Rechercher..."
                aria-label="Rechercher dans l'historique des missions"
                className="w-full rounded-lg border border-slate-200/90 bg-white py-1.5 pr-2.5 pl-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#7A1C1C]/40 focus:outline-none"
              />
            </div>
          </div>

          {/* Historique des missions */}
          <div className="flex-1 overflow-y-auto px-3 py-1">
            <div className="mb-2 px-1 text-[10px] font-semibold tracking-wider text-slate-400 uppercase tabular-nums">
              Historique ({filteredHistory.length})
            </div>

            {filteredHistory.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">
                Aucune mission enregistrée
              </div>
            ) : (
              <div className="space-y-1">
                {filteredHistory.map((item) => {
                  const isActive = activeHistoryId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectMissionFromHistory(item)}
                      className={`w-full rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#EFE7E4] font-semibold text-[#5B211F]'
                          : 'text-slate-700 hover:bg-slate-200/60'
                      }`}
                    >
                      <div className="truncate">{item.title}</div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-slate-400 font-mono tabular-nums">
                        <span>{item.createdAt}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.messages.length} msg</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Pied utilisateur & Administration */}
          <div className="space-y-1.5 border-t border-slate-200/80 p-3">
            <div className="flex items-center justify-between gap-2 px-1 py-1">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EFE3E0] text-[#7A1C1C]">
                  <User className="h-3.5 w-3.5" aria-hidden="true" />
                </div>
                <div className="min-w-0 leading-tight">
                  <div className="truncate text-xs font-semibold text-slate-900">
                    {session.client || 'OHADA'}
                  </div>
                  <div className="truncate text-[11px] text-slate-500">
                    Administrateur · {session.userSignature}
                  </div>
                </div>
              </div>
              <span
                title={`Mode moteur : ${
                  engineMode === 'standard-n8n' ? 'Standard n8n' : 'Multi-Workflow'
                }`}
                className="rounded p-1 text-slate-400"
              >
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </div>

            <button
              type="button"
              onClick={() => onOpenWorkflows(false)}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#EFE7E4] px-3 py-2 text-xs font-medium text-[#5B211F] transition-colors hover:bg-[#E7DCD8] cursor-pointer"
            >
              <Shield className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Admin</span>
            </button>

            <button
              type="button"
              onClick={handleStartNewMission}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Se déconnecter</span>
            </button>
          </div>
        </aside>
      )}

      {/* Fenêtre principale du Chat E-audit (référence 80% pour View transposable) */}
      <div
        id="eaudit-chat-window"
        className="relative flex min-w-0 flex-1 flex-col bg-white overflow-hidden"
      >
        {lateralViewer && isLateralFullscreen ? (
          <ChatLateralDocViewer
            items={lateralViewer.items}
            activeItemId={lateralViewer.activeItemId}
            activeDocNodeId={lateralViewer.activeDocNodeId}
            onSelectDocNodeId={(docId, sourceItemId) =>
              setLateralViewer((prev) =>
                prev
                  ? {
                      ...prev,
                      activeDocNodeId: docId,
                      activeItemId: sourceItemId ?? prev.activeItemId,
                    }
                  : null
              )
            }
            workflowTrees={workflowTrees}
            wordBodies={wordBodies}
            session={session}
            sqliteRefreshNonce={sqliteRefreshNonce}
            isFullscreen
            onToggleFullscreen={() => setIsLateralFullscreen(false)}
            onReattachNode={onReattachNode}
            onSqliteSynced={onSqliteSynced}
            onShareStep={onShareStep}
            onClose={() => {
              setLateralViewer(null);
              setIsLateralFullscreen(false);
            }}
          />
        ) : (
          <div className="flex min-h-0 flex-1 flex-col lg:flex-row overflow-hidden">
            {/* Colonne gauche : Chat (plein largeur par défaut, ~42% quand panneau latéral ouvert) */}
            <div
              className={`flex min-h-0 flex-col bg-white ${
                isSplitOpen
                  ? 'h-[46%] lg:h-full lg:w-[42%] xl:w-[40%] shrink-0'
                  : 'flex-1 min-w-0'
              }`}
            >
              {/* Barre supérieure du chat E-audit */}
              <div className="flex h-13 shrink-0 items-center justify-between gap-3 border-b border-slate-200/90 bg-white px-4 lg:px-5">
                <div className="flex min-w-0 items-center gap-2.5">
                  {!sidebarOpen && (
                    <button
                      type="button"
                      onClick={() => setSidebarOpen(true)}
                      title="Afficher la barre latérale E-audit"
                      aria-label="Afficher la barre latérale E-audit"
                      className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
                    >
                      <Menu className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                  <EauditEmblem size="sm" />
                  <span className="font-display text-sm font-bold text-slate-900 whitespace-nowrap">
                    E-audit Workflow
                  </span>
                  {engineMode === 'multi-workflow' && (
                    <span className="rounded border border-[#7A1C1C]/20 bg-[#FAF1F0] px-1.5 py-0.5 text-[10px] font-semibold text-[#7A1C1C] whitespace-nowrap">
                      Multi-Workflow
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {!isSplitOpen && (
                    <span className="hidden text-xs text-slate-400 xl:inline">
                      Automatisez vos activités, d&apos;audit, risque et contrôle
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={onOpenDomClassifier}
                    title="Ouvrir l'indexation DOM des tables classées"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <FolderTree className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                    <span className="font-mono tabular-nums">DOM ({totalTablesCount})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenWorkflows(false)}
                    title={`Ouvrir les Workflows documentaires (Mode actif : ${viewModeLabel})`}
                    aria-label="Ouvrir les Workflows documentaires"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
                  >
                    <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenWorkflows(false)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Shield className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
                    <span>Admin</span>
                  </button>
                </div>
              </div>

              {/* Zone centrale des messages ou État d'accueil Bienvenue sur E-audit */}
              <div
                ref={chatContainerRef}
                className="flex-1 overflow-y-auto px-4 py-5 lg:px-6"
              >
                {messages.length === 0 ? (
                  <div className="flex h-full min-h-[220px] flex-col items-center justify-center px-4 text-center">
                    <EauditEmblem size="lg" />
                    <h1 className="mt-5 font-display text-xl font-bold tracking-tight text-slate-900">
                      Bienvenue sur E-audit Workflow
                    </h1>
                    <p className="mt-2 max-w-md text-[13px] leading-relaxed text-slate-500">
                      Utilisez le menu <strong className="font-semibold text-slate-700">Démarrer</strong>{' '}
                      ci-dessous ou intégrez un document, une collection documentaire ou un dossier depuis les Workflows.
                    </p>
                  </div>
                ) : (
                  <div className="mx-auto max-w-4xl space-y-4">
                    {messages.map((msg) => {
                      const isAssistant = msg.role === 'assistant';
                      const msgAttachments = msg.attachments ?? [];

                      return (
                        <article
                          key={msg.id}
                          data-role={msg.role}
                          data-message-id={msg.id}
                          className={`rounded-xl border p-4 ${
                            isAssistant
                              ? 'border-slate-200 bg-white shadow-xs'
                              : 'border-[#E6D6D3] bg-[#FAF6F5]'
                          }`}
                        >
                          <div className="flex items-center gap-2 text-xs text-slate-500">
                            <span className="font-semibold text-slate-900">{msg.author}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{msg.timestamp}</span>
                          </div>

                          {/* Cartes cliquables des documents / collections / dossiers joints (DOC 7 / DOC 8) */}
                          {msgAttachments.length > 0 && (
                            <div className="mt-2.5 space-y-2">
                              {msgAttachments.map((att) => {
                                const isActiveCard =
                                  lateralViewer?.activeItemId === att.id ||
                                  (att.kind === 'document' &&
                                    lateralViewer?.activeDocNodeId === att.nodeId);
                                return (
                                  <div
                                    key={att.id}
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => openItemInLateralViewer(msgAttachments, att)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        openItemInLateralViewer(msgAttachments, att);
                                      }
                                    }}
                                    title="Cliquer pour afficher ce document / ses tables sur le côté droit"
                                    className={`group flex items-center justify-between gap-3 rounded-xl border bg-white p-2.5 text-left transition-all cursor-pointer ${
                                      isActiveCard
                                        ? 'border-[#7A1C1C] ring-1 ring-[#7A1C1C] shadow-xs'
                                        : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/70'
                                    }`}
                                  >
                                    <div className="flex min-w-0 items-center gap-3">
                                      <div className="flex h-11 w-10 shrink-0 flex-col items-center justify-center rounded-lg border border-slate-200 bg-slate-50">
                                        {renderAttachmentIcon(att, 'h-4 w-4')}
                                        <span className="mt-0.5 font-mono text-[8px] font-semibold uppercase text-slate-400">
                                          {att.kind === 'collection'
                                            ? 'COL'
                                            : att.kind === 'dossier'
                                            ? 'DOS'
                                            : (att.sourceDocFormat || 'DOCX').toUpperCase()}
                                        </span>
                                      </div>

                                      <div className="min-w-0">
                                        <div className="truncate text-xs font-semibold text-slate-900">
                                          {att.label}
                                        </div>
                                        <div className="mt-0.5 text-[11px] text-slate-500">
                                          {formatAttachmentMeta(att)}
                                        </div>
                                      </div>
                                    </div>

                                    <div className="flex shrink-0 items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleReattachFromCard(att);
                                        }}
                                        title="Réintégrer dans la zone de saisie"
                                        aria-label={`Réintégrer ${att.label} dans la zone de saisie`}
                                        className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition-colors hover:border-[#7A1C1C]/40 hover:bg-[#FAF1F0] hover:text-[#7A1C1C] cursor-pointer"
                                      >
                                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleDownloadFromCard(att);
                                        }}
                                        title="Télécharger"
                                        aria-label={`Télécharger ${att.label}`}
                                        className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                                      >
                                        <ArrowDownToLine className="h-3.5 w-3.5" aria-hidden="true" />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          <p className="mt-2 text-sm leading-relaxed text-slate-700">{msg.content}</p>

                          {msg.table && (
                            <div className="mt-3 overflow-hidden rounded-lg border border-slate-300/90 bg-white shadow-[0_6px_18px_-3px_rgba(15,23,42,0.18),0_3px_8px_-2px_rgba(15,23,42,0.12)]">
                              <div className="overflow-x-auto">
                                <table className="w-full border-collapse text-left text-xs">
                                  <thead>
                                    <tr className="wf-table-head-row divide-x text-[12px] font-semibold">
                                      {msg.table.headers.map((header, i) => (
                                        <th key={i} className="px-3.5 py-2.5 whitespace-nowrap">
                                          {header}
                                        </th>
                                      ))}
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-200 bg-white text-slate-800">
                                    {msg.table.rows.map((row, rIdx) => (
                                      <tr key={rIdx} className="divide-x divide-slate-200 bg-white">
                                        {row.map((cell, cIdx) => (
                                          <td
                                            key={cIdx}
                                            className={`px-3.5 py-2.5 transition-colors hover:bg-[#EAF4FF] hover:ring-1 hover:ring-inset hover:ring-sky-500 ${
                                              cIdx === row.length - 1
                                                ? 'font-mono text-[11px] font-medium text-slate-900 tabular-nums whitespace-nowrap'
                                                : ''
                                            }`}
                                          >
                                            {cell}
                                          </td>
                                        ))}
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Zone de saisie inférieure du chat E-audit */}
              <div className="shrink-0 bg-white px-4 pt-2 pb-4 lg:px-6 lg:pb-5">
                <form
                  onSubmit={handleFormSubmit}
                  className="relative mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white px-4 pt-3 pb-2.5 shadow-[0_2px_14px_rgba(15,23,42,0.06)] focus-within:border-[#7A1C1C]/40 focus-within:ring-2 focus-within:ring-[#7A1C1C]/10"
                >
                  {/* Menu Démarrer dépliant */}
                  {showStartMenu && (
                    <div
                      role="menu"
                      aria-label="Menu Démarrer E-audit"
                      className="absolute bottom-full left-0 z-20 mb-2 w-80 rounded-xl border border-slate-200 bg-white p-2 shadow-xl"
                    >
                      <div className="mb-1.5 flex items-center justify-between border-b border-slate-100 px-2 pb-1.5">
                        <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                          Générateurs d&apos;étapes &amp; workflows
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowStartMenu(false)}
                          aria-label="Fermer Démarrer"
                          className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="space-y-1">
                        {SAMPLE_AUDIT_TEMPLATES.map((tpl) => (
                          <button
                            key={tpl.id}
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              onAppendTemplate(tpl.id);
                              setShowStartMenu(false);
                            }}
                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-[#FAF1F0] hover:text-[#7A1C1C] cursor-pointer"
                          >
                            <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#7A1C1C]" aria-hidden="true" />
                            <span className="truncate">{tpl.label}</span>
                          </button>
                        ))}
                        <div className="border-t border-slate-100 pt-1">
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              onLoadDemoConversation();
                              setShowStartMenu(false);
                            }}
                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 cursor-pointer"
                          >
                            <FileText className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                            <span>Charger session démo complète (3 étapes)</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Éléments intégrés avec icône cliquable dans la zone de saisie (DOC 9) */}
                  {attachedItems.length > 0 && (
                    <div
                      aria-label="Contexte intégré dans la zone de saisie"
                      className="mb-2.5 flex flex-wrap items-center gap-2"
                    >
                      {attachedItems.map((item) => {
                        const isOpenInSide =
                          lateralViewer?.activeItemId === item.id ||
                          (item.kind === 'document' &&
                            lateralViewer?.activeDocNodeId === item.nodeId);
                        return (
                          <div
                            key={item.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => openItemInLateralViewer(attachedItems, item)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                openItemInLateralViewer(attachedItems, item);
                              }
                            }}
                            title="Cliquer sur l'icône ou l'élément pour l'afficher sur le côté droit"
                            className={`inline-flex max-w-[270px] items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs transition-colors cursor-pointer ${
                              isOpenInSide
                                ? 'border-[#7A1C1C] bg-[#FAF1F0] text-[#5B211F] ring-1 ring-[#7A1C1C]/40'
                                : 'border-slate-200 bg-slate-100/80 text-slate-800 hover:border-slate-300 hover:bg-slate-100'
                            }`}
                          >
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-slate-200/80 bg-white">
                              {renderAttachmentIcon(item, 'h-3.5 w-3.5')}
                            </span>
                            <span className="min-w-0 truncate font-medium">{item.label}</span>
                            <span className="shrink-0 text-[10px] text-slate-500 whitespace-nowrap">
                              {item.kind === 'document'
                                ? (item.sourceDocFormat || 'DOCX').toUpperCase()
                                : `${item.docCount} doc`}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onRemoveAttachedItem(item.id);
                              }}
                              aria-label={`Retirer ${item.label}`}
                              className="shrink-0 rounded p-0.5 text-slate-400 hover:bg-slate-200/80 hover:text-slate-700 cursor-pointer"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <textarea
                    rows={2}
                    value={promptInput}
                    onChange={(e) => setPromptInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        submitCurrentPrompt();
                      }
                    }}
                    placeholder="Saisissez votre commande d'audit ou sélectionnez via Démarrer... (Entrée pour envoyer)"
                    aria-label="Zone de commande E-audit"
                    className="w-full resize-none border-0 bg-transparent text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none"
                  />

                  <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-expanded={showStartMenu}
                        onClick={() => setShowStartMenu((v) => !v)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          showStartMenu
                            ? 'border-[#7A1C1C]/40 bg-[#FAF1F0] text-[#7A1C1C]'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <Play className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>Démarrer</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenWorkflows(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <KeyRound className="h-3 w-3 shrink-0 text-amber-600" aria-hidden="true" />
                        <span>Clés API</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenWorkflows(false)}
                        title="Sélectionner un document, collection ou dossier depuis les Workflows"
                        aria-label="Attacher un document depuis les Workflows"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                      >
                        <Paperclip className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    <button
                      type="submit"
                      className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        promptInput.trim() || attachedItems.length > 0
                          ? 'bg-[#7A1C1C] hover:bg-[#641515]'
                          : 'bg-[#C3A3A0] hover:bg-[#AD8581]'
                      }`}
                    >
                      <Send className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Envoyer</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>

            {/* Panneau latéral droit (DOC 7 / DOC 8) : Document intégral & Tables SQLite */}
            {isSplitOpen && lateralViewer && (
              <div className="flex min-h-0 flex-1 flex-col min-w-0">
                <ChatLateralDocViewer
                  items={lateralViewer.items}
                  activeItemId={lateralViewer.activeItemId}
                  activeDocNodeId={lateralViewer.activeDocNodeId}
                  onSelectDocNodeId={(docId, sourceItemId) =>
                    setLateralViewer((prev) =>
                      prev
                        ? {
                            ...prev,
                            activeDocNodeId: docId,
                            activeItemId: sourceItemId ?? prev.activeItemId,
                          }
                        : null
                    )
                  }
                  workflowTrees={workflowTrees}
                  wordBodies={wordBodies}
                  session={session}
                  sqliteRefreshNonce={sqliteRefreshNonce}
                  isFullscreen={false}
                  onToggleFullscreen={() => setIsLateralFullscreen(true)}
                  onReattachNode={onReattachNode}
                  onSqliteSynced={onSqliteSynced}
                  onShareStep={onShareStep}
                  onClose={() => {
                    setLateralViewer(null);
                    setIsLateralFullscreen(false);
                  }}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
