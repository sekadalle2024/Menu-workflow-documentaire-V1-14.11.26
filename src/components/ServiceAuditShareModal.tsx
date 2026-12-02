import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Database,
  FolderOpen,
  Layers,
  Link2,
  Send,
  Share2,
  Users,
  X,
} from 'lucide-react';
import type { ClientSessionConfig, WorkflowNatureId, WorkflowTreeNode } from '../types/workflow';
import {
  collectWordBodiesForSubtree,
  normalizeCollaboratorLabel,
  type ServiceAuditShareRecord,
} from '../utils/serviceAuditWorkflowOps';
import { countDocumentsInNode, findNodePath } from '../utils/workflowTreeOps';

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
}) => {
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

  useEffect(() => {
    if (!isOpen || !sarRoot) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setCollaboratorLabel(session.userSignature || 'OHA');

    // Choix par défaut du destinataire différent de l'utilisateur courant si possible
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
      className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Partager Workflow service audit & risques"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-950/80 border border-emerald-700/60 text-emerald-300">
              <Share2 className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-sm font-semibold text-white">
                Partager Workflow service audit &amp; risques
              </h2>
              <p className="text-xs text-slate-400">
                Les collections partagées sont encapsulées sous le dossier collaborateur{' '}
                <span className="font-mono text-amber-300">[{normalizedCollab}]</span> dans la base SQLite du destinataire.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre de partage"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Bandeau SQLite par utilisateur & natures */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/80 px-3.5 py-2.5 text-xs">
            <div className="flex items-center gap-2 text-slate-300">
              <Database className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
              <span>Compte source :</span>
              <span className="font-mono font-semibold text-white">{session.email}</span>
              <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                [{session.userSignature}]
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-slate-400">
              <span>Natures indexées SQLite :</span>
              <span className="font-mono font-semibold text-emerald-300">
                {Object.keys(docsByNature).length} / 7
              </span>
            </div>
          </div>

          {/* Étape 1 : Sélection Exercice & Dossier */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Exercice cible
              </label>
              <select
                value={currentExercice?.id || ''}
                onChange={(e) => handleChangeExercice(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:outline-2 focus:outline-emerald-500"
              >
                {exercices.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Dossier documentaire
              </label>
              <select
                value={currentDossier?.id || ''}
                onChange={(e) => handleChangeDossier(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:outline-2 focus:outline-emerald-500"
              >
                {dossiersInExercice.map((dos) => (
                  <option key={dos.id} value={dos.id}>
                    {dos.label} ({dos.natureId || 'dossier'})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Étape 2 : Collections / éléments à partager */}
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3.5">
            <div className="mb-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                <Layers className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
                <span>
                  Collections / sections à partager ({selectedNodes.length}/{shareableChildren.length})
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedNodeIds(new Set(shareableChildren.map((c) => c.id)))
                  }
                  className="text-sky-400 hover:text-sky-300 cursor-pointer"
                >
                  Tout cocher
                </button>
                <span className="text-slate-600">|</span>
                <button
                  type="button"
                  onClick={() => setSelectedNodeIds(new Set())}
                  className="text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  Tout décocher
                </button>
              </div>
            </div>

            {shareableChildren.length === 0 ? (
              <p className="text-xs text-slate-500 italic">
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
                      className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs cursor-pointer transition-colors ${
                        checked
                          ? 'border-emerald-600/70 bg-emerald-950/30 text-white'
                          : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleItem(child.id)}
                          className="h-3.5 w-3.5 accent-emerald-500"
                        />
                        <span className="truncate font-medium">
                          {child.nodeType === 'signature' ? `[${child.label}]` : child.label}
                        </span>
                      </span>
                      <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                        {docCount} doc
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* Étape 3 : Collaborateur expéditeur & Utilisateur destinataire */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Nom / code dossier collaborateur (avant les collections)
              </label>
              <input
                type="text"
                value={collaboratorLabel}
                onChange={(e) => setCollaboratorLabel(e.target.value)}
                placeholder="Ex: SEK, DAL, OHA..."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-amber-300 focus:outline-2 focus:outline-emerald-500"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Utilisateur destinataire (compte e-mail)
              </label>
              <div className="space-y-1.5">
                <input
                  type="email"
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  placeholder="collaborateur@banqueatlantique.umoa"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:outline-2 focus:outline-emerald-500"
                />
                <div className="flex flex-wrap gap-1.5">
                  {knownUsers.map((u) => (
                    <button
                      key={u.email}
                      type="button"
                      onClick={() => setRecipientEmail(u.email)}
                      className={`rounded border px-2 py-0.5 text-[10px] font-mono cursor-pointer ${
                        recipientEmail.toLowerCase() === u.email.toLowerCase()
                          ? 'border-emerald-500 bg-emerald-950/60 text-emerald-300'
                          : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {u.signature} · {u.email.split('@')[0]}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Aperçu visuel de la hiérarchie créée chez le destinataire */}
          <div className="rounded-lg border border-slate-800 bg-slate-950 p-3.5">
            <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              <FolderOpen className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
              <span>Aperçu arborescence chez le destinataire ({totalSelectedDocs} document(s))</span>
            </div>
            <div className="space-y-1 font-mono text-xs text-slate-300">
              <div>Workflow service audit &amp; risques</div>
              <div className="pl-4 text-blue-300">└─ {currentExercice?.label || 'Exercice'}</div>
              <div className="pl-8 text-slate-200">└─ {currentDossier?.label || 'Dossier'}</div>
              <div className="pl-12 font-semibold text-amber-300">
                └─ [{normalizedCollab}]
              </div>
              {selectedNodes.map((n) => (
                <div key={n.id} className="pl-16 text-violet-300">
                  ├─ {n.label} ({countDocumentsInNode(n)} doc)
                </div>
              ))}
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-red-800 bg-red-950/70 px-3 py-2 text-xs text-red-200">
              {errorMsg}
            </div>
          )}
          {successMsg && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-700 bg-emerald-950/70 px-3 py-2 text-xs text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Historique des partages SQLite */}
          {(outgoingShares.length > 0 || incomingShares.length > 0) && (
            <div className="grid grid-cols-1 gap-3 border-t border-slate-800 pt-3 sm:grid-cols-2">
              <div>
                <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
                  <Send className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                  <span>Partages envoyés ({outgoingShares.length})</span>
                </div>
                <div className="max-h-28 space-y-1 overflow-y-auto pr-1 text-[11px]">
                  {outgoingShares.slice(0, 6).map((s) => (
                    <div
                      key={s.id}
                      className="rounded border border-slate-800 bg-slate-950 px-2 py-1 text-slate-300"
                    >
                      <span className="font-mono text-amber-300">[{s.collaboratorLabel}]</span> →{' '}
                      <span className="text-white">{s.recipientEmail}</span> · {s.dossierLabel} (
                      {s.sharedNodeLabels.length})
                    </div>
                  ))}
                  {outgoingShares.length === 0 && (
                    <p className="text-slate-500 italic">Aucun partage envoyé.</p>
                  )}
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
                  <Users className="h-3 w-3 text-sky-400" aria-hidden="true" />
                  <span>Partages reçus ({incomingShares.length})</span>
                </div>
                <div className="max-h-28 space-y-1 overflow-y-auto pr-1 text-[11px]">
                  {incomingShares.slice(0, 6).map((s) => (
                    <div
                      key={s.id}
                      className="rounded border border-slate-800 bg-slate-950 px-2 py-1 text-slate-300"
                    >
                      De <span className="text-white">{s.senderEmail}</span> sous{' '}
                      <span className="font-mono text-amber-300">[{s.collaboratorLabel}]</span> ·{' '}
                      {s.dossierLabel}
                    </div>
                  ))}
                  {incomingShares.length === 0 && (
                    <p className="text-slate-500 italic">Aucun partage reçu.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
            <div>
              {onOpenUrlShare && currentDossier && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenUrlShare(currentDossier);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700 cursor-pointer"
                >
                  <Link2 className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                  <span>Partager par lien URL</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-700 cursor-pointer"
              >
                Fermer
              </button>
              <button
                type="submit"
                disabled={submitting || selectedNodes.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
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
