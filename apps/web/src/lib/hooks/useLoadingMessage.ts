import { useEffect, useState } from "react";

const DEFAULT_STAGES = [
  { delayMs: 0, text: "A contactar o servidor" },
  { delayMs: 3000, text: "A tentar acordar o servidor" },
  { delayMs: 8000, text: "A sincronizar" },
] as const;

export function useLoadingMessage(active: boolean): string {
  const [msg, setMsg] = useState<string>(DEFAULT_STAGES[0].text);

  useEffect(() => {
    if (!active) {
      setMsg(DEFAULT_STAGES[0].text);
      return;
    }
    const timers = DEFAULT_STAGES.slice(1).map((stage) =>
      setTimeout(() => setMsg(stage.text), stage.delayMs),
    );
    return () => timers.forEach(clearTimeout);
  }, [active]);

  return msg;
}
