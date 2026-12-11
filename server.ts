import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { parseDocFileToMissionTables } from './server/docMissionStepParser';
import { parseDocReportFileToMissionStep } from './server/docReportMissionStepParser';
import { parseExcelFileToMissionTables } from './server/excelMissionStepParser';
import {
  createServiceAuditShareAndMerge,
  getServiceAuditWorkflowForUser,
  listPersistedStepTablesFromServerSqlite,
  listServiceAuditSharesForUser,
  resetServiceAuditWorkflowForUser,
  saveServiceAuditWorkflowForUser,
  saveStepTablesToServerSqlite,
} from './server/sqliteMissionStore';
import type { ParsedBaseTable } from './src/data/missionStepsFormatData';
import type { MissionStepDocumentData } from './src/types/missionStepDocument';
import type {
  DesignModelingPresetId,
  N8nDesignBlock,
  N8nDesignModelingMode,
} from './src/types/tableDesign';
import {
  buildN8nUserMessagePayload,
  N8N_MODELISATION_WEBHOOK_URL,
  parseN8nWebhookResponseToTables,
} from './src/utils/n8nDesignModeling';

interface ShareChangeLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  summary: string;
}

interface SharedPhasesConfig {
  preparation: boolean;
  realisation: boolean;
  conclusion: boolean;
}

interface SharedRoomRecord {
  token: string;
  active: boolean;
  allowEdit: boolean;
  shareType: 'mission-step' | 'suivi-recos' | 'workflow-dossier' | 'audit-plan';
  title: string;
  subtitle?: string;
  workflowThemeId?: string;
  ownerName: string;
  ownerEmail: string;
  ownerSignature: string;
  clientName: string;
  nodeId?: string;
  node?: Record<string, unknown>;
  includeMissionWorkflow?: boolean;
  missionRootNodeId?: string;
  missionTree?: Record<string, unknown>;
  allowedPhases?: SharedPhasesConfig;
  phasesValidatedAt?: number;
  wordBodies?: Record<string, string>;
  tablesByNodeId: Record<string, unknown[]>;
  stepDocumentsByNodeId?: Record<string, unknown>;
  recoUpdatesByNodeId: Record<string, unknown>;
  recoRowsSnapshot?: unknown[];
  createdAt: number;
  updatedAt: number;
  lastModifiedBy?: string;
  changeLog: ShareChangeLogEntry[];
}

const SHARES_STORE_PATH = path.resolve(process.cwd(), '.eaudit-shares.json');

