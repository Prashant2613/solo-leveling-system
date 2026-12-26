/**
 * Solo Leveling System — Solid Anime Hunter Figures (All 10 Ranks)
 * Renders high-detail opaque Solo Leveling anime portraits from ./assets/figures/<RANK>.jpg
 * with a crisp solid cel-shaded SVG fallback if an asset is missing.
 */

const RANK_PORTRAIT_FILES = {
  E: './assets/figures/E.jpg',
  D: './assets/figures/D.jpg',
  C: './assets/figures/C.jpg',
  B: './assets/figures/B.jpg',
  A: './assets/figures/A.jpg',
  S: './assets/figures/S.jpg',
  MARSHAL: './assets/figures/MARSHAL.jpg',
  GRAND_MARSHAL: './assets/figures/GRAND_MARSHAL.jpg',
  MONARCH_RULER: './assets/figures/MONARCH_RULER.jpg',
  ABSOLUTE_BEING: './assets/figures/ABSOLUTE_BEING.jpg',
};

export function renderAnimeHunterFigure(rank, { mode = 'full', fireGlaze = false } = {}) {
  const portraitUrl = RANK_PORTRAIT_FILES[rank.id];
  const fallbackSvg = renderFallbackAnimeSvg(rank, { mode, fireGlaze });

  if (!portraitUrl) {
    return fallbackSvg;
  }

  const posClass = mode === 'avatar' ? 'is-avatar' : 'is-full';
  const glazeClass = fireGlaze ? 'is-fire-glazed' : '';

  return `
    <div class="anime-figure-wrap ${posClass} ${glazeClass}">
      <img
        src="${portraitUrl}"
        alt="${rank.name} (${rank.classification}) Hunter Figure"
        class="anime-figure-img"
        loading="eager"
        onerror="this.style.display='none'; if (this.nextElementSibling) this.nextElementSibling.style.display='block';"
      />
      <div class="anime-figure-fallback" style="display:none; width:100%; height:100%;">
        ${fallbackSvg}
      </div>
      ${
        mode === 'full'
          ? `<div class="anime-figure-caption" style="border-color:${rank.accent}; color:${rank.secondary}">
              ${rank.shortLabel} • ${rank.classification.toUpperCase()}
            </div>`
          : ''
      }
    </div>
  `;
}

export function renderFallbackAnimeSvg(rank, { mode = 'full', fireGlaze = false } = {}) {
  const idx = rank.index;
  const accent = rank.accent;
  const secondary = rank.secondary;
  const uid = `${rank.id}_${mode}_${Math.random().toString(36).slice(2, 6)}`;

  const eyeColor =
    idx <= 0 ? '#94a3b8' :
    idx <= 2 ? '#22d3ee' :
    idx <= 4 ? '#60a5fa' :
    idx === 5 ? '#fb7185' :
    idx === 6 ? '#facc15' :
    idx <= 8 ? '#c084fc' : '#ffffff';

  const coatPrimary =
    idx === 0 ? '#1f2937' :
    idx === 1 ? '#172536' :
    idx === 2 ? '#0f1f3d' :
    idx === 3 ? '#172554' :
    idx === 4 ? '#1e1b4b' :
    idx === 5 ? '#2b0b18' :
    idx === 6 ? '#261708' :
    idx === 7 ? '#1a0b2e' :
    idx === 8 ? '#120624' : '#0b1024';

  const trimColor =
    idx === 0 ? '#475569' :
    idx === 1 ? '#2dd4bf' :
    idx === 2 ? '#22d3ee' :
    idx === 3 ? '#60a5fa' :
    idx === 4 ? '#818cf8' :
    idx === 5 ? '#f59e0b' :
    idx === 6 ? '#fbbf24' :
    idx === 7 ? '#a855f7' :
    idx === 8 ? '#facc15' : '#f8fafc';

  const skinBase = '#f2cbb6';
  const skinShadow = '#d69e85';
  const hairBase = '#090d16';
  const hairHighlight = idx >= 6 ? secondary : '#334155';

  const viewBox = mode === 'avatar' ? '72 52 136 136' : '0 0 280 340';
  const sizeAttr = mode === 'avatar' ? 'width="52" height="52"' : 'width="100%" height="100%"';

  return `
    <svg ${sizeAttr} viewBox="${viewBox}" class="anime-figure-svg" role="img" aria-label="${rank.name} (${rank.classification}) Hunter Figure">
      <defs>
        <linearGradient id="bg_${uid}" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#08132b"/>
          <stop offset="100%" stop-color="#040814"/>
        </linearGradient>
        <radialGradient id="aura_${uid}" cx="50%" cy="48%" r="55%">
          <stop offset="0%" stop-color="${secondary}" stop-opacity="0.9"/>
          <stop offset="55%" stop-color="${accent}" stop-opacity="0.45"/>
          <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect x="0" y="0" width="280" height="340" fill="url(#bg_${uid})"/>
      <path d="M22 330 Q62 115 140 24 Q218 115 258 330 Z" fill="url(#aura_${uid})" opacity="${fireGlaze ? '0.9' : '0.68'}"/>
      <path d="M100 156 L180 156 L198 242 L176 248 L170 220 L166 326 L114 326 L110 220 L104 248 L82 242 Z" fill="${coatPrimary}" stroke="#020617" stroke-width="2"/>
      <path d="M112 158 L104 128 L128 144 L140 162 L152 144 L176 128 L168 158 Z" fill="${coatPrimary}" stroke="${trimColor}" stroke-width="1.8"/>
      <path d="M129 136 L151 136 L154 160 L140 168 L126 160 Z" fill="${skinShadow}" stroke="#090d16" stroke-width="1.5"/>
      <path d="M116 96 C116 74 164 74 164 96 L163 122 L149 141 L140 145 L131 141 L117 122 Z" fill="${skinBase}" stroke="#090d16" stroke-width="1.8"/>
      <polygon points="122,110 135,113 133,118 123,116" fill="#090d16"/>
      <polygon points="158,110 145,113 147,118 157,116" fill="#090d16"/>
      <ellipse cx="129" cy="114" rx="3.4" ry="2.2" fill="${eyeColor}"/>
      <ellipse cx="151" cy="114" rx="3.4" ry="2.2" fill="${eyeColor}"/>
      <path d="M111 110 C108 82 122 65 140 65 C158 65 172 82 169 110 L164 100 L158 112 L152 94 L144 113 L137 92 L128 111 L122 97 L115 108 Z" fill="${hairBase}" stroke="#020617" stroke-width="1.6"/>
      <path d="M124 74 Q140 66 156 76" fill="none" stroke="${hairHighlight}" stroke-width="2" stroke-linecap="round" opacity="0.75"/>
    </svg>
  `;
}
