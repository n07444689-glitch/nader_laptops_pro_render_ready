# NADER LAPTOPS PRO — Render Edition

Full-stack laptop store:
- Express 5 backend
- PostgreSQL in production
- JSON fallback for local demo when DATABASE_URL is not configured
- Admin authentication with JWT + bcrypt
- Product/inventory/order management
- Realtime product/inventory updates through WebSocket
- PostgreSQL LISTEN/NOTIFY for cross-instance update fanout
- Live visitors count using anonymous visitor sessions + heartbeats
- Dashboard analytics
- WhatsApp ordering
- Responsive premium UI

## Local Windows — easiest demo

1. Install Node.js 20+.
2. Open this folder in VS Code.
3. Run:
   `npm install`
4. Run:
   `npm start`
5. Open:
   `http://localhost:10000`

If DATABASE_URL is absent, the app automatically uses a local `local-data.json` file. This is only a local fallback. On Render, PostgreSQL is used automatically.

## Render production

Push this folder to GitHub, then in Render choose New > Blueprint and select the repo.
The included `render.yaml` creates the web service and PostgreSQL database.

Set the secret:
- `ADMIN_PASSWORD` = your private admin password

Render supplies `DATABASE_URL` automatically.

Build:
`npm ci`

Start:
`npm start`

The app listens on `0.0.0.0:$PORT`.

## Admin

Open `/admin`.
Use the ADMIN_PASSWORD environment variable.

## Important production note

The included PostgreSQL database is the source of truth. Product edits are persisted there.
WebSocket clients receive updates immediately. PostgreSQL LISTEN/NOTIFY fans update events to every running app instance.

Live visitor count is based on anonymous visitor IDs and a short heartbeat window; no visitor name or email is required.
