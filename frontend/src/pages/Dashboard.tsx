
import { useEffect, useState } from 'react'
import {
  Thermometer,
  Droplets,
  Sun,
  Activity,
  Wifi,
  Cpu,
  ShieldCheck,
  Clock,
  AlertCircle,
  MoveVertical,
  Vibrate,
  Fan,
  Lightbulb,
  Volume2,
  RefreshCw,
} from 'lucide-react'
import { api } from '../services/api'

type DeviceState = {
  value?: unknown
  updated_at?: string
  age_s?: number
  stale?: boolean
  out_of_range?: boolean
}

type Device = {
  device_id: string
  kind: 'sensor' | 'actuator'
  description?: string
  risk?: string
  unit?: string
  state?: DeviceState
}

type DevicesResponse = {
  room: string
  node_status: string
  devices: Device[]
}

type SecurityEvent = {
  ts: string
  device_id: string
  type: string
  value: number
  armed: boolean
}

const sensorIcons: Record<string, typeof Thermometer> = {
  salon_temp: Thermometer,
  salon_humidity: Droplets,
  salon_light: Sun,
  salon_presence: Activity,
  salon_tilt: MoveVertical,
  salon_shock: Vibrate,
}

const actuatorIcons: Record<string, typeof Fan> = {
  salon_fan: Fan,
  salon_rgb: Lightbulb,
  salon_buzzer: Volume2,
  salon_security: ShieldCheck,
}

const deviceNames: Record<string, string> = {
  salon_temp: 'Temperature',
  salon_humidity: 'Humidity',
  salon_light: 'Ambient Light',
  salon_presence: 'Presence',
  salon_tilt: 'Tilt',
  salon_shock: 'Shock',
  salon_fan: 'Fan',
  salon_rgb: 'RGB Light',
  salon_buzzer: 'Buzzer',
  salon_security: 'Security Mode',
}

function formatValue(device: Device): string {
  const value = device.state?.value

  if (value === undefined || value === null) return 'No data'

  if (typeof value === 'boolean') {
    return value ? 'Detected' : 'Clear'
  }

  if (typeof value === 'object') {
    const rgb = value as { r?: number; g?: number; b?: number }

    if (rgb.r !== undefined && rgb.g !== undefined && rgb.b !== undefined) {
      return `RGB (${rgb.r}, ${rgb.g}, ${rgb.b})`
    }

    return 'Available'
  }

  if (device.device_id === 'salon_security') {
    if (value === 'ARM') return 'ARMED'
    if (value === 'DISARM') return 'DISARMED'
  }

  return String(value)
}

function formatUnit(unit?: string): string {
  if (unit === 'C') return '°C'
  if (unit === 'deg') return '°'
  return unit ?? ''
}

