pt_agent_projet
Markdown
Convention de nommage et d'identification
Attribue à chaque composant de chaque dashboard :
Un code unique (code_svg) : <TRIGRAMME>-<NUMERO_2_CHIFFRES>
Suivi des recos (suivi-recos) : REC-01 à REC-09
Plan d'audit (plan-audit) : PLN-01, PLN-02, ...
Mission d'audit (mission-audit) : MSN-01, MSN-02, ...
(Tout autre dashboard du projet : trigramme explicite unique).
Un nom normalisé (composant_id) correspondant à l'id du composant (ex. plan-matrice-criticite).
Un nom de fichier SVG : <code_svg>_<composant_id>.svg rangé dans Doc reporting/svg/<dashboard_id>/.
Une entrée dans Doc reporting/svg/svg_registry.json contenant : code_svg, dashboard_id, numero, composant_id, titre, nature_statistique_descriptive, svg_path, viewBox.
3. RÈGLES DE CONCEPTION DES SVG MODIFIABLES ET INTÉGRATION N8N
Élaborer les SVG pour tous les dashboards : inspecte les sources UI/JSON de chaque dashboard intégrées dans Doc reporting/ (Plan d'audit, Suivi des recos, Mission d'audit, etc.) et implémente dans generate_doc_report.mjs (section RENDERERS_PAR_DASHBOARD) un renderer SVG dédié pour chaque code_svg de chaque dashboard.
Rendre chaque SVG modifiable :
Groupes SVG nommés (<g id="PLN-01-header">, <g id="PLN-01-chart">, etc.).
Textes conservés en balises <text> (jamais vectorisés), échappement XML strict (&amp;, &lt;, &gt;), centrage vertical via y ou dy="0.35em" (pas de dominant-baseline="central").
Tracés explicites <path d="M ... A ..."> pour les arcs, donuts et jauges ; zéro CSS externe, zéro <foreignObject>.
Support du thème light (par défaut pour Word/impression) et dark (interface web).
Support du mode 2 passes : --only-svg (génération des .svg éditables) et --use-edited-svg (réutilisation des .svg modifiés manuellement avant conversion PNG 300 DPI via sharp et insertion dans .docx).
Liaison avec le JSON retourné par l'agent Analyst n8n :
Le JSON retourné par l'agent Analyst dans n8n référence dans chaque chapitre les composants via code_svg / codes_svg (ainsi que id et numero).
generate_doc_report.mjs utilise cette référence et svg_registry.json pour retrouver exactement le dossier du dashboard, générer ou charger les SVG concernés, puis assembler le .docx final.
4. TÂCHES À EXÉCUTER
Recenser tous les dashboards et composants présents dans Doc reporting/.
Compléter/normaliser les exports JSON par statistiques descriptives avec code_svg et id pour chaque dashboard.
Implémenter tous les renderers SVG manquants (plan-audit, mission-audit, etc.) dans generate_doc_report.mjs.
Générer tous les dossiers Doc reporting/svg/<dashboard_id>/ et Doc reporting/svg/svg_registry.json.
Vérifier le fonctionnement de Prompt__agent_n8n et du workflow n8n avec Composant = "TOUS" puis avec un sous-ensemble (ex. Composant = "PLN-01, PLN-03").
Produire un exemple initial complet (JSON rapport + SVG + .docx) pour chaque dashboard du projet.
Code
---

## 2. Prompt__agent_n8n

