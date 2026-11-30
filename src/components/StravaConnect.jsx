import React, { useState, useEffect, useCallback } from 'react';
import PropTypes from 'prop-types';
import Button from './Button';

/**
 * Strava OAuth bağlantı bileşeni
 * Strava üzerinden aktivite senkronizasyonu sağlar
 */
function StravaConnect({
  authService,
  onConnected,
  onError,
  className = '',
}) {
  const [isConnecting, setIsConnecting] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState(null);

  // Auth state'i izle
  useEffect(() => {
    if (!authService) return;

    authService.getActiveProvider().then((provider) => {
      setIsConnected(provider === 'strava');
    }).catch(() => setIsConnected(false));

    const unsubscribe = authService.onAuthChange(() => {
      authService.getActiveProvider().then((provider) => {
        setIsConnected(provider === 'strava');
      }).catch(() => setIsConnected(false));
    });

    return unsubscribe;
  }, [authService]);

  const handleConnect = useCallback(async () => {
    if (!authService) {
      setError('Auth servisi yok');
      return;
    }

    setIsConnecting(true);
    setError(null);

    try {
      const authUrl = await authService.login('strava');
      if (authUrl) {
        window.location.href = authUrl;
      } else {
        setError('Strava yetkilendirme URL alınamadı');
      }
    } catch (err) {
      setError(err.message || 'Strava bağlantı hatası');
      onError?.(err);
    } finally {
      setIsConnecting(false);
    }
  }, [authService, onError]);

  const handleDisconnect = useCallback(async () => {
    if (!authService) return;

    setIsConnecting(true);
    try {
      await authService.logout('strava');
      setIsConnected(false);
      setError(null);
    } catch (err) {
      setError(err.message || 'Bağlantı kesilemedi');
    } finally {
      setIsConnecting(false);
    }
  }, [authService]);

  if (isConnected) {
    return (
      <div className={`strava-connect connected ${className}`}>
        <div className="strava-status connected">
          <span className="status-dot connected"></span>
          <span>Strava bağlı</span>
        </div>
        <Button
          variant="outline"
          onClick={handleDisconnect}
          disabled={isConnecting}
        >
          {isConnecting ? 'Kesiliyor…' : 'Bağlantıyı Kes'}
        </Button>
      </div>
    );
  }

  return (
    <div className={`strava-connect disconnected ${className}`}>
      <div className="strava-header">
        <div className="strava-logo">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="#FC4C02">
            <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm0 18.485c-4.552 0-8.252-3.42-8.764-7.868h2.98c.72 1.091 1.787 1.636 2.862 1.636s2.142-.545 2.862-1.636h2.98c-.511 4.448-4.211 7.868-8.763 7.868z"/>
            <path d="M12 8c-3.315 0-6 2.685-6 6s2.685 6 6 6 6-2.685 6-6-2.685-6-6-6z"/>
            <path d="M11 16c0-.552.448-1 1-1s1 .448 1 1-.448 1-1 1-1-.448-1-1z"/>
            <path d="M13 16c0-.552.448-1 1-1s1 .448 1 1-.448 1-1 1-1-.448-1-1z"/>
          </svg>
        </div>
        <div className="strava-info">
          <h3>Strava Bağlantısı</h3>
          <p>Strava'dan aktiviteleri senkronize edin</p>
        </div>
        <Button variant="primary" onClick={handleConnect} disabled={isConnecting}>
          {isConnecting ? 'Bağlanıyor…' : 'Strava ile Bağlan'}
        </Button>
      </div>
      {error && <div className="strava-error">{error}</div>}
    </div>
  );
}

export default StravaConnect;