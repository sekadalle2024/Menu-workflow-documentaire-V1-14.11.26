import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export interface DashboardWidgetDef {
  id: string;
  label: string;
  description: string;
  group?: string;
  defaultVisible?: boolean;
}

const STORAGE_PREFIX = 'eaudit_dash_widgets_v1_';

function buildDefaultMap(widgets: DashboardWidgetDef[]): Record<string, boolean> {
  const map: Record<string, boolean> = {};
  for (const w of widgets) {
    map[w.id] = w.defaultVisible !== false;
  }
  return map;
}

function loadSavedWidgetMap(
  storageKey: string,
  widgets: DashboardWidgetDef[]
): Record<string, boolean> {
  const defaults = buildDefaultMap(widgets);
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${storageKey}`);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return defaults;
    const record = parsed as Record<string, unknown>;
    const merged: Record<string, boolean> = { ...defaults };
    for (const w of widgets) {
      if (typeof record[w.id] === 'boolean') {
        merged[w.id] = record[w.id] as boolean;
      }
    }
    return merged;
  } catch {
    return defaults;
  }
}

export function useDashboardWidgets(
  storageKey: string,
  widgets: DashboardWidgetDef[]
) {
  const [visibleMap, setVisibleMap] = useState<Record<string, boolean>>(() =>
    loadSavedWidgetMap(storageKey, widgets)
  );

  useEffect(() => {
    setVisibleMap(loadSavedWidgetMap(storageKey, widgets));
  }, [storageKey, widgets]);

  const persist = useCallback(
    (next: Record<string, boolean>) => {
      if (typeof window === 'undefined') return;
      try {
        window.localStorage.setItem(
          `${STORAGE_PREFIX}${storageKey}`,
          JSON.stringify(next)
        );
      } catch {
        // Ignorer erreur quota localStorage
      }
    },
    [storageKey]
  );

  const toggleWidget = useCallback(
    (id: string) => {
      setVisibleMap((prev) => {
        const next = { ...prev, [id]: !(prev[id] !== false) };
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const setAllVisible = useCallback(
    (checked: boolean) => {
      setVisibleMap(() => {
        const next: Record<string, boolean> = {};
        for (const w of widgets) {
          next[w.id] = checked;
        }
        persist(next);
        return next;
      });
    },
    [persist, widgets]
  );

  const resetDefaults = useCallback(() => {
    const defaults = buildDefaultMap(widgets);
    setVisibleMap(defaults);
    persist(defaults);
  }, [persist, widgets]);

  const isVisible = useCallback(
    (id: string) => visibleMap[id] !== false,
    [visibleMap]
  );

  const visibleCount = useMemo(
    () => widgets.filter((w) => visibleMap[w.id] !== false).length,
    [widgets, visibleMap]
  );

  return {
    visibleMap,
    isVisible,
    toggleWidget,
    setAllVisible,
    resetDefaults,
    visibleCount,
    totalCount: widgets.length,
  };
}

export function useDashboardFullscreen<T extends HTMLElement>() {
  const containerRef = useRef<T | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const nativeFsActiveRef = useRef(false);

  useEffect(() => {
    const onFsChange = () => {
      const currentEl = document.fullscreenElement;
      if (currentEl) {
        nativeFsActiveRef.current =
          containerRef.current !== null && currentEl === containerRef.current;
      } else if (nativeFsActiveRef.current) {
        nativeFsActiveRef.current = false;
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // Ne pas fermer le plein écran si une modale interne (z >= 90) gère Échap
        if (document.querySelector('[data-dash-modal="true"]')) return;
        setIsFullscreen(false);
        if (document.fullscreenElement) {
          void document.exitFullscreen().catch(() => {});
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFullscreen]);

  const exitFullscreen = useCallback(async () => {
    setIsFullscreen(false);
    nativeFsActiveRef.current = false;
    try {
      if (typeof document !== 'undefined' && document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignorer
    }
  }, []);

  const toggleFullscreen = useCallback(async () => {
    if (!isFullscreen) {
      setIsFullscreen(true);
      try {
        if (
          containerRef.current &&
          typeof containerRef.current.requestFullscreen === 'function' &&
          !document.fullscreenElement
        ) {
          await containerRef.current.requestFullscreen();
          nativeFsActiveRef.current = true;
        }
      } catch {
        // Repli plein écran CSS dans l'iframe
      }
    } else {
      await exitFullscreen();
    }
  }, [exitFullscreen, isFullscreen]);

  return {
    containerRef,
    isFullscreen,
    toggleFullscreen,
    exitFullscreen,
  };
}