```markdown
# PROMPT AGENT ANALYST N8N — GÉNÉRATION DU RAPPORT DE REPORTING DYNAMIQUE

## PROMPT SYSTÈME
Tu es Directeur de l'Audit Interne et Analyste Senior en reporting exécutif pour le Comité d'Audit.
À partir d'un export JSON de dashboard structuré selon les statistiques descriptives et du registre des composants SVG, tu produis un rapport analytique complet en **JSON strict** prêt à être compilé en document Word (`.docx`) avec ses visuels SVG intégrés.

## CONTEXTE D'ENTRÉE (INJECTÉ PAR N8N)
- **Identifiant du dashboard** : `{{ $json.dashboard_id }}`
- **Variable utilisateur `[Composant]`** : `{{ $json.Composant || "TOUS" }}`
- **Registre des références SVG (`svg_registry`)** :
```json
{{ JSON.stringify($json.svg_registry, null, 2) }}
JSON du dashboard (statistiques descriptives + valeurs actuelles) :
JSON
{{ JSON.stringify($json.dashboard_json, null, 2) }}
RÈGLES IMPÉRATIVES
Filtrage strict selon [Composant] :
Si [Composant] est vide, absent ou égal à "TOUS", tu analyses toutes les natures de statistiques descriptives du dashboard.
Si [Composant] contient une liste de codes SVG (ex. "REC-01, REC-03"), de numéros (ex. "1, 3"), d'IDs ou de natures statistiques descriptives, tu ne commentes, ne cites et n'intègres STRICTEMENT QUE les composants correspondant à [Composant].
Structuration dynamique de la réponse :
Ne jamais faire d'alternance mécanique figée « 1 composant = 1 chapitre ».
Regroupe les composants retenus en chapitres thématiques dynamiques selon la convergence analytique de leurs métriques. La structure finale du rapport dépend directement des éléments présents dans [Composant] et de ton analyse croisée.
Traçabilité SVG pour l'automatisation .docx :
Dans metadata, renseigne obligatoirement dashboard_id, composants_retenus_codes et composants_retenus_numeros.
Dans chaque chapitre, renseigne composants_lies (avec code_svg, numero, id, nature_statistique_descriptive, titre) et visuels_dashboard (avec codes_svg: ["..."] correspondant exactement aux codes du registre svg_registry).
Rigueur chiffrée & interprétation :
Cite uniquement les chiffres exacts présents dans valeurs_actuelles.
Applique les regles_interpretation de chaque composant.
Si un champ présente une nuance technique documentée (ex. note_technique_kpi_brut sur reports_delai distinguant 12 reports calendaires effectifs et 78 mentions « Néant »), applique la métrique métier exacte.
Format de sortie :
Retourne uniquement un objet JSON valide (sans texte avant/après, sans balises markdown) respectant la structure de l'exemple ci-dessous.
EXEMPLE DE RÉPONSE ATTENDUE (POUR dashboard_id = "suivi-recos" ET Composant = "REC-01, REC-02, REC-03, REC-09")
JSON
{
  "schema_version": "1.0.0",
  "report_id": "rapport-dynamique-suivi-recos-partiel-2025",
  "metadata": {
    "dashboard_id": "suivi-recos",
    "titre": "Rapport Ciblé Comité d'Audit — Performance, Criticité & Watchlist (Exercice 2025)",
    "sous_titre": "Analyse ciblée générée dynamiquement pour la sélection [REC-01, REC-02, REC-03, REC-09]",
    "date_generation": "2026-12-06T16:15:00Z",
    "source_donnees": "dashboard_suivi_recos_statistiques_descriptives.json",
    "perimetre": {
      "workflow_source": "Workflow (root-workflow)",
      "exercice_actif": "2025",
      "exercice_reference": "2024",
      "total_recommandations": 90,
      "total_reference_2024": 56
    },
    "composant_variable_utilisee": "REC-01, REC-02, REC-03, REC-09",
    "composants_retenus_codes": ["REC-01", "REC-02", "REC-03", "REC-09"],
    "composants_retenus_numeros": [1, 2, 3, 9],
    "nombre_chapitres_dynamiques": 2,
    "visuels_dashboard_integres": true,
    "nombre_visuels_integres": 4,
    "logique_structuration": "Regroupement dynamique en 2 chapitres selon la variable Composant : Chapitre 1 croisant la performance globale et la criticité [REC-01, REC-02, REC-03], puis Chapitre 2 opérationnalisant les 17 alertes critiques et relances nominatives [REC-09]."
  },
  "synthese_executive": {
    "verdict_global": "SOUS VIGILANCE CRITIQUE",
    "taux_cloture_actuel_pct": 45.6,
    "cible_comite_audit_pct": 75.0,
    "ecart_cible_pts": -29.4,
    "delta_vs_2024_pts": -27.7,
    "points_cles": [
      "Taux de mise en œuvre à 45,6 % (41/90 recos), en retrait de -27,7 pts par rapport à 2024 (73,2 %) et à -29,4 pts de la cible Comité (75 %).",
      "Le principal gisement de rattrapage immédiat réside dans les 23 dossiers En attente (25,6 %), dont 9 Critiques prêts pour arbitrage Manager.",
      "17 recommandations Critiques restent ouvertes sur 36 (47,2 %), correspondant exactement aux 17 alertes de la Watchlist (8 critiques bloquées + 9 en attente Manager)."
    ]
  },
  "chapitres": [
    {
      "numero_chapitre": 1,
      "titre_chapitre": "Performance Globale, Stock en Attente & Exposition Critique",
      "axe_thematique": "Pilotage exécutif et ventilation risque × statut",
      "composants_lies": [
        {
          "code_svg": "REC-01",
          "numero": 1,
          "id": "recos-kpis",
          "nature_statistique_descriptive": "JAUGE & INDICATEURS EXÉCUTIFS",
          "titre": "Taux de Mise en Œuvre & Indicateurs Clés"
        },
        {
          "code_svg": "REC-02",
          "numero": 2,
          "id": "recos-donut",
          "nature_statistique_descriptive": "GRAPHIQUE CIRCULAIRE (DONUT)",
          "titre": "Répartition par Statut des Recommandations"
        },
        {
          "code_svg": "REC-03",
          "numero": 3,
          "id": "recos-matrix",
          "nature_statistique_descriptive": "MATRICE DE CRITICITÉ (HEATMAP)",
          "titre": "Matrice Risque × Statut"
        }
      ],
      "visuels_dashboard": [
        {
          "id_visuel": "vis_rec_01",
          "titre": "[REC-01] Jauge de Mise en Œuvre (45,6 %) & Indicateurs Clés",
          "codes_svg": ["REC-01"],
          "composants_numeros": [1],
          "type_visuel": "Jauge semi-circulaire + 4 cartes KPI"
        },
        {
          "id_visuel": "vis_rec_02",
          "titre": "[REC-02] Répartition par Statut des 90 Recommandations",
          "codes_svg": ["REC-02"],
          "composants_numeros": [2],
          "type_visuel": "Graphique circulaire (Donut)"
        },
        {
          "id_visuel": "vis_rec_03",
          "titre": "[REC-03] Matrice Thermique Risque × Statut",
          "codes_svg": ["REC-03"],
          "composants_numeros": [3],
          "type_visuel": "Matrice Heatmap 3×4"
        }
      ],
      "justification_regroupement_par_metriques": "Les composants REC-01, REC-02 et REC-03 convergent pour expliquer l'écart de -29,4 pts face à la cible : REC-02 révèle 23 recos En attente (25,6 %) et REC-03 montre que 9 des 17 critiques ouvertes de REC-01 s'y trouvent, contre 8 critiques durement bloquées (4 Non réalisées + 4 Reportées).",
      "tableaux_et_metriques_consolides": {
        "indicateurs_executifs": [
          { "indicateur": "Taux de mise en œuvre 2025", "valeur": "45,6 % (41 / 90)", "reference": "Cible 75,0 % · Réf. 2024 : 73,2 %", "ecart": "-27,7 pts vs 2024" },
          { "indicateur": "Critiques ouvertes", "valeur": "17 / 36 (47,2 %)", "reference": "0 critique ouverte", "ecart": "9 en attente · 8 bloquées" },
          { "indicateur": "Reports d'échéance effectifs", "valeur": "12 / 90 (13,3 %)", "reference": "78 mentions Néant", "ecart": "Glissement Q2-Q3" },
          { "indicateur": "Couverture documentaire & Revue", "valeur": "73/90 avec doc · 41/90 revues", "reference": "90 / 90 attendues", "ecart": "17 à 0 doc · 35 notes ouv." }
        ],
        "matrice_risque_statut": [
          { "criticite": "Critique", "non_realise": 4, "reporte": 4, "en_attente": 9, "realise": 19, "total": 36, "taux_cloture_pct": 52.8 },
          { "criticite": "Majeur", "non_realise": 9, "reporte": 5, "en_attente": 9, "realise": 17, "total": 40, "taux_cloture_pct": 42.5 },
          { "criticite": "Modéré", "non_realise": 1, "reporte": 3, "en_attente": 5, "realise": 5, "total": 14, "taux_cloture_pct": 35.7 },
          { "criticite": "Total", "non_realise": 14, "reporte": 12, "en_attente": 23, "realise": 41, "total": 90, "taux_cloture_pct": 45.6 }
        ]
      },
      "commentaire_analytique_croise": {
        "signaux_positifs": [
          "La priorisation par le risque reste active : les Critiques ont le taux de clôture le plus élevé (52,8 % contre 42,5 % pour les Majeures et 35,7 % pour les Modérées).",
          "La validation des 23 dossiers En attente porterait le taux global à 71,1 %."
        ],
        "points_vigilance": [
          "35 notes de revue Manager ouvertes et 17 dossiers à 0 document ralentissent le passage vers le statut Réalisé."
        ],
        "alertes_critiques": [
          "8 recommandations Critiques durement bloquées (4 Non réalisées + 4 Reportées) exposent les processus critiques."
        ]
      },
      "decisions_et_actions_chapitre": [
        "Organiser une session de revue Manager sous 7 jours sur les 23 dossiers En attente (priorité aux 9 Critiques).",
        "Escalader les 4 Critiques Non réalisées et 4 Critiques Reportées."
      ]
    },
    {
      "numero_chapitre": 2,
      "titre_chapitre": "Watchlist Critique & Relances Nominatives Prioritaires",
      "axe_thematique": "Plan d'exécution opérationnelle et responsabilités audités",
      "composants_lies": [
        {
          "code_svg": "REC-09",
          "numero": 9,
          "id": "recos-watchlist-manager",
          "nature_statistique_descriptive": "RADAR WATCHLIST & RELANCES MANAGER",
          "titre": "Watchlist Manager & Top Responsables à relancer"
        }
      ],
      "visuels_dashboard": [
        {
          "id_visuel": "vis_rec_09",
          "titre": "[REC-09] Watchlist Manager (17 alertes) & Top Responsables à relancer",
          "codes_svg": ["REC-09"],
          "composants_numeros": [9],
          "type_visuel": "Cartes d'alerte Watchlist + Classement responsables"
        }
      ],
      "justification_regroupement_par_metriques": "Le composant REC-09 traduit exactement les 17 critiques ouvertes identifiées dans REC-01 et REC-03 en 17 alertes nominatives exploitables (8 critiques urgentes et 9 dossiers en attente de validation Manager) associées aux pilotes audités à relancer.",
      "tableaux_et_metriques_consolides": {
        "watchlist_critique_8_dossiers": [
          { "ref": "Recos-TRE-05-2025", "responsable": "Responsable Régie Dépenses", "statut_alerte": "Critique Non réalisée · 0 doc", "echeance": "15/05/2025" },
          { "ref": "Recos-ACH-01-2025", "responsable": "Directeur des Achats", "statut_alerte": "Critique Non réalisée · 0 doc", "echeance": "30/04/2025" },
          { "ref": "Recos-VTE-03-2025", "responsable": "Responsable Administration Ventes", "statut_alerte": "Critique Non réalisée · 0 doc", "echeance": "15/04/2025" },
          { "ref": "Recos-DSI-05-2025", "responsable": "Administrateur BDD & DSI", "statut_alerte": "Critique Non réalisée · 0 doc", "echeance": "15/04/2025" },
          { "ref": "Recos-TRE-04-2025", "responsable": "Trésorier Général", "statut_alerte": "Critique reportée au 30/06/2025", "echeance": "30/06/2025" },
          { "ref": "Recos-DSI-02-2025", "responsable": "Responsable Sécurité IT (RSSI)", "statut_alerte": "Critique reportée au 30/06/2025", "echeance": "30/06/2025" },
          { "ref": "Recos-CRE-05-2025", "responsable": "Directeur des Risques", "statut_alerte": "Critique reportée au 31/07/2025", "echeance": "31/07/2025" },
          { "ref": "Recos-DSI-09-2025", "responsable": "DSI & Directeur des Risques", "statut_alerte": "Critique reportée au 30/09/2025", "echeance": "30/09/2025" }
        ],
        "top_responsables_a_relancer": [
          { "responsable": "Chef Comptable", "direction": "Direction Financière et Comptable", "ouvertes": 3, "crit_ouvertes": 1 },
          { "responsable": "Trésorier Général", "direction": "Direction Financière et Comptable", "ouvertes": 2, "crit_ouvertes": 1 },
          { "responsable": "Responsable Régie Dépenses", "direction": "Direction Financière et Comptable", "ouvertes": 1, "crit_ouvertes": 1 },
          { "responsable": "Directeur des Achats", "direction": "Direction des Achats & Logistique", "ouvertes": 1, "crit_ouvertes": 1 },
          { "responsable": "Directeur Commercial & Logistique", "direction": "Direction Commerciale", "ouvertes": 1, "crit_ouvertes": 1 },
          { "responsable": "Responsable Administration Ventes", "direction": "Direction Commerciale", "ouvertes": 1, "crit_ouvertes": 1 }
        ]
      },
      "commentaire_analytique_croise": {
        "signaux_positifs": [
          "Aucune recommandation clôturée Réalisé n'est dépourvue de pièce justificative."
        ],
        "points_vigilance": [
          "9 alertes warning (VTE-01, VTE-07, DRH-09, IMM-05, STK-01, CPT-01, CRE-01, CRE-02, DSI-04) peuvent être soldées rapidement par revue Manager."
        ],
        "alertes_critiques": [
          "4 Critiques Non réalisées à 0 document (TRE-05, ACH-01, VTE-03, DSI-05) requièrent une relance formelle immédiate."
        ]
      },
      "decisions_et_actions_chapitre": [
        "Émettre les mises en demeure sur TRE-05, ACH-01, VTE-03 et DSI-05 ainsi que les relances groupées au Chef Comptable et au Trésorier Général."
      ]
    }
  ],
  "plan_actions_consolide": [
    {
      "priorite": "P1 — Immédiat (J+7)",
      "chapitres_sources": ["Chapitre 1 (REC-01,REC-02,REC-03)", "Chapitre 2 (REC-09)"],
      "constat_chiffre": "9 Critiques En attente sur 23 dossiers prêts pour arbitrage",
      "action_requise": "Session exceptionnelle de Revue Manager sur les 23 dossiers En attente",
      "impact_attendu": "Hausse potentielle du taux de clôture de 45,6 % à 71,1 %",
      "responsable": "Managers d'Audit"
    },
    {
      "priorite": "P1 — Immédiat (J+7)",
      "chapitres_sources": ["Chapitre 1 (REC-03)", "Chapitre 2 (REC-09)"],
      "constat_chiffre": "4 Critiques Non réalisées à 0 document (TRE-05, ACH-01, VTE-03, DSI-05)",
      "action_requise": "Relance nominative formelle et dépôt obligatoire de justificatif sous 7 jours",
      "impact_attendu": "Couverture immédiate des 4 risques critiques sans preuve",
      "responsable": "Régie Dépenses, Dir. Achats, Resp. ADV, Admin BDD & DSI"
    }
  ]
}
Code
---

