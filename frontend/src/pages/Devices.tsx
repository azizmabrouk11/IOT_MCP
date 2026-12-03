
import { useEffect, useState } from 'react'
import {
    Cpu,
    RefreshCw,
    AlertCircle,
    Thermometer,
    Droplets,
    Sun,
    Activity,
    RotateCw,
    Zap,
    Fan,
    Lightbulb,
    Volume2,
    ShieldCheck,
} from 'lucide-react'
import { api } from '../services/api'

type Device = {
    device_id: string
    kind: 'sensor' | 'actuator'
    description?: string
    risk?: string
    unit?: string
    min?: number
    max?: number
    value_type?: string
    allowed_values?: string[]
    channels?: Record<string, { min: number; max: number }>
    max_duration_s?: number
    state?: {
        value: unknown
        updated_at?: string
        age_s?: number
        stale?: boolean
        out_of_range?: boolean
    }
}

export default function Devices() {
    const [devices, setDevices] = useState<Device[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [commandLoading, setCommandLoading] = useState(false)
    const [rgbColor, setRgbColor] = useState('#ff0000')
    const [buzzerPin, setBuzzerPin] = useState('')
    const [securityPin, setSecurityPin] = useState('')

    async function handleCommand(
        deviceId: string,
        command: Record<string, string | number>
    ) {
        try {
            setCommandLoading(true)
            setError('')

            await api.sendCommand(deviceId, command)

            await loadDevices()
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Command failed')
        } finally {
            setCommandLoading(false)
        }
    }

    async function handleBuzzerCommand(
        deviceId: string,
        value: 'ON' | 'OFF'
    ) {
        if (!buzzerPin.trim()) {
            setError('Please enter the approval PIN before controlling the buzzer.')
            return
        }

        const pin = buzzerPin

        await handleCommand(deviceId, {
            value,
            pin,
        })

        // Clear the PIN after every attempt.
        setBuzzerPin('')
    }

    async function handleSecurityCommand(
        deviceId: string,
        value: 'ARM' | 'DISARM'
    ) {
        if (!securityPin.trim()) {
            setError('Please enter the approval PIN before changing security mode.')
            return
        }

        const pin = securityPin

        await handleCommand(deviceId, {
            value,
            pin,
        })

        setSecurityPin('')
    }

    function handleRgbCommand(deviceId: string) {
        const red = parseInt(rgbColor.slice(1, 3), 16)
        const green = parseInt(rgbColor.slice(3, 5), 16)
        const blue = parseInt(rgbColor.slice(5, 7), 16)

        handleCommand(deviceId, {
            r: red,
            g: green,
            b: blue,
        })
    }

    async function loadDevices() {
        try {
            setError('')
            const data = await api.getDevices() as { devices: Device[] }
            setDevices(data.devices ?? [])
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Could not load devices')
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        loadDevices()
    }, [])

    function getDeviceStyle(deviceId: string) {
        const styles: Record<string, { icon: React.ElementType; color: string }> = {
            salon_temp: {
                icon: Thermometer,
                color: 'bg-orange-50 text-orange-600 dark:bg-orange-950 dark:text-orange-400',
            },
            salon_humidity: {
                icon: Droplets,
                color: 'bg-cyan-50 text-cyan-600 dark:bg-cyan-950 dark:text-cyan-400',
            },
            salon_light: {
                icon: Sun,
                color: 'bg-yellow-50 text-yellow-600 dark:bg-yellow-950 dark:text-yellow-400',
            },
            salon_presence: {
                icon: Activity,
                color: 'bg-green-50 text-green-600 dark:bg-green-950 dark:text-green-400',
            },
            salon_tilt: {
                icon: RotateCw,
                color: 'bg-purple-50 text-purple-600 dark:bg-purple-950 dark:text-purple-400',
            },
            salon_shock: {
                icon: Zap,
                color: 'bg-red-50 text-red-600 dark:bg-red-950 dark:text-red-400',
            },
            salon_fan: {
                icon: Fan,
                color: 'bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400',
            },
            salon_rgb: {
                icon: Lightbulb,
                color: 'bg-pink-50 text-pink-600 dark:bg-pink-950 dark:text-pink-400',
            },
            salon_buzzer: {
                icon: Volume2,
                color: 'bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-400',
            },
            salon_security: {
                icon: ShieldCheck,
                color: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400',
            },
        }

        return styles[deviceId] || {
            icon: Cpu,
            color: 'bg-gray-50 text-gray-600 dark:bg-gray-800 dark:text-gray-400',
        }
    }

    function formatValue(value: unknown, unit?: string) {
        if (value === undefined || value === null) return 'No data'
        if (typeof value === 'boolean') return value ? 'Detected' : 'Clear'
        if (typeof value === 'object') return JSON.stringify(value)
        return `${value}${unit ? ` ${unit}` : ''}`
    }

    if (loading) {
        return <p className="text-gray-500">Loading devices...</p>
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold">Devices</h2>
                    <p className="mt-1 text-sm text-gray-500">
                        Monitor all registered sensors and actuators
                    </p>
                </div>

                <button
                    onClick={loadDevices}
                    className="flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm hover:bg-gray-100 dark:border-gray-700 dark:hover:bg-gray-800"
                >
                    <RefreshCw size={16} />
                    Refresh
                </button>
            </div>

            {error && (
                <div className="flex items-center gap-2 rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
                    <AlertCircle size={18} />
                    {error}
                </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {devices.map((device) => (
                    <div
                        key={device.device_id}
                        className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-[#111827]"
                    >
                        <div className="flex items-start justify-between">
                            {(() => {
                                const style = getDeviceStyle(device.device_id)
                                const DeviceIcon = style.icon

                                return (
                                    <div className={`rounded-lg p-3 ${style.color}`}>
                                        <DeviceIcon size={21} />
                                    </div>
                                )
                            })()}

                            <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium capitalize text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                                {device.kind}
                            </span>
                        </div>

                        <h3 className="mt-4 font-semibold">{device.device_id}</h3>

                        <p className="mt-1 min-h-10 text-sm text-gray-500">
                            {device.description || 'No description available'}
                        </p>

                        <div className="mt-4 border-t border-gray-100 pt-4 dark:border-gray-800">
                            <p className="text-xs text-gray-500">Current value</p>
                            <p className="mt-1 text-xl font-bold">
                                {formatValue(device.state?.value, device.unit)}
                            </p>

                            {device.device_id === 'salon_fan' && (
                                <div className="mt-4 flex gap-2">
                                    <button
                                        disabled={commandLoading}
                                        onClick={() =>
                                            handleCommand(device.device_id, { value: 'ON' })
                                        }
                                        className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                        Turn ON
                                    </button>

                                    <button
                                        disabled={commandLoading}
                                        onClick={() =>
                                            handleCommand(device.device_id, { value: 'OFF' })
                                        }
                                        className="rounded-lg bg-gray-200 px-4 py-2 text-sm font-medium text-gray-800 hover:bg-gray-300 dark:bg-gray-700 dark:text-white disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                        Turn OFF
                                    </button>
                                </div>
                            )}

                            {device.device_id === 'salon_rgb' && (
                                <div className="mt-4 space-y-3">
                                    <label className="block text-sm font-medium">
                                        Choose LED color
                                    </label>

                                    <div className="flex items-center gap-3">
                                        <input
                                            type="color"
                                            value={rgbColor}
                                            onChange={(event) => setRgbColor(event.target.value)}
                                            disabled={commandLoading}
                                            className="h-12 w-16 cursor-pointer rounded-lg border border-gray-300 bg-transparent disabled:cursor-not-allowed"
                                        />

                                        <span className="text-sm font-medium uppercase text-gray-600 dark:text-gray-300">
                                            {rgbColor}
                                        </span>
                                    </div>

                                    <button
                                        disabled={commandLoading}
                                        onClick={() => handleRgbCommand(device.device_id)}
                                        className="w-full rounded-lg bg-pink-600 px-4 py-2 text-sm font-medium text-white hover:bg-pink-700 disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                        {commandLoading ? 'Applying...' : 'Apply Color'}
                                    </button>
                                </div>
                            )}

                            {device.device_id === 'salon_buzzer' && (
                                <div className="mt-4 space-y-3">
                                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300">
                                        <div className="font-medium">
                                            Sensitive device — PIN required
                                        </div>
                                        <p className="mt-1 text-xs">
                                            Enter your approval PIN to control the buzzer.
                                        </p>
                                        {device.max_duration_s !== undefined && (
                                            <p className="mt-1 text-xs">
                                                Maximum configured duration: {device.max_duration_s} seconds
                                            </p>
                                        )}
                                    </div>

                                    <label className="block text-sm font-medium">
                                        Approval PIN
                                    </label>

                                    <input
                                        type="password"
                                        value={buzzerPin}
                                        onChange={(event) => setBuzzerPin(event.target.value)}
                                        placeholder="Enter PIN"
                                        autoComplete="off"
                                        disabled={commandLoading}
                                        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-200 dark:border-gray-700 dark:bg-gray-900 dark:text-white disabled:opacity-50"
                                    />

                                    <div className="flex gap-2">
                                        <button
                                            disabled={commandLoading || !buzzerPin.trim()}
                                            onClick={() =>
                                                handleBuzzerCommand(device.device_id, 'ON')
                                            }
                                            className="flex-1 rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                            {commandLoading ? 'Sending...' : 'Turn ON'}
                                        </button>

                                        <button
                                            disabled={commandLoading || !buzzerPin.trim()}
                                            onClick={() =>
                                                handleBuzzerCommand(device.device_id, 'OFF')
                                            }
                                            className="flex-1 rounded-lg bg-gray-200 px-4 py-2 text-sm font-medium text-gray-800 hover:bg-gray-300 dark:bg-gray-700 dark:text-white disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                            Turn OFF
                                        </button>
                                    </div>
                                </div>
                            )}


                            {device.device_id === 'salon_security' && (
                                <div className="mt-4 space-y-3">
                                    <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300">
                                        <div className="font-medium">
                                            Sensitive device — PIN required
                                        </div>
                                        <p className="mt-1 text-xs">
                                            Enter your approval PIN to change the security mode.
                                        </p>
                                    </div>

                                    <label className="block text-sm font-medium">
                                        Approval PIN
                                    </label>

                                    <input
                                        type="password"
                                        value={securityPin}
                                        onChange={(event) => setSecurityPin(event.target.value)}
                                        placeholder="Enter PIN"
                                        autoComplete="off"
                                        disabled={commandLoading}
                                        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 dark:border-gray-700 dark:bg-gray-900 dark:text-white disabled:opacity-50"
                                    />

                                    <div className="flex gap-2">
                                        <button
                                            disabled={commandLoading || !securityPin.trim()}
                                            onClick={() =>
                                                handleSecurityCommand(device.device_id, 'ARM')
                                            }
                                            className="flex-1 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                            ARM
                                        </button>

                                        <button
                                            disabled={commandLoading || !securityPin.trim()}
                                            onClick={() =>
                                                handleSecurityCommand(device.device_id, 'DISARM')
                                            }
                                            className="flex-1 rounded-lg bg-gray-200 px-4 py-2 text-sm font-medium text-gray-800 hover:bg-gray-300 dark:bg-gray-700 dark:text-white disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                            DISARM
                                        </button>
                                    </div>
                                </div>
                            )}

                            <div className="mt-3 flex items-center justify-between text-xs">
                                <span className="text-gray-500">
                                    Risk: {device.risk || 'Not specified'}
                                </span>

                                <span
                                    className={
                                        device.state?.stale
                                            ? 'font-medium text-amber-500'
                                            : 'font-medium text-emerald-500'
                                    }
                                >
                                    {device.state?.stale ? 'Stale' : 'Fresh'}
                                </span>
                            </div>

                            {device.state?.out_of_range && (
                                <p className="mt-2 text-xs font-medium text-red-500">
                                    Value outside allowed range
                                </p>
                            )}
                        </div>
                    </div>
                ))}
            </div>

            {!error && devices.length === 0 && (
                <p className="rounded-lg border border-gray-200 p-6 text-center text-gray-500 dark:border-gray-800">
                    No devices found.
                </p>
            )}
        </div>
    )
}
