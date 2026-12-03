
import { useEffect, useState } from 'react'
import {
    ShieldCheck,
    RefreshCw,
    AlertCircle,
    CheckCircle,
    XCircle,
    Clock,
} from 'lucide-react'
import { api } from '../services/api'

type Approval = {
    action_id: string
    device_id: string
    command: string
    status: string
    origin?: string
    created_at?: string
    expires_at?: string
    result?: {
        status?: string
        error?: string
        note?: string
    }
}

export default function Approvals() {
    const [approvals, setApprovals] = useState<Approval[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [pins, setPins] = useState<Record<string, string>>({})
    const [busyAction, setBusyAction] = useState('')
    const [actionMessage, setActionMessage] = useState('')

    const loadApprovals = async () => {
        try {
            setError('')
            const data = await api.getApprovals() as Approval[]
            setApprovals(data)
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to load approvals')
        } finally {
            setLoading(false)
        }
    }

    const decideApproval = async (
        actionId: string,
        decision: 'approve' | 'deny'
    ) => {
        const pin = pins[actionId]

        if (!pin) {
            setActionMessage('Please enter your PIN first.')
            return
        }

        try {
            setBusyAction(actionId)
            setActionMessage('')
            setError('')

            await api.decideApproval(actionId, decision, pin)

            setPins(previous => ({
                ...previous,
                [actionId]: '',
            }))

            setActionMessage(
                decision === 'approve'
                    ? 'Approval decision submitted successfully.'
                    : 'Request denied successfully.'
            )

            await loadApprovals()
        } catch (err) {
            setActionMessage(
                err instanceof Error ? err.message : 'Could not process the decision.'
            )
        } finally {
            setBusyAction('')
        }
    }

    useEffect(() => {
        loadApprovals()

        const interval = setInterval(loadApprovals, 3000)
        return () => clearInterval(interval)
    }, [])

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-white">Approvals</h1>
                    <p className="mt-1 text-sm text-slate-400">
                        Review and authorize sensitive device actions
                    </p>
                </div>

                <button
                    onClick={loadApprovals}
                    className="flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
                >
                    <RefreshCw size={16} />
                    Refresh
                </button>
            </div>

            {error && (
                <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-red-400">
                    <AlertCircle size={18} />
                    {error}
                </div>
            )}

            {actionMessage && (
                <div className="rounded-lg border border-slate-700 bg-slate-800 p-3 text-sm text-slate-300">
                    {actionMessage}
                </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
                    <p className="text-sm text-slate-400">Total requests</p>
                    <p className="mt-2 text-3xl font-bold text-white">
                        {approvals.length}
                    </p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
                    <p className="text-sm text-slate-400">Pending</p>
                    <p className="mt-2 text-3xl font-bold text-amber-400">
                        {approvals.filter(a => a.status === 'pending').length}
                    </p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
                    <p className="text-sm text-slate-400">Other statuses</p>
                    <p className="mt-2 text-3xl font-bold text-slate-300">
                        {approvals.filter(a => a.status !== 'pending').length}
                    </p>
                </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900">
                <div className="border-b border-slate-800 p-5">
                    <h2 className="font-semibold text-white">Approval requests</h2>
                    <p className="mt-1 text-sm text-slate-400">
                        Sensitive actions requiring human confirmation
                    </p>
                </div>

                {loading ? (
                    <div className="p-8 text-center text-slate-400">
                        Loading approval requests...
                    </div>
                ) : approvals.length === 0 ? (
                    <div className="p-10 text-center">
                        <ShieldCheck size={36} className="mx-auto text-slate-600" />
                        <p className="mt-3 font-medium text-white">No approval requests</p>
                        <p className="mt-1 text-sm text-slate-400">
                            There are currently no actions waiting for approval.
                        </p>
                    </div>
                ) : (
                    <div className="divide-y divide-slate-800">
                        {approvals.map(approval => (
                            <div key={approval.action_id} className="p-5">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div>
                                        <h3 className="font-medium text-white">
                                            {approval.device_id}
                                        </h3>
                                        <p className="mt-1 text-sm text-slate-400">
                                            {approval.command}
                                        </p>
                                        <p className="mt-2 text-xs text-slate-500">
                                            ID: {approval.action_id}
                                        </p>
                                    </div>

                                    <span className={`rounded-full px-3 py-1 text-xs font-medium ${
                                        approval.status === 'pending'
                                            ? 'bg-amber-500/10 text-amber-400'
                                            : 'bg-slate-700 text-slate-300'
                                    }`}>
                                        {approval.status}
                                    </span>
                                </div>

                                {approval.status === 'pending' && (
                                    <div className="mt-4 space-y-3">
                                        <div className="flex items-center gap-2 text-xs text-amber-400">
                                            <Clock size={14} />
                                            Waiting for human decision
                                        </div>

                                        <input
                                            type="password"
                                            inputMode="numeric"
                                            placeholder="Enter approval PIN"
                                            value={pins[approval.action_id] || ''}
                                            onChange={e => setPins(previous => ({
                                                ...previous,
                                                [approval.action_id]: e.target.value,
                                            }))}
                                            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
                                        />

                                        <div className="flex flex-wrap gap-2">
                                            <button
                                                onClick={() => decideApproval(approval.action_id, 'approve')}
                                                disabled={busyAction === approval.action_id}
                                                className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
                                            >
                                                <CheckCircle size={16} />
                                                Approve
                                            </button>

                                            <button
                                                onClick={() => decideApproval(approval.action_id, 'deny')}
                                                disabled={busyAction === approval.action_id}
                                                className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500 disabled:opacity-50"
                                            >
                                                <XCircle size={16} />
                                                Deny
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    )
}
