import React, { useEffect, useId, useMemo, useState } from 'react';
import { BarChart3, BookOpen, Maximize2, Minimize2, SlidersHorizontal } from 'lucide-react';
import { DashboardSettingsModal } from '../../components/DashboardSettingsModal';
import {
  DescriptiveStatsCarouselModal,
  DescriptiveStatSlide,
} from '../../components/DescriptiveStatsCarouselModal';
import { ThematicNavMenu } from '../../components/ThematicNavMenu';
import {
  DashboardWidgetDef,
  useDashboardFullscreen,
  useDashboardWidgets,
} from '../../utils/dashboardVisibility';
import { getWorkflowTheme, type WorkflowThemeId } from '../../utils/workflowTheme';
import {
  CYCLES,
  DIRECTIONS,
  MOIS_LABELS,
  RISQUE_COLORS,
  RISQUE_LABELS,
  RISQUE_ORDER,
  STATUT_COLORS,
  STATUT_LABELS,
  STATUT_ORDER,
  THEMES,
  THEME_STORAGE_KEY,
} from './constants';
import { RECOS_DEMO } from './data';
import './recos.css';
import type { Reco, Risque, Statut, ThemeId } from './types';

export interface RecosDashboardProps {
  recos?: Reco[];
  today?: Date;
  className?: string;
  onOpenAnalyticsDashboard?: () => void;
  fullscreenNav?: React.ReactNode;
}

interface FilterState {
  statut: '' | Statut;
  risque: '' | Risque;
  direction: '' | number;
  cycle: '' | number;
  query: string;
}

interface EnrichedReco extends Reco {
  effDate: Date;
  late: boolean;
}

const VALID_THEME_IDS = new Set<string>(THEMES.map((t) => t.value));

const RECOS_DASHBOARD_WIDGETS: DashboardWidgetDef[] = [
  {
    id: 'kpis',
    label: 'Indicateurs clés (5 KPIs)',
    group: 'Synthèse',
    description: 'Nombre de recommandations, taux de réalisation, retards, critiques ouvertes et reports.',
  },
  {
    id: 'statusDonut',
    label: 'Répartition par statut (Anneau)',
    group: 'Graphiques',
    description: 'Diagramme en anneau interactif et légende cliquable par statut.',
  },
  {
    id: 'riskMatrix',
    label: 'Matrice Risque × Statut',
    group: 'Graphiques',
    description: 'Tableau croisé interactif entre niveau de risque et statut de mise en œuvre.',
  },
  {
    id: 'cycleBars',
    label: 'Avancement par cycle',
    group: 'Graphiques',
    description: 'Barres empilées filtrables par cycle d’audit.',
  },
  {
    id: 'directionBars',
    label: 'Avancement par direction',
    group: 'Graphiques',
    description: 'Barres empilées filtrables par direction responsable.',
  },
  {
    id: 'monthlyBars',
    label: 'Échéances par mois',
    group: 'Graphiques',
    description: 'Calendrier mensuel des échéances initiales ou reportées.',
  },
  {
    id: 'detailsTable',
    label: 'Détail des recommandations',
    group: 'Données',
    description: 'Tableau détaillé complet des recommandations filtrées.',
  },
];

function mapRecosThemeToWorkflowTheme(theme: ThemeId): WorkflowThemeId {
  switch (theme) {
    case 'dark':
      return 'sombre';
    case 'ocean':
      return 'bleu';
    case 'foret':
      return 'vert';
    case 'prune':
      return 'violet';
    case 'light':
      return 'blanc';
    case 'graphite':
    case 'bordeaux':
    case 'gris-fonce':
    case 'claire':
    case 'marron':
    case 'gris-clair':
    case 'noir':
    case 'gris-moyen':
    case 'noir-fonce':
      return theme;
    default:
      return 'clair';
  }
}

function parseIsoLocal(iso: string): Date {
  const parts = iso.split('-');
  if (parts.length === 3) {
    const year = Number(parts[0]);
    const month = Number(parts[1]);
    const day = Number(parts[2]);
    if (
      Number.isFinite(year) &&
      Number.isFinite(month) &&
      Number.isFinite(day)
    ) {
      return new Date(year, month - 1, day);
    }
  }
  const fallback = new Date(iso);
  if (Number.isNaN(fallback.getTime())) {
    return new Date(2025, 0, 1);
  }
  return new Date(
    fallback.getFullYear(),
    fallback.getMonth(),
    fallback.getDate()
  );
}

