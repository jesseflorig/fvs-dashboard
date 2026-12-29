import carolyn from '../assets/avatars/carolyn.jpg'
import hank from '../assets/avatars/hank.jpg'
import jesse from '../assets/avatars/jesse.jpg'
import type { Person } from '../types/presence'

export const samplePeople: Person[] = [
  { id: 'jesse', name: 'Jesse', avatarUrl: jesse, status: 'away' },
  { id: 'carolyn', name: 'Carolyn', avatarUrl: carolyn, status: 'home' },
  { id: 'hank', name: 'Hank', avatarUrl: hank, status: 'home' },
]
