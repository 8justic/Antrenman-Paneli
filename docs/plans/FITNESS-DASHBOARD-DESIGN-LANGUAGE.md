# Fitness Dashboard — Design Language

Based on **Emil Kowalski's Design Engineering** philosophy (skills-main/skills-main/) and **Apple's Designing Fluid Interfaces** (WWDC 2018), adapted for the Fitness Dashboard project.

## Core Philosophy

> "All those unseen details combine to produce something that's just stunning, like a thousand barely audible voices all singing in tune." — Paul Graham

1. **Taste is trained, not innate.** Good taste is a trained instinct. Study why great interfaces feel good.
2. **Unseen details compound.** Users rarely notice individual details, but the aggregate creates interfaces they love without knowing why.
3. **Beauty is leverage.** Good defaults and good animations are real differentiators. Use beauty to stand out.

---

## 1. Motion & Animation System

### Easing Curves (Custom — never built-in `ease-in` on UI)

Built-in CSS easings are too weak. Use custom cubic-bezier curves:

```css
/* Strong ease-out for UI interactions — starts fast, feels responsive */
--ease-out: cubic-bezier(0.23, 1, 0.32, 1);

/* Strong ease-in-out for on-screen movement */
--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);

/* iOS-like drawer curve (from Ionic Framework) */
--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);

/* Gentle ease for hover/color changes */
--ease: cubic-bezier(0.4, 0, 0.2, 1);

/* Linear for constant motion (marquee, progress bar) */
--ease-linear: linear;
```

**Critical rules:**
- **Never use `ease-in` on UI animations.** It starts slow, making the interface feel sluggish. A dropdown with `ease-in` at 300ms feels slower than `ease-out` at 300ms.
- **Specify exact properties.** Never `transition: all`. Use `transition: transform 200ms var(--ease-out)`.
- **CSS transitions over keyframes** for interruptible UI (toasts, toggles). Keyframes restart from zero on interruption; transitions retarget smoothly.

### Duration Table

| Element | Duration |
|---------|----------|
| Button press feedback | 100-160ms |
| Tooltips, small popovers | 125-200ms |
| Dropdowns, selects | 150-250ms |
| Modals, drawers, sheets | 200-500ms |
| Marketing/explanatory | Can be longer |

**Rule: UI animations stay under 300ms.** Modals, drawers, sheets, and toasts are exceptions (up to 500ms).

### Animation Decision Framework

| Frequency | Decision |
|-----------|----------|
| 100+ times/day (keyboard shortcuts, command palette) | No animation. Ever. |
| Tens of times/day (hover, list navigation) | Remove or drastically reduce |
| Occasional (modals, drawers, toasts) | Standard animation |
| Rare/first-time (onboarding, celebrations) | Can add delight |

**Never animate keyboard-initiated actions.** Raycast has no open/close animation — optimal for something used hundreds of times a day.

**Purpose:** Every animation must answer "why?" Valid purposes: spatial consistency, state indication, explanation, feedback, preventing jarring changes. Never "it looks cool" for frequently-seen elements.

### Spring Animations

Use springs for drag interactions, gestures that can be interrupted, and elements that should feel "alive."

**Apple's approach (recommended):**
```js
{ type: "spring", duration: 0.5, bounce: 0.2 }
```

Keep bounce subtle (0.1-0.3). Avoid bounce in most UI contexts — use it for drag-to-dismiss and playful interactions only.

**Interruptibility:** Springs maintain velocity when interrupted. CSS animations restart from zero.

---

## 2. Component Building Principles

### Buttons Must Feel Responsive

```css
.button {
  transition: transform 160ms var(--ease-out);
}

.button:active {
  transform: scale(0.97);
}
```

Applies to any pressable element. Scale should be subtle (0.95-0.98).

### Never Animate from scale(0)

Nothing in the real world appears from nothing. Start from scale(0.95) with opacity:

```css
/* Bad */
.entering { transform: scale(0); }

/* Good */
.entering {
  transform: scale(0.95);
  opacity: 0;
  transition: transform 400ms var(--ease-out), opacity 400ms ease;
}

@starting-style {
  opacity: 0;
  transform: translateY(100%);
}
```

### Popovers: Origin-Aware

Popovers should scale from their trigger, not center. **Exception: modals** (centered, `transform-origin: center`).

```css
.popover {
  transform-origin: var(--transform-origin);
}
```

### Tooltips: Skip Delay on Subsequent Hovers

Delay before appearing to prevent accidental activation. Once one tooltip is open, hovering adjacent tooltips opens them instantly with no animation.

