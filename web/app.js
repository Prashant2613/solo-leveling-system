import {
  BOSS_TIERS,
  DAILY_TIERS,
  HUNTER_RANKS,
  STAT_META,
  getLevelInfo,
  getRankForExp,
  getRankProgress,
  renderRankCrestSvg,
} from './ranks.js';
import {
  BADGE_PRESETS,
  REACTION_BADGE_IDS,
  getBadgeMeta,
  isValidBadgeId,
  renderBadgeSvg,
  renderSelfLevelingLogoSvg,
} from './badges.js';
import { renderAnimeHunterFigure } from './figures.js';
import { systemAudio } from './sound.js';

const LOCAL_STORAGE_KEY = 'solo_leveling_system_save_v1';
const SYNC_SESSION_KEY = 'solo_leveling_sync_session_v1';
const VOTER_ID_KEY = 'solo_leveling_voter_id_v1';
const DAILY_CLEAR_BONUS_EXP = 75;

const SHADOW_CODENAMES = [
  'IGRIS',
  'TANK',
  'IRON',
  'TUSK',
  'KAISER',
  'BERU',
  'JIMA',
  'GREED',
  'BELLION',
  'KAMISH',
];

function uid(prefix = 'q') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getLocalDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayKey(date = new Date()) {
  const prev = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1);
  return getLocalDateKey(prev);
}

