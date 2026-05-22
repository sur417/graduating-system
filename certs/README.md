# Self-signed HTTPS certificates (dev only)

Generate once, then run backend with HTTPS.

## 1. Generate certificate (one time)

**Option A – PowerShell (Windows)**  
From project root:

```powershell
.\certs\gen_self_signed.ps1
```

**Option B – OpenSSL (any OS)**  
If you have OpenSSL in PATH:

```bash
cd certs
openssl req -x509 -newkey rsa:4096 -keyout key.pem -out cert.pem -days 365 -nodes -subj "/CN=localhost"
```

Files created: `cert.pem`, `key.pem` (do not commit; they are in .gitignore).

## 2. Run backend with HTTPS

From project root:

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000 --ssl-keyfile certs/key.pem --ssl-certfile certs/cert.pem
```

Backend will be at **https://localhost:8000**. Browser will warn about self-signed cert; accept for localhost.

## 3. Frontend (Vite)

In `frontend/vite.config.ts` the proxy is set to `http://localhost:8000` by default. If you run the backend with HTTPS (step 2), change the proxy target to:

- `target: "https://localhost:8000"`
- `secure: false`

so the dev server accepts the self-signed certificate when proxying `/api` to the backend.
