import * as XLSX from 'xlsx';
import {
  AuditPlanCustomRubrique,
  AuditPlanMissionMeta,
  AuditPlanScheduleStatus,
  AuditPlanSortDirection,
  AuditPlanSortField,
  MissionTodoTask,
  WorkflowNodeStatus,
  WorkflowTreeNode,
} from '../types/workflow';
import {
  AUDIT_PLAN_PHASES_ORDER,
  buildMissionNodeFromBlueprint,
  classifyScheduleStatus,
  computeWorkingDaysBetween,
  extractPlanMissionsFromTrees,
  IndustrialMissionBlueprint,
  LiveAuditPlanMission,
} from '../data/auditPlanWorkflowData';
import {
  addWorkingDays,
  DEFAULT_AUDITOR_PROFILES,
  round2,
  snapToWorkingDay,
  WORKDAY_HOURS,
} from './auditTodoOps';
import {
  cloneNodeWithFreshIds,
  findNodeById,
  isNodeLockedOrWithinLockedAncestor,
  sortExercicesChronologically,
} from './workflowTreeOps';
import { sanitizeFilenameSegment } from './etatExportEngine';

export interface AuditPlanDestination {
  id: string;
  label: string;
  kind: 'nature' | 'exercice' | 'root';
  exerciceLabel: string;
  rootLabel: string;
  rootId: string;
}

export interface CreatePlanMissionInput {
  code?: string;
  titre: string;
  secteur: string;
  exercice: string;
  direction: string;
  objectif: string;
  perimetre: string;
  risque: AuditPlanMissionMeta['risque'];
  normeCripp: string;
  chefMission: string;
  auditeurs: string[];
  startDate: string;
  dureeSemaines: number;
  progressionPct?: number;
  customFields?: Record<string, string>;
}

export type PlanExcelMappableField =
  | 'code'
  | 'titre'
  | 'direction'
  | 'objectif'
  | 'perimetre'
  | 'risque'
  | 'normeCripp'
  | 'chefMission'
  | 'auditeurs'
  | 'dureeSemaines'
  | 'dateDebut'
  | 'progressionPct'
  | 'secteur'
  | 'exercice';

export interface ParsedPlanExcelSheetPreview {
  sheetNames: string[];
  activeSheet: string;
  headers: string[];
  rows: string[][];
  autoMapping: Record<string, string>;
}

export interface AuditorWorkloadSummary {
  auditor: string;
  name: string;
  missionsCount: number;
  totalPlannedHours: number;
  totalActualHours: number;
  overloadedDays: Array<{ date: string; hours: number; tasksCount: number }>;
  missionCodes: string[];
}

export interface ChefDelayReminderGroup {
  chefMission: string;
  auditorName: string;
  delayedMissions: Array<{
    code: string;
    titre: string;
    direction: string;
    ecartJours: number;
    progressionPct: number;
    dateFinPrevue: string;
    dateFinReelle: string;
  }>;
  delayedTasksCount: number;
}

export function collectAuditPlanDestinations(
  trees: WorkflowTreeNode[]
): AuditPlanDestination[] {
  const destinations: AuditPlanDestination[] = [];
  for (const root of trees) {
    const walk = (node: WorkflowTreeNode, exerciceLabel: string) => {
      const nextEx = node.nodeType === 'exercice' ? node.label : exerciceLabel;
      if (node.nodeType === 'nature' && node.natureId === 'plan-audit') {
        destinations.push({
          id: node.id,
          label: `${root.label} › ${nextEx || 'Général'} › ${node.label}`,
          kind: 'nature',
          exerciceLabel: nextEx || '2026',
          rootLabel: root.label,
          rootId: root.id,
        });
      }
      node.children?.forEach((c) => walk(c, nextEx));
    };
    walk(root, '');
  }
  return destinations;
}

export function getNextPlanMissionNumber(trees: WorkflowTreeNode[]): number {
  const all = extractPlanMissionsFromTrees(trees);
  let maxNo = 0;
  for (const m of all) {
    if (m.meta.no > maxNo) maxNo = m.meta.no;
  }
  return maxNo + 1;
}

export function generateUniquePlanCode(
  trees: WorkflowTreeNode[],
  exercice = '2026',
  prefixCode = 'IND',
  reserved?: Set<string>
): string {
  const all = extractPlanMissionsFromTrees(trees);
  const used = new Set(all.map((m) => m.meta.code.trim().toUpperCase()));
  if (reserved) {
    reserved.forEach((c) => used.add(c.trim().toUpperCase()));
  }
  const yrShort = (exercice.match(/\d{4}/)?.[0] || '2026').slice(-2);
  let seq = all.length + 1;
  while (seq < 999) {
    const candidate = `${prefixCode}-${yrShort}-${String(seq).padStart(2, '0')}`;
    if (!used.has(candidate.toUpperCase())) {
      if (reserved) reserved.add(candidate.toUpperCase());
      return candidate;
    }
    seq += 1;
  }
  return `${prefixCode}-${yrShort}-${Date.now().toString().slice(-3)}`;
}

export function resolvePlanAuditTargetContainerId(
  trees: WorkflowTreeNode[],
  targetNodeId?: string
): string | undefined {
  if (targetNodeId) {
    const target = findNodeById(trees, targetNodeId);
    if (target) {
      if (target.nodeType === 'nature' && target.natureId === 'plan-audit') {
        return target.id;
      }
      // Chercher un parent nature plan-audit
      const findParentNature = (nodes: WorkflowTreeNode[]): string | undefined => {
        for (const n of nodes) {
          if (n.nodeType === 'nature' && n.natureId === 'plan-audit') {
            const contains = (sub: WorkflowTreeNode): boolean =>
              sub.id === targetNodeId || Boolean(sub.children?.some(contains));
            if (contains(n)) return n.id;
          }
          if (n.children?.length) {
            const found = findParentNature(n.children);
            if (found) return found;
          }
        }
        return undefined;
      };
      const parentNat = findParentNature(trees);
      if (parentNat) return parentNat;

      // Si exercice ciblé, chercher nature plan-audit à l'intérieur
      if (target.nodeType === 'exercice' && target.children) {
        const inside = target.children.find(
          (c) => c.nodeType === 'nature' && c.natureId === 'plan-audit'
        );
        if (inside) return inside.id;
      }
    }
  }
  const dests = collectAuditPlanDestinations(trees);
  return dests[0]?.id;
}

/**
 * Action 1 : Ajouter une mission d'audit complète (3 phases, 17 étapes CRIPP, 4 Outils, tâches 08h/j)
 */
