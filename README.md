# DustCard

**Wallet dust becomes virtual card money.**

DustCard scans a Solana wallet for leftover SPL and Token-2022 balances, prices them, and sweeps the dust to USDC. The USDC loads a Vibed virtual card. The wallet signs every transaction. DustCard never holds keys.

Built for the [Vibed Hackathon](https://vibed.cards/hackathon) on Solana. Submissions close 7 January 2027, end of day UTC.

## Demo

Live app: publish this repo, then open `/` and choose **Try the demo**.

- `/` is the landing page.
- `/app?demo=1` opens the sample wallet `7xKp…9fQ2` with dust, a dust jar at $14.20 / $50.00, and a virtual card ending 4821.
- `/app` asks for Phantom, or another Solana wallet, and scans mainnet.

The demo does not sign a Solana transaction and does not move funds.

## Quickstart

Node.js 22 or newer.

```bash
npm install
npm test
npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). Nothing in the default commands spends funds.

```bash
npm run build
npm start
```

## What a judge runs

1. `npm install`
2. `npm test`
3. `npm run dev`
4. Open `/` and confirm the line is “Turn wallet dust into card money.”
5. Open `/app?demo=1`. Confirm the mint virtual card, **Your dust**, **Rent back**, **Tokens found**, the dust table, and **Sweep N tokens to card**.
6. Uncheck one token. The button count drops with the selection.
7. Sweep. Confirm the quote sheet shows slippage and skipped tokens with no route, then the jar or card balance updates.
8. Open **Card**. Confirm View, Freeze, Limit, and Settings. View asks for confirmation before revealing details. Freeze toggles. Limit stores a spend cap. Settings saves email and mobile.
9. After the first demo card is already issued, a new live issue shows **Your card is ready**, with Add to Apple Wallet and View card.
10. Connect a real mainnet wallet. Confirm the scan reads SPL and Token-2022 accounts and Jupiter prices. Quotes come from Jupiter. A signature is requested only after simulation.

## What DustCard does

A Solana wallet collects small token balances that cost more attention than they are worth. Closing an empty token account returns about 0.00204 SOL. DustCard puts those two leftovers on one screen and turns the dust into a virtual card balance.

> The wallet signs. The app quotes, simulates, and records. No key is stored.

Scan reads both token programs. Jupiter price v3 marks USD value. A balance under $5, a missing price, or thin liquidity is dust. A token with no Jupiter route is a dead bag: it stays visible, it is not selected, and a sweep skips it with the reason.

Sweep asks Jupiter for a quote per selected token, shows the minimum USDC out, simulates each transaction, then asks the wallet to sign. Empty token accounts close in a later transaction, in batches of eight. USDC stays in the user’s wallet until a card load. In mock mode the load is recorded on the sandbox card. With a Vibed key, the server calls the Cards API.

Sweeps smaller than the jar threshold stay in the dust jar. Auto-sweep loads the virtual card when the jar crosses $50, and never below Vibed’s $10 first top-up or $9 later top-up.

## Architecture

| Piece | What it does | Where |
| --- | --- | --- |
| Wallet adapter | Phantom first, Solflare as well. Signs swaps and closes. | `src/components/Providers.tsx` |
| Scan | SPL + Token-2022 balances, prices, dust and rent | `src/lib/scan.ts` |
| Jupiter | Price, quote, swap transaction | `src/lib/jupiter.ts` |
| Vibed adapter | Mock, sandbox, or live Cards API | `src/lib/vibed/` |
| Dust jar and activity | Per-wallet jar, auto-sweep, feed, leaderboard | `src/lib/store.ts` |
| Webhooks | `X-Vibed-Signature` HMAC of the raw body | `src/app/api/webhooks/vibed` |

Vibed mode:

| `VIBED_API_KEY` | Mode |
| --- | --- |
| unset | Mock. Fake cards, fake balances, no USDC moves. |
| `vbd_test_…` | Vibed sandbox. Same request shapes, `livemode: false`. |
| `vbd_live_…` | Live Cards API. |

The browser never sees the key. Every Vibed POST sends an `Idempotency-Key`. `client_ref` is the user’s wallet.

## Card screens

The Card page shows the mint virtual card, masked last 4, and four actions: view details, freeze, limit, settings. View asks for confirmation, then calls `GET /cards/{id}?reveal=true` through the adapter. Freeze calls `/freeze` or `/unfreeze`. Vibed’s published docs do not include a spend-limit endpoint, so Limit stores the user’s cap in DustCard and shows the published caps: $10,000 per payment and $300,000 per month. After the first top-up, **Your card is ready** offers Add to Apple Wallet and View card. Add to Apple Wallet calls `POST /cards/{id}/wallet-code`. Mock mode returns `manual`, because there is no live wallet link.

## Safety

- Non-custodial. The server builds or fetches transactions. The wallet signs.
- Each swap and close is simulated before a signature prompt.
- Slippage defaults to 0.50% and is capped at 1%.
- The confirmation sheet lists each token, the minimum USDC, and any token with no route.
- DustCard charges no swap fee. The card load fee is `VIBED_TOPUP_FEE_PERCENT`, default 1, maximum 3, and it is shown in the app.
- Card numbers are revealed only after confirmation, only to the signed-in wallet, and they are not logged.

## Vibed keys

Sandbox keys arrive after the hackathon application is accepted. Until then the adapter stays in mock mode and the full demo still runs.

To switch on real keys:

1. Create a key at [vibed.cards/developers](https://vibed.cards/developers).
2. Set `VIBED_API_KEY` to the `vbd_test_…` or `vbd_live_…` value.
3. Set the webhook URL to `/api/webhooks/vibed` and store the secret as `VIBED_WEBHOOK_SECRET`.
4. Fund the API balance with USDC before issuing live cards. A new card is $20.10. A top-up is the amount plus Vibed’s API fee. `GET /api/v1/pricing` is the live price.
5. Standard cards need the user’s mobile number in international format. DustCard asks for email and phone in Settings.

Optional:

| Variable | What it does |
| --- | --- |
| `SOLANA_RPC_URL` | Mainnet RPC. Falls back to the public endpoint. |
| `JUPITER_API_KEY` | Higher Jupiter rate limits. Quotes work without it. |
| `VIBED_TOPUP_FEE_PERCENT` | Partner load fee, 0 to 3. Default 1. |

## Project layout

| Path | What it holds |
| --- | --- |
| `src/app/page.tsx` | Landing page |
| `src/components/DustApp.tsx` | Dashboard, scan, sweep, card screens |
| `src/lib/scan.ts` | Mainnet token scan |
| `src/lib/vibed/` | Cards API adapter and mock |
| `src/app/api/` | Session, scan, quotes, jar, card, webhooks |
| `migrations/` | Postgres schema |

## Known limitations

- Mock mode does not move USDC and cannot open a real Apple Pay link.
- A live sweep needs a funded wallet, a little SOL for fees, and a user signature. The public RPC can rate-limit a large scan.
- Jupiter keyless quotes are slow when many tokens are selected. The sweep cap is 12 tokens.
- Spend limits are stored by DustCard. They are not enforced by the Vibed Cards API, because that API does not document a limit endpoint.
- Other chains and a Telegram bot are not in this build.
- The demo wallet address is a label for sample data. It is not a funded mainnet account.
