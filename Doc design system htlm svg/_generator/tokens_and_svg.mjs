// Core design tokens, HTML frame wrapper & vector motion-ready SVG engine
// Compatible Remotion (@remotion/paths), GSAP (DrawSVG / MorphSVG / SplitText), Paper.js & Three.js

export const BRAND_THEMES = [
  { id: 'bordeaux', label: 'Rouge Bordeaux', swatch: '#8B0000', border: '#5F0B14', appBg: '#F4E5E7', surface: '#FFFFFF', text: '#2A0A0E', muted: '#6D3B42', topBar: '#5F0B14', topBarText: '#FFFFFF', tableHead: '#8B0000', panelBg: '#19070B', isDark: false },
  { id: 'automatique', label: 'Automatique', swatch: '#1D4ED8', border: '#1E3A8A', appBg: '#111620', surface: '#1A212D', text: '#F3F4F6', muted: '#9CA3AF', topBar: '#151A23', topBarText: '#F8FAFC', tableHead: '#1E3A8A', panelBg: '#111620', isDark: true },
  { id: 'blanc', label: 'Blanc', swatch: '#FFFFFF', border: '#94A3B8', appBg: '#F3F4F6', surface: '#FFFFFF', text: '#0F172A', muted: '#475569', topBar: '#FFFFFF', topBarText: '#0F172A', tableHead: '#FFFFFF', panelBg: '#FFFFFF', isDark: false },
  { id: 'noir', label: 'Noir Carbone', swatch: '#111827', border: '#374151', appBg: '#0D1117', surface: '#161B22', text: '#F9FAFB', muted: '#9CA3AF', topBar: '#0D1117', topBarText: '#F9FAFB', tableHead: '#18181B', panelBg: '#09090B', isDark: true },
  { id: 'bleu', label: 'Océan', swatch: '#1D4ED8', border: '#1E3A8A', appBg: '#E1ECF7', surface: '#FFFFFF', text: '#0F172A', muted: '#475569', topBar: '#0F3A68', topBarText: '#FFFFFF', tableHead: '#1D4ED8', panelBg: '#0A1429', isDark: false },
  { id: 'vert', label: 'Forêt', swatch: '#1B663E', border: '#153B24', appBg: '#DCE7DD', surface: '#FFFFFF', text: '#13261A', muted: '#476150', topBar: '#153B24', topBarText: '#FFFFFF', tableHead: '#1B663E', panelBg: '#0B2416', isDark: false },
  { id: 'violet', label: 'Prune', swatch: '#6D28D9', border: '#4C1D95', appBg: '#ECE3F5', surface: '#FFFFFF', text: '#1E1030', muted: '#5B4B73', topBar: '#3B125E', topBarText: '#FFFFFF', tableHead: '#6D28D9', panelBg: '#160B29', isDark: false },
  { id: 'graphite', label: 'Graphite', swatch: '#475569', border: '#334155', appBg: '#1A1D23', surface: '#242831', text: '#F1F5F9', muted: '#94A3B8', topBar: '#1F232B', topBarText: '#F8FAFC', tableHead: '#334155', panelBg: '#14171D', isDark: true },
  { id: 'marron', label: 'Marron Chocolat', swatch: '#6F3B1B', border: '#4A2511', appBg: '#EFE5DB', surface: '#FFFDFB', text: '#2A180D', muted: '#6B4C35', topBar: '#4A2511', topBarText: '#FFFFFF', tableHead: '#6F3B1B', panelBg: '#1C1008', isDark: false },
  { id: 'rouge', label: 'Rouge', swatch: '#DC2626', border: '#991B1B', appBg: '#F9E6E6', surface: '#FFFFFF', text: '#2A0B0B', muted: '#7F3535', topBar: '#991B1B', topBarText: '#FFFFFF', tableHead: '#DC2626', panelBg: '#1E090B', isDark: false },
  { id: 'rose', label: 'Rose', swatch: '#DB2777', border: '#831843', appBg: '#FBE7F1', surface: '#FFFFFF', text: '#2D0A1B', muted: '#7C3A58', topBar: '#831843', topBarText: '#FFFFFF', tableHead: '#DB2777', panelBg: '#230917', isDark: false },
  { id: 'sombre', label: 'Sombre', swatch: '#DB2777', border: '#9D174D', appBg: '#141416', surface: '#232328', text: '#F4F4F5', muted: '#A1A1AA', topBar: '#141416', topBarText: '#F4F4F5', tableHead: '#232328', panelBg: '#141416', isDark: true },
  { id: 'bordeaux-doux', label: 'Bordeaux Doux', swatch: '#6B1102', border: '#4A0B01', appBg: '#F6EFEF', surface: '#FFFFFF', text: '#1E1010', muted: '#6B5353', topBar: '#F6EFEF', topBarText: '#1E1010', tableHead: '#6B1102', panelBg: '#F6EFEF', isDark: false },
  { id: 'clair', label: 'Clair', swatch: '#F8FAFC', border: '#94A3B8', appBg: '#F8FAFC', surface: '#FFFFFF', text: '#0F172A', muted: '#475569', topBar: '#F8FAFC', topBarText: '#0F172A', tableHead: '#991B1B', panelBg: '#F8FAFC', isDark: false },
  { id: 'gris-fonce', label: 'Gris foncé', swatch: '#52525B', border: '#71717A', appBg: '#2B2D31', surface: '#35383E', text: '#F3F4F6', muted: '#A1A1AA', topBar: '#2B2D31', topBarText: '#F3F4F6', tableHead: '#3F424A', panelBg: '#2B2D31', isDark: true },
  { id: 'claire', label: 'Claire', swatch: '#FFFFFF', border: '#D1D5DB', appBg: '#FFFFFF', surface: '#FBFBFC', text: '#111827', muted: '#6B7280', topBar: '#FFFFFF', topBarText: '#111827', tableHead: '#18181B', panelBg: '#FFFFFF', isDark: false },
  { id: 'marron-sable', label: 'Marron Sable', swatch: '#6F3B1B', border: '#4A2511', appBg: '#F4EDE6', surface: '#FFFDFB', text: '#2A180D', muted: '#6B4C35', topBar: '#F4EDE6', topBarText: '#2A180D', tableHead: '#6F3B1B', panelBg: '#F4EDE6', isDark: false },
  { id: 'gris-clair', label: 'Gris clair', swatch: '#E4E1DC', border: '#B8B4AE', appBg: '#F8F7F6', surface: '#FFFFFF', text: '#1C1917', muted: '#57534E', topBar: '#F8F7F6', topBarText: '#1C1917', tableHead: '#292524', panelBg: '#F8F7F6', isDark: false },
  { id: 'noir-mat', label: 'Noir Mat', swatch: '#202020', border: '#525252', appBg: '#202020', surface: '#2C2C2C', text: '#F5F5F5', muted: '#A3A3A3', topBar: '#202020', topBarText: '#F5F5F5', tableHead: '#2F2F2F', panelBg: '#202020', isDark: true },
  { id: 'gris-moyen', label: 'Gris moyen', swatch: '#D6D3CD', border: '#A8A49E', appBg: '#EEEDE9', surface: '#FFFFFF', text: '#1B1A19', muted: '#5C5A55', topBar: '#EEEDE9', topBarText: '#1B1A19', tableHead: '#3B3A37', panelBg: '#EEEDE9', isDark: false },
  { id: 'noir-fonce', label: 'Noir foncé', swatch: '#191919', border: '#525252', appBg: '#191919', surface: '#262626', text: '#FAFAFA', muted: '#A1A1AA', topBar: '#191919', topBarText: '#FAFAFA', tableHead: '#262626', panelBg: '#191919', isDark: true },
];

