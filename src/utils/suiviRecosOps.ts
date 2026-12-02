import * as XLSX from 'xlsx';
import {
  ClientSessionConfig,
  RecoCustomRubrique,
  RecoSortDirection,
  RecoSortField,
  RecoSourceMetadata,
  WorkflowNodeStatus,
  WorkflowTreeNode,
} from '../types/workflow';
import {
  exportTableToExcelXlsx,
  sanitizeFilenameSegment,
} from './etatExportEngine';
import {
  extractSuiviRecosFromTrees,
  findRecoRecordByRefOrLabel,
  LiveSuiviRecoEntry,
  mapRecoStatutToNodeStatus,
  parseFrDateToIso,
} from '../data/suiviRecosSimulation';
import {
  countDocumentsInNode,
  findNodeById,
  findNodePath,
  isNodeLockedOrWithinLockedAncestor,
} from './workflowTreeOps';
import {
  ParsedBaseTable,
  resolveMissionStepClassification,
} from '../data/missionStepsFormatData';
import {
  getStepDocumentFromSqlite,
  getStepTablesFromSqlite,
  importMissionStepFromDocReportFile,
  loadEAuditSqliteDb,
} from './eAuditSqliteStore';
import type { MissionStepDocumentData } from '../types/missionStepDocument';

export interface SuiviRecoDestination {
  id: string;
  label: string;
  kind: 'mission' | 'nature' | 'exercice';
  exerciceLabel: string;
  missionLabel: string;
  rootLabel: string;
}

export interface ParsedExcelSheetPreview {
  sheetNames: string[];
  activeSheet: string;
  headers: string[];
  rows: string[][];
  autoMapping: Record<string, keyof RecoSourceMetadata | ''>;
}

export interface WorkflowStepCandidateRecoSource {
  stepNodeId: string;
  stepLabel: string;
  missionLabel: string;
  exerciceLabel: string;
  sourceKind: 'tables' | 'document';
  tableCount: number;
  candidates: RecoSourceMetadata[];
}

export function getTodayFrDate(): string {
  const now = new Date();
  const d = String(now.getDate()).padStart(2, '0');
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const y = now.getFullYear();
  return `${d}/${m}/${y}`;
}

export function getNextRecoNumber(trees: WorkflowTreeNode[]): number {
  const all = extractSuiviRecosFromTrees(trees);
  let maxNo = 0;
  all.forEach(({ record }) => {
    if (Number(record.no) > maxNo) {
      maxNo = Number(record.no);
    }
  });
  return maxNo + 1;
}

export function extractRecoPrefixCode(
  directionOrMission: string,
  fallback = 'GEN'
): string {
  const clean = (directionOrMission || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .trim();
  if (!clean) return fallback;
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length === 1 && words[0].length <= 5) {
    return words[0];
  }
  const letters = words
    .filter((w) => !['DE', 'DU', 'DES', 'LA', 'LE', 'LES', 'ET', 'EN'].includes(w))
    .map((w) => w[0])
    .join('')
    .slice(0, 4);
  return letters || clean.slice(0, 3) || fallback;
}

export function generateUniqueRecoRef(
  trees: WorkflowTreeNode[],
  direction: string,
  year = String(new Date().getFullYear()),
  existingCandidateSet?: Set<string>
): string {
  const all = extractSuiviRecosFromTrees(trees);
  const used = new Set<string>(
    all.map((item) => item.record.refRecos.trim().toUpperCase())
  );
  if (existingCandidateSet) {
    existingCandidateSet.forEach((r) => used.add(r.trim().toUpperCase()));
  }

  const code = extractRecoPrefixCode(direction, 'AUD');
  const yrMatch = year.match(/\d{4}/);
  const yr = yrMatch ? yrMatch[0] : String(new Date().getFullYear());

  let seq = 1;
  while (seq < 9999) {
    const seqStr = String(seq).padStart(2, '0');
    const ref = `Recos-${code}-${seqStr}-${yr}`;
    if (!used.has(ref.toUpperCase())) {
      if (existingCandidateSet) existingCandidateSet.add(ref.toUpperCase());
      return ref;
    }
    seq += 1;
  }
  return `Recos-${code}-${Date.now().toString().slice(-4)}-${yr}`;
}

export function createBlankRecoMetadata(
  no: number,
  mission = 'Mission d’audit interne',
  direction = 'DG',
  refRecos = ''
): RecoSourceMetadata {
  const finalRef = refRecos || `Recos-${extractRecoPrefixCode(direction, 'AUD')}-${String(no).padStart(2, '0')}-${new Date().getFullYear()}`;
  return {
    no,
    intitule: '',
    observation: '',
    constat: '',
    risque: '',
    recommandation: '',
    commentaireAudite: '',
    commentaireAuditeur: '',
    planAction: '',
    responsable: '',
    delai: getTodayFrDate(),
    evaluationRisque: 'Majeur',
    mission,
    statut: 'Non réalisé',
    document: '',
    direction,
    processus: '',
    emailAudite: '',
    emailAuditeur: 'auditeur.senior@ebank-umoa.com',
    reportDelai: 'Néant',
    refRecos: finalRef,
    intituleRecos: 'Nouvelle recommandation',
    customFields: {},
  };
}

export function formatRecoNodeLabel(meta: RecoSourceMetadata): string {
  const ref = meta.refRecos.trim() || `Recos-${meta.no}`;
  const title = meta.intituleRecos.trim() || meta.intitule.trim() || 'Nouvelle recommandation';
  return `${ref} - ${title}`;
}

export function buildRecoNodeFromMeta(
  meta: RecoSourceMetadata,
  idPrefix: 'user' | 'team' | 'sar',
  actor: string,
  existingDocs?: WorkflowTreeNode[]
): WorkflowTreeNode {
  const uniqueSuffix = `${meta.no}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
  const refSlug = (meta.refRecos || `reco-${meta.no}`)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
  const effectiveDate =
    meta.reportDelai && meta.reportDelai.trim().toLowerCase() !== 'néant'
      ? meta.reportDelai
      : meta.delai;
  const dueDate = parseFrDateToIso(effectiveDate);
  const status: WorkflowNodeStatus = mapRecoStatutToNodeStatus(meta.statut);
  const nowIso = new Date().toISOString();

  const collectionNode: WorkflowTreeNode = {
    id: `${idPrefix}-sr-col-${refSlug}-${uniqueSuffix}`,
    label: `Collection - ${meta.refRecos || `Recos-${meta.no}`}`,
    nodeType: 'collection',
    natureId: 'suivi-recos',
    signature: actor || 'OHA',
    owner: meta.responsable,
    ownerEmail: meta.emailAudite,
    assignee: actor || 'Auditeur',
    dueDate,
    status,
    managerReviewed: meta.statut.trim() === 'Réalisé',
    children: existingDocs
      ? existingDocs.map((doc, idx) => ({
          ...doc,
          id: `${idPrefix}-sr-doc-${refSlug}-${uniqueSuffix}-${idx + 1}`,
        }))
      : [],
  };

  return {
    id: `${idPrefix}-sr-reco-${refSlug}-${uniqueSuffix}`,
    label: formatRecoNodeLabel(meta),
    nodeType: 'sous-section',
    natureId: 'suivi-recos',
    signature: actor || 'OHA',
    owner: meta.responsable,
    ownerEmail: meta.emailAudite,
    assignee: actor || 'Auditeur',
    dueDate,
    status,
    managerReviewed: meta.statut.trim() === 'Réalisé',
    recoMeta: {
      ...meta,
      customFields: meta.customFields ? { ...meta.customFields } : {},
    },
    auditTrail: [
      {
        id: `at-reco-create-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: nowIso,
        actor: actor || 'OHA',
        action: 'Création / Intégration recommandation',
        detail: `${meta.refRecos} · ${meta.statut || 'Non réalisé'}`,
      },
    ],
    children: [collectionNode],
  };
}

