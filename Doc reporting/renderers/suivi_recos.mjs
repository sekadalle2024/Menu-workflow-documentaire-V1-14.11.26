import { donutArcPath, escXml, fmtPct, polar, truncate } from "./svg_utils.mjs";

export const SUIVI_RECOS_RENDERERS = {
  "REC-01": (comp, t, code) => {
    const v = comp.valeurs_actuelles;
    const taux = v.taux_mise_en_oeuvre_pct ?? 0;
    const cible = v.cible_comite_audit_pct ?? 75;
    const ref2024 = v.reference_2024?.taux_pct ?? 0;
    const delta2024 = v.delta_vs_2024_pts ?? 0;
    const gx = 92;
    const gy = 110;
    const gr = 42;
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
    <text x="360" y="114" font-size="14" font-weight="600" fill="${t.muted}">/ ${v.critiques_ouvertes.total_critiques} (${fmtPct(v.critiques_ouvertes.taux_ouverture_pct)})</text>
    <text x="316" y="156" font-size="11" fill="${t.muted}">Exposition critique résiduelle</text>
  </g>
  <g id="${code}-reports">
    <rect x="580" y="46" width="260" height="126" rx="10" fill="${t.cardBg}" stroke="${t.border}"/>
    <text x="596" y="68" font-size="12" font-weight="600" fill="${t.muted}">Reports d'échéance effectifs</text>
    <text x="596" y="114" font-size="28" font-weight="800" fill="${t.title}">${v.reports_delai.reports_effectifs_avec_date}</text>
    <text x="640" y="114" font-size="14" font-weight="700" fill="${t.orange}">(${fmtPct(v.reports_delai.taux_report_effectif_pct)})</text>
    <text x="596" y="156" font-size="11" fill="${t.muted}">${v.reports_delai.mentions_neant} mentions « Néant »</text>
  </g>
  <g id="${code}-docs">
    <rect x="20" y="184" width="404" height="118" rx="10" fill="${t.cardBg}" stroke="${t.border}"/>
    <text x="36" y="208" font-size="12" font-weight="600" fill="${t.muted}">Collections documentaires justifiées</text>
    <text x="36" y="252" font-size="26" font-weight="800" fill="${t.title}">${v.collections_justifiees.avec_au_moins_1_doc} / ${v.total_recommandations}</text>
    <text x="168" y="252" font-size="14" font-weight="700" fill="${t.purple}">(${fmtPct(v.collections_justifiees.taux_couverture_pct)})</text>
    <text x="36" y="284" font-size="11" font-weight="700" fill="${t.red}">${v.collections_justifiees.a_0_doc} collection(s) à 0 document</text>
  </g>
  <g id="${code}-revue">
    <rect x="436" y="184" width="404" height="118" rx="10" fill="${t.cardBg}" stroke="${t.border}"/>
    <text x="452" y="208" font-size="12" font-weight="600" fill="${t.muted}">Revue Manager &amp; Notes ouvertes</text>
    <text x="452" y="252" font-size="26" font-weight="800" fill="${t.title}">${v.revue_manager.validees} / ${v.total_recommandations}</text>
    <text x="584" y="252" font-size="14" font-weight="700" fill="${t.blue}">(${fmtPct(v.revue_manager.taux_validation_pct)})</text>
    <text x="452" y="284" font-size="11" font-weight="700" fill="${t.orange}">${v.revue_manager.notes_revue_ouvertes} note(s) ouverte(s)</text>
  </g>
</svg>`;
  },

  "REC-02": (comp, t, code) => {
    const v = comp.valeurs_actuelles;
    const colorMap = { "Réalisé": t.green, "En attente": t.blue, "Reporté": t.orange, "Non réalisé": t.red };
    const total = v.total || v.segments.reduce((s, x) => s + x.count, 0) || 1;
    let angle = -90;
    const cx = 185;
    const cy = 180;
    const arcs = v.segments
      .map((seg) => {
        const span = (seg.count / total) * 360;
        const d = donutArcPath(cx, cy, 86, 55, angle, angle + span);
        angle += span;
        return d ? `<path d="${d}" fill="${colorMap[seg.statut] || seg.couleur || t.blue}"/>` : "";
      })
      .join("\n      ");
    const legend = v.segments
      .map((seg, i) => {
        const y = 96 + i * 44;
        const col = colorMap[seg.statut] || seg.couleur || t.blue;
        return `<g id="${code}-leg-${i}"><rect x="346" y="${y}" width="490" height="36" rx="7" fill="${t.subCardBg}" stroke="${t.border}"/><rect x="360" y="${y + 12}" width="12" height="12" rx="3" fill="${col}"/><text x="382" y="${y + 22}" font-size="13" font-weight="600" fill="${t.text}">${escXml(seg.statut)}</text><text x="820" y="${y + 22}" text-anchor="end" font-size="13" font-weight="700" fill="${t.title}">${seg.count} (${fmtPct(seg.pct)})</text></g>`;
      })
      .join("\n  ");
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
    const rows = v.lignes_par_criticite
      .map((ligne, rIdx) => {
        const y = 104 + rIdx * 48;
        const cells = cols
          .map((c, cIdx) => {
            const val = ligne[c] ?? 0;
            const st = cellStyle(c, rIdx, val);
            return `<rect x="${colX[cIdx]}" y="${y}" width="102" height="38" rx="6" fill="${st.bg}"/><text x="${colX[cIdx] + 51}" y="${y + 23}" text-anchor="middle" font-size="14" font-weight="700" fill="${st.fg}">${val}</text>`;
          })
          .join("");
        return `<g id="${code}-row-${rIdx}"><text x="24" y="${y + 23}" font-size="13" font-weight="700" fill="${t.title}">${escXml(ligne.criticite)}</text>${cells}<text x="690" y="${y + 23}" text-anchor="end" font-size="13.5" font-weight="700" fill="${t.title}">${ligne.Total}</text><text x="826" y="${y + 23}" text-anchor="end" font-size="12.5" font-weight="700" fill="${ligne.taux_cloture_pct >= 50 ? t.greenDark : t.orange}">${fmtPct(ligne.taux_cloture_pct)}</text></g>`;
      })
      .join("\n  ");
    const tot = v.totaux_colonnes;
    const gPct = tot.Total ? ((tot["Réalisé"] / tot.Total) * 100).toFixed(1) : 0;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 306" font-family="Arial,Helvetica,sans-serif" data-code="${escXml(code)}" data-id="${escXml(comp.id)}">
  <rect width="860" height="306" rx="12" fill="${t.cardBg}" stroke="${t.border}" stroke-width="1.4"/>
  <g id="${code}-header"><text x="24" y="34" font-size="16" font-weight="700" fill="${t.title}">[${escXml(code)}] ${escXml(comp.description_statistique_descriptive.titre)}</text><text x="24" y="54" font-size="11.5" fill="${t.muted}">Croisement des niveaux de criticité avec l'état d'avancement</text></g>
  <g id="${code}-cols" font-size="11.5" font-weight="700" fill="${t.muted}"><text x="24" y="84">Criticité</text><text x="221" y="84" text-anchor="middle">Non réalisé</text><text x="341" y="84" text-anchor="middle">Reporté</text><text x="461" y="84" text-anchor="middle">En attente</text><text x="581" y="84" text-anchor="middle">Réalisé</text><text x="690" y="84" text-anchor="end">Total</text><text x="826" y="84" text-anchor="end">Clôture</text></g>
  <line x1="24" y1="94" x2="836" y2="94" stroke="${t.border}"/>${rows}<line x1="24" y1="252" x2="836" y2="252" stroke="${t.border}"/>
  <g id="${code}-totals" font-size="13" font-weight="800" fill="${t.title}"><text x="24" y="278">Total</text><text x="221" y="278" text-anchor="middle">${tot["Non réalisé"]}</text><text x="341" y="278" text-anchor="middle">${tot["Reporté"]}</text><text x="461" y="278" text-anchor="middle">${tot["En attente"]}</text><text x="581" y="278" text-anchor="middle">${tot["Réalisé"]}</text><text x="690" y="278" text-anchor="end">${tot.Total}</text><text x="826" y="278" text-anchor="end" fill="${t.blue}">${fmtPct(gPct)}</text></g>
</svg>`;
  },

  "REC-04": (comp, t, code) => {
    const ms = comp.valeurs_actuelles.missions || [];
    const rowH = 34;
    const startY = 86;
    const height = startY + ms.length * rowH + 22;
    const barX = 330;
    const barMaxW = 350;
    const maxTot = Math.max(...ms.map((m) => m.total), 1);
    const rows = ms
      .map((m, idx) => {
        const y = startY + idx * rowH;
        const wN = (m.nonRealise / maxTot) * barMaxW;
        const wR = (m.reporte / maxTot) * barMaxW;
        const wA = (m.enAttente / maxTot) * barMaxW;
        const wV = (m.realise / maxTot) * barMaxW;
        return `<g id="${code}-row-${idx}"><text x="24" y="${y + 15}" font-size="11.5" font-weight="600" fill="${t.text}">${escXml(truncate(m.mission, 42))}</text><rect x="${barX}" y="${y + 2}" width="${wN.toFixed(1)}" height="18" fill="${t.red}"/><rect x="${(barX + wN).toFixed(1)}" y="${y + 2}" width="${wR.toFixed(1)}" height="18" fill="${t.orange}"/><rect x="${(barX + wN + wR).toFixed(1)}" y="${y + 2}" width="${wA.toFixed(1)}" height="18" fill="${t.blue}"/><rect x="${(barX + wN + wR + wA).toFixed(1)}" y="${y + 2}" width="${wV.toFixed(1)}" height="18" fill="${t.green}"/><text x="${barX + barMaxW + 14}" y="${y + 15}" font-size="11" font-weight="700" fill="${t.title}">${fmtPct(m.taux_realisation_pct)}</text><rect x="752" y="${y + 1}" width="88" height="20" rx="10" fill="${m.critOpen >= 3 ? t.redSoftBg : m.critOpen > 0 ? t.orangeSoftBg : t.zeroBg}"/><text x="796" y="${y + 15}" text-anchor="middle" font-size="10.5" font-weight="700" fill="${m.critOpen >= 3 ? t.redSoftFg : m.critOpen > 0 ? t.orangeSoftFg : t.greenDark}">${m.critOpen} crit. ouv.</text></g>`;
      })
      .join("\n  ");
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 ${height}" font-family="Arial,Helvetica,sans-serif" data-code="${escXml(code)}" data-id="${escXml(comp.id)}">
  <rect width="860" height="${height}" rx="12" fill="${t.cardBg}" stroke="${t.border}" stroke-width="1.4"/>
  <g id="${code}-header"><text x="24" y="32" font-size="16" font-weight="700" fill="${t.title}">[${escXml(code)}] ${escXml(comp.description_statistique_descriptive.titre)}</text><text x="24" y="52" font-size="11" fill="${t.muted}">Barres empilées triées par criticité ouverte</text></g>
  <g id="${code}-legend" font-size="10.5" fill="${t.muted}">
    <rect x="490" y="24" width="10" height="10" rx="2" fill="${t.red}"/><text x="504" y="33">Non réalisé</text>
    <rect x="572" y="24" width="10" height="10" rx="2" fill="${t.orange}"/><text x="586" y="33">Reporté</text>
    <rect x="640" y="24" width="10" height="10" rx="2" fill="${t.blue}"/><text x="654" y="33">En attente</text>
    <rect x="720" y="24" width="10" height="10" rx="2" fill="${t.green}"/><text x="734" y="33">Réalisé</text>
  </g>
  <g id="${code}-bars">${rows}</g>
</svg>`;
  },

  "REC-05": (comp, t, code) => {
    const v = comp.valeurs_actuelles;
    const series = v.series_mensuelles || [];
    const plotX = 58;
    const plotY = 82;
    const plotW = 774;
    const plotH = 190;
    const yBase = plotY + plotH;
    const yTop = Math.ceil(Math.max(10, ...series.map((s) => Math.max(s.echeance_initiale, s.report_accorde, s.realisees_a_echeance))) / 5) * 5;
    const stepX = plotW / Math.max(series.length, 1);
    const pts = [];
    const grid = [0, 5, 10, 15, 20, 25, 30]
      .filter((val) => val <= yTop)
      .map((val) => {
        const yy = yBase - (val / yTop) * plotH;
        return `<line x1="${plotX}" y1="${yy.toFixed(1)}" x2="${plotX + plotW}" y2="${yy.toFixed(1)}" stroke="${t.border}" stroke-dasharray="3 3"/><text x="${plotX - 8}" y="${(yy + 4).toFixed(1)}" text-anchor="end" font-size="10" fill="${t.muted}">${val}</text>`;
      })
      .join("");
    const bars = series
      .map((s, idx) => {
        const cx = plotX + stepX * (idx + 0.5);
        const hI = (s.echeance_initiale / yTop) * plotH;
        const hR = (s.report_accorde / yTop) * plotH;
        pts.push({ x: cx, y: yBase - (s.realisees_a_echeance / yTop) * plotH });
        return `<g id="${code}-m-${idx}">${hI > 0 ? `<rect x="${(cx - 14).toFixed(1)}" y="${(yBase - hI).toFixed(1)}" width="13" height="${hI.toFixed(1)}" rx="2" fill="${t.blue}"/>` : ""}${hR > 0 ? `<rect x="${(cx + 1).toFixed(1)}" y="${(yBase - hR).toFixed(1)}" width="13" height="${hR.toFixed(1)}" rx="2" fill="${t.orange}"/>` : ""}<text x="${cx.toFixed(1)}" y="${yBase + 18}" text-anchor="middle" font-size="11" font-weight="600" fill="${t.text}">${escXml(s.mois)}</text></g>`;
      })
      .join("");
    const linePath = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 326" font-family="Arial,Helvetica,sans-serif" data-code="${escXml(code)}" data-id="${escXml(comp.id)}">
  <rect width="860" height="326" rx="12" fill="${t.cardBg}" stroke="${t.border}" stroke-width="1.4"/>
  <g id="${code}-header"><text x="24" y="32" font-size="16" font-weight="700" fill="${t.title}">[${escXml(code)}] ${escXml(comp.description_statistique_descriptive.titre)}</text><text x="24" y="52" font-size="11" fill="${t.muted}">Échéances : ${v.total_echeances_initiales} · Réalisées à date : ${v.total_realisees_a_echeance} · Reports : ${v.total_reports_accordes}</text></g>
  <g id="${code}-legend" font-size="10.5" fill="${t.muted}">
    <rect x="520" y="24" width="10" height="10" rx="2" fill="${t.blue}"/><text x="534" y="33">Échéance init.</text>
    <rect x="620" y="24" width="10" height="10" rx="2" fill="${t.orange}"/><text x="634" y="33">Reports</text>
    <line x1="692" y1="29" x2="710" y2="29" stroke="${t.green}" stroke-width="2.6"/><circle cx="701" cy="29" r="3" fill="${t.green}"/><text x="716" y="33">Réalisées</text>
  </g>
  <g id="${code}-grid">${grid}<line x1="${plotX}" y1="${yBase}" x2="${plotX + plotW}" y2="${yBase}" stroke="${t.border}"/></g>
  <g id="${code}-bars">${bars}</g>
  <g id="${code}-curve"><path d="${linePath}" fill="none" stroke="${t.green}" stroke-width="2.6"/>${pts.map((p) => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4" fill="${t.green}"/>`).join("")}</g>
