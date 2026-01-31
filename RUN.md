# Running frontend and backend together

1. **Start the backend** (from project root):
   ```bash
   pip install -r requirements.txt
   uvicorn app.main:app --reload
   ```
   Backend runs at **http://localhost:8000**.  
   For other devices on your network, use: `uvicorn app.main:app --reload --host 0.0.0.0 --port 8000`.

2. **Start the frontend** (in a second terminal):
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Frontend runs at **http://localhost:5173**. It also listens on your LAN IP so phones/other PCs can open `http://YOUR_IP:5173`.

3. **Open** http://localhost:5173 in your browser (or from another device use `http://YOUR_IP:5173`).

In development, the frontend uses a proxy: requests to `/api/*` are forwarded to the backend at http://localhost:8000. For **other networks, URLs, and HTTPS**, see [NETWORK_AND_HTTPS.md](NETWORK_AND_HTTPS.md).
