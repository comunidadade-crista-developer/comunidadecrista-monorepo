import { useId } from "react";
import type { PostCategory } from "@/lib/api/posts";

export type CategorySelection = "all" | PostCategory;

const OPTIONS: { value: CategorySelection; label: string }[] = [
  { value: "all", label: "Todas as categorias" },
  { value: "ensinamento", label: "Ensinamentos" },
  { value: "letra_cancao", label: "Letras de canções" },
  { value: "entendimento", label: "Entendimentos" },
];

export function CategoryFilter({
  value,
  onChange,
}: {
  value: CategorySelection;
  onChange: (value: CategorySelection) => void;
}) {
  const id = useId();
  return (
    <div className="flex flex-wrap items-center gap-2 text-[length:var(--fs-sm)]">
      <label htmlFor={id}>Categoria</label>
      <select
        id={id}
        className="min-h-11 min-w-0 max-w-full rounded-[var(--radius-md)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 text-[color:var(--color-text)]"
        value={value}
        onChange={(event) => {
          const option = OPTIONS.find(
            (item) => item.value === event.target.value,
          );
          if (option) onChange(option.value);
        }}
      >
        {OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
