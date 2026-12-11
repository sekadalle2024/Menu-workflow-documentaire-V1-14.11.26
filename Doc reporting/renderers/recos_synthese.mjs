import { donutArcPath, escXml, fmtPct, truncate } from "./svg_utils.mjs";

export const RECOS_SYNTHESE_RENDERERS = {
  // RCD-01 : Bandeau des 5 Indicateurs Recos
  "RCD-01": (comp, t, code) => {
    const v = comp.valeurs_actuelles;
    const cards = [
      { label: "Total Recos", val: String(v.total_recommandations), sub: "Référentiel actif", col: t.title },
      { label: "Réalisées", val: `${v.taux_realisation_pct}%`, sub: `${v.realisees} / ${v.total_recommandations} clôturées`, col: t.green },
      { label: "En retard", val: String(v.en_retard), sub: "Échéance dépassée", col: t.red },
      { label: "Critiques ouv.", val: String(v.critiques_ouvertes), sub: "Exposition maximale", col: t.red },
      { label: "Reports", val: String(v.reports_effectifs), sub: "Délais décalés", col: t.orange }
    ];
    const items = cards
      .map((c, idx) => {
        const w = 154;
        const x = 20 + idx * (w + 12);
        return `<g id="${code}-card-${idx}"><rect x="${x}" y="68" width="${w}" height="122" rx="10" fill="${t.cardBg}" stroke="${t.border}"/><text x="${x + 12}" y="92" font-size="11.5" font-weight="600" fill="${t.muted}">${escXml(c.label)}</text><text x="${x + 12}" y="138" font-size="28" font-weight="800" fill="${c.col}">${escXml(c.val)}</text><text x="${x + 12}" y="172" font-size="10.5" fill="${t.muted}">${escXml(c.sub)}</text></g>`;
      })
      .join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 212" font-family="Arial,Helvetica,sans-serif" data-code="${escXml(code)}" data-id="${escXml(comp.id)}">
  <rect width="860" height="212" rx="12" fill="${t.canvas}" stroke="${t.border}" stroke-width="1.2"/>
  <g id="${code}-header"><text x="20" y="34" font-size="16" font-weight="700" fill="${t.title}">[${escXml(code)}] ${escXml(comp.description_statistique_descriptive.titre)}</text><text x="840" y="34" text-anchor="end" font-size="11" fill="${t.muted}">Vue Exécutive Consolidée</text></g>
  <g id="${code}-cards">${items}</g>
</svg>`;
  },

  // RCD-02 : Répartition par statut (Donut 4 segments)
  "RCD-02": (comp, t, code) => {
    const v = comp.valeurs_actuelles;
    const total = v.total || 1;
    const colorMap = { "Réalisé": t.green, "En attente": t.blue, "Reporté": t.orange, "Non réalisé": t.red };
    let angle = -90;
    const cx = 185;
    const cy = 178;
    const arcs = (v.segments || [])
      .map((s) => {
        const span = (s.count / total) * 360;
        const d = donutArcPath(cx, cy, 84, 52, angle, angle + span);
        angle += span;
        return d ? `<path d="${d}" fill="${colorMap[s.statut] || t.blue}"/>` : "";
      })
      .join("");
    const legend = (v.segments || [])
      .map((s, idx) => {
        const y = 94 + idx * 44;
        const col = colorMap[s.statut] || t.blue;
        return `<g id="${code}-leg-${idx}"><rect x="348" y="${y}" width="488" height="36" rx="7" fill="${t.subCardBg}" stroke="${t.border}"/><rect x="362" y="${y + 12}" width="12" height="12" rx="3" fill="${col}"/><text x="384" y="${y + 22}" font-size="13" font-weight="600" fill="${t.text}">${escXml(s.statut)}</text><text x="820" y="${y + 22}" text-anchor="end" font-size="13" font-weight="700" fill="${t.title}">${s.count} (${fmtPct(s.pct)})</text></g>`;
      })
      .join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 304" font-family="Arial,Helvetica,sans-serif" data-code="${escXml(code)}" data-id="${escXml(comp.id)}">
  <rect width="860" height="304" rx="12" fill="${t.cardBg}" stroke="${t.border}" stroke-width="1.4"/>
  <g id="${code}-header"><text x="24" y="34" font-size="16" font-weight="700" fill="${t.title}">[${escXml(code)}] ${escXml(comp.description_statistique_descriptive.titre)}</text><text x="24" y="54" font-size="11.5" fill="${t.muted}">Distribution des ${v.total} recommandations par état d'avancement</text></g>
  <g id="${code}-donut" stroke="${t.sep}" stroke-width="2.5">${arcs}</g>
  <circle cx="${cx}" cy="${cy}" r="45" fill="none" stroke="${t.border}" stroke-width="1.2"/>
  <text x="${cx}" y="${cy - 2}" text-anchor="middle" font-size="28" font-weight="800" fill="${t.title}">${v.total}</text>
  <text x="${cx}" y="${cy + 18}" text-anchor="middle" font-size="11" fill="${t.muted}">Recos</text>
  <g id="${code}-legend">${legend}</g>
</svg>`;
  },

  // RCD-03 : Matrice Risque x Statut
  "RCD-03": (comp, t, code) => {
    const mat = comp.valeurs_actuelles.matrice || {};
    const risks = ["Critique", "Majeur", "Modéré"];
    const cols = ["Non réalisé", "Reporté", "En attente", "Réalisé"];
    const colX = [170, 290, 410, 530];
    const cellStyle = (col, rIdx, val) => {
      if (val === 0) return { bg: t.zeroBg, fg: t.zeroFg };
      if (col === "Non réalisé") return rIdx === 0 ? { bg: t.red, fg: "#FFFFFF" } : { bg: t.redSoftBg, fg: t.redSoftFg };
      if (col === "Reporté") return rIdx === 0 ? { bg: t.orange, fg: "#FFFFFF" } : { bg: t.orangeSoftBg, fg: t.orangeSoftFg };
      if (col === "En attente") return { bg: t.blueSoftBg, fg: t.blueSoftFg };
      return { bg: t.greenDark, fg: "#FFFFFF" };
    };
    let totNR = 0, totR = 0, totEA = 0, totOK = 0;
    const rows = risks
      .map((rk, rIdx) => {
        const l = mat[rk] || {};
        const tot = (l["Non réalisé"] || 0) + (l["Reporté"] || 0) + (l["En attente"] || 0) + (l["Réalisé"] || 0);
        totNR += l["Non réalisé"] || 0;
        totR += l["Reporté"] || 0;
        totEA += l["En attente"] || 0;
        totOK += l["Réalisé"] || 0;
        const pct = tot ? ((l["Réalisé"] || 0) / tot) * 100 : 0;
        const y = 104 + rIdx * 48;
        const cells = cols
          .map((c, cIdx) => {
            const val = l[c] ?? 0;
            const st = cellStyle(c, rIdx, val);
            return `<rect x="${colX[cIdx]}" y="${y}" width="102" height="38" rx="6" fill="${st.bg}"/><text x="${colX[cIdx] + 51}" y="${y + 23}" text-anchor="middle" font-size="14" font-weight="700" fill="${st.fg}">${val}</text>`;
          })
          .join("");
        return `<g id="${code}-row-${rIdx}"><text x="24" y="${y + 23}" font-size="13" font-weight="700" fill="${t.title}">${escXml(rk)}</text>${cells}<text x="690" y="${y + 23}" text-anchor="end" font-size="13.5" font-weight="700" fill="${t.title}">${tot}</text><text x="826" y="${y + 23}" text-anchor="end" font-size="12.5" font-weight="700" fill="${pct >= 50 ? t.greenDark : t.orange}">${fmtPct(pct)}</text></g>`;
      })
      .join("");
    const gTot = totNR + totR + totEA + totOK;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 306" font-family="Arial,Helvetica,sans-serif" data-code="${escXml(code)}" data-id="${escXml(comp.id)}">
  <rect width="860" height="306" rx="12" fill="${t.cardBg}" stroke="${t.border}" stroke-width="1.4"/>
  <g id="${code}-header"><text x="24" y="34" font-size="16" font-weight="700" fill="${t.title}">[${escXml(code)}] ${escXml(comp.description_statistique_descriptive.titre)}</text><text x="24" y="54" font-size="11.5" fill="${t.muted}">Analyse bivariée des niveaux de criticité et de l'état d'exécution</text></g>
  <g id="${code}-cols" font-size="11.5" font-weight="700" fill="${t.muted}"><text x="24" y="84">Risque</text><text x="221" y="84" text-anchor="middle">Non réalisé</text><text x="341" y="84" text-anchor="middle">Reporté</text><text x="461" y="84" text-anchor="middle">En attente</text><text x="581" y="84" text-anchor="middle">Réalisé</text><text x="690" y="84" text-anchor="end">Total</text><text x="826" y="84" text-anchor="end">Clôture</text></g>
  <line x1="24" y1="94" x2="836" y2="94" stroke="${t.border}"/>${rows}<line x1="24" y1="252" x2="836" y2="252" stroke="${t.border}"/>
  <g id="${code}-totals" font-size="13" font-weight="800" fill="${t.title}"><text x="24" y="278">Total</text><text x="221" y="278" text-anchor="middle">${totNR}</text><text x="341" y="278" text-anchor="middle">${totR}</text><text x="461" y="278" text-anchor="middle">${totEA}</text><text x="581" y="278" text-anchor="middle">${totOK}</text><text x="690" y="278" text-anchor="end">${gTot}</text><text x="826" y="278" text-anchor="end" fill="${t.blue}">${fmtPct(gTot ? (totOK / gTot) * 100 : 0)}</text></g>
</svg>`;
  },

  // RCD-04 : Avancement par Cycle (10 cycles) & par Direction (15 directions)
  "RCD-04": (comp, t, code) => {
    const v = comp.valeurs_actuelles;
    const cycles = v.cycles || [];
    const dirs = (v.directions || []).slice(0, 10);
    const maxC = Math.max(...cycles.map((c) => c.total), 1);
    const maxD = Math.max(...dirs.map((d) => d.total), 1);
    const cRows = cycles
      .map((c, idx) => {
        const y = 104 + idx * 32;
        const barW = 160;
        const wV = (c.realise / maxC) * barW;
        const wA = (c.enAttente / maxC) * barW;
        const wR = (c.reporte / maxC) * barW;
        const wN = (c.nonRealise / maxC) * barW;
        return `<g id="${code}-cyc-${idx}"><text x="20" y="${y + 14}" font-size="10.5" font-weight="600" fill="${t.text}">${escXml(truncate(c.cycle, 22))}</text><rect x="170" y="${y + 2}" width="${wV.toFixed(1)}" height="14" fill="${t.green}"/><rect x="${(170 + wV).toFixed(1)}" y="${y + 2}" width="${wA.toFixed(1)}" height="14" fill="${t.blue}"/><rect x="${(170 + wV + wA).toFixed(1)}" y="${y + 2}" width="${wR.toFixed(1)}" height="14" fill="${t.orange}"/><rect x="${(170 + wV + wA + wR).toFixed(1)}" y="${y + 2}" width="${wN.toFixed(1)}" height="14" fill="${t.red}"/><text x="342" y="${y + 13}" font-size="10.5" font-weight="700" fill="${t.title}">${c.realise}/${c.total}</text></g>`;
      })
      .join("");
    const dRows = dirs
      .map((d, idx) => {
        const y = 104 + idx * 32;
        const barW = 160;
        const wV = (d.realise / maxD) * barW;
        const wA = (d.enAttente / maxD) * barW;
        const wR = (d.reporte / maxD) * barW;
        const wN = (d.nonRealise / maxD) * barW;
        return `<g id="${code}-dir-${idx}"><text x="440" y="${y + 14}" font-size="10.5" font-weight="600" fill="${t.text}">${escXml(truncate(d.direction, 22))}</text><rect x="598" y="${y + 2}" width="${wV.toFixed(1)}" height="14" fill="${t.green}"/><rect x="${(598 + wV).toFixed(1)}" y="${y + 2}" width="${wA.toFixed(1)}" height="14" fill="${t.blue}"/><rect x="${(598 + wV + wA).toFixed(1)}" y="${y + 2}" width="${wR.toFixed(1)}" height="14" fill="${t.orange}"/><rect x="${(598 + wV + wA + wR).toFixed(1)}" y="${y + 2}" width="${wN.toFixed(1)}" height="14" fill="${t.red}"/><text x="836" y="${y + 13}" text-anchor="end" font-size="10.5" font-weight="700" fill="${t.title}">${d.realise}/${d.total}</text></g>`;
      })
      .join("");
    const rowCount = Math.max(cycles.length, dirs.length, 1);
    const height = 104 + rowCount * 32 + 22;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 ${height}" font-family="Arial,Helvetica,sans-serif" data-code="${escXml(code)}" data-id="${escXml(comp.id)}">
  <rect width="860" height="${height}" rx="12" fill="${t.cardBg}" stroke="${t.border}" stroke-width="1.4"/>
  <g id="${code}-header"><text x="20" y="34" font-size="16" font-weight="700" fill="${t.title}">[${escXml(code)}] ${escXml(comp.description_statistique_descriptive.titre)}</text><text x="20" y="54" font-size="11.5" fill="${t.muted}">Comparatif des 10 cycles d'audit (gauche) et Top 10 directions par volume (droite)</text></g>
  <g id="${code}-legend" font-size="10.5" fill="${t.muted}">
    <rect x="498" y="24" width="10" height="10" rx="2" fill="${t.green}"/><text x="512" y="33">Réalisé</text>
    <rect x="568" y="24" width="10" height="10" rx="2" fill="${t.blue}"/><text x="582" y="33">En attente</text>
    <rect x="652" y="24" width="10" height="10" rx="2" fill="${t.orange}"/><text x="666" y="33">Reporté</text>
    <rect x="726" y="24" width="10" height="10" rx="2" fill="${t.red}"/><text x="740" y="33">Non réalisé</text>
  </g>
  <line x1="422" y1="74" x2="422" y2="${height - 18}" stroke="${t.border}"/>
  <text x="20" y="88" font-size="12" font-weight="700" fill="${t.title}">Par Cycle (10)</text>
  <text x="440" y="88" font-size="12" font-weight="700" fill="${t.title}">Par Direction (Top 10 / ${(v.directions || []).length})</text>
  <g id="${code}-cycles">${cRows}</g>
  <g id="${code}-directions">${dRows}</g>
</svg>`;
  }
};
