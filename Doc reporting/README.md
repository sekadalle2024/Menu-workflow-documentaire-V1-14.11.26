# Doc reporting — Pipeline Automatisé Multi-Dashboards (JSON → SVG → n8n → DOCX)

Ce dossier regroupe l'ensemble de la chaîne automatisée d'export statistique, de modélisation vectorielle SVG par composant, d'analyse LLM via n8n et de compilation de rapports Word (`.docx`) avec graphiques vectoriels intégrés en haute définition (`220 DPI`).

## 1. Architecture du dossier

| Dossier / Fichier | Rôle |
|---|---|
| `dashboards/*.json` | Exports JSON structurés selon les **statistiques descriptives** pour chacun des **5 dashboards** (`suivi-recos`, `plan-audit`, `mission-audit`, `execution-plan`, `recos-synthese`). |
| `renderers/*.mjs` | Renderers SVG modulaires et éditables par composant (`REC-01..09`, `PLN-01..07`, `MSN-01..03`, `EXE-01..04`, `RCD-01..04`) avec groupes `<g id="...">`, textes non vectorisés et thèmes `light` / `dark`. |
| `svg/<dashboard_id>/<CODE>_<id>.svg` | 27 fichiers SVG autonomes générés pour édition manuelle éventuelle (Figma / Inkscape / Illustrator). |
| `svg/svg_registry.json` | Registre central liant chaque `code_svg` à son `dashboard_id`, `composant_id`, `svg_path` et `viewBox`. |
| `prompts/prompt_agent_analyst_n8n.md` | Prompt système & utilisateur complet pour l'Agent Analyst n8n (filtrage `[Composant]`, regroupement dynamique par métriques, traçabilité SVG). |
| `workflows/n8n_doc_reporting_workflow.json` | Workflow n8n importable (Webhook → Context JSON/Registre → Agent LLM → `generate_doc_report.mjs` → Réponse binaire `.docx`). |
| `generate_doc_report.mjs` | Orchestrateur CLI multi-dashboards (`--only-svg`, `--use-edited-svg`, `--composants=`, `--theme=light|dark`). |
| `exemples/*.json` & `output/*.docx` | Exemples initiaux complets (globaux et filtrés) et rapports Word compilés avec leurs visuels PNG embarqués. |

## 2. Codes SVG par dashboard (27 composants)

- **`suivi-recos`** (`REC-01` à `REC-09`) : Suivi des Recommandations d'Audit (Exercice 2025 vs 2024).
- **`plan-audit`** (`PLN-01` à `PLN-07`) : Dashboard Pilotage & Gantt Plan annuel d'audit (Exercice 2026).
- **`mission-audit`** (`MSN-01` à `MSN-03`) : Tableau de bord & Gantt d'avancement des travaux Workflows.
- **`execution-plan`** (`EXE-01` à `EXE-04`) : Pilotage Quotidien 08h/j, Capacité (+ETP) & Évaluation Auditeurs.
- **`recos-synthese`** (`RCD-01` à `RCD-04`) : Tableau Synthèse Recos par Statut, Risque, Cycle & Direction.

## 3. Commandes CLI utiles

```bash
# 1) Générer uniquement les SVG éditables et mettre à jour svg_registry.json
node "Doc reporting/generate_doc_report.mjs" --dashboard-id=plan-audit --only-svg

# 2) Compiler un rapport Word (.docx) complet depuis le JSON Analyst
node "Doc reporting/generate_doc_report.mjs" \
  --dashboard-id=plan-audit \
  --report="Doc reporting/exemples/EXEMPLE_RAPPORT_PLAN_AUDIT.json" \
  --out="Doc reporting/output/Rapport_Plan_Audit_2026.docx"

# 3) Filtrer strictement sur un sous-ensemble de [Composant] et réutiliser des SVG modifiés
node "Doc reporting/generate_doc_report.mjs" \
  --dashboard-id=plan-audit \
  --report="Doc reporting/exemples/EXEMPLE_RAPPORT_PLAN_AUDIT_PARTIEL_PLN01_PLN03.json" \
  --composants="PLN-01, PLN-03" \
  --use-edited-svg \
  --out="Doc reporting/output/Rapport_Plan_Audit_Partiel_PLN01_PLN03.docx"
```