function loadSharesFromDisk(): Map<string, SharedRoomRecord> {
  const map = new Map<string, SharedRoomRecord>();
  try {
    if (fs.existsSync(SHARES_STORE_PATH)) {
      const raw = fs.readFileSync(SHARES_STORE_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as Record<string, SharedRoomRecord>;
      Object.entries(parsed).forEach(([k, v]) => {
        if (v && v.token) {
          map.set(k, v);
        }
      });
    }
  } catch (err) {
    console.warn('[shares] Failed to load .eaudit-shares.json:', err);
  }
  return map;
}

function saveSharesToDisk(map: Map<string, SharedRoomRecord>): void {
  try {
    const obj: Record<string, SharedRoomRecord> = {};
    map.forEach((v, k) => {
      obj[k] = v;
    });
    fs.writeFileSync(SHARES_STORE_PATH, JSON.stringify(obj, null, 2), 'utf-8');
  } catch (err) {
    console.warn('[shares] Failed to persist .eaudit-shares.json:', err);
  }
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;
  const shareRooms = loadSharesFromDisk();

  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, sharesCount: shareRooms.size });
  });

  app.get('/api/mission-steps/sqlite', (_req: Request, res: Response) => {
    try {
      const records = listPersistedStepTablesFromServerSqlite();
      res.json({ records });
    } catch (err) {
      console.error('[sqlite] Failed to read mission steps:', err);
      res.status(500).json({ error: 'Erreur lecture base SQLite aionui.db' });
    }
  });

  app.put('/api/mission-steps/sqlite/:nodeId', (req: Request, res: Response) => {
    const nodeId = decodeURIComponent(String(req.params.nodeId || ''));
    const body = req.body as {
      stepLabel?: string;
      conversationId?: string;
      messageId?: string;
      tables?: ParsedBaseTable[];
      document?: MissionStepDocumentData | null;
      sourceFile?: string | null;
      parserEngine?: string | null;
      updatedBy?: string;
      action?: string;
    };
    if (!nodeId || !Array.isArray(body?.tables)) {
      res.status(400).json({ error: 'Paramètres invalides pour sauvegarde SQLite' });
      return;
    }
    try {
      const record = saveStepTablesToServerSqlite({
        nodeId,
        stepLabel: body.stepLabel || nodeId,
        conversationId: body.conversationId,
        messageId: body.messageId,
        tables: body.tables,
        document: body.document,
        preserveExistingDocument: body.document === undefined,
        sourceFile: body.sourceFile,
        parserEngine: body.parserEngine,
        updatedBy: body.updatedBy,
        action: body.action || 'update_mission_step_tables',
      });
      res.json({ record });
    } catch (err) {
      console.error('[sqlite] Failed to save mission step:', err);
      res.status(500).json({ error: 'Erreur sauvegarde base SQLite aionui.db' });
    }
  });

  app.get('/api/service-audit-workflow', (req: Request, res: Response) => {
    const userEmail =
      typeof req.query.userEmail === 'string' && req.query.userEmail.trim()
        ? req.query.userEmail.trim()
        : 'ohada.finance@gmail.com';
    const userSignature =
      typeof req.query.userSignature === 'string' ? req.query.userSignature.trim() : undefined;
    const clientName =
      typeof req.query.clientName === 'string' ? req.query.clientName.trim() : undefined;
    try {
      const snapshot = getServiceAuditWorkflowForUser({
        userEmail,
        userSignature,
        clientName,
      });
      res.json(snapshot);
    } catch (err) {
      console.error('[sqlite] Failed to load service audit workflow:', err);
      res.status(500).json({
        error: 'Erreur lecture SQLite pour Workflow service audit & risques.',
      });
    }
  });

  app.put('/api/service-audit-workflow', (req: Request, res: Response) => {
    const body = req.body as {
      userEmail?: string;
      userSignature?: string;
      clientName?: string;
      tree?: Record<string, unknown>;
      wordBodies?: Record<string, string>;
      action?: string;
    };
    if (
      !body ||
      typeof body.userEmail !== 'string' ||
      !body.userEmail.trim() ||
      !body.tree ||
      typeof body.tree !== 'object'
    ) {
      res.status(400).json({
        error: 'userEmail et arborescence Workflow service audit & risques requis.',
      });
      return;
    }
    try {
      const snapshot = saveServiceAuditWorkflowForUser({
        userEmail: body.userEmail,
        userSignature: body.userSignature,
        clientName: body.clientName,
        tree: body.tree as unknown as import('./src/types/workflow').WorkflowTreeNode,
        wordBodies: body.wordBodies,
        action: body.action,
      });
      res.json(snapshot);
    } catch (err) {
      console.error('[sqlite] Failed to save service audit workflow:', err);
      res.status(500).json({
        error: 'Erreur sauvegarde SQLite pour Workflow service audit & risques.',
      });
    }
  });

  app.post('/api/service-audit-workflow/reset', (req: Request, res: Response) => {
    const body = req.body as {
      userEmail?: string;
      userSignature?: string;
      clientName?: string;
    };
    const userEmail =
      typeof body?.userEmail === 'string' && body.userEmail.trim()
        ? body.userEmail.trim()
        : 'ohada.finance@gmail.com';
    try {
      const snapshot = resetServiceAuditWorkflowForUser({
        userEmail,
        userSignature: body?.userSignature,
        clientName: body?.clientName,
      });
      res.json(snapshot);
    } catch (err) {
      console.error('[sqlite] Failed to reset service audit workflow:', err);
      res.status(500).json({
        error: 'Erreur lors de la réinitialisation SQLite de Workflow service audit & risques.',
      });
    }
  });

  app.get('/api/service-audit-workflow/shares', (req: Request, res: Response) => {
    const userEmail =
      typeof req.query.userEmail === 'string' && req.query.userEmail.trim()
        ? req.query.userEmail.trim()
        : 'ohada.finance@gmail.com';
    try {
      const shares = listServiceAuditSharesForUser(userEmail);
      res.json(shares);
    } catch (err) {
      console.error('[sqlite] Failed to list service audit shares:', err);
      res.status(500).json({ error: 'Erreur lecture des partages Service Audit.' });
    }
  });

  app.post('/api/service-audit-workflow/share', (req: Request, res: Response) => {
    const body = req.body as {
      senderEmail?: string;
      senderName?: string;
      senderSignature?: string;
      recipientEmail?: string;
      exerciceLabel?: string;
      dossierLabel?: string;
      natureId?: import('./src/types/workflow').WorkflowNatureId;
      collaboratorLabel?: string;
      sharedNodes?: unknown[];
      wordBodies?: Record<string, string>;
      clientName?: string;
    };

    if (
      !body ||
      typeof body.senderEmail !== 'string' ||
      !body.senderEmail.trim() ||
      typeof body.recipientEmail !== 'string' ||
      !body.recipientEmail.trim() ||
      !body.exerciceLabel ||
      !body.dossierLabel ||
      !Array.isArray(body.sharedNodes) ||
      body.sharedNodes.length === 0
    ) {
      res.status(400).json({
        error:
          'Paramètres incomplets : destinataire, exercice, dossier et au moins une collection ou document requis.',
      });
      return;
    }

    try {
      const result = createServiceAuditShareAndMerge({
        senderEmail: body.senderEmail,
        senderName: body.senderName,
        senderSignature: body.senderSignature,
        recipientEmail: body.recipientEmail,
        exerciceLabel: body.exerciceLabel,
        dossierLabel: body.dossierLabel,
        natureId: body.natureId || 'doc-mission',
        collaboratorLabel: body.collaboratorLabel,
        sharedNodes: body.sharedNodes as unknown as import('./src/types/workflow').WorkflowTreeNode[],
        wordBodies: body.wordBodies,
        clientName: body.clientName,
      });
      res.status(201).json(result);
    } catch (err) {
      console.error('[sqlite] Failed to share service audit workflow section:', err);
      res.status(500).json({
        error: 'Erreur lors du partage SQLite de Workflow service audit & risques.',
      });
    }
  });

  app.post('/api/mission-steps/import-doc', async (req: Request, res: Response) => {
    const body = req.body as {
      fileName?: string;
      fileBase64?: string;
      nodeId?: string;
      stepLabel?: string;
      conversationId?: string;
      messageId?: string;
      updatedBy?: string;
      designMode?: 'auto' | 'with-design' | 'without-design';
      designPreset?: DesignModelingPresetId;
    };

    if (!body?.fileName || !body?.fileBase64 || !body?.nodeId) {
      res.status(400).json({
        error: 'Fichier .doc, nom du fichier et identifiant étape requis.',
      });
      return;
    }

    try {
      const cleanBase64 = body.fileBase64.includes(',')
        ? body.fileBase64.split(',').pop() || ''
        : body.fileBase64;
      const buffer = Buffer.from(cleanBase64, 'base64');
      if (buffer.length === 0) {
        res.status(400).json({ error: 'Le fichier importé est vide.' });
        return;
      }

      const parsed = await parseDocFileToMissionTables(buffer, body.fileName, {
        designMode: body.designMode,
        designPreset: body.designPreset,
      });
      const record = saveStepTablesToServerSqlite({
        nodeId: body.nodeId,
        stepLabel: body.stepLabel || body.nodeId,
        conversationId: body.conversationId,
        messageId: body.messageId,
        tables: parsed.tables,
        sourceFile: body.fileName,
        parserEngine: parsed.parserEngine,
        updatedBy: body.updatedBy || 'user_admin_oha',
        action:
          body.designMode === 'with-design'
            ? 'import_mission_step_doc_with_design'
            : body.designMode === 'without-design'
            ? 'import_mission_step_doc_without_design'
            : 'import_mission_step_doc',
      });

      res.json({
        tables: parsed.tables,
        parserEngine: parsed.parserEngine,
        detectedFormat: parsed.detectedFormat,
        warnings: parsed.warnings,
        record,
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Impossible de lire les tables du fichier .doc.';
      res.status(422).json({ error: msg });
    }
  });

  app.post('/api/mission-steps/import-excel', async (req: Request, res: Response) => {
    const body = req.body as {
      fileName?: string;
      fileBase64?: string;
      nodeId?: string;
      stepLabel?: string;
      conversationId?: string;
      messageId?: string;
      updatedBy?: string;
      designMode?: 'auto' | 'with-design' | 'without-design';
      designPreset?: DesignModelingPresetId;
    };

    if (!body?.fileName || !body?.fileBase64 || !body?.nodeId) {
      res.status(400).json({
        error: 'Fichier Excel (.xlsx/.xls), nom du fichier et identifiant étape requis.',
      });
      return;
    }

    try {
      const cleanBase64 = body.fileBase64.includes(',')
        ? body.fileBase64.split(',').pop() || ''
        : body.fileBase64;
      const buffer = Buffer.from(cleanBase64, 'base64');
      if (buffer.length === 0) {
        res.status(400).json({ error: 'Le fichier Excel importé est vide.' });
        return;
      }

      const parsed = await parseExcelFileToMissionTables(buffer, body.fileName, {
        designMode: body.designMode,
        designPreset: body.designPreset,
      });
      const record = saveStepTablesToServerSqlite({
        nodeId: body.nodeId,
        stepLabel: body.stepLabel || body.nodeId,
        conversationId: body.conversationId,
        messageId: body.messageId,
        tables: parsed.tables,
        sourceFile: body.fileName,
        parserEngine: parsed.parserEngine,
        updatedBy: body.updatedBy || 'user_admin_oha',
        action:
          body.designMode === 'with-design'
            ? 'import_mission_step_excel_with_design'
            : body.designMode === 'without-design'
            ? 'import_mission_step_excel_without_design'
            : 'import_mission_step_excel',
      });

      res.json({
        tables: parsed.tables,
        sheets: parsed.sheets,
        parserEngine: parsed.parserEngine,
        detectedFormat: parsed.detectedFormat,
        warnings: parsed.warnings,
        record,
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Impossible de lire les tables du fichier Excel.';
      res.status(422).json({ error: msg });
    }
  });

  app.post('/api/mission-steps/import-doc-report', async (req: Request, res: Response) => {
    const body = req.body as {
      fileName?: string;
      fileBase64?: string;
      nodeId?: string;
      stepLabel?: string;
      conversationId?: string;
      messageId?: string;
      updatedBy?: string;
      designMode?: 'auto' | 'with-design' | 'without-design';
      designPreset?: DesignModelingPresetId;
    };

    if (!body?.fileName || !body?.fileBase64 || !body?.nodeId) {
      res.status(400).json({
        error: 'Fichier Word (.doc/.docx), nom du fichier et identifiant étape requis.',
      });
      return;
    }

    try {
      const cleanBase64 = body.fileBase64.includes(',')
        ? body.fileBase64.split(',').pop() || ''
        : body.fileBase64;
      const buffer = Buffer.from(cleanBase64, 'base64');
      if (buffer.length === 0) {
        res.status(400).json({ error: 'Le fichier Word importé est vide.' });
        return;
      }

      const parsed = await parseDocReportFileToMissionStep(
        buffer,
        body.fileName,
        body.stepLabel || body.nodeId,
        {
          designMode: body.designMode,
          designPreset: body.designPreset,
        }
      );
      const record = saveStepTablesToServerSqlite({
        nodeId: body.nodeId,
        stepLabel: body.stepLabel || body.nodeId,
        conversationId: body.conversationId,
        messageId: body.messageId,
        tables: parsed.tables,
        document: parsed.document,
        preserveExistingDocument: false,
        sourceFile: body.fileName,
        parserEngine: parsed.parserEngine,
        updatedBy: body.updatedBy || 'user_admin_oha',
        action:
          body.designMode === 'with-design'
            ? 'import_mission_step_doc_report_with_design'
            : body.designMode === 'without-design'
            ? 'import_mission_step_doc_report_without_design'
            : 'import_mission_step_doc_report',
      });

      res.json({
        document: parsed.document,
        tables: parsed.tables,
        parserEngine: parsed.parserEngine,
        detectedFormat: parsed.detectedFormat,
        warnings: parsed.warnings,
        record,
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Impossible de lire le document rapport Word (.doc/.docx).';
      res.status(422).json({ error: msg });
    }
  });

  app.post('/api/files/parse-imported', async (req: Request, res: Response) => {
    const body = req.body as {
      fileName?: string;
      fileBase64?: string;
      stepLabel?: string;
      designMode?: 'auto' | 'with-design' | 'without-design';
      designPreset?: DesignModelingPresetId;
    };

    if (!body?.fileName || !body?.fileBase64) {
      res.status(400).json({ error: 'Nom de fichier et contenu base64 requis.' });
      return;
    }

    try {
      const cleanBase64 = body.fileBase64.includes(',')
        ? body.fileBase64.split(',').pop() || ''
        : body.fileBase64;
      const buffer = Buffer.from(cleanBase64, 'base64');
      if (buffer.length === 0) {
        res.status(400).json({ error: 'Le fichier importé est vide.' });
        return;
      }

      const lower = body.fileName.toLowerCase();
      if (/\.(xlsx|xls|xlsm|ods|csv)$/i.test(lower)) {
        const parsed = await parseExcelFileToMissionTables(buffer, body.fileName, {
          designMode: body.designMode,
          designPreset: body.designPreset,
        });
        const textLines: string[] = [];
        parsed.tables.forEach((tbl) => {
          textLines.push(`### ${tbl.title || tbl.sheetName || 'Feuille'}`);
          if (tbl.headers.length > 0) textLines.push(tbl.headers.join(' | '));
          tbl.rows.slice(0, 25).forEach((r) => textLines.push(r.join(' | ')));
          textLines.push('');
        });
        res.json({
          kind: 'excel',
          tables: parsed.tables,
          sheets: parsed.sheets,
          textPreview: textLines.join('\n').trim(),
          parserEngine: parsed.parserEngine,
          detectedFormat: parsed.detectedFormat,
          warnings: parsed.warnings,
        });
        return;
      }

      if (/\.(doc|docx|rtf)$/i.test(lower)) {
        const parsed = await parseDocReportFileToMissionStep(
          buffer,
          body.fileName,
          body.stepLabel || body.fileName,
          {
            designMode: body.designMode,
            designPreset: body.designPreset,
          }
        );
        const textLines: string[] = [];
        parsed.document.blocks.forEach((blk) => {
          if (blk.type === 'heading') {
            textLines.push(`${'#'.repeat(blk.level)} ${blk.text}`);
          } else if (blk.type === 'paragraph') {
            textLines.push(blk.listType === 'bullet' ? `• ${blk.text}` : blk.text);
          } else if (blk.type === 'table') {
            const tbl = parsed.tables.find((t) => t.id === blk.tableId) ?? parsed.tables[blk.tableIndex ?? -1];
            if (tbl) {
              textLines.push(`[Tableau : ${tbl.title}]`);
              if (tbl.headers.length > 0) textLines.push(tbl.headers.join(' | '));
              tbl.rows.forEach((r) => textLines.push(r.join(' | ')));
            }
          }
        });
        res.json({
          kind: 'word',
          document: parsed.document,
          tables: parsed.tables,
          textPreview: textLines.join('\n\n').trim(),
          parserEngine: parsed.parserEngine,
          detectedFormat: parsed.detectedFormat,
          warnings: parsed.warnings,
        });
        return;
      }

      const textPreview = buffer.toString('utf-8').trim();
      res.json({
        kind: 'text',
        tables: [],
        textPreview,
        parserEngine: 'utf8-text',
        detectedFormat: 'text',
        warnings: [],
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Impossible d’extraire le contenu du fichier importé.';
      res.status(422).json({ error: msg });
    }
  });

  app.post('/api/mission-steps/n8n-modelisation-design', async (req: Request, res: Response) => {
    const body = req.body as {
      nodeId?: string;
      stepLabel?: string;
      stepTitle?: string;
      conversationId?: string;
      messageId?: string;
      updatedBy?: string;
      client?: string;
      mode?: N8nDesignModelingMode;
      nbLignes?: number;
      blocks?: N8nDesignBlock[];
      tables?: ParsedBaseTable[];
    };

    if (!body?.nodeId) {
      res.status(400).json({ error: 'Identifiant d’étape (nodeId) requis.' });
      return;
    }

    const mode: N8nDesignModelingMode =
      body.mode === 'manuel' ||
      body.mode === 'intelligent' ||
      body.mode === 'librairie'
        ? body.mode
        : 'auto';
    const blocks = Array.isArray(body.blocks) ? body.blocks : [];
    const tables = Array.isArray(body.tables) ? body.tables : [];
    const stepLabel = body.stepLabel || body.nodeId;
    const stepTitle = body.stepTitle || stepLabel;
    const nbLignes =
      typeof body.nbLignes === 'number' && body.nbLignes > 0 ? Math.min(200, Math.round(body.nbLignes)) : 20;

    const { payload, userMessage } = buildN8nUserMessagePayload({
      stepTitle,
      mode,
      blocks,
      tables,
      nbLignes,
      nodeId: body.nodeId,
      client: body.client,
    });

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 55000);
      let webhookRes: globalThis.Response;
      try {
        webhookRes = await fetch(N8N_MODELISATION_WEBHOOK_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timer);
      }

      const rawText = await webhookRes.text();
      if (!webhookRes.ok) {
        res.status(502).json({
          error: `Le workflow n8n a retourné HTTP ${webhookRes.status} : ${rawText.slice(0, 260) || webhookRes.statusText}`,
        });
        return;
      }

      let rawJson: unknown = rawText;
      try {
        rawJson = JSON.parse(rawText);
      } catch {
        // parseN8nWebhookResponseToTables sait aussi extraire un bloc ```json``` dans du texte
      }

      const parsed = parseN8nWebhookResponseToTables(rawJson, stepTitle, blocks);
      const record = saveStepTablesToServerSqlite({
        nodeId: body.nodeId,
        stepLabel,
        conversationId: body.conversationId,
        messageId: body.messageId,
        tables: parsed.tables,
        sourceFile: `n8n:modelisation_designer (${mode})`,
        parserEngine: `n8n · [Modélisation design] (${mode})`,
        updatedBy: body.updatedBy || 'user_admin_oha',
        action: `n8n_modelisation_design_${mode}`,
      });

      res.json({
        tables: parsed.tables,
        blocks: parsed.blocks,
        stepTitle: parsed.stepTitle,
        mode,
        parserEngine: `n8n · [Modélisation design] (${mode})`,
        userMessagePreview: userMessage,
        record,
      });
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      const msg = isAbort
        ? 'Délai dépassé lors de la réponse du workflow n8n (55 s).'
        : err instanceof Error
        ? err.message
        : 'Impossible de joindre le workflow n8n [Modélisation design].';
      res.status(502).json({ error: msg });
    }
  });

  app.get('/api/shares', (req: Request, res: Response) => {
    const ownerEmail =
      typeof req.query.ownerEmail === 'string' ? req.query.ownerEmail.toLowerCase() : null;
    const list = Array.from(shareRooms.values()).filter((r) =>
      ownerEmail ? r.ownerEmail.toLowerCase() === ownerEmail : true
    );
    res.json({ shares: list });
  });

  app.post('/api/shares', (req: Request, res: Response) => {
    const body = req.body as Partial<SharedRoomRecord>;
    if (!body || !body.title || !body.shareType) {
      res.status(400).json({ error: 'Invalid share payload' });
      return;
    }

    const now = Date.now();
    const token =
      body.token && typeof body.token === 'string'
        ? body.token
        : `shr_${now.toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

    const existing = shareRooms.get(token);
    const room: SharedRoomRecord = {
      token,
      active: body.active ?? existing?.active ?? true,
      allowEdit: body.allowEdit ?? existing?.allowEdit ?? true,
      shareType: body.shareType,
      title: body.title,
      subtitle: body.subtitle ?? existing?.subtitle,
      workflowThemeId: body.workflowThemeId ?? existing?.workflowThemeId,
      ownerName: body.ownerName || existing?.ownerName || 'Propriétaire',
      ownerEmail: body.ownerEmail || existing?.ownerEmail || 'ohada.finance@gmail.com',
      ownerSignature: body.ownerSignature || existing?.ownerSignature || 'OHA',
      clientName: body.clientName || existing?.clientName || 'Banque Atlantique UMOA',
      nodeId: body.nodeId ?? existing?.nodeId,
      node: body.node ?? existing?.node,
      includeMissionWorkflow:
        body.includeMissionWorkflow ?? existing?.includeMissionWorkflow,
      missionRootNodeId: body.missionRootNodeId ?? existing?.missionRootNodeId,
      missionTree: body.missionTree ?? existing?.missionTree,
      allowedPhases: body.allowedPhases ?? existing?.allowedPhases,
      phasesValidatedAt: body.phasesValidatedAt ?? existing?.phasesValidatedAt,
      wordBodies: {
        ...(existing?.wordBodies || {}),
        ...(body.wordBodies || {}),
      },
      tablesByNodeId: {
        ...(existing?.tablesByNodeId || {}),
        ...(body.tablesByNodeId || {}),
      },
      stepDocumentsByNodeId: {
        ...(existing?.stepDocumentsByNodeId || {}),
        ...(body.stepDocumentsByNodeId || {}),
      },
      recoUpdatesByNodeId: {
        ...(existing?.recoUpdatesByNodeId || {}),
        ...(body.recoUpdatesByNodeId || {}),
      },
      recoRowsSnapshot: body.recoRowsSnapshot ?? existing?.recoRowsSnapshot,
      createdAt: existing?.createdAt ?? now,
      updatedAt: Math.max(now, (existing?.updatedAt ?? 0) + 1),
      lastModifiedBy: body.lastModifiedBy ?? existing?.lastModifiedBy,
      changeLog: existing?.changeLog ?? [],
    };

    shareRooms.set(token, room);
    saveSharesToDisk(shareRooms);
    res.status(201).json({ share: room });
  });

  app.get('/api/shares/:token', (req: Request, res: Response) => {
    const token = String(req.params.token || '');
    const room = shareRooms.get(token);
    if (!room) {
      res.status(404).json({ error: 'Lien de partage introuvable' });
      return;
    }
    res.json({ share: room });
  });

  app.patch('/api/shares/:token', (req: Request, res: Response) => {
    const token = String(req.params.token || '');
    const room = shareRooms.get(token);
    if (!room) {
      res.status(404).json({ error: 'Lien de partage introuvable' });
      return;
    }

    const patch = req.body as Partial<SharedRoomRecord> & {
      changeSummary?: string;
      actor?: string;
      isOwnerUpdate?: boolean;
    };

    if (!patch.isOwnerUpdate && (!room.active || !room.allowEdit)) {
      res.status(403).json({
        error: !room.active
          ? 'Ce lien de partage a été désactivé par le propriétaire.'
          : 'Ce lien est en mode lecture seule.',
      });
      return;
    }

    const now = Date.now();
    if (patch.isOwnerUpdate) {
      if (typeof patch.active === 'boolean') room.active = patch.active;
      if (typeof patch.allowEdit === 'boolean') room.allowEdit = patch.allowEdit;
      if (typeof patch.workflowThemeId === 'string') {
        room.workflowThemeId = patch.workflowThemeId;
      }
      if (typeof patch.includeMissionWorkflow === 'boolean') {
        room.includeMissionWorkflow = patch.includeMissionWorkflow;
      }
      if (typeof patch.missionRootNodeId === 'string') {
        room.missionRootNodeId = patch.missionRootNodeId;
      }
      if (patch.allowedPhases) room.allowedPhases = patch.allowedPhases;
      if (typeof patch.phasesValidatedAt === 'number') {
        room.phasesValidatedAt = patch.phasesValidatedAt;
      }
    }
    if (patch.tablesByNodeId) {
      room.tablesByNodeId = {
        ...room.tablesByNodeId,
        ...patch.tablesByNodeId,
      };
    }
    if (patch.stepDocumentsByNodeId) {
      room.stepDocumentsByNodeId = {
        ...(room.stepDocumentsByNodeId || {}),
        ...patch.stepDocumentsByNodeId,
      };
    }
    if (patch.wordBodies) {
      room.wordBodies = {
        ...(room.wordBodies || {}),
        ...patch.wordBodies,
      };
    }
    if (patch.recoUpdatesByNodeId) {
      room.recoUpdatesByNodeId = {
        ...room.recoUpdatesByNodeId,
        ...patch.recoUpdatesByNodeId,
      };
    }
    if (patch.recoRowsSnapshot) {
      room.recoRowsSnapshot = patch.recoRowsSnapshot;
    }
    if (patch.node) {
      room.node = patch.node;
    }
    if (patch.missionTree !== undefined) {
      if (patch.missionTree === null) {
        delete room.missionTree;
      } else {
        room.missionTree = patch.missionTree;
      }
    }

    room.updatedAt = Math.max(now, room.updatedAt + 1);
    if (patch.actor) {
      room.lastModifiedBy = patch.actor;
    }
    if (patch.changeSummary) {
      room.changeLog = [
        {
          id: `chg_${now}_${Math.random().toString(36).slice(2, 6)}`,
          timestamp: new Date(now).toISOString(),
          actor: patch.actor || 'Collaborateur invité',
          summary: patch.changeSummary,
        },
        ...room.changeLog,
      ].slice(0, 50);
    }

    shareRooms.set(token, room);
    saveSharesToDisk(shareRooms);
    res.json({ share: room });
  });

  app.delete('/api/shares/:token', (req: Request, res: Response) => {
    const token = String(req.params.token || '');
    shareRooms.delete(token);
    saveSharesToDisk(shareRooms);
    res.json({ ok: true });
  });

  app.post('/api/suivi-recos/n8n-relance', async (req: Request, res: Response) => {
    const body = req.body as {
      mode?: 'manual' | 'auto';
      dryRun?: boolean;
      groupByRecipient?: boolean;
      senderEmail?: string;
      senderName?: string;
      referenceDate?: string;
      customSubject?: string;
      customIntro?: string;
      customClosing?: string;
      items?: unknown[];
    };

    if (!Array.isArray(body?.items) || body.items.length === 0) {
      res.status(400).json({
        error: 'Aucune recommandation échue sélectionnée pour la relance.',
      });
      return;
    }

    const webhookUrl =
      (process.env.N8N_RECOS_RELANCE_WEBHOOK_URL || '').trim() ||
      'https://hkj0631c.rpcl.app/webhook/suivi-recos-relance';

    const payload = {
      mode: body.mode === 'auto' ? 'auto' : 'manual',
      dryRun: Boolean(body.dryRun),
      groupByRecipient: body.groupByRecipient !== false,
      senderEmail: body.senderEmail || 'ohada.finance@gmail.com',
      senderName: body.senderName || 'Audit Interne · E-audit Pro',
      referenceDate: body.referenceDate || new Date().toLocaleDateString('fr-FR'),
      customSubject: body.customSubject || '',
      customIntro: body.customIntro || '',
      customClosing: body.customClosing || '',
      items: body.items,
    };

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 30000);
      let webhookRes: globalThis.Response;
      try {
        webhookRes = await fetch(webhookUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timer);
      }

      const rawText = await webhookRes.text();
      if (!webhookRes.ok) {
        res.status(502).json({
          error: `Le webhook n8n (${webhookUrl}) a répondu HTTP ${webhookRes.status}. Vérifiez que le workflow "Doc suivi recos relance n8n/workflow_n8n_suivi_recos_relance.json" est importé et activé dans n8n. Détail : ${rawText.slice(0, 240) || webhookRes.statusText}`,
        });
        return;
      }

      let parsed: unknown = rawText;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        // garde la réponse texte si le nœud Respond to Webhook renvoie du texte brut
      }

      res.json({
        ok: true,
        webhookUrl,
        dryRun: payload.dryRun,
        response: parsed,
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Impossible de joindre le webhook n8n de relance.';
      res.status(502).json({
        error: `Erreur connexion webhook n8n (${webhookUrl}) : ${msg}`,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`E-audit Collaborative Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