export function createPlanMissionInTree(
  trees: WorkflowTreeNode[],
  input: CreatePlanMissionInput,
  targetNodeId: string | undefined,
  actor: string
): {
  trees: WorkflowTreeNode[];
  createdMissionId: string | null;
  targetContainerId?: string;
  error?: string;
} {
  const containerId = resolvePlanAuditTargetContainerId(trees, targetNodeId);
  if (!containerId) {
    return {
      trees,
      createdMissionId: null,
      error: 'Aucun dossier « Plan annuel d’audit » cible trouvé.',
    };
  }
  if (isNodeLockedOrWithinLockedAncestor(trees, containerId)) {
    return {
      trees,
      createdMissionId: null,
      error: 'Le dossier cible du Plan annuel d’audit est verrouillé par PIN.',
    };
  }

  const nextNo = getNextPlanMissionNumber(trees);
  const exerciceClean = (input.exercice || '2026').trim();
  const code =
    input.code?.trim() || generateUniquePlanCode(trees, exerciceClean, 'IND');
  const scopePrefix: 'user' | 'team' = containerId.startsWith('team-') ? 'team' : 'user';
  const auditeurs =
    input.auditeurs.length > 0
      ? input.auditeurs
      : [input.chefMission || actor || 'SEK'];

  const bp: IndustrialMissionBlueprint = {
    code,
    no: nextNo,
    titre: input.titre.trim() || `Nouvelle mission d'audit ${code}`,
    direction: input.direction.trim() || 'Direction Générale',
    objectif:
      input.objectif.trim() ||
      'Évaluer la maîtrise des risques et l’efficacité du dispositif de contrôle interne.',
    perimetre: input.perimetre.trim() || 'Périmètre principal de la mission',
    risque: input.risque || 'Élevé',
    normeCripp: input.normeCripp.trim() || 'Norme 9.4 — Plan d’audit fondé sur les risques',
    auditeurs,
    chefMission: input.chefMission || auditeurs[0] || 'SEK',
    startDate: snapToWorkingDay(input.startDate || `${exerciceClean}-01-12`),
    dureeSemaines: Math.max(1, Math.min(26, Math.round(input.dureeSemaines || 3))),
    scheduleStatus: 'normal',
    varianceDays: 0,
    progressionPct: Math.max(0, Math.min(100, Math.round(input.progressionPct ?? 0))),
    secteur: input.secteur.trim() || 'Industrie',
    exercice: exerciceClean,
    customFields: input.customFields ? { ...input.customFields } : {},
  };

  const uniqueSuffix = `-usr-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 5)}`;
  const missionNode = buildMissionNodeFromBlueprint(scopePrefix, bp, uniqueSuffix);
  missionNode.owner = bp.chefMission;
  missionNode.signature = actor || bp.chefMission;
  missionNode.auditTrail = [
    {
      id: `aud-pa-add-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actor: actor || 'OHA',
      action: 'Création mission Plan annuel d’audit',
      detail: `${bp.code} · ${bp.titre} (${bp.dureeSemaines} sem., 17 étapes)`,
    },
  ];

  const insertWalk = (nodes: WorkflowTreeNode[]): WorkflowTreeNode[] =>
    nodes.map((n) => {
      if (n.id === containerId) {
        return {
          ...n,
          children: [...(n.children || []), missionNode],
          auditTrail: [
            {
              id: `aud-pa-add-parent-${Date.now()}`,
              timestamp: new Date().toISOString(),
              actor: actor || 'OHA',
              action: 'Ajout mission au Plan annuel',
              detail: `${bp.code} · ${bp.titre}`,
            },
            ...(n.auditTrail || []),
          ].slice(0, 80),
        };
      }
      if (n.children?.length) {
        return { ...n, children: insertWalk(n.children) };
      }
      return n;
    });

  return {
    trees: insertWalk(trees),
    createdMissionId: missionNode.id,
    targetContainerId: containerId,
  };
}

/**
 * Action 2 : Parsing & Import Excel / CSV du Plan annuel d'audit
 */
function normalizeHeaderForMatch(raw: string): string {
  return (raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function autoMatchPlanColumn(
  header: string,
  customRubriques: AuditPlanCustomRubrique[] = []
): string {
  const h = normalizeHeaderForMatch(header);
  if (!h) return '';

  for (const rub of customRubriques) {
    if (normalizeHeaderForMatch(rub.label) === h) {
      return `custom:${rub.key}`;
    }
  }

  if (h === 'code' || h.includes('code mission') || h.includes('ref')) return 'code';
  if (h.includes('mission') && !h.includes('chef')) return 'titre';
  if (h.includes('intitule') || h.includes('titre')) return 'titre';
  if (h.includes('direction') || h.includes('entite')) return 'direction';
  if (h.includes('objectif')) return 'objectif';
  if (h.includes('perimetre') || h.includes('scope')) return 'perimetre';
  if (h.includes('risque') || h.includes('criticite')) return 'risque';
  if (h.includes('cripp') || h.includes('norme')) return 'normeCripp';
  if (h.includes('chef')) return 'chefMission';
  if (h.includes('equipe') || h.includes('auditeur')) return 'auditeurs';
  if (h.includes('duree') || h.includes('semaine')) return 'dureeSemaines';
  if (h.includes('debut') || h.includes('start')) return 'dateDebut';
  if (h.includes('avancement') || h.includes('progression') || h.includes('pct'))
    return 'progressionPct';
  if (h.includes('secteur')) return 'secteur';
  if (h.includes('exercice') || h.includes('annee')) return 'exercice';

  return '';
}

export async function parsePlanExcelFileRawRows(
  file: File,
  sheetName?: string,
  customRubriques: AuditPlanCustomRubrique[] = []
): Promise<ParsedPlanExcelSheetPreview> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetNames = workbook.SheetNames;
  const activeSheet =
    sheetName && sheetNames.includes(sheetName) ? sheetName : sheetNames[0];
  const sheet = workbook.Sheets[activeSheet];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    raw: false,
  });

  // Trouver la première ligne contenant au moins 2 cellules non vides
  let headerIdx = 0;
  for (let i = 0; i < Math.min(matrix.length, 15); i++) {
    const nonEmpty = (matrix[i] || []).filter((c) => String(c ?? '').trim() !== '');
    if (nonEmpty.length >= 2) {
      headerIdx = i;
      break;
    }
  }

  const rawHeaders = (matrix[headerIdx] || []).map((c, idx) => {
    const val = String(c ?? '').trim();
    return val || `Colonne ${idx + 1}`;
  });
  const rows = matrix
    .slice(headerIdx + 1)
    .map((r) => rawHeaders.map((_, idx) => String((r || [])[idx] ?? '').trim()))
    .filter((r) => r.some((cell) => cell !== ''));

  const autoMapping: Record<string, string> = {};
  rawHeaders.forEach((h) => {
    autoMapping[h] = autoMatchPlanColumn(h, customRubriques);
  });

  return {
    sheetNames,
    activeSheet,
    headers: rawHeaders,
    rows,
    autoMapping,
  };
}

function normalizeImportedDateToIso(raw: string, fallbackYear = '2026'): string {
  const clean = (raw || '').trim();
  if (!clean) return `${fallbackYear}-01-12`;
  const iso = clean.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (iso) {
    return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
  }
  const fr = clean.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (fr) {
    const y = fr[3].length === 2 ? `20${fr[3]}` : fr[3];
    return `${y}-${fr[2].padStart(2, '0')}-${fr[1].padStart(2, '0')}`;
  }
  return `${fallbackYear}-01-12`;
}

function normalizeImportedRisque(raw: string): AuditPlanMissionMeta['risque'] {
  const s = (raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (s.includes('crit')) return 'Critique';
  if (s.includes('elev') || s.includes('haut') || s.includes('maj')) return 'Élevé';
  if (s.includes('faib') || s.includes('bas')) return 'Faible';
  return 'Moyen';
}

export function mapRawRowsToPlanInputs(
  headers: string[],
  rows: string[][],
  mapping: Record<string, string>,
  defaultExercice = '2026'
): CreatePlanMissionInput[] {
  const out: CreatePlanMissionInput[] = [];
  rows.forEach((row, rIdx) => {
    const draft: CreatePlanMissionInput = {
      code: '',
      titre: '',
      secteur: 'Industrie',
      exercice: defaultExercice,
      direction: 'Direction Générale',
      objectif: '',
      perimetre: '',
      risque: 'Élevé',
      normeCripp: 'Norme 9.4 — Plan d’audit fondé sur les risques',
      chefMission: 'SEK',
      auditeurs: ['SEK', 'JFK', 'TAK'],
      startDate: `${defaultExercice}-01-12`,
      dureeSemaines: 3,
      progressionPct: 0,
      customFields: {},
    };

    headers.forEach((h, cIdx) => {
      const targetField = mapping[h];
      const cell = (row[cIdx] || '').trim();
      if (!targetField || !cell) return;

      if (targetField.startsWith('custom:')) {
        const key = targetField.slice('custom:'.length);
        draft.customFields = { ...(draft.customFields || {}), [key]: cell };
        return;
      }

      switch (targetField as PlanExcelMappableField) {
        case 'code':
          draft.code = cell;
          break;
        case 'titre':
          draft.titre = cell;
          break;
        case 'direction':
          draft.direction = cell;
          break;
        case 'objectif':
          draft.objectif = cell;
          break;
        case 'perimetre':
          draft.perimetre = cell;
          break;
        case 'risque':
          draft.risque = normalizeImportedRisque(cell);
          break;
        case 'normeCripp':
          draft.normeCripp = cell;
          break;
        case 'chefMission':
          draft.chefMission = cell.toUpperCase().slice(0, 10);
          break;
        case 'auditeurs': {
          const parsedAuds = cell
            .replace(/^\d+\s*\(/, '')
            .replace(/\)$/, '')
            .split(/[,;/\s]+/)
            .map((a) => a.trim().toUpperCase())
            .filter((a) => a.length >= 2 && a.length <= 8);
          if (parsedAuds.length > 0) {
            draft.auditeurs = Array.from(new Set(parsedAuds));
          }
          break;
        }
        case 'dureeSemaines': {
          const num = Number.parseFloat(cell.replace(/[^\d.]/g, ''));
          if (!Number.isNaN(num) && num > 0) {
            draft.dureeSemaines = Math.max(1, Math.min(26, Math.round(num)));
          }
          break;
        }
        case 'dateDebut':
          draft.startDate = normalizeImportedDateToIso(cell, draft.exercice);
          break;
        case 'progressionPct': {
          const num = Number.parseFloat(cell.replace(/[^\d.]/g, ''));
          if (!Number.isNaN(num)) {
            draft.progressionPct = Math.max(0, Math.min(100, Math.round(num)));
          }
          break;
        }
        case 'secteur':
          draft.secteur = cell;
          break;
        case 'exercice': {
          const yr = cell.match(/\d{4}/)?.[0];
          draft.exercice = yr || cell;
          break;
        }
      }
    });

    if (!draft.titre && !draft.code && !draft.objectif) return;
    if (!draft.titre) draft.titre = `Mission importée #${rIdx + 1}`;
    if (!draft.auditeurs.includes(draft.chefMission) && draft.chefMission) {
      draft.auditeurs = [draft.chefMission, ...draft.auditeurs];
    }
    out.push(draft);
  });
  return out;
}