export const TOKENS = {
  // Default brand signature (Rouge Bordeaux)
  appBg: '#F4E5E7',
  surface: '#FFFFFF',
  surfaceMuted: '#FAF1F2',
  border: '#E2C2C7',
  borderStrong: '#CBD5E1',
  text: '#2A0A0E',
  textDark: '#0F172A',
  muted: '#6D3B42',
  mutedSlate: '#475569',
  topBarBg: '#5F0B14',
  topBarText: '#FFFFFF',
  topBarBorder: '#FB7185',
  primary: '#8B0000',
  primaryHover: '#A10D0D',
  primaryLight: '#FFE4E6',
  stepBarBg: '#5F0B14',
  tableHeadBg: '#8B0000',
  tableHeadText: '#FFFFFF',
  // Context menu & dark inspector surfaces
  ctxBg: '#0F172A',
  ctxElevated: '#020617',
  ctxHover: '#1E293B',
  ctxBorder: '#334155',
  ctxText: '#E2E8F0',
  ctxMuted: '#94A3B8',
  // Semantic accents
  emerald: '#10B981',
  emeraldDark: '#059669',
  emeraldSoft: '#ECFDF5',
  sky: '#0EA5E9',
  skySoft: '#F0F9FF',
  amber: '#F59E0B',
  amberSoft: '#FFFBEB',
  violet: '#8B5CF6',
  violetSoft: '#F5F3FF',
  rose: '#F43F5E',
  roseSoft: '#FFF1F2',
  teal: '#14B8A6',
  tealSoft: '#F0FDFA',
  fontSans: "'Plus Jakarta Sans', 'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif",
  fontMono: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
};

