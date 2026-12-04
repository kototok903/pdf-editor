import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: Date | number) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "medium",
  }).format(date);
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function getFiniteNumber(value: unknown, fallback: number) {
  return isFiniteNumber(value) ? value : fallback;
}

/**
 * Clamps `value` to `[min, max]`. `NaN` resolves to `min`, and an inverted
 * range (`max < min`) collapses to `min`.
 */
export function clamp(value: number, min: number, max: number) {
  if (Number.isNaN(value)) {
    return min;
  }

  return Math.min(Math.max(value, min), Math.max(min, max));
}

export function groupBy<T, K>(
  values: Iterable<T>,
  getKey: (value: T) => K,
): Map<K, T[]> {
  const groups = new Map<K, T[]>();

  for (const value of values) {
    const key = getKey(value);
    const group = groups.get(key);

    if (group) {
      group.push(value);
    } else {
      groups.set(key, [value]);
    }
  }

  return groups;
}
