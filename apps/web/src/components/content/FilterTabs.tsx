import { cn } from "@/lib/utils/cn";

export interface FilterTab<T extends string> {
  value: T;
  label: string;
}

export interface FilterTabsProps<T extends string> {
  tabs: FilterTab<T>[];
  value: T;
  onChange: (v: T) => void;
  ariaLabel: string;
}

export function FilterTabs<T extends string>({
  tabs,
  value,
  onChange,
  ariaLabel,
}: FilterTabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex gap-1 overflow-x-auto"
    >
      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <button
            key={tab.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.value)}
            className={cn(
              "shrink-0 h-9 px-3 rounded-[var(--radius-md)] text-[length:var(--fs-sm)] whitespace-nowrap",
              active
                ? "bg-[color:var(--color-primary)] text-[color:var(--color-primary-fg)] font-medium"
                : "text-[color:var(--color-text-muted)] hover:bg-[color:var(--color-surface-2)]",
            )}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
