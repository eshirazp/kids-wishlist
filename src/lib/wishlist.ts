export const SECTIONS = [
  { id: "leon", label: "Leon" },
  { id: "marcus", label: "Marcus" },
  { id: "both", label: "For both boys" },
] as const

export const DO_NOT_BUY_TAB = {
  id: "do-not-buy",
  label: "Do not buy",
} as const

export const TABS = [...SECTIONS, DO_NOT_BUY_TAB] as const

export type SectionId = (typeof SECTIONS)[number]["id"]
export type TabId = (typeof TABS)[number]["id"]

export type WishlistItem = {
  id: string
  title: string
  note?: string
  link?: string
}

export type ParsedWishlist = {
  sections: Record<SectionId, WishlistItem[]>
  doNotBuy: string[]
  problems: string[]
}

const SECTION_IDS = new Set<string>(SECTIONS.map((section) => section.id))
const TAB_IDS = new Set<string>(TABS.map((tab) => tab.id))

/** Reads #leon, #marcus, #both, or #do-not-buy. Anything else means the page default. */
export function sectionFromHash(hash: string): TabId | null {
  let raw = hash.replace(/^#/, "").trim()
  try {
    raw = decodeURIComponent(raw)
  } catch {
    return null
  }
  const id = raw.toLowerCase()
  if (TAB_IDS.has(id)) return id as TabId
  return null
}

/** Short addresses stay as written. A long address becomes a short button label. */
/** Keeps list order, then places the checks gift at the end. */
export function withChecksLast(items: WishlistItem[]): WishlistItem[] {
  const rest: WishlistItem[] = []
  const checks: WishlistItem[] = []
  for (const item of items) {
    if (item.id === "both-checks") checks.push(item)
    else rest.push(item)
  }
  return [...rest, ...checks]
}

export function linkLabel(link: string): string {
  if (link.length <= 48) return link
  try {
    const host = new URL(link).hostname.replace(/^www\./, "")
    return `See it on ${host}`
  } catch {
    return "Open this link"
  }
}

export function parseWishlist(data: unknown): ParsedWishlist {
  const problems: string[] = []
  const sections: Record<SectionId, WishlistItem[]> = {
    leon: [],
    marcus: [],
    both: [],
  }

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return {
      sections,
      doNotBuy: [],
      problems: ["The wishlist file needs to be a list of gifts."],
    }
  }

  const record = data as Record<string, unknown>
  const seen = new Map<string, string>()

  for (const key of Object.keys(record)) {
    if (key.startsWith("_") || SECTION_IDS.has(key) || key === "doNotBuy") {
      continue
    }
    problems.push(
      `"${key}" isn't a section the site shows. Use leon, marcus, both, or doNotBuy.`
    )
  }

  const doNotBuy = parseDoNotBuy(record.doNotBuy, problems)

  for (const section of SECTIONS) {
    const raw = record[section.id]
    if (raw === undefined) {
      problems.push(`The "${section.id}" section is missing.`)
      continue
    }
    if (!Array.isArray(raw)) {
      problems.push(`The "${section.id}" section needs to be a list of items.`)
      continue
    }

    raw.forEach((entry, index) => {
      const place = `${section.label}, item ${index + 1}`
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
        problems.push(`${place} needs an id and a title.`)
        return
      }

      const item = entry as Record<string, unknown>
      const id = typeof item.id === "string" ? item.id.trim() : ""
      const title = typeof item.title === "string" ? item.title.trim() : ""
      if (!id || !title) {
        problems.push(`${place} needs both an id and a title.`)
        return
      }

      let note: string | undefined
      if (item.note !== undefined) {
        if (typeof item.note !== "string") {
          problems.push(`${place} has a note that isn't text.`)
          return
        }
        const trimmed = item.note.trim()
        if (trimmed) note = trimmed
      }

      let link: string | undefined
      if (item.link !== undefined) {
        if (typeof item.link !== "string") {
          problems.push(`${place} has a link that isn't text.`)
          return
        }
        const trimmed = item.link.trim()
        if (trimmed) {
          let url: URL
          try {
            url = new URL(trimmed)
          } catch {
            problems.push(
              `${place} has a link that isn't a web address. Use a short https link.`
            )
            return
          }
          if (url.protocol !== "https:" && url.protocol !== "http:") {
            problems.push(
              `${place} has a link that needs to start with https://.`
            )
            return
          }
          link = trimmed
        }
      }

      const previous = seen.get(id)
      if (previous) {
        problems.push(
          `The id "${id}" is used more than once (${previous} and ${section.label}). Ids have to stay unique, or those gifts share one claim.`
        )
      } else {
        seen.set(id, section.label)
      }

      const parsed: WishlistItem = { id, title }
      if (note) parsed.note = note
      if (link) parsed.link = link
      sections[section.id].push(parsed)
    })
  }

  return { sections, doNotBuy, problems }
}

function parseDoNotBuy(raw: unknown, problems: string[]): string[] {
  if (raw === undefined) return []
  if (!Array.isArray(raw)) {
    problems.push('The "doNotBuy" list needs to be a list of names.')
    return []
  }
  const names: string[] = []
  raw.forEach((entry, index) => {
    if (typeof entry !== "string" || !entry.trim()) {
      problems.push(
        `Do not buy, item ${index + 1} needs to be words, like "Cars".`
      )
      return
    }
    names.push(entry.trim())
  })
  return names
}

export async function loadWishlist(): Promise<
  | { status: "ready"; wishlist: ParsedWishlist }
  | { status: "error"; message: string }
> {
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}wishlist.json`, {
      cache: "no-store",
    })
    if (!response.ok) {
      return {
        status: "error",
        message:
          "The list didn't load. Check the connection and tap try again.",
      }
    }

    let data: unknown
    try {
      const raw = (await response.text()).replace(/^\uFEFF/, "")
      data = JSON.parse(raw)
    } catch {
      return {
        status: "error",
        message:
          "The wishlist file has a typo, so the list can't be shown. Elush can undo the last edit.",
      }
    }

    return { status: "ready", wishlist: parseWishlist(data) }
  } catch {
    return {
      status: "error",
      message: "The list didn't load. Check the connection and tap try again.",
    }
  }
}
