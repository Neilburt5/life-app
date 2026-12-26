import { useEffect } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'

/** "Listo sin conexión" is only news: it goes away by itself after this long. */
const OFFLINE_NOTICE_MS = 4000

export function UpdatePrompt() {
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW()

  useEffect(() => {
    if (!offlineReady || needRefresh) return
    const timer = window.setTimeout(() => setOfflineReady(false), OFFLINE_NOTICE_MS)
    return () => window.clearTimeout(timer)
  }, [offlineReady, needRefresh, setOfflineReady])

  if (!offlineReady && !needRefresh) return null

  return (
    <div className="banner" role="status">
      {needRefresh ? (
        <>
          <span>Nueva versión disponible</span>
          <button onClick={() => updateServiceWorker(true)}>Actualizar</button>
          <button className="secondary" onClick={() => setNeedRefresh(false)}>
            Luego
          </button>
        </>
      ) : (
        <>
          <span>Listo para usar sin conexión</span>
          <button className="secondary" onClick={() => setOfflineReady(false)}>
            OK
          </button>
        </>
      )}
    </div>
  )
}