export function downloadAuditPlanTemplateExcel(
  customRubriques: AuditPlanCustomRubrique[] = []
) {
  const headers = [
    'Code',
    'Mission d’audit',
    'Direction',
    'Objectif principal',
    'Périmètre',
    'Risque',
    'Chef de mission',
    'Équipe (Auditeurs)',
    'Durée (semaines)',
    'Date début',
    'Avancement (%)',
    'Norme CRIPP',
    'Secteur',
    'Exercice',
    ...customRubriques.map((r) => r.label),
  ];
  const sampleRow = [
    'IND-26-99',
    'Audit Contrôle Qualité Ligne Emballage',
    'Direction Qualité & Méthodes',
    'Vérifier la conformité des contrôles qualité en bout de ligne et la maîtrise des rebuts.',
    'Atelier Conditionnement Nord',
    'Élevé',
    'SEK',
    'SEK, JFK, TAK',
    '3',
    '15/06/2026',
    '0',
    'Norme 13.6 — Programme de travail',
    'Industrie',
    '2026',
    ...customRubriques.map(() => ''),
  ];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([headers, sampleRow]);
  ws['!cols'] = headers.map((h) => ({ wch: Math.max(16, h.length + 4) }));
  XLSX.utils.book_append_sheet(wb, ws, 'Modele_Plan_Audit');
  XLSX.writeFile(wb, 'Modele_Import_Plan_Annuel_Audit.xlsx');
}

export function importPlanMissionsBatchInTree(
  trees: WorkflowTreeNode[],
  inputs: CreatePlanMissionInput[],
  targetNodeId: string | undefined,
  mode: 'append' | 'replace',
  actor: string
): {
  trees: WorkflowTreeNode[];
  importedCount: number;
  firstMissionId: string | null;
  error?: string;
} {
  const containerId = resolvePlanAuditTargetContainerId(trees, targetNodeId);
  if (!containerId) {
    return {
      trees,
      importedCount: 0,
      firstMissionId: null,
      error: 'Aucun dossier « Plan annuel d’audit » cible.',
    };
  }
  if (isNodeLockedOrWithinLockedAncestor(trees, containerId)) {
    return {
      trees,
      importedCount: 0,
      firstMissionId: null,
      error: 'Dossier cible verrouillé par code PIN.',
    };
  }
  if (inputs.length === 0) {
    return { trees, importedCount: 0, firstMissionId: null };
  }

  const scopePrefix: 'user' | 'team' = containerId.startsWith('team-') ? 'team' : 'user';
  const baseNo = mode === 'replace' ? 1 : getNextPlanMissionNumber(trees);
  const reservedCodes =
    mode === 'replace'
      ? new Set<string>()
      : new Set(extractPlanMissionsFromTrees(trees).map((m) => m.meta.code.toUpperCase()));

  const newMissionNodes: WorkflowTreeNode[] = inputs.map((inp, idx) => {
    const no = baseNo + idx;
    const exerciceClean = (inp.exercice || '2026').trim();
    const code =
      inp.code?.trim() && !reservedCodes.has(inp.code.trim().toUpperCase())
        ? inp.code.trim()
        : generateUniquePlanCode(trees, exerciceClean, 'IND', reservedCodes);
    reservedCodes.add(code.toUpperCase());

    const bp: IndustrialMissionBlueprint = {
      code,
      no,
      titre: inp.titre.trim() || `Mission ${code}`,
      direction: inp.direction.trim() || 'Direction Générale',
      objectif:
        inp.objectif.trim() ||
        'Évaluer la maîtrise des risques et l’efficacité du contrôle interne.',
      perimetre: inp.perimetre.trim() || 'Périmètre principal',
      risque: inp.risque || 'Élevé',
      normeCripp: inp.normeCripp.trim() || 'Norme 9.4 — Plan d’audit fondé sur les risques',
      auditeurs: inp.auditeurs.length > 0 ? inp.auditeurs : ['SEK', 'JFK'],
      chefMission: inp.chefMission || inp.auditeurs[0] || 'SEK',
      startDate: snapToWorkingDay(inp.startDate || `${exerciceClean}-01-12`),
      dureeSemaines: Math.max(1, Math.min(26, Math.round(inp.dureeSemaines || 3))),
      scheduleStatus: 'normal',
      varianceDays: 0,
      progressionPct: Math.max(0, Math.min(100, Math.round(inp.progressionPct ?? 0))),
      secteur: inp.secteur || 'Industrie',
      exercice: exerciceClean,
      customFields: inp.customFields ? { ...inp.customFields } : {},
    };
    const suffix = `-imp-${Date.now().toString(36)}-${idx + 1}`;
    const node = buildMissionNodeFromBlueprint(scopePrefix, bp, suffix);
    node.signature = actor || bp.chefMission;
    return node;
  });

  const walkUpdate = (nodes: WorkflowTreeNode[]): WorkflowTreeNode[] =>
    nodes.map((n) => {
      if (n.id === containerId) {
        return {
          ...n,
          children:
            mode === 'replace'
              ? newMissionNodes
              : [...(n.children || []), ...newMissionNodes],
          auditTrail: [
            {
              id: `aud-pa-imp-${Date.now()}`,
              timestamp: new Date().toISOString(),
              actor: actor || 'OHA',
              action:
                mode === 'replace'
                  ? 'Remplacement Plan d’audit depuis Excel/CSV'
                  : 'Import missions Excel/CSV dans Plan d’audit',
              detail: `${newMissionNodes.length} mission(s) intégrée(s)`,
            },
            ...(n.auditTrail || []),
          ].slice(0, 80),
        };
      }
      if (n.children?.length) {
        return { ...n, children: walkUpdate(n.children) };
      }
      return n;
    });

  return {
    trees: walkUpdate(trees),
    importedCount: newMissionNodes.length,
    firstMissionId: newMissionNodes[0]?.id || null,
  };
}

/**
 * Helper décalage de date ISO par N années (utilisé pour Duplication / Nouvel exercice)
 */
function shiftIsoDateByYears(isoDate: string, yearsOffset: number): string {
  if (!isoDate || yearsOffset === 0) return isoDate;
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return isoDate;
  const nextYear = Number.parseInt(m[1], 10) + yearsOffset;
  return snapToWorkingDay(`${nextYear}-${m[2]}-${m[3]}`);
}

function shiftMissionDatesByYears(
  missionNode: WorkflowTreeNode,
  targetYear: string,
  resetProgress: boolean
): WorkflowTreeNode {
  if (!missionNode.planMissionMeta) return missionNode;
  const prevYear = Number.parseInt(
    missionNode.planMissionMeta.exercice.match(/\d{4}/)?.[0] || '2026',
    10
  );
  const nextYearNum = Number.parseInt(targetYear.match(/\d{4}/)?.[0] || String(prevYear + 1), 10);
  const yearDiff = nextYearNum - prevYear;

  const shiftChildren = (children: WorkflowTreeNode[] = []): WorkflowTreeNode[] =>
    children.map((ch) => ({
      ...ch,
      dueDate: ch.dueDate ? shiftIsoDateByYears(ch.dueDate, yearDiff) : ch.dueDate,
      status: resetProgress ? 'todo' : ch.status,
      managerReviewed: resetProgress ? false : ch.managerReviewed,
      planStepMeta: ch.planStepMeta
        ? {
            ...ch.planStepMeta,
            dateDebut: shiftIsoDateByYears(ch.planStepMeta.dateDebut, yearDiff),
            dateFin: shiftIsoDateByYears(ch.planStepMeta.dateFin, yearDiff),
            dateFinReelle: shiftIsoDateByYears(
              ch.planStepMeta.dateFinReelle || ch.planStepMeta.dateFin,
              yearDiff
            ),
            progressionPct: resetProgress ? 0 : ch.planStepMeta.progressionPct,
            ecartJours: resetProgress ? 0 : ch.planStepMeta.ecartJours,
            statutProgression: resetProgress
              ? 'normal'
              : ch.planStepMeta.statutProgression,
          }
        : undefined,
      todoTasks: ch.todoTasks?.map((t) => ({
        ...t,
        plannedDate: shiftIsoDateByYears(t.plannedDate, yearDiff),
        plannedEndDate: t.plannedEndDate
          ? shiftIsoDateByYears(t.plannedEndDate, yearDiff)
          : undefined,
        actualEndDate: resetProgress ? undefined : t.actualEndDate,
        actualHours: resetProgress ? undefined : t.actualHours,
        varianceHours: resetProgress ? undefined : t.varianceHours,
        scheduleStatus: resetProgress ? 'normal' : t.scheduleStatus,
        status: resetProgress ? 'todo' : t.status,
      })),
      children: ch.children ? shiftChildren(ch.children) : undefined,
    }));

  const prevCode = missionNode.planMissionMeta.code;
  const yrTwoDigits = String(nextYearNum).slice(-2);
  const prevTwoDigits = String(prevYear).slice(-2);
  const nextCode = prevCode.includes(`-${prevTwoDigits}-`)
    ? prevCode.replace(`-${prevTwoDigits}-`, `-${yrTwoDigits}-`)
    : `${prevCode}-${yrTwoDigits}`;

  const rawTitle = missionNode.label.startsWith(`${prevCode} · `)
    ? missionNode.label.slice(`${prevCode} · `.length)
    : missionNode.label;

  return {
    ...missionNode,
    label: `${nextCode} · ${rawTitle}`,
    dueDate: shiftIsoDateByYears(missionNode.dueDate || '', yearDiff),
    status: resetProgress ? 'todo' : missionNode.status,
    managerReviewed: resetProgress ? false : missionNode.managerReviewed,
    planMissionMeta: {
      ...missionNode.planMissionMeta,
      code: nextCode,
      exercice: String(nextYearNum),
      dateDebut: shiftIsoDateByYears(missionNode.planMissionMeta.dateDebut, yearDiff),
      dateFinPrevue: shiftIsoDateByYears(
        missionNode.planMissionMeta.dateFinPrevue,
        yearDiff
      ),
      dateFinReelle: shiftIsoDateByYears(
        missionNode.planMissionMeta.dateFinReelle ||
          missionNode.planMissionMeta.dateFinPrevue,
        yearDiff
      ),
      progressionPct: resetProgress ? 0 : missionNode.planMissionMeta.progressionPct,
      heuresRealisees: resetProgress ? 0 : missionNode.planMissionMeta.heuresRealisees,
      ecartJours: resetProgress ? 0 : missionNode.planMissionMeta.ecartJours,
      statutProgression: resetProgress
        ? 'normal'
        : missionNode.planMissionMeta.statutProgression,
    },
    children: shiftChildren(missionNode.children),
  };
}

