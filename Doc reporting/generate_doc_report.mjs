#!/usr/bin/env node
/**
 * generate_doc_report.mjs
 * Orchestrateur multi-dashboards :
 *   JSON Dashboard (statistiques descriptives)
 *   + JSON Rapport retourné par l'Agent Analyst n8n (filtré via variable [Composant])
 *   + Registre svg_registry.json (code_svg -> Doc reporting/svg/<dashboard_id>/)
 *   -> SVG modifiables par composant -> Rapport Word (.docx) haute définition (220 DPI)
 *
 * Dépendances : npm install docx sharp
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType
} from "docx";

import { SVG_THEMES, escXml, truncate } from "./renderers/svg_utils.mjs";
import { SUIVI_RECOS_RENDERERS } from "./renderers/suivi_recos.mjs";
import { PLAN_AUDIT_RENDERERS } from "./renderers/plan_audit.mjs";
import { MISSION_AUDIT_RENDERERS } from "./renderers/mission_audit.mjs";
import { EXECUTION_PLAN_RENDERERS } from "./renderers/execution_plan.mjs";
import { RECOS_SYNTHESE_RENDERERS } from "./renderers/recos_synthese.mjs";

// ============================================================================
// 1. ARGUMENTS CLI & CONFIGURATION MULTI-DASHBOARDS
// ============================================================================

const DASHBOARD_DEFAULT_FILES = {
  "suivi-recos": "Doc reporting/dashboards/dashboard_suivi_recos_statistiques_descriptives.json",
  "plan-audit": "Doc reporting/dashboards/dashboard_plan_audit_statistiques_descriptives.json",
  "mission-audit": "Doc reporting/dashboards/dashboard_mission_audit_statistiques_descriptives.json",
  "execution-plan": "Doc reporting/dashboards/dashboard_execution_plan_statistiques_descriptives.json",
  "recos-synthese": "Doc reporting/dashboards/dashboard_recos_synthese_statistiques_descriptives.json"
};

const TRIGRAMMES_DASHBOARD = {
  "suivi-recos": "REC",
  "suivi-recos-analytics": "REC",
  "plan-audit": "PLN",
  "dashboard-plan-audit": "PLN",
  "mission-audit": "MSN",
  "espace-mission": "MSN",
  "execution-plan": "EXE",
  "recos-synthese": "RCD",
  "cartographie-risques": "CRT",
  "surveillance-permanente": "SUR"
};

export const RENDERERS_PAR_DASHBOARD = {
  "suivi-recos": SUIVI_RECOS_RENDERERS,
  "plan-audit": PLAN_AUDIT_RENDERERS,
  "mission-audit": MISSION_AUDIT_RENDERERS,
  "execution-plan": EXECUTION_PLAN_RENDERERS,
  "recos-synthese": RECOS_SYNTHESE_RENDERERS
};

function parseArgs(argv) {
  const args = {
    dashboardId: null,
    dashboard: null,
    report: "Doc reporting/EXEMPLE_FINAL_RAPPORT_DYNAMIQUE.json",
    svgRootDir: "Doc reporting/svg",
    registryPath: "Doc reporting/svg/svg_registry.json",
    out: null,
    composants: null,
    theme: "light",
    onlySvg: false,
    useEditedSvg: false,
    alsoDoc: false
  };
  for (const arg of argv.slice(2)) {
    if (arg === "--only-svg") args.onlySvg = true;
    else if (arg === "--use-edited-svg") args.useEditedSvg = true;
    else if (arg === "--also-doc") args.alsoDoc = true;
    else if (arg.startsWith("--dashboard-id=")) args.dashboardId = arg.split("=").slice(1).join("=");
    else if (arg.startsWith("--dashboard=")) args.dashboard = arg.split("=").slice(1).join("=");
    else if (arg.startsWith("--report=")) args.report = arg.split("=").slice(1).join("=");
    else if (arg.startsWith("--svg-root=")) args.svgRootDir = arg.split("=").slice(1).join("=");
    else if (arg.startsWith("--registry=")) args.registryPath = arg.split("=").slice(1).join("=");
    else if (arg.startsWith("--out=")) args.out = arg.split("=").slice(1).join("=");
    else if (arg.startsWith("--composants=")) args.composants = arg.split("=").slice(1).join("=");
    else if (arg.startsWith("--theme=")) args.theme = arg.split("=").slice(1).join("=");
  }
  return args;
}

function normalizeSlug(raw) {
  const val = String(raw || "").trim().toLowerCase();
  if (!val) return "suivi-recos";
  if (DASHBOARD_DEFAULT_FILES[val]) return val;
  if (val.includes("suivi-recos")) return "suivi-recos";
  if (val.includes("recos-synthese") || val.includes("recos_synthese")) return "recos-synthese";
  if (val.includes("execution")) return "execution-plan";
  if (val.includes("plan")) return "plan-audit";
  if (val.includes("mission")) return "mission-audit";
  return val;
}

function inferDashboardSlug(dashboard, report, cliId) {
  if (cliId) return normalizeSlug(cliId);
  const raw = report?.metadata?.dashboard_id || dashboard?.dashboard_id || "suivi-recos";
  return normalizeSlug(raw);
}

function getComponentCode(dashboardSlug, comp) {
  if (comp.code_svg) return comp.code_svg;
  const prefix = TRIGRAMMES_DASHBOARD[dashboardSlug] || dashboardSlug.slice(0, 3).toUpperCase();
  return `${prefix}-${String(comp.numero).padStart(2, "0")}`;
}

function renderFallbackCardSvg(comp, t, code) {
  const titre = comp.description_statistique_descriptive?.titre || comp.id;
  const nature = comp.nature_statistique_descriptive || "STATISTIQUE DESCRIPTIVE";
  const constats = (comp.description_statistique_descriptive?.constats_cles_initiaux || []).slice(0, 4);
  const lines = constats
    .map((c, i) => `<text x="28" y="${120 + i * 28}" font-size="12" fill="${t.text}">• ${escXml(truncate(c, 92))}</text>`)
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 250" font-family="Arial,Helvetica,sans-serif" data-code="${escXml(code)}" data-id="${escXml(comp.id)}">
  <rect width="860" height="250" rx="12" fill="${t.cardBg}" stroke="${t.border}" stroke-width="1.4"/>
  <text x="28" y="38" font-size="16" font-weight="700" fill="${t.title}">[${escXml(code)}] ${escXml(titre)}</text>
  <text x="28" y="60" font-size="11.5" font-weight="700" fill="${t.blue}">${escXml(nature)}</text>
  <line x1="28" y1="78" x2="832" y2="78" stroke="${t.border}"/>
  ${lines || `<text x="28" y="120" font-size="12" fill="${t.muted}">Composant enregistré — renderer générique pour ${escXml(code)}.</text>`}
</svg>`;
}

// ============================================================================
// 2. REGISTRE SVG CENTRAL & RÉSOLUTION PAR VARIABLE [Composant] / JSON N8N
// ============================================================================

function loadOrInitRegistry(registryPath) {
  if (fs.existsSync(registryPath)) {
    return JSON.parse(fs.readFileSync(registryPath, "utf-8"));
  }
  return { schema_version: "1.0.0", updated_at: new Date().toISOString(), composants: {} };
}

function resolveSelectedComponents(rawFilter, dashboard, dashboardSlug, report) {
  const allEntries = (dashboard.composants || []).map((c) => ({
    comp: c,
    code: getComponentCode(dashboardSlug, c)
  }));
  if (!rawFilter || rawFilter.trim().toUpperCase() === "TOUS") {
    if (Array.isArray(report?.metadata?.composants_retenus_codes) && report.metadata.composants_retenus_codes.length) {
      const set = new Set(report.metadata.composants_retenus_codes.map((x) => String(x).toUpperCase()));
      return allEntries.filter((e) => set.has(e.code.toUpperCase()));
    }
    if (Array.isArray(report?.metadata?.composants_retenus_numeros) && report.metadata.composants_retenus_numeros.length) {
      const set = new Set(report.metadata.composants_retenus_numeros.map(Number));
      return allEntries.filter((e) => set.has(Number(e.comp.numero)));
    }
    return allEntries;
  }
  const tokens = rawFilter
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return allEntries.filter(({ comp, code }) =>
    tokens.includes(code.toLowerCase()) ||
    tokens.includes(String(comp.numero)) ||
    tokens.includes(String(comp.id || "").toLowerCase()) ||
    tokens.includes(String(comp.nature_statistique_descriptive || "").toLowerCase())
  );
}

export function generateAndIndexSvgs(dashboard, dashboardSlug, selectedEntries, { svgRootDir, registryPath, theme, useEditedSvg }) {
  const dashSvgDir = path.join(svgRootDir, dashboardSlug);
  fs.mkdirSync(dashSvgDir, { recursive: true });
  const t = SVG_THEMES[theme] || SVG_THEMES.light;
  const registry = loadOrInitRegistry(registryPath);
  if (!registry.composants) registry.composants = {};
  const dashRenderers = RENDERERS_PAR_DASHBOARD[dashboardSlug] || {};
  const svgByCode = new Map();
  const codeByNumero = new Map();
  const codeById = new Map();

  for (const { comp, code } of selectedEntries) {
    const fileName = `${code}_${comp.id}.svg`;
    const filePath = path.join(dashSvgDir, fileName);
    const renderer = dashRenderers[code] || renderFallbackCardSvg;

    let svgText;
    if (useEditedSvg && fs.existsSync(filePath)) {
      svgText = fs.readFileSync(filePath, "utf-8");
      console.log(`↺ SVG modifié réutilisé : ${filePath}`);
    } else {
      svgText = renderer(comp, t, code);
      fs.writeFileSync(filePath, svgText, "utf-8");
      console.log(`✔ SVG généré [${code}] : ${filePath}`);
    }

    const vb = svgText.match(/viewBox="0\s+0\s+(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)"/i);
    const info = {
      code,
      numero: comp.numero,
      id: comp.id,
      titre: comp.description_statistique_descriptive?.titre || comp.id,
      filePath,
      svgText,
      vbW: vb ? Number(vb[1]) : 860,
      vbH: vb ? Number(vb[2]) : 320
    };

    svgByCode.set(code, info);
    codeByNumero.set(comp.numero, code);
    codeById.set(comp.id, code);

    registry.composants[code] = {
      code_svg: code,
      dashboard_id: dashboardSlug,
      numero: comp.numero,
      composant_id: comp.id,
      titre: info.titre,
      nature_statistique_descriptive: comp.nature_statistique_descriptive,
      svg_path: filePath.replace(/\\/g, "/"),
      viewBox: [info.vbW, info.vbH]
    };
  }

  registry.updated_at = new Date().toISOString();
  fs.mkdirSync(path.dirname(registryPath), { recursive: true });
  fs.writeFileSync(registryPath, JSON.stringify(registry, null, 2), "utf-8");
  return { svgByCode, codeByNumero, codeById };
}

/** Résout les codes SVG à afficher dans un chapitre depuis le JSON retourné par l'Agent Analyst n8n */
function resolveChapterCodesFromN8n(chapitre, { svgByCode, codeByNumero, codeById }) {
  const ordered = [];
  const pushIfValid = (code) => {
    if (code && svgByCode.has(code) && !ordered.includes(code)) ordered.push(code);
  };

  for (const v of chapitre.visuels_dashboard || []) {
    if (v.code_svg) pushIfValid(v.code_svg);
    for (const c of v.codes_svg || []) pushIfValid(c);
    for (const id of v.composants_ids || []) pushIfValid(codeById.get(id));
    for (const n of v.composants_numeros || []) pushIfValid(codeByNumero.get(n));
  }
  for (const c of chapitre.composants_lies || []) {
    if (c.code_svg) pushIfValid(c.code_svg);
    if (c.id) pushIfValid(codeById.get(c.id));
    if (c.numero !== undefined) pushIfValid(codeByNumero.get(c.numero));
  }
  return ordered;
}

