"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search } from "lucide-react";

import { cn } from "@/lib/utils";

export type PremiumSelectOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

export type PremiumSelectProps = {
  value: string;
  onValueChange: (value: string) => void;
  options: readonly PremiumSelectOption[];
  placeholder?: string;
  disabled?: boolean;
  /** Force search UI. Defaults to on when there are 8+ options. */
  searchable?: boolean;
  searchPlaceholder?: string;
  className?: string;
  triggerClassName?: string;
  id?: string;
  name?: string;
  required?: boolean;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-invalid"?: boolean | "true" | "false";
  "aria-describedby"?: string;
  size?: "sm" | "md" | "lg";
};

type MenuPos = {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  placement: "bottom" | "top";
};

const SEARCH_THRESHOLD = 8;
const MENU_GAP = 6;
const VIEWPORT_PAD = 8;

export function PremiumSelect({
  value,
  onValueChange,
  options,
  placeholder = "Select…",
  disabled = false,
  searchable,
  searchPlaceholder = "Search…",
  className,
  triggerClassName,
  id,
  name,
  required,
  size = "md",
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
}: PremiumSelectProps) {
  const listboxId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlight, setHighlight] = useState<string | null>(null);
  const [menuPos, setMenuPos] = useState<MenuPos | null>(null);
  const [mounted, setMounted] = useState(false);

  const enableSearch = searchable ?? options.length >= SEARCH_THRESHOLD;

  const selected = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) || opt.value.toLowerCase().includes(q),
    );
  }, [options, query]);

  useEffect(() => {
    setMounted(true);
  }, []);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const viewportH = window.innerHeight;
    const viewportW = window.innerWidth;
    const spaceBelow = viewportH - rect.bottom - VIEWPORT_PAD;
    const spaceAbove = rect.top - VIEWPORT_PAD;
    const preferredMax = Math.min(280, Math.max(spaceBelow, spaceAbove, 120));
    const placeTop = spaceBelow < 160 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(120, Math.min(preferredMax, placeTop ? spaceAbove - MENU_GAP : spaceBelow - MENU_GAP));

    let left = rect.left;
    const width = Math.max(rect.width, 160);
    if (left + width > viewportW - VIEWPORT_PAD) {
      left = Math.max(VIEWPORT_PAD, viewportW - VIEWPORT_PAD - width);
    }

    setMenuPos({
      top: placeTop ? rect.top - MENU_GAP : rect.bottom + MENU_GAP,
      left,
      width,
      maxHeight,
      placement: placeTop ? "top" : "bottom",
    });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const onScroll = () => updatePosition();
    const onResize = () => updatePosition();
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open, updatePosition, filtered.length, query]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setHighlight(null);
      return;
    }
    const firstEnabled =
      filtered.find((opt) => !opt.disabled && opt.value === value) ||
      filtered.find((opt) => !opt.disabled) ||
      null;
    setHighlight(firstEnabled?.value ?? null);
    const t = window.setTimeout(() => {
      if (enableSearch) searchRef.current?.focus();
      else menuRef.current?.focus();
    }, 0);
    return () => window.clearTimeout(t);
  }, [open, enableSearch]); // eslint-disable-line react-hooks/exhaustive-deps -- reset only on open

  useEffect(() => {
    if (!open || !highlight) return;
    optionRefs.current.get(highlight)?.scrollIntoView({ block: "nearest" });
  }, [highlight, open, filtered]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
    };
  }, [open]);

  const close = useCallback(() => {
    setOpen(false);
    triggerRef.current?.focus();
  }, []);

  const selectOption = useCallback(
    (opt: PremiumSelectOption) => {
      if (opt.disabled) return;
      onValueChange(opt.value);
      setOpen(false);
      triggerRef.current?.focus();
    },
    [onValueChange],
  );

  const moveHighlight = useCallback(
    (dir: 1 | -1) => {
      const enabled = filtered.filter((opt) => !opt.disabled);
      if (enabled.length === 0) return;
      const idx = enabled.findIndex((opt) => opt.value === highlight);
      const next =
        idx === -1
          ? dir === 1
            ? enabled[0]
            : enabled[enabled.length - 1]
          : enabled[(idx + dir + enabled.length) % enabled.length];
      setHighlight(next.value);
    },
    [filtered, highlight],
  );

  const onTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      if (event.key === "ArrowDown") moveHighlight(1);
      if (event.key === "ArrowUp") moveHighlight(-1);
      if (event.key === "Enter" || event.key === " ") {
        const opt = filtered.find((row) => row.value === highlight);
        if (opt) selectOption(opt);
      }
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      close();
    }
  };

  const onMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveHighlight(1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      moveHighlight(-1);
    } else if (event.key === "Home") {
      event.preventDefault();
      const first = filtered.find((opt) => !opt.disabled);
      if (first) setHighlight(first.value);
    } else if (event.key === "End") {
      event.preventDefault();
      const enabled = filtered.filter((opt) => !opt.disabled);
      const last = enabled[enabled.length - 1];
      if (last) setHighlight(last.value);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const opt = filtered.find((row) => row.value === highlight);
      if (opt) selectOption(opt);
    } else if (event.key === "Escape") {
      event.preventDefault();
      close();
    } else if (event.key === "Tab") {
      setOpen(false);
    }
  };

  const sizeClass =
    size === "sm" ? "h-9 text-[12.5px]" : size === "lg" ? "h-12 text-[13.5px]" : "h-11 text-[13.5px]";

  const menuStyle: CSSProperties | undefined = menuPos
    ? {
        position: "fixed",
        left: menuPos.left,
        width: menuPos.width,
        maxHeight: menuPos.maxHeight,
        zIndex: 80,
        ...(menuPos.placement === "bottom"
          ? { top: menuPos.top }
          : { bottom: window.innerHeight - menuPos.top, top: "auto" }),
      }
    : undefined;

  return (
    <div className={cn("relative w-full min-w-0", className)}>
      {name ? (
        <input
          type="hidden"
          name={name}
          value={value}
          required={required}
          disabled={disabled}
          tabIndex={-1}
          aria-hidden
        />
      ) : null}

      <button
        ref={triggerRef}
        type="button"
        id={id}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-invalid={ariaInvalid}
        aria-describedby={ariaDescribedBy}
        onClick={() => {
          if (disabled) return;
          setOpen((prev) => !prev);
        }}
        onKeyDown={onTriggerKeyDown}
        className={cn(
          "flex w-full min-w-0 items-center justify-between gap-2 rounded-xl border bg-card px-3.5 font-semibold text-foreground outline-none transition-all",
          "font-[family-name:var(--font-body)]",
          sizeClass,
          open
            ? "border-[color:var(--apex-teal)] bg-card ring-4 ring-[color:var(--apex-teal)]/20"
            : "border-border hover:border-[color:var(--apex-teal)]/40",
          ariaInvalid === true || ariaInvalid === "true"
            ? "border-destructive ring-4 ring-destructive/15"
            : null,
          disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
          triggerClassName,
        )}
      >
        <span
          className={cn(
            "min-w-0 flex-1 truncate text-left",
            selected ? "text-foreground" : "text-muted-foreground",
          )}
        >
          {selected?.label ?? placeholder}
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200",
            open && "rotate-180 text-[color:var(--apex-teal-dark)]",
          )}
          aria-hidden
        />
      </button>

      {mounted && open && menuPos
        ? createPortal(
            <div
              ref={menuRef}
              id={listboxId}
              role="listbox"
              tabIndex={-1}
              aria-activedescendant={highlight ? `${listboxId}-${highlight}` : undefined}
              style={menuStyle}
              onKeyDown={onMenuKeyDown}
              className={cn(
                "flex flex-col overflow-hidden rounded-xl border border-border/80 bg-card shadow-[0_12px_40px_rgba(33,70,143,0.12),0_2px_8px_rgba(15,23,42,0.06)]",
                "font-[family-name:var(--font-body)]",
              )}
            >
              {enableSearch ? (
                <div className="border-b border-border/70 p-2">
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                      aria-hidden
                    />
                    <input
                      ref={searchRef}
                      type="text"
                      value={query}
                      onChange={(e) => {
                        setQuery(e.target.value);
                        setHighlight(null);
                      }}
                      onKeyDown={onMenuKeyDown}
                      placeholder={searchPlaceholder}
                      className="h-9 w-full rounded-lg border border-transparent bg-muted/40 pl-8 pr-3 text-[13px] font-medium text-foreground outline-none placeholder:text-muted-foreground focus:border-[color:var(--apex-teal)]/50 focus:bg-card focus:ring-2 focus:ring-[color:var(--apex-teal)]/20"
                      aria-label={searchPlaceholder}
                    />
                  </div>
                </div>
              ) : null}

              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5" style={{ maxHeight: enableSearch ? menuPos.maxHeight - 52 : menuPos.maxHeight }}>
                {filtered.length === 0 ? (
                  <p className="px-3 py-2.5 text-[13px] text-muted-foreground">No matches</p>
                ) : (
                  filtered.map((opt) => {
                    const isSelected = opt.value === value;
                    const isActive = opt.value === highlight;
                    return (
                      <div
                        key={opt.value}
                        ref={(node) => {
                          if (node) optionRefs.current.set(opt.value, node);
                          else optionRefs.current.delete(opt.value);
                        }}
                        id={`${listboxId}-${opt.value}`}
                        role="option"
                        aria-selected={isSelected}
                        aria-disabled={opt.disabled || undefined}
                        onMouseEnter={() => {
                          if (!opt.disabled) setHighlight(opt.value);
                        }}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => selectOption(opt)}
                        className={cn(
                          "flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-[13.5px] font-medium transition-colors",
                          opt.disabled && "cursor-not-allowed opacity-40",
                          isSelected
                            ? "bg-[color:var(--apex-teal)]/15 text-[color:var(--apex-teal-dark)]"
                            : isActive
                              ? "bg-muted/70 text-foreground"
                              : "text-foreground/85 hover:bg-muted/50",
                        )}
                      >
                        <span className="min-w-0 flex-1 truncate">{opt.label}</span>
                        {isSelected ? (
                          <Check className="h-4 w-4 shrink-0 text-[color:var(--apex-teal-dark)]" aria-hidden />
                        ) : (
                          <span className="h-4 w-4 shrink-0" aria-hidden />
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
