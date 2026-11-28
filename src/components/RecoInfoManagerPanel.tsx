import React, { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  Building2,
  CalendarRange,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Clock,
  Copy,
  Download,
  FileText,
  FolderKanban,
  Hash,
  Mail,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  SquarePen,
  Table2,
  Target,
  TrendingUp,
  UserCheck,
  X,
} from 'lucide-react';
import {
  extractSuiviRecosFromTrees,
  LiveSuiviRecoEntry,
  SUIVI_RECOS_2024_DATA,
  SUIVI_RECOS_2025_DATA,
} from '../data/suiviRecosSimulation';
import {
  RecoSourceMetadata,
  WorkflowNodeStatus,
  WorkflowTreeNode,
} from '../types/workflow';
import {
  exportTableToExcelXlsx,
  sanitizeFilenameSegment,
} from '../utils/etatExportEngine';

export type RecoPanelViewMode = 'accordeon' | 'source-file' | 'echues';
export type RecoSourceSubTab = 'ligne' | 'fichier';

function getTodayIsoLocal(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseRecoDateToLocalMidnight(raw: string): Date | null {
  const clean = (raw || '').trim();
  if (!clean) return null;
  const normalizedLower = clean.toLowerCase();
  if (
    normalizedLower === 'néant' ||
    normalizedLower === 'neant' ||
    normalizedLower === '-' ||
    normalizedLower === '—' ||
    normalizedLower === 'n/a'
  ) {
    return null;
  }

  const frMatch = clean.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (frMatch) {
    const day = Number.parseInt(frMatch[1], 10);
    const month = Number.parseInt(frMatch[2], 10);
    const year = Number.parseInt(frMatch[3], 10);
    const dt = new Date(year, month - 1, day);
    if (
      dt.getFullYear() === year &&
      dt.getMonth() === month - 1 &&
      dt.getDate() === day
    ) {
      return dt;
    }
    return null;
  }

  const isoMatch = clean.match(/^(\d{4})[/.-](\d{1,2})[/.-](\d{1,2})$/);
  if (isoMatch) {
    const year = Number.parseInt(isoMatch[1], 10);
    const month = Number.parseInt(isoMatch[2], 10);
    const day = Number.parseInt(isoMatch[3], 10);
    const dt = new Date(year, month - 1, day);
    if (
      dt.getFullYear() === year &&
      dt.getMonth() === month - 1 &&
      dt.getDate() === day
    ) {
      return dt;
    }
  }
  return null;
}

function formatFrDate(dt: Date): string {
  const d = String(dt.getDate()).padStart(2, '0');
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const y = dt.getFullYear();
  return `${d}/${m}/${y}`;
}

interface RecoInfoManagerPanelProps {
  node: WorkflowTreeNode;
  record: RecoSourceMetadata;
  isLocked: boolean;
  trees?: WorkflowTreeNode[];
  scopeNodeId?: string;
  initialView?: RecoPanelViewMode;
  initialViewNonce?: number;
  onClose: () => void;
  onSelectRecoNode?: (nodeId: string) => void;
  onUpdateRecoMeta?: (recoNodeId: string, patch: Partial<RecoSourceMetadata>) => void;
  onToggleManagerReview?: (nodeId: string) => void;
  onSetNodeStatus?: (status: WorkflowNodeStatus, nodeId: string) => void;
  onAddReviewNote?: (nodeId: string, text: string) => void;
  onToggleReviewNote?: (nodeId: string, noteId: string) => void;
  onDeleteReviewNote?: (nodeId: string, noteId: string) => void;
  onOpenWordDoc?: (node: WorkflowTreeNode) => void;
  onIntegrateCollection?: (collectionNode: WorkflowTreeNode) => void;
  onExpandBranch?: (node: WorkflowTreeNode) => void;
}

const SOURCE_COLUMNS: Array<{ header: string; key: keyof RecoSourceMetadata }> = [
  { header: 'no', key: 'no' },
  { header: 'Intitule', key: 'intitule' },
  { header: 'Observation', key: 'observation' },
  { header: 'Constat', key: 'constat' },
  { header: 'Risque', key: 'risque' },
  { header: 'Recommandation', key: 'recommandation' },
  { header: 'Commentaire audite', key: 'commentaireAudite' },
  { header: 'Commentaire auditeur', key: 'commentaireAuditeur' },
  { header: 'Plan action', key: 'planAction' },
  { header: 'Responsable', key: 'responsable' },
  { header: 'Delai', key: 'delai' },
  { header: 'Evaluation Risque', key: 'evaluationRisque' },
  { header: 'Mission', key: 'mission' },
  { header: 'statut', key: 'statut' },
  { header: 'Document', key: 'document' },
  { header: 'Direction', key: 'direction' },
  { header: 'Processus', key: 'processus' },
  { header: 'Email audite', key: 'emailAudite' },
  { header: 'Email auditeur', key: 'emailAuditeur' },
  { header: 'Report delai', key: 'reportDelai' },
  { header: 'Ref recos', key: 'refRecos' },
  { header: 'Intitule recos', key: 'intituleRecos' },
];

export const RecoInfoManagerPanel: React.FC<RecoInfoManagerPanelProps> = ({
  node,
  record,
  isLocked,
  trees,
  scopeNodeId,
  initialView = 'accordeon',
  initialViewNonce,
  onClose,
  onSelectRecoNode,
  onUpdateRecoMeta,
}) => {
  const [viewMode, setViewMode] = useState<RecoPanelViewMode>(initialView);
  const [sourceSubTab, setSourceSubTab] = useState<RecoSourceSubTab>('ligne');
  const [sourceYearFilter, setSourceYearFilter] = useState<'all' | '2025' | '2024'>('all');
  const [sourceSearch, setSourceSearch] = useState('');
  const [copiedRow, setCopiedRow] = useState(false);

  // États spécifiques à la vue Table des recos échues
  const [cutoffDateIso, setCutoffDateIso] = useState<string>(() => getTodayIsoLocal());
  const [overdueYearFilter, setOverdueYearFilter] = useState<'all' | '2025' | '2024'>('all');
  const [overdueRiskFilter, setOverdueRiskFilter] = useState<
    'all' | 'Critique' | 'Majeur' | 'Modéré' | 'Mineur'
  >('all');
  const [overdueStatusFilter, setOverdueStatusFilter] = useState<
    'all-open' | 'Non réalisé' | 'Reporté' | 'En attente'
  >('all-open');
  const [overdueSearch, setOverdueSearch] = useState('');
  const [overdueSortBy, setOverdueSortBy] = useState<
    'days-desc' | 'days-asc' | 'risk' | 'ref'
  >('days-desc');
  const [copiedOverdue, setCopiedOverdue] = useState(false);
  const [isExportingOverdue, setIsExportingOverdue] = useState(false);
  const [selectedOverdueKeys, setSelectedOverdueKeys] = useState<Set<string>>(() => new Set());
  const [showRelanceModal, setShowRelanceModal] = useState(false);
  const [relanceGroupByRecipient, setRelanceGroupByRecipient] = useState(true);
  const [relanceSubjectTemplate, setRelanceSubjectTemplate] = useState('');
  const [relanceIntroTemplate, setRelanceIntroTemplate] = useState('');
  const [relanceClosingTemplate, setRelanceClosingTemplate] = useState(
    "Nous vous prions de bien vouloir nous transmettre, sous 48 heures ouvrées, l'état d'avancement actualisé accompagné des pièces justificatives attendues ou, à défaut, un plan de rattrapage daté et validé."
  );
  const [isSendingRelance, setIsSendingRelance] = useState(false);
  const [relanceResult, setRelanceResult] = useState<{
    ok: boolean;
    message: string;
    details?: Array<{
      recipientEmail?: string | null;
      responsable?: string | null;
      refSummary?: string | null;
      status?: string;
      reason?: string;
    }>;
  } | null>(null);

  const [expandedAccordionIds, setExpandedAccordionIds] = useState<Set<string>>(
    () => new Set(['col-intitule'])
  );
  const [activeAccordionId, setActiveAccordionId] = useState<string>('col-intitule');
  const [editingAccordionId, setEditingAccordionId] = useState<string | null>(null);

  // Drafts d'édition des 10 colonnes clés
  const [editNoDraft, setEditNoDraft] = useState<number>(record.no);
  const [editRefDraft, setEditRefDraft] = useState(record.refRecos);
  const [editIntituleRecosDraft, setEditIntituleRecosDraft] = useState(record.intituleRecos);
  const [editIntituleDraft, setEditIntituleDraft] = useState(record.intitule);
  const [editMissionDraft, setEditMissionDraft] = useState(record.mission);
  const [editDirectionDraft, setEditDirectionDraft] = useState(record.direction);
  const [editProcessusDraft, setEditProcessusDraft] = useState(record.processus);
  const [editEvalRisqueDraft, setEditEvalRisqueDraft] = useState(record.evaluationRisque);
  const [editRisqueDraft, setEditRisqueDraft] = useState(record.risque);
  const [editRecoDraft, setEditRecoDraft] = useState(record.recommandation);
  const [editPlanDraft, setEditPlanDraft] = useState(record.planAction);
  const [editResponsableDraft, setEditResponsableDraft] = useState(record.responsable);
  const [editEmailAuditeDraft, setEditEmailAuditeDraft] = useState(record.emailAudite);
  const [editDelaiDraft, setEditDelaiDraft] = useState(record.delai);
  const [editReportDraft, setEditReportDraft] = useState(record.reportDelai);
  const [editStatutDraft, setEditStatutDraft] = useState(record.statut);
  const [editDocDraft, setEditDocDraft] = useState(record.document);

  useEffect(() => {
    setViewMode(initialView);
  }, [initialView, initialViewNonce, node.id]);

  useEffect(() => {
    setEditingAccordionId(null);
  }, [node.id]);

  const liveEntries: LiveSuiviRecoEntry[] = useMemo(() => {
    if (!trees || trees.length === 0) return [];
    const scoped = extractSuiviRecosFromTrees(trees, scopeNodeId);
    if (scoped.some((e) => e.node.id === node.id)) return scoped;
    return extractSuiviRecosFromTrees(trees);
  }, [trees, scopeNodeId, node.id]);

  const sourceRows: Array<{
    record: RecoSourceMetadata;
    year: '2025' | '2024';
    nodeId?: string;
  }> = useMemo(() => {
    const q = sourceSearch.trim().toLowerCase();
    const rows =
      liveEntries.length > 0
        ? liveEntries.map((entry) => ({
            record: entry.record,
            year: (entry.record.refRecos.includes('2024') || entry.exerciceLabel.includes('2024')
              ? '2024'
              : '2025') as '2025' | '2024',
            nodeId: entry.node.id,
          }))
        : [
            ...SUIVI_RECOS_2025_DATA.map((r) => ({ record: r, year: '2025' as const })),
            ...SUIVI_RECOS_2024_DATA.map((r) => ({ record: r, year: '2024' as const })),
          ];

    return rows.filter((item) => {
      if (sourceYearFilter !== 'all' && item.year !== sourceYearFilter) return false;
      if (!q) return true;
      const r = item.record;
      return (
        r.refRecos.toLowerCase().includes(q) ||
        r.intituleRecos.toLowerCase().includes(q) ||
        r.intitule.toLowerCase().includes(q) ||
        r.mission.toLowerCase().includes(q) ||
        r.direction.toLowerCase().includes(q) ||
        r.responsable.toLowerCase().includes(q) ||
        r.statut.toLowerCase().includes(q)
      );
    });
  }, [liveEntries, sourceYearFilter, sourceSearch]);

  const referenceDate = useMemo(() => {
    const parsed = parseRecoDateToLocalMidnight(cutoffDateIso);
    if (parsed) return parsed;
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }, [cutoffDateIso]);

  const allOverdueRows = useMemo(() => {
    const baseRows: Array<{
      record: RecoSourceMetadata;
      year: '2025' | '2024';
      nodeId?: string;
    }> =
      liveEntries.length > 0
        ? liveEntries.map((entry) => ({
            record: entry.record,
            year: (entry.record.refRecos.includes('2024') ||
            entry.exerciceLabel.includes('2024')
              ? '2024'
              : '2025') as '2025' | '2024',
            nodeId: entry.node.id,
          }))
        : [
            ...SUIVI_RECOS_2025_DATA.map((r) => ({ record: r, year: '2025' as const })),
            ...SUIVI_RECOS_2024_DATA.map((r) => ({ record: r, year: '2024' as const })),
          ];

    const refTime = referenceDate.getTime();
    const list: Array<{
      record: RecoSourceMetadata;
      year: '2025' | '2024';
      nodeId?: string;
      effectiveDeadlineStr: string;
      isReportedDeadline: boolean;
      daysOverdue: number;
    }> = [];

    for (const item of baseRows) {
      const r = item.record;
      if ((r.statut || '').trim().toLowerCase() === 'réalisé') continue;

      const repDate = parseRecoDateToLocalMidnight(r.reportDelai);
      const initDate = parseRecoDateToLocalMidnight(r.delai);
      const effectiveDate = repDate ?? initDate;
      if (!effectiveDate) continue;

      if (effectiveDate.getTime() < refTime) {
        const daysOverdue = Math.max(
          1,
          Math.round((refTime - effectiveDate.getTime()) / 86400000)
        );
        list.push({
          record: r,
          year: item.year,
          nodeId: item.nodeId,
          effectiveDeadlineStr: formatFrDate(effectiveDate),
          isReportedDeadline: Boolean(repDate),
          daysOverdue,
        });
      }
    }

    return list;
  }, [liveEntries, referenceDate]);

  const filteredOverdueRows = useMemo(() => {
    const q = overdueSearch.trim().toLowerCase();
    const riskRank: Record<string, number> = {
      Critique: 4,
      Majeur: 3,
      Modéré: 2,
      Mineur: 1,
    };

    const filtered = allOverdueRows.filter((item) => {
      const r = item.record;
      if (overdueYearFilter !== 'all' && item.year !== overdueYearFilter) return false;
      if (overdueRiskFilter !== 'all' && r.evaluationRisque !== overdueRiskFilter) {
        return false;
      }
      if (overdueStatusFilter !== 'all-open' && r.statut !== overdueStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        r.refRecos.toLowerCase().includes(q) ||
        r.intituleRecos.toLowerCase().includes(q) ||
        r.intitule.toLowerCase().includes(q) ||
        r.mission.toLowerCase().includes(q) ||
        r.direction.toLowerCase().includes(q) ||
        r.processus.toLowerCase().includes(q) ||
        r.responsable.toLowerCase().includes(q) ||
        r.statut.toLowerCase().includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      if (overdueSortBy === 'days-asc') return a.daysOverdue - b.daysOverdue;
      if (overdueSortBy === 'risk') {
        const diff =
          (riskRank[b.record.evaluationRisque] ?? 0) -
          (riskRank[a.record.evaluationRisque] ?? 0);
        return diff !== 0 ? diff : b.daysOverdue - a.daysOverdue;
      }
      if (overdueSortBy === 'ref') {
        return a.record.refRecos.localeCompare(b.record.refRecos, 'fr');
      }
      return b.daysOverdue - a.daysOverdue;
    });
  }, [
    allOverdueRows,
    overdueYearFilter,
    overdueRiskFilter,
    overdueStatusFilter,
    overdueSearch,
    overdueSortBy,
  ]);

  const overdueStats = useMemo(() => {
    const total = filteredOverdueRows.length;
    const critical = filteredOverdueRows.filter(
      (r) => r.record.evaluationRisque === 'Critique'
    ).length;
    const withReport = filteredOverdueRows.filter((r) => r.isReportedDeadline).length;
    const maxDays = filteredOverdueRows.reduce(
      (max, r) => Math.max(max, r.daysOverdue),
      0
    );
    const avgDays =
      total > 0
        ? Math.round(
            filteredOverdueRows.reduce((acc, r) => acc + r.daysOverdue, 0) / total
          )
        : 0;
    return { total, critical, withReport, maxDays, avgDays };
  }, [filteredOverdueRows]);

  const handleCopyOverdueTable = async () => {
    const headers = [
      'N°',
      'Réf. Recos',
      'Intitulé Recos',
      'Mission',
      'Direction',
      'Responsable',
      'Délai initial',
      'Report délai',
      'Échéance retenue',
      'Retard (jours)',
      'Criticité',
      'Statut',
    ];
    const headerRow = `| ${headers.join(' | ')} |`;
    const sepRow = `| ${headers.map(() => '---').join(' | ')} |`;
    const bodyRows = filteredOverdueRows.map((item) => {
      const r = item.record;
      const cells = [
        r.no,
        r.refRecos,
        r.intituleRecos,
        r.mission,
        r.direction,
        r.responsable,
        r.delai,
        r.reportDelai,
        item.effectiveDeadlineStr,
        `${item.daysOverdue} j`,
        r.evaluationRisque,
        r.statut,
      ].map((v) => String(v ?? '').replace(/\|/g, '/'));
      return `| ${cells.join(' | ')} |`;
    });
    const md = `${headerRow}\n${sepRow}\n${bodyRows.join('\n')}`;
    try {
      await navigator.clipboard.writeText(md);
      setCopiedOverdue(true);
      window.setTimeout(() => setCopiedOverdue(false), 1800);
    } catch {
      setCopiedOverdue(false);
    }
  };

  const handleExportOverdueExcel = async () => {
    if (isExportingOverdue) return;
    setIsExportingOverdue(true);
    try {
      const dateSlug = sanitizeFilenameSegment(cutoffDateIso || getTodayIsoLocal());
      await exportTableToExcelXlsx({
        filename: `recos_echues_${dateSlug}.xlsx`,
        sheetName: 'Recos échues',
        title: `Table des recommandations échues au ${formatFrDate(referenceDate)}`,
        headers: [
          'N°',
          'Exercice',
          'Réf. Recos',
          'Intitulé Recos',
          'Intitulé complet',
          'Mission',
          'Direction',
          'Processus',
          'Responsable (Audité)',
          'Email audité',
          'Auditeur',
          'Délai initial',
          'Report délai',
          'Échéance retenue',
          'Retard (jours)',
          'Criticité',
          'Statut',
          'Recommandation',
          'Plan action',
        ],
        rows: filteredOverdueRows.map((item) => {
          const r = item.record;
          return [
            r.no,
            item.year,
            r.refRecos,
            r.intituleRecos,
            r.intitule,
            r.mission,
            r.direction,
            r.processus,
            r.responsable,
            r.emailAudite,
            r.emailAuditeur,
            r.delai,
            r.reportDelai,
            item.effectiveDeadlineStr,
            item.daysOverdue,
            r.evaluationRisque,
            r.statut,
            r.recommandation,
            r.planAction,
          ];
        }),
        preferredWidths: [
          7, 10, 20, 32, 40, 30, 26, 26, 24, 26, 24, 14, 14, 16, 14, 12, 14, 42, 42,
        ],
        metadataPairs: [
          ['Date du jour / référence', formatFrDate(referenceDate)],
          ['Recommandations échues exportées', filteredOverdueRows.length],
          ['Critiques échues', overdueStats.critical],
          ['Reports déjà dépassés', overdueStats.withReport],
          ['Retard maximal (jours)', overdueStats.maxDays],
          ['Retard moyen (jours)', overdueStats.avgDays],
          ['Filtre exercice', overdueYearFilter === 'all' ? 'Tous' : overdueYearFilter],
          ['Filtre criticité', overdueRiskFilter === 'all' ? 'Toutes' : overdueRiskFilter],
          ['Filtre statut', overdueStatusFilter === 'all-open' ? 'Tous non réalisés' : overdueStatusFilter],
        ],
      });
    } finally {
      setIsExportingOverdue(false);
    }
  };

  const getOverdueKey = (item: { year: '2025' | '2024'; record: RecoSourceMetadata }) =>
    `${item.year}-${item.record.no}-${item.record.refRecos}`;

  const targetedOverdueRows = useMemo(() => {
    if (selectedOverdueKeys.size === 0) return filteredOverdueRows;
    const picked = filteredOverdueRows.filter((item) =>
      selectedOverdueKeys.has(getOverdueKey(item))
    );
    return picked.length > 0 ? picked : filteredOverdueRows;
  }, [filteredOverdueRows, selectedOverdueKeys]);

  const allVisibleOverdueSelected = useMemo(
    () =>
      filteredOverdueRows.length > 0 &&
      filteredOverdueRows.every((item) => selectedOverdueKeys.has(getOverdueKey(item))),
    [filteredOverdueRows, selectedOverdueKeys]
  );

  const relancePreviewSample = useMemo(() => {
    const first = targetedOverdueRows[0];
    if (!first) return null;
    const r = first.record;
    const refDateStr = formatFrDate(referenceDate);
    const sameRecipientRows = relanceGroupByRecipient
      ? targetedOverdueRows.filter(
          (row) =>
            (row.record.emailAudite || '').toLowerCase() ===
            (r.emailAudite || '').toLowerCase()
        )
      : [first];
    const refs = sameRecipientRows.map((x) => x.record.refRecos).join(', ');
    const maxDelay = Math.max(...sameRecipientRows.map((x) => x.daysOverdue));
    const defaultSubj =
      sameRecipientRows.length > 1
        ? `[RELANCE AUDIT INTERNE] ${sameRecipientRows.length} recommandations échues au ${refDateStr} (${refs}) — Retard max ${maxDelay} j`
        : `[RELANCE AUDIT INTERNE] Recommandation échue ${r.refRecos} — ${first.daysOverdue} jour(s) de retard (${r.evaluationRisque})`;
    const subject = relanceSubjectTemplate.trim()
      ? relanceSubjectTemplate
          .replace(/\{\{refRecos\}\}/g, refs)
          .replace(/\{\{daysOverdue\}\}/g, String(maxDelay))
          .replace(/\{\{referenceDate\}\}/g, refDateStr)
          .replace(/\{\{responsable\}\}/g, r.responsable)
      : defaultSubj;
    const intro =
      relanceIntroTemplate.trim() ||
      (sameRecipientRows.length > 1
        ? `Dans le cadre du suivi périodique des recommandations d'audit interne arrêté à la date du ${refDateStr}, nous constatons que ${sameRecipientRows.length} recommandations dont vous assurez le pilotage présentent une échéance dépassée à ce jour.`
        : `Dans le cadre du suivi périodique des recommandations d'audit interne arrêté à la date du ${refDateStr}, nous vous informons que la recommandation ${r.refRecos} dont vous êtes responsable présente une échéance dépassée de ${first.daysOverdue} jour(s).`);
    return {
      to: r.emailAudite,
      cc: Array.from(
        new Set(sameRecipientRows.map((x) => x.record.emailAuditeur).filter(Boolean))
      ).join(', '),
      responsable: r.responsable,
      subject,
      intro,
      rows: sameRecipientRows,
    };
  }, [
    targetedOverdueRows,
    referenceDate,
    relanceGroupByRecipient,
    relanceSubjectTemplate,
    relanceIntroTemplate,
  ]);

  const handleDispatchRelanceN8n = async (dryRun: boolean) => {
    if (targetedOverdueRows.length === 0 || isSendingRelance) return;
    setIsSendingRelance(true);
    setRelanceResult(null);
    try {
      const res = await fetch('/api/suivi-recos/n8n-relance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'manual',
          dryRun,
          groupByRecipient: relanceGroupByRecipient,
          senderEmail: 'ohada.finance@gmail.com',
          senderName: 'Audit Interne · E-audit Pro',
          referenceDate: formatFrDate(referenceDate),
          customSubject: relanceSubjectTemplate.trim(),
          customIntro: relanceIntroTemplate.trim(),
          customClosing: relanceClosingTemplate.trim(),
          items: targetedOverdueRows.map((item) => ({
            no: item.record.no,
            refRecos: item.record.refRecos,
            intituleRecos: item.record.intituleRecos,
            intitule: item.record.intitule,
            mission: item.record.mission,
            direction: item.record.direction,
            processus: item.record.processus,
            responsable: item.record.responsable,
            emailAudite: item.record.emailAudite,
            emailAuditeur: item.record.emailAuditeur,
            delai: item.record.delai,
            reportDelai: item.record.reportDelai,
            effectiveDeadline: item.effectiveDeadlineStr,
            daysOverdue: item.daysOverdue,
            evaluationRisque: item.record.evaluationRisque,
            statut: item.record.statut,
            recommandation: item.record.recommandation,
            planAction: item.record.planAction,
            document: item.record.document,
          })),
        }),
      });

      const data = (await res.json().catch(() => null)) as {
        error?: string;
        response?: {
          sentCount?: number;
          simulatedCount?: number;
          skippedCount?: number;
          errorCount?: number;
          totalBatches?: number;
          results?: Array<{
            recipientEmail?: string | null;
            responsable?: string | null;
            refSummary?: string | null;
            status?: string;
            reason?: string;
          }>;
        };
      } | null;

      if (!res.ok) {
        setRelanceResult({
          ok: false,
          message:
            data?.error ||
            `Erreur HTTP ${res.status} lors de l'appel au workflow n8n.`,
        });
        return;
      }

      const rPayload = data?.response;
      if (rPayload && typeof rPayload === 'object') {
        const summaryMsg = dryRun
          ? `Simulation réussie : ${rPayload.simulatedCount ?? 0} lot(s) d'email préparé(s), ${rPayload.skippedCount ?? 0} ignoré(s).`
          : `Relance exécutée : ${rPayload.sentCount ?? 0} email(s) envoyé(s) via ohada.finance@gmail.com, ${rPayload.errorCount ?? 0} erreur(s), ${rPayload.skippedCount ?? 0} ignoré(s).`;
        setRelanceResult({
          ok: (rPayload.errorCount ?? 0) === 0,
          message: summaryMsg,
          details: Array.isArray(rPayload.results) ? rPayload.results : undefined,
        });
      } else {
        setRelanceResult({
          ok: true,
          message: dryRun
            ? 'Simulation n8n exécutée avec succès.'
            : 'Webhook n8n déclenché avec succès.',
        });
      }
    } catch (err) {
      setRelanceResult({
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : 'Erreur réseau lors du déclenchement de la relance n8n.',
      });
    } finally {
      setIsSendingRelance(false);
    }
  };

  const toggleAccordionTab = (tabId: string) => {
    setActiveAccordionId(tabId);
    setExpandedAccordionIds((prev) => {
      const next = new Set(prev);
      if (next.has(tabId)) next.delete(tabId);
      else next.add(tabId);
      return next;
    });
  };

  const startEditingAccordionTab = (tabId: string) => {
    setEditNoDraft(record.no);
    setEditRefDraft(record.refRecos);
    setEditIntituleRecosDraft(record.intituleRecos);
    setEditIntituleDraft(record.intitule);
    setEditMissionDraft(record.mission);
    setEditDirectionDraft(record.direction);
    setEditProcessusDraft(record.processus);
    setEditEvalRisqueDraft(record.evaluationRisque);
    setEditRisqueDraft(record.risque);
    setEditRecoDraft(record.recommandation);
    setEditPlanDraft(record.planAction);
    setEditResponsableDraft(record.responsable);
    setEditEmailAuditeDraft(record.emailAudite);
    setEditDelaiDraft(record.delai);
    setEditReportDraft(record.reportDelai);
    setEditStatutDraft(record.statut);
    setEditDocDraft(record.document);

    setActiveAccordionId(tabId);
    setExpandedAccordionIds((prev) => {
      const next = new Set(prev);
      next.add(tabId);
      return next;
    });
    setEditingAccordionId((prev) => (prev === tabId ? null : tabId));
  };

  const markdownLine = useMemo(() => {
    const headerRow = `| ${SOURCE_COLUMNS.map((c) => c.header).join(' | ')} |`;
    const sepRow = `| ${SOURCE_COLUMNS.map(() => '---').join(' | ')} |`;
    const valRow = `| ${SOURCE_COLUMNS.map((c) =>
      String(record[c.key] ?? '').replace(/\|/g, '/')
    ).join(' | ')} |`;
    return `${headerRow}\n${sepRow}\n${valRow}`;
  }, [record]);

  const handleCopySourceLine = async () => {
    try {
      await navigator.clipboard.writeText(markdownLine);
      setCopiedRow(true);
      window.setTimeout(() => setCopiedRow(false), 1800);
    } catch {
      setCopiedRow(false);
    }
  };

  const allTabIds = [
    'col-ref',
    'col-intitule',
    'col-mission',
    'col-direction',
    'col-risque',
    'col-recommandation',
    'col-plan',
    'col-responsable',
    'col-delai',
    'col-statut',
  ];

  const accordionTabs: Array<{
    id: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'col-ref', label: '1. N° & Référence', icon: Hash },
    { id: 'col-intitule', label: '2. Intitulé de la recommandation', icon: FileText },
    { id: 'col-mission', label: '3. Mission', icon: Briefcase },
    { id: 'col-direction', label: '4. Direction & Processus', icon: Building2 },
    { id: 'col-risque', label: '5. Évaluation du risque', icon: ShieldAlert },
    { id: 'col-recommandation', label: '6. Recommandation', icon: Target },
    { id: 'col-plan', label: '7. Plan d’action', icon: ClipboardList },
    { id: 'col-responsable', label: '8. Responsable', icon: UserCheck },
    { id: 'col-delai', label: '9. Délai & Report', icon: CalendarRange },
    { id: 'col-statut', label: '10. Statut & Document attendu', icon: TrendingUp },
  ];

  const renderFormButtons = () => (
    <div className="flex items-center gap-2 pt-1">
      <button
        type="submit"
        className="rounded-md bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800 cursor-pointer"
      >
        Enregistrer
      </button>
      <button
        type="button"
        onClick={() => setEditingAccordionId(null)}
        className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
      >
        Annuler
      </button>
    </div>
  );

  const renderTabBody = (tabId: string) => {
    const isEditing = editingAccordionId === tabId;

    if (tabId === 'col-ref') {
      if (isEditing) {
        return (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onUpdateRecoMeta?.(node.id, {
                no: editNoDraft,
                refRecos: editRefDraft,
              });
              setEditingAccordionId(null);
            }}
            className="space-y-2.5 text-xs"
          >
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 max-w-md">
              <label className="block">
                <span className="text-[11px] text-slate-500">N°</span>
                <input
                  type="number"
                  min={1}
                  value={editNoDraft}
                  onChange={(e) =>
                    setEditNoDraft(Math.max(1, Number.parseInt(e.target.value, 10) || 1))
                  }
                  className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-slate-500">Réf recos</span>
                <input
                  type="text"
                  value={editRefDraft}
                  onChange={(e) => setEditRefDraft(e.target.value)}
                  className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
                />
              </label>
            </div>
            {renderFormButtons()}
          </form>
        );
      }
      return (
        <div className="space-y-1 text-[13px] text-slate-700">
          <div className="font-mono font-medium text-slate-900">{record.refRecos}</div>
          <div className="font-mono text-xs text-slate-500 tabular-nums">
            Ligne n° {record.no}
          </div>
        </div>
      );
    }

    if (tabId === 'col-intitule') {
      if (isEditing) {
        return (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onUpdateRecoMeta?.(node.id, {
                intituleRecos: editIntituleRecosDraft,
                intitule: editIntituleDraft,
              });
              setEditingAccordionId(null);
            }}
            className="space-y-2.5 text-xs"
          >
            <label className="block">
              <span className="text-[11px] text-slate-500">Intitulé recos</span>
              <input
                type="text"
                value={editIntituleRecosDraft}
                onChange={(e) => setEditIntituleRecosDraft(e.target.value)}
                className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-slate-500">Intitulé détaillé</span>
              <input
                type="text"
                value={editIntituleDraft}
                onChange={(e) => setEditIntituleDraft(e.target.value)}
                className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              />
            </label>
            {renderFormButtons()}
          </form>
        );
      }
      return (
        <div className="space-y-1 text-[13px] text-slate-800">
          <div className="font-medium text-slate-900">{record.intituleRecos}</div>
          {record.intitule && record.intitule !== record.intituleRecos && (
            <div className="text-xs text-slate-500">{record.intitule}</div>
          )}
        </div>
      );
    }

    if (tabId === 'col-mission') {
      if (isEditing) {
        return (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onUpdateRecoMeta?.(node.id, { mission: editMissionDraft });
              setEditingAccordionId(null);
            }}
            className="space-y-2.5 text-xs"
          >
            <label className="block">
              <span className="text-[11px] text-slate-500">Mission</span>
              <input
                type="text"
                value={editMissionDraft}
                onChange={(e) => setEditMissionDraft(e.target.value)}
                className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              />
            </label>
            {renderFormButtons()}
          </form>
        );
      }
      return <div className="text-[13px] text-slate-800">{record.mission}</div>;
    }

    if (tabId === 'col-direction') {
      if (isEditing) {
        return (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onUpdateRecoMeta?.(node.id, {
                direction: editDirectionDraft,
                processus: editProcessusDraft,
              });
              setEditingAccordionId(null);
            }}
            className="space-y-2.5 text-xs"
          >
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="block">
                <span className="text-[11px] text-slate-500">Direction</span>
                <input
                  type="text"
                  value={editDirectionDraft}
                  onChange={(e) => setEditDirectionDraft(e.target.value)}
                  className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-slate-500">Processus</span>
                <input
                  type="text"
                  value={editProcessusDraft}
                  onChange={(e) => setEditProcessusDraft(e.target.value)}
                  className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                />
              </label>
            </div>
            {renderFormButtons()}
          </form>
        );
      }
      return (
        <div className="space-y-1 text-[13px] text-slate-700">
          <div className="text-slate-900">{record.direction}</div>
          {record.processus && (
            <div className="text-xs text-slate-500">Processus : {record.processus}</div>
          )}
        </div>
      );
    }

    if (tabId === 'col-risque') {
      if (isEditing) {
        return (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onUpdateRecoMeta?.(node.id, {
                evaluationRisque: editEvalRisqueDraft,
                risque: editRisqueDraft,
              });
              setEditingAccordionId(null);
            }}
            className="space-y-2.5 text-xs"
          >
            <label className="block max-w-xs">
              <span className="text-[11px] text-slate-500">Évaluation du risque</span>
              <select
                value={editEvalRisqueDraft}
                onChange={(e) => setEditEvalRisqueDraft(e.target.value)}
                className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              >
                <option value="Critique">Critique</option>
                <option value="Majeur">Majeur</option>
                <option value="Modéré">Modéré</option>
              </select>
            </label>
            <label className="block">
              <span className="text-[11px] text-slate-500">Description du risque</span>
              <textarea
                rows={2}
                value={editRisqueDraft}
                onChange={(e) => setEditRisqueDraft(e.target.value)}
                className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              />
            </label>
            {renderFormButtons()}
          </form>
        );
      }
      return (
        <div className="space-y-1 text-[13px] text-slate-700">
          <div className="font-medium text-slate-900">{record.evaluationRisque}</div>
          {record.risque && (
            <div className="text-xs text-slate-500">{record.risque}</div>
          )}
        </div>
      );
    }

    if (tabId === 'col-recommandation') {
      if (isEditing) {
        return (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onUpdateRecoMeta?.(node.id, { recommandation: editRecoDraft });
              setEditingAccordionId(null);
            }}
            className="space-y-2.5 text-xs"
          >
            <label className="block">
              <span className="text-[11px] text-slate-500">Recommandation</span>
              <textarea
                rows={3}
                value={editRecoDraft}
                onChange={(e) => setEditRecoDraft(e.target.value)}
                className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              />
            </label>
            {renderFormButtons()}
          </form>
        );
      }
      return <div className="text-[13px] text-slate-700">{record.recommandation}</div>;
    }

    if (tabId === 'col-plan') {
      if (isEditing) {
        return (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onUpdateRecoMeta?.(node.id, { planAction: editPlanDraft });
              setEditingAccordionId(null);
            }}
            className="space-y-2.5 text-xs"
          >
            <label className="block">
              <span className="text-[11px] text-slate-500">Plan d&apos;action</span>
              <textarea
                rows={2}
                value={editPlanDraft}
                onChange={(e) => setEditPlanDraft(e.target.value)}
                className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              />
            </label>
            {renderFormButtons()}
          </form>
        );
      }
      return <div className="text-[13px] text-slate-700">{record.planAction}</div>;
    }

    if (tabId === 'col-responsable') {
      if (isEditing) {
        return (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onUpdateRecoMeta?.(node.id, {
                responsable: editResponsableDraft,
                emailAudite: editEmailAuditeDraft,
              });
              setEditingAccordionId(null);
            }}
            className="space-y-2.5 text-xs"
          >
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="block">
                <span className="text-[11px] text-slate-500">Responsable</span>
                <input
                  type="text"
                  value={editResponsableDraft}
                  onChange={(e) => setEditResponsableDraft(e.target.value)}
                  className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-slate-500">Email audité</span>
                <input
                  type="email"
                  value={editEmailAuditeDraft}
                  onChange={(e) => setEditEmailAuditeDraft(e.target.value)}
                  className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
                />
              </label>
            </div>
            {renderFormButtons()}
          </form>
        );
      }
      return (
        <div className="space-y-1 text-[13px] text-slate-700">
          <div className="text-slate-900">{record.responsable}</div>
          <div className="font-mono text-xs text-slate-500">
            {record.emailAudite} · Auditeur : {record.emailAuditeur}
          </div>
        </div>
      );
    }

    if (tabId === 'col-delai') {
      if (isEditing) {
        return (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onUpdateRecoMeta?.(node.id, {
                delai: editDelaiDraft,
                reportDelai: editReportDraft,
              });
              setEditingAccordionId(null);
            }}
            className="space-y-2.5 text-xs"
          >
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 max-w-md">
              <label className="block">
                <span className="text-[11px] text-slate-500">Délai initial (jj/mm/aaaa)</span>
                <input
                  type="text"
                  value={editDelaiDraft}
                  onChange={(e) => setEditDelaiDraft(e.target.value)}
                  className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-slate-500">Report délai</span>
                <input
                  type="text"
                  value={editReportDraft}
                  onChange={(e) => setEditReportDraft(e.target.value)}
                  className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
                />
              </label>
            </div>
            {renderFormButtons()}
          </form>
        );
      }
      return (
        <div className="space-y-1 font-mono tabular-nums text-[13px] text-slate-800">
          <div>Délai initial : {record.delai}</div>
          <div className="text-xs text-slate-500">
            Report délai : {record.reportDelai || 'Néant'}
          </div>
        </div>
      );
    }

    // col-statut (10. Statut & Document attendu)
    if (isEditing) {
      return (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onUpdateRecoMeta?.(node.id, {
              statut: editStatutDraft,
              document: editDocDraft,
            });
            setEditingAccordionId(null);
          }}
          className="space-y-2.5 text-xs"
        >
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label className="block">
              <span className="text-[11px] text-slate-500">Statut</span>
              <select
                value={editStatutDraft}
                onChange={(e) => setEditStatutDraft(e.target.value)}
                className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              >
                <option value="Réalisé">Réalisé</option>
                <option value="En attente">En attente</option>
                <option value="Reporté">Reporté</option>
                <option value="Non réalisé">Non réalisé</option>
              </select>
            </label>
            <label className="block">
              <span className="text-[11px] text-slate-500">Document attendu</span>
              <input
                type="text"
                value={editDocDraft}
                onChange={(e) => setEditDocDraft(e.target.value)}
                className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              />
            </label>
          </div>
          {renderFormButtons()}
        </form>
      );
    }
    return (
      <div className="space-y-1 text-[13px] text-slate-700">
        <div className="font-medium text-slate-900">{record.statut}</div>
        {record.document && (
          <div className="text-xs text-slate-500">Document : {record.document}</div>
        )}
      </div>
    );
  };

  return (
    <section
      aria-label={`Détail du suivi des recos : ${record.refRecos}`}
      className="flex min-h-0 flex-1 flex-col overflow-hidden border-b border-slate-700 bg-slate-50 text-slate-900 lg:border-b-0 lg:border-r lg:border-slate-800"
    >
      {/* En-tête blanc sobre */}
      <div className="shrink-0 border-b border-slate-200 bg-white px-5 py-3.5 text-slate-900">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-slate-500">
              Suivi des recommandations · Ligne n° {record.no} · {record.refRecos}
            </div>
            <h2 className="mt-0.5 truncate text-base font-semibold text-slate-900">
              {viewMode === 'source-file'
                ? 'Détail des informations sources du fichier de suivi des recos (22 colonnes)'
                : viewMode === 'echues'
                ? `Table des recommandations échues au ${formatFrDate(referenceDate)}`
                : `Détail du suivi des recos — ${record.refRecos} - ${record.intituleRecos}`}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('accordeon')}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'accordeon'
                  ? 'border-blue-700 bg-blue-700 text-white hover:bg-blue-800'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <FolderKanban className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Vue accordéon</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('source-file')}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'source-file'
                  ? 'border-blue-700 bg-blue-700 text-white hover:bg-blue-800'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Informations sources</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('echues')}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'echues'
                  ? 'border-rose-700 bg-rose-700 text-white hover:bg-rose-800'
                  : 'border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100'
              }`}
            >
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Recos échues</span>
              <span
                className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                  viewMode === 'echues'
                    ? 'bg-rose-900/60 text-white'
                    : 'bg-rose-200/80 text-rose-900'
                }`}
              >
                {allOverdueRows.length}
              </span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer le détail du suivi des recos"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Corps scrollable */}
      <div className="min-h-0 flex-1 overflow-y-auto p-4 space-y-3">
        {viewMode === 'accordeon' ? (
          <>
            {/* Barre simple de sélection + Tout déplier */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5">
              <div className="flex flex-wrap items-center gap-2.5 min-w-0 flex-1">
                <label className="text-xs font-medium text-slate-600 shrink-0">
                  Recommandation :
                </label>
                {liveEntries.length > 0 && onSelectRecoNode ? (
                  <select
                    value={node.id}
                    onChange={(e) => onSelectRecoNode(e.target.value)}
                    className="min-w-0 max-w-md flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-900"
                  >
                    {liveEntries.map((entry) => (
                      <option key={entry.node.id} value={entry.node.id}>
                        {entry.record.refRecos} - {entry.record.intituleRecos}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="truncate text-xs font-medium text-slate-900">
                    {record.refRecos} - {record.intituleRecos}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() =>
                  setExpandedAccordionIds((prev) =>
                    prev.size >= allTabIds.length ? new Set() : new Set(allTabIds)
                  )
                }
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
              >
                {expandedAccordionIds.size >= allTabIds.length
                  ? 'Tout replier'
                  : 'Tout déplier'}
              </button>
            </div>

            {/* Menu accordéon blanc épuré sans metrics */}
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white p-2.5 space-y-1">
              {accordionTabs.map((tab) => {
                const Icon = tab.icon;
                const isTabExpanded = expandedAccordionIds.has(tab.id);
                const isTabHighlighted =
                  activeAccordionId === tab.id || editingAccordionId === tab.id;

                return (
                  <div key={tab.id} className="rounded-lg">
                    <div
                      className={`flex items-center justify-between gap-3 rounded-lg px-3 py-2 transition-colors ${
                        isTabHighlighted ? 'bg-blue-50/75' : 'hover:bg-slate-50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleAccordionTab(tab.id)}
                        aria-expanded={isTabExpanded}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                      >
                        {isTabExpanded ? (
                          <ChevronDown
                            className="h-4 w-4 shrink-0 text-slate-500"
                            aria-hidden="true"
                          />
                        ) : (
                          <ChevronRight
                            className="h-4 w-4 shrink-0 text-slate-400"
                            aria-hidden="true"
                          />
                        )}
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            isTabHighlighted ? 'text-blue-600' : 'text-slate-500'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="truncate text-sm font-medium text-slate-800">
                          {tab.label}
                        </span>
                      </button>

                      {!isLocked && onUpdateRecoMeta && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            startEditingAccordionTab(tab.id);
                          }}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap cursor-pointer"
                        >
                          <SquarePen className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                          <span>Modifier</span>
                        </button>
                      )}
                    </div>

                    {isTabExpanded && (
                      <div className="ml-6 border-l border-slate-200 pl-6 pr-3 py-2.5 my-1">
                        {renderTabBody(tab.id)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        ) : viewMode === 'source-file' ? (
          /* VUE DÉTAIL INFORMATIONS SOURCES DU FICHIER DE SUIVI DES RECOS (22 COLONNES) */
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5">
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setSourceSubTab('ligne')}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    sourceSubTab === 'ligne'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Fiche source · {record.refRecos} (22 colonnes)
                </button>
                <button
                  type="button"
                  onClick={() => setSourceSubTab('fichier')}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    sourceSubTab === 'fichier'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Table complète du fichier ({sourceRows.length} lignes)
                </button>
              </div>

              <button
                type="button"
                onClick={handleCopySourceLine}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                {copiedRow ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    <span>Ligne copiée</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                    <span>Copier la ligne source</span>
                  </>
                )}
              </button>
            </div>

            {sourceSubTab === 'ligne' ? (
              <div className="overflow-hidden rounded-lg border border-slate-300/90 bg-white shadow-[0_6px_18px_-3px_rgba(15,23,42,0.22),0_3px_8px_-2px_rgba(15,23,42,0.14)]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="wf-table-head-row divide-x text-[12px] font-semibold">
                      <th className="w-12 px-3.5 py-2.5 font-mono">N°</th>
                      <th className="w-48 px-3.5 py-2.5">Rubrique</th>
                      <th className="px-3.5 py-2.5">Description</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {SOURCE_COLUMNS.map((col, idx) => {
                      const val = String(record[col.key] ?? '');
                      return (
                        <tr key={col.key} className="divide-x divide-slate-200 bg-white">
                          <td className="px-3.5 py-2.5 font-mono text-[11px] text-slate-500 tabular-nums transition-colors hover:bg-[#EAF4FF]">
                            {idx + 1}
                          </td>
                          <td className="px-3.5 py-2.5 font-medium text-slate-700 whitespace-nowrap transition-colors hover:bg-[#EAF4FF]">
                            {col.header}
                          </td>
                          <td className="px-3.5 py-2.5 text-slate-900 leading-relaxed transition-colors hover:bg-[#EAF4FF] hover:ring-1 hover:ring-inset hover:ring-sky-500">
                            {val || '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5">
                  <div className="relative min-w-[220px] flex-1">
                    <Search
                      className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={sourceSearch}
                      onChange={(e) => setSourceSearch(e.target.value)}
                      placeholder="Rechercher référence, intitulé, mission, direction, responsable..."
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 text-xs">
                    {(['all', '2025', '2024'] as const).map((yr) => (
                      <button
                        key={yr}
                        type="button"
                        onClick={() => setSourceYearFilter(yr)}
                        className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                          sourceYearFilter === yr
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {yr === 'all' ? 'Toutes' : yr}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto rounded-lg border border-slate-300/90 bg-white shadow-[0_6px_18px_-3px_rgba(15,23,42,0.22),0_3px_8px_-2px_rgba(15,23,42,0.14)]">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="wf-table-head-row divide-x text-[12px] font-semibold">
                        {SOURCE_COLUMNS.map((col, idx) => (
                          <th
                            key={col.key}
                            className="px-3 py-2.5 whitespace-nowrap"
                          >
                            <span className="mr-1 font-mono text-[10px] text-white/75">
                              {idx + 1}.
                            </span>
                            {col.header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                      {sourceRows.length === 0 ? (
                        <tr>
                          <td
                            colSpan={SOURCE_COLUMNS.length}
                            className="px-4 py-6 text-center text-xs text-slate-500"
                          >
                            Aucune ligne source ne correspond au filtre.
                          </td>
                        </tr>
                      ) : (
                        sourceRows.map((item) => {
                          const r = item.record;
                          const isCurrent =
                            r.refRecos === record.refRecos && r.no === record.no;
                          return (
                            <tr
                              key={`${item.year}-${r.no}-${r.refRecos}`}
                              onClick={() => {
                                if (item.nodeId && onSelectRecoNode) {
                                  onSelectRecoNode(item.nodeId);
                                }
                                setSourceSubTab('ligne');
                              }}
                              className={`divide-x divide-slate-200 transition-colors ${
                                item.nodeId && onSelectRecoNode
                                  ? 'cursor-pointer'
                                  : ''
                              } ${isCurrent ? 'bg-[#EAF4FF]' : 'bg-white'}`}
                            >
                              {SOURCE_COLUMNS.map((col) => {
                                const val = String(r[col.key] ?? '');
                                const isLong = val.length > 42;
                                return (
                                  <td
                                    key={col.key}
                                    className={`px-3 py-2.5 align-top text-slate-800 transition-colors hover:bg-[#EAF4FF] hover:ring-1 hover:ring-inset hover:ring-sky-500 ${
                                      isLong ? 'min-w-[220px]' : 'whitespace-nowrap'
                                    }`}
                                  >
                                    {val || '—'}
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* VUE TABLE DES RECOMMANDATIONS ÉCHUES PAR RAPPORT À LA DATE DU JOUR */
          <div className="space-y-3">
            {/* Bandeau date de référence + KPI synthétiques */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-white px-4 py-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                  <CalendarRange className="h-4 w-4 text-rose-600" aria-hidden="true" />
                  <span>Date de référence (date du jour) :</span>
                  <input
                    type="date"
                    value={cutoffDateIso}
                    onChange={(e) => setCutoffDateIso(e.target.value || getTodayIsoLocal())}
                    className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 font-mono text-xs text-slate-900 focus:border-rose-600 focus:outline-none"
                  />
                </label>

                {cutoffDateIso !== getTodayIsoLocal() && (
                  <button
                    type="button"
                    onClick={() => setCutoffDateIso(getTodayIsoLocal())}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span>Aujourd&apos;hui</span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setRelanceResult(null);
                    setShowRelanceModal((v) => !v);
                  }}
                  disabled={filteredOverdueRows.length === 0}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-700 bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    Relancer par email (n8n ·{' '}
                    {selectedOverdueKeys.size > 0
                      ? `${targetedOverdueRows.length} sélect.`
                      : `${filteredOverdueRows.length}`}
                    )
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyOverdueTable}
                  disabled={filteredOverdueRows.length === 0}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  {copiedOverdue ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                      <span>Table copiée</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                      <span>Copier la table</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => void handleExportOverdueExcel()}
                  disabled={filteredOverdueRows.length === 0 || isExportingOverdue}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700 bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {isExportingOverdue
                      ? 'Export en cours...'
                      : 'Exporter Excel (.xlsx)'}
                  </span>
                </button>
              </div>
            </div>

            {showRelanceModal && (
              <div className="rounded-xl border border-rose-300 bg-white p-4 shadow-sm space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-rose-700">
                      Relance manuelle via Workflow n8n · Gmail OAuth2
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Expéditeur : ohada.finance@gmail.com · {targetedOverdueRows.length} recommandation(s) échue(s) ciblée(s)
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowRelanceModal(false)}
                    aria-label="Fermer le panneau de relance n8n"
                    className="rounded-lg border border-slate-200 p-1 text-slate-500 hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                  <div className="space-y-2.5 text-xs">
                    <label className="flex items-center gap-2 font-medium text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={relanceGroupByRecipient}
                        onChange={(e) => setRelanceGroupByRecipient(e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-rose-700"
                      />
                      <span>
                        Grouper les recommandations échues par destinataire (email audité)
                      </span>
                    </label>

                    <label className="block">
                      <span className="text-[11px] font-medium text-slate-600">
                        Objet personnalisé (optionnel — vide = objet standard dynamique)
                      </span>
                      <input
                        type="text"
                        value={relanceSubjectTemplate}
                        onChange={(e) => setRelanceSubjectTemplate(e.target.value)}
                        placeholder="[RELANCE AUDIT INTERNE] Recommandation échue {{refRecos}} — {{daysOverdue}} jour(s) de retard"
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
                      />
                    </label>

                    <label className="block">
                      <span className="text-[11px] font-medium text-slate-600">
                        Introduction personnalisée (optionnel — vide = texte standard)
                      </span>
                      <textarea
                        rows={2}
                        value={relanceIntroTemplate}
                        onChange={(e) => setRelanceIntroTemplate(e.target.value)}
                        placeholder="Laisser vide pour utiliser l'introduction standard du modèle."
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
                      />
                    </label>

                    <label className="block">
                      <span className="text-[11px] font-medium text-slate-600">
                        Formule de clôture / demande de pièces (Mail standard)
                      </span>
                      <textarea
                        rows={2}
                        value={relanceClosingTemplate}
                        onChange={(e) => setRelanceClosingTemplate(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
                      />
                    </label>
                  </div>

                  {relancePreviewSample && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-1.5">
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        Aperçu du mail standard (1er destinataire)
                      </div>
                      <div className="text-[11px] text-slate-700">
                        <strong>De :</strong> ohada.finance@gmail.com
                      </div>
                      <div className="text-[11px] text-slate-700">
                        <strong>À :</strong> {relancePreviewSample.to || '—'} ({relancePreviewSample.responsable})
                      </div>
                      {relancePreviewSample.cc && (
                        <div className="text-[11px] text-slate-700">
                          <strong>Cc :</strong> {relancePreviewSample.cc}
                        </div>
                      )}
                      <div className="text-[11px] text-slate-900">
                        <strong>Objet :</strong> {relancePreviewSample.subject}
                      </div>
                      <div className="mt-2 rounded border border-slate-200 bg-white p-2.5 text-[11px] text-slate-700 space-y-1.5 leading-relaxed">
                        <p>
                          Bonjour <strong>{relancePreviewSample.responsable}</strong>,
                        </p>
                        <p>{relancePreviewSample.intro}</p>
                        <div className="rounded bg-rose-50 px-2 py-1 font-mono text-[10.5px] text-rose-900">
                          {relancePreviewSample.rows.length} reco(s) incluse(s) dans le tableau HTML :{' '}
                          {relancePreviewSample.rows.map((x) => x.record.refRecos).join(', ')}
                        </div>
                        <p>{relanceClosingTemplate}</p>
                        <p className="text-slate-500">
                          Direction de l&apos;Audit Interne · ohada.finance@gmail.com
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {relanceResult && (
                  <div
                    className={`rounded-lg border px-3 py-2 text-xs ${
                      relanceResult.ok
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                        : 'border-rose-200 bg-rose-50 text-rose-900'
                    }`}
                  >
                    <div className="font-semibold">{relanceResult.message}</div>
                    {relanceResult.details && relanceResult.details.length > 0 && (
                      <ul className="mt-1.5 space-y-0.5 text-[11px]">
                        {relanceResult.details.slice(0, 8).map((d, idx) => (
                          <li key={idx}>
                            • <strong>{d.recipientEmail || 'Sans email'}</strong> ({d.refSummary}) :{' '}
                            {d.status} — {d.reason}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2.5">
                  <span className="text-[11px] text-slate-500">
                    Workflow n8n : <code className="font-mono">Doc suivi recos relance n8n/workflow_n8n_suivi_recos_relance.json</code>
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isSendingRelance}
                      onClick={() => void handleDispatchRelanceN8n(true)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                    >
                      {isSendingRelance ? 'Traitement...' : 'Simuler (Dry-run n8n)'}
                    </button>
                    <button
                      type="button"
                      disabled={isSendingRelance}
                      onClick={() => void handleDispatchRelanceN8n(false)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-700 bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-40 cursor-pointer"
                    >
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {isSendingRelance
                          ? 'Envoi en cours...'
                          : 'Envoyer relances (ohada.finance@gmail.com)'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Cartes KPI synthétiques */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-xl border border-rose-200 bg-white px-3.5 py-2.5">
                <div className="text-[11px] font-medium text-slate-500">
                  Recos échues (filtrées)
                </div>
                <div className="mt-0.5 font-mono text-lg font-bold text-rose-700 tabular-nums">
                  {overdueStats.total}
                </div>
              </div>
              <div className="rounded-xl border border-red-200 bg-white px-3.5 py-2.5">
                <div className="text-[11px] font-medium text-slate-500">
                  Critiques échues
                </div>
                <div className="mt-0.5 font-mono text-lg font-bold text-red-700 tabular-nums">
                  {overdueStats.critical}
                </div>
              </div>
              <div className="rounded-xl border border-amber-200 bg-white px-3.5 py-2.5">
                <div className="text-[11px] font-medium text-slate-500">
                  Reports déjà dépassés
                </div>
                <div className="mt-0.5 font-mono text-lg font-bold text-amber-700 tabular-nums">
                  {overdueStats.withReport}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5">
                <div className="text-[11px] font-medium text-slate-500">
                  Retard moyen / max
                </div>
                <div className="mt-0.5 font-mono text-sm font-bold text-slate-900 tabular-nums">
                  {overdueStats.avgDays}j / {overdueStats.maxDays}j
                </div>
              </div>
            </div>

            {/* Barre de recherche, filtres et tri */}
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5">
              <div className="relative min-w-[200px] flex-1">
                <Search
                  className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={overdueSearch}
                  onChange={(e) => setOverdueSearch(e.target.value)}
                  placeholder="Rechercher réf., intitulé, mission, direction, responsable..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-rose-600 focus:outline-none"
                />
              </div>

              <select
                value={overdueYearFilter}
                onChange={(e) =>
                  setOverdueYearFilter(e.target.value as 'all' | '2025' | '2024')
                }
                aria-label="Filtrer par exercice"
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800"
              >
                <option value="all">Tous exercices</option>
                <option value="2025">2025</option>
                <option value="2024">2024</option>
              </select>

              <select
                value={overdueRiskFilter}
                onChange={(e) =>
                  setOverdueRiskFilter(
                    e.target.value as 'all' | 'Critique' | 'Majeur' | 'Modéré' | 'Mineur'
                  )
                }
                aria-label="Filtrer par criticité"
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800"
              >
                <option value="all">Toutes criticités</option>
                <option value="Critique">Critique</option>
                <option value="Majeur">Majeur</option>
                <option value="Modéré">Modéré</option>
                <option value="Mineur">Mineur</option>
              </select>

              <select
                value={overdueStatusFilter}
                onChange={(e) =>
                  setOverdueStatusFilter(
                    e.target.value as 'all-open' | 'Non réalisé' | 'Reporté' | 'En attente'
                  )
                }
                aria-label="Filtrer par statut"
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800"
              >
                <option value="all-open">Tous statuts ouverts</option>
                <option value="Non réalisé">Non réalisé</option>
                <option value="Reporté">Reporté</option>
                <option value="En attente">En attente</option>
              </select>

              <select
                value={overdueSortBy}
                onChange={(e) =>
                  setOverdueSortBy(
                    e.target.value as 'days-desc' | 'days-asc' | 'risk' | 'ref'
                  )
                }
                aria-label="Trier les recommandations échues"
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800"
              >
                <option value="days-desc">Tri : Retard décroissant</option>
                <option value="days-asc">Tri : Retard croissant</option>
                <option value="risk">Tri : Criticité puis retard</option>
                <option value="ref">Tri : Référence</option>
              </select>
            </div>

            {/* Table des recos échues */}
            <div className="overflow-x-auto rounded-lg border border-slate-300/90 bg-white shadow-[0_6px_18px_-3px_rgba(15,23,42,0.22),0_3px_8px_-2px_rgba(15,23,42,0.14)]">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="wf-table-head-row divide-x text-[12px] font-semibold">
                    <th className="px-2.5 py-2.5 text-center whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={allVisibleOverdueSelected}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedOverdueKeys(
                              new Set(filteredOverdueRows.map((it) => getOverdueKey(it)))
                            );
                          } else {
                            setSelectedOverdueKeys(new Set());
                          }
                        }}
                        aria-label="Sélectionner toutes les recos échues"
                        className="h-3.5 w-3.5 rounded border-slate-300 cursor-pointer"
                      />
                    </th>
                    <th className="px-3 py-2.5 font-mono whitespace-nowrap">N°</th>
                    <th className="px-3 py-2.5 whitespace-nowrap">Réf. Recos</th>
                    <th className="px-3 py-2.5 min-w-[220px]">Intitulé de la recommandation</th>
                    <th className="px-3 py-2.5 min-w-[180px]">Mission</th>
                    <th className="px-3 py-2.5 whitespace-nowrap">Direction</th>
                    <th className="px-3 py-2.5 whitespace-nowrap">Responsable</th>
                    <th className="px-3 py-2.5 whitespace-nowrap">Délai initial</th>
                    <th className="px-3 py-2.5 whitespace-nowrap">Report délai</th>
                    <th className="px-3 py-2.5 whitespace-nowrap">Échéance retenue</th>
                    <th className="px-3 py-2.5 text-right whitespace-nowrap">Retard</th>
                    <th className="px-3 py-2.5 whitespace-nowrap">Criticité</th>
                    <th className="px-3 py-2.5 whitespace-nowrap">Statut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {filteredOverdueRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={13}
                        className="px-4 py-8 text-center text-xs text-slate-500"
                      >
                        Aucune recommandation échue par rapport au{' '}
                        {formatFrDate(referenceDate)} pour les filtres sélectionnés.
                      </td>
                    </tr>
                  ) : (
                    filteredOverdueRows.map((item) => {
                      const r = item.record;
                      const rowKey = getOverdueKey(item);
                      const isRowChecked = selectedOverdueKeys.has(rowKey);
                      const isCurrent =
                        r.refRecos === record.refRecos && r.no === record.no;
                      const riskBadgeClass =
                        r.evaluationRisque === 'Critique'
                          ? 'bg-red-100 text-red-800 border-red-200'
                          : r.evaluationRisque === 'Majeur'
                          ? 'bg-amber-100 text-amber-800 border-amber-200'
                          : r.evaluationRisque === 'Modéré'
                          ? 'bg-sky-100 text-sky-800 border-sky-200'
                          : 'bg-slate-100 text-slate-700 border-slate-200';
                      const statutBadgeClass =
                        r.statut === 'Non réalisé'
                          ? 'bg-rose-100 text-rose-800 border-rose-200'
                          : r.statut === 'Reporté'
                          ? 'bg-amber-100 text-amber-800 border-amber-200'
                          : 'bg-sky-100 text-sky-800 border-sky-200';

                      return (
                        <tr
                          key={rowKey}
                          onClick={() => {
                            if (item.nodeId && onSelectRecoNode) {
                              onSelectRecoNode(item.nodeId);
                              setViewMode('accordeon');
                            }
                          }}
                          title="Cliquer pour ouvrir cette recommandation dans la vue accordéon"
                          className={`divide-x divide-slate-200 transition-colors hover:bg-[#EAF4FF] ${
                            item.nodeId && onSelectRecoNode ? 'cursor-pointer' : ''
                          } ${isRowChecked || isCurrent ? 'bg-[#EAF4FF]' : 'bg-white'}`}
                        >
                          <td
                            onClick={(e) => e.stopPropagation()}
                            className="px-2.5 py-2.5 text-center whitespace-nowrap"
                          >
                            <input
                              type="checkbox"
                              checked={isRowChecked}
                              onChange={(e) => {
                                setSelectedOverdueKeys((prev) => {
                                  const next = new Set(prev);
                                  if (e.target.checked) next.add(rowKey);
                                  else next.delete(rowKey);
                                  return next;
                                });
                              }}
                              aria-label={`Sélectionner ${r.refRecos}`}
                              className="h-3.5 w-3.5 rounded border-slate-300 cursor-pointer"
                            />
                          </td>
                          <td className="px-3 py-2.5 font-mono text-[11px] text-slate-500 tabular-nums whitespace-nowrap">
                            {r.no}
                          </td>
                          <td className="px-3 py-2.5 font-mono font-semibold text-slate-900 whitespace-nowrap">
                            {r.refRecos}
                          </td>
                          <td className="px-3 py-2.5 text-slate-800 leading-snug">
                            <div className="font-medium text-slate-900">
                              {r.intituleRecos}
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-500 line-clamp-2">
                              {r.intitule}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-slate-700">{r.mission}</td>
                          <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">
                            {r.direction}
                          </td>
                          <td className="px-3 py-2.5 text-slate-800 whitespace-nowrap">
                            {r.responsable}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                            {r.delai}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                            {r.reportDelai || 'Néant'}
                          </td>
                          <td className="px-3 py-2.5 font-mono font-semibold text-rose-700 tabular-nums whitespace-nowrap">
                            {item.effectiveDeadlineStr}
                            {item.isReportedDeadline && (
                              <span className="ml-1 rounded bg-amber-100 px-1 py-0.5 text-[9px] font-sans font-semibold text-amber-800">
                                rep.
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono font-bold text-rose-700 tabular-nums whitespace-nowrap">
                            +{item.daysOverdue} j
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <span
                              className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold ${riskBadgeClass}`}
                            >
                              {r.evaluationRisque}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <span
                              className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-medium ${statutBadgeClass}`}
                            >
                              {r.statut}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
