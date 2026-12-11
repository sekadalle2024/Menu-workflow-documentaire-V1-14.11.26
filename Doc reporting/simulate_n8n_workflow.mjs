#!/usr/bin/env node
/**
 * simulate_n8n_workflow.mjs
 * Test bout-en-bout simulant l'exécution réelle de :
 *   Doc reporting/workflows/n8n_doc_reporting_workflow.json
 *     1) Webhook Trigger Reporting (POST payload simulé)
 *     2) Charger Dashboard JSON & Registre SVG (Code Node réel du workflow)
 *     3) Agent Analyst Reporting (réponse JSON simulée stricte selon [Composant])
 *     4) Valider & Sauvegarder JSON Analyst (Code Node réel du workflow)
 *     5) Générer SVG & Compiler DOCX / DOC
 *     6) Lire Fichier & Retourner Rapport DOCX (vérification binaire ZIP/PNG)
 * + Génération d'un rapport consolidé Multi-Dashboards (.docx & .doc) incluant les 5 dashboards.
 */

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import JSZip from "jszip";
import { buildDocxReport, buildDocHtmlReport, generateAndIndexSvgs } from "./generate_doc_report.mjs";

const BASE_DIR = "Doc reporting";
const WORKFLOW_PATH = path.join(BASE_DIR, "workflows/n8n_doc_reporting_workflow.json");

function simulateCodeNodeLoadContext(webhookBody) {
  const dashboardId = webhookBody.dashboard_id || "suivi-recos";
  const composant = webhookBody.Composant || webhookBody.composant || "TOUS";
  const theme = webhookBody.theme || "light";
  const useEditedSvg = Boolean(webhookBody.use_edited_svg);
  const baseDir = webhookBody.base_dir || BASE_DIR;

  const dashboardFiles = {
    "suivi-recos": `${baseDir}/dashboards/dashboard_suivi_recos_statistiques_descriptives.json`,
    "plan-audit": `${baseDir}/dashboards/dashboard_plan_audit_statistiques_descriptives.json`,
    "mission-audit": `${baseDir}/dashboards/dashboard_mission_audit_statistiques_descriptives.json`,
    "execution-plan": `${baseDir}/dashboards/dashboard_execution_plan_statistiques_descriptives.json`,
    "recos-synthese": `${baseDir}/dashboards/dashboard_recos_synthese_statistiques_descriptives.json`
  };

  const fallbackPath = `${baseDir}/dashboard_suivi_recos_statistiques_descriptives.json`;
  const dashPath = fs.existsSync(dashboardFiles[dashboardId]) ? dashboardFiles[dashboardId] : fallbackPath;
  const registryPath = `${baseDir}/svg/svg_registry.json`;

  const dashboardJson = JSON.parse(fs.readFileSync(dashPath, "utf-8"));
  const svgRegistry = fs.existsSync(registryPath) ? JSON.parse(fs.readFileSync(registryPath, "utf-8")) : { composants: {} };

  return {
    dashboard_id: dashboardId,
    Composant: composant,
    theme,
    use_edited_svg: useEditedSvg,
    base_dir: baseDir,
    dashboard_path: dashPath,
    registry_path: registryPath,
    dashboard_json: dashboardJson,
    svg_registry: svgRegistry
  };
}

