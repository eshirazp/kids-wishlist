import { useCallback, useEffect, useRef, useState } from "react"
import { ClaimDialog, type PendingClaim } from "@/components/ClaimDialog.tsx"
import { Lights } from "@/components/HolidayDecor.tsx"
import { ItemCard } from "@/components/ItemCard.tsx"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  claimsSetup,
  claimsSetupMessage,
  fetchClaims,
  type ClaimsMap,
} from "@/lib/claims.ts"
import {
  loadWishlist,
  SECTIONS,
  sectionFromHash,
  type ParsedWishlist,
  type SectionId,
  type WishlistItem,
} from "@/lib/wishlist.ts"

type WishlistState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; wishlist: ParsedWishlist }

type ClaimsState = {
  status: "off" | "loading" | "ready" | "error"
  message: string | null
  claims: ClaimsMap
}

function writeTabHash(next: SectionId) {
  const url = new URL(window.location.href)
  url.hash = next
  if (url.hash === window.location.hash) return
  history.pushState(null, "", url)
}

function initialClaimsState(): ClaimsState {
  const setup = claimsSetup()
  if (setup === "ready") {
    return { status: "loading", message: null, claims: {} }
  }
  return { status: "off", message: claimsSetupMessage(setup), claims: {} }
}

export default function App() {
  const [section, setSection] = useState<SectionId>(
    () => sectionFromHash(window.location.hash) ?? "leon"
  )

  function chooseSection(next: SectionId) {
    setSection(next)
    writeTabHash(next)
  }
  const [wishlistState, setWishlistState] = useState<WishlistState>({
    status: "loading",
  })
  const [reloadKey, setReloadKey] = useState(0)
  const [claimsState, setClaimsState] =
    useState<ClaimsState>(initialClaimsState)
  const [pending, setPending] = useState<PendingClaim | null>(null)
  const claimsRequest = useRef(0)

  useEffect(() => {
    const onHashChange = () => {
      setSection(sectionFromHash(window.location.hash) ?? "leon")
    }
    window.addEventListener("hashchange", onHashChange)
    return () => window.removeEventListener("hashchange", onHashChange)
  }, [])

  useEffect(() => {
    let cancelled = false
    void loadWishlist().then((result) => {
      if (!cancelled) setWishlistState(result)
    })
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  const refreshClaims = useCallback(async () => {
    if (claimsSetup() !== "ready") return
    const id = ++claimsRequest.current
    try {
      const claims = await fetchClaims()
      if (id !== claimsRequest.current) return
      setClaimsState({ status: "ready", message: null, claims })
    } catch (error) {
      if (id !== claimsRequest.current) return
      const message =
        error instanceof Error
          ? error.message
          : "Couldn't load who has claimed what."
      setClaimsState((current) => ({
        status: "error",
        message,
        claims: current.claims,
      }))
    }
  }, [])

  useEffect(() => {
    if (claimsSetup() !== "ready") return
    const onVisible = () => {
      if (document.visibilityState === "hidden") return
      void refreshClaims()
    }
    window.addEventListener("focus", onVisible)
    document.addEventListener("visibilitychange", onVisible)
    queueMicrotask(() => {
      void refreshClaims()
    })
    return () => {
      window.removeEventListener("focus", onVisible)
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [refreshClaims])

  function adoptClaims(claims: ClaimsMap) {
    claimsRequest.current += 1
    setClaimsState({ status: "ready", message: null, claims })
  }

  function openClaim(item: WishlistItem) {
    setPending({ mode: "claim", item, claimer: null })
  }

  function openUnclaim(item: WishlistItem) {
    setPending({
      mode: "unclaim",
      item,
      claimer: claimsState.claims[item.id] ?? null,
    })
  }

  const claimsReady =
    claimsState.status === "ready" || claimsState.status === "error"
  const intro =
    claimsState.status === "off"
      ? "A few ideas for Leon, Marcus, and both of them."
      : "You dont have to get anything on here, but if you want to know what the kids want"

  return (
    <>
      <main className="relative z-10 mx-auto w-full max-w-lg px-4 pt-6 pb-[max(4rem,env(safe-area-inset-bottom))]">
        <Lights />
        <header className="mb-6 text-center">
          <p className="text-base font-semibold tracking-wide text-primary">
            For the family
          </p>
          <h1 className="mt-2 font-heading text-4xl leading-tight font-semibold text-balance">
            Leon & Marcus's Wishlist
          </h1>
          <p className="mt-3 text-lg leading-relaxed">{intro}</p>
        </header>

        {claimsState.message ? (
          <div
            role={claimsState.status === "error" ? "alert" : "status"}
            className="mb-4 rounded-2xl border border-border bg-card px-4 py-3 text-base leading-relaxed shadow-sm"
          >
            <p>{claimsState.message}</p>
            {claimsState.status === "error" ? (
              <Button
                type="button"
                variant="outline"
                className="mt-3 w-full"
                onClick={() => void refreshClaims()}
              >
                Try again
              </Button>
            ) : null}
          </div>
        ) : null}

        {wishlistState.status === "loading" ? (
          <p className="text-lg" role="status">
            Loading the list…
          </p>
        ) : null}

        {wishlistState.status === "error" ? (
          <div
            role="alert"
            className="rounded-2xl border border-border bg-card px-4 py-4 text-base leading-relaxed shadow-sm"
          >
            <p>{wishlistState.message}</p>
            <Button
              type="button"
              className="mt-3 w-full"
              onClick={() => {
                setWishlistState({ status: "loading" })
                setReloadKey((key) => key + 1)
              }}
            >
              Try again
            </Button>
          </div>
        ) : null}

        {wishlistState.status === "ready" ? (
          <>
            {wishlistState.wishlist.problems.length > 0 ? (
              <div
                role="alert"
                className="mb-4 rounded-2xl border border-destructive/30 bg-card px-4 py-3 text-base leading-relaxed"
              >
                <p className="font-semibold">The list needs a quick fix.</p>
                <ul className="mt-2 grid list-disc gap-1 pl-5">
                  {wishlistState.wishlist.problems.map((problem) => (
                    <li key={problem}>{problem}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            <Tabs
              value={section}
              onValueChange={(value) => chooseSection(value as SectionId)}
            >
              <TabsList aria-label="Whose list">
                {SECTIONS.map((entry) => (
                  <TabsTrigger
                    key={entry.id}
                    value={entry.id}
                    onClick={() => chooseSection(entry.id)}
                  >
                    {entry.label}
                  </TabsTrigger>
                ))}
              </TabsList>
              {SECTIONS.map((entry) => {
                const items = wishlistState.wishlist.sections[entry.id]
                return (
                  <TabsContent
                    key={entry.id}
                    value={entry.id}
                    className="grid gap-4"
                  >
                    <h2 className="font-heading text-2xl font-semibold">
                      {entry.label}
                    </h2>
                    {items.length === 0 ? (
                      <p className="rounded-2xl border border-dashed border-border bg-card px-4 py-6 text-center text-lg">
                        Nothing listed here yet.
                      </p>
                    ) : (
                      items.map((item) => (
                        <ItemCard
                          key={item.id}
                          item={item}
                          claimer={
                            claimsReady
                              ? (claimsState.claims[item.id] ?? null)
                              : null
                          }
                          claimsMode={
                            claimsState.status === "off"
                              ? "off"
                              : claimsState.status === "loading"
                                ? "loading"
                                : "ready"
                          }
                          onClaim={openClaim}
                          onUnclaim={openUnclaim}
                        />
                      ))
                    )}
                  </TabsContent>
                )
              })}
            </Tabs>
          </>
        ) : null}

        <footer className="mt-10 text-center text-base">
          Thank you for thinking of the boys.
        </footer>
      </main>
      {pending ? (
        <ClaimDialog
          key={`${pending.mode}:${pending.item.id}`}
          pending={pending}
          onClose={() => setPending(null)}
          onClaims={adoptClaims}
        />
      ) : null}
    </>
  )
}
