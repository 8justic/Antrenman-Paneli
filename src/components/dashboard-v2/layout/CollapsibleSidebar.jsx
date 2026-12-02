import React from 'react'
import ProviderBadge from '../../ProviderBadge'
import ProviderDropdown from '../../ProviderDropdown'
import SyncButton from '../../SyncButton'
import './CollapsibleSidebar.css'

const NAV_GROUPS = [
  {
    label: 'Ana Sayfa',
    items: [
      { id: 'overview', label: 'Genel Bakış', icon: '📊', badge: null },
      { id: 'analytics', label: 'Analitik', icon: '📈', badge: null },
    ],
  },
  {
    label: 'Antrenman',
    items: [
      { id: 'calendar', label: 'Takvim', icon: '📅', badge: null },
      { id: 'activities', label: 'Etkinlikler', icon: '🏃', badge: null },
    ],
  },
  {
    label: 'Ayarlar',
    items: [
      { id: 'settings', label: 'Ayarlar', icon: '⚙', badge: null },
    ],
  },
]

function CollapsibleSidebar({
  isOpen,
  onToggle,
  activeView,
  onViewChange,
  views = NAV_GROUPS,
  user,
}) {
  return (
    <aside className={`collapsible-sidebar ${isOpen ? 'open' : 'closed'}`} aria-label="Ana navigasyon">
      {/* Header */}
      <header className="sidebar-header">
        <a href="#" className="sidebar-brand" aria-label="Antrenman Paneli - Ana Sayfa">
          <span className="sidebar-brand-icon" aria-hidden="true">🏃</span>
          <span className="sidebar-brand-text">Antrenman Paneli</span>
        </a>
        <button
          className="sidebar-close"
          onClick={onToggle}
          aria-label={isOpen ? 'Menüyü kapat' : 'Menüyü aç'}
          aria-expanded={isOpen}
        >
          {isOpen ? '✕' : '☰'}
        </button>
      </header>

      {/* Navigation */}
      <nav className="sidebar-nav" aria-label="Sayfa navigasyonu">
        {views.map(group => (
          <div key={group.id} className="sidebar-nav-group">
            {group.label && !isOpen ? null : (
              <span className="sidebar-nav-label">{group.label}</span>
            )}
            <ul className="sidebar-nav-list" role="list">
              {group.items.map(item => (
                <li key={item.id}>
                  <button
                    className={`sidebar-nav-item ${activeView === item.id ? 'active' : ''}`}
                    onClick={() => onViewChange(item.id)}
                    aria-current={activeView === item.id ? 'page' : undefined}
                    aria-label={item.label}
                    title={isOpen ? undefined : item.label}
                  >
                    <span className="sidebar-nav-icon" aria-hidden="true">{item.icon}</span>
                    <span className="sidebar-nav-text">{item.label}</span>
                    {item.badge && (
                      <span className="sidebar-nav-badge">{item.badge}</span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      {/* User Section */}
      {user && (
        <div className="sidebar-user">
          <div className="sidebar-user-info">
            <div className="sidebar-user-avatar" aria-hidden="true">
              {user.name?.charAt(0).toUpperCase() || 'S'}
            </div>
            <div>
              <div className="sidebar-user-name">{user.name || 'Sporcu'}</div>
              {user.provider && (
                <div className="sidebar-user-provider">{user.provider}</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="sidebar-footer">
        <div className="sidebar-version">
          v1.2.2 · <a href="#" className="sidebar-link">Gizlilik</a> · <a href="#" className="sidebar-link">Yardım</a>
        </div>
      </footer>
    </aside>
  )
}
