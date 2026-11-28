# Mémo Technique — Librairies Dashboard & Visualisation de Données (React / TypeScript)

**Date** : 27 novembre 2026  
**Projet** : AuditDossier / E-audit  
**Environnement cible** : React `19.0.1` · TypeScript · Vite · Tailwind CSS  

---

## 1. Vue d'ensemble & État d'installation dans le projet

Ce mémo recense les 5 librairies sélectionnées pour l'implémentation de tableaux de bord analytiques (KPI, suivi des recommandations, cartographie des risques, plan d'audit, analyses CAATs) ainsi que leur statut actuel dans `package.json` :

| # | Librairie | Statut actuel (`package.json`) | Paquets installés |
|---|-----------|--------------------------------|-------------------|
| 1 | **Recharts** | Installée | `recharts ^3.11.0` |
| 2 | **Apache ECharts** | Installée | `echarts ^6.1.0`, `echarts-for-react ^3.1.0` |
| 3 | **Chart.js** | Installée | `chart.js ^4.6.1`, `react-chartjs-2 ^5.3.1` |
| 4 | **Nivo** | Installée | `@nivo/core`, `@nivo/bar`, `@nivo/line`, `@nivo/pie`, `@nivo/heatmap`, `@nivo/treemap`, `@nivo/sankey` (`^0.99.0`) |
| 5 | **D3.js** | Installée | `d3 ^7.9.2`, `@types/d3 ^7.4.3` |

---

## 2. Fiches détaillées des librairies

### 1. Recharts *(déjà installée)*
- **Description** : Librairie de graphiques la plus populaire et idiomatique en React. Repose sur des composants SVG déclaratifs (`ResponsiveContainer`, `BarChart`, `LineChart`, `AreaChart`, `PieChart`, `Tooltip`).
- **Points forts** :
  - API 100 % composants JSX React, très lisible et facile à maintenir.
  - Responsive natif via `<ResponsiveContainer>`.
  - Très adaptée aux dashboards SaaS, KPI de suivi et courbes temporelles.
- **Limites** : Moins adaptée au rendu de dizaines de milliers de points simultanés (car rendu SVG).
- **Vérification / installation** :
  ```bash
  # Déjà présente dans package.json (recharts ^3.11.0)
  npm install recharts
  ```
- **Cas d'usage recommandés dans E-audit** : Tableaux de bord de suivi des recommandations, avancement des missions par phase, évolution mensuelle des constats.

---

### 2. Apache ECharts *(via `echarts-for-react` — à installer)*
- **Description** : Moteur de visualisation d'entreprise très complet développé par Apache, capable de basculer entre **Canvas** et **SVG**.
- **Points forts** :
  - Excellente tenue sur de très gros volumes de données (extractions CAATs, journaux comptables, séries volumineuses).
  - Grande richesse de visualisations : jauges de criticité, heatmaps de risques, cartes géographiques, graphiques combinés barres + courbes, zoom/dataZoom, légendes interactives et export PNG/SVG intégré.
- **Limites** : Configuration basée sur un objet `option` volumineux (moins "JSX-natif" que Recharts) et poids de bundle plus élevé si non importé en tree-shaking (`echarts/core`).
- **Commande d'installation** :
  ```bash
  npm install echarts echarts-for-react
  ```
- **Note React 19 / TypeScript** : Si un avertissement `peerDependencies` apparaît avec `echarts-for-react` sous React 19, vérifier la compatibilité ou utiliser un wrapper `useRef` + `echarts.init()` directement sur un `<div>` avec `echarts` seul (0 dépendance wrapper, contrôle total et typage officiel `echarts.EChartsOption`).
- **Cas d'usage recommandés dans E-audit** : Dashboards direction générale / Comité d'audit, matrices risques/criticité, jauges d'avancement du plan annuel d'audit, analyses volumétriques CAATs.

---

