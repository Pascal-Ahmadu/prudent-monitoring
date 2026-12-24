'use client';

import { useLayoutEffect, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';

interface Position {
  top: number;
  left: number;
  width: number;
  /** Opens upwards when there is not enough room below the anchor. */
  above: boolean;
}

/**
 * Anchored popover rendered in a portal with fixed positioning, so it is not
 * clipped by a scrolling parent such as a modal body. It follows the anchor
 * on scroll and resize, flips above the anchor when the viewport below is too
 * short, and matches the anchor's width unless `width` is given.
 */
export function Popover({
  anchorRef,
  open,
  width,
  estimatedHeight = 320,
  children,
  className = '',
  ...rest
}: {
  anchorRef: RefObject<HTMLElement | null>;
  open: boolean;
  width?: number;
  estimatedHeight?: number;
  children: ReactNode;
  className?: string;
  id?: string;
  role?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-activedescendant'?: string;
}) {
  const [pos, setPos] = useState<Position | null>(null);

  useLayoutEffect(() => {
    if (!open) return;
    const update = () => {
      const el = anchorRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const w = width ?? r.width;
      const spaceBelow = window.innerHeight - r.bottom;
      const above = spaceBelow < estimatedHeight + 8 && r.top > spaceBelow;
      const left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8));
      setPos({ top: above ? r.top : r.bottom, left, width: w, above });
    };
    update();
    window.addEventListener('resize', update);
    document.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      document.removeEventListener('scroll', update, true);
    };
  }, [open, anchorRef, width, estimatedHeight]);

  // `open` starts false, so this never renders during SSR and `document` is always available here.
  if (!open || !pos) return null;
  return createPortal(
    <div
      {...rest}
      data-popover
      style={{ position: 'fixed', left: pos.left, width: pos.width, ...(pos.above ? { bottom: window.innerHeight - pos.top + 4 } : { top: pos.top + 4 }) }}
      className={`z-[60] ${className}`}
    >
      {children}
    </div>,
    document.body,
  );
}

/** True when the event target is inside the root or inside any open popover (which lives in a portal). */
export function isInside(root: HTMLElement | null, target: EventTarget | null): boolean {
  const node = target as Node | null;
  if (!node) return false;
  if (root?.contains(node)) return true;
  return node instanceof Element ? node.closest('[data-popover]') !== null : false;
}