```css
.tooltip {
  transition: transform 125ms var(--ease-out), opacity 125ms var(--ease-out);
  transform-origin: var(--transform-origin);
}

.tooltip[data-instant] {
  transition-duration: 0ms;
}
```

### Use Blur to Mask Imperfect Transitions

When crossfade feels off, add `filter: blur(2px)` during transition. Keeps blur under 20px (expensive in Safari).

### Animate Enter States with @starting-style

Modern CSS way to animate entry without JavaScript:

```css
.toast {
  opacity: 1;
  transform: translateY(0);
  transition: opacity 400ms ease, transform 400ms ease;

  @starting-style {
    opacity: 0;
    transform: translateY(100%);
  }
}
```

### CSS Transform Mastery

- **translateY with percentages:** Relative to element's own size. Use `translateY(100%)` to move by full height.
- **scale() scales children:** Font size, icons, content scale proportionally on button press.
- **transform-origin:** Set to match where the trigger lives.

### clip-path for Animation

Powerful for reveal/hide effects:

```css
/* Reveal from left to right */
.overlay {
  clip-path: inset(0 100% 0 0);
  transition: clip-path 200ms var(--ease-out);
}
.button:active .overlay {
  clip-path: inset(0 0 0 0);
  transition: clip-path 2s linear;
}
```

---

## 3. Performance Rules

### Only Animate transform and opacity

These skip layout and paint, running on the GPU. Animating padding, margin, height, width triggers all three rendering steps.

### CSS Variables Are Inheritable

Changing a CSS variable on a parent recalculates styles for all children. Update `transform` directly on the element instead of CSS variables for animated values.

```js
// Bad — triggers recalc on all children
element.style.setProperty('--swipe-amount', `${distance}px`);

// Good — only affects this element
element.style.transform = `translateY(${distance}px)`;
```

### WAAPI for Programmatic Animations

Web Animations API gives JavaScript control with CSS performance:

```js
element.animate([
  { clipPath: 'inset(0 0 100% 0)' },
  { clipPath: 'inset(0 0 0 0)' }
], {
  duration: 1000,
  fill: 'forwards',
  easing: 'cubic-bezier(0.77, 0, 0.175, 1)',
});
```

### CSS Animations Beat JS Under Load

CSS animations of transform/opacity run on the compositor. Use CSS for predetermined animations; JS for dynamic, interruptible ones.

---

## 4. Accessibility

### prefers-reduced-motion

Replace slides/springs/parallax with short opacity cross-fades. Drop elastic/overshoot. Keep opacity/color changes that aid comprehension.

```css
@media (prefers-reduced-motion: reduce) {
  .element {
    animation: fade 0.2s ease;
    /* No transform-based motion */
  }
}

@keyframes fade {
  from { opacity: 0; }
}
```

### Touch Device Hover States

Gate hover animations behind pointer/media query:

```css
@media (hover: hover) and (pointer: fine) {
  .element:hover {
    transform: scale(1.05);
  }
}
```

Touch devices trigger hover on tap, causing false positives.

### prefers-reduced-transparency

Make translucent surfaces frostier/solid — raise background opacity, drop blur.

### prefers-contrast: more

Near-solid backgrounds with defined, contrasting border.

---

## 5. Typography

Apple's discipline, translated for web:

| Property | Rule |
|----------|------|
| Tracking | Size-specific. Large display text: negative tracking (`-0.02em`). Small text: near `0` or slightly positive. Never one value for all sizes. |
| Leading | Inverse to size. Tight on large headings (`1.05`), looser on body (`1.5`). |
| Hierarchy | Built from weight + size + leading as a set, not size alone. Emphasize with weight. |
| Font | Default to system font (`system-ui, sans-serif`). Override only with reason. |
| Dynamic Type | Scale layout with text — spacing in rem/em, not fixed px. |

```css
:root { font: 100%/1.5 system-ui, sans-serif; }

.display {
  font-size: clamp(2rem, 5vw, 4rem);
  line-height: 1.05;
  letter-spacing: -0.02em;
  font-optical-sizing: auto;
}
```

---

## 6. Materials & Depth

Apple uses translucent materials as floating functional layers:

- **Translucent chrome:** `backdrop-filter: blur()` + semi-transparent background. Content scrolls underneath.
- **Material weight encodes hierarchy:** Darker/heavier for structural regions (sidebars); lighter for interactive elements (buttons). Never stack light translucent on light translucent.
- **Bigger surfaces read as thicker:** Stronger blur + deeper shadow than small chips.
- **Vibrancy:** Over blurred surfaces, use higher-contrast, slightly heavier text weight, small letter-spacing bump.
- **Scroll edge effects:** Fade blur/gradient mask where content meets floating chrome — only where floating UI overlaps content.
- **Materialize, don't just fade:** Animate blur radius and scale together on enter/exit.

