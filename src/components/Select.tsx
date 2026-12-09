import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { uiScale } from '../stores/ui';

export interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps {
  id?: string | undefined;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  ariaLabel?: string | undefined;
  disabled?: boolean | undefined;
}

const GAP = 6;
const EDGE = 8;
const MAX_HEIGHT = 320;
const OPTION_HEIGHT = 34;

interface PopupPos {
  left: number;
  width: number;
  maxHeight: number;
  up: boolean;
  viewportH: number;
  anchorTop: number;
  anchorBottom: number;
}

/**
 * 自绘下拉：原生 <select> 的弹层由浏览器/系统绘制，位置和高度不受控制，
 * 窗口不够高时会被向上挤到窗口外。这里用固定定位的列表替代，
 * 空间不足时向上展开，并限制最大高度内部滚动。
 */
export default function Select({
  id,
  value,
  options,
  onChange,
  ariaLabel,
  disabled,
}: SelectProps) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState<PopupPos | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  const selectedIndex = Math.max(
    0,
    options.findIndex((opt) => opt.value === value),
  );

  const place = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const scale = uiScale();
    const rect = trigger.getBoundingClientRect();
    const top = rect.top / scale;
    const bottom = rect.bottom / scale;
    const left = rect.left / scale;
    const width = rect.width / scale;
    const viewportH = window.innerHeight / scale;
    const viewportW = window.innerWidth / scale;
    const roomBelow = viewportH - bottom - GAP - EDGE;
    const roomAbove = top - GAP - EDGE;
    const wanted = Math.min(MAX_HEIGHT, options.length * OPTION_HEIGHT + 12);
    const up = roomBelow < wanted && roomAbove > roomBelow;
    const clampedLeft = Math.min(
      Math.max(EDGE, left),
      Math.max(EDGE, viewportW - width - EDGE),
    );
    setPos({
      left: clampedLeft,
      width,
      up,
      maxHeight: Math.max(120, Math.min(wanted, up ? roomAbove : roomBelow)),
      viewportH,
      anchorTop: top,
      anchorBottom: bottom,
    });
  }, [options.length]);

  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    place();
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const onScroll = () => place();
    const onResize = () => place();
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
    };
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target)) return;
      if (listRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const node = listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    node?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  const openList = (index = selectedIndex) => {
    if (disabled) return;
    setActive(index);
    setOpen(true);
  };

  const commit = (index: number) => {
    const opt = options[index];
    setOpen(false);
    triggerRef.current?.focus();
    if (opt && opt.value !== value) onChange(opt.value);
  };

  const onTriggerKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    const last = options.length - 1;
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        if (!open) openList();
        else setActive((i) => Math.min(last, i + 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        if (!open) openList();
        else setActive((i) => Math.max(0, i - 1));
        break;
      case 'Home':
        if (open) {
          e.preventDefault();
          setActive(0);
        }
        break;
      case 'End':
        if (open) {
          e.preventDefault();
          setActive(last);
        }
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        if (open) commit(active);
        else openList();
        break;
      case 'Escape':
        if (open) {
          e.preventDefault();
          e.stopPropagation();
          setOpen(false);
        }
        break;
      case 'Tab':
        setOpen(false);
        break;
      default:
        break;
    }
  };

  const current = options[selectedIndex];

  return (
    <>
      <button
        type="button"
        id={id}
        ref={triggerRef}
        className="picker-btn"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onTriggerKeyDown}
      >
        <span className="picker-value">{current?.label ?? value}</span>
        <svg className="picker-caret" width="10" height="6" viewBox="0 0 10 6" aria-hidden="true">
          <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>

      {open && pos
        ? createPortal(
            <div
              ref={listRef}
              id={listId}
              className="picker-pop"
              role="listbox"
              aria-label={ariaLabel}
              tabIndex={-1}
              style={{
                left: pos.left,
                width: pos.width,
                maxHeight: pos.maxHeight,
                ...(pos.up
                  ? { bottom: pos.viewportH - pos.anchorTop + GAP }
                  : { top: pos.anchorBottom + GAP }),
              }}
            >
              {options.map((opt, index) => (
                <div
                  key={opt.value}
                  id={`${listId}-${index}`}
                  data-index={index}
                  role="option"
                  aria-selected={index === selectedIndex}
                  className={[
                    'picker-opt',
                    index === active ? 'is-active' : '',
                    index === selectedIndex ? 'is-selected' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onMouseEnter={() => setActive(index)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => commit(index)}
                >
                  {opt.label}
                </div>
              ))}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
