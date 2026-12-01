import { type GoogleOAuthConfig } from './types'

const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client'
const GAPI_SCRIPT_URL = 'https://apis.google.com/js/api.js'
const DRIVE_FILE_SCOPE = 'https://www.googleapis.com/auth/drive.file'

interface GisTokenResponse {
  access_token?: string
  expires_in?: number
}

interface GisErrorResponse {
  type?: string
}

interface GisTokenClient {
  requestAccessToken: (overrideConfig?: {
    prompt?: '' | 'consent' | 'select_account'
  }) => void
}

interface GooglePickerWindow extends Window {
  google?: {
    accounts?: {
      oauth2?: {
        initTokenClient: (config: {
          client_id: string
          scope: string
          callback: (res: GisTokenResponse) => void
          error_callback: (err: GisErrorResponse) => void
        }) => GisTokenClient
      }
    }
    picker?: {
      Action: { PICKED: string }
      Response: { ACTION: string; DOCUMENTS: string }
      Document: { ID: string; NAME: string }
      ViewId: { DOCS: string }
      DocsViewMode: { LIST: string }
      DocsView: new (viewId: string) => {
        setQuery: (q: string) => unknown
        setMode: (mode: string) => unknown
      }
      PickerBuilder: new () => {
        setAppId: (id: string) => unknown
        setOAuthToken: (token: string) => unknown
        setDeveloperKey: (key: string) => unknown
        addView: (view: unknown) => unknown
        setCallback: (cb: (data: Record<string, unknown>) => void) => unknown
        build: () => { setVisible: (visible: boolean) => void }
      }
    }
  }
  gapi?: {
    load: (module: string, cb: () => void) => void
  }
}

const loadedScripts = new Map<string, Promise<void>>()

function loadExternalScript(src: string): Promise<void> {
  const existing = loadedScripts.get(src)
  if (existing) return existing
  const promise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = src
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => {
      loadedScripts.delete(src)
      reject(new Error(`Failed to load ${src}`))
    }
    document.head.appendChild(script)
  })
  loadedScripts.set(src, promise)
  return promise
}

export async function requestGoogleAccessToken(
  config: GoogleOAuthConfig,
  promptMode: '' | 'consent' | 'select_account' = 'select_account'
): Promise<{ accessToken: string; expiresAt: number }> {
  if (!config.clientId) {
    throw new Error(
      'Google OAuth Client ID is not configured. Add it in Settings → Security & Cloud.'
    )
  }
  await loadExternalScript(GIS_SCRIPT_URL)
  const win = window as GooglePickerWindow
  const oauth2 = win.google?.accounts?.oauth2
  if (!oauth2) {
    throw new Error('Google Identity Services did not initialize.')
  }

  return await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error('Google sign-in timed out. Please try again.'))
    }, 90_000)

    const client = oauth2.initTokenClient({
      client_id: config.clientId,
      scope: DRIVE_FILE_SCOPE,
      callback: (res) => {
        clearTimeout(timeout)
        if (!res.access_token) {
          reject(new Error('Google sign-in did not return an access token.'))
          return
        }
        const expiresIn = Number(res.expires_in ?? 3600)
        resolve({
          accessToken: res.access_token,
          expiresAt: Date.now() + expiresIn * 1000,
        })
      },
      error_callback: (err) => {
        clearTimeout(timeout)
        reject(
          new Error(
            err.type === 'popup_failed_to_open'
              ? 'Sign-in popup was blocked. Allow popups for this site and retry.'
              : 'Google sign-in was cancelled.'
          )
        )
      },
    })

    client.requestAccessToken({ prompt: promptMode })
  })
}

export async function pickDriveKdbxFile(
  accessToken: string,
  config: GoogleOAuthConfig
): Promise<{ id: string; name: string } | null> {
  if (!config.apiKey || !config.appId) {
    throw new Error(
      'Google Picker App ID and API Key must be configured in Settings → Security & Cloud.'
    )
  }
  await loadExternalScript(GAPI_SCRIPT_URL)
  const win = window as GooglePickerWindow
  if (!win.gapi) {
    throw new Error('Google API script did not load.')
  }

  await new Promise<void>((resolve) => {
    win.gapi!.load('picker', () => resolve())
  })

  const pickerApi = win.google?.picker
  if (!pickerApi) {
    throw new Error('Google Picker API is unavailable.')
  }

  return await new Promise((resolve) => {
    const view = new pickerApi.DocsView(pickerApi.ViewId.DOCS)
    view.setQuery('kdbx')
    view.setMode(pickerApi.DocsViewMode.LIST)

    const builder = new pickerApi.PickerBuilder()
    builder.setAppId(config.appId)
    builder.setOAuthToken(accessToken)
    builder.setDeveloperKey(config.apiKey)
    builder.addView(view)
    builder.setCallback((data) => {
      const action = data[pickerApi.Response.ACTION]
      if (action === pickerApi.Action.PICKED) {
        const docs = data[pickerApi.Response.DOCUMENTS] as Array<
          Record<string, unknown>
        >
        const first = docs?.[0]
        if (first) {
          resolve({
            id: String(first[pickerApi.Document.ID]),
            name: String(first[pickerApi.Document.NAME]),
          })
          return
        }
      }
      if (action === 'cancel') {
        resolve(null)
      }
    })
    builder.build().setVisible(true)
  })
}
