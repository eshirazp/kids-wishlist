import assert from "node:assert/strict"
import { test } from "node:test"
import { EGG_SEQUENCE, advanceEggSequence } from "../src/lib/easterEgg.ts"
import type { SectionId } from "../src/lib/wishlist.ts"

test("the nine-click sequence shows the egg and then can start again", () => {
  let progress = 0
  let triggered = false
  for (const click of EGG_SEQUENCE) {
    const step = advanceEggSequence(progress, click)
    progress = step.progress
    triggered = step.triggered
  }
  assert.equal(triggered, true)
  assert.equal(progress, 0)

  const again = advanceEggSequence(progress, "leon")
  assert.equal(again.triggered, false)
  assert.equal(again.progress, 1)
})

test("a click that breaks the sequence does not trigger it", () => {
  let progress = 0
  for (const click of ["leon", "marcus", "both", "leon"] as SectionId[]) {
    const step = advanceEggSequence(progress, click)
    progress = step.progress
    assert.equal(step.triggered, false)
  }
  assert.equal(progress, 1)
})

test("a stray click that is not leon clears the sequence", () => {
  const started = advanceEggSequence(0, "leon")
  const missed = advanceEggSequence(started.progress, "both")
  assert.equal(missed.triggered, false)
  assert.equal(missed.progress, 0)
})