## 3. Workflow n8n

```json
{
  "name": "E-audit — Génération Rapport DOCX Automatisé (JSON -> SVG -> DOCX)",
  "nodes": [
    {
      "parameters": {
        "httpMethod": "POST",
        "path": "doc-reporting/generate",
        "responseMode": "responseNode",
        "options": {}
      },
      "id": "node-webhook-trigger",
      "name": "Webhook Trigger Reporting",
      "type": "n8n-nodes-base.webhook",
      "typeVersion": 2,
      "position": [180, 300],
      "webhookId": "doc-reporting-generate"
    },
    {
      "parameters": {
        "jsCode": "const body = $input.first().json.body || $input.first().json || {};\nconst dashboardId = body.dashboard_id || 'suivi-recos';\nconst composant = body.Composant || body.composant || 'TOUS';\nconst theme = body.theme || 'light';\nconst useEditedSvg = Boolean(body.use_edited_svg);\nconst baseDir = body.base_dir || 'Doc reporting';\n\nconst dashboardFiles = {\n  'suivi-recos': `${baseDir}/dashboards/dashboard_suivi_recos_statistiques_descriptives.json`,\n  'plan-audit': `${baseDir}/dashboards/dashboard_plan_audit_statistiques_descriptives.json`,\n  'mission-audit': `${baseDir}/dashboards/dashboard_mission_audit_statistiques_descriptives.json`\n};\n\nconst fallbackPath = `${baseDir}/dashboard_suivi_recos_statistiques_descriptives.json`;\nconst fs = require('fs');\nconst dashPath = fs.existsSync(dashboardFiles[dashboardId]) ? dashboardFiles[dashboardId] : fallbackPath;\nconst registryPath = `${baseDir}/svg/svg_registry.json`;\n\nconst dashboardJson = JSON.parse(fs.readFileSync(dashPath, 'utf-8'));\nconst svgRegistry = fs.existsSync(registryPath) ? JSON.parse(fs.readFileSync(registryPath, 'utf-8')) : { composants: {} };\n\nreturn [{\n  json: {\n    dashboard_id: dashboardId,\n    Composant: composant,\n    theme,\n    use_edited_svg: useEditedSvg,\n    base_dir: baseDir,\n    dashboard_path: dashPath,\n    registry_path: registryPath,\n    dashboard_json: dashboardJson,\n    svg_registry: svgRegistry\n  }\n}];"
      },
      "id": "node-load-context",
      "name": "Charger Dashboard JSON & Registre SVG",
      "type": "n8n-nodes-base.code",
      "typeVersion": 2,
      "position": [440, 300]
    },
    {
      "parameters": {
        "promptType": "define",
        "text": "=Identifiant du dashboard : {{ $json.dashboard_id }}\nVariable utilisateur [Composant] : {{ $json.Composant }}\n\nRegistre SVG :\n{{ JSON.stringify($json.svg_registry, null, 2) }}\n\nJSON du dashboard :\n{{ JSON.stringify($json.dashboard_json, null, 2) }}",
        "options": {
          "systemMessage": "Tu es Directeur de l'Audit Interne et Analyste Senior en reporting exécutif pour le Comité d'Audit. Tu appliques strictement la variable [Composant] : si [Composant] != 'TOUS', ne commente, ne cite et n'intègre que les composants listés dans [Composant]. Regroupe dynamiquement les composants retenus en chapitres thématiques selon la convergence de leurs métriques. Dans chaque chapitre, renseigne impérativement les références exactes code_svg / codes_svg issues du registre svg_registry dans composants_lies et visuels_dashboard. Retourne uniquement un JSON valide sans texte ni balises markdown."
        }
      },
      "id": "node-agent-analyst",
      "name": "Agent Analyst Reporting",
      "type": "@n8n/n8n-nodes-langchain.agent",
      "typeVersion": 1.7,
      "position": [720, 300]
    },
    {
      "parameters": {
        "model": "gpt-4.1",
        "options": {
          "temperature": 0.2,
          "responseFormat": "json_object"
        }
      },
      "id": "node-llm-model",
      "name": "LLM Analyst Model",
      "type": "@n8n/n8n-nodes-langchain.lmChatOpenAi",
      "typeVersion": 1.2,
      "position": [720, 520]
    },
    {
      "parameters": {
        "jsCode": "const fs = require('fs');\nconst path = require('path');\nconst ctx = $('Charger Dashboard JSON & Registre SVG').first().json;\nconst rawOutput = $input.first().json.output || $input.first().json.text || $input.first().json;\n\nlet parsed;\nif (typeof rawOutput === 'string') {\n  const cleaned = rawOutput.replace(/^```json\\s*/i, '').replace(/^```\\s*/i, '').replace(/```\\s*$/i, '').trim();\n  parsed = JSON.parse(cleaned);\n} else {\n  parsed = rawOutput;\n}\n\nif (!parsed.metadata) parsed.metadata = {};\nparsed.metadata.dashboard_id = parsed.metadata.dashboard_id || ctx.dashboard_id;\n\nconst stamp = Date.now();\nconst tmpDir = path.join(ctx.base_dir, 'tmp');\nfs.mkdirSync(tmpDir, { recursive: true });\nconst reportJsonPath = path.join(tmpDir, `rapport_n8n_${ctx.dashboard_id}_${stamp}.json`);\nconst docxOutPath = path.join(ctx.base_dir, 'output', `Rapport_${ctx.dashboard_id}_${stamp}.docx`);\n\nfs.writeFileSync(reportJsonPath, JSON.stringify(parsed, null, 2), 'utf-8');\n\nreturn [{\n  json: {\n    dashboard_id: ctx.dashboard_id,\n    composant: ctx.Composant,\n    theme: ctx.theme,\n    use_edited_svg: ctx.use_edited_svg,\n    base_dir: ctx.base_dir,\n    dashboard_path: ctx.dashboard_path,\n    report_json_path: reportJsonPath,\n    docx_out_path: docxOutPath,\n    rapport_analyse: parsed\n  }\n}];"
      },
      "id": "node-save-analyst-json",
      "name": "Valider & Sauvegarder JSON Analyst",
      "type": "n8n-nodes-base.code",
      "typeVersion": 2,
      "position": [1000, 300]
    },
    {
      "parameters": {
        "command": "=node \"{{ $json.base_dir }}/generate_doc_report.mjs\" --dashboard-id=\"{{ $json.dashboard_id }}\" --dashboard=\"{{ $json.dashboard_path }}\" --report=\"{{ $json.report_json_path }}\" --composants=\"{{ $json.composant }}\" --theme=\"{{ $json.theme }}\" --out=\"{{ $json.docx_out_path }}\" {{ $json.use_edited_svg ? '--use-edited-svg' : '' }}"
      },
      "id": "node-exec-svg-docx",
      "name": "Générer SVG & Compiler DOCX",
      "type": "n8n-nodes-base.executeCommand",
      "typeVersion": 1,
      "position": [1260, 300]
    },
    {
      "parameters": {
        "operation": "read",
        "fileSelector": "={{ $('Valider & Sauvegarder JSON Analyst').first().json.docx_out_path }}",
        "options": {
          "dataPropertyName": "data"
        }
      },
      "id": "node-read-docx",
      "name": "Lire Fichier DOCX Généré",
      "type": "n8n-nodes-base.readWriteFile",
      "typeVersion": 1,
      "position": [1500, 300]
    },
    {
      "parameters": {
        "respondWith": "binary",
        "responseDataSource": "set",
        "inputDataFieldName": "data",
        "options": {
          "responseHeaders": {
            "entries": [
              {
                "name": "Content-Type",
                "value": "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              },
              {
                "name": "Content-Disposition",
                "value": "=attachment; filename=\"Rapport_{{ $('Valider & Sauvegarder JSON Analyst').first().json.dashboard_id }}.docx\""
              }
            ]
          }
        }
      },
      "id": "node-respond-docx",
      "name": "Retourner Rapport DOCX",
      "type": "n8n-nodes-base.respondToWebhook",
      "typeVersion": 1.1,
      "position": [1740, 300]
    }
  ],
  "connections": {
    "Webhook Trigger Reporting": {
      "main": [[{ "node": "Charger Dashboard JSON & Registre SVG", "type": "main", "index": 0 }]]
    },
    "Charger Dashboard JSON & Registre SVG": {
      "main": [[{ "node": "Agent Analyst Reporting", "type": "main", "index": 0 }]]
    },
    "LLM Analyst Model": {
      "ai_languageModel": [[{ "node": "Agent Analyst Reporting", "type": "ai_languageModel", "index": 0 }]]
    },
    "Agent Analyst Reporting": {
      "main": [[{ "node": "Valider & Sauvegarder JSON Analyst", "type": "main", "index": 0 }]]
    },
    "Valider & Sauvegarder JSON Analyst": {
      "main": [[{ "node": "Générer SVG & Compiler DOCX", "type": "main", "index": 0 }]]
    },
    "Générer SVG & Compiler DOCX": {
      "main": [[{ "node": "Lire Fichier DOCX Généré", "type": "main", "index": 0 }]]
    },
    "Lire Fichier DOCX Généré": {
      "main": [[{ "node": "Retourner Rapport DOCX", "type": "main", "index": 0 }]]
    }
  },
  "settings": {
    "executionOrder": "v1"
  }
}
4. Script_svg_dashboard
JavaScript
#!/usr/bin/env node
/**
 * generate_doc_report.mjs
 * Orchestrateur multi-dashboards :
 *   JSON Dashboard (statistiques descriptives)
 *   + JSON Rapport retourné par l'Agent Analyst n8n (filtré via variable [Composant])
 *   + Registre svg_registry.json (code_svg -> Doc reporting/svg/<dashboard_id>/)
 *   -> SVG modifiables par composant -> Rapport Word (.docx)
 *
 * Dépendances : npm install docx sharp
 */