/**
 * Action 4 : Dupliquer une mission (copie immédiate ou reconduction)
 */
export function duplicatePlanMissionInTree(
  trees: WorkflowTreeNode[],
  missionNodeId: string,
  actor: string
): { trees: WorkflowTreeNode[]; duplicatedMissionId: string | null; error?: string } {
  const source = findNodeById(trees, missionNodeId);
  if (!source || !source.planMissionMeta) {
    return { trees, duplicatedMissionId: null, error: 'Mission introuvable.' };
  }
  if (isNodeLockedOrWithinLockedAncestor(trees, missionNodeId)) {
    return {
      trees,
      duplicatedMissionId: null,
      error: 'Mission verrouillée par PIN — duplication impossible.',
    };
  }

  const nextNo = getNextPlanMissionNumber(trees);
  const allCodes = new Set(
    extractPlanMissionsFromTrees(trees).map((m) => m.meta.code.toUpperCase())
  );
  let copyCode = `${source.planMissionMeta.code}-BIS`;
  let idx = 2;
  while (allCodes.has(copyCode.toUpperCase())) {
    copyCode = `${source.planMissionMeta.code}-COP${idx}`;
    idx += 1;
  }

  const cloned = cloneNodeWithFreshIds(source, actor);
  const prevCode = source.planMissionMeta.code;
  const rawTitle = source.label.startsWith(`${prevCode} · `)
    ? source.label.slice(`${prevCode} · `.length)
    : source.label;

  cloned.label = `${copyCode} · ${rawTitle} (copie)`;
  cloned.planMissionMeta = {
    ...source.planMissionMeta,
    code: copyCode,
    no: nextNo,
    customFields: source.planMissionMeta.customFields
      ? { ...source.planMissionMeta.customFields }
      : {},
  };
  cloned.auditTrail = [
    {
      id: `aud-pa-dup-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actor: actor || 'OHA',
      action: 'Duplication mission Plan d’audit',
      detail: `Copie de ${prevCode} → ${copyCode}`,
    },
  ];

  const insertAfter = (nodes: WorkflowTreeNode[]): WorkflowTreeNode[] => {
    const out: WorkflowTreeNode[] = [];
    for (const n of nodes) {
      if (n.id === missionNodeId) {
        out.push(n, cloned);
      } else if (n.children?.length) {
        out.push({ ...n, children: insertAfter(n.children) });
      } else {
        out.push(n);
      }
    }
    return out;
  };

  return {
    trees: insertAfter(trees),
    duplicatedMissionId: cloned.id,
  };
}

/**
 * Action 5 : Initialiser un nouvel exercice de Plan annuel d'audit (ex. Plan 2027)
 */
export function initializeAuditPlanExerciceInTree(
  trees: WorkflowTreeNode[],
  opts: {
    rootId: string;
    year: string;
    reconductMissionIds?: string[];
    resetProgress?: boolean;
  },
  actor: string
): {
  trees: WorkflowTreeNode[];
  createdExerciceId: string;
  createdNatureId: string;
  reconductedCount: number;
  error?: string;
} {
  const cleanYear = (opts.year || '2027').trim().match(/\d{4}/)?.[0] || '2027';
  const targetRoot = findNodeById(trees, opts.rootId) || trees[0];
  if (!targetRoot) {
    return {
      trees,
      createdExerciceId: '',
      createdNatureId: '',
      reconductedCount: 0,
      error: 'Racine Workflow introuvable.',
    };
  }

  const scopePrefix: 'user' | 'team' = targetRoot.id.includes('team') ? 'team' : 'user';
  const exLabel = `Exercice ${cleanYear}`;
  const uid = `${Date.now().toString(36)}`;

  const reconductNodes: WorkflowTreeNode[] = [];
  let nextNo = getNextPlanMissionNumber(trees);
  for (const mId of opts.reconductMissionIds || []) {
    const src = findNodeById(trees, mId);
    if (!src || !src.planMissionMeta) continue;
    const cloned = cloneNodeWithFreshIds(src, actor);
    const shifted = shiftMissionDatesByYears(
      cloned,
      cleanYear,
      opts.resetProgress !== false
    );
    if (shifted.planMissionMeta) {
      shifted.planMissionMeta.no = nextNo;
      nextNo += 1;
    }
    reconductNodes.push(shifted);
  }

  const existingEx = (targetRoot.children || []).find(
    (c) => c.nodeType === 'exercice' && c.label.trim().toLowerCase() === exLabel.toLowerCase()
  );

  if (existingEx) {
    const existingPlanNat = (existingEx.children || []).find(
      (c) => c.nodeType === 'nature' && c.natureId === 'plan-audit'
    );
    if (existingPlanNat) {
      const nextTrees = trees.map((root) => {
        if (root.id !== targetRoot.id) return root;
        return {
          ...root,
          children: (root.children || []).map((ex) => {
            if (ex.id !== existingEx.id) return ex;
            return {
              ...ex,
              children: (ex.children || []).map((nat) =>
                nat.id === existingPlanNat.id
                  ? {
                      ...nat,
                      children: [...(nat.children || []), ...reconductNodes],
                    }
                  : nat
              ),
            };
          }),
        };
      });
      return {
        trees: sortExercicesChronologically(nextTrees),
        createdExerciceId: existingEx.id,
        createdNatureId: existingPlanNat.id,
        reconductedCount: reconductNodes.length,
      };
    }

    const newNatId = `${scopePrefix}-${cleanYear}-plan-audit-${uid}`;
    const newNat: WorkflowTreeNode = {
      id: newNatId,
      label: `Workflow Plan annuel d'audit (${cleanYear})`,
      nodeType: 'nature',
      natureId: 'plan-audit',
      owner: actor || 'OHA',
      children: reconductNodes,
      auditTrail: [
        {
          id: `aud-ex-init-${uid}`,
          timestamp: new Date().toISOString(),
          actor: actor || 'OHA',
          action: `Initialisation Plan annuel d'audit ${cleanYear}`,
          detail: `${reconductNodes.length} mission(s) reconduite(s)`,
        },
      ],
    };
    const nextTrees = trees.map((root) =>
      root.id === targetRoot.id
        ? {
            ...root,
            children: (root.children || []).map((ex) =>
              ex.id === existingEx.id
                ? { ...ex, children: [...(ex.children || []), newNat] }
                : ex
            ),
          }
        : root
    );
    return {
      trees: sortExercicesChronologically(nextTrees),
      createdExerciceId: existingEx.id,
      createdNatureId: newNatId,
      reconductedCount: reconductNodes.length,
    };
  }

  const newExId = `${scopePrefix}-ex-${cleanYear}-${uid}`;
  const newNatId = `${scopePrefix}-${cleanYear}-plan-audit-${uid}`;
  const newExNode: WorkflowTreeNode = {
    id: newExId,
    label: exLabel,
    nodeType: 'exercice',
    owner: actor || 'OHA',
    children: [
      {
        id: newNatId,
        label: `Workflow Plan annuel d'audit (${cleanYear})`,
        nodeType: 'nature',
        natureId: 'plan-audit',
        owner: actor || 'OHA',
        children: reconductNodes,
        auditTrail: [
          {
            id: `aud-ex-init-${uid}`,
            timestamp: new Date().toISOString(),
            actor: actor || 'OHA',
            action: `Initialisation Plan annuel d'audit ${cleanYear}`,
            detail: `${reconductNodes.length} mission(s) reconduite(s)`,
          },
        ],
      },
    ],
  };

  const nextTrees = trees.map((root) =>
    root.id === targetRoot.id
      ? { ...root, children: [...(root.children || []), newExNode] }
      : root
  );

  return {
    trees: sortExercicesChronologically(nextTrees),
    createdExerciceId: newExId,
    createdNatureId: newNatId,
    reconductedCount: reconductNodes.length,
  };
}