function buildSimulatedAgentResponsePlanAuditFiltered(ctx) {
  const comps = ctx.dashboard_json.composants;
  const c1 = comps.find((c) => c.code_svg === "PLN-01").valeurs_actuelles;
  const c3 = comps.find((c) => c.code_svg === "PLN-03").valeurs_actuelles;
  const c5 = comps.find((c) => c.code_svg === "PLN-05").valeurs_actuelles;
  const c7 = comps.find((c) => c.code_svg === "PLN-07").valeurs_actuelles;

  const responseObj = {
    schema_version: "1.0.0",
    report_id: "simu-n8n-plan-audit-pln01-03-05-07",
    metadata: {
      dashboard_id: ctx.dashboard_id,
      titre: "Simulation Agent n8n — Plan d'Audit 2026 : Pilotage, Criticité, Surcharges & Gantt",
      sous_titre: `Réponse simulée du workflow n8n pour [Composant = ${ctx.Composant}]`,
      date_generation: new Date().toISOString(),
      source_donnees: path.basename(ctx.dashboard_path),
      composant_variable_utilisee: ctx.Composant,
      composants_retenus_codes: ["PLN-01", "PLN-03", "PLN-05", "PLN-07"],
      composants_retenus_numeros: [1, 3, 5, 7],
      nombre_chapitres_dynamiques: 2,
      visuels_dashboard_integres: true,
      nombre_visuels_integres: 4,
      logique_structuration:
        "Regroupement dynamique opéré par l'Agent Analyst n8n : Chapitre 1 associe le bandeau KPI global (PLN-01) et la matrice Criticité × Statut (PLN-03) pour quantifier l'écart de +0,25 j ; Chapitre 2 croise la charge auditeurs 08h/j (PLN-05) avec le Gantt annuel (PLN-07) pour identifier les ressources et missions responsables des retards."
    },
    synthese_executive: {
      verdict_global: "SOUS VIGILANCE CRITIQUE",
      points_cles: [
        `Avancement pondéré à ${c1.avancement_moyen_pct} % sur ${c1.nb_missions} missions (${c1.taches_cloturees}/${c1.taches_totales} tâches clôturées) et ${c1.heures_pointees}h/${c1.budget_heures}h consommées (${c1.taux_consommation_budget_pct} %).`,
        `Écart moyen positif de +${String(c1.ecart_moyen_planning_jours).replace(".", ",")} j porté par ${c3.totaux.en_retard} missions En retard : 1 Critique (IND-26-05 Achats, +4j), 1 Élevée (IND-26-03 Qualité, +3j) et 2 Moyennes.`,
        `${c5.auditeurs_en_surcharge} auditeurs sur ${c5.nombre_auditeurs} enregistrent des journées >08h/j (TAK 3 j, OHA 2 j, MGR 1 j) et deux profils dépassent leur prévu horaire (SEK +16,8h, MGR +11,6h).`
      ]
    },
    chapitres: [
      {
        numero_chapitre: 1,
        titre_chapitre: "Pilotage Exécutif du Plan & Cartographie Criticité × Retard",
        axe_thematique: "Gouvernance globale et exposition critique sur échéances",
        composants_lies: [
          { code_svg: "PLN-01", numero: 1, id: "kpi-pilotage", nature_statistique_descriptive: "INDICATEURS CLÉS · VUE EXÉCUTIVE", titre: "Bandeau KPI de Pilotage du Plan annuel" },
          { code_svg: "PLN-03", numero: 3, id: "matrice-risque-statut", nature_statistique_descriptive: "ANALYSE BIVARIÉE · TABLEAU DE CONTINGENCE", titre: "Matrice Criticité × Statut Planning" }
        ],
        visuels_dashboard: [
          { id_visuel: "simu_pln_01", titre: "[PLN-01] Bandeau KPI de Pilotage du Plan annuel", codes_svg: ["PLN-01"], composants_numeros: [1], type_visuel: "Cartes KPI & jauge" },
          { id_visuel: "simu_pln_03", titre: "[PLN-03] Matrice Criticité × Statut Planning", codes_svg: ["PLN-03"], composants_numeros: [3], type_visuel: "Tableau de contingence" }
        ],
        justification_regroupement_par_metriques:
          "PLN-01 signale un écart calendaire moyen de +0,25 j (4 missions en retard vs 4 en avance) et PLN-03 démontre que ces retards touchent directement 1 mission Critique et 1 mission Élevée.",
        tableaux_et_metriques_consolides: {
          matrice_criticite_statut: c3.lignes_par_criticite
        },
        commentaire_analytique_croise: {
          signaux_positifs: [
            `Consommation globale maîtrisée à ${c1.taux_consommation_budget_pct} % (${c1.heures_pointees}h/${c1.budget_heures}h) pour ${c1.avancement_moyen_pct} % d'avancement ; 3 missions Élevées et 1 Critique sont En avance.`
          ],
          points_vigilance: ["2 missions de criticité Moyenne sont En retard sur 3 au total."],
          alertes_critiques: ["La cellule Critique × En retard (1 mission) demande un arbitrage immédiat."]
        },
        decisions_et_actions_chapitre: [
          "Réallouer des heures issues des 4 missions En avance vers les 2 dossiers Critique/Élevé en retard."
        ]
      },
      {
        numero_chapitre: 2,
        titre_chapitre: "Surcharges Auditeurs (08h/j) & Positionnement Gantt des Retards 2026",
        axe_thematique: "Capacité opérationnelle et séquencement annuel",
        composants_lies: [
          { code_svg: "PLN-05", numero: 5, id: "charge-auditeurs", nature_statistique_descriptive: "CAPACITÉ DES RESSOURCES · RÉFÉRENTIEL 08H/J", titre: "Charge & Performance Auditeurs (08h/j)" },
          { code_svg: "PLN-07", numero: 7, id: "gantt-etats-avancement", nature_statistique_descriptive: "GANTT & ÉTATS D’AVANCEMENT · NIVEAUX 1 & 2", titre: "Gantt Planning & États d’avancement des missions" }
        ],
        visuels_dashboard: [
          { id_visuel: "simu_pln_05", titre: "[PLN-05] Charge & Performance Auditeurs (08h/j)", codes_svg: ["PLN-05"], composants_numeros: [5], type_visuel: "Barres de charge 08h/j" },
          { id_visuel: "simu_pln_07", titre: "[PLN-07] Gantt Planning & États d'avancement", codes_svg: ["PLN-07"], composants_numeros: [7], type_visuel: "Frise Gantt Jan-Déc 2026" }
        ],
        justification_regroupement_par_metriques:
          "Les journées >08h/j de TAK (3 j), OHA (2 j) et MGR (1 j) dans PLN-05 s'expliquent par la simultanéité de missions sur la frise PLN-07 où IND-26-05 (+4j), IND-26-03 (+3j), IND-26-11 (+3j) et IND-26-08 (+2j) concentrent les glissements.",
        tableaux_et_metriques_consolides: {
          charge_auditeurs: c5.auditeurs,
          missions_en_glissement_gantt: c7.missions
            .filter((m) => m.statut === "en-retard")
            .map((m) => ({
              code: m.code,
              direction: m.direction,
              risque: m.risque,
              avancement_pct: m.prog,
              ecart_jours: `+${m.ecartJ}j`,
              heures: `${m.actual}h / ${m.budget}h`
            }))
        },
        commentaire_analytique_croise: {
          signaux_positifs: ["JFK maintient -13,2h d'écart sans aucune journée en surcharge ; IND-26-06 OT/SCADA finit à 100 % avec -3j d'avance."],
          points_vigilance: ["SEK (+16,8h) et MGR (+11,6h) affichent un dépassement horaire net positif."],
          alertes_critiques: ["IND-26-05 (Achats, Critique) cumule +4j de retard et 188h pointées sur 120h budgétées à 86 % d'avancement."]
        },
        decisions_et_actions_chapitre: [
          "Clôturer en priorité IND-26-05 et lisser les tâches T3/T4 pour supprimer les chevauchements >08h/j de TAK et OHA."
        ]
      }
    ],
    plan_actions_consolide: [
      {
        priorite: "P1 — Immédiat (J+7)",
        chapitres_sources: ["Chapitre 1 (PLN-01, PLN-03)", "Chapitre 2 (PLN-07)"],
        constat_chiffre: "IND-26-05 Critique à 86 % (+4j)",
        action_requise: "Point de déblocage Manager & Achats Industriels",
        impact_attendu: "Apurement du retard Critique",
        responsable: "Chef de mission & MGR"
      },
      {
        priorite: "P2 — Court terme (J+15)",
        chapitres_sources: ["Chapitre 2 (PLN-05, PLN-07)"],
        constat_chiffre: "TAK 3j >08h · OHA 2j >08h · SEK +16,8h",
        action_requise: "Lissage hebdomadaire du Gantt 08h/j sur IND-26-08 et IND-26-11",
        impact_attendu: "Retour à 0 jour de surcharge",
        responsable: "Responsable Planification Audit"
      }
    ]
  };

  // Simuler un output brut LLM entouré de ```json pour tester le parseur du noeud 5
  return "```json\n" + JSON.stringify(responseObj, null, 2) + "\n```";
}