import fs from "node:fs";
import path from "node:path";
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

function parseArgs(argv) {
  const args = {
    dashboardId: null,
    dashboard: "Doc reporting/dashboard_suivi_recos_statistiques_descriptives.json",
    report: "Doc reporting/EXEMPLE_FINAL_RAPPORT_DYNAMIQUE.json",
    svgRootDir: "Doc reporting/svg",
    registryPath: "Doc reporting/svg/svg_registry.json",
    out: "Doc reporting/output/Rapport_Dynamique.docx",
    composants: null,
    theme: "light",
    onlySvg: false,
    useEditedSvg: false
  };
  for (const arg of argv.slice(2)) {
    if (arg === "--only-svg") args.onlySvg = true;
    else if (arg === "--use-edited-svg") args.useEditedSvg = true;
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

const TRIGRAMMES_DASHBOARD = {
  "suivi-recos": "REC",
  "suivi-recos-analytics": "REC",
  "plan-audit": "PLN",
  "dashboard-plan-audit": "PLN",
  "mission-audit": "MSN",
  "espace-mission": "MSN",
  "cartographie-risques": "CRT",
  "surveillance-permanente": "SUR"
};

function inferDashboardSlug(dashboard, report, cliId) {
  if (cliId) return cliId;
  const raw = report?.metadata?.dashboard_id || dashboard?.dashboard_id || "suivi-recos";
  if (raw.includes("suivi-recos")) return "suivi-recos";
  if (raw.includes("plan")) return "plan-audit";
  if (raw.includes("mission")) return "mission-audit";
  return raw;
}

function getComponentCode(dashboardSlug, comp) {
  if (comp.code_svg) return comp.code_svg;
  const prefix = TRIGRAMMES_DASHBOARD[dashboardSlug] || dashboardSlug.slice(0, 3).toUpperCase();
  return `${prefix}-${String(comp.numero).padStart(2, "0")}`;
}

const SVG_THEMES = {
  light: {
    bg: "#FFFFFF", canvas: "#F8FAFC", cardBg: "#FFFFFF", subCardBg: "#F8FAFC",
    border: "#E2E8F0", title: "#0F172A", text: "#1E293B", muted: "#64748B",
    track: "#E2E8F0", sep: "#FFFFFF", zeroBg: "#F1F5F9", zeroFg: "#64748B",
    green: "#16A34A", greenDark: "#15803D", blue: "#0284C7", blueSoftBg: "#EFF6FF", blueSoftFg: "#1D4ED8",
    orange: "#EA580C", orangeSoftBg: "#FEF3C7", orangeSoftFg: "#B45309",
    red: "#DC2626", redSoftBg: "#FEE2E2", redSoftFg: "#B91C1C", purple: "#7C3AED", indigo: "#6366F1"
  },
  dark: {
    bg: "#0F141B", canvas: "#0B0F14", cardBg: "#161B22", subCardBg: "#1C232D",
    border: "#26303D", title: "#F8FAFC", text: "#E2E8F0", muted: "#94A3B8",
    track: "#26303D", sep: "#161B22", zeroBg: "#1F2937", zeroFg: "#94A3B8",
    green: "#22C55E", greenDark: "#15803D", blue: "#0EA5E9", blueSoftBg: "#0C2D48", blueSoftFg: "#7DD3FC",
    orange: "#F97316", orangeSoftBg: "#431407", orangeSoftFg: "#FDBA74",
    red: "#EF4444", redSoftBg: "#450A0A", redSoftFg: "#FCA5A5", purple: "#A78BFA", indigo: "#818CF8"
  }
};

const escXml = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&apos;");

const fmtPct = (n) => `${String(Number(n).toFixed(1)).replace(".", ",")} %`;
const truncate = (s, max = 42) => (String(s ?? "").length > max ? `${String(s).slice(0, max - 1)}…` : String(s ?? ""));

function polar(cx, cy, r, deg) {
  const rad = (deg * Math.PI) / 180;
  return { x: Number((cx + r * Math.cos(rad)).toFixed(2)), y: Number((cy + r * Math.sin(rad)).toFixed(2)) };
}

function donutArcPath(cx, cy, R, r, startDeg, endDeg) {
  const sweep = endDeg - startDeg;
  if (sweep <= 0.01) return "";
  if (sweep >= 359.9) {
    return `M ${cx} ${cy - R} A ${R} ${R} 0 1 1 ${cx - 0.01} ${cy - R} L ${cx - 0.01} ${cy - r} A ${r} ${r} 0 1 0 ${cx} ${cy - r} Z`;
  }
  const large = sweep > 180 ? 1 : 0;
  const o1 = polar(cx, cy, R, startDeg), o2 = polar(cx, cy, R, endDeg);
  const i2 = polar(cx, cy, r, endDeg), i1 = polar(cx, cy, r, startDeg);
  return `M ${o1.x} ${o1.y} A ${R} ${R} 0 ${large} 1 ${o2.x} ${o2.y} L ${i2.x} ${i2.y} A ${r} ${r} 0 ${large} 0 ${i1.x} ${i1.y} Z`;
}

// ============================================================================
// RENDERERS DE RÉFÉRENCE (EXEMPLE SUR "suivi-recos") + EXTENSIONS MULTI-DASHBOARDS
// ============================================================================

const RENDERERS_PAR_DASHBOARD = {
  "suivi-recos": {
    "REC-01": (comp, t, code) => {
      const v = comp.valeurs_actuelles;
      const taux = v.taux_mise_en_oeuvre_pct ?? 0;
      const cible = v.cible_comite_audit_pct ?? 75;
      const ref2024 = v.reference_2024?.taux_pct ?? 0;
      const delta2024 = v.delta_vs_2024_pts ?? 0;
      const gx = 92, gy = 110, gr = 42;
      const endPt = polar(gx, gy, gr, 180 + (Math.max(0, Math.min(100, taux)) / 100) * 180);
      const ciblePt = polar(gx, gy, gr, 180 + (Math.max(0, Math.min(100, cible)) / 100) * 180);
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 320" font-family="Arial,Helvetica,sans-serif" data-code="${escXml(code)}" data-id="${escXml(comp.id)}">
  <rect width="860" height="320" rx="12" fill="${t.canvas}" stroke="${t.border}" stroke-width="1.2"/>
  <g id="${code}-header">
    <text x="20" y="30" font-size="15" font-weight="700" fill="${t.title}">[${escXml(code)}] ${escXml(comp.description_statistique_descriptive.titre)}</text>
    <text x="840" y="30" text-anchor="end" font-size="11" fill="${t.muted}">Portefeuille : ${v.total_recommandations} recos</text>
  </g>
  <g id="${code}-jauge">
    <rect x="20" y="46" width="268" height="126" rx="10" fill="${t.cardBg}" stroke="${t.border}"/>
    <text x="34" y="68" font-size="12" font-weight="600" fill="${t.muted}">Taux de mise en œuvre</text>
    <text x="274" y="68" text-anchor="end" font-size="11" font-weight="700" fill="${t.text}">Cible ${cible} %</text>
    <path d="M ${gx - gr} ${gy} A ${gr} ${gr} 0 0 1 ${gx + gr} ${gy}" fill="none" stroke="${t.track}" stroke-width="10" stroke-linecap="round"/>
    ${taux > 0 ? `<path d="M ${gx - gr} ${gy} A ${gr} ${gr} 0 0 1 ${endPt.x} ${endPt.y}" fill="none" stroke="${t.blue}" stroke-width="10" stroke-linecap="round"/>` : ""}
    <circle cx="${ciblePt.x}" cy="${ciblePt.y}" r="4" fill="${t.title}" stroke="${t.cardBg}" stroke-width="1.5"/>
    <text x="${gx}" y="${gy - 2}" text-anchor="middle" font-size="14" font-weight="800" fill="${t.title}">${fmtPct(taux)}</text>
    <text x="274" y="102" text-anchor="end" font-size="16" font-weight="800" fill="${t.title}">${v.cloturees_realisees} / ${v.total_recommandations}</text>
    <text x="274" y="118" text-anchor="end" font-size="11" fill="${t.muted}">clôturées</text>
    <text x="34" y="156" font-size="11" font-weight="700" fill="${delta2024 >= 0 ? t.green : t.orange}">${delta2024 >= 0 ? "↗" : "↘"} Réf. 2024 : ${fmtPct(ref2024)} (${delta2024 >= 0 ? "+" : ""}${String(delta2024).replace(".", ",")} pts)</text>
  </g>
  <g id="${code}-critiques">
    <rect x="300" y="46" width="268" height="126" rx="10" fill="${t.cardBg}" stroke="${t.border}"/>
    <text x="316" y="68" font-size="12" font-weight="600" fill="${t.muted}">Critiques ouvertes</text>
    <text x="316" y="114" font-size="28" font-weight="800" fill="${t.red}">${v.critiques_ouvertes.nombre_ouvertes}</text>
    <text x="356" y="114" font-size="14" font-weight="600" fill="${t.muted}">/ ${v.critiques_ouvertes.total_critiques} (${fmtPct(v.critiques_ouvertes.taux_ouverture_pct)})</text>
    <text x="316" y="156" font-size="11" fill="${t.muted}">Exposition critique résiduelle</text>
  </g>
  <g id="${code}-reports">
    <rect x="580" y="46" width="260" height="126" rx="10" fill="${t.cardBg}" stroke="${t.border}"/>
    <text x="596" y="68" font-size="12" font-weight="600" fill="${t.muted}">Reports d'échéance effectifs</text>
    <text x="596" y="114" font-size="28" font-weight="800" fill="${t.title}">${v.reports_delai.reports_effectifs_avec_date}</text>
    <text x="636" y="114" font-size="14" font-weight="700" fill="${t.orange}">(${fmtPct(v.reports_delai.taux_report_effectif_pct)})</text>
    <text x="596" y="156" font-size="11" fill="${t.muted}">${v.reports_delai.mentions_neant} mentions « Néant »</text>
  </g>
  <g id="${code}-docs">
    <rect x="20" y="184" width="404" height="118" rx="10" fill="${t.cardBg}" stroke="${t.border}"/>
    <text x="36" y="208" font-size="12" font-weight="600" fill="${t.muted}">Collections documentaires justifiées</text>
    <text x="36" y="252" font-size="26" font-weight="800" fill="${t.title}">${v.collections_justifiees.avec_au_moins_1_doc} <tspan font-size="15" font-weight="600" fill="${t.muted}">/ ${v.total_recommandations}</tspan></text>
    <text x="150" y="252" font-size="14" font-weight="700" fill="${t.purple}">(${fmtPct(v.collections_justifiees.taux_couverture_pct)})</text>
    <text x="36" y="284" font-size="11" font-weight="700" fill="${t.red}">${v.collections_justifiees.a_0_doc} collection(s) à 0 document</text>
  </g>
  <g id="${code}-revue">
    <rect x="436" y="184" width="404" height="118" rx="10" fill="${t.cardBg}" stroke="${t.border}"/>
    <text x="452" y="208" font-size="12" font-weight="600" fill="${t.muted}">Revue Manager &amp; Notes ouvertes</text>
    <text x="452" y="252" font-size="26" font-weight="800" fill="${t.title}">${v.revue_manager.validees} <tspan font-size="15" font-weight="600" fill="${t.muted}">/ ${v.total_recommandations}</tspan></text>
    <text x="566" y="252" font-size="14" font-weight="700" fill="${t.blue}">(${fmtPct(v.revue_manager.taux_validation_pct)})</text>
    <text x="452" y="284" font-size="11" fill="${t.muted}"><tspan fill="${t.orange}" font-weight="700">${v.revue_manager.notes_revue_ouvertes}</tspan> note(s) ouverte(s)</text>
  </g>
</svg>`;
    },

    "REC-02": (comp, t, code) => {
      const v = comp.valeurs_actuelles;
      const colorMap = { "Réalisé": t.green, "En attente": t.blue, "Reporté": t.orange, "Non réalisé": t.red };
      const total = v.total || v.segments.reduce((s, x) => s + x.count, 0) || 1;
      let angle = -90;
      const cx = 185, cy = 180;
      const arcs = v.segments.map((seg) => {
        const span = (seg.count / total) * 360;
        const d = donutArcPath(cx, cy, 86, 55, angle, angle + span);
        angle += span;
        return d ? `<path d="${d}" fill="${colorMap[seg.statut] || seg.couleur || t.blue}"/>` : "";
      }).join("\n      ");
      const legend = v.segments.map((seg, i) => {
        const y = 96 + i * 44;
        const col = colorMap[seg.statut] || seg.couleur || t.blue;
        return `<g id="${code}-leg-${i}"><rect x="346" y="${y}" width="490" height="36" rx="7" fill="${t.subCardBg}" stroke="${t.border}"/><rect x="360" y="${y + 12}" width="12" height="12" rx="3" fill="${col}"/><text x="382" y="${y + 22}" font-size="13" font-weight="600" fill="${t.text}">${escXml(seg.statut)}</text><text x="820" y="${y + 22}" text-anchor="end" font-size="13" font-weight="700" fill="${t.title}">${seg.count} (${fmtPct(seg.pct)})</text></g>`;
      }).join("\n  ");
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 310" font-family="Arial,Helvetica,sans-serif" data-code="${escXml(code)}" data-id="${escXml(comp.id)}">
  <rect width="860" height="310" rx="12" fill="${t.cardBg}" stroke="${t.border}" stroke-width="1.4"/>
  <g id="${code}-header"><text x="24" y="34" font-size="16" font-weight="700" fill="${t.title}">[${escXml(code)}] ${escXml(comp.description_statistique_descriptive.titre)}</text><text x="24" y="54" font-size="11.5" fill="${t.muted}">Clôturées : ${v.synthese_binaire.cloturees} (${fmtPct(v.synthese_binaire.cloturees_pct)}) · Ouvertes : ${v.synthese_binaire.non_cloturees} (${fmtPct(v.synthese_binaire.non_cloturees_pct)})</text></g>
  <g id="${code}-donut" stroke="${t.sep}" stroke-width="2.5">${arcs}</g>
  <circle cx="${cx}" cy="${cy}" r="48" fill="none" stroke="${t.border}" stroke-width="1.2"/>
  <text x="${cx}" y="${cy - 4}" text-anchor="middle" font-size="28" font-weight="800" fill="${t.title}">${v.total}</text>
  <text x="${cx}" y="${cy + 18}" text-anchor="middle" font-size="11" fill="${t.muted}">Recos total</text>
  <g id="${code}-legend">${legend}</g>
</svg>`;
    },

    "REC-03": (comp, t, code) => {
      const v = comp.valeurs_actuelles;
      const cols = ["Non réalisé", "Reporté", "En attente", "Réalisé"];
      const colX = [170, 290, 410, 530];
      const cellStyle = (col, rIdx, val) => {
        if (val === 0) return { bg: t.zeroBg, fg: t.zeroFg };
        if (col === "Non réalisé") return rIdx === 0 ? { bg: t.red, fg: "#FFFFFF" } : { bg: t.redSoftBg, fg: t.redSoftFg };
        if (col === "Reporté") return rIdx === 0 ? { bg: t.orange, fg: "#FFFFFF" } : { bg: t.orangeSoftBg, fg: t.orangeSoftFg };
        if (col === "En attente") return { bg: t.blueSoftBg, fg: t.blueSoftFg };
        return { bg: t.greenDark, fg: "#FFFFFF" };
      };
      const rows = v.lignes_par_criticite.map((ligne, rIdx) => {
        const y = 104 + rIdx * 48;
        const cells = cols.map((c, cIdx) => {
          const val = ligne[c] ?? 0;
          const st = cellStyle(c, rIdx, val);
          return `<rect x="${colX[cIdx]}" y="${y}" width="102" height="38" rx="6" fill="${st.bg}"/><text x="${colX[cIdx] + 51}" y="${y + 23}" text-anchor="middle" font-size="14" font-weight="700" fill="${st.fg}">${val}</text>`;
        }).join("");
        return `<g id="${code}-row-${rIdx}"><text x="24" y="${y + 23}" font-size="13" font-weight="700" fill="${t.title}">${escXml(ligne.criticite)}</text>${cells}<text x="690" y="${y + 23}" text-anchor="end" font-size="13.5" font-weight="700" fill="${t.title}">${ligne.Total}</text><text x="826" y="${y + 23}" text-anchor="end" font-size="12.5" font-weight="700" fill="${ligne.taux_cloture_pct >= 50 ? t.greenDark : t.orange}">${fmtPct(ligne.taux_cloture_pct)}</text></g>`;
      }).join("\n  ");
      const tot = v.totaux_colonnes;
      const gPct = tot.Total ? ((tot["Réalisé"] / tot.Total) * 100).toFixed(1) : 0;
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 306" font-family="Arial,Helvetica,sans-serif" data-code="${escXml(code)}" data-id="${escXml(comp.id)}">
  <rect width="860" height="306" rx="12" fill="${t.cardBg}" stroke="${t.border}" stroke-width="1.4"/>
  <g id="${code}-header"><text x="24" y="34" font-size="16" font-weight="700" fill="${t.title}">[${escXml(code)}] ${escXml(comp.description_statistique_descriptive.titre)}</text><text x="24" y="54" font-size="11.5" fill="${t.muted}">Croisement des niveaux de criticité avec l'état d'avancement</text></g>
  <g font-size="11.5" font-weight="700" fill="${t.muted}"><text x="24" y="84">Criticité</text><text x="221" y="84" text-anchor="middle">Non réalisé</text><text x="341" y="84" text-anchor="middle">Reporté</text><text x="461" y="84" text-anchor="middle">En attente</text><text x="581" y="84" text-anchor="middle">Réalisé</text><text x="690" y="84" text-anchor="end">Total</text><text x="826" y="84" text-anchor="end">Clôture</text></g>
  <line x1="24" y1="94" x2="836" y2="94" stroke="${t.border}"/>${rows}<line x1="24" y1="252" x2="836" y2="252" stroke="${t.border}"/>
  <g font-size="13" font-weight="800" fill="${t.title}"><text x="24" y="278">Total</text><text x="221" y="278" text-anchor="middle">${tot["Non réalisé"]}</text><text x="341" y="278" text-anchor="middle">${tot["Reporté"]}</text><text x="461" y="278" text-anchor="middle">${tot["En attente"]}</text><text x="581" y="278" text-anchor="middle">${tot["Réalisé"]}</text><text x="690" y="278" text-anchor="end">${tot.Total}</text><text x="826" y="278" text-anchor="end" fill="${t.blue}">${fmtPct(gPct)}</text></g>
</svg>`;
    },

    "REC-04": (comp, t, code) => {
      const ms = comp.valeurs_actuelles.missions || [];
      const rowH = 34, startY = 82, height = startY + ms.length * rowH + 20, barX = 330, barMaxW = 360;
      const maxTot = Math.max(...ms.map((m) => m.total), 1);
      const rows = ms.map((m, idx) => {
        const y = startY + idx * rowH;
        const wN = (m.nonRealise / maxTot) * barMaxW, wR = (m.reporte / maxTot) * barMaxW, wA = (m.enAttente / maxTot) * barMaxW, wV = (m.realise / maxTot) * barMaxW;
        return `<g id="${code}-row-${idx}"><text x="24" y="${y + 15}" font-size="11.5" font-weight="600" fill="${t.text}">${escXml(truncate(m.mission, 44))}</text><rect x="${barX}" y="${y + 2}" width="${wN.toFixed(1)}" height="18" fill="${t.red}"/><rect x="${(barX + wN).toFixed(1)}" y="${y + 2}" width="${wR.toFixed(1)}" height="18" fill="${t.orange}"/><rect x="${(barX + wN + wR).toFixed(1)}" y="${y + 2}" width="${wA.toFixed(1)}" height="18" fill="${t.blue}"/><rect x="${(barX + wN + wR + wA).toFixed(1)}" y="${y + 2}" width="${wV.toFixed(1)}" height="18" fill="${t.green}"/><text x="${barX + barMaxW + 12}" y="${y + 15}" font-size="11" font-weight="700" fill="${t.title}">${fmtPct(m.taux_realisation_pct)}</text><rect x="752" y="${y + 1}" width="88" height="20" rx="10" fill="${m.critOpen >= 3 ? t.redSoftBg : m.critOpen > 0 ? t.orangeSoftBg : t.zeroBg}"/><text x="796" y="${y + 15}" text-anchor="middle" font-size="10.5" font-weight="700" fill="${m.critOpen >= 3 ? t.redSoftFg : m.critOpen > 0 ? t.orangeSoftFg : t.greenDark}">${m.critOpen} crit. ouv.</text></g>`;
      }).join("\n  ");
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 ${height}" font-family="Arial,Helvetica,sans-serif" data-code="${escXml(code)}" data-id="${escXml(comp.id)}"><rect width="860" height="${height}" rx="12" fill="${t.cardBg}" stroke="${t.border}" stroke-width="1.4"/><text x="24" y="32" font-size="16" font-weight="700" fill="${t.title}">[${escXml(code)}] ${escXml(comp.description_statistique_descriptive.titre)}</text><text x="24" y="52" font-size="11" fill="${t.muted}">Barres empilées triées par criticité ouverte</text>${rows}</svg>`;
    },

    "REC-05": (comp, t, code) => {
      const v = comp.valeurs_actuelles, series = v.series_mensuelles || [];
      const plotX = 58, plotY = 82, plotW = 774, plotH = 190, yBase = plotY + plotH;
      const yTop = Math.ceil(Math.max(10, ...series.map((s) => Math.max(s.echeance_initiale, s.report_accorde, s.realisees_a_echeance))) / 5) * 5;
      const stepX = plotW / Math.max(series.length, 1);
      const pts = [];
      const bars = series.map((s, idx) => {
        const cx = plotX + stepX * (idx + 0.5);
        const hI = (s.echeance_initiale / yTop) * plotH, hR = (s.report_accorde / yTop) * plotH;
        pts.push({ x: cx, y: yBase - (s.realisees_a_echeance / yTop) * plotH });
        return `<g>${hI > 0 ? `<rect x="${(cx - 14).toFixed(1)}" y="${(yBase - hI).toFixed(1)}" width="13" height="${hI.toFixed(1)}" rx="2" fill="${t.blue}"/>` : ""}${hR > 0 ? `<rect x="${(cx + 1).toFixed(1)}" y="${(yBase - hR).toFixed(1)}" width="13" height="${hR.toFixed(1)}" rx="2" fill="${t.orange}"/>` : ""}<text x="${cx.toFixed(1)}" y="${yBase + 18}" text-anchor="middle" font-size="11" font-weight="600" fill="${t.text}">${escXml(s.mois)}</text></g>`;
      }).join("");
      const linePath = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 326" font-family="Arial,Helvetica,sans-serif" data-code="${escXml(code)}" data-id="${escXml(comp.id)}"><rect width="860" height="326" rx="12" fill="${t.cardBg}" stroke="${t.border}" stroke-width="1.4"/><text x="24" y="32" font-size="16" font-weight="700" fill="${t.title}">[${escXml(code)}] ${escXml(comp.description_statistique_descriptive.titre)}</text><text x="24" y="52" font-size="11" fill="${t.muted}">Échéances : ${v.total_echeances_initiales} · Réalisées à date : ${v.total_realisees_a_echeance} · Reports : ${v.total_reports_accordes}</text><line x1="${plotX}" y1="${yBase}" x2="${plotX + plotW}" y2="${yBase}" stroke="${t.border}"/>${bars}<path d="${linePath}" fill="none" stroke="${t.green}" stroke-width="2.6"/>${pts.map((p) => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4" fill="${t.green}"/>`).join("")}</svg>`;
    },

    "REC-06": (comp, t, code) => {
      const v = comp.valeurs_actuelles, dist = v.distribution || [], barX = 248, barMaxW = 470, maxCnt = Math.max(...dist.map((d) => d.count), 1);
      const colors = [t.red, t.orange, t.blue, t.indigo, t.green];
      const rows = dist.map((d, idx) => {
        const y = 92 + idx * 42, w = Math.max(8, (d.count / maxCnt) * barMaxW);
        return `<text x="24" y="${y + 16}" font-size="12.5" font-weight="600" fill="${t.text}">${escXml(d.libelle)}</text><rect x="${barX}" y="${y}" width="${barMaxW}" height="24" rx="6" fill="${t.track}"/><rect x="${barX}" y="${y}" width="${w.toFixed(1)}" height="24" rx="6" fill="${colors[idx] || t.blue}"/><text x="${barX + barMaxW + 14}" y="${y + 16}" font-size="12.5" font-weight="700" fill="${t.title}">${d.count} recos (${d.pct} %)</text>`;
      }).join("");
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 320" font-family="Arial,Helvetica,sans-serif" data-code="${escXml(code)}" data-id="${escXml(comp.id)}"><rect width="860" height="320" rx="12" fill="${t.cardBg}" stroke="${t.border}" stroke-width="1.4"/><text x="24" y="34" font-size="16" font-weight="700" fill="${t.title}">[${escXml(code)}] ${escXml(comp.description_statistique_descriptive.titre)}</text><text x="24" y="54" font-size="11.5" fill="${t.muted}">Avec justificatif : ${v.avec_au_moins_1_document}/${v.total_recommandations} · Sans justificatif : ${v.sans_document}</text>${rows}</svg>`;
    },

    "REC-07": (comp, t, code) => {
      const dirs = comp.valeurs_actuelles.directions || [], rowH = 28, startY = 82, height = startY + dirs.length * rowH + 20, barX = 300, barMaxW = 390, maxTot = Math.max(...dirs.map((d) => d.total), 1);
      const rows = dirs.map((d, idx) => {
        const y = startY + idx * rowH, wR = (d.realise / maxTot) * barMaxW, wO = (d.open / maxTot) * barMaxW;
        return `<text x="24" y="${y + 14}" font-size="11" font-weight="600" fill="${t.text}">${escXml(truncate(d.direction, 40))}</text><rect x="${barX}" y="${y + 2}" width="${wR.toFixed(1)}" height="15" fill="${t.green}"/><rect x="${(barX + wR).toFixed(1)}" y="${y + 2}" width="${wO.toFixed(1)}" height="15" fill="${d.critOpen > 0 ? t.red : t.blue}"/><text x="${barX + wR + wO + 8}" y="${y + 13}" font-size="10.5" font-weight="700" fill="${t.title}">${d.realise}/${d.total} (${fmtPct(d.taux_cloture_pct)})</text><rect x="762" y="${y + 1}" width="78" height="18" rx="9" fill="${d.critOpen >= 2 ? t.redSoftBg : d.critOpen === 1 ? t.orangeSoftBg : t.zeroBg}"/><text x="801" y="${y + 13}" text-anchor="middle" font-size="10" font-weight="700" fill="${d.critOpen >= 2 ? t.redSoftFg : d.critOpen === 1 ? t.orangeSoftFg : t.greenDark}">${d.critOpen} crit.</text>`;
      }).join("");
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 ${height}" font-family="Arial,Helvetica,sans-serif" data-code="${escXml(code)}" data-id="${escXml(comp.id)}"><rect width="860" height="${height}" rx="12" fill="${t.cardBg}" stroke="${t.border}" stroke-width="1.4"/><text x="24" y="32" font-size="16" font-weight="700" fill="${t.title}">[${escXml(code)}] ${escXml(comp.description_statistique_descriptive.titre)}</text><text x="24" y="52" font-size="11" fill="${t.muted}">${dirs.length} directions triées par criticité ouverte</text>${rows}</svg>`;
    },

    "REC-08": (comp, t, code) => {
      const auds = comp.valeurs_actuelles.auditeurs || [], cardW = 194, gap = 14;
      const cards = auds.map((a, idx) => {
        const x = 20 + idx * (cardW + gap), barW = Math.round((a.taux_realisation_pct / 100) * (cardW - 28)), col = a.taux_realisation_pct >= 70 ? t.green : a.taux_realisation_pct >= 45 ? t.blue : t.orange;
        return `<rect x="${x}" y="76" width="${cardW}" height="184" rx="10" fill="${t.subCardBg}" stroke="${t.border}"/><text x="${x + 14}" y="102" font-size="13.5" font-weight="700" fill="${t.title}">${escXml(a.auditor)}</text><text x="${x + 14}" y="138" font-size="26" font-weight="800" fill="${col}">${fmtPct(a.taux_realisation_pct)}</text><rect x="${x + 14}" y="154" width="${cardW - 28}" height="8" rx="4" fill="${t.track}"/><rect x="${x + 14}" y="154" width="${barW}" height="8" rx="4" fill="${col}"/><text x="${x + 14}" y="186" font-size="11.5" fill="${t.text}">Clôturées : ${a.realised}/${a.total}</text><text x="${x + 14}" y="206" font-size="11.5" fill="${t.text}">Revues OK : ${a.reviewed}</text><rect x="${x + 14}" y="220" width="${cardW - 28}" height="24" rx="6" fill="${a.critOpen > 0 ? t.redSoftBg : t.zeroBg}"/><text x="${x + cardW / 2}" y="236" text-anchor="middle" font-size="11" font-weight="700" fill="${a.critOpen > 0 ? t.redSoftFg : t.greenDark}">${a.critOpen} crit. ouverte(s)</text>`;
      }).join("");
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 284" font-family="Arial,Helvetica,sans-serif" data-code="${escXml(code)}" data-id="${escXml(comp.id)}"><rect width="860" height="284" rx="12" fill="${t.cardBg}" stroke="${t.border}" stroke-width="1.4"/><text x="20" y="34" font-size="16" font-weight="700" fill="${t.title}">[${escXml(code)}] ${escXml(comp.description_statistique_descriptive.titre)}</text>${cards}</svg>`;
    },

    "REC-09": (comp, t, code) => {
      const v = comp.valeurs_actuelles, crit = (v.alertes || []).filter((a) => a.severity === "critical").slice(0, 8), tops = (v.top_responsables_a_relancer || []).slice(0, 6), maxO = Math.max(...tops.map((r) => r.openCount), 1);
      const alertRows = crit.map((a, idx) => {
        const y = 104 + idx * 36;
        return `<rect x="20" y="${y}" width="490" height="30" rx="6" fill="${t.subCardBg}" stroke="${t.border}"/><rect x="26" y="${y + 6}" width="112" height="18" rx="4" fill="${t.redSoftBg}"/><text x="82" y="${y + 18}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${t.redSoftFg}">${escXml(a.refRecos)}</text><text x="146" y="${y + 19}" font-size="10.5" font-weight="600" fill="${t.text}">${escXml(truncate(a.responsable + " · " + a.reason, 48))}</text>`;
      }).join("");
      const respRows = tops.map((r, idx) => {
        const y = 108 + idx * 46, w = Math.max(24, Math.round((r.openCount / maxO) * 165));
        return `<text x="536" y="${y}" font-size="11" font-weight="700" fill="${t.title}">${escXml(truncate(r.responsable, 28))}</text><text x="836" y="${y}" text-anchor="end" font-size="10.5" font-weight="700" fill="${t.red}">${r.openCount} ouv. (${r.critOpen} crit.)</text><rect x="536" y="${y + 8}" width="300" height="12" rx="4" fill="${t.track}"/><rect x="536" y="${y + 8}" width="${w}" height="12" rx="4" fill="${t.orange}"/>`;
      }).join("");
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 410" font-family="Arial,Helvetica,sans-serif" data-code="${escXml(code)}" data-id="${escXml(comp.id)}"><rect width="860" height="410" rx="12" fill="${t.cardBg}" stroke="${t.border}" stroke-width="1.4"/><text x="20" y="34" font-size="16" font-weight="700" fill="${t.title}">[${escXml(code)}] ${escXml(comp.description_statistique_descriptive.titre)}</text><text x="20" y="54" font-size="11.5" fill="${t.muted}">Alertes : ${v.total_alertes} (${v.repartition_severite.critical} critiques · ${v.repartition_severite.warning} attente Manager)</text><text x="20" y="88" font-size="12.5" font-weight="700" fill="${t.red}">Alertes Critiques (${crit.length})</text>${alertRows}<text x="536" y="88" font-size="12.5" font-weight="700" fill="${t.title}">Top Responsables à relancer</text>${respRows}</svg>`;
    }
  },
  "plan-audit": {},
  "mission-audit": {}
};

function renderFallbackCardSvg(comp, t, code) {
  const titre = comp.description_statistique_descriptive?.titre || comp.id;
  const nature = comp.nature_statistique_descriptive || "STATISTIQUE DESCRIPTIVE";
  const constats = (comp.description_statistique_descriptive?.constats_cles_initiaux || []).slice(0, 4);
  const lines = constats.map((c, i) => `<text x="28" y="${120 + i * 28}" font-size="12" fill="${t.text}">• ${escXml(truncate(c, 92))}</text>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 250" font-family="Arial,Helvetica,sans-serif" data-code="${escXml(code)}" data-id="${escXml(comp.id)}">
  <rect width="860" height="250" rx="12" fill="${t.cardBg}" stroke="${t.border}" stroke-width="1.4"/>
  <text x="28" y="38" font-size="16" font-weight="700" fill="${t.title}">[${escXml(code)}] ${escXml(titre)}</text>
  <text x="28" y="60" font-size="11.5" font-weight="700" fill="${t.blue}">${escXml(nature)}</text>
  <line x1="28" y1="78" x2="832" y2="78" stroke="${t.border}"/>
  ${lines || `<text x="28" y="120" font-size="12" fill="${t.muted}">Composant enregistré — implémenter le renderer SVG dédié pour ${escXml(code)}.</text>`}
</svg>`;
}

function loadOrInitRegistry(registryPath) {
  if (fs.existsSync(registryPath)) return JSON.parse(fs.readFileSync(registryPath, "utf-8"));
  return { schema_version: "1.0.0", updated_at: new Date().toISOString(), composants: {} };
}

function resolveSelectedComponents(rawFilter, dashboard, dashboardSlug, report) {
  const allEntries = dashboard.composants.map((c) => ({ comp: c, code: getComponentCode(dashboardSlug, c) }));
  if (!rawFilter || rawFilter.trim().toUpperCase() === "TOUS") {
    if (Array.isArray(report?.metadata?.composants_retenus_codes) && report.metadata.composants_retenus_codes.length) {
      const set = new Set(report.metadata.composants_retenus_codes.map((x) => x.toUpperCase()));
      return allEntries.filter((e) => set.has(e.code.toUpperCase()));
    }
    if (Array.isArray(report?.metadata?.composants_retenus_numeros) && report.metadata.composants_retenus_numeros.length) {
      const set = new Set(report.metadata.composants_retenus_numeros);
      return allEntries.filter((e) => set.has(e.comp.numero));
    }
    return allEntries;
  }
  const tokens = rawFilter.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  return allEntries.filter(({ comp, code }) =>
    tokens.includes(code.toLowerCase()) ||
    tokens.includes(String(comp.numero)) ||
    tokens.includes(comp.id.toLowerCase()) ||
    tokens.includes((comp.nature_statistique_descriptive || "").toLowerCase())
  );
}

function generateAndIndexSvgs(dashboard, dashboardSlug, selectedEntries, { svgRootDir, registryPath, theme, useEditedSvg }) {
  const dashSvgDir = path.join(svgRootDir, dashboardSlug);
  fs.mkdirSync(dashSvgDir, { recursive: true });
  const t = SVG_THEMES[theme] || SVG_THEMES.light;
  const registry = loadOrInitRegistry(registryPath);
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
    } else {
      svgText = renderer(comp, t, code);
      fs.writeFileSync(filePath, svgText, "utf-8");
    }

    const vb = svgText.match(/viewBox="0\s+0\s+(\d+)\s+(\d+)"/i);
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
        children: keys.map((k) => new TableCell({
          shading: { type: ShadingType.CLEAR, fill: "0F172A" },
          borders,
          margins: { top: 80, bottom: 80, left: 100, right: 100 },
          children: [new Paragraph({ children: [new TextRun({ text: k.replace(/_/g, " ").toUpperCase(), bold: true, size: 16, color: "FFFFFF" })] })]
        }))
      }),
      ...rows.map((row, idx) => new TableRow({
        children: keys.map((k) => {
          const raw = row[k];
          const val = Array.isArray(raw) ? raw.join(", ") : raw ?? "—";
          return new TableCell({
            shading: { type: ShadingType.CLEAR, fill: idx % 2 === 1 ? "F8FAFC" : "FFFFFF" },
            borders,
            margins: { top: 70, bottom: 70, left: 100, right: 100 },
            children: [new Paragraph({ children: [new TextRun({ text: String(val), size: 17, color: "1E293B" })] })]
          });
        })
      }))
    ]
  });
}

