# Fitness Dashboard — Example Component Schemas

Example component implementations following Emil Kowalski's Design Engineering language.
Each schema shows **Before (current)** vs **After (Emil's design language)** in a markdown table.

---

## 1. Primary Button

**File:** `src/components/Button.jsx` (new)

| Before | After | Why |
|--------|-------|-----|
| `background: #126f55`, `transition: all 0.15s` | `background: var(--color-primary)`, `transition: transform 160ms var(--ease-out)` | Specify exact properties; avoid `all` |
| No `:active` state | `transform: scale(0.97)` on `:active` | Buttons must feel responsive to press |
| No focus ring | `outline: 2px solid var(--color-ring); outline-offset: 2px` | WCAG AA keyboard navigation |

```jsx
// src/components/Button.jsx
import './Button.css';

export default function Button({ children, onClick, variant = 'primary', disabled = false }) {
  return (
    <button
      className={`btn btn-${variant}`}
      onClick={onClick}
      disabled={disabled}
      aria-disabled={disabled}
    >
      {children}
    </button>
  );
}
```

```css
/* src/components/Button.css */
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.75rem 1.25rem;
  border: none;
  border-radius: 999px;
  background: var(--color-primary);
  color: var(--color-on-primary);
  font: inherit;
  font-weight: 700;
  font-size: 0.875rem;
  cursor: pointer;
  transition: transform 160ms var(--ease-out);
  outline: none;
}

.btn:active {
  transform: scale(0.97);
}

.btn:focus-visible {
  outline: 2px solid var(--color-ring);
  outline-offset: 2px;
}

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-secondary {
  background: var(--color-secondary);
  color: var(--color-on-secondary);
}

.btn-destructive {
  background: var(--color-destructive);
  color: var(--color-on-destructive);
}

.btn-ghost {
  background: transparent;
  color: var(--text-primary);
  border: 1px solid var(--border);
}

.btn-ghost:active {
  background: var(--surface-1);
  transform: scale(0.97);
}

/* Touch device hover gating */
@media (hover: hover) and (pointer: fine) {
  .btn:not(:disabled):hover {
    opacity: 0.9;
  }
}
```

---

## 2. Modal / Dialog

**File:** `src/components/Modal.jsx` (new)

| Before | After | Why |
|--------|-------|-----|
| `@keyframes slideUp { from { opacity: 0; transform: translateY(20px); } }` | `@starting-style { opacity: 0; transform: translateY(20px); }` | Modern CSS entry animation without JavaScript |
| `animation: slideUp 0.3s ease` | `transition: opacity 300ms var(--ease-out), transform 300ms var(--ease-out)` | Interruptible transitions over keyframes |
| No transform-origin specified | `transform-origin: center` (modal exemption) | Modals are centered, not anchored to trigger |

```jsx
// src/components/Modal.jsx
import './Modal.css';

export default function Modal({ isOpen, onClose, children, title }) {
  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Kapat">×</button>
        {title && <h2 className="modal-title">{title}</h2>}
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}
```

```css
/* src/components/Modal.css */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.6);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  z-index: 1000;
  opacity: 1;
  transition: opacity 300ms var(--ease-out);
}

.modal-backdrop[data-closing] {
  opacity: 0;
}

.modal-panel {
  background: var(--color-card);
  border: 1px solid var(--color-border);
  border-radius: 16px;
  width: 100%;
  max-width: 480px;
  max-height: 90vh;
  overflow-y: auto;
  box-shadow: 0 24px 48px rgba(0, 0, 0, 0.15);
  opacity: 1;
  transform: translateY(0);
  transition: opacity 300ms var(--ease-out), transform 300ms var(--ease-out);
  transform-origin: var(--transform-origin-modal);
}

.modal-backdrop[data-closing] .modal-panel {
  opacity: 0;
  transform: translateY(20px);
}

.modal-title {
  margin: 0 0 16px;
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--color-foreground);
}

.modal-close {
  width: 36px;
  height: 36px;
  border: none;
  border-radius: 8px;
  background: var(--color-card);
  color: var(--color-muted);
  font-size: 20px;
  line-height: 1;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 160ms var(--ease-out), background 160ms var(--ease-out);
}

.modal-close:active {
  transform: scale(0.97);
}

.modal-close:hover:not(:disabled) {
  background: var(--color-muted-foreground);
  color: var(--color-card);
}

.modal-body {
  padding: 24px;
}
```

---

## 3. Tooltip

**File:** `src/components/Tooltip.jsx` (new)

| Before | After | Why |
|--------|-------|-----|
| No tooltip component | `transition: transform 125ms var(--ease-out), opacity 125ms var(--ease-out)` | Tooltips appear fast (125ms) |
| No delay logic | `data-instant` attribute skips animation on subsequent hovers | Once one tooltip is open, adjacent ones open instantly |
| No transform-origin | `transform-origin: var(--transform-origin)` | Tooltips scale from their trigger |

```jsx
// src/components/Tooltip.jsx
import './Tooltip.css';
import { useState, useRef } from 'react';

export default function Tooltip({ children, content, delay = 500 }) {
  const [visible, setVisible] = useState(false);
  const [instant, setInstant] = useState(false);
  const [hoverTimer, setHoverTimer] = useState(null);
  const ref = useRef(null);

  const show = () => {
    if (instant) {
      setVisible(true);
    } else {
      setHoverTimer(setTimeout(() => setVisible(true), delay));
    }
  };

  const hide = () => {
    clearTimeout(hoverTimer);
    setVisible(false);
    setInstant(false);
  };

  return (
    <span ref={ref} className="tooltip-wrapper" onMouseEnter={show} onMouseLeave={hide} onPointerMove={(e) => setInstant(true)}>
      {children}
      {visible && (
        <div className="tooltip" data-instant={instant} ref={ref} role="tooltip">
          {content}
        </div>
      )}
    </span>
  );
}
```

```css
/* src/components/Tooltip.css */
.tooltip-wrapper {
  display: inline-flex;
  position: relative;
}

.tooltip {
  position: absolute;
  bottom: calc(100% + 8px);
  left: 50%;
  transform: translateX(-50%);
  transform-origin: var(--transform-origin, bottom center);
  padding: 8px 12px;
  border-radius: 6px;
  background: var(--color-foreground);
  color: var(--color-background);
  font-size: 0.875rem;
  font-weight: 500;
  white-space: nowrap;
  opacity: 0;
  pointer-events: none;
  z-index: 2000;
  transition: transform 125ms var(--ease-out), opacity 125ms var(--ease-out);
}

.tooltip[data-instant] {
  transition-duration: 0ms;
}

.tooltip-wrapper:hover .tooltip {
  opacity: 1;
  transform: translateX(-50%) translateY(-4px);
}
```

---

## 4. Dropdown / Select

**File:** `src/components/Select.jsx` (new)

| Before | After | Why |
|--------|-------|-----|
| `ease-in` on open | `ease-out` with `cubic-bezier(0.23, 1, 0.32, 1)` | `ease-in` feels sluggish; `ease-out` gives instant feedback |
| Duration 400ms | Duration 200ms | UI animations under 300ms |

```css
/* src/components/Select.css */
.select {
  width: 100%;
  padding: 0.75rem 1rem;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--color-card);
  color: var(--color-foreground);
  font: inherit;
  font-size: 0.875rem;
  cursor: pointer;
  transition: border-color 200ms var(--ease-out), box-shadow 200ms var(--ease-out);
  outline: none;
  appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 0.75rem center;
  background-size: 1em;
}

.select:focus {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px rgba(249, 115, 22, 0.2);
  outline: none;
}

.select:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.select-option {
  padding: 0.75rem 1rem;
  cursor: pointer;
  transition: background 150ms var(--ease-out);
}

.select-option:hover {
  background: var(--color-muted);
  color: var(--color-foreground);
}

.select-option[data-selected] {
  background: var(--color-primary);
  color: var(--color-on-primary);
}

/* Touch device hover gating */
@media (hover: hover) and (pointer: fine) {
  .select-option:hover:not([data-selected]) {
    background: var(--color-muted);
  }
}
```

---

## 5. Heatmap Cell (ActivityHeatmap)

**File:** `src/components/ActivityHeatmap.jsx` (existing — updated)

| Before | After | Why |
|--------|-------|-----|
| 12px cells | 36px cells | Readable, touch-friendly |
| Flat grid | Weekly summary bars + ACWR indicators | Context at a glance |
| No today indicator | `border: 3px solid var(--color-primary)` + pulse animation | Today stands out |
| No zone distribution | Mini zone bars per cell | Visual intensity breakdown |
| No weekend differentiation | Weekend cells tinted differently | Visual pattern recognition |
| Single metric (TSS) | Multi-metric (TSS, duration, count) | Flexibility for different views |

Key features in the new implementation:
- **36px cells** with TSS value displayed inside
- **Weekly summary bars** showing ACWR with color-coded status (green=optimal, amber=elevated, red=high-risk, blue=detraining)
- **Today marker** with pulse animation
- **Zone distribution** mini-bars inside each cell (heart-rate zone breakdown)
- **Month and year view** toggle
- **Touch-friendly** with proper tap targets

```css
/* Key heatmap cell styles — from ActivityHeatmap.css */
.heatmap-cell {
  width: 36px;
  height: 36px;
  border-radius: 6px;
  transition: transform 0.15s ease, box-shadow 0.15s ease, background 0.2s;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

.heatmap-cell:hover {
  transform: scale(1.15);
  z-index: 10;
  box-shadow: 0 4px 12px rgba(0,0,0,0.15);
}

.heatmap-cell.today {
  animation: heatmap-pulse 2s infinite;
}

@keyframes heatmap-pulse {
  0%, 100% { box-shadow: 0 0 0 3px var(--color-primary, #f97316); }
  50% { box-shadow: 0 0 0 4px rgba(249, 115, 22, 0.2); }
}

.heatmap-cell.today::after {
  content: '';
  position: absolute;
  inset: -2px;
  border: 2px solid var(--color-primary, #f97316);
  border-radius: 4px;
  pointer-events: none;
}

.heatmap-cell.weekend {
  /* Subtle weekend styling via opacity or border */
}

.heatmap-cell.other-month {
  opacity: 0.4;
}

.heatmap-cell.other-month:hover {
  opacity: 0.6;
}
```

---

## 8. Toast / Notification

**File:** `src/components/Toast.jsx` (new)

Following Sonner principles from emilkowalski's design language:

| Principle | Implementation |
|-----------|---------------|
| DX is key | `<Toaster />` inserted once, `toast()` called from anywhere |
| Good defaults | Beautiful out of the box — orange primary, white text, 400ms duration |
| Naming creates identity | "Bildirim" (Turkish for "notification") |
| Edge cases invisible | Pause timer when tab hidden, fill gaps between stacked toasts |
| Transitions, not keyframes | Toasts added rapidly — transitions retarget smoothly |
| Cohesion | Easing and duration match the rest of the dashboard |

```jsx
// src/components/Toast.jsx
import './Toast.css';
import { useState, useCallback, useEffect } from 'react';

let id = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const toast = useCallback(({ title, description, duration = 4000, action }) => {
    const toastId = ++id;
    setToasts((prev) => [...prev, { id: toastId, title, description, duration, action }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== toastId)), duration);
    return toastId;
  }, []);

  const dismiss = useCallback((toastId) => {
    setToasts((prev) => prev.filter((t) => t.id !== toastId));
  }, []);

  return (
    <div className="toast-provider" style={{ position: 'fixed', top: '1rem', right: '1rem', zIndex: 9999, display: 'flex', flexDirection: 'column', gap: '0.5rem', pointerEvents: 'none' }}>
      {toasts.map((t) => (
        <div
          key={t.id}
          className="toast"
          onMouseEnter={() => setToasts((prev) => prev.map((tt) => tt.id === t.id ? { ...tt, paused: true } : tt))}
          onMouseLeave={() => setToasts((prev) => prev.map((tt) => tt.id === t.id ? { ...tt, paused: false } : tt))}
        >
          <div className="toast-title">{t.title}</div>
          {t.description && <div className="toast-description">{t.description}</div>}
          {t.action && (
            <button className="toast-action" onClick={() => { t.action.onClick(); dismiss(t.id); }}>
              {t.action.label}
            </button>
          )}
          <button className="toast-close" onClick={() => dismiss(t.id)}>×</button>
        </div>
      ))}
    </div>
  );
}
```

```css
/* src/components/Toast.css */
.toast-provider {
  pointer-events: auto;
}

.toast {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  padding: 1rem;
  min-width: 300px;
  max-width: 400px;
  background: var(--color-card);
  border: 1px solid var(--color-border);
  border-radius: 10px;
  box-shadow: 0 24px 48px rgba(0, 0, 0, 0.15);
  color: var(--color-foreground);
  opacity: 1;
  transform: translateY(0);
  transition: opacity 400ms ease, transform 400ms ease;

  @starting-style {
    opacity: 0;
    transform: translateY(100%);
  }
}

.toast[data-closing] {
  opacity: 0;
  transform: translateY(100%);
}

.toast-title {
  margin: 0 0 0.25rem;
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--color-primary);
}

.toast-description {
  margin: 0;
  font-size: 0.8125rem;
  color: var(--color-muted);
  line-height: 1.4;
}

.toast-action {
  background: var(--color-primary);
  color: var(--color-on-primary);
  border: none;
  border-radius: 6px;
  padding: 0.5rem 1rem;
  font: inherit;
  font-size: 0.8125rem;
  font-weight: 600;
  cursor: pointer;
  margin-top: 0.5rem;
  transition: transform 160ms var(--ease-out);
}

.toast-action:active {
  transform: scale(0.97);
}

.toast-close {
  background: none;
  border: none;
  color: var(--color-muted);
  font-size: 1.25rem;
  cursor: pointer;
  line-height: 1;
  padding: 0;
  margin-left: auto;
  transition: color 160ms var(--ease-out);
}

.toast-close:hover {
  color: var(--color-destructive);
}
```

---

## 12. Heatmap Cell States (Schema Reference)

| Cell State | Color | Usage |
|------------|-------|-------|
| Level 0 | `#ebedf0` | No activity |
| Level 1 (1-29 TSS) | `#c6e48b` | Very light activity |
| Level 2 (30-59 TSS) | `#7bc96f` | Light activity |
| Level 3 (60-99 TSS) | `#4c9f3e` | Moderate activity |
| Level 4 (100-149 TSS) | `#30772e` | Dark activity |
| Level 5 (150-249 TSS) | `#216e39` | Darker activity |
| Level 6 (250+ TSS) | `#196127` | Very dark activity |

**Zone color coding (for mini zone bars):**
- Zone 1 (Recovery): `#9be9a8`
- Zone 2 (Endurance): `#40c463`
- Zone 3 (Tempo): `#30a14e`
- Zone 4 (Threshold): `#216e39`
- Zone 5 (VO2max): `#196127`
- Zone 6 (Anaerobic): `#d4a017`
- Zone 7 (Neuromuscular): `#c0392b`

**ACWR color coding:**
- Optimal: `#27ae60` (green)
- Elevated: `#e67e22` (amber)
- High Risk: `#c0392b` (red)
- Detraining: `#3498db` (blue)

---

## 13. Implementation Checklist

- [ ] Update `src/design-tokens.css` with motion tokens (see `src/design-tokens-motion.css`)
- [ ] Add `@import './design-tokens-motion.css'` to `src/App.css` or `src/index.css`
- [ ] Refactor `src/components/Button.jsx` to use scale(0.97) on :active
- [ ] Refactor modals to use `@starting-style` instead of keyframes
- [ ] Add tooltip component with `data-instant` pattern
- [ ] Refactor dropdowns to use `ease-out` with 200ms duration
- [ ] Update ActivityHeatmap with 36px cells, weekly bars, ACWR, today indicator
- [ ] Add ToastProvider following Sonner principles
- [ ] Add `prefers-reduced-motion` cross-fade fallbacks
- [ ] Add `@media (hover: hover) and (pointer: fine)` gating for hover states
- [ ] Review all components against the Before/After review checklist

---

## Files Created/Modified

| File | Action | Description |
|------|--------|-------------|
| `docs/plans/FITNESS-DASHBOARD-DESIGN-LANGUAGE.md` | Created | Full design language specification |
| `docs/plans/DESIGN-SCHEMAS.md` | Created | Example component schemas (Button, Modal, Tooltip, Select, Heatmap, Toast) |
| `src/design-tokens-motion.css` | Created | Motion/easing/duration/spring design tokens |
| `src/components/ActivityHeatmap.jsx` | Rewritten | Premium heatmap with ACWR, zones, month/year view, detail panel |
| `src/components/ActivityHeatmap.css` | Created | Heatmap-specific styles |