export function escXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function slugId(str) {
  return String(str ?? 'node')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'node';
}

export function wrapLines(text, maxCharsPerLine = 32, maxLines = 4) {
  const raw = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!raw) return ['—'];
  const words = raw.split(' ');
  const lines = [];
  let current = '';
  for (const w of words) {
    if (!current) {
      current = w.length > maxCharsPerLine ? w.slice(0, maxCharsPerLine - 1) + '…' : w;
    } else if (current.length + 1 + w.length <= maxCharsPerLine) {
      current += ' ' + w;
    } else {
      lines.push(current);
      if (lines.length >= maxLines) {
        lines[lines.length - 1] = lines[lines.length - 1].slice(0, Math.max(4, maxCharsPerLine - 1)) + '…';
        return lines;
      }
      current = w.length > maxCharsPerLine ? w.slice(0, maxCharsPerLine - 1) + '…' : w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function svgTextLines(x, y, lines, { fontSize = 11, lineHeight = 14, fill = '#1E293B', fontWeight = '400', fontFamily = 'Plus Jakarta Sans, sans-serif', anchor = 'start' } = {}) {
  if (!Array.isArray(lines) || lines.length === 0) return '';
  const tspans = lines
    .map((ln, idx) => `<tspan x="${x}" dy="${idx === 0 ? 0 : lineHeight}">${escXml(ln)}</tspan>`)
    .join('');
  return `<text x="${x}" y="${y}" font-family="${escXml(fontFamily)}" font-size="${fontSize}" font-weight="${fontWeight}" fill="${fill}" text-anchor="${anchor}">${tspans}</text>`;
}

export function svgBadge(x, y, label, { bg = '#FFE4E6', border = '#FDA4AF', fill = '#881337', fontSize = 10, height = 20, padX = 8, rx = 5, id = '', motion = 'scale-in' } = {}) {
  const text = String(label ?? '');
  const w = Math.max(36, Math.round(text.length * (fontSize * 0.58) + padX * 2));
  const groupAttrs = id ? ` id="${escXml(id)}" data-motion-node="${escXml(id)}" data-motion-hint="${motion}"` : '';
  return {
    width: w,
    height,
    svg: `<g${groupAttrs}>
      <rect x="${x}" y="${y}" width="${w}" height="${height}" rx="${rx}" fill="${bg}" stroke="${border}" stroke-width="1"/>
      <text x="${x + w / 2}" y="${y + height / 2 + fontSize * 0.34}" font-family="Plus Jakarta Sans, sans-serif" font-size="${fontSize}" font-weight="600" fill="${fill}" text-anchor="middle">${escXml(text)}</text>
    </g>`,
  };
}

export function svgBtn(x, y, label, { width = null, height = 34, bg = '#8B0000', border = '#8B0000', fill = '#FFFFFF', fontSize = 11.5, rx = 8, fontWeight = '600', id = '', motion = 'cta-pulse', iconPath = '' } = {}) {
  const text = String(label ?? '');
  const hasIcon = Boolean(iconPath);
  const w = width ?? Math.max(84, Math.round(text.length * (fontSize * 0.58) + (hasIcon ? 42 : 28)));
  const gAttrs = id ? ` id="${escXml(id)}" data-motion-node="${escXml(id)}" data-motion-role="button" data-motion-hint="${motion}"` : '';
  const iconMarkup = hasIcon
    ? `<g transform="translate(${x + 11}, ${y + (height - 14) / 2}) scale(0.583)" fill="none" stroke="${fill}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${iconPath}</g>`
    : '';
  const textX = hasIcon ? x + 28 : x + w / 2;
  const anchor = hasIcon ? 'start' : 'middle';
  return {
    width: w,
    height,
    svg: `<g${gAttrs}>
      <rect x="${x}" y="${y}" width="${w}" height="${height}" rx="${rx}" fill="${bg}" stroke="${border}" stroke-width="1"/>
      ${iconMarkup}
      <text x="${textX}" y="${y + height / 2 + 4}" font-family="Plus Jakarta Sans, sans-serif" font-size="${fontSize}" font-weight="${fontWeight}" fill="${fill}" text-anchor="${anchor}">${escXml(text)}</text>
    </g>`,
  };
}

export function svgBrandLogo(cx, cy, r = 16, id = 'eaudit-brand-logo') {
  return `<g id="${escXml(id)}" data-motion-node="${escXml(id)}" data-motion-role="brand-emblem" data-motion-hint="rotate-orbit">
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="#FACC15" stroke="#B91C1C" stroke-width="1.5"/>
    <circle cx="${cx}" cy="${cy}" r="${Math.round(r * 0.62)}" fill="none" stroke="#B91C1C" stroke-width="${Math.max(2, Math.round(r * 0.22))}" stroke-dasharray="${Math.round(r * 1.15)} ${Math.round(r * 0.52)}"/>
    <circle cx="${cx}" cy="${cy - Math.round(r * 0.62)}" r="${Math.max(2, Math.round(r * 0.19))}" fill="#DC2626" stroke="#FFFFFF" stroke-width="1"/>
    <circle cx="${cx + Math.round(r * 0.54)}" cy="${cy + Math.round(r * 0.34)}" r="${Math.max(2, Math.round(r * 0.19))}" fill="#DC2626" stroke="#FFFFFF" stroke-width="1"/>
    <circle cx="${cx - Math.round(r * 0.54)}" cy="${cy + Math.round(r * 0.34)}" r="${Math.max(2, Math.round(r * 0.19))}" fill="#DC2626" stroke="#FFFFFF" stroke-width="1"/>
  </g>`;
}

// Common Lucide-compatible 24x24 SVG path fragments
export const ICONS = {
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  chevronRight: '<path d="m9 18 6-6-6-6"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  panelRight: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M15 3v18"/>',
  palette: '<circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>',
  key: '<path d="m15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4"/><path d="m21 2-9.6 9.6"/><circle cx="7.5" cy="15.5" r="5.5"/>',
  play: '<polygon points="6 3 20 12 6 21 6 3"/>',
  send: '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
  paperclip: '<path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
  table: '<path d="M12 3v18"/><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/>',
  fileText: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
  layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
  database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5V19A9 3 0 0 0 21 19V5"/><path d="M3 12A9 3 0 0 0 21 12"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
  folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  calendar: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  monitor: '<rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/>',
  barChart: '<line x1="12" x2="12" y1="20" y2="10"/><line x1="18" x2="18" y1="20" y2="4"/><line x1="6" x2="6" y1="20" y2="16"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/>',
  undo: '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/>',
  redo: '<path d="M21 7v6h-6"/><path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3l3 2.7"/>',
};

/**
 * Renders a complete SVG table card with dynamic row height & wrapped cells.
 * Returns { svg, height }
 */
export function renderSvgTable(table, x, y, width, opts = {}) {
  const {
    headBg = '#8B0000',
    headText = '#FFFFFF',
    accentBg = '#FAF1F2',
    border = '#E2C2C7',
    idPrefix = 'table',
    maxCols = 8,
  } = opts;

  const origHeaders = Array.isArray(table.headers) ? table.headers : [];
  const visibleCount = Math.min(origHeaders.length, maxCols);
  const headers = origHeaders.slice(0, visibleCount);
  if (origHeaders.length > maxCols) {
    headers[headers.length - 1] = `${headers[headers.length - 1]} (+${origHeaders.length - maxCols} col.)`;
  }
  const rows = Array.isArray(table.rows) ? table.rows : [];
  const colCount = Math.max(1, headers.length);

  // Proportional column widths: narrow numeric/no columns, wider description columns
  const weights = headers.map((h) => {
    const hl = String(h).toLowerCase();
    if (/^(n°|no|ctr|x-ref|sig|code|symbole)/i.test(hl)) return 0.55;
    if (/^(rubrique|champ|etape|norme|reference|client|exercice|statut|risque|impact|probabilité|conclusion)/i.test(hl)) return 1.15;
    if (/^(description|constat|observation|recommendation|recommandation|travaux|contrôle|point|intitule|objectifs|résultats)/i.test(hl)) return 2.4;
    return 1.25;
  });
  const totalWeight = weights.reduce((a, b) => a + b, 0) || colCount;
  const colWidths = weights.map((w) => (w / totalWeight) * width);
  const colXs = [];
  let cx = x;
  for (const w of colWidths) {
    colXs.push(cx);
    cx += w;
  }

  const titleBarH = 30;
  const headerRowH = 28;
  let curY = y + titleBarH + headerRowH;

  const rowLayouts = rows.map((row) => {
    const cells = headers.map((_, ci) => String(row[ci] ?? '—'));
    const wrappedCells = cells.map((val, ci) => {
      const approxChars = Math.max(8, Math.floor((colWidths[ci] - 14) / 6.1));
      return wrapLines(val, approxChars, 5);
    });
    const maxLn = Math.max(1, ...wrappedCells.map((l) => l.length));
    const rowH = Math.max(28, maxLn * 13 + 12);
    const top = curY;
    curY += rowH;
    return { wrappedCells, rowH, top };
  });

  const totalH = Math.max(titleBarH + headerRowH + 28, curY - y);
  const tblId = slugId(`${idPrefix}-${table.title || 't'}`);

  const headerCellsSvg = headers
    .map((h, ci) => {
      const cw = colWidths[ci];
      const cx0 = colXs[ci];
      const label = wrapLines(h, Math.max(8, Math.floor((cw - 12) / 6.3)), 1)[0];
      return `<rect x="${cx0}" y="${y + titleBarH}" width="${cw}" height="${headerRowH}" fill="${headBg}" stroke="rgba(255,255,255,0.18)" stroke-width="0.8"/>
      <text x="${cx0 + 8}" y="${y + titleBarH + 18}" font-family="Plus Jakarta Sans, sans-serif" font-size="10.5" font-weight="700" fill="${headText}">${escXml(label)}</text>`;
    })
    .join('');

  const rowsSvg = rowLayouts
    .map((rl, ri) => {
      const rowBg = ri % 2 === 0 ? '#FFFFFF' : '#FCF7F8';
      const cellsSvg = rl.wrappedCells
        .map((lines, ci) => {
          const cw = colWidths[ci];
          const cx0 = colXs[ci];
          const isFirstKeyCol = colCount === 2 && ci === 0;
          const isAlert = lines.join(' ').match(/Non-satisfaisant|Critique|Élevé|-75 000|Échue/i);
          const isOk = lines.join(' ').match(/^Satisfaisant$|^Oui$|^Validé$|^Réalisé$/i);
          const textFill = isAlert ? '#B91C1C' : isOk ? '#047857' : isFirstKeyCol ? '#5F0B14' : '#1E293B';
          const fw = isFirstKeyCol || isAlert || isOk ? '600' : '400';
          return `<rect x="${cx0}" y="${rl.top}" width="${cw}" height="${rl.rowH}" fill="${isFirstKeyCol ? accentBg : rowBg}" stroke="${border}" stroke-width="0.7"/>
          ${svgTextLines(cx0 + 8, rl.top + 16, lines, { fontSize: 10.2, lineHeight: 13, fill: textFill, fontWeight: fw })}`;
        })
        .join('');
      return `<g id="${tblId}-row-${ri}" data-motion-node="${tblId}-row-${ri}" data-motion-hint="stagger-row">${cellsSvg}</g>`;
    })
    .join('');

  const svg = `<g id="${tblId}" data-motion-node="${tblId}" data-motion-role="data-table" data-motion-hint="slide-up">
    <rect x="${x}" y="${y}" width="${width}" height="${totalH}" rx="8" fill="#FFFFFF" stroke="${border}" stroke-width="1.2"/>
    <path d="M${x + 8} ${y} H${x + width - 8} Q${x + width} ${y} ${x + width} ${y + 8} V${y + titleBarH} H${x} V${y + 8} Q${x} ${y} ${x + 8} ${y} Z" fill="${accentBg}" stroke="${border}" stroke-width="1"/>
    <text x="${x + 12}" y="${y + 19}" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" font-weight="700" fill="#5F0B14">${escXml(table.title)}</text>
    <text x="${x + width - 12}" y="${y + 19}" font-family="JetBrains Mono, monospace" font-size="10" font-weight="600" fill="#6D3B42" text-anchor="end">${rows.length} ligne${rows.length > 1 ? 's' : ''} · ${origHeaders.length} col.</text>
    ${headerCellsSvg}
    ${rowsSvg}
  </g>`;

  return { svg, height: totalH };
}

/**
 * Wraps a complete standalone vector SVG document with <defs>, grid optional & motion metadata.
 */
export function buildSvgDocument({ width = 1280, height = 720, title = 'E-audit Component', category = 'Design System', motionPreset = 'remotion-three-paper-gsap', bg = '#F8FAFC', defs = '', body = '' }) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" data-design-system="E-audit" data-category="${escXml(category)}" data-motion-engine="${escXml(motionPreset)}">
  <title>${escXml(title)}</title>
  <defs>
    <linearGradient id="ea-grad-bordeaux" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#5F0B14"/>
      <stop offset="100%" stop-color="#8B0000"/>
    </linearGradient>
    <linearGradient id="ea-grad-dark" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#0F172A"/>
      <stop offset="100%" stop-color="#020617"/>
    </linearGradient>
    <filter id="ea-shadow-sm" x="-4%" y="-4%" width="108%" height="112%">
      <feDropShadow dx="0" dy="2" stdDeviation="4" flood-color="#0F172A" flood-opacity="0.08"/>
    </filter>
    <filter id="ea-shadow-lg" x="-8%" y="-6%" width="116%" height="118%">
      <feDropShadow dx="0" dy="10" stdDeviation="16" flood-color="#020617" flood-opacity="0.28"/>
    </filter>
    ${defs}
  </defs>
  <rect id="canvas-backdrop" data-motion-node="canvas-backdrop" x="0" y="0" width="${width}" height="${height}" fill="${bg}"/>
  ${body}
</svg>
`;
}

/**
 * Renders a crisp HTML Table block matching E-audit styling.
 */
export function renderHtmlTable(table, accent = '#8B0000') {
  const headers = Array.isArray(table.headers) ? table.headers : [];
  const rows = Array.isArray(table.rows) ? table.rows : [];
  const ths = headers.map((h) => `<th>${escHtml(h)}</th>`).join('');
  const trs = rows
    .map((r) => {
      const tds = headers
        .map((_, ci) => {
          const val = String(r[ci] ?? '—');
          const isKey = headers.length === 2 && ci === 0;
          const isBad = /Non-satisfaisant|Critique|Élevé|-75 000|Échue/i.test(val);
          const isGood = /^(Satisfaisant|Oui|Validé|Réalisé)$/i.test(val.trim());
          const cls = isKey ? 'cell-key' : isBad ? 'cell-alert' : isGood ? 'cell-ok' : '';
          return `<td class="${cls}">${escHtml(val).replace(/\n/g, '<br/>')}</td>`;
        })
        .join('');
      return `<tr>${tds}</tr>`;
    })
    .join('');

  return `<section class="ea-table-card" data-motion-node="${slugId(table.title)}">
    <header class="ea-table-titlebar">
      <span class="ea-table-title">${escHtml(table.title)}</span>
      <span class="ea-table-meta">${rows.length} ligne(s) · ${headers.length} col.</span>
    </header>
    <div class="ea-table-scroll">
      <table class="ea-table" style="--ea-thead:${accent};">
        <thead><tr>${ths}</tr></thead>
        <tbody>${trs}</tbody>
      </table>
    </div>
  </section>`;
}

/**
 * Wraps standalone HTML document with Figma-style artboard chrome, clean styles, and SVG + Live HTML inspection.
 */
export function buildHtmlDocument({ title, category, description, motionNodes = [], svgRelPath = '', inlineSvg = '', htmlPreview = '', widthLabel = '1280px', extraCss = '', extraScript = '' }) {
  const motionChips = motionNodes
    .slice(0, 14)
    .map((n) => `<code class="motion-chip">${escHtml(n)}</code>`)
    .join('');

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escHtml(title)} — Design System E-audit</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap" rel="stylesheet" />
  <style>
    :root {
      --app-bg: #F4E5E7;
      --surface: #FFFFFF;
      --surface-muted: #FAF1F2;
      --border: #E2C2C7;
      --text: #2A0A0E;
      --muted: #6D3B42;
      --topbar: #5F0B14;
      --primary: #8B0000;
      --ctx-bg: #0F172A;
      --ctx-border: #334155;
      --font-sans: 'Plus Jakarta Sans', 'DM Sans', system-ui, sans-serif;
      --font-mono: 'JetBrains Mono', monospace;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: #F1F5F9;
      color: #0F172A;
      font-family: var(--font-sans);
      line-height: 1.5;
    }
    .ds-header {
      background: #5F0B14;
      color: #FFFFFF;
      padding: 14px 28px;
      border-bottom: 2px solid #FB7185;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
    }
    .ds-brand {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .ds-brand-title { font-size: 16px; font-weight: 700; margin: 0; }
    .ds-brand-sub { font-size: 12px; color: #FECDD3; margin: 0; }
    .ds-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .ds-tab-btn {
      background: rgba(255,255,255,0.14);
      color: #FFFFFF;
      border: 1px solid rgba(255,255,255,0.28);
      border-radius: 8px;
      padding: 7px 13px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      text-decoration: none;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .ds-tab-btn.active, .ds-tab-btn:hover { background: #8B0000; border-color: #FDA4AF; }
    .ds-main { max-width: 1420px; margin: 24px auto; padding: 0 24px 48px; }
    .ds-meta-strip {
      background: #FFFFFF;
      border: 1px solid #CBD5E1;
      border-radius: 12px;
      padding: 16px 20px;
      margin-bottom: 20px;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 20px;
      flex-wrap: wrap;
    }
    .ds-meta-strip h1 { margin: 0 0 4px; font-size: 20px; color: #0F172A; }
    .ds-meta-strip p { margin: 0; font-size: 13px; color: #475569; }
    .ds-kicker { font-size: 11px; font-weight: 700; color: #8B0000; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 4px; }
    .motion-bar { margin-top: 10px; display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
    .motion-label { font-size: 11px; font-weight: 600; color: #334155; }
    .motion-chip {
      font-family: var(--font-mono);
      font-size: 10.5px;
      background: #F8FAFC;
      border: 1px solid #CBD5E1;
      color: #1E293B;
      padding: 2px 7px;
      border-radius: 5px;
    }
    .artboard-panel {
      background: #FFFFFF;
      border: 1px solid #CBD5E1;
      border-radius: 14px;
      overflow: hidden;
      box-shadow: 0 4px 16px rgba(15,23,42,0.06);
    }
    .artboard-bar {
      background: #F8FAFC;
      border-bottom: 1px solid #E2E8F0;
      padding: 10px 18px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 12px;
      color: #475569;
    }
    .artboard-canvas { padding: 24px; background: #F4E5E7; overflow-x: auto; }
    .svg-canvas { padding: 20px; background: #E2E8F0; overflow-x: auto; display: none; text-align: center; }
    .svg-canvas svg { max-width: 100%; height: auto; border-radius: 10px; box-shadow: 0 8px 24px rgba(15,23,42,0.12); background: #FFFFFF; }
    /* Shared E-audit HTML UI Styles */
    .ea-card { background: #FFFFFF; border: 1px solid #E2C2C7; border-radius: 12px; padding: 16px; }
    .ea-btn { display: inline-flex; align-items: center; gap: 7px; font-family: inherit; font-size: 12px; font-weight: 600; border-radius: 8px; padding: 8px 14px; cursor: pointer; border: 1px solid transparent; white-space: nowrap; }
    .ea-btn-primary { background: #8B0000; color: #FFFFFF; border-color: #F87171; }
    .ea-btn-secondary { background: #FFFFFF; color: #2A0A0E; border-color: #E2C2C7; }
    .ea-btn-dark { background: #0F172A; color: #F8FAFC; border-color: #334155; }
    .ea-step-block { background: #FFFFFF; border: 1.5px solid #8B0000; border-radius: 14px; overflow: hidden; box-shadow: 0 4px 18px rgba(95,11,20,0.08); }
    .ea-step-topbar { background: #5F0B14; color: #FFFFFF; padding: 14px 18px; display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap; border-bottom: 2px solid #FB7185; }
    .ea-step-topbar-title { font-size: 15px; font-weight: 700; }
    .ea-step-topbar-sub { font-size: 12px; color: #FECDD3; margin-top: 2px; }
    .ea-step-body { padding: 18px; display: flex; flex-direction: column; gap: 16px; background: #FAF1F2; }
    .ea-table-card { background: #FFFFFF; border: 1px solid #E2C2C7; border-radius: 10px; overflow: hidden; }
    .ea-table-titlebar { background: #FAF1F2; border-bottom: 1px solid #E2C2C7; padding: 9px 14px; display: flex; justify-content: space-between; align-items: center; }
    .ea-table-title { font-size: 12.5px; font-weight: 700; color: #5F0B14; }
    .ea-table-meta { font-family: var(--font-mono); font-size: 11px; color: #6D3B42; }
    .ea-table-scroll { overflow-x: auto; }
    .ea-table { width: 100%; border-collapse: collapse; font-size: 12px; font-variant-numeric: tabular-nums; }
    .ea-table th { background: var(--ea-thead, #8B0000); color: #FFFFFF; text-align: left; padding: 8px 11px; font-weight: 600; font-size: 11.5px; border-right: 1px solid rgba(255,255,255,0.16); white-space: nowrap; }
    .ea-table td { padding: 8px 11px; border-top: 1px solid #E2C2C7; border-right: 1px solid #F1DCE0; vertical-align: top; color: #1E293B; }
    .ea-table tr:nth-child(even) td { background: #FCF7F8; }
    .ea-table td.cell-key { background: #FAF1F2; font-weight: 700; color: #5F0B14; width: 210px; }
    .ea-table td.cell-alert { color: #B91C1C; font-weight: 600; }
    .ea-table td.cell-ok { color: #047857; font-weight: 600; }
    .ctx-menu-box { width: 310px; background: #0F172A; color: #E2E8F0; border: 1px solid #334155; border-radius: 12px; padding: 6px 0; box-shadow: 0 18px 40px rgba(2,6,23,0.45); font-size: 12px; }
    .ctx-header { padding: 7px 14px; border-bottom: 1px solid #1E293B; color: #94A3B8; font-size: 11px; font-weight: 600; }
    .ctx-item { padding: 7px 14px; display: flex; align-items: center; justify-content: space-between; gap: 10px; }
    .ctx-item:hover { background: #1E293B; color: #FFFFFF; }
    .ctx-subbox { margin: 4px 8px 6px; background: #020617; border: 1px solid #1E293B; border-radius: 8px; padding: 6px; }
    .grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 16px; }
    .grid-3 { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 14px; }
    .grid-4 { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; }
    ${extraCss}
  </style>
</head>
<body>
  <header class="ds-header">
    <div class="ds-brand">
      <svg width="30" height="30" viewBox="0 0 36 36" aria-hidden="true">
        <circle cx="18" cy="18" r="16" fill="#FACC15" stroke="#B91C1C" stroke-width="1.5"/>
        <circle cx="18" cy="18" r="10" fill="none" stroke="#B91C1C" stroke-width="3.5" stroke-dasharray="18 8"/>
        <circle cx="18" cy="8" r="3" fill="#DC2626" stroke="#FFFFFF" stroke-width="1"/>
        <circle cx="27" cy="23" r="3" fill="#DC2626" stroke="#FFFFFF" stroke-width="1"/>
        <circle cx="9" cy="23" r="3" fill="#DC2626" stroke="#FFFFFF" stroke-width="1"/>
      </svg>
      <div>
        <p class="ds-brand-title">E-audit Design System · ${escHtml(category)}</p>
        <p class="ds-brand-sub">${escHtml(title)} · Figma-ready HTML + SVG Motion Layers</p>
      </div>
    </div>
    <div class="ds-actions">
      <button type="button" class="ds-tab-btn active" id="btn-mode-html" onclick="switchMode('html')">Vue HTML Interactive</button>
      <button type="button" class="ds-tab-btn" id="btn-mode-svg" onclick="switchMode('svg')">Vue Vectorielle SVG</button>
      ${svgRelPath ? `<a class="ds-tab-btn" href="${escHtml(svgRelPath)}" download>Télécharger .svg</a>` : ''}
    </div>
  </header>
  <main class="ds-main">
    <section class="ds-meta-strip">
      <div>
        <div class="ds-kicker">${escHtml(category)}</div>
        <h1>${escHtml(title)}</h1>
        <p>${escHtml(description)}</p>
        ${motionChips ? `<div class="motion-bar"><span class="motion-label">Calques Motion (Remotion / Three.js / Paper.js / GSAP) :</span>${motionChips}</div>` : ''}
      </div>
      <div style="font-family:var(--font-mono);font-size:11.5px;color:#475569;text-align:right;">
        <div>Viewport : <strong>${escHtml(widthLabel)}</strong></div>
        <div>Thème signature : <strong>Rouge Bordeaux (#8B0000)</strong></div>
      </div>
    </section>

    <section class="artboard-panel">
      <div class="artboard-bar">
        <span>Artboard · ${escHtml(title)}</span>
        <span style="font-family:var(--font-mono);">XML / CSS Tokens · Tabular Numerals</span>
      </div>
      <div id="view-html" class="artboard-canvas">
        ${htmlPreview}
      </div>
      <div id="view-svg" class="svg-canvas">
        ${inlineSvg}
      </div>
    </section>
  </main>
  <script>
    function switchMode(mode) {
      var h = document.getElementById('view-html');
      var s = document.getElementById('view-svg');
      var bh = document.getElementById('btn-mode-html');
      var bs = document.getElementById('btn-mode-svg');
      if (mode === 'svg') {
        h.style.display = 'none'; s.style.display = 'block';
        bh.classList.remove('active'); bs.classList.add('active');
      } else {
        s.style.display = 'none'; h.style.display = 'block';
        bs.classList.remove('active'); bh.classList.add('active');
      }
    }
    ${extraScript}
  </script>
</body>
</html>
`;
}
