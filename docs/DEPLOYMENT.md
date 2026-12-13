# Self-Hosting & Deployment Guide

**BeatNest** (*Your Music. Your Space.*) is built as a **self-hosted music streaming server** that runs as a single Node.js application on:
1. **Your PC or Laptop** (`localhost` or home Wi-Fi)
2. **A Homelab or Raspberry Pi (3/4/5)** (24/7 home server on your residential IP)
3. **A VPS** (Ubuntu/Debian server behind Caddy/Nginx with HTTPS)

Because `backend` automatically serves the built `frontend/dist` files in production (`npm run start:prod`), you only need **one running process** on one port (`3001`).

---

## 1. PC / Laptop (Windows / macOS / Linux)

### Prerequisites
* **Node.js 22.5+ or 24+** and `npm`

### Development Mode (Hot Reload)
```bash
npm install
npm start
```
Open **`http://localhost:3000`** in any browser.

### Single-Port Mode (Share on Home Wi-Fi)
```bash
npm install
npm run build
npm run start:prod
```
Open **`http://localhost:3001`** on your PC, or **`http://<your-pc-lan-ip>:3001`** from your phone on the same Wi-Fi.

---

## 2. Homelab / Raspberry Pi (Pi 3, 4, 5 or Mini PC)

Running on a Raspberry Pi or homelab keeps all YouTube requests on your **home residential IP**, avoiding datacenter IP blocks.

### OS & Runtime Setup
* On a **1 GB Raspberry Pi 3**, use **Raspberry Pi OS Lite (64-bit)** (headless, no desktop GUI) and connect via **Ethernet** if possible.
* Install **Node.js 24** and **`pm2`**:
  ```bash
  curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
  sudo apt-get install -y nodejs
  sudo npm install -g pm2
  ```
* *(Raspberry Pi 3 tip)* Add a 1 GB swap file if running `npm run build` directly on the Pi, or build `dist/` on your main PC first:
  ```bash
  sudo dphys-swapfile swapoff
  sudo sed -i 's/CONF_SWAPSIZE=.*/CONF_SWAPSIZE=1024/' /etc/dphys-swapfile
  sudo dphys-swapfile setup
  sudo dphys-swapfile swapon
  ```

### Install & Run 24/7 with `pm2`
```bash
git clone https://github.com/Bappi2007/Metrolist-web.git
cd Metrolist-web
npm install
npm run build

# Start BeatNest on port 3001 and auto-start on reboot
pm2 start npm --name "beatnest" -- run start:prod
pm2 save
pm2 startup
```
Open **`http://<pi-local-ip>:3001`** from any browser on your network (or install it as a PWA on your phone).

### Optional: Remote Access Outside Home (Cloudflare Tunnel)
Expose your homelab/Pi over HTTPS without opening any router ports:
```bash
curl -L https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-arm64.deb -o cloudflared.deb
sudo dpkg -i cloudflared.deb

# Quick test URL
cloudflared tunnel --url http://localhost:3001
```
*(Set `APP_AUTH_TOKEN=<strong-password>` in `.env` before exposing your server publicly, and enter that token once in **Settings -> App Access Token**.)*

---

## 3. VPS (Ubuntu / Debian)

### Run the App with `pm2`
```bash
git clone https://github.com/Bappi2007/Metrolist-web.git
cd Metrolist-web
npm install
npm run build

# Set a password if exposing on a public domain
echo "PORT=3001" > .env
echo "APP_AUTH_TOKEN=your-strong-password" >> .env

pm2 start npm --name "beatnest" -- run start:prod
pm2 save
pm2 startup
```

### Add Automatic HTTPS with Caddy
```caddyfile
music.yourdomain.com {
    reverse_proxy localhost:3001
}
```
Reload Caddy (`sudo systemctl reload caddy`) and open **`https://music.yourdomain.com`**.

> **VPS IP Note:** YouTube sometimes rate-limits or challenges datacenter VPS IPs. If streams fail on a VPS, connect a YouTube Music cookie in **Settings -> YouTube Music Account** or run the server from your homelab/Raspberry Pi instead.
