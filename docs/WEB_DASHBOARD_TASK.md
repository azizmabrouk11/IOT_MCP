# NEXUS IoT — Web Dashboard Contribution

## 1. Task Overview

My assigned task was the development and integration of the NEXUS IoT Web Dashboard.

The dashboard provides a web interface for monitoring IoT devices, viewing sensor history, managing device controls, monitoring security status, handling approval requests, and reviewing system activity.

**Frontend technologies:**
- React
- TypeScript
- Vite
- Tailwind CSS
- Recharts
- Lucide React
- React Router

The dashboard communicates with the central Python gateway through its REST API and Server-Sent Events (SSE).

## 2. Implemented Features

### Overview
- Display system connection status.
- Display registered devices and device counts.
- Monitor sensor readings.
- Display actuator states.
- Display security status.
- Display recent security activity.
- Display the Simulation Mode indicator according to the backend health status.

### Devices
- Display registered sensors and actuators.
- Provide device control interfaces.
- Support RGB light and fan controls.
- Support protected actions requiring an approval PIN.
- Receive device state updates in real time.

### History
- Retrieve historical sensor readings from the backend.
- Display minimum, average, and maximum values.
- Display recent sensor readings.
- Display time-series charts using Recharts.
- Filter history by sensor.
- Display security events.

### Security
- Display the security system state.
- Monitor shock detection and tilt readings.
- Display buzzer status.
- Receive security-related device updates in real time.

### Approvals
- Display pending sensitive-action requests.
- Allow the user to approve or deny requests.
- Submit approval decisions with a PIN.
- Display request status and feedback.
- Receive approval updates through SSE.

### Audit
- Display recorded system actions.
- Show action type, device, command, actor, timestamp, and status.
- Filter audit records by device.
- Display new audit records automatically through SSE.

## 3. Real-Time Communication (SSE)

A shared real-time communication mechanism was integrated into the frontend using Server-Sent Events (SSE).

The implementation includes:
- A shared `LiveDataContext` to manage the frontend's live data.
- A single shared SSE connection to the backend endpoint `/api/v1/stream`.
- Initial data loading through REST API requests.
- Automatic updates when the backend publishes SSE events.
- Event handling for `node_status`, `state`, `security_event`, `approval`, and `audit`.
- Removal of unnecessary periodic polling from the inspected dashboard pages.

REST API requests remain responsible for retrieving initial data, sending device commands, and submitting approval decisions.

The backend was also updated to publish audit events after recording audit entries, allowing the Audit page to receive new records without repeatedly requesting the audit endpoint.

## 4. Files Worked On

The following files were involved in implementing and integrating the dashboard:

| File | Responsibility |
|---|---|
| `frontend/src/App.tsx` | Application routing and dashboard navigation |
| `frontend/src/main.tsx` | React application entry point |
| `frontend/src/services/api.ts` | REST API and SSE connection URL |
| `frontend/src/context/LiveDataContext.tsx` | Shared live data state and SSE event handling |
| `frontend/src/pages/Dashboard.tsx` | Overview page |
| `frontend/src/pages/Devices.tsx` | Device monitoring and controls |
| `frontend/src/pages/History.tsx` | Sensor history, statistics, charts and filtering |
| `frontend/src/pages/Security.tsx` | Security monitoring |
| `frontend/src/pages/Approvals.tsx` | Approval requests and PIN-based decisions |
| `frontend/src/pages/Audit.tsx` | Audit log and device filtering |
| `mcp_server.py` | Backend SSE audit-event publishing |

The frontend dependencies and configuration were also used to support the dashboard, including Recharts, Lucide React, Tailwind CSS and React Router.

## 5. Backend API Integration

The dashboard communicates with the central gateway using these API operations:

- `GET /api/v1/health`
- `GET /api/v1/devices`
- `GET /api/v1/devices/{id}`
- `POST /api/v1/devices/{id}/command`
- `GET /api/v1/devices/{id}/history`
- `GET /api/v1/events`
- `GET /api/v1/approvals`
- `POST /api/v1/approvals/{action_id}/decision`
- `GET /api/v1/audit`
- `GET /api/v1/stream`

The frontend uses a shared API service to handle requests and responses.

## 6. Testing and Verification

The dashboard was tested using the backend simulation mode.

**Verified:**
- Dashboard navigation and page loading.
- Device inventory and sensor display.
- Fan ON/OFF commands.
- RGB light commands.
- Sensor history and device filtering.
- Historical charts.
- Security status display.
- Live device state updates through SSE.
- Live security state updates through SSE.
- Automatic audit record updates through SSE.
- Audit record creation and device filtering.
- Recording of denied approval decisions in the audit log.
- Simulation Mode indicator based on backend health.
- Successful frontend production build using `npm run build`.

**Inspected but not fully functionally verified:**
- Live approval-event updates on the Approvals page.
- Approval execution workflow.
- All PIN-protected device actions.
- Live physical hardware operation.
- Mobile and tablet testing.

## 7. Important Notes

- The dashboard is a separate React frontend connected to the central Python gateway.
- Claude Desktop remains the AI conversational interface of the project.
- The dashboard was tested in simulation mode; successful simulation tests do not establish that physical hardware has been tested.
- The frontend uses REST for commands and initial data retrieval, while SSE handles subsequent real-time updates.
- Local environment files and credentials must not be committed to the repository.

## 8. Contribution Summary

The assigned Web Dashboard task resulted in a multi-page React application integrating device monitoring, device controls, historical sensor visualization, security monitoring, approval management, and audit logging with the NEXUS IoT backend.

The integration also introduced a shared SSE-based real-time communication mechanism, reducing unnecessary polling and allowing the dashboard to receive device, security, approval, and audit updates from the central Python gateway.