// ============================================================================
// 3. GÉNÉRATION DU RAPPORT WORD (.DOCX)
// ============================================================================

function buildDynamicDocxTable(rows) {
  if (!Array.isArray(rows) || rows.length === 0) return null;
  const keys = Object.keys(rows[0]);
  const border = { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" };
  const borders = { top: border, bottom: border, left: border, right: border };

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        tableHeader: true,
        children: keys.map(
          (k) =>
            new TableCell({
              shading: { type: ShadingType.CLEAR, fill: "0F172A" },
              borders,
              margins: { top: 80, bottom: 80, left: 100, right: 100 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: k.replace(/_/g, " ").toUpperCase(),
                      bold: true,
                      size: 16,
                      color: "FFFFFF"
                    })
                  ]
                })
              ]
            })
        )
      }),
      ...rows.map(
        (row, idx) =>
          new TableRow({
            children: keys.map((k) => {
              const raw = row[k];
              const val = Array.isArray(raw) ? raw.join(", ") : raw ?? "—";
              return new TableCell({
                shading: { type: ShadingType.CLEAR, fill: idx % 2 === 1 ? "F8FAFC" : "FFFFFF" },
                borders,
                margins: { top: 70, bottom: 70, left: 100, right: 100 },
                children: [
                  new Paragraph({
                    children: [new TextRun({ text: String(val), size: 17, color: "1E293B" })]
                  })
                ]
              });
            })
          })
      )
    ]
  });
}

