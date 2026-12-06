# Leon & Marcus's Wishlist

A small family wishlist. Grandparents and aunts open the link, see ideas for Leon, Marcus, or both boys, and tap **I'll get this** so two people don't buy the same thing.

Site: https://eshirazp.github.io/kids-wishlist/

## Edit the list

The only file you edit for gifts is **`public/wishlist.json`**.

1. On GitHub, open `public/wishlist.json`.
2. Click the pencil.
3. Add, change, or remove items. The `_howto` lines at the top of the file say how.
4. Click **Commit changes**.

The site rebuilds on its own. Give it a minute or two, then refresh. You do not need to touch any other file to update the list.

Keep every `id` unique. If you change an id, that gift's claim is dropped and it looks unclaimed.

The **Do not buy** tab is the `doNotBuy` list in that same file. Each entry is just a name, like `"Cars"`. Add, edit, or remove a name there. Those lines have no claim button. The tab's address is `#do-not-buy`.

The checks gift (`both-checks`) is always shown last on For both boys, even if it is not last in the file.

## One-time setup for claims

Claims live in a Google Sheet. The website talks to a small Apps Script on that sheet. There is no database and no login.

1. Create a Google Sheet (any name, for example "Leon & Marcus claims").
2. In the sheet, open **Extensions → Apps Script**.
3. Delete the sample code and paste everything from `apps-script/Code.gs` in this repo. Save.
4. **Deploy → New deployment → Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**
5. Copy the web app URL. It ends in `/exec`.
6. Open that URL while you are logged in. If Google asks you to authorize the script, allow it. You should see `{}` (or a file download of that JSON).
7. In this repo, open **`src/config.ts`** and paste the URL into `CLAIMS_WEB_APP_URL`. Commit.
8. On GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**. If a deploy already failed before Pages was turned on, open the Actions tab and re-run it, or push any small change to main.

Until that URL is filled in, the site still shows the lists and a note that claims are not set up yet.

If you change `Code.gs` later, publish the change with **Deploy → Manage deployments → pencil → Version: New version → Deploy**. The URL stays the same.

## Where claims live

Claims are rows on the **Claims** tab of that Google Sheet (`itemId`, `name`, `claimedAt`). The tab is created the first time someone claims a gift.

To reset every claim, delete the data rows and keep the header row. To reset one gift, delete that row. Deleting the whole Claims tab is fine too. The script creates it again.

Anyone with the website link can claim a gift. That is fine for family. There is no password.

## Develop

```bash
npm install
npm run dev
```

Open the local address that includes `/kids-wishlist/`.

```bash
npm test
npm run build
```