export function collectSuiviRecoDestinations(
  trees: WorkflowTreeNode[]
): SuiviRecoDestination[] {
  const results: SuiviRecoDestination[] = [];
  const seen = new Set<string>();

  const walk = (
    node: WorkflowTreeNode,
    rootLabel: string,
    exerciceLabel: string,
    insideSuivi: boolean
  ) => {
    const nextEx =
      node.nodeType === 'exercice' || /^Exercice\s+\d{4}/i.test(node.label)
        ? node.label
        : exerciceLabel;
    const isSuivi = insideSuivi || node.natureId === 'suivi-recos';

    if (
      isSuivi &&
      node.nodeType === 'section' &&
      !node.recoMeta &&
      !seen.has(node.id)
    ) {
      seen.add(node.id);
      results.push({
        id: node.id,
        label: node.label,
        kind: 'mission',
        exerciceLabel: nextEx || 'Exercice 2026',
        missionLabel: node.label,
        rootLabel,
      });
    } else if (node.natureId === 'suivi-recos' && node.nodeType === 'nature' && !seen.has(node.id)) {
      seen.add(node.id);
      results.push({
        id: node.id,
        label: `${node.label} (Créer/Choisir mission)`,
        kind: 'nature',
        exerciceLabel: nextEx || 'Exercice 2026',
        missionLabel: '',
        rootLabel,
      });
    }

    node.children?.forEach((c) => walk(c, rootLabel, nextEx, isSuivi));
  };

  trees.forEach((root) => walk(root, root.label, 'Exercice 2026', false));
  return results;
}

function getIdPrefix(nodeId: string): 'user' | 'team' | 'sar' {
  if (nodeId.startsWith('team-')) return 'team';
  if (nodeId.startsWith('sar-')) return 'sar';
  return 'user';
}

function resolveSuiviContainerForInsert(
  trees: WorkflowTreeNode[],
  targetNodeId?: string
): {
  containerId: string | null;
  containerKind: 'mission' | 'nature' | 'exercice' | 'root';
  missionLabel: string;
  yearLabel: string;
  afterLeafId?: string;
} {
  const destinations = collectSuiviRecoDestinations(trees);
  const firstMission = destinations.find((d) => d.kind === 'mission');
  const firstNature = destinations.find((d) => d.kind === 'nature');

  if (!targetNodeId) {
    if (firstMission) {
      return {
        containerId: firstMission.id,
        containerKind: 'mission',
        missionLabel: firstMission.missionLabel,
        yearLabel: firstMission.exerciceLabel,
      };
    }
    if (firstNature) {
      return {
        containerId: firstNature.id,
        containerKind: 'nature',
        missionLabel: 'Nouvelle mission — Suivi des recos',
        yearLabel: firstNature.exerciceLabel,
      };
    }
    return {
      containerId: trees[0]?.id ?? null,
      containerKind: 'root',
      missionLabel: 'Nouvelle mission — Suivi des recos',
      yearLabel: '2026',
    };
  }

  const target = findNodeById(trees, targetNodeId);
  const path = findNodePath(trees, targetNodeId) || [];
  const exNode = [...path]
    .reverse()
    .find((n) => n.nodeType === 'exercice' || /^Exercice\s+\d{4}/i.test(n.label));
  const yearLabel = exNode?.label || 'Exercice 2026';

  if (!target) {
    return resolveSuiviContainerForInsert(trees, undefined);
  }

  // Cas 1 : l'utilisateur a cliqué directement sur une reco (ou sur sa collection/document)
  const parentReco = [...path]
    .reverse()
    .find(
      (n) =>
        Boolean(n.recoMeta) ||
        (n.nodeType === 'sous-section' &&
          n.natureId === 'suivi-recos' &&
          Boolean(findRecoRecordByRefOrLabel(n.label)))
    );

  if (parentReco) {
    const recoPath = findNodePath(trees, parentReco.id) || [];
    const missionSec = [...recoPath]
      .reverse()
      .find(
        (n) =>
          n.id !== parentReco.id &&
          n.nodeType === 'section' &&
          n.natureId === 'suivi-recos' &&
          !n.recoMeta
      );
    if (missionSec) {
      return {
        containerId: missionSec.id,
        containerKind: 'mission',
        missionLabel: missionSec.label,
        yearLabel,
        afterLeafId: parentReco.id,
      };
    }
    const natureParent = [...recoPath]
      .reverse()
      .find((n) => n.nodeType === 'nature' && n.natureId === 'suivi-recos');
    if (natureParent) {
      return {
        containerId: natureParent.id,
        containerKind: 'nature',
        missionLabel: parentReco.recoMeta?.mission || 'Mission d’audit interne',
        yearLabel,
        afterLeafId: parentReco.id,
      };
    }
  }

  // Cas 2 : l'utilisateur est sur une section mission de suivi-recos
  if (target.nodeType === 'section' && target.natureId === 'suivi-recos' && !target.recoMeta) {
    return {
      containerId: target.id,
      containerKind: 'mission',
      missionLabel: target.label,
      yearLabel,
    };
  }

  // Cas 3 : l'utilisateur est sur un noeud nature suivi-recos
  if (target.natureId === 'suivi-recos' && target.nodeType === 'nature') {
    const childMission = target.children?.find(
      (c) => c.nodeType === 'section' && !c.recoMeta
    );
    if (childMission) {
      return {
        containerId: childMission.id,
        containerKind: 'mission',
        missionLabel: childMission.label,
        yearLabel,
      };
    }
    return {
      containerId: target.id,
      containerKind: 'nature',
      missionLabel: 'Nouvelle mission — Suivi des recos',
      yearLabel,
    };
  }

  // Cas 4 : l'utilisateur est sur un exercice ou racine -> chercher suivi-recos dessous
  const entriesUnderTarget = extractSuiviRecosFromTrees([target]);
  if (entriesUnderTarget.length > 0) {
    return resolveSuiviContainerForInsert(trees, entriesUnderTarget[0].node.id);
  }

  const rootId = path[0]?.id;
  const scopedMission = destinations.find(
    (d) => d.kind === 'mission' && (!rootId || getIdPrefix(d.id) === getIdPrefix(rootId))
  );
  if (scopedMission) {
    return {
      containerId: scopedMission.id,
      containerKind: 'mission',
      missionLabel: scopedMission.missionLabel,
      yearLabel: scopedMission.exerciceLabel,
    };
  }

  return resolveSuiviContainerForInsert(trees, undefined);
}

export function addBlankRecoInTree(
  trees: WorkflowTreeNode[],
  targetNodeId: string | undefined,
  actor: string
): { trees: WorkflowTreeNode[]; createdNodeId: string | null } {
  const { containerId, containerKind, missionLabel, yearLabel, afterLeafId } =
    resolveSuiviContainerForInsert(trees, targetNodeId);
  if (!containerId) return { trees, createdNodeId: null };

  const nextNo = getNextRecoNumber(trees);
  const yrMatch = yearLabel.match(/\d{4}/);
  const year = yrMatch ? yrMatch[0] : String(new Date().getFullYear());
  const refRecos = generateUniqueRecoRef(trees, 'AUD', year);
  const blankMeta = createBlankRecoMetadata(nextNo, missionLabel, 'DG', refRecos);
  const idPrefix = getIdPrefix(containerId);
  const recoNode = buildRecoNodeFromMeta(blankMeta, idPrefix, actor);

  const walk = (nodes: WorkflowTreeNode[]): WorkflowTreeNode[] =>
    nodes.map((node) => {
      if (node.id === containerId) {
        const currentChildren = node.children || [];
        if (containerKind === 'mission') {
          if (afterLeafId) {
            const idx = currentChildren.findIndex((c) => c.id === afterLeafId);
            if (idx >= 0) {
              return {
                ...node,
                children: [
                  ...currentChildren.slice(0, idx + 1),
                  recoNode,
                  ...currentChildren.slice(idx + 1),
                ],
              };
            }
          }
          return { ...node, children: [...currentChildren, recoNode] };
        }
        // Si containerKind === 'nature' ou autre, encapsuler dans une section Mission
        const newMissionSection: WorkflowTreeNode = {
          id: `${idPrefix}-${year}-sr-mission-${Date.now().toString(36)}`,
          label: missionLabel || 'Mission d’audit interne',
          nodeType: 'section',
          natureId: 'suivi-recos',
          signature: actor || 'OHA',
          status: 'todo',
          children: [recoNode],
        };
        return { ...node, children: [...currentChildren, newMissionSection] };
      }
      if (node.children?.length) {
        const nextChildren = walk(node.children);
        if (nextChildren !== node.children) {
          return { ...node, children: nextChildren };
        }
      }
      return node;
    });

  return { trees: walk(trees), createdNodeId: recoNode.id };
}

