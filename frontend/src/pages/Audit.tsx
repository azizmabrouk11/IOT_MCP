
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
    RefreshCw,
    FileText,
    CheckCircle,
    XCircle,
    AlertCircle,
    Clock,
} from 'lucide-react'
import { api } from '../services/api'
import { useLiveData } from '../context/LiveDataContext'

type AuditEntry = {
    ts: string
    origin: string
    action: string
    args: {
        device_id?: string
        device?: string
        command?: string
        value?: string
        action_id?: string
        r?: number
        g?: number
        b?: number
        [key: string]: unknown
    }
    status: string
    result_summary: string
}

function getAuditKey(entry: AuditEntry) {
    return [
        entry.ts,
        entry.origin,
        entry.action,
        JSON.stringify(entry.args ?? {}),
        entry.status,
        entry.result_summary,
    ].join('|')
}

export default function Audit() {
    const { auditEvents } = useLiveData()

    const [historicalEntries, setHistoricalEntries] = useState<AuditEntry[]>([])
    const [loading, setLoading] = useState(true)
    const [refreshing, setRefreshing] = useState(false)
    const [error, setError] = useState('')
    const [deviceFilter, setDeviceFilter] = useState('all')

    const loadAudit = useCallback(async (manual = false) => {
        if (manual) {
            setRefreshing(true)
        }

        try {
            setError('')

            const data = await api.getAudit() as AuditEntry[]

            setHistoricalEntries(Array.isArray(data) ? data : [])
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : 'Failed to load audit log'
            )
        } finally {
            setLoading(false)
            setRefreshing(false)
        }
    }, [])

    // Load existing audit records once.
    useEffect(() => {
        loadAudit()
    }, [loadAudit])

    // Combine historical REST records with live SSE records.
    const entries = useMemo(() => {
        const combined = new Map<string, AuditEntry>()

        for (const entry of historicalEntries) {
            combined.set(getAuditKey(entry), entry)
        }

        for (const entry of auditEvents) {
            combined.set(getAuditKey(entry), entry)
        }

        return Array.from(combined.values()).sort(
            (a, b) => new Date(b.ts).getTime() - new Date(a.ts).getTime()
        )
    }, [historicalEntries, auditEvents])

    const devices = Array.from(
        new Set(
            entries
                .map((entry) => entry.args?.device_id || entry.args?.device)
                .filter((device): device is string => Boolean(device))
        )
    )

    const filteredEntries = entries.filter((entry) => {
        const device = entry.args?.device_id || entry.args?.device

        return deviceFilter === 'all' || device === deviceFilter
    })

    const formatDate = (value?: string) => {
        if (!value) return 'Unknown date'

        const date = new Date(value)

        return Number.isNaN(date.getTime())
            ? 'Unknown date'
            : date.toLocaleString()
    }

    const getCommand = (args: AuditEntry['args']) => {
        if (args.command) return args.command
        if (args.value) return args.value

        if (
            args.r != null &&
            args.g != null &&
            args.b != null
        ) {
            return `RGB(${args.r}, ${args.g}, ${args.b})`
        }

        return 'N/A'
    }

    return (
        <div className="space-y-6">

            {/* Page header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-white">
                        Audit Log
                    </h1>

                    <p className="mt-1 text-sm text-slate-400">
                        Track approvals, decisions and device actions
                    </p>
                </div>

                <button
                    onClick={() => loadAudit(true)}
                    disabled={refreshing}
                    className="flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800 disabled:opacity-50"
                >
                    <RefreshCw size={16} />
                    {refreshing ? 'Refreshing...' : 'Refresh'}
                </button>
            </div>

            {/* Error message */}
            {error && (
                <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-red-400">
                    <AlertCircle size={18} />
                    {error}
                </div>
            )}

            {/* Statistics */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
                    <p className="text-sm text-slate-400">
                        Total audit entries
                    </p>

                    <p className="mt-2 text-3xl font-bold text-white">
                        {entries.length}
                    </p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
                    <p className="text-sm text-slate-400">
                        Latest activity
                    </p>

                    <p className="mt-2 text-lg font-semibold text-white">
                        {entries.length > 0
                            ? 'Activity recorded'
                            : 'No activity yet'}
                    </p>
                </div>
            </div>

            {/* Activity records */}
            <div className="rounded-xl border border-slate-800 bg-slate-900">

                {/* Section header and device filter */}
                <div className="border-b border-slate-800 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <h2 className="font-semibold text-white">
                                Activity records
                            </h2>

                            <p className="mt-1 text-sm text-slate-400">
                                Security and device activity history
                            </p>
                        </div>

                        <select
                            value={deviceFilter}
                            onChange={(e) => setDeviceFilter(e.target.value)}
                            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
                        >
                            <option value="all">All devices</option>

                            {devices.map((device) => (
                                <option key={device} value={device}>
                                    {device}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* Loading state */}
                {loading ? (
                    <div className="p-8 text-center text-slate-400">
                        Loading audit records...
                    </div>

                ) : filteredEntries.length === 0 ? (

                    /* Empty state */
                    <div className="p-10 text-center">
                        <FileText
                            size={36}
                            className="mx-auto text-slate-600"
                        />

                        <p className="mt-3 font-medium text-white">
                            No audit records
                        </p>

                        <p className="mt-1 text-sm text-slate-400">
                            No activity found for this device.
                        </p>
                    </div>

                ) : (

                    /* Audit entries */
                    <div className="divide-y divide-slate-800">
                        {filteredEntries.map((entry, index) => {
                            const status = entry.status || ''

                            const successful = [
                                'approved',
                                'executed',
                                'success',
                                'ok',
                            ].includes(status.toLowerCase())

                            const failed = [
                                'denied',
                                'error',
                                'failed',
                                'rate_limited',
                            ].includes(status.toLowerCase())

                            return (
                                <div
                                    key={`${getAuditKey(entry)}-${index}`}
                                    className="p-5"
                                >
                                    <div className="flex flex-wrap items-start justify-between gap-3">

                                        <div>
                                            <h3 className="font-medium text-white">
                                                {entry.action || 'Device activity'}
                                            </h3>

                                            <p className="mt-1 text-sm text-slate-400">
                                                Device:{' '}
                                                {entry.args?.device_id ||
                                                    entry.args?.device ||
                                                    'N/A'}
                                            </p>

                                            <p className="mt-1 text-sm text-slate-400">
                                                Command:{' '}
                                                {getCommand(entry.args)}
                                            </p>

                                            <p className="mt-1 text-xs text-slate-500">
                                                Actor: {entry.origin || 'System'}
                                            </p>
                                        </div>

                                        <span
                                            className={`flex items-center gap-1 rounded-full px-3 py-1 text-xs ${
                                                successful
                                                    ? 'bg-emerald-500/10 text-emerald-400'
                                                    : failed
                                                        ? 'bg-red-500/10 text-red-400'
                                                        : 'bg-slate-700 text-slate-300'
                                            }`}
                                        >
                                            {successful ? (
                                                <CheckCircle size={14} />
                                            ) : failed ? (
                                                <XCircle size={14} />
                                            ) : (
                                                <Clock size={14} />
                                            )}

                                            {status || 'Recorded'}
                                        </span>
                                    </div>

                                    <p className="mt-3 text-xs text-slate-500">
                                        {formatDate(entry.ts)}
                                    </p>
                                </div>
                            )
                        })}
                    </div>
                )}
            </div>
        </div>
    )
}
