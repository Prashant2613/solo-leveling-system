/**
 * Solo Leveling System — Hunter Ranks, Level Curve, Stat Metadata & Dynamic SVG Crests
 * Ranks follow the exact hierarchy:
 * E (Normal, Human) -> D (Elite) -> C (Elite +) -> B (Knight) -> A (Elite Knight)
 * -> S (Commander & General) -> Marshal (National Level) -> Grand Marshal
 * -> Monarchs & Rulers -> The Absolute Being
 */

export const HUNTER_RANKS = [
  {
    id: 'E',
    index: 0,
    code: 'E',
    shortLabel: 'E-RANK',
    name: 'E-Rank',
    classification: 'Normal, Human',
    title: 'The Weakest Hunter',
    minExp: 0,
    accent: '#64748b',
    secondary: '#38bdf8',
    glow: 'rgba(100, 116, 139, 0.45)',
    lore: 'Barely above an ordinary civilian. Yet even the weakest E-Rank who refuses to quit catches the eye of the System.',
    bonusPerLevel: 3,
  },
  {
    id: 'D',
    index: 1,
    code: 'D',
    shortLabel: 'D-RANK',
    name: 'D-Rank',
    classification: 'Elite',
    title: 'Awakened Operative',
    minExp: 300,
    accent: '#2dd4bf',
    secondary: '#38bdf8',
    glow: 'rgba(45, 212, 191, 0.5)',
    lore: 'Your discipline separates you from the ordinary. Daily conditioning is forging genuine Hunter resilience.',
    bonusPerLevel: 3,
  },
  {
    id: 'C',
    index: 2,
    code: 'C',
    shortLabel: 'C-RANK',
    name: 'C-Rank',
    classification: 'Elite +',
    title: 'Dungeon Striker',
    minExp: 900,
    accent: '#22d3ee',
    secondary: '#0ea5e9',
    glow: 'rgba(34, 211, 238, 0.6)',
    lore: 'True System blue surges through your stats. Consistency has turned effort into reliable combat readiness.',
    bonusPerLevel: 4,
  },
  {
    id: 'B',
    index: 3,
    code: 'B',
    shortLabel: 'B-RANK',
    name: 'B-Rank',
    classification: 'Knight',
    title: 'Vanguard Knight',
    minExp: 2000,
    accent: '#3b82f6',
    secondary: '#60a5fa',
    glow: 'rgba(59, 130, 246, 0.65)',
    lore: 'An armored vanguard of self-mastery. Raid bosses and weekly gates fall before your steady momentum.',
    bonusPerLevel: 4,
  },
  {
    id: 'A',
    index: 4,
    code: 'A',
    shortLabel: 'A-RANK',
    name: 'A-Rank',
    classification: 'Elite Knight',
    title: 'Guild Ace',
    minExp: 4000,
    accent: '#818cf8',
    secondary: '#38bdf8',
    glow: 'rgba(129, 140, 248, 0.68)',
    lore: 'Standing at the threshold of top-tier guilds. Only the rarest emergencies can shake an Elite Knight.',
    bonusPerLevel: 5,
  },
  {
    id: 'S',
    index: 5,
    code: 'S',
    shortLabel: 'S-RANK',
    name: 'S-Rank',
    classification: 'Commander & General',
    title: 'Special Authority',
    minExp: 7500,
    accent: '#f43f5e',
    secondary: '#fbbf24',
    glow: 'rgba(244, 63, 94, 0.68)',
    lore: 'Beyond standard mana meters. Like an S-Rank Commander & General, your focus commands entire battlefields.',
    bonusPerLevel: 5,
  },
  {
    id: 'MARSHAL',
    index: 6,
    code: 'M',
    shortLabel: 'MARSHAL',
    name: 'Marshal',
    classification: 'National Level',
    title: 'National Level Authority',
    minExp: 13000,
    accent: '#f59e0b',
    secondary: '#fde047',
    glow: 'rgba(245, 158, 11, 0.72)',
    lore: 'A walking strategic deterrent. National Level Hunters bend the outcome of catastrophic S-Rank Gates.',
    bonusPerLevel: 6,
  },
  {
    id: 'GRAND_MARSHAL',
    index: 7,
    code: 'GM',
    shortLabel: 'GRAND MARSHAL',
    name: 'Grand Marshal',
    classification: 'Grand Marshal',
    title: 'Supreme Shadow Commander',
    minExp: 22000,
    accent: '#a855f7',
    secondary: '#e879f9',
    glow: 'rgba(168, 85, 247, 0.78)',
    lore: 'The pinnacle of the Shadow Army. Unyielding habits march behind you in silent, relentless formation.',
    bonusPerLevel: 7,
  },
  {
    id: 'MONARCH_RULER',
    index: 8,
    code: 'MR',
    shortLabel: 'MONARCHS & RULERS',
    name: 'Monarchs & Rulers',
    classification: 'Monarchs & Rulers',
    title: 'Sovereign of Shadows & Light',
    minExp: 36000,
    accent: '#c084fc',
    secondary: '#facc15',
    glow: 'rgba(192, 132, 252, 0.82)',
    lore: 'Transcending mortal hunter limits. You wield both the Sovereign authority of a Monarch and the brilliance of a Ruler.',
    bonusPerLevel: 8,
  },
  {
    id: 'ABSOLUTE_BEING',
    index: 9,
    code: 'Ω',
    shortLabel: 'THE ABSOLUTE BEING',
    name: 'The Absolute Being',
    classification: 'The Absolute Being',
    title: 'Architect of Creation',
    minExp: 60000,
    accent: '#f8fafc',
    secondary: '#38bdf8',
    glow: 'rgba(248, 250, 252, 0.85)',
    lore: 'Above Monarchs and Rulers alike. You no longer merely follow the System — you are the Sovereign who shapes reality.',
    bonusPerLevel: 10,
  },
];

