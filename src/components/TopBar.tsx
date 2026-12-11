import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, ChevronDown, Palette, Sparkles } from 'lucide-react';
import { ActiveWorkspaceTab } from '../types/dossier';
import {
  getWorkflowTheme,
  WORKFLOW_THEMES,
  WorkflowThemeId,
} from '../utils/workflowTheme';
import { NavDestinationId, ThematicNavMenu } from './ThematicNavMenu';

interface TopBarProps {
  activeTab: ActiveWorkspaceTab;
  onSelectTab: (tab: ActiveWorkspaceTab) => void;
  isPanelOpen: boolean;
  onTogglePanel: () => void;
  workflowThemeId: WorkflowThemeId;
  onSelectWorkflowTheme: (themeId: WorkflowThemeId) => void;
  onOpenProductDemo?: () => void;
  activeNavDestination?: NavDestinationId;
  onSelectNavDestination?: (dest: NavDestinationId) => void;
}

const TAB_LABELS: Record<ActiveWorkspaceTab, string> = {
  workspace: 'Espace Mission',
  'suivi-recos-analytics': 'Analytics Recos',
  'audit-plan-dashboard': "Dashboard Plan d'audit",
  'audit-plan-gantt': "Gantt Plan d'audit",
  'audit-plan-avancement': "Avancement Plan d'audit",
  'export-etats': "États d'avancement & Exports",
  recos: 'Tableau Recos',
  'audit-plan': "Plan d'Audit & Temps",
  schema: 'PostgreSQL & Drive',
  script: 'Script Déployable',
};

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  isPanelOpen,
  onTogglePanel,
  workflowThemeId,
  onSelectWorkflowTheme,
  onOpenProductDemo,
  activeNavDestination,
  onSelectNavDestination,
}) => {
  const [isThemeMenuOpen, setIsThemeMenuOpen] = useState(false);
  const themeMenuRef = useRef<HTMLDivElement | null>(null);
  const activeTheme = getWorkflowTheme(workflowThemeId);

  useEffect(() => {
    if (!isThemeMenuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        themeMenuRef.current &&
        !themeMenuRef.current.contains(event.target as Node)
      ) {
        setIsThemeMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsThemeMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isThemeMenuOpen]);

  const isLightHeader = activeTheme.isLight;

  return (
    <header
      data-demo-id="topbar-shell"
      className="sticky top-0 z-30 border-b-[3px] backdrop-blur-sm transition-colors duration-200"
      style={{
        backgroundColor: activeTheme.topBarBg,
        color: activeTheme.topBarText,
        borderBottomColor: activeTheme.topBarBorder,
      }}
    >
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-6 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <a
            href="#mission-workspace"
            onClick={(e) => {
              e.preventDefault();
              onSelectTab('workspace');
            }}
            className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4"
            style={{ color: activeTheme.topBarText }}
          >
            <img
              src="/assets/aistudio/logo_e4805bde.png"
              alt="Logo E-audit Workflow"
              className="h-8 w-8 rounded-lg object-cover shadow-xs ring-1 ring-amber-400/60"
            />
            <span>E-audit Workflow</span>
          </a>

          {onSelectNavDestination && (
            <ThematicNavMenu
              workflowThemeId={workflowThemeId}
              activeDestination={activeNavDestination}
              onSelectDestination={onSelectNavDestination}
              align="left"
              surfaceTone={isLightHeader ? 'light' : 'dark'}
            />
          )}

          {activeTab !== 'workspace' && (
            <div
              className="flex min-w-0 items-center gap-2 border-l pl-3"
              style={{
                borderColor: isLightHeader
                  ? '#E2E8F0'
                  : 'rgba(255,255,255,0.22)',
              }}
            >
              <button
                type="button"
                onClick={() => onSelectTab('workspace')}
                className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
                style={{
                  backgroundColor: activeTheme.topBarBtnBg,
                  color: activeTheme.topBarBtnText,
                  borderColor: activeTheme.topBarBtnBorder,
                }}
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Espace Mission</span>
              </button>
              <span
                className="truncate rounded-md px-2.5 py-1 text-xs font-semibold transition-colors"
                style={{
                  backgroundColor: activeTheme.badgeBg,
                  color: activeTheme.badgeText,
                }}
              >
                {TAB_LABELS[activeTab]}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {onOpenProductDemo && (
            <button
              type="button"
              data-demo-id="btn-product-demo"
              onClick={onOpenProductDemo}
              title="Lancer la visite guidée interactive Product Demo Tour"
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium shadow-2xs transition-colors hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
              style={{
                backgroundColor: activeTheme.topBarBtnBg,
                color: activeTheme.topBarBtnText,
                borderColor: activeTheme.topBarBtnBorder,
              }}
            >
              <Sparkles className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
              <span className="hidden md:inline">Démo produit</span>
            </button>
          )}

          <div ref={themeMenuRef} className="relative">
            <button
              type="button"
              data-demo-id="btn-topbar-themes"
              onClick={() => setIsThemeMenuOpen((prev) => !prev)}
              aria-expanded={isThemeMenuOpen}
              aria-haspopup="menu"
              aria-label="Changer le thème de l'application"
              title={`Thème actif : ${activeTheme.label}`}
              className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium shadow-2xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              style={{
                backgroundColor: activeTheme.topBarBtnBg,
                color: activeTheme.topBarBtnText,
                borderColor: activeTheme.topBarBtnBorder,
              }}
            >
              <Palette className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span
                className="h-3.5 w-3.5 shrink-0 rounded-full border shadow-2xs"
                style={{
                  background: activeTheme.isDarkSurface
                    ? `linear-gradient(135deg, ${activeTheme.appBg} 50%, ${activeTheme.swatchHex} 50%)`
                    : `linear-gradient(135deg, ${activeTheme.topBarBg} 50%, ${activeTheme.appBg} 50%)`,
                  borderColor: isLightHeader
                    ? '#94A3B8'
                    : 'rgba(255,255,255,0.65)',
                }}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">{activeTheme.label}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 opacity-80 transition-transform ${
                  isThemeMenuOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {isThemeMenuOpen && (
              <div
                role="menu"
                aria-label="Sélectionner un thème"
                className="wf-theme-popover absolute top-full right-0 z-50 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-1.5 text-slate-900 shadow-2xl ring-1 ring-black/10"
              >
                <div className="flex items-center justify-between px-2.5 py-1.5">
                  <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Thèmes dominants
                  </span>
                  <span className="text-[10px] font-medium text-slate-400">
                    {WORKFLOW_THEMES.length}
                  </span>
                </div>
                <div className="max-h-96 space-y-0.5 overflow-y-auto">
                  {WORKFLOW_THEMES.map((theme) => {
                    const isSelected = theme.id === activeTheme.id;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={isSelected}
                        onClick={() => {
                          onSelectWorkflowTheme(theme.id);
                          setIsThemeMenuOpen(false);
                        }}
                        className={`flex w-full items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                          isSelected
                            ? 'font-semibold'
                            : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                        }`}
                        style={
                          isSelected
                            ? {
                                backgroundColor: theme.badgeBg,
                                color: theme.badgeText,
                              }
                            : undefined
                        }
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <span
                            className="h-4 w-4 shrink-0 rounded-full border shadow-2xs"
                            style={{
                              background: theme.isDarkSurface
                                ? `linear-gradient(135deg, ${theme.appBg} 55%, ${theme.swatchHex} 55%)`
                                : `linear-gradient(135deg, ${theme.topBarBg} 55%, ${theme.appBg} 55%)`,
                              borderColor: theme.swatchBorderHex,
                            }}
                            aria-hidden="true"
                          />
                          <span className="truncate">{theme.label}</span>
                        </span>
                        {isSelected && (
                          <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            data-page="dossier"
            onClick={onTogglePanel}
            className="inline-flex items-center justify-center rounded-lg border px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            style={
              isLightHeader
                ? {
                    backgroundColor: activeTheme.primaryBtnBg,
                    color: activeTheme.primaryBtnText,
                    borderColor: activeTheme.primaryBtnBorder,
                  }
                : {
                    backgroundColor: activeTheme.isDarkSurface
                      ? activeTheme.primaryBtnBg
                      : 'rgba(255,255,255,0.16)',
                    color: '#FFFFFF',
                    borderColor: activeTheme.isDarkSurface
                      ? activeTheme.primaryBtnBorder
                      : 'rgba(255,255,255,0.32)',
                  }
            }
          >
            {isPanelOpen ? 'Fermer le menu' : 'Menu coulissant'}
          </button>
        </div>
      </div>
    </header>
  );
};
