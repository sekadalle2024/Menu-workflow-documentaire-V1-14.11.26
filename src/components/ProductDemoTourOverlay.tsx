import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Crosshair,
  FolderTree,
  Layers,
  LayoutPanelLeft,
  Maximize2,
  Minimize2,
  PanelLeft,
  PanelRight,
  PanelTop,
  Search,
  Sparkles,
  Table2,
  Target,
  X,
} from 'lucide-react';
import {
  PRODUCT_DEMO_BUCKET_LABELS,
  PRODUCT_DEMO_CATALOG,
  PRODUCT_DEMO_KIND_LABELS,
} from '../data/productDemoCatalog';
import { ActiveWorkspaceTab } from '../types/dossier';
import {
  ProductDemoDockPosition,
  ProductDemoEntry,
  ProductDemoGroupBucket,
} from '../types/productDemo';

interface ProductDemoTourOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  activeTab: ActiveWorkspaceTab;
  isRightMenuOpen: boolean;
  onNavigateForDemo: (
    tab: ActiveWorkspaceTab,
    openRightMenu?: boolean
  ) => void;
}

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface FloatingBox {
  top: number;
  left: number;
  width: number;
  height: number;
  side: 'left' | 'right' | 'top' | 'bottom' | 'fullscreen';
}

interface AccordionBlock {
  id: string;
  title: string;
  content: string | string[];
  badge?: string;
}

const BUCKET_ORDER: ProductDemoGroupBucket[] = [
  'pages',
  'special',
  'workflows',
  'mission-steps',
];

function computeEntryDepth(
  entry: ProductDemoEntry,
  byId: Map<string, ProductDemoEntry>
): number {
  let depth = 0;
  let cur: ProductDemoEntry | undefined = entry;
  const visited = new Set<string>();
  while (cur?.parentId && !visited.has(cur.id)) {
    visited.add(cur.id);
    cur = byId.get(cur.parentId);
    if (cur) depth += 1;
  }
  return Math.min(depth, 3);
}

function rectIntersectionArea(
  a: { left: number; top: number; width: number; height: number },
  b: { left: number; top: number; width: number; height: number }
): number {
  const xOverlap = Math.max(
    0,
    Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left)
  );
  const yOverlap = Math.max(
    0,
    Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top)
  );
  return xOverlap * yOverlap;
}

function clamp(val: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.min(Math.max(val, min), max);
}

