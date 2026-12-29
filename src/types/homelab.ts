export interface PrometheusSample {
  metric: Record<string, string>
  value: [number, string]
}

export interface PrometheusResponse {
  status: 'success' | 'error'
  data?: { resultType: string; result: PrometheusSample[] }
  error?: string
}

export interface ResourceUsage {
  cpu: number | null // fraction 0–1
  memory: number | null
  disk: number | null
}

export interface NodeStatus extends ResourceUsage {
  name: string
  ready: boolean
}

export interface ComputerStatus extends ResourceUsage {
  name: string
  online: boolean | null // null when monitoring cannot tell
}

export interface FiringAlert {
  name: string
  severity: string
  target: string | null
  startedAt: number // milliseconds since 1970
}

export interface HomelabSnapshot {
  computers: ComputerStatus[]
  nodes: NodeStatus[]
  alerts: FiringAlert[]
  /** Watchdog always fires when alerting works, so its absence is a fault. */
  watchdogFiring: boolean
  fetchedAt: number
}