function bullets(items, color = "1E293B", prefix = "• ") {
  return (items || []).map(
    (item) =>
      new Paragraph({
        spacing: { after: 80 },
        indent: { left: 260 },
        children: [
          new TextRun({ text: prefix, bold: true, size: 20, color }),
          new TextRun({ text: String(item), size: 20, color: "1E293B" })
        ]
      })
  );
}

export async function buildDocxReport(report, resolution, outPath) {
  const meta = report.metadata || {};
  const synth = report.synthese_executive || {};
  const activeCodes = [...resolution.svgByCode.keys()];
  const verdictText = String(synth.verdict_global || "N/A");
  const verdictCol =
    verdictText.includes("CRITIQUE") || verdictText.includes("DÉFICIT") || verdictText.includes("RETARD")
      ? "DC2626"
      : verdictText.includes("VIGILANCE")
        ? "B45309"
        : "15803D";

  const children = [
    new Paragraph({
      spacing: { before: 800, after: 120 },
      children: [
        new TextRun({
          text: "DIRECTION DE L'AUDIT INTERNE · RAPPORT AUTOMATISÉ N8N",
          bold: true,
          size: 20,
          color: "0284C7"
        })
      ]
    }),
    new Paragraph({
      spacing: { after: 200 },
      children: [new TextRun({ text: meta.titre || "Rapport d'Audit", bold: true, size: 40, color: "0F172A" })]
    }),
    new Paragraph({
      spacing: { after: 300 },
      children: [new TextRun({ text: meta.sous_titre || "", size: 22, color: "475569" })]
    }),
    new Paragraph({
      spacing: { after: 160 },
      children: [
        new TextRun({ text: "DASHBOARD : ", bold: true, size: 20, color: "0F172A" }),
        new TextRun({ text: meta.dashboard_id || "non précisé", size: 20, color: "0284C7", bold: true })
      ]
    }),
    new Paragraph({
      spacing: { after: 160 },
      children: [
        new TextRun({ text: "VERDICT GLOBAL : ", bold: true, size: 22, color: "0F172A" }),
        new TextRun({ text: verdictText, bold: true, size: 22, color: verdictCol })
      ]
    }),
    new Paragraph({
      spacing: { after: 160 },
      children: [
        new TextRun({
          text: `Composants SVG intégrés (${activeCodes.length}) : ${activeCodes.join(", ")}`,
          size: 19,
          color: "475569"
        })
      ]
    }),
    meta.logique_structuration
      ? new Paragraph({
          spacing: { after: 200 },
          children: [new TextRun({ text: meta.logique_structuration, italics: true, size: 18, color: "64748B" })]
        })
      : new Paragraph({ text: "" }),
    new Paragraph({ children: [new PageBreak()] }),
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 140 },
      children: [new TextRun({ text: "Synthèse Exécutive", bold: true, size: 28, color: "0F172A" })]
    }),
    ...bullets(synth.points_cles, "0284C7", "▸ ")
  ];

  for (const ch of report.chapitres || []) {
    const codesInCh = resolveChapterCodesFromN8n(ch, resolution);
    if (codesInCh.length === 0) continue;

    children.push(
      new Paragraph({ children: [new PageBreak()] }),
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { after: 80 },
        children: [
          new TextRun({
            text: `Chapitre ${ch.numero_chapitre} — ${ch.titre_chapitre}`,
            bold: true,
            size: 26,
            color: "0F172A"
          })
        ]
      }),
      new Paragraph({
        spacing: { after: 140 },
        children: [
          new TextRun({
            text: `Composants : [${codesInCh.join(", ")}] · ${ch.axe_thematique || ""}`,
            italics: true,
            size: 19,
            color: "475569"
          })
        ]
      }),
      new Paragraph({
        spacing: { after: 160 },
        children: [new TextRun({ text: ch.justification_regroupement_par_metriques || "", size: 19, color: "334155" })]
      })
    );

    for (const code of codesInCh) {
      const svgInfo = resolution.svgByCode.get(code);
      const pngBuf = await sharp(Buffer.from(svgInfo.svgText), { density: 220 })
        .resize({ width: 1700 })
        .png()
        .toBuffer();
      const targetW = 620;
      const targetH = Math.round((svgInfo.vbH / svgInfo.vbW) * targetW);
      children.push(
        new Paragraph({
          spacing: { before: 120, after: 60 },
          children: [new TextRun({ text: `[${code}] ${svgInfo.titre}`, bold: true, size: 19, color: "0F172A" })]
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 160 },
          children: [new ImageRun({ type: "png", data: pngBuf, transformation: { width: targetW, height: targetH } })]
        })
      );
    }

    for (const [k, rows] of Object.entries(ch.tableaux_et_metriques_consolides || {})) {
      const tbl = buildDynamicDocxTable(rows);
      if (tbl) {
        children.push(
          new Paragraph({
            spacing: { before: 120, after: 60 },
            children: [new TextRun({ text: k.replace(/_/g, " ").toUpperCase(), bold: true, size: 18, color: "475569" })]
          }),
          tbl
        );
      }
    }

    const com = ch.commentaire_analytique_croise || {};
    if (com.signaux_positifs?.length) {
      children.push(
        new Paragraph({
          spacing: { before: 140, after: 50 },
          children: [new TextRun({ text: "Signaux positifs", bold: true, size: 20, color: "15803D" })]
        }),
        ...bullets(com.signaux_positifs, "15803D", "✔ ")
      );
    }
    if (com.points_vigilance?.length) {
      children.push(
        new Paragraph({
          spacing: { before: 120, after: 50 },
          children: [new TextRun({ text: "Points de vigilance", bold: true, size: 20, color: "B45309" })]
        }),
        ...bullets(com.points_vigilance, "B45309", "▲ ")
      );
    }
    if (com.alertes_critiques?.length) {
      children.push(
        new Paragraph({
          spacing: { before: 120, after: 50 },
          children: [new TextRun({ text: "Alertes critiques", bold: true, size: 20, color: "DC2626" })]
        }),
        ...bullets(com.alertes_critiques, "DC2626", "⚠ ")
      );
    }
    if (ch.decisions_et_actions_chapitre?.length) {
      children.push(
        new Paragraph({
          spacing: { before: 120, after: 50 },
          children: [new TextRun({ text: "Décisions & Actions", bold: true, size: 20, color: "0F172A" })]
        }),
        ...bullets(ch.decisions_et_actions_chapitre, "0284C7", "→ ")
      );
    }
  }

  const actionTbl = buildDynamicDocxTable(report.plan_actions_consolide);
  if (actionTbl) {
    children.push(
      new Paragraph({ children: [new PageBreak()] }),
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { after: 140 },
        children: [new TextRun({ text: "Plan d'Actions Consolidé", bold: true, size: 26, color: "0F172A" })]
      }),
      actionTbl
    );
  }

  const doc = new Document({
    sections: [
      {
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [new TextRun({ text: meta.titre || "Rapport E-audit", size: 16, color: "64748B" })]
              })
            ]
          })
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({ text: "Page ", size: 16, color: "64748B" }),
                  new TextRun({ children: [PageNumber.CURRENT], size: 16, color: "64748B" }),
                  new TextRun({ text: " / ", size: 16, color: "64748B" }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16, color: "64748B" })
                ]
              })
            ]
          })
        },
        children
      }
    ]
  });

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, await Packer.toBuffer(doc));
  console.log(`\n✅ Rapport Word (.docx) généré : ${outPath}`);
}

