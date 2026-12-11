import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Database,
  FolderOpen,
  HelpCircle,
  History,
  Layers,
  Link2,
  Send,
  Share2,
  X,
} from 'lucide-react';
import type { ClientSessionConfig, WorkflowNatureId, WorkflowTreeNode } from '../types/workflow';
import {
  collectWordBodiesForSubtree,
  normalizeCollaboratorLabel,
  type ServiceAuditShareRecord,
} from '../utils/serviceAuditWorkflowOps';
import { countDocumentsInNode, findNodePath } from '../utils/workflowTreeOps';
import {
  getWorkflowTheme,
  loadSavedWorkflowTheme,
  WorkflowThemeId,
} from '../utils/workflowTheme';

interface KnownDirectoryUser {
  email: string;
  signature: string;
  name: string;
}

interface ServiceAuditShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  sarRoot: WorkflowTreeNode | null;
  initialTargetNode: WorkflowTreeNode | null;
  wordBodies: Record<string, string>;
  session: ClientSessionConfig;
  knownUsers: KnownDirectoryUser[];
  incomingShares: ServiceAuditShareRecord[];
  outgoingShares: ServiceAuditShareRecord[];
  docsByNature: Record<string, number>;
  onShareSuccess: (result: {
    share: ServiceAuditShareRecord;
    recipientTree?: WorkflowTreeNode;
    recipientWordBodies?: Record<string, string>;
    collaboratorNodeId?: string;
  }) => void;
  onOpenUrlShare?: (node: WorkflowTreeNode) => void;
  workflowThemeId?: WorkflowThemeId;
}

