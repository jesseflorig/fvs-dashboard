const TOKEN_KEY = 'fvs-dashboard.home-assistant'
const STATE_KEY = 'fvs-dashboard.sign-in'
const TIMEOUT_MS = 10_000
const EXPIRY_MARGIN_MS = 60_000

/** Signing in again is the only way forward. Other errors are worth retrying. */
export class SignedOutError extends Error {}

interface TokenResponse {
  access_token: string
  expires_in: number
  refresh_token?: string
}

export interface Browser {
  getStorage: () => Storage
  getSession: () => Storage
  getUrl: () => string
  /** Leaves the dashboard. */
  open: (url: string) => void
  /** Changes the address without loading anything. */
  replaceUrl: (url: string) => void
  fetch: typeof fetch
}

/**
 * Signs in on Home Assistant's own page, so the dashboard never sees a password. Home Assistant
 * sends back a one-time code, which is exchanged for a token kept in this browser.
 */
export function createHomeAssistantAuth(baseUrl: string, browser: Browser, now: () => number = Date.now) {
  let refreshToken: string | null = null
  let access: { token: string; expiresAt: number } | null = null
  try {
    refreshToken = browser.getStorage().getItem(TOKEN_KEY)
  } catch {
    // Storage is blocked, so signing in lasts until the page reloads.
  }

  const clientId = () => `${new URL(browser.getUrl()).origin}/`

  function forget(): void {
    refreshToken = null
    access = null
    try {
      browser.getStorage().removeItem(TOKEN_KEY)
    } catch {
      // Nothing was saved.
    }
  }

  async function requestToken(grant: Record<string, string>): Promise<TokenResponse> {
    const response = await browser.fetch(`${baseUrl}/auth/token`, {
      method: 'POST',
      body: new URLSearchParams({ ...grant, client_id: clientId() }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (response.status === 400 || response.status === 403) throw new SignedOutError('Home Assistant refused the sign-in')
    if (!response.ok) throw new Error(`Home Assistant returned HTTP ${response.status}`)
    return (await response.json()) as TokenResponse
  }

  function keep({ access_token, expires_in }: TokenResponse): string {
    access = { token: access_token, expiresAt: now() + expires_in * 1000 - EXPIRY_MARGIN_MS }
    return access_token
  }

  return {
    signIn(): void {
      const state = crypto.randomUUID()
      browser.getSession().setItem(STATE_KEY, state)
      const query = new URLSearchParams({ response_type: 'code', client_id: clientId(), redirect_uri: clientId(), state })
      browser.open(`${baseUrl}/auth/authorize?${query}`)
    },

    /** Call once when the page loads. Does nothing unless Home Assistant just sent the user back. */
    async finishSignIn(): Promise<void> {
      const url = new URL(browser.getUrl())
      const code = url.searchParams.get('code')
      const state = url.searchParams.get('state')
      if (!code || !state) return
      browser.replaceUrl(url.pathname + url.hash) // the code must not stay in the address or history

      const expected = browser.getSession().getItem(STATE_KEY)
      browser.getSession().removeItem(STATE_KEY)
      // Anyone can link here with a code of their own. Only accept one this browser asked for.
      if (state !== expected) return

      const tokens = await requestToken({ grant_type: 'authorization_code', code })
      refreshToken = tokens.refresh_token ?? null
      keep(tokens)
      try {
        if (refreshToken) browser.getStorage().setItem(TOKEN_KEY, refreshToken)
      } catch {
        // Signing in lasts until the page reloads.
      }
    },

    async getAccessToken(): Promise<string> {
      if (!refreshToken) throw new SignedOutError('Not signed in')
      if (access && now() < access.expiresAt) return access.token
      const token = refreshToken
      try {
        return keep(await requestToken({ grant_type: 'refresh_token', refresh_token: token }))
      } catch (error) {
        if (error instanceof SignedOutError) forget()
        throw error
      }
    },

    forget,

    /** Forgets the sign-in here even if Home Assistant cannot be told. */
    async signOut(): Promise<void> {
      const token = refreshToken
      forget()
      if (!token) return
      await browser.fetch(`${baseUrl}/auth/revoke`, {
        method: 'POST',
        body: new URLSearchParams({ token }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
    },
  }
}

export type HomeAssistantAuth = ReturnType<typeof createHomeAssistantAuth>
