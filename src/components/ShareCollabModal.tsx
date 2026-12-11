import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  ExternalLink,
  Eye,
  FolderCheck,
  HelpCircle,
  History,
  Info,
  Lock,
  Share2,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { SharedPhasesConfig, SharedWorkspaceRoom } from '../types/share';
import {
  EMPTY_SHARED_PHASES,
  SHARED_PHASE_OPTIONS,
  detectNodePhaseKey,
  detectPhaseKeyFromText,
  getEnabledPhaseLabels,
  hasAnyAllowedPhase,
  suggestDraftPhasesForNode,
} from '../utils/sharePhaseTree';
import { buildShareUrl, patchShareRoom } from '../utils/shareSyncClient';
import {
  getWorkflowTheme,
  loadSavedWorkflowTheme,
  WorkflowThemeDefinition,
  WorkflowThemeId,
} from '../utils/workflowTheme';

interface ShareCollabModalProps {
  room: SharedWorkspaceRoom | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdateRoom: (next: SharedWorkspaceRoom) => void;
  onValidatePhases?: (
    room: SharedWorkspaceRoom,
    nextPhases: SharedPhasesConfig,
    includeWorkflow: boolean
  ) => Promise<SharedWorkspaceRoom | null>;
  onPreviewGuest?: (token: string) => void;
  workflowThemeId?: WorkflowThemeId;
}

const SHARE_TYPE_LABELS: Record<SharedWorkspaceRoom['shareType'], string> = {
  'mission-step': 'Étape de mission (Tables liées)',
  'workflow-dossier': 'Workflow · Dossier de mission',
  'suivi-recos': 'Suivi des Recommandations',
  'audit-plan': "Plan annuel d'audit",
};

interface HoverInfoBadgeProps {
  text: string;
  label?: string;
  theme: WorkflowThemeDefinition;
}

const HoverInfoBadge: React.FC<HoverInfoBadgeProps> = ({
  text,
  label = 'Afficher explication',
  theme,
}) => {
  const [open, setOpen] = useState(false);
  return (
    <span
      className="relative inline-flex items-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        title={text}
        aria-label={label}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className="inline-flex h-5 w-5 items-center justify-center rounded-md transition-opacity hover:opacity-100 opacity-70 cursor-pointer"
        style={{ color: theme.textSecondary }}
      >
        <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 w-64 -translate-x-1/2 rounded-lg border px-3 py-2 text-[11px] leading-relaxed shadow-xl"
          style={{
            backgroundColor: theme.panelElevatedBg,
            borderColor: theme.panelBorder,
            color: theme.panelText,
          }}
        >
          {text}
        </span>
      )}
    </span>
  );
};

export const ShareCollabModal: React.FC<ShareCollabModalProps> = ({
  room,
  isOpen,
  onClose,
  onUpdateRoom,
  onValidatePhases,
  onPreviewGuest,
  workflowThemeId,
}) => {
  const [copied, setCopied] = useState(false);
  const [savingFlag, setSavingFlag] = useState(false);
  const [savingPhases, setSavingPhases] = useState(false);
  const [phaseSavedToast, setPhaseSavedToast] = useState<string | null>(null);
  const [draftIncludeWorkflow, setDraftIncludeWorkflow] = useState<boolean>(true);
  const [draftPhases, setDraftPhases] = useState<SharedPhasesConfig>(EMPTY_SHARED_PHASES);
  const [openGuideDrawer, setOpenGuideDrawer] = useState(false);
  const [openHistoryDrawer, setOpenHistoryDrawer] = useState(false);
  const syncedContextRef = useRef<string | null>(null);

  const activeTheme = getWorkflowTheme(
    workflowThemeId ?? room?.workflowThemeId ?? loadSavedWorkflowTheme()
  );

  useEffect(() => {
    if (!isOpen || !room) {
      syncedContextRef.current = null;
      return;
    }

    const nextContextKey = `${room.token}::${room.phasesValidatedAt ?? 'pending'}`;
    if (syncedContextRef.current === nextContextKey) {
      return;
    }
    syncedContextRef.current = nextContextKey;

    setCopied(false);
    setPhaseSavedToast(null);
    setOpenGuideDrawer(false);
    setOpenHistoryDrawer(false);

    if (room.shareType === 'mission-step') {
      setDraftIncludeWorkflow(
        room.phasesValidatedAt
          ? Boolean(room.includeMissionWorkflow)
          : typeof room.includeMissionWorkflow === 'boolean'
          ? room.includeMissionWorkflow
          : true
      );
    } else {
      setDraftIncludeWorkflow(true);
    }

    if (room.allowedPhases && hasAnyAllowedPhase(room.allowedPhases)) {
      setDraftPhases({ ...room.allowedPhases });
    } else if (room.phasesValidatedAt && room.shareType === 'workflow-dossier') {
      setDraftPhases({ ...EMPTY_SHARED_PHASES });
    } else if (room.node) {
      setDraftPhases(suggestDraftPhasesForNode(room.node, room.subtitle));
    } else {
      setDraftPhases({ preparation: false, realisation: false, conclusion: true });
    }
  }, [
    isOpen,
    room?.token,
    room?.phasesValidatedAt,
    room?.includeMissionWorkflow,
    room?.allowedPhases,
    room?.shareType,
    room?.node,
    room?.subtitle,
  ]);

  if (!isOpen || !room) return null;

  const shareUrl = buildShareUrl(room.token);
  const ownerActor = `${room.ownerName} [${room.ownerSignature}]`;
  const validatedPhases = room.allowedPhases ?? EMPTY_SHARED_PHASES;
  const validatedLabels = getEnabledPhaseLabels(validatedPhases);
  const isMissionStepShare = room.shareType === 'mission-step';
  const showWorkflowPhaseControls =
    room.shareType === 'workflow-dossier' || isMissionStepShare;
  const stepOwnPhaseKey =
    (room.node ? detectNodePhaseKey(room.node) : null) ??
    detectPhaseKeyFromText(room.subtitle);
  const isPhaseDirty =
    draftPhases.preparation !== validatedPhases.preparation ||
    draftPhases.realisation !== validatedPhases.realisation ||
    draftPhases.conclusion !== validatedPhases.conclusion ||
    (isMissionStepShare &&
      draftIncludeWorkflow !== Boolean(room.includeMissionWorkflow)) ||
    !room.phasesValidatedAt;

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const handleToggleActive = async () => {
    setSavingFlag(true);
    const nextActive = !room.active;
    const updated = await patchShareRoom(room.token, {
      active: nextActive,
      isOwnerUpdate: true,
      actor: ownerActor,
      changeSummary: nextActive
        ? 'Lien de partage réactivé par le propriétaire'
        : 'Lien de partage désactivé par le propriétaire',
    });
    if (updated) onUpdateRoom(updated);
    setSavingFlag(false);
  };

  const handleToggleAllowEdit = async () => {
    setSavingFlag(true);
    const nextAllowEdit = !room.allowEdit;
    const updated = await patchShareRoom(room.token, {
      allowEdit: nextAllowEdit,
      isOwnerUpdate: true,
      actor: ownerActor,
      changeSummary: nextAllowEdit
        ? 'Édition autorisée pour les invités sans compte'
        : 'Accès basculé en lecture seule pour les invités',
    });
    if (updated) onUpdateRoom(updated);
    setSavingFlag(false);
  };

  const handleConfirmValidatePhases = async () => {
    setSavingPhases(true);
    setPhaseSavedToast(null);
    const effectiveIncludeWorkflow = isMissionStepShare ? draftIncludeWorkflow : true;
    const effectivePhases = effectiveIncludeWorkflow
      ? { ...draftPhases }
      : { ...EMPTY_SHARED_PHASES };
    let updated: SharedWorkspaceRoom | null = null;
    if (onValidatePhases) {
      updated = await onValidatePhases(room, effectivePhases, effectiveIncludeWorkflow);
    } else {
      const enabledNames = getEnabledPhaseLabels(effectivePhases);
      updated = await patchShareRoom(room.token, {
        includeMissionWorkflow: effectiveIncludeWorkflow,
        allowedPhases: effectivePhases,
        phasesValidatedAt: Date.now(),
        isOwnerUpdate: true,
        actor: ownerActor,
        changeSummary: !effectiveIncludeWorkflow
          ? 'Accès au workflow lié désactivé (tables de l’étape uniquement)'
          : enabledNames.length > 0
          ? `Workflow & phases validés : ${enabledNames.join(', ')}`
          : 'Toutes les phases ont été retirées du partage invité',
      });
    }
    if (updated) {
      syncedContextRef.current = `${updated.token}::${updated.phasesValidatedAt ?? 'pending'}`;
      if (updated.shareType === 'mission-step') {
        setDraftIncludeWorkflow(Boolean(updated.includeMissionWorkflow));
      }
      if (updated.allowedPhases) {
        setDraftPhases({ ...updated.allowedPhases });
      }
      onUpdateRoom(updated);
      const labels = getEnabledPhaseLabels(updated.allowedPhases);
      setPhaseSavedToast(
        isMissionStepShare && !updated.includeMissionWorkflow
          ? 'Validé : tables de l’étape uniquement.'
          : labels.length > 0
          ? `Validé : ${labels.join(' · ')}`
          : isMissionStepShare
          ? 'Workflow lié activé (étape partagée seule).'
          : 'Accès aux phases suspendu.'
      );
      window.setTimeout(() => setPhaseSavedToast(null), 3200);
    }
    setSavingPhases(false);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Partager : ${room.title}`}
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border shadow-2xl"
        style={{
          backgroundColor: activeTheme.surfaceBg,
          borderColor: activeTheme.surfaceBorder,
          color: activeTheme.textPrimary,
        }}
      >
        {/* Header harmonisé avec le thème actif */}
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
              <h2 className="truncate font-display text-sm font-semibold">
                {room.title}
              </h2>
              <p
                className="mt-0.5 truncate text-xs"
                style={{ color: activeTheme.textSecondary }}
              >
                {SHARE_TYPE_LABELS[room.shareType]} · {room.clientName}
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

        {/* Body aéré */}
        <div className="wf-context-scroll flex-1 space-y-5 overflow-y-auto p-6 text-xs">
          {/* Statut activation & droits d'édition */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div
              className="flex items-center justify-between gap-3 rounded-xl border px-4 py-3.5 transition-colors"
              style={{
                backgroundColor: room.active
                  ? activeTheme.badgeBg
                  : activeTheme.surfaceMutedBg,
                borderColor: room.active
                  ? activeTheme.primaryBtnBg
                  : activeTheme.surfaceBorder,
                color: activeTheme.textPrimary,
              }}
            >
              <button
                type="button"
                disabled={savingFlag}
                onClick={handleToggleActive}
                className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left cursor-pointer"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <Users
                    className="h-4 w-4 shrink-0"
                    style={{ color: activeTheme.primaryBtnBg }}
                    aria-hidden="true"
                  />
                  <span className="truncate font-semibold">
                    {room.active ? 'Lien activé' : 'Lien suspendu'}
                  </span>
                </span>
                <span
                  className="shrink-0 font-mono text-[11px] font-semibold tabular-nums"
                  style={{
                    color: room.active
                      ? activeTheme.primaryBtnBg
                      : activeTheme.textSecondary,
                  }}
                >
                  {room.active ? 'Actif' : 'Inactif'}
                </span>
              </button>
              <HoverInfoBadge
                theme={activeTheme}
                label="Explication statut du lien"
                text={
                  room.active
                    ? "Toute personne disposant de l'URL accède directement à cette vue collaborative sans création de compte."
                    : "L'accès est temporairement bloqué pour les invités jusqu'à réactivation."
                }
              />
            </div>

            <div
              className="flex items-center justify-between gap-3 rounded-xl border px-4 py-3.5 transition-colors"
              style={{
                backgroundColor: room.allowEdit
                  ? activeTheme.badgeBg
                  : activeTheme.surfaceMutedBg,
                borderColor: room.allowEdit
                  ? activeTheme.primaryBtnBg
                  : activeTheme.surfaceBorder,
                color: activeTheme.textPrimary,
              }}
            >
              <button
                type="button"
                disabled={savingFlag}
                onClick={handleToggleAllowEdit}
                className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left cursor-pointer"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  {room.allowEdit ? (
                    <ShieldCheck
                      className="h-4 w-4 shrink-0"
                      style={{ color: activeTheme.primaryBtnBg }}
                      aria-hidden="true"
                    />
                  ) : (
                    <Lock
                      className="h-4 w-4 shrink-0"
                      style={{ color: activeTheme.textSecondary }}
                      aria-hidden="true"
                    />
                  )}
                  <span className="truncate font-semibold">
                    {room.allowEdit ? 'Édition synchronisée' : 'Lecture seule'}
                  </span>
                </span>
                <span
                  className="shrink-0 font-mono text-[11px] font-semibold"
                  style={{
                    color: room.allowEdit
                      ? activeTheme.primaryBtnBg
                      : activeTheme.textSecondary,
                  }}
                >
                  {room.allowEdit ? 'Édition' : 'Lecture'}
                </span>
              </button>
              <HoverInfoBadge
                theme={activeTheme}
                label="Explication droits d'édition"
                text={
                  room.allowEdit
                    ? 'Les invités modifient les tables, documents Word/Excel, collections et pièces avec synchronisation temps réel.'
                    : 'Les invités consultent uniquement les éléments partagés sans modification.'
                }
              />
            </div>
          </div>

          {/* Workflow & Validation des phases */}
          {showWorkflowPhaseControls && (
            <div
              className="space-y-4 rounded-xl border p-4"
              style={{
                backgroundColor: activeTheme.surfaceMutedBg,
                borderColor: activeTheme.surfaceBorder,
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <FolderCheck
                    className="h-4 w-4 shrink-0"
                    style={{ color: activeTheme.primaryBtnBg }}
                    aria-hidden="true"
                  />
                  <h3 className="text-xs font-semibold">
                    {isMissionStepShare
                      ? 'Workflow documentaire & phases'
                      : 'Phases partagées (TreeView)'}
                  </h3>
                  <HoverInfoBadge
                    theme={activeTheme}
                    label="Explication workflow et phases"
                    text={
                      isMissionStepShare
                        ? "Autorisez l'accès à la TreeView de la mission et sélectionnez les phases ouvertes aux collaborateurs (menu contextuel, créations et éditions)."
                        : 'Seules les phases cochées sont visibles dans la TreeView de l’invité. Ses créations et éditions restent cantonnées à ces phases.'
                    }
                  />
                </div>
                <span
                  className="shrink-0 font-mono text-[11px] font-medium tabular-nums"
                  style={{ color: activeTheme.textSecondary }}
                >
                  {isMissionStepShare &&
                  room.phasesValidatedAt &&
                  !room.includeMissionWorkflow
                    ? 'Tables seules'
                    : validatedLabels.length > 0 && room.phasesValidatedAt
                    ? `${validatedLabels.length} phase(s) active(s)`
                    : 'À valider'}
                </span>
              </div>

              {isMissionStepShare && (
                <label
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 transition-colors"
                  style={{
                    backgroundColor: draftIncludeWorkflow
                      ? activeTheme.badgeBg
                      : activeTheme.surfaceBg,
                    borderColor: draftIncludeWorkflow
                      ? activeTheme.primaryBtnBg
                      : activeTheme.surfaceBorder,
                  }}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={draftIncludeWorkflow}
                      onChange={(e) => setDraftIncludeWorkflow(e.target.checked)}
                      className="h-4 w-4 rounded cursor-pointer"
                      style={{ accentColor: activeTheme.primaryBtnBg }}
                    />
                    <span className="truncate font-semibold">
                      Ouvrir le workflow documentaire de la mission
                    </span>
                    {room.missionTree?.label && (
                      <span
                        className="hidden sm:inline truncate text-[11px]"
                        style={{ color: activeTheme.textSecondary }}
                      >
                        · {room.missionTree.label}
                      </span>
                    )}
                  </span>
                  <HoverInfoBadge
                    theme={activeTheme}
                    label="Détail workflow lié"
                    text="Affiche l'arborescence TreeView de la mission à côté de l'étape partagée avec toutes les actions contextuelles."
                  />
                </label>
              )}

              <div
                className={`grid grid-cols-1 gap-2.5 sm:grid-cols-3 transition-opacity ${
                  isMissionStepShare && !draftIncludeWorkflow
                    ? 'pointer-events-none opacity-45'
                    : ''
                }`}
              >
                {SHARED_PHASE_OPTIONS.map((opt) => {
                  const checked = draftPhases[opt.key];
                  const isCurrentlyValidated =
                    Boolean(room.phasesValidatedAt) &&
                    (!isMissionStepShare || Boolean(room.includeMissionWorkflow)) &&
                    validatedPhases[opt.key];
                  const isStepPhase = isMissionStepShare && stepOwnPhaseKey === opt.key;
                  return (
                    <label
                      key={opt.key}
                      title={opt.description}
                      className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2.5 transition-colors"
                      style={{
                        backgroundColor: checked
                          ? activeTheme.badgeBg
                          : activeTheme.surfaceBg,
                        borderColor: checked
                          ? activeTheme.primaryBtnBg
                          : activeTheme.surfaceBorder,
                      }}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <input
                          type="checkbox"
                          disabled={isMissionStepShare && !draftIncludeWorkflow}
                          checked={checked}
                          onChange={(e) =>
                            setDraftPhases((prev) => ({
                              ...prev,
                              [opt.key]: e.target.checked,
                            }))
                          }
                          className="h-3.5 w-3.5 rounded cursor-pointer"
                          style={{ accentColor: activeTheme.primaryBtnBg }}
                        />
                        <span className="truncate font-semibold">{opt.label}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1">
                        {(isCurrentlyValidated || isStepPhase) && (
                          <span
                            className="font-mono text-[10px] font-semibold"
                            style={{ color: activeTheme.primaryBtnBg }}
                          >
                            {isStepPhase ? 'Étape' : 'Actif'}
                          </span>
                        )}
                        <HoverInfoBadge
                          theme={activeTheme}
                          label={`À propos de ${opt.label}`}
                          text={opt.description}
                        />
                      </span>
                    </label>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div
                  className="text-[11px]"
                  style={{ color: activeTheme.textSecondary }}
                >
                  {phaseSavedToast ? (
                    <span
                      className="inline-flex items-center gap-1.5 font-medium"
                      style={{ color: activeTheme.primaryBtnBg }}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {phaseSavedToast}
                    </span>
                  ) : isPhaseDirty ? (
                    <span>Modifications de périmètre à valider.</span>
                  ) : validatedLabels.length > 0 ? (
                    <span>Actif · {validatedLabels.join(' · ')}</span>
                  ) : (
                    <span>Prêt pour la vue collaborative.</span>
                  )}
                </div>

                <button
                  type="button"
                  disabled={savingPhases}
                  onClick={() => void handleConfirmValidatePhases()}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-opacity hover:opacity-90 whitespace-nowrap cursor-pointer disabled:opacity-60"
                  style={{
                    backgroundColor: activeTheme.primaryBtnBg,
                    color: activeTheme.primaryBtnText,
                  }}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {savingPhases
                      ? 'Validation...'
                      : room.phasesValidatedAt
                      ? 'Mettre à jour la validation'
                      : 'Valider le périmètre'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* URL collaborative épurée */}
          <div
            className="space-y-3 rounded-xl border p-4"
            style={{
              backgroundColor: activeTheme.surfaceMutedBg,
              borderColor: activeTheme.surfaceBorder,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-semibold">
                <span>Lien direct de collaboration</span>
                <HoverInfoBadge
                  theme={activeTheme}
                  label="Explication synchronisation URL"
                  text="Les modifications effectuées par les invités (tables Excel, rapports Word A4, documents sources, collections, recos) remontent automatiquement dans votre SQLite v17 et vos workflows."
                />
              </div>
              <span
                className="font-mono text-[10px] tabular-nums"
                style={{ color: activeTheme.textSecondary }}
              >
                {room.token}
              </span>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                readOnly
                value={shareUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="min-w-0 flex-1 rounded-lg border px-3 py-2 font-mono text-[11px] focus:outline-none"
                style={{
                  backgroundColor: activeTheme.surfaceBg,
                  borderColor: activeTheme.surfaceBorder,
                  color: activeTheme.textPrimary,
                }}
              />
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-opacity hover:opacity-90 whitespace-nowrap cursor-pointer"
                style={{
                  backgroundColor: activeTheme.primaryBtnBg,
                  color: activeTheme.primaryBtnText,
                }}
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>URL copiée</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copier le lien</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-0.5">
              <a
                href={shareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-medium transition-opacity hover:opacity-85 whitespace-nowrap shrink-0"
                style={{
                  backgroundColor: activeTheme.surfaceBg,
                  borderColor: activeTheme.surfaceBorder,
                  color: activeTheme.textPrimary,
                }}
              >
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                <span>Ouvrir dans un nouvel onglet</span>
              </a>
              {onPreviewGuest && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onPreviewGuest(room.token);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-medium transition-opacity hover:opacity-85 whitespace-nowrap shrink-0 cursor-pointer"
                  style={{
                    backgroundColor: activeTheme.badgeBg,
                    borderColor: activeTheme.primaryBtnBg,
                    color: activeTheme.badgeText,
                  }}
                >
                  <Eye className="h-3 w-3" aria-hidden="true" />
                  <span>Tester vue invité</span>
                </button>
              )}
            </div>
          </div>

          {/* Accordéon 1 : Explications & guide de fonctionnement (coulissant, replié par défaut) */}
          <div
            className="overflow-hidden rounded-xl border"
            style={{
              backgroundColor: activeTheme.surfaceMutedBg,
              borderColor: activeTheme.surfaceBorder,
            }}
          >
            <button
              type="button"
              aria-expanded={openGuideDrawer}
              onClick={() => setOpenGuideDrawer((v) => !v)}
              className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left font-semibold transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Info
                  className="h-3.5 w-3.5 shrink-0"
                  style={{ color: activeTheme.primaryBtnBg }}
                  aria-hidden="true"
                />
                <span>Explications &amp; fonctionnement du partage</span>
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 transition-transform ${
                  openGuideDrawer ? 'rotate-180' : ''
                }`}
                style={{ color: activeTheme.textSecondary }}
                aria-hidden="true"
              />
            </button>

            {openGuideDrawer && (
              <div
                className="space-y-2.5 border-t px-4 py-3.5 text-[11px] leading-relaxed"
                style={{
                  borderColor: activeTheme.surfaceBorder,
                  color: activeTheme.textSecondary,
                }}
              >
                <p>
                  <strong style={{ color: activeTheme.textPrimary }}>1. Accès direct sans compte :</strong>{' '}
                  vos auditeurs ou opérationnels ouvrent l&apos;URL, renseignent leur nom d&apos;intervenant et travaillent dans le thème actif.
                </p>
                <p>
                  <strong style={{ color: activeTheme.textPrimary }}>2. Toutes natures de documents :</strong>{' '}
                  les invités peuvent consulter, modifier ou créer des classeurs Excel multi-onglets (.xlsx), rapports Word A4 (.docx), étapes multi-tables liées et pièces sources (Word/PDF/CSV).
                </p>
                <p>
                  <strong style={{ color: activeTheme.textPrimary }}>3. Synchronisation SQLite v17 :</strong>{' '}
                  chaque validation, création de collection ou saisie de cellule est répercutée automatiquement dans votre dossier principal et votre base locale.
                </p>
              </div>
            )}
          </div>

          {/* Accordéon 2 : Historique des modifications (coulissant, replié par défaut) */}
          <div
            className="overflow-hidden rounded-xl border"
            style={{
              backgroundColor: activeTheme.surfaceMutedBg,
              borderColor: activeTheme.surfaceBorder,
            }}
          >
            <button
              type="button"
              aria-expanded={openHistoryDrawer}
              onClick={() => setOpenHistoryDrawer((v) => !v)}
              className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left font-semibold transition-colors cursor-pointer"
            >
              <span className="flex min-w-0 items-center gap-2">
                <History
                  className="h-3.5 w-3.5 shrink-0"
                  style={{ color: activeTheme.primaryBtnBg }}
                  aria-hidden="true"
                />
                <span className="truncate tabular-nums">
                  Historique des modifications ({room.changeLog.length})
                </span>
                {room.lastModifiedBy && (
                  <span
                    className="hidden sm:inline truncate font-normal text-[11px]"
                    style={{ color: activeTheme.textSecondary }}
                  >
                    · Dernier : {room.lastModifiedBy}
                  </span>
                )}
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 transition-transform ${
                  openHistoryDrawer ? 'rotate-180' : ''
                }`}
                style={{ color: activeTheme.textSecondary }}
                aria-hidden="true"
              />
            </button>

            {openHistoryDrawer && (
              <div
                className="wf-context-scroll max-h-48 divide-y overflow-y-auto border-t px-4 py-1"
                style={{ borderColor: activeTheme.surfaceBorder }}
              >
                {room.changeLog.length === 0 ? (
                  <div
                    className="py-5 text-center text-[11px]"
                    style={{ color: activeTheme.textSecondary }}
                  >
                    Aucune modification externe enregistrée pour le moment.
                  </div>
                ) : (
                  room.changeLog.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-start justify-between gap-3 py-2 text-[11px]"
                      style={{ borderColor: activeTheme.surfaceBorder }}
                    >
                      <div className="min-w-0">
                        <span
                          className="font-semibold"
                          style={{ color: activeTheme.textPrimary }}
                        >
                          {entry.actor}
                        </span>
                        <span style={{ color: activeTheme.textSecondary }}>
                          {' '}
                          — {entry.summary}
                        </span>
                      </div>
                      <span
                        className="shrink-0 font-mono text-[10px] tabular-nums"
                        style={{ color: activeTheme.textSecondary }}
                      >
                        {new Date(entry.timestamp).toLocaleTimeString('fr-FR', {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer harmonisé */}
        <div
          className="flex items-center justify-between border-t px-6 py-3.5 text-[11px]"
          style={{
            backgroundColor: activeTheme.topBarBg,
            borderColor: activeTheme.surfaceBorder,
            color: activeTheme.textSecondary,
          }}
        >
          <span className="truncate">
            Propriétaire :{' '}
            <strong style={{ color: activeTheme.textPrimary }}>{room.ownerName}</strong> ·{' '}
            {room.ownerEmail}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border px-4 py-1.5 font-medium transition-opacity hover:opacity-85 whitespace-nowrap shrink-0 cursor-pointer"
            style={{
              backgroundColor: activeTheme.topBarBtnBg,
              borderColor: activeTheme.topBarBtnBorder,
              color: activeTheme.topBarBtnText,
            }}
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
};