function computeUnifiedFloatingBox(params: {
  winW: number;
  winH: number;
  targetRect: SpotlightRect | null;
  dockPosition: ProductDemoDockPosition;
  autoPosition: boolean;
  isExplorerOpen: boolean;
  isFullscreen: boolean;
  isFullPageNoBlur: boolean;
}): FloatingBox {
  const {
    winW,
    winH,
    targetRect,
    dockPosition,
    autoPosition,
    isExplorerOpen,
    isFullscreen,
    isFullPageNoBlur,
  } = params;

  const M = 14;
  if (isFullscreen) {
    return {
      left: M,
      top: M,
      width: Math.max(300, winW - M * 2),
      height: Math.max(300, winH - M * 2),
      side: 'fullscreen',
    };
  }

  const showTwoCols = isExplorerOpen && winW >= 780;
  const desiredSideW = showTwoCols
    ? clamp(Math.round(winW * 0.44), 560, 720)
    : clamp(Math.round(winW * 0.27), 330, 460);
  const desiredSideH = clamp(
    Math.round(winH * 0.66),
    Math.min(420, winH - M * 2),
    Math.round(winH * 0.75)
  );

  const desiredTopBottomW = showTwoCols
    ? clamp(Math.round(winW * 0.56), 580, 760)
    : clamp(Math.round(winW * 0.48), 380, 620);
  const desiredTopBottomH = clamp(
    Math.round(winH * 0.5),
    Math.min(340, winH - M * 2),
    Math.round(winH * 0.62)
  );

  // Sans cible précise (vue Page complète) ou sans rectangle détecté
  if (isFullPageNoBlur || !targetRect) {
    if (dockPosition === 'top') {
      const w = Math.min(desiredTopBottomW, winW - M * 2);
      const h = Math.min(desiredTopBottomH, winH - M * 2);
      return {
        left: Math.round((winW - w) / 2),
        top: M,
        width: w,
        height: h,
        side: 'top',
      };
    }
    const w = Math.min(desiredSideW, winW - M * 2);
    const h = Math.min(desiredSideH, winH - M * 2);
    return {
      left: dockPosition === 'left' ? M : Math.max(M, winW - M - w),
      top: Math.round((winH - h) / 2),
      width: w,
      height: h,
      side: dockPosition === 'left' ? 'left' : 'right',
    };
  }

  const GAP = 14;
  const targetCenterX = targetRect.left + targetRect.width / 2;
  const targetCenterY = targetRect.top + targetRect.height / 2;

  const minSideW = showTwoCols ? 440 : 300;
  const minSideH = 310;
  const minTBW = showTwoCols ? 460 : 320;
  const minTBH = 290;

  const availRight = winW - M - (targetRect.left + targetRect.width + GAP);
  const availLeft = targetRect.left - GAP - M;
  const availBottom = winH - M - (targetRect.top + targetRect.height + GAP);
  const availTop = targetRect.top - GAP - M;

  const candidates: Array<{
    side: 'right' | 'left' | 'bottom' | 'top';
    box: FloatingBox;
    fitsComfortably: boolean;
  }> = [];

  // 1. Droite de l'élément ciblé
  {
    const maxW = Math.min(desiredSideW, winW - M * 2);
    const w =
      availRight >= minSideW
        ? Math.min(maxW, availRight)
        : Math.min(maxW, winW - M * 2);
    const left =
      availRight >= minSideW
        ? targetRect.left + targetRect.width + GAP
        : Math.max(M, winW - M - w);
    const h = Math.min(desiredSideH, winH - M * 2);
    const top = clamp(Math.round(targetCenterY - h / 2), M, winH - M - h);
    candidates.push({
      side: 'right',
      box: { left, top, width: w, height: h, side: 'right' },
      fitsComfortably: availRight >= minSideW && h >= minSideH,
    });
  }

  // 2. Gauche de l'élément ciblé
  {
    const maxW = Math.min(desiredSideW, winW - M * 2);
    const w =
      availLeft >= minSideW
        ? Math.min(maxW, availLeft)
        : Math.min(maxW, winW - M * 2);
    const left =
      availLeft >= minSideW
        ? Math.max(M, targetRect.left - GAP - w)
        : M;
    const h = Math.min(desiredSideH, winH - M * 2);
    const top = clamp(Math.round(targetCenterY - h / 2), M, winH - M - h);
    candidates.push({
      side: 'left',
      box: { left, top, width: w, height: h, side: 'left' },
      fitsComfortably: availLeft >= minSideW && h >= minSideH,
    });
  }

  // 3. Dessous de l'élément ciblé
  {
    const w = Math.min(desiredTopBottomW, winW - M * 2);
    const h =
      availBottom >= minTBH
        ? Math.min(desiredTopBottomH, availBottom)
        : Math.min(desiredTopBottomH, winH - M * 2);
    const top =
      availBottom >= minTBH
        ? targetRect.top + targetRect.height + GAP
        : Math.max(M, winH - M - h);
    const left = clamp(Math.round(targetCenterX - w / 2), M, winW - M - w);
    candidates.push({
      side: 'bottom',
      box: { left, top, width: w, height: h, side: 'bottom' },
      fitsComfortably: availBottom >= minTBH && w >= minTBW,
    });
  }

  // 4. Dessus de l'élément ciblé
  {
    const w = Math.min(desiredTopBottomW, winW - M * 2);
    const h =
      availTop >= minTBH
        ? Math.min(desiredTopBottomH, availTop)
        : Math.min(desiredTopBottomH, winH - M * 2);
    const top =
      availTop >= minTBH ? Math.max(M, targetRect.top - GAP - h) : M;
    const left = clamp(Math.round(targetCenterX - w / 2), M, winW - M - w);
    candidates.push({
      side: 'top',
      box: { left, top, width: w, height: h, side: 'top' },
      fitsComfortably: availTop >= minTBH && w >= minTBW,
    });
  }

  // Si Auto désactivé, respecter la préférence G/H/D telle quelle
  if (!autoPosition) {
    const manualSide = dockPosition;
    const matched = candidates.find((c) => c.side === manualSide);
    if (matched) return matched.box;
  }

  // En mode Auto : préférer d'abord le côté choisi s'il n'y a aucun recouvrement
  const preferredOrder: Array<'right' | 'left' | 'bottom' | 'top'> =
    dockPosition === 'left'
      ? ['left', 'right', 'bottom', 'top']
      : dockPosition === 'top'
      ? ['top', 'bottom', 'right', 'left']
      : ['right', 'left', 'bottom', 'top'];

  const scored = candidates.map((c) => {
    const overlap = rectIntersectionArea(c.box, targetRect);
    const area = c.box.width * c.box.height;
    const prefRank = preferredOrder.indexOf(c.side);
    return { ...c, overlap, area, prefRank };
  });

  // 1) Préférer un candidat avec zéro chevauchement et confortable, dans l'ordre de préférence
  const zeroOverlapComfort = scored
    .filter((s) => s.overlap === 0 && s.fitsComfortably)
    .sort((a, b) => a.prefRank - b.prefRank);
  if (zeroOverlapComfort.length > 0) {
    return zeroOverlapComfort[0].box;
  }

  // 2) Tout candidat avec zéro chevauchement (même plus compact)
  const zeroOverlapAny = scored
    .filter((s) => s.overlap === 0)
    .sort((a, b) => b.area - a.area || a.prefRank - b.prefRank);
  if (zeroOverlapAny.length > 0) {
    return zeroOverlapAny[0].box;
  }

  // 3) Si une très grande cible occupe presque tout l'écran, tenter un placement compact dans la zone libre maximale
  const bestAlt = scored.sort(
    (a, b) => a.overlap - b.overlap || a.prefRank - b.prefRank
  )[0];
  return bestAlt.box;
}

