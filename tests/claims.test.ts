import assert from "node:assert/strict"
import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http"
import type { AddressInfo } from "node:net"
import { after, test } from "node:test"
import {
  claimsSetup,
  classifyClaimsUrl,
  fetchClaims,
  namesMatch,
  parseClaimsMap,
  reconcileAction,
  sendClaimAction,
  type ClaimsMap,
} from "../src/lib/claims.ts"

test("the committed claims URL is a web app link", () => {
  assert.equal(claimsSetup(), "ready")
})

test("classifyClaimsUrl accepts only http(s) links", () => {
  assert.equal(classifyClaimsUrl("  "), "empty")
  assert.equal(classifyClaimsUrl("not a url"), "invalid")
  assert.equal(classifyClaimsUrl("ftp://example.com/exec"), "invalid")
  assert.equal(
    classifyClaimsUrl("https://script.google.com/macros/s/abc/exec"),
    "ready"
  )
})

test("names match after trim and case fold", () => {
  assert.equal(namesMatch("  Grandma ", "grandma"), true)
  assert.equal(namesMatch("Grandma", "Grandpa"), false)
})

test("parseClaimsMap reads item ids and surfaces a lone error", () => {
  assert.deepEqual(parseClaimsMap({ "leon-watch": "Ada", ok: true }), {
    "leon-watch": "Ada",
  })
  assert.throws(
    () => parseClaimsMap({ error: "Sheet is missing." }),
    /Sheet is missing/
  )
})

test("reconcile keeps the server error and checks the refetch", () => {
  assert.deepEqual(
    reconcileAction(
      "claim",
      "leon-watch",
      "Ada",
      { ok: false, error: "Someone just claimed this" },
      { "leon-watch": "Bea" }
    ),
    { ok: false, error: "Someone just claimed this" }
  )
  assert.deepEqual(
    reconcileAction(
      "claim",
      "leon-watch",
      "Ada",
      { ok: true },
      {
        "leon-watch": "Bea",
      }
    ),
    { ok: false, error: "Someone just claimed this" }
  )
  assert.deepEqual(
    reconcileAction(
      "claim",
      "leon-watch",
      "Ada",
      { ok: true },
      {
        "leon-watch": "ada",
      }
    ),
    { ok: true }
  )
  assert.deepEqual(
    reconcileAction("unclaim", "leon-watch", "Ada", { ok: true }, {}),
    { ok: true }
  )
  assert.equal(
    reconcileAction("claim", "leon-watch", "Ada", { ok: true }, null).ok,
    false
  )
})

type Sheet = Map<string, string>

function startSheet() {
  const sheet: Sheet = new Map()
  const server = createServer((req, res) => handle(sheet, req, res))

  return new Promise<{ url: string; close: () => Promise<void> }>((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const address = server.address() as AddressInfo
      resolve({
        url: `http://127.0.0.1:${address.port}`,
        close: () =>
          new Promise((done, reject) => {
            server.close((error) => (error ? reject(error) : done()))
          }),
      })
    })
  })
}

function handle(sheet: Sheet, req: IncomingMessage, res: ServerResponse) {
  if (req.method === "GET") {
    send(res, 200, Object.fromEntries(sheet))
    return
  }
  if (req.method !== "POST") {
    send(res, 405, { ok: false, error: "Unknown action." })
    return
  }

  const chunks: Buffer[] = []
  req.on("data", (chunk: Buffer) => chunks.push(chunk))
  req.on("end", () => {
    const contentType = req.headers["content-type"] ?? ""
    if (!String(contentType).includes("text/plain")) {
      send(res, 200, { ok: false, error: "Expected text/plain." })
      return
    }
    if (req.url === "/empty") {
      res.writeHead(200)
      res.end()
      return
    }

    let body: { action?: string; itemId?: string; name?: string }
    try {
      body = JSON.parse(Buffer.concat(chunks).toString("utf8")) as {
        action?: string
        itemId?: string
        name?: string
      }
    } catch {
      send(res, 200, { ok: false, error: "Could not read that request." })
      return
    }

    const action = String(body.action ?? "")
      .trim()
      .toLowerCase()
    const itemId = String(body.itemId ?? "").trim()
    const name = String(body.name ?? "")
      .replace(/\s+/g, " ")
      .trim()
    if (!name) {
      send(res, 200, { ok: false, error: "Please enter your name." })
      return
    }
    if (action === "claim") {
      if (sheet.has(itemId)) {
        send(res, 200, { ok: false, error: "Someone just claimed this" })
        return
      }
      sheet.set(itemId, name)
      send(res, 200, { ok: true })
      return
    }
    if (action === "unclaim") {
      const existing = sheet.get(itemId)
      if (!existing) {
        send(res, 200, { ok: true })
        return
      }
      if (existing.trim().toLowerCase() !== name.toLowerCase()) {
        send(res, 200, {
          ok: false,
          error:
            "Only the person who claimed this can undo it. Enter the same name they used.",
        })
        return
      }
      sheet.delete(itemId)
      send(res, 200, { ok: true })
      return
    }
    send(res, 200, { ok: false, error: "Unknown action." })
  })
}

function send(
  res: ServerResponse,
  status: number,
  payload: ClaimsMap | object
) {
  res.writeHead(status, { "Content-Type": "application/json" })
  res.end(JSON.stringify(payload))
}

const servers: Array<() => Promise<void>> = []

after(async () => {
  await Promise.all(servers.splice(0).map((close) => close()))
})

test("claim, block a second claim, and unclaim only for the same name", async () => {
  const sheet = await startSheet()
  servers.push(sheet.close)

  assert.deepEqual(await fetchClaims(sheet.url), {})

  const claimed = await sendClaimAction(
    "claim",
    "leon-watch",
    "Grandma",
    sheet.url
  )
  assert.deepEqual(claimed, { ok: true })
  assert.deepEqual(await fetchClaims(sheet.url), { "leon-watch": "Grandma" })

  const raced = await sendClaimAction(
    "claim",
    "leon-watch",
    "Aunt May",
    sheet.url
  )
  assert.deepEqual(raced, { ok: false, error: "Someone just claimed this" })

  const wrong = await sendClaimAction(
    "unclaim",
    "leon-watch",
    "Aunt May",
    sheet.url
  )
  assert.equal(wrong.ok, false)

  const removed = await sendClaimAction(
    "unclaim",
    "leon-watch",
    " grandma ",
    sheet.url
  )
  assert.deepEqual(removed, { ok: true })
  assert.deepEqual(await fetchClaims(sheet.url), {})
})

test("an empty Apps Script body is treated as success so the refetch can confirm it", async () => {
  const sheet = await startSheet()
  servers.push(sheet.close)
  const result = await sendClaimAction(
    "claim",
    "leon-watch",
    "Ada",
    `${sheet.url}/empty`
  )
  assert.deepEqual(result, { ok: true })
})
