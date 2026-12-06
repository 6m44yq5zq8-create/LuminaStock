import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';

interface IndicatorRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Measures the active segmented item inside a relative container and drives a single
 * gliding `.sliding-pill-indicator` pill using GPU-accelerated `transform` & `width`.
 * Skips transition on initial mount so the pill never flies in from (0, 0).
 */
export function useSlidingIndicator(
  activeKey: string,
  deps: ReadonlyArray<unknown> = []
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const itemsRef = useRef<Map<string, HTMLElement>>(new Map());
  const prevKeyRef = useRef<string | null>(null);
  const rafRef = useRef<number | null>(null);

  const [rect, setRect] = useState<IndicatorRect | null>(null);
  const [animate, setAnimate] = useState(false);

  const registerItem = useCallback((key: string) => {
    return (el: HTMLElement | null) => {
      if (el) {
        itemsRef.current.set(key, el);
      } else {
        itemsRef.current.delete(key);
      }
    };
  }, []);

  const measure = useCallback(() => {
    const el = itemsRef.current.get(activeKey);
    if (!el) return;
    const width = el.offsetWidth;
    const height = el.offsetHeight;
    if (width <= 0 || height <= 0) return;
    const x = el.offsetLeft;
    const y = el.offsetTop;
    setRect((prev) => {
      if (prev && prev.x === x && prev.y === y && prev.width === width && prev.height === height) {
        return prev;
      }
      return { x, y, width, height };
    });
  }, [activeKey]);

  useLayoutEffect(() => {
    const keyChanged = prevKeyRef.current !== null && prevKeyRef.current !== activeKey;
    prevKeyRef.current = activeKey;

    measure();

    if (keyChanged) {
      const el = itemsRef.current.get(activeKey);
      el?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    }

    if (!animate) {
      rafRef.current = requestAnimationFrame(() => {
        setAnimate(true);
      });
    }

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeKey, measure, ...deps]);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const activeEl = itemsRef.current.get(activeKey);
    if (!container) return;

    const ro = new ResizeObserver(() => measure());
    ro.observe(container);
    if (activeEl) ro.observe(activeEl);
    window.addEventListener('resize', measure);

    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [activeKey, measure]);

  const indicatorStyle: CSSProperties = rect
    ? {
        width: `${rect.width}px`,
        height: `${rect.height}px`,
        transform: `translate3d(${rect.x}px, ${rect.y}px, 0)`,
        opacity: 1,
      }
    : {
        opacity: 0,
      };

  return {
    containerRef,
    registerItem,
    indicatorStyle,
    ready: rect !== null,
    animate,
  };
}
