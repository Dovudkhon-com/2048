import { useEffect, useState } from 'react'
import { Download, WifiOff } from 'lucide-react'

type InstallEvent = Event & { prompt: () => Promise<unknown> }

export function useInstall() {
  const [prompt, setPrompt] = useState<InstallEvent | null>(null)
  const [offline, setOffline] = useState(false)
  const [installed, setInstalled] = useState(() => matchMedia('(display-mode: standalone)').matches)
  useEffect(() => {
    function offer(event: Event) {
      event.preventDefault()
      setPrompt(event as InstallEvent)
    }
    function done() {
      setPrompt(null)
      setInstalled(true)
    }
    window.addEventListener('beforeinstallprompt', offer)
    window.addEventListener('appinstalled', done)
    if (import.meta.env.PROD && 'serviceWorker' in navigator && location.protocol !== 'file:') {
      navigator.serviceWorker
        .register('./sw.js')
        .then(() => navigator.serviceWorker.ready)
        .then(() => setOffline(true))
        .catch(() => setOffline(false))
    }
    return () => {
      window.removeEventListener('beforeinstallprompt', offer)
      window.removeEventListener('appinstalled', done)
    }
  }, [])
  return {
    offline,
    installed,
    install: prompt
      ? async () => {
          setPrompt(null)
          try {
            await prompt.prompt()
          } catch {
            /* Browser menu remains available. */
          }
        }
      : null,
  }
}

export function Install({ offline, installed, install }: ReturnType<typeof useInstall>) {
  return (
    <div className="install">
      {offline && (
        <small>
          <WifiOff />
          Ready to play offline
        </small>
      )}
      {!installed &&
        (install ? (
          <button onClick={install}>
            <Download />
            Install 2048
          </button>
        ) : (
          <details>
            <summary>Install 2048</summary>
            <small>
              Open your browser menu and choose Install app or Add to Home Screen. On iPhone or
              iPad, use Share in Safari and choose Add to Home Screen.
            </small>
          </details>
        ))}
    </div>
  )
}
