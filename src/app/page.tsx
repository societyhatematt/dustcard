import Link from "next/link";
import { DustMark, DustWordmark } from "@/components/Logo";
import { VirtualCard } from "@/components/VirtualCard";

const faqs = [
  {
    q: "Does DustCard hold my keys or my USDC?",
    a: "No. The wallet signs every swap, close, and sign-in. DustCard never stores a private key. Swept USDC stays in the wallet until a card load.",
  },
  {
    q: "What does the demo actually do?",
    a: "The demo wallet is sample data. It does not sign a Solana transaction and it does not move funds. The $32.40 dust total, the $10.00 card balance after the first load, and the card ending 4821 are sample figures.",
  },
  {
    q: "When is a leftover token skipped?",
    a: "A token with no Jupiter route is a dead bag. It stays visible, it is not selected, and a sweep skips it. USDC itself is not treated as dust.",
  },
  {
    q: "Why batch sweeps?",
    a: "One sweep handles at most 12 tokens, because keyless Jupiter quotes are paced. A scan can find more. Sweep the next batch after the first one lands.",
  },
  {
    q: "Can I add the card to Apple Pay or Google Pay?",
    a: "Apple Pay and Google Pay are available on live Vibed cards. Demo mode and mock mode cannot open a real wallet link.",
  },
  {
    q: "Where can the card be used?",
    a: "Card availability depends on Vibed's supported countries. DustCard does not publish a country list of its own.",
  },
];

