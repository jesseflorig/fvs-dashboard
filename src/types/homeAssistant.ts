export interface Entity {
  state: string
  attributes: Record<string, unknown>
}

export type HomeAssistantStatus = 'signed-out' | 'connecting' | 'connected' | 'unreachable'

export interface HomeAssistantState {
  status: HomeAssistantStatus
  /** Only the entities the dashboard asked for. Out of date unless the status is connected. */
  entities: Readonly<Record<string, Entity | undefined>>
}

export interface ServiceCall {
  domain: string
  service: string
  entityId: string
  data?: Record<string, unknown>
}

export interface HomeAssistant {
  getState(): HomeAssistantState
  subscribe(listener: () => void): () => void
  callService(call: ServiceCall): Promise<void>
  signIn(): void
  signOut(): Promise<void>
}
