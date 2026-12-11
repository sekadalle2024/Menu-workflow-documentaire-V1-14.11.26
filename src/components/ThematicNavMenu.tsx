import React, {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Activity,
  BarChart3,
  Bot,
  Briefcase,
  CalendarRange,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Database,
  FileCheck2,
  FileCode2,
  FileSpreadsheet,
  FolderArchive,
  FolderKanban,
  FolderTree,
  GanttChart,
  Layers,
  ListTodo,
  MessageSquarePlus,
  PieChart,
  ShieldAlert,
  Sparkles,
  Table2,
} from 'lucide-react';
import { getWorkflowTheme, WorkflowThemeId } from '../utils/workflowTheme';

export type NavThemeId =
  | 'chat'
  | 'plan-audit'
  | 'suivi-recos'
  | 'mission-audit';

export type NavDestinationId =
  | 'chat-standard'
  | 'chat-multi'
  | 'chat-dom'
  | 'chat-new'
  | 'plan-dashboard'
  | 'plan-stats'
  | 'plan-integrale'
  | 'plan-integrer'
  | 'plan-tasks'
  | 'plan-gantt-mission'
  | 'plan-gantt-annuel'
  | 'plan-execution'
  | 'plan-export'
  | 'recos-analytics'
  | 'recos-stats'
  | 'recos-table'
  | 'recos-export'
  | 'recos-tree'
  | 'mission-workspace'
  | 'mission-tree'
  | 'mission-exercice'
  | 'mission-perm'
  | 'mission-export'
  | 'mission-schema'
  | 'mission-script'
  | 'mission-demo';

export interface NavDestinationItem {
  id: NavDestinationId;
  title: string;
  shortLabel: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}

export interface NavThemeGroup {
  id: NavThemeId;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  items: NavDestinationItem[];
}

