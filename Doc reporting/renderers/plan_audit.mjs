import { donutArcPath, escXml, fmtNum, fmtPct, truncate } from "./svg_utils.mjs";

export const PLAN_AUDIT_RENDERERS = {
  // PLN-01 : Bandeau KPI de Pilotage du Plan annuel (4 cartes)
  "PLN-01": (comp, t, code) => {
    const v = comp.valeurs_actuelles;
    const ecartCol = v.ecart_moyen_planning_jours > 0 ? t.red : v.ecart_moyen_planning_jours < 0 ? t.blue : t.green;
    const ecartStr = v.ecart_moyen_planning_jours > 0 ? `+${fmtNum(v.ecart_moyen_planning_jours)} j` : `${fmtNum(v.ecart_moyen_planning_jours)} j`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 240" font-family="Arial,Helvetica,sans-serif" data-code="${escXml(code)}" data-id="${escXml(comp.id)}">
  <rect width="860" height="240" rx="12" fill="${t.canvas}" stroke="${t.border}" stroke-width="1.2"/>
  <g id="${code}-header">
    <text x="20" y="32" font-size="15.5" font-weight="700" fill="${t.title}">[${escXml(code)}] ${escXml(comp.description_statistique_descriptive.titre)}</text>
    <text x="840" y="32" text-anchor="end" font-size="11" fill="${t.muted}">Plan annuel 2026 · Avancement moy. ${v.avancement_moyen_pct} %</text>
  </g>
  <g id="${code}-card-missions">
    <rect x="20" y="50" width="196" height="118" rx="10" fill="${t.cardBg}" stroke="${t.border}"/>
    <text x="34" y="74" font-size="11.5" font-weight="600" fill="${t.muted}">Missions &amp; Risques</text>
    <text x="34" y="122" font-size="30" font-weight="800" fill="${t.title}">${v.nb_missions}</text>
    <text x="84" y="122" font-size="12.5" font-weight="700" fill="${t.red}">${v.risques_critiques} critiques</text>
    <text x="34" y="152" font-size="10.5" fill="${t.muted}">Exercice 2026</text>
  </g>
  <g id="${code}-card-budget">
    <rect x="228" y="50" width="202" height="118" rx="10" fill="${t.cardBg}" stroke="${t.border}"/>
    <text x="242" y="74" font-size="11.5" font-weight="600" fill="${t.muted}">Budget / Heures pointées</text>
    <text x="242" y="120" font-size="25" font-weight="800" fill="${t.title}">${v.heures_pointees}h</text>
    <text x="334" y="120" font-size="12" fill="${t.muted}">/ ${v.budget_heures}h</text>
    <text x="242" y="152" font-size="10.5" font-weight="700" fill="${t.blue}">${fmtPct(v.taux_consommation_budget_pct)} consommé</text>
  </g>
  <g id="${code}-card-taches">
    <rect x="442" y="50" width="198" height="118" rx="10" fill="${t.cardBg}" stroke="${t.border}"/>
    <text x="456" y="74" font-size="11.5" font-weight="600" fill="${t.muted}">Tâches auditeurs (08h/j)</text>
    <text x="456" y="120" font-size="25" font-weight="800" fill="${t.title}">${v.taches_cloturees}/${v.taches_totales}</text>
    <text x="456" y="152" font-size="10.5" font-weight="700" fill="${t.green}">${fmtPct(v.taux_cloture_taches_pct)} clôturées</text>
  </g>
  <g id="${code}-card-ecart">
    <rect x="652" y="50" width="188" height="118" rx="10" fill="${t.cardBg}" stroke="${t.border}"/>
    <text x="666" y="74" font-size="11.5" font-weight="600" fill="${t.muted}">Écart moyen planning</text>
    <text x="666" y="120" font-size="26" font-weight="800" fill="${ecartCol}">${escXml(ecartStr)}</text>
    <text x="666" y="152" font-size="10.5" fill="${t.muted}">${v.en_retard} retard · ${v.en_avance} avance</text>
  </g>
  <g id="${code}-footer-bar">
    <rect x="20" y="182" width="820" height="40" rx="8" fill="${t.cardBg}" stroke="${t.border}"/>
    <text x="34" y="206" font-size="11.5" font-weight="600" fill="${t.text}">Trajectoire globale :</text>
    <rect x="170" y="196" width="520" height="12" rx="6" fill="${t.track}"/>
    <rect x="170" y="196" width="${Math.round((v.avancement_moyen_pct / 100) * 520)}" height="12" rx="6" fill="${t.blue}"/>
    <text x="706" y="206" font-size="12" font-weight="700" fill="${t.title}">${v.avancement_moyen_pct} % avancement</text>
  </g>
</svg>`;
  },

  // PLN-02 : Répartition par Statut Planning (Donut 3 segments)
  "PLN-02": (comp, t, code) => {
    const v = comp.valeurs_actuelles;
    const total = v.total_missions || 1;
    const colMap = { "En avance": t.blue, Normal: t.green, "En retard": t.red };
    let angle = -90;
    const cx = 185;
    const cy = 176;
    const arcs = v.segments
      .map((s) => {
        const span = (s.count / total) * 360;
        const d = donutArcPath(cx, cy, 82, 52, angle, angle + span);
        angle += span;
        return d ? `<path d="${d}" fill="${colMap[s.statut] || s.couleur || t.blue}"/>` : "";
      })
      .join("");
    const legend = v.segments
      .map((s, idx) => {
        const y = 104 + idx * 52;
        const col = colMap[s.statut] || s.couleur || t.blue;
        return `<g id="${code}-leg-${idx}"><rect x="350" y="${y}" width="486" height="40" rx="8" fill="${t.subCardBg}" stroke="${t.border}"/><rect x="366" y="${y + 13}" width="14" height="14" rx="3" fill="${col}"/><text x="392" y="${y + 25}" font-size="13.5" font-weight="600" fill="${t.text}">${escXml(s.statut)}</text><text x="820" y="${y + 25}" text-anchor="end" font-size="13.5" font-weight="700" fill="${t.title}">${s.count} mission(s) (${fmtPct(s.pct)})</text></g>`;
      })
      .join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 296" font-family="Arial,Helvetica,sans-serif" data-code="${escXml(code)}" data-id="${escXml(comp.id)}">
  <rect width="860" height="296" rx="12" fill="${t.cardBg}" stroke="${t.border}" stroke-width="1.4"/>
  <g id="${code}-header"><text x="24" y="34" font-size="16" font-weight="700" fill="${t.title}">[${escXml(code)}] ${escXml(comp.description_statistique_descriptive.titre)}</text><text x="836" y="34" text-anchor="end" font-size="12" font-weight="600" fill="${t.muted}">Avancement moyen : ${v.avancement_moyen_pct} %</text><text x="24" y="54" font-size="11.5" fill="${t.muted}">Ensemble des ${v.total_missions} missions du plan annuel 2026 avant filtrage</text></g>
  <g id="${code}-donut" stroke="${t.sep}" stroke-width="2.5">${arcs}</g>
  <circle cx="${cx}" cy="${cy}" r="45" fill="none" stroke="${t.border}" stroke-width="1.2"/>
  <text x="${cx}" y="${cy - 2}" text-anchor="middle" font-size="28" font-weight="800" fill="${t.title}">${v.total_missions}</text>
  <text x="${cx}" y="${cy + 18}" text-anchor="middle" font-size="11" fill="${t.muted}">Missions</text>
  <g id="${code}-legend">${legend}</g>
</svg>`;
  },

  // PLN-03 : Matrice Criticité x Statut Planning
  "PLN-03": (comp, t, code) => {
    const v = comp.valeurs_actuelles;
    const rows = (v.lignes_par_criticite || [])
      .map((l, idx) => {
        const y = 104 + idx * 48;
        const cells = [
          { val: l.en_retard, bg: l.en_retard > 0 ? t.red : t.zeroBg, fg: l.en_retard > 0 ? "#FFFFFF" : t.zeroFg, x: 200 },
          { val: l.normal, bg: l.normal > 0 ? t.green : t.zeroBg, fg: l.normal > 0 ? "#FFFFFF" : t.zeroFg, x: 375 },
          { val: l.en_avance, bg: l.en_avance > 0 ? t.blue : t.zeroBg, fg: l.en_avance > 0 ? "#FFFFFF" : t.zeroFg, x: 550 }
        ];
        const cellSvg = cells
          .map((c) => `<rect x="${c.x}" y="${y}" width="150" height="38" rx="7" fill="${c.bg}"/><text x="${c.x + 75}" y="${y + 24}" text-anchor="middle" font-size="14.5" font-weight="700" fill="${c.fg}">${c.val}</text>`)
          .join("");
        return `<g id="${code}-row-${idx}"><text x="24" y="${y + 24}" font-size="13.5" font-weight="700" fill="${t.title}">${escXml(l.criticite)}</text>${cellSvg}<text x="820" y="${y + 24}" text-anchor="end" font-size="14" font-weight="800" fill="${t.title}">${l.total}</text></g>`;
      })
      .join("");
    const tot = v.totaux;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 306" font-family="Arial,Helvetica,sans-serif" data-code="${escXml(code)}" data-id="${escXml(comp.id)}">
  <rect width="860" height="306" rx="12" fill="${t.cardBg}" stroke="${t.border}" stroke-width="1.4"/>
  <g id="${code}-header"><text x="24" y="34" font-size="16" font-weight="700" fill="${t.title}">[${escXml(code)}] ${escXml(comp.description_statistique_descriptive.titre)}</text><text x="24" y="54" font-size="11.5" fill="${t.muted}">Effectif exact par niveau de criticité et état d'avancement</text></g>
  <g id="${code}-cols" font-size="12" font-weight="700" fill="${t.muted}"><text x="24" y="84">Criticité</text><text x="275" y="84" text-anchor="middle">En retard</text><text x="450" y="84" text-anchor="middle">Normal</text><text x="625" y="84" text-anchor="middle">En avance</text><text x="820" y="84" text-anchor="end">Total</text></g>
  <line x1="24" y1="94" x2="836" y2="94" stroke="${t.border}"/>${rows}<line x1="24" y1="254" x2="836" y2="254" stroke="${t.border}"/>
  <g id="${code}-totals" font-size="13" font-weight="800" fill="${t.title}"><text x="24" y="280">Total</text><text x="275" y="280" text-anchor="middle" fill="${t.red}">${tot.en_retard}</text><text x="450" y="280" text-anchor="middle" fill="${t.green}">${tot.normal}</text><text x="625" y="280" text-anchor="middle" fill="${t.blue}">${tot.en_avance}</text><text x="820" y="280" text-anchor="end">${tot.total}</text></g>
</svg>`;
  },

  // PLN-04 : Budget vs Heures Pointées par Mission (Barres groupées verticales)
  "PLN-04": (comp, t, code) => {
    const v = comp.valeurs_actuelles;
    const ms = v.missions || [];
    const plotX = 56;
    const plotY = 82;
    const plotW = 776;
    const plotH = 186;
    const yBase = plotY + plotH;
    const yMax = Math.ceil(Math.max(200, ...ms.map((m) => Math.max(m.budget_heures, m.heures_pointees_taches))) / 40) * 40;
    const step = plotW / Math.max(ms.length, 1);
    const grid = [0, 50, 100, 150, 200, 240]
      .filter((gv) => gv <= yMax)
      .map((gv) => {
        const yy = yBase - (gv / yMax) * plotH;
        return `<line x1="${plotX}" y1="${yy.toFixed(1)}" x2="${plotX + plotW}" y2="${yy.toFixed(1)}" stroke="${t.border}" stroke-dasharray="3 3"/><text x="${plotX - 8}" y="${(yy + 4).toFixed(1)}" text-anchor="end" font-size="10" fill="${t.muted}">${gv}h</text>`;
      })
      .join("");
    const bars = ms
      .map((m, idx) => {
        const cx = plotX + step * (idx + 0.5);
        const hB = (m.budget_heures / yMax) * plotH;
        const hA = (m.heures_pointees_taches / yMax) * plotH;
        const barCol = m.heures_pointees_taches > m.budget_heures ? t.orange : t.blue;
        return `<g id="${code}-bar-${idx}"><rect x="${(cx - 13).toFixed(1)}" y="${(yBase - hB).toFixed(1)}" width="12" height="${hB.toFixed(1)}" rx="2" fill="${t.slate}"/><rect x="${(cx + 1).toFixed(1)}" y="${(yBase - hA).toFixed(1)}" width="12" height="${hA.toFixed(1)}" rx="2" fill="${barCol}"/><text x="${cx.toFixed(1)}" y="${yBase + 16}" text-anchor="middle" font-size="9.5" font-weight="600" fill="${t.text}">${escXml(m.code.replace("IND-26-", "M"))}</text><text x="${(cx + 7).toFixed(1)}" y="${(yBase - hA - 5).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="700" fill="${t.title}">${m.heures_pointees_taches}</text></g>`;
      })
      .join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 326" font-family="Arial,Helvetica,sans-serif" data-code="${escXml(code)}" data-id="${escXml(comp.id)}">
  <rect width="860" height="326" rx="12" fill="${t.cardBg}" stroke="${t.border}" stroke-width="1.4"/>
  <g id="${code}-header"><text x="24" y="32" font-size="16" font-weight="700" fill="${t.title}">[${escXml(code)}] ${escXml(comp.description_statistique_descriptive.titre)}</text><text x="24" y="52" font-size="11" fill="${t.muted}">Enveloppe globale : ${v.pointees_kpi_heures}h pointées / ${v.budget_total_heures}h budgétées (M01..M12 = IND-26-01..12)</text></g>
  <g id="${code}-legend" font-size="10.5" fill="${t.muted}"><rect x="596" y="22" width="10" height="10" rx="2" fill="${t.slate}"/><text x="610" y="31">Budget (h)</text><rect x="682" y="22" width="10" height="10" rx="2" fill="${t.orange}"/><text x="696" y="31">Dépassement</text><rect x="772" y="22" width="10" height="10" rx="2" fill="${t.blue}"/><text x="786" y="31">Sous budget</text></g>
  <g id="${code}-grid">${grid}<line x1="${plotX}" y1="${yBase}" x2="${plotX + plotW}" y2="${yBase}" stroke="${t.border}"/></g>
  <g id="${code}-bars">${bars}</g>
</svg>`;
  },

  // PLN-05 : Charge & Performance Auditeurs (08h/j)
  "PLN-05": (comp, t, code) => {
    const v = comp.valeurs_actuelles;
    const auds = v.auditeurs || [];
    const rowH = 50;
    const startY = 82;
    const height = startY + auds.length * rowH + 18;
    const rows = auds
      .map((a, idx) => {
        const y = startY + idx * rowH;
        const ecartCol = a.ecart_heures > 0 ? t.red : a.ecart_heures < 0 ? t.blue : t.green;
        const ecartStr = a.ecart_heures > 0 ? `+${fmtNum(a.ecart_heures)}h` : `${fmtNum(a.ecart_heures)}h`;
        const fillW = Math.round((Math.min(100, a.taux_utilisation_pct) / 100) * 788);
        return `<g id="${code}-aud-${idx}"><rect x="20" y="${y}" width="820" height="42" rx="8" fill="${t.subCardBg}" stroke="${t.border}"/><text x="34" y="${y + 18}" font-size="12.5" font-weight="800" fill="${t.title}">${escXml(a.auditor)}</text><text x="86" y="${y + 18}" font-size="11" fill="${t.muted}">${a.missions} mission(s)</text>${a.jours_surcharge_gt_8h > 0 ? `<rect x="172" y="${y + 5}" width="78" height="18" rx="9" fill="${t.redSoftBg}"/><text x="211" y="${y + 18}" text-anchor="middle" font-size="10" font-weight="700" fill="${t.redSoftFg}">${a.jours_surcharge_gt_8h} j &gt;08h</text>` : ""}<text x="826" y="${y + 18}" text-anchor="end" font-size="11.5" font-weight="700" fill="${t.title}">${fmtNum(a.heures_pointees)}h / ${fmtNum(a.heures_planifiees)}h (<tspan fill="${ecartCol}">${ecartStr}</tspan>)</text><rect x="34" y="${y + 27}" width="788" height="7" rx="3.5" fill="${t.track}"/><rect x="34" y="${y + 27}" width="${fillW}" height="7" rx="3.5" fill="${a.ecart_heures > 0 ? t.red : t.blue}"/></g>`;
      })
      .join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 ${height}" font-family="Arial,Helvetica,sans-serif" data-code="${escXml(code)}" data-id="${escXml(comp.id)}">
  <rect width="860" height="${height}" rx="12" fill="${t.cardBg}" stroke="${t.border}" stroke-width="1.4"/>
  <g id="${code}-header"><text x="20" y="34" font-size="16" font-weight="700" fill="${t.title}">[${escXml(code)}] ${escXml(comp.description_statistique_descriptive.titre)}</text><text x="20" y="54" font-size="11.5" fill="${t.muted}">${v.nombre_auditeurs} auditeurs mobilisés · ${v.auditeurs_en_surcharge} auditeur(s) en surcharge (&gt;08h/j)</text></g>
  <g id="${code}-rows">${rows}</g>
</svg>`;
  },

  // PLN-06 : Avancement par Direction auditée (Tableau récapitulatif SVG)
  "PLN-06": (comp, t, code) => {
    const v = comp.valeurs_actuelles;
    const dirs = v.directions || [];
    const rowH = 30;
    const startY = 104;
    const height = startY + dirs.length * rowH + 18;
    const rows = dirs
      .map((d, idx) => {
        const y = startY + idx * rowH;
        const rowBg = idx % 2 === 1 ? t.subCardBg : t.cardBg;
        return `<g id="${code}-dir-${idx}"><rect x="20" y="${y}" width="820" height="28" rx="4" fill="${rowBg}"/><text x="30" y="${y + 18}" font-size="11" font-weight="600" fill="${t.text}">${escXml(truncate(d.direction, 42))}</text><text x="410" y="${y + 18}" text-anchor="end" font-size="11" font-weight="700" fill="${t.title}">${d.missions}</text><rect x="442" y="${y + 9}" width="90" height="10" rx="5" fill="${t.track}"/><rect x="442" y="${y + 9}" width="${Math.round((d.avancement_moyen_pct / 100) * 90)}" height="10" rx="5" fill="${d.retards > 0 ? t.orange : t.green}"/><text x="566" y="${y + 18}" text-anchor="end" font-size="11" font-weight="700" fill="${t.title}">${d.avancement_moyen_pct} %</text><text x="720" y="${y + 18}" text-anchor="end" font-size="11" fill="${t.muted}">${fmtNum(d.heures_reelles)}h / ${d.budget_heures}h</text><text x="826" y="${y + 18}" text-anchor="end" font-size="11.5" font-weight="800" fill="${d.retards > 0 ? t.red : t.green}">${d.retards}</text></g>`;
      })
      .join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 ${height}" font-family="Arial,Helvetica,sans-serif" data-code="${escXml(code)}" data-id="${escXml(comp.id)}">
  <rect width="860" height="${height}" rx="12" fill="${t.cardBg}" stroke="${t.border}" stroke-width="1.4"/>
  <g id="${code}-header"><text x="20" y="34" font-size="16" font-weight="700" fill="${t.title}">[${escXml(code)}] ${escXml(comp.description_statistique_descriptive.titre)}</text><text x="20" y="54" font-size="11.5" fill="${t.muted}">${v.nombre_directions} directions couvertes sur l'exercice 2026</text></g>
  <rect x="20" y="68" width="820" height="28" rx="6" fill="${t.headBg}"/>
  <g id="${code}-cols" font-size="11" font-weight="700" fill="${t.headFg}"><text x="30" y="86">Direction</text><text x="410" y="86" text-anchor="end">Missions</text><text x="566" y="86" text-anchor="end">Avancement</text><text x="720" y="86" text-anchor="end">Heures (Réel/Bud.)</text><text x="826" y="86" text-anchor="end">Retards</text></g>
  <g id="${code}-rows">${rows}</g>
</svg>`;
  },

  // PLN-07 : Gantt Planning & États d'avancement des missions (Frise Jan -> Déc 2026)
  "PLN-07": (comp, t, code) => {
    const v = comp.valeurs_actuelles;
    const ms = v.missions || [];
    const months = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sep", "Oct", "Nov", "Déc"];
    const rowH = 30;
    const startY = 104;
    const height = startY + ms.length * rowH + 18;
    const chartX = 436;
    const chartW = 400;
    const dayOfYear = (iso) => {
      const s = new Date("2026-01-01T12:00:00").getTime();
      const e = new Date(`${iso}T12:00:00`).getTime();
      if (Number.isNaN(e)) return 0;
      return Math.max(0, Math.min(365, Math.round((e - s) / 86400000)));
    };
    const monthHdrs = months
      .map((mo, i) => {
        const mx = chartX + (i / 12) * chartW;
        return `<line x1="${mx.toFixed(1)}" y1="96" x2="${mx.toFixed(1)}" y2="${height - 14}" stroke="${t.border}" stroke-dasharray="2 3"/><text x="${(mx + chartW / 24).toFixed(1)}" y="86" text-anchor="middle" font-size="9.5" font-weight="700" fill="${t.headFg}">${mo}</text>`;
      })
      .join("");
    const rows = ms
      .map((m, idx) => {
        const y = startY + idx * rowH;
        const dStart = dayOfYear(m.debut);
        const dEnd = Math.max(dStart + 10, dayOfYear(m.finReelle || m.finPrevue));
        const bx = chartX + (dStart / 365) * chartW;
        const bw = Math.max(12, ((dEnd - dStart) / 365) * chartW);
        const col = m.statut === "en-retard" ? t.red : m.statut === "en-avance" ? t.blue : t.green;
        const ecartStr = m.ecartJ > 0 ? `+${m.ecartJ}j` : `${m.ecartJ}j`;
        return `<g id="${code}-gantt-${idx}"><text x="24" y="${y + 18}" font-size="10.5" font-weight="700" fill="${t.title}">${escXml(m.code)}</text><text x="90" y="${y + 18}" font-size="10.5" fill="${t.text}">${escXml(truncate(m.titre.replace(`${m.code} · `, ""), 32))}</text><text x="378" y="${y + 18}" text-anchor="end" font-size="10.5" font-weight="700" fill="${t.title}">${m.prog}%</text><text x="422" y="${y + 18}" text-anchor="end" font-size="10.5" font-weight="700" fill="${col}">(${ecartStr})</text><rect x="${bx.toFixed(1)}" y="${y + 6}" width="${bw.toFixed(1)}" height="14" rx="4" fill="${col}"/></g>`;
      })
      .join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 ${height}" font-family="Arial,Helvetica,sans-serif" data-code="${escXml(code)}" data-id="${escXml(comp.id)}">
  <rect width="860" height="${height}" rx="12" fill="${t.cardBg}" stroke="${t.border}" stroke-width="1.4"/>
  <g id="${code}-header"><text x="20" y="34" font-size="16" font-weight="700" fill="${t.title}">[${escXml(code)}] ${escXml(comp.description_statistique_descriptive.titre)}</text><text x="20" y="54" font-size="11.5" fill="${t.muted}">${v.nombre_missions} missions (2026) · Avancement pondéré : ${v.avancement_moyen_pct}% · Écart moy. : +${fmtNum(v.ecart_moyen_jours)} j</text></g>
  <rect x="20" y="68" width="820" height="28" rx="6" fill="${t.headBg}"/>
  <text x="28" y="86" font-size="10.5" font-weight="700" fill="${t.headFg}">Mission</text>
  <text x="422" y="86" text-anchor="end" font-size="10.5" font-weight="700" fill="${t.headFg}">Avanc. / Écart</text>
  <g id="${code}-months">${monthHdrs}</g>
  <g id="${code}-bars">${rows}</g>
</svg>`;
  }
};