function bullets(items, color = "1E293B", prefix = "• ") {
  return (items || []).map((t) => new Paragraph({
    spacing: { after: 80 },
    indent: { left: 260 },
    children: [new TextRun({ text: prefix, bold: true, size: 20, color }), new TextRun({ text: t, size: 20, color: "1E293B" })]
  }));
}

async function buildDocxReport(report, resolution, outPath) {
  const meta = report.metadata;
  const synth = report.synthese_executive;
  const activeCodes = [...resolution.svgByCode.keys()];
  const children = [
    new Paragraph({ spacing: { before: 800, after: 120 }, children: [new TextRun({ text: "DIRECTION DE L'AUDIT INTERNE · RAPPORT AUTOMATISÉ N8N", bold: true, size: 20, color: "0284C7" })] }),
    new Paragraph({ spacing: { after: 200 }, children: [new TextRun({ text: meta.titre, bold: true, size: 40, color: "0F172A" })] }),
    new Paragraph({ spacing: { after: 300 }, children: [new TextRun({ text: meta.sous_titre || "", size: 22, color: "475569" })] }),
    new Paragraph({ spacing: { after: 200 }, children: [new TextRun({ text: "VERDICT GLOBAL : ", bold: true, size: 22, color: "0F172A" }), new TextRun({ text: synth?.verdict_global || "N/A", bold: true, size: 22, color: "DC2626" })] }),
    new Paragraph({ spacing: { after: 200 }, children: [new TextRun({ text: `Composants SVG intégrés : ${activeCodes.join(", ")}`, size: 19, color: "475569" })] }),
    new Paragraph({ children: [new PageBreak()] }),
    new Paragraph({ heading: HeadingLevel.HEADING_1, spacing: { after: 140 }, children: [new TextRun({ text: "Synthèse Exécutive", bold: true, size: 28, color: "0F172A" })] }),
    ...bullets(synth?.points_cles, "0284C7", "▸ ")
  ];

  for (const ch of report.chapitres || []) {
    const codesInCh = resolveChapterCodesFromN8n(ch, resolution);
    if (codesInCh.length === 0) continue;

    children.push(
      new Paragraph({ children: [new PageBreak()] }),
      new Paragraph({ heading: HeadingLevel.HEADING_1, spacing: { after: 80 }, children: [new TextRun({ text: `Chapitre ${ch.numero_chapitre} — ${ch.titre_chapitre}`, bold: true, size: 26, color: "0F172A" })] }),
      new Paragraph({ spacing: { after: 140 }, children: [new TextRun({ text: `Composants : [${codesInCh.join(", ")}] · ${ch.axe_thematique || ""}`, italics: true, size: 19, color: "475569" })] }),
      new Paragraph({ spacing: { after: 160 }, children: [new TextRun({ text: ch.justification_regroupement_par_metriques || "", size: 19, color: "334155" })] })
    );

    for (const code of codesInCh) {
      const svgInfo = resolution.svgByCode.get(code);
      const pngBuf = await sharp(Buffer.from(svgInfo.svgText), { density: 200 }).resize({ width: 1700 }).png().toBuffer();
      const targetW = 620;
      const targetH = Math.round((svgInfo.vbH / svgInfo.vbW) * targetW);
      children.push(
        new Paragraph({ spacing: { before: 120, after: 60 }, children: [new TextRun({ text: `[${code}] ${svgInfo.titre}`, bold: true, size: 19, color: "0F172A" })] }),
        new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 160 }, children: [new ImageRun({ type: "png", data: pngBuf, transformation: { width: targetW, height: targetH } })] })
      );
    }

    for (const [k, rows] of Object.entries(ch.tableaux_et_metriques_consolides || {})) {
      const tbl = buildDynamicDocxTable(rows);
      if (tbl) {
        children.push(new Paragraph({ spacing: { before: 120, after: 60 }, children: [new TextRun({ text: k.replace(/_/g, " ").toUpperCase(), bold: true, size: 18, color: "475569" })] }), tbl);
      }
    }

    const com = ch.commentaire_analytique_croise || {};
    if (com.signaux_positifs?.length) children.push(new Paragraph({ spacing: { before: 140, after: 50 }, children: [new TextRun({ text: "Signaux positifs", bold: true, size: 20, color: "15803D" })] }), ...bullets(com.signaux_positifs, "15803D", "✔ "));
    if (com.points_vigilance?.length) children.push(new Paragraph({ spacing: { before: 120, after: 50 }, children: [new TextRun({ text: "Points de vigilance", bold: true, size: 20, color: "B45309" })] }), ...bullets(com.points_vigilance, "B45309", "▲ "));
    if (com.alertes_critiques?.length) children.push(new Paragraph({ spacing: { before: 120, after: 50 }, children: [new TextRun({ text: "Alertes critiques", bold: true, size: 20, color: "DC2626" })] }), ...bullets(com.alertes_critiques, "DC2626", "⚠ "));
    if (ch.decisions_et_actions_chapitre?.length) children.push(new Paragraph({ spacing: { before: 120, after: 50 }, children: [new TextRun({ text: "Décisions & Actions", bold: true, size: 20, color: "0F172A" })] }), ...bullets(ch.decisions_et_actions_chapitre, "0284C7", "→ "));
  }

  if (report.plan_actions_consolide?.length) {
    children.push(
      new Paragraph({ children: [new PageBreak()] }),
      new Paragraph({ heading: HeadingLevel.HEADING_1, spacing: { after: 140 }, children: [new TextRun({ text: "Plan d'Actions Consolidé", bold: true, size: 26, color: "0F172A" })] }),
      buildDynamicDocxTable(report.plan_actions_consolide)
    );
  }

  const doc = new Document({
    sections: [{
      headers: { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: meta.titre, size: 16, color: "64748B" })] })] }) },
      footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: "Page ", size: 16, color: "64748B" }), new TextRun({ children: [PageNumber.CURRENT], size: 16, color: "64748B" }), new TextRun({ text: " / ", size: 16, color: "64748B" }), new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16, color: "64748B" })] })] }) },
      children
    }]
  });

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, await Packer.toBuffer(doc));
}

async function main() {
  const args = parseArgs(process.argv);
  const dashboard = JSON.parse(fs.readFileSync(args.dashboard, "utf-8"));
  const report = fs.existsSync(args.report) ? JSON.parse(fs.readFileSync(args.report, "utf-8")) : null;
  const dashboardSlug = inferDashboardSlug(dashboard, report, args.dashboardId);
  const selected = resolveSelectedComponents(args.composants, dashboard, dashboardSlug, report);

  const resolution = generateAndIndexSvgs(dashboard, dashboardSlug, selected, {
    svgRootDir: args.svgRootDir,
    registryPath: args.registryPath,
    theme: args.theme,
    useEditedSvg: args.useEditedSvg
  });

  if (args.onlySvg) return;
  if (!report) throw new Error(`JSON de rapport introuvable : ${args.report}`);
  await buildDocxReport(report, resolution, args.out);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});