export const NAV_THEME_GROUPS: NavThemeGroup[] = [
  {
    id: 'chat',
    label: 'Chat',
    subtitle: 'Espace conversationnel & DOM',
    icon: Bot,
    items: [
      {
        id: 'chat-standard',
        title: 'Chat E-audit · Standard n8n',
        shortLabel: 'Chat n8n',
        subtitle: 'Fil conversationnel & modèles d’audit',
        icon: Bot,
      },
      {
        id: 'chat-multi',
        title: 'Chat E-audit · Multi-Workflow',
        shortLabel: 'Multi-Workflow',
        subtitle: 'Orchestration multi-agents & SQLite',
        icon: Layers,
      },
      {
        id: 'chat-dom',
        title: 'Tables classées & DOM',
        shortLabel: 'Dossier DOM',
        subtitle: 'Classification Dossier de Mission',
        icon: Table2,
      },
      {
        id: 'chat-new',
        title: 'Nouvelle mission Chat',
        shortLabel: 'Nouveau Chat',
        subtitle: 'Démarrer une session vierge',
        icon: MessageSquarePlus,
      },
    ],
  },
  {
    id: 'plan-audit',
    label: "Plan annuel d'audit",
    subtitle: 'Pilotage, Gantt, stats & plan intégral',
    icon: CalendarRange,
    items: [
      {
        id: 'plan-dashboard',
        title: "Dashboard Plan d'audit",
        shortLabel: 'Dashboard Plan',
        subtitle: 'KPI, matrice criticité & graphiques',
        icon: BarChart3,
      },
      {
        id: 'plan-stats',
        title: 'Statistique descriptive',
        shortLabel: 'Stat. descriptive',
        subtitle: 'Analyse détaillée & graphiques croisés',
        icon: PieChart,
      },
      {
        id: 'plan-integrale',
        title: "Plan d'audit intégral",
        shortLabel: 'Plan intégral',
        subtitle: 'Vue consolidée toutes missions',
        icon: FolderKanban,
      },
      {
        id: 'plan-integrer',
        title: "Intégrer le plan d'audit",
        shortLabel: 'Intégrer Plan',
        subtitle: 'Chargement & pilotage des missions',
        icon: FileSpreadsheet,
      },
      {
        id: 'plan-tasks',
        title: 'Planification des tâches',
        shortLabel: 'Planif. 08h/j',
        subtitle: 'Charge auditeurs 08h/j & affectations',
        icon: ListTodo,
      },
      {
        id: 'plan-gantt-mission',
        title: 'Gantt par Mission (Niv. 1)',
        shortLabel: 'Gantt Mission',
        subtitle: 'Calendrier détaillé par étape',
        icon: GanttChart,
      },
      {
        id: 'plan-gantt-annuel',
        title: 'Gantt Plan annuel (Niv. 2)',
        shortLabel: 'Gantt Annuel',
        subtitle: 'Frise annuelle consolidée',
        icon: CalendarRange,
      },
      {
        id: 'plan-execution',
        title: "Plan d'Audit & Temps (Exécution)",
        shortLabel: 'Plan & Temps',
        subtitle: 'Pointage horaire & suivi terrain',
        icon: Clock,
      },
      {
        id: 'plan-export',
        title: "États & Exports Plan d'audit",
        shortLabel: 'Exports Plan',
        subtitle: 'Rapports, tableaux & Word / Excel',
        icon: FileCheck2,
      },
    ],
  },
  {
    id: 'suivi-recos',
    label: 'Suivi des recos',
    subtitle: 'Analytics, registre & relances',
    icon: Activity,
    items: [
      {
        id: 'recos-analytics',
        title: 'Dashboard Analytics Recos',
        shortLabel: 'Analytics Recos',
        subtitle: 'KPI, matrice risque & watchlist',
        icon: Activity,
      },
      {
        id: 'recos-stats',
        title: 'Statistique descriptive Recos',
        shortLabel: 'Stat. Recos',
        subtitle: 'Distribution statuts & comparatifs',
        icon: PieChart,
      },
      {
        id: 'recos-table',
        title: 'Tableau Recos',
        shortLabel: 'Tableau Recos',
        subtitle: 'Registre complet des recommandations',
        icon: Table2,
      },
      {
        id: 'recos-export',
        title: 'États & Exports Recos',
        shortLabel: 'Exports Recos',
        subtitle: 'Synthèses & génération de rapports',
        icon: FileCheck2,
      },
      {
        id: 'recos-tree',
        title: 'Arborescence Suivi recos',
        shortLabel: 'Arbo. Recos',
        subtitle: 'Accès direct dans le Menu coulissant',
        icon: FolderTree,
      },
    ],
  },
  {
    id: 'mission-audit',
    label: "Mission d'audit",
    subtitle: 'Espace mission, workflows & exports',
    icon: Briefcase,
    items: [
      {
        id: 'mission-workspace',
        title: 'Espace Mission',
        shortLabel: 'Espace Mission',
        subtitle: 'Poste principal & visionneuse',
        icon: Briefcase,
      },
      {
        id: 'mission-tree',
        title: 'Menu coulissant Workflows',
        shortLabel: 'Workflows',
        subtitle: 'Arborescence TreeView & étapes',
        icon: FolderTree,
      },
      {
        id: 'mission-exercice',
        title: "Dossier d'exercice · Audit",
        shortLabel: 'Dossier Exercice',
        subtitle: 'Audit Trésorerie & phases 1–3',
        icon: FolderArchive,
      },
      {
        id: 'mission-perm',
        title: 'Dossier permanent & Risques',
        shortLabel: 'Dossier Perm.',
        subtitle: 'Cartographie & référentiels',
        icon: ShieldAlert,
      },
      {
        id: 'mission-export',
        title: "États d'avancement & Exports",
        shortLabel: 'États & Exports',
        subtitle: 'Reporting consolidé multi-activités',
        icon: FileSpreadsheet,
      },
      {
        id: 'mission-schema',
        title: 'PostgreSQL & Drive',
        shortLabel: 'PostgreSQL',
        subtitle: 'Schéma relationnel & synchronisation',
        icon: Database,
      },
      {
        id: 'mission-script',
        title: 'Script Déployable',
        shortLabel: 'Script Dépl.',
        subtitle: 'Configuration & déploiement serveur',
        icon: FileCode2,
      },
      {
        id: 'mission-demo',
        title: 'Démo produit (Tour guidé)',
        shortLabel: 'Démo produit',
        subtitle: 'Visite interactive des composants',
        icon: Sparkles,
      },
    ],
  },
];

function findThemeForDestination(dest?: NavDestinationId): NavThemeId | null {
  if (!dest) return null;
  const found = NAV_THEME_GROUPS.find((g) => g.items.some((it) => it.id === dest));
  return found?.id ?? null;
}

function findDestinationItem(dest?: NavDestinationId): NavDestinationItem | null {
  if (!dest) return null;
  for (const group of NAV_THEME_GROUPS) {
    const item = group.items.find((it) => it.id === dest);
    if (item) return item;
  }
  return null;
}

