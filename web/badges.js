// Solo Leveling inspired original Vector Badge / Pin / Face Presets & Self Leveling Title SVG
// Note: All artwork in this module is original geometric vector SVG without watermarks.

export const BADGE_PRESETS = [
  { id: 'monarch', name: 'MONARCH', category: 'shadow', color: '#38bdf8', short: 'SOVEREIGN' },
  { id: 'igris', name: 'IGRIS', category: 'shadow', color: '#f43f5e', short: 'KNIGHT' },
  { id: 'beru', name: 'BERU', category: 'shadow', color: '#a855f7', short: 'MARSHAL' },
  { id: 'tank', name: 'TANK', category: 'shadow', color: '#22d3ee', short: 'ALPHA' },
  { id: 'iron', name: 'IRON', category: 'shadow', color: '#60a5fa', short: 'VANGUARD' },
  { id: 'tusk', name: 'TUSK', category: 'shadow', color: '#fb7185', short: 'SHAMAN' },
  { id: 'kaisel', name: 'KAISEL', category: 'shadow', color: '#7dd3fc', short: 'WYVERN' },
  { id: 'hunters', name: 'HUNTERS', category: 'guild', color: '#fbbf24', short: 'GUILD' },
  { id: 'white-tiger', name: 'WHITE TIGER', category: 'guild', color: '#e2e8f0', short: 'GUILD' },
  { id: 'fiend', name: 'FIEND', category: 'guild', color: '#c084fc', short: 'GUILD' },
  { id: 'knights', name: 'KNIGHTS', category: 'guild', color: '#f87171', short: 'GUILD' },
  { id: 'fame', name: 'FAME', category: 'guild', color: '#93c5fd', short: 'GUILD' },
];

export const REACTION_BADGE_IDS = ['igris', 'beru', 'tank', 'hunters', 'white-tiger', 'fiend'];

const BADGE_MAP = new Map(BADGE_PRESETS.map((b) => [b.id, b]));

export function getBadgeMeta(badgeId) {
  return BADGE_MAP.get(badgeId) || null;
}

export function isValidBadgeId(badgeId) {
  return BADGE_MAP.has(badgeId);
}

/**
 * Renders the ornate metallic gothic "Self Leveling / ARISE" title emblem
 * modeled after the Solo Leveling ARISE typography (metallic ice-silver bevels,
 * star-sparkle glint, curling sword filigree, and cosmic brush ARISE banner).
 */
