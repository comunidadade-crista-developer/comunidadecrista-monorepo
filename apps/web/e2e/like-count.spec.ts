import { expect, test } from "@playwright/test";
import { formatLikeCount } from "../src/lib/utils/formatLikeCount";

test("contador de Améns abrevia milhares e milhões sem alterar o valor real", () => {
  const cases: Array<[number, string]> = [
    [0, "0"],
    [1, "1"],
    [999, "999"],
    [1_000, "1 mil"],
    [1_250, "1,2 mil"],
    [12_999, "12,9 mil"],
    [999_999, "999,9 mil"],
    [1_000_000, "1 M"],
    [1_250_000, "1,2 M"],
    [1_000_000_000, "1 mil M"],
  ];
  for (const [count, label] of cases)
    expect(formatLikeCount(count)).toBe(label);
});
