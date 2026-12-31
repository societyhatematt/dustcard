import { VirtualCard } from "@/components/VirtualCard";

export default function SharePage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f7f5] px-6">
      <VirtualCard className="w-full max-w-md p-8">
        <div className="text-sm tracking-[0.16em] text-[#d5e4f2]">DUSTCARD VIRTUAL</div>
        <h1 className="mt-4 text-4xl font-semibold tracking-[-0.04em] text-white">I turned my dead bags into card money.</h1>
        <p className="mt-4 text-[#d5e4f2]">Sweep leftover Solana tokens into a virtual card.</p>
      </VirtualCard>
    </main>
  );
}