export function importRecosBatchInTree(
  trees: WorkflowTreeNode[],
  incomingRecords: RecoSourceMetadata[],
  targetNodeId: string | undefined,
  mode: 'append' | 'replace',
  actor: string
): {
  trees: WorkflowTreeNode[];
  importedCount: number;
  firstCreatedNodeId: string | null;
} {
  if (incomingRecords.length === 0) {
    return { trees, importedCount: 0, firstCreatedNodeId: null };
  }

  let workingTrees = trees;
  const { containerId, containerKind, yearLabel } = resolveSuiviContainerForInsert(
    trees,
    targetNodeId
  );
  if (!containerId) {
    return { trees, importedCount: 0, firstCreatedNodeId: null };
  }

  const idPrefix = getIdPrefix(containerId);
  const yrMatch = yearLabel.match(/\d{4}/);
  const fallbackYear = yrMatch ? yrMatch[0] : String(new Date().getFullYear());

  // En mode 'replace', on supprime d'abord les recos existantes dans la destination ciblée (si non verrouillées)
  if (mode === 'replace') {
    const existingScoped = extractSuiviRecosFromTrees(workingTrees, containerId);
    const removableIds = new Set(
      existingScoped
        .filter((e) => !isNodeLockedOrWithinLockedAncestor(workingTrees, e.node.id))
        .map((e) => e.node.id)
    );
    if (removableIds.size > 0) {
      const stripRecos = (nodes: WorkflowTreeNode[]): WorkflowTreeNode[] =>
        nodes
          .filter((n) => !removableIds.has(n.id))
          .map((n) =>
            n.children?.length ? { ...n, children: stripRecos(n.children) } : n
          );
      workingTrees = stripRecos(workingTrees);
    }
  }

  let nextNo = getNextRecoNumber(workingTrees);
  const usedRefs = new Set<string>(
    extractSuiviRecosFromTrees(workingTrees).map((e) =>
      e.record.refRecos.trim().toUpperCase()
    )
  );

  // Regrouper par mission pour créer les sections propres si on injecte dans un noeud 'nature'
  const builtNodes: Array<{ mission: string; node: WorkflowTreeNode }> = [];
  incomingRecords.forEach((raw) => {
    const assignedNo = nextNo++;
    let candidateRef = (raw.refRecos || '').trim();
    if (!candidateRef || usedRefs.has(candidateRef.toUpperCase())) {
      candidateRef = generateUniqueRecoRef(
        workingTrees,
        raw.direction || raw.mission || 'AUD',
        fallbackYear,
        usedRefs
      );
    } else {
      usedRefs.add(candidateRef.toUpperCase());
    }

    const cleanMeta: RecoSourceMetadata = {
      ...createBlankRecoMetadata(
        assignedNo,
        raw.mission || 'Mission importée',
        raw.direction || 'DG',
        candidateRef
      ),
      ...raw,
      no: assignedNo,
      refRecos: candidateRef,
      intituleRecos:
        raw.intituleRecos?.trim() ||
        raw.intitule?.trim().slice(0, 72) ||
        raw.recommandation?.trim().slice(0, 72) ||
        `Recommandation #${assignedNo}`,
      intitule:
        raw.intitule?.trim() ||
        raw.intituleRecos?.trim() ||
        raw.recommandation?.trim().slice(0, 140) ||
        `Recommandation #${assignedNo}`,
      statut: raw.statut?.trim() || 'Non réalisé',
      evaluationRisque: raw.evaluationRisque?.trim() || 'Majeur',
      delai: raw.delai?.trim() || getTodayFrDate(),
      reportDelai: raw.reportDelai?.trim() || 'Néant',
    };

    const node = buildRecoNodeFromMeta(cleanMeta, idPrefix, actor);
    builtNodes.push({ mission: cleanMeta.mission, node });
  });

  const firstCreatedNodeId = builtNodes[0]?.node.id ?? null;

  // Si on insère dans une section mission unique, on y met toutes les recos (ou regroupe si on est au niveau nature)
  const insertWalk = (nodes: WorkflowTreeNode[]): WorkflowTreeNode[] =>
    nodes.map((node) => {
      if (node.id === containerId) {
        if (containerKind === 'mission') {
          return {
            ...node,
            children: [
              ...(node.children || []),
              ...builtNodes.map((b) => b.node),
            ],
          };
        }
        // Au niveau nature/root : regrouper par mission
        const byMission = new Map<string, WorkflowTreeNode[]>();
        builtNodes.forEach(({ mission, node: rn }) => {
          const arr = byMission.get(mission) || [];
          arr.push(rn);
          byMission.set(mission, arr);
        });
        const existingChildren = [...(node.children || [])];
        byMission.forEach((recoList, missionTitle) => {
          const existingSecIdx = existingChildren.findIndex(
            (c) =>
              c.nodeType === 'section' &&
              c.label.trim().toLowerCase() === missionTitle.trim().toLowerCase()
          );
          if (existingSecIdx >= 0) {
            const sec = existingChildren[existingSecIdx];
            existingChildren[existingSecIdx] = {
              ...sec,
              children: [...(sec.children || []), ...recoList],
            };
          } else {
            existingChildren.push({
              id: `${idPrefix}-${fallbackYear}-sr-mission-imp-${Date.now().toString(
                36
              )}-${Math.random().toString(36).slice(2, 5)}`,
              label: missionTitle,
              nodeType: 'section',
              natureId: 'suivi-recos',
              signature: actor || 'OHA',
              status: 'todo',
              children: recoList,
            });
          }
        });
        return { ...node, children: existingChildren };
      }

      if (node.children?.length) {
        const nextChildren = insertWalk(node.children);
        if (nextChildren !== node.children) {
          return { ...node, children: nextChildren };
        }
      }
      return node;
    });

  return {
    trees: insertWalk(workingTrees),
    importedCount: builtNodes.length,
    firstCreatedNodeId,
  };
}

