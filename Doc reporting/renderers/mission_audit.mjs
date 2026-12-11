import { escXml, fmtPct, truncate } from "./svg_utils.mjs";

export const MISSION_AUDIT_RENDERERS = {
  // MSN-01 : Bandeau KPI d'avancement des travaux (6 indicateurs)
  "MSN-01": (comp, t, code) => {
    const v = comp.valeurs_actuelles;
    const taux = v.taux_validation_pct ?? 0;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 320" font-family="Arial,Helvetica,sans-serif" data-code="${escXml(code)}" data-id="${escXml(comp.id)}">
  <rect width="860" height="320" rx="12" fill="${t.canvas}" stroke="${t.border}" stroke-width="1.2"/>
  <g id="${code}-header">
    <text x="20" y="32" font-size="15.5" font-weight="700" fill="${t.title}">[${escXml(code)}] ${escXml(comp.description_statistique_descriptive.titre)}</text>
    <text x="840" y="32" text-anchor="end" font-size="11" fill="${t.muted}">Périmètre total : ${v.documents_total} documents (tous workflows)</text>
  </g>
  <g id="${code}-kpi-valid">
    <rect x="20" y="48" width="266" height="114" rx="10" fill="${t.cardBg}" stroke="${t.border}"/>
    <text x="34" y="70" font-size="11.5" font-weight="600" fill="${t.muted}">Documents validés</text>
    <text x="34" y="114" font-size="28" font-weight="800" fill="${t.green}">${v.documents_valides}</text>
    <text x="108" y="114" font-size="13.5" font-weight="600" fill="${t.muted}">/ ${v.documents_total} (${taux}%)</text>
    <rect x="34" y="132" width="238" height="8" rx="4" fill="${t.track}"/>
    <rect x="34" y="132" width="${Math.round((Math.min(100, taux) / 100) * 238)}" height="8" rx="4" fill="${t.green}"/>
  </g>
  <g id="${code}-kpi-notes">
    <rect x="297" y="48" width="266" height="114" rx="10" fill="${t.cardBg}" stroke="${t.border}"/>
    <text x="311" y="70" font-size="11.5" font-weight="600" fill="${t.muted}">Notes de revue Manager</text>
    <text x="311" y="114" font-size="28" font-weight="800" fill="${v.notes_revue_ouvertes > 0 ? t.orange : t.green}">${v.notes_revue_ouvertes}</text>
    <text x="366" y="114" font-size="13" font-weight="600" fill="${t.muted}">ouverte(s)</text>
    <text x="311" y="146" font-size="11" fill="${t.muted}">${v.notes_revue_levees} levée(s) · Points en suspens</text>
  </g>
  <g id="${code}-kpi-echues">
    <rect x="574" y="48" width="266" height="114" rx="10" fill="${t.cardBg}" stroke="${t.border}"/>
    <text x="588" y="70" font-size="11.5" font-weight="600" fill="${t.muted}">Échéances échues non validées</text>
    <text x="588" y="114" font-size="28" font-weight="800" fill="${v.echeances_echues > 0 ? t.red : t.green}">${v.echeances_echues}</text>
    <text x="588" y="146" font-size="11" font-weight="700" fill="${t.red}">${fmtPct((v.echeances_echues / Math.max(v.documents_total, 1)) * 100)} du stock documentaire</text>
  </g>
  <g id="${code}-kpi-sans-revue">
    <rect x="20" y="176" width="266" height="114" rx="10" fill="${t.cardBg}" stroke="${t.border}"/>
    <text x="34" y="198" font-size="11.5" font-weight="600" fill="${t.muted}">Sans revue Manager</text>
    <text x="34" y="242" font-size="28" font-weight="800" fill="${t.blue}">${v.sans_revue_manager}</text>
    <text x="34" y="274" font-size="11" fill="${t.muted}">${fmtPct((v.sans_revue_manager / Math.max(v.documents_total, 1)) * 100)} en attente d'examen</text>
  </g>
  <g id="${code}-kpi-vierges">
    <rect x="297" y="176" width="266" height="114" rx="10" fill="${t.cardBg}" stroke="${t.border}"/>
    <text x="311" y="198" font-size="11.5" font-weight="600" fill="${t.muted}">Contenus vierges (Word vides)</text>
    <text x="311" y="242" font-size="28" font-weight="800" fill="${t.orange}">${v.contenus_vierges_word}</text>
    <text x="311" y="274" font-size="11" fill="${t.muted}">${fmtPct((v.contenus_vierges_word / Math.max(v.documents_total, 1)) * 100)} à rédiger</text>
  </g>
  <g id="${code}-kpi-pin">
    <rect x="574" y="176" width="266" height="114" rx="10" fill="${t.cardBg}" stroke="${t.border}"/>
    <text x="588" y="198" font-size="11.5" font-weight="600" fill="${t.muted}">Éléments verrouillés (PIN)</text>
    <text x="588" y="242" font-size="28" font-weight="800" fill="${t.title}">${v.elements_verrouilles_pin}</text>
    <text x="588" y="274" font-size="11" fill="${t.muted}">Aucun blocage PIN actif</text>
  </g>
</svg>`;
  },

  // MSN-02 : Barre segmentée 100% des statuts de mission
  "MSN-02": (comp, t, code) => {
    const v = comp.valeurs_actuelles;
    const stats = v.statuts || [];
    const total = v.total_documents || stats.reduce((s, x) => s + x.count, 0) || 1;
    const colMap = { Validés: t.green, "En revue": t.orange, "En cours": t.blue, "À faire": t.slate };
    const barX = 24;
    const barW = 812;
    let curX = barX;
    const segments = stats
      .map((s, idx) => {
        const w = (s.count / total) * barW;
        const x = curX;
        curX += w;
        const col = colMap[s.statut] || s.couleur || t.blue;
        return `<g id="${code}-seg-${idx}"><rect x="${x.toFixed(1)}" y="86" width="${Math.max(2, w).toFixed(1)}" height="36" fill="${col}"/>${w > 54 ? `<text x="${(x + w / 2).toFixed(1)}" y="108" text-anchor="middle" font-size="11.5" font-weight="700" fill="#FFFFFF">${fmtPct(s.pct)}</text>` : ""}</g>`;
      })
      .join("");
    const cards = stats
      .map((s, idx) => {
        const cardW = 194;
        const x = 24 + idx * (cardW + 12);
        const col = colMap[s.statut] || s.couleur || t.blue;
        return `<g id="${code}-card-${idx}"><rect x="${x}" y="144" width="${cardW}" height="82" rx="8" fill="${t.subCardBg}" stroke="${t.border}"/><rect x="${x + 12}" y="160" width="10" height="10" rx="2" fill="${col}"/><text x="${x + 28}" y="169" font-size="12" font-weight="700" fill="${t.text}">${escXml(s.statut)}</text><text x="${x + 12}" y="202" font-size="22" font-weight="800" fill="${t.title}">${s.count}</text><text x="${x + cardW - 12}" y="202" text-anchor="end" font-size="12.5" font-weight="700" fill="${col}">${fmtPct(s.pct)}</text></g>`;
      })
      .join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 250" font-family="Arial,Helvetica,sans-serif" data-code="${escXml(code)}" data-id="${escXml(comp.id)}">
  <rect width="860" height="250" rx="12" fill="${t.cardBg}" stroke="${t.border}" stroke-width="1.4"/>
  <g id="${code}-header"><text x="24" y="34" font-size="16" font-weight="700" fill="${t.title}">[${escXml(code)}] ${escXml(comp.description_statistique_descriptive.titre)}</text><text x="24" y="54" font-size="11.5" fill="${t.muted}">Total : ${v.total_documents} documents · Taux global validé : ${v.taux_validation_pct}%</text></g>
  <g id="${code}-stacked-bar">${segments}</g>
  <g id="${code}-cards">${cards}</g>
</svg>`;
  },

  // MSN-03 : Gantt d'avancement par branche workflow
  "MSN-03": (comp, t, code) => {
    const v = comp.valeurs_actuelles;
    const branches = v.branches || [];
    const rowH = 34;
    const startY = 104;
    const height = startY + branches.length * rowH + 20;
    const barX = 330;
    const barMaxW = 360;
    const spaceTag = (id) => {
      if (String(id).startsWith("user-")) return "[Workflow]";
      if (String(id).startsWith("team-")) return "[Team Workflow]";
      if (String(id).startsWith("sar-")) return "[SAR]";
      return "[Branche]";
    };
    const rows = branches
      .map((b, idx) => {
        const y = startY + idx * rowH;
        const tot = b.total || 1;
        const wV = b.total > 0 ? (b.validated / tot) * barMaxW : 0;
        const wR = b.total > 0 ? (b.inReview / tot) * barMaxW : 0;
        const wP = b.total > 0 ? (b.inProgress / tot) * barMaxW : 0;
        const label = `${spaceTag(b.id)} ${b.label}`;
        return `<g id="${code}-branch-${idx}"><text x="24" y="${y + 18}" font-size="11" font-weight="600" fill="${t.text}">${escXml(truncate(label, 38))}</text><rect x="${barX}" y="${y + 5}" width="${barMaxW}" height="16" rx="4" fill="${t.track}"/>${wV > 0 ? `<rect x="${barX}" y="${y + 5}" width="${wV.toFixed(1)}" height="16" fill="${t.green}"/>` : ""}${wR > 0 ? `<rect x="${(barX + wV).toFixed(1)}" y="${y + 5}" width="${wR.toFixed(1)}" height="16" fill="${t.orange}"/>` : ""}${wP > 0 ? `<rect x="${(barX + wV + wR).toFixed(1)}" y="${y + 5}" width="${wP.toFixed(1)}" height="16" fill="${t.blue}"/>` : ""}<text x="${barX + barMaxW + 14}" y="${y + 18}" font-size="11" font-weight="700" fill="${t.title}">${b.validated}/${b.total}</text><text x="836" y="${y + 18}" text-anchor="end" font-size="11" font-weight="800" fill="${b.percent >= 60 ? t.green : b.percent > 0 ? t.blue : t.muted}">${b.percent}%</text></g>`;
      })
      .join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 ${height}" font-family="Arial,Helvetica,sans-serif" data-code="${escXml(code)}" data-id="${escXml(comp.id)}">
  <rect width="860" height="${height}" rx="12" fill="${t.cardBg}" stroke="${t.border}" stroke-width="1.4"/>
  <g id="${code}-header"><text x="24" y="34" font-size="16" font-weight="700" fill="${t.title}">[${escXml(code)}] ${escXml(comp.description_statistique_descriptive.titre)}</text><text x="24" y="54" font-size="11.5" fill="${t.muted}">${v.nombre_branches} branches analysées sur Workflow, Team Workflow et SAR</text></g>
  <g id="${code}-legend" font-size="10.5" fill="${t.muted}">
    <rect x="520" y="24" width="10" height="10" rx="2" fill="${t.green}"/><text x="534" y="33">Validés</text>
    <rect x="596" y="24" width="10" height="10" rx="2" fill="${t.orange}"/><text x="610" y="33">En revue</text>
    <rect x="676" y="24" width="10" height="10" rx="2" fill="${t.blue}"/><text x="690" y="33">En cours</text>
    <rect x="756" y="24" width="10" height="10" rx="2" fill="${t.track}"/><text x="770" y="33">À faire</text>
  </g>
  <rect x="20" y="68" width="820" height="26" rx="6" fill="${t.headBg}"/>
  <g id="${code}-cols" font-size="10.5" font-weight="700" fill="${t.headFg}"><text x="28" y="85">Branche &amp; Espace</text><text x="${barX}" y="85">Progression relative</text><text x="748" y="85" text-anchor="end">Validés</text><text x="836" y="85" text-anchor="end">Taux</text></g>
  <g id="${code}-bars">${rows}</g>
</svg>`;
  }
};
