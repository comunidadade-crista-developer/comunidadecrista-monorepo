import {
  useComposerStore,
  type ComposerPrefill,
} from "@/lib/stores/composerStore";
import { useAuth } from "@/lib/hooks/useAuth";
import { Avatar } from "../Avatar";
import { Card } from "../Card";

export interface ComposerTriggerProps {
  placeholder?: string;
  prefill?: ComposerPrefill;
}

export function ComposerTrigger({
  placeholder,
  prefill,
}: ComposerTriggerProps) {
  const { user } = useAuth();
  const open = useComposerStore((s) => s.open);

  const text =
    placeholder ?? `No que estás a pensar, ${user?.username ?? "irmão"}?`;

  return (
    <Card
      interactive
      onClick={() => open(prefill)}
      className="flex items-center gap-3 cursor-pointer"
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          open(prefill);
        }
      }}
    >
      <Avatar username={user?.username ?? "?"} size="md" />
      <span className="flex-1 text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)] truncate">
        {text}
      </span>
    </Card>
  );
}