export interface AppNavigationContextValue {
  workflowThemeId: WorkflowThemeId;
  activeDestination: NavDestinationId;
  onSelectDestination: (dest: NavDestinationId) => void;
  navSequence: number;
}

const AppNavigationContext = createContext<AppNavigationContextValue | null>(null);

export const NavigationProvider: React.FC<{
  workflowThemeId: WorkflowThemeId;
  activeDestination: NavDestinationId;
  onSelectDestination: (dest: NavDestinationId) => void;
  navSequence: number;
  children: React.ReactNode;
}> = ({
  workflowThemeId,
  activeDestination,
  onSelectDestination,
  navSequence,
  children,
}) => {
  const value = useMemo<AppNavigationContextValue>(
    () => ({
      workflowThemeId,
      activeDestination,
      onSelectDestination,
      navSequence,
    }),
    [workflowThemeId, activeDestination, onSelectDestination, navSequence]
  );

  return (
    <AppNavigationContext.Provider value={value}>
      {children}
    </AppNavigationContext.Provider>
  );
};

export function useAppNavigation(): AppNavigationContextValue | null {
  return useContext(AppNavigationContext);
}

interface ThematicNavMenuProps {
  workflowThemeId?: WorkflowThemeId;
  activeDestination?: NavDestinationId;
  overrideDestination?: NavDestinationId;
  onSelectDestination?: (dest: NavDestinationId) => void;
  onBeforeNavigate?: () => void;
  align?: 'left' | 'right';
  compact?: boolean;
  surfaceTone?: 'auto' | 'dark' | 'light';
}