function buildHtmlTable(rows) {
  if (!Array.isArray(rows) || rows.length === 0) return "";
  const keys = Object.keys(rows[0]);
  const ths = keys
    .map(
      (k) =>
        `<th bgcolor="#0F172A" style="background:#0F172A;color:#FFFFFF;font-size:8.5pt;font-weight:700;text-align:left;padding:5pt 7pt;border:1pt solid #334155;">${escXml(k.replace(/_/g, " ").toUpperCase())}</th>`
    )
    .join("");
  const trs = rows
    .map((r, idx) => {
      const bg = idx % 2 === 1 ? "#F8FAFC" : "#FFFFFF";
      const tds = keys
        .map((k) => {
          const raw = r[k];
          const val = Array.isArray(raw) ? raw.join(", ") : raw ?? "—";
          return `<td bgcolor="${bg}" style="background:${bg};color:#1E293B;font-size:8.5pt;padding:4.5pt 7pt;border:1pt solid #CBD5E1;">${escXml(val)}</td>`;
        })
        .join("");
      return `<tr>${tds}</tr>`;
    })
    .join("");
  return `<table cellpadding="0" cellspacing="0" border="1" width="100%" style="width:100%;border-collapse:collapse;margin:6pt 0 10pt 0;border-color:#CBD5E1;"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`;
}

