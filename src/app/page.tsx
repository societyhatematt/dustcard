import Link from "next/link";
import { DustMark, DustWordmark } from "@/components/Logo";

export default function LandingPage() {
  return (
    <main className="min-h-screen bg-[#f7f7f5] text-[#14201b]">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <DustWordmark />
        <Link href="/app" className="btn-forest px-4 py-2 text-sm">
          Open DustCard
        </Link>
      </header>
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-10 md:grid-cols-2 md:py-20">
        <div>
          <p className="text-sm font-medium text-[#0f3d2e]">Virtual card on Solana</p>
          <h1 className="mt-3 max-w-xl text-5xl font-semibold tracking-[-0.04em] md:text-6xl">
            Turn wallet dust into card money.
          </h1>
          <p className="mt-5 max-w-md text-lg text-[#6b7280]">
            Scan leftover tokens, sweep them to USDC, and load a virtual card you can add to Apple Pay or Google Pay.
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
        <div className="mint-card relative mx-auto w-full max-w-md p-7 shadow-[0_20px_50px_rgba(15,61,46,0.12)]">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-2xl font-medium">DustCard</div>
              <div className="mt-1 text-xs tracking-[0.18em]">VIRTUAL</div>
            </div>
            <DustMark color="#ffffff" size={34} />
          </div>
          <div className="mt-10 text-lg tracking-[0.2em]">•••• 4821</div>
          <div className="mt-8 text-sm opacity-90">Balance</div>
          <div className="text-4xl font-semibold">$14.20</div>
        </div>
      </section>
    </main>
  );
}
