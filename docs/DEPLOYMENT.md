# Deployment & Hosting Guide

This guide covers all three ways to run **Metro Web**:
1. **On your Laptop** (`npm start` -> `http://localhost:3000`)
2. **On a Raspberry Pi 3** (24/7 home server on your residential IP)
3. **Vercel Frontend + Raspberry Pi 3 Backend** (remote HTTPS access via Cloudflare Tunnel)

---

## 1. Running on Your Laptop (Windows / macOS / Linux)

### Prerequisites
* **Node.js 20+** and `npm`
* *(Only if using Option A1 Ktor + InnerTubeX)* **Java 17+**

### Steps
```bash
# 1. Install dependencies
npm install

# 2. Copy environment config
cp .env.example .env

# 3. Start both backend (port 3001) and frontend (port 3000)
npm start
```
Open **`http://localhost:3000`** in any browser.

---

## 2. Running on a Raspberry Pi 3 (Home Server)

### Recommended Pi OS Setup
* Flash **Raspberry Pi OS Lite (64-bit)** (no desktop GUI, saving ~350 MB of RAM on the 1 GB Pi 3).
* Connect via **Ethernet** instead of 2.4 GHz Wi-Fi if possible for stable streaming.
* Add a **1 GB swap file** as a safety net for package installs:
  ```bash
  sudo dphys-swapfile swapoff
  sudo sed -i 's/CONF_SWAPSIZE=.*/CONF_SWAPSIZE=1024/' /etc/dphys-swapfile
  sudo dphys-swapfile setup
  sudo dphys-swapfile swapon
  ```

### Install Runtime on the Pi 3
* **For Node.js Backend (Option A2 — recommended for Pi 3):**
  ```bash
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt-get install -y nodejs
  sudo npm install -g pm2
  ```
* **For Ktor + InnerTubeX Backend (Option A1):**
  ```bash
  sudo apt-get update && sudo apt-get install -y openjdk-21-jre-headless
  ```
  *(Compile the fat JAR on your laptop and `scp` it to the Pi; do not run Gradle on a 1 GB Pi 3.)*

### Run 24/7 with `pm2`
```bash
cd ~/metro-web/backend
npm install --omit=dev

# Start and auto-restart on crash/reboot
pm2 start npm --name "metro-backend" -- start
pm2 save
pm2 startup
```

*(If using the Ktor JAR instead: `pm2 start "java -Xmx256m -jar backend.jar" --name "metro-backend"`)*

### Local Network Access (No Vercel Needed)
If you build the frontend on your laptop (`cd frontend && npm run build`) and copy `frontend/dist` to the Pi 3, the backend can serve the static files directly. Any phone or laptop on your Wi-Fi can then open **`http://<pi-local-ip>:3001`**.

---

## 3. Vercel Frontend + Raspberry Pi 3 Backend (Access Anywhere)

This setup gives you a fast public HTTPS web app on Vercel while keeping all YouTube traffic on your Pi 3's residential IP.

### Step A: Expose the Pi 3 Backend Safely with Cloudflare Tunnel
You do **not** need to open any ports on your home router.

1. Install `cloudflared` on your Raspberry Pi 3:
   ```bash
   curl -L https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-arm64.deb -o cloudflared.deb
   sudo dpkg -i cloudflared.deb
   ```
2. **Quick test tunnel** (temporary URL):
   ```bash
   cloudflared tunnel --url http://localhost:3001
   ```
3. **Permanent tunnel** (with your own domain in Cloudflare):
   ```bash
   cloudflared tunnel login
   cloudflared tunnel create metro-web
   cloudflared tunnel route dns metro-web music-api.yourdomain.com
   cloudflared tunnel run --url http://localhost:3001 metro-web
   ```
   *(Install it as a system service with `sudo cloudflared service install` so it starts on boot.)*

### Step B: Protect Your Backend
Before exposing your Pi 3 to the internet:
* Set `APP_AUTH_TOKEN=<strong-random-password>` in your Pi's `.env`.
* Set `CORS_ORIGIN=https://your-app.vercel.app` so only your Vercel frontend can call your Pi's API.

### Step C: Deploy `frontend/` to Vercel
1. Push your repo to GitHub (or deploy via `vercel` CLI).
2. In Vercel Project Settings:
   * **Root Directory:** `frontend`
   * **Build Command:** `npm run build`
   * **Output Directory:** `dist`
   * **Environment Variable:** `VITE_API_URL=https://music-api.yourdomain.com`
3. Deploy and open your `https://your-app.vercel.app` URL from any browser, anywhere.

