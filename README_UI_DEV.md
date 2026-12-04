# Smart Room: web UI developer kit

## What you build
A web UI (any framework) for a smart room: live dashboard, device controls, history charts,
security events, approvals queue and audit log. Claude Desktop is the AI agent: there is no chat screen.

## Start in 2 minutes (no hardware needed)
```
pip install -r requirements.txt
API_KEY=dev-ui-key APPROVAL_PIN=1234 python mcp_server.py --api-only --simulate
```
- API: `http://127.0.0.1:8000/api/v1`  (contract: `openapi.yaml`)
- Header on every call: `X-API-Key: dev-ui-key` (the live stream also accepts `?api_key=`)
- Operator PIN for sensitive actions and approvals: `1234` (dev value)
- CORS is open for `http://localhost:5173` and `http://localhost:3000`
  (change with `API_CORS_ORIGINS=http://localhost:4200`)
- Fake devices update every 3 s. History is pre-filled with 2 hours of data.
- Trigger things: `POST /api/v1/_sim/approval` (a pending approval from "Claude"),
  `POST /api/v1/_sim/shock` (a security event). Simulation mode only.
- Windows PowerShell: `$env:API_KEY="dev-ui-key"; $env:APPROVAL_PIN="1234"; python mcp_server.py --api-only --simulate`

## Rules
1. Talk only to this API. Never MQTT, never the database.
2. Load `GET /devices` once, then keep it current with `GET /stream` (Server-Sent Events). Do not poll.
3. Build controls from device metadata (`kind`, `value_type`, `allowed_values`, `channels`, `risk`).
   `risk: sensitive` devices need a PIN modal.
4. Show `stale`, `out_of_range` and `node_status` clearly. A stale value must not look live.
5. Never store the PIN or the API key in code. Escape every string from the API.
6. The old minimal approval page (`http://127.0.0.1:8799` by default; configurable with `APPROVAL_PORT`) keeps working in parallel while you build yours.

## Quick check
```
curl http://127.0.0.1:8000/api/v1/health
curl -H "X-API-Key: dev-ui-key" http://127.0.0.1:8000/api/v1/devices
curl -N "http://127.0.0.1:8000/api/v1/stream?api_key=dev-ui-key"
curl -X POST -H "X-API-Key: dev-ui-key" -H "Content-Type: application/json" \
     -d '{"value":"ON"}' http://127.0.0.1:8000/api/v1/devices/salon_fan/command
```
