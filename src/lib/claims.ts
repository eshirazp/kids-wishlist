import { CLAIMS_WEB_APP_URL } from "../config.ts"

export type ClaimsMap = Record<string, string>
export type ClaimAction = "claim" | "unclaim"
export type ClaimActionResult = { ok: true } | { ok: false; error: string }
export type ClaimsSetup = "ready" | "empty" | "invalid"

export function cleanName(value: string): string {
  return value.replace(/\s+/g, " ").trim()
}

export function namesMatch(a: string, b: string): boolean {
  return cleanName(a).toLowerCase() === cleanName(b).toLowerCase()
}

export function classifyClaimsUrl(raw: string): ClaimsSetup {
  const trimmed = raw.trim()
  if (!trimmed) return "empty"
  try {
    const url = new URL(trimmed)
    if (url.protocol !== "https:" && url.protocol !== "http:") return "invalid"
    return "ready"
  } catch {
    return "invalid"
  }
}

export function claimsSetup(): ClaimsSetup {
  return classifyClaimsUrl(CLAIMS_WEB_APP_URL)
}

export function claimsWebAppUrl(): string | null {
  const trimmed = CLAIMS_WEB_APP_URL.trim()
  if (classifyClaimsUrl(trimmed) !== "ready") return null
  return new URL(trimmed).toString()
}

export function claimsSetupMessage(
  setup: Exclude<ClaimsSetup, "ready">
): string {
  if (setup === "empty") {
    return "Claims aren't set up yet. You can still look through the ideas."
  }
  return "Claims aren't set up yet. The claims link needs a quick fix, and the ideas are still here."
}

export function parseClaimsMap(data: unknown): ClaimsMap {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Couldn't read the claims. Try refreshing the page.")
  }

  const record = data as Record<string, unknown>
  const claims: ClaimsMap = {}
  for (const [key, value] of Object.entries(record)) {
    if (key === "error" || key === "ok") continue
    if (typeof value !== "string") continue
    const name = value.trim()
    if (name) claims[key] = name
  }

  if (typeof record.error === "string" && Object.keys(claims).length === 0) {
    throw new Error(record.error.trim() || "Couldn't read the claims.")
  }

  return claims
}

export function reconcileAction(
  action: ClaimAction,
  itemId: string,
  name: string,
  result: ClaimActionResult,
  claims: ClaimsMap | null
): ClaimActionResult {
  if (!result.ok) return result
  if (!claims) {
    return {
      ok: false,
      error:
        "Couldn't refresh the list. Close this and check the gift. It may already be updated.",
    }
  }

  const claimer = claims[itemId]
  if (action === "claim") {
    if (claimer && namesMatch(claimer, name)) return { ok: true }
    if (claimer) return { ok: false, error: "Someone just claimed this" }
    return { ok: false, error: "Couldn't save the claim. Please try again." }
  }

  if (!claimer) return { ok: true }
  return {
    ok: false,
    error:
      "Only the person who claimed this can undo it. Enter the same name they used.",
  }
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text()
  if (!text.trim()) return undefined
  return JSON.parse(text) as unknown
}

export async function fetchClaims(endpoint?: string): Promise<ClaimsMap> {
  const resolved = endpoint ?? claimsWebAppUrl()
  if (!resolved) throw new Error("Claims aren't set up yet.")

  const url = new URL(resolved)
  url.searchParams.set("_", String(Date.now()))

  let response: Response
  try {
    response = await fetch(url, { method: "GET", cache: "no-store" })
  } catch (error) {
    throw new Error(
      "Couldn't reach the claims sheet. Check the connection and try again.",
      { cause: error }
    )
  }

  if (!response.ok) {
    throw new Error(
      "Couldn't load who has claimed what. Try again in a moment."
    )
  }

  try {
    return parseClaimsMap(await readJson(response))
  } catch (error) {
    if (
      error instanceof Error &&
      !(error instanceof SyntaxError) &&
      error.message
    ) {
      throw error
    }
    throw new Error("Couldn't read the claims. Try refreshing the page.", {
      cause: error,
    })
  }
}

export async function sendClaimAction(
  action: ClaimAction,
  itemId: string,
  name: string,
  endpoint?: string
): Promise<ClaimActionResult> {
  const resolved = endpoint ?? claimsWebAppUrl()
  if (!resolved) return { ok: false, error: "Claims aren't set up yet." }

  let response: Response
  try {
    response = await fetch(resolved, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action, itemId, name }),
    })
  } catch {
    return {
      ok: false,
      error:
        "Couldn't reach the claims sheet. Check the connection and try again.",
    }
  }

  const text = await response.text()
  if (!text.trim()) return { ok: true }

  let data: unknown
  try {
    data = JSON.parse(text) as unknown
  } catch {
    return {
      ok: false,
      error: "The claims service sent an unexpected reply. Please try again.",
    }
  }

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return {
      ok: false,
      error: "The claims service sent an unexpected reply. Please try again.",
    }
  }

  const record = data as Record<string, unknown>
  if (record.ok === false) {
    const error =
      typeof record.error === "string" && record.error.trim()
        ? record.error.trim()
        : "Something went wrong. Please try again."
    return { ok: false, error }
  }

  if (!response.ok) {
    return { ok: false, error: "Couldn't save that. Please try again." }
  }

  return { ok: true }
}