export const ServiceAuditShareModal: React.FC<ServiceAuditShareModalProps> = ({
  isOpen,
  onClose,
  sarRoot,
  initialTargetNode,
  wordBodies,
  session,
  knownUsers,
  incomingShares,
  outgoingShares,
  docsByNature,
  onShareSuccess,
  onOpenUrlShare,
  workflowThemeId,
}) => {
  const activeTheme = getWorkflowTheme(workflowThemeId ?? loadSavedWorkflowTheme());

  const exercices = useMemo(
    () => (sarRoot?.children || []).filter((c) => c.nodeType === 'exercice'),
    [sarRoot]
  );

  const [selectedExerciceId, setSelectedExerciceId] = useState<string>('');
  const [selectedDossierId, setSelectedDossierId] = useState<string>('');
  const [selectedNodeIds, setSelectedNodeIds] = useState<Set<string>>(new Set());
  const [recipientEmail, setRecipientEmail] = useState<string>(
    'sek.dai@banqueatlantique.umoa'
  );
  const [collaboratorLabel, setCollaboratorLabel] = useState<string>(
    session.userSignature || 'OHA'
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showPreviewDrawer, setShowPreviewDrawer] = useState(false);
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);
  const [showHeaderTip, setShowHeaderTip] = useState(false);

  useEffect(() => {
    if (!isOpen || !sarRoot) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setShowPreviewDrawer(false);
    setShowHistoryDrawer(false);
    setCollaboratorLabel(session.userSignature || 'OHA');

    const altUser = knownUsers.find(
      (u) => u.email.toLowerCase() !== session.email.toLowerCase()
    );
    if (altUser) {
      setRecipientEmail(altUser.email);
    }

    const path = initialTargetNode
      ? findNodePath([sarRoot], initialTargetNode.id)
      : null;

    const matchedEx =
      path?.find((n) => n.nodeType === 'exercice') ||
      exercices[0];
    const exId = matchedEx?.id || '';
    setSelectedExerciceId(exId);

    const dossiersInEx = (matchedEx?.children || []).filter(
      (c) => c.nodeType !== 'document'
    );
    const matchedDossier =
      path?.find((n) => n.nodeType === 'nature' || n.nodeType === 'section') ||
      dossiersInEx[0];
    const dossierId = matchedDossier?.id || '';
    setSelectedDossierId(dossierId);

    const availableItems = matchedDossier?.children || [];
    if (
      initialTargetNode &&
      availableItems.some((c) => c.id === initialTargetNode.id)
    ) {
      setSelectedNodeIds(new Set([initialTargetNode.id]));
    } else {
      setSelectedNodeIds(new Set(availableItems.map((c) => c.id)));
    }
  }, [isOpen, sarRoot, initialTargetNode, session.userSignature, session.email, knownUsers, exercices]);

  const currentExercice = useMemo(
    () => exercices.find((e) => e.id === selectedExerciceId) || exercices[0] || null,
    [exercices, selectedExerciceId]
  );

  const dossiersInExercice = useMemo(
    () => (currentExercice?.children || []).filter((c) => c.nodeType !== 'document'),
    [currentExercice]
  );

  const currentDossier = useMemo(
    () =>
      dossiersInExercice.find((d) => d.id === selectedDossierId) ||
      dossiersInExercice[0] ||
      null,
    [dossiersInExercice, selectedDossierId]
  );

  const shareableChildren = useMemo(
    () => currentDossier?.children || [],
    [currentDossier]
  );

  const handleChangeExercice = (exId: string) => {
    setSelectedExerciceId(exId);
    const ex = exercices.find((e) => e.id === exId);
    const firstDossier = ex?.children?.[0];
    setSelectedDossierId(firstDossier?.id || '');
    setSelectedNodeIds(new Set((firstDossier?.children || []).map((c) => c.id)));
  };

  const handleChangeDossier = (dossierId: string) => {
    setSelectedDossierId(dossierId);
    const dos = dossiersInExercice.find((d) => d.id === dossierId);
    setSelectedNodeIds(new Set((dos?.children || []).map((c) => c.id)));
  };

  const toggleItem = (id: string) => {
    setSelectedNodeIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (!isOpen || !sarRoot) return null;

  const selectedNodes = shareableChildren.filter((c) => selectedNodeIds.has(c.id));
  const normalizedCollab = normalizeCollaboratorLabel(
    collaboratorLabel || session.userSignature
  );
  const totalSelectedDocs = selectedNodes.reduce(
    (sum, n) => sum + countDocumentsInNode(n),
    0
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!currentExercice || !currentDossier) {
      setErrorMsg('Sélectionnez un exercice et un dossier cible.');
      return;
    }
    if (selectedNodes.length === 0) {
      setErrorMsg('Sélectionnez au moins une collection ou un élément à partager.');
      return;
    }
    if (!recipientEmail.trim() || !recipientEmail.includes('@')) {
      setErrorMsg('Saisissez une adresse e-mail valide pour le destinataire.');
      return;
    }

    setSubmitting(true);
    try {
      const scopedWordBodies: Record<string, string> = {};
      selectedNodes.forEach((n) => {
        Object.assign(scopedWordBodies, collectWordBodiesForSubtree(n, wordBodies));
      });

      const res = await fetch('/api/service-audit-workflow/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderEmail: session.email,
          senderName: session.userSignature,
          senderSignature: session.userSignature,
          recipientEmail: recipientEmail.trim(),
          exerciceLabel: currentExercice.label,
          dossierLabel: currentDossier.label,
          natureId: (currentDossier.natureId || 'doc-mission') as WorkflowNatureId,
          collaboratorLabel: normalizedCollab,
          sharedNodes: selectedNodes,
          wordBodies: scopedWordBodies,
          clientName: session.client,
        }),
      });

      const data = (await res.json()) as {
        error?: string;
        share?: ServiceAuditShareRecord;
        recipientSnapshot?: {
          tree: WorkflowTreeNode;
          wordBodies: Record<string, string>;
        };
        collaboratorNodeId?: string;
      };

      if (!res.ok || !data.share) {
        throw new Error(data.error || 'Échec du partage.');
      }

      setSuccessMsg(
        `Section partagée à ${data.share.recipientEmail} sous [${data.share.collaboratorLabel}] (${selectedNodes.length} élément(s)).`
      );
      onShareSuccess({
        share: data.share,
        recipientTree: data.recipientSnapshot?.tree,
        recipientWordBodies: data.recipientSnapshot?.wordBodies,
        collaboratorNodeId: data.collaboratorNodeId,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors du partage.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Partager Workflow service audit & risques"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border shadow-2xl"
        style={{
          backgroundColor: activeTheme.surfaceBg,
          borderColor: activeTheme.surfaceBorder,
          color: activeTheme.textPrimary,
        }}
      >
        {/* Header harmonisé */}
        <div
          className="flex items-center justify-between gap-4 border-b px-6 py-4"
          style={{
            backgroundColor: activeTheme.topBarBg,
            borderColor: activeTheme.surfaceBorder,
            color: activeTheme.topBarText,
          }}
        >
          <div className="flex min-w-0 items-center gap-3">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border"
              style={{
                backgroundColor: activeTheme.badgeBg,
                borderColor: activeTheme.surfaceBorder,
                color: activeTheme.badgeText,
              }}
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="truncate font-display text-sm font-semibold">
                  Partager Workflow service audit &amp; risques
                </h2>
                <span
                  className="relative inline-flex"
                  onMouseEnter={() => setShowHeaderTip(true)}
                  onMouseLeave={() => setShowHeaderTip(false)}
                >
                  <button
                    type="button"
                    aria-label="Explication partage inter-auditeurs"
                    onClick={() => setShowHeaderTip((v) => !v)}
                    className="rounded p-0.5 opacity-75 hover:opacity-100 cursor-pointer"
                    style={{ color: activeTheme.textSecondary }}
                  >
                    <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  {showHeaderTip && (
                    <span
                      className="pointer-events-none absolute top-full left-0 z-50 mt-2 w-72 rounded-lg border px-3 py-2 text-[11px] leading-relaxed shadow-xl"
                      style={{
                        backgroundColor: activeTheme.panelElevatedBg,
                        borderColor: activeTheme.panelBorder,
                        color: activeTheme.panelText,
                      }}
                    >
                      Les collections partagées sont encapsulées sous le dossier collaborateur [{normalizedCollab}] dans la base SQLite du destinataire.
                    </span>
                  )}
                </span>
              </div>
              <p
                className="truncate text-xs"
                style={{ color: activeTheme.textSecondary }}
              >
                Compte source : {session.email} [{session.userSignature}] · Natures SQLite : {Object.keys(docsByNature).length}/7
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre de partage"
            className="rounded-lg border p-1.5 transition-opacity hover:opacity-80 cursor-pointer shrink-0"
            style={{
              backgroundColor: activeTheme.topBarBtnBg,
              borderColor: activeTheme.topBarBtnBorder,
              color: activeTheme.topBarBtnText,
            }}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="wf-context-scroll flex-1 space-y-5 overflow-y-auto p-6 text-xs"
        >
          {/* Bandeau synthèse léger */}
          <div
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-2.5"
            style={{
              backgroundColor: activeTheme.surfaceMutedBg,
              borderColor: activeTheme.surfaceBorder,
            }}
          >
            <div className="flex items-center gap-2">
              <Database
                className="h-3.5 w-3.5 shrink-0"
                style={{ color: activeTheme.primaryBtnBg }}
                aria-hidden="true"
              />
              <span className="font-mono font-semibold">{session.userSignature}</span>
              <span style={{ color: activeTheme.textSecondary }}>→ Dossier cible</span>
              <span
                className="font-mono font-semibold"
                style={{ color: activeTheme.primaryBtnBg }}
              >
                [{normalizedCollab}]
              </span>
            </div>
            <span
              className="font-mono text-[11px] tabular-nums"
              style={{ color: activeTheme.textSecondary }}
            >
              {totalSelectedDocs} doc(s) sélectionné(s)
            </span>
          </div>

          {/* Sélection Exercice & Dossier */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                className="mb-1.5 block text-xs font-medium"
                style={{ color: activeTheme.textSecondary }}
              >
                Exercice cible
              </label>
              <select
                value={currentExercice?.id || ''}
                onChange={(e) => handleChangeExercice(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-xs focus:outline-none"
                style={{
                  backgroundColor: activeTheme.surfaceMutedBg,
                  borderColor: activeTheme.surfaceBorder,
                  color: activeTheme.textPrimary,
                }}
              >
                {exercices.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                className="mb-1.5 block text-xs font-medium"
                style={{ color: activeTheme.textSecondary }}
              >
                Dossier documentaire
              </label>
              <select
                value={currentDossier?.id || ''}
                onChange={(e) => handleChangeDossier(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-xs focus:outline-none"
                style={{
                  backgroundColor: activeTheme.surfaceMutedBg,
                  borderColor: activeTheme.surfaceBorder,
                  color: activeTheme.textPrimary,
                }}
              >
                {dossiersInExercice.map((dos) => (
                  <option key={dos.id} value={dos.id}>
                    {dos.label} ({dos.natureId || 'dossier'})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Collections / éléments à partager */}
          <div
            className="rounded-xl border p-4"
            style={{
              backgroundColor: activeTheme.surfaceMutedBg,
              borderColor: activeTheme.surfaceBorder,
            }}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold">
                <Layers
                  className="h-3.5 w-3.5 shrink-0"
                  style={{ color: activeTheme.primaryBtnBg }}
                  aria-hidden="true"
                />
                <span className="tabular-nums">
                  Collections &amp; sections ({selectedNodes.length}/{shareableChildren.length})
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedNodeIds(new Set(shareableChildren.map((c) => c.id)))
                  }
                  className="font-medium hover:underline cursor-pointer"
                  style={{ color: activeTheme.primaryBtnBg }}
                >
                  Tout cocher
                </button>
                <span style={{ color: activeTheme.surfaceBorder }}>|</span>
                <button
                  type="button"
                  onClick={() => setSelectedNodeIds(new Set())}
                  className="hover:underline cursor-pointer"
                  style={{ color: activeTheme.textSecondary }}
                >
                  Tout décocher
                </button>
              </div>
            </div>

            {shareableChildren.length === 0 ? (
              <p
                className="text-xs italic"
                style={{ color: activeTheme.textSecondary }}
              >
                Aucune collection dans ce dossier.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {shareableChildren.map((child) => {
                  const checked = selectedNodeIds.has(child.id);
                  const docCount = countDocumentsInNode(child);
                  return (
                    <label
                      key={child.id}
                      className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs transition-colors"
                      style={{
                        backgroundColor: checked
                          ? activeTheme.badgeBg
                          : activeTheme.surfaceBg,
                        borderColor: checked
                          ? activeTheme.primaryBtnBg
                          : activeTheme.surfaceBorder,
                        color: activeTheme.textPrimary,
                      }}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleItem(child.id)}
                          className="h-3.5 w-3.5"
                          style={{ accentColor: activeTheme.primaryBtnBg }}
                        />
                        <span className="truncate font-medium">
                          {child.nodeType === 'signature' ? `[${child.label}]` : child.label}
                        </span>
                      </span>
                      <span
                        className="shrink-0 font-mono text-[10px] tabular-nums"
                        style={{ color: activeTheme.textSecondary }}
                      >
                        {docCount} doc
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* Collaborateur & destinataire */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                className="mb-1.5 block text-xs font-medium"
                style={{ color: activeTheme.textSecondary }}
              >
                Code dossier collaborateur
              </label>
              <input
                type="text"
                value={collaboratorLabel}
                onChange={(e) => setCollaboratorLabel(e.target.value)}
                placeholder="Ex: SEK, DAL, OHA..."
                className="w-full rounded-lg border px-3 py-2 font-mono text-xs focus:outline-none"
                style={{
                  backgroundColor: activeTheme.surfaceMutedBg,
                  borderColor: activeTheme.surfaceBorder,
                  color: activeTheme.textPrimary,
                }}
              />
            </div>

            <div>
              <label
                className="mb-1.5 block text-xs font-medium"
                style={{ color: activeTheme.textSecondary }}
              >
                Destinataire (e-mail)
              </label>
              <div className="space-y-1.5">
                <input
                  type="email"
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  placeholder="collaborateur@banqueatlantique.umoa"
                  className="w-full rounded-lg border px-3 py-2 text-xs focus:outline-none"
                  style={{
                    backgroundColor: activeTheme.surfaceMutedBg,
                    borderColor: activeTheme.surfaceBorder,
                    color: activeTheme.textPrimary,
                  }}
                />
                <div className="flex flex-wrap gap-1.5">
                  {knownUsers.map((u) => {
                    const isActiveUser =
                      recipientEmail.toLowerCase() === u.email.toLowerCase();
                    return (
                      <button
                        key={u.email}
                        type="button"
                        onClick={() => setRecipientEmail(u.email)}
                        className="rounded-md border px-2 py-0.5 font-mono text-[10px] cursor-pointer"
                        style={
                          isActiveUser
                            ? {
                                backgroundColor: activeTheme.badgeBg,
                                borderColor: activeTheme.primaryBtnBg,
                                color: activeTheme.badgeText,
                              }
                            : {
                                backgroundColor: activeTheme.surfaceMutedBg,
                                borderColor: activeTheme.surfaceBorder,
                                color: activeTheme.textSecondary,
                              }
                        }
                      >
                        {u.signature} · {u.email.split('@')[0]}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Accordéon Aperçu arborescence */}
          <div
            className="overflow-hidden rounded-xl border"
            style={{
              backgroundColor: activeTheme.surfaceMutedBg,
              borderColor: activeTheme.surfaceBorder,
            }}
          >
            <button
              type="button"
              aria-expanded={showPreviewDrawer}
              onClick={() => setShowPreviewDrawer((v) => !v)}
              className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left font-semibold cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <FolderOpen
                  className="h-3.5 w-3.5 shrink-0"
                  style={{ color: activeTheme.primaryBtnBg }}
                  aria-hidden="true"
                />
                <span>Aperçu arborescence chez le destinataire ({totalSelectedDocs} doc)</span>
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 transition-transform ${
                  showPreviewDrawer ? 'rotate-180' : ''
                }`}
                style={{ color: activeTheme.textSecondary }}
                aria-hidden="true"
              />
            </button>
            {showPreviewDrawer && (
              <div
                className="space-y-1 border-t px-4 py-3 font-mono text-xs"
                style={{
                  borderColor: activeTheme.surfaceBorder,
                  color: activeTheme.textPrimary,
                }}
              >
                <div>Workflow service audit &amp; risques</div>
                <div className="pl-4">└─ {currentExercice?.label || 'Exercice'}</div>
                <div className="pl-8">└─ {currentDossier?.label || 'Dossier'}</div>
                <div
                  className="pl-12 font-semibold"
                  style={{ color: activeTheme.primaryBtnBg }}
                >
                  └─ [{normalizedCollab}]
                </div>
                {selectedNodes.map((n) => (
                  <div
                    key={n.id}
                    className="pl-16"
                    style={{ color: activeTheme.textSecondary }}
                  >
                    ├─ {n.label} ({countDocumentsInNode(n)} doc)
                  </div>
                ))}
              </div>
            )}
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2 text-xs text-red-500">
              {errorMsg}
            </div>
          )}
          {successMsg && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-600">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Accordéon Historique SQLite */}
          {(outgoingShares.length > 0 || incomingShares.length > 0) && (
            <div
              className="overflow-hidden rounded-xl border"
              style={{
                backgroundColor: activeTheme.surfaceMutedBg,
                borderColor: activeTheme.surfaceBorder,
              }}
            >
              <button
                type="button"
                aria-expanded={showHistoryDrawer}
                onClick={() => setShowHistoryDrawer((v) => !v)}
                className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left font-semibold cursor-pointer"
              >
                <span className="flex items-center gap-2 tabular-nums">
                  <History
                    className="h-3.5 w-3.5 shrink-0"
                    style={{ color: activeTheme.primaryBtnBg }}
                    aria-hidden="true"
                  />
                  <span>
                    Historique des partages ({outgoingShares.length} envoyés · {incomingShares.length} reçus)
                  </span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 transition-transform ${
                    showHistoryDrawer ? 'rotate-180' : ''
                  }`}
                  style={{ color: activeTheme.textSecondary }}
                  aria-hidden="true"
                />
              </button>

              {showHistoryDrawer && (
                <div
                  className="grid grid-cols-1 gap-3 border-t p-4 sm:grid-cols-2"
                  style={{ borderColor: activeTheme.surfaceBorder }}
                >
                  <div>
                    <div
                      className="mb-1.5 text-[11px] font-semibold"
                      style={{ color: activeTheme.textSecondary }}
                    >
                      Envoyés ({outgoingShares.length})
                    </div>
                    <div className="max-h-28 space-y-1 overflow-y-auto pr-1 text-[11px]">
                      {outgoingShares.slice(0, 6).map((s) => (
                        <div
                          key={s.id}
                          className="rounded border px-2 py-1"
                          style={{
                            backgroundColor: activeTheme.surfaceBg,
                            borderColor: activeTheme.surfaceBorder,
                          }}
                        >
                          <span
                            className="font-mono font-semibold"
                            style={{ color: activeTheme.primaryBtnBg }}
                          >
                            [{s.collaboratorLabel}]
                          </span>{' '}
                          → {s.recipientEmail} · {s.dossierLabel} ({s.sharedNodeLabels.length})
                        </div>
                      ))}
                      {outgoingShares.length === 0 && (
                        <p className="italic" style={{ color: activeTheme.textSecondary }}>
                          Aucun partage envoyé.
                        </p>
                      )}
                    </div>
                  </div>

                  <div>
                    <div
                      className="mb-1.5 text-[11px] font-semibold"
                      style={{ color: activeTheme.textSecondary }}
                    >
                      Reçus ({incomingShares.length})
                    </div>
                    <div className="max-h-28 space-y-1 overflow-y-auto pr-1 text-[11px]">
                      {incomingShares.slice(0, 6).map((s) => (
                        <div
                          key={s.id}
                          className="rounded border px-2 py-1"
                          style={{
                            backgroundColor: activeTheme.surfaceBg,
                            borderColor: activeTheme.surfaceBorder,
                          }}
                        >
                          De {s.senderEmail} sous{' '}
                          <span
                            className="font-mono font-semibold"
                            style={{ color: activeTheme.primaryBtnBg }}
                          >
                            [{s.collaboratorLabel}]
                          </span>{' '}
                          · {s.dossierLabel}
                        </div>
                      ))}
                      {incomingShares.length === 0 && (
                        <p className="italic" style={{ color: activeTheme.textSecondary }}>
                          Aucun partage reçu.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Footer actions */}
          <div
            className="flex flex-wrap items-center justify-between gap-2 border-t pt-4"
            style={{ borderColor: activeTheme.surfaceBorder }}
          >
            <div>
              {onOpenUrlShare && currentDossier && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenUrlShare(currentDossier);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-opacity hover:opacity-85 whitespace-nowrap cursor-pointer"
                  style={{
                    backgroundColor: activeTheme.surfaceMutedBg,
                    borderColor: activeTheme.surfaceBorder,
                    color: activeTheme.textPrimary,
                  }}
                >
                  <Link2
                    className="h-3.5 w-3.5"
                    style={{ color: activeTheme.primaryBtnBg }}
                    aria-hidden="true"
                  />
                  <span>Partager par lien URL</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border px-3.5 py-2 text-xs font-medium transition-opacity hover:opacity-85 whitespace-nowrap cursor-pointer"
                style={{
                  backgroundColor: activeTheme.surfaceMutedBg,
                  borderColor: activeTheme.surfaceBorder,
                  color: activeTheme.textPrimary,
                }}
              >
                Fermer
              </button>
              <button
                type="submit"
                disabled={submitting || selectedNodes.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-opacity hover:opacity-90 whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                style={{
                  backgroundColor: activeTheme.primaryBtnBg,
                  color: activeTheme.primaryBtnText,
                }}
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {submitting ? 'Partage en cours...' : 'Partager dans Workflow service audit'}
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
