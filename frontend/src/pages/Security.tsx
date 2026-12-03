
import { useEffect, useState } from 'react'
import {
    ShieldCheck,
    ShieldAlert,
    Activity,
    Zap,
    RefreshCw,
    AlertCircle,
} from 'lucide-react'
import { api } from '../services/api'

type Device = {
    device_id: string
    description?: string
    risk?: string
    unit?: string
    state?: {
        value: unknown
        updated_at?: string
        age_s?: number
        stale?: boolean
    }
}

function displayValue(value: unknown, unit?: string) {
    if (value === undefined || value === null) return 'No data'
    if (typeof value === 'boolean') return value ? 'Detected' : 'Clear'
    return `${value}${unit ? ` ${unit}` : ''}`
}

export default function Security() {
    const [devices, setDevices] = useState<Device[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    async function loadSecurityData() {
        try {
            setError('')
            const data = await api.getDevices() as { devices: Device[] }
            setDevices(data.devices ?? [])
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Could not load security data')
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        loadSecurityData()

        const interval = window.setInterval(loadSecurityData, 3000)
        return () => window.clearInterval(interval)
    }, [])

    function getDevice(deviceId: string) {
        return devices.find((device) => device.device_id === deviceId)
    }

    const security = getDevice('salon_security')
    const shock = getDevice('salon_shock')
    const tilt = getDevice('salon_tilt')
    const buzzer = getDevice('salon_buzzer')

    const isArmed = security?.state?.value === 'ARMED'
    const shockDetected = shock?.state?.value === true

    if (loading) {
        return <p className="text-gray-500">Loading security data...</p>
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold">Security Center</h2>
                    <p className="mt-1 text-sm text-gray-500">
                        Monitor guard mode, sensors and alarm status
                    </p>
                </div>

                <button
                    onClick={loadSecurityData}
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

            {!error && (
                <>
                    <div className={`rounded-xl border p-6 ${
                        isArmed
                            ? 'border-emerald-300 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950'
                            : 'border-gray-200 bg-white dark:border-gray-800 dark:bg-[#111827]'
                    }`}>
                        <div className="flex items-center gap-4">
                            <div className={`rounded-xl p-4 ${
                                isArmed
                                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300'
                                    : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300'
                            }`}>
                                {isArmed
                                    ? <ShieldCheck size={32} />
                                    : <ShieldAlert size={32} />
                                }
                            </div>

                            <div>
                                <p className="text-sm text-gray-500">Guard mode</p>
                                <h3 className="text-2xl font-bold">
                                    {security?.state?.value === undefined
                                        ? 'Unknown'
                                        : String(security.state.value)}
                                </h3>
                                <p className="mt-1 text-sm text-gray-500">
                                    {isArmed
                                        ? 'Security monitoring is active.'
                                        : 'Security monitoring is not armed.'}
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-[#111827]">
                            <div className="flex items-center justify-between">
                                <h3 className="font-semibold">Shock Detection</h3>
                                <Zap className="text-amber-500" size={22} />
                            </div>
                            <p className={`mt-4 text-xl font-bold ${
                                shockDetected ? 'text-red-500' : 'text-emerald-500'
                            }`}>
                                {displayValue(shock?.state?.value)}
                            </p>
                            <p className="mt-1 text-sm text-gray-500">
                                {shockDetected
                                    ? 'A shock event has been detected.'
                                    : 'No shock currently detected.'}
                            </p>
                        </div>

                        <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-[#111827]">
                            <div className="flex items-center justify-between">
                                <h3 className="font-semibold">Tilt Monitoring</h3>
                                <Activity className="text-purple-500" size={22} />
                            </div>
                            <p className="mt-4 text-xl font-bold">
                                {displayValue(tilt?.state?.value, tilt?.unit)}
                            </p>
                            <p className="mt-1 text-sm text-gray-500">
                                Current angle from vertical
                            </p>
                        </div>

                        <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-[#111827]">
                            <div className="flex items-center justify-between">
                                <h3 className="font-semibold">Buzzer</h3>
                                <Zap className="text-amber-500" size={22} />
                            </div>
                            <p className="mt-4 text-xl font-bold">
                                {displayValue(buzzer?.state?.value)}
                            </p>
                            <p className="mt-1 text-sm text-gray-500">
                                Alarm actuator status
                            </p>
                        </div>
                    </div>

                    <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-[#111827]">
                        <h3 className="font-semibold">Security Overview</h3>
                        <p className="mt-1 text-sm text-gray-500">
                            Live readings from the security-related devices
                        </p>

                        <div className="mt-4 divide-y divide-gray-100 dark:divide-gray-800">
                            {[security, shock, tilt, buzzer].map((device) => (
                                <div
                                    key={device?.device_id ?? 'missing'}
                                    className="flex flex-wrap items-center justify-between gap-2 py-3"
                                >
                                    <div>
                                        <p className="text-sm font-medium">
                                            {device?.device_id ?? 'Device unavailable'}
                                        </p>
                                        <p className="text-xs text-gray-500">
                                            {device?.description ?? 'No device information'}
                                        </p>
                                    </div>

                                    <span className="text-sm font-semibold">
                                        {device
                                            ? displayValue(device.state?.value, device.unit)
                                            : 'Unavailable'}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                </>
            )}
        </div>
    )
}
