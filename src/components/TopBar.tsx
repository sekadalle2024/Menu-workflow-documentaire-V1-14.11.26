import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { ActiveWorkspaceTab } from '../types/dossier';

interface TopBarProps {
  activeTab: ActiveWorkspaceTab;
  onSelectTab: (tab: ActiveWorkspaceTab) => void;
  isPanelOpen: boolean;
  onTogglePanel: () => void;
}

const TAB_LABELS: Record<ActiveWorkspaceTab, string> = {
  workspace: 'Espace Mission',
  'suivi-recos-analytics': 'Power BI Recos',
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
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-6 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <a
            href="#mission-workspace"
            onClick={(e) => {
              e.preventDefault();
              onSelectTab('workspace');
            }}
            className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700"
          >
            <img
              src="/assets/aistudio/logo_e4805bde.png"
              alt="Logo E-audit Workflow"
              className="h-8 w-8 rounded-lg object-cover shadow-xs ring-1 ring-amber-400/60"
            />
            <span>E-audit Workflow</span>
          </a>

          {activeTab !== 'workspace' && (
            <div className="flex min-w-0 items-center gap-2 border-l border-slate-200 pl-3">
              <button
                type="button"
                onClick={() => onSelectTab('workspace')}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Espace Mission</span>
              </button>
              <span className="truncate rounded-md bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800">
                {TAB_LABELS[activeTab]}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            data-page="dossier"
            onClick={onTogglePanel}
            className="inline-flex items-center justify-center rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            {isPanelOpen ? 'Fermer le menu' : 'Menu coulissant'}
          </button>
        </div>
      </div>
    </header>
  );
};