export async function buildDocHtmlReport(report, resolution, outDocPath) {
  const meta = report.metadata || {};
  const synth = report.synthese_executive || {};
  const activeCodes = [...resolution.svgByCode.keys()];
  const chHtml = [];

  for (const ch of report.chapitres || []) {
    const codesInCh = resolveChapterCodesFromN8n(ch, resolution);
    if (codesInCh.length === 0) continue;

    const imgsHtml = [];
    for (const code of codesInCh) {
      const svgInfo = resolution.svgByCode.get(code);
      const pngBuf = await sharp(Buffer.from(svgInfo.svgText), { density: 180 }).resize({ width: 1320 }).png().toBuffer();
      const b64 = pngBuf.toString("base64");
      imgsHtml.push(
        `<p style="font-size:9.5pt;font-weight:700;color:#0F172A;margin:8pt 0 4pt 0;">[${escXml(code)}] ${escXml(svgInfo.titre)}</p>` +
          `<p style="text-align:center;margin:0 0 10pt 0;"><img src="data:image/png;base64,${b64}" width="620" style="width:620px;max-width:100%;height:auto;border:1pt solid #E2E8F0;" alt="${escXml(code)}"/></p>`
      );
    }

    const tablesHtml = Object.entries(ch.tableaux_et_metriques_consolides || {})
      .map(([k, rows]) =>
        rows?.length
          ? `<p style="font-size:8.5pt;font-weight:700;color:#475569;margin:8pt 0 3pt 0;">${escXml(k.replace(/_/g, " ").toUpperCase())}</p>${buildHtmlTable(rows)}`
          : ""
      )
      .join("");

    const com = ch.commentaire_analytique_croise || {};
    const sectionList = (label, color, items) =>
      items?.length
        ? `<p style="font-size:9.5pt;font-weight:700;color:${color};margin:7pt 0 3pt 0;">${escXml(label)}</p>` +
          items.map((x) => `<p style="font-size:9pt;color:#1E293B;margin:0 0 3pt 12pt;">• ${escXml(x)}</p>`).join("")
        : "";

    chHtml.push(`
      <h2 style="font-size:13pt;color:#0F172A;border-bottom:1.5pt solid #0284C7;padding-bottom:3pt;margin:16pt 0 6pt 0;page-break-before:always;">Chapitre ${escXml(ch.numero_chapitre)} — ${escXml(ch.titre_chapitre)}</h2>
      <p style="font-size:9pt;font-style:italic;color:#475569;margin:0 0 6pt 0;">Composants : [${escXml(codesInCh.join(", "))}] · ${escXml(ch.axe_thematique || "")}</p>
      <p style="font-size:9.5pt;color:#334155;margin:0 0 8pt 0;">${escXml(ch.justification_regroupement_par_metriques || "")}</p>
      ${imgsHtml.join("")}
      ${tablesHtml}
      ${sectionList("Signaux positifs", "#15803D", com.signaux_positifs)}
      ${sectionList("Points de vigilance", "#B45309", com.points_vigilance)}
      ${sectionList("Alertes critiques", "#DC2626", com.alertes_critiques)}
      ${sectionList("Décisions & Actions", "#0284C7", ch.decisions_et_actions_chapitre)}
    `);
  }

  const planHtml = report.plan_actions_consolide?.length
    ? `<h2 style="font-size:13pt;color:#0F172A;border-bottom:1.5pt solid #0F172A;padding-bottom:3pt;margin:16pt 0 8pt 0;page-break-before:always;">Plan d'Actions Consolidé</h2>${buildHtmlTable(report.plan_actions_consolide)}`
    : "";

  const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8" /><title>${escXml(meta.titre || "Rapport E-audit")}</title>
<style>@page{size:21cm 29.7cm;margin:1.8cm;}body{font-family:Calibri,Arial,sans-serif;color:#1E293B;font-size:10pt;}</style>
</head>
<body bgcolor="#FFFFFF">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#0F172A;color:#FFFFFF;margin-bottom:12pt;">
    <tr><td bgcolor="#0F172A" style="padding:14pt 16pt;border-bottom:3pt solid #0284C7;">
      <p style="font-size:8.5pt;font-weight:700;color:#38BDF8;margin:0 0 4pt 0;">DIRECTION DE L'AUDIT INTERNE · RAPPORT AUTOMATISÉ N8N</p>
      <p style="font-size:16pt;font-weight:700;color:#FFFFFF;margin:0 0 4pt 0;">${escXml(meta.titre || "Rapport d'Audit")}</p>
      <p style="font-size:9.5pt;font-style:italic;color:#CBD5E1;margin:0;">${escXml(meta.sous_titre || "")}</p>
    </td></tr>
  </table>
  <p style="font-size:9.5pt;margin:0 0 4pt 0;"><strong>Dashboard :</strong> ${escXml(meta.dashboard_id || "")} &nbsp;|&nbsp; <strong>Verdict :</strong> <span style="color:#DC2626;font-weight:700;">${escXml(synth.verdict_global || "N/A")}</span></p>
  <p style="font-size:9pt;color:#475569;margin:0 0 10pt 0;"><strong>Composants SVG intégrés (${activeCodes.length}) :</strong> ${escXml(activeCodes.join(", "))}</p>
  <h2 style="font-size:12.5pt;color:#0F172A;border-bottom:1.5pt solid #0F172A;padding-bottom:3pt;">Synthèse Exécutive</h2>
  ${(synth.points_cles || []).map((p) => `<p style="font-size:9.5pt;margin:0 0 4pt 10pt;">▸ ${escXml(p)}</p>`).join("")}
  ${chHtml.join("")}
  ${planHtml}
</body>
</html>`;

  fs.mkdirSync(path.dirname(outDocPath), { recursive: true });
  fs.writeFileSync(outDocPath, `\uFEFF${html}`, "utf-8");
  console.log(`✅ Rapport Word (.doc) généré : ${outDocPath}`);
}

// ============================================================================
// 4. POINT D'ENTRÉE CLI
// ============================================================================

async function main() {
  const args = parseArgs(process.argv);
  const report = !args.onlySvg && fs.existsSync(args.report) ? JSON.parse(fs.readFileSync(args.report, "utf-8")) : null;

  let dashboardSlug = normalizeSlug(args.dashboardId || report?.metadata?.dashboard_id || "suivi-recos");
  const dashboardPath =
    args.dashboard ||
    DASHBOARD_DEFAULT_FILES[dashboardSlug] ||
    "Doc reporting/dashboard_suivi_recos_statistiques_descriptives.json";

  if (!fs.existsSync(dashboardPath)) {
    throw new Error(`Export dashboard JSON introuvable : ${dashboardPath}`);
  }
  const dashboard = JSON.parse(fs.readFileSync(dashboardPath, "utf-8"));
  dashboardSlug = inferDashboardSlug(dashboard, report, args.dashboardId);

  const selected = resolveSelectedComponents(args.composants, dashboard, dashboardSlug, report);
  console.log(`Dashboard : ${dashboardSlug} | Source : ${dashboardPath} | Composants : [${selected.map((e) => e.code).join(", ")}]`);

  const resolution = generateAndIndexSvgs(dashboard, dashboardSlug, selected, {
    svgRootDir: args.svgRootDir,
    registryPath: args.registryPath,
    theme: args.theme,
    useEditedSvg: args.useEditedSvg
  });

  if (args.onlySvg) {
    console.log(`🎨 Mode --only-svg terminé (${selected.length} SVG). Registre : ${args.registryPath}`);
    return;
  }
  if (!report) throw new Error(`JSON de rapport introuvable : ${args.report}`);
  const outPath = args.out || `Doc reporting/output/Rapport_${dashboardSlug}.docx`;
  await buildDocxReport(report, resolution, outPath);
  if (args.alsoDoc) {
    const outDocPath = outPath.replace(/\.docx$/i, ".doc");
    await buildDocHtmlReport(report, resolution, outDocPath);
  }
}

const isDirectCli = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isDirectCli) {
  main().catch((err) => {
    console.error("❌ Erreur :", err);
    process.exit(1);
  });
}