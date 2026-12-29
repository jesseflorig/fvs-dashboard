export type PresenceStatus = 'home' | 'away' | 'unknown'

export interface Person {
  id: string
  name: string
  avatarUrl: string
  status: PresenceStatus
}