function formatLastUpdate(devices: Device[]): string {
  const dates = devices
    .map((device) => device.state?.updated_at)
    .filter((date): date is string => Boolean(date))
    .map((date) => new Date(date).getTime())
    .filter((time) => !Number.isNaN(time))

  if (dates.length === 0) return 'No readings'

  const latest = Math.max(...dates)
  const seconds = Math.max(0, Math.floor((Date.now() - latest) / 1000))

  if (seconds < 60) return 'Just now'
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`

  return `${Math.floor(seconds / 3600)} hr ago`
}

function Dashboard() {
  const [data, setData] = useState<DevicesResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [events, setEvents] = useState<SecurityEvent[]>([])
  const [activityError, setActivityError] = useState('')

  async function loadDevices() {
    try {
      setError('')

      const result = await api.getDevices() as DevicesResponse
      setData(result)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not load devices'
      )
    } finally {
      setLoading(false)
    }
  }

  async function loadEvents() {
    try {
      const result = await api.getEvents() as SecurityEvent[]

      setEvents(Array.isArray(result) ? result : [])
      setActivityError('')
    } catch (err) {
      setActivityError(
        err instanceof Error
          ? err.message
          : 'Could not load recent activity'
      )
    }
  }

  useEffect(() => {
    loadDevices()
    loadEvents()
  }, [])

  const devices = data?.devices ?? []
  const sensors = devices.filter((device) => device.kind === 'sensor')
  const actuators = devices.filter((device) => device.kind === 'actuator')
  const connected = data?.node_status === 'online'

  const security = actuators.find(
    (device) => device.device_id === 'salon_security'
  )

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Overview</h1>
          <p className="mt-1 text-sm text-gray-500">
            IoT monitoring dashboard · {data?.room ?? 'Salon'}
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-full border border-blue-500/20 bg-blue-500/10 px-4 py-2">
          <span className="h-2 w-2 rounded-full bg-blue-500" />
          <span className="text-sm font-medium text-blue-500">
            Simulation Mode
          </span>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-500">
          <div className="flex items-center gap-2">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>

          <button
            onClick={loadDevices}
            className="flex items-center gap-2 font-medium"
          >
            <RefreshCw size={15} />
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-gray-200 bg-white p-10 text-center text-sm text-gray-500 dark:border-gray-800 dark:bg-[#111827]">
          Loading device data...
        </div>
      ) : (
        <>
          {/* Summary cards */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-[#111827]">
              <div className="flex items-center justify-between">
                <p className="text-sm text-gray-500">System Status</p>
                <Wifi
                  className={connected ? 'text-green-500' : 'text-red-500'}
                  size={20}
                />
              </div>

              <h2 className="mt-3 text-2xl font-bold">
                {connected ? 'Online' : 'Offline'}
              </h2>

              <p className="mt-1 text-xs text-gray-500">
                Node connection
              </p>
            </div>

            <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-[#111827]">
              <div className="flex items-center justify-between">
                <p className="text-sm text-gray-500">Registered Devices</p>
                <Cpu className="text-blue-500" size={20} />
              </div>

              <h2 className="mt-3 text-2xl font-bold">
                {devices.length}
              </h2>

              <p className="mt-1 text-xs text-gray-500">
                {sensors.length} sensors · {actuators.length} actuators
              </p>
            </div>

            <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-[#111827]">
              <div className="flex items-center justify-between">
                <p className="text-sm text-gray-500">Security</p>
                <ShieldCheck className="text-green-500" size={20} />
              </div>

              <h2 className="mt-3 text-2xl font-bold">
                {security ? formatValue(security) : 'Unknown'}
              </h2>

              <p className="mt-1 text-xs text-gray-500">
                Guard mode state
              </p>
            </div>

            <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-[#111827]">
              <div className="flex items-center justify-between">
                <p className="text-sm text-gray-500">Last Update</p>
                <Clock className="text-purple-500" size={20} />
              </div>

              <h2 className="mt-3 text-2xl font-bold">
                {formatLastUpdate(devices)}
              </h2>

              <p className="mt-1 text-xs text-gray-500">
                Latest device reading
              </p>
            </div>
          </div>

          {/* Sensor Monitoring */}
          <section>
            <div className="mb-4">
              <h2 className="text-lg font-semibold">Sensor Monitoring</h2>
              <p className="text-sm text-gray-500">
                Readings from the device registry
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {sensors.map((sensor) => {
                const Icon = sensorIcons[sensor.device_id] ?? Activity
                const stale = sensor.state?.stale
                const outOfRange = sensor.state?.out_of_range

                return (
                  <div
                    key={sensor.device_id}
                    className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-[#111827]"
                  >
                    <div className="flex items-center justify-between">
                      <div className="rounded-lg bg-blue-500/10 p-2.5">
                        <Icon className="text-blue-500" size={21} />
                      </div>

                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                          stale
                            ? 'bg-yellow-500/10 text-yellow-500'
                            : outOfRange
                              ? 'bg-red-500/10 text-red-500'
                              : 'bg-green-500/10 text-green-500'
                        }`}
                      >
                        {stale
                          ? 'Stale'
                          : outOfRange
                            ? 'Out of range'
                            : 'Fresh'}
                      </span>
                    </div>

                    <p className="mt-4 text-sm text-gray-500">
                      {deviceNames[sensor.device_id] ?? sensor.device_id}
                    </p>

                    <div className="mt-1 flex items-baseline gap-1">
                      <span className="text-2xl font-bold">
                        {formatValue(sensor)}
                      </span>

                      <span className="text-sm text-gray-500">
                        {formatUnit(sensor.unit)}
                      </span>
                    </div>

                    {sensor.state?.age_s !== undefined && (
                      <p className="mt-2 text-xs text-gray-500">
                        Reading age: {sensor.state.age_s}s
                      </p>
                    )}
                  </div>
                )
              })}
            </div>
          </section>

          {/* Device Status and Recent Activity */}
          <div className="grid gap-6 xl:grid-cols-2">
            {/* Device Status */}
            <section className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-[#111827]">
              <div className="mb-5">
                <h2 className="font-semibold">Device Status</h2>
                <p className="text-sm text-gray-500">
                  Registered actuators
                </p>
              </div>

              <div className="space-y-3">
                {actuators.map((device) => {
                  const Icon = actuatorIcons[device.device_id] ?? Cpu
                  const value = formatValue(device)
                  const active = value === 'ON' || value === 'ARMED'

                  return (
                    <div
                      key={device.device_id}
                      className="flex items-center justify-between rounded-lg bg-gray-50 p-4 dark:bg-gray-800/50"
                    >
                      <div className="flex items-center gap-3">
                        <Icon size={19} className="text-gray-500" />

                        <div>
                          <p className="text-sm font-medium">
                            {deviceNames[device.device_id] ?? device.device_id}
                          </p>

                          <p className="mt-1 text-xs text-gray-500">
                            {device.risk ?? 'Actuator'}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          active
                            ? 'bg-green-500/10 text-green-500'
                            : 'bg-gray-500/10 text-gray-500'
                        }`}
                      >
                        {value}
                      </span>
                    </div>
                  )
                })}
              </div>
            </section>

            {/* Recent Activity */}
            <section className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-[#111827]">
              <div className="mb-5">
                <h2 className="font-semibold">Recent Activity</h2>
                <p className="text-sm text-gray-500">
                  Latest security events
                </p>
              </div>

              {activityError ? (
                <div className="flex items-center gap-2 py-6 text-sm text-red-500">
                  <AlertCircle size={18} />
                  {activityError}
                </div>
              ) : events.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 text-center">
                  <div className="rounded-full bg-gray-100 p-4 dark:bg-gray-800">
                    <Clock size={24} className="text-gray-400" />
                  </div>

                  <p className="mt-3 text-sm font-medium">
                    No recent activity
                  </p>

                  <p className="mt-1 text-xs text-gray-500">
                    Security events will appear here.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {[...events]
                    .sort(
                      (a, b) =>
                        new Date(b.ts).getTime() -
                        new Date(a.ts).getTime()
                    )
                    .slice(0, 5)
                    .map((event, index) => (
                      <div
                        key={`${event.ts}-${index}`}
                        className="flex items-start gap-3 rounded-lg bg-gray-50 p-3 dark:bg-gray-800/50"
                      >
                        <div
                          className={`mt-0.5 rounded-lg p-2 ${
                            event.armed
                              ? 'bg-red-500/10 text-red-500'
                              : 'bg-gray-200 text-gray-500 dark:bg-gray-700'
                          }`}
                        >
                          <Activity size={18} />
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium capitalize">
                            {event.type.replace(/_/g, ' ')} detected
                          </p>

                          <p className="mt-1 text-xs text-gray-500">
                            {deviceNames[event.device_id] ?? event.device_id}
                          </p>

                          <p className="mt-1 text-xs text-gray-400">
                            {new Date(event.ts).toLocaleString()}
                          </p>
                        </div>

                        <span
                          className={`shrink-0 rounded-full px-2 py-1 text-xs font-medium ${
                            event.armed
                              ? 'bg-red-500/10 text-red-500'
                              : 'bg-gray-500/10 text-gray-500'
                          }`}
                        >
                          {event.armed ? 'Alarm' : 'Disarmed'}
                        </span>
                      </div>
                    ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  )
}

export default Dashboard
