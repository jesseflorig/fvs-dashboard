export interface PrometheusSample {
  metric: Record<string, string>
  value: [number, string]
}

export interface PrometheusResponse {
  status: 'success' | 'error'
  data?: { resultType: string; result: PrometheusSample[] }
  error?: string
}

export interface NodeStatus {
  name: string
  ready: boolean
  cpu: number | null // fraction 0–1
  memory: number | null
  disk: number | null
}

export interface FiringAlert {
  name: string
  severity: string
  target: string | null
}

export interface HomelabSnapshot {
  nodes: NodeStatus[]
  alerts: FiringAlert[]
  /** Watchdog always fires when alerting works, so its absence is a fault. */
  watchdogFiring: boolean
  volumesHealthy: number
  volumesUnhealthy: number
  targetsUp: number
  targetsTotal: number
  fetchedAt: number
}