export const STAT_META = {
  STR: {
    key: 'STR',
    name: 'Strength',
    tag: 'FITNESS / POWER',
    color: '#f43f5e',
    description: 'Physical training, workouts, athletic output, and raw endurance.',
  },
  AGI: {
    key: 'AGI',
    name: 'Agility',
    tag: 'SPEED / EXECUTION',
    color: '#22d3ee',
    description: 'Consistency, rapid execution, morning routines, and momentum.',
  },
  VIT: {
    key: 'VIT',
    name: 'Vitality',
    tag: 'HEALTH / RECOVERY',
    color: '#10b981',
    description: 'Sleep, hydration, nutrition, posture, and mental resilience.',
  },
  INT: {
    key: 'INT',
    name: 'Intelligence',
    tag: 'STUDY / CRAFT',
    color: '#818cf8',
    description: 'Deep work, coding, reading, skill acquisition, and strategy.',
  },
  PER: {
    key: 'PER',
    name: 'Perception',
    tag: 'FOCUS / MINDFULNESS',
    color: '#f59e0b',
    description: 'Journaling, meditation, planning, awareness, and clarity.',
  },
};

export const DAILY_TIERS = {
  E: { label: 'E-Grade', exp: 25, color: '#94a3b8' },
  D: { label: 'D-Grade', exp: 40, color: '#2dd4bf' },
  C: { label: 'C-Grade', exp: 60, color: '#22d3ee' },
  B: { label: 'B-Grade', exp: 85, color: '#60a5fa' },
  A: { label: 'A-Grade', exp: 120, color: '#a855f7' },
};

export const BOSS_TIERS = {
  D: { label: 'D-GATE BOSS', exp: 200, color: '#2dd4bf' },
  C: { label: 'C-GATE BOSS', exp: 320, color: '#22d3ee' },
  B: { label: 'B-GATE BOSS', exp: 480, color: '#3b82f6' },
  A: { label: 'A-GATE BOSS', exp: 700, color: '#a855f7' },
  S: { label: 'S-RANK RED GATE', exp: 1000, color: '#f43f5e' },
  MONARCH: { label: 'MONARCH RAID', exp: 1600, color: '#f59e0b' },
};

export function getRankForExp(exp) {
  const safeExp = Math.max(0, Number(exp) || 0);
  let current = HUNTER_RANKS[0];
  for (const rank of HUNTER_RANKS) {
    if (safeExp >= rank.minExp) {
      current = rank;
    } else {
      break;
    }
  }
  return current;
}

export function getNextRank(exp) {
  const current = getRankForExp(exp);
  return HUNTER_RANKS[current.index + 1] || null;
}

export function getRankProgress(exp) {
  const safeExp = Math.max(0, Number(exp) || 0);
  const current = getRankForExp(safeExp);
  const next = getNextRank(safeExp);
  if (!next) {
    return {
      current,
      next: null,
      inRankExp: safeExp - current.minExp,
      rankSpan: 1,
      percent: 100,
      remainingToNext: 0,
    };
  }
  const span = Math.max(1, next.minExp - current.minExp);
  const inRankExp = safeExp - current.minExp;
  const percent = Math.min(100, Math.max(0, (inRankExp / span) * 100));
  return {
    current,
    next,
    inRankExp,
    rankSpan: span,
    percent,
    remainingToNext: Math.max(0, next.minExp - safeExp),
  };
}

/**
 * Cumulative EXP threshold for reaching `level` (Lv.1 starts at 0 EXP).
 */
