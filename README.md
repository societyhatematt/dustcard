# DustCard

[![CI](https://github.com/societyhatematt/dustcard/actions/workflows/ci.yml/badge.svg)](https://github.com/societyhatematt/dustcard/actions/workflows/ci.yml)

**Turn wallet dust into card money.**

## Status

- Live URL: not published yet. The public URL will be added here after the Grok Build publish is confirmed.
- CI: [![CI](https://github.com/societyhatematt/dustcard/actions/workflows/ci.yml/badge.svg)](https://github.com/societyhatematt/dustcard/actions/workflows/ci.yml)
- Real today: Solana mainnet scan, Jupiter prices and quotes, and the read-only mainnet check in `docs/live-check.json`.
- Mock today: Vibed cards, card balances, and wallet-add. The demo wallet is sample data and does not sign a transaction.
- Sandbox proof of card issue, top-up, and webhook will be added when Vibed's key arrives.

Hackathon: https://vibed.cards/hackathon

Submissions close 7 January 2027, end of day UTC.

## Look

![DustCard logo: forest dust mark and DustCard wordmark](assets/dustcard-logo.png)

DustCard scans a Solana wallet for leftover SPL and Token-2022 balances,
prices them, and sweeps the dust to USDC. The USDC loads a Vibed virtual
card. The wallet signs every transaction. DustCard never holds keys.

This is a hackathon build for the Vibed Hackathon on Solana. Mainnet
scan and Jupiter quotes are real. Vibed virtual cards stay mocked until
a `VIBED_API_KEY` is set. The demo wallet is sample data. It does not
sign a Solana transaction and it does not move funds.

The current look is an off-white fintech page, `#F7F7F5`, with forest
text and buttons, `#0F3D2E`. The virtual card is midnight navy, `#0A1624`
at the top and `#0E2235` through the middle, with a soft icy steel-blue
glow along the bottom edge, a fine grain, and a light glassy sheen. Type
is Inter. Desktop uses a left sidebar:
Dashboard, Scan, Card, Dust jar, Leaderboard and Settings. Mobile uses a
floating Home, Card, Dust and Activity bar, plus a separate round Sweep
button. After the first card load, the app shows **Your card is ready**.
Desktop lays that screen out wide inside the app shell, with a landscape
card beside the title and View card. Demo and mock hide the wallet-add
buttons and show that wallet add is available on live Vibed cards.
Mobile keeps the vertical card and stacked buttons.

## Try it as a judge

1. Clone this repo and run the quickstart below. Open the printed URL.
2. On `/`, confirm the hero reads **Turn wallet dust into card money.**
   Press **Try the demo**. No wallet is required.
3. The demo opens sample wallet `7xKp…9fQ2` with no card yet. Confirm
   **Your dust** at $32.40 labelled sample data, **Tokens found** at 10,
   the dust table, the dead bag marked **No route, skipped on sweep**,
   and the jar at $0.00 of $30.20 with the first-card breakdown:
   $20.10 issue, $10.00 top-up, and $0.10 partner fee.
4. Uncheck one token. The sweep button count drops with the selection.
   With nothing selected, the button stays disabled.
5. Sweep. Confirm the quote sheet shows slippage and the skipped dead
   bag, then press **Sweep demo dust**. The demo does not ask a wallet
   to sign. Confirm **Your card is ready**, the navy virtual card ending
   4821, sample balance $10.00, and View card. Wallet-add buttons stay
   hidden. The page says wallet add is available on live Vibed cards.
   On a wide screen the card is landscape and the page uses the desktop
   shell. On a phone the card stays vertical.
6. Press **View card**. Confirm the Cards page: masked last 4, View,
   Freeze, Limit and Settings. View asks for confirmation before it
   reveals details. Freeze toggles. Limit stores a spend cap. Settings
   saves email and mobile. The sample balance is $10.00.
7. Open Dust jar, Activity and Leaderboard. After the sample sweep the
   jar holds $2.20 of the $9.09 later top-up total, because $32.40
   covered the $30.20 first card and left the rest. Auto-sweep is on.
   Activity lines are sample data.
8. Connect Phantom, or another Solana wallet, on `/app`. Confirm the
   scan reads mainnet SPL and Token-2022 accounts and Jupiter prices.
   A signature is requested only after the quote sheet and a simulation.
   Signing a live sweep spends the connected wallet's tokens and SOL
   fees.

The demo banner says the sample dust is labelled and Vibed is mock.
That banner is the truth of the default run.

## Screenshots

![DustCard landing page with the navy virtual card](docs/screenshots/landing.png)

![Your card is ready on desktop, with the landscape navy card beside the actions](docs/screenshots/card-ready.png)

![Demo dashboard with dust, rent back and the sweep list](docs/screenshots/dashboard.png)

![Cards page with masked last 4 and View, Freeze, Limit and Settings](docs/screenshots/cards.png)

<img src="docs/screenshots/mobile-landing.png" alt="DustCard landing page on mobile" width="360" />

<img src="docs/screenshots/mobile-card-ready.png" alt="Your card is ready on mobile" width="360" />

<img src="docs/screenshots/mobile-dashboard.png" alt="DustCard dashboard on mobile" width="360" />

<img src="docs/screenshots/mobile-cards.png" alt="Cards page on mobile with the floating nav and Sweep button" width="360" />

These screenshots are the demo UI. The dashboard is the sample wallet
before a card exists: $32.40 of sample dust and a jar at $0.00 of
$30.20. Card-ready and Cards show the mock card ending 4821 after that
sample sweep, with a $10.00 sample balance. The card finish is midnight
navy with an icy glow. The screenshots are not a live card statement.

## Live mainnet check

Checked on 31 December 2026 against Solana mainnet and Jupiter. Read
only. No transaction was signed. The recorded result is in
`docs/live-check.json`.

| Check | Result |
| --- | --- |
| Wallet | [`vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg`](https://solscan.io/account/vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg) |
| SPL token accounts | 8, from `getParsedTokenAccountsByOwner` on the Token program |
| Token-2022 accounts | 0 on this wallet. The scanner still queries the Token-2022 program. |
| Empty accounts | 1, rent back 0.00203928 SOL |
| Jupiter price v3 | HTTP 200 for the 8 mints |
| Jupiter quote, scanned mint `FS66v5XYtJAFo14LiPz5HT93EUMAHmYipCfQhLpU4ss8` | HTTP 200. In 29621167, out 1008 USDC raw units, minimum 1003. Route: Raydium, Meteora DLMM, ZeroFi. |
| Jupiter quote, BONK `DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263` | HTTP 200. In 1000000, out 20 USDC raw units. Route: Whirlpool. |

USDC uses 6 decimals, so 1008 raw units is 0.001008 USDC. The quote is
real. It is small because the scanned balance is small.

What this check does not prove: a signed sweep, a closed token account,
or a Vibed card load. Those need a funded wallet signature, and a Vibed
key for a real card.

## Quickstart

Node.js 22 or newer.

```bash
npm install
npm test
npm run dev
```

Open the printed URL. `/` is the landing page. **Try the demo** opens
`/app?demo=1`. Nothing in these commands spends funds.

```bash
npm run build
npm start
```

Local data uses PGlite in `.pglite`. Set `DATABASE_URL` to use Postgres.
Migrations live in `migrations/`.

## What a judge runs

From a checkout:

1. `npm install && npm test`. Confirm all 27 unit tests pass: dust flags,
   rent back, the load fee, first-card and later top-up debit math,
   quote handling, dead-bag skip, sweep verification, route checks for
   forged, replayed, wrong-signer, and failed sweeps, auth nonce,
   mock Vibed errors, and webhook HMAC. No chain spend.

2. `npm run build`. Confirm the Next.js build finishes. With
   `DATABASE_URL` unset, migrate prints that there is nothing to do.
   No spend.

3. `npm run dev`, then open the printed URL. Confirm the hero reads
   **Turn wallet dust into card money.** No wallet needed, no spend.

4. Open `/app?demo=1`. Walk the demo steps in **Try it as a judge**.
   Confirm the banner says demo mode and that Vibed is mock. The demo
   sweep button reads **Sweep demo dust**. No signature, no spend.

5. Read `docs/live-check.json`. Confirm the scan counts and both
   Jupiter quotes are marked HTTP 200, and that the note says no
   transaction was signed. Read-only, no spend.

6. Optional, read-only: connect a mainnet wallet that holds leftover
   tokens. Confirm the scan lists SPL balances, prices them with
   Jupiter, and marks a token with no price or thin liquidity as a
   dead bag. No signature yet, no spend.

7. Optional, spends the connected wallet: select dust, read the quote
   sheet, and sign only if the minimum USDC and skipped tokens look
   right. DustCard simulates each swap before the signature prompt.
   A real Vibed load also needs `VIBED_API_KEY`. Without that key the
   card stays mock even after a live sweep.

Steps 1–6 do not sign a transaction or spend SOL.

## The problem

A Solana wallet collects small token balances that cost more attention
than they are worth. Some have a price and a route. Some are dead bags
with no market. Empty token accounts still lock about 0.00204 SOL of
rent. Closing them one by one, then finding somewhere to spend the
USDC, is easy to skip.

The leftover is real money only if the sweep is plain: show the dust,
quote it, let the wallet sign, and put the USDC on a virtual card the
owner can spend.

## What DustCard does

Scan reads both token programs. Jupiter price v3 marks USD value. A
balance under $5, or a token with no price or liquidity under 500, is
dust. USDC itself is not treated as dust. A token with no Jupiter route
is a dead bag: it stays visible, it is not selected, and a sweep skips
it with the reason.

Sweep asks Jupiter for a quote per selected token, shows the minimum
USDC out, simulates each transaction, then asks the wallet to sign.
Empty token accounts close in a later transaction, in batches of eight.
USDC stays in the user's wallet until a card load. In mock mode the
load is recorded on the sandbox card. With a Vibed key, the server
calls the Cards API.

One sweep handles at most 12 tokens. A scan can find more; the rest wait
for the next sweep. The demo sample finds 10 token accounts: 9 priced
leftovers totaling $32.40 of sample dust, and 1 dead bag.

Before a card exists, the jar waits for the full first-card total.
At the default 1% partner fee that is $20.10 issue + $10.00 first
top-up + $0.10 fee = $30.20. The issue fee and the load fee are
debited from the same jar balance as the card load. A smaller jar
does not issue a card. After the card exists, later top-ups need $9
plus the partner fee, $9.09 at 1%. The demo sweep of $32.40 issues
the sample card, puts $10.00 on it, and leaves $2.20 in the jar.
Those figures are sample data.

The Card page shows the navy virtual card, masked last 4, and four
actions: view details, freeze, limit, settings. View asks for
confirmation, then calls the adapter. Freeze calls freeze or unfreeze.
Vibed's published docs do not include a spend-limit endpoint, so Limit
stores the user's cap in DustCard and shows the published caps:
$10,000 per payment and $300,000 per month. Wallet-add buttons appear
only when the real adapter returns a wallet link. Demo and mock hide
those buttons and show that wallet add is available on live Vibed
cards. Mock mode returns `manual`, because there is no live wallet
link.

## Architecture

```mermaid
flowchart TB
    Wallet["User wallet<br/>Phantom or Solflare"] -->|signs scan-in and swaps| App["DustCard<br/>Next.js"]
    App -->|SPL and Token-2022 balances| RPC["Solana mainnet RPC"]
    App -->|price v3 and swap v1 quote| Jupiter["Jupiter"]
    App -->|unsigned swap and close txs| Wallet
    Wallet -->|signed txs| RPC
    App -->|USDC stays in the wallet until load| Jar["Dust jar"]
    Jar -->|first card at $30.20, later top-up at $9.09| Adapter["Vibed adapter"]
    Adapter -->|no key| Mock["Mock cards, mock balances"]
    Adapter -->|vbd_test or vbd_live| Vibed["Vibed Cards API"]
    Vibed -->|HMAC webhook| App
```

| Piece | What it does | Where |
| --- | --- | --- |
| Wallet adapter | Phantom first, Solflare as well. Signs swaps and closes. | `src/components/Providers.tsx` |
| Scan | SPL and Token-2022 balances, prices, dust and rent | `src/lib/scan.ts` |
| Jupiter | Price, quote, swap transaction | `src/lib/jupiter.ts` |
| Vibed adapter | Mock, sandbox, or live Cards API | `src/lib/vibed/` |
| Dust jar and activity | Per-wallet jar, auto-sweep, feed, leaderboard | `src/lib/store.ts` |
| Webhooks | `X-Vibed-Signature` HMAC of the raw body | `src/app/api/webhooks/vibed` |
| Screens | Landing, demo, dashboard, card-ready, Cards | `src/app/page.tsx`, `src/components/DustApp.tsx` |
| Sweep verification | On-chain signature, signer, USDC delta, rent, replay store | `src/lib/sweep-verify.ts`, `src/app/api/sweep` |
| Unit tests and CI | Auth, sweep checks, quotes, Vibed mock, fees, install and build | `tests/`, `.github/workflows/ci.yml` |

Vibed mode:

| `VIBED_API_KEY` | Mode |
| --- | --- |
| unset | Mock. Sample cards, sample balances, no USDC moves. |
| `vbd_test_…` | Vibed sandbox. Same request shapes, `livemode: false`. |
| `vbd_live_…` | Live Cards API. |

The browser never sees the key. Every Vibed POST sends an
`Idempotency-Key`. `client_ref` is the user's wallet.

## Use cases

- **Sweep leftover tokens.** A wallet with small balances under $5 can
  quote them to USDC in one pass and keep the dead bags visible.
- **Reclaim empty-account rent.** Empty token accounts are listed with
  the rent they return when closed.
- **Hold small sweeps in a jar.** Amounts below the first-card total, or
  below the later top-up plus fee, wait in the dust jar. Auto-sweep
  loads the virtual card when the jar covers that total.
- **Spend from a virtual card.** After a load, the Cards page shows the
  masked card, freeze, a local spend cap, and wallet-add. With no Vibed
  key, that card is the mock.

## Security boundary

The wallet signs. DustCard builds or fetches transactions, simulates
them, and records the result. No private key is stored.

A live `/api/sweep` call does not trust the browser's USD figure. The
server fetches each signature, rejects a failed, missing, or older than
30 minutes transaction, checks that the session wallet signed it, and
credits USDC from the wallet's pre/post USDC balances and rent from
closed token accounts. A transaction that receives USDC without selling
a dust token is rejected. A signature already recorded is rejected. Demo
sweeps stay on sample data, ignore any client USD figure, and do not
use chain signatures.

A live wallet signs a challenge before the session is issued. The RPC
proxy allowlists methods and requires that session. Card numbers are
revealed only after confirmation, only to the signed-in wallet, and
they are not logged.

Slippage defaults to 0.50% and is capped at 1%. The confirmation sheet
lists each token, the minimum USDC, and any token with no route.
DustCard charges no swap fee. The card load fee is
`VIBED_TOPUP_FEE_PERCENT`, default 1, maximum 3, and it is shown in the
app.

Webhooks require `VIBED_WEBHOOK_SECRET` and a matching
`X-Vibed-Signature`. A missing secret returns 503.

Mock mode does not move USDC and cannot open a real Apple Pay or Google
Pay link. A live sweep moves real tokens. This build is unaudited.

## Running it yourself

```bash
npm install
npm test          # unit tests, no chain spend
npm run dev       # local dev server
npm run build     # production build
npm start         # serve the production build
```

Copy `.env.example` to `.env.local` only when you want a custom RPC,
a Jupiter key, or Vibed keys. The default run needs none of them.
Keys stay in the environment. They are not in this repo.

## Vibed cards, mock until keys

Sandbox keys arrive after the hackathon application is accepted. Until
then the adapter stays in mock mode and the full demo still runs.
Mainnet scan and Jupiter quotes do not wait for that key.

To switch on real keys:

1. Create a key at [vibed.cards/developers](https://vibed.cards/developers).
2. Set `VIBED_API_KEY` to the `vbd_test_…` or `vbd_live_…` value.
3. Set the webhook URL to `/api/webhooks/vibed` and store the secret as
   `VIBED_WEBHOOK_SECRET`.
4. Fund the API balance with USDC before issuing live cards. A new card
   is $20.10. A top-up is the amount plus Vibed's API fee.
   `GET /api/v1/pricing` is the live price.
5. Standard cards need the user's mobile number in international format.
   DustCard asks for email and phone in Settings.

Optional:

| Variable | What it does |
| --- | --- |
| `SOLANA_RPC_URL` | Mainnet RPC. Falls back to the public endpoint. |
| `JUPITER_API_KEY` | Higher Jupiter rate limits. Quotes work without it. |
| `VIBED_TOPUP_FEE_PERCENT` | Partner load fee, 0 to 3. Default 1. |
| `DATABASE_URL` | Postgres. Unset uses local PGlite. |

## Project layout

```
src/app/page.tsx              Landing page
src/components/DustApp.tsx    Dashboard, scan, sweep, card screens
src/lib/scan.ts               Mainnet SPL and Token-2022 scan
src/lib/jupiter.ts            Jupiter price, quote and swap
src/lib/vibed/                Cards API adapter and mock
src/app/api/                  Session, scan, quotes, jar, card, webhooks
migrations/                   Postgres schema
tests/                        Unit tests, no chain spend
LICENSE                       MIT
SECURITY.md                   Security notes
docs/screenshots/             README screenshots
docs/live-check.json          Read-only mainnet scan and Jupiter quotes
assets/dustcard-logo.png      Dust mark and wordmark
.github/workflows/ci.yml      Install, test and build on push
.env.example                  Optional RPC, Jupiter and Vibed settings
```

## Known limitations

- **Vibed cards are mock until a key is set.** Mock mode issues a sample
  card, records loads locally, and returns `manual` for wallet-add. It
  does not move USDC and it cannot open a real Apple Pay or Google Pay
  link.
- **The demo wallet is sample data.** `7xKpDustCardDemo1111111111111119fQ2`
  is a label. It is not a funded mainnet account. Demo quotes use the
  sample USD values, not Jupiter.
- **A live sweep needs a funded wallet.** The wallet must hold the dust,
  a little SOL for fees, and sign. The public RPC can rate-limit a large
  scan.
- **Jupiter keyless quotes are paced.** One sweep handles at most 12
  tokens. A larger scan is swept in batches.
- **Vercel Analytics is not included.** This app is meant for Grok Build,
  not a Vercel deployment, and those scripts expect Vercel's analytics
  host. No third-party analytics script is loaded.
- **Card availability depends on Vibed's supported countries.** This
  build does not publish a country list of its own.
- **Spend limits are stored by DustCard.** They are not enforced by the
  Vibed Cards API, because that API does not document a limit endpoint.
- **The 31 December 2026 mainnet check was read-only.** It scanned one
  public wallet and fetched two Jupiter quotes. It did not sign a swap
  or load a card.
- **Other chains and a Telegram bot are not in this build.**
- **Unaudited.** Do not treat the mock card as a funded payment card.
