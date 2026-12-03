import { useEffect, useRef, useState } from 'react'
import {
  RefreshCw,
  AlertCircle,
  Activity,
  Thermometer,
} from 'lucide-react'
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts'
import { api } from '../services/api'
import { useLiveData } from '../context/LiveDataContext'

type HistoryPoint = {
  ts: string
  v: number
}

type SensorHistory = {
  device_id: string
  unit?: string
  minutes: number
  count: number
  min: number | null
  max: number | null
  avg: number | null
  series: HistoryPoint[]
}

type SecurityEvent = {
  ts: string
  device_id: string
  type: string
  value: number
  armed: boolean
}

export default function HistoryPage() {
  const {
    devices,
    securityEvents,
    devicesLoaded,
  } = useLiveData()
  const devicesRef = useRef(devices)
  devicesRef.current = devices

  const [historicalEvents, setHistoricalEvents] = useState<SecurityEvent[]>([])
  const [selectedDevice, setSelectedDevice] = useState('all')
  const [histories, setHistories] = useState<SensorHistory[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    api.getEvents()
      .then((response) => {
        const data = response as SecurityEvent[] | { events?: SecurityEvent[] }

        const events = Array.isArray(data)
          ? data
          : data.events ?? []

        setHistoricalEvents(events)
      })
      .catch((err) => {
        console.error('Could not load historical security events:', err)
        setError(
          err instanceof Error
            ? err.message
            : 'Could not load historical security events'
        )
      })
  }, [])
  async function loadHistory() {
    if (!devicesLoaded) return

    setLoading(true)
    setError('')

    try {
      const sensors = devicesRef.current.filter(
        (device) => device.kind === 'sensor'
      )

      const selectedSensors = selectedDevice === 'all'
        ? sensors
        : sensors.filter(
          (device) => device.device_id === selectedDevice
        )

      const results = await Promise.all(
        selectedSensors.map(async (device) => {
          return await api.getHistory(
            device.device_id,
            60
          ) as SensorHistory
        })
      )

      setHistories(results)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not load history'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (devicesLoaded) {
      loadHistory()
    }
  }, [selectedDevice, devicesLoaded])

  const allSecurityEvents = [
    ...historicalEvents,
    ...securityEvents,
  ]

  const uniqueEvents = Array.from(
    new Map(
      allSecurityEvents.map((event) => [
        `${event.ts}|${event.device_id}|${event.type}`,
        event,
      ])
    ).values()
  ).sort(
    (a, b) => new Date(b.ts).getTime() - new Date(a.ts).getTime()
  )

  const filteredEvents = selectedDevice === 'all'
    ? uniqueEvents
    : uniqueEvents.filter(
      (event) => event.device_id === selectedDevice
    )

  function formatTime(timestamp: string) {
    return new Date(timestamp).toLocaleString()
  }

  function formatChartTime(timestamp: string) {
    return new Date(timestamp).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const totalReadings = histories.reduce(
    (total, item) => total + item.count,
    0
  )

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">
            Activity History
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Review sensor readings and security events
          </p>
        </div>

        <button
          onClick={loadHistory}
          disabled={loading || !devicesLoaded}
          className="flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm hover:bg-gray-100 disabled:opacity-50 dark:border-gray-700 dark:hover:bg-gray-800"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* Filter */}
      <div className="flex flex-wrap items-center gap-3">
        <label
          htmlFor="history-device"
          className="text-sm font-medium"
        >
          Filter by device
        </label>

        <select
          id="history-device"
          value={selectedDevice}
          onChange={(event) =>
            setSelectedDevice(event.target.value)
          }
          className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-700 dark:bg-[#111827]"
        >
          <option value="all">All sensors and events</option>

          {devices
            .filter((device) => device.kind === 'sensor')
            .map((device) => (
              <option
                key={device.device_id}
                value={device.device_id}
              >
                {device.device_id}
              </option>
            ))}
        </select>

        <span className="text-xs text-gray-500">
          Last 60 minutes
        </span>

        <span className="text-xs text-green-600">
          Live security updates enabled
        </span>
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {!devicesLoaded || loading ? (
        <p className="text-gray-500">
          Loading history...
        </p>
      ) : (
        <>
          {/* Statistics */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-[#111827]">
              <div className="flex items-center gap-2 text-gray-500">
                <Activity size={18} />
                <span className="text-sm">Sensor readings</span>
              </div>
              <p className="mt-3 text-2xl font-bold">
                {totalReadings}
              </p>
            </div>

            <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-[#111827]">
              <div className="flex items-center gap-2 text-gray-500">
                <Thermometer size={18} />
                <span className="text-sm">Sensors with data</span>
              </div>
              <p className="mt-3 text-2xl font-bold">
                {histories.filter((item) => item.count > 0).length}
              </p>
            </div>

            <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-[#111827]">
              <div className="flex items-center gap-2 text-gray-500">
                <AlertCircle size={18} />
                <span className="text-sm">Security events</span>
              </div>
              <p className="mt-3 text-2xl font-bold">
                {filteredEvents.length}
              </p>
            </div>
          </div>

          {/* Sensor history */}
          <section className="space-y-4">
            <h3 className="text-lg font-semibold">
              Sensor readings
            </h3>

            {histories.length === 0 ||
              histories.every((item) => item.count === 0) ? (
              <p className="rounded-xl border border-gray-200 bg-white p-6 text-sm text-gray-500 dark:border-gray-800 dark:bg-[#111827]">
                No sensor readings available for this period.
              </p>
            ) : (
              histories.map((item) => (
                <div
                  key={item.device_id}
                  className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-[#111827]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h4 className="font-semibold">
                        {item.device_id}
                      </h4>
                      <p className="text-sm text-gray-500">
                        {item.count} recorded readings
                      </p>
                    </div>

                    <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                      {item.unit || 'No unit'}
                    </span>
                  </div>

                  {item.count > 0 && (
                    <>
                      {/* Statistics */}
                      <div className="mt-5 grid grid-cols-3 gap-3">
                        <div>
                          <p className="text-xs text-gray-500">
                            Minimum
                          </p>
                          <p className="mt-1 font-semibold">
                            {item.min ?? 'N/A'} {item.unit}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-gray-500">
                            Average
                          </p>
                          <p className="mt-1 font-semibold">
                            {item.avg ?? 'N/A'} {item.unit}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-gray-500">
                            Maximum
                          </p>
                          <p className="mt-1 font-semibold">
                            {item.max ?? 'N/A'} {item.unit}
                          </p>
                        </div>
                      </div>

                      {/* Historical chart */}
                      <div className="mt-6">
                        <h5 className="mb-3 text-sm font-medium">
                          Readings over time
                        </h5>

                        {item.series.length > 0 ? (
                          <div className="h-64 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                              <LineChart
                                data={item.series}
                                margin={{
                                  top: 10,
                                  right: 15,
                                  left: 0,
                                  bottom: 5,
                                }}
                              >
                                <CartesianGrid
                                  strokeDasharray="3 3"
                                  stroke="#374151"
                                  opacity={0.4}
                                />

                                <XAxis
                                  dataKey="ts"
                                  tickFormatter={formatChartTime}
                                  minTickGap={35}
                                  tick={{
                                    fill: '#9CA3AF',
                                    fontSize: 11,
                                  }}
                                  axisLine={{ stroke: '#4B5563' }}
                                  tickLine={false}
                                />

                                <YAxis
                                  width={50}
                                  tick={{
                                    fill: '#9CA3AF',
                                    fontSize: 11,
                                  }}
                                  axisLine={false}
                                  tickLine={false}
                                />

                                <Tooltip
                                  labelFormatter={(label) =>
                                    formatTime(String(label))
                                  }
                                  formatter={(value) => [
                                    `${value} ${item.unit ?? ''}`,
                                    'Reading',
                                  ]}
                                  contentStyle={{
                                    backgroundColor: '#111827',
                                    border: '1px solid #374151',
                                    borderRadius: '8px',
                                    color: '#F9FAFB',
                                  }}
                                />

                                <Line
                                  type="monotone"
                                  dataKey="v"
                                  name={item.device_id}
                                  stroke="#3B82F6"
                                  strokeWidth={2}
                                  dot={false}
                                  activeDot={{ r: 5 }}
                                  isAnimationActive={false}
                                />
                              </LineChart>
                            </ResponsiveContainer>
                          </div>
                        ) : (
                          <p className="py-8 text-center text-sm text-gray-500">
                            No chart data available.
                          </p>
                        )}
                      </div>

                      {/* Recent readings */}
                      <div className="mt-6 space-y-2">
                        <p className="text-xs font-medium text-gray-500">
                          Recent readings
                        </p>

                        {item.series.slice(-5).reverse().map((point, index) => (
                          <div
                            key={`${point.ts}-${index}`}
                            className="flex items-center justify-between border-t border-gray-100 py-2 text-sm dark:border-gray-800"
                          >
                            <span className="text-gray-500">
                              {formatTime(point.ts)}
                            </span>
                            <span className="font-medium">
                              {point.v} {item.unit}
                            </span>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              ))
            )}
          </section>

          {/* Security events */}
          <section className="space-y-4">
            <h3 className="text-lg font-semibold">
              Security events
            </h3>

            {filteredEvents.length === 0 ? (
              <p className="rounded-xl border border-gray-200 bg-white p-6 text-sm text-gray-500 dark:border-gray-800 dark:bg-[#111827]">
                No security events recorded during this period.
              </p>
            ) : (
              <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-[#111827]">
                {filteredEvents.map((event, index) => (
                  <div
                    key={`${event.ts}-${event.device_id}-${index}`}
                    className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-4 last:border-0 dark:border-gray-800"
                  >
                    <div>
                      <p className="font-medium capitalize">
                        {event.type} detected
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        {event.device_id} · {formatTime(event.ts)}
                      </p>
                    </div>

                    <span className={`rounded-full px-3 py-1 text-xs font-medium ${event.armed
                      ? 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300'
                      : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300'
                      }`}>
                      {event.armed ? 'Alarm triggered' : 'System disarmed'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}