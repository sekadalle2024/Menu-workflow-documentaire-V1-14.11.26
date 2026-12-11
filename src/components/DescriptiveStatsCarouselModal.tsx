import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Sparkles,
  X,
} from 'lucide-react';
import { getWorkflowTheme, WorkflowThemeId } from '../utils/workflowTheme';
import {
  NavDestinationId,
  ThematicNavMenu,
  useAppNavigation,
} from './ThematicNavMenu';

export interface DescriptiveStatInterpretationItem {
  label: string;
  tone: 'positive' | 'negative' | 'neutral' | 'warning' | 'critical';
  explanation: string;
}

export interface DescriptiveStatSlide {
  id: string;
  category: string;
  title: string;
  natureDescription: string;
  whatItExplains: string;
  liveSummary: string[];
  interpretations: DescriptiveStatInterpretationItem[];
  renderVisual: () => React.ReactNode;
}

interface DescriptiveStatsCarouselModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  slides: DescriptiveStatSlide[];
  workflowThemeId?: WorkflowThemeId;
  initialSlideIndex?: number;
  statsDestinationId?: NavDestinationId;
}

const TONE_META: Record<
  DescriptiveStatInterpretationItem['tone'],
  { dotClass: string; badgeClass: string; labelColor: string }
> = {
  positive: {
    dotClass: 'bg-emerald-400',
    badgeClass: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
    labelColor: 'text-emerald-300',
  },
  negative: {
    dotClass: 'bg-sky-400',
    badgeClass: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
    labelColor: 'text-sky-300',
  },
  neutral: {
    dotClass: 'bg-slate-300',
    badgeClass: 'border-slate-500/40 bg-slate-500/15 text-slate-200',
    labelColor: 'text-slate-200',
  },
  warning: {
    dotClass: 'bg-amber-400',
    badgeClass: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
    labelColor: 'text-amber-300',
  },
  critical: {
    dotClass: 'bg-rose-400',
    badgeClass: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
    labelColor: 'text-rose-300',
  },
};

export const DescriptiveStatsCarouselModal: React.FC<
  DescriptiveStatsCarouselModalProps
> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  slides,
  workflowThemeId,
  initialSlideIndex = 0,
  statsDestinationId,
}) => {
  const activeTheme = getWorkflowTheme(workflowThemeId);
  const navCtx = useAppNavigation();
  const [currentIndex, setCurrentIndex] = useState(initialSlideIndex);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [slideDirection, setSlideDirection] = useState<'next' | 'prev'>('next');
  const containerRef = useRef<HTMLDivElement>(null);
  const openNavSequenceRef = useRef<number>(navCtx?.navSequence ?? 0);

  useEffect(() => {
    if (!isOpen) return;
    openNavSequenceRef.current = navCtx?.navSequence ?? 0;
    setCurrentIndex(
      Math.max(0, Math.min(slides.length - 1, initialSlideIndex))
    );
  }, [isOpen, initialSlideIndex, slides.length]);

  useEffect(() => {
    if (!isOpen || !navCtx) return;
    if (navCtx.navSequence !== openNavSequenceRef.current) {
      if (typeof document !== 'undefined' && document.fullscreenElement) {
        void document.exitFullscreen().catch(() => {});
      }
      setIsFullscreen(false);
      onClose();
    }
  }, [isOpen, navCtx, onClose]);

  useEffect(() => {
    const handleFsChange = () => {
      if (!document.fullscreenElement) {
        // Ne pas forcer false si l'utilisateur utilise le plein écran CSS de secours,
        // mais synchroniser si le navigateur quitte le plein écran natif via Esc
      }
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (document.fullscreenElement) {
          void document.exitFullscreen().catch(() => {});
        }
        setIsFullscreen(false);
        onClose();
      } else if (e.key === 'ArrowRight') {
        setSlideDirection('next');
        setCurrentIndex((prev) => (prev < slides.length - 1 ? prev + 1 : prev));
      } else if (e.key === 'ArrowLeft') {
        setSlideDirection('prev');
        setCurrentIndex((prev) => (prev > 0 ? prev - 1 : prev));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, slides.length]);

  if (!isOpen || slides.length === 0) return null;

  const safeIndex = Math.max(0, Math.min(slides.length - 1, currentIndex));
  const activeSlide = slides[safeIndex];
  const accentColor =
    activeTheme.swatchHex === '#FFFFFF' ? '#2563EB' : activeTheme.primaryBtnBg;

  const toggleFullscreen = async () => {
    if (!isFullscreen) {
      setIsFullscreen(true);
      try {
        if (containerRef.current && !document.fullscreenElement) {
          await containerRef.current.requestFullscreen();
        }
      } catch {
        // Le plein écran CSS reste actif en secours dans l'iframe
      }
    } else {
      setIsFullscreen(false);
      try {
        if (document.fullscreenElement) {
          await document.exitFullscreen();
        }
      } catch {
        // Ignorer
      }
    }
  };

  const handlePrev = () => {
    if (safeIndex <= 0) return;
    setSlideDirection('prev');
    setCurrentIndex((prev) => Math.max(0, prev - 1));
  };

  const handleNext = () => {
    if (safeIndex >= slides.length - 1) {
      onClose();
      return;
    }
    setSlideDirection('next');
    setCurrentIndex((prev) => Math.min(slides.length - 1, prev + 1));
  };

  const handleCloseModal = () => {
    if (typeof document !== 'undefined' && document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    }
    setIsFullscreen(false);
    onClose();
  };

  const modalContent = (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Statistique descriptive — ${title}`}
      className={`wf-themed-scope fixed inset-0 z-[120] flex flex-col bg-[#0D0D10] text-slate-100 ${
        isFullscreen ? 'p-3 sm:p-5' : 'p-3 sm:p-6'
      }`}
    >
      {/* En-tête minimaliste inspiré du menu coulissant */}
      <div className="mx-auto flex w-full max-w-[1360px] shrink-0 items-center justify-between gap-3 pb-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold text-white shadow-sm"
            style={{ backgroundColor: accentColor }}
          >
            SD
          </span>
          <div className="min-w-0">
            <h2 className="truncate font-display text-sm sm:text-base font-bold text-white">
              Statistique descriptive · {title}
            </h2>
            {subtitle && (
              <p className="truncate text-[11px] text-slate-400">{subtitle}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <ThematicNavMenu
            compact
            align="right"
            surfaceTone="dark"
            workflowThemeId={workflowThemeId}
            overrideDestination={
              statsDestinationId ??
              (title.toLowerCase().includes('reco') ? 'recos-stats' : 'plan-stats')
            }
            onBeforeNavigate={handleCloseModal}
          />
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-pressed={isFullscreen}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-zinc-500 hover:bg-zinc-800 cursor-pointer"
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
            onClick={handleCloseModal}
            aria-label="Fermer le mode statistique descriptive"
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-zinc-500 hover:bg-zinc-800 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Fermer</span>
          </button>
        </div>
      </div>

      {/* Barre de progression segmentée (Étape X sur N) */}
      <div className="mx-auto w-full max-w-[920px] shrink-0 space-y-1.5 pb-4">
        <div className="flex items-center gap-2">
          {slides.map((sl, idx) => {
            const isCompletedOrCurrent = idx <= safeIndex;
            const isCurrent = idx === safeIndex;
            return (
              <button
                key={sl.id}
                type="button"
                onClick={() => {
                  setSlideDirection(idx >= safeIndex ? 'next' : 'prev');
                  setCurrentIndex(idx);
                }}
                title={`${idx + 1}. ${sl.title}`}
                aria-label={`Aller à l'étape ${idx + 1} sur ${slides.length} : ${sl.title}`}
                className="group relative flex-1 py-1 cursor-pointer"
              >
                <div
                  className={`h-1.5 w-full rounded-full transition-all ${
                    isCurrent
                      ? 'bg-white shadow-[0_0_8px_rgba(255,255,255,0.45)]'
                      : isCompletedOrCurrent
                      ? 'bg-slate-300/80 group-hover:bg-white'
                      : 'bg-zinc-800 group-hover:bg-zinc-700'
                  }`}
                />
              </button>
            );
          })}
        </div>
        <div className="text-center font-mono text-[11px] font-medium text-slate-400 tabular-nums">
          Étape {safeIndex + 1} sur {slides.length} · {activeSlide.title}
        </div>
      </div>

      {/* Scène principale du menu coulissant (Flèche gauche + Carte 2 colonnes + Flèche droite) */}
      <div className="relative mx-auto flex min-h-0 w-full max-w-[1360px] flex-1 items-center justify-center gap-3 sm:gap-5">
        {/* Flèche Précédent */}
        <button
          type="button"
          onClick={handlePrev}
          disabled={safeIndex === 0}
          aria-label="Composant précédent"
          className="hidden sm:inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-zinc-700 bg-zinc-900/90 text-slate-200 transition-all hover:border-zinc-500 hover:bg-zinc-800 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>

        {/* Carte coulissante principale : Composant live à gauche · Description statistique à droite */}
        <div
          key={`${activeSlide.id}-${slideDirection}`}
          className={`flex h-full max-h-[760px] min-h-0 w-full flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-[#16161A] shadow-2xl lg:grid lg:grid-cols-12 ${
            isFullscreen ? 'max-h-[calc(100vh-180px)]' : ''
          }`}
        >
          {/* Colonne GAUCHE : Composant réel du Dashboard avec ses données initiales */}
          <div className="flex min-h-0 flex-col overflow-y-auto border-b border-zinc-800 bg-[#101014] p-4 sm:p-5 lg:col-span-7 lg:border-r lg:border-b-0">
            <div className="mb-2.5 flex items-center justify-between gap-2 text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1.5 font-mono uppercase tracking-wider text-slate-300">
                <Sparkles className="h-3.5 w-3.5" style={{ color: accentColor }} aria-hidden="true" />
                Composant réel · Données initiales du dashboard
              </span>
              <span className="font-mono text-[10px] text-slate-500">
                #{safeIndex + 1}/{slides.length}
              </span>
            </div>
            <div className="min-h-0 flex-1 overflow-auto rounded-xl">
              {activeSlide.renderVisual()}
            </div>
          </div>

          {/* Colonne DROITE : Nature, rôle & guide d'interprétation (+ / - / états) */}
          <div className="flex min-h-0 flex-col overflow-y-auto p-5 sm:p-7 lg:col-span-5">
            <div className="space-y-4">
              <div>
                <div
                  className="text-[11px] font-bold uppercase tracking-widest"
                  style={{
                    color:
                      activeTheme.swatchHex === '#FFFFFF'
                        ? '#60A5FA'
                        : '#F472B6',
                  }}
                >
                  {activeSlide.category}
                </div>
                <h3 className="mt-1.5 font-display text-xl sm:text-2xl font-bold leading-snug text-white">
                  {activeSlide.title}
                </h3>
              </div>

              {/* Nature du composant & ce qu'il explique */}
              <div className="space-y-2.5 rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 text-xs leading-relaxed text-slate-300">
                <div>
                  <span className="font-semibold text-white">
                    Nature du composant :{' '}
                  </span>
                  <span>{activeSlide.natureDescription}</span>
                </div>
                <div className="border-t border-zinc-800 pt-2">
                  <span className="font-semibold text-white">
                    Ce qu&apos;il explique :{' '}
                  </span>
                  <span>{activeSlide.whatItExplains}</span>
                </div>
              </div>

              {/* Lecture directe des données initiales */}
              {activeSlide.liveSummary.length > 0 && (
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
                  <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Constats sur les données initiales
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-200">
                    {activeSlide.liveSummary.map((line, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span
                          className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ backgroundColor: accentColor }}
                          aria-hidden="true"
                        />
                        <span className="leading-relaxed">{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Guide d'interprétation : Valeurs positives, négatives & états */}
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Comment interpréter les valeurs (+ / − / états)
                </div>
                <div className="space-y-2">
                  {activeSlide.interpretations.map((item, idx) => {
                    const meta = TONE_META[item.tone];
                    return (
                      <div
                        key={idx}
                        className="rounded-lg border border-zinc-800 bg-zinc-900/80 px-3.5 py-2.5 text-xs"
                      >
                        <div className="flex items-center gap-2 font-semibold">
                          <span
                            className={`h-2 w-2 shrink-0 rounded-full ${meta.dotClass}`}
                            aria-hidden="true"
                          />
                          <span className={meta.labelColor}>{item.label}</span>
                        </div>
                        <p className="mt-1 pl-4 leading-relaxed text-slate-300">
                          {item.explanation}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Flèche Suivant */}
        <button
          type="button"
          onClick={handleNext}
          disabled={safeIndex >= slides.length - 1}
          aria-label="Composant suivant"
          className="hidden sm:inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-zinc-700 bg-zinc-900/90 text-slate-200 transition-all hover:border-zinc-500 hover:bg-zinc-800 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer"
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Pied de navigation (Retour · Plein écran · Suivant) */}
      <div className="mx-auto flex w-full max-w-[1360px] shrink-0 items-center justify-between gap-3 pt-4">
        <button
          type="button"
          onClick={handlePrev}
          disabled={safeIndex === 0}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-zinc-800 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Précédent</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-pressed={isFullscreen}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-zinc-800 cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Plein écran</span>
          </button>

          <button
            type="button"
            onClick={handleNext}
            style={{
              backgroundColor: accentColor,
              color: '#FFFFFF',
            }}
            className="inline-flex items-center gap-1.5 rounded-lg px-5 py-2 text-xs font-semibold shadow-sm transition-opacity hover:opacity-90 cursor-pointer"
          >
            <span>
              {safeIndex >= slides.length - 1 ? 'Terminer' : 'Suivant'}
            </span>
            {safeIndex < slides.length - 1 && (
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
};
