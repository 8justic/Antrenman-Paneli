import React, { useEffect, useState } from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import LabApp from './lab/LabApp'
import { ThemeProvider } from './design-system'
import './design-system/global.css'

const labEnabled = import.meta.env.VITE_LAB_MODE !== 'false'

function getHash() {
  return window.location.hash.replace(/^#\//, '')
}

function LabDisabled() {
  return (
    <main className="app-shell">
      <section className="app-message" role="status">
        <h1>Lab modu kapalı</h1>
        <p>
          Deneysel analiz ekranı bu derlemede devre dışı. Açmak için
          <code> VITE_LAB_MODE=true </code>
          ile yeniden derleyin.
        </p>
        <a className="primary-button" href="#/">Panele dön</a>
      </section>
    </main>
  )
}

function Root() {
  const [hash, setHash] = useState(getHash())
  const isLabRoute = hash === 'lab'

  useEffect(() => {
    const handler = () => setHash(window.location.hash.replace(/^#\//, ''))
    window.addEventListener('hashchange', handler)
    return () => window.removeEventListener('hashchange', handler)
  }, [])

  if (!isLabRoute) return <App />
  if (!labEnabled) return <LabDisabled />
  return <LabApp />
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ThemeProvider
      initialColorMode="light"
      persistColorMode={true}
      storageKey="fitness-dashboard-color-mode"
    >
      <Root />
    </ThemeProvider>
  </React.StrictMode>,
)