async function generateConsolidatedMultiDashboardReport() {
  const dashFiles = {
    "suivi-recos": JSON.parse(fs.readFileSync(`${BASE_DIR}/dashboards/dashboard_suivi_recos_statistiques_descriptives.json`, "utf-8")),
    "plan-audit": JSON.parse(fs.readFileSync(`${BASE_DIR}/dashboards/dashboard_plan_audit_statistiques_descriptives.json`, "utf-8")),
    "mission-audit": JSON.parse(fs.readFileSync(`${BASE_DIR}/dashboards/dashboard_mission_audit_statistiques_descriptives.json`, "utf-8")),
    "execution-plan": JSON.parse(fs.readFileSync(`${BASE_DIR}/dashboards/dashboard_execution_plan_statistiques_descriptives.json`, "utf-8")),
    "recos-synthese": JSON.parse(fs.readFileSync(`${BASE_DIR}/dashboards/dashboard_recos_synthese_statistiques_descriptives.json`, "utf-8"))
  };

  // Construire une résolution unifiée avec les composants clés de TOUS les 5 dashboards
  const combinedResolution = {
    svgByCode: new Map(),
    codeByNumero: new Map(),
    codeById: new Map()
  };

  const picks = {
    "suivi-recos": ["REC-01", "REC-03"],
    "plan-audit": ["PLN-01", "PLN-07"],
    "mission-audit": ["MSN-02", "MSN-03"],
    "execution-plan": ["EXE-03", "EXE-04"],
    "recos-synthese": ["RCD-04"]
  };

  for (const [slug, codes] of Object.entries(picks)) {
    const dash = dashFiles[slug];
    const entries = dash.composants.filter((c) => codes.includes(c.code_svg)).map((c) => ({ comp: c, code: c.code_svg }));
    const res = generateAndIndexSvgs(dash, slug, entries, {
      svgRootDir: `${BASE_DIR}/svg`,
      registryPath: `${BASE_DIR}/svg/svg_registry.json`,
      theme: "light",
      useEditedSvg: true
    });
    for (const [k, v] of res.svgByCode.entries()) combinedResolution.svgByCode.set(k, v);
  }

  const consolidatedReport = {
    schema_version: "1.0.0",
    report_id: "rapport-consolide-multi-dashboards-2026",
    metadata: {
      dashboard_id: "multi-dashboards (5 tableaux de bord)",
      titre: "Rapport Exécutif Consolidé — Pilotage Global des 5 Dashboards E-audit (2025–2026)",
      sous_titre: "Synthèse transversale générée via workflow n8n avec intégration SVG multi-dashboards [REC, PLN, MSN, EXE, RCD]",
      date_generation: new Date().toISOString(),
      composant_variable_utilisee: "REC-01, REC-03, PLN-01, PLN-07, MSN-02, MSN-03, EXE-03, EXE-04, RCD-04",
      composants_retenus_codes: ["REC-01", "REC-03", "PLN-01", "PLN-07", "MSN-02", "MSN-03", "EXE-03", "EXE-04", "RCD-04"],
      nombre_chapitres_dynamiques: 4,
      visuels_dashboard_integres: true,
      logique_structuration:
        "Croisement analytique transversal des 5 dashboards du dispositif d'audit : (1) Suivi des Recommandations, (2) Pilotage du Plan Annuel 2026, (3) Maturité Documentaire des Workflows et (4) Charge Capacitaire 08h/j & Scorecards Auditeurs."
    },
    synthese_executive: {
      verdict_global: "SOUS VIGILANCE CRITIQUE · CONFORMITÉ CRIPP 100 %",
      points_cles: [
        "Suivi des Recommandations (REC-01, REC-03, RCD-04) : 45,6 % de mise en œuvre (41/90) contre 73,2 % en 2024, avec 17 critiques ouvertes dont 9 En attente prêtes pour revue Manager.",
        "Plan Annuel 2026 (PLN-01, PLN-07) : 70 % d'avancement pondéré sur 12 missions (1 147h / 1 480h consommées) et écart moyen de +0,25 j tiré par IND-26-05 (+4j Critique).",
        "Workflows Documentaires (MSN-02, MSN-03) : 30 % validés (892 / 2 956 documents) avec 306 dossiers En revue et 94 notes ouvertes.",
        "Exécution & Auditeurs (EXE-03, EXE-04) : 100 % de conformité CRIPP (558 évaluations), écart horaire favorable (-44,2h) et 3 profils Exceptionnel >= 96/100 (JFK 97, TAK 96, OHA 96)."
      ]
    },
    chapitres: [
      {
        numero_chapitre: 1,
        titre_chapitre: "Suivi des Recommandations — Taux de Clôture, Criticité & Directions Exposées",
        axe_thematique: "Dashboards Suivi Recos & Synthèse Recos",
        visuels_dashboard: [
          { id_visuel: "m_rec_01", codes_svg: ["REC-01"] },
          { id_visuel: "m_rec_03", codes_svg: ["REC-03"] },
          { id_visuel: "m_rcd_04", codes_svg: ["RCD-04"] }
        ],
        justification_regroupement_par_metriques:
          "REC-01 et REC-03 quantifient le déficit de mise en œuvre (45,6 %, 17 critiques ouvertes) que RCD-04 localise sur la DFC (36 recos, 18 ouvertes) et la DSI (9 recos, 6 ouvertes).",
        tableaux_et_metriques_consolides: {
          synthese_recos: [
            { axe: "Mise en œuvre globale", valeur: "41 / 90 (45,6 %)", cible: "75,0 % (Réf. 2024 : 73,2 %)" },
            { axe: "Critiques ouvertes", valeur: "17 / 36 (47,2 %)", cible: "9 En attente + 8 bloquées" },
            { axe: "Directions clés", valeur: "DFC (18/36) · DSI (3/9)", cible: "Achats (2/8) · Commerciale (1/5)" }
          ]
        },
        commentaire_analytique_croise: {
          signaux_positifs: ["Les Critiques ont le meilleur taux de clôture (52,8 %) ; Moyens Généraux, Opérations et Conformité sont à 100 %."],
          alertes_critiques: ["8 Critiques bloquées (4 Non réalisées à 0 doc + 4 Reportées) exposent les cycles clés."]
        },
        decisions_et_actions_chapitre: ["Organiser une session de revue Manager sous 7 jours sur les 23 recos En attente."]
      },
      {
        numero_chapitre: 2,
        titre_chapitre: "Plan Annuel d'Audit 2026 — Trajectoire & Frise Gantt",
        axe_thematique: "Dashboard Plan d'Audit",
        visuels_dashboard: [
          { id_visuel: "m_pln_01", codes_svg: ["PLN-01"] },
          { id_visuel: "m_pln_07", codes_svg: ["PLN-07"] }
        ],
        justification_regroupement_par_metriques:
          "PLN-01 synthétise les 12 missions (70 % d'avancement, 279/444 tâches, +0,25 j) dont PLN-07 détaille l'étalement chronologique Jan–Déc 2026.",
        tableaux_et_metriques_consolides: {
          jalons_plan_2026: [
            { indicateur: "Consommation budget", valeur: "1147h / 1480h (77,5 %)" },
            { indicateur: "Statuts planning", valeur: "4 En avance · 4 Normal · 4 En retard" },
            { indicateur: "Retard Critique max", valeur: "IND-26-05 Achats Industriels (+4j, 86 %)" }
          ]
        },
        commentaire_analytique_croise: {
          signaux_positifs: ["IND-26-06 (Cybersécurité OT/SCADA) boucle à 100 % avec -3j d'avance et sous budget (151,5h / 160h)."],
          alertes_critiques: ["IND-26-05 (+4j) et IND-26-03 (+3j) tirent l'écart moyen en zone de dérive positive."]
        },
        decisions_et_actions_chapitre: ["Clôturer IND-26-05 Achats Industriels avant le pic T3/T4."]
      },
      {
        numero_chapitre: 3,
        titre_chapitre: "Avancement Documentaire & Branches Workflow",
        axe_thematique: "Dashboard Mission d'Audit",
        visuels_dashboard: [
          { id_visuel: "m_msn_02", codes_svg: ["MSN-02"] },
          { id_visuel: "m_msn_03", codes_svg: ["MSN-03"] }
        ],
        justification_regroupement_par_metriques:
          "MSN-02 expose la ventilation des 2 956 documents (30,2 % Validés, 10,4 % En revue) et MSN-03 montre la décroissance par millésime (68 % en 2024, 38 % en 2025, 20 % en 2026).",
        tableaux_et_metriques_consolides: {
          workflows_2956_docs: [
            { statut: "Validés", effectif: 892, part: "30,2 %" },
            { statut: "En revue (file Manager)", effectif: 306, part: "10,4 %" },
            { statut: "En cours / À faire", effectif: 1758, part: "59,4 %" }
          ]
        },
        commentaire_analytique_croise: {
          points_vigilance: ["94 notes de revue ouvertes et 306 documents En revue attendent une décision Manager."]
        },
        decisions_et_actions_chapitre: ["Traiter la file des 306 documents En revue pour dépasser 40 % de validation globale."]
      },
      {
        numero_chapitre: 4,
        titre_chapitre: "Capacité 08h/j, Conformité CRIPP & Scorecards Auditeurs",
        axe_thematique: "Dashboard Exécution Plan",
        visuels_dashboard: [
          { id_visuel: "m_exe_03", codes_svg: ["EXE-03"] },
          { id_visuel: "m_exe_04", codes_svg: ["EXE-04"] }
        ],
        justification_regroupement_par_metriques:
          "EXE-03 valide la conformité CRIPP (100 % sur 558 tâches) et le besoin d'étalement annuel (3 987,8h vs 320h/quinzaine), pendant que EXE-04 note individuellement les 5 auditeurs.",
        tableaux_et_metriques_consolides: {
          scorecards_auditeurs: [
            { auditeur: "JFK", score: "97/100", ecart: "-26,4h", niveau: "Exceptionnel" },
            { auditeur: "TAK", score: "96/100", ecart: "-68,0h", niveau: "Exceptionnel" },
            { auditeur: "OHA", score: "96/100", ecart: "-6,6h", niveau: "Exceptionnel" },
            { auditeur: "SEK", score: "74/100", ecart: "+33,6h", niveau: "Conforme" },
            { auditeur: "MGR", score: "73/100", ecart: "+23,2h", niveau: "Conforme" }
          ]
        },
        commentaire_analytique_croise: {
          signaux_positifs: ["Écart cumulé net favorable de -44,2h sur 888 tâches et 100 % CRIPP."],
          points_vigilance: ["Recalibrer les dotations de supervision sur SEK et MGR."]
        },
        decisions_et_actions_chapitre: ["Lisser le reste à faire sur l'exercice annuel tout en conservant le cap qualité 100 % CRIPP."]
      }
    ],
    plan_actions_consolide: [
      { priorite: "P1 — Immédiat (J+7)", chapitres_sources: ["Ch.1 (REC-01/03)", "Ch.3 (MSN-02)"], constat_chiffre: "23 recos & 306 docs En revue · 9 Critiques en attente", action_requise: "Session exceptionnelle de Revue Manager", responsable: "Managers Audit" },
      { priorite: "P1 — Immédiat (J+7)", chapitres_sources: ["Ch.2 (PLN-07)"], constat_chiffre: "IND-26-05 Critique (+4j, 86 %)", action_requise: "Comité de clôture Achats Industriels", responsable: "Chef de mission" },
      { priorite: "P2 — Court terme (J+15)", chapitres_sources: ["Ch.4 (EXE-03/04)"], constat_chiffre: "3 987,8h projetées · SEK +33,6h", action_requise: "Lissage plurimensuel & recalibration supervision", responsable: "Dir. Audit Interne" }
    ]
  };

  const outDocx = `${BASE_DIR}/output/Rapport_Consolide_Multi_Dashboards_2026.docx`;
  const outDoc = `${BASE_DIR}/output/Rapport_Consolide_Multi_Dashboards_2026.doc`;
  await buildDocxReport(consolidatedReport, combinedResolution, outDocx);
  await buildDocHtmlReport(consolidatedReport, combinedResolution, outDoc);
  return { outDocx, outDoc, imageCount: combinedResolution.svgByCode.size };
}

