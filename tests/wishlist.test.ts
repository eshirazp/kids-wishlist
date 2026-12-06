import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"
import {
  linkLabel,
  parseWishlist,
  sectionFromHash,
  withChecksLast,
} from "../src/lib/wishlist.ts"

test("starter wishlist has the three gifts and no problems", () => {
  const data = JSON.parse(
    readFileSync(new URL("../public/wishlist.json", import.meta.url), "utf8")
  ) as unknown
  const wishlist = parseWishlist(data)

  assert.deepEqual(wishlist.problems, [], wishlist.problems.join("\n"))
  const rug = wishlist.sections.both.find((item) => item.id === "both-rug")
  assert.deepEqual(rug, {
    id: "both-rug",
    title: "Ruggable About Town Green Tufted Rug",
    note: "8x10 size. Final sale, so please claim it here if you buy it.",
    link: "https://ruggable.com/products/about-town-green-tufted-rug?system=rug-cvr&size=8x10",
  })
  assert.equal(
    wishlist.sections.both.find((item) => item.id === "both-ride-on-car")?.link,
    "https://a.co/d/0djsH5pe"
  )
  assert.equal(
    wishlist.sections.both.find((item) => item.id === "both-checks")?.note,
    "Or checks made payable to Elush Shirazpour"
  )
  assert.deepEqual(wishlist.doNotBuy, [
    "Cars",
    "Car ramps",
    "Furniture",
    "Violent toys or swords",
  ])
})

test("checks is always shown last and the other gifts stay in order", () => {
  const ordered = withChecksLast([
    { id: "both-checks", title: "Checks" },
    { id: "both-ride-on-car", title: "Car" },
    { id: "both-rug", title: "Rug" },
  ])
  assert.deepEqual(
    ordered.map((item) => item.id),
    ["both-ride-on-car", "both-rug", "both-checks"]
  )
  assert.deepEqual(
    withChecksLast([
      { id: "both-ride-on-car", title: "Car" },
      { id: "both-rug", title: "Rug" },
    ]).map((item) => item.id),
    ["both-ride-on-car", "both-rug"]
  )
})

test("a long link keeps the full address and shows a short label", () => {
  assert.equal(
    linkLabel(
      "https://ruggable.com/products/about-town-green-tufted-rug?system=rug-cvr&size=8x10"
    ),
    "See it on ruggable.com"
  )
  assert.equal(
    linkLabel("https://www.kiwico.com/koala"),
    "https://www.kiwico.com/koala"
  )
})

test("a bad link is reported and skipped", () => {
  const wishlist = parseWishlist({
    leon: [{ id: "leon-toy", title: "Toy", link: "javascript:alert(1)" }],
    marcus: [],
    both: [],
  })
  assert.equal(wishlist.sections.leon.length, 0)
  assert.match(wishlist.problems.join(" "), /https/)
})

test("a tab hash selects that list, and anything else stays the default", () => {
  assert.equal(sectionFromHash("#leon"), "leon")
  assert.equal(sectionFromHash("#Marcus"), "marcus")
  assert.equal(sectionFromHash("both"), "both")
  assert.equal(sectionFromHash("#do-not-buy"), "do-not-buy")
  assert.equal(sectionFromHash(""), null)
  assert.equal(sectionFromHash("#shoes"), null)
})

test("duplicate ids are reported and still shown", () => {
  const wishlist = parseWishlist({
    leon: [{ id: "shared", title: "Blocks" }],
    marcus: [{ id: "shared", title: "Blocks again" }],
    both: [],
  })

  assert.equal(wishlist.sections.leon.length, 1)
  assert.equal(wishlist.sections.marcus.length, 1)
  assert.match(wishlist.problems.join(" "), /shared/)
})

test("a missing title is skipped with a plain problem", () => {
  const wishlist = parseWishlist({
    leon: [{ id: "leon-books" }],
    marcus: [],
    both: [],
  })

  assert.equal(wishlist.sections.leon.length, 0)
  assert.match(wishlist.problems.join(" "), /id and a title/)
})

test("broken json shape does not throw", () => {
  const wishlist = parseWishlist(null)
  assert.equal(wishlist.problems.length, 1)
  assert.deepEqual(wishlist.sections.leon, [])
})
