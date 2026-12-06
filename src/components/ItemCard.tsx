import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { linkLabel, type WishlistItem } from "@/lib/wishlist.ts"

type ItemCardProps = {
  item: WishlistItem
  claimer: string | null
  claimsMode: "off" | "loading" | "ready"
  onClaim: (item: WishlistItem) => void
  onUnclaim: (item: WishlistItem) => void
}

export function ItemCard({
  item,
  claimer,
  claimsMode,
  onClaim,
  onUnclaim,
}: ItemCardProps) {
  return (
    <Card className={claimer ? "shadow-sm ring-pine/30" : "shadow-sm"}>
      <CardHeader>
        <CardTitle className="text-2xl leading-tight">
          <h3 className="font-heading text-2xl leading-tight font-semibold">
            {item.title}
          </h3>
        </CardTitle>
        {item.note ? (
          <CardDescription className="text-base leading-relaxed text-foreground">
            {item.note}
          </CardDescription>
        ) : null}
      </CardHeader>
      {item.link || claimsMode !== "off" ? (
        <CardContent className="grid gap-3">
          {item.link ? (
            <a
              href={item.link}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-14 items-center justify-center rounded-2xl border border-border bg-background px-4 py-3 text-center text-lg font-semibold break-all text-primary underline decoration-2 underline-offset-4"
            >
              {linkLabel(item.link)}
            </a>
          ) : null}
          {claimsMode === "off" ? null : claimsMode === "loading" ? (
            <p className="text-base text-muted-foreground" role="status">
              Checking who is getting this…
            </p>
          ) : claimer ? (
            <div className="grid gap-3">
              <p className="rounded-2xl bg-pine-soft px-4 py-3 text-lg font-semibold text-pine">
                Claimed by {claimer}
              </p>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => onUnclaim(item)}
              >
                Unclaim
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              className="w-full"
              onClick={() => onClaim(item)}
            >
              I'll get this
            </Button>
          )}
        </CardContent>
      ) : null}
    </Card>
  )
}