export function expRequiredForLevel(level) {
  if (level <= 1) return 0;
  const n = level - 1;
  // Smooth quadratic progression: Lv.2 = 100, Lv.3 = 230, Lv.5 = 580, Lv.10 = 1935...
  return Math.round(85 * n + 15 * n * n);
}

export function getLevelInfo(exp) {
  const safeExp = Math.max(0, Number(exp) || 0);
  let level = 1;
  while (expRequiredForLevel(level + 1) <= safeExp && level < 999) {
    level += 1;
  }
  const currentFloor = expRequiredForLevel(level);
  const nextFloor = expRequiredForLevel(level + 1);
  const span = Math.max(1, nextFloor - currentFloor);
  const currentIntoLevel = safeExp - currentFloor;
  const percent = Math.min(100, Math.max(0, (currentIntoLevel / span) * 100));
  return {
    level,
    currentFloor,
    nextFloor,
    currentIntoLevel,
    neededForNext: nextFloor - currentFloor,
    remaining: Math.max(0, nextFloor - safeExp),
    percent,
  };
}

/**
 * Generates an intricate Solo Leveling style SVG emblem tailored to each rank.
 */
export function renderRankCrestSvg(rank, size = 72) {
  const accent = rank.accent;
  const secondary = rank.secondary;
  const idSuffix = `${rank.id}_${size}_${Math.random().toString(36).slice(2, 6)}`;

  let innerArt = '';
  switch (rank.id) {
    case 'E':
      innerArt = `
        <polygon points="50,12 84,31 84,69 50,88 16,69 16,31" fill="rgba(15,23,42,0.88)" stroke="${accent}" stroke-width="2.5"/>
        <polygon points="50,22 75,36 75,64 50,78 25,64 25,36" fill="none" stroke="${secondary}" stroke-width="1" stroke-opacity="0.5"/>
        <text x="50" y="58" text-anchor="middle" fill="#e2e8f0" font-family="Orbitron, sans-serif" font-weight="800" font-size="26">E</text>
      `;
      break;
    case 'D':
      innerArt = `
        <polygon points="50,9 87,30 87,70 50,91 13,70 13,30" fill="rgba(8,24,36,0.9)" stroke="${accent}" stroke-width="2.5"/>
        <path d="M50 18 L74 42 L50 82 L26 42 Z" fill="none" stroke="${secondary}" stroke-width="1.4" stroke-opacity="0.65"/>
        <text x="50" y="58" text-anchor="middle" fill="${accent}" font-family="Orbitron, sans-serif" font-weight="800" font-size="25">D</text>
      `;
      break;
    case 'C':
      innerArt = `
        <polygon points="50,6 88,28 88,72 50,94 12,72 12,28" fill="rgba(6,22,42,0.92)" stroke="${accent}" stroke-width="2.5"/>
        <polygon points="50,17 79,66 21,66" fill="none" stroke="${secondary}" stroke-width="1.5" stroke-opacity="0.7"/>
        <circle cx="50" cy="50" r="22" fill="none" stroke="${accent}" stroke-width="1" stroke-dasharray="4 3"/>
        <text x="50" y="58" text-anchor="middle" fill="#f0fdff" font-family="Orbitron, sans-serif" font-weight="800" font-size="25">C</text>
      `;
      break;
    case 'B':
      innerArt = `
        <path d="M50 6 L86 24 L80 68 L50 94 L20 68 L14 24 Z" fill="rgba(9,20,48,0.94)" stroke="${accent}" stroke-width="2.6"/>
        <path d="M50 15 L77 29 L72 64 L50 84 L28 64 L23 29 Z" fill="none" stroke="${secondary}" stroke-width="1.4"/>
        <path d="M22 22 L78 78 M78 22 L22 78" stroke="${accent}" stroke-width="1.2" stroke-opacity="0.45"/>
        <text x="50" y="58" text-anchor="middle" fill="#dbeafe" font-family="Orbitron, sans-serif" font-weight="800" font-size="25">B</text>
      `;
      break;
    case 'A':
      innerArt = `
        <path d="M50 5 L64 20 L88 24 L80 50 L88 74 L64 80 L50 95 L36 80 L12 74 L20 50 L12 24 L36 20 Z" fill="rgba(18,16,48,0.94)" stroke="${accent}" stroke-width="2.5"/>
        <circle cx="50" cy="50" r="26" fill="none" stroke="${secondary}" stroke-width="1.5" stroke-dasharray="6 3"/>
        <text x="50" y="59" text-anchor="middle" fill="#eef2ff" font-family="Orbitron, sans-serif" font-weight="800" font-size="26">A</text>
      `;
      break;
    case 'S':
      innerArt = `
        <polygon points="50,4 62,28 88,20 74,45 94,58 68,66 72,92 50,76 28,92 32,66 6,58 26,45 12,20 38,28" fill="rgba(26,10,24,0.95)" stroke="${accent}" stroke-width="2.3"/>
        <circle cx="50" cy="50" r="24" fill="rgba(15,10,24,0.9)" stroke="${secondary}" stroke-width="2"/>
        <text x="50" y="59" text-anchor="middle" fill="#fef08a" font-family="Orbitron, sans-serif" font-weight="900" font-size="26">S</text>
      `;
      break;
    case 'MARSHAL':
      innerArt = `
        <circle cx="50" cy="50" r="42" fill="rgba(26,16,8,0.95)" stroke="${accent}" stroke-width="2.6"/>
        <polygon points="50,5 58,28 82,18 68,40 94,50 68,60 82,82 58,72 50,95 42,72 18,82 32,60 6,50 32,40 18,18 42,28" fill="none" stroke="${secondary}" stroke-width="1.8"/>
        <circle cx="50" cy="50" r="22" fill="rgba(28,18,6,0.95)" stroke="${secondary}" stroke-width="1.8"/>
        <text x="50" y="57" text-anchor="middle" fill="#fef9c3" font-family="Orbitron, sans-serif" font-weight="900" font-size="21">M</text>
      `;
      break;
    case 'GRAND_MARSHAL':
      innerArt = `
        <path d="M50 4 L66 22 L92 18 L82 44 L96 58 L74 72 L78 94 L50 82 L22 94 L26 72 L4 58 L18 44 L8 18 L34 22 Z" fill="rgba(19,8,34,0.96)" stroke="${accent}" stroke-width="2.5"/>
        <path d="M30 34 L40 22 L50 32 L60 22 L70 34 L67 44 L33 44 Z" fill="${secondary}" fill-opacity="0.28" stroke="${secondary}" stroke-width="1.5"/>
        <circle cx="50" cy="55" r="20" fill="rgba(15,6,28,0.96)" stroke="${accent}" stroke-width="1.6"/>
        <text x="50" y="61" text-anchor="middle" fill="#f5d0fe" font-family="Orbitron, sans-serif" font-weight="900" font-size="16">GM</text>
      `;
      break;
    case 'MONARCH_RULER':
      innerArt = `
        <circle cx="50" cy="50" r="44" fill="rgba(14,8,30,0.96)" stroke="url(#grad_${idSuffix})" stroke-width="2.8"/>
        <polygon points="50,6 60,32 88,24 68,46 94,56 66,64 76,90 50,74 24,90 34,64 6,56 32,46 12,24 40,32" fill="none" stroke="${secondary}" stroke-width="1.5" stroke-opacity="0.85"/>
        <path d="M27 38 L38 20 L50 34 L62 20 L73 38 L66 62 L50 74 L34 62 Z" fill="rgba(30,12,56,0.88)" stroke="${accent}" stroke-width="1.8"/>
        <text x="50" y="57" text-anchor="middle" fill="#fef08a" font-family="Orbitron, sans-serif" font-weight="900" font-size="15">M·R</text>
      `;
      break;
    case 'ABSOLUTE_BEING':
    default:
      innerArt = `
        <circle cx="50" cy="50" r="45" fill="rgba(8,14,32,0.96)" stroke="url(#grad_${idSuffix})" stroke-width="3"/>
        <circle cx="50" cy="50" r="36" fill="none" stroke="${secondary}" stroke-width="1.2" stroke-dasharray="3 3"/>
        <polygon points="50,4 59,37 96,50 59,63 50,96 41,63 4,50 41,37" fill="url(#grad_${idSuffix})" fill-opacity="0.22" stroke="${accent}" stroke-width="1.8"/>
        <polygon points="20,20 50,35 80,20 65,50 80,80 50,65 20,80 35,50" fill="none" stroke="${secondary}" stroke-width="1.3"/>
        <circle cx="50" cy="50" r="15" fill="rgba(10,16,38,0.98)" stroke="#ffffff" stroke-width="1.8"/>
        <text x="50" y="56" text-anchor="middle" fill="#ffffff" font-family="Orbitron, sans-serif" font-weight="900" font-size="17">Ω</text>
      `;
      break;
  }

  return `
    <svg width="${size}" height="${size}" viewBox="0 0 100 100" class="rank-crest-svg" aria-hidden="true">
      <defs>
        <linearGradient id="grad_${idSuffix}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${accent}"/>
          <stop offset="100%" stop-color="${secondary}"/>
        </linearGradient>
        <filter id="glow_${idSuffix}" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="0" stdDeviation="3.5" flood-color="${accent}" flood-opacity="0.8"/>
        </filter>
      </defs>
      <g filter="url(#glow_${idSuffix})">
        ${innerArt}
      </g>
    </svg>
  `;
}
