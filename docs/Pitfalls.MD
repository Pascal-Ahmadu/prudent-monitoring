# Frontend Pitfalls: Full Catalog

This reference documents every known recurring mistake in frontend artifact generation, with concrete examples of wrong vs. right code and explanations of why each matters.

---

## Table of Contents

1. [Font Loading Failures](#1-font-loading-failures)
2. [Import & Dependency Errors](#2-import--dependency-errors)
3. [Forbidden Browser APIs](#3-forbidden-browser-apis)
4. [Event Handling Mistakes](#4-event-handling-mistakes)
5. [Overflow & Scroll Issues](#5-overflow--scroll-issues)
6. [Responsive Layout Failures](#6-responsive-layout-failures)
7. [Z-Index & Stacking Issues](#7-z-index--stacking-issues)
8. [Generic Aesthetic Patterns](#8-generic-aesthetic-patterns)
9. [Animation & Performance](#9-animation--performance)
10. [React-Specific Gotchas](#10-react-specific-gotchas)
11. [HTML-Specific Gotchas](#11-html-specific-gotchas)
12. [Accessibility Oversights](#12-accessibility-oversights)

---

## 1. Font Loading Failures

**Why it matters**: Typography is the single biggest aesthetic lever. If fonts fail to load, the entire design collapses to system defaults and the user sees a broken-looking page.

### Wrong: Malformed Google Fonts URL
```css
/* BROKEN — wrong format, spaces not encoded */
@import url('https://fonts.googleapis.com/css2?family=Bricolage Grotesque');

/* BROKEN — display parameter syntax wrong */
@import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque&display:swap');
```

### Right: Correct Google Fonts URL
```css
/* CORRECT — properly encoded, correct display parameter */
@import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@400;700&display=swap');
```

### Common font name mistakes
- `Playfair+Display` is correct, `PlayfairDisplay` is not
- `DM+Serif+Display` is correct, `DM+Serif` alone is a different font
- `Source+Code+Pro` is correct, `SourceCodePro` is not
- Case matters: `Oswald` works, `oswald` may not

### Rule of thumb
If you aren't 100% certain a Google Font exists under that exact name, use one you know for sure. A working Crimson Pro beats a broken "Aeonik" (which isn't on Google Fonts).

---

## 2. Import & Dependency Errors

**Why it matters**: A single bad import produces a blank white screen with no visible error. The user sees nothing.

### React artifact allowed imports
```javascript
// THESE WORK:
import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { LineChart, BarChart, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { Camera, ChevronDown, Search, X, Menu, ArrowRight } from "lucide-react";
import * as d3 from "d3";
import * as THREE from "three";
import _ from "lodash";
import * as math from "mathjs";
import Papa from "papaparse";
import * as Chart from "chart.js";
import * as Tone from "tone";
import * as Plotly from "plotly";
import * as mammoth from "mammoth";
import * as tf from "tensorflow";
import { Alert, AlertDescription } from "@/components/ui/alert"; // shadcn

// THESE CRASH — not available in artifact sandbox:
import axios from "axios";           // use fetch() instead
import styled from "styled-components"; // use Tailwind or inline styles
import { motion } from "framer-motion"; // not available
import moment from "moment";          // use native Date or write a helper
import { v4 as uuid } from "uuid";    // use crypto.randomUUID() or Math.random()
```

### HTML artifact external scripts
```html
<!-- CORRECT — cdnjs.cloudflare.com is allowed -->
<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.0/chart.umd.min.js"></script>

<!-- BROKEN — other CDNs are not guaranteed to work -->
<script src="https://unpkg.com/some-library@latest"></script>
<script src="https://cdn.jsdelivr.net/npm/something"></script>
```

---

## 3. Forbidden Browser APIs

**Why it matters**: The artifact sandbox blocks certain APIs. Using them produces silent failures — the code runs but the API call throws, often crashing the entire artifact.

### Banned in artifacts
```javascript
// ALL OF THESE WILL BREAK:
localStorage.setItem("key", "value");
sessionStorage.getItem("key");
document.cookie = "name=value";
window.open("url");
navigator.geolocation.getCurrentPosition(cb);
new WebSocket("ws://...");
```

### Correct alternatives
```javascript
// Use React state instead of localStorage
const [data, setData] = useState({ items: [] });

// Use in-memory variables for HTML artifacts
let appState = { items: [] };

// Use the persistent storage API if available (window.storage)
const result = await window.storage.get('key');
```

---

## 4. Event Handling Mistakes

### React: No form submissions
```jsx
// BROKEN — form onSubmit doesn't work in artifacts
<form onSubmit={handleSubmit}>
  <input type="text" />
  <button type="submit">Go</button>
</form>

// CORRECT — use onClick on the button
<div>
  <input type="text" value={query} onChange={e => setQuery(e.target.value)} />
  <button onClick={handleSubmit}>Go</button>
</div>
```

### React: Stale closures in event handlers
```jsx
// BUG — count is stale inside the timeout
const [count, setCount] = useState(0);
const handleClick = () => {
  setTimeout(() => {
    setCount(count + 1); // captures stale count
  }, 1000);
};

// FIX — use functional update
const handleClick = () => {
  setTimeout(() => {
    setCount(prev => prev + 1);
  }, 1000);
};
```

### HTML: Event listeners on elements that don't exist yet
```html
<!-- BROKEN — script runs before button exists -->
<head>
  <script>
    document.getElementById('btn').addEventListener('click', handler);
  </script>
</head>
<body>
  <button id="btn">Click</button>
</body>

<!-- CORRECT — script after DOM or using DOMContentLoaded -->
<body>
  <button id="btn">Click</button>
  <script>
    document.getElementById('btn').addEventListener('click', handler);
  </script>
</body>
```

---

## 5. Overflow & Scroll Issues

### The 100vh trap
```css
/* BROKEN — if content exceeds viewport, it's clipped */
.container {
  height: 100vh;
  overflow: hidden;
}

/* CORRECT — allows growth beyond viewport */
.container {
  min-height: 100vh;
  overflow-y: auto;
}
```

### Hidden overflow on parents
A common pattern: you set `overflow: hidden` on a parent for aesthetic reasons (e.g., to clip rounded corners), but this also clips child content that overflows vertically. Before using `overflow: hidden`, verify no child will ever need to scroll or extend beyond the parent's bounds.

### Scrollable containers need a fixed dimension
```css
/* BROKEN — no height constraint means overflow-y: auto does nothing */
.sidebar {
  overflow-y: auto; /* This is pointless without a height */
}

/* CORRECT — give it a height to scroll within */
.sidebar {
  height: calc(100vh - 64px);
  overflow-y: auto;
}
```

---

## 6. Responsive Layout Failures

### Hardcoded widths
```css
/* BROKEN — breaks on small screens, wastes space on large */
.card { width: 380px; }
.hero { width: 1200px; }

/* CORRECT — fluid with reasonable bounds */
.card { width: 100%; max-width: 380px; }
.hero { width: 100%; max-width: 1200px; margin: 0 auto; }
```

### Flexbox wrapping
```css
/* BROKEN — items squeeze instead of wrapping */
.grid { display: flex; gap: 1rem; }

/* CORRECT — items wrap to next line */
.grid { display: flex; flex-wrap: wrap; gap: 1rem; }
.grid > * { flex: 1 1 300px; } /* min 300px, grows to fill */
```

### Text overflow
```css
/* Prevent long words/URLs from breaking layouts */
.text-content {
  overflow-wrap: break-word;
  word-break: break-word;
}
```

---

## 7. Z-Index & Stacking Issues

### The escalation problem
```css
/* BROKEN — z-index arms race */
.header { z-index: 100; }
.modal { z-index: 999; }
.toast { z-index: 9999; }
.tooltip { z-index: 99999; } /* madness */

/* CORRECT — use stacking contexts and modest values */
.header { position: relative; z-index: 10; }
.modal-overlay { position: fixed; z-index: 20; isolation: isolate; }
.modal-content { z-index: 1; } /* relative to overlay, not document */
```

### Missing position
```css
/* BROKEN — z-index only works on positioned elements */
.element { z-index: 10; } /* does nothing */

/* CORRECT */
.element { position: relative; z-index: 10; }
```

---

## 8. Generic Aesthetic Patterns

These are the patterns that make something look instantly "AI-generated." Avoid all of them.

### The AI-slop starter kit (don't do this)
- Purple-to-blue gradient background
- Inter or Roboto font
- 3-column card grid with rounded corners
- Subtle box shadows everywhere
- A hero section that says "Welcome to [Product]"
- Evenly spaced padding (16px everywhere)
- A gradient "CTA" button

### Breaking out of generic patterns

**Instead of card grids**, try: editorial multi-column layouts with varied column widths; a single dramatic full-width feature with supporting sidebar; overlapping cards with z-index depth; a masonry layout; or no containers at all — just typographic hierarchy on open space.

**Instead of purple gradients**, try: deep greens and warm golds (editorial luxury); black and a single neon accent (brutalist); warm terracotta and cream (organic/natural); navy and coral (nautical/fresh); desaturated earth tones (industrial); stark monochrome with one red accent (Swiss).

**Instead of safe system fonts**, try: Instrument Serif for elegant editorial; Syne for geometric futurism; Bricolage Grotesque for friendly warmth; Cormorant Garamond for literary refinement; Space Mono for technical character; Fraunces for quirky elegance; Unbounded for bold statements; Archivo Black for powerful headlines.

**Instead of uniform spacing**, try: dramatic size contrasts — 120px of breathing room around a headline, 8px between tightly-grouped metadata items. Let spacing communicate hierarchy.

---

## 9. Animation & Performance

### Animating expensive properties
```css
/* SLOW — triggers layout recalculation every frame */
.element {
  transition: width 0.3s, height 0.3s, top 0.3s, left 0.3s;
}

/* FAST — only composited properties, GPU-accelerated */
.element {
  transition: transform 0.3s, opacity 0.3s;
  will-change: transform;
}
```

### Stagger pattern for page load
```css
/* Effective staggered reveal on load */
.item { opacity: 0; transform: translateY(20px); animation: reveal 0.5s ease forwards; }
.item:nth-child(1) { animation-delay: 0.0s; }
.item:nth-child(2) { animation-delay: 0.1s; }
.item:nth-child(3) { animation-delay: 0.2s; }
.item:nth-child(4) { animation-delay: 0.3s; }

@keyframes reveal {
  to { opacity: 1; transform: translateY(0); }
}
```

### Avoid animation overload
More is not better. One well-choreographed entrance sequence (staggered reveals on page load) creates more delight than 15 different hover effects competing for attention. Pick a focal animation and let it shine.

---

## 10. React-Specific Gotchas

### Missing keys in lists
```jsx
// WARNING — missing key causes re-render bugs
{items.map(item => <Card>{item.name}</Card>)}

// CORRECT
{items.map(item => <Card key={item.id}>{item.name}</Card>)}
```

### useEffect dependency mistakes
```jsx
// BUG — runs on every render, may infinite loop
useEffect(() => {
  fetchData().then(setData);
}); // missing dependency array

// BUG — never re-runs even when filter changes
useEffect(() => {
  fetchData(filter).then(setData);
}, []); // filter should be in deps

// CORRECT
useEffect(() => {
  fetchData(filter).then(setData);
}, [filter]);
```

### Default export required
```jsx
// BROKEN — artifact needs a default export
export function App() { return <div>...</div>; }

// CORRECT
export default function App() { return <div>...</div>; }
```

### Tailwind class restrictions
Only Tailwind's pre-defined core utility classes work in artifacts. Arbitrary value syntax like `w-[347px]` or `bg-[#ff6b00]` may not work. Stick to standard Tailwind classes. For custom colors, use inline styles or CSS variables.

---

## 11. HTML-Specific Gotchas

### Script ordering
Scripts execute sequentially. If script A depends on a library loaded in script B, A must come after B:
```html
<!-- CORRECT order -->
<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
<script>
  // Now THREE is available
  const scene = new THREE.Scene();
</script>
```

### CSS-only animations preferred
In HTML artifacts, prefer CSS animations over JavaScript animations. They're more performant, less code, and don't risk timing issues with script loading:
```css
/* CSS animation — just works */
@keyframes float {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-10px); }
}
.floating { animation: float 3s ease-in-out infinite; }
```

### Self-contained files
An HTML artifact is a single file. Everything goes inside:
```html
<!-- ALL IN ONE FILE -->
<style>
  /* All CSS here */
</style>

<div id="app">
  <!-- All markup here -->
</div>

<script>
  // All JS here
</script>
```

---

## 12. Accessibility Oversights

Not every artifact needs full WCAG compliance, but basic accessibility prevents broken experiences:

### Color contrast
Ensure text is readable. Light gray text on white backgrounds is a common AI-generated pattern that fails contrast requirements. Use a contrast ratio of at least 4.5:1 for body text.

### Interactive elements need feedback
Buttons should have hover/active states. Clickable elements should have `cursor: pointer`. Focus states should be visible for keyboard users.

### Semantic HTML basics
Use `<button>` for actions (not `<div onClick>`), `<a>` for navigation, heading tags (`h1`-`h6`) in order, and `<main>`, `<nav>`, `<section>` for structure where appropriate.

---

## Quick Reference: Symptom → Fix

| I see... | Check... |
|---|---|
| Blank screen | Imports, localStorage, uncaught errors |
| Wrong font | Google Fonts URL spelling and format |
| Content cut off | `overflow` on parent chain, `height` vs `min-height` |
| Click does nothing | Event handler wiring, form vs button |
| Looks generic | Font choice, color scheme, layout pattern |
| Layout breaks small | Hardcoded px widths, missing flex-wrap |
| Things overlap wrong | Z-index without position, missing stacking context |
| Janky animation | Animating width/height/top instead of transform/opacity |
| React infinite loop | useEffect missing or wrong dependency array |