import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  BookOpen,
  Clock,
  FileText,
  Lock,
  Maximize2,
  MessageSquareWarning,
  Minimize2,
  ShieldAlert,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { WorkflowTreeNode } from '../types/workflow';
import {
  DashboardWidgetDef,
  useDashboardFullscreen,
  useDashboardWidgets,
} from '../utils/dashboardVisibility';
import { WorkflowThemeId } from '../utils/workflowTheme';
import { DashboardSettingsModal } from './DashboardSettingsModal';
import {
  DescriptiveStatsCarouselModal,
  DescriptiveStatSlide,
} from './DescriptiveStatsCarouselModal';
import { ThematicNavMenu } from './ThematicNavMenu';

const AUDIT_STATS_WIDGETS: DashboardWidgetDef[] = [
  {
    id: 'kpiCards',
    label: 'Indicateurs clés (6 KPIs)',
    group: 'Synthèse',
    description:
      'Documents validés, notes de revue, éléments verrouillés, échéances échues, sans revue manager et contenus vierges.',
  },
  {
    id: 'statusProgress',
    label: 'Répartition des statuts de mission',
    group: 'Progression',
    description: 'Barre horizontale segmentée (À faire, En cours, En revue, Validés).',
  },
  {
    id: 'branchGantt',
    label: 'Gantt d’avancement par branche',
    group: 'Gantt',
    description: 'Barres de progression cliquables par branche et dossier de l’arborescence.',
  },
];

interface AuditStatsDashboardProps {
  trees: WorkflowTreeNode[];
  wordBodies: Record<string, string>;
  workflowThemeId?: WorkflowThemeId;
  onClose: () => void;
  onJumpToNode: (nodeId: string) => void;
  onOpenDashboard?: () => void;
}