export function renderSelfLevelingLogoSvg({ compact = false, idSuffix = 'hero' } = {}) {
  const s = String(idSuffix).replace(/[^a-zA-Z0-9_-]/g, '');
  const cls = compact ? 'sl-arise-svg is-compact' : 'sl-arise-svg';
  return `
    <svg class="${cls}" viewBox="0 0 520 265" role="img" aria-label="Self Leveling ARISE" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="slMetal_${s}" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#ffffff" />
          <stop offset="32%" stop-color="#e0f2fe" />
          <stop offset="56%" stop-color="#93c5fd" />
          <stop offset="78%" stop-color="#38bdf8" />
          <stop offset="100%" stop-color="#dbeafe" />
        </linearGradient>
        <linearGradient id="slEdge_${s}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#0f294a" />
          <stop offset="50%" stop-color="#1d4ed8" />
          <stop offset="100%" stop-color="#6d28d9" />
        </linearGradient>
        <linearGradient id="slBrush_${s}" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#020617" stop-opacity="0" />
          <stop offset="18%" stop-color="#0f172a" stop-opacity="0.96" />
          <stop offset="50%" stop-color="#172554" stop-opacity="0.98" />
          <stop offset="82%" stop-color="#0f172a" stop-opacity="0.96" />
          <stop offset="100%" stop-color="#020617" stop-opacity="0" />
        </linearGradient>
        <radialGradient id="slSpark_${s}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="1" />
          <stop offset="40%" stop-color="#67e8f9" stop-opacity="0.7" />
          <stop offset="75%" stop-color="#c084fc" stop-opacity="0.28" />
          <stop offset="100%" stop-color="#020617" stop-opacity="0" />
        </radialGradient>
        <filter id="slGlow_${s}" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="2" stdDeviation="2.2" flood-color="#020617" flood-opacity="0.95" />
          <feDropShadow dx="0" dy="0" stdDeviation="6" flood-color="#38bdf8" flood-opacity="0.55" />
        </filter>
      </defs>

      <!-- Subtle cosmic horizon halo behind title -->
      <ellipse cx="260" cy="118" rx="205" ry="72" fill="url(#slSpark_${s})" opacity="0.26" />

      <!-- TOP WORD: "Self" -->
      <g filter="url(#slGlow_${s})">
        <text
          x="236"
          y="90"
          text-anchor="middle"
          font-family="'Cinzel', Georgia, serif"
          font-weight="800"
          font-size="82"
          letter-spacing="4"
          fill="url(#slMetal_${s})"
          stroke="url(#slEdge_${s})"
          stroke-width="2.1"
          paint-order="stroke fill"
        >Self</text>
        <!-- Sharp gothic horn flourish on 'S' -->
        <path d="M128 31 Q147 22 162 29 Q145 33 139 43 Z" fill="url(#slMetal_${s})" />
        <path d="M122 86 Q104 75 98 59 Q109 73 128 79 Z" fill="url(#slMetal_${s})" />
      </g>

      <!-- Star Lens-Flare Glint inside the 'e' / upper curve -->
      <g transform="translate(226, 67)">
        <circle r="19" fill="url(#slSpark_${s})" />
        <line x1="-26" y1="0" x2="26" y2="0" stroke="#e0f2fe" stroke-width="1.4" stroke-linecap="round" opacity="0.9" />
        <line x1="0" y1="-22" x2="0" y2="22" stroke="#f0abfc" stroke-width="1.3" stroke-linecap="round" opacity="0.88" />
        <circle r="2.8" fill="#ffffff" />
      </g>

      <!-- SECOND WORD: "Leveling" -->
      <g filter="url(#slGlow_${s})">
        <text
          x="264"
          y="165"
          text-anchor="middle"
          font-family="'Cinzel', Georgia, serif"
          font-weight="800"
          font-size="78"
          letter-spacing="2"
          fill="url(#slMetal_${s})"
          stroke="url(#slEdge_${s})"
          stroke-width="2.1"
          paint-order="stroke fill"
        >Leveling</text>
        <!-- Ornate curving shadow-blade swash sweeping from 'g' under the word -->
        <path
          d="M425 162 C448 184 446 218 418 242 C432 212 429 190 407 180 C362 172 308 175 256 196 C236 204 222 200 218 190 C248 192 315 162 404 168 Z"
          fill="url(#slMetal_${s})"
          stroke="#1e3a8a"
          stroke-width="1.4"
        />
        <path
          d="M276 184 C308 174 352 170 388 174"
          fill="none"
          stroke="#ffffff"
          stroke-width="1.2"
          opacity="0.7"
        />
      </g>

      <!-- Cosmic ARISE Torn Brush Banner -->
      <g transform="translate(0, 8)">
        <path
          d="M84 218 Q170 206 260 210 Q350 205 436 216 L418 232 Q340 242 260 237 Q175 243 96 230 Z"
          fill="url(#slBrush_${s})"
        />
        <path d="M126 212 L394 211" stroke="#38bdf8" stroke-width="0.9" opacity="0.55" />
        <path d="M142 237 L378 236" stroke="#818cf8" stroke-width="0.8" opacity="0.45" />
        <text
          x="260"
          y="228"
          text-anchor="middle"
          font-family="'Cinzel', Georgia, serif"
          font-weight="800"
          font-size="18"
          letter-spacing="11"
          fill="#f0f9ff"
          stroke="#0ea5e9"
          stroke-width="0.7"
          paint-order="stroke fill"
        >ARISE</text>
      </g>
    </svg>
  `;
}

/**
 * Renders an original crisp SVG emblem for any of the 12 Solo Leveling Shadow / Guild presets.
 */