function formatIsoFr(iso?: string): string {
  if (!iso) return '–';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2].padStart(2, '0')}/${parts[1].padStart(2, '0')}/${parts[0]}`;
}

function normalizeMidnight(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function buildSlicePolygon(startPct: number, endPct: number): string {
  const span = endPct - startPct;
  if (span >= 99.9) {
    return 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)';
  }
  const steps = Math.max(4, Math.ceil(span / 4));
  const points: string[] = ['50% 50%'];
  for (let i = 0; i <= steps; i += 1) {
    const pct = startPct + (span * i) / steps;
    const rad = (pct / 100) * 2 * Math.PI - Math.PI / 2;
    const x = 50 + 55 * Math.cos(rad);
    const y = 50 + 55 * Math.sin(rad);
    points.push(`${x.toFixed(2)}% ${y.toFixed(2)}%`);
  }
  return `polygon(${points.join(', ')})`;
}

function readStoredTheme(): ThemeId {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY) ?? '';
    return VALID_THEME_IDS.has(raw) ? (raw as ThemeId) : '';
  } catch {
    return '';
  }
}

export const RecosDashboard: React.FC<RecosDashboardProps> = ({
  recos = RECOS_DEMO,
  today,
  className = '',
  onOpenAnalyticsDashboard,
  fullscreenNav,
}) => {
  const uid = useId();
  const [theme, setTheme] = useState<ThemeId>(() => readStoredTheme());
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
  } = useDashboardWidgets('recos-dashboard', RECOS_DASHBOARD_WIDGETS);
  const [filters, setFilters] = useState<FilterState>({
    statut: '',
    risque: '',
    direction: '',
    cycle: '',
    query: '',
  });

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors (private mode / blocked storage)
    }
  }, [theme]);

  const refDate = useMemo(
    () => normalizeMidnight(today ?? new Date()),
    [today]
  );

  const enrichedRecos = useMemo<EnrichedReco[]>(
    () =>
      recos.map((r) => {
        const effIso = r.report && r.report.trim() ? r.report : r.echeance;
        const effDate = parseIsoLocal(effIso);
        const late = r.statut !== 'R' && effDate < refDate;
        return {
          ...r,
          effDate,
          late,
        };
      }),
    [recos, refDate]
  );

  const directionKeys = useMemo(() => {
    const maxIndex = enrichedRecos.reduce(
      (max, r) => Math.max(max, r.direction),
      DIRECTIONS.length - 1
    );
    return Array.from({ length: maxIndex + 1 }, (_, i) => i);
  }, [enrichedRecos]);

  const cycleKeys = useMemo(() => {
    const maxIndex = enrichedRecos.reduce(
      (max, r) => Math.max(max, r.cycle),
      CYCLES.length - 1
    );
    return Array.from({ length: maxIndex + 1 }, (_, i) => i);
  }, [enrichedRecos]);

  const getDirectionName = (index: number): string =>
    DIRECTIONS[index] ?? `Direction ${index + 1}`;

  const getCycleName = (index: number): string =>
    CYCLES[index] ?? `Cycle ${index + 1}`;

  const queryLower = filters.query.trim().toLowerCase();

  const matchesFilters = useMemo(() => {
    return (
      r: EnrichedReco,
      skip?: 'statut' | 'risque' | 'direction' | 'cycle'
    ): boolean => {
      if (skip !== 'statut' && filters.statut && r.statut !== filters.statut) {
        return false;
      }
      if (skip !== 'risque' && filters.risque && r.risque !== filters.risque) {
        return false;
      }
      if (
        skip !== 'direction' &&
        filters.direction !== '' &&
        r.direction !== filters.direction
      ) {
        return false;
      }
      if (
        skip !== 'cycle' &&
        filters.cycle !== '' &&
        r.cycle !== filters.cycle
      ) {
        return false;
      }
      if (queryLower && !r.titre.toLowerCase().includes(queryLower)) {
        return false;
      }
      return true;
    };
  }, [filters.statut, filters.risque, filters.direction, filters.cycle, queryLower]);

  const filteredRecos = useMemo(
    () => enrichedRecos.filter((r) => matchesFilters(r)),
    [enrichedRecos, matchesFilters]
  );

  const kpis = useMemo(() => {
    const totalFiltered = filteredRecos.length;
    const denom = totalFiltered || 1;
    let done = 0;
    let late = 0;
    let critOpen = 0;
    let reported = 0;

    for (const r of filteredRecos) {
      if (r.statut === 'R') done += 1;
      if (r.late) late += 1;
      if (r.risque === 'C' && r.statut !== 'R') critOpen += 1;
      if (r.report && r.report.trim().length > 0) reported += 1;
    }

    return {
      totalFiltered,
      pctDone: Math.round((done / denom) * 100),
      done,
      late,
      critOpen,
      reported,
    };
  }, [filteredRecos]);

  const donutData = useMemo(() => {
    const denom = filteredRecos.length || 1;
    let acc = 0;
    const stops: string[] = [];
    const slices: Array<{
      statut: Statut;
      count: number;
      startPct: number;
      endPct: number;
      clipPath: string;
    }> = [];

    for (const st of STATUT_ORDER) {
      const count = filteredRecos.filter((r) => r.statut === st).length;
      const startPct = acc;
      acc += (count / denom) * 100;
      const endPct = acc;
      stops.push(`${STATUT_COLORS[st]} ${startPct}% ${endPct}%`);
      if (count > 0) {
        slices.push({
          statut: st,
          count,
          startPct,
          endPct,
          clipPath: buildSlicePolygon(startPct, endPct),
        });
      }
    }

    const legendItems = STATUT_ORDER.map((st) => ({
      statut: st,
      label: STATUT_LABELS[st],
      color: STATUT_COLORS[st],
      count: enrichedRecos.filter(
        (r) => matchesFilters(r, 'statut') && r.statut === st
      ).length,
    }));

    return {
      gradient: filteredRecos.length
        ? `conic-gradient(${stops.join(', ')})`
        : 'conic-gradient(var(--rd-bd) 0 100%)',
      slices,
      legendItems,
    };
  }, [enrichedRecos, filteredRecos, matchesFilters]);

  const matrixGrid = useMemo(() => {
    const base = enrichedRecos.filter(
      (r) =>
        (filters.direction === '' || r.direction === filters.direction) &&
        (filters.cycle === '' || r.cycle === filters.cycle) &&
        (!queryLower || r.titre.toLowerCase().includes(queryLower))
    );

    const grid: Record<Risque, Record<Statut, number>> = {
      C: { R: 0, A: 0, P: 0, N: 0 },
      J: { R: 0, A: 0, P: 0, N: 0 },
      O: { R: 0, A: 0, P: 0, N: 0 },
    };

    for (const r of base) {
      grid[r.risque][r.statut] += 1;
    }
    return grid;
  }, [enrichedRecos, filters.direction, filters.cycle, queryLower]);

  const cycleBars = useMemo(() => {
    const perCycle = cycleKeys.map((k) => {
      const items = enrichedRecos.filter(
        (r) => matchesFilters(r, 'cycle') && r.cycle === k
      );
      const segments = STATUT_ORDER.map((s) => ({
        statut: s,
        count: items.filter((r) => r.statut === s).length,
      }));
      return { key: k, name: getCycleName(k), total: items.length, segments };
    });

    const maxScale = Math.max(
      10,
      ...cycleKeys.map(
        (k) => enrichedRecos.filter((r) => r.cycle === k).length
      )
    );

    return {
      maxScale,
      rows: perCycle.filter((row) => row.total > 0 || filters.cycle !== ''),
    };
  }, [cycleKeys, enrichedRecos, filters.cycle, matchesFilters]);

  const directionBars = useMemo(() => {
    const maxScale = Math.max(
      1,
      ...directionKeys.map(
        (k) => enrichedRecos.filter((r) => r.direction === k).length
      )
    );

    const rows = directionKeys
      .map((k) => {
        const items = enrichedRecos.filter(
          (r) => matchesFilters(r, 'direction') && r.direction === k
        );
        const segments = STATUT_ORDER.map((s) => ({
          statut: s,
          count: items.filter((r) => r.statut === s).length,
        }));
        return {
          key: k,
          name: getDirectionName(k),
          total: items.length,
          segments,
        };
      })
      .filter((row) => row.total > 0 || filters.direction !== '');

    return { maxScale, rows };
  }, [directionKeys, enrichedRecos, filters.direction, matchesFilters]);

  const monthlyBars = useMemo(() => {
    const groups = new Map<
      number,
      { sortKey: number; label: string; items: EnrichedReco[] }
    >();

    for (const r of filteredRecos) {
      const year = r.effDate.getFullYear();
      const month = r.effDate.getMonth();
      const sortKey = year * 12 + month;
      const existing = groups.get(sortKey);
      if (existing) {
        existing.items.push(r);
      } else {
        groups.set(sortKey, {
          sortKey,
          label: `${MOIS_LABELS[month]} ${year}`,
          items: [r],
        });
      }
    }

    const sorted = Array.from(groups.values()).sort(
      (a, b) => a.sortKey - b.sortKey
    );
    const maxScale = Math.max(1, ...sorted.map((g) => g.items.length));

    return {
      maxScale,
      rows: sorted.map((g) => ({
        sortKey: g.sortKey,
        label: g.label,
        total: g.items.length,
        segments: STATUT_ORDER.map((s) => ({
          statut: s,
          count: g.items.filter((r) => r.statut === s).length,
        })),
      })),
    };
  }, [filteredRecos]);

  const toggleStatut = (st: Statut) => {
    setFilters((prev) => ({
      ...prev,
      statut: prev.statut === st ? '' : st,
    }));
  };

  const toggleDirection = (dir: number) => {
    setFilters((prev) => ({
      ...prev,
      direction: prev.direction === dir ? '' : dir,
    }));
  };

  const toggleCycle = (cy: number) => {
    setFilters((prev) => ({
      ...prev,
      cycle: prev.cycle === cy ? '' : cy,
    }));
  };

  const toggleMatrixCell = (rk: Risque, st: Statut) => {
    setFilters((prev) => {
      if (prev.risque === rk && prev.statut === st) {
        return { ...prev, risque: '', statut: '' };
      }
      return { ...prev, risque: rk, statut: st };
    });
  };

  const resetFilters = () => {
    setFilters({
      statut: '',
      risque: '',
      direction: '',
      cycle: '',
      query: '',
    });
  };

  const initialDescriptiveSlides = useMemo<DescriptiveStatSlide[]>(() => {
    const total = enrichedRecos.length;
    const denom = total || 1;
    let done = 0;
    let late = 0;
    let critOpen = 0;
    let reported = 0;
    enrichedRecos.forEach((r) => {
      if (r.statut === 'R') done += 1;
      if (r.late) late += 1;
      if (r.risque === 'C' && r.statut !== 'R') critOpen += 1;
      if (r.report && r.report.trim().length > 0) reported += 1;
    });
    const pctDone = Math.round((done / denom) * 100);

    const statusCounts = STATUT_ORDER.map((st) => ({
      statut: st,
      label: STATUT_LABELS[st],
      color: STATUT_COLORS[st],
      count: enrichedRecos.filter((r) => r.statut === st).length,
    }));

    const initMatrix: Record<Risque, Record<Statut, number>> = {
      C: { R: 0, A: 0, P: 0, N: 0 },
      J: { R: 0, A: 0, P: 0, N: 0 },
      O: { R: 0, A: 0, P: 0, N: 0 },
    };
    enrichedRecos.forEach((r) => {
      initMatrix[r.risque][r.statut] += 1;
    });

    const initCycles = cycleKeys
      .map((k) => ({
        key: k,
        name: getCycleName(k),
        total: enrichedRecos.filter((r) => r.cycle === k).length,
        done: enrichedRecos.filter((r) => r.cycle === k && r.statut === 'R').length,
      }))
      .filter((c) => c.total > 0);

    const initDirections = directionKeys
      .map((k) => ({
        key: k,
        name: getDirectionName(k),
        total: enrichedRecos.filter((r) => r.direction === k).length,
        done: enrichedRecos.filter((r) => r.direction === k && r.statut === 'R').length,
      }))
      .filter((d) => d.total > 0);

    return [
      {
        id: 'rd-kpi',
        category: 'Indicateurs clés · Vue exécutive',
        title: 'Bandeau des 5 Indicateurs Recos',
        natureDescription:
          'Cinq cartes de synthèse calculées sur les données initiales non filtrées du référentiel des recommandations.',
        whatItExplains:
          'Elles mesurent le stock total, le taux de réalisation (%), le nombre de retards sur échéance, les critiques encore ouvertes et les reports de délai.',
        liveSummary: [
          `${total} recommandation(s) au total · ${done} réalisée(s) soit ${pctDone}%.`,
          `${late} en retard (échéance dépassée non réalisée) · ${critOpen} critique(s) ouverte(s) · ${reported} report(s).`,
        ],
        interpretations: [
          {
            label: 'Taux de réalisation positif (+%)',
            tone: 'positive',
            explanation: 'Plus le pourcentage approche 100%, plus les plans d’action sont apurés.',
          },
          {
            label: 'En retard / Critiques ouvertes (> 0)',
            tone: 'critical',
            explanation: 'Exposition directe à des faiblesses majeures ou critiques non corrigées dans les délais.',
          },
          {
            label: 'Reports (> 0)',
            tone: 'warning',
            explanation: 'Indique des prolongations de délai initial : un volume élevé signale des blocages récurrents.',
          },
        ],
        renderVisual: () => (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 text-xs">
            <div className="rounded-lg border border-slate-200 bg-white p-3 text-slate-900">
              <div className="text-[11px] text-slate-500">Recommandations</div>
              <div className="mt-1 font-mono text-xl font-bold">{total}</div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-3 text-slate-900">
              <div className="text-[11px] text-slate-500">Taux de réalisation</div>
              <div className="mt-1 font-mono text-xl font-bold text-emerald-700">{pctDone}%</div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-3 text-slate-900">
              <div className="text-[11px] text-slate-500">En retard</div>
              <div className="mt-1 font-mono text-xl font-bold text-red-600">{late}</div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-3 text-slate-900">
              <div className="text-[11px] text-slate-500">Critiques ouvertes</div>
              <div className="mt-1 font-mono text-xl font-bold text-red-700">{critOpen}</div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-3 text-slate-900">
              <div className="text-[11px] text-slate-500">Reports</div>
              <div className="mt-1 font-mono text-xl font-bold text-amber-600">{reported}</div>
            </div>
          </div>
        ),
      },
      {
        id: 'rd-donut',
        category: 'Répartition par statut · Anneau',
        title: 'Répartition par statut',
        natureDescription:
          'Ventilation des recommandations initiales entre Réalisé, En attente, Reporté et Non réalisé.',
        whatItExplains:
          'Elle montre la proportion exacte de chaque statut et met en évidence les constats restant à traiter.',
        liveSummary: statusCounts.map(
          (s) => `${s.label} : ${s.count} (${Math.round((s.count / denom) * 100)}%)`
        ),
        interpretations: [
          {
            label: 'Réalisé',
            tone: 'positive',
            explanation: 'Recommandation mise en œuvre et clôturée.',
          },
          {
            label: 'En attente / Reporté',
            tone: 'warning',
            explanation: 'Traitement en cours ou échéance décalée.',
          },
          {
            label: 'Non réalisé',
            tone: 'critical',
            explanation: 'Absence de mise en œuvre : escalade requise.',
          },
        ],
        renderVisual: () => (
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-900 space-y-2">
            {statusCounts.map((s) => (
              <div key={s.statut} className="flex items-center justify-between rounded border border-slate-200 bg-slate-50 px-3 py-2">
                <span className="flex items-center gap-2 font-medium">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: s.color }} />
                  {s.label}
                </span>
                <span className="font-mono font-semibold tabular-nums">
                  {s.count} ({Math.round((s.count / denom) * 100)}%)
                </span>
              </div>
            ))}
          </div>
        ),
      },
      {
        id: 'rd-matrix',
        category: 'Analyse bivariée · Matrice',
        title: 'Matrice Risque × Statut',
        natureDescription:
          'Tableau croisé des niveaux de risque (Critique, Majeur, Modéré) et des statuts de réalisation.',
        whatItExplains:
          'Il isole les points critiques non réalisés afin de prioriser les relances de la Direction Générale.',
        liveSummary: [
          `Critiques non réalisées : ${initMatrix.C.N + initMatrix.C.P + initMatrix.C.A} sur ${initMatrix.C.N + initMatrix.C.P + initMatrix.C.A + initMatrix.C.R}.`,
        ],
        interpretations: [
          {
            label: 'Ligne Critique × Non réalisé / Reporté',
            tone: 'critical',
            explanation: 'Zone de risque maximal exigeant une action corrective immédiate.',
          },
          {
            label: 'Colonne Réalisé',
            tone: 'positive',
            explanation: 'Risque maîtrisé par exécution effective de la recommandation.',
          },
        ],
        renderVisual: () => (
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-900 overflow-x-auto">
            <table className="w-full border-separate border-spacing-1.5">
              <thead>
                <tr className="text-[11px] text-slate-500">
                  <th className="text-left">Risque</th>
                  {STATUT_ORDER.map((st) => (
                    <th key={st} className="text-center">{STATUT_LABELS[st]}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {RISQUE_ORDER.map((rk) => (
                  <tr key={rk}>
                    <td className="font-medium">{RISQUE_LABELS[rk]}</td>
                    {STATUT_ORDER.map((st) => (
                      <td
                        key={st}
                        className="rounded py-1.5 text-center font-mono font-bold text-white"
                        style={{
                          backgroundColor: RISQUE_COLORS[rk],
                          opacity: initMatrix[rk][st] > 0 ? 0.9 : 0.2,
                        }}
                      >
                        {initMatrix[rk][st]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ),
      },
      {
        id: 'rd-cycles-directions',
        category: 'Ventilation organisationnelle · Barres empilées',
        title: 'Avancement par Cycle et par Direction',
        natureDescription:
          'Barres de volume ventilées par statut pour chaque cycle d’audit et chaque direction responsable.',
        whatItExplains:
          'Elles comparent la charge et le taux d’apurement entre processus et entités.',
        liveSummary: [
          `${initCycles.length} cycle(s) et ${initDirections.length} direction(s) analysés.`,
        ],
        interpretations: [
          {
            label: 'Dominante verte sur un cycle/direction',
            tone: 'positive',
            explanation: 'Forte maturité de clôture sur ce périmètre.',
          },
          {
            label: 'Dominante rouge/orange',
            tone: 'critical',
            explanation: 'Concentration de retards ou reports sur cette entité.',
          },
        ],
        renderVisual: () => (
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-900 space-y-2 max-h-60 overflow-y-auto">
            {initDirections.map((d) => (
              <div key={d.key} className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5">
                <span className="truncate font-medium">{d.name}</span>
                <span className="shrink-0 font-mono tabular-nums">
                  {d.done}/{d.total} réalisées ({Math.round((d.done / (d.total || 1)) * 100)}%)
                </span>
              </div>
            ))}
          </div>
        ),
      },
    ];
  }, [cycleKeys, directionKeys, enrichedRecos]);

  const themeAttr = theme === '' ? undefined : theme;
  const modalThemeId = mapRecosThemeToWorkflowTheme(theme);
  const showRow1 =
    isWidgetVisible('statusDonut') ||
    isWidgetVisible('riskMatrix') ||
    isWidgetVisible('cycleBars');
  const showRow2 =
    isWidgetVisible('directionBars') || isWidgetVisible('monthlyBars');

  return (
    <div
      ref={containerRef}
      data-demo-id="recos-dashboard-root"
      className={`rd ${isFullscreen ? 'fixed inset-0 z-[75] overflow-y-auto' : ''} ${className}`.trim()}
      data-theme={themeAttr}
    >
      <header className="rd-header">
        <div>
          <h1 className="rd-title">Suivi des recommandations d’audit</h1>
          <small className="rd-sub">
            {recos.length} recommandations suivies · situation au{' '}
            {refDate.toLocaleDateString('fr-FR')}
          </small>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ThematicNavMenu
            compact
            align="right"
            surfaceTone={getWorkflowTheme(modalThemeId).isDarkSurface ? 'dark' : 'light'}
            overrideDestination={showDescriptiveStats ? 'recos-stats' : 'recos-table'}
            onBeforeNavigate={() => {
              if (isFullscreen) {
                void toggleFullscreen();
              }
            }}
          />
          <button
            type="button"
            className="rd-btn inline-flex items-center gap-1.5 font-semibold whitespace-nowrap shrink-0"
            onClick={() => setShowDescriptiveStats(true)}
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Statistique descriptive</span>
          </button>
          {onOpenAnalyticsDashboard && (
            <button
              type="button"
              className="rd-btn inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              onClick={onOpenAnalyticsDashboard}
            >
              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Dashboard Analytics</span>
            </button>
          )}
          <button
            type="button"
            className="rd-btn inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            onClick={() => setShowDashboardSettings(true)}
            title="Configurer les composants affichés"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Paramètres ({dashVisibleCount}/{dashTotalCount})
            </span>
          </button>
          <button
            type="button"
            className="rd-btn inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            onClick={() => void toggleFullscreen()}
            aria-pressed={isFullscreen}
            title={
              isFullscreen
                ? 'Quitter le mode plein écran (Échap)'
                : 'Afficher le dashboard en plein écran'
            }
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{isFullscreen ? 'Quitter plein écran' : 'Plein écran'}</span>
          </button>
        </div>

        <label className="rd-field rd-theme-field" htmlFor={`${uid}-theme`}>
          Thème du tableau de bord
          <select
            id={`${uid}-theme`}
            className="rd-control"
            value={theme}
            onChange={(e) => setTheme(e.target.value as ThemeId)}
          >
            {THEMES.map((opt) => (
              <option key={opt.value || 'auto'} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <div className="rd-filters">
          <label className="rd-field rd-field-search" htmlFor={`${uid}-search`}>
            Recherche
            <input
              id={`${uid}-search`}
              type="text"
              className="rd-control"
              placeholder="Mot de l’intitulé"
              value={filters.query}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, query: e.target.value }))
              }
            />
          </label>

          <label className="rd-field" htmlFor={`${uid}-statut`}>
            Statut
            <select
              id={`${uid}-statut`}
              className="rd-control"
              value={filters.statut}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  statut: e.target.value as '' | Statut,
                }))
              }
            >
              <option value="">Tous les statuts</option>
              {STATUT_ORDER.map((s) => (
                <option key={s} value={s}>
                  {STATUT_LABELS[s]}
                </option>
              ))}
            </select>
          </label>

          <label className="rd-field" htmlFor={`${uid}-risque`}>
            Niveau de risque
            <select
              id={`${uid}-risque`}
              className="rd-control"
              value={filters.risque}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  risque: e.target.value as '' | Risque,
                }))
              }
            >
              <option value="">Tous les risques</option>
              {RISQUE_ORDER.map((rk) => (
                <option key={rk} value={rk}>
                  {RISQUE_LABELS[rk]}
                </option>
              ))}
            </select>
          </label>

          <label className="rd-field" htmlFor={`${uid}-direction`}>
            Direction
            <select
              id={`${uid}-direction`}
              className="rd-control"
              value={filters.direction === '' ? '' : String(filters.direction)}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  direction:
                    e.target.value === '' ? '' : Number(e.target.value),
                }))
              }
            >
              <option value="">Toutes les directions</option>
              {directionKeys.map((i) => (
                <option key={i} value={String(i)}>
                  {getDirectionName(i)}
                </option>
              ))}
            </select>
          </label>

          <label className="rd-field" htmlFor={`${uid}-cycle`}>
            Cycle
            <select
              id={`${uid}-cycle`}
              className="rd-control"
              value={filters.cycle === '' ? '' : String(filters.cycle)}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  cycle: e.target.value === '' ? '' : Number(e.target.value),
                }))
              }
            >
              <option value="">Tous les cycles</option>
              {cycleKeys.map((i) => (
                <option key={i} value={String(i)}>
                  {getCycleName(i)}
                </option>
              ))}
            </select>
          </label>

          <button type="button" className="rd-btn" onClick={resetFilters}>
            Réinitialiser
          </button>
        </div>
      </header>

      <main className="rd-main">
        {dashVisibleCount === 0 && (
          <section className="rd-card flex flex-col items-center justify-center gap-3 py-10 text-center">
            <SlidersHorizontal className="h-6 w-6 opacity-60" aria-hidden="true" />
            <div>
              <h2 className="rd-h2 mb-1">Aucun composant dashboard affiché</h2>
              <p className="text-xs opacity-75">
                Ouvrez la fenêtre Paramètres pour sélectionner les blocs à afficher.
              </p>
            </div>
            <button
              type="button"
              className="rd-btn inline-flex items-center gap-1.5"
              onClick={() => setShowDashboardSettings(true)}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Configurer les composants</span>
            </button>
          </section>
        )}

        {/* 5 indicateurs */}
        {isWidgetVisible('kpis') && (
          <section className="rd-kpis" aria-label="Indicateurs clés">
            <div className="rd-card rd-kpi">
              <span className="rd-kpi-label">Recommandations</span>
              <b className="rd-kpi-val">{kpis.totalFiltered}</b>
              <span className="rd-kpi-sub">dans la sélection</span>
            </div>

            <div className="rd-card rd-kpi">
              <span className="rd-kpi-label">Taux de réalisation</span>
              <b className="rd-kpi-val">{kpis.pctDone}%</b>
              <span className="rd-kpi-sub">{kpis.done} réalisées</span>
            </div>

            <div className="rd-card rd-kpi">
              <span className="rd-kpi-label">En retard</span>
              <b className="rd-kpi-val">{kpis.late}</b>
              <span className="rd-kpi-sub">échéance dépassée, non réalisées</span>
            </div>

            <div className="rd-card rd-kpi">
              <span className="rd-kpi-label">Critiques ouvertes</span>
              <b className="rd-kpi-val">{kpis.critOpen}</b>
              <span className="rd-kpi-sub">risque critique non réalisé</span>
            </div>

            <div className="rd-card rd-kpi">
              <span className="rd-kpi-label">Reports</span>
              <b className="rd-kpi-val">{kpis.reported}</b>
              <span className="rd-kpi-sub">délai prolongé</span>
            </div>
          </section>
        )}

        {/* Ligne 1 : Anneau statuts, Matrice Risque x Statut, Avancement par cycle */}
        {showRow1 && (
          <section className="rd-grid" aria-label="Analyse par statut, risque et cycle">
            {isWidgetVisible('statusDonut') && (
              <div className="rd-card">
            <h2 className="rd-h2">Répartition par statut</h2>
            <div className="rd-dn">
              <div
                className="rd-ring"
                style={{ background: donutData.gradient }}
              >
                {donutData.slices.map((slice) => (
                  <button
                    key={slice.statut}
                    type="button"
                    className="rd-ring-slice"
                    style={{ clipPath: slice.clipPath }}
                    aria-label={`Filtrer par statut « ${STATUT_LABELS[slice.statut]} » (${slice.count})`}
                    aria-pressed={filters.statut === slice.statut}
                    title={`${STATUT_LABELS[slice.statut]} : ${slice.count}`}
                    onClick={() => toggleStatut(slice.statut)}
                  />
                ))}
                <i className="rd-ring-pct" aria-hidden="true">
                  {kpis.pctDone}%
                </i>
              </div>

              <div className="rd-lg">
                {donutData.legendItems.map((item) => {
                  const active = filters.statut === item.statut;
                  return (
                    <button
                      key={item.statut}
                      type="button"
                      className="rd-lg-btn"
                      aria-pressed={active}
                      onClick={() => toggleStatut(item.statut)}
                    >
                      <em
                        className="rd-lg-dot"
                        style={{ background: item.color }}
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                      <b>{item.count}</b>
                      {active && <span className="rd-chip">filtre ×</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
            )}

          {isWidgetVisible('riskMatrix') && (
          <div className="rd-card">
            <h2 className="rd-h2">Risque × statut</h2>
            <div className="rd-hm">
              <div className="rd-hm-h" />
              {STATUT_ORDER.map((s) => (
                <div key={s} className="rd-hm-h">
                  {STATUT_LABELS[s]}
                </div>
              ))}
              {RISQUE_ORDER.map((rk) => (
                <React.Fragment key={rk}>
                  <div className="rd-hm-row-h">{RISQUE_LABELS[rk]}</div>
                  {STATUT_ORDER.map((st) => {
                    const count = matrixGrid[rk][st];
                    const opacity = count
                      ? 0.25 + Math.min(count, 12) / 16
                      : 0.1;
                    const active =
                      filters.risque === rk && filters.statut === st;
                    return (
                      <button
                        key={`${rk}-${st}`}
                        type="button"
                        className="rd-hm-cell"
                        aria-pressed={active}
                        aria-label={`${RISQUE_LABELS[rk]} · ${STATUT_LABELS[st]} : ${count}`}
                        style={{
                          background: RISQUE_COLORS[rk],
                          opacity,
                          outline: active ? '2px solid var(--rd-tx)' : undefined,
                        }}
                        onClick={() => toggleMatrixCell(rk, st)}
                      >
                        {count}
                      </button>
                    );
                  })}
                </React.Fragment>
              ))}
            </div>
          </div>
          )}

          {isWidgetVisible('cycleBars') && (
          <div className="rd-card">
            <h2 className="rd-h2">Avancement par cycle</h2>
            <div>
              {cycleBars.rows.map((row) => {
                const active = filters.cycle === row.key;
                return (
                  <button
                    key={row.key}
                    type="button"
                    className="rd-bar"
                    aria-pressed={active}
                    onClick={() => toggleCycle(row.key)}
                  >
                    <span title={row.name}>{row.name}</span>
                    <div
                      className="rd-tr"
                      style={{
                        width: `${(row.total / cycleBars.maxScale) * 100}%`,
                        minWidth: '4px',
                      }}
                    >
                      {row.segments.map((seg) =>
                        seg.count ? (
                          <u
                            key={seg.statut}
                            className="rd-tr-seg"
                            style={{
                              flex: seg.count,
                              background: STATUT_COLORS[seg.statut],
                            }}
                            title={`${STATUT_LABELS[seg.statut]} : ${seg.count}`}
                          />
                        ) : null
                      )}
                    </div>
                    <b>{row.total}</b>
                  </button>
                );
              })}
            </div>
          </div>
          )}
        </section>
        )}

        {/* Ligne 2 : Avancement par direction et Échéances par mois */}
        {showRow2 && (
        <section className="rd-grid-wide" aria-label="Analyse par direction et échéances">
          {isWidgetVisible('directionBars') && (
          <div className="rd-card">
            <h2 className="rd-h2">Avancement par direction</h2>
            <div>
              {directionBars.rows.map((row) => {
                const active = filters.direction === row.key;
                return (
                  <button
                    key={row.key}
                    type="button"
                    className="rd-bar"
                    aria-pressed={active}
                    onClick={() => toggleDirection(row.key)}
                  >
                    <span title={row.name}>{row.name}</span>
                    <div
                      className="rd-tr"
                      style={{
                        width: `${(row.total / directionBars.maxScale) * 100}%`,
                        minWidth: '4px',
                      }}
                    >
                      {row.segments.map((seg) =>
                        seg.count ? (
                          <u
                            key={seg.statut}
                            className="rd-tr-seg"
                            style={{
                              flex: seg.count,
                              background: STATUT_COLORS[seg.statut],
                            }}
                            title={`${STATUT_LABELS[seg.statut]} : ${seg.count}`}
                          />
                        ) : null
                      )}
                    </div>
                    <b>{row.total}</b>
                  </button>
                );
              })}
            </div>
          </div>
          )}

          {isWidgetVisible('monthlyBars') && (
          <div className="rd-card">
            <h2 className="rd-h2">
              Échéances par mois (délai initial ou reporté)
            </h2>
            <div>
              {monthlyBars.rows.length === 0 ? (
                <p className="rd-empty">Aucune donnée</p>
              ) : (
                monthlyBars.rows.map((row) => (
                  <div key={row.sortKey} className="rd-bar-static">
                    <span>{row.label}</span>
                    <div
                      className="rd-tr"
                      style={{
                        width: `${(row.total / monthlyBars.maxScale) * 100}%`,
                      }}
                    >
                      {row.segments.map((seg) =>
                        seg.count ? (
                          <u
                            key={seg.statut}
                            className="rd-tr-seg"
                            style={{
                              flex: seg.count,
                              background: STATUT_COLORS[seg.statut],
                            }}
                            title={`${STATUT_LABELS[seg.statut]} : ${seg.count}`}
                          />
                        ) : null
                      )}
                    </div>
                    <b>{row.total}</b>
                  </div>
                ))
              )}
            </div>
          </div>
          )}
        </section>
        )}

        {/* Tableau détaillé */}
        {isWidgetVisible('detailsTable') && (
        <section className="rd-card" aria-label="Détail des recommandations">
          <h2 className="rd-h2">
            Détail des recommandations{' '}
            <span className="rd-cnt">({filteredRecos.length})</span>
          </h2>
          <div className="rd-tw">
            <table className="rd-table">
              <thead>
                <tr>
                  <th>N°</th>
                  <th>Recommandation</th>
                  <th>Cycle</th>
                  <th>Direction</th>
                  <th>Risque</th>
                  <th>Statut</th>
                  <th>Échéance</th>
                  <th>Report</th>
                </tr>
              </thead>
              <tbody>
                {filteredRecos.length === 0 ? (
                  <tr>
                    <td colSpan={8}>
                      Aucune recommandation ne correspond aux filtres.
                    </td>
                  </tr>
                ) : (
                  filteredRecos.map((r) => (
                    <tr key={r.n}>
                      <td>{r.n}</td>
                      <td>{r.titre}</td>
                      <td>{getCycleName(r.cycle)}</td>
                      <td>{getDirectionName(r.direction)}</td>
                      <td>
                        <span
                          className="rd-pill rd-pill-risk"
                          style={{ background: RISQUE_COLORS[r.risque] }}
                        >
                          {RISQUE_LABELS[r.risque]}
                        </span>
                      </td>
                      <td>
                        <span
                          className="rd-pill"
                          style={{ background: STATUT_COLORS[r.statut] }}
                        >
                          {STATUT_LABELS[r.statut]}
                        </span>
                      </td>
                      <td className={r.late && !r.report ? 'rd-late' : undefined}>
                        {formatIsoFr(r.echeance)}
                      </td>
                      <td className={r.late && r.report ? 'rd-late' : undefined}>
                        {r.report ? formatIsoFr(r.report) : '–'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
        )}
      </main>

      <DescriptiveStatsCarouselModal
        isOpen={showDescriptiveStats}
        onClose={() => setShowDescriptiveStats(false)}
        title="Tableau Recos"
        subtitle="Compréhension guidée des indicateurs initiaux, statuts et matrices risque × statut"
        slides={initialDescriptiveSlides}
        statsDestinationId="recos-stats"
      />

      <DashboardSettingsModal
        isOpen={showDashboardSettings}
        onClose={() => setShowDashboardSettings(false)}
        title="Suivi des Recommandations"
        widgets={RECOS_DASHBOARD_WIDGETS}
        visibleMap={visibleMap}
        onToggleWidget={toggleWidget}
        onSetAllVisible={setAllVisible}
        onResetDefaults={resetDefaults}
        workflowThemeId={modalThemeId}
      />
    </div>
  );
};
