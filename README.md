# NEXUS IoT — Smart Room Gateway

A local smart-room monitoring and control system. An ESP8266 publishes sensor
readings and receives actuator commands over MQTT. A Python gateway owns the
device registry, current-state cache, command policy, approvals, HTTP API, MCP
tools, and SQLite history. A React dashboard and Claude Desktop are two separate
clients of that gateway.

> **Scope:** this is a local development / prototype architecture, not a
> production-ready Internet-facing IoT platform. The API and approval page bind
> to loopback, the default API key and PIN are development values, and the MQTT
> connection in the firmware is not configured for TLS.

## Contents

- [Architecture](#architecture)
- [How data moves](#how-data-moves)
- [Components and source map](#components-and-source-map)
- [Device registry](#device-registry)
- [Run locally](#run-locally)
- [MCP and Claude Desktop](#mcp-and-claude-desktop)
- [HTTP API](#http-api)
- [State, history, and audit storage](#state-history-and-audit-storage)
- [Security model and limitations](#security-model-and-limitations)
- [Development and verification](#development-and-verification)

## Architecture

```mermaid
flowchart LR
    Sensors["Sensors and actuators<br/>ESP8266 firmware"]
    Broker["MQTT broker<br/>Mosquitto"]
    Gateway["Python gateway<br/>mcp_server.py"]
    Registry["registry.yaml<br/>devices + policy"]
    DB[("SQLite<br/>audit, readings, events")]
    MCP["MCP client<br/>Claude Desktop"]
    UI["React / TypeScript UI<br/>Vite"]
    API["HTTP REST + SSE<br/>127.0.0.1:8000"]
    Approval["Legacy approval page<br/>127.0.0.1:8799"]

    Sensors <-->|"state + commands"| Broker
    Broker <-->|"MQTT topics"| Gateway
    Registry --> Gateway
    Gateway <--> DB
    Gateway <-->|"stdio MCP tools"| MCP
    Gateway --- API
    API <-->|"JSON / SSE"| UI
    Gateway --- Approval
```

### The gateway is the system boundary

`mcp_server.py` is one Python process with shared state and policy. It loads
[`registry.yaml`](./registry.yaml), connects to MQTT (unless simulation is
enabled), creates the SQLite tables, and starts the HTTP API and approval page.
In its normal mode it also runs the MCP server over standard input/output.

This means the clients do not connect directly to devices or the database:

- **Claude Desktop** calls the gateway's MCP tools over stdio.
- **The web dashboard** calls the gateway's REST API.
- **The gateway** is the only project component that consumes and publishes the
  configured MQTT topics or reads/writes the SQLite data.
- **The device registry** is the allowlist and metadata source for device
  identifiers, topics, value types, allowed values, ranges, and risk levels.

The browser UI should use the API contract, not MQTT or SQLite. API definitions
and examples are in [`openapi.yaml`](./openapi.yaml).

## How data moves

### 1. Telemetry: device to UI and MCP

1. The ESP8266 connects to Wi-Fi and the configured MQTT broker. It publishes
   `online` to the room status topic and configures MQTT's last-will status as
   `offline`.
2. The firmware publishes state messages under `home/salon/...`. Periodic
   readings (temperature, humidity, light, and tilt when the IMU is available)
   are sent about every five seconds. Presence and several actuator states are
   sent on change. Shock and security events have their own event topic.
3. The gateway subscribes to `home/<room>/#`. It maps known state and event
   topics using the registry, parses JSON, checks expected value types, and
   drops malformed or unrecognized payloads.
4. Valid state messages update the gateway's in-memory cache. Numeric sensor
   values outside configured `min`/`max` bounds are flagged as
   `out_of_range`; they are not added to sensor history.
5. In-range sensor readings are written to SQLite. Boolean sensor values are
   stored as `1` / `0` for history. Security events are written to the events
   table. Current state and node status remain in memory, not in SQLite.
6. Clients read the current snapshot through `GET /api/v1/devices` or MCP
   `list_devices` / `get_sensor`. The API can also push state, security, node,
   approval, and heartbeat events over `GET /api/v1/stream`.

Numeric sensors without a reading for 30 seconds are marked `stale` by default.
Presence, shock, and actuator values are change-driven, so their silence does
not by itself mean stale; use the node status and the reading timestamp too.

### 2. Commands: UI or Claude to device

```mermaid
sequenceDiagram
    participant Client as Web UI or Claude
    participant Gateway as Python gateway
    participant Policy as Registry / policy
    participant MQTT as MQTT broker
    participant Device as ESP8266

    Client->>Gateway: command(device, value)
    Gateway->>Policy: allowlist, type/range, risk, rate limits
    alt valid low-risk command
        Gateway->>MQTT: publish to registered command topic
        MQTT->>Device: command
        Device->>MQTT: publish updated state
        MQTT->>Gateway: state echo updates cache
        Gateway-->>Client: executed or sent_unconfirmed
    else Claude requests sensitive action
        Gateway-->>Client: pending_confirmation + action_id
        Note over Client,Gateway: Human approval with PIN is required
    else UI requests sensitive action
        Gateway->>Policy: validate operator PIN
        Gateway->>MQTT: publish only after PIN succeeds
    end
```

Every actuator command goes through the gateway's `run_command` path. It checks
that the target is a registered actuator, validates the requested value against
the registry, and applies configured rate limits. The gateway publishes to
that device's command topic and waits up to 1.5 seconds for a fresh state
message:

- `executed`: a new state message arrived in time.
- `sent_unconfirmed`: the command was published, but no state echo arrived in
  time. This does **not** prove the device performed the action.
- `error`: for example, the MQTT broker is disconnected.

Sensitive actions currently include the buzzer and security mode. The two
client paths differ:

- **Claude / MCP:** the request is stored in the gateway's in-memory pending
  queue and returns `pending_confirmation` with an action ID. A human approves
  or denies it through the dashboard or legacy page. Approval sends the command;
  Claude can then call `check_action`.
- **Direct web UI command:** the UI submits the PIN with the command. The
  gateway checks the PIN and, if valid, executes it immediately. This path does
  not create an approval-queue item.

Pending actions expire after 120 seconds. Approval decisions and actuator
requests are written to the audit table. The PIN is not included in the
gateway's command audit arguments.

### 3. Security events

The firmware's IMU logic detects shock and tilt changes. It publishes a
non-retained event on the security event topic; when the system is armed, the
firmware also activates the buzzer. The gateway stores valid shock/tilt events
in SQLite and exposes them through `GET /api/v1/events`,
`GET /api/v1/stream`, and the MCP `get_security_events` tool.

### 4. Simulation

With `--simulate`, a fake MQTT client feeds state into the same message
validation and cache paths used by real MQTT. It seeds two hours of synthetic
history on first use and periodically generates readings, so the API and UI
can be developed without a broker or hardware. Simulation uses
`audit_sim.db`, separate from the configured real-mode database. The
`/_sim/approval` and `/_sim/shock` endpoints exist only in this mode.

## Components and source map

| Path | Responsibility |
|---|---|
| [`mcp_server.py`](./mcp_server.py) | Gateway process: registry loading, MQTT callbacks, input validation, in-memory state, SQLite access, audit, rate limits, command execution, approvals, REST/SSE handlers, simulation, and MCP tools. |
| [`registry.yaml`](./registry.yaml) | Room, broker defaults, device allowlist, MQTT topics, types/limits, risk levels, rate limits, stale threshold, and real-mode database path. |
| [`openapi.yaml`](./openapi.yaml) | HTTP API contract, request/response shapes, authentication notes, and SSE event names. |
| [`mqtt/mqtt.ino`](./mqtt/mqtt.ino) | ESP8266 firmware for sensor sampling, MQTT state publication, actuator commands, shock/tilt detection, and device-side buzzer timeout. |
| [`frontend/src/App.tsx`](./frontend/src/App.tsx) | React application shell and client-side routes. |
| [`frontend/src/context/LiveDataContext.tsx`](./frontend/src/context/LiveDataContext.tsx) | Loads the initial device/health snapshots and maintains shared live state from the SSE stream. |
| [`frontend/src/pages/`](./frontend/src/pages/) | Overview, devices, history, security, approvals, and audit screens. |
| [`frontend/src/services/api.ts`](./frontend/src/services/api.ts) | Shared JSON API client; attaches the `X-API-Key` header. |
| [`README_UI_DEV.md`](./README_UI_DEV.md) | Short UI-development quick start and project-specific API rules. |
| [`docs/WEB_DASHBOARD_TASK.md`](./docs/WEB_DASHBOARD_TASK.md) | Dashboard feature and integration notes, including testing status. |
| [`requirements.txt`](./requirements.txt) | Python runtime dependencies. |
| [`frontend/package.json`](./frontend/package.json) | Frontend dependencies and development/build/lint scripts. |

### Dashboard pages

- **Overview:** room/node status, device state, sensor freshness, and recent
  security events.
- **Devices:** current state plus fan, RGB, buzzer, and security controls.
- **History:** sensor summaries and charts plus security events.
- **Security:** guard mode, shock, tilt, and buzzer state.
- **Approvals:** pending Claude sensitive-action requests and human decisions.
- **Audit:** recent recorded actions with a device filter.

The frontend is a client of the API, not an authority for device policy. The
gateway revalidates commands regardless of what controls the browser displays.

### Current frontend data flow and known gaps

The app wraps its routes in one shared `LiveDataProvider`. On startup it requests
the initial device list and health status over REST and opens one authenticated
`EventSource` connection. The provider applies `state`, `node_status`,
`security_event`, `approval`, and `audit` events to shared client state. History
and initial event/approval/audit snapshots are still retrieved through REST.
The pages do not poll on a timer.

The browser reconnects the SSE connection automatically, but the provider does
not reload `GET /devices` after reconnect. Since the server does not replay
missed events, a state change that occurs during a disconnection can remain
missing until that device publishes another state update. The provider tracks
whether the stream is connected, but the screens currently show a general
"Live updates enabled" label rather than the connection state.

The current Devices screen still selects controls using the known device IDs
and fixed command values; it does not yet generate all controls from registry
metadata. PIN inputs are inline fields rather than the PIN modal described in
the UI development rules. These are frontend limitations; the gateway remains
responsible for validating device IDs, command values, risk policy, and PINs.
The Overview also currently renders any node status other than `online` as
"Offline", including `unknown`.

## Device registry

The registry currently defines one room (`salon`) and ten devices:

| Device | Kind | Value / purpose | Risk |
|---|---|---|---|
| `salon_temp` | Sensor | Temperature in C, numeric range 0–50 | `read` |
| `salon_humidity` | Sensor | Relative humidity in %, range 20–90 | `read` |
| `salon_light` | Sensor | Ambient light in %, range 0–100 | `read` |
| `salon_presence` | Sensor | Boolean presence state | `read` |
| `salon_tilt` | Sensor | Tilt in degrees, range 0–180 | `read` |
| `salon_shock` | Sensor | Boolean shock state | `read` |
| `salon_fan` | Actuator | `ON` / `OFF` (the firmware currently uses the built-in LED as a virtual fan) | `low` |
| `salon_rgb` | Actuator | RGB values, each channel 0–255 | `low` |
| `salon_buzzer` | Actuator | `ON` / `OFF`; firmware limits activation duration | `sensitive` |
| `salon_security` | Actuator | `ARM` / `DISARM` guard mode | `sensitive` |

Treat the registry as the server-side source of truth. When adding a device,
keep its ID, topic names, type, units/ranges, and command values consistent
between the registry, firmware, and any UI display logic. Do not accept
arbitrary MQTT topics or device IDs from API callers.

## Run locally

### Requirements

- Python with packages from `requirements.txt`
- Node.js and npm for the dashboard
- For real hardware mode: a running MQTT broker and an ESP8266 configured to
  connect to that broker

### Option A: run the complete UI stack in simulation

Open two PowerShell terminals from the repository directory.

**Terminal 1 — gateway API with simulated devices:**

```powershell
cd C:\path\to\IOT_MCP
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
$env:API_KEY = "dev-ui-key"
python mcp_server.py --api-only --simulate
```

The server logs its API address in the terminal. The default is
`http://127.0.0.1:8000/api/v1`.

**Terminal 2 — React development server:**

```powershell
cd C:\path\to\IOT_MCP\frontend
npm install
$env:VITE_API_KEY = "dev-ui-key"
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`). Keep both
terminals running. `VITE_API_KEY` must match the backend `API_KEY`.

Equivalent backend command on macOS/Linux:

```sh
API_KEY=dev-ui-key python mcp_server.py --api-only --simulate
```

Equivalent frontend command:

```sh
VITE_API_KEY=dev-ui-key npm run dev
```

### Option B: use real MQTT hardware

1. Start the configured MQTT broker.
2. Review `registry.yaml` and the firmware's local Wi-Fi/MQTT configuration.
   Configure the board locally; do not commit real network credentials.
3. Install Python dependencies and start the gateway without `--simulate`:

   ```powershell
   cd C:\path\to\IOT_MCP
   .\.venv\Scripts\Activate.ps1
   $env:API_KEY = "replace-with-a-local-api-key"
   python mcp_server.py --api-only
   ```

4. Start the frontend as in Option A, setting its `VITE_API_KEY` to the same
   value.

In real mode, the gateway connects to the broker host/port from
`registry.yaml`, unless overridden by `MQTT_HOST` and `MQTT_PORT`. The default
MQTT port is 1883.

### Useful local checks

`/health` is intentionally exempt from API-key authentication:

```powershell
curl.exe http://127.0.0.1:8000/api/v1/health
curl.exe -H "X-API-Key: dev-ui-key" http://127.0.0.1:8000/api/v1/devices
curl.exe -H "X-API-Key: dev-ui-key" http://127.0.0.1:8000/api/v1/events
```

In simulation mode, trigger a sample security event:

```powershell
curl.exe -X POST -H "X-API-Key: dev-ui-key" `
  http://127.0.0.1:8000/api/v1/_sim/shock
```

See [`openapi.yaml`](./openapi.yaml) for all routes, parameters, and response
shapes. The API binds to `127.0.0.1`, so this setup is intended to be accessed
from the same computer.

## MCP and Claude Desktop

The default (non-`--api-only`) startup mode starts the same gateway services and
then runs the MCP server over stdio. Claude Desktop launches the Python process
using its MCP server configuration. Configure the command to use the Python
environment where `requirements.txt` was installed, and pass the absolute path
to `mcp_server.py`. A schematic configuration is:

```json
{
  "mcpServers": {
    "smart-room": {
      "command": "C:\\path\\to\\IOT_MCP\\.venv\\Scripts\\python.exe",
      "args": ["C:\\path\\to\\IOT_MCP\\mcp_server.py"],
      "env": {
        "MQTT_HOST": "127.0.0.1",
        "MQTT_PORT": "1883",
        "API_KEY": "replace-with-a-local-api-key"
      }
    }
  }
}
```

Use the actual broker address and local paths for your machine. Do not copy
secrets into a checked-in config file. The MCP tools exposed by the current
server are:

| Tool | Purpose |
|---|---|
| `list_devices` | Discover registered devices, metadata, and cached values. |
| `get_sensor` | Read a device's cached value and freshness / range flags. |
| `set_actuator` | Request a validated actuator command; sensitive Claude requests become pending approvals. |
| `check_action` | Check a sensitive action's approval/execution status. |
| `get_history` | Query sensor statistics and a downsampled time series. |
| `get_security_events` | Query recent shock and tilt events. |

MCP uses stdout for its protocol. The gateway configures application logging to
stderr; keep diagnostic output away from stdout if changing the MCP startup
code.

## HTTP API

Base URL: `http://127.0.0.1:8000/api/v1`

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/health` | Gateway, MQTT, and node status; no API key required. |
| `GET` | `/devices` | All registry metadata and current cached state. |
| `GET` | `/devices/{device_id}` | One device and its state. |
| `POST` | `/devices/{device_id}/command` | Validate and issue an actuator command. |
| `GET` | `/devices/{device_id}/history` | Sensor statistics and series. |
| `GET` | `/events` | Recent shock/tilt events. |
| `GET` | `/approvals` | Pending approvals (or `?status=all` for recent statuses). |
| `POST` | `/approvals/{action_id}/decision` | Approve or deny with an operator PIN. |
| `GET` | `/audit` | Read recent audit entries. |
| `GET` | `/stream` | Server-Sent Events for state and lifecycle updates. |
| `POST` | `/_sim/approval`, `/_sim/shock` | Development-only triggers, available only with simulation. |

All routes except `/health` require `X-API-Key`. The stream also accepts
`?api_key=...` for browser `EventSource` clients, which cannot set custom
headers. The server sends CORS headers only to configured origins
(`API_CORS_ORIGINS`); its default list includes common localhost frontend
origins.

SSE event types include:

- `state` — a device state changed.
- `security_event` — shock or tilt event.
- `approval` — approval created, decided, or expired.
- `audit` — a new audit entry.
- `node_status` — node online/offline update.
- `heartbeat` — gateway heartbeat (every 15 seconds).

The OpenAPI contract recommends loading `/devices` once and then maintaining
live state through `/stream`. The current frontend follows this pattern for
live device, node, security, approval, and audit updates. It still uses REST for
initial snapshots, history queries, and commands.

## State, history, and audit storage

| Data | Stored where | Lifetime / use |
|---|---|---|
| Current device values and node status | Gateway process memory | Until process restart or new MQTT state. |
| Pending human approvals | Gateway process memory | Expire after 120 seconds; recent completed entries are later pruned. |
| Sensor readings | SQLite `readings` table | Used for historical queries; retained in the database. |
| Shock/tilt security events | SQLite `events` table | Used by the events API and MCP history tool. |
| Tool calls, command outcomes, and approval decisions | SQLite `audit` table | Includes origin (`claude`, `web-ui`, or `human`), status, arguments, and result summary data. |
| SSE client subscriptions | Gateway process memory | Removed when the stream client disconnects. |

Real mode uses the database path configured by `policy.audit_log` in the
registry (currently `audit.db`). Simulation uses the separate `audit_sim.db`.
The server initializes or migrates its tables at startup. There is no database
server: SQLite is a local file opened by the gateway.

## Security model and limitations

The gateway provides useful guardrails for a local prototype, but they are not
a substitute for production authentication, transport security, or secret
management:

- **API key:** set `API_KEY` in the backend process. The fallback
  `dev-ui-key` is public development configuration, not a secret.
- **Frontend key:** `VITE_API_KEY` is compiled into browser-side JavaScript and
  can be inspected by anyone who can load the app. It is suitable only for
  local development, not as a confidential production credential.
- **Approval PIN:** set `APPROVAL_PIN` in the backend process. The fallback
  `1234` is a development value and must be replaced for any non-demo use.
- **Bind address:** API and legacy approval HTTP servers bind to `127.0.0.1`;
  they are not listening on the LAN by default.
- **Transport:** local API and MQTT traffic are plain HTTP/MQTT in the current
  project. Do not expose them to untrusted networks without adding appropriate
  network controls and encrypted transport.
- **Sensitive controls:** the gateway validates commands and checks the PIN;
  the UI alone is not a security boundary. Five incorrect PIN checks in a
  60-second window lock PIN attempts for 60 seconds. Rate limits are configured
  in the registry.
- **Confirmation switch:** setting `REQUIRE_CONFIRMATION=0` disables the
  sensitive-action confirmation path. Do not use this as a convenience setting
  for real devices.
- **Simulation:** `/_sim/*` routes are enabled only in simulation mode, but
  simulation mode is not a security sandbox.
- **Firmware configuration:** the sketch expects Wi-Fi and broker configuration
  in source. Use local values and avoid committing passwords or network
  credentials.
- **Untrusted data:** device messages and API-provided strings are data, not
  instructions. Validate values and render API strings as text; do not inject
  them as HTML.

For any deployment beyond a single trusted development machine, first add
proper user authentication, TLS, secure secret provisioning, broker
authentication/authorization, and operational handling for the SQLite data.

## Development and verification

### Frontend scripts

Run these from `frontend/`:

```sh
npm run dev       # Vite development server
npm run build     # TypeScript project build + Vite production build
npm run lint      # ESLint
npm run preview   # Serve the production build locally
```

### Python dependencies

Install the declared gateway dependencies from the repository root:

```sh
python -m pip install -r requirements.txt
```

### Testing notes

The repository does not currently define a Python test-runner command or a
maintained automated test suite. `test_mcp.py` appears to be an older manual MCP
smoke-test script: it calls a `control_led` tool that is not present in the
current gateway. Do not treat it as a valid current integration test without
updating it. For the frontend, `npm run build` and `npm run lint` are the
available package scripts.

For end-to-end manual checks, run the simulated backend and UI, verify
`/health` and `/devices`, observe sensor history, issue a low-risk fan/RGB
command, and trigger a simulated shock. To exercise Claude's approval route,
trigger `/_sim/approval`, approve or deny the resulting request in the UI, and
check the audit view.

