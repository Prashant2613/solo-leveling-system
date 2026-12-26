# THE SYSTEM — Solo Leveling Self-Improvement App

A dark-fantasy holographic **Solo Leveling System** self-improvement web & PWA app inspired by *Solo Leveling* (anime/manhwa) and *Solo Leveling: Arise*. Complete repeating daily quests and weekly boss raids to earn EXP, level up attributes, and ascend across all 10 Hunter Ranks.

- **Live App:** [https://solo-leveling-app-production-db2a550d.up.railway.app](https://solo-leveling-app-production-db2a550d.up.railway.app)
- **Repository:** [https://github.com/Prashant2613/solo-leveling-system](https://github.com/Prashant2613/solo-leveling-system)

---

## Key Features

- **10-Tier Hunter Rank Progression:**
  1. `E-Rank` — Normal, Human (`0 EXP`)
  2. `D-Rank` — Elite (`300 EXP`)
  3. `C-Rank` — Elite + (`900 EXP`)
  4. `B-Rank` — Knight (`2,000 EXP`)
  5. `A-Rank` — Elite Knight (`4,000 EXP`)
  6. `S-Rank` — Commander & General (`7,500 EXP`)
  7. `Marshal` — National Level (`13,000 EXP`)
  8. `Grand Marshal` — Grand Marshal (`22,000 EXP`)
  9. `Monarchs & Rulers` — Monarchs & Rulers (`36,000 EXP`)
  10. `The Absolute Being` — The Absolute Being (`60,000 EXP`)
- **Repeating Daily Quests & Boss Raids:**
  - Clean blank slate for new hunters (`0` pre-made tasks).
  - Blue **Daily Quest** panel with automatic daily reset countdown (`+75 Bonus EXP` when all dailies are cleared) and optional rep counters.
  - **Boss** panel below Daily Quests with HP bars, milestone phases, Weekly Repeat or One-Time modes, and click-to-expand details/editing.
- **Hunter Profile, Anime Power Figures & Avatar Upload:**
  - Top-left compact Profile bar showing current Rank and live Rank progress bar.
  - Dedicated **Profile** screen featuring evolving solid cel-shaded Solo Leveling portraits for all 10 ranks, custom profile photo upload (`160x160` compressed), Power Rating, HP/MP bars, and allocatable attributes (`STR`, `AGI`, `VIT`, `INT`, `PER`).
  - **Fire-Glaze** visual surge and Web Audio System sound effects on Rank Ascension.
- **Weekly, Monthly & All-Time Leaderboard:**
  - Dedicated **Leaderboard** tab accessible from the `☰` menu or bottom-left launcher showing ranked hunters, avatars, ranks, levels, and EXP.
- **Cross-Device Cloud Sync & PWA:**
  - Built-in Python 3.13 + SQLite backend (`server.py`) with salted PBKDF2-HMAC-SHA256 passcodes, SHA-256 hashed session tokens, login brute-force rate limiting, and strict account isolation.
  - Installable as a standalone app on Android, iPhone, and Windows via PWA (`manifest.webmanifest` + `sw.js`).

---

## Project Structure

- `server.py` — Pure Python 3 stdlib HTTP server, SQLite persistence, Cloud Sync API, and Leaderboard API
- `web/index.html`, `web/styles.css`, `web/app.js` — Holographic System HUD, Profile, Quests, Leaderboard, and PWA sync engine
- `web/ranks.js`, `web/figures.js`, `web/sound.js` — Rank curve, SVG crests, evolving anime rank portraits, and Web Audio synthesizer
- `web/manifest.webmanifest`, `web/sw.js`, `web/assets/` — PWA icons, service worker, and 10 rank portraits
- `tests/test_server.py` — Automated backend, security, leaderboard, and DOM integrity tests
- `Dockerfile`, `render.yaml`, `Procfile`, `DEPLOY.md` — Cloud deployment configuration and guide
- `launch.bat` — One-click Windows local launcher

---

## Running Locally

Requires **Python 3.10+** (zero third-party `pip` packages needed):

```powershell
python server.py
```
Or double-click `launch.bat` on Windows to start at `http://127.0.0.1:8765`.

### Run Automated Tests
```powershell
python -m unittest discover -s tests -v
```

---

## Contributors

- **Prashant Singh** ([@Prashant2613](https://github.com/Prashant2613)) — Creator, Product Vision, Rank & UI Design Direction
- **Antigravity** (Google DeepMind AI Assistant) — Co-Builder, Full-Stack Implementation, Cloud Sync Security & Deployment
