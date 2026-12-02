import React, { useState, useEffect } from 'react'
import CollapsibleSidebar from './CollapsibleSidebar'
import TopBar from './TopBar'
import ResponsiveGrid from './ResponsiveGrid'
import { useResponsiveBreakpoint } from '../hooks/useResponsiveBreakpoint'
import './DashboardShell.css'

const VIEWS = [
  { id: 'overview', label: 'Genel Bakış', icon: '📊', default: true },
  { id: 'analytics', label: 'Analitik', icon: '📈' },
  { id: 'calendar', label: 'Takvim', icon: '📅' },
  { id: 'activities', label: 'Etkinlikler', icon: '🏃' },
  { id: 'settings', label: 'Ayarlar', icon: '⚙' },
]

function DashboardShell({ 
  children, 
  user, 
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
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [activeView, setActiveView] = useState('overview')
  const breakpoint = useResponsiveBreakpoint()
  const isMobile = breakpoint === 'mobile'

  // Mobile'de sidebar default kapalı
  useEffect(() => {
    setSidebarOpen(!isMobile)
  }, [isMobile])

  return (
    <div className="dashboard-shell" data-breakpoint={breakpoint}>
      <aside
        className={`sidebar ${sidebarOpen ? 'open' : 'closed'} ${isMobile ? 'mobile' : ''}`}
        aria-label="Ana navigasyon"
      >
        <CollapsibleSidebar
          isOpen={sidebarOpen}
          onToggle={() => setSidebarOpen(!sidebarOpen)}
          activeView={activeView}
          onViewChange={setActiveView}
          views={VIEWS}
          user={user}
        />
      </aside>

      <div className="main-content">
        <TopBar
          onMenuToggle={() => setSidebarOpen(!sidebarOpen)}
          sidebarOpen={sidebarOpen}
          isMobile={isMobile}
          onSync={onSync}
          onSettings={onSettings}
          onRefresh={onRefresh}
          loading={loading}
          fetchedAt={fetchedAt}
          activeProvider={activeProvider}
          connectedProviders={connectedProviders}
          onSwitchProvider={onSwitchProvider}
          lastSync={lastSync}
          isSyncing={isSyncing}
          rateLimited={rateLimited}
          rateLimitReset={rateLimitReset}
          showProviderManager={showProviderManager}
          setShowProviderManager={setShowProviderManager}
        />

        <main className="content-area" role="main">
          <ResponsiveGrid breakpoint={breakpoint}>
            {children}
          </ResponsiveGrid>
        </main>
      </div>

      {isMobile && sidebarOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}
    </div>
  )
}
