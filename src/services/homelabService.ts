import type { HomelabSnapshot } from '../types/homelab'

const TIMEOUT_MS = 12_000 // the gateway gives Prometheus 8 seconds

/** Cluster status, which the gateway reads from Prometheus. */
export const homelabService = {
  async getSnapshot(): Promise<HomelabSnapshot> {
    const response = await fetch('/api/homelab', { signal: AbortSignal.timeout(TIMEOUT_MS) }).catch(() => {
      throw new Error('the gateway did not answer')
    })
    if (response.status === 502) throw new Error('Prometheus did not return usable data')
    if (!response.ok) throw new Error(`the gateway returned HTTP ${response.status}`)
    return (await response.json()) as HomelabSnapshot
  },
}
