const decimal = new Intl.NumberFormat("pt-PT", {
  maximumFractionDigits: 1,
  useGrouping: false,
});

/** Abreviar apenas a apresentação, sem arredondar para um patamar ainda não atingido. */
export function formatLikeCount(count: number): string {
  if (count < 1_000) return String(count);
  const [unit, suffix] =
    count >= 1_000_000_000
      ? ([1_000_000_000, "mil M"] as const)
      : count >= 1_000_000
        ? ([1_000_000, "M"] as const)
        : ([1_000, "mil"] as const);
  return `${decimal.format(Math.floor(count / (unit / 10)) / 10)} ${suffix}`;
}
