function escapeScriptForHtml(value) {
  return value.replace(/<\/script/gi, '<\\/script')
}

export function createShareableDashboardHtml({ appScript, appStylesheet } = {}) {
  if (typeof appScript !== 'string' || !appScript) {
    throw new TypeError('Paylaşılabilir uygulama için uygulama paketi gerekir.')
  }
  if (typeof appStylesheet !== 'string' || !appStylesheet) {
    throw new TypeError('Paylaşılabilir uygulama için stil paketi gerekir.')
  }

  return `<!doctype html>
<html lang="tr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="color-scheme" content="light dark">
  <title>Antrenman paneli</title>
  <style>
    *{margin:0;padding:0;box-sizing:border-box}
    :root{color-scheme:light dark;--color-bg-canvas:#f8fafc;--color-bg-surface:#ffffff;--color-bg-raised:#ffffff;--color-bg-overlay:rgba(15,23,42,0.4);--color-text-primary:#0f172a;--color-text-secondary:#475569;--color-text-tertiary:#94a3b8;--color-text-inverse:#ffffff;--color-text-link:#2563eb;--color-text-link-hover:#1d4ed8;--color-border-subtle:#e2e8f0;--color-border-default:#cbd5e1;--color-border-strong:#94a3b8;--color-border-focus:#3b82f6;--color-primary:#2563eb;--color-primary-hover:#1d4ed8;--color-primary-active:#1e40af;--color-primary-light:#dbeafe;--color-on-primary:#ffffff;--color-secondary:#f1f5f9;--color-secondary-hover:#e2e8f0;--color-secondary-active:#cbd5e1;--color-on-secondary:#0f172a;--color-danger:#ef4444;--color-danger-hover:#dc2626;--color-danger-light:#fef2f2;--color-on-danger:#ffffff;--color-success:#16a34a;--color-success-light:#dcfce7;--color-on-success:#ffffff;--color-warning:#f59e0b;--color-warning-light:#fef3c7;--color-on-warning:#0f172a;--focus-ring:0 0 0 3px #bfdbfe;--surface-0:#f8fafc;--surface-1:#f1f5f9;--surface-2:#ffffff;--surface-3:#e2e8f0;--bg-primary:#ffffff;--bg-secondary:#f8fafc;--bg-tertiary:#f1f5f9;--bg-card:#ffffff;--bg-hover:#f1f5f9;--bg-active:#e2e8f0;--text-primary:#0f172a;--text-secondary:#475569;--text-tertiary:#94a3b8;--text-muted:#94a3b8;--text-inverse:#ffffff;--text-link:#2563eb;--border:#e2e8f0;--border-light:#e2e8f0;--border-medium:#cbd5e1;--border-dark:#cbd5e1;--border-strong:#94a3b8;--border-focus:#3b82f6;--font-sans:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;--font-mono:ui-monospace,SFMono-Regular,"SF Mono",Menlo,Consolas,"Liberation Mono",monospace;--font-size-xs:0.75rem;--font-size-sm:0.8125rem;--font-size-base:0.875rem;--font-size-md:1rem;--font-size-lg:1.125rem;--font-size-xl:1.25rem;--font-size-2xl:1.5rem;--font-size-3xl:1.875rem;--font-size-4xl:2.25rem;--font-weight-normal:400;--font-weight-medium:500;--font-weight-semibold:600;--font-weight-bold:700;--line-height-tight:1.25;--line-height-normal:1.5;--line-height-relaxed:1.6;--space-1:0.25rem;--space-2:0.5rem;--space-3:0.75rem;--space-4:1rem;--space-5:1.25rem;--space-6:1.5rem;--space-8:2rem;--space-10:2.5rem;--space-12:3rem;--space-16:4rem;--radius-none:0;--radius-xs:0.125rem;--radius-sm:0.25rem;--radius-md:0.375rem;--radius-lg:0.5rem;--radius-xl:0.75rem;--radius-2xl:1rem;--radius-full:9999px;--shadow-xs:0 1px 2px rgba(15,23,42,0.03);--shadow-sm:0 1px 3px rgba(15,23,42,0.05),0 1px 2px -1px rgba(15,23,42,0.05);--shadow-md:0 4px 8px -2px rgba(15,23,42,0.07),0 2px 4px -2px rgba(15,23,42,0.05);--shadow-lg:0 12px 24px -4px rgba(15,23,42,0.08),0 4px 6px -2px rgba(15,23,42,0.05);--shadow-xl:0 20px 40px -8px rgba(15,23,42,0.1),0 8px 16px -8px rgba(15,23,42,0.08);--ease-out:cubic-bezier(0.25,0.46,0.45,0.94);--ease-in-out:cubic-bezier(0.4,0,0.2,1);--transition-fast:120ms var(--ease-out);--transition-normal:160ms var(--ease-out);--transition-slow:240ms var(--ease-out);--z-dropdown:100;--z-sticky:200;--z-modal-backdrop:300;--z-modal:400;--z-popover:500;--z-tooltip:600;--z-toast:700}
    @media(prefers-color-scheme:dark){:root{color-scheme:dark;--color-bg-canvas:#020617;--color-bg-surface:#1e293b;--color-bg-raised:#334155;--color-bg-overlay:rgba(0,0,0,0.6);--color-text-primary:#f8fafc;--color-text-secondary:#94a3b8;--color-text-tertiary:#64748b;--color-text-inverse:#020617;--color-text-link:#60a5fa;--color-text-link-hover:#93c5fd;--color-border-subtle:#334155;--color-border-default:#475569;--color-border-strong:#64748b;--color-border-focus:#3b82f6;--color-primary:#3b82f6;--color-primary-hover:#60a5fa;--color-primary-active:#2563eb;--color-primary-light:rgba(59,130,246,0.15);--color-on-primary:#020617;--color-secondary:#334155;--color-secondary-hover:#475569;--color-secondary-active:#64748b;--color-on-secondary:#f8fafc;--color-danger:#f87171;--color-danger-hover:#fca5a5;--color-danger-light:rgba(239,68,68,0.15);--color-on-danger:#020617;--color-success:#22c55e;--color-success-light:rgba(34,197,94,0.15);--color-on-success:#020617;--color-warning:#fbbf24;--color-warning-light:rgba(245,158,11,0.15);--color-on-warning:#020617;--focus-ring:0 0 0 3px rgba(59,130,246,0.3);--surface-0:#020617;--surface-1:#334155;--surface-2:#1e293b;--surface-3:#475569;--bg-primary:#1e293b;--bg-secondary:#020617;--bg-tertiary:#334155;--bg-card:#1e293b;--bg-hover:#334155;--bg-active:#475569;--text-primary:#f8fafc;--text-secondary:#94a3b8;--text-tertiary:#64748b;--text-muted:#64748b;--text-inverse:#020617;--text-link:#60a5fa;--border:#334155;--border-light:#334155;--border-medium:#475569;--border-dark:#475569;--border-strong:#64748b;--border-focus:#3b82f6;--shadow-xs:0 1px 2px rgba(0,0,0,0.2);--shadow-sm:0 1px 3px rgba(0,0,0,0.3),0 1px 2px -1px rgba(0,0,0,0.3);--shadow-md:0 4px 8px -2px rgba(0,0,0,0.35),0 2px 4px -2px rgba(0,0,0,0.25);--shadow-lg:0 12px 24px -4px rgba(0,0,0,0.4),0 4px 6px -2px rgba(0,0,0,0.3);--shadow-xl:0 20px 40px -8px rgba(0,0,0,0.45),0 8px 16px -8px rgba(0,0,0,0.35)}}
    body{background:var(--color-bg-canvas);color:var(--text-primary);font-family:var(--font-sans);font-size:var(--font-size-base);line-height:var(--line-height-normal);-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}
    #root{min-height:100vh}
  </style>
  <style>${appStylesheet.replace(/<\/style/gi, '<\\/style')}</style>
</head>
<body>
  <div id="root"></div>
  <script>window.__SHAREABLE_DASHBOARD__=true</script>
  <script type="module">${escapeScriptForHtml(appScript)}</script>
</body>
</html>`
}

export async function downloadShareableDashboard() {
  const scriptElement = [...document.querySelectorAll('script[type="module"][src]')]
    .find(script => new URL(script.src, document.baseURI).pathname.includes('/assets/'))
  const styleElement = [...document.querySelectorAll('link[rel="stylesheet"][href]')]
    .find(link => new URL(link.href, document.baseURI).pathname.includes('/assets/'))

  if (!scriptElement || !styleElement) {
    throw new Error('Paylaşılabilir uygulama indirmek için üretim sürümünü çalıştırın.')
  }

  const [scriptResponse, styleResponse] = await Promise.all([
    fetch(scriptElement.src),
    fetch(styleElement.href),
  ])
  if (!scriptResponse.ok || !styleResponse.ok) {
    throw new Error('Panel dosyaları okunamadı; üretim derlemesini yeniden oluşturup deneyin.')
  }

  const [appScript, appStylesheet] = await Promise.all([
    scriptResponse.text(),
    styleResponse.text(),
  ])
  const html = createShareableDashboardHtml({ appScript, appStylesheet })
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'antrenman-paneli-kullanicina-ozel.html'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}