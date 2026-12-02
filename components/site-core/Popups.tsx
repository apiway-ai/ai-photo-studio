"use client";

/**
 * The site's own pop-ups (owner's rule №46) — never the browser's `<select>` list, `alert` or `confirm`:
 * they are drawn in the SITE's design (the passport's colours, font, radius, border, shadow through the
 * `--s-*` variables, site.css `.s-pop…`), work from the keyboard with the ARIA roles, close on Esc and on a
 * click outside, and on a phone open as a bottom sheet instead of a tiny list.
 *
 *   <Select name="topic" label="Topic" options={[{ value: "kitchen", label: "Kitchen" }]} required />
 *   <Menu label="More" items={[{ label: "Prices", href: "/prices" }]} />
 *   <Modal open={open} onClose={() => setOpen(false)} title="Thank you">…</Modal>
 *   <Tooltip text="Free in Kyiv"><button>Delivery</button></Tooltip>
 *
 * A reference with pop-ups of its own: restyle these through the variables / a class, keep their behaviour.
 * Part of the site core — do not edit.
 */
import { cloneElement, useEffect, useId, useRef, useState, type ReactElement, type ReactNode, type RefObject } from "react";

/** Esc and a press outside `root` close it. */
function useDismiss(open: boolean, root: RefObject<HTMLElement | null>, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) close();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open, root, close]);
}

