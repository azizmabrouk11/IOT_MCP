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

The dashboard communicates with the central Python gateway through its REST API.

## 2. Implemented Features

### Overview
- Display system connection status.
- Display registered devices and device counts.
- Monitor sensor readings.
- Display actuator states.
- Display security status.
- Display recent security activity.

### Devices
- Display registered sensors and actuators.
- Provide device control interfaces.
- Support RGB light and fan controls.
- Support protected actions requiring an approval PIN.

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

### Approvals
- Display pending sensitive-action requests.
- Allow the user to approve or deny requests.
- Submit approval decisions with a PIN.
- Display request status and feedback.

### Audit
- Display recorded system actions.
- Show action type, device, command, actor, timestamp, and status.
- Filter audit records by device.

## 3. Files Worked On

The following frontend files were involved in implementing and integrating the dashboard:

| File | Responsibility |
|---|---|
| `frontend/src/App.tsx` | Application routing and dashboard navigation |
| `frontend/src/main.tsx` | React application entry point |
| `frontend/src/services/api.ts` | REST API integration |
| `frontend/src/pages/Dashboard.tsx` | Overview page |
| `frontend/src/pages/Devices.tsx` | Device monitoring and controls |
| `frontend/src/pages/History.tsx` | Sensor history, statistics, charts and filtering |
| `frontend/src/pages/Security.tsx` | Security monitoring |
| `frontend/src/pages/Approvals.tsx` | Approval requests and PIN-based decisions |
| `frontend/src/pages/Audit.tsx` | Audit log and device filtering |

The frontend dependencies and configuration were also used to support the dashboard, including Recharts, Lucide React, Tailwind CSS and React Router.

## 4. Backend API Integration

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

The frontend uses a shared API service to handle requests and responses.

## 5. Testing and Verification

The dashboard was tested using the backend simulation mode.

Verified:
- Dashboard navigation and page loading.
- Device inventory and sensor display.
- Fan ON/OFF commands.
- RGB light commands.
- Sensor history and device filtering.
- Historical charts.
- Security status display.
- Approval request creation and denial.
- Audit record creation and device filtering.
- Recording of denied approval decisions in the audit log.

Not yet fully verified:
- Approval execution workflow.
- All PIN-protected device actions.
- Live physical hardware operation.
- Independent SSE verification.
- Mobile and tablet testing.

## 6. Important Notes

- The dashboard is a separate React frontend connected to the central Python gateway.
- Claude Desktop remains the AI conversational interface of the project.
- The dashboard was tested in simulation mode; successful simulation tests do not establish that physical hardware has been tested.
- Local environment files and credentials must not be committed to the repository.

## 7. Contribution Summary

The assigned Web Dashboard task resulted in a multi-page React application integrating device monitoring, device controls, historical sensor visualization, security monitoring, approval management, and audit logging with the NEXUS IoT backend.