export function duplicateRecoInTree(
  trees: WorkflowTreeNode[],
  recoNodeId: string,
  actor: string
): { trees: WorkflowTreeNode[]; duplicatedNodeId: string | null } {
  const sourceNode = findNodeById(trees, recoNodeId);
  const sourceMeta =
    sourceNode?.recoMeta ??
    (sourceNode ? findRecoRecordByRefOrLabel(sourceNode.label) : undefined);
  if (!sourceNode || !sourceMeta) {
    return { trees, duplicatedNodeId: null };
  }

  const nextNo = getNextRecoNumber(trees);
  const used = new Set(
    extractSuiviRecosFromTrees(trees).map((e) => e.record.refRecos.trim().toUpperCase())
  );
  let dupRef = `${sourceMeta.refRecos.trim()}-BIS`;
  let counter = 2;
  while (used.has(dupRef.toUpperCase())) {
    dupRef = `${sourceMeta.refRecos.trim()}-BIS${counter}`;
    counter += 1;
  }

  const clonedMeta: RecoSourceMetadata = {
    ...sourceMeta,
    no: nextNo,
    refRecos: dupRef,
    intituleRecos: sourceMeta.intituleRecos.trim()
      ? `${sourceMeta.intituleRecos.trim()} (Copie)`
      : 'Copie recommandation',
    customFields: sourceMeta.customFields ? { ...sourceMeta.customFields } : {},
  };

  const existingCol = sourceNode.children?.find((c) => c.nodeType === 'collection');
  const existingDocs = existingCol?.children || [];
  const clonedNode = buildRecoNodeFromMeta(
    clonedMeta,
    getIdPrefix(recoNodeId),
    actor,
    existingDocs
  );
  clonedNode.auditTrail = [
    ...(sourceNode.auditTrail || []),
    {
      id: `at-reco-dup-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actor: actor || 'OHA',
      action: 'Duplication recommandation',
      detail: `Copie depuis ${sourceMeta.refRecos} → ${dupRef}`,
    },
  ];

  const walk = (nodes: WorkflowTreeNode[]): WorkflowTreeNode[] => {
    const idx = nodes.findIndex((n) => n.id === recoNodeId);
    if (idx >= 0) {
      return [...nodes.slice(0, idx + 1), clonedNode, ...nodes.slice(idx + 1)];
    }
    let changed = false;
    const mapped = nodes.map((n) => {
      if (n.children?.length) {
        const nextChildren = walk(n.children);
        if (nextChildren !== n.children) {
          changed = true;
          return { ...n, children: nextChildren };
        }
      }
      return n;
    });
    return changed ? mapped : nodes;
  };

  return { trees: walk(trees), duplicatedNodeId: clonedNode.id };
}

export function deleteRecosInTree(
  trees: WorkflowTreeNode[],
  recoNodeIds: string[]
): {
  trees: WorkflowTreeNode[];
  deletedLabels: string[];
  skippedLockedCount: number;
  nextRecoNodeId: string | null;
} {
  const ordered = extractSuiviRecosFromTrees(trees);
  const targetSet = new Set(recoNodeIds);
  const removableSet = new Set<string>();
  const deletedLabels: string[] = [];
  let skippedLockedCount = 0;

  targetSet.forEach((id) => {
    if (isNodeLockedOrWithinLockedAncestor(trees, id)) {
      skippedLockedCount += 1;
      return;
    }
    const found = ordered.find((e) => e.node.id === id);
    if (found) {
      removableSet.add(id);
      deletedLabels.push(found.node.label);
    }
  });

  if (removableSet.size === 0) {
    return {
      trees,
      deletedLabels: [],
      skippedLockedCount,
      nextRecoNodeId: ordered[0]?.node.id ?? null,
    };
  }

  const firstIdx = ordered.findIndex((e) => removableSet.has(e.node.id));
  const remaining = ordered.filter((e) => !removableSet.has(e.node.id));
  const fallbackNext =
    remaining[Math.min(firstIdx, Math.max(0, remaining.length - 1))]?.node.id ?? null;

  const removeWalk = (nodes: WorkflowTreeNode[]): WorkflowTreeNode[] => {
    let changed = false;
    const next: WorkflowTreeNode[] = [];
    for (const node of nodes) {
      if (removableSet.has(node.id)) {
        changed = true;
        continue;
      }
      if (node.children?.length) {
        const nextChildren = removeWalk(node.children);
        if (nextChildren !== node.children) {
          changed = true;
          next.push({ ...node, children: nextChildren });
          continue;
        }
      }
      next.push(node);
    }
    return changed ? next : nodes;
  };

  return {
    trees: removeWalk(trees),
    deletedLabels,
    skippedLockedCount,
    nextRecoNodeId: fallbackNext,
  };
}

export function batchUpdateRecosStatusInTree(
  trees: WorkflowTreeNode[],
  recoNodeIds: string[],
  nextStatut: 'Non réalisé' | 'En attente' | 'Reporté' | 'Réalisé',
  actor: string,
  note?: string
): { trees: WorkflowTreeNode[]; updatedCount: number; skippedLockedCount: number } {
  const targetSet = new Set<string>();
  let skippedLockedCount = 0;

  recoNodeIds.forEach((id) => {
    if (isNodeLockedOrWithinLockedAncestor(trees, id)) {
      skippedLockedCount += 1;
      return;
    }
    targetSet.add(id);
  });

  if (targetSet.size === 0) {
    return { trees, updatedCount: 0, skippedLockedCount };
  }

  const nowIso = new Date().toISOString();
  const nodeStatus = mapRecoStatutToNodeStatus(nextStatut);
  let updatedCount = 0;

  const walk = (nodes: WorkflowTreeNode[]): WorkflowTreeNode[] =>
    nodes.map((node) => {
      if (targetSet.has(node.id)) {
        const currentMeta = node.recoMeta ?? findRecoRecordByRefOrLabel(node.label);
        if (currentMeta) {
          updatedCount += 1;
          const nextMeta: RecoSourceMetadata = {
            ...currentMeta,
            statut: nextStatut,
            commentaireAuditeur: note
              ? [currentMeta.commentaireAuditeur, note].filter(Boolean).join(' | ')
              : currentMeta.commentaireAuditeur,
          };
          return {
            ...node,
            status: nodeStatus,
            managerReviewed:
              nextStatut === 'Réalisé' ? true : node.managerReviewed,
            recoMeta: nextMeta,
            auditTrail: [
              ...(node.auditTrail || []),
              {
                id: `at-reco-st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                timestamp: nowIso,
                actor: actor || 'OHA',
                action: `Statut → ${nextStatut}`,
                detail: note || `${currentMeta.refRecos} mis à jour en ${nextStatut}`,
              },
            ],
          };
        }
      }
      if (node.children?.length) {
        const nextChildren = walk(node.children);
        if (nextChildren !== node.children) {
          return { ...node, children: nextChildren };
        }
      }
      return node;
    });

  return { trees: walk(trees), updatedCount, skippedLockedCount };
}

export function recordRecoDelayReportInTree(
  trees: WorkflowTreeNode[],
  recoNodeId: string,
  input: {
    reportDelai: string;
    motif: string;
    validator: string;
    setStatusReporte: boolean;
  },
  actor: string
): { trees: WorkflowTreeNode[]; updated: boolean } {
  const nowIso = new Date().toISOString();
  let updated = false;

  const walk = (nodes: WorkflowTreeNode[]): WorkflowTreeNode[] =>
    nodes.map((node) => {
      if (node.id === recoNodeId) {
        const currentMeta = node.recoMeta ?? findRecoRecordByRefOrLabel(node.label);
        if (!currentMeta) return node;
        updated = true;

        const cleanReport = input.reportDelai.trim() || 'Néant';
        const nextStatut = input.setStatusReporte ? 'Reporté' : currentMeta.statut;
        const logLine = `[Report ${getTodayFrDate()} → ${cleanReport}${
          input.validator.trim() ? ` · Validé par ${input.validator.trim()}` : ''
        }] ${input.motif.trim()}`.trim();

        const nextMeta: RecoSourceMetadata = {
          ...currentMeta,
          reportDelai: cleanReport,
          statut: nextStatut,
          commentaireAuditeur: [currentMeta.commentaireAuditeur, logLine]
            .filter(Boolean)
            .join('\n'),
        };

        const effectiveDate =
          cleanReport !== 'Néant' ? cleanReport : currentMeta.delai;

        return {
          ...node,
          dueDate: parseFrDateToIso(effectiveDate),
          status: mapRecoStatutToNodeStatus(nextStatut),
          recoMeta: nextMeta,
          auditTrail: [
            ...(node.auditTrail || []),
            {
              id: `at-reco-rep-${Date.now()}`,
              timestamp: nowIso,
              actor: actor || 'OHA',
              action: `Report de délai enregistré (${cleanReport})`,
              detail: `${currentMeta.delai} → ${cleanReport} · ${input.motif.trim() || 'Sans motif'}`,
            },
          ],
        };
      }

      if (node.children?.length) {
        const nextChildren = walk(node.children);
        if (nextChildren !== node.children) {
          return { ...node, children: nextChildren };
        }
      }
      return node;
    });

  return { trees: walk(trees), updated };
}

export function transferOrReassignRecosInTree(
  trees: WorkflowTreeNode[],
  recoNodeIds: string[],
  opts: {
    destinationNodeId?: string;
    responsable?: string;
    emailAudite?: string;
    emailAuditeur?: string;
  },
  actor: string
): { trees: WorkflowTreeNode[]; updatedCount: number; movedCount: number } {
  const validIds = recoNodeIds.filter(
    (id) => !isNodeLockedOrWithinLockedAncestor(trees, id)
  );
  if (validIds.length === 0) {
    return { trees, updatedCount: 0, movedCount: 0 };
  }

  const nowIso = new Date().toISOString();
  const validSet = new Set(validIds);
  const destInfo = opts.destinationNodeId
    ? collectSuiviRecoDestinations(trees).find((d) => d.id === opts.destinationNodeId)
    : undefined;

  let updatedCount = 0;
  let movedCount = 0;

  const updateMetaFields = (node: WorkflowTreeNode): WorkflowTreeNode => {
    const currentMeta = node.recoMeta ?? findRecoRecordByRefOrLabel(node.label);
    if (!currentMeta) return node;
    updatedCount += 1;

    const nextMission =
      destInfo && destInfo.kind === 'mission'
        ? destInfo.missionLabel
        : currentMeta.mission;
    const nextResponsable =
      opts.responsable !== undefined && opts.responsable.trim()
        ? opts.responsable.trim()
        : currentMeta.responsable;
    const nextEmailAudite =
      opts.emailAudite !== undefined && opts.emailAudite.trim()
        ? opts.emailAudite.trim()
        : currentMeta.emailAudite;
    const nextEmailAuditeur =
      opts.emailAuditeur !== undefined && opts.emailAuditeur.trim()
        ? opts.emailAuditeur.trim()
        : currentMeta.emailAuditeur;

    const nextMeta: RecoSourceMetadata = {
      ...currentMeta,
      mission: nextMission,
      responsable: nextResponsable,
      emailAudite: nextEmailAudite,
      emailAuditeur: nextEmailAuditeur,
    };

    return {
      ...node,
      owner: nextResponsable,
      ownerEmail: nextEmailAudite,
      recoMeta: nextMeta,
      label: formatRecoNodeLabel(nextMeta),
      auditTrail: [
        ...(node.auditTrail || []),
        {
          id: `at-reco-trf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: nowIso,
          actor: actor || 'OHA',
          action: destInfo ? 'Transfert / Réaffectation reco' : 'Réaffectation responsable',
          detail: [
            destInfo ? `Mission: ${nextMission}` : '',
            opts.responsable?.trim() ? `Resp: ${nextResponsable}` : '',
            opts.emailAudite?.trim() ? `Mail: ${nextEmailAudite}` : '',
          ]
            .filter(Boolean)
            .join(' · '),
        },
      ],
    };
  };

  if (!opts.destinationNodeId || !destInfo) {
    // Réaffectation sur place
    const walkInPlace = (nodes: WorkflowTreeNode[]): WorkflowTreeNode[] =>
      nodes.map((n) => {
        if (validSet.has(n.id)) return updateMetaFields(n);
        if (n.children?.length) {
          const nextChildren = walkInPlace(n.children);
          if (nextChildren !== n.children) return { ...n, children: nextChildren };
        }
        return n;
      });
    return { trees: walkInPlace(trees), updatedCount, movedCount: 0 };
  }

  // Déplacement vers destinationNodeId + mise à jour champs
  const extractedNodes: WorkflowTreeNode[] = [];
  const removeAndCollect = (nodes: WorkflowTreeNode[]): WorkflowTreeNode[] => {
    const kept: WorkflowTreeNode[] = [];
    for (const n of nodes) {
      if (validSet.has(n.id)) {
        extractedNodes.push(updateMetaFields(n));
        movedCount += 1;
        continue;
      }
      if (n.children?.length) {
        kept.push({ ...n, children: removeAndCollect(n.children) });
      } else {
        kept.push(n);
      }
    }
    return kept;
  };

  const withoutMoved = removeAndCollect(trees);

  const insertDest = (nodes: WorkflowTreeNode[]): WorkflowTreeNode[] =>
    nodes.map((n) => {
      if (n.id === destInfo.id) {
        if (destInfo.kind === 'mission') {
          return {
            ...n,
            children: [...(n.children || []), ...extractedNodes],
          };
        }
        // Si destination est une nature, créer une section mission dédiée
        const newSection: WorkflowTreeNode = {
          id: `${getIdPrefix(destInfo.id)}-sr-mission-trf-${Date.now().toString(36)}`,
          label: 'Mission transférée — Suivi des recos',
          nodeType: 'section',
          natureId: 'suivi-recos',
          signature: actor || 'OHA',
          status: 'todo',
          children: extractedNodes.map((en) =>
            en.recoMeta
              ? {
                  ...en,
                  recoMeta: {
                    ...en.recoMeta,
                    mission: 'Mission transférée — Suivi des recos',
                  },
                }
              : en
          ),
        };
        return {
          ...n,
          children: [...(n.children || []), newSection],
        };
      }
      if (n.children?.length) {
        const nextChildren = insertDest(n.children);
        if (nextChildren !== n.children) return { ...n, children: nextChildren };
      }
      return n;
    });

  return {
    trees: insertDest(withoutMoved),
    updatedCount,
    movedCount,
  };
}

export function getProofCountForRecoNode(node: WorkflowTreeNode): number {
  const col = node.children?.find((c) => c.nodeType === 'collection');
  if (col) return countDocumentsInNode(col);
  return countDocumentsInNode(node);
}

export function closeAndLockRecoInTree(
  trees: WorkflowTreeNode[],
  recoNodeId: string,
  opts: { pin?: string; closingNote?: string; bypassProofCheck?: boolean },
  actor: string
): {
  trees: WorkflowTreeNode[];
  closed: boolean;
  error?: string;
  proofCount: number;
} {
  const target = findNodeById(trees, recoNodeId);
  if (!target) {
    return { trees, closed: false, error: 'Recommandation introuvable.', proofCount: 0 };
  }
  const proofCount = getProofCountForRecoNode(target);
  if (proofCount === 0 && !opts.bypassProofCheck) {
    return {
      trees,
      closed: false,
      proofCount: 0,
      error:
        'Aucune pièce probante trouvée dans la collection enfant. Déposez ou liez au moins 1 document justificatif avant de clôturer.',
    };
  }

  const cleanPin = (opts.pin || '').trim();
  if (cleanPin && !/^\d{4}$/.test(cleanPin)) {
    return {
      trees,
      closed: false,
      proofCount,
      error: 'Le code PIN de verrouillage doit contenir exactement 4 chiffres.',
    };
  }

  const nowIso = new Date().toISOString();
  const noteSuffix = opts.closingNote?.trim()
    ? `[Clôture ${getTodayFrDate()}] ${opts.closingNote.trim()}`
    : `[Clôture probante ${getTodayFrDate()} · ${proofCount} pièce(s)]`;

  const walk = (nodes: WorkflowTreeNode[]): WorkflowTreeNode[] =>
    nodes.map((node) => {
      if (node.id === recoNodeId) {
        const currentMeta = node.recoMeta ?? findRecoRecordByRefOrLabel(node.label);
        const nextMeta: RecoSourceMetadata | undefined = currentMeta
          ? {
              ...currentMeta,
              statut: 'Réalisé',
              commentaireAuditeur: [currentMeta.commentaireAuditeur, noteSuffix]
                .filter(Boolean)
                .join('\n'),
            }
          : undefined;

        return {
          ...node,
          status: 'validated',
          managerReviewed: true,
          locked: cleanPin ? true : node.locked,
          lockPin: cleanPin || node.lockPin,
          recoMeta: nextMeta ?? node.recoMeta,
          auditTrail: [
            ...(node.auditTrail || []),
            {
              id: `at-reco-close-${Date.now()}`,
              timestamp: nowIso,
              actor: actor || 'OHA',
              action: cleanPin
                ? 'Clôture probante & Verrouillage PIN'
                : 'Clôture probante (Réalisé)',
              detail: `${proofCount} pièce(s) justificative(s) validée(s)`,
            },
          ],
        };
      }
      if (node.children?.length) {
        const nextChildren = walk(node.children);
        if (nextChildren !== node.children) return { ...node, children: nextChildren };
      }
      return node;
    });

  return { trees: walk(trees), closed: true, proofCount };
}

function recoEvalRank(evalStr: string): number {
  const v = (evalStr || '').trim().toLowerCase();
  if (v.includes('critique')) return 4;
  if (v.includes('majeur') || v.includes('élevé') || v.includes('eleve')) return 3;
  if (v.includes('modéré') || v.includes('modere') || v.includes('moyen')) return 2;
  if (v.includes('mineur') || v.includes('faible')) return 1;
  return 0;
}

function recoStatutRank(statut: string): number {
  const v = (statut || '').trim().toLowerCase();
  if (v.includes('non réalisé') || v.includes('non realise')) return 1;
  if (v.includes('report')) return 2;
  if (v.includes('attente')) return 3;
  if (v.includes('réalisé') || v.includes('realise')) return 4;
  return 0;
}

export function compareRecoRecords(
  a: RecoSourceMetadata,
  b: RecoSourceMetadata,
  field: RecoSortField,
  direction: RecoSortDirection
): number {
  let cmp = 0;
  if (field === 'no') {
    cmp = (Number(a.no) || 0) - (Number(b.no) || 0);
  } else if (field === 'evaluationRisque') {
    cmp = recoEvalRank(a.evaluationRisque) - recoEvalRank(b.evaluationRisque);
  } else if (field === 'statut') {
    cmp = recoStatutRank(a.statut) - recoStatutRank(b.statut);
  } else if (field === 'delai') {
    const da = parseFrDateToIso(
      a.reportDelai && a.reportDelai !== 'Néant' ? a.reportDelai : a.delai
    );
    const db = parseFrDateToIso(
      b.reportDelai && b.reportDelai !== 'Néant' ? b.reportDelai : b.delai
    );
    cmp = da.localeCompare(db);
  } else {
    cmp = String(a[field] || '').localeCompare(String(b[field] || ''), 'fr', {
      sensitivity: 'base',
    });
  }
  if (cmp === 0) cmp = (Number(a.no) || 0) - (Number(b.no) || 0);
  return direction === 'asc' ? cmp : -cmp;
}

export function sortRecoEntries(
  entries: LiveSuiviRecoEntry[],
  field: RecoSortField,
  direction: RecoSortDirection
): LiveSuiviRecoEntry[] {
  return [...entries].sort((a, b) =>
    compareRecoRecords(a.record, b.record, field, direction)
  );
}

export function sortRecosInTrees(
  trees: WorkflowTreeNode[],
  field: RecoSortField,
  direction: RecoSortDirection,
  scopeNodeId?: string
): WorkflowTreeNode[] {
  const sortNodeChildren = (node: WorkflowTreeNode): WorkflowTreeNode => {
    if (!node.children || node.children.length === 0) return node;
    const mapped = node.children.map(sortNodeChildren);
    const hasRecoLeaves = mapped.some(
      (c) =>
        Boolean(c.recoMeta) ||
        (c.nodeType === 'sous-section' &&
          c.natureId === 'suivi-recos' &&
          Boolean(findRecoRecordByRefOrLabel(c.label)))
    );
    if (hasRecoLeaves) {
      mapped.sort((a, b) => {
        const ra = a.recoMeta ?? findRecoRecordByRefOrLabel(a.label);
        const rb = b.recoMeta ?? findRecoRecordByRefOrLabel(b.label);
        if (!ra || !rb) return 0;
        return compareRecoRecords(ra, rb, field, direction);
      });
    }
    return { ...node, children: mapped };
  };

  if (!scopeNodeId) return trees.map(sortNodeChildren);

  const walkScope = (nodes: WorkflowTreeNode[]): WorkflowTreeNode[] =>
    nodes.map((node) => {
      if (node.id === scopeNodeId) return sortNodeChildren(node);
      if (node.children?.length) {
        return { ...node, children: walkScope(node.children) };
      }
      return node;
    });

  return walkScope(trees);
}

export function findOrCreateRecoCollectionInTree(
  trees: WorkflowTreeNode[],
  recoNodeId: string,
  actor: string
): { trees: WorkflowTreeNode[]; collectionId: string | null } {
  const recoNode = findNodeById(trees, recoNodeId);
  if (!recoNode) return { trees, collectionId: null };
  const existingCol = recoNode.children?.find((c) => c.nodeType === 'collection');
  if (existingCol) {
    return { trees, collectionId: existingCol.id };
  }

  const ref = recoNode.recoMeta?.refRecos || recoNode.label.split(' - ')[0] || 'Recos';
  const newColId = `${getIdPrefix(recoNodeId)}-sr-col-${Date.now().toString(36)}`;
  const newCol: WorkflowTreeNode = {
    id: newColId,
    label: `Collection - ${ref}`,
    nodeType: 'collection',
    natureId: 'suivi-recos',
    signature: actor || 'OHA',
    owner: recoNode.recoMeta?.responsable || recoNode.owner,
    ownerEmail: recoNode.recoMeta?.emailAudite || recoNode.ownerEmail,
    status: recoNode.status || 'todo',
    children: [],
  };

  const walk = (nodes: WorkflowTreeNode[]): WorkflowTreeNode[] =>
    nodes.map((n) => {
      if (n.id === recoNodeId) {
        return { ...n, children: [...(n.children || []), newCol] };
      }
      if (n.children?.length) {
        const nextChildren = walk(n.children);
        if (nextChildren !== n.children) return { ...n, children: nextChildren };
      }
      return n;
    });

  return { trees: walk(trees), collectionId: newColId };
}

// ============================================================================
// PARSEURS RÉELS EXCEL / CSV & WORD / ÉTAPE DE MISSION
// ============================================================================

const HEADER_MATCHERS: Array<{ key: keyof RecoSourceMetadata; patterns: RegExp[] }> = [
  { key: 'refRecos', patterns: [/^ref/i, /r[eé]f[eé]rence/i, /code.?reco/i] },
  { key: 'intituleRecos', patterns: [/intitul[eé].*reco/i, /titre.*reco/i, /^libell[eé]/i] },
  { key: 'intitule', patterns: [/^intitul[eé]$/i, /objet/i, /th[eè]me/i] },
  { key: 'observation', patterns: [/observation/i, /crit[eè]re/i, /r[eé]f[eé]rentiel/i] },
  { key: 'constat', patterns: [/constat/i, /anomalie/i, /fait/i, /ecart/i] },
  { key: 'risque', patterns: [/^risque$/i, /impact/i, /cons[eé]quence/i] },
  { key: 'recommandation', patterns: [/recommandation/i, /^reco$/i, /mesure/i] },
  { key: 'commentaireAudite', patterns: [/commentaire.*audit[eé]/i, /r[eé]ponse.*audit/i] },
  { key: 'commentaireAuditeur', patterns: [/commentaire.*auditeur/i, /diligence/i, /suivi.*audit/i] },
  { key: 'planAction', patterns: [/plan.*action/i, /action.*corrective/i] },
  { key: 'responsable', patterns: [/responsable/i, /porteur/i, /propri[eé]taire/i] },
  { key: 'delai', patterns: [/^d[eé]lai$/i, /echeance/i, /[eé]ch[eé]ance/i, /date.*cible/i] },
  { key: 'reportDelai', patterns: [/report/i, /nouveau.*d[eé]lai/i, /d[eé]lai.*report/i] },
  { key: 'evaluationRisque', patterns: [/[eé]valuation/i, /criticit[eé]/i, /s[eé]v[eé]rit[eé]/i, /priorit[eé]/i] },
  { key: 'mission', patterns: [/mission/i, /audit/i] },
  { key: 'statut', patterns: [/statut/i, /[eé]tat/i, /avancement/i] },
  { key: 'document', patterns: [/document/i, /preuve/i, /pi[eè]ce/i, /livrable/i] },
  { key: 'direction', patterns: [/direction/i, /entit[eé]/i, /agence/i, /service/i] },
  { key: 'processus', patterns: [/processus/i, /cycle/i, /domaine/i] },
  { key: 'emailAudite', patterns: [/email.*audit[eé]/i, /mail.*resp/i, /^email$/i] },
  { key: 'emailAuditeur', patterns: [/email.*auditeur/i, /mail.*audit/i] },
  { key: 'no', patterns: [/^n[o°]?$/i, /^num/i, /^id$/i] },
];

export function guessColumnMapping(
  headers: string[]
): Record<string, keyof RecoSourceMetadata | ''> {
  const mapping: Record<string, keyof RecoSourceMetadata | ''> = {};
  const assignedKeys = new Set<keyof RecoSourceMetadata>();

  headers.forEach((header) => {
    const clean = header.trim();
    if (!clean) {
      mapping[header] = '';
      return;
    }
    const matched = HEADER_MATCHERS.find(
      (rule) => !assignedKeys.has(rule.key) && rule.patterns.some((p) => p.test(clean))
    );
    if (matched) {
      mapping[header] = matched.key;
      assignedKeys.add(matched.key);
    } else {
      mapping[header] = '';
    }
  });

  return mapping;
}

export async function parseExcelFileRawRows(
  file: File,
  preferredSheet?: string
): Promise<ParsedExcelSheetPreview> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
  const sheetNames = workbook.SheetNames || [];
  if (sheetNames.length === 0) {
    throw new Error('Le classeur Excel/CSV ne contient aucune feuille exploitable.');
  }
  const activeSheet =
    preferredSheet && sheetNames.includes(preferredSheet)
      ? preferredSheet
      : sheetNames[0];
  const sheet = workbook.Sheets[activeSheet];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    raw: false,
  });

  // Trouver la première ligne non vide contenant au moins 2 cellules comme ligne d'en-tête
  let headerIdx = matrix.findIndex(
    (row) => Array.isArray(row) && row.filter((c) => String(c ?? '').trim()).length >= 2
  );
  if (headerIdx < 0) headerIdx = 0;

  const rawHeaders = (matrix[headerIdx] || []).map((cell, i) => {
    const label = String(cell ?? '').trim();
    return label || `Colonne ${i + 1}`;
  });

  const rows = matrix
    .slice(headerIdx + 1)
    .filter(
      (row) =>
        Array.isArray(row) && row.some((c) => String(c ?? '').trim().length > 0)
    )
    .map((row) => rawHeaders.map((_, idx) => String(row[idx] ?? '').trim()));

  return {
    sheetNames,
    activeSheet,
    headers: rawHeaders,
    rows,
    autoMapping: guessColumnMapping(rawHeaders),
  };
}

export function normalizeRecoStatusValue(raw: string): string {
  const v = (raw || '').trim().toLowerCase();
  if (!v) return 'Non réalisé';
  if (v.includes('non')) return 'Non réalisé';
  if (v.includes('réalis') || v.includes('realis') || v.includes('clôt') || v.includes('clot') || v.includes('termin')) {
    return 'Réalisé';
  }
  if (v.includes('report')) return 'Reporté';
  if (v.includes('attente') || v.includes('cours')) return 'En attente';
  return raw.trim();
}

export function normalizeRecoEvalValue(raw: string): string {
  const v = (raw || '').trim().toLowerCase();
  if (!v) return 'Majeur';
  if (v.includes('crit') || v.includes('très')) return 'Critique';
  if (v.includes('maj') || v.includes('élev') || v.includes('eleve') || v.includes('fort')) {
    return 'Majeur';
  }
  if (v.includes('mod') || v.includes('moy')) return 'Modéré';
  if (v.includes('min') || v.includes('faib')) return 'Mineur';
  return raw.trim();
}

export function mapRawRowsToRecos(
  headers: string[],
  rows: string[][],
  mapping: Record<string, keyof RecoSourceMetadata | ''>,
  startNo: number,
  defaultMission = 'Mission importée Excel'
): RecoSourceMetadata[] {
  return rows
    .map((cells, idx) => {
      const no = startNo + idx;
      const base = createBlankRecoMetadata(no, defaultMission, 'DG', '');
      const extraPairs: string[] = [];

      headers.forEach((h, colIdx) => {
        const val = (cells[colIdx] || '').trim();
        const targetKey = mapping[h];
        if (!val) return;
        if (!targetKey) {
          extraPairs.push(`${h}: ${val}`);
          return;
        }
        if (targetKey === 'no') {
          const parsedNo = Number.parseInt(val, 10);
          if (Number.isFinite(parsedNo) && parsedNo > 0) base.no = parsedNo;
        } else if (targetKey === 'statut') {
          base.statut = normalizeRecoStatusValue(val);
        } else if (targetKey === 'evaluationRisque') {
          base.evaluationRisque = normalizeRecoEvalValue(val);
        } else if (targetKey !== 'customFields') {
          (base as unknown as Record<string, string | number>)[targetKey] = val;
        }
      });

      if (!base.intituleRecos || base.intituleRecos === 'Nouvelle recommandation') {
        base.intituleRecos =
          base.intitule.slice(0, 72) ||
          base.recommandation.slice(0, 72) ||
          base.constat.slice(0, 72) ||
          `Recommandation #${no}`;
      }
      if (!base.intitule) {
        base.intitule = base.intituleRecos;
      }
      if (!base.refRecos) {
        base.refRecos = `Recos-${extractRecoPrefixCode(
          base.direction || base.mission,
          'IMP'
        )}-${String(no).padStart(2, '0')}-${new Date().getFullYear()}`;
      }
      if (extraPairs.length > 0 && !base.observation) {
        base.observation = extraPairs.join(' · ');
      }
      return base;
    })
    .filter(
      (r) =>
        Boolean(r.intituleRecos.trim()) ||
        Boolean(r.recommandation.trim()) ||
        Boolean(r.constat.trim())
    );
}

export function extractCandidateRecosFromStepTables(
  tables: ParsedBaseTable[],
  stepLabel: string,
  missionName: string,
  startNo: number
): RecoSourceMetadata[] {
  const collected: RecoSourceMetadata[] = [];
  let cursorNo = startNo;

  tables.forEach((tbl) => {
    if (!tbl.headers || tbl.headers.length === 0 || !tbl.rows || tbl.rows.length === 0) {
      return;
    }
    const mapping = guessColumnMapping(tbl.headers);
    const hasRecoRelevantCol = Object.values(mapping).some((k) =>
      ['recommandation', 'constat', 'risque', 'intituleRecos', 'intitule', 'planAction'].includes(
        String(k)
      )
    );
    if (!hasRecoRelevantCol) return;

    const parsed = mapRawRowsToRecos(
      tbl.headers,
      tbl.rows,
      mapping,
      cursorNo,
      missionName || stepLabel
    );
    parsed.forEach((rec) => {
      if (!rec.observation) rec.observation = `Source : ${stepLabel}`;
      collected.push(rec);
      cursorNo += 1;
    });
  });

  return collected;
}

export function extractCandidateRecosFromDocumentData(
  doc: MissionStepDocumentData | null | undefined,
  tables: ParsedBaseTable[],
  stepLabel: string,
  missionName: string,
  startNo: number
): RecoSourceMetadata[] {
  const fromTables = extractCandidateRecosFromStepTables(
    tables,
    stepLabel,
    missionName,
    startNo
  );
  if (!doc || !Array.isArray(doc.blocks) || doc.blocks.length === 0) {
    return fromTables;
  }

  // Compléter par détection regex dans les titres et paragraphes Word (ex: "Recommandation :", "Constat :")
  const paragraphBlocks: RecoSourceMetadata[] = [];
  let current: RecoSourceMetadata | null = null;
  let seq = startNo + fromTables.length;

  const flush = () => {
    if (
      current &&
      (current.recommandation ||
        current.constat ||
        current.intituleRecos !== 'Nouvelle recommandation')
    ) {
      if (!current.intitule) current.intitule = current.intituleRecos;
      paragraphBlocks.push(current);
      seq += 1;
    }
    current = null;
  };

  doc.blocks.forEach((blk) => {
    if (blk.type !== 'heading' && blk.type !== 'paragraph') return;
    const txt = (blk.text || '').trim();
    if (!txt) return;

    const recoLine = txt.match(/^(?:Recommandation|Reco)\s*(?:n°?\s*\d+)?\s*[:\-–]\s*(.+)$/i);
    if (recoLine) {
      flush();
      const body = recoLine[1].trim();
      current = createBlankRecoMetadata(
        seq,
        missionName || stepLabel,
        'DG',
        `Recos-DOC-${String(seq).padStart(2, '0')}-${new Date().getFullYear()}`
      );
      current.recommandation = body;
      current.intituleRecos = body.slice(0, 72);
      current.intitule = body.slice(0, 140);
      current.observation = `Extrait du rapport : ${stepLabel}`;
      return;
    }

    if (current) {
      const constatMatch = txt.match(/^Constat\s*[:\-–]\s*(.+)$/i);
      const risqueMatch = txt.match(/^Risque\s*[:\-–]\s*(.+)$/i);
      const planMatch = txt.match(/^Plan\s*d['’]action\s*[:\-–]\s*(.+)$/i);
      const respMatch = txt.match(/^Responsable\s*[:\-–]\s*(.+)$/i);
      const delaiMatch = txt.match(/^(?:D[eé]lai|[EÉ]ch[eé]ance)\s*[:\-–]\s*(.+)$/i);
      if (constatMatch) current.constat = constatMatch[1].trim();
      else if (risqueMatch) current.risque = risqueMatch[1].trim();
      else if (planMatch) current.planAction = planMatch[1].trim();
      else if (respMatch) current.responsable = respMatch[1].trim();
      else if (delaiMatch) current.delai = delaiMatch[1].trim();
    }
  });
  flush();

  return [...fromTables, ...paragraphBlocks];
}

export function collectWorkflowStepCandidates(
  trees: WorkflowTreeNode[],
  session: ClientSessionConfig
): WorkflowStepCandidateRecoSource[] {
  const db = loadEAuditSqliteDb(session);
  const sources: WorkflowStepCandidateRecoSource[] = [];
  const seen = new Set<string>();
  let runningNo = getNextRecoNumber(trees);

  const walk = (
    node: WorkflowTreeNode,
    exerciceLabel: string,
    missionLabel: string
  ) => {
    const nextEx =
      node.nodeType === 'exercice' || /^Exercice\s+\d{4}/i.test(node.label)
        ? node.label
        : exerciceLabel;
    const nextMission =
      node.nodeType === 'section' &&
      (node.natureId === 'ex-audit' || node.natureId === 'ex-cac')
        ? node.label
        : missionLabel;

    if (!seen.has(node.id) && resolveMissionStepClassification(node).isStep) {
      seen.add(node.id);
      const { tables } = getStepTablesFromSqlite(db, node, session.client);
      const docData = getStepDocumentFromSqlite(db, node);
      const candidates = extractCandidateRecosFromDocumentData(
        docData,
        tables,
        node.label,
        nextMission || node.label,
        runningNo
      );
      if (candidates.length > 0) {
        runningNo += candidates.length;
        sources.push({
          stepNodeId: node.id,
          stepLabel: node.label,
          missionLabel: nextMission || node.label,
          exerciceLabel: nextEx || 'Exercice 2026',
          sourceKind: docData ? 'document' : 'tables',
          tableCount: tables.length,
          candidates,
        });
      }
    }

    node.children?.forEach((c) => walk(c, nextEx, nextMission));
  };

  trees.forEach((root) => walk(root, 'Exercice 2026', ''));
  return sources;
}

export async function parseCandidateRecosFromWordFile(
  file: File,
  clientName = 'Banque Atlantique UMOA',
  userId = 'user_admin_oha'
): Promise<RecoSourceMetadata[]> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.txt') || lower.endsWith('.md') || lower.endsWith('.html') || lower.endsWith('.htm')) {
    const text = await file.text();
    const fakeDoc: MissionStepDocumentData = {
      headerText: file.name,
      footerText: '',
      updatedAt: Date.now(),
      blocks: text.split(/\r?\n/).map((line, i) => ({
        id: `txt-${i}`,
        type: 'paragraph',
        text: line,
      })),
    };
    return extractCandidateRecosFromDocumentData(fakeDoc, [], file.name, file.name, 1);
  }

  const dummyNode: WorkflowTreeNode = {
    id: `reco-word-import-${Date.now()}`,
    label: file.name,
    nodeType: 'document',
    natureId: 'suivi-recos',
  };
  const imported = await importMissionStepFromDocReportFile(
    file,
    dummyNode,
    clientName,
    userId,
    { designMode: 'without-design' }
  );
  return extractCandidateRecosFromDocumentData(
    imported.document,
    imported.tables,
    file.name,
    file.name.replace(/\.(docx?|rtf)$/i, ''),
    1
  );
}

const EXCEL_EXPORT_BASE_COLUMNS: Array<{
  header: string;
  key: Exclude<keyof RecoSourceMetadata, 'customFields'>;
}> = [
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

export async function exportRecosListToExcel(
  records: RecoSourceMetadata[],
  customRubriques: RecoCustomRubrique[],
  filenamePrefix: string,
  title?: string
): Promise<void> {
  const now = new Date();
  const isoDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(now.getDate()).padStart(2, '0')}`;
  const allHeaders = [
    ...EXCEL_EXPORT_BASE_COLUMNS.map((c) => c.header),
    ...customRubriques.map((r) => r.header),
  ];
  await exportTableToExcelXlsx({
    filename: `suivi_recos_${sanitizeFilenameSegment(filenamePrefix)}_${isoDate}.xlsx`,
    sheetName: 'Suivi des recos',
    title:
      title || `Export Suivi des recommandations (${records.length} ligne(s))`,
    headers: allHeaders,
    rows: records.map((r) => [
      ...EXCEL_EXPORT_BASE_COLUMNS.map((c) => String(r[c.key] ?? '')),
      ...customRubriques.map((rub) => r.customFields?.[rub.key] ?? ''),
    ]),
    metadataPairs: [
      ['Date d’export', isoDate],
      ['Recommandations exportées', records.length],
    ],
  });
}
