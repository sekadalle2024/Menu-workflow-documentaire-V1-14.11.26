import { escXml, fmtNum, fmtPct, truncate } from "./svg_utils.mjs";

export const EXECUTION_PLAN_RENDERERS = {
  // EXE-01 : Bandeau KPI d'Exécution & Charge temps réel (6 cartes)
  "EXE-01": (comp, t, code) => {
    const v = comp.valeurs_actuelles;
    const ecartCol = v.ecart_cumule_heures > 0 ? t.red : t.green;
    const ecartStr = v.ecart_cumule_heures > 0 ? `+${fmtNum(v.ecart_cumule_heures)}h` : `${fmtNum(v.ecart_cumule_heures)}h`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 320" font-family="Arial,Helvetica,sans-serif" data-code="${escXml(code)}" data-id="${escXml(comp.id)}">
  <rect width="860" height="320" rx="12" fill="${t.canvas}" stroke="${t.border}" stroke-width="1.2"/>
  <g id="${code}-header">
    <text x="20" y="32" font-size="15.5" font-weight="700" fill="${t.title}">[${escXml(code)}] ${escXml(comp.description_statistique_descriptive.titre)}</text>
    <text x="840" y="32" text-anchor="end" font-size="11" fill="${t.muted}">Régime 08h/j · ${v.taches_totales} tâches consolidées</text>
  </g>
  <g id="${code}-kpi-avancement">
    <rect x="20" y="48" width="266" height="114" rx="10" fill="${t.cardBg}" stroke="${t.border}"/>
    <text x="34" y="70" font-size="11.5" font-weight="600" fill="${t.muted}">Avancement du plan</text>
    <text x="34" y="114" font-size="28" font-weight="800" fill="${t.blue}">${v.avancement_plan_pct}%</text>
    <text x="108" y="114" font-size="13" font-weight="600" fill="${t.muted}">${v.taches_cloturees}/${v.taches_totales}</text>
    <rect x="34" y="132" width="238" height="8" rx="4" fill="${t.track}"/>
    <rect x="34" y="132" width="${Math.round((Math.min(100, v.avancement_plan_pct) / 100) * 238)}" height="8" rx="4" fill="${t.blue}"/>
  </g>
  <g id="${code}-kpi-heures">
    <rect x="297" y="48" width="266" height="114" rx="10" fill="${t.cardBg}" stroke="${t.border}"/>
    <text x="311" y="70" font-size="11.5" font-weight="600" fill="${t.muted}">Heures réelles / planifiées</text>
    <text x="311" y="114" font-size="24" font-weight="800" fill="${t.title}">${fmtNum(v.heures_reelles)}h</text>
    <text x="418" y="114" font-size="13" fill="${t.muted}">/ ${v.heures_planifiees}h</text>
    <text x="311" y="146" font-size="11" fill="${t.muted}">${fmtPct((v.heures_reelles / Math.max(v.heures_planifiees, 1)) * 100)} consommées</text>
  </g>
  <g id="${code}-kpi-ecart">
    <rect x="574" y="48" width="266" height="114" rx="10" fill="${t.cardBg}" stroke="${t.border}"/>
    <text x="588" y="70" font-size="11.5" font-weight="600" fill="${t.muted}">Écart cumulé net</text>
    <text x="588" y="114" font-size="28" font-weight="800" fill="${ecartCol}">${escXml(ecartStr)}</text>
    <text x="588" y="146" font-size="11" font-weight="600" fill="${ecartCol}">${v.ecart_cumule_heures <= 0 ? "Sous enveloppe prévisionnelle" : "Dépassement budgétaire"}</text>
  </g>
  <g id="${code}-kpi-cripp">
    <rect x="20" y="176" width="266" height="114" rx="10" fill="${t.cardBg}" stroke="${t.border}"/>
    <text x="34" y="198" font-size="11.5" font-weight="600" fill="${t.muted}">Conformité normes CRIPP</text>
    <text x="34" y="242" font-size="28" font-weight="800" fill="${t.green}">${v.conformite_cripp_pct}%</text>
    <text x="34" y="274" font-size="11" fill="${t.muted}">Référentiel méthodologique respecté</text>
  </g>
  <g id="${code}-kpi-blocages">
    <rect x="297" y="176" width="266" height="114" rx="10" fill="${t.cardBg}" stroke="${t.border}"/>
    <text x="311" y="198" font-size="11.5" font-weight="600" fill="${t.muted}">Tâches bloquées</text>
    <text x="311" y="242" font-size="28" font-weight="800" fill="${v.taches_bloquees > 0 ? t.red : t.green}">${v.taches_bloquees}</text>
    <text x="311" y="274" font-size="11" fill="${t.muted}">Aucun blocage critique signalé</text>
  </g>
  <g id="${code}-kpi-etp">
    <rect x="574" y="176" width="266" height="114" rx="10" fill="${t.cardBg}" stroke="${t.border}"/>
    <text x="588" y="198" font-size="11.5" font-weight="600" fill="${t.muted}">Renfort estimé (fenêtre 10j)</text>
    <text x="588" y="242" font-size="26" font-weight="800" fill="${t.orange}">+${fmtNum(v.renfort_etp_requis)} ETP</text>
    <text x="588" y="274" font-size="11" fill="${t.muted}">Étalement ou capacité requise</text>
  </g>
</svg>`;
  },

  // EXE-02 : Diagramme de Gantt Quotidien & Surcharges par auditeur
  "EXE-02": (comp, t, code) => {
    const v = comp.valeurs_actuelles;
    const grps = v.groupes_auditeurs || [];
    const rowH = 44;
    const startY = 104;
    const height = startY + grps.length * rowH + 20;
    const barX = 270;
    const barMaxW = 340;
    const maxHours = Math.max(...grps.map((g) => Math.max(g.planned, g.actual)), 1);
    const rows = grps
      .map((g, idx) => {
        const y = startY + idx * rowH;
        const wP = (g.planned / maxHours) * barMaxW;
        const wA = (g.actual / maxHours) * barMaxW;
        const varCol = g.variance > 0 ? t.red : t.green;
        const varStr = g.variance > 0 ? `+${fmtNum(g.variance)}h` : `${fmtNum(g.variance)}h`;
        return `<g id="${code}-aud-${idx}"><text x="24" y="${y + 16}" font-size="11.5" font-weight="700" fill="${t.title}">${escXml(truncate(g.label, 28))}</text><text x="24" y="${y + 32}" font-size="10" fill="${t.muted}">${g.count} tâches</text><rect x="${barX}" y="${y + 6}" width="${wP.toFixed(1)}" height="11" rx="3" fill="${t.track}"/><rect x="${barX}" y="${y + 20}" width="${wA.toFixed(1)}" height="11" rx="3" fill="${g.variance > 0 ? t.orange : t.blue}"/><text x="740" y="${y + 20}" text-anchor="end" font-size="11" font-weight="600" fill="${t.text}">${fmtNum(g.actual)}h / ${g.planned}h</text><text x="836" y="${y + 20}" text-anchor="end" font-size="11.5" font-weight="800" fill="${varCol}">${escXml(varStr)}</text></g>`;
      })
      .join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 ${height}" font-family="Arial,Helvetica,sans-serif" data-code="${escXml(code)}" data-id="${escXml(comp.id)}">
  <rect width="860" height="${height}" rx="12" fill="${t.cardBg}" stroke="${t.border}" stroke-width="1.4"/>
  <g id="${code}-header"><text x="24" y="34" font-size="16" font-weight="700" fill="${t.title}">[${escXml(code)}] ${escXml(comp.description_statistique_descriptive.titre)}</text><text x="24" y="54" font-size="11.5" fill="${t.muted}">${v.total_taches} tâches · ${v.surcharges_fenetre_courante} surcharge(s) sur fenêtre 10 jours ouvrés</text></g>
  <g id="${code}-legend" font-size="10.5" fill="${t.muted}">
    <rect x="590" y="24" width="12" height="10" rx="2" fill="${t.track}"/><text x="606" y="33">Planifié</text>
    <rect x="666" y="24" width="12" height="10" rx="2" fill="${t.blue}"/><text x="682" y="33">Pointé (-h)</text>
    <rect x="758" y="24" width="12" height="10" rx="2" fill="${t.orange}"/><text x="774" y="33">Pointé (+h)</text>
  </g>
  <rect x="20" y="68" width="820" height="26" rx="6" fill="${t.headBg}"/>
  <g id="${code}-cols" font-size="10.5" font-weight="700" fill="${t.headFg}"><text x="28" y="85">Auditeur &amp; Volume</text><text x="${barX}" y="85">Heures planifiées vs pointées</text><text x="740" y="85" text-anchor="end">Réel / Prév.</text><text x="836" y="85" text-anchor="end">Écart</text></g>
  <g id="${code}-rows">${rows}</g>
</svg>`;
  },

  // EXE-03 : Pilotage Manager, CRIPP & Arbitrage Capacitaire (+ETP)
  "EXE-03": (comp, t, code) => {
    const v = comp.valeurs_actuelles;
    const capW = Math.max(18, Math.round((v.capacite_disponible_heures / Math.max(v.charge_projetee_heures, 1)) * 780));
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 310" font-family="Arial,Helvetica,sans-serif" data-code="${escXml(code)}" data-id="${escXml(comp.id)}">
  <rect width="860" height="310" rx="12" fill="${t.canvas}" stroke="${t.border}" stroke-width="1.2"/>
  <g id="${code}-header">
    <text x="20" y="32" font-size="15.5" font-weight="700" fill="${t.title}">[${escXml(code)}] ${escXml(comp.description_statistique_descriptive.titre)}</text>
    <text x="840" y="32" text-anchor="end" font-size="11" fill="${t.muted}">Fenêtre simulée : 4 ETP × 10j × 08h/j</text>
  </g>
  <g id="${code}-bars">
    <rect x="20" y="50" width="820" height="106" rx="10" fill="${t.cardBg}" stroke="${t.border}"/>
    <text x="36" y="74" font-size="12" font-weight="700" fill="${t.text}">Capacité fenêtre (320h) vs Charge annuelle projetée (${fmtNum(v.charge_projetee_heures)}h)</text>
    <text x="824" y="74" text-anchor="end" font-size="13" font-weight="800" fill="${t.red}">Utilisation : ${v.taux_utilisation_pct}%</text>
    <text x="36" y="98" font-size="10.5" fill="${t.muted}">Capacité 10j</text>
    <rect x="130" y="88" width="694" height="12" rx="4" fill="${t.track}"/>
    <rect x="130" y="88" width="${Math.min(694, capW)}" height="12" rx="4" fill="${t.green}"/>
    <text x="36" y="128" font-size="10.5" fill="${t.muted}">Charge totale</text>
    <rect x="130" y="118" width="694" height="12" rx="4" fill="${t.red}"/>
  </g>
  <g id="${code}-kpis">
    <rect x="20" y="170" width="262" height="90" rx="10" fill="${t.cardBg}" stroke="${t.border}"/>
    <text x="34" y="194" font-size="11.5" font-weight="600" fill="${t.muted}">Déficit capacitaire</text>
    <text x="34" y="232" font-size="24" font-weight="800" fill="${t.red}">-${fmtNum(v.deficit_heures)}h</text>
    <text x="34" y="250" font-size="10.5" fill="${t.muted}">${v.taches_en_depassement} tâches en dépassement</text>
    <rect x="296" y="170" width="268" height="90" rx="10" fill="${t.cardBg}" stroke="${t.border}"/>
    <text x="310" y="194" font-size="11.5" font-weight="600" fill="${t.muted}">Renfort théorique (+ETP)</text>
    <text x="310" y="232" font-size="24" font-weight="800" fill="${t.orange}">+${fmtNum(v.renfort_etp_recommande)} ETP</text>
    <text x="310" y="250" font-size="10.5" fill="${t.muted}">Ou étalement sur plusieurs quinzaines</text>
    <rect x="578" y="170" width="262" height="90" rx="10" fill="${t.cardBg}" stroke="${t.border}"/>
    <text x="592" y="194" font-size="11.5" font-weight="600" fill="${t.muted}">Assurance Qualité CRIPP</text>
    <text x="592" y="232" font-size="24" font-weight="800" fill="${t.green}">${v.conformite_cripp_pct}%</text>
    <text x="592" y="250" font-size="10.5" fill="${t.muted}">${v.cripp_conformes} évaluations conformes</text>
  </g>
  <g id="${code}-note">
    <text x="20" y="288" font-size="10.5" fill="${t.muted}">${escXml(truncate(v.justification, 118))}</text>
  </g>
</svg>`;
  },

  // EXE-04 : Dashboard d'Évaluation Annuelle des Auditeurs (Scorecards /100)
  "EXE-04": (comp, t, code) => {
    const v = comp.valeurs_actuelles;
    const auds = v.auditeurs || [];
    const cardW = 154;
    const gap = 12;
    const cards = auds
      .map((a, idx) => {
        const x = 20 + idx * (cardW + gap);
        const col = a.score >= 85 ? t.green : t.blue;
        const varCol = a.variance > 0 ? t.red : t.green;
        const varStr = a.variance > 0 ? `+${fmtNum(a.variance)}h` : `${fmtNum(a.variance)}h`;
        const barW = Math.round((Math.min(100, a.score) / 100) * (cardW - 24));
        return `<g id="${code}-card-${idx}"><rect x="${x}" y="74" width="${cardW}" height="214" rx="10" fill="${t.subCardBg}" stroke="${t.border}"/><text x="${x + 12}" y="98" font-size="13.5" font-weight="800" fill="${t.title}">${escXml(a.auditor)}</text><text x="${x + 12}" y="114" font-size="9.5" fill="${t.muted}">${escXml(truncate(a.role, 20))}</text><text x="${x + 12}" y="150" font-size="26" font-weight="800" fill="${col}">${a.score}<tspan font-size="12" fill="${t.muted}">/100</tspan></text><rect x="${x + 12}" y="162" width="${cardW - 24}" height="7" rx="3.5" fill="${t.track}"/><rect x="${x + 12}" y="162" width="${barW}" height="7" rx="3.5" fill="${col}"/><text x="${x + 12}" y="190" font-size="10" font-weight="700" fill="${col}">${escXml(truncate(a.rating, 21))}</text><text x="${x + 12}" y="214" font-size="10.5" fill="${t.text}">Tâches : ${a.done}/${a.total}</text><text x="${x + 12}" y="232" font-size="10.5" fill="${t.text}">Efficience : ${a.eff}%</text><text x="${x + 12}" y="250" font-size="10.5" fill="${t.text}">CRIPP : ${a.cripp}%</text><rect x="${x + 12}" y="260" width="${cardW - 24}" height="20" rx="5" fill="${a.variance > 0 ? t.redSoftBg : t.greenSoftBg}"/><text x="${x + cardW / 2}" y="274" text-anchor="middle" font-size="10" font-weight="700" fill="${varCol}">${escXml(varStr)} d'écart</text></g>`;
      })
      .join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 308" font-family="Arial,Helvetica,sans-serif" data-code="${escXml(code)}" data-id="${escXml(comp.id)}">
  <rect width="860" height="308" rx="12" fill="${t.cardBg}" stroke="${t.border}" stroke-width="1.4"/>
  <g id="${code}-header"><text x="20" y="34" font-size="16" font-weight="700" fill="${t.title}">[${escXml(code)}] ${escXml(comp.description_statistique_descriptive.titre)}</text><text x="20" y="54" font-size="11.5" fill="${t.muted}">${v.nombre_auditeurs} auditeurs évalués sur score /100 (exécution, efficience, écart horaire, CRIPP)</text></g>
  <g id="${code}-cards">${cards}</g>
</svg>`;
  }
};
