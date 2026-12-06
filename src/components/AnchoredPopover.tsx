import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { announceMenuOpen, subscribeMenuOpen } from '../utils/menuCoordinator';

interface AnchoredPopoverProps {
  open: boolean;
  anchorRef: React.RefObject<HTMLElement | null>;
  onClose: () => void;
  /** Optional unique ID so sibling menus close automatically when this opens. */
  menuId?: string;
  /** Desired popover width in px (automatically clamped to fit small viewports). */
  width?: number;
  /** Horizontal preference: 'auto' chooses left/right dynamically to avoid clipping. */
  align?: 'left' | 'right' | 'auto';
  /** Maximum popover height in px before enabling internal scroll. */
  maxHeight?: number;
  /** Gap in px between anchor element and popover. */
  offset?: number;
  className?: string;
  children: React.ReactNode;
}

interface PlacementStyle {
  left: number;
  top?: number;
  bottom?: number;
  width?: number;
  maxHeight: number;
  placedAbove: boolean;
}

const VIEWPORT_PAD = 10;

export const AnchoredPopover: React.FC<AnchoredPopoverProps> = ({
  open,
  anchorRef,
  onClose,
  menuId,
  width,
  align = 'auto',
  maxHeight = 460,
  offset = 8,
  className = '',
  children,
}) => {
  const autoId = useId();
  const resolvedId = menuId ?? `pop-${autoId}`;

  const popoverRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);
  const [pos, setPos] = useState<PlacementStyle | null>(null);

  // Coordinated open/close lifecycle with smooth exit animation
  useEffect(() => {
    if (open) {
      setClosing(false);
      setRendered(true);
      announceMenuOpen(resolvedId);
      return;
    }
    if (rendered) {
      setClosing(true);
      const timer = setTimeout(() => {
        setRendered(false);
        setClosing(false);
        setPos(null);
      }, 135);
      return () => clearTimeout(timer);
    }
  }, [open, rendered, resolvedId]);

  useEffect(() => {
    if (!open) return;
    return subscribeMenuOpen(resolvedId, () => onCloseRef.current());
  }, [open, resolvedId]);

  useLayoutEffect(() => {
    if (!rendered || closing) return;

    let rafId = 0;

    const updatePosition = () => {
      const anchor = anchorRef.current;
      if (!anchor) return;

      const rect = anchor.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return;

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const maxAllowedWidth = Math.max(180, vw - VIEWPORT_PAD * 2);
      const effectiveWidth = width ? Math.min(width, maxAllowedWidth) : undefined;
      const measuredW =
        effectiveWidth ?? popoverRef.current?.offsetWidth ?? Math.min(280, maxAllowedWidth);

      let idealLeft: number;
      if (align === 'left') {
        idealLeft = rect.left;
      } else if (align === 'right') {
        idealLeft = rect.right - measuredW;
      } else {
        const preferLeftAlign =
          rect.left < vw * 0.55 || rect.right - measuredW < VIEWPORT_PAD;
        idealLeft = preferLeftAlign ? rect.left : rect.right - measuredW;
      }

      const clampedLeft = Math.round(
        Math.min(
          Math.max(VIEWPORT_PAD, idealLeft),
          Math.max(VIEWPORT_PAD, vw - measuredW - VIEWPORT_PAD)
        )
      );

      const spaceBelow = Math.max(120, vh - rect.bottom - offset - VIEWPORT_PAD);
      const spaceAbove = Math.max(120, rect.top - offset - VIEWPORT_PAD);
      const naturalH = popoverRef.current?.scrollHeight || maxHeight;
      const minComfort = Math.min(naturalH, 240);
      const placeBelow = spaceBelow >= minComfort || spaceBelow >= spaceAbove;

      if (placeBelow) {
        setPos({
          left: clampedLeft,
          top: Math.round(Math.min(rect.bottom + offset, vh - VIEWPORT_PAD - 80)),
          width: effectiveWidth,
          maxHeight: Math.round(Math.min(maxHeight, spaceBelow)),
          placedAbove: false,
        });
      } else {
        setPos({
          left: clampedLeft,
          bottom: Math.round(Math.max(VIEWPORT_PAD, vh - rect.top + offset)),
          width: effectiveWidth,
          maxHeight: Math.round(Math.min(maxHeight, spaceAbove)),
          placedAbove: true,
        });
      }
    };

    updatePosition();
    rafId = requestAnimationFrame(updatePosition);

    const handleScrollOrResize = () => updatePosition();
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);

    const ro =
      typeof ResizeObserver !== 'undefined' && popoverRef.current
        ? new ResizeObserver(updatePosition)
        : null;
    if (ro && popoverRef.current) ro.observe(popoverRef.current);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      ro?.disconnect();
    };
  }, [rendered, closing, anchorRef, width, align, maxHeight, offset]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (popoverRef.current?.contains(target)) return;
      if (anchorRef.current?.contains(target)) return;
      onCloseRef.current();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, anchorRef]);

  if (!rendered) return null;

  const animClass = pos
    ? closing
      ? 'animate-popover-out'
      : 'animate-popover-in'
    : '';

  return createPortal(
    <div
      ref={popoverRef}
      style={
        {
          position: 'fixed',
          left: pos ? `${pos.left}px` : '-9999px',
          top: pos?.top !== undefined ? `${pos.top}px` : undefined,
          bottom: pos?.bottom !== undefined ? `${pos.bottom}px` : undefined,
          width: pos?.width ? `${pos.width}px` : undefined,
          maxWidth: `calc(100vw - ${VIEWPORT_PAD * 2}px)`,
          maxHeight: pos ? `${pos.maxHeight}px` : `${maxHeight}px`,
          visibility: pos ? 'visible' : 'hidden',
          transformOrigin: pos?.placedAbove ? 'bottom center' : 'top center',
          '--pop-shift': pos?.placedAbove ? '6px' : '-6px',
          zIndex: 80,
        } as React.CSSProperties
      }
      onClick={(e) => e.stopPropagation()}
      className={`overflow-y-auto overscroll-contain ${animClass} ${className}`}
    >
      {children}
    </div>,
    document.body
  );
};
