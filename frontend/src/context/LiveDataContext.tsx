
import {
    createContext,
    useContext,
    useEffect,
    useState,
    type ReactNode,
} from 'react'
import { api } from '../services/api'

type DeviceState = {
    value: unknown
    updated_at?: string
    age_s?: number
    stale?: boolean
    out_of_range?: boolean
}

export type Device = {
    max_duration_s?: number
    device_id: string
    kind: 'sensor' | 'actuator'
    description?: string
    unit?: string
    risk?: string
    value_type?: string
    allowed_values?: string[]
    channels?: string[]
    state: DeviceState | null
}

type SecurityEvent = {
    ts: string
    device_id: string
    type: string
    value: number
    armed: boolean
}

type ApprovalEvent = {
    action_id: string
    device_id: string
    command: string
    status: string
    [key: string]: unknown
}

type AuditEvent = {
    ts: string
    origin: string
    action: string
    args: {
        [key: string]: unknown
    }
    status: string
    result_summary: string
}

type DevicesResponse = {
    node_status: string
    devices: Device[]
}

type LiveDataContextType = {
    auditEvents: AuditEvent[]
    simulated: boolean | null
    devicesLoaded: boolean
    devices: Device[]
    nodeStatus: string
    streamConnected: boolean
    securityEvents: SecurityEvent[]
    approvalEvents: ApprovalEvent[]
}

const LiveDataContext = createContext<LiveDataContextType | null>(null)

export function LiveDataProvider({ children }: { children: ReactNode }) {
    const [simulated, setSimulated] = useState<boolean | null>(null)
    const [devices, setDevices] = useState<Device[]>([])
    const [devicesLoaded, setDevicesLoaded] = useState(false)
    const [nodeStatus, setNodeStatus] = useState('unknown')
    const [streamConnected, setStreamConnected] = useState(false)
    const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([])
    const [securityEvents, setSecurityEvents] = useState<SecurityEvent[]>([])
    const [approvalEvents, setApprovalEvents] = useState<ApprovalEvent[]>([])


    useEffect(() => {
        let active = true

        // Load the initial device registry once.
        api.getDevices()
            .then((response) => {
                if (!active) return

                const data = response as DevicesResponse
                setDevices(data.devices ?? [])
                setNodeStatus(data.node_status ?? 'unknown')
            })
            .catch((error) => {
                console.error('Could not load devices:', error)
            })
            .finally(() => {
                if (active) setDevicesLoaded(true)
            })
        // Open one shared SSE connection.
        api.getHealth()
            .then((response) => {
                if (active) {
                    const health = response as { simulated: boolean }
                    setSimulated(health.simulated)
                }
            })
            .catch((error) => {
                console.error('Could not load system health:', error)
            })
        const source = new EventSource(api.getStreamUrl())

        source.onopen = () => {
            if (active) setStreamConnected(true)
        }

        source.onerror = () => {
            if (active) setStreamConnected(false)
        }

        source.addEventListener('node_status', (event) => {
            const data = JSON.parse((event as MessageEvent).data)

            if (active) {
                setNodeStatus(data.node_status ?? 'unknown')
            }
        })

        source.addEventListener('state', (event) => {
            const data = JSON.parse((event as MessageEvent).data)

            if (!active) return

            setDevices((current) =>
                current.map((device) =>
                    device.device_id === data.device_id
                        ? { ...device, state: data.state }
                        : device,
                ),
            )
        })

        source.addEventListener('security_event', (event) => {
            const data = JSON.parse((event as MessageEvent).data)

            if (!active) return

            setSecurityEvents((current) => [data, ...current].slice(0, 50))
        })

        source.addEventListener('approval', (event) => {
            const data = JSON.parse((event as MessageEvent).data)

            if (!active) return

            setApprovalEvents((current) => {
                const updated = current.filter(
                    (item) => item.action_id !== data.action_id,
                )

                return [data, ...updated].slice(0, 50)
            })
        })

        source.addEventListener('audit', (event) => {
            const data = JSON.parse((event as MessageEvent).data)

            if (!active) return

            setAuditEvents((current) => [data, ...current].slice(0, 50))
        })

        return () => {
            active = false
            source.close()
        }
    }, [])

    return (
        <LiveDataContext.Provider
            value={{
                simulated,
                devicesLoaded,
                devices,
                nodeStatus,
                streamConnected,
                securityEvents,
                approvalEvents,
                auditEvents,
            }}
        >
            {children}
        </LiveDataContext.Provider>
    )
}

export function useLiveData() {
    const context = useContext(LiveDataContext)

    if (!context) {
        throw new Error('useLiveData must be used inside LiveDataProvider')
    }

    return context
}
