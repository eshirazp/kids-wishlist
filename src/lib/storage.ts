const NAME_KEY = "kids-wishlist.claimerName"

export function loadSavedName(): string {
  try {
    return localStorage.getItem(NAME_KEY)?.trim() ?? ""
  } catch {
    return ""
  }
}

export function saveSavedName(name: string): void {
  try {
    localStorage.setItem(NAME_KEY, name)
  } catch {
    // Private browsing can block storage. The claim still goes through.
  }
}