export const AuditStatsDashboard: React.FC<AuditStatsDashboardProps> = ({
  trees,
  wordBodies,
  workflowThemeId,
  onClose,
  onJumpToNode,
  onOpenDashboard,
}) => {
  const [scopeId, setScopeId] = useState<string>('all');
  const [showDescriptiveStats, setShowDescriptiveStats] = useState(false);
  const [showDashboardSettings, setShowDashboardSettings] = useState(false);
  const { containerRef, isFullscreen, toggleFullscreen } =
    useDashboardFullscreen<HTMLDivElement>();
  const {
    visibleMap,
    isVisible: isWidgetVisible,
    toggleWidget,
    setAllVisible,
    resetDefaults,
    visibleCount: dashVisibleCount,
    totalCount: dashTotalCount,
  } = useDashboardWidgets('audit-stats', AUDIT_STATS_WIDGETS);

  const scopeNode = useMemo(() => {
    if (scopeId === 'all') return null;
    const find = (list: WorkflowTreeNode[]): WorkflowTreeNode | null => {
      for (const n of list) {
        if (n.id === scopeId) return n;
        if (n.children?.length) {
          const f = find(n.children);
          if (f) return f;
        }
      }
      return null;
    };
    return find(trees);
  }, [trees, scopeId]);

  const targetNodesList = useMemo(() => {
    const list: WorkflowTreeNode[] = [];
    const walk = (nodes: WorkflowTreeNode[]) => {
      for (const n of nodes) {
        if (n.nodeType !== 'root') list.push(n);
        if (n.children?.length) walk(n.children);
      }
    };
    walk(scopeNode ? [scopeNode] : trees);
    return list;
  }, [trees, scopeNode]);

  const stats = useMemo(() => {
    let totalDocs = 0;
    let validated = 0;
    let inReview = 0;
    let inProgress = 0;
    let todo = 0;

    let lockedCount = 0;
    let openNotesCount = 0;
    let resolvedNotesCount = 0;
    let unreviewedCount = 0;
    let unsignedCount = 0;
    let emptyDocsCount = 0;
    let overdueCount = 0;

    const todayIso = new Date().toISOString().slice(0, 10);

    for (const n of targetNodesList) {
      if (n.locked) lockedCount += 1;
      if (n.assignee || n.dueDate) {
        if (n.dueDate && n.dueDate < todayIso && n.status !== 'validated') {
          overdueCount += 1;
        }
      }

      if (n.reviewNotes && n.reviewNotes.length > 0) {
        for (const rn of n.reviewNotes) {
          if (rn.status === 'open') openNotesCount += 1;
          else resolvedNotesCount += 1;
        }
      }

      if (n.nodeType === 'document') {
        totalDocs += 1;
        const st = n.status || 'todo';
        if (st === 'validated') validated += 1;
        else if (st === 'in-review') inReview += 1;
        else if (st === 'in-progress') inProgress += 1;
        else todo += 1;

        if (!n.managerReviewed) unreviewedCount += 1;
        if (!n.signature && !n.owner) unsignedCount += 1;
        const body = wordBodies[n.id];
        if (!body || body.trim().length === 0) emptyDocsCount += 1;
      }
    }

    const percent = totalDocs > 0 ? Math.round((validated / totalDocs) * 100) : 0;

    return {
      totalDocs,
      validated,
      inReview,
      inProgress,
      todo,
      percent,
      lockedCount,
      openNotesCount,
      resolvedNotesCount,
      unreviewedCount,
      unsignedCount,
      emptyDocsCount,
      overdueCount,
    };
  }, [targetNodesList, wordBodies]);

  const scopeOptions = useMemo(() => {
    const opts: { id: string; label: string }[] = [{ id: 'all', label: 'Vue globale (Tous les workflows)' }];
    const walk = (nodes: WorkflowTreeNode[], depth = 0) => {
      for (const n of nodes) {
        if (
          n.nodeType === 'nature' ||
          n.nodeType === 'exercice' ||
          n.nodeType === 'section' ||
          n.nodeType === 'collection' ||
          n.nodeType === 'root'
        ) {
          opts.push({
            id: n.id,
            label: `${'— '.repeat(depth)}${n.label} (${n.nodeType})`,
          });
          if (n.children?.length) walk(n.children, depth + 1);
        }
      }
    };
    walk(trees);
    return opts;
  }, [trees]);

  // Gantt breakdown by workflow / section
  const ganttRows = useMemo(() => {
    const roots = scopeNode ? [scopeNode] : trees;
    const rows: { id: string; label: string; total: number; validated: number; percent: number; node: WorkflowTreeNode }[] = [];

    for (const root of roots) {
      if (!root.children) continue;
      const subItems = root.nodeType === 'root' ? root.children : [root];
      for (const sub of subItems) {
        let subTotal = 0;
        let subVal = 0;
        const countWalk = (n: WorkflowTreeNode) => {
          if (n.nodeType === 'document') {
            subTotal += 1;
            if (n.status === 'validated') subVal += 1;
          }
          n.children?.forEach(countWalk);
        };
        countWalk(sub);
        if (subTotal > 0 || sub.children?.length) {
          rows.push({
            id: sub.id,
            label: sub.label,
            total: subTotal,
            validated: subVal,
            percent: subTotal > 0 ? Math.round((subVal / subTotal) * 100) : 0,
            node: sub,
          });
        }
      }
    }
    return rows;
  }, [trees, scopeNode]);

  const initialDescriptive = useMemo(() => {
    const allNodes: WorkflowTreeNode[] = [];
    const walkAll = (nodes: WorkflowTreeNode[]) => {
      for (const n of nodes) {
        if (n.nodeType !== 'root') allNodes.push(n);
        if (n.children?.length) walkAll(n.children);
      }
    };
    walkAll(trees);

    let totalDocs = 0;
    let validated = 0;
    let inReview = 0;
    let inProgress = 0;
    let todo = 0;
    let lockedCount = 0;
    let openNotesCount = 0;
    let resolvedNotesCount = 0;
    let unreviewedCount = 0;
    let emptyDocsCount = 0;
    let overdueCount = 0;
    const todayIso = new Date().toISOString().slice(0, 10);

    for (const n of allNodes) {
      if (n.locked) lockedCount += 1;
      if ((n.assignee || n.dueDate) && n.dueDate && n.dueDate < todayIso && n.status !== 'validated') {
        overdueCount += 1;
      }
      if (n.reviewNotes?.length) {
        for (const rn of n.reviewNotes) {
          if (rn.status === 'open') openNotesCount += 1;
          else resolvedNotesCount += 1;
        }
      }
      if (n.nodeType === 'document') {
        totalDocs += 1;
        const st = n.status || 'todo';
        if (st === 'validated') validated += 1;
        else if (st === 'in-review') inReview += 1;
        else if (st === 'in-progress') inProgress += 1;
        else todo += 1;
        if (!n.managerReviewed) unreviewedCount += 1;
        const body = wordBodies[n.id];
        if (!body || body.trim().length === 0) emptyDocsCount += 1;
      }
    }

    const percent = totalDocs > 0 ? Math.round((validated / totalDocs) * 100) : 0;

    const branches: { id: string; label: string; total: number; validated: number; percent: number }[] = [];
    for (const root of trees) {
      const subItems = root.nodeType === 'root' && root.children ? root.children : [root];
      for (const sub of subItems) {
        let subTotal = 0;
        let subVal = 0;
        const countWalk = (n: WorkflowTreeNode) => {
          if (n.nodeType === 'document') {
            subTotal += 1;
            if (n.status === 'validated') subVal += 1;
          }
          n.children?.forEach(countWalk);
        };
        countWalk(sub);
        if (subTotal > 0 || sub.children?.length) {
          branches.push({
            id: sub.id,
            label: sub.label,
            total: subTotal,
            validated: subVal,
            percent: subTotal > 0 ? Math.round((subVal / subTotal) * 100) : 0,
          });
        }
      }
    }

    return {
      totalDocs,
      validated,
      inReview,
      inProgress,
      todo,
      percent,
      lockedCount,
      openNotesCount,
      resolvedNotesCount,
      unreviewedCount,
      emptyDocsCount,
      overdueCount,
      branches,
    };
  }, [trees, wordBodies]);

  const descriptiveStatsSlides = useMemo<DescriptiveStatSlide[]>(() => {
    const d = initialDescriptive;
    return [
      {
        id: 'travaux-kpi',
        category: 'Indicateurs globaux · Tous workflows',
        title: 'Bandeau KPI d’avancement des travaux',
        natureDescription:
          'Synthèse de 6 indicateurs calculés sur l’ensemble des nœuds initiaux (tous workflows confondus avant filtrage par périmètre).',
        whatItExplains:
          'Elle évalue simultanément la complétude documentaire (validés / total), la qualité de supervision (notes ouvertes, sans revue manager) et les alertes de délai ou contenu vide.',
        liveSummary: [
          `${d.validated} / ${d.totalDocs} document(s) validés sur l’ensemble des workflows (${d.percent}%).`,
          `${d.openNotesCount} note(s) de revue ouverte(s) contre ${d.resolvedNotesCount} levée(s) · ${d.unreviewedCount} document(s) sans revue manager.`,
          `${d.overdueCount} échéance(s) échue(s) non validée(s) · ${d.lockedCount} élément(s) verrouillé(s) par PIN.`,
        ],
        interpretations: [
          {
            label: 'Taux de validation élevé (+%)',
            tone: 'positive',
            explanation:
              'Les dossiers avancent vers la clôture avec validation effective des diligences.',
          },
          {
            label: 'Notes de revue ouvertes / Échéances échues (> 0)',
            tone: 'critical',
            explanation:
              'Signale des points en suspens bloquants ou un retard sur les dates limites affectées.',
          },
          {
            label: 'Contenus vierges (Word vides)',
            tone: 'warning',
            explanation:
              'Documents créés dans l’arborescence mais dont la rédaction n’a pas encore démarré.',
          },
        ],
        renderVisual: () => (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 text-xs">
            <div className="rounded-lg border border-slate-700 bg-slate-900 p-3 text-slate-100">
              <div className="text-[11px] text-slate-400">Documents</div>
              <div className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
                {d.validated} / {d.totalDocs}
              </div>
              <div className="text-[10px] text-slate-400">{d.percent}% validés</div>
            </div>
            <div className="rounded-lg border border-slate-700 bg-slate-900 p-3 text-slate-100">
              <div className="text-[11px] text-slate-400">Notes de revue</div>
              <div className="mt-1 font-mono text-lg font-bold text-amber-400 tabular-nums">
                {d.openNotesCount}
              </div>
              <div className="text-[10px] text-slate-400">{d.resolvedNotesCount} levées</div>
            </div>
            <div className="rounded-lg border border-slate-700 bg-slate-900 p-3 text-slate-100">
              <div className="text-[11px] text-slate-400">Éléments verrouillés</div>
              <div className="mt-1 font-mono text-lg font-bold text-amber-300 tabular-nums">
                {d.lockedCount}
              </div>
              <div className="text-[10px] text-slate-400">protégés par PIN</div>
            </div>
            <div className="rounded-lg border border-slate-700 bg-slate-900 p-3 text-slate-100">
              <div className="text-[11px] text-slate-400">Échéances échues</div>
              <div className="mt-1 font-mono text-lg font-bold text-red-400 tabular-nums">
                {d.overdueCount}
              </div>
              <div className="text-[10px] text-slate-400">en retard</div>
            </div>
            <div className="rounded-lg border border-slate-700 bg-slate-900 p-3 text-slate-100">
              <div className="text-[11px] text-slate-400">Sans revue manager</div>
              <div className="mt-1 font-mono text-lg font-bold text-amber-400 tabular-nums">
                {d.unreviewedCount}
              </div>
              <div className="text-[10px] text-slate-400">documents</div>
            </div>
            <div className="rounded-lg border border-slate-700 bg-slate-900 p-3 text-slate-100">
              <div className="text-[11px] text-slate-400">Contenus vierges</div>
              <div className="mt-1 font-mono text-lg font-bold text-sky-400 tabular-nums">
                {d.emptyDocsCount}
              </div>
              <div className="text-[10px] text-slate-400">Word vides</div>
            </div>
          </div>
        ),
      },
      {
        id: 'travaux-statuts',
        category: 'Distribution des états · Barre segmentée',
        title: 'Répartition des statuts de mission',
        natureDescription:
          'Barre horizontale empilée à 100% illustrant la part exacte de chaque statut de cycle de vie documentaire : À faire, En cours, En revue et Validé.',
        whatItExplains:
          'Elle montre où se situe le goulot d’étranglement entre la production (En cours) et la supervision (En revue / Validé).',
        liveSummary: [
          `Validés : ${d.validated} · En revue : ${d.inReview} · En cours : ${d.inProgress} · À faire : ${d.todo}.`,
        ],
        interpretations: [
          {
            label: 'Segment Vert (« Validés »)',
            tone: 'positive',
            explanation: 'Travaux relus, approuvés et définitivement clôturés.',
          },
          {
            label: 'Segment Ambre (« En revue »)',
            tone: 'warning',
            explanation: 'Travaux soumis par l’auditeur, en attente de validation du chef de mission ou manager.',
          },
          {
            label: 'Segments Bleu / Gris (« En cours » / « À faire »)',
            tone: 'neutral',
            explanation: 'Production en cours ou diligences restant à engager.',
          },
        ],
        renderVisual: () => (
          <div className="rounded-xl border border-slate-700 bg-slate-900 p-4 text-xs text-slate-100">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-semibold text-white">Répartition globale (données initiales)</span>
              <span className="font-mono text-slate-300 tabular-nums">
                {d.validated}/{d.totalDocs} validés ({d.percent}%)
              </span>
            </div>
            <div className="flex h-4 w-full overflow-hidden rounded-full bg-slate-800">
              <div className="bg-emerald-500" style={{ width: `${d.totalDocs ? (d.validated / d.totalDocs) * 100 : 0}%` }} />
              <div className="bg-amber-500" style={{ width: `${d.totalDocs ? (d.inReview / d.totalDocs) * 100 : 0}%` }} />
              <div className="bg-sky-500" style={{ width: `${d.totalDocs ? (d.inProgress / d.totalDocs) * 100 : 0}%` }} />
              <div className="bg-slate-600" style={{ width: `${d.totalDocs ? (d.todo / d.totalDocs) * 100 : 0}%` }} />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 text-[11px]">
              <div className="rounded bg-slate-800/80 px-2.5 py-1.5">
                <span className="text-emerald-400 font-semibold">{d.validated}</span> Validés
              </div>
              <div className="rounded bg-slate-800/80 px-2.5 py-1.5">
                <span className="text-amber-400 font-semibold">{d.inReview}</span> En revue
              </div>
              <div className="rounded bg-slate-800/80 px-2.5 py-1.5">
                <span className="text-sky-400 font-semibold">{d.inProgress}</span> En cours
              </div>
              <div className="rounded bg-slate-800/80 px-2.5 py-1.5">
                <span className="text-slate-300 font-semibold">{d.todo}</span> À faire
              </div>
            </div>
          </div>
        ),
      },
      {
        id: 'travaux-gantt-branches',
        category: 'Gantt d’avancement · Barres par branche',
        title: 'Gantt d’avancement par branche workflow',
        natureDescription:
          'Liste ordonnée de barres horizontales de progression mesurant le ratio documents validés / total pour chaque grande branche de l’arborescence.',
        whatItExplains:
          'Elle permet de comparer instantanément le rythme d’avancement entre natures de workflow et dossiers.',
        liveSummary: [
          `${d.branches.length} branche(s) analysée(s) sur les données initiales.`,
        ],
        interpretations: [
          {
            label: 'Barre proche de 100%',
            tone: 'positive',
            explanation: 'La quasi-totalité des livrables de la branche est validée.',
          },
          {
            label: 'Barre à 0% ou faible %',
            tone: 'warning',
            explanation: 'Dossier en phase d’initialisation ou nécessitant une relance de validation.',
          },
        ],
        renderVisual: () => (
          <div className="max-h-64 space-y-2 overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-4 text-xs text-slate-100">
            {d.branches.slice(0, 12).map((row) => (
              <div key={row.id} className="rounded border border-slate-800 bg-slate-950/60 px-3 py-2">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="truncate font-medium text-slate-200">{row.label}</span>
                  <span className="shrink-0 font-mono text-slate-400 tabular-nums">
                    {row.validated}/{row.total} ({row.percent}%)
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div className="h-full bg-blue-500" style={{ width: `${row.percent}%` }} />
                </div>
              </div>
            ))}
          </div>
        ),
      },
    ];
  }, [initialDescriptive]);

  return (
    <div
      ref={containerRef}
      className={
        isFullscreen
          ? 'fixed inset-0 z-[75] overflow-y-auto bg-slate-950 px-6 py-5 text-xs text-slate-100 shadow-2xl'
          : 'border-b border-slate-700/80 bg-slate-950/95 px-5 py-4 text-xs text-slate-100 shadow-lg'
      }
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-blue-400" aria-hidden="true" />
          <h3 className="font-display font-semibold text-white">
            Tableau de bord &amp; Gantt d&apos;avancement des travaux
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={scopeId}
            onChange={(e) => setScopeId(e.target.value)}
            className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-200 focus:outline-none"
          >
            {scopeOptions.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setShowDescriptiveStats(true)}
            className="inline-flex items-center gap-1.5 rounded border border-blue-500/60 bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-500 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Statistique descriptive</span>
          </button>
          {onOpenDashboard && (
            <button
              type="button"
              onClick={onOpenDashboard}
              className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BarChart3 className="h-3.5 w-3.5 text-indigo-400" aria-hidden="true" />
              <span>Dashboard</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowDashboardSettings(true)}
            title="Configurer les composants du tableau de bord"
            className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-slate-300" aria-hidden="true" />
            <span>
              Paramètres ({dashVisibleCount}/{dashTotalCount})
            </span>
          </button>
          <ThematicNavMenu
            compact
            align="right"
            surfaceTone="dark"
            workflowThemeId={workflowThemeId}
            overrideDestination={showDescriptiveStats ? 'plan-stats' : 'plan-dashboard'}
            onBeforeNavigate={() => {
              if (isFullscreen) {
                void toggleFullscreen();
              }
              onClose();
            }}
          />
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-pressed={isFullscreen}
            title={
              isFullscreen
                ? 'Quitter le mode plein écran (Échap)'
                : 'Afficher en plein écran'
            }
            className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{isFullscreen ? 'Quitter plein écran' : 'Plein écran'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le tableau de bord"
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {dashVisibleCount === 0 && (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-slate-800 bg-slate-900/60 py-8 text-center">
          <SlidersHorizontal className="h-5 w-5 text-slate-400" aria-hidden="true" />
          <p className="text-xs font-medium text-slate-200">
            Aucun composant affiché dans ce tableau de bord
          </p>
          <button
            type="button"
            onClick={() => setShowDashboardSettings(true)}
            className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700 cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Configurer les composants</span>
          </button>
        </div>
      )}

      {/* KPI Cards */}
      {isWidgetVisible('kpiCards') && (
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
        <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <FileText className="h-3.5 w-3.5 text-blue-400" />
            <span>Documents</span>
          </div>
          <div className="mt-1 font-mono text-base font-bold text-white tabular-nums">
            {stats.validated} / {stats.totalDocs}
          </div>
          <div className="mt-0.5 text-[10px] text-slate-400">{stats.percent}% validés</div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <MessageSquareWarning className="h-3.5 w-3.5 text-amber-400" />
            <span>Notes de revue</span>
          </div>
          <div className="mt-1 font-mono text-base font-bold text-amber-400 tabular-nums">
            {stats.openNotesCount}
          </div>
          <div className="mt-0.5 text-[10px] text-slate-400">
            {stats.resolvedNotesCount} levées
          </div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <Lock className="h-3.5 w-3.5 text-amber-300" />
            <span>Éléments verrouillés</span>
          </div>
          <div className="mt-1 font-mono text-base font-bold text-amber-300 tabular-nums">
            {stats.lockedCount}
          </div>
          <div className="mt-0.5 text-[10px] text-slate-400">protégés par PIN</div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <Clock className="h-3.5 w-3.5 text-red-400" />
            <span>Échéances échues</span>
          </div>
          <div className="mt-1 font-mono text-base font-bold text-red-400 tabular-nums">
            {stats.overdueCount}
          </div>
          <div className="mt-0.5 text-[10px] text-slate-400">en retard</div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
            <span>Sans revue manager</span>
          </div>
          <div className="mt-1 font-mono text-base font-bold text-amber-400 tabular-nums">
            {stats.unreviewedCount}
          </div>
          <div className="mt-0.5 text-[10px] text-slate-400">documents</div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <AlertCircle className="h-3.5 w-3.5 text-sky-400" />
            <span>Contenus vierges</span>
          </div>
          <div className="mt-1 font-mono text-base font-bold text-sky-400 tabular-nums">
            {stats.emptyDocsCount}
          </div>
          <div className="mt-0.5 text-[10px] text-slate-400">Word vides</div>
        </div>
      </div>
      )}

      {/* Progress Bar globale */}
      {isWidgetVisible('statusProgress') && (
      <div className="mt-3">
        <div className="mb-1 flex items-center justify-between text-[11px] text-slate-300">
          <span className="font-medium">Répartition des statuts de mission</span>
          <span className="font-mono tabular-nums">
            {stats.todo} à faire · {stats.inProgress} en cours · {stats.inReview} en revue ·{' '}
            {stats.validated} validés
          </span>
        </div>
        <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="bg-emerald-500 transition-all"
            style={{ width: `${stats.totalDocs ? (stats.validated / stats.totalDocs) * 100 : 0}%` }}
            title="Validés"
          />
          <div
            className="bg-amber-500 transition-all"
            style={{ width: `${stats.totalDocs ? (stats.inReview / stats.totalDocs) * 100 : 0}%` }}
            title="En revue"
          />
          <div
            className="bg-sky-500 transition-all"
            style={{ width: `${stats.totalDocs ? (stats.inProgress / stats.totalDocs) * 100 : 0}%` }}
            title="En cours"
          />
          <div
            className="bg-slate-600 transition-all"
            style={{ width: `${stats.totalDocs ? (stats.todo / stats.totalDocs) * 100 : 0}%` }}
            title="À faire"
          />
        </div>
      </div>
      )}

      {/* Gantt / Avancement par section/workflow */}
      {isWidgetVisible('branchGantt') && ganttRows.length > 0 && (
        <div className="mt-3.5">
          <div className="mb-1.5 text-[11px] font-medium text-slate-300">
            Gantt d&apos;avancement par branche
          </div>
          <div className={`${isFullscreen ? 'max-h-[60vh]' : 'max-h-36'} space-y-1.5 overflow-y-auto pr-1`}>
            {ganttRows.map((row) => (
              <div
                key={row.id}
                onClick={() => onJumpToNode(row.id)}
                className="group flex cursor-pointer items-center justify-between gap-3 rounded border border-slate-800 bg-slate-900/60 px-2.5 py-1.5 hover:border-blue-600/60 hover:bg-slate-800/80"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="truncate font-medium text-slate-200 group-hover:text-white">
                      {row.label}
                    </span>
                    <span className="shrink-0 font-mono text-[10px] text-slate-400 tabular-nums">
                      {row.validated}/{row.total} ({row.percent}%)
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full bg-blue-500 transition-all"
                      style={{ width: `${row.percent}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <DescriptiveStatsCarouselModal
        isOpen={showDescriptiveStats}
        onClose={() => setShowDescriptiveStats(false)}
        title="Tableau de bord & Gantt d'avancement des travaux"
        subtitle="Compréhension guidée des indicateurs initiaux, statuts et avancement par branche"
        slides={descriptiveStatsSlides}
        workflowThemeId={workflowThemeId}
        statsDestinationId="plan-stats"
      />

      <DashboardSettingsModal
        isOpen={showDashboardSettings}
        onClose={() => setShowDashboardSettings(false)}
        title="Avancement des travaux"
        widgets={AUDIT_STATS_WIDGETS}
        visibleMap={visibleMap}
        onToggleWidget={toggleWidget}
        onSetAllVisible={setAllVisible}
        onResetDefaults={resetDefaults}
        workflowThemeId={workflowThemeId}
      />
    </div>
  );
};
