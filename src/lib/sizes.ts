import type { SizeType } from "./types";

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => String(from + i));
const LETTERS = ["XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL"];
const KIDS = ["0-3 ay", "3-6 ay", "6-12 ay", "1 yaş", "2 yaş", "3 yaş", "4 yaş", "5 yaş", "6 yaş", "7 yaş", "8 yaş", "10 yaş", "12 yaş", "14 yaş"];

export const SIZES: Record<SizeType, string[]> = {
  letter: LETTERS, kids: KIDS, waist: range(28, 42), none: [],
  shoe: range(34, 47), shoe_men: range(38, 47), shoe_women: range(34, 42), shoe_kids: range(16, 37),
};
const rank = (s: string): [number, number] => {
  if (LETTERS.includes(s)) return [0, LETTERS.indexOf(s)];
  if (/^\d+([.,]\d+)?$/.test(s)) return [1, Number(s.replace(",", "."))];
  return KIDS.includes(s) ? [2, KIDS.indexOf(s)] : [3, 0];
};
/** Kiçikdən böyüyə: S, M, L; 36, 37, 38; yaş. */
export const bySize = (a: string, b: string) => {
  const x = rank(a), y = rank(b);
  return x[0] - y[0] || x[1] - y[1];
};
