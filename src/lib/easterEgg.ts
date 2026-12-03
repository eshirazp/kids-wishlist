import type { SectionId } from "./wishlist.ts"

export const EGG_SEQUENCE = [
  "leon",
  "marcus",
  "both",
  "marcus",
  "leon",
  "marcus",
  "both",
  "marcus",
  "leon",
] as const satisfies readonly SectionId[]

export function advanceEggSequence(
  progress: number,
  click: SectionId
): { progress: number; triggered: boolean } {
  if (click === EGG_SEQUENCE[progress]) {
    const next = progress + 1
    if (next === EGG_SEQUENCE.length) return { progress: 0, triggered: true }
    return { progress: next, triggered: false }
  }
  if (click === EGG_SEQUENCE[0]) return { progress: 1, triggered: false }
  return { progress: 0, triggered: false }
}
