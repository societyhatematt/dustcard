# Security

DustCard is a hackathon build. It has not had an independent audit.

## What the app does not hold

- No private key is stored.
- The wallet signs sign-in, swaps, and account closes.
- A live sweep is credited only after the server fetches each signature,
  checks that it succeeded, checks that it is recent, checks that the
  session wallet signed it, and measures the USDC and rent from
  pre/post balances.
- Used sweep signatures are stored and a replay is rejected.
- Demo mode is separate. It uses sample data and does not submit chain
  signatures.

## Secrets

Do not commit `.env` files, API keys, webhook secrets, or `DATABASE_URL`.
`.env.example` lists names only. Vibed keys stay on the server.

## Reporting

Report a vulnerability privately to the repository owner, societyhatematt,
through GitHub. Do not open a public issue with a working exploit, a seed
phrase, or a live key.
