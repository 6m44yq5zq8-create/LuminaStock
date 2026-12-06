import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { GlassTheme } from '../../shared/types';
import { getThemeMeta } from '../theme/themes';
import { announceMenuOpen, subscribeMenuOpen } from '../utils/menuCoordinator';

interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  elevated?: boolean;
  interactive?: boolean;
  rim?: boolean;
  children: React.ReactNode;
}

export const GlassCard: React.FC<GlassCardProps> = ({
  elevated = false,
  interactive = false,
  rim = true,
  className = '',
  children,
  onMouseMove,
  ...rest
}) => {
  const ref = useRef<HTMLDivElement>(null);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (interactive && ref.current) {
        const rect = ref.current.getBoundingClientRect();
        ref.current.style.setProperty('--mx', `${e.clientX - rect.left}px`);
        ref.current.style.setProperty('--my', `${e.clientY - rect.top}px`);
      }
      onMouseMove?.(e);
    },
    [interactive, onMouseMove]
  );

  return (
    <div
      ref={ref}
      onMouseMove={handleMouseMove}
      className={[
        elevated ? 'liquid-glass-elevated' : 'liquid-glass',
        interactive ? 'liquid-glass-interactive' : '',
        rim ? 'liquid-rim' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {children}
    </div>
  );
};

interface GlassPillProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  size?: 'xs' | 'sm' | 'md';
  children: React.ReactNode;
}

export const GlassPill: React.FC<GlassPillProps> = ({
  active = false,
  size = 'sm',
  className = '',
  children,
  ...rest
}) => {
  const sizeClass =
    size === 'xs'
      ? 'px-2.5 py-1 text-[11px] font-medium'
      : size === 'sm'
      ? 'px-3 py-1.5 text-xs font-medium'
      : 'px-4 py-2 text-sm font-medium';

  return (
    <button
      type="button"
      className={[
        'liquid-pill',
        sizeClass,
        active ? 'liquid-pill-active' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {children}
    </button>
  );
};

interface AnimatedModalProps {
  open: boolean;
  onClose: () => void;
  menuId?: string;
  cardClassName?: string;
  children: React.ReactNode;
}

/**
 * Shared spring-animated Liquid Glass modal shell with Escape dismissal & menu coordination.
 */
export const AnimatedModal: React.FC<AnimatedModalProps> = ({
  open,
  onClose,
  menuId,
  cardClassName = '',
  children,
}) => {
  const autoId = useId();
  const resolvedId = menuId ?? `modal-${autoId}`;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);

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
      }, 145);
      return () => clearTimeout(timer);
    }
  }, [open, rendered, resolvedId]);

  useEffect(() => {
    if (!open) return;
    return subscribeMenuOpen(resolvedId, () => onCloseRef.current());
  }, [open, resolvedId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!rendered) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm ${
        closing ? 'animate-modal-backdrop-out' : 'animate-modal-backdrop-in'
      }`}
      onClick={() => onCloseRef.current()}
    >
      <GlassCard
        elevated
        className={`${cardClassName} ${closing ? 'animate-modal-out' : 'animate-modal-in'}`}
        style={{ background: 'var(--glass-modal-bg)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </GlassCard>
    </div>
  );
};

/**
 * Adaptive backdrop: crossfades smoothly between minimalist architectural gradients
 * and flowing multi-color liquid aurora orbs.
 */
export const LiquidBackdrop: React.FC<{ theme: GlassTheme }> = ({ theme }) => {
  const isVivid = getThemeMeta(theme).isVivid;

  return (
    <div className="liquid-backdrop" aria-hidden="true">
      <div className="liquid-orb-layer" style={{ opacity: isVivid ? 1 : 0 }}>
        <div className="liquid-orb liquid-orb-1" />
        <div className="liquid-orb liquid-orb-2" />
        <div className="liquid-orb liquid-orb-3" />
        <div className="liquid-orb liquid-orb-4" />
      </div>
    </div>
  );
};