export default function LandingPage() {
  return (
    <main className="min-h-screen bg-[#f7f7f5] text-[#14201b]">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <DustWordmark />
        <Link href="/app" className="btn-forest px-4 py-2 text-sm">
          Open DustCard
        </Link>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-10 md:grid-cols-2 md:py-16">
        <div>
          <p className="text-sm font-medium text-[#0f3d2e]">Virtual card on Solana</p>
          <h1 className="mt-3 max-w-xl text-5xl font-semibold tracking-[-0.04em] md:text-6xl">
            Turn wallet dust into card money.
          </h1>
          <p className="mt-5 max-w-md text-lg text-[#6b7280]">
            Scan leftover tokens, sweep them to USDC, and load a Vibed virtual card.
            Apple Pay and Google Pay are available on live Vibed cards, not in the demo.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/app?demo=1" className="btn-forest px-5 py-3">
              Try the demo
            </Link>
            <Link href="/app" className="btn-soft px-5 py-3">
              Connect Phantom
            </Link>
          </div>
        </div>
        <div>
          <VirtualCard className="relative mx-auto w-full max-w-md p-7">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-2xl font-medium text-[#f4f8fc]">DustCard</div>
                <div className="mt-1 text-xs tracking-[0.18em] text-[#d5e4f2]">VIRTUAL</div>
              </div>
              <DustMark color="#e7f0f8" size={34} />
            </div>
            <div className="mt-10 text-lg tracking-[0.2em] text-[#f4f8fc]">•••• 4821</div>
            <div className="mt-8 text-sm text-[#d5e4f2]">Sample balance</div>
            <div className="text-4xl font-semibold text-white">$10.00</div>
          </VirtualCard>
          <p className="mt-3 text-center text-sm text-[#6b7280]">Sample card after a $30.20 jar funds the first load. Not a live Vibed card.</p>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-4 px-6 pb-6 md:grid-cols-2">
        <article className="panel p-6">
          <h2 className="text-xl font-semibold">Scan</h2>
          <p className="mt-3 text-[#4b5563]">
            A connected wallet is read on Solana mainnet for SPL and Token-2022 accounts.
            Jupiter price v3 marks a USD value. A balance under $5, or a token with no price
            or liquidity under 500, is dust. The demo scan is sample data, not a mainnet read.
          </p>
        </article>
        <article className="panel p-6">
          <h2 className="text-xl font-semibold">Sweep</h2>
          <p className="mt-3 text-[#4b5563]">
            Selected dust is quoted on Jupiter, simulated, then signed in the wallet.
            One sweep takes at most 12 tokens. Dead bags with no route are skipped.
            The server credits the jar only after it checks each signature on chain.
          </p>
        </article>
        <article className="panel p-6">
          <h2 className="text-xl font-semibold">Rent reclaim</h2>
          <p className="mt-3 text-[#4b5563]">
            An empty token account still locks about 0.00204 SOL. After the swaps, DustCard
            builds a close transaction for up to 8 empty accounts. The wallet signs it.
            Rent comes back as SOL, separate from the USDC in the jar.
          </p>
        </article>
        <article className="panel p-6">
          <h2 className="text-xl font-semibold">Dust jar</h2>
          <p className="mt-3 text-[#4b5563]">
            Before a card exists, the jar waits until it covers the first-card total:
            $20.10 issue + $10.00 first top-up + the partner fee. At the default 1% fee
            that total is $30.20. After the card exists, a later top-up needs $9 plus the
            partner fee. Smaller amounts stay in the jar.
          </p>
        </article>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-8">
        <h2 className="text-3xl font-semibold tracking-[-0.03em]">Fees, minimums, and a first card</h2>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <article className="panel p-6">
            <ul className="space-y-3 text-[#4b5563]">
              <li>Partner load fee defaults to 1%, and can be set from 0 to 3.</li>
              <li>Vibed card issue is about $20.10. The live price is Vibed&apos;s pricing endpoint.</li>
              <li>First top-up minimum is $10. Later top-ups need $9.</li>
              <li>The first jar trigger is $30.20 at the default 1% fee: $20.10 issue, $10.00 top-up, and $0.10 fee.</li>
              <li>After the card exists, the jar trigger is $9 plus the partner fee, $9.09 at 1%.</li>
              <li>DustCard adds no swap fee. Jupiter and Solana network fees still apply.</li>
            </ul>
          </article>
          <article className="panel p-6">
            <h3 className="font-medium">Honest first-card total</h3>
            <p className="mt-3 text-[#4b5563]">
              A first live card is $20.10 issue + $10.00 top-up + $0.10 partner fee =
              <strong> $30.20</strong>, before Solana network fees. Those three amounts are
              debited from the jar together. The $10.00 on the sample card is the top-up
              that lands after that debit. It is sample data, not a live balance.
            </p>
          </article>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-8">
        <h2 className="text-3xl font-semibold tracking-[-0.03em]">When dust is worth sweeping</h2>
        <div className="panel mt-5 p-6 text-[#4b5563]">
          <p>
            Sample wallet: 9 routed leftovers totaling $32.40, plus 1 dead bag, plus empty
            accounts. That sample total is labelled sample data.
          </p>
          <ul className="mt-4 list-disc space-y-2 pl-5">
            <li>The 9 routed tokens fit in one sweep, because the cap is 12. Quoted sample USDC is $32.40.</li>
            <li>The dead bag has no route. It is skipped, not swapped.</li>
            <li>$32.40 covers the $30.20 first-card total, so the sample sweep issues the card, puts $10.00 on it, and leaves $2.20 in the jar.</li>
            <li>A $14.20 sweep stays in the jar. It is below the $30.20 first-card total, so no card is issued.</li>
            <li>A $2.40 routed balance is worth including in the batch. Alone, it stays in the jar until the jar reaches $30.20.</li>
            <li>A wallet with 20 routed dust tokens sweeps 12 first. The other 8 wait for the next sweep.</li>
            <li>After the card exists, a jar at $6 is not loaded. $6 is below the $9.09 later top-up total at a 1% fee.</li>
          </ul>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-4 px-6 py-8 md:grid-cols-2">
        <article className="panel p-6">
          <h2 className="text-xl font-semibold">Why dust</h2>
          <p className="mt-3 text-[#4b5563]">
            Small balances are easy to leave behind, and empty accounts keep locking rent.
            DustCard is for those leftovers: show them, quote the ones with a route, and
            skip the ones with no market. It is not a promise that every leftover is worth
            a signature after network fees.
          </p>
        </article>
        <article className="panel p-6">
          <h2 className="text-xl font-semibold">Safety</h2>
          <p className="mt-3 text-[#4b5563]">
            DustCard is non-custodial. The user signs every transaction. Each swap is
            simulated before the wallet prompt. Slippage defaults to 0.50% and is capped
            at 1%. A live sweep is credited only after the server confirms the signature
            succeeded and was signed by the session wallet.
          </p>
        </article>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-8">
        <h2 className="text-3xl font-semibold tracking-[-0.03em]">Demo, sandbox, and live</h2>
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <article className="panel p-6">
            <h3 className="font-medium">Demo and mock</h3>
            <p className="mt-3 text-sm text-[#4b5563]">
              Default run. Sample dust, sample card, no wallet signature, no USDC movement.
              Apple Pay and Google Pay are not available.
            </p>
          </article>
          <article className="panel p-6">
            <h3 className="font-medium">Sandbox</h3>
            <p className="mt-3 text-sm text-[#4b5563]">
              A `vbd_test_` key talks to the Vibed sandbox. Cards are not live. This build
              has not been run against a sandbox key.
            </p>
          </article>
          <article className="panel p-6">
            <h3 className="font-medium">Live</h3>
            <p className="mt-3 text-sm text-[#4b5563]">
              A `vbd_live_` key is required for a live card. A live sweep spends the
              connected wallet. Live card issue and Apple Pay add are unverified here.
            </p>
          </article>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-8">
        <h2 className="text-3xl font-semibold tracking-[-0.03em]">FAQ</h2>
        <div className="mt-5 grid gap-4">
          {faqs.map((item) => (
            <article key={item.q} className="panel p-6">
              <h3 className="font-medium">{item.q}</h3>
              <p className="mt-2 text-[#4b5563]">{item.a}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-8 pb-16">
        <h2 className="text-3xl font-semibold tracking-[-0.03em]">Proof</h2>
        <div className="panel mt-5 p-6 text-[#4b5563]">
          <p>
            On 31 December 2026 the scanner read mainnet wallet
            {" "}
            <a className="text-[#0f3d2e] underline" href="https://solscan.io/account/vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg">
              vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg
            </a>
            {" "}
            and Jupiter returned quotes. The check was read-only. No transaction was signed.
          </p>
          <ul className="mt-4 list-disc space-y-2 pl-5">
            <li>8 SPL token accounts. 0 Token-2022 accounts on that wallet. The scanner still queries Token-2022.</li>
            <li>1 empty account, rent back 0.00203928 SOL.</li>
            <li>Jupiter price v3 returned HTTP 200 for the 8 mints.</li>
            <li>Two Jupiter quotes returned HTTP 200. One quote out was 0.001008 USDC.</li>
          </ul>
          <p className="mt-4">
            That check does not prove a signed sweep, a closed account, or a Vibed card load.
            Those need a funded wallet signature, and a Vibed key for a real card.
          </p>
        </div>
      </section>
    </main>
  );
}
