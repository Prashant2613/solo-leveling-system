# Deploying THE SYSTEM (Live Cloud App + Phone & PC Sync)

Your app is ready to run **both locally** and **online in the cloud** with one shared SQLite database, secure Hunter Sync ID + Passcode login, and installable PWA app support for Android, iPhone, and Windows.

---

## Step 1: Push Project to GitHub
Open PowerShell in `d:\app\solo leveling` and run:
```powershell
git init
git add .
git commit -m "Initial Solo Leveling System cloud-ready release"
```
Create a private or public GitHub repository and push:
```powershell
git branch -M main
git remote add origin https://github.com/Prashant2613/solo-leveling.git
git push -u origin main
```

---

## Step 2: Deploy Live (Pick Any Host)

### Option A — Railway (Fastest with Persistent Volume)
1. Go to [railway.app](https://railway.app) and click **New Project -> Deploy from GitHub repo**.
2. Select your repo (Railway auto-detects `Dockerfile`).
3. Add a **Volume** mounted at `/var/data` so your SQLite saves persist across redeploys.
4. Add environment variables:
   - `SOLO_CLOUD_MODE=1`
   - `SOLO_DATA_DIR=/var/data`
5. Click **Generate Domain** under Settings -> Networking to get your HTTPS URL (for example `https://solo-leveling-system.up.railway.app`).

### Option B — Render (Blueprint Included)
1. Go to [render.com](https://render.com) -> **New -> Blueprint** (or **Web Service**).
2. Connect your GitHub repo (`render.yaml` is already configured with `Dockerfile`, health check `/api/health`, `SOLO_CLOUD_MODE=1`, and a 1 GB persistent disk at `/var/data`).
   - *Note:* Render persistent disks require a paid Starter web service plan (`plan: starter`). For a free tier test without a disk, deploy as a Python Web Service (`python server.py --no-browser`), though free-tier ephemeral disks reset on sleep/redeploy.

### Option C — Fly.io (Free/Low-Cost Docker + Persistent Volume)
```powershell
fly launch --no-deploy
fly volumes create solo_data --size 1
# In fly.toml mount source="solo_data" destination="/var/data" and set SOLO_CLOUD_MODE="1", SOLO_DATA_DIR="/var/data"
fly deploy
```

---

## Step 3: Link Your PC & Phone (Cross-Device Sync)
1. Open your live HTTPS URL on your **PC** (or start locally first if moving local data).
2. Click the **`SYNC SIGN-IN`** pill in the top-right bar (or **CONFIG -> CLOUD SYNC**).
3. Enter a **Hunter Sync ID** (e.g. `jinwoo`) and **Passcode** (4+ chars) -> click **CREATE & UPLOAD SAVE**.
4. Open the **same HTTPS URL** on your **Phone**, tap **`SYNC SIGN-IN`**, enter the exact same **Hunter Sync ID + Passcode**, and tap **SIGN IN & LOAD**.
   - Every completed daily quest, boss hit, rank ascension, and attribute point now syncs automatically between your Phone and PC!

---

## Step 4: Install as an App on Phone & PC
Because the app includes a PWA manifest and service worker:
- **Android (Chrome):** Open your HTTPS URL -> tap **INSTALL APP** in the top bar (or Chrome menu `⋮` -> **Install app**).
- **iPhone (Safari):** Open your HTTPS URL -> tap the **Share** button -> **Add to Home Screen**.
- **Windows (Chrome / Edge):** Open your HTTPS URL -> click **INSTALL APP** in the top bar (or the install icon in the address bar).
