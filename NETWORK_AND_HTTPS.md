# Making the app work on other networks, devices, and with HTTPS

This guide explains how to:
- Run the app so phones, tablets, and other computers on your network (or the internet) can open it
- Add your URLs and keep security (CORS, validation)
- Use HTTPS

---

## 1. Run so other devices can reach the app

### Backend (API)

Run the backend so it listens on all network interfaces (not only localhost):

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

- Other devices can then call the API at `http://YOUR_IP:8000` (e.g. `http://192.168.1.10:8000`).
- Find your IP: Windows `ipconfig`, Mac/Linux `ip addr` or `ifconfig`.

### Frontend (Vite dev server)

The frontend is already configured with `host: true`, so `npm run dev` is reachable on your LAN.

- From another device on the same Wi‑Fi, open: `http://YOUR_IP:5173` (e.g. `http://192.168.1.10:5173`).
- The dev server will show both `localhost` and the network URL when it starts.

---

## 2. Add your URLs and security (CORS)

The backend only accepts requests from **allowed origins**. You must list every URL where the frontend runs.

### In the project root `.env`:

```env
# Comma-separated list. Add your LAN IP, domain, and HTTPS URLs.
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,http://192.168.1.10:5173,https://myapp.example.com
```

- Use **http** or **https** depending on how the page is opened.
- No spaces after commas.
- For phones/other PCs on the same Wi‑Fi, add `http://YOUR_IP:5173` (replace with your PC’s IP).

### Security and validation

- **Backend:** Security headers (X-Content-Type-Options, X-Frame-Options, etc.) are applied automatically. Registration email is validated (format). Keep `SECRET_KEY` in `.env` strong and secret.
- **Frontend:** In production, set `VITE_API_URL` in `frontend/.env` to your backend URL (e.g. `https://grading_system.am/api` or your API host). Build with `npm run build` and serve the `dist` folder over HTTPS.

---

## 3. HTTPS

### Option A: Development (quick HTTPS for testing)

Use a tunnel that gives you a public HTTPS URL and forwards to your machine:

1. Install [ngrok](https://ngrok.com/) or [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-apps/).
2. Run your backend and frontend as above.
3. Example with ngrok (two tunnels):
   - `ngrok http 8000`  → backend HTTPS URL
   - `ngrok http 5173`  → frontend HTTPS URL
4. Add the **exact** frontend HTTPS URL to `CORS_ORIGINS` in `.env` (e.g. `https://abc123.ngrok.io`).
5. Set `VITE_API_URL` in `frontend/.env` to the backend HTTPS URL, then restart the frontend dev server. Users open the frontend HTTPS URL in the browser.

### Option B: Production (real domain and certificate)

1. Deploy the backend (e.g. on a VPS or cloud) and the frontend (e.g. static hosting or same server).
2. Put a **reverse proxy** (e.g. Nginx or Caddy) in front and get an HTTPS certificate (e.g. Let’s Encrypt).
3. Set `CORS_ORIGINS` to your real frontend URL(s), e.g. `https://myapp.example.com`.
4. Build the frontend with `VITE_API_URL=https://api.myapp.example.com` (or your backend URL), then serve the built files over HTTPS.

---

## 4. Checklist

| Step | Action |
|------|--------|
| Backend on network | Run: `uvicorn app.main:app --reload --host 0.0.0.0 --port 8000` |
| Frontend on network | Run: `npm run dev` (already uses `host: true`) |
| Other devices same Wi‑Fi | Open `http://YOUR_IP:5173`; add `http://YOUR_IP:5173` to `CORS_ORIGINS` |
| HTTPS (dev) | Use ngrok/Cloudflare tunnel; add HTTPS URL to `CORS_ORIGINS` and `VITE_API_URL` |
| HTTPS (production) | Use Nginx/Caddy + Let’s Encrypt; set `CORS_ORIGINS` and `VITE_API_URL` to https://grading_system.am |
| Security | Keep `SECRET_KEY` secret; use strong passwords; CORS only lists your real frontend URLs |
