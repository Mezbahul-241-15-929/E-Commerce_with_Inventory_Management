import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

type SelectEvent = { target: { value: string } };

type AppSelectProps = {
  value: string;
  onChange: (event: SelectEvent) => void;
  children: React.ReactNode;
  className?: string;
  required?: boolean;
  disabled?: boolean;
  'aria-label'?: string;
};

export const AppSelect: React.FC<AppSelectProps> = ({
  value,
  onChange,
  children,
  className = '',
  required,
  disabled,
  'aria-label': ariaLabel,
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuStyle, setMenuStyle] = useState<React.CSSProperties>({});

  const options = useMemo(() => {
    const flattenOptions = (nodes: React.ReactNode): Array<{ value: string; label: React.ReactNode; disabled: boolean }> => (
      React.Children.toArray(nodes).flatMap((child) => {
        if (!React.isValidElement(child)) return [];
        if (child.type === React.Fragment) {
          return flattenOptions((child.props as { children?: React.ReactNode }).children);
        }
        const option = child as React.ReactElement<{ value?: string; children?: React.ReactNode; disabled?: boolean }>;
        return [{
          value: String(option.props.value ?? ''),
          label: option.props.children,
          disabled: Boolean(option.props.disabled),
        }];
      })
    );
    return flattenOptions(children);
  }, [children]);

  const selected = options.find((option) => option.value === value) ?? options[0];

  const updateMenuPosition = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const estimatedHeight = Math.min(options.length * 36 + 16, 288);
    const openUp = spaceBelow < estimatedHeight && rect.top > estimatedHeight;
    const minWidth = Math.max(rect.width, 150);
    const clampedLeft = Math.max(8, Math.min(rect.left, window.innerWidth - minWidth - 8));

    setMenuStyle({
      position: 'fixed',
      left: `${clampedLeft}px`,
      width: `${Math.min(minWidth, window.innerWidth - 16)}px`,
      ...(openUp
        ? { bottom: `${window.innerHeight - rect.top + 6}px`, top: 'auto' }
        : { top: `${rect.bottom + 6}px`, bottom: 'auto' }),
      zIndex: 9999,
    });
  };

  useLayoutEffect(() => {
    if (!open) return;
    updateMenuPosition();
  }, [open, options.length]);

  useEffect(() => {
    if (!open) return;
    const handleScrollOrResize = () => updateMenuPosition();
    const closeOnOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        rootRef.current &&
        !rootRef.current.contains(target) &&
        menuRef.current &&
        !menuRef.current.contains(target)
      ) {
        setOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    document.addEventListener('mousedown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
      document.removeEventListener('mousedown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  const menuNode = open ? (
    <div
      ref={menuRef}
      style={menuStyle}
      className="app-select-menu app-select-menu-portal"
      role="listbox"
      aria-label={ariaLabel}
    >
      {options.map((option) => (
        <button
          type="button"
          role="option"
          aria-selected={option.value === value}
          key={option.value}
          disabled={option.disabled}
          onClick={() => {
            if (option.disabled) return;
            onChange({ target: { value: option.value } });
            setOpen(false);
          }}
          className={`app-select-option ${option.value === value ? 'app-select-option-selected' : ''}`}
        >
          <span className="truncate">{option.label}</span>
          {option.value === value && <span className="app-select-check" aria-hidden="true">✓</span>}
        </button>
      ))}
    </div>
  ) : null;

  return (
    <div ref={rootRef} className={`app-select ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="app-select-trigger"
      >
        <span className="app-select-value">{selected?.label ?? ''}</span>
        <span className={`app-select-chevron ${open ? 'app-select-chevron-open' : ''}`} aria-hidden="true" />
      </button>

      {typeof document !== 'undefined' && menuNode ? createPortal(menuNode, document.body) : menuNode}
      {required && !value && <input required tabIndex={-1} aria-hidden="true" className="app-select-required" value="" readOnly />}
    </div>
  );
};
