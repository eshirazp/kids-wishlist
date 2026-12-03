import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"
import { parseWishlist, sectionFromHash } from "../src/lib/wishlist.ts"

test("starter wishlist has the three gifts and no problems", () => {
  const data = JSON.parse(
    readFileSync(new URL("../public/wishlist.json", import.meta.url), "utf8")
  ) as unknown
  const wishlist = parseWishlist(data)

  assert.deepEqual(wishlist.problems, [], wishlist.problems.join("\n"))
  assert.deepEqual(wishlist.sections.leon, [
    { id: "leon-watch", title: "Watch" },
    { id: "leon-batmobile", title: "Batmobile" },
    {
      id: "leon-batman-things",
      title: "Batman things",
      note: "Non-violent please",
    },
    {
      id: "leon-clothes",
      title: "Clothes",
      note: "Shirts size 4-5, pants size 3",
    },
    { id: "leon-shoes", title: "Shoes", note: "Size 9C-10C" },
    {
      id: "leon-lakers",
      title: "Lakers jersey or shirt",
      note: "Shirt size 4-5",
    },
  ])
  assert.deepEqual(wishlist.sections.marcus, [
    { id: "marcus-shoes", title: "Shoes", note: "Size 4C" },
    { id: "marcus-clothes", title: "Clothes", note: "18 months" },
    { id: "marcus-rain-coat", title: "Rain coat", note: "18 months" },
  ])
  assert.deepEqual(wishlist.sections.both, [
    {
      id: "both-ride-on-car",
      title: "2-seater ride-on car",
      note: "Fits both kids, parent remote control, long battery life",
      link: "https://www.amazon.com/dp/B0GF7VGM1M",
    },
    {
      id: "both-checks",
      title: "Checks made out to cash",
      note: "Or checks made payable to Elush Shirazpour",
    },
  ])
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
