// Raise the version when the shape of a saved answer changes, so older ones are not read.
const STORAGE_KEY = 'fvs-dashboard.lookups.v1'
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000

interface Entry {
  savedAt: number
  data: unknown
}

function load(getStorage: () => Storage): Map<string, Entry> {
  try {
    const saved = JSON.parse(getStorage().getItem(STORAGE_KEY) ?? '{}') as Record<string, Entry | null> | null
    return new Map(
      Object.entries(saved ?? {}).filter(
        (pair): pair is [string, Entry] => typeof pair[1]?.savedAt === 'number' && pair[1].data !== undefined,
      ),
    )
  } catch {
    return new Map() // storage is blocked or its contents are unreadable
  }
}

/** Nothing found may only mean a bad day for the source, so that is kept until the page reloads. */
const isFound = (data: unknown) => data !== null && !(Array.isArray(data) && data.length === 0)

/** Keeps answers in this browser for 30 days. */
export function createLookupCache(getStorage: () => Storage, now: () => number = Date.now) {
  const entries = load(getStorage)

  const isFresh = ({ savedAt }: Entry) => {
    const age = now() - savedAt
    return age >= 0 && age < MAX_AGE_MS
  }

  function save(key: string, data: unknown): void {
    entries.set(key, { savedAt: now(), data })
    for (const [id, entry] of entries) if (!isFresh(entry)) entries.delete(id)
    try {
      const found = [...entries].filter(([, entry]) => isFound(entry.data))
      getStorage().setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(found)))
    } catch {
      // The answer is still remembered until the page reloads.
    }
  }

  return {
    /** The saved answer, or a new one from `lookup`. An expired answer is used only if `lookup` fails. */
    async get<T>(key: string, lookup: () => Promise<T>): Promise<T> {
      const saved = entries.get(key)
      if (saved && isFresh(saved)) return saved.data as T
      try {
        const data = await lookup()
        save(key, data)
        return data
      } catch (error) {
        if (saved) return saved.data as T
        throw error
      }
    },
  }
}
