import type { SizeType } from "./types";

const range = (from: number, to: number, step = 1) =>
  Array.from({ length: (to - from) / step + 1 }, (_, i) => String(from + i * step));

export const SIZES: Record<SizeType, string[]> = {
  letter: ["XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL"],
  waist: range(28, 42),
  shoe: range(20, 46),
  kids: ["0-3 ay", "3-6 ay", "6-12 ay", "1 yaş", "2 yaş", "3 yaş", "4 yaş", "5 yaş", "6 yaş", "7 yaş", "8 yaş", "10 yaş", "12 yaş", "14 yaş"],
  none: [],
};
const ORDER = Object.values(SIZES).flat();
/** S, M, L sırası ilə; tanınmayan ölçülər sonda. */
export const bySize = (a: string, b: string) => {
  const [x, y] = [ORDER.indexOf(a), ORDER.indexOf(b)];
  return (x < 0 ? 999 : x) - (y < 0 ? 999 : y);
};