function Chevron() {
  return (
    <svg className="s-pop-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

export type SelectOption = { value: string; label: string };

/**
 * A select in the site's design. Posts with the form like a native one (`name`); `required` is checked by the
 * browser on submit. Keys: ↑ ↓ Home End, Enter / Space picks, Esc closes, a letter jumps to the option.
 */
export function Select({
  name,
  label,
  options,
  defaultValue = "",
  placeholder = "—",
  required,
  onChange,
  className = "",
}: {
  name: string;
  label: string;
  options: SelectOption[];
  defaultValue?: string;
  placeholder?: string;
  required?: boolean;
  onChange?: (value: string) => void;
  className?: string;
}) {
  const id = useId();
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const close = () => setOpen(false);
  useDismiss(open, root, close);

  useEffect(() => {
    if (open) list.current?.focus();
  }, [open]);

  const show = () => {
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };
  const pick = (i: number) => {
    const o = options[i];
    if (!o) return;
    setValue(o.value);
    onChange?.(o.value);
    setOpen(false);
    button.current?.focus();
  };
  const current = options.find((o) => o.value === value);

  return (
    <div ref={root} className={"s-pop-root " + className}>
      <span id={`${id}-label`} className="mb-1.5 block text-[14px] s-muted">
        {label}
      </span>
      <button
        ref={button}
        type="button"
        className="s-input s-select"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={`${id}-label ${id}-value`}
        onClick={() => (open ? close() : show())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            show();
          }
        }}
      >
        <span id={`${id}-value`} className={current ? "" : "s-muted"}>
          {current?.label ?? placeholder}
        </span>
        <Chevron />
      </button>
      {/* What the form posts; `required` makes the browser stop an empty submit and point here. */}
      <input className="s-pop-value" tabIndex={-1} aria-hidden="true" name={name} value={value} required={required} onChange={() => {}} onFocus={() => button.current?.focus()} />
      {open ? (
        <>
          <div className="s-pop-backdrop" aria-hidden="true" />
          <ul
            ref={list}
            role="listbox"
            tabIndex={-1}
            aria-labelledby={`${id}-label`}
            aria-activedescendant={`${id}-o${active}`}
            className="s-pop"
            onKeyDown={(e) => {
              const n = options.length;
              if (e.key === "ArrowDown") setActive((a) => Math.min(n - 1, a + 1));
              else if (e.key === "ArrowUp") setActive((a) => Math.max(0, a - 1));
              else if (e.key === "Home") setActive(0);
              else if (e.key === "End") setActive(n - 1);
              else if (e.key === "Enter" || e.key === " ") pick(active);
              else if (e.key === "Tab") close();
              else if (e.key.length === 1) {
                const k = e.key.toLowerCase();
                const j = options.findIndex((o, x) => x > active && o.label.toLowerCase().startsWith(k));
                const f = j >= 0 ? j : options.findIndex((o) => o.label.toLowerCase().startsWith(k));
                if (f >= 0) setActive(f);
                return;
              } else return;
              e.preventDefault();
            }}
          >
            {options.map((o, i) => (
              <li
                key={o.value}
                id={`${id}-o${i}`}
                role="option"
                aria-selected={o.value === value}
                data-active={i === active || undefined}
                className="s-pop-item"
                onPointerEnter={() => setActive(i)}
                onClick={() => pick(i)}
              >
                {o.label}
                {o.value === value ? (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12l5 5 9-10" />
                  </svg>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}

export type MenuItem = { label: string; href?: string; onSelect?: () => void };

/** A dropdown menu (links or actions): ↑ ↓ moves, Enter opens, Esc / a click outside closes. */
export function Menu({ label, items, className = "", trigger }: { label: string; items: MenuItem[]; className?: string; trigger?: ReactNode }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const close = () => setOpen(false);
  useDismiss(open, root, close);
  const focusAt = (i: number) => root.current?.querySelectorAll<HTMLElement>('[role="menuitem"]')[i]?.focus();

  useEffect(() => {
    if (open) focusAt(0);
  }, [open]);

  return (
    <div ref={root} className={"s-pop-root " + className}>
      <button type="button" className="s-menu-trigger" aria-haspopup="menu" aria-expanded={open} aria-controls={`${id}-menu`} onClick={() => setOpen((o) => !o)}>
        {trigger ?? label}
        <Chevron />
      </button>
      {open ? (
        <>
          <div className="s-pop-backdrop" aria-hidden="true" />
          <div
            id={`${id}-menu`}
            role="menu"
            aria-label={label}
            className="s-pop"
            onKeyDown={(e) => {
              const all = [...(root.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
              const at = all.indexOf(document.activeElement as HTMLElement);
              if (e.key === "ArrowDown") focusAt(Math.min(all.length - 1, at + 1));
              else if (e.key === "ArrowUp") focusAt(Math.max(0, at - 1));
              else if (e.key === "Home") focusAt(0);
              else if (e.key === "End") focusAt(all.length - 1);
              else if (e.key === "Tab") close();
              else return;
              e.preventDefault();
            }}
          >
            {items.map((m) =>
              m.href ? (
                <a key={m.label} role="menuitem" tabIndex={-1} href={m.href} className="s-pop-item" onClick={close}>
                  {m.label}
                </a>
              ) : (
                <button
                  key={m.label}
                  type="button"
                  role="menuitem"
                  tabIndex={-1}
                  className="s-pop-item"
                  onClick={() => {
                    close();
                    m.onSelect?.();
                  }}
                >
                  {m.label}
                </button>
              ),
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}

/**
 * A modal window in the site's design — instead of `alert` / `confirm`. The platform's `<dialog>` gives the
 * focus trap and Esc; a click on the dimmed area closes it; on a phone it is a bottom sheet.
 */
export function Modal({ open, onClose, title, children, closeLabel = "Close" }: { open: boolean; onClose: () => void; title: string; children: ReactNode; closeLabel?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className="s-modal"
      aria-labelledby={`${id}-title`}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="s-modal-body">
        <div className="s-modal-head">
          <h2 id={`${id}-title`} className="s-h3">
            {title}
          </h2>
          <button type="button" className="s-icon" onClick={onClose} aria-label={closeLabel}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

/** A hint on hover and on keyboard focus — never the browser's `title` bubble. */
export function Tooltip({ text, children }: { text: string; children: ReactElement<{ "aria-describedby"?: string }> }) {
  const id = useId();
  return (
    <span className="s-tip">
      {cloneElement(children, { "aria-describedby": id })}
      <span role="tooltip" id={id}>
        {text}
      </span>
    </span>
  );
}

/**
 * The header's `<details>` menu closes on a click outside, on Esc and after a link in it is followed
 * (popups-close-on-outside-click) — one listener for the whole page.
 */
export function DetailsDismiss() {
  useEffect(() => {
    const closeAll = (except?: Node) =>
      document.querySelectorAll<HTMLDetailsElement>("details.s-menu[open]").forEach((d) => {
        if (!except || !d.contains(except)) d.open = false;
      });
    const down = (e: PointerEvent) => closeAll(e.target as Node);
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeAll();
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, []);
  return null;
}
