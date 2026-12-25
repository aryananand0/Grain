export interface Row<T> { items: T[]; widths: number[]; height: number }

/**
 * Lays pictures out in full-width rows without cropping any of them.
 * A row closes as soon as its natural height at full width drops to `target`; the last row keeps `target` and stays ragged.
 */
export function justify<T>(list: T[], ratio: (t: T) => number, width: number, target: number, gap: number): Row<T>[] {
  const rows: Row<T>[] = []
  let row: T[] = [], sum = 0
  const flush = (h: number) => {
    const height = Math.round(h)
    rows.push({ items: row, widths: row.map((t) => ratio(t) * h), height })
    row = []; sum = 0
  }
  for (const t of list) {
    row.push(t)
    sum += ratio(t)
    const h = (width - gap * (row.length - 1)) / sum
    if (h <= target) flush(h)
  }
  if (row.length) flush(Math.min(target, (width - gap * (row.length - 1)) / sum))
  return rows
}
