# Running frontend and backend together

1. **Start the backend** (from project root):
   ```bash
   pip install -r requirements.txt
   npm run backend
   ```
   Or: `uvicorn app.main:app --reload --port 8000` (with venv activated if you use one).  
   Backend runs at **http://localhost:8000**.  
   For other devices on your network, use: `uvicorn app.main:app --reload --host 0.0.0.0 --port 8000`.

   **Backend with self-signed HTTPS:** generate certs once (see `certs/README.md`), then:
   ```bash
   uvicorn app.main:app --reload --host 0.0.0.0 --port 8000 --ssl-keyfile certs/key.pem --ssl-certfile certs/cert.pem
   ```
   Then in `frontend/vite.config.ts` set proxy target to `https://localhost:8000` and `secure: false`.

2. **Start the frontend** (in a second terminal):
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Frontend runs at **http://localhost:5173**. It also listens on your LAN IP so phones/other PCs can open `http://YOUR_IP:5173`.

3. **Open** http://localhost:5173 in your browser (or from another device use `http://YOUR_IP:5173`).

In development, the frontend uses a proxy: requests to `/api/*` are forwarded to the backend at http://localhost:8000. For **other networks, URLs, and HTTPS**, see [docs/NETWORK_AND_HTTPS.md](docs/NETWORK_AND_HTTPS.md).