export function getIsoWeekKey(date = new Date()) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function formatTimeHHMM(date = new Date()) {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function renderSubtlePinIcon(size = 11) {
  return `
    <svg width="${size}" height="${size}" viewBox="0 0 16 16" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
      <path d="M9.8 2.2L13.8 6.2L12.5 7.5L11.4 6.9L8.7 9.6L9.4 11.7L8.2 12.9L5.4 10.1L2.3 13.7L1.5 14.5L2.3 13.7L5.9 10.6L3.1 7.8L4.3 6.6L6.4 7.3L9.1 4.6L8.5 3.5L9.8 2.2Z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round" fill="currentColor" fill-opacity="0.22"/>
    </svg>
  `;
}

const STREAK_TIERS = [
  {
    tier: 1,
    roman: 'I',
    minDays: 0,
    name: 'IRON AEGIS',
    unlockHint: 'Maintain 3 days to unlock Azure Runes & Twin Flames',
    rimLight: '#7dd3fc',
    rimDark: '#1e3a8a',
    gemColor: '#38bdf8',
  },
  {
    tier: 2,
    roman: 'II',
    minDays: 3,
    name: 'AZURE BLAZE SHIELD',
    unlockHint: 'Reach 7 days to unlock Emerald Laurel Leaves',
    rimLight: '#bae6fd',
    rimDark: '#0284c7',
    gemColor: '#f43f5e',
  },
  {
    tier: 3,
    roman: 'III',
    minDays: 7,
    name: 'LAUREL VANGUARD',
    unlockHint: 'Reach 14 days to unlock the Solar Halo & Astral Crystals',
    rimLight: '#fde68a',
    rimDark: '#b45309',
    gemColor: '#34d399',
  },
  {
    tier: 4,
    roman: 'IV',
    minDays: 14,
    name: 'MONARCH AEGIS',
    unlockHint: 'Reach 30 days to awaken Immortal Sovereign Wings',
    rimLight: '#fef08a',
    rimDark: '#d97706',
    gemColor: '#a855f7',
  },
  {
    tier: 5,
    roman: 'V',
    minDays: 30,
    name: 'IMMORTAL SOVEREIGN',
    unlockHint: 'Maximum Shield & Blade Evolution Unlocked!',
    rimLight: '#ffffff',
    rimDark: '#f59e0b',
    gemColor: '#22d3ee',
  },
];

function getStreakTierInfo(days = 0) {
  const cleanDays = Math.max(0, Number(days) || 0);
  let current = STREAK_TIERS[0];
  for (const t of STREAK_TIERS) {
    if (cleanDays >= t.minDays) current = t;
  }
  const idx = STREAK_TIERS.indexOf(current);
  const next = idx < STREAK_TIERS.length - 1 ? STREAK_TIERS[idx + 1] : null;
  let pct = 100;
  if (next) {
    const span = Math.max(1, next.minDays - current.minDays);
    pct = Math.min(100, Math.max(0, ((cleanDays - current.minDays) / span) * 100));
  }
  return { current, next, days: cleanDays, pct };
}

function renderStreakEmblemSvg({ streakDays = 0, ablaze = true, animated = false, size = 180, idSuffix = 'emblem' } = {}) {
  const s = String(idSuffix).replace(/[^a-zA-Z0-9_-]/g, '');
  const { current } = getStreakTierInfo(streakDays);
  const tier = current.tier;
  const height = Math.round(size * 1.12);

  // Layer 1 (Back Astral Halo & Sovereign Crown Rings - Tier 4 & Tier 5)
  const haloBack =
    tier >= 4
      ? `
      <g class="emblem-relic-group">
        <circle cx="110" cy="116" r="64" fill="url(#solarHalo_${s})" opacity="0.72" />
        <circle cx="110" cy="116" r="62" fill="none" stroke="#bae6fd" stroke-width="1.4" stroke-dasharray="6 4" opacity="0.65" />
        ${
          tier >= 5
            ? `<path d="M22 108 Q50 56 84 62 Q64 96 58 134 Q36 122 22 108 Z" fill="url(#blueFire_${s})" opacity="0.45" />
               <path d="M198 108 Q170 56 136 62 Q156 96 162 134 Q184 122 198 108 Z" fill="url(#blueFire_${s})" opacity="0.45" />
               <polygon points="110,10 114,20 124,22 114,26 110,36 106,26 96,22 106,20" fill="#e0f2fe" opacity="0.9" />`
            : ''
        }
      </g>
    `
      : '';

  // Layer 2 (Roaring Blue Fire growing from the background of the shield)
  const fireScale = tier >= 3 ? 1.06 : tier >= 2 ? 0.96 : 0.86;
  const blueFireBack = ablaze
    ? `
      <g class="emblem-blue-fire-group" transform="translate(110 156) scale(${fireScale}) translate(-110 -156)">
        <!-- Left & Right Wing Flames behind Shield -->
        <path d="M62 186 C36 172 22 146 30 118 C34 103 44 92 40 72 C53 84 58 96 63 114 C64 88 73 72 86 58 C84 82 88 102 96 122 Z" fill="url(#blueFire_${s})" />
        <path d="M158 186 C184 172 198 146 190 118 C186 103 176 92 180 72 C167 84 162 96 157 114 C156 88 147 72 134 58 C136 82 132 102 124 122 Z" fill="url(#blueFire_${s})" />
        <!-- Upper Center Blaze behind Shield Shoulders -->
        <path d="M52 150 C38 118 46 78 68 48 C68 72 82 90 110 64 C138 90 152 72 152 48 C174 78 182 118 168 150 L110 218 Z" fill="url(#blueFire_${s})" opacity="0.92" />
      </g>
      <g class="emblem-blue-fire-inner" transform="translate(110 156) scale(${fireScale}) translate(-110 -156)">
        <path d="M65 156 C51 124 55 96 72 68 C77 88 92 102 110 86 C128 102 143 88 148 68 C165 96 169 124 155 156 L110 206 Z" fill="url(#blueCore_${s})" opacity="0.88" />
        <circle cx="44" cy="96" r="2.6" fill="#e0f2fe" />
        <circle cx="176" cy="94" r="2.6" fill="#e0f2fe" />
        <circle cx="62" cy="58" r="2" fill="#7dd3fc" />
        <circle cx="158" cy="56" r="2" fill="#7dd3fc" />
      </g>
    `
    : `
      <g opacity="0.34">
        <path d="M62 174 C44 152 46 116 64 90 L110 198 Z" fill="#0ea5e9" />
        <path d="M158 174 C176 152 174 116 156 90 L110 198 Z" fill="#0ea5e9" />
      </g>
    `;

  // Layer 3 (Emerald-Cyan Laurel Leaves flanking shield - Unlocked at Tier 3 / 7+ Days)
  const laurelLeaves =
    tier >= 3
      ? `
      <g class="emblem-laurel-group">
        <!-- Left Laurel Leaves -->
        <path d="M98 206 C70 196 42 164 26 118" fill="none" stroke="#0f766e" stroke-width="2.5" stroke-linecap="round" />
        <path d="M74 195 C55 190 42 178 36 164 C52 167 65 178 74 195 Z" fill="url(#laurelGrad_${s})" stroke="#0f172a" stroke-width="1" />
        <path d="M60 176 C40 166 28 152 24 134 C40 142 54 156 60 176 Z" fill="url(#laurelGrad_${s})" stroke="#0f172a" stroke-width="1" />
        <path d="M49 152 C30 138 20 122 18 102 C35 112 45 130 49 152 Z" fill="url(#laurelGrad_${s})" stroke="#0f172a" stroke-width="1" />
        ${
          tier >= 4
            ? `<path d="M41 124 C27 108 21 90 22 72 C36 86 41 104 41 124 Z" fill="#a7f3d0" stroke="#065f46" stroke-width="1" />`
            : ''
        }
        <!-- Right Laurel Leaves -->
        <path d="M122 206 C150 196 178 164 194 118" fill="none" stroke="#0f766e" stroke-width="2.5" stroke-linecap="round" />
        <path d="M146 195 C165 190 178 178 184 164 C168 167 155 178 146 195 Z" fill="url(#laurelGrad_${s})" stroke="#0f172a" stroke-width="1" />
        <path d="M160 176 C180 166 192 152 196 134 C180 142 166 156 160 176 Z" fill="url(#laurelGrad_${s})" stroke="#0f172a" stroke-width="1" />
        <path d="M171 152 C190 138 200 122 202 102 C185 112 175 130 171 152 Z" fill="url(#laurelGrad_${s})" stroke="#0f172a" stroke-width="1" />
        ${
          tier >= 4
            ? `<path d="M179 124 C193 108 199 90 198 72 C184 86 179 104 179 124 Z" fill="#a7f3d0" stroke="#065f46" stroke-width="1" />`
            : ''
        }
      </g>
    `
      : '';

  // Layer 4 (Evolving Shield Body)
  const filigree =
    tier >= 2
      ? `
      <path d="M72 104 Q82 96 86 112 Q78 118 76 108" fill="none" stroke="${current.rimLight}" stroke-width="1.3" opacity="0.6" />
      <path d="M148 104 Q138 96 134 112 Q142 118 144 108" fill="none" stroke="${current.rimLight}" stroke-width="1.3" opacity="0.6" />
      <circle cx="67" cy="96" r="2.6" fill="${current.rimLight}" />
      <circle cx="153" cy="96" r="2.6" fill="${current.rimLight}" />
    `
      : '';

  return `
    <svg class="streak-emblem-svg ${animated ? 'is-striking' : ''}" width="${size}" height="${height}" viewBox="0 0 220 245" role="img" aria-label="${current.name}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="blueFire_${s}" x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stop-color="#1d4ed8" />
          <stop offset="45%" stop-color="#0ea5e9" />
          <stop offset="82%" stop-color="#38bdf8" />
          <stop offset="100%" stop-color="#bae6fd" />
        </linearGradient>
        <linearGradient id="blueCore_${s}" x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stop-color="#38bdf8" />
          <stop offset="55%" stop-color="#a5f3fc" />
          <stop offset="100%" stop-color="#ffffff" />
        </linearGradient>
        <linearGradient id="shieldMetal_${s}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#1e3a5f" />
          <stop offset="50%" stop-color="#0f1e38" />
          <stop offset="100%" stop-color="#060e20" />
        </linearGradient>
        <linearGradient id="rimGrad_${s}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${current.rimLight}" />
          <stop offset="50%" stop-color="${current.rimDark}" />
          <stop offset="100%" stop-color="${current.rimLight}" />
        </linearGradient>
        <linearGradient id="bladeGrad_${s}" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#0284c7" />
          <stop offset="45%" stop-color="#67e8f9" />
          <stop offset="55%" stop-color="#f0f9ff" />
          <stop offset="100%" stop-color="#0ea5e9" />
        </linearGradient>
        <linearGradient id="laurelGrad_${s}" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#047857" />
          <stop offset="55%" stop-color="#10b981" />
          <stop offset="100%" stop-color="#5eead4" />
        </linearGradient>
        <radialGradient id="solarHalo_${s}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#7dd3fc" stop-opacity="0.7" />
          <stop offset="60%" stop-color="#38bdf8" stop-opacity="0.22" />
          <stop offset="100%" stop-color="#020617" stop-opacity="0" />
        </radialGradient>
      </defs>

      <!-- Back Halo / Wings + Roaring Blue Fire Behind Shield -->
      ${haloBack}
      ${blueFireBack}

      <!-- Laurel Leaves around Shield -->
      ${laurelLeaves}

      <!-- Impact Shockwave Ring (Animated on Sword Strike) -->
      ${animated ? `<circle class="emblem-impact-ring" cx="110" cy="132" r="46" fill="none" stroke="#bae6fd" stroke-width="2.5" opacity="0" />` : ''}

      <!-- Armored Shield Crest -->
      <g class="emblem-shield-group">
        <path
          d="M110 74 L164 88 L156 154 C150 185 130 206 110 218 C90 206 70 185 64 154 L56 88 Z"
          fill="url(#shieldMetal_${s})"
          stroke="url(#rimGrad_${s})"
          stroke-width="4.5"
          stroke-linejoin="round"
        />
        <path
          d="M110 83 L154 95 L147 151 C142 177 126 194 110 205 C94 194 78 177 73 151 L66 95 Z"
          fill="rgba(4, 12, 28, 0.55)"
          stroke="${current.rimLight}"
          stroke-width="1.3"
          stroke-opacity="0.6"
        />
        ${filigree}
      </g>

      <!-- Descending Broadsword Planted Down Center -->
      <g class="emblem-sword-group">
        <!-- Pommel Orb -->
        <circle cx="110" cy="27" r="10.5" fill="#1e293b" stroke="${current.rimLight}" stroke-width="2" />
        <circle cx="110" cy="27" r="5.5" fill="${current.gemColor}" />
        <circle cx="108" cy="25" r="1.8" fill="#ffffff" opacity="0.85" />
        <!-- Wrapped Hilt -->
        <rect x="104.5" y="37" width="11" height="29" rx="2" fill="#1e1b4b" stroke="${current.rimLight}" stroke-width="1.4" />
        <line x1="105" y1="43" x2="115" y2="43" stroke="#7dd3fc" stroke-width="1.1" opacity="0.6" />
        <line x1="105" y1="49" x2="115" y2="49" stroke="#7dd3fc" stroke-width="1.1" opacity="0.6" />
        <line x1="105" y1="55" x2="115" y2="55" stroke="#7dd3fc" stroke-width="1.1" opacity="0.6" />
        <line x1="105" y1="61" x2="115" y2="61" stroke="#7dd3fc" stroke-width="1.1" opacity="0.6" />
        <!-- Crossguard (Flared Winged Guard at Tier 3+) -->
        <path
          d="${
            tier >= 3
              ? 'M82 65 Q96 71 110 66 Q124 71 138 65 L134 78 Q110 81 86 78 Z'
              : 'M89 67 L131 67 L127 77 L93 77 Z'
          }"
          fill="url(#rimGrad_${s})"
          stroke="#0f172a"
          stroke-width="1.6"
          stroke-linejoin="round"
        />
        <!-- Glowing Azure Broadsword Blade -->
        <path
          d="M100 77 L120 77 L118 186 L110 214 L102 186 Z"
          fill="url(#bladeGrad_${s})"
          stroke="#0f172a"
          stroke-width="1.6"
          stroke-linejoin="round"
        />
        <line x1="110" y1="81" x2="110" y2="195" stroke="#0c4a6e" stroke-width="1.8" opacity="0.72" />
        <line x1="106.5" y1="83" x2="106.5" y2="178" stroke="#ffffff" stroke-width="1.3" opacity="0.78" />
      </g>
    </svg>
  `;
}

function renderAvatarMarkup(customAvatar, rank, altText = 'Hunter', size = 64) {
  if (typeof customAvatar === 'string') {
    if (customAvatar.startsWith('preset:')) {
      const badgeId = customAvatar.slice(7);
      if (isValidBadgeId(badgeId)) {
        return renderBadgeSvg(badgeId, size);
      }
    } else if (customAvatar.startsWith('data:image/')) {
      return `<img src="${escapeHtml(customAvatar)}" alt="${escapeHtml(altText)}" />`;
    }
  }
  return renderAnimeHunterFigure(rank, { mode: 'avatar' });
}

function getOrCreateVoterId() {
  try {
    let existing = localStorage.getItem(VOTER_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{4,48}$/.test(existing)) return existing;
    existing = `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(VOTER_ID_KEY, existing);
    return existing;
  } catch {
    return 'guest_default';
  }
}

function createStarterState(now = new Date()) {
  const today = getLocalDateKey(now);
  const week = getIsoWeekKey(now);
  return {
    version: 1,
    hunterName: 'SUNG JINWOO',
    customAvatar: null,
    equippedPin: null,
    statusAura: 'auto',
    exp: 0,
    highestLevelReached: 1,
    highestRankIndexReached: 0,
    availableStatPoints: 0,
    stats: {
      STR: 10,
      AGI: 10,
      VIT: 10,
      INT: 10,
      PER: 10,
    },
    streak: 0,
    streakBeforeToday: 0,
    lastCompletedDate: null,
    lastCompletedDateBeforeToday: null,
    lastDailyDate: today,
    lastWeekKey: week,
    dailyBonusAwardedDate: null,
    soundEnabled: true,
    dailyQuests: [],
    bossQuests: [],
    shadowArchive: [],
    completedHistory: [],
    dailyActivity: {
      [today]: { quests: 0, exp: 0 },
    },
    history: [
      {
        id: uid('log'),
        kind: 'system',
        time: `${today} ${formatTimeHHMM(now)}`,
        message: 'Welcome to THE SYSTEM. Add your first Daily Quest or Boss to begin.',
      },
    ],
  };
}

class SoloLevelingApp {
  constructor() {
    this.state = createStarterState();
    this.serverAvailable = false;
    this.cloudMode = false;
    this.syncSession = this._loadSyncSession();
    this.lastServerUpdatedAt = null;
    this.deferredInstallPrompt = null;
    this.activeView = 'dashboard';
    this.expandedIds = new Set();
    this.leaderboardEntries = [];
    this.leaderboardPeriod = 'weekly';
    this.leaderboardWeekLabel = 'THIS WEEK';
    this.leaderboardMonthLabel = 'THIS MONTH';
    this.leaderboardError = null;
    this.hasSavedAccountOrLocal = false;
    this.gatePendingAvatar = null;
    this.modalSubsets = [];
    this.historyFilter = 'all';
    this.pendingShieldClear = false;
    this.voterId = getOrCreateVoterId();
    this.saveTimer = null;
    this.fireGlazeTimer = null;
    this.emberSurgeUntil = 0;

    this.init();
  }

  _loadSyncSession() {
    try {
      const raw = localStorage.getItem(SYNC_SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.token && parsed.syncId) return parsed;
    } catch {
      // ignore
    }
    return null;
  }

  _saveSyncSession(session) {
    this.syncSession = session;
    try {
      if (session) {
        localStorage.setItem(SYNC_SESSION_KEY, JSON.stringify(session));
      } else {
        localStorage.removeItem(SYNC_SESSION_KEY);
      }
    } catch {
      // ignore
    }
  }

  _authHeaders(extra = {}) {
    const headers = { ...extra };
    if (this.syncSession?.token) {
      headers['X-Sync-Token'] = this.syncSession.token;
    }
    return headers;
  }

  async init() {
    this.mountBrandLogos();
    const splashPromise = this.runOpeningSplash();
    this.registerPwa();
    await this.loadState();
    this.reconcileCycles(new Date(), { silent: true });
    systemAudio.setEnabled(this.state.soundEnabled);
    this.bindEvents();
    this.initParticles();
    this.renderAll();
    this.fetchLeaderboard();
    this.startClockLoop();
    this.startAutoCloudSyncLoop();
    await splashPromise;
    if (!this.syncSession && (this.cloudMode || !this.hasSavedAccountOrLocal)) {
      this.openAuthGate('register');
    } else {
      this.showToast('NOTIFICATION', `Welcome back, ${this.state.hunterName}.`);
    }
  }

  mountBrandLogos() {
    const splashStage = document.getElementById('splash-logo-stage');
    if (splashStage) splashStage.innerHTML = renderSelfLevelingLogoSvg({ idSuffix: 'splash' });
    const authLogo = document.getElementById('auth-logo-wordmark');
    if (authLogo) authLogo.innerHTML = renderSelfLevelingLogoSvg({ idSuffix: 'auth' });
    const drawerLogo = document.getElementById('drawer-logo-wordmark');
    if (drawerLogo) drawerLogo.innerHTML = renderSelfLevelingLogoSvg({ compact: true, idSuffix: 'drawer' });
  }

  runOpeningSplash() {
    const overlay = document.getElementById('app-splash-overlay');
    const skipBtn = document.getElementById('btn-skip-splash');
    if (!overlay) return Promise.resolve();

    return new Promise((resolve) => {
      let finished = false;
      const dismiss = () => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        overlay.classList.add('is-leaving');
        setTimeout(() => {
          overlay.hidden = true;
          resolve();
        }, 420);
      };
      const timer = setTimeout(dismiss, 2000);
      if (skipBtn) skipBtn.addEventListener('click', dismiss, { once: true });
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) dismiss();
      });
    });
  }

  registerPwa() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredInstallPrompt = e;
      const installBtn = document.getElementById('btn-install-app');
      if (installBtn) installBtn.hidden = false;
    });
    window.addEventListener('appinstalled', () => {
      this.deferredInstallPrompt = null;
      const installBtn = document.getElementById('btn-install-app');
      if (installBtn) installBtn.hidden = true;
      this.showToast('APP INSTALLED', 'THE SYSTEM is now installed on your device.', 'gold');
    });
  }

  async loadState() {
    try {
      const res = await fetch('/api/state', {
        cache: 'no-store',
        headers: this._authHeaders(),
      });
      if (res.status === 401 && this.syncSession) {
        this._saveSyncSession(null);
      } else if (res.ok) {
        this.serverAvailable = true;
        const data = await res.json();
        this.cloudMode = Boolean(data.cloudMode);
        if (data.updatedAt) this.lastServerUpdatedAt = data.updatedAt;
        if (data.exists && data.state) {
          this.state = this.normalizeState(data.state);
          this.hasSavedAccountOrLocal = true;
          this.updateSyncBadge(true);
          return;
        }
      }
    } catch {
      this.serverAvailable = false;
    }

    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        this.state = this.normalizeState(JSON.parse(raw));
        this.hasSavedAccountOrLocal = true;
      } else if (this.serverAvailable && (!this.cloudMode || this.syncSession)) {
        await this.persistNow();
      }
    } catch {
      // keep starter state
    }
    this.updateSyncBadge(this.serverAvailable);
  }

  normalizeState(raw) {
    const base = createStarterState();
    return {
      ...base,
      ...raw,
      stats: { ...base.stats, ...(raw.stats || {}) },
      dailyQuests: Array.isArray(raw.dailyQuests) ? raw.dailyQuests : base.dailyQuests,
      bossQuests: Array.isArray(raw.bossQuests) ? raw.bossQuests : base.bossQuests,
      shadowArchive: Array.isArray(raw.shadowArchive) ? raw.shadowArchive : [],
      completedHistory: Array.isArray(raw.completedHistory) ? raw.completedHistory : [],
      dailyActivity: raw.dailyActivity && typeof raw.dailyActivity === 'object' ? raw.dailyActivity : base.dailyActivity,
      history: Array.isArray(raw.history) ? raw.history : base.history,
    };
  }

  updateSyncBadge(syncedToServer) {
    const label = document.getElementById('sync-label');
    const dot = document.getElementById('menu-sync-dot');
    if (label) {
      label.classList.remove('is-local', 'is-cloud');
      if (this.syncSession && syncedToServer) {
        label.classList.add('is-cloud');
        label.textContent = `@${this.syncSession.syncId}`;
      } else if (syncedToServer && !this.cloudMode) {
        label.textContent = 'DISK SYNCED';
      } else {
        label.classList.add('is-local');
        label.textContent = this.cloudMode ? 'SIGN IN' : 'LOCAL';
      }
    }
    if (dot) {
      dot.classList.remove('is-synced', 'is-cloud');
      if (this.syncSession && syncedToServer) dot.classList.add('is-cloud');
      else if (syncedToServer && !this.cloudMode) dot.classList.add('is-synced');
    }
    this.renderSyncModalState();
  }

  schedulePersist() {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // ignore
    }
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.persistNow();
    }, 180);
  }

  async persistNow() {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // ignore
    }

    if (this.cloudMode && !this.syncSession) {
      this.updateSyncBadge(false);
      return;
    }

    try {
      const res = await fetch('/api/state', {
        method: 'POST',
        headers: this._authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ state: this.state }),
      });
      if (res.status === 401) {
        this._saveSyncSession(null);
        this.updateSyncBadge(false);
        this.showToast('SYNC SIGN-IN NEEDED', 'Session expired. Open SYNC to reconnect.', 'boss');
        return;
      }
      if (res.ok) {
        const data = await res.json();
        if (data.updatedAt) this.lastServerUpdatedAt = data.updatedAt;
        this.serverAvailable = true;
        this.updateSyncBadge(true);
        this.fetchLeaderboard();
      }
    } catch {
      this.serverAvailable = false;
      this.updateSyncBadge(false);
    }
  }

  async refreshFromServerIfNewer({ showFeedback = false } = {}) {
    if (!this.syncSession || this.saveTimer) return;
    try {
      const res = await fetch('/api/state', {
        cache: 'no-store',
        headers: this._authHeaders(),
      });
      if (res.status === 401) {
        this._saveSyncSession(null);
        this.updateSyncBadge(false);
        return;
      }
      if (!res.ok) return;
      const data = await res.json();
      if (data.exists && data.state && data.updatedAt && data.updatedAt !== this.lastServerUpdatedAt) {
        this.lastServerUpdatedAt = data.updatedAt;
        this.state = this.normalizeState(data.state);
        this.reconcileCycles(new Date(), { silent: true });
        try {
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(this.state));
        } catch {
          // ignore
        }
        this.renderAll();
        if (showFeedback) {
          this.showToast('CLOUD SYNCED', `Pulled latest save for @${this.syncSession.syncId}.`);
        }
      } else if (showFeedback) {
        await this.persistNow();
        this.showToast('CLOUD SYNCED', `Save up to date for @${this.syncSession.syncId}.`);
      }
    } catch {
      // ignore offline transient
    }
  }

  startAutoCloudSyncLoop() {
    window.addEventListener('focus', () => this.refreshFromServerIfNewer());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        this.refreshFromServerIfNewer();
      }
    });
    setInterval(() => {
      if (document.visibilityState === 'visible') {
        this.refreshFromServerIfNewer();
        this.fetchLeaderboard();
      }
    }, 25000);
  }

  async fetchLeaderboard({ showFeedback = false } = {}) {
    this.leaderboardError = null;
    try {
      const todayKey = encodeURIComponent(getLocalDateKey());
      const voter = encodeURIComponent(this.voterId);
      const res = await fetch(`/api/leaderboard?today=${todayKey}&voter=${voter}`, {
        cache: 'no-store',
        headers: this._authHeaders(),
      });
      if (!res.ok) {
        this.leaderboardError = `Server returned HTTP ${res.status}`;
        this.renderLeaderboard();
        return;
      }
      const data = await res.json();
      if (data.ok && Array.isArray(data.entries)) {
        this.leaderboardEntries = data.entries;
        this.leaderboardWeekLabel = data.weekLabel || 'THIS WEEK';
        this.leaderboardMonthLabel = data.monthLabel || 'THIS MONTH';
        this.renderLeaderboard();
        if (showFeedback) {
          this.showToast('LEADERBOARD UPDATED', `${data.entries.length} Hunter(s) ranked.`);
        }
      } else {
        this.leaderboardError = 'Unexpected leaderboard response.';
        this.renderLeaderboard();
      }
    } catch {
      this.leaderboardError = 'Unable to reach server. Check your connection and tap REFRESH.';
      this.renderLeaderboard();
    }
  }

  renderLeaderboard() {
    const listEl = document.getElementById('leaderboard-list');
    const countEl = document.getElementById('lb-count');
    const periodLabelEl = document.getElementById('lb-period-label');
    const summaryEl = document.getElementById('lb-my-summary');
    if (!listEl || !countEl) return;

    const rawEntries = Array.isArray(this.leaderboardEntries) ? this.leaderboardEntries : [];
    countEl.textContent = String(rawEntries.length);

    if (periodLabelEl) {
      periodLabelEl.textContent =
        this.leaderboardPeriod === 'weekly'
          ? `WEEK ${this.leaderboardWeekLabel}`
          : this.leaderboardPeriod === 'monthly'
            ? this.leaderboardMonthLabel.toUpperCase()
            : 'ALL-TIME';
    }

    if (this.leaderboardError && rawEntries.length === 0) {
      if (summaryEl) summaryEl.hidden = true;
      listEl.innerHTML = `<div class="lb-empty">${escapeHtml(this.leaderboardError)}</div>`;
      return;
    }

    if (rawEntries.length === 0) {
      if (summaryEl) summaryEl.hidden = true;
      listEl.innerHTML = `<div class="lb-empty">No cloud hunters yet. Open ☰ → CLOUD SYNC to create your Hunter ID and join the rankings!</div>`;
      return;
    }

    const expKey =
      this.leaderboardPeriod === 'weekly'
        ? 'weeklyExp'
        : this.leaderboardPeriod === 'monthly'
          ? 'monthlyExp'
          : 'exp';

    const sorted = [...rawEntries].sort((a, b) => {
      const diff = Number(b[expKey] || 0) - Number(a[expKey] || 0);
      if (diff !== 0) return diff;
      return Number(b.exp || 0) - Number(a.exp || 0);
    });

    const myId = this.syncSession?.syncId || (this.cloudMode ? null : 'local');
    const myIdx = myId ? sorted.findIndex((e) => e.syncId === myId) : -1;

    if (summaryEl) {
      if (myIdx !== -1) {
        const me = sorted[myIdx];
        const myRank = getRankForExp(me.exp);
        const myPeriodExp = Number(me[expKey] || 0);
        summaryEl.hidden = false;
        summaryEl.innerHTML = `
          <div>
            <span class="sys-prefix" style="font-size:0.7rem">[ YOUR STANDING ]</span>
            <div style="font-family:var(--font-display);font-size:0.95rem;color:#fff;margin-top:2px;">
              RANK #${myIdx + 1} OF ${sorted.length} • ${escapeHtml(myRank.shortLabel)} (${escapeHtml(myRank.classification)})
            </div>
          </div>
          <div class="mono-num" style="text-align:right;color:#fde68a;font-weight:700;">
            ${myPeriodExp.toLocaleString()} ${this.leaderboardPeriod === 'all' ? 'TOTAL EXP' : `${this.leaderboardPeriod.toUpperCase()} EXP`}
          </div>
        `;
      } else {
        summaryEl.hidden = true;
      }
    }

    listEl.innerHTML = sorted
      .map((entry, idx) => {
        const pos = idx + 1;
        const totalExp = Number(entry.exp || 0);
        const periodExp = Number(entry[expKey] || 0);
        const rank = getRankForExp(totalExp);
        const lvl = getLevelInfo(totalExp).level;
        const isMe = myId && entry.syncId === myId;
        const topClass = pos === 1 ? 'top-1' : pos === 2 ? 'top-2' : pos === 3 ? 'top-3' : '';
        const avatarHtml = renderAvatarMarkup(entry.avatar, rank, entry.hunterName, 46);
        const pinHtml = isValidBadgeId(entry.equippedPin)
          ? `<span class="lb-pin-slot" title="${escapeHtml(getBadgeMeta(entry.equippedPin)?.name || '')}">${renderBadgeSvg(entry.equippedPin, 20)}</span>`
          : '';

        const periodTag =
          this.leaderboardPeriod === 'weekly'
            ? 'THIS WEEK'
            : this.leaderboardPeriod === 'monthly'
              ? 'THIS MONTH'
              : 'TOTAL EXP';

        const reactionsObj = entry.reactions || {};
        const myReactions = Array.isArray(entry.myReactions) ? entry.myReactions : [];
        const reactionsHtml = REACTION_BADGE_IDS.map((bid) => {
          const count = Number(reactionsObj[bid] || 0);
          const reacted = myReactions.includes(bid);
          const meta = getBadgeMeta(bid);
          return `
            <button
              class="lb-react-chip ${reacted ? 'is-reacted' : ''}"
              type="button"
              data-lb-react="${escapeHtml(entry.syncId)}::${escapeHtml(bid)}"
              title="React with ${escapeHtml(meta?.name || bid)}"
            >
              ${renderBadgeSvg(bid, 16)}
              <span>${count > 0 ? count : meta?.name || bid}</span>
            </button>
          `;
        }).join('');

        return `
          <div class="lb-row ${isMe ? 'is-me' : ''}">
            <span class="lb-pos ${topClass}">#${pos}</span>
            <div class="lb-avatar">${avatarHtml}</div>
            <div class="lb-info">
              <div class="lb-name" style="display:flex;align-items:center;gap:6px;">
                ${pinHtml}
                <span>${escapeHtml(entry.hunterName)}${isMe ? ' (YOU)' : ''}</span>
                <span class="lb-handle">@${escapeHtml(entry.syncId)}</span>
              </div>
              <div class="lb-rank-sub">
                <span style="color:${rank.accent};font-weight:700">${escapeHtml(rank.shortLabel)} • ${escapeHtml(rank.classification)}</span>
                <span>LV.${lvl}</span>
                <span>BOSSES: ${Number(entry.bossesSlain || 0)}</span>
              </div>
            </div>
            <div class="lb-exp">
              ${periodExp.toLocaleString()} EXP
              <span class="lb-exp-sub">${this.leaderboardPeriod === 'all' ? periodTag : `${periodTag} • Total ${totalExp.toLocaleString()}`}</span>
            </div>
            <div class="lb-reactions-bar">
              ${reactionsHtml}
            </div>
          </div>
        `;
      })
      .join('');
  }

  async toggleLeaderboardReaction(targetSyncId, badgeId) {
    try {
      const res = await fetch('/api/leaderboard/react', {
        method: 'POST',
        headers: this._authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ targetSyncId, badgeId, voterId: this.voterId }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) return;
      const target = this.leaderboardEntries.find((e) => e.syncId === data.targetSyncId);
      if (target) {
        target.reactions = data.reactions || {};
        target.myReactions = data.myReactions || [];
      }
      systemAudio.playTick();
      this.renderLeaderboard();
    } catch {
      // ignore transient error
    }
  }

  openSyncModal() {
    this.renderSyncModalState();
    const errEl = document.getElementById('sync-form-error');
    if (errEl) errEl.hidden = true;
    document.getElementById('sync-modal').hidden = false;
  }

  renderSyncModalState() {
    const summary = document.getElementById('sync-status-summary');
    const connectedPanel = document.getElementById('sync-connected-panel');
    const authForm = document.getElementById('sync-auth-form');
    if (!summary || !connectedPanel || !authForm) return;

    if (this.syncSession) {
      summary.textContent = `CLOUD SYNC ACTIVE • @${this.syncSession.syncId}`;
      connectedPanel.hidden = false;
      authForm.hidden = true;
      document.getElementById('sync-connected-id').textContent = `@${this.syncSession.syncId}`;
      document.getElementById('sync-last-updated').textContent = this.lastServerUpdatedAt
        ? `Last synced: ${new Date(this.lastServerUpdatedAt).toLocaleString()}`
        : 'Connected to Cloud Vault';
    } else {
      connectedPanel.hidden = true;
      authForm.hidden = false;
      summary.textContent = this.cloudMode
        ? 'Cloud Server Ready — Sign in or create a Hunter Sync ID to share across Phone & PC.'
        : this.serverAvailable
          ? 'Local Disk Mode — Create or sign in to a Sync ID to share across devices.'
          : 'Offline / Browser Local Mode.';
    }
  }

  async handleSyncRegister() {
    const idInput = document.getElementById('sync-id-input');
    const passInput = document.getElementById('sync-passcode-input');
    const errEl = document.getElementById('sync-form-error');
    const syncId = idInput.value.trim();
    const passcode = passInput.value;

    errEl.hidden = true;
    try {
      const res = await fetch('/api/sync/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ syncId, passcode, state: this.state }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        errEl.textContent = data.error || 'Could not create Sync profile.';
        errEl.hidden = false;
        return;
      }
      this._saveSyncSession({ syncId: data.syncId, token: data.token });
      this.lastServerUpdatedAt = data.updatedAt || null;
      passInput.value = '';
      this.updateSyncBadge(true);
      this.fetchLeaderboard();
      document.getElementById('sync-modal').hidden = true;
      systemAudio.playQuestComplete();
      this.showToast('CLOUD PROFILE CREATED', `Uploaded save as @${data.syncId}. Use this ID + passcode on your phone!`, 'gold');
    } catch {
      errEl.textContent = 'Server unreachable. Make sure the cloud/local server is running.';
      errEl.hidden = false;
    }
  }

  async handleSyncLogin(e) {
    e.preventDefault();
    const idInput = document.getElementById('sync-id-input');
    const passInput = document.getElementById('sync-passcode-input');
    const errEl = document.getElementById('sync-form-error');
    const syncId = idInput.value.trim();
    const passcode = passInput.value;

    errEl.hidden = true;
    try {
      const res = await fetch('/api/sync/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ syncId, passcode }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        errEl.textContent = data.error || 'Invalid Sync ID or Passcode.';
        errEl.hidden = false;
        return;
      }
      this._saveSyncSession({ syncId: data.syncId, token: data.token });
      this.lastServerUpdatedAt = data.updatedAt || null;
      if (data.state) {
        this.state = this.normalizeState(data.state);
        this.reconcileCycles(new Date(), { silent: true });
      } else {
        this.state = createStarterState(new Date());
        await this.persistNow();
      }
      this.expandedIds.clear();
      passInput.value = '';
      this.updateSyncBadge(true);
      this.renderAll();
      this.fetchLeaderboard();
      document.getElementById('sync-modal').hidden = true;
      systemAudio.playQuestComplete();
      this.showToast('CLOUD SYNCED', `Loaded Hunter save for @${data.syncId}.`, 'gold');
    } catch {
      errEl.textContent = 'Server unreachable. Make sure the cloud/local server is running.';
      errEl.hidden = false;
    }
  }

  async handleSyncLogout() {
    if (this.syncSession?.token) {
      fetch('/api/sync/logout', {
        method: 'POST',
        headers: this._authHeaders({ 'Content-Type': 'application/json' }),
        body: '{}',
      }).catch(() => {});
    }
    this._saveSyncSession(null);
    this.lastServerUpdatedAt = null;
    try {
      localStorage.removeItem(LOCAL_STORAGE_KEY);
    } catch {
      // ignore
    }
    this.expandedIds.clear();
    this.state = createStarterState(new Date());
    this.updateSyncBadge(this.serverAvailable && !this.cloudMode);
    this.renderSyncModalState();
    this.renderAll();
    this.fetchLeaderboard();
    this.openAuthGate('login');
    this.showToast('DISCONNECTED', 'Signed out cleanly. Sign in or create a new Hunter.');
  }

  openAuthGate(mode = 'register') {
    const overlay = document.getElementById('auth-gate-overlay');
    if (!overlay) return;
    this.setAuthGateMode(mode);
    this.renderGateAvatarPreview();
    const regErr = document.getElementById('gate-reg-error');
    const loginErr = document.getElementById('gate-login-error');
    if (regErr) regErr.hidden = true;
    if (loginErr) loginErr.hidden = true;
    overlay.hidden = false;
  }

  setAuthGateMode(mode) {
    const isReg = mode === 'register';
    document.querySelectorAll('[data-gate-mode]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.gateMode === mode);
    });
    document.getElementById('gate-register-form').hidden = !isReg;
    document.getElementById('gate-login-form').hidden = isReg;
  }

  renderGateAvatarPreview() {
    const box = document.getElementById('gate-avatar-preview');
    const clearBtn = document.getElementById('gate-avatar-clear');
    const presetsEl = document.getElementById('gate-avatar-presets');
    if (box) {
      box.innerHTML = renderAvatarMarkup(this.gatePendingAvatar, HUNTER_RANKS[0], 'Selected Avatar', 48);
    }
    if (clearBtn) clearBtn.hidden = !this.gatePendingAvatar;
    if (presetsEl) {
      presetsEl.innerHTML = BADGE_PRESETS.map(
        (b) => `
        <button
          class="badge-pick-btn ${this.gatePendingAvatar === `preset:${b.id}` ? 'is-active' : ''}"
          type="button"
          data-gate-preset="preset:${escapeHtml(b.id)}"
          title="${escapeHtml(b.name)}"
        >
          ${renderBadgeSvg(b.id, 30)}
          <span>${escapeHtml(b.name)}</span>
        </button>
      `
      ).join('');
    }
  }

  async handleGateRegister(e) {
    e.preventDefault();
    const name = document.getElementById('gate-reg-name').value.trim();
    const syncId = document.getElementById('gate-reg-id').value.trim();
    const passcode = document.getElementById('gate-reg-pass').value;
    const errEl = document.getElementById('gate-reg-error');
    errEl.hidden = true;

    if (!name) {
      errEl.textContent = 'Please enter your name.';
      errEl.hidden = false;
      return;
    }

    const freshState = createStarterState(new Date());
    freshState.hunterName = name.toUpperCase();
    freshState.customAvatar = this.gatePendingAvatar || null;

    if (!this.serverAvailable) {
      this.state = freshState;
      this.hasSavedAccountOrLocal = true;
      this.gatePendingAvatar = null;
      this.schedulePersist();
      this.renderAll();
      document.getElementById('auth-gate-overlay').hidden = true;
      systemAudio.playQuestComplete();
      this.showToast('WELCOME', `Hunter ${freshState.hunterName} awakened (Local Mode).`, 'gold');
      return;
    }

    try {
      const res = await fetch('/api/sync/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ syncId, passcode, state: freshState }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        errEl.textContent = data.error || 'Could not create account.';
        errEl.hidden = false;
        return;
      }
      this._saveSyncSession({ syncId: data.syncId, token: data.token });
      this.lastServerUpdatedAt = data.updatedAt || null;
      this.state = freshState;
      this.hasSavedAccountOrLocal = true;
      this.gatePendingAvatar = null;
      this.expandedIds.clear();
      try {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(this.state));
      } catch {
        // ignore
      }
      document.getElementById('gate-reg-pass').value = '';
      document.getElementById('auth-gate-overlay').hidden = true;
      this.updateSyncBadge(true);
      this.renderAll();
      this.fetchLeaderboard();
      systemAudio.playQuestComplete();
      this.showToast('AWAKENED!', `Welcome ${freshState.hunterName} (@${data.syncId}).`, 'gold');
    } catch {
      errEl.textContent = 'Server unreachable. Try again or continue offline.';
      errEl.hidden = false;
    }
  }

  async handleGateLogin(e) {
    e.preventDefault();
    const syncId = document.getElementById('gate-login-id').value.trim();
    const passcode = document.getElementById('gate-login-pass').value;
    const errEl = document.getElementById('gate-login-error');
    errEl.hidden = true;

    try {
      const res = await fetch('/api/sync/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ syncId, passcode }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        errEl.textContent = data.error || 'Invalid Hunter ID or Passcode.';
        errEl.hidden = false;
        return;
      }
      this._saveSyncSession({ syncId: data.syncId, token: data.token });
      this.lastServerUpdatedAt = data.updatedAt || null;
      if (data.state) {
        this.state = this.normalizeState(data.state);
        this.reconcileCycles(new Date(), { silent: true });
      } else {
        this.state = createStarterState(new Date());
        await this.persistNow();
      }
      this.hasSavedAccountOrLocal = true;
      this.expandedIds.clear();
      try {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(this.state));
      } catch {
        // ignore
      }
      document.getElementById('gate-login-pass').value = '';
      document.getElementById('auth-gate-overlay').hidden = true;
      this.updateSyncBadge(true);
      this.renderAll();
      this.fetchLeaderboard();
      systemAudio.playQuestComplete();
      this.showToast('WELCOME BACK', `Loaded ${this.state.hunterName} (@${data.syncId}).`, 'gold');
    } catch {
      errEl.textContent = 'Server unreachable. Please try again.';
      errEl.hidden = false;
    }
  }

  switchView(targetView) {
    this.activeView = targetView;
    document.querySelectorAll('.nav-tab').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.view === targetView);
    });
    document.querySelectorAll('.hud-view').forEach((v) => {
      v.classList.toggle('is-active', v.id === `view-${targetView}`);
    });
    systemAudio.playTick();
  }

  // =========================================================================
  // CYCLE RECONCILIATION (DAILY AUTO-REPEAT & WEEKLY GATE RESET)
  // =========================================================================

  reconcileCycles(now = new Date(), { silent = false, forceNewDay = false } = {}) {
    const today = forceNewDay ? this._nextDayKey(this.state.lastDailyDate) : getLocalDateKey(now);
    const weekKey = getIsoWeekKey(now);
    let changed = false;

    if (this.state.lastDailyDate !== today) {
      const prevDailyDate = this.state.lastDailyDate;
      const yesterday = this._prevDayKey(today);
      if (
        this.state.lastCompletedDate &&
        this.state.lastCompletedDate !== yesterday &&
        this.state.lastCompletedDate !== today
      ) {
        this.state.streak = 0;
      }

      const keptDailies = [];
      let archivedOneTimeCount = 0;
      for (const q of this.state.dailyQuests) {
        if (q.repeatDaily === false) {
          if (q.completedToday) {
            const tierInfo = DAILY_TIERS[q.tier] || DAILY_TIERS.D;
            this._recordCompletedQuestHistory({
              kind: 'daily',
              sourceId: q.id,
              title: q.title,
              tierLabel: tierInfo.label,
              exp: q.exp,
              schedule: 'ONE-TIME',
              date: q.completedDate || prevDailyDate || yesterday,
              archived: true,
            });
            archivedOneTimeCount += 1;
            continue;
          }
          keptDailies.push(q);
          continue;
        }
        q.completedToday = false;
        q.progressToday = 0;
        q.expAwardedToday = 0;
        if (Array.isArray(q.items)) {
          q.items.forEach((item) => {
            item.done = false;
            item.progress = 0;
          });
        }
        keptDailies.push(q);
      }
      this.state.dailyQuests = keptDailies;
      this.state.dailyBonusAwardedDate = null;
      this.state.lastDailyDate = today;
      this.state.streakBeforeToday = this.state.streak || 0;
      this.state.lastCompletedDateBeforeToday = this.state.lastCompletedDate || null;
      if (!this.state.dailyActivity[today]) {
        this.state.dailyActivity[today] = { quests: 0, exp: 0 };
      }

      if (archivedOneTimeCount > 0) {
        this.addLog(
          'quest',
          `Archived ${archivedOneTimeCount} completed one-time quest(s) to Past Completed Quests.`,
          now
        );
      }
      this.addLog('system', `Daily Quests refreshed for ${today}.`, now);
      if (!silent) {
        systemAudio.playAlert();
        this.showToast('DAILY QUEST RESET', `New day (${today}) — Daily Quests repeated!`);
      }
      changed = true;
    }

    if (this.state.lastWeekKey !== weekKey) {
      const prevWeekKey = this.state.lastWeekKey;
      let refreshedCount = 0;
      let archivedBossCount = 0;
      const keptBosses = [];
      for (const b of this.state.bossQuests) {
        if (!b.repeatWeekly && b.completed) {
          const tierInfo = BOSS_TIERS[b.tier] || BOSS_TIERS.B;
          this._recordCompletedQuestHistory({
            kind: 'boss',
            sourceId: b.id,
            title: b.title,
            tierLabel: tierInfo.label,
            exp: b.exp,
            schedule: 'ONE-TIME BOSS',
            date: b.completedDate || prevWeekKey || today,
            archived: true,
          });
          archivedBossCount += 1;
          continue;
        }
        if (b.repeatWeekly) {
          b.completed = false;
          b.expAwarded = 0;
          if (Array.isArray(b.milestones)) {
            b.milestones.forEach((m) => {
              m.done = false;
            });
          }
          refreshedCount += 1;
        }
        keptBosses.push(b);
      }
      this.state.bossQuests = keptBosses;
      this.state.lastWeekKey = weekKey;
      if (archivedBossCount > 0) {
        this.addLog(
          'boss',
          `Archived ${archivedBossCount} defeated one-time boss(es) to Past Completed Quests.`,
          now
        );
      }
      if (refreshedCount > 0) {
        this.addLog('boss', `Weekly Bosses refreshed (${weekKey}). ${refreshedCount} Boss Raids reopened.`, now);
        if (!silent) {
          this.showToast('WEEKLY BOSSES RESET', `${refreshedCount} recurring Boss Raids reopened.`, 'boss');
        }
      }
      changed = true;
    }

    if (changed) {
      this.schedulePersist();
    }
    return changed;
  }

  _prevDayKey(dateKey) {
    const [y, m, d] = (dateKey || getLocalDateKey()).split('-').map(Number);
    const dt = new Date(y, m - 1, d - 1);
    return getLocalDateKey(dt);
  }

  _nextDayKey(dateKey) {
    const [y, m, d] = (dateKey || getLocalDateKey()).split('-').map(Number);
    const dt = new Date(y, m - 1, d + 1);
    return getLocalDateKey(dt);
  }

  // =========================================================================
  // EXP, LEVEL & FIRE-GLAZED RANK ASCENSION ENGINE
  // =========================================================================

  awardExp(deltaExp, { statKey = null, statDelta = 0, reason = '', kind = 'quest' } = {}) {
    const prevRank = getRankForExp(this.state.exp);
    const prevLevel = getLevelInfo(this.state.exp).level;

    this.state.exp = Math.max(0, Math.round(this.state.exp + deltaExp));
    if (statKey && this.state.stats[statKey] !== undefined) {
      this.state.stats[statKey] = Math.max(1, this.state.stats[statKey] + statDelta);
    }

    const today = this.state.lastDailyDate || getLocalDateKey();
    if (!this.state.dailyActivity[today]) {
      this.state.dailyActivity[today] = { quests: 0, exp: 0 };
    }
    this.state.dailyActivity[today].exp = Math.max(0, (this.state.dailyActivity[today].exp || 0) + deltaExp);
    if (deltaExp > 0) {
      this.state.dailyActivity[today].quests = (this.state.dailyActivity[today].quests || 0) + 1;
    } else if (deltaExp < 0) {
      this.state.dailyActivity[today].quests = Math.max(0, (this.state.dailyActivity[today].quests || 0) - 1);
    }

    const newRank = getRankForExp(this.state.exp);
    const newLevel = getLevelInfo(this.state.exp).level;

    if (newLevel > (this.state.highestLevelReached || 1)) {
      const levelsGained = newLevel - (this.state.highestLevelReached || 1);
      const ptsPerLevel = newRank.bonusPerLevel || 3;
      const gainedPts = levelsGained * ptsPerLevel;
      this.state.availableStatPoints = (this.state.availableStatPoints || 0) + gainedPts;
      this.state.highestLevelReached = newLevel;
      this.addLog('rank', `LEVEL UP! Reached Lv.${newLevel} (+${gainedPts} Stat Points available).`);
      this.showToast(
        'NOTIFICATION',
        `Reached Level ${newLevel}! +${gainedPts} Ability Points awarded.`,
        'gold',
        { levelUpCount: Math.min(4, levelsGained) }
      );
    }

    if (reason) {
      const sign = deltaExp >= 0 ? '+' : '';
      const statMsg = statKey && statDelta !== 0 ? ` (${statDelta > 0 ? '+' : ''}${statDelta} ${statKey})` : '';
      this.addLog(kind, `${reason} • ${sign}${deltaExp} EXP${statMsg}`);
    }

    // Rank Increase -> Fire Glaze Ascension!
    if (newRank.index > prevRank.index) {
      const isFirstAscension = newRank.index > (this.state.highestRankIndexReached || 0);
      const bonusStatPts = isFirstAscension ? 5 : 0;
      if (isFirstAscension) {
        this.state.highestRankIndexReached = newRank.index;
        this.state.availableStatPoints = (this.state.availableStatPoints || 0) + bonusStatPts;
      }
      this.addLog(
        'rank',
        `RANK INCREASE: Ascended from ${prevRank.name} to ${newRank.name} (${newRank.classification})!`
      );
      systemAudio.playRankAscension();
      this.triggerFireGlaze();
      this.showAscensionModal({
        kicker: '[ REAWAKENING • RANK ASCENSION ]',
        title: `ASCENDED TO ${newRank.shortLabel}`,
        subtitle: `${newRank.name} • ${newRank.classification}`,
        lore: newRank.lore,
        rewards: isFirstAscension
          ? `Title Unlocked: "${newRank.title}"  |  +${bonusStatPts} Bonus Attribute Points`
          : `Title Active: "${newRank.title}"`,
        crestHtml: renderRankCrestSvg(newRank, 96),
        figureHtml: renderAnimeHunterFigure(newRank, { mode: 'full', fireGlaze: true }),
        fireGlaze: true,
      });
    } else if (newLevel > prevLevel) {
      systemAudio.playQuestComplete();
    }

    this.schedulePersist();
  }

  triggerFireGlaze() {
    this.emberSurgeUntil = Date.now() + 3600;

    const screenFx = document.getElementById('fire-glaze-screen');
    const topProfile = document.getElementById('topbar-profile-btn');

    if (screenFx) {
      screenFx.classList.remove('is-active');
      void screenFx.offsetWidth;
      screenFx.classList.add('is-active');
    }

    if (topProfile) {
      topProfile.classList.remove('is-fire-glazed');
      void topProfile.offsetWidth;
      topProfile.classList.add('is-fire-glazed');
      clearTimeout(this.fireGlazeTimer);
      this.fireGlazeTimer = setTimeout(() => {
        topProfile.classList.remove('is-fire-glazed');
      }, 4500);
    }
  }

  addLog(kind, message, now = new Date()) {
    const entry = {
      id: uid('log'),
      kind,
      time: `${getLocalDateKey(now)} ${formatTimeHHMM(now)}`,
      message,
    };
    this.state.history.unshift(entry);
    if (this.state.history.length > 80) {
      this.state.history.length = 80;
    }
  }

  // =========================================================================
  // DAILY QUEST ACTIONS
  // =========================================================================

  toggleDailyQuest(questId) {
    const q = this.state.dailyQuests.find((item) => item.id === questId);
    if (!q) return;
    const today = this.state.lastDailyDate || getLocalDateKey();
    const tierInfo = DAILY_TIERS[q.tier] || DAILY_TIERS.D;

    if (!q.completedToday) {
      q.completedToday = true;
      q.completedDate = today;
      if (Array.isArray(q.items) && q.items.length > 0) {
        q.items.forEach((item) => {
          item.done = true;
          item.progress = Math.max(1, Number(item.target) || 1);
        });
      }
      q.progressToday = q.targetCount || 1;
      q.expAwardedToday = q.exp;
      q.totalCompletions = (q.totalCompletions || 0) + 1;

      this._recordStreakOnCompletion();
      this._recordCompletedQuestHistory({
        kind: 'daily',
        sourceId: q.id,
        title: q.title,
        tierLabel: tierInfo.label,
        exp: q.exp,
        schedule: q.repeatDaily === false ? 'ONE-TIME' : 'DAILY',
        date: today,
      });
      this.awardExp(q.exp, {
        reason: `Completed Daily: "${q.title}"`,
        kind: 'quest',
      });
      systemAudio.playQuestComplete();
      this.showToast('NOTIFICATION', `Quest Cleared: ${q.title} (+${q.exp} EXP)`);
      this._checkDailyAllClearBonus();
    } else {
      const refund = q.expAwardedToday || q.exp;
      q.completedToday = false;
      q.completedDate = null;
      if (Array.isArray(q.items) && q.items.length > 0) {
        q.items.forEach((item) => {
          item.done = false;
          item.progress = 0;
        });
      }
      q.progressToday = 0;
      q.expAwardedToday = 0;
      q.totalCompletions = Math.max(0, (q.totalCompletions || 1) - 1);

      this._removeQuestHistoryForDate(q.id, today);
      this._revertStreakIfNoneDoneToday();
      this._revokeDailyBonusIfNeeded();
      this.awardExp(-refund, {
        reason: `Reverted Daily: "${q.title}"`,
        kind: 'quest',
      });
      systemAudio.playTick();
    }

    this.renderAll();
  }

  toggleDailyItem(questId, itemId) {
    const q = this.state.dailyQuests.find((item) => item.id === questId);
    if (!q || !Array.isArray(q.items)) return;
    const sub = q.items.find((i) => i.id === itemId);
    if (!sub) return;

    const target = Math.max(1, Number(sub.target) || 1);
    const wasCompleted = q.completedToday;
    sub.done = !sub.done;
    sub.progress = sub.done ? target : 0;
    this._syncDailyFromSubsets(q, wasCompleted);
  }

  stepDailySubsetProgress(questId, itemId, delta) {
    const q = this.state.dailyQuests.find((item) => item.id === questId);
    if (!q || !Array.isArray(q.items)) return;
    const sub = q.items.find((i) => i.id === itemId);
    if (!sub) return;

    const target = Math.max(1, Number(sub.target) || 1);
    const cur = Number(sub.progress) || (sub.done ? target : 0);
    const next = Math.min(target, Math.max(0, cur + delta));
    if (next === cur) return;

    const wasCompleted = q.completedToday;
    sub.progress = next;
    sub.done = next >= target;
    this._syncDailyFromSubsets(q, wasCompleted);
  }

  _syncDailyFromSubsets(q, wasCompleted) {
    const allDone = q.items.length > 0 && q.items.every((i) => i.done);
    const today = this.state.lastDailyDate || getLocalDateKey();
    const tierInfo = DAILY_TIERS[q.tier] || DAILY_TIERS.D;

    if (allDone && !wasCompleted) {
      q.completedToday = true;
      q.completedDate = today;
      q.expAwardedToday = q.exp;
      q.totalCompletions = (q.totalCompletions || 0) + 1;
      this._recordStreakOnCompletion();
      this._recordCompletedQuestHistory({
        kind: 'daily',
        sourceId: q.id,
        title: q.title,
        tierLabel: tierInfo.label,
        exp: q.exp,
        schedule: q.repeatDaily === false ? 'ONE-TIME' : 'DAILY',
        date: today,
      });
      this.awardExp(q.exp, {
        reason: `Completed Daily: "${q.title}"`,
        kind: 'quest',
      });
      systemAudio.playQuestComplete();
      this.showToast('NOTIFICATION', `Quest Cleared: ${q.title} (+${q.exp} EXP)`);
      this._checkDailyAllClearBonus();
    } else if (!allDone && wasCompleted) {
      const refund = q.expAwardedToday || q.exp;
      q.completedToday = false;
      q.completedDate = null;
      q.expAwardedToday = 0;
      q.totalCompletions = Math.max(0, (q.totalCompletions || 1) - 1);
      this._removeQuestHistoryForDate(q.id, today);
      this._revertStreakIfNoneDoneToday();
      this._revokeDailyBonusIfNeeded();
      this.awardExp(-refund, {
        reason: `Adjusted Daily: "${q.title}"`,
        kind: 'quest',
      });
      systemAudio.playTick();
    } else {
      systemAudio.playTick();
      this.schedulePersist();
    }

    this.renderAll();
  }

  addInlineSubset(kind, questId, title, target = 1) {
    const cleanTitle = String(title || '').trim();
    if (!cleanTitle) return;
    const cleanTarget = Math.max(1, Number(target) || 1);

    if (kind === 'daily') {
      const q = this.state.dailyQuests.find((item) => item.id === questId);
      if (!q) return;
      if (!Array.isArray(q.items)) q.items = [];
      q.items.push({ id: uid('di'), title: cleanTitle, target: cleanTarget, progress: 0, done: false });
      this.expandedIds.add(questId);
      this.showToast('NOTIFICATION', `Subset added to "${q.title}".`);
    } else {
      const b = this.state.bossQuests.find((item) => item.id === questId);
      if (!b) return;
      if (!Array.isArray(b.milestones)) b.milestones = [];
      b.milestones.push({ id: uid('ms'), title: cleanTitle, done: false });
      this.expandedIds.add(questId);
      this.showToast('NOTIFICATION', `Boss subset added to "${b.title}".`, 'boss');
    }
    systemAudio.playTick();
    this.schedulePersist();
    this.renderAll();
  }

  deleteSubsetItem(kind, questId, itemId) {
    if (kind === 'daily') {
      const q = this.state.dailyQuests.find((item) => item.id === questId);
      if (!q || !Array.isArray(q.items)) return;
      q.items = q.items.filter((i) => i.id !== itemId);
    } else {
      const b = this.state.bossQuests.find((item) => item.id === questId);
      if (!b || !Array.isArray(b.milestones)) return;
      b.milestones = b.milestones.filter((m) => m.id !== itemId);
    }
    systemAudio.playTick();
    this.schedulePersist();
    this.renderAll();
  }

  toggleQuestPin(kind, questId) {
    const list = kind === 'daily' ? this.state.dailyQuests : this.state.bossQuests;
    const item = list.find((x) => x.id === questId);
    if (!item) return;
    item.pinned = !item.pinned;
    systemAudio.playTick();
    this.schedulePersist();
    this.renderAll();
  }

  setQuestStamp(kind, questId, badgeId) {
    const list = kind === 'daily' ? this.state.dailyQuests : this.state.bossQuests;
    const item = list.find((x) => x.id === questId);
    if (!item) return;
    item.reactionBadge = item.reactionBadge === badgeId ? null : badgeId;
    systemAudio.playTick();
    this.schedulePersist();
    this.renderAll();
  }

  stepDailyProgress(questId, delta) {
    const q = this.state.dailyQuests.find((item) => item.id === questId);
    if (!q) return;
    const target = Math.max(1, q.targetCount || 1);
    const next = Math.min(target, Math.max(0, (q.progressToday || 0) + delta));
    if (next === q.progressToday) return;

    const wasDone = q.completedToday;
    q.progressToday = next;

    if (!wasDone && next >= target) {
      q.completedToday = true;
      q.expAwardedToday = q.exp;
      q.totalCompletions = (q.totalCompletions || 0) + 1;
      this._recordStreakOnCompletion();
      this.awardExp(q.exp, {
        statKey: q.stat,
        statDelta: 1,
        reason: `Completed Daily: "${q.title}"`,
        kind: 'quest',
      });
      systemAudio.playQuestComplete();
      this.showToast('QUEST CLEARED', `${q.title} (+${q.exp} EXP, +1 ${q.stat})`);
      this._checkDailyAllClearBonus();
    } else if (wasDone && next < target) {
      const refund = q.expAwardedToday || q.exp;
      q.completedToday = false;
      q.expAwardedToday = 0;
      q.totalCompletions = Math.max(0, (q.totalCompletions || 1) - 1);
      this._revokeDailyBonusIfNeeded();
      this.awardExp(-refund, {
        statKey: q.stat,
        statDelta: -1,
        reason: `Adjusted Daily: "${q.title}"`,
        kind: 'quest',
      });
      systemAudio.playTick();
    } else {
      systemAudio.playTick();
      this.schedulePersist();
    }
    this.renderAll();
  }

  _recordStreakOnCompletion() {
    const today = this.state.lastDailyDate || getLocalDateKey();
    const yesterday = this._prevDayKey(today);
    if (this.state.lastCompletedDate === today) return;
    this.state.streakBeforeToday = this.state.streak || 0;
    this.state.lastCompletedDateBeforeToday = this.state.lastCompletedDate || null;
    if (this.state.lastCompletedDate === yesterday) {
      this.state.streak = (this.state.streak || 0) + 1;
    } else {
      this.state.streak = 1;
    }
    this.state.lastCompletedDate = today;
  }

  _revertStreakIfNoneDoneToday() {
    const today = this.state.lastDailyDate || getLocalDateKey();
    const anyDone = this.state.dailyQuests.some((q) => q.completedToday);
    if (!anyDone && this.state.lastCompletedDate === today) {
      this.state.streak = this.state.streakBeforeToday || 0;
      this.state.lastCompletedDate = this.state.lastCompletedDateBeforeToday || null;
    }
  }

  _recordCompletedQuestHistory({ kind, sourceId, title, tierLabel, exp, schedule, date, archived = false }) {
    if (!Array.isArray(this.state.completedHistory)) {
      this.state.completedHistory = [];
    }
    const existing = this.state.completedHistory.find((h) => h.sourceId === sourceId && h.date === date);
    if (existing) {
      if (archived) existing.archived = true;
      return;
    }
    this.state.completedHistory.unshift({
      id: uid('hist'),
      sourceId,
      kind,
      title,
      tierLabel,
      exp,
      schedule,
      date,
      archived,
    });
    if (this.state.completedHistory.length > 250) {
      this.state.completedHistory.length = 250;
    }
  }

  _removeQuestHistoryForDate(sourceId, date) {
    if (!Array.isArray(this.state.completedHistory)) return;
    this.state.completedHistory = this.state.completedHistory.filter(
      (h) => !(h.sourceId === sourceId && h.date === date && !h.archived)
    );
  }

  _checkDailyAllClearBonus() {
    const today = this.state.lastDailyDate || getLocalDateKey();
    if (this.state.dailyQuests.length === 0) return;
    const allDone = this.state.dailyQuests.every((q) => q.completedToday);
    if (allDone && this.state.dailyBonusAwardedDate !== today) {
      this.state.dailyBonusAwardedDate = today;
      this.awardExp(DAILY_CLEAR_BONUS_EXP, {
        reason: 'ALL DAILY QUESTS CLEARED (System Bonus)',
        kind: 'rank',
      });
      systemAudio.playDailyAllClear();
      this.showToast(
        'DAILY QUEST COMPLETE!',
        `All daily quests cleared! +${DAILY_CLEAR_BONUS_EXP} Bonus EXP granted.`,
        'gold'
      );
      const ascOverlay = document.getElementById('ascension-overlay');
      if (ascOverlay && !ascOverlay.hidden) {
        this.pendingShieldClear = true;
      } else {
        this.showFireShieldClearModal();
      }
    }
  }

  showFireShieldClearModal() {
    const overlay = document.getElementById('shield-clear-overlay');
    const stage = document.getElementById('shield-clear-stage');
    const tierEl = document.getElementById('shield-clear-tier');
    const streakEl = document.getElementById('shield-clear-streak');
    const loreEl = document.getElementById('shield-clear-lore');
    const rewardsEl = document.getElementById('shield-clear-rewards');
    const embersEl = document.getElementById('shield-ember-burst');
    if (!overlay || !stage) return;

    const days = this.state.streak || 1;
    const tierInfo = getStreakTierInfo(days);

    // Re-trigger fresh CSS animation cleanly
    stage.innerHTML = '';
    stage.innerHTML = renderStreakEmblemSvg({
      streakDays: days,
      ablaze: true,
      animated: true,
      size: 200,
      idSuffix: 'overlay',
    });

    if (tierEl) {
      tierEl.textContent = `TIER ${tierInfo.current.roman} • ${tierInfo.current.name}`;
    }
    if (streakEl) {
      streakEl.textContent = `${days} ${days === 1 ? 'DAY' : 'DAYS'} STREAK SECURED`;
    }
    if (loreEl) {
      loreEl.textContent = tierInfo.next
        ? `The Azure Blade forged your Shield! ${tierInfo.next.minDays - days} more day(s) to evolve into Tier ${tierInfo.next.roman} (${tierInfo.next.name}).`
        : `You wield the ${tierInfo.current.name} — the pinnacle of daily discipline!`;
    }
    if (rewardsEl) {
      rewardsEl.textContent = `+${DAILY_CLEAR_BONUS_EXP} BONUS EXP GRANTED`;
    }
    if (embersEl) {
      embersEl.innerHTML = Array.from({ length: 18 }, (_, idx) => {
        const left = ((idx * 19 + 5) % 92) + 4;
        const duration = 1.3 + ((idx * 11) % 12) * 0.1;
        const delay = ((idx * 7) % 10) * 0.11;
        return `<span class="ember-spark" style="left:${left}%;animation-duration:${duration}s;animation-delay:${delay}s;background:radial-gradient(circle,#e0f2fe 0%,#38bdf8 65%,#1d4ed8 100%);box-shadow:0 0 10px #38bdf8"></span>`;
      }).join('');
    }
    overlay.hidden = false;
  }

  _revokeDailyBonusIfNeeded() {
    const today = this.state.lastDailyDate || getLocalDateKey();
    if (this.state.dailyBonusAwardedDate === today) {
      this.state.dailyBonusAwardedDate = null;
      this.awardExp(-DAILY_CLEAR_BONUS_EXP, {
        reason: 'Daily Clear Bonus paused (quest unchecked)',
        kind: 'quest',
      });
    }
  }

  deleteDailyQuest(questId) {
    this.expandedIds.delete(questId);
    this.state.dailyQuests = this.state.dailyQuests.filter((q) => q.id !== questId);
    this.schedulePersist();
    this.renderAll();
  }

  // =========================================================================
  // BOSS RAID ACTIONS
  // =========================================================================

  toggleBossMilestone(bossId, milestoneId) {
    const boss = this.state.bossQuests.find((b) => b.id === bossId);
    if (!boss || !Array.isArray(boss.milestones)) return;
    const ms = boss.milestones.find((m) => m.id === milestoneId);
    if (!ms) return;

    const wasBossSlain = boss.completed;
    ms.done = !ms.done;

    const totalMs = boss.milestones.length;
    const doneCount = boss.milestones.filter((m) => m.done).length;
    const targetExp = this._computeBossEarnedExp(boss, doneCount, totalMs);
    const deltaExp = targetExp - (boss.expAwarded || 0);
    boss.expAwarded = targetExp;

    if (doneCount === totalMs && !wasBossSlain) {
      this._finalizeBossSlay(boss, deltaExp);
    } else if (doneCount < totalMs && wasBossSlain) {
      const prevDate = boss.completedDate || getLocalDateKey();
      boss.completed = false;
      boss.completedDate = null;
      boss.totalSlays = Math.max(0, (boss.totalSlays || 1) - 1);
      this._removeLatestShadowForBoss(boss.title);
      this._removeQuestHistoryForDate(boss.id, prevDate);
      this.awardExp(deltaExp, {
        reason: `Boss Reopened: "${boss.title}"`,
        kind: 'boss',
      });
      systemAudio.playTick();
    } else if (deltaExp !== 0) {
      this.awardExp(deltaExp, {
        reason: `Boss Phase: "${boss.title}" (${doneCount}/${totalMs})`,
        kind: 'boss',
      });
      if (deltaExp > 0) {
        systemAudio.playBossHit();
        this.showToast('BOSS HIT', `${ms.title} • +${deltaExp} EXP`, 'boss');
      } else {
        systemAudio.playTick();
      }
    }

    this.renderAll();
  }

  slayOrResetBoss(bossId) {
    const boss = this.state.bossQuests.find((b) => b.id === bossId);
    if (!boss) return;

    if (!boss.completed) {
      if (Array.isArray(boss.milestones)) {
        boss.milestones.forEach((m) => {
          m.done = true;
        });
      }
      const deltaExp = boss.exp - (boss.expAwarded || 0);
      boss.expAwarded = boss.exp;
      this._finalizeBossSlay(boss, deltaExp);
    } else {
      const refund = boss.expAwarded || boss.exp;
      const prevDate = boss.completedDate || getLocalDateKey();
      boss.completed = false;
      boss.completedDate = null;
      boss.expAwarded = 0;
      boss.totalSlays = Math.max(0, (boss.totalSlays || 1) - 1);
      this._removeLatestShadowForBoss(boss.title);
      this._removeQuestHistoryForDate(boss.id, prevDate);
      if (Array.isArray(boss.milestones)) {
        boss.milestones.forEach((m) => {
          m.done = false;
        });
      }
      this.awardExp(-refund, {
        reason: `Reopened Boss: "${boss.title}"`,
        kind: 'boss',
      });
      systemAudio.playTick();
    }

    this.renderAll();
  }

  _removeLatestShadowForBoss(bossTitle) {
    const idx = this.state.shadowArchive.findIndex((s) => s.codename.endsWith(`// ${bossTitle}`));
    if (idx !== -1) {
      this.state.shadowArchive.splice(idx, 1);
    }
  }

  _computeBossEarnedExp(boss, doneCount, totalMs) {
    if (totalMs <= 0) return boss.completed ? boss.exp : 0;
    if (doneCount >= totalMs) return boss.exp;
    const perPhase = Math.floor((boss.exp * 0.45) / totalMs);
    return perPhase * doneCount;
  }

  _finalizeBossSlay(boss, deltaExp) {
    const today = this.state.lastDailyDate || getLocalDateKey();
    boss.completed = true;
    boss.completedDate = today;
    boss.totalSlays = (boss.totalSlays || 0) + 1;

    const tierInfo = BOSS_TIERS[boss.tier] || BOSS_TIERS.B;
    const codename = SHADOW_CODENAMES[this.state.shadowArchive.length % SHADOW_CODENAMES.length];
    this.state.shadowArchive.unshift({
      id: uid('shadow'),
      codename: `${codename} // ${boss.title}`,
      tierLabel: tierInfo.label,
      stat: boss.stat,
      exp: boss.exp,
      date: today,
    });
    this._recordCompletedQuestHistory({
      kind: 'boss',
      sourceId: boss.id,
      title: boss.title,
      tierLabel: tierInfo.label,
      exp: boss.exp,
      schedule: boss.repeatWeekly ? 'WEEKLY BOSS' : 'ONE-TIME BOSS',
      date: today,
    });

    this.awardExp(deltaExp, {
      reason: `BOSS SLAIN: "${boss.title}"`,
      kind: 'boss',
    });

    systemAudio.playBossSlain();
    this.showToast('BOSS SLAIN!', `${boss.title} defeated! +${boss.exp} EXP`, 'boss');

    const currentRank = getRankForExp(this.state.exp);
    const overlay = document.getElementById('ascension-overlay');
    if (overlay && overlay.hidden) {
      this.showAscensionModal({
        kicker: '[ BOSS DEFEATED ]',
        title: 'GATE CLEARED — ARISE',
        subtitle: `${tierInfo.label} • +${boss.exp} EXP`,
        lore: `You defeated "${boss.title}". Shadow [${codename}] added to your Shadow Log.`,
        rewards: `+${boss.exp} EXP Acquired  |  Shadow Extracted: ${codename}`,
        crestHtml: renderRankCrestSvg(currentRank, 88),
        figureHtml: '',
        fireGlaze: false,
      });
    }
  }

  deleteBossQuest(bossId) {
    this.expandedIds.delete(bossId);
    this.state.bossQuests = this.state.bossQuests.filter((b) => b.id !== bossId);
    this.schedulePersist();
    this.renderAll();
  }

  allocateStat(statKey) {
    if ((this.state.availableStatPoints || 0) <= 0) return;
    if (this.state.stats[statKey] === undefined) return;
    this.state.availableStatPoints -= 1;
    this.state.stats[statKey] += 1;
    systemAudio.playTick();
    this.addLog('system', `Allocated +1 Stat Point to ${statKey} (${this.state.stats[statKey]}).`);
    this.schedulePersist();
    this.renderAll();
  }

  // =========================================================================
  // RENDERING PIPELINE
  // =========================================================================

  renderAll() {
    this.applyRankTheme();
    this.renderTopLeftProfile();
    this.renderProfileView();
    this.renderDailyQuests();
    this.renderBossQuests();
    this.renderRankHierarchy();
    this.renderShadowLog();
    this.updateSoundButtonLabel();
  }

  applyRankTheme() {
    const rank = getRankForExp(this.state.exp);
    const root = document.documentElement.style;
    root.setProperty('--rank-accent', rank.accent);
    root.setProperty('--rank-secondary', rank.secondary);
    root.setProperty('--rank-glow', rank.glow);
  }

  renderTopLeftProfile() {
    const rankProg = getRankProgress(this.state.exp);
    const rank = rankProg.current;
    const levelInfo = getLevelInfo(this.state.exp);

    document.getElementById('topbar-avatar-frame').innerHTML = renderAvatarMarkup(
      this.state.customAvatar,
      rank,
      this.state.hunterName,
      46
    );
    const topPin = document.getElementById('topbar-pin-slot');
    if (topPin) {
      if (isValidBadgeId(this.state.equippedPin)) {
        topPin.hidden = false;
        topPin.innerHTML = renderBadgeSvg(this.state.equippedPin, 18);
      } else {
        topPin.hidden = true;
        topPin.innerHTML = '';
      }
    }
    document.getElementById('topbar-hunter-name').textContent = this.state.hunterName;
    document.getElementById('topbar-level-pill').textContent = `LV.${String(levelInfo.level).padStart(2, '0')}`;
    document.getElementById('topbar-rank-badge').textContent = rank.shortLabel;
    document.getElementById('topbar-rank-class').textContent = rank.classification;
    const topStreakPill = document.getElementById('topbar-streak-pill');
    const topStreakNum = document.getElementById('topbar-streak-num');
    const streakVal = Math.max(0, Number(this.state.streak) || 0);
    if (topStreakNum) topStreakNum.textContent = String(streakVal);
    if (topStreakPill) topStreakPill.classList.toggle('is-active', streakVal > 0);
    document.getElementById('topbar-rank-fill').style.width = `${rankProg.percent.toFixed(1)}%`;
    document.getElementById('topbar-rank-pct').textContent = `${Math.round(rankProg.percent)}%`;
  }

  renderProfileView() {
    const rankProg = getRankProgress(this.state.exp);
    const rank = rankProg.current;
    const nextRank = rankProg.next;
    const levelInfo = getLevelInfo(this.state.exp);

    // Solid Anime Hunter Figure showing visual power
    document.getElementById('profile-figure-stage').innerHTML = renderAnimeHunterFigure(rank, { mode: 'full' });

    // Custom uploaded / preset avatar preview bar
    const previewEl = document.getElementById('profile-custom-preview');
    const clearAvatarBtn = document.getElementById('btn-clear-avatar');
    if (previewEl) {
      previewEl.innerHTML = renderAvatarMarkup(this.state.customAvatar, rank, this.state.hunterName, 48);
    }
    if (clearAvatarBtn) {
      clearAvatarBtn.hidden = !this.state.customAvatar;
    }

    // Face Presets & Pin Presets in Profile
    const facePresetsEl = document.getElementById('profile-face-presets');
    if (facePresetsEl) {
      facePresetsEl.innerHTML = BADGE_PRESETS.map(
        (b) => `
        <button
          class="badge-pick-btn ${this.state.customAvatar === `preset:${b.id}` ? 'is-active' : ''}"
          type="button"
          data-profile-face="preset:${escapeHtml(b.id)}"
          title="Use ${escapeHtml(b.name)} as Face"
        >
          ${renderBadgeSvg(b.id, 30)}
          <span>${escapeHtml(b.name)}</span>
        </button>
      `
      ).join('');
    }

    const pinPresetsEl = document.getElementById('profile-pin-presets');
    const clearPinBtn = document.getElementById('btn-clear-pin');
    if (pinPresetsEl) {
      pinPresetsEl.innerHTML = BADGE_PRESETS.map(
        (b) => `
        <button
          class="badge-pick-btn ${this.state.equippedPin === b.id ? 'is-active' : ''}"
          type="button"
          data-profile-pin="${escapeHtml(b.id)}"
          title="Pin ${escapeHtml(b.name)} Emblem"
        >
          ${renderBadgeSvg(b.id, 30)}
          <span>${escapeHtml(b.name)}</span>
        </button>
      `
      ).join('');
    }
    if (clearPinBtn) {
      clearPinBtn.hidden = !isValidBadgeId(this.state.equippedPin);
    }

    // Status Holographic Frame Aura (Auto by Rank or User Choice: cyan / violet / crimson)
    const auraMode = this.state.statusAura || 'auto';
    const resolvedAura =
      auraMode === 'auto'
        ? rank.index >= 8
          ? 'crimson'
          : rank.index >= 4
            ? 'violet'
            : 'cyan'
        : auraMode;
    const statusWindow = document.getElementById('status-holo-window');
    if (statusWindow) statusWindow.dataset.statusAura = resolvedAura;
    document.querySelectorAll('#status-theme-switcher .aura-pill').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.statusAura === auraMode);
    });

    const statSum = Object.values(this.state.stats).reduce((acc, v) => acc + Number(v || 0), 0);
    const combatPower = Math.round(statSum * 3 + levelInfo.level * 25 + rank.index * 240);
    document.getElementById('profile-power-pill').textContent = `PWR ${combatPower.toLocaleString()}`;

    document.getElementById('status-rank-crest').innerHTML = renderRankCrestSvg(rank, 66);
    document.getElementById('hunter-name-display').textContent = this.state.hunterName;
    document.getElementById('hunter-title-display').textContent = rank.title;
    document.getElementById('hunter-rank-badge').textContent = rank.shortLabel;
    document.getElementById('hunter-rank-class').textContent = rank.classification;
    document.getElementById('profile-rank-lore').textContent = rank.lore;

    const statusPin = document.getElementById('status-pin-slot');
    if (statusPin) {
      if (isValidBadgeId(this.state.equippedPin)) {
        statusPin.hidden = false;
        statusPin.innerHTML = renderBadgeSvg(this.state.equippedPin, 22);
      } else {
        statusPin.hidden = true;
        statusPin.innerHTML = '';
      }
    }
    const statusJob = document.getElementById('status-job-value');
    if (statusJob) statusJob.textContent = `${rank.shortLabel} • ${rank.classification}`;
    const statusTitle = document.getElementById('status-title-value');
    if (statusTitle) statusTitle.textContent = rank.title;

    document.getElementById('hunter-level').textContent = String(levelInfo.level).padStart(2, '0');
    document.getElementById('hunter-total-exp').textContent = this.state.exp.toLocaleString();

    if (nextRank) {
      document.getElementById('rank-progress-label').textContent =
        `NEXT: ${nextRank.shortLabel} (${nextRank.classification})`;
      document.getElementById('rank-progress-numbers').textContent =
        `${this.state.exp.toLocaleString()} / ${nextRank.minExp.toLocaleString()} EXP`;
      document.getElementById('rank-progress-fill').style.width = `${rankProg.percent.toFixed(1)}%`;
      document.getElementById('rank-remaining-hint').textContent =
        `${rankProg.remainingToNext.toLocaleString()} EXP needed for ${nextRank.name}`;
    } else {
      document.getElementById('rank-progress-label').textContent = 'PINNACLE REACHED';
      document.getElementById('rank-progress-numbers').textContent = `${this.state.exp.toLocaleString()} EXP (MAX)`;
      document.getElementById('rank-progress-fill').style.width = '100%';
      document.getElementById('rank-remaining-hint').textContent =
        'You stand at the summit as The Absolute Being.';
    }

    document.getElementById('level-progress-numbers').textContent =
      `${levelInfo.currentIntoLevel.toLocaleString()} / ${levelInfo.neededForNext.toLocaleString()}`;
    document.getElementById('level-progress-fill').style.width = `${levelInfo.percent.toFixed(1)}%`;

    const totalDailies = this.state.dailyQuests.length;
    const doneDailies = this.state.dailyQuests.filter((q) => q.completedToday).length;
    const pendingDailies = Math.max(0, totalDailies - doneDailies);
    const maxHp = 100 + levelInfo.level * 15 + (this.state.stats.VIT - 10) * 5;
    const hpRatio = totalDailies === 0 ? 1 : 0.45 + 0.55 * (doneDailies / totalDailies);
    document.getElementById('hp-value').textContent = `${Math.round(maxHp * hpRatio)} / ${maxHp}`;
    document.getElementById('hp-fill').style.width = `${Math.round(hpRatio * 100)}%`;

    const maxMp = 50 + levelInfo.level * 10 + (this.state.stats.INT - 10) * 4;
    const activeBosses = this.state.bossQuests.filter((b) => !b.completed).length;
    const mpRatio = activeBosses === 0 ? 1 : Math.max(0.4, 1 - activeBosses * 0.12);
    document.getElementById('mp-value').textContent = `${Math.round(maxMp * mpRatio)} / ${maxMp}`;
    document.getElementById('mp-fill').style.width = `${Math.round(mpRatio * 100)}%`;

    const fatigueEl = document.getElementById('hunter-fatigue-val');
    if (fatigueEl) fatigueEl.textContent = String(pendingDailies * 12);

    const availPts = this.state.availableStatPoints || 0;
    const ptsPill = document.getElementById('stat-points-pill');
    ptsPill.classList.toggle('is-zero', availPts <= 0);
    document.getElementById('available-stat-points').textContent = String(availPts);

    const statIcons = { STR: '⚔', VIT: '♥', AGI: '⚡', INT: '◈', PER: '◎' };
    const orderedKeys = ['STR', 'VIT', 'AGI', 'INT', 'PER'];
    const rankBonus = rank.index * 5;
    document.getElementById('stats-grid').innerHTML = orderedKeys
      .map((key) => {
        const meta = STAT_META[key];
        const val = this.state.stats[meta.key] ?? 10;
        const bonusHtml = rankBonus > 0 ? `<span class="stat-bonus-tag">(+${rankBonus})</span>` : '';
        return `
          <div class="stat-row" title="${escapeHtml(meta.description)}">
            <span class="stat-code" style="color:${meta.color}">${statIcons[key]} ${meta.key}</span>
            <div>
              <span class="stat-name">${meta.name}</span>
              <span class="stat-tag">${meta.tag}</span>
            </div>
            <span class="stat-value">${val}${bonusHtml}</span>
            <button
              class="stat-plus-btn"
              type="button"
              data-alloc-stat="${meta.key}"
              ${availPts <= 0 ? 'disabled' : ''}
              title="Add +1 to ${meta.name}"
            >+</button>
          </div>
        `;
      })
      .join('');

    document.getElementById('metric-streak').textContent = String(this.state.streak || 0);
    document.getElementById('metric-today-clears').textContent = `${doneDailies}/${totalDailies}`;
    document.getElementById('metric-bosses-slain').textContent = String(this.state.shadowArchive.length);

    // Evolving Streak Sword & Shield Showcase inside Profile
    const streakDays = this.state.streak || 0;
    const tierInfo = getStreakTierInfo(streakDays);
    const streakEmblemEl = document.getElementById('profile-streak-emblem');
    const streakTierEl = document.getElementById('profile-streak-tier');
    const streakDaysEl = document.getElementById('profile-streak-days');
    const streakNextEl = document.getElementById('profile-streak-next');
    const streakFillEl = document.getElementById('profile-streak-fill');
    const streakMsEl = document.getElementById('profile-streak-milestones');

    const isLit = streakDays >= 1 || (totalDailies > 0 && doneDailies === totalDailies);
    if (streakEmblemEl) {
      streakEmblemEl.innerHTML = renderStreakEmblemSvg({
        streakDays,
        ablaze: isLit,
        animated: false,
        size: 92,
        idSuffix: 'profile',
      });
    }
    if (streakTierEl) {
      streakTierEl.textContent = `TIER ${tierInfo.current.roman} • ${tierInfo.current.name}`;
    }
    if (streakDaysEl) {
      streakDaysEl.textContent = `${streakDays} ${streakDays === 1 ? 'DAY' : 'DAYS'} STREAK`;
    }
    if (streakNextEl) {
      streakNextEl.textContent = tierInfo.next
        ? `${tierInfo.next.minDays - streakDays} day(s) to Tier ${tierInfo.next.roman} (${tierInfo.next.name}) — ${tierInfo.current.unlockHint}`
        : tierInfo.current.unlockHint;
    }
    if (streakFillEl) {
      streakFillEl.style.width = `${tierInfo.pct.toFixed(1)}%`;
    }
    if (streakMsEl) {
      const checks = [
        { label: '1D SPARK', min: 1 },
        { label: '3D BLAZE', min: 3 },
        { label: '7D LEAVES', min: 7 },
        { label: '14D HALO', min: 14 },
        { label: '30D CROWN', min: 30 },
      ];
      streakMsEl.innerHTML = checks
        .map((c, i) => {
          const unlocked = streakDays >= c.min;
          const nextMin = checks[i + 1]?.min ?? 99999;
          const isCur = unlocked && streakDays < nextMin;
          return `<span class="streak-ms-pill ${unlocked ? 'is-unlocked' : ''} ${isCur ? 'is-current' : ''}">${c.label}</span>`;
        })
        .join('');
    }
  }

  renderDailyQuests() {
    const listEl = document.getElementById('daily-quest-list');
    const total = this.state.dailyQuests.length;
    const done = this.state.dailyQuests.filter((q) => q.completedToday).length;
    const pct = total > 0 ? (done / total) * 100 : 0;
    const today = this.state.lastDailyDate || getLocalDateKey();
    const bonusClaimed = this.state.dailyBonusAwardedDate === today;

    const bonusBanner = document.getElementById('daily-bonus-banner');
    const allCleared = total > 0 && done === total;
    bonusBanner.classList.toggle('is-claimed', bonusClaimed || allCleared);
    document.getElementById('daily-bonus-ratio').textContent = `${done} / ${total}`;
    document.getElementById('daily-bonus-fill').style.width = `${pct.toFixed(1)}%`;
    document.getElementById('daily-bonus-status').textContent =
      total === 0
        ? `Add daily quests to start earning EXP (+${DAILY_CLEAR_BONUS_EXP} Bonus when all cleared)`
        : bonusClaimed
          ? `ALL CLEARED! +${DAILY_CLEAR_BONUS_EXP} Bonus EXP claimed`
          : `Clear all for +${DAILY_CLEAR_BONUS_EXP} Bonus EXP`;

    if (total === 0) {
      listEl.innerHTML = `<div class="empty-state-box">No daily tasks yet. Tap + ADD DAILY above to create your first quest.</div>`;
      return;
    }

    const orderedDailies = [...this.state.dailyQuests].sort((a, b) => {
      const doneDiff = Number(Boolean(a.completedToday)) - Number(Boolean(b.completedToday));
      if (doneDiff !== 0) return doneDiff;
      return Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
    });

    listEl.innerHTML = orderedDailies
      .map((q) => {
        const tier = DAILY_TIERS[q.tier] || DAILY_TIERS.D;
        const items = Array.isArray(q.items) ? q.items : [];
        const totalItems = items.length;
        const doneItems = items.filter((i) => i.done).length;
        const target = Math.max(1, q.targetCount || 1);
        const progress = Math.min(target, q.progressToday || 0);
        const hasCounter = target > 1;
        const expanded = this.expandedIds.has(q.id);
        const stampHtml = isValidBadgeId(q.reactionBadge) ? renderBadgeSvg(q.reactionBadge, 20) : '';
        const isOneTime = q.repeatDaily === false;

        const stampsPicker = REACTION_BADGE_IDS.map(
          (bid) => `
          <button
            class="stamp-btn ${q.reactionBadge === bid ? 'is-active' : ''}"
            type="button"
            data-quest-stamp="daily::${escapeHtml(q.id)}::${escapeHtml(bid)}"
            title="Stamp with ${escapeHtml(getBadgeMeta(bid)?.name || bid)}"
          >${renderBadgeSvg(bid, 20)}</button>
        `
        ).join('');

        return `
          <article class="quest-card ${q.completedToday ? 'is-completed' : ''} ${q.pinned ? 'is-pinned' : ''} ${expanded ? 'is-expanded' : ''}">
            ${q.pinned ? `<span class="card-corner-pin" title="Pinned Quest">${renderSubtlePinIcon(11)}</span>` : ''}
            <div class="quest-card-top">
              <button
                class="quest-check-btn"
                type="button"
                data-toggle-daily="${escapeHtml(q.id)}"
                aria-label="${q.completedToday ? 'Mark incomplete' : 'Complete quest'}"
              >✓</button>

              <button
                class="quest-summary-btn"
                type="button"
                data-expand-item="${escapeHtml(q.id)}"
                aria-expanded="${expanded ? 'true' : 'false'}"
              >
                <span style="display:inline-flex;align-items:center;gap:7px;min-width:0;">
                  ${stampHtml}
                  <span class="quest-title">${escapeHtml(q.title)}</span>
                </span>
                <span class="quest-expand-caret">▾</span>
              </button>

              <div class="quest-right-compact">
                ${totalItems > 0 ? `<span class="tag-pill">${doneItems}/${totalItems}</span>` : ''}
                ${
                  !isOneTime
                    ? `<span class="tag-pill repeat-count" title="Times completed across days">${q.totalCompletions || 0}× DONE</span>`
                    : ''
                }
                ${
                  hasCounter
                    ? `
                  <div class="rep-stepper">
                    <button class="rep-step-btn" type="button" data-step-daily="${escapeHtml(q.id)}" data-delta="-1">−</button>
                    <span class="mono-num">${progress}/${target}</span>
                    <button class="rep-step-btn" type="button" data-step-daily="${escapeHtml(q.id)}" data-delta="1">+</button>
                  </div>
                `
                    : ''
                }
                <span class="tag-pill exp">+${q.exp} EXP</span>
              </div>
            </div>

            <div class="quest-details-drawer" ${expanded ? '' : 'hidden'}>
              <div class="quest-goal-heading">GOAL</div>
              ${
                totalItems > 0
                  ? `
                <div class="daily-items-list">
                  ${items
                    .map((item) => {
                      const subTarget = Math.max(1, Number(item.target) || 1);
                      const subProg = item.done ? subTarget : Math.min(subTarget, Number(item.progress) || 0);
                      return `
                        <div class="daily-item-row">
                          <button
                            class="daily-item-btn ${item.done ? 'is-done' : ''}"
                            type="button"
                            data-toggle-daily-item="${escapeHtml(q.id)}::${escapeHtml(item.id)}"
                          >
                            <span class="daily-item-box">${item.done ? '✓' : ''}</span>
                            <span style="flex:1">${escapeHtml(item.title)}</span>
                            ${
                              subTarget > 1
                                ? `<span class="mono-num" style="color:var(--sys-cyan);font-size:0.74rem">[${subProg}/${subTarget}]</span>`
                                : ''
                            }
                          </button>
                          <div class="daily-item-controls">
                            ${
                              subTarget > 1
                                ? `
                              <button class="rep-step-btn" type="button" data-step-sub="daily::${escapeHtml(q.id)}::${escapeHtml(item.id)}" data-delta="-1">−</button>
                              <button class="rep-step-btn" type="button" data-step-sub="daily::${escapeHtml(q.id)}::${escapeHtml(item.id)}" data-delta="1">+</button>
                            `
                                : ''
                            }
                            <button class="inline-sub-del" type="button" data-del-sub="daily::${escapeHtml(q.id)}::${escapeHtml(item.id)}" title="Remove subset">✕</button>
                          </div>
                        </div>
                      `;
                    })
                    .join('')}
                </div>
              `
                  : ''
              }

              <form class="inline-subset-form" data-inline-sub-form="daily::${escapeHtml(q.id)}">
                <input class="sys-input" type="text" maxlength="80" placeholder="+ Add subset item..." required />
                <input class="sys-input mono-num" type="number" min="1" max="9999" value="1" title="Goal count" />
                <button class="sys-btn primary" type="submit">+ SUBSET</button>
              </form>

              <div class="quest-stamp-row">
                <div class="quest-badge-stamps">${stampsPicker}</div>
                <button class="icon-action-btn pin-toggle-btn ${q.pinned ? 'is-pinned' : ''}" type="button" data-pin-quest="daily::${escapeHtml(q.id)}">
                  ${renderSubtlePinIcon(11)}
                  <span>${q.pinned ? 'PINNED' : 'PIN'}</span>
                </button>
              </div>

              <div class="quest-tags">
                <span class="tag-pill" style="color:${tier.color}">${tier.label}</span>
                ${isOneTime ? `<span class="tag-pill once">ONE-TIME</span>` : `<span class="tag-pill repeat">REPEATS DAILY</span>`}
                ${q.totalCompletions ? `<span class="tag-pill">CLEARS: ${q.totalCompletions}</span>` : ''}
              </div>
              <div class="drawer-actions">
                <button class="icon-action-btn" type="button" data-edit-daily="${escapeHtml(q.id)}">CHANGE / EDIT</button>
                <button class="icon-action-btn delete" type="button" data-delete-daily="${escapeHtml(q.id)}">DELETE</button>
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  renderBossQuests() {
    const listEl = document.getElementById('boss-quest-list');
    if (this.state.bossQuests.length === 0) {
      listEl.innerHTML = `<div class="empty-state-box">No boss tasks yet. Tap + ADD BOSS above to summon a boss challenge.</div>`;
      return;
    }

    const orderedBosses = [...this.state.bossQuests].sort((a, b) => {
      const doneDiff = Number(Boolean(a.completed)) - Number(Boolean(b.completed));
      if (doneDiff !== 0) return doneDiff;
      return Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
    });

    listEl.innerHTML = orderedBosses
      .map((b) => {
        const tier = BOSS_TIERS[b.tier] || BOSS_TIERS.B;
        const milestones = Array.isArray(b.milestones) ? b.milestones : [];
        const totalMs = milestones.length;
        const doneMs = milestones.filter((m) => m.done).length;
        const hpRemainingPct = b.completed
          ? 0
          : totalMs > 0
            ? Math.max(0, Math.round(((totalMs - doneMs) / totalMs) * 100))
            : 100;
        const expanded = this.expandedIds.has(b.id);
        const stampHtml = isValidBadgeId(b.reactionBadge) ? renderBadgeSvg(b.reactionBadge, 20) : '';
        const stampsPicker = REACTION_BADGE_IDS.map(
          (bid) => `
          <button
            class="stamp-btn ${b.reactionBadge === bid ? 'is-active' : ''}"
            type="button"
            data-quest-stamp="boss::${escapeHtml(b.id)}::${escapeHtml(bid)}"
            title="Stamp with ${escapeHtml(getBadgeMeta(bid)?.name || bid)}"
          >${renderBadgeSvg(bid, 20)}</button>
        `
        ).join('');

        return `
          <article class="boss-card ${b.completed ? 'is-slain' : ''} ${b.pinned ? 'is-pinned' : ''} ${expanded ? 'is-expanded' : ''}">
            ${b.pinned ? `<span class="card-corner-pin" title="Pinned Boss">${renderSubtlePinIcon(11)}</span>` : ''}
            <button
              class="boss-summary-row"
              type="button"
              data-expand-item="${escapeHtml(b.id)}"
              aria-expanded="${expanded ? 'true' : 'false'}"
            >
              <div class="boss-summary-left">
                <h3 class="boss-title-text" style="display:flex;align-items:center;gap:6px;">
                  ${stampHtml}
                  <span>${escapeHtml(b.title)}</span>
                </h3>
                <div class="boss-mini-hp-line">
                  <div class="boss-mini-track">
                    <div class="boss-hp-fill" style="width:${hpRemainingPct}%"></div>
                  </div>
                  <span class="mono-num" style="font-size:0.68rem;color:#fda4af">HP ${hpRemainingPct}%</span>
                </div>
              </div>
              <div class="boss-summary-right">
                ${totalMs > 0 ? `<span class="tag-pill">${doneMs}/${totalMs}</span>` : ''}
                <span class="boss-exp-pill">+${b.exp} EXP</span>
                <span class="quest-expand-caret">▾</span>
              </div>
            </button>

            <div class="boss-details-drawer" ${expanded ? '' : 'hidden'}>
              <div class="boss-badges">
                <span class="gate-tier-pill" style="color:${tier.color}">${tier.label}</span>
                <span class="tag-pill ${b.repeatWeekly ? 'repeat' : 'once'}">${b.repeatWeekly ? 'WEEKLY' : 'ONE-TIME'}</span>
                ${b.totalSlays ? `<span class="tag-pill">SLAIN ${b.totalSlays}×</span>` : ''}
              </div>

              ${
                totalMs > 0
                  ? `
                <div class="boss-milestones">
                  ${milestones
                    .map(
                      (m) => `
                    <div class="daily-item-row">
                      <button
                        class="milestone-item ${m.done ? 'is-done' : ''}"
                        type="button"
                        data-toggle-milestone="${escapeHtml(b.id)}::${escapeHtml(m.id)}"
                      >
                        <span class="milestone-box">${m.done ? '✓' : ''}</span>
                        <span>${escapeHtml(m.title)}</span>
                      </button>
                      <button class="inline-sub-del" type="button" data-del-sub="boss::${escapeHtml(b.id)}::${escapeHtml(m.id)}" title="Remove subset">✕</button>
                    </div>
                  `
                    )
                    .join('')}
                </div>
              `
                  : ''
              }

              <form class="inline-subset-form" data-inline-sub-form="boss::${escapeHtml(b.id)}">
                <input class="sys-input" type="text" maxlength="90" placeholder="+ Add boss subset phase..." required />
                <input type="hidden" value="1" />
                <button class="sys-btn boss-btn" type="submit">+ SUBSET</button>
              </form>

              <div class="quest-stamp-row">
                <div class="quest-badge-stamps">${stampsPicker}</div>
                <button class="icon-action-btn pin-toggle-btn ${b.pinned ? 'is-pinned' : ''}" type="button" data-pin-quest="boss::${escapeHtml(b.id)}">
                  ${renderSubtlePinIcon(11)}
                  <span>${b.pinned ? 'PINNED' : 'PIN'}</span>
                </button>
              </div>

              <div class="boss-card-footer">
                <div class="drawer-actions">
                  <button class="icon-action-btn" type="button" data-edit-boss="${escapeHtml(b.id)}">CHANGE / EDIT</button>
                  <button class="icon-action-btn delete" type="button" data-delete-boss="${escapeHtml(b.id)}">DELETE</button>
                </div>
                <button
                  class="sys-btn ${b.completed ? 'ghost' : 'boss-btn'}"
                  type="button"
                  data-slay-boss="${escapeHtml(b.id)}"
                >${b.completed ? 'REOPEN BOSS' : 'SLAY BOSS & CLAIM EXP'}</button>
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  renderRankHierarchy() {
    const current = getRankForExp(this.state.exp);
    document.getElementById('ranks-view-current').textContent = `${current.name} (${current.classification})`;

    document.getElementById('rank-ladder-grid').innerHTML = HUNTER_RANKS.map((rank) => {
      const isCurrent = rank.id === current.id;
      const isUnlocked = this.state.exp >= rank.minExp;
      const stateClass = isCurrent ? 'is-current' : isUnlocked ? 'is-unlocked' : 'is-locked';
      const remaining = Math.max(0, rank.minExp - this.state.exp);
      const statusText = isCurrent
        ? 'ACTIVE RANK'
        : isUnlocked
          ? 'UNLOCKED'
          : `LOCKED • ${remaining.toLocaleString()} EXP TO GO`;

      return `
        <article class="rank-tier-card ${stateClass}" style="border-top: 3px solid ${rank.accent}">
          <div class="rank-tier-head">
            <div class="rank-tier-figure">${renderAnimeHunterFigure(rank, { mode: 'full' })}</div>
            <div>
              <h3 class="rank-tier-name">${escapeHtml(rank.name)}</h3>
              <div class="rank-tier-class" style="color:${rank.accent}">${escapeHtml(rank.classification)}</div>
              <div class="rank-tier-exp">${rank.minExp.toLocaleString()} EXP • +${rank.bonusPerLevel} Pts/Lv</div>
            </div>
          </div>
          <p class="rank-tier-lore">${escapeHtml(rank.lore)}</p>
          <span class="rank-status-tag" style="color:${isCurrent ? rank.secondary : isUnlocked ? '#34d399' : '#94a3b8'}">
            ${statusText}
          </span>
        </article>
      `;
    }).join('');
  }

  renderShadowLog() {
    const completedListEl = document.getElementById('completed-quest-history-list');
    if (completedListEl) {
      const allCompleted = Array.isArray(this.state.completedHistory) ? this.state.completedHistory : [];
      const filtered = allCompleted.filter((item) => {
        if (this.historyFilter === 'once') return String(item.schedule || '').includes('ONE-TIME');
        if (this.historyFilter === 'daily') return item.kind === 'daily';
        if (this.historyFilter === 'boss') return item.kind === 'boss';
        return true;
      });
      if (filtered.length === 0) {
        completedListEl.innerHTML = `<div class="empty-state-box">No past completed quests recorded yet for this filter. Complete quests or one-time tasks to populate history.</div>`;
      } else {
        completedListEl.innerHTML = filtered
          .map(
            (item) => `
          <div class="completed-history-card ${item.kind === 'boss' ? 'is-boss' : ''}">
            <div>
              <div class="completed-history-title">${escapeHtml(item.title)}</div>
              <div class="completed-history-meta">
                <span class="tag-pill ${String(item.schedule || '').includes('ONE-TIME') ? 'once' : 'repeat'}">${escapeHtml(item.schedule || 'QUEST')}</span>
                <span>${escapeHtml(item.tierLabel || '')}</span>
                <span>COMPLETED: ${escapeHtml(item.date || '')}</span>
                ${item.archived ? '<span class="tag-pill">ARCHIVED</span>' : ''}
              </div>
            </div>
            <span class="boss-exp-pill">+${Number(item.exp || 0)} EXP</span>
          </div>
        `
          )
          .join('');
      }
    }

    const archiveEl = document.getElementById('shadow-archive-list');
    if (this.state.shadowArchive.length === 0) {
      archiveEl.innerHTML = `<div class="empty-state-box">No shadows extracted yet. Slay a Boss to log your victory.</div>`;
    } else {
      archiveEl.innerHTML = this.state.shadowArchive
        .map(
          (item) => `
        <div class="shadow-card">
          <div>
            <div class="shadow-name">${escapeHtml(item.codename)}</div>
            <div class="shadow-meta">${escapeHtml(item.tierLabel)} • ${escapeHtml(item.date)}</div>
          </div>
          <span class="boss-exp-pill">+${item.exp} EXP</span>
        </div>
      `
        )
        .join('');
    }

    const chartEl = document.getElementById('weekly-activity-chart');
    const days = [];
    const now = new Date();
    for (let i = 6; i >= 0; i -= 1) {
      const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = getLocalDateKey(dt);
      const label = dt.toLocaleDateString(undefined, { weekday: 'short' }).toUpperCase();
      const entry = this.state.dailyActivity[key] || { quests: 0, exp: 0 };
      days.push({ key, label, exp: entry.exp || 0 });
    }
    const maxExp = Math.max(100, ...days.map((d) => d.exp));

    chartEl.innerHTML = days
      .map((d) => {
        const pct = Math.max(d.exp > 0 ? 8 : 0, Math.round((d.exp / maxExp) * 100));
        return `
          <div class="chart-col" title="${d.key}: ${d.exp} EXP">
            <span class="chart-val">${d.exp}</span>
            <div class="chart-bar-wrap">
              <div class="chart-bar" style="height:${pct}%"></div>
            </div>
            <span class="chart-day">${d.label}</span>
          </div>
        `;
      })
      .join('');

    document.getElementById('system-history-list').innerHTML = this.state.history
      .map(
        (h) => `
      <div class="history-row ${escapeHtml(h.kind || 'system')}">
        <span>${escapeHtml(h.message)}</span>
        <span class="history-time">${escapeHtml(h.time)}</span>
      </div>
    `
      )
      .join('');
  }

  // =========================================================================
  // MODALS & FIRE GLAZE CELEBRATION
  // =========================================================================

  openQuestModal(kind, editId = null) {
    const modal = document.getElementById('quest-modal');
    const modalCard = document.getElementById('quest-modal-card');
    const isBoss = kind === 'boss';
    const tierSelect = document.getElementById('qm-tier');
    const tiers = isBoss ? BOSS_TIERS : DAILY_TIERS;

    if (modalCard) {
      modalCard.classList.toggle('is-boss-theme', isBoss);
    }
    const addSubBtn = document.getElementById('btn-qm-add-subset');
    const saveBtn = document.getElementById('btn-qm-save');
    if (addSubBtn) {
      addSubBtn.classList.toggle('boss-btn', isBoss);
      addSubBtn.classList.toggle('primary', !isBoss);
    }
    if (saveBtn) {
      saveBtn.classList.toggle('boss-btn', isBoss);
      saveBtn.classList.toggle('primary', !isBoss);
      saveBtn.textContent = isBoss ? 'SAVE BOSS' : 'SAVE QUEST';
    }

    tierSelect.innerHTML = Object.entries(tiers)
      .map(([k, v]) => `<option value="${k}">${v.label} (+${v.exp} EXP)</option>`)
      .join('');

    const repeatSelect = document.getElementById('qm-repeat');
    const repeatLabel = document.getElementById('qm-repeat-label');
    if (isBoss) {
      repeatLabel.textContent = 'BOSS SCHEDULE';
      repeatSelect.innerHTML = `
        <option value="weekly">Weekly (Resets Monday)</option>
        <option value="once">One-Time Boss</option>
      `;
    } else {
      repeatLabel.textContent = 'QUEST SCHEDULE';
      repeatSelect.innerHTML = `
        <option value="daily">Repeats Daily (Resets Midnight)</option>
        <option value="once">One-Time Quest (Does Not Repeat)</option>
      `;
    }

    document.getElementById('qm-kind').value = kind;
    document.getElementById('qm-id').value = editId || '';
    document.getElementById('quest-modal-kicker').textContent = isBoss ? '[ BOSS ]' : '[ QUEST INFO ]';
    document.getElementById('quest-modal-title').textContent = editId
      ? isBoss
        ? 'CHANGE BOSS'
        : 'CHANGE DAILY QUEST'
      : isBoss
        ? 'ADD BOSS'
        : 'ADD DAILY QUEST';

    document.getElementById('qm-subset-target').hidden = isBoss;

    if (editId) {
      const collection = isBoss ? this.state.bossQuests : this.state.dailyQuests;
      const item = collection.find((x) => x.id === editId);
      if (item) {
        document.getElementById('qm-title').value = item.title;
        document.getElementById('qm-tier').value = item.tier || (isBoss ? 'B' : 'D');
        document.getElementById('qm-exp').value = item.exp;
        if (isBoss) {
          repeatSelect.value = item.repeatWeekly ? 'weekly' : 'once';
          this.modalSubsets = (item.milestones || []).map((m) => ({
            id: m.id,
            title: m.title,
            target: 1,
            done: Boolean(m.done),
          }));
        } else {
          repeatSelect.value = item.repeatDaily === false ? 'once' : 'daily';
          this.modalSubsets = (item.items || []).map((i) => ({
            id: i.id,
            title: i.title,
            target: Math.max(1, Number(i.target) || 1),
            progress: Number(i.progress) || 0,
            done: Boolean(i.done),
          }));
        }
      }
    } else {
      document.getElementById('qm-title').value = '';
      const defaultTier = isBoss ? 'B' : 'D';
      document.getElementById('qm-tier').value = defaultTier;
      document.getElementById('qm-exp').value = tiers[defaultTier].exp;
      repeatSelect.value = isBoss ? 'weekly' : 'daily';
      this.modalSubsets = [];
    }

    document.getElementById('qm-items').value = '';
    document.getElementById('qm-subset-input').value = '';
    document.getElementById('qm-subset-target').value = '1';
    this.renderModalSubsets();
    modal.hidden = false;
    document.getElementById('qm-title').focus();
  }

  renderModalSubsets() {
    const listEl = document.getElementById('qm-subsets-list');
    if (!listEl) return;
    if (this.modalSubsets.length === 0) {
      listEl.innerHTML = `<div style="font-size:0.74rem;color:var(--text-dim)">No subsets yet. Add steps above.</div>`;
      return;
    }
    listEl.innerHTML = this.modalSubsets
      .map(
        (s, idx) => `
      <div class="qm-subset-row">
        <span>${escapeHtml(s.title)}${s.target > 1 ? ` <strong style="color:var(--sys-cyan)">[0/${s.target}]</strong>` : ''}</span>
        <button type="button" data-del-modal-sub="${idx}" title="Remove subset">✕</button>
      </div>
    `
      )
      .join('');
  }

  handleQuestFormSubmit(e) {
    e.preventDefault();
    const kind = document.getElementById('qm-kind').value;
    const editId = document.getElementById('qm-id').value;
    const title = document.getElementById('qm-title').value.trim();
    if (!title) return;

    const pendingText = document.getElementById('qm-subset-input').value.trim();
    if (pendingText) {
      this.modalSubsets.push({
        id: uid(kind === 'daily' ? 'di' : 'ms'),
        title: pendingText,
        target: Math.max(1, Number(document.getElementById('qm-subset-target').value) || 1),
        progress: 0,
        done: false,
      });
    }

    const extraLines = document
      .getElementById('qm-items')
      .value.split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((line) => ({
        id: uid(kind === 'daily' ? 'di' : 'ms'),
        title: line,
        target: 1,
        progress: 0,
        done: false,
      }));

    const combinedSubsets = [...this.modalSubsets, ...extraLines];
    const tier = document.getElementById('qm-tier').value;
    const exp = Math.max(5, Number(document.getElementById('qm-exp').value) || 25);
    const repeatVal = document.getElementById('qm-repeat').value;

    if (kind === 'daily') {
      const repeatDaily = repeatVal !== 'once';
      if (editId) {
        const q = this.state.dailyQuests.find((x) => x.id === editId);
        if (q) {
          q.title = title;
          q.tier = tier;
          q.exp = exp;
          q.repeatDaily = repeatDaily;
          q.items = combinedSubsets.map((s) => ({
            id: s.id || uid('di'),
            title: s.title,
            target: Math.max(1, Number(s.target) || 1),
            progress: Number(s.progress) || 0,
            done: Boolean(s.done),
          }));
        }
      } else {
        this.state.dailyQuests.push({
          id: uid('daily'),
          title,
          tier,
          exp,
          repeatDaily,
          items: combinedSubsets.map((s) => ({
            id: uid('di'),
            title: s.title,
            target: Math.max(1, Number(s.target) || 1),
            progress: 0,
            done: false,
          })),
          targetCount: 1,
          progressToday: 0,
          completedToday: false,
          expAwardedToday: 0,
          totalCompletions: 0,
        });
      }
      this.showToast('NOTIFICATION', `Quest Saved: ${title} (+${exp} EXP)`);
    } else {
      const repeatWeekly = repeatVal === 'weekly';

      if (editId) {
        const b = this.state.bossQuests.find((x) => x.id === editId);
        if (b) {
          b.title = title;
          b.tier = tier;
          b.exp = exp;
          b.repeatWeekly = repeatWeekly;
          b.milestones = combinedSubsets.map((s) => ({
            id: s.id || uid('ms'),
            title: s.title,
            done: Boolean(s.done),
          }));
        }
      } else {
        this.state.bossQuests.push({
          id: uid('boss'),
          title,
          tier,
          exp,
          repeatWeekly,
          completed: false,
          expAwarded: 0,
          totalSlays: 0,
          milestones: combinedSubsets.map((s) => ({
            id: uid('ms'),
            title: s.title,
            done: false,
          })),
        });
      }
      this.showToast('NOTIFICATION', `Boss Saved: ${title} (+${exp} EXP)`, 'boss');
    }

    systemAudio.playTick();
    document.getElementById('quest-modal').hidden = true;
    this.schedulePersist();
    this.renderAll();
  }

  showAscensionModal({ kicker, title, subtitle, lore, rewards, crestHtml, figureHtml = '', fireGlaze = false }) {
    const card = document.getElementById('ascension-card');
    card.classList.toggle('is-fire-glazed', fireGlaze);

    const emberBox = document.getElementById('ember-burst');
    if (fireGlaze) {
      emberBox.innerHTML = Array.from({ length: 24 }, (_, idx) => {
        const left = ((idx * 17 + 7) % 94) + 3;
        const duration = 1.4 + ((idx * 13) % 14) * 0.1;
        const delay = ((idx * 7) % 12) * 0.12;
        return `<span class="ember-spark" style="left:${left}%;animation-duration:${duration}s;animation-delay:${delay}s"></span>`;
      }).join('');
    } else {
      emberBox.innerHTML = '';
    }

    document.getElementById('ascension-kicker').textContent = kicker;
    document.getElementById('ascension-title').textContent = title;
    document.getElementById('ascension-subtitle').textContent = subtitle;
    document.getElementById('ascension-lore').textContent = lore;
    document.getElementById('ascension-rewards').textContent = rewards;
    document.getElementById('ascension-figure').innerHTML = figureHtml;
    document.getElementById('ascension-crest').innerHTML = crestHtml;
    document.getElementById('ascension-overlay').hidden = false;
  }

  showToast(head, message, variant = '', { levelUpCount = 0 } = {}) {
    const container = document.getElementById('system-toasts');
    if (!container) return;
    const el = document.createElement('div');
    el.className = `sys-toast ${variant}`;
    const levelStack =
      levelUpCount > 0
        ? `<div class="sys-toast-levelup-stack">${Array.from(
            { length: Math.min(4, levelUpCount) },
            () => '<div>Leveled up!</div>'
          ).join('')}</div>`
        : '';
    el.innerHTML = `
      <div class="sys-toast-head">[ ! ] ${escapeHtml(head)}</div>
      ${levelStack}
      <div class="sys-toast-msg">${escapeHtml(message)}</div>
    `;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateX(16px)';
      el.style.transition = 'all 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 3600);
  }

  updateSoundButtonLabel() {
    const icon = document.getElementById('sound-icon');
    if (icon) {
      icon.textContent = this.state.soundEnabled ? 'SFX ON' : 'SFX OFF';
    }
  }

  async compressAvatarFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Invalid image file'));
        img.onload = () => {
          const size = 160;
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          if (!ctx) return reject(new Error('Canvas unavailable'));
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    });
  }

  // =========================================================================
  // EVENT BINDING & LIVE CLOCKS
  // =========================================================================

  bindEvents() {
    const menuBtn = document.getElementById('btn-menu-toggle');
    const menuDrawer = document.getElementById('system-menu-drawer');
    const closeMenu = () => {
      if (menuDrawer) menuDrawer.hidden = true;
      if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
    };

    // Three-line Hamburger Menu (positioned cleanly under button inside viewport)
    menuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = menuDrawer.hidden;
      if (willOpen) {
        const rect = menuBtn.getBoundingClientRect();
        menuDrawer.style.top = `${Math.min(rect.bottom + 8, Math.max(60, window.innerHeight - 280))}px`;
      }
      menuDrawer.hidden = !willOpen;
      menuBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      systemAudio.playTick();
    });

    document.addEventListener('click', (e) => {
      if (!menuDrawer.hidden && !menuDrawer.contains(e.target) && !menuBtn.contains(e.target)) {
        closeMenu();
      }
    });

    document.querySelectorAll('[data-menu-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const viewName = btn.dataset.menuView;
        this.switchView(viewName);
        if (viewName === 'leaderboard') this.fetchLeaderboard();
        closeMenu();
      });
    });

    // Top-left Profile Card -> Opens Profile View
    document.getElementById('topbar-profile-btn').addEventListener('click', () => {
      closeMenu();
      this.switchView('profile');
    });

    // Top Center QUESTS Tab
    document.querySelectorAll('.nav-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        closeMenu();
        this.switchView(btn.dataset.view);
      });
    });

    // Click Rank Crest in Profile -> Jump to Ranks Hierarchy
    document.getElementById('status-rank-crest').addEventListener('click', () => {
      this.switchView('ranks');
    });

    // Auth Onboarding Gate Events
    document.querySelectorAll('[data-gate-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.setAuthGateMode(btn.dataset.gateMode);
        systemAudio.playTick();
      });
    });
    document.getElementById('gate-register-form').addEventListener('submit', (e) => this.handleGateRegister(e));
    document.getElementById('gate-login-form').addEventListener('submit', (e) => this.handleGateLogin(e));
    document.getElementById('gate-avatar-input').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        this.gatePendingAvatar = await this.compressAvatarFile(file);
        this.renderGateAvatarPreview();
        systemAudio.playTick();
      } catch {
        this.showToast('UPLOAD FAILED', 'Please choose a valid PNG, JPG, or WEBP image.', 'boss');
      }
      e.target.value = '';
    });
    document.getElementById('gate-avatar-clear').addEventListener('click', () => {
      this.gatePendingAvatar = null;
      this.renderGateAvatarPreview();
      systemAudio.playTick();
    });
    document.getElementById('gate-avatar-presets').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-gate-preset]');
      if (!btn) return;
      this.gatePendingAvatar = btn.dataset.gatePreset;
      this.renderGateAvatarPreview();
      systemAudio.playTick();
    });
    document.getElementById('btn-gate-offline').addEventListener('click', () => {
      document.getElementById('auth-gate-overlay').hidden = true;
      systemAudio.playTick();
    });

    // Profile Picture Upload, Preset Face, Pin & Status Frame Aura Switcher
    document.getElementById('profile-face-presets').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-profile-face]');
      if (!btn) return;
      this.state.customAvatar = btn.dataset.profileFace;
      systemAudio.playQuestComplete();
      this.schedulePersist();
      this.renderAll();
      this.showToast('NOTIFICATION', 'Profile face updated.');
    });
    document.getElementById('profile-pin-presets').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-profile-pin]');
      if (!btn) return;
      this.state.equippedPin = btn.dataset.profilePin;
      systemAudio.playTick();
      this.schedulePersist();
      this.renderAll();
      this.showToast('NOTIFICATION', 'Equipped Hunter emblem pin.');
    });
    document.getElementById('btn-clear-pin').addEventListener('click', () => {
      this.state.equippedPin = null;
      systemAudio.playTick();
      this.schedulePersist();
      this.renderAll();
    });
    document.getElementById('status-theme-switcher').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-status-aura]');
      if (!btn) return;
      this.state.statusAura = btn.dataset.statusAura;
      systemAudio.playTick();
      this.schedulePersist();
      this.renderProfileView();
    });
    document.getElementById('input-avatar-upload').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const dataUrl = await this.compressAvatarFile(file);
        this.state.customAvatar = dataUrl;
        systemAudio.playQuestComplete();
        this.schedulePersist();
        this.renderAll();
        this.showToast('AVATAR UPDATED', 'Profile picture updated and synced.');
      } catch {
        this.showToast('UPLOAD FAILED', 'Please choose a valid PNG, JPG, or WEBP image.', 'boss');
      }
      e.target.value = '';
    });

    document.getElementById('btn-clear-avatar').addEventListener('click', () => {
      this.state.customAvatar = null;
      systemAudio.playTick();
      this.schedulePersist();
      this.renderAll();
      this.showToast('AVATAR RESET', 'Switched back to Solo Leveling Rank Figure.');
    });

    // Leaderboard View & Floating Launcher Controls
    document.getElementById('lb-float-trigger').addEventListener('click', () => {
      closeMenu();
      this.switchView('leaderboard');
      this.fetchLeaderboard();
    });
    document.getElementById('btn-lb-refresh').addEventListener('click', () => {
      systemAudio.playTick();
      this.fetchLeaderboard({ showFeedback: true });
    });
    document.querySelectorAll('[data-lb-period]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.leaderboardPeriod = btn.dataset.lbPeriod;
        document.querySelectorAll('[data-lb-period]').forEach((b) => {
          b.classList.toggle('is-active', b === btn);
        });
        systemAudio.playTick();
        this.renderLeaderboard();
      });
    });
    document.getElementById('leaderboard-list').addEventListener('click', (e) => {
      const reactBtn = e.target.closest('[data-lb-react]');
      if (!reactBtn) return;
      const [targetSyncId, badgeId] = reactBtn.dataset.lbReact.split('::');
      this.toggleLeaderboardReaction(targetSyncId, badgeId);
    });

    // Modal Openers & Modal Subsets Builder
    document.getElementById('btn-add-daily').addEventListener('click', () => this.openQuestModal('daily'));
    document.getElementById('btn-add-boss').addEventListener('click', () => this.openQuestModal('boss'));
    document.getElementById('btn-qm-add-subset').addEventListener('click', () => {
      const input = document.getElementById('qm-subset-input');
      const targetIn = document.getElementById('qm-subset-target');
      const title = input.value.trim();
      if (!title) return;
      this.modalSubsets.push({
        id: uid('sub'),
        title,
        target: Math.max(1, Number(targetIn.value) || 1),
        progress: 0,
        done: false,
      });
      input.value = '';
      targetIn.value = '1';
      this.renderModalSubsets();
      systemAudio.playTick();
      input.focus();
    });
    document.getElementById('qm-subsets-list').addEventListener('click', (e) => {
      const delBtn = e.target.closest('[data-del-modal-sub]');
      if (!delBtn) return;
      this.modalSubsets.splice(Number(delBtn.dataset.delModalSub), 1);
      this.renderModalSubsets();
      systemAudio.playTick();
    });

    document.getElementById('qm-tier').addEventListener('change', (e) => {
      const kind = document.getElementById('qm-kind').value;
      const tiers = kind === 'boss' ? BOSS_TIERS : DAILY_TIERS;
      const selected = tiers[e.target.value];
      if (selected) {
        document.getElementById('qm-exp').value = selected.exp;
      }
    });

    document.getElementById('quest-modal-form').addEventListener('submit', (e) => this.handleQuestFormSubmit(e));

    // Hunter Name Modal
    document.getElementById('btn-edit-hunter').addEventListener('click', () => {
      document.getElementById('hm-name').value = this.state.hunterName;
      document.getElementById('hunter-modal').hidden = false;
      document.getElementById('hm-name').focus();
    });
    document.getElementById('hunter-modal-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const val = document.getElementById('hm-name').value.trim();
      if (val) {
        this.state.hunterName = val.toUpperCase();
        this.schedulePersist();
        this.renderAll();
        systemAudio.playTick();
      }
      document.getElementById('hunter-modal').hidden = true;
    });

    // Menu Actions -> Sync, Settings, Sound, Install
    document.getElementById('menu-sync-btn').addEventListener('click', () => {
      closeMenu();
      this.openSyncModal();
    });
    document.getElementById('btn-open-sync-from-settings').addEventListener('click', () => {
      document.getElementById('settings-modal').hidden = true;
      this.openSyncModal();
    });
    document.getElementById('sync-auth-form').addEventListener('submit', (e) => this.handleSyncLogin(e));
    document.getElementById('btn-sync-register').addEventListener('click', () => this.handleSyncRegister());
    document.getElementById('btn-sync-now').addEventListener('click', () =>
      this.refreshFromServerIfNewer({ showFeedback: true })
    );
    document.getElementById('btn-sync-logout').addEventListener('click', () => this.handleSyncLogout());

    document.getElementById('btn-install-app').addEventListener('click', async () => {
      closeMenu();
      if (!this.deferredInstallPrompt) return;
      this.deferredInstallPrompt.prompt();
      await this.deferredInstallPrompt.userChoice;
      this.deferredInstallPrompt = null;
      document.getElementById('btn-install-app').hidden = true;
    });

    document.getElementById('btn-open-settings').addEventListener('click', () => {
      closeMenu();
      document.getElementById('settings-modal').hidden = false;
    });
    const toggleSound = () => {
      this.state.soundEnabled = !this.state.soundEnabled;
      systemAudio.setEnabled(this.state.soundEnabled);
      if (this.state.soundEnabled) systemAudio.playTick();
      this.updateSoundButtonLabel();
      this.schedulePersist();
    };
    document.getElementById('btn-sound-toggle').addEventListener('click', toggleSound);
    document.getElementById('settings-sound-btn').addEventListener('click', toggleSound);

    document.getElementById('btn-export-json').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(this.state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `solo-leveling-save-${getLocalDateKey()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      this.showToast('SAVE EXPORTED', 'Hunter Save JSON downloaded.');
    });

    document.getElementById('input-import-json').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        this.state = this.normalizeState(parsed);
        this.reconcileCycles(new Date(), { silent: true });
        await this.persistNow();
        this.renderAll();
        document.getElementById('settings-modal').hidden = true;
        this.showToast('SAVE RESTORED', 'Hunter data loaded successfully.');
      } catch {
        this.showToast('IMPORT FAILED', 'Invalid JSON save file.', 'boss');
      }
      e.target.value = '';
    });

    document.getElementById('btn-simulate-day').addEventListener('click', () => {
      this.reconcileCycles(new Date(), { silent: false, forceNewDay: true });
      this.renderAll();
      document.getElementById('settings-modal').hidden = true;
    });

    document.getElementById('btn-reset-all').addEventListener('click', async () => {
      if (!window.confirm('Reset all EXP, Ranks, Stats, and Quests back to E-Rank Level 1?')) return;
      this.state = createStarterState(new Date());
      this.expandedIds.clear();
      await this.persistNow();
      this.renderAll();
      document.getElementById('settings-modal').hidden = true;
      this.showToast('SYSTEM RESET', 'Returned to E-Rank Level 1.', 'boss');
    });

    // Close Modal Handlers
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.getElementById(btn.dataset.closeModal).hidden = true;
      });
    });
    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.hidden = true;
      });
    });
    document.getElementById('btn-close-ascension').addEventListener('click', () => {
      document.getElementById('ascension-overlay').hidden = true;
      if (this.pendingShieldClear) {
        this.pendingShieldClear = false;
        this.showFireShieldClearModal();
      }
    });
    document.getElementById('btn-close-shield-clear').addEventListener('click', () => {
      document.getElementById('shield-clear-overlay').hidden = true;
    });
    document.getElementById('shield-clear-overlay').addEventListener('click', (e) => {
      if (e.target === e.currentTarget) e.currentTarget.hidden = true;
    });
    document.getElementById('btn-open-quest-history').addEventListener('click', () => {
      this.switchView('log');
    });
    document.querySelectorAll('[data-history-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.historyFilter = btn.dataset.historyFilter;
        document.querySelectorAll('[data-history-filter]').forEach((b) => {
          b.classList.toggle('is-active', b === btn);
        });
        systemAudio.playTick();
        this.renderShadowLog();
      });
    });

    // Attribute Allocation
    document.getElementById('stats-grid').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-alloc-stat]');
      if (btn) this.allocateStat(btn.dataset.allocStat);
    });

    // Daily Quests Click / Expand / List Item Toggle / Inline Subsets / Stamps / Edit
    const dailyList = document.getElementById('daily-quest-list');
    dailyList.addEventListener('click', (e) => {
      const toggleBtn = e.target.closest('[data-toggle-daily]');
      if (toggleBtn) return this.toggleDailyQuest(toggleBtn.dataset.toggleDaily);

      const itemBtn = e.target.closest('[data-toggle-daily-item]');
      if (itemBtn) {
        const [questId, itemId] = itemBtn.dataset.toggleDailyItem.split('::');
        return this.toggleDailyItem(questId, itemId);
      }

      const stepSubBtn = e.target.closest('[data-step-sub]');
      if (stepSubBtn) {
        const [, questId, itemId] = stepSubBtn.dataset.stepSub.split('::');
        return this.stepDailySubsetProgress(questId, itemId, Number(stepSubBtn.dataset.delta));
      }

      const delSubBtn = e.target.closest('[data-del-sub]');
      if (delSubBtn) {
        const [kind, questId, itemId] = delSubBtn.dataset.delSub.split('::');
        return this.deleteSubsetItem(kind, questId, itemId);
      }

      const pinBtn = e.target.closest('[data-pin-quest]');
      if (pinBtn) {
        const [kind, questId] = pinBtn.dataset.pinQuest.split('::');
        return this.toggleQuestPin(kind, questId);
      }

      const stampBtn = e.target.closest('[data-quest-stamp]');
      if (stampBtn) {
        const [kind, questId, badgeId] = stampBtn.dataset.questStamp.split('::');
        return this.setQuestStamp(kind, questId, badgeId);
      }

      const stepBtn = e.target.closest('[data-step-daily]');
      if (stepBtn) return this.stepDailyProgress(stepBtn.dataset.stepDaily, Number(stepBtn.dataset.delta));

      const expandBtn = e.target.closest('[data-expand-item]');
      if (expandBtn) {
        const id = expandBtn.dataset.expandItem;
        if (this.expandedIds.has(id)) this.expandedIds.delete(id);
        else this.expandedIds.add(id);
        systemAudio.playTick();
        return this.renderDailyQuests();
      }

      const editBtn = e.target.closest('[data-edit-daily]');
      if (editBtn) return this.openQuestModal('daily', editBtn.dataset.editDaily);

      const delBtn = e.target.closest('[data-delete-daily]');
      if (delBtn) return this.deleteDailyQuest(delBtn.dataset.deleteDaily);
    });
    dailyList.addEventListener('submit', (e) => {
      const form = e.target.closest('[data-inline-sub-form]');
      if (!form) return;
      e.preventDefault();
      const [kind, questId] = form.dataset.inlineSubForm.split('::');
      const inputs = form.querySelectorAll('input');
      this.addInlineSubset(kind, questId, inputs[0]?.value, inputs[1]?.value);
    });

    // Boss Quests Click / Expand / Milestones / Inline Subsets / Stamps / Edit
    const bossList = document.getElementById('boss-quest-list');
    bossList.addEventListener('click', (e) => {
      const expandBtn = e.target.closest('[data-expand-item]');
      if (expandBtn) {
        const id = expandBtn.dataset.expandItem;
        if (this.expandedIds.has(id)) this.expandedIds.delete(id);
        else this.expandedIds.add(id);
        systemAudio.playTick();
        return this.renderBossQuests();
      }

      const msBtn = e.target.closest('[data-toggle-milestone]');
      if (msBtn) {
        const [bossId, msId] = msBtn.dataset.toggleMilestone.split('::');
        return this.toggleBossMilestone(bossId, msId);
      }

      const delSubBtn = e.target.closest('[data-del-sub]');
      if (delSubBtn) {
        const [kind, questId, itemId] = delSubBtn.dataset.delSub.split('::');
        return this.deleteSubsetItem(kind, questId, itemId);
      }

      const pinBtn = e.target.closest('[data-pin-quest]');
      if (pinBtn) {
        const [kind, questId] = pinBtn.dataset.pinQuest.split('::');
        return this.toggleQuestPin(kind, questId);
      }

      const stampBtn = e.target.closest('[data-quest-stamp]');
      if (stampBtn) {
        const [kind, questId, badgeId] = stampBtn.dataset.questStamp.split('::');
        return this.setQuestStamp(kind, questId, badgeId);
      }

      const slayBtn = e.target.closest('[data-slay-boss]');
      if (slayBtn) return this.slayOrResetBoss(slayBtn.dataset.slayBoss);

      const editBtn = e.target.closest('[data-edit-boss]');
      if (editBtn) return this.openQuestModal('boss', editBtn.dataset.editBoss);

      const delBtn = e.target.closest('[data-delete-boss]');
      if (delBtn) return this.deleteBossQuest(delBtn.dataset.deleteBoss);
    });
    bossList.addEventListener('submit', (e) => {
      const form = e.target.closest('[data-inline-sub-form]');
      if (!form) return;
      e.preventDefault();
      const [kind, questId] = form.dataset.inlineSubForm.split('::');
      const inputs = form.querySelectorAll('input');
      this.addInlineSubset(kind, questId, inputs[0]?.value, inputs[1]?.value);
    });
  }

  startClockLoop() {
    const updateTimers = () => {
      const now = new Date();
      if (getLocalDateKey(now) !== this.state.lastDailyDate || getIsoWeekKey(now) !== this.state.lastWeekKey) {
        if (this.reconcileCycles(now)) {
          this.renderAll();
        }
      }

      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
      const diffSec = Math.max(0, Math.floor((midnight - now) / 1000));
      const hh = String(Math.floor(diffSec / 3600)).padStart(2, '0');
      const mm = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
      const ss = String(diffSec % 60).padStart(2, '0');
      const dailyEl = document.getElementById('daily-countdown');
      if (dailyEl) dailyEl.textContent = `${hh}:${mm}:${ss}`;

      const day = now.getDay();
      const daysUntilMon = day === 0 ? 1 : 8 - day;
      const nextMonday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysUntilMon, 0, 0, 0);
      const weekSec = Math.max(0, Math.floor((nextMonday - now) / 1000));
      const wd = Math.floor(weekSec / 86400);
      const wh = String(Math.floor((weekSec % 86400) / 3600)).padStart(2, '0');
      const wm = String(Math.floor((weekSec % 3600) / 60)).padStart(2, '0');
      const weeklyEl = document.getElementById('weekly-countdown');
      if (weeklyEl) weeklyEl.textContent = `${wd}D ${wh}H ${wm}M`;
    };

    updateTimers();
    setInterval(updateTimers, 1000);
  }

  // =========================================================================
  // AMBIENT MANA + FIRE EMBER PARTICLE CANVAS
  // =========================================================================

  initParticles() {
    const canvas = document.getElementById('mana-particles');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const particles = Array.from({ length: 48 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.9 + Math.random() * 2.3,
      vx: (Math.random() - 0.5) * 0.00025,
      vy: -0.00022 - Math.random() * 0.00045,
      alpha: 0.2 + Math.random() * 0.55,
    }));

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const frame = () => {
      const rank = getRankForExp(this.state.exp);
      const blazing = Date.now() < this.emberSurgeUntil;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (const p of particles) {
        p.x += p.vx * (blazing ? 2.6 : 1);
        p.y += p.vy * (blazing ? 3.6 : 1);
        if (p.y < -0.02) {
          p.y = 1.02;
          p.x = Math.random();
        }
        if (p.x < 0) p.x = 1;
        if (p.x > 1) p.x = 0;

        ctx.beginPath();
        ctx.arc(p.x * canvas.width, p.y * canvas.height, p.r * (blazing ? 1.45 : 1), 0, Math.PI * 2);
        ctx.fillStyle = blazing ? '#fb923c' : rank.secondary;
        ctx.globalAlpha = blazing ? Math.min(0.95, p.alpha * 1.4) : p.alpha * 0.55;
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      requestAnimationFrame(frame);
    };
    frame();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.soloSystem = new SoloLevelingApp();
});
