
const API_BASE_URL = 'http://127.0.0.1:8000/api/v1'

const API_KEY = import.meta.env.VITE_API_KEY

async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': API_KEY,
      ...options.headers,
    },
  })

  const data = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(data?.error || `API error: ${response.status}`)
  }

  return data as T
}

export const api = {
  getHealth: () => apiRequest('/health'),

  getDevices: () => apiRequest('/devices'),

  getDevice: (deviceId: string) =>
    apiRequest(`/devices/${deviceId}`),

  sendCommand: (
    deviceId: string,
    command: Record<string, string | number>,
  ) =>
    apiRequest(`/devices/${deviceId}/command`, {
      method: 'POST',
      body: JSON.stringify(command),
    }),

  getHistory: (deviceId: string, minutes = 60) =>
    apiRequest(`/devices/${deviceId}/history?minutes=${minutes}`),

  getApprovals: () => apiRequest('/approvals'),

  decideApproval: (
    actionId: string,
    decision: 'approve' | 'deny',
    pin: string,
  ) =>
    apiRequest(`/approvals/${actionId}/decision`, {
      method: 'POST',
      body: JSON.stringify({ decision, pin }),
    }),

  getEvents: () => apiRequest('/events'),

  getAudit: () => apiRequest('/audit'),

  getStreamUrl: () =>
    `${API_BASE_URL}/stream?api_key=${encodeURIComponent(API_KEY ?? '')}`,
}
