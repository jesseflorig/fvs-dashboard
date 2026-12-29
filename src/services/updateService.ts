const CHECK_MS = 60_000

/** True when a freshly fetched index.html no longer loads the script this page is running. */
export function isOutdated(html: string, runningScript: string): boolean {
  // Require a Vite entry script so an error page is never mistaken for a new version.
  return /<script[^>]+src="\/assets\//.test(html) && !html.includes(`"${runningScript}"`)
}

/**
 * Reload open dashboards after a deploy. Two checks in a row must see a new version, so the
 * reload waits until the rollout has replaced the servers that still have the old files.
 */
export function reloadWhenUpdated(runningScript: string): void {
  let outdatedChecks = 0
  setInterval(async () => {
    try {
      const response = await fetch('/index.html', { cache: 'no-store' })
      if (!response.ok) return
      outdatedChecks = isOutdated(await response.text(), runningScript) ? outdatedChecks + 1 : 0
      if (outdatedChecks >= 2) window.location.reload()
    } catch {
      // Offline or restarting. Keep the current page and try again.
    }
  }, CHECK_MS)
}