/**
 * Action 7 : Analyse de charge 08h/j par auditeur & Réallocation d'équipe
 */
export function computeAuditorWorkloadMatrix(
  missions: LiveAuditPlanMission[]
): AuditorWorkloadSummary[] {
  const map = new Map<
    string,
    {
      missionCodes: Set<string>;
      totalPlannedHours: number;
      totalActualHours: number;
      byDate: Map<string, { hours: number; tasksCount: number }>;
    }
  >();

  DEFAULT_AUDITOR_PROFILES.forEach((p) => {
    map.set(p.code, {
      missionCodes: new Set(),
      totalPlannedHours: 0,
      totalActualHours: 0,
      byDate: new Map(),
    });
  });

  for (const m of missions) {
    for (const aud of m.meta.auditeurs) {
      if (!map.has(aud)) {
        map.set(aud, {
          missionCodes: new Set(),
          totalPlannedHours: 0,
          totalActualHours: 0,
          byDate: new Map(),
        });
      }
      map.get(aud)!.missionCodes.add(m.meta.code);
    }

    for (const row of m.allTasks) {
      const t = row.task;
      const aud = (t.auditor || 'SEK').trim().toUpperCase();
      if (!map.has(aud)) {
        map.set(aud, {
          missionCodes: new Set(),
          totalPlannedHours: 0,
          totalActualHours: 0,
          byDate: new Map(),
        });
      }
      const entry = map.get(aud)!;
      entry.missionCodes.add(m.meta.code);
      const hrs = t.plannedDurationHours || 0;
      entry.totalPlannedHours += hrs;
      entry.totalActualHours += t.actualHours !== undefined ? t.actualHours : hrs;

      const day = t.plannedDate || m.meta.dateDebut;
      if (day) {
        const cur = entry.byDate.get(day) || { hours: 0, tasksCount: 0 };
        cur.hours += hrs;
        cur.tasksCount += 1;
        entry.byDate.set(day, cur);
      }
    }
  }

  return Array.from(map.entries()).map(([auditor, data]) => {
    const profile = DEFAULT_AUDITOR_PROFILES.find((p) => p.code === auditor);
    const overloadedDays = Array.from(data.byDate.entries())
      .filter(([, info]) => info.hours > WORKDAY_HOURS)
      .map(([date, info]) => ({
        date,
        hours: round2(info.hours),
        tasksCount: info.tasksCount,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    return {
      auditor,
      name: profile ? profile.name : `${auditor} · Auditeur`,
      missionsCount: data.missionCodes.size,
      totalPlannedHours: round2(data.totalPlannedHours),
      totalActualHours: round2(data.totalActualHours),
      overloadedDays,
      missionCodes: Array.from(data.missionCodes),
    };
  });
}

export function reallocateMissionTeamInTree(
  trees: WorkflowTreeNode[],
  missionNodeId: string,
  chefMission: string,
  auditeurs: string[],
  rebalanceTasks: boolean,
  actor: string
): { trees: WorkflowTreeNode[]; updated: boolean; error?: string } {
  if (isNodeLockedOrWithinLockedAncestor(trees, missionNodeId)) {
    return {
      trees,
      updated: false,
      error: 'Mission verrouillée par code PIN.',
    };
  }
  const cleanAuds =
    auditeurs.length > 0 ? Array.from(new Set(auditeurs)) : [chefMission || 'SEK'];
  const cleanChef = chefMission || cleanAuds[0];
  let updated = false;

  const walk = (nodes: WorkflowTreeNode[]): WorkflowTreeNode[] =>
    nodes.map((n) => {
      if (n.id === missionNodeId && n.planMissionMeta) {
        updated = true;
        let stepCounter = 0;
        const nextChildren = (n.children || []).map((phaseNode) => {
          if (phaseNode.label === 'Outils' || phaseNode.planStepMeta?.phase === 'Outils') {
            return { ...phaseNode, owner: cleanChef };
          }
          return {
            ...phaseNode,
            owner: cleanChef,
            children: (phaseNode.children || []).map((stepNode) => {
              const assignedAud = cleanAuds[stepCounter % cleanAuds.length];
              stepCounter += 1;
              return {
                ...stepNode,
                ...(rebalanceTasks
                  ? {
                      owner: assignedAud,
                      assignee: assignedAud,
                      todoTasks: (stepNode.todoTasks || []).map((t, tIdx) => ({
                        ...t,
                        auditor:
                          t.status === 'done'
                            ? t.auditor
                            : cleanAuds[(stepCounter + tIdx) % cleanAuds.length],
                      })),
                    }
                  : {}),
              };
            }),
          };
        });

        return {
          ...n,
          owner: cleanChef,
          assignee: cleanAuds.join(', '),
          planMissionMeta: {
            ...n.planMissionMeta,
            chefMission: cleanChef,
            auditeurs: cleanAuds,
            nbAuditeurs: cleanAuds.length,
          },
          children: nextChildren,
          auditTrail: [
            {
              id: `aud-team-${Date.now()}`,
              timestamp: new Date().toISOString(),
              actor: actor || 'OHA',
              action: 'Réallocation équipe mission',
              detail: `Chef ${cleanChef} · Équipe (${cleanAuds.length}) : ${cleanAuds.join(', ')}${rebalanceTasks ? ' · Tâches rééquilibrées' : ''}`,
            },
            ...(n.auditTrail || []),
          ].slice(0, 80),
        };
      }
      if (n.children?.length) {
        return { ...n, children: walk(n.children) };
      }
      return n;
    });

  return { trees: walk(trees), updated };
}

/**
 * Action 8 : Replanifier les dates d'une mission & recalculer en cascade (Phases / 17 Étapes / Tâches 08h/j)
 */
export function rescheduleMissionCascadeInTree(
  trees: WorkflowTreeNode[],
  missionNodeId: string,
  opts: {
    mode: 'shift' | 'fit';
    newDateDebut: string;
    newDateFinPrevue?: string;
    shiftDays?: number;
    dureeSemaines?: number;
  },
  actor: string
): { trees: WorkflowTreeNode[]; updated: boolean; error?: string } {
  if (isNodeLockedOrWithinLockedAncestor(trees, missionNodeId)) {
    return {
      trees,
      updated: false,
      error: 'Mission verrouillée par code PIN.',
    };
  }
  const missionNode = findNodeById(trees, missionNodeId);
  if (!missionNode || !missionNode.planMissionMeta) {
    return { trees, updated: false, error: 'Mission introuvable.' };
  }

  const meta = missionNode.planMissionMeta;
  const oldStart = meta.dateDebut;
  const targetStart =
    opts.mode === 'shift' && opts.shiftDays !== undefined && opts.shiftDays !== 0
      ? addWorkingDays(oldStart, opts.shiftDays)
      : snapToWorkingDay(opts.newDateDebut || oldStart);

  const shiftWorkingDelta = computeWorkingDaysBetween(oldStart, targetStart);

  let updated = false;

  const walk = (nodes: WorkflowTreeNode[]): WorkflowTreeNode[] =>
    nodes.map((n) => {
      if (n.id === missionNodeId && n.planMissionMeta) {
        updated = true;

        if (opts.mode === 'shift') {
          const nextEndPlanned = addWorkingDays(meta.dateFinPrevue, shiftWorkingDelta);
          const nextEndReal = addWorkingDays(
            meta.dateFinReelle || meta.dateFinPrevue,
            shiftWorkingDelta
          );
          const nextEcart = computeWorkingDaysBetween(nextEndPlanned, nextEndReal);

          const shiftPhaseChildren = (n.children || []).map((phaseNode) => {
            if (phaseNode.label === 'Outils' || phaseNode.planStepMeta?.phase === 'Outils') {
              return phaseNode;
            }
            const nextSteps = (phaseNode.children || []).map((stepNode) => {
              const sm = stepNode.planStepMeta;
              const sStart = sm ? addWorkingDays(sm.dateDebut, shiftWorkingDelta) : targetStart;
              const sEnd = sm ? addWorkingDays(sm.dateFin, shiftWorkingDelta) : nextEndPlanned;
              const sReal = sm
                ? addWorkingDays(sm.dateFinReelle || sm.dateFin, shiftWorkingDelta)
                : nextEndReal;
              const sEcart = computeWorkingDaysBetween(sEnd, sReal);

              const nextTasks: MissionTodoTask[] | undefined = stepNode.todoTasks?.map((t) => ({
                ...t,
                plannedDate: addWorkingDays(t.plannedDate, shiftWorkingDelta),
                plannedEndDate: t.plannedEndDate
                  ? addWorkingDays(t.plannedEndDate, shiftWorkingDelta)
                  : undefined,
                actualEndDate: t.actualEndDate
                  ? addWorkingDays(t.actualEndDate, shiftWorkingDelta)
                  : undefined,
              }));

              return {
                ...stepNode,
                dueDate: sEnd,
                todoTasks: nextTasks,
                planStepMeta: sm
                  ? {
                      ...sm,
                      dateDebut: sStart,
                      dateFin: sEnd,
                      dateFinReelle: sReal,
                      ecartJours: sEcart,
                      statutProgression: classifyScheduleStatus(sEcart),
                    }
                  : undefined,
              };
            });

            const pMeta = phaseNode.planStepMeta;
            const pStart = pMeta ? addWorkingDays(pMeta.dateDebut, shiftWorkingDelta) : targetStart;
            const pEnd = pMeta ? addWorkingDays(pMeta.dateFin, shiftWorkingDelta) : nextEndPlanned;
            const pReal = pMeta
              ? addWorkingDays(pMeta.dateFinReelle || pMeta.dateFin, shiftWorkingDelta)
              : nextEndReal;
            const pEcart = computeWorkingDaysBetween(pEnd, pReal);

            return {
              ...phaseNode,
              dueDate: pEnd,
              children: nextSteps,
              planStepMeta: pMeta
                ? {
                    ...pMeta,
                    dateDebut: pStart,
                    dateFin: pEnd,
                    dateFinReelle: pReal,
                    ecartJours: pEcart,
                    statutProgression: classifyScheduleStatus(pEcart),
                  }
                : undefined,
            };
          });

          return {
            ...n,
            dueDate: nextEndPlanned,
            planMissionMeta: {
              ...meta,
              dateDebut: targetStart,
              dateFinPrevue: nextEndPlanned,
              dateFinReelle: nextEndReal,
              ecartJours: nextEcart,
              statutProgression: classifyScheduleStatus(nextEcart),
            },
            children: shiftPhaseChildren,
            auditTrail: [
              {
                id: `aud-resched-shift-${Date.now()}`,
                timestamp: new Date().toISOString(),
                actor: actor || 'OHA',
                action: 'Replanification en cascade (Décalage)',
                detail: `${targetStart} → ${nextEndPlanned} (${shiftWorkingDelta >= 0 ? `+${shiftWorkingDelta}` : shiftWorkingDelta} j ouvr.)`,
              },
              ...(n.auditTrail || []),
            ].slice(0, 80),
          };
        }

        // Mode 'fit' : redistribution proportionnelle sur la nouvelle plage ou durée en semaines
        const targetWeeks = Math.max(1, Math.round(opts.dureeSemaines || meta.dureeSemaines || 3));
        const totalWorkDays =
          opts.newDateFinPrevue && opts.newDateFinPrevue >= targetStart
            ? Math.max(5, computeWorkingDaysBetween(targetStart, snapToWorkingDay(opts.newDateFinPrevue)) + 1)
            : targetWeeks * 5;

        const prepDays = Math.max(2, Math.round(totalWorkDays * 0.35));
        const realDays = Math.max(2, Math.round(totalWorkDays * 0.4));
        const concDays = Math.max(2, totalWorkDays - prepDays - realDays);

        const prepStart = targetStart;
        const prepEnd = addWorkingDays(prepStart, prepDays - 1);
        const realStart = addWorkingDays(prepEnd, 1);
        const realEnd = addWorkingDays(realStart, realDays - 1);
        const concStart = addWorkingDays(realEnd, 1);
        const concEnd = addWorkingDays(concStart, concDays - 1);

        const phaseWindows: Array<{ start: string; end: string; days: number }> = [
          { start: prepStart, end: prepEnd, days: prepDays },
          { start: realStart, end: realEnd, days: realDays },
          { start: concStart, end: concEnd, days: concDays },
        ];

        let phaseIdx = 0;
        const fittedChildren = (n.children || []).map((phaseNode) => {
          if (phaseNode.label === 'Outils' || phaseNode.planStepMeta?.phase === 'Outils') {
            return phaseNode;
          }
          const win = phaseWindows[Math.min(phaseIdx, 2)];
          phaseIdx += 1;
          const steps = phaseNode.children || [];
          const nextSteps = steps.map((stepNode, sIdx) => {
            const stepOffset =
              steps.length <= 1 ? 0 : Math.floor((sIdx / steps.length) * win.days);
            const nextOffset =
              steps.length <= 1
                ? win.days - 1
                : Math.max(stepOffset, Math.floor(((sIdx + 1) / steps.length) * win.days) - 1);
            const sStart = addWorkingDays(win.start, stepOffset);
            const sEnd = addWorkingDays(win.start, nextOffset);
            const nextTasks: MissionTodoTask[] | undefined = stepNode.todoTasks?.map((t, tIdx) => ({
              ...t,
              plannedDate: tIdx === 0 ? sStart : addWorkingDays(sStart, Math.min(1, Math.max(0, nextOffset - stepOffset))),
              plannedEndDate: sEnd,
              actualEndDate: sEnd,
            }));
            return {
              ...stepNode,
              dueDate: sEnd,
              todoTasks: nextTasks,
              planStepMeta: stepNode.planStepMeta
                ? {
                    ...stepNode.planStepMeta,
                    dateDebut: sStart,
                    dateFin: sEnd,
                    dateFinReelle: sEnd,
                    ecartJours: 0,
                    statutProgression: 'normal' as AuditPlanScheduleStatus,
                  }
                : undefined,
            };
          });

          return {
            ...phaseNode,
            dueDate: win.end,
            children: nextSteps,
            planStepMeta: phaseNode.planStepMeta
              ? {
                  ...phaseNode.planStepMeta,
                  dateDebut: win.start,
                  dateFin: win.end,
                  dateFinReelle: win.end,
                  ecartJours: 0,
                  statutProgression: 'normal' as AuditPlanScheduleStatus,
                }
              : undefined,
          };
        });

        const nextDurationWeeks = Math.max(1, round2(totalWorkDays / 5));

        return {
          ...n,
          dueDate: concEnd,
          planMissionMeta: {
            ...meta,
            dureeSemaines: nextDurationWeeks,
            dateDebut: targetStart,
            dateFinPrevue: concEnd,
            dateFinReelle: concEnd,
            ecartJours: 0,
            statutProgression: 'normal',
          },
          children: fittedChildren,
          auditTrail: [
            {
              id: `aud-resched-fit-${Date.now()}`,
              timestamp: new Date().toISOString(),
              actor: actor || 'OHA',
              action: 'Replanification proportionnelle en cascade',
              detail: `${targetStart} → ${concEnd} (${nextDurationWeeks} sem.)`,
            },
            ...(n.auditTrail || []),
          ].slice(0, 80),
        };
      }
      if (n.children?.length) {
        return { ...n, children: walk(n.children) };
      }
      return n;
    });

  return { trees: walk(trees), updated };
}

/**
 * Action 9 : CRUD Étapes de mission (Ajouter / Modifier / Supprimer / Réordonner)
 */
export function addPlanStepInTree(
  trees: WorkflowTreeNode[],
  missionNodeId: string,
  phaseNodeId: string,
  input: {
    label: string;
    dateDebut: string;
    dateFin: string;
    assignee: string;
    crippNormRef?: string;
  },
  actor: string
): { trees: WorkflowTreeNode[]; createdStepId: string | null; error?: string } {
  if (isNodeLockedOrWithinLockedAncestor(trees, phaseNodeId)) {
    return {
      trees,
      createdStepId: null,
      error: 'Phase ou mission verrouillée par code PIN.',
    };
  }
  const mission = findNodeById(trees, missionNodeId);
  const phase = findNodeById(trees, phaseNodeId);
  if (!mission || !phase) {
    return { trees, createdStepId: null, error: 'Phase ou mission introuvable.' };
  }

  // Numéro d'étape suivant sur toute la mission
  let maxStepNo = 0;
  for (const ph of mission.children || []) {
    for (const st of ph.children || []) {
      if ((st.planStepMeta?.stepNumber || 0) > maxStepNo) {
        maxStepNo = st.planStepMeta!.stepNumber!;
      }
    }
  }
  const nextStepNo = maxStepNo + 1;
  const sStart = snapToWorkingDay(input.dateDebut || phase.planStepMeta?.dateDebut || '2026-01-12');
  const sEndRaw = snapToWorkingDay(input.dateFin || sStart);
  const sEnd = sEndRaw >= sStart ? sEndRaw : sStart;
  const stepId = `${phaseNodeId}-s-custom-${Date.now().toString(36)}`;
  const phaseName =
    phase.planStepMeta?.phase ||
    (phase.label.includes('réalisation')
      ? 'Phase de réalisation'
      : phase.label.includes('conclusion')
      ? 'Phase de conclusion'
      : 'Phase de préparation');

  const newStep: WorkflowTreeNode = {
    id: stepId,
    label: input.label.trim() || `Nouvelle étape ${nextStepNo}`,
    nodeType: 'sous-section',
    natureId: 'plan-audit',
    owner: input.assignee || actor || 'SEK',
    assignee: input.assignee || actor || 'SEK',
    dueDate: sEnd,
    status: 'todo',
    planStepMeta: {
      phase: phaseName,
      stepNumber: nextStepNo,
      dateDebut: sStart,
      dateFin: sEnd,
      dateFinReelle: sEnd,
      progressionPct: 0,
      ecartJours: 0,
      statutProgression: 'normal',
    },
    todoTasks: [
      {
        id: `pt-${stepId}-1`,
        nodeId: stepId,
        title: `Diligence : ${input.label.trim() || `Étape ${nextStepNo}`}`,
        auditor: input.assignee || actor || 'SEK',
        plannedDate: sStart,
        plannedEndDate: sEnd,
        actualEndDate: sEnd,
        plannedStartHour: 8,
        plannedDurationHours: 4,
        unit: 'heure',
        scheduleStatus: 'normal',
        status: 'todo',
        crippNormRef: input.crippNormRef || 'Norme 13.6 — Programme de travail',
        methodologyAssessment: 'pending',
        createdAt: new Date().toISOString(),
      },
    ],
    children: [
      {
        id: `${stepId}-doc`,
        label: `${String(nextStepNo).padStart(2, '0')}. Livrable — ${input.label.trim() || `Étape ${nextStepNo}`}`,
        nodeType: 'document',
        natureId: 'plan-audit',
        driveId: `1drv_pa_custom_${Date.now().toString(36)}`,
        signature: input.assignee || actor || 'SEK',
        owner: input.assignee || actor || 'SEK',
        assignee: input.assignee || actor || 'SEK',
        dueDate: sEnd,
        status: 'todo',
      },
    ],
  };

  const walk = (nodes: WorkflowTreeNode[]): WorkflowTreeNode[] =>
    nodes.map((n) => {
      if (n.id === phaseNodeId) {
        return {
          ...n,
          children: [...(n.children || []), newStep],
          auditTrail: [
            {
              id: `aud-step-add-${Date.now()}`,
              timestamp: new Date().toISOString(),
              actor: actor || 'OHA',
              action: 'Ajout étape de mission',
              detail: `${nextStepNo}. ${newStep.label} (${sStart} → ${sEnd})`,
            },
            ...(n.auditTrail || []),
          ].slice(0, 80),
        };
      }
      if (n.children?.length) return { ...n, children: walk(n.children) };
      return n;
    });

  return { trees: walk(trees), createdStepId: stepId };
}

export function updatePlanStepInTree(
  trees: WorkflowTreeNode[],
  stepNodeId: string,
  patch: {
    label?: string;
    assignee?: string;
    dateDebut?: string;
    dateFin?: string;
    dateFinReelle?: string;
    progressionPct?: number;
  },
  actor: string
): { trees: WorkflowTreeNode[]; updated: boolean; error?: string } {
  if (isNodeLockedOrWithinLockedAncestor(trees, stepNodeId)) {
    return {
      trees,
      updated: false,
      error: 'Étape verrouillée par code PIN.',
    };
  }
  let updated = false;
  const walk = (nodes: WorkflowTreeNode[]): WorkflowTreeNode[] =>
    nodes.map((n) => {
      if (n.id === stepNodeId && n.planStepMeta) {
        updated = true;
        const sStart = patch.dateDebut ? snapToWorkingDay(patch.dateDebut) : n.planStepMeta.dateDebut;
        const sEndRaw = patch.dateFin ? snapToWorkingDay(patch.dateFin) : n.planStepMeta.dateFin;
        const sEnd = sEndRaw >= sStart ? sEndRaw : sStart;
        const sReal = patch.dateFinReelle
          ? snapToWorkingDay(patch.dateFinReelle)
          : n.planStepMeta.dateFinReelle || sEnd;
        const ecart = computeWorkingDaysBetween(sEnd, sReal);
        const prog =
          patch.progressionPct !== undefined
            ? Math.max(0, Math.min(100, Math.round(patch.progressionPct)))
            : n.planStepMeta.progressionPct;
        const nextStatus: WorkflowNodeStatus =
          prog === 100 ? 'validated' : prog >= 60 ? 'in-review' : prog > 0 ? 'in-progress' : 'todo';

        return {
          ...n,
          label: patch.label !== undefined ? patch.label.trim() || n.label : n.label,
          owner: patch.assignee !== undefined ? patch.assignee : n.owner,
          assignee: patch.assignee !== undefined ? patch.assignee : n.assignee,
          dueDate: sEnd,
          status: nextStatus,
          managerReviewed: prog === 100,
          planStepMeta: {
            ...n.planStepMeta,
            dateDebut: sStart,
            dateFin: sEnd,
            dateFinReelle: sReal,
            ecartJours: ecart,
            statutProgression: classifyScheduleStatus(ecart),
            progressionPct: prog,
          },
          auditTrail: [
            {
              id: `aud-step-edit-${Date.now()}`,
              timestamp: new Date().toISOString(),
              actor: actor || 'OHA',
              action: 'Modification étape de mission',
              detail: `${patch.label || n.label} (${prog}%)`,
            },
            ...(n.auditTrail || []),
          ].slice(0, 80),
        };
      }
      if (n.children?.length) return { ...n, children: walk(n.children) };
      return n;
    });
  return { trees: walk(trees), updated };
}

export function deletePlanStepInTree(
  trees: WorkflowTreeNode[],
  stepNodeId: string
): { trees: WorkflowTreeNode[]; deletedLabel: string | null; error?: string } {
  if (isNodeLockedOrWithinLockedAncestor(trees, stepNodeId)) {
    return {
      trees,
      deletedLabel: null,
      error: 'Étape verrouillée par code PIN.',
    };
  }
  let deletedLabel: string | null = null;
  const walk = (nodes: WorkflowTreeNode[]): WorkflowTreeNode[] =>
    nodes
      .filter((n) => {
        if (n.id === stepNodeId) {
          deletedLabel = n.label;
          return false;
        }
        return true;
      })
      .map((n) => (n.children?.length ? { ...n, children: walk(n.children) } : n));

  return { trees: walk(trees), deletedLabel };
}

export function reorderPlanStepInTree(
  trees: WorkflowTreeNode[],
  phaseNodeId: string,
  stepNodeId: string,
  direction: 'up' | 'down'
): WorkflowTreeNode[] {
  if (isNodeLockedOrWithinLockedAncestor(trees, phaseNodeId)) return trees;
  const walk = (nodes: WorkflowTreeNode[]): WorkflowTreeNode[] =>
    nodes.map((n) => {
      if (n.id === phaseNodeId && n.children?.length) {
        const idx = n.children.findIndex((c) => c.id === stepNodeId);
        if (idx === -1) return n;
        const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
        if (swapIdx < 0 || swapIdx >= n.children.length) return n;
        const copy = [...n.children];
        const [item] = copy.splice(idx, 1);
        copy.splice(swapIdx, 0, item);
        return { ...n, children: copy };
      }
      if (n.children?.length) return { ...n, children: walk(n.children) };
      return n;
    });
  return walk(trees);
}

/**
 * Action 15 : Tri, Export Excel multi-onglets & Relance Chefs de mission
 */
const RISQUE_RANK: Record<string, number> = {
  Critique: 4,
  Élevé: 3,
  Moyen: 2,
  Faible: 1,
};

export function sortPlanMissions(
  missions: LiveAuditPlanMission[],
  field: AuditPlanSortField,
  direction: AuditPlanSortDirection
): LiveAuditPlanMission[] {
  const dir = direction === 'asc' ? 1 : -1;
  return [...missions].sort((a, b) => {
    let cmp = 0;
    switch (field) {
      case 'no':
        cmp = a.meta.no - b.meta.no;
        break;
      case 'code':
        cmp = a.meta.code.localeCompare(b.meta.code, 'fr');
        break;
      case 'risque':
        cmp = (RISQUE_RANK[a.meta.risque] || 0) - (RISQUE_RANK[b.meta.risque] || 0);
        break;
      case 'dateDebut':
        cmp = a.meta.dateDebut.localeCompare(b.meta.dateDebut);
        break;
      case 'dateFinPrevue':
        cmp = a.meta.dateFinPrevue.localeCompare(b.meta.dateFinPrevue);
        break;
      case 'progressionPct':
        cmp = a.meta.progressionPct - b.meta.progressionPct;
        break;
      case 'ecartJours':
        cmp = a.meta.ecartJours - b.meta.ecartJours;
        break;
      case 'direction':
        cmp = a.meta.direction.localeCompare(b.meta.direction, 'fr');
        break;
      case 'chefMission':
        cmp = a.meta.chefMission.localeCompare(b.meta.chefMission, 'fr');
        break;
    }
    return cmp * dir;
  });
}

export function sortPlanMissionsInTrees(
  trees: WorkflowTreeNode[],
  field: AuditPlanSortField,
  direction: AuditPlanSortDirection,
  scopeNodeId?: string
): WorkflowTreeNode[] {
  const dir = direction === 'asc' ? 1 : -1;
  const compareMissionNodes = (a: WorkflowTreeNode, b: WorkflowTreeNode): number => {
    const ma = a.planMissionMeta;
    const mb = b.planMissionMeta;
    if (!ma || !mb) return 0;
    let cmp = 0;
    switch (field) {
      case 'no':
        cmp = ma.no - mb.no;
        break;
      case 'code':
        cmp = ma.code.localeCompare(mb.code, 'fr');
        break;
      case 'risque':
        cmp = (RISQUE_RANK[ma.risque] || 0) - (RISQUE_RANK[mb.risque] || 0);
        break;
      case 'dateDebut':
        cmp = ma.dateDebut.localeCompare(mb.dateDebut);
        break;
      case 'dateFinPrevue':
        cmp = ma.dateFinPrevue.localeCompare(mb.dateFinPrevue);
        break;
      case 'progressionPct':
        cmp = ma.progressionPct - mb.progressionPct;
        break;
      case 'ecartJours':
        cmp = ma.ecartJours - mb.ecartJours;
        break;
      case 'direction':
        cmp = ma.direction.localeCompare(mb.direction, 'fr');
        break;
      case 'chefMission':
        cmp = ma.chefMission.localeCompare(mb.chefMission, 'fr');
        break;
    }
    return cmp * dir;
  };

  const walk = (nodes: WorkflowTreeNode[]): WorkflowTreeNode[] =>
    nodes.map((n) => {
      const nextChildren = n.children ? walk(n.children) : undefined;
      if (
        nextChildren &&
        n.nodeType === 'nature' &&
        n.natureId === 'plan-audit' &&
        (!scopeNodeId || n.id === scopeNodeId)
      ) {
        const missionChildren = nextChildren.filter((c) => Boolean(c.planMissionMeta));
        const otherChildren = nextChildren.filter((c) => !c.planMissionMeta);
        missionChildren.sort(compareMissionNodes);
        return { ...n, children: [...missionChildren, ...otherChildren] };
      }
      return nextChildren ? { ...n, children: nextChildren } : n;
    });

  return walk(trees);
}

export async function exportAuditPlanToExcel(
  missions: LiveAuditPlanMission[],
  customRubriques: AuditPlanCustomRubrique[],
  labelSuffix = 'complet',
  subtitle = ''
): Promise<void> {
  const wb = XLSX.utils.book_new();

  // Onglet 1 : Synthèse Plan annuel
  const sheet1Headers = [
    'N°',
    'Code',
    'Exercice',
    'Secteur',
    'Mission d’audit',
    'Direction',
    'Périmètre',
    'Objectif principal',
    'Risque',
    'Norme CRIPP',
    'Chef de mission',
    'Équipe (Auditeurs)',
    'Durée (sem.)',
    'Début',
    'Fin prévue',
    'Fin réelle / estimée',
    'Budget (h)',
    'Heures pointées (h)',
    'Avancement (%)',
    'Écart (j)',
    'État planning',
    ...customRubriques.map((r) => r.label),
  ];

  const sheet1Rows = missions.map((m) => [
    m.meta.no,
    m.meta.code,
    m.meta.exercice,
    m.meta.secteur,
    m.node.label.replace(`${m.meta.code} · `, ''),
    m.meta.direction,
    m.meta.perimetre,
    m.meta.objectif,
    m.meta.risque,
    m.meta.normeCripp,
    m.meta.chefMission,
    m.meta.auditeurs.join(', '),
    m.meta.dureeSemaines,
    m.meta.dateDebut,
    m.meta.dateFinPrevue,
    m.meta.dateFinReelle || m.meta.dateFinPrevue,
    m.meta.budgetHeures,
    m.meta.heuresRealisees,
    m.meta.progressionPct,
    m.meta.ecartJours,
    m.meta.statutProgression,
    ...customRubriques.map((r) => m.meta.customFields?.[r.key] || ''),
  ]);

  const ws1 = XLSX.utils.aoa_to_sheet([
    [subtitle || `Plan annuel d'audit (${missions.length} missions)`],
    [],
    sheet1Headers,
    ...sheet1Rows,
  ]);
  ws1['!cols'] = sheet1Headers.map((h) => ({ wch: Math.max(14, Math.min(40, h.length + 4)) }));
  XLSX.utils.book_append_sheet(wb, ws1, '1_Plan_Annuel');

  // Onglet 2 : Phases & Étapes
  const sheet2Headers = [
    'Code mission',
    'Phase',
    'N° Étape',
    'Intitulé Étape',
    'Responsable',
    'Début',
    'Fin prévue',
    'Fin réelle',
    'Écart (j)',
    'Avancement (%)',
    'Nb Tâches',
  ];
  const sheet2Rows: Array<Array<string | number>> = [];
  for (const m of missions) {
    for (const p of m.phases) {
      for (const s of p.steps) {
        sheet2Rows.push([
          m.meta.code,
          p.phaseName,
          s.stepNumber,
          s.node.label,
          s.node.assignee || s.node.owner || m.meta.chefMission,
          s.dateDebut,
          s.dateFin,
          s.dateFinReelle,
          s.ecartJours,
          s.progressionPct,
          s.tasks.length,
        ]);
      }
    }
  }
  const ws2 = XLSX.utils.aoa_to_sheet([sheet2Headers, ...sheet2Rows]);
  ws2['!cols'] = sheet2Headers.map((h) => ({ wch: Math.max(14, h.length + 5) }));
  XLSX.utils.book_append_sheet(wb, ws2, '2_Phases_Etapes');

  // Onglet 3 : Tâches auditeurs 08h/j
  const sheet3Headers = [
    'Code mission',
    'Phase',
    'Étape',
    'Tâche',
    'Auditeur',
    'Date début',
    'Date fin prévue',
    'Heure départ',
    'Durée prévue (h)',
    'Heures réelles (h)',
    'Écart (h)',
    'Statut',
  ];
  const sheet3Rows: Array<Array<string | number>> = [];
  for (const m of missions) {
    for (const r of m.allTasks) {
      sheet3Rows.push([
        m.meta.code,
        r.phaseName,
        r.stepLabel,
        r.task.title,
        r.task.auditor,
        r.task.plannedDate,
        r.task.plannedEndDate || r.task.plannedDate,
        `${String(r.task.plannedStartHour).padStart(2, '0')}h00`,
        r.task.plannedDurationHours,
        r.task.actualHours !== undefined ? r.task.actualHours : '',
        r.task.varianceHours !== undefined ? r.task.varianceHours : 0,
        r.task.status,
      ]);
    }
  }
  const ws3 = XLSX.utils.aoa_to_sheet([sheet3Headers, ...sheet3Rows]);
  ws3['!cols'] = sheet3Headers.map((h) => ({ wch: Math.max(14, h.length + 5) }));
  XLSX.utils.book_append_sheet(wb, ws3, '3_Taches_08h');

  const filename = `Plan_Annuel_Audit_${sanitizeFilenameSegment(labelSuffix)}.xlsx`;
  XLSX.writeFile(wb, filename);
}

export function buildDelayReminderSummaryForChefs(
  missions: LiveAuditPlanMission[]
): ChefDelayReminderGroup[] {
  const map = new Map<string, ChefDelayReminderGroup>();

  for (const m of missions) {
    const delayedTasks = m.allTasks.filter(
      (r) => (r.task.varianceHours || 0) > 0 || r.task.scheduleStatus === 'en-retard'
    );
    const isDelayedMission = m.meta.statutProgression === 'en-retard' || m.meta.ecartJours > 0;
    if (!isDelayedMission && delayedTasks.length === 0) continue;

    const chef = m.meta.chefMission || 'SEK';
    if (!map.has(chef)) {
      const prof = DEFAULT_AUDITOR_PROFILES.find((p) => p.code === chef);
      map.set(chef, {
        chefMission: chef,
        auditorName: prof ? prof.name : chef,
        delayedMissions: [],
        delayedTasksCount: 0,
      });
    }
    const grp = map.get(chef)!;
    grp.delayedTasksCount += delayedTasks.length;
    grp.delayedMissions.push({
      code: m.meta.code,
      titre: m.node.label.replace(`${m.meta.code} · `, ''),
      direction: m.meta.direction,
      ecartJours: m.meta.ecartJours,
      progressionPct: m.meta.progressionPct,
      dateFinPrevue: m.meta.dateFinPrevue,
      dateFinReelle: m.meta.dateFinReelle || m.meta.dateFinPrevue,
    });
  }

  return Array.from(map.values());
}

export { AUDIT_PLAN_PHASES_ORDER };
