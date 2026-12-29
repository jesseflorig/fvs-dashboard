import type { Person } from '../types/presence'
import { samplePeople } from '../data/people'

/** Sample stand-in until presence comes from Home Assistant. */
export const presenceService = {
  getPeople(): Person[] {
    return samplePeople
  },
}
