import React from 'react'
import ProviderBadge from '../../../components/ProviderBadge'
import ProviderDropdown from '../../../components/ProviderDropdown'
import SyncButton from '../../../components/SyncButton'
import { formatTime } from '../../../utils/trainingAnalysis'
import './TopBar.css'

function TopBar({
  onMenuToggle,
  sidebarOpen,
  isMobile,
  onSync,
  onSettings,
  onRefresh,
  loading,
  fetchedAt,
  activeProvider,
  connectedProviders,
  onSwitchProvider,
  lastSync,
  isSyncing,
  rateLimited,
  rateLimitReset,
  showProviderManager,
  setShowProviderManager,
}) {
  return (
    <header className="top-bar" role="banner">
      <div className="top-bar-left">
        <button
          className="menu-toggle"
          onClick={onMenuToggle}
          aria-label={sidebarOpen ? 'Menüyü kapat' : 'Menüyü aç'}
          aria-expanded={sidebarOpen}
          aria-controls="sidebar"
        >
          <span aria-hidden="true">☰</span>
        </button>
        <h1 className="page-title">Antrenman Paneli</h1>
      </div>

      <div className="top-bar-right">
        {/* Sync Status */}
        <div className="sync-indicator" aria-live="polite" aria-atomic="true">
          <span className={`sync-dot ${loading ? 'syncing' : ''} ${rateLimited ? 'rate-limited' : ''}`} aria-hidden="true" />
          <span className="sync-text">
            {loading ? 'Yenileniyor…' : rateLimited ? 'Sınır aşıldı' : fetchedAt ? `Güncelleme ${formatTime(fetchedAt)}` : 'Canlı veri'}
          </span>
        </div>

        {/* Provider Controls (Desktop only - mobile in sidebar) */}
        {!isMobile && activeProvider && (
          <div className="provider-controls">
            <ProviderBadge provider={activeProvider} />
            <ProviderDropdown
              connectedProviders={connectedProviders}
              activeProvider={activeProvider}
              onSwitchProvider={onSwitchProvider}
            />
            <SyncButton
              onSync={onSync}
              isSyncing={isSyncing}
              lastSync={lastSync}
              rateLimited={rateLimited}
              rateLimitReset={rateLimitReset}
            />
          </div>
        )}

        {/* Readiness indicator would go here */}

        {/* Actions */}
        <div className="top-bar-actions">
          <button
            type="button"
            onClick={onSettings}
            className="btn btn-secondary"
            aria-label="Ayarlar"
          >
            ⚙
          </button>

          <button
            type="button"
            onClick={onRefresh}
            className="btn btn-secondary"
            disabled={loading}
            aria-label={loading ? 'Yenileniyor…' : 'Verileri yenile'}
          >
            {loading ? '⟳' : '🔄'}
          </button>

          {!isMobile && (
            <button
              type="button"
              onClick={() => setShowProviderManager(true)}
              className="btn btn-ghost"
              aria-label="Hesapları yönet"
            >
              ⚙ Hesaplar
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