### 3. Chart.js *(via `react-chartjs-2` — déjà installée)*
- **Description** : Librairie légère et rapide exploitant le rendu **HTML5 Canvas**, enveloppée pour React par `react-chartjs-2`.
- **Points forts** :
  - Très simple à configurer pour les graphiques standards (barres, lignes, courbes empilées, anneaux/camemberts, radars).
  - Performante grâce au Canvas et bien intégrée avec le thème de marque (couleurs dynamiques).
- **Limites** : Personnalisation DOM des infobulles ou interactions très complexes plus contrainte qu'en SVG (D3/Nivo).
- **Vérification / installation** :
  ```bash
  # Déjà présentes dans package.json (chart.js ^4.6.1 et react-chartjs-2 ^5.3.1)
  npm install chart.js react-chartjs-2
  ```
- **Cas d'usage recommandés dans E-audit** : Graphiques rapides embarqués dans les exports PDF/états, répartitions de statuts (Fait / En cours / Échu), graphiques radars de maturité de contrôle interne.

---

### 4. Nivo *(à installer)*
- **Description** : Suite modulaire construite au-dessus de D3 et React, reconnue pour son esthétique soignée, ses transitions fluides et sa prise en charge **SVG / Canvas / HTML**.
- **Points forts** :
  - Graphiques avancés prêts à l'emploi : **Treemap** (poids des risques par cycle), **Heatmap** (probabilité × impact), **Sankey** (flux financiers ou workflow), **Calendrier** (charge plan d'audit).
  - Thème visuel homogène et animations intégrées (`@react-spring`).
- **Limites** : Chaque type de graphique correspond à un package distinct ; attention à la compatibilité `peerDependencies` avec React 19 selon les versions des modules `@nivo/*`.
- **Commande d'installation (sélection modulaire recommandée)** :
  ```bash
  npm install @nivo/core @nivo/bar @nivo/line @nivo/pie @nivo/heatmap @nivo/treemap @nivo/sankey
  ```
- **Cas d'usage recommandés dans E-audit** : Cartographie thermique des risques (Heatmap 4×4 / 5×5), Treemap des expositions par processus audité, diagramme de flux de trésorerie ou de couverture des contrôles.

---

### 5. D3.js *(déjà installée)*
- **Description** : Librairie bas niveau de référence pour les visualisations sur mesure complexes et les calculs géométriques/statistiques en SVG, Canvas ou HTML.
- **Points forts** :
  - Liberté totale : aucune contrainte visuelle ou structurelle.
  - Utile à la fois pour le rendu pur et comme boîte à outils mathématique (`d3-scale`, `d3-hierarchy`, `d3-force`, `d3-shape`).
- **Limites** : Courbe d'apprentissage plus élevée et temps de développement plus long pour un graphique standard ; en React, privilégier les calculs D3 dans React (SVG JSX) plutôt que la manipulation impérative du DOM.
- **Vérification / installation** :
  ```bash
  # Déjà présentes dans package.json (d3 ^7.9.2 et @types/d3 ^7.4.3)
  npm install d3
  npm install -D @types/d3
  ```
- **Cas d'usage recommandés dans E-audit** : Graphes relationnels (liens Risques ↔ Contrôles ↔ Procédures ↔ Recommandations), organigrammes interactifs de processus, visualisations sur mesure.

---

## 3. Commande globale pour installer uniquement ce qui manque

Si vous souhaitez compléter le projet avec **Apache ECharts** et **Nivo** (les trois autres étant déjà installées) :

```bash
npm install echarts echarts-for-react @nivo/core @nivo/bar @nivo/line @nivo/pie @nivo/heatmap @nivo/treemap
```

> **Conseil d'architecture** :
> - Utiliser **Recharts** ou **Chart.js** (déjà installées) pour 80 % des KPI et graphiques standards afin de garder un bundle léger.
> - Ajouter **Apache ECharts** en priorité si vous avez besoin de **jauges, heatmaps riches, zoom temporel et gros volumes de données (CAATs)** avec export image natif.
> - Réserver **Nivo** aux visualisations visuellement avancées (Treemap, Sankey, Heatmap thématique) et **D3.js** aux graphes relationnels sur mesure.
