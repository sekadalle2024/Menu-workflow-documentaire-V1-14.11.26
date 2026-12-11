import React, { useEffect } from 'react';
import { Check, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { DashboardWidgetDef } from '../utils/dashboardVisibility';
import { getWorkflowTheme, WorkflowThemeId } from '../utils/workflowTheme';

interface DashboardSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  widgets: DashboardWidgetDef[];
  visibleMap: Record<string, boolean>;
  onToggleWidget: (id: string) => void;
  onSetAllVisible: (checked: boolean) => void;
  onResetDefaults: () => void;
  workflowThemeId?: WorkflowThemeId;
}

export const DashboardSettingsModal: React.FC<DashboardSettingsModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  widgets,
  visibleMap,
  onToggleWidget,
  onSetAllVisible,
  onResetDefaults,
  workflowThemeId,
}) => {
  const activeTheme = getWorkflowTheme(workflowThemeId);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const activeCount = widgets.filter((w) => visibleMap[w.id] !== false).length;
  const allChecked = activeCount === widgets.length;
  const noneChecked = activeCount === 0;

  return (
    <div
      data-dash-modal="true"
      role="dialog"
      aria-modal="true"
      aria-label={`Paramètres des composants — ${title}`}
      className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        style={{
          backgroundColor: activeTheme.surfaceBg,
          color: activeTheme.textPrimary,
          borderColor: activeTheme.surfaceBorder,
        }}
        className="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* En-tête */}
        <div
          style={{ borderBottomColor: activeTheme.surfaceBorder }}
          className="flex items-start justify-between gap-3 border-b px-5 py-4"
        >
          <div className="flex min-w-0 items-start gap-3">
            <span
              className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
              style={{
                backgroundColor: activeTheme.primaryBtnBg,
                color: activeTheme.primaryBtnText,
              }}
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold">
                Paramètres · {title}
              </h2>
              <p
                style={{ color: activeTheme.textSecondary }}
                className="mt-0.5 text-xs"
              >
                {subtitle ||
                  'Cochez ou décochez les composants à afficher dans ce tableau de bord'}
                {' · '}
                <span className="font-mono font-semibold tabular-nums">
                  {activeCount}/{widgets.length} actif(s)
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer les paramètres du dashboard"
            style={{
              backgroundColor: activeTheme.surfaceMutedBg,
              color: activeTheme.textPrimary,
              borderColor: activeTheme.surfaceBorder,
            }}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border hover:opacity-85 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Barre d'actions rapides */}
        <div
          style={{
            borderBottomColor: activeTheme.surfaceBorder,
            backgroundColor: activeTheme.surfaceMutedBg,
          }}
          className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-2.5 text-xs"
        >
          <span style={{ color: activeTheme.textSecondary }} className="text-[11px]">
            Les préférences sont enregistrées automatiquement.
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={allChecked}
              onClick={() => onSetAllVisible(true)}
              style={{
                backgroundColor: activeTheme.surfaceBg,
                color: activeTheme.textPrimary,
                borderColor: activeTheme.surfaceBorder,
              }}
              className="rounded-md border px-2.5 py-1 text-[11px] font-medium transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Tout cocher
            </button>
            <button
              type="button"
              disabled={noneChecked}
              onClick={() => onSetAllVisible(false)}
              style={{
                backgroundColor: activeTheme.surfaceBg,
                color: activeTheme.textPrimary,
                borderColor: activeTheme.surfaceBorder,
              }}
              className="rounded-md border px-2.5 py-1 text-[11px] font-medium transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Tout décocher
            </button>
            <button
              type="button"
              onClick={onResetDefaults}
              style={{
                backgroundColor: activeTheme.surfaceBg,
                color: activeTheme.textPrimary,
                borderColor: activeTheme.surfaceBorder,
              }}
              className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-opacity hover:opacity-85 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Par défaut</span>
            </button>
          </div>
        </div>

        {/* Liste des composants cochables */}
        <div className="flex-1 space-y-2 overflow-y-auto px-5 py-4">
          {widgets.map((widget) => {
            const checked = visibleMap[widget.id] !== false;
            return (
              <label
                key={widget.id}
                style={{
                  backgroundColor: checked
                    ? activeTheme.surfaceMutedBg
                    : activeTheme.surfaceBg,
                  borderColor: checked
                    ? activeTheme.primaryBtnBorder
                    : activeTheme.surfaceBorder,
                }}
                className="flex min-h-[44px] items-start gap-3 rounded-lg border px-3.5 py-2.5 transition-colors cursor-pointer"
              >
                <span className="relative mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleWidget(widget.id)}
                    className="peer sr-only"
                  />
                  <span
                    style={
                      checked
                        ? {
                            backgroundColor: activeTheme.primaryBtnBg,
                            borderColor: activeTheme.primaryBtnBorder,
                            color: activeTheme.primaryBtnText,
                          }
                        : {
                            backgroundColor: activeTheme.surfaceBg,
                            borderColor: activeTheme.surfaceBorder,
                          }
                    }
                    className="flex h-4 w-4 items-center justify-center rounded border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-blue-500"
                  >
                    {checked && <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />}
                  </span>
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-semibold">{widget.label}</span>
                    {widget.group && (
                      <span
                        style={{ color: activeTheme.textSecondary }}
                        className="text-[11px]"
                      >
                        · {widget.group}
                      </span>
                    )}
                  </div>
                  <p
                    style={{ color: activeTheme.textSecondary }}
                    className="mt-0.5 text-[11px] leading-relaxed"
                  >
                    {widget.description}
                  </p>
                </div>
              </label>
            );
          })}
        </div>

        {/* Pied de page */}
        <div
          style={{ borderTopColor: activeTheme.surfaceBorder }}
          className="flex items-center justify-end gap-2 border-t px-5 py-3"
        >
          <button
            type="button"
            onClick={onClose}
            style={{
              backgroundColor: activeTheme.primaryBtnBg,
              color: activeTheme.primaryBtnText,
              borderColor: activeTheme.primaryBtnBorder,
            }}
            className="rounded-lg border px-4 py-1.5 text-xs font-semibold transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Terminer
          </button>
        </div>
      </div>
    </div>
  );
};