export const ProductDemoTourOverlay: React.FC<ProductDemoTourOverlayProps> = ({
  isOpen,
  onClose,
  activeTab,
  isRightMenuOpen,
  onNavigateForDemo,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [dockPosition, setDockPosition] =
    useState<ProductDemoDockPosition>('right');
  const [autoPosition, setAutoPosition] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isExplorerOpen, setIsExplorerOpen] = useState(true);
  const [isPickerActive, setIsPickerActive] = useState(true);
  const [explorerQuery, setExplorerQuery] = useState('');
  const [openBuckets, setOpenBuckets] = useState<Set<ProductDemoGroupBucket>>(
    () => new Set<ProductDemoGroupBucket>(BUCKET_ORDER)
  );
  const [expandedSections, setExpandedSections] = useState<Set<string>>(
    () =>
      new Set<string>([
        'nom',
        'description',
        'pourquoi',
        'fonctionnement',
        'correlation',
      ])
  );
  const [targetRect, setTargetRect] = useState<SpotlightRect | null>(null);
  const [hoverRect, setHoverRect] = useState<SpotlightRect | null>(null);
  const [hoverLabel, setHoverLabel] = useState<string>('');
  const [viewportSize, setViewportSize] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1440,
    height: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));

  useEffect(() => {
    const onResize = () => {
      setViewportSize({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const byId = useMemo(() => {
    const map = new Map<string, ProductDemoEntry>();
    PRODUCT_DEMO_CATALOG.forEach((e) => map.set(e.id, e));
    return map;
  }, []);

  const activeEntry =
    PRODUCT_DEMO_CATALOG[activeIndex] ?? PRODUCT_DEMO_CATALOG[0];

  const isFullPageNoBlur = activeEntry?.kind === 'page';

  // Synchroniser onglet + tiroir si l'élément sélectionné le nécessite
  const syncAppSurfaceForEntry = useCallback(
    (entry: ProductDemoEntry) => {
      const nextTab = entry.requiredTab ?? activeTab;
      const needTabSwitch = entry.requiredTab && entry.requiredTab !== activeTab;
      const needRightToggle =
        typeof entry.requiresRightMenu === 'boolean' &&
        entry.requiresRightMenu !== isRightMenuOpen;
      if (needTabSwitch || needRightToggle) {
        onNavigateForDemo(nextTab, entry.requiresRightMenu);
      }
    },
    [activeTab, isRightMenuOpen, onNavigateForDemo]
  );

  const selectEntryByIndex = useCallback(
    (idx: number) => {
      const clamped =
        (idx + PRODUCT_DEMO_CATALOG.length) % PRODUCT_DEMO_CATALOG.length;
      const entry = PRODUCT_DEMO_CATALOG[clamped];
      setActiveIndex(clamped);
      if (entry) {
        syncAppSurfaceForEntry(entry);
      }
    },
    [syncAppSurfaceForEntry]
  );

  // Mesurer le rectangle cible dans le DOM (avec léger polling après changement d'onglet)
  useEffect(() => {
    if (!isOpen || !activeEntry) {
      setTargetRect(null);
      return;
    }

    if (activeEntry.kind === 'page' || !activeEntry.targetSelector) {
      setTargetRect(null);
      return;
    }

    const measure = () => {
      const sel = activeEntry.targetSelector;
      if (!sel) {
        setTargetRect(null);
        return;
      }
      const el = document.querySelector(sel) as HTMLElement | null;
      if (!el) {
        setTargetRect(null);
        return;
      }
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) {
        setTargetRect(null);
        return;
      }
      const pad = 6;
      setTargetRect({
        top: Math.max(0, r.top - pad),
        left: Math.max(0, r.left - pad),
        width: Math.min(window.innerWidth, r.width + pad * 2),
        height: Math.min(window.innerHeight, r.height + pad * 2),
      });
    };

    measure();
    const t1 = window.setTimeout(measure, 120);
    const t2 = window.setTimeout(measure, 320);

    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [isOpen, activeEntry, activeTab, isRightMenuOpen]);

  // Raccourcis clavier (Flèches Précédent / Suivant / Échap)
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') {
        if (e.key === 'Escape') {
          onClose();
        }
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        selectEntryByIndex(activeIndex + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        selectEntryByIndex(activeIndex - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, activeIndex, onClose, selectEntryByIndex]);

  // Sélecteur interactif DOM en phase de capture : expliquer tout élément cliqué à l'écran
  const findMatchingDemoEntryForDomNode = useCallback(
    (startEl: HTMLElement | null): { entry: ProductDemoEntry; el: HTMLElement } | null => {
      let node: HTMLElement | null = startEl;
      while (node && node !== document.body) {
        if (node.dataset?.demoOverlayUi === 'true') return null;
        for (const entry of PRODUCT_DEMO_CATALOG) {
          if (entry.kind === 'page' || !entry.targetSelector) continue;
          try {
            if (node.matches(entry.targetSelector)) {
              return { entry, el: node };
            }
          } catch {
            // ignore invalid selector
          }
        }
        node = node.parentElement;
      }
      return null;
    },
    []
  );

  useEffect(() => {
    if (!isOpen || !isPickerActive) {
      setHoverRect(null);
      setHoverLabel('');
      return;
    }

    const handleMouseMove = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || target.closest('[data-demo-overlay-ui="true"]')) {
        setHoverRect(null);
        setHoverLabel('');
        return;
      }
      const matched = findMatchingDemoEntryForDomNode(target);
      if (!matched) {
        setHoverRect(null);
        setHoverLabel('');
        return;
      }
      const r = matched.el.getBoundingClientRect();
      setHoverRect({
        top: r.top,
        left: r.left,
        width: r.width,
        height: r.height,
      });
      setHoverLabel(matched.entry.title);
    };

    const handleCaptureClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || target.closest('[data-demo-overlay-ui="true"]')) return;
      const matched = findMatchingDemoEntryForDomNode(target);
      if (matched) {
        e.preventDefault();
        e.stopPropagation();
        const foundIdx = PRODUCT_DEMO_CATALOG.findIndex(
          (item) => item.id === matched.entry.id
        );
        if (foundIdx >= 0) {
          selectEntryByIndex(foundIdx);
        }
      }
    };

    document.addEventListener('mousemove', handleMouseMove, true);
    document.addEventListener('click', handleCaptureClick, true);
    return () => {
      document.removeEventListener('mousemove', handleMouseMove, true);
      document.removeEventListener('click', handleCaptureClick, true);
    };
  }, [isOpen, isPickerActive, findMatchingDemoEntryForDomNode, selectEntryByIndex]);

  const accordionBlocks: AccordionBlock[] = useMemo(() => {
    if (!activeEntry) return [];
    const blocks: AccordionBlock[] = [
      {
        id: 'nom',
        title: 'Nom',
        badge: PRODUCT_DEMO_KIND_LABELS[activeEntry.kind],
        content: activeEntry.nom,
      },
      {
        id: 'description',
        title: 'Description',
        content: activeEntry.description,
      },
      {
        id: 'pourquoi',
        title: 'Pourquoi',
        content: activeEntry.pourquoi,
      },
      {
        id: 'fonctionnement',
        title: 'Fonctionnement',
        content: activeEntry.fonctionnement,
      },
      {
        id: 'correlation',
        title: 'Composants en corrélation',
        badge: String(activeEntry.composantsEnCorrelation.length),
        content: activeEntry.composantsEnCorrelation,
      },
    ];
    if (activeEntry.categorieEtRole) {
      blocks.push({
        id: 'categorie',
        title: 'Catégorie & Rôle',
        content: activeEntry.categorieEtRole,
      });
    }
    if (activeEntry.boutonsActionsCles && activeEntry.boutonsActionsCles.length > 0) {
      blocks.push({
        id: 'boutons',
        title: 'Boutons & actions clés',
        badge: String(activeEntry.boutonsActionsCles.length),
        content: activeEntry.boutonsActionsCles,
      });
    }
    if (activeEntry.tablesIncluses && activeEntry.tablesIncluses.length > 0) {
      blocks.push({
        id: 'tables',
        title: 'Tables incluses dans l’étape',
        badge: `${activeEntry.tablesIncluses.length} table(s)`,
        content: activeEntry.tablesIncluses,
      });
    }
    return blocks;
  }, [activeEntry]);

  const filteredCatalogByBucket = useMemo(() => {
    const q = explorerQuery.trim().toLowerCase();
    const grouped: Record<ProductDemoGroupBucket, ProductDemoEntry[]> = {
      pages: [],
      special: [],
      workflows: [],
      'mission-steps': [],
    };
    PRODUCT_DEMO_CATALOG.forEach((entry) => {
      if (
        q &&
        !`${entry.title} ${entry.nom} ${entry.description} ${PRODUCT_DEMO_KIND_LABELS[entry.kind]}`
          .toLowerCase()
          .includes(q)
      ) {
        return;
      }
      grouped[entry.bucket].push(entry);
    });
    return grouped;
  }, [explorerQuery]);

  const floatingBox = useMemo(
    () =>
      computeUnifiedFloatingBox({
        winW: viewportSize.width,
        winH: viewportSize.height,
        targetRect,
        dockPosition,
        autoPosition,
        isExplorerOpen,
        isFullscreen,
        isFullPageNoBlur,
      }),
    [
      viewportSize.width,
      viewportSize.height,
      targetRect,
      dockPosition,
      autoPosition,
      isExplorerOpen,
      isFullscreen,
      isFullPageNoBlur,
    ]
  );

  if (!isOpen || !activeEntry) return null;

  const toggleSection = (id: string) => {
    setExpandedSections((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allExpanded = accordionBlocks.every((b) => expandedSections.has(b.id));
  const toggleAllSections = () => {
    if (allExpanded) {
      setExpandedSections(new Set(['nom', 'description']));
    } else {
      setExpandedSections(new Set(accordionBlocks.map((b) => b.id)));
    }
  };

  const toggleBucket = (bucket: ProductDemoGroupBucket) => {
    setOpenBuckets((prev) => {
      const next = new Set(prev);
      if (next.has(bucket)) next.delete(bucket);
      else next.add(bucket);
      return next;
    });
  };

  const parentBreadcrumb = activeEntry.parentId
    ? byId.get(activeEntry.parentId)?.title
    : undefined;

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label="Product Demo Tour — Visite guidée interactive"
      className="pointer-events-none fixed inset-0 z-[120]"
    >
      {/* 1. Fond flouté en 4 quadrants autour de l'élément présenté (AUCUN flou pour une Page complète) */}
      {!isFullPageNoBlur && targetRect && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0">
          {/* Quadrant Haut */}
          <div
            className="fixed right-0 left-0 top-0 bg-black/55 backdrop-blur-[5px] transition-all duration-200"
            style={{ height: `${Math.max(0, targetRect.top)}px` }}
          />
          {/* Quadrant Bas */}
          <div
            className="fixed right-0 bottom-0 left-0 bg-black/55 backdrop-blur-[5px] transition-all duration-200"
            style={{
              top: `${Math.min(viewportSize.height, targetRect.top + targetRect.height)}px`,
            }}
          />
          {/* Quadrant Gauche */}
          <div
            className="fixed left-0 bg-black/55 backdrop-blur-[5px] transition-all duration-200"
            style={{
              top: `${targetRect.top}px`,
              height: `${targetRect.height}px`,
              width: `${Math.max(0, targetRect.left)}px`,
            }}
          />
          {/* Quadrant Droit */}
          <div
            className="fixed right-0 bg-black/55 backdrop-blur-[5px] transition-all duration-200"
            style={{
              top: `${targetRect.top}px`,
              height: `${targetRect.height}px`,
              left: `${targetRect.left + targetRect.width}px`,
            }}
          />
          {/* Anneau de mise en évidence net autour de l'élément présenté */}
          <div
            className="fixed rounded-xl border-2 border-amber-400 shadow-[0_0_0_4px_rgba(251,191,36,0.22),0_12px_36px_rgba(0,0,0,0.45)] transition-all duration-200"
            style={{
              top: `${targetRect.top}px`,
              left: `${targetRect.left}px`,
              width: `${targetRect.width}px`,
              height: `${targetRect.height}px`,
            }}
          />
        </div>
      )}

      {/* Surbrillance légère au survol lors du mode Sélecteur interactif DOM */}
      {isPickerActive && hoverRect && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-[121] rounded-lg border-2 border-dashed border-sky-400 bg-sky-400/10"
          style={{
            top: `${hoverRect.top}px`,
            left: `${hoverRect.left}px`,
            width: `${hoverRect.width}px`,
            height: `${hoverRect.height}px`,
          }}
        >
          {hoverLabel && (
            <span className="absolute -top-6 left-0 rounded border border-[#3B3D40] bg-[#222325] px-2 py-0.5 text-[10px] font-semibold text-sky-300 shadow whitespace-nowrap">
              Cliquer pour expliquer : {hoverLabel}
            </span>
          )}
        </div>
      )}

      {/* 2. Fenêtre unifiée : Sommaire à gauche + Rubriques/Explication à droite, repositionnement automatique */}
      <section
        data-demo-overlay-ui="true"
        aria-label={`Visite guidée : ${activeEntry.title}`}
        style={{
          left: `${floatingBox.left}px`,
          top: `${floatingBox.top}px`,
          width: `${floatingBox.width}px`,
          height: `${floatingBox.height}px`,
        }}
        className="pointer-events-auto fixed z-[130] flex flex-col overflow-hidden rounded-2xl border border-[#3B3D40] bg-[#222325] text-[#F1F2F4] shadow-[0_28px_72px_rgba(0,0,0,0.68)] transition-all duration-200 md:flex-row"
      >
        {/* Colonne gauche : Sommaire (Explorateur Démo) */}
        {isExplorerOpen && (
          <aside
            aria-label="Sommaire du Product Demo Tour"
            className="flex h-[38%] w-full shrink-0 flex-col border-b border-[#34363A] bg-[#1D1E20] md:h-full md:w-[248px] md:border-r md:border-b-0"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#34363A] px-3.5 py-3">
              <div className="flex min-w-0 items-center gap-2">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#3B3D40] bg-[#2B2C2E] text-amber-400">
                  <FolderTree className="h-3.5 w-3.5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold">
                    Sommaire Démo
                  </div>
                  <div className="text-[10px] text-[#9CA3AF] tabular-nums">
                    {PRODUCT_DEMO_CATALOG.length} éléments du projet
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsExplorerOpen(false)}
                title="Replier le sommaire"
                aria-label="Masquer le sommaire"
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#3B3D40] bg-[#2B2C2E] text-[#D1D5DB] hover:bg-[#35373B] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="border-b border-[#34363A] px-3 py-2">
              <label className="flex items-center gap-2 rounded-lg border border-[#3B3D40] bg-[#161719] px-2.5 py-1.5 text-xs">
                <Search className="h-3.5 w-3.5 shrink-0 text-[#9CA3AF]" aria-hidden="true" />
                <input
                  type="text"
                  value={explorerQuery}
                  onChange={(e) => setExplorerQuery(e.target.value)}
                  placeholder="Filtrer pages, workflows..."
                  className="min-w-0 flex-1 bg-transparent text-xs text-[#F1F2F4] placeholder:text-[#6B7280] focus:outline-none"
                />
              </label>
            </div>

            <nav className="wf-context-scroll flex-1 space-y-2 overflow-y-auto p-2.5 text-xs">
              {BUCKET_ORDER.map((bucket) => {
                const items = filteredCatalogByBucket[bucket];
                if (items.length === 0) return null;
                const bucketOpen =
                  explorerQuery.trim().length > 0 || openBuckets.has(bucket);
                return (
                  <div
                    key={bucket}
                    className="rounded-xl border border-[#34363A] bg-[#252629]/80 p-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => toggleBucket(bucket)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-[11px] font-semibold text-[#E5E7EB] hover:bg-[#323438] cursor-pointer"
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        {bucketOpen ? (
                          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#9CA3AF]" aria-hidden="true" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#9CA3AF]" aria-hidden="true" />
                        )}
                        <span className="truncate">
                          {PRODUCT_DEMO_BUCKET_LABELS[bucket]}
                        </span>
                      </span>
                      <span className="shrink-0 rounded bg-[#18191B] px-1.5 py-0.5 font-mono text-[10px] text-[#9CA3AF] tabular-nums">
                        {items.length}
                      </span>
                    </button>

                    {bucketOpen && (
                      <div className="mt-1 space-y-0.5">
                        {items.map((item) => {
                          const globalIdx = PRODUCT_DEMO_CATALOG.findIndex(
                            (x) => x.id === item.id
                          );
                          const isSelected = globalIdx === activeIndex;
                          const depth = computeEntryDepth(item, byId);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => selectEntryByIndex(globalIdx)}
                              style={{ paddingLeft: `${depth * 9 + 8}px` }}
                              className={`flex w-full items-center justify-between gap-1.5 rounded-lg py-1.5 pr-2 text-left text-[11px] transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-[#3D4047] font-semibold text-white ring-1 ring-amber-400/50'
                                  : 'text-[#D1D5DB] hover:bg-[#323438]'
                              }`}
                            >
                              <span className="min-w-0 flex-1 truncate">
                                {item.title}
                              </span>
                              <span
                                className={`shrink-0 rounded px-1 py-0.5 text-[9px] font-medium ${
                                  item.kind === 'page'
                                    ? 'bg-sky-500/20 text-sky-300'
                                    : item.kind === 'mission-step-group'
                                    ? 'bg-emerald-500/20 text-emerald-300'
                                    : item.kind === 'special'
                                    ? 'bg-amber-500/20 text-amber-300'
                                    : item.kind === 'workflow' ||
                                      item.kind === 'workflow-category'
                                    ? 'bg-violet-500/20 text-violet-300'
                                    : 'bg-[#18191B] text-[#9CA3AF]'
                                }`}
                              >
                                {PRODUCT_DEMO_KIND_LABELS[item.kind]}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </nav>
          </aside>
        )}

        {/* Colonne droite : Rubriques & Explication */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {/* En-tête */}
          <header className="shrink-0 space-y-2.5 border-b border-[#34363A] px-4 pt-3.5 pb-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#3B3D40] bg-[#2B2C2E] text-amber-400">
                  {activeEntry.kind === 'mission-step-group' ? (
                    <Table2 className="h-4 w-4" aria-hidden="true" />
                  ) : activeEntry.kind === 'workflow' ||
                    activeEntry.kind === 'workflow-category' ? (
                    <Layers className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded border border-[#3B3D40] bg-[#2B2C2E] px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                      {PRODUCT_DEMO_KIND_LABELS[activeEntry.kind]}
                    </span>
                    {parentBreadcrumb && (
                      <span className="truncate text-[10px] text-[#9CA3AF]">
                        {parentBreadcrumb}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-1 font-display text-sm font-bold leading-snug text-white">
                    {activeEntry.title}
                  </h2>
                  <p className="mt-0.5 text-[11px] text-[#9CA3AF]">
                    {isFullPageNoBlur
                      ? 'Vue page complète (fond sans flou)'
                      : 'Élément ciblé net · placement automatique sans masquage'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Fermer Product Demo Tour"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#3B3D40] bg-[#2B2C2E] text-[#D1D5DB] hover:bg-[#35373B] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            {/* Barre d'outils */}
            <div className="flex flex-wrap items-center gap-1.5">
              {!isExplorerOpen && (
                <button
                  type="button"
                  onClick={() => setIsExplorerOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#3B3D40] bg-[#2B2C2E] px-2.5 py-1 text-[11px] font-medium text-[#E5E7EB] hover:bg-[#35373B] whitespace-nowrap cursor-pointer"
                >
                  <LayoutPanelLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sommaire</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setIsFullscreen(false);
                  setAutoPosition((v) => !v);
                }}
                title="Repositionner automatiquement pour ne jamais masquer l'élément expliqué"
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                  autoPosition && !isFullscreen
                    ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                    : 'border-[#3B3D40] bg-[#2B2C2E] text-[#9CA3AF] hover:text-white'
                }`}
              >
                <Target className="h-3 w-3" aria-hidden="true" />
                <span>Auto</span>
              </button>

              <div
                role="group"
                aria-label="Position préférée du panneau"
                className="inline-flex items-center rounded-lg border border-[#3B3D40] bg-[#2B2C2E] p-0.5"
              >
                <button
                  type="button"
                  title="Préférer gauche"
                  onClick={() => {
                    setIsFullscreen(false);
                    setDockPosition('left');
                  }}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium cursor-pointer ${
                    !isFullscreen && dockPosition === 'left'
                      ? 'bg-[#45474D] text-white'
                      : 'text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  <PanelLeft className="h-3 w-3" aria-hidden="true" />
                  <span>G</span>
                </button>
                <button
                  type="button"
                  title="Préférer haut"
                  onClick={() => {
                    setIsFullscreen(false);
                    setDockPosition('top');
                  }}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium cursor-pointer ${
                    !isFullscreen && dockPosition === 'top'
                      ? 'bg-[#45474D] text-white'
                      : 'text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  <PanelTop className="h-3 w-3" aria-hidden="true" />
                  <span>H</span>
                </button>
                <button
                  type="button"
                  title="Préférer droite"
                  onClick={() => {
                    setIsFullscreen(false);
                    setDockPosition('right');
                  }}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium cursor-pointer ${
                    !isFullscreen && dockPosition === 'right'
                      ? 'bg-[#45474D] text-white'
                      : 'text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  <PanelRight className="h-3 w-3" aria-hidden="true" />
                  <span>D</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setIsPickerActive((v) => !v)}
                title="Activer ou désactiver le clic interactif sur l'écran pour expliquer un composant"
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                  isPickerActive
                    ? 'border-sky-500/60 bg-sky-500/15 text-sky-300'
                    : 'border-[#3B3D40] bg-[#2B2C2E] text-[#D1D5DB] hover:bg-[#35373B]'
                }`}
              >
                <Crosshair className="h-3 w-3" aria-hidden="true" />
                <span>{isPickerActive ? 'Clic écran' : 'Clic inactif'}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsFullscreen((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#3B3D40] bg-[#2B2C2E] px-2 py-1 text-[11px] font-medium text-[#E5E7EB] hover:bg-[#35373B] whitespace-nowrap cursor-pointer"
              >
                {isFullscreen ? (
                  <>
                    <Minimize2 className="h-3 w-3" aria-hidden="true" />
                    <span>Réduire</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="h-3 w-3" aria-hidden="true" />
                    <span>Plein écran</span>
                  </>
                )}
              </button>
            </div>
          </header>

          {/* Barre Préréglage accordéons */}
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#34363A] bg-[#1E1F22] px-4 py-2 text-[11px] text-[#9CA3AF]">
            <span>Rubriques ({accordionBlocks.length})</span>
            <button
              type="button"
              onClick={toggleAllSections}
              className="rounded-md border border-[#3B3D40] bg-[#2B2C2E] px-2.5 py-1 text-[11px] font-medium text-[#E5E7EB] hover:bg-[#35373B] cursor-pointer"
            >
              {allExpanded ? 'Replier les détails' : 'Tout déplier'}
            </button>
          </div>

          {/* Corps défilant des rubriques accordéon */}
          <div className="wf-context-scroll flex-1 space-y-2.5 overflow-y-auto px-4 py-3">
            {accordionBlocks.map((block) => {
              const isSecOpen = expandedSections.has(block.id);
              return (
                <div
                  key={block.id}
                  className="overflow-hidden rounded-xl border border-[#3B3D40] bg-[#28292C]"
                >
                  <button
                    type="button"
                    aria-expanded={isSecOpen}
                    onClick={() => toggleSection(block.id)}
                    className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-semibold text-white hover:bg-[#303236] cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      {isSecOpen ? (
                        <ChevronDown className="h-3.5 w-3.5 text-[#9CA3AF]" aria-hidden="true" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5 text-[#9CA3AF]" aria-hidden="true" />
                      )}
                      <span>{block.title}</span>
                    </span>
                    {block.badge && (
                      <span className="rounded-md border border-[#3B3D40] bg-[#1E1F22] px-2 py-0.5 font-mono text-[10px] font-medium text-[#D1D5DB] tabular-nums">
                        {block.badge}
                      </span>
                    )}
                  </button>

                  {isSecOpen && (
                    <div className="border-t border-[#34363A] px-3.5 py-2.5 text-xs leading-relaxed text-[#D1D5DB]">
                      {Array.isArray(block.content) ? (
                        <ul className="space-y-1.5">
                          {block.content.map((line, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                              <span>{line}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p>{block.content}</p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Pied de navigation */}
          <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-[#34363A] bg-[#1E1F22] px-4 py-2.5">
            <button
              type="button"
              onClick={() => selectEntryByIndex(activeIndex - 1)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#3B3D40] bg-[#2B2C2E] px-3 py-1.5 text-xs font-semibold text-[#E5E7EB] hover:bg-[#35373B] whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Précédent</span>
            </button>

            <span className="font-mono text-xs font-semibold text-[#D1D5DB] tabular-nums">
              {activeIndex + 1} / {PRODUCT_DEMO_CATALOG.length}
            </span>

            <button
              type="button"
              onClick={() => selectEntryByIndex(activeIndex + 1)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#52555E] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#646873] whitespace-nowrap cursor-pointer"
            >
              <span>Suivant</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </footer>
        </div>
      </section>
    </div>
  );
};