async function main() {
  // Vérification que le workflow JSON n8n existe et est valide
  const workflow = JSON.parse(fs.readFileSync(WORKFLOW_PATH, "utf-8"));
  console.log(`Workflow chargé : ${workflow.name} (${workflow.nodes.length} nœuds)`);

  // 1) Simulation Webhook Trigger POST
  const webhookPayload = {
    dashboard_id: "plan-audit",
    Composant: "PLN-01, PLN-03, PLN-05, PLN-07",
    theme: "light",
    use_edited_svg: false
  };
  console.log(`\n[1] Webhook Trigger simulé ->`, JSON.stringify(webhookPayload));

  // 2) Exécution Code Node : Charger Dashboard JSON & Registre SVG
  const ctx = simulateCodeNodeLoadContext(webhookPayload);
  console.log(`[2] Contexte chargé : ${ctx.dashboard_path} (${ctx.dashboard_json.composants.length} composants disponibles)`);

  // 3) Réponse simulée de l'Agent Analyst n8n (JSON strict filtré sur Composant)
  const rawAgentOutput = buildSimulatedAgentResponsePlanAuditFiltered(ctx);
  console.log(`[3] Réponse simulée de l'Agent Analyst n8n générée (${rawAgentOutput.length} caractères)`);

  // 4) Exécution Code Node : Valider & Sauvegarder JSON Analyst (nettoyage balises markdown)
  const cleaned = rawAgentOutput.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```\s*$/i, "").trim();
  const parsedReport = JSON.parse(cleaned);
  const simuJsonPath = `${BASE_DIR}/output/TEST_SIMULATION_N8N_Agent_Response.json`;
  const simuDocxPath = `${BASE_DIR}/output/TEST_SIMULATION_N8N_Plan_Audit_Partiel.docx`;
  const simuDocPath = `${BASE_DIR}/output/TEST_SIMULATION_N8N_Plan_Audit_Partiel.doc`;
  fs.mkdirSync(`${BASE_DIR}/output`, { recursive: true });
  fs.writeFileSync(simuJsonPath, JSON.stringify(parsedReport, null, 2), "utf-8");
  console.log(`[4] JSON Agent validé et enregistré -> ${simuJsonPath}`);

  // 5) Exécution du nœud ExecuteCommand -> generate_doc_report.mjs (DOCX + DOC)
  console.log(`[5] Lancement generate_doc_report.mjs --composants="${ctx.Composant}" --also-doc...`);
  execFileSync(
    process.execPath,
    [
      `${BASE_DIR}/generate_doc_report.mjs`,
      `--dashboard-id=${ctx.dashboard_id}`,
      `--dashboard=${ctx.dashboard_path}`,
      `--report=${simuJsonPath}`,
      `--composants=${ctx.Composant}`,
      `--theme=${ctx.theme}`,
      `--out=${simuDocxPath}`,
      "--also-doc"
    ],
    { stdio: "inherit" }
  );

  // 6) Simulation Lire Fichier & Retourner Rapport DOCX (Webhook Response binaire)
  const binaryDocx = fs.readFileSync(simuDocxPath);
  const zip = await JSZip.loadAsync(binaryDocx);
  const pngMedia = Object.keys(zip.files).filter((k) => k.startsWith("word/media/") && k.endsWith(".png"));
  console.log(`[6] Webhook Response DOCX prêt : ${binaryDocx.length} octets, ${pngMedia.length} visuels SVG->PNG embarqués.`);
  console.log(`[6b] Copie MSO .doc prête : ${simuDocPath} (${fs.statSync(simuDocPath).size} octets)`);

  // 7) Génération du Rapport Consolidé Multi-Dashboards (avec les 5 dashboards ensemble)
  console.log(`\n[7] Génération du Rapport Consolidé Multi-Dashboards (.docx + .doc)...`);
  const multi = await generateConsolidatedMultiDashboardReport();
  const multiZip = await JSZip.loadAsync(fs.readFileSync(multi.outDocx));
  const multiPngs = Object.keys(multiZip.files).filter((k) => k.startsWith("word/media/") && k.endsWith(".png"));
  console.log(`✔ Consolidé vérifié : ${multi.outDocx} (${multiPngs.length} PNGs embarqués) & ${multi.outDoc}`);
}

main().catch((err) => {
  console.error("❌ Erreur simulation n8n :", err);
  process.exit(1);
});