```css
.toolbar {
  background: rgba(255, 255, 255, 0.6);
  backdrop-filter: blur(20px) saturate(180%);
  border-top: 1px solid rgba(255, 255, 255, 0.4);
}
```

---

## 7. Spatial Consistency

- **Enter and exit along the same path.** Panel sliding in from right must dismiss to the right.
- **Anchor interactions to source.** Menu/popover/sheet originates from trigger element — set `transform-origin` to trigger.

---

## 8. Review Checklist (Before/After Table Format)

When reviewing UI code, use a markdown table with **Before / After / Why** columns:

| Issue | Before | After | Why |
|-------|--------|-------|-----|
| `transition: all` | `transition: all 300ms` | `transition: transform 200ms var(--ease-out)` | Specify exact properties; avoid `all` |
| `scale(0)` entry | `transform: scale(0)` | `transform: scale(0.95); opacity: 0` | Nothing appears from nothing |
| `ease-in` on dropdown | `transition: all 300ms ease-in` | `transition: transform 200ms var(--ease-out)` | `ease-in` feels sluggish; `ease-out` gives instant feedback |
| No `:active` on button | No press state | `transform: scale(0.97)` on `:active` | Buttons must feel responsive to press |
| `transform-origin: center` on popover | `transform-origin: center` | `transform-origin: var(--transform-origin)` | Popovers scale from trigger, not center |
| Duration > 300ms on UI | `transition: 400ms` | `transition: 200ms var(--ease-out)` | UI under 300ms feels more responsive |
| Hover without media query | `.btn:hover { scale: 1.05 }` | `@media (hover: hover) { .btn:hover { ... } }` | Touch devices false-positive on hover |
| Keyframes on rapid element | `@keyframes slideIn { ... }` | `transition: transform 200ms var(--ease-out)` | Transitions are interruptible |
| Elements all appear at once | All fade in together | Stagger delay 30-80ms between items | Cascading effect feels more natural |

---

## 9. Sonner Principles (Component Design)

1. **Developer experience is key.** No hooks, no context, no complex setup.
2. **Good defaults matter more than options.** Ship beautiful out of the box.
3. **Naming creates identity.** Sacrifice discoverability for memorability.
4. **Handle edge cases invisibly.** Users never notice these, and that is exactly right.
5. **Use transitions, not keyframes, for dynamic UI.**
6. **Build great documentation site.** Interactive examples lower barrier to adoption.
7. **Cohesion matters.** Easing, duration, and visual design must be in harmony.

---

## 10. Eight Design Foundations

1. **Purpose.** Decide what *not* to build.
2. **Agency.** Keep people in control. Easy undo for slips.
3. **Responsibility.** Act in user's interest. Privacy by default.
4. **Familiarity.** Build on what people know. Consistency builds predictability.
5. **Flexibility.** Design for different contexts, devices, abilities.
6. **Simplicity — not minimalism.** Strip unnecessary so core purpose shines.
7. **Craft.** Uncompromising attention to detail builds trust.
8. **Delight.** Result of getting the other seven right, not confetti tacked on top.

---

## 11. Process

- **Prototype interactively.** An interactive demo is worth "a million static designs."
- **Design interaction and visuals together.** Motion is not a layer added after pixels.
- **Test with real people.** Review motion in slow motion / frame-by-frame.

---

## Example: Before/After for Fitness Dashboard

| Component | Before (Current) | After (Emil's Design Language) |
|-----------|-----------------|-------------------------------|
| Primary button | `background: #126f55`, `transition: all 0.15s` | `background: var(--color-primary)`, `transition: transform 160ms var(--ease-out)`, `:active { transform: scale(0.97) }` |
| Modal entry | `@keyframes slideUp { from { opacity: 0; transform: translateY(20px); } }` | `@starting-style { opacity: 0; transform: translateY(20px); }`, `transition: opacity 300ms var(--ease-out), transform 300ms var(--ease-out)` |
| Tabs | Hard color transition | `clip-path` duplicate-tab technique for seamless color transition |
| Heatmap cells | Static hover | `transform: scale(1.15)` on hover, `transform-origin` from center |
| Dropdown | `ease-in` | `ease-out` with `cubic-bezier(0.23, 1, 0.32, 1)`, 200ms |