</svg>`;
  },

  "REC-06": (comp, t, code) => {
    const v = comp.valeurs_actuelles;
    const dist = v.distribution || [];
    const barX = 248;
    const barMaxW = 470;
    const maxCnt = Math.max(...dist.map((d) => d.count), 1);
    const colors = [t.red, t.orange, t.blue, t.indigo, t.green];
    const rows = dist
      .map((d, idx) => {
        const y = 92 + idx * 42;
        const w = Math.max(8, (d.count / maxCnt) * barMaxW);
        return `<g id="${code}-row-${idx}"><text x="24" y="${y + 16}" font-size="12.5" font-weight="600" fill="${t.text}">${escXml(d.libelle)}</text><rect x="${barX}" y="${y}" width="${barMaxW}" height="24" rx="6" fill="${t.track}"/><rect x="${barX}" y="${y}" width="${w.toFixed(1)}" height="24" rx="6" fill="${colors[idx] || t.blue}"/><text x="${barX + barMaxW + 14}" y="${y + 16}" font-size="12.5" font-weight="700" fill="${t.title}">${d.count} recos (${d.pct} %)</text></g>`;
      })
      .join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 320" font-family="Arial,Helvetica,sans-serif" data-code="${escXml(code)}" data-id="${escXml(comp.id)}">
  <rect width="860" height="320" rx="12" fill="${t.cardBg}" stroke="${t.border}" stroke-width="1.4"/>
  <g id="${code}-header"><text x="24" y="34" font-size="16" font-weight="700" fill="${t.title}">[${escXml(code)}] ${escXml(comp.description_statistique_descriptive.titre)}</text><text x="24" y="54" font-size="11.5" fill="${t.muted}">Avec justificatif : ${v.avec_au_moins_1_document}/${v.total_recommandations} · Sans justificatif : ${v.sans_document}</text></g>
  <g id="${code}-bars">${rows}</g>
</svg>`;
  },

  "REC-07": (comp, t, code) => {
    const dirs = comp.valeurs_actuelles.directions || [];
    const rowH = 28;
    const startY = 82;
    const height = startY + dirs.length * rowH + 22;
    const barX = 300;
    const barMaxW = 370;
    const maxTot = Math.max(...dirs.map((d) => d.total), 1);
    const rows = dirs
      .map((d, idx) => {
        const y = startY + idx * rowH;
        const wR = (d.realise / maxTot) * barMaxW;
        const wO = (d.open / maxTot) * barMaxW;
        return `<g id="${code}-row-${idx}"><text x="24" y="${y + 14}" font-size="11" font-weight="600" fill="${t.text}">${escXml(truncate(d.direction, 38))}</text><rect x="${barX}" y="${y + 2}" width="${wR.toFixed(1)}" height="15" fill="${t.green}"/><rect x="${(barX + wR).toFixed(1)}" y="${y + 2}" width="${wO.toFixed(1)}" height="15" fill="${d.critOpen > 0 ? t.red : t.blue}"/><text x="${barX + wR + wO + 8}" y="${y + 13}" font-size="10.5" font-weight="700" fill="${t.title}">${d.realise}/${d.total} (${fmtPct(d.taux_cloture_pct)})</text><rect x="762" y="${y + 1}" width="78" height="18" rx="9" fill="${d.critOpen >= 2 ? t.redSoftBg : d.critOpen === 1 ? t.orangeSoftBg : t.zeroBg}"/><text x="801" y="${y + 13}" text-anchor="middle" font-size="10" font-weight="700" fill="${d.critOpen >= 2 ? t.redSoftFg : d.critOpen === 1 ? t.orangeSoftFg : t.greenDark}">${d.critOpen} crit.</text></g>`;
      })
      .join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 ${height}" font-family="Arial,Helvetica,sans-serif" data-code="${escXml(code)}" data-id="${escXml(comp.id)}">
  <rect width="860" height="${height}" rx="12" fill="${t.cardBg}" stroke="${t.border}" stroke-width="1.4"/>
  <g id="${code}-header"><text x="24" y="32" font-size="16" font-weight="700" fill="${t.title}">[${escXml(code)}] ${escXml(comp.description_statistique_descriptive.titre)}</text><text x="24" y="52" font-size="11" fill="${t.muted}">${dirs.length} directions triées par criticité ouverte</text></g>
  <g id="${code}-bars">${rows}</g>
</svg>`;
  },

  "REC-08": (comp, t, code) => {
    const auds = comp.valeurs_actuelles.auditeurs || [];
    const cardW = 194;
    const gap = 14;
    const cards = auds
      .map((a, idx) => {
        const x = 20 + idx * (cardW + gap);
        const barW = Math.round((a.taux_realisation_pct / 100) * (cardW - 28));
        const col = a.taux_realisation_pct >= 70 ? t.green : a.taux_realisation_pct >= 45 ? t.blue : t.orange;
        return `<g id="${code}-aud-${idx}"><rect x="${x}" y="76" width="${cardW}" height="184" rx="10" fill="${t.subCardBg}" stroke="${t.border}"/><text x="${x + 14}" y="102" font-size="13.5" font-weight="700" fill="${t.title}">${escXml(a.auditor)}</text><text x="${x + 14}" y="138" font-size="26" font-weight="800" fill="${col}">${fmtPct(a.taux_realisation_pct)}</text><rect x="${x + 14}" y="154" width="${cardW - 28}" height="8" rx="4" fill="${t.track}"/><rect x="${x + 14}" y="154" width="${barW}" height="8" rx="4" fill="${col}"/><text x="${x + 14}" y="186" font-size="11.5" fill="${t.text}">Clôturées : ${a.realised}/${a.total}</text><text x="${x + 14}" y="206" font-size="11.5" fill="${t.text}">Revues OK : ${a.reviewed}</text><rect x="${x + 14}" y="220" width="${cardW - 28}" height="24" rx="6" fill="${a.critOpen > 0 ? t.redSoftBg : t.zeroBg}"/><text x="${x + cardW / 2}" y="236" text-anchor="middle" font-size="11" font-weight="700" fill="${a.critOpen > 0 ? t.redSoftFg : t.greenDark}">${a.critOpen} crit. ouverte(s)</text></g>`;
      })
      .join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 284" font-family="Arial,Helvetica,sans-serif" data-code="${escXml(code)}" data-id="${escXml(comp.id)}">
  <rect width="860" height="284" rx="12" fill="${t.cardBg}" stroke="${t.border}" stroke-width="1.4"/>
  <g id="${code}-header"><text x="20" y="34" font-size="16" font-weight="700" fill="${t.title}">[${escXml(code)}] ${escXml(comp.description_statistique_descriptive.titre)}</text></g>
  <g id="${code}-cards">${cards}</g>
</svg>`;
  },

  "REC-09": (comp, t, code) => {
    const v = comp.valeurs_actuelles;
    const crit = (v.alertes || []).filter((a) => a.severity === "critical").slice(0, 8);
    const tops = (v.top_responsables_a_relancer || []).slice(0, 6);
    const maxO = Math.max(...tops.map((r) => r.openCount), 1);
    const alertRows = crit
      .map((a, idx) => {
        const y = 104 + idx * 36;
        return `<g id="${code}-alert-${idx}"><rect x="20" y="${y}" width="490" height="30" rx="6" fill="${t.subCardBg}" stroke="${t.border}"/><rect x="26" y="${y + 6}" width="112" height="18" rx="4" fill="${t.redSoftBg}"/><text x="82" y="${y + 18}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${t.redSoftFg}">${escXml(a.refRecos)}</text><text x="146" y="${y + 19}" font-size="10.5" font-weight="600" fill="${t.text}">${escXml(truncate(`${a.responsable} · ${a.reason}`, 48))}</text></g>`;
      })
      .join("");
    const respRows = tops
      .map((r, idx) => {
        const y = 108 + idx * 46;
        const w = Math.max(24, Math.round((r.openCount / maxO) * 240));
        return `<g id="${code}-resp-${idx}"><text x="536" y="${y}" font-size="11" font-weight="700" fill="${t.title}">${escXml(truncate(r.responsable, 28))}</text><text x="836" y="${y}" text-anchor="end" font-size="10.5" font-weight="700" fill="${t.red}">${r.openCount} ouv. (${r.critOpen} crit.)</text><rect x="536" y="${y + 8}" width="300" height="12" rx="4" fill="${t.track}"/><rect x="536" y="${y + 8}" width="${w}" height="12" rx="4" fill="${t.orange}"/></g>`;
      })
      .join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 410" font-family="Arial,Helvetica,sans-serif" data-code="${escXml(code)}" data-id="${escXml(comp.id)}">
  <rect width="860" height="410" rx="12" fill="${t.cardBg}" stroke="${t.border}" stroke-width="1.4"/>
  <g id="${code}-header"><text x="20" y="34" font-size="16" font-weight="700" fill="${t.title}">[${escXml(code)}] ${escXml(comp.description_statistique_descriptive.titre)}</text><text x="20" y="54" font-size="11.5" fill="${t.muted}">Alertes : ${v.total_alertes} (${v.repartition_severite.critical} critiques · ${v.repartition_severite.warning} attente Manager)</text></g>
  <g id="${code}-watchlist"><text x="20" y="88" font-size="12.5" font-weight="700" fill="${t.red}">Alertes Critiques (${crit.length})</text>${alertRows}</g>
  <g id="${code}-relances"><text x="536" y="88" font-size="12.5" font-weight="700" fill="${t.title}">Top Responsables à relancer</text>${respRows}</g>
</svg>`;
  }
};