export function renderBadgeSvg(badgeId, size = 36) {
  const id = isValidBadgeId(badgeId) ? badgeId : 'monarch';
  const meta = getBadgeMeta(id);
  const c = meta.color;
  const uid = `${id}_${Math.random().toString(36).slice(2, 6)}`;

  let artwork = '';
  switch (id) {
    case 'monarch':
      artwork = `
        <path d="M18 46 L23 29 L32 23 L41 29 L46 46 L38 44 L32 39 L26 44 Z" fill="#090d16" stroke="#cbd5e1" stroke-width="1.2"/>
        <path d="M24 23 C25 14 39 14 40 23 C42 29 38 35 32 37 C26 35 22 29 24 23 Z" fill="#d6c6b2"/>
        <path d="M21 21 C23 11 41 11 43 21 L39 17 L34 22 L31 17 L27 22 Z" fill="#0b0f19"/>
        <ellipse cx="28" cy="25.5" rx="2.6" ry="1.3" fill="#e0f2fe" stroke="#38bdf8" stroke-width="0.9"/>
        <ellipse cx="36" cy="25.5" rx="2.6" ry="1.3" fill="#e0f2fe" stroke="#38bdf8" stroke-width="0.9"/>
        <path d="M14 26 Q18 19 20 31 M50 26 Q46 19 44 31" stroke="#38bdf8" stroke-width="1.5" fill="none" stroke-linecap="round"/>
      `;
      break;
    case 'igris':
      artwork = `
        <path d="M31 10 C45 6 52 22 46 40 C44 26 39 18 33 17 Z" fill="#dc2626"/>
        <path d="M20 43 L32 51 L44 43 L40 37 L24 37 Z" fill="#e9d5ff" stroke="#7c3aed" stroke-width="1"/>
        <path d="M24 19 L28 11 L32 16 L36 10 L40 19 L43 31 L32 41 L21 31 Z" fill="#090714" stroke="#c084fc" stroke-width="1"/>
        <polygon points="24,27 30,29 26,31" fill="#e9d5ff"/>
        <polygon points="40,27 34,29 38,31" fill="#e9d5ff"/>
        <line x1="37" y1="24" x2="34" y2="34" stroke="#f43f5e" stroke-width="1.4" stroke-linecap="round"/>
      `;
      break;
    case 'beru':
      artwork = `
        <path d="M17 31 Q22 14 32 10 Q42 14 47 31 Q41 25 32 25 Q23 25 17 31 Z" fill="#7c3aed" opacity="0.48"/>
        <path d="M23 18 L27 11 L32 16 L37 11 L41 18 L44 30 L36 42 L32 46 L28 42 L20 30 Z" fill="#090514" stroke="#a855f7" stroke-width="1.2"/>
        <ellipse cx="27" cy="27" rx="3.2" ry="4.5" transform="rotate(-14 27 27)" fill="#f3e8ff" stroke="#a855f7" stroke-width="1"/>
        <ellipse cx="37" cy="27" rx="3.2" ry="4.5" transform="rotate(14 37 27)" fill="#f3e8ff" stroke="#a855f7" stroke-width="1"/>
        <path d="M24 38 L29 44 L32 39 L35 44 L40 38" fill="none" stroke="#e9d5ff" stroke-width="1.5"/>
      `;
      break;
    case 'tank':
      artwork = `
        <path d="M28 19 Q32 7 37 15 Q39 10 35 22 Z" fill="#22d3ee"/>
        <circle cx="22" cy="23" r="4" fill="#090e1c" stroke="#22d3ee" stroke-width="1"/>
        <circle cx="42" cy="23" r="4" fill="#090e1c" stroke="#22d3ee" stroke-width="1"/>
        <path d="M20 27 Q20 19 32 19 Q44 19 44 27 Q45 41 32 45 Q19 41 20 27 Z" fill="#0b1224" stroke="#22d3ee" stroke-width="1.2"/>
        <polygon points="24,29 29,31 25,33" fill="#e0f2fe"/>
        <path d="M35 27 L41 34 M37 26 L42 32 M34 29 L39 36" stroke="#a5f3fc" stroke-width="1.3" stroke-linecap="round"/>
        <polygon points="30,36 34,36 32,39" fill="#67e8f9"/>
      `;
      break;
    case 'iron':
      artwork = `
        <path d="M16 14 Q14 27 25 29 L24 23 Q19 20 19 12 Z" fill="#090e1c" stroke="#38bdf8" stroke-width="1.1"/>
        <path d="M48 14 Q50 27 39 29 L40 23 Q45 20 45 12 Z" fill="#090e1c" stroke="#38bdf8" stroke-width="1.1"/>
        <path d="M24 23 L32 14 L40 23 L41 37 L32 46 L23 37 Z" fill="#0f172a" stroke="#60a5fa" stroke-width="1.3"/>
        <rect x="26" y="29" width="4" height="2" fill="#e0f2fe"/>
        <rect x="34" y="29" width="4" height="2" fill="#e0f2fe"/>
        <path d="M26 37 L32 42 L38 37" stroke="#93c5fd" stroke-width="1.5" fill="none"/>
      `;
      break;
    case 'tusk':
      artwork = `
        <path d="M18 32 Q18 14 32 12 Q46 14 46 32 Q46 47 32 51 Q18 47 18 32 Z" fill="#090714" stroke="#a855f7" stroke-width="1.4"/>
        <ellipse cx="32" cy="29" rx="9" ry="10.5" fill="#e11d48" stroke="#fda4af" stroke-width="1"/>
        <path d="M32 19 L32 39 M24 26 L40 26" stroke="#1e0914" stroke-width="1.6"/>
        <circle cx="28.5" cy="29" r="1.8" fill="#ffffff"/>
        <circle cx="35.5" cy="29" r="1.8" fill="#ffffff"/>
        <polygon points="27,38 28.5,32 30,38" fill="#f8fafc"/>
        <polygon points="34,38 35.5,32 37,38" fill="#f8fafc"/>
        <circle cx="23" cy="44" r="2.2" fill="#a5f3fc"/>
        <circle cx="29" cy="47" r="2.3" fill="#a5f3fc"/>
        <circle cx="35" cy="47" r="2.3" fill="#a5f3fc"/>
        <circle cx="41" cy="44" r="2.2" fill="#a5f3fc"/>
      `;
      break;
    case 'kaisel':
      artwork = `
        <path d="M14 25 L26 20 L22 12 L32 19 L42 12 L38 20 L50 25 L40 33 L32 48 L24 33 Z" fill="#091124" stroke="#38bdf8" stroke-width="1.3"/>
        <polygon points="25,29 30,33 26,34" fill="#e0f2fe"/>
        <polygon points="39,29 34,33 38,34" fill="#e0f2fe"/>
        <path d="M32 21 L32 44" stroke="#60a5fa" stroke-width="1.2" opacity="0.7"/>
      `;
      break;
    case 'hunters':
      artwork = `
        <path d="M14 23 L32 15 L50 23 L45 36 L32 49 L19 36 Z" fill="#0b1326" stroke="#fbbf24" stroke-width="1.5"/>
        <path d="M17 25 L26 29 L24 36 M47 25 L38 29 L40 36" stroke="#fef08a" stroke-width="1.4" fill="none"/>
        <line x1="32" y1="12" x2="32" y2="51" stroke="#f8fafc" stroke-width="2.4" stroke-linecap="round"/>
        <line x1="25" y1="21" x2="39" y2="21" stroke="#fbbf24" stroke-width="2.2" stroke-linecap="round"/>
      `;
      break;
    case 'white-tiger':
      artwork = `
        <path d="M22 45 C14 35 16 20 28 15 C39 11 49 18 47 27 C42 21 34 20 28 24 C23 28 24 38 34 43 Z" fill="#f1f5f9" stroke="#38bdf8" stroke-width="1.2"/>
        <path d="M34 21 L44 25 L41 33 L35 30 L39 36 L31 39 L29 31 Z" fill="#0f172a" stroke="#e2e8f0" stroke-width="1.1"/>
        <polygon points="34,26 38,27 35,29" fill="#38bdf8"/>
      `;
      break;
    case 'fiend':
      artwork = `
        <path d="M32 13 C44 13 50 22 49 34 C44 24 36 20 24 22 L28 49 C22 44 19 35 20 25 C21 17 26 13 32 13 Z" fill="#090714" stroke="#c084fc" stroke-width="1.5"/>
        <line x1="28" y1="16" x2="35" y2="50" stroke="#e9d5ff" stroke-width="2" stroke-linecap="round"/>
        <path d="M20 20 Q34 10 49 23 Q37 19 25 24 Z" fill="#f3e8ff" stroke="#a855f7" stroke-width="1.1"/>
      `;
      break;
    case 'knights':
      artwork = `
        <path d="M20 19 L27 12 L32 17 L37 12 L44 19 L46 39 L32 49 L18 39 Z" fill="#0b0f1c" stroke="#f87171" stroke-width="1.5"/>
        <path d="M21 25 Q32 22 43 25 L41 31 Q32 28 23 31 Z" fill="#7f1d1d" stroke="#fca5a5" stroke-width="1"/>
        <path d="M25 36 L29 41 M32 34 L32 43 M39 36 L35 41" stroke="#f87171" stroke-width="1.4" stroke-linecap="round"/>
      `;
      break;
    case 'fame':
      artwork = `
        <polygon points="32,12 35,20 42,16 39,26 48,31 44,44 20,44 16,31 25,26 22,16 29,20" fill="#0a162e" stroke="#93c5fd" stroke-width="1.5"/>
        <circle cx="32" cy="34" r="4" fill="#38bdf8" stroke="#e0f2fe" stroke-width="1"/>
        <line x1="24" y1="40" x2="40" y2="40" stroke="#bae6fd" stroke-width="1.5"/>
      `;
      break;
    default:
      artwork = `<circle cx="32" cy="32" r="14" fill="${c}" />`;
  }

  return `
    <svg class="sl-badge-svg" width="${size}" height="${size}" viewBox="0 0 64 64" role="img" aria-label="${meta?.name || 'Badge'}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="bg_${uid}" cx="50%" cy="40%" r="60%">
          <stop offset="0%" stop-color="${c}" stop-opacity="0.24" />
          <stop offset="100%" stop-color="#040a18" stop-opacity="0.96" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="29" fill="url(#bg_${uid})" stroke="${c}" stroke-width="1.8" stroke-opacity="0.72" />
      ${artwork}
    </svg>
  `;
}
