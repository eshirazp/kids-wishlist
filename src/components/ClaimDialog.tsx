import { useState, type FormEvent } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  cleanName,
  fetchClaims,
  reconcileAction,
  sendClaimAction,
  type ClaimAction,
  type ClaimsMap,
} from "@/lib/claims.ts"
import { saveSavedName, loadSavedName } from "@/lib/storage.ts"
import type { WishlistItem } from "@/lib/wishlist.ts"

const NAME_LIMIT = 80

export type PendingClaim = {
  mode: ClaimAction
  item: WishlistItem
  claimer: string | null
}

type ClaimDialogProps = {
  pending: PendingClaim
  onClose: () => void
  onClaims: (claims: ClaimsMap) => void
}

export function ClaimDialog({ pending, onClose, onClaims }: ClaimDialogProps) {
  const [name, setName] = useState(loadSavedName)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const claiming = pending.mode === "claim"

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return

    const trimmed = cleanName(name)
    if (!trimmed) {
      setError("Please enter your name.")
      return
    }
    if (trimmed.length > NAME_LIMIT) {
      setError("That name is a bit long. Please use a shorter one.")
      return
    }

    setSaving(true)
    setError(null)

    const result = await sendClaimAction(pending.mode, pending.item.id, trimmed)
    const latest = await fetchClaims().catch(() => null)

    const settled = reconcileAction(
      pending.mode,
      pending.item.id,
      trimmed,
      result,
      latest
    )
    if (latest) onClaims(latest)
    setSaving(false)

    if (!settled.ok) {
      setError(settled.error)
      return
    }
    saveSavedName(trimmed)
    onClose()
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !saving) onClose()
      }}
    >
      <DialogContent
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          const field = document.getElementById("claimer-name")
          if (field instanceof HTMLInputElement) field.focus()
        }}
      >
        <DialogHeader className="pr-12">
          <p className="text-base font-semibold text-primary">
            {claiming ? "I'll get this" : "Unclaim this?"}
          </p>
          <DialogTitle className="font-heading text-3xl leading-tight font-semibold">
            {pending.item.title}
          </DialogTitle>
          <DialogDescription className="text-base leading-relaxed text-foreground">
            {pending.item.note ? (
              <span className="mb-2 block">{pending.item.note}</span>
            ) : null}
            {claiming
              ? "Your name shows on this gift so the family knows you're getting it."
              : "This takes your name off the gift. Use the same name you used when you claimed it."}
          </DialogDescription>
        </DialogHeader>

        {!claiming && pending.claimer ? (
          <p className="rounded-2xl bg-pine-soft px-4 py-3 text-lg font-semibold text-pine">
            Claimed by {pending.claimer}
          </p>
        ) : null}

        <form className="grid gap-4" noValidate onSubmit={onSubmit}>
          <div className="grid gap-2">
            <Label htmlFor="claimer-name">Your name</Label>
            <Input
              id="claimer-name"
              name="name"
              value={name}
              autoComplete="name"
              autoCapitalize="words"
              enterKeyHint="done"
              maxLength={NAME_LIMIT}
              disabled={saving}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "claim-error" : undefined}
              onChange={(event) => {
                setName(event.target.value)
                if (error) setError(null)
              }}
            />
          </div>
          {error ? (
            <p
              id="claim-error"
              role="alert"
              className="text-base font-semibold text-destructive"
            >
              {error}
            </p>
          ) : null}
          <Button type="submit" className="w-full" disabled={saving}>
            {saving
              ? "Saving…"
              : claiming
                ? "Yes, I'll get this"
                : "Yes, unclaim"}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="w-full"
            disabled={saving}
            onClick={onClose}
          >
            Cancel
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