export const ThematicNavMenu: React.FC<ThematicNavMenuProps> = ({
  workflowThemeId: propThemeId,
  activeDestination: propActiveDestination,
  overrideDestination,
  onSelectDestination: propOnSelectDestination,
  onBeforeNavigate,
  align = 'left',
  compact = false,
  surfaceTone = 'auto',
}) => {
  const ctx = useAppNavigation();
  const resolvedThemeId = propThemeId ?? ctx?.workflowThemeId ?? 'automatique';
  const resolvedActiveDestination =
    overrideDestination ??
    propActiveDestination ??
    ctx?.activeDestination ??
    'mission-workspace';
  const resolvedOnSelect = propOnSelectDestination ?? ctx?.onSelectDestination;

  const activeTheme = useMemo(
    () => getWorkflowTheme(resolvedThemeId),
    [resolvedThemeId]
  );

  // Fermé au chargement de la fenêtre : seule la capsule [Page active | Navigation] est affichée
  const [isOpen, setIsOpen] = useState(false);
  const [activeThemeId, setActiveThemeId] = useState<NavThemeId | null>(null);
  const [resolvedAlign, setResolvedAlign] = useState<'left' | 'right'>(align);
  const [submenuSide, setSubmenuSide] = useState<'left' | 'right'>(
    align === 'right' ? 'left' : 'right'
  );
  const containerRef = useRef<HTMLDivElement | null>(null);
  const hoverCloseTimerRef = useRef<number | null>(null);

  const clearHoverTimer = () => {
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearHoverTimer();
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setActiveThemeId(null);
      return;
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  // Ajustement viewport automatique pour ne jamais rogner le menu ou sous-menu latéral
  useLayoutEffect(() => {
    if (!isOpen || !containerRef.current || typeof window === 'undefined') return;
    const rect = containerRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const mainWidth = 280;
    const subWidth = 328;

    let nextAlign: 'left' | 'right' = align;
    if (align === 'left' && rect.left + mainWidth > vw - 12 && rect.right - mainWidth >= 12) {
      nextAlign = 'right';
    } else if (
      align === 'right' &&
      rect.right - mainWidth < 12 &&
      rect.left + mainWidth <= vw - 12
    ) {
      nextAlign = 'left';
    }

    const mainLeft = nextAlign === 'left' ? rect.left : rect.right - mainWidth;
    const mainRight = mainLeft + mainWidth;
    const fitsRight = mainRight + subWidth <= vw - 12;
    const fitsLeft = mainLeft - subWidth >= 12;

    let nextSubSide: 'left' | 'right' = nextAlign === 'right' ? 'left' : 'right';
    if (nextSubSide === 'right' && !fitsRight && fitsLeft) {
      nextSubSide = 'left';
    } else if (nextSubSide === 'left' && !fitsLeft && fitsRight) {
      nextSubSide = 'right';
    }

    setResolvedAlign(nextAlign);
    setSubmenuSide(nextSubSide);
  }, [isOpen, align]);

  const currentActiveThemeGroupId = useMemo(
    () => findThemeForDestination(resolvedActiveDestination),
    [resolvedActiveDestination]
  );

  const activeItem = useMemo(
    () =>
      findDestinationItem(resolvedActiveDestination) ??
      NAV_THEME_GROUPS[3].items[0],
    [resolvedActiveDestination]
  );

  const handleOpenMenu = (preselectActiveTheme = false) => {
    clearHoverTimer();
    setIsOpen(true);
    if (preselectActiveTheme && currentActiveThemeGroupId) {
      setActiveThemeId(currentActiveThemeGroupId);
    }
  };

  const handleMouseLeaveContainer = () => {
    clearHoverTimer();
    hoverCloseTimerRef.current = window.setTimeout(() => {
      setIsOpen(false);
    }, 200);
  };

  const activeThemeGroup = useMemo(
    () => NAV_THEME_GROUPS.find((g) => g.id === activeThemeId) ?? null,
    [activeThemeId]
  );

  // Harmonisation du contrôle capsule (clair ou sombre selon le contexte hôte / thème)
  const isDarkTrigger =
    surfaceTone === 'dark'
      ? true
      : surfaceTone === 'light'
      ? false
      : !activeTheme.isLight || activeTheme.isDarkSurface;

  const isDarkMenu =
    surfaceTone === 'dark'
      ? true
      : surfaceTone === 'light'
      ? false
      : activeTheme.isDarkSurface || !activeTheme.isLight;

  const hasDarkPanelPalette = isDarkMenu && !activeTheme.isLight;
  const menuBg = isDarkMenu
    ? hasDarkPanelPalette
      ? activeTheme.panelBg
      : '#14171D'
    : activeTheme.surfaceBg;
  const menuElevated = isDarkMenu
    ? hasDarkPanelPalette
      ? activeTheme.panelElevatedBg
      : '#1E232D'
    : activeTheme.surfaceMutedBg;
  const menuBorder = isDarkMenu
    ? hasDarkPanelPalette
      ? activeTheme.panelBorder
      : '#2E3440'
    : activeTheme.surfaceBorder;
  const menuText = isDarkMenu
    ? hasDarkPanelPalette
      ? activeTheme.panelText
      : '#F8FAFC'
    : activeTheme.textPrimary;
  const menuMuted = isDarkMenu
    ? hasDarkPanelPalette
      ? activeTheme.panelMutedText
      : '#94A3B8'
    : activeTheme.textSecondary;
  const hoverRowBg = isDarkMenu
    ? hasDarkPanelPalette
      ? activeTheme.treeHoverBg
      : '#252B36'
    : activeTheme.surfaceMutedBg;

  const capsuleStyle: React.CSSProperties = isDarkTrigger
    ? {
        backgroundColor: 'rgba(255, 255, 255, 0.06)',
        borderColor: 'rgba(255, 255, 255, 0.16)',
      }
    : {
        backgroundColor: activeTheme.surfaceBg,
        borderColor: activeTheme.surfaceBorder,
      };

  const activeTabStyle: React.CSSProperties = isDarkTrigger
    ? {
        backgroundColor: 'rgba(255, 255, 255, 0.16)',
        color: '#FFFFFF',
      }
    : {
        backgroundColor: activeTheme.badgeBg,
        color: activeTheme.badgeText,
      };

  const navTriggerStyle: React.CSSProperties = isDarkTrigger
    ? {
        backgroundColor: isOpen ? 'rgba(255, 255, 255, 0.12)' : 'transparent',
        color: isOpen ? '#FFFFFF' : 'rgba(241, 245, 249, 0.88)',
      }
    : {
        backgroundColor: isOpen ? activeTheme.surfaceMutedBg : 'transparent',
        color: activeTheme.textPrimary,
      };

  const ActivePageIcon = activeItem.icon;

  const handleSelectItem = (destId: NavDestinationId) => {
    setIsOpen(false);
    onBeforeNavigate?.();
    resolvedOnSelect?.(destId);
  };

  const renderPageItems = (group: NavThemeGroup) =>
    group.items.map((item) => {
      const ItemIcon = item.icon;
      const isItemActive = item.id === resolvedActiveDestination;
      return (
        <button
          key={item.id}
          type="button"
          role="menuitem"
          onClick={() => handleSelectItem(item.id)}
          className="group flex w-full items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer"
          style={
            isItemActive
              ? {
                  backgroundColor: activeTheme.badgeBg,
                  color: activeTheme.badgeText,
                }
              : {
                  color: menuText,
                }
          }
          onMouseEnter={(e) => {
            if (!isItemActive) {
              e.currentTarget.style.backgroundColor = hoverRowBg;
            }
          }}
          onMouseLeave={(e) => {
            if (!isItemActive) {
              e.currentTarget.style.backgroundColor = 'transparent';
            }
          }}
        >
          <span className="flex min-w-0 items-center gap-2.5">
            <ItemIcon
              className="h-4 w-4 shrink-0 opacity-85"
              aria-hidden={true}
            />
            <span className="min-w-0">
              <span className="block truncate text-xs font-semibold leading-tight">
                {item.title}
              </span>
              <span
                className="mt-0.5 block truncate text-[11px] leading-tight"
                style={{
                  color: isItemActive ? activeTheme.badgeText : menuMuted,
                  opacity: isItemActive ? 0.88 : 1,
                }}
              >
                {item.subtitle}
              </span>
            </span>
          </span>

          {isItemActive && (
            <Check className="h-3.5 w-3.5 shrink-0" aria-hidden={true} />
          )}
        </button>
      );
    });

  return (
    <div
      ref={containerRef}
      data-demo-id="topbar-navigation"
      className="relative inline-flex shrink-0 items-center"
      onMouseEnter={() => handleOpenMenu(false)}
      onMouseLeave={handleMouseLeaveContainer}
    >
      {/* Capsule unifiée à 2 segments : [Page active] + [Navigation ▾] */}
      <div
        className={`inline-flex items-center rounded-full border p-0.5 shadow-2xs transition-colors whitespace-nowrap shrink-0 ${
          compact ? 'gap-0.5' : 'gap-1'
        }`}
        style={capsuleStyle}
      >
        <button
          type="button"
          data-demo-id="btn-topbar-active-page"
          onClick={() => {
            clearHoverTimer();
            if (isOpen && activeThemeId === currentActiveThemeGroupId) {
              setIsOpen(false);
            } else {
              handleOpenMenu(true);
            }
          }}
          title={`Page active : ${activeItem.title} — Cliquer pour voir les pages de cette thématique`}
          className={`inline-flex items-center gap-1.5 rounded-full font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1 text-xs'
          }`}
          style={activeTabStyle}
        >
          <ActivePageIcon className="h-3.5 w-3.5 shrink-0 opacity-90" aria-hidden={true} />
          <span className={compact ? 'max-w-[125px] truncate' : 'max-w-[175px] truncate'}>
            {activeItem.shortLabel}
          </span>
        </button>

        <button
          type="button"
          data-demo-id="btn-topbar-navigation"
          aria-expanded={isOpen}
          aria-haspopup="menu"
          onClick={() => {
            clearHoverTimer();
            setIsOpen((prev) => !prev);
          }}
          title="Navigation par thématique (Chat, Plan annuel d'audit, Suivi des recos, Mission d'audit)"
          className={`inline-flex items-center gap-1 rounded-full font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1 text-xs'
          }`}
          style={navTriggerStyle}
        >
          <span>Navigation</span>
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 opacity-80 transition-transform duration-150 ${
              isOpen ? 'rotate-180' : ''
            }`}
            aria-hidden={true}
          />
        </button>
      </div>

      {isOpen && (
        <div
          role="menu"
          aria-label="Navigation thématique des pages"
          className={`absolute top-full z-[140] pt-2 ${
            resolvedAlign === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          <div className="relative flex items-start">
            {/* Panneau principal : les 4 Thématiques */}
            <div
              className="wf-context-scroll w-[min(88vw,280px)] max-h-[calc(100vh-88px)] overflow-y-auto rounded-2xl border p-2 shadow-2xl"
              style={{
                backgroundColor: menuBg,
                borderColor: menuBorder,
                color: menuText,
                boxShadow: isDarkMenu
                  ? '0 24px 60px rgba(0, 0, 0, 0.58)'
                  : '0 20px 50px rgba(15, 23, 42, 0.16)',
              }}
            >
              <div
                className="mb-1.5 flex items-center justify-between border-b px-2.5 pt-1 pb-2"
                style={{ borderColor: menuBorder }}
              >
                <span
                  className="text-[11px] font-semibold tracking-wider uppercase"
                  style={{ color: menuMuted }}
                >
                  Thématiques
                </span>
                <span
                  className="text-[11px] font-medium tabular-nums"
                  style={{ color: menuMuted }}
                >
                  Survol ou clic
                </span>
              </div>

              <div className="space-y-1">
                {NAV_THEME_GROUPS.map((group) => {
                  const GroupIcon = group.icon;
                  const isThemeActive = activeThemeId === group.id;
                  const hasActiveChild = currentActiveThemeGroupId === group.id;

                  return (
                    <div
                      key={group.id}
                      onMouseEnter={() => setActiveThemeId(group.id)}
                      className="overflow-hidden rounded-xl border transition-colors"
                      style={{
                        borderColor: isThemeActive
                          ? activeTheme.primaryBtnBorder
                          : hasActiveChild
                          ? activeTheme.surfaceBorder
                          : 'transparent',
                        backgroundColor: isThemeActive
                          ? menuElevated
                          : 'transparent',
                      }}
                    >
                      <button
                        type="button"
                        aria-expanded={isThemeActive}
                        onClick={() =>
                          setActiveThemeId((prev) =>
                            prev === group.id ? null : group.id
                          )
                        }
                        className="flex w-full items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer"
                        style={{
                          backgroundColor:
                            hasActiveChild && !isThemeActive
                              ? activeTheme.badgeBg
                              : 'transparent',
                          color:
                            hasActiveChild && !isThemeActive
                              ? activeTheme.badgeText
                              : menuText,
                        }}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <span
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border"
                            style={{
                              backgroundColor: isThemeActive
                                ? activeTheme.primaryBtnBg
                                : menuElevated,
                              color: isThemeActive
                                ? activeTheme.primaryBtnText
                                : menuMuted,
                              borderColor: isThemeActive
                                ? activeTheme.primaryBtnBorder
                                : menuBorder,
                            }}
                          >
                            <GroupIcon className="h-3.5 w-3.5" aria-hidden={true} />
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-xs font-bold">
                              {group.label}
                            </span>
                            <span
                              className="block truncate text-[11px]"
                              style={{
                                color:
                                  hasActiveChild && !isThemeActive
                                    ? activeTheme.badgeText
                                    : menuMuted,
                                opacity: hasActiveChild && !isThemeActive ? 0.85 : 1,
                              }}
                            >
                              {group.subtitle}
                            </span>
                          </span>
                        </span>

                        <span className="flex shrink-0 items-center gap-1">
                          <span
                            className="font-mono text-[10px] font-medium tabular-nums"
                            style={{
                              color:
                                hasActiveChild && !isThemeActive
                                  ? activeTheme.badgeText
                                  : menuMuted,
                            }}
                          >
                            {group.items.length}
                          </span>
                          <ChevronRight
                            className={`h-3.5 w-3.5 transition-transform duration-150 ${
                              isThemeActive ? 'md:translate-x-0.5 rotate-90 md:rotate-0' : ''
                            }`}
                            aria-hidden={true}
                          />
                        </span>
                      </button>

                      {/* Accordéon dépliant sur mobile/tablette (< md) */}
                      {isThemeActive && (
                        <div
                          className="space-y-0.5 border-t px-1.5 py-1.5 md:hidden"
                          style={{ borderColor: menuBorder }}
                        >
                          {renderPageItems(group)}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Sous-menu dépliant latéral (desktop md+) : aucune secousse verticale au survol */}
            {activeThemeGroup && (
              <div
                className={`hidden md:block absolute top-0 ${
                  submenuSide === 'left' ? 'right-full pr-2' : 'left-full pl-2'
                }`}
              >
                <div
                  className="wf-context-scroll w-[320px] max-h-[calc(100vh-88px)] overflow-y-auto rounded-2xl border p-2 shadow-2xl"
                  style={{
                    backgroundColor: menuBg,
                    borderColor: menuBorder,
                    color: menuText,
                    boxShadow: isDarkMenu
                      ? '0 24px 60px rgba(0, 0, 0, 0.58)'
                      : '0 20px 50px rgba(15, 23, 42, 0.16)',
                  }}
                >
                  <div
                    className="mb-1.5 flex items-center justify-between border-b px-2.5 pt-1 pb-2"
                    style={{ borderColor: menuBorder }}
                  >
                    <span className="truncate text-xs font-bold">
                      {activeThemeGroup.label}
                    </span>
                    <span
                      className="shrink-0 font-mono text-[10px] font-medium tabular-nums"
                      style={{ color: menuMuted }}
                    >
                      {activeThemeGroup.items.length} pages
                    </span>
                  </div>

                  <div className="space-y-0.5">
                    {renderPageItems(activeThemeGroup)}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
