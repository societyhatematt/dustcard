"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { Connection, VersionedTransaction } from "@solana/web3.js";
import bs58 from "bs58";
import { DustMark, DustWordmark } from "./Logo";
import { VirtualCard } from "./VirtualCard";
import { SWEEP_TOKEN_CAP } from "@/lib/config";
import { formatSol, formatUsd, shortWallet } from "@/lib/money";

type View = "dashboard" | "scan" | "card" | "jar" | "leaderboard" | "settings" | "activity" | "ready";

type ScanToken = {
  mint: string;
  account: string;
  programId: string;
  symbol: string;
  name: string;
  icon: string | null;
  amountRaw: string;
  usd: number | null;
  dust: boolean;
  dead: boolean;
  empty: boolean;
  color: string;
};

type ScanResult = {
  tokensFound: number;
  dustUsd: number;
  rentSol: number;
  emptyAccounts: number;
  tokens: ScanToken[];
  empty: { account: string; programId: string }[];
};

type AppState = {
  wallet: string;
  demo: boolean;
  mode: string;
  feePercent: number;
  jarThreshold: number;
  walletAddAvailable: boolean;
  jarPlan: {
    kind: "first-card" | "topup";
    targetUsd: number;
    issueUsd: number;
    topupUsd: number;
    feeUsd: number;
    feePercent: number;
  };
  user: {
    email: string | null;
    phone: string | null;
    displayName: string | null;
    autoSweep: boolean;
    jarUsd: number;
    promoDismissed: boolean;
    cardReadySeen: boolean;
  };
  card: {
    id: string;
    last4: string | null;
    balanceUsd: number;
    frozen: boolean;
    activationPending: boolean;
    spendLimitUsd: number | null;
    network: string | null;
  } | null;
  activity: {
    id: string;
    kind: string;
    title: string;
    detail: string | null;
    amountUsd: number | null;
    amountSol: number | null;
  }[];
};

const NAV = [
  ["dashboard", "Dashboard"],
  ["scan", "Scan"],
  ["card", "Card"],
  ["jar", "Dust jar"],
  ["leaderboard", "Leaderboard"],
  ["settings", "Settings"],
] as const;

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, { ...init, headers: { "content-type": "application/json", ...(init?.headers ?? {}) } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.error?.message || "Request failed");
  return body as T;
}

export function DustApp() {
  const wallet = useWallet();
  const modal = useWalletModal();
  const [view, setView] = useState<View>("dashboard");
  const [state, setState] = useState<AppState | null>(null);
  const [scan, setScan] = useState<ScanResult | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState<null | { quotes: { symbol?: string; ok: boolean; reason?: string; outAmount?: string; minOutAmount?: string }[]; slippageBps: number }>(null);
  const [sweeping, setSweeping] = useState(false);
  const [details, setDetails] = useState<null | Record<string, string | null>>(null);
  const [sheet, setSheet] = useState<null | "reveal" | "limit" | "settings" | "wallet">(null);
  const [limitValue, setLimitValue] = useState("250");
  const [leaders, setLeaders] = useState<{ wallet: string; usd: number; sweeps: number }[]>([]);
  const [txs, setTxs] = useState<{ id: string; description: string; amount_usd: number; status: string }[]>([]);
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    const next = await api<AppState>("/api/state");
    setState((current) => ({
      ...next,
      walletAddAvailable: Boolean(
        current?.walletAddAvailable
        && current.card?.id
        && current.card.id === next.card?.id
        && !next.demo
        && next.mode !== "mock",
      ),
    }));
    return next;
  }, []);

  const runScan = useCallback(async () => {
    setBusy("Scanning wallet");
    try {
      const result = await api<ScanResult>("/api/scan");
      setScan(result);
      setSelected(result.tokens.filter((token) => token.dust && !token.dead && !token.empty).map((token) => token.mint).slice(0, SWEEP_TOKEN_CAP));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Scan failed");
    } finally {
      setBusy("");
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    (async () => {
      try {
        if (params.get("demo") === "1") {
          await api("/api/session", { method: "POST", body: JSON.stringify({ action: "demo" }) });
        }
        const session = await api<{ session: { wallet: string } | null }>("/api/session");
        if (!session.session) return;
        const next = await refresh();
        await runScan();
        if (next.card && !next.user.cardReadySeen && next.card.last4) setView("ready");
      } catch {
        // Signed out landing inside the app shell.
      }
    })();
  }, [refresh, runScan]);

  useEffect(() => {
    if (!wallet.publicKey || !wallet.signMessage) return;
    (async () => {
      try {
        const session = await api<{ session: { wallet: string; demo: boolean } | null }>("/api/session");
        if (session.session && !session.session.demo && session.session.wallet === wallet.publicKey?.toBase58()) return;
        const address = wallet.publicKey!.toBase58();
        const challenge = await api<{ message: string }>("/api/session", {
          method: "POST",
          body: JSON.stringify({ action: "challenge", wallet: address }),
        });
        const signed = await wallet.signMessage!(new TextEncoder().encode(challenge.message));
        await api("/api/session", {
          method: "POST",
          body: JSON.stringify({ action: "verify", wallet: address, signature: bs58.encode(signed) }),
        });
        await refresh();
        await runScan();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Wallet sign-in failed");
      }
    })();
  }, [wallet.publicKey, wallet.signMessage, refresh, runScan]);

  const dustTokens = useMemo(
    () => (scan?.tokens ?? []).filter((token) => token.dust && !token.empty),
    [scan],
  );
  const selectedTokens = dustTokens.filter((token) => selected.includes(token.mint)).slice(0, SWEEP_TOKEN_CAP);
  const selectedUsd = selectedTokens.reduce((sum, token) => sum + (token.usd ?? 0), 0);

  async function startDemo() {
    await api("/api/session", { method: "POST", body: JSON.stringify({ action: "demo" }) });
    await refresh();
    await runScan();
  }

  async function prepareSweep() {
    setError("");
    setBusy("Getting swap quotes");
    try {
      const quotes = await api<{ quotes: { symbol?: string; ok: boolean; reason?: string; outAmount?: string; minOutAmount?: string }[]; slippageBps: number }>(
        "/api/quote",
        {
          method: "POST",
          body: JSON.stringify({
            tokens: selectedTokens.map((token) => ({ mint: token.mint, amountRaw: token.amountRaw, symbol: token.symbol, usd: token.usd })),
          }),
        },
      );
      const skipped = dustTokens
        .filter((token) => token.dead)
        .map((token) => ({ symbol: token.symbol, ok: false, reason: "No Jupiter route for this token." }));
      setConfirm({ ...quotes, quotes: [...quotes.quotes, ...skipped] });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Quote failed");
    } finally {
      setBusy("");
    }
  }

  async function executeSweep() {
    if (!confirm || !state) return;
    setConfirm(null);
    setSweeping(true);
    setView("scan");
    try {
      const okQuotes = confirm.quotes.filter((quote) => quote.ok);
      const skipped = confirm.quotes.filter((quote) => !quote.ok);
      let usd = selectedUsd;
      const signatures: string[] = [];
      if (!state.demo) {
        if (!wallet.signTransaction || !wallet.publicKey) throw new Error("Connect Phantom to sign the sweep.");
        const connection = new Connection(`${window.location.origin}/api/rpc`, "confirmed");
        for (const token of selectedTokens) {
          const quoted = await api<{ quotes: { mint: string; ok: boolean; quote?: unknown; outAmount?: string }[] }>("/api/quote", {
            method: "POST",
            body: JSON.stringify({ tokens: [{ mint: token.mint, amountRaw: token.amountRaw, symbol: token.symbol, usd: token.usd }] }),
          });
          const row = quoted.quotes[0];
          if (!row?.ok || !row.quote) continue;
          const built = await api<{ swapTransaction: string }>("/api/swap-tx", {
            method: "POST",
            body: JSON.stringify({ quote: row.quote }),
          });
          const tx = VersionedTransaction.deserialize(Buffer.from(built.swapTransaction, "base64"));
          const simulation = await connection.simulateTransaction(tx);
          if (simulation.value.err) throw new Error(`Simulation failed for ${token.symbol}. Nothing was signed.`);
          const signed = await wallet.signTransaction(tx);
          const sig = await connection.sendRawTransaction(signed.serialize());
          signatures.push(sig);
          await connection.confirmTransaction(sig, "confirmed");
        }
        if (scan?.empty.length) {
          const close = await api<{ transaction: string }>("/api/close-tx", {
            method: "POST",
            body: JSON.stringify({ accounts: scan.empty.slice(0, 8) }),
          });
          const tx = VersionedTransaction.deserialize(Buffer.from(close.transaction, "base64"));
          const signed = await wallet.signTransaction!(tx);
          const sig = await connection.sendRawTransaction(signed.serialize());
          signatures.push(sig);
          await connection.confirmTransaction(sig, "confirmed");
        }
        usd = okQuotes.reduce((sum, quote) => sum + Number(quote.outAmount ?? 0) / 1_000_000, 0) || selectedUsd;
      } else {
        await new Promise((resolve) => setTimeout(resolve, 1400));
        usd = selectedTokens.filter((token) => !token.dead).reduce((sum, token) => sum + (token.usd ?? 0), 0);
      }
      const result = await api<{ cardReady: boolean; jarUsd: number; toppedUp: number; usd: number }>("/api/sweep", {
        method: "POST",
        body: JSON.stringify({
          signatures,
          mints: selectedTokens.filter((token) => !token.dead).map((token) => token.mint),
        }),
      });
      usd = result.usd;
      if (skipped.length) setError(`${skipped.length} token${skipped.length === 1 ? "" : "s"} had no route and ${skipped.length === 1 ? "was" : "were"} skipped.`);
      setNotice(
        result.toppedUp > 0
          ? `Swept ${formatUsd(usd)}. ${formatUsd(result.toppedUp)} loaded onto the virtual card.`
          : `Swept ${formatUsd(usd)} into the dust jar. It loads the virtual card at ${formatUsd(state.jarThreshold)}.`,
      );
      await refresh();
      await runScan();
      if (result.cardReady) setView("ready");
      else setView("dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sweep failed");
    } finally {
      setSweeping(false);
    }
  }

  async function openCard() {
    setNotice("");
    setError("");
    const card = await api<{ transactions: { id: string; description: string; amount_usd: number; status: string }[] }>("/api/card");
    setTxs(card.transactions ?? []);
    setView("card");
  }

  useEffect(() => {
    if (!state?.card || state.demo || state.mode === "mock") return;
    api<{ status: string; wallet_link?: string }>("/api/card", { method: "POST", body: JSON.stringify({ action: "wallet" }) })
      .then((result) => {
        if (result.wallet_link) setState((current) => current ? { ...current, walletAddAvailable: true } : current);
      })
      .catch(() => undefined);
  }, [state?.card?.id, state?.demo, state?.mode]);

  useEffect(() => {
    if (view !== "card" || !state) return;
    api<{ transactions: { id: string; description: string; amount_usd: number; status: string }[] }>("/api/card")
      .then((card) => setTxs(card.transactions ?? []))
      .catch(() => undefined);
  }, [view, state]);

  if (!state) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f7f7f5] px-6">
        <div className="panel w-full max-w-md p-8 text-center">
          <DustWordmark />
          <h1 className="mt-6 text-3xl font-semibold tracking-[-0.03em]">Open your virtual card</h1>
          <p className="mt-3 text-[#6b7280]">Connect Phantom, or try the demo wallet with sample dust.</p>
          <div className="mt-6 flex flex-col gap-3">
            <button className="btn-forest px-4 py-3" onClick={() => modal.setVisible(true)}>Connect wallet</button>
            <button className="btn-soft px-4 py-3" onClick={startDemo}>Try the demo</button>
          </div>
          {error && <p className="mt-4 text-sm text-red-700">{error}</p>}
        </div>
      </main>
    );
  }

  const cardBalance = state.card?.balanceUsd ?? 0;

  const ready = view === "ready" && Boolean(state.card);

  return (
    <div className="min-h-screen bg-[#f7f7f5] text-[#14201b]">
      {ready && state.card && (
        <div className="md:hidden">
          <CardReady
            last4={state.card.last4}
            network={state.card.network}
            demo={state.demo}
            walletAddAvailable={state.walletAddAvailable}
            onBack={() => setView("dashboard")}
            onView={() => { api("/api/settings", { method: "POST", body: JSON.stringify({ cardReadySeen: true }) }); openCard(); }}
            onWallet={() => setSheet("wallet")}
          />
        </div>
      )}
      <div className={`mx-auto min-h-screen max-w-[1440px] ${ready ? "hidden md:flex" : "flex"}`}>
        <aside className="hidden w-[230px] shrink-0 flex-col border-r border-[#e6e6e1] bg-white px-4 py-6 md:flex">
          <div className="px-2"><DustWordmark /></div>
          <nav className="mt-8 flex flex-1 flex-col gap-1">
            {NAV.map(([id, label]) => (
              <button
                key={id}
                onClick={() => { setNotice(""); setError(""); if (id === "card") void openCard(); else setView(id); }}
                className={`rounded-xl px-3 py-2 text-left text-sm ${view === id ? "bg-[#f3f6f4] font-medium text-[#0f3d2e]" : "text-[#4b5563]"}`}
              >
                {label}
              </button>
            ))}
          </nav>
          <div className="panel px-3 py-3 text-sm">
            <div className="font-medium">{state.demo ? "Demo wallet" : "Phantom"}</div>
            <div className="text-[#6b7280]">{shortWallet(state.wallet)}</div>
          </div>
        </aside>

        <main className="flex-1 px-4 pb-28 pt-5 md:px-6 md:pb-8">
          {state.demo && (
            <div className="mb-4 rounded-full border border-[#e6e6e1] bg-white px-4 py-2 text-sm text-[#6b7280]">
              Demo mode uses sample data. Vibed is {state.mode}. Apple Pay and Google Pay are not available in demo or mock. Load fee {state.feePercent}%.
            </div>
          )}
          {error && <div className="mb-4 rounded-xl bg-white px-4 py-3 text-sm text-red-700">{error}</div>}
          {notice && <div className="mb-4 rounded-xl bg-white px-4 py-3 text-sm text-[#0f3d2e]">{notice}</div>}
          {busy && <div className="mb-4 text-sm text-[#6b7280]">{busy}…</div>}

          {(view === "dashboard" || view === "scan") && !sweeping && (
            <Dashboard
              state={state}
              scan={scan}
              selected={selected}
              setSelected={setSelected}
              selectedCount={selectedTokens.length}
              onSweep={prepareSweep}
              onCard={openCard}
              cardBalance={cardBalance}
            />
          )}

          {sweeping && <Sweeping count={selectedTokens.length} />}

          {view === "card" && (
            <CardScreen
              state={state}
              txs={txs}
              onAction={async (action) => {
                if (action === "reveal") setSheet("reveal");
                if (action === "limit") {
                  setLimitValue(String(state.card?.spendLimitUsd ?? 250));
                  setSheet("limit");
                }
                if (action === "settings") setSheet("settings");
                if (action === "freeze") {
                  await api("/api/card", { method: "POST", body: JSON.stringify({ action: state.card?.frozen ? "unfreeze" : "freeze" }) });
                  await refresh();
                }
              }}
              onWallet={() => setSheet("wallet")}
              onDismissPromo={async () => {
                await api("/api/settings", { method: "POST", body: JSON.stringify({ promoDismissed: true }) });
                await refresh();
              }}
              onEnableSweep={async () => {
                await api("/api/settings", { method: "POST", body: JSON.stringify({ autoSweep: true, promoDismissed: true }) });
                await refresh();
              }}
            />
          )}

          {view === "jar" && (
            <div className="grid max-w-xl gap-4">
              <section className="panel p-6">
                <h1 className="text-3xl font-semibold">Dust jar</h1>
                <p className="mt-2 text-[#6b7280]">{state.jarPlan.kind === "first-card" ? "The first card is issued only when the jar covers the issue price, the first top-up, and the partner fee." : "Later top-ups wait until the jar covers the $9 minimum plus the partner fee."}</p>
                <div className="mt-6 text-4xl font-semibold">{formatUsd(state.user.jarUsd)} <span className="text-lg text-[#6b7280]">/ {formatUsd(state.jarThreshold)}</span></div>
                <div className="mt-4 h-2 rounded-full bg-[#ecece8]"><div className="h-2 rounded-full bg-[#0f3d2e]" style={{ width: `${Math.min(100, (state.user.jarUsd / state.jarThreshold) * 100)}%` }} /></div>
                <JarBreakdown plan={state.jarPlan} />
                <p className="mt-3 text-sm text-[#6b7280]">{state.user.autoSweep ? "Auto-sweep is on." : "Auto-sweep is off. Turn it on from the Card page."}</p>
                <button className="btn-forest mt-6 px-4 py-3" onClick={async () => { await api("/api/jar", { method: "POST", body: JSON.stringify({ action: "load" }) }); await refresh(); setView("ready"); }}>
                  Load jar onto virtual card
                </button>
              </section>
              <ActivityList activity={state.activity} />
            </div>
          )}

          {view === "activity" && <ActivityList activity={state.activity} />}

          {view === "leaderboard" && (
            <Leaderboard
              rows={leaders}
              load={async () => setLeaders((await api<{ rows: { wallet: string; usd: number; sweeps: number }[] }>("/api/leaderboard")).rows)}
            />
          )}

          {view === "settings" && (
            <SettingsPanel
              state={state}
              onSave={async (payload) => {
                await api("/api/settings", { method: "POST", body: JSON.stringify(payload) });
                await refresh();
              }}
            />
          )}

          {ready && state.card && (
            <CardReadyDesktop
              walletAddAvailable={state.walletAddAvailable}
              last4={state.card.last4}
              network={state.card.network}
              balanceUsd={state.card.balanceUsd}
              demo={state.demo}
              onBack={() => setView("dashboard")}
              onView={() => { api("/api/settings", { method: "POST", body: JSON.stringify({ cardReadySeen: true }) }); openCard(); }}
              onWallet={() => setSheet("wallet")}
              onSweep={() => setView("dashboard")}
            />
          )}
        </main>

        <aside className={`hidden w-[300px] shrink-0 px-4 py-6 ${ready ? "" : "lg:block"}`}>
          <JarCard state={state} onToggle={async (autoSweep) => { await api("/api/settings", { method: "POST", body: JSON.stringify({ autoSweep }) }); await refresh(); }} />
          <div className="mt-4"><ActivityList activity={state.activity} compact /></div>
        </aside>
      </div>

      <div className={`fixed inset-x-0 bottom-4 z-20 mx-auto flex w-[min(440px,calc(100%-24px))] items-center gap-2 md:hidden ${ready ? "hidden" : ""}`}>
        <nav className="flex flex-1 items-center justify-between rounded-full border border-[#e6e6e1] bg-white px-3 py-2 shadow-[0_10px_30px_rgba(0,0,0,0.08)]">
          {[
            ["dashboard", "Home"],
            ["card", "Card"],
            ["jar", "Dust"],
            ["activity", "Activity"],
          ].map(([id, label]) => (
            <button key={id} onClick={() => { setNotice(""); setError(""); if (id === "card") void openCard(); else setView(id as View); }} className={`px-2 py-2 text-xs ${view === id ? "font-semibold text-[#0f3d2e]" : "text-[#6b7280]"}`}>
              {label}
            </button>
          ))}
        </nav>
        <button onClick={() => { setView("scan"); if (selectedTokens.length) prepareSweep(); }} className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-full bg-[#0f3d2e] text-[10px] font-medium text-white" aria-label="Sweep">
          Sweep
        </button>
      </div>

      {confirm && (
        <Modal onClose={() => setConfirm(null)}>
          <h2 className="text-2xl font-semibold">Confirm sweep</h2>
          <p className="mt-2 text-sm text-[#6b7280]">You receive USDC in your wallet, then DustCard can load the virtual card. Slippage limit {confirm.slippageBps / 100}%. No DustCard swap fee.</p>
          <ul className="mt-4 space-y-2 text-sm">
            {confirm.quotes.map((quote, index) => (
              <li key={index} className="flex justify-between border-b border-[#eee] py-2">
                <span>{quote.symbol ?? "Token"}</span>
                <span>{quote.ok ? `min ${((Number(quote.minOutAmount ?? 0) / 1_000_000) || 0).toFixed(2)} USDC` : quote.reason}</span>
              </li>
            ))}
          </ul>
          <button className="btn-forest mt-5 w-full py-3" onClick={executeSweep}>{state.demo ? "Sweep demo dust" : "Sign and sweep"}</button>
        </Modal>
      )}

      {sheet === "reveal" && (
        <Modal onClose={() => { setSheet(null); setDetails(null); }}>
          <h2 className="text-2xl font-semibold">Show card details</h2>
          <p className="mt-2 text-sm text-[#6b7280]">These details can be used to pay. Only reveal them if you are alone.</p>
          {!details ? (
            <button className="btn-black mt-5 w-full py-3" onClick={async () => setDetails(await api("/api/card", { method: "POST", body: JSON.stringify({ action: "reveal", confirm: true }) }))}>
              Confirm and reveal
            </button>
          ) : (
            <div className="mt-4 space-y-2 text-sm">
              <div>Number: {details.number ?? details.detailsUrl}</div>
              <div>Expiry: {details.expiry}</div>
              <div>CVV: {details.cvv}</div>
              <div>Billing: {details.billingAddress}</div>
            </div>
          )}
        </Modal>
      )}

      {sheet === "limit" && (
        <Modal onClose={() => setSheet(null)}>
          <h2 className="text-2xl font-semibold">Spend limit</h2>
          <p className="mt-2 text-sm text-[#6b7280]">Published card caps are $10,000 per payment and $300,000 per month. Vibed does not offer a limit API, so DustCard stores the limit you set here.</p>
          <input className="mt-4 w-full rounded-xl border border-[#e6e6e1] px-3 py-2" value={limitValue} onChange={(e) => setLimitValue(e.target.value)} />
          {state.card?.spendLimitUsd !== null && state.card?.spendLimitUsd !== undefined && (
            <p className="mt-2 text-sm text-[#6b7280]">Saved limit: {formatUsd(state.card.spendLimitUsd)}</p>
          )}
          <button className="btn-forest mt-4 w-full py-3" onClick={async () => { await api("/api/card", { method: "POST", body: JSON.stringify({ action: "limit", spendLimitUsd: Number(limitValue) }) }); await refresh(); setNotice(`Spend limit saved at ${formatUsd(Number(limitValue))}.`); setSheet(null); }}>
            Save limit
          </button>
        </Modal>
      )}

      {sheet === "settings" && (
        <Modal onClose={() => setSheet(null)}>
          <SettingsPanel embedded state={state} onSave={async (payload) => { await api("/api/settings", { method: "POST", body: JSON.stringify(payload) }); await refresh(); setSheet(null); }} />
        </Modal>
      )}

      {sheet === "wallet" && (
        <Modal onClose={() => setSheet(null)}>
          <h2 className="text-2xl font-semibold">Add to wallet</h2>
          <p className="mt-2 text-sm text-[#6b7280]">
            {state.mode === "mock"
              ? "Mock mode cannot open a real Apple Pay or Google Pay link. With a Vibed key, this button asks the Cards API for a fresh wallet link."
              : "A fresh wallet link is requested from Vibed when you continue."}
          </p>
          <button className="btn-black mt-5 w-full py-3" onClick={async () => {
            const result = await api<{ status: string; wallet_link?: string }>("/api/card", { method: "POST", body: JSON.stringify({ action: "wallet" }) });
            if (result.wallet_link) window.open(result.wallet_link, "_blank", "noopener,noreferrer");
            else setError("Add the virtual card by hand in Apple Wallet or Google Wallet using the revealed details.");
            setSheet(null);
          }}>
            Continue
          </button>
        </Modal>
      )}
    </div>
  );
}

function Dashboard(props: {
  state: AppState;
  scan: ScanResult | null;
  selected: string[];
  setSelected: (value: string[]) => void;
  selectedCount: number;
  onSweep: () => void;
  onCard: () => void;
  cardBalance: number;
}) {
  const dust = (props.scan?.tokens ?? []).filter((token) => token.dust && !token.empty);
  return (
    <div className="grid gap-4">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(240px,0.8fr)]">
        {props.state.card ? (
        <VirtualCard className="p-6">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-2xl font-medium text-[#f4f8fc]">DustCard</div>
              <div className="text-xs tracking-[0.18em] text-[#d5e4f2]">VIRTUAL</div>
            </div>
            <DustMark color="#e7f0f8" />
          </div>
          <div className="mt-8 tracking-[0.18em] text-[#f4f8fc]">•••• {props.state.card.last4 ?? "····"}</div>
          <div className="mt-6 text-sm text-[#d5e4f2]">{props.state.demo ? "Sample balance" : "Balance"}</div>
          <div className="text-4xl font-semibold text-white">{formatUsd(props.cardBalance)}</div>
          <WalletAdd state={props.state} onWallet={props.onCard} />
        </VirtualCard>
        ) : (
          <section className="panel p-6">
            <h2 className="text-xl font-semibold">No virtual card yet</h2>
            <p className="mt-3 text-sm text-[#6b7280]">The jar issues a card only after it reaches {formatUsd(props.state.jarThreshold)}. Sample sweeps stay in the jar until then.</p>
            <div className="mt-4 text-3xl font-semibold">{formatUsd(props.state.user.jarUsd)} <span className="text-lg text-[#6b7280]">/ {formatUsd(props.state.jarThreshold)}</span></div>
            <JarBreakdown plan={props.state.jarPlan} />
          </section>
        )}
        <div className="panel grid grid-cols-3 gap-3 p-5 lg:grid-cols-1">
          <Stat label="Your dust" value={formatUsd(props.scan?.dustUsd ?? 0)} hint={props.state.demo ? "sample data" : "in card money"} />
          <Stat label="Rent back" value={formatSol(props.scan?.rentSol ?? 0)} hint={props.state.demo ? "sample data" : undefined} />
          <Stat label="Tokens found" value={String(props.scan?.tokensFound ?? 0)} hint={props.state.demo ? "sample data" : undefined} />
        </div>
      </div>

      <section className="panel p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-medium">Dust found</h2>
          <button className="text-sm text-[#6b7280]" onClick={props.onCard}>View Card</button>
        </div>
        <div className="divide-y divide-[#f0f0ec]">
          {dust.map((token) => {
            const checked = props.selected.includes(token.mint);
            return (
              <label key={token.mint} className="flex items-center gap-3 py-3">
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={token.dead}
                  onChange={() => props.setSelected(checked ? props.selected.filter((mint) => mint !== token.mint) : [...props.selected, token.mint])}
                />
                <span className="flex h-8 w-8 items-center justify-center rounded-full text-xs text-white" style={{ background: token.color }}>{token.symbol.slice(0, 2)}</span>
                <span className="flex-1">
                  <span className="block text-sm font-medium">{token.name}</span>
                  {token.dead && <span className="text-xs text-[#6b7280]">No route, skipped on sweep</span>}
                </span>
                <span className="text-sm">{token.usd === null ? "—" : formatUsd(token.usd)}</span>
              </label>
            );
          })}
        </div>
        <button className="btn-forest mt-4 w-full py-3 disabled:opacity-40" disabled={props.selectedCount === 0} onClick={props.onSweep}>
          {props.selectedCount === 0 ? "No tokens selected" : `Sweep ${Math.min(props.selectedCount, SWEEP_TOKEN_CAP)} token${Math.min(props.selectedCount, SWEEP_TOKEN_CAP) === 1 ? "" : "s"} to card`}
        </button>
      </section>
    </div>
  );
}

function CardScreen(props: {
  state: AppState;
  txs: { id: string; description: string; amount_usd: number; status: string }[];
  onAction: (action: "reveal" | "freeze" | "limit" | "settings") => void;
  onWallet: () => void;
  onDismissPromo: () => void;
  onEnableSweep: () => void;
}) {
  const card = props.state.card;
  if (!card) {
    return (
      <section className="mx-auto max-w-xl">
        <h1 className="text-4xl font-semibold tracking-[-0.04em]">Cards</h1>
        <p className="mt-4 text-[#6b7280]">No virtual card yet. The jar issues one when it reaches {formatUsd(props.state.jarThreshold)}.</p>
        <JarBreakdown plan={props.state.jarPlan} />
      </section>
    );
  }
  return (
    <section className="mx-auto max-w-xl">
      <h1 className="text-4xl font-semibold tracking-[-0.04em]">Cards</h1>
      <VirtualCard className="mt-6 p-6">
        <div className="flex items-start justify-between">
          <DustWordmark inverted />
          <DustMark color="#e7f0f8" />
        </div>
        <div className="mt-16 flex items-end justify-between">
          <div className="text-lg tracking-[0.16em] text-[#f4f8fc]">•••• {card?.last4 ?? "····"}</div>
          <div className="text-sm text-[#d5e4f2]">{card?.network ?? "VIRTUAL"}</div>
        </div>
        <div className="mt-3 text-sm text-[#d5e4f2]">{card?.frozen ? "Frozen" : `${props.state.demo ? "Sample " : ""}${formatUsd(card?.balanceUsd ?? 0)}`}</div>
      </VirtualCard>
      <div className="mt-6 grid grid-cols-4 gap-3 text-center text-xs text-[#4b5563]">
        {[
          ["reveal", "View"],
          ["freeze", card?.frozen ? "Unfreeze" : "Freeze"],
          ["limit", "Limit"],
          ["settings", "Settings"],
        ].map(([id, label]) => (
          <button key={id} onClick={() => props.onAction(id as "reveal" | "freeze" | "limit" | "settings")} className="flex flex-col items-center gap-2">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#111] shadow-[0_6px_16px_rgba(0,0,0,0.05)]"><ActionIcon name={id} /></span>
            {label}
          </button>
        ))}
      </div>
      <WalletAdd state={props.state} onWallet={props.onWallet} dark />
      {!props.state.user.promoDismissed && (
        <div className="mt-5 flex items-start justify-between rounded-2xl bg-[#eef3f7] px-4 py-3 text-sm">
          {props.state.user.autoSweep ? (
            <p>Dust jar is {formatUsd(props.state.user.jarUsd)} of {formatUsd(props.state.jarThreshold)}. Auto-sweep loads the virtual card when the jar covers the next top-up and fee.</p>
          ) : (
            <button className="text-left" onClick={props.onEnableSweep}>Turn on auto-sweep to keep your card topped up</button>
          )}
          <button onClick={props.onDismissPromo} aria-label="Dismiss">×</button>
        </div>
      )}
      <div className="mt-8">
        <h2 className="text-xl font-semibold">Transactions</h2>
        {props.txs.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-[#e6e6e1] px-4 py-10 text-center text-sm text-[#6b7280]">
            No purchases yet. When the virtual card is used, they show up here.
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-[#f0f0ec]">
            {props.txs.map((tx) => (
              <li key={tx.id} className="flex justify-between py-3 text-sm">
                <span>{tx.description}</span>
                <span>{formatUsd(tx.amount_usd)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function CardReadyDesktop(props: {
  walletAddAvailable: boolean;
  last4: string | null;
  network: string | null;
  balanceUsd: number;
  demo: boolean;
  onBack: () => void;
  onView: () => void;
  onWallet: () => void;
  onSweep: () => void;
}) {
  async function share() {
    const url = `${window.location.origin}/share`;
    const text = "I turned my dead bags into card money with DustCard.";
    if (navigator.share) {
      try {
        await navigator.share({ title: "DustCard", text, url });
        return;
      } catch {
        // Fall through to copying the share link.
      }
    }
    await navigator.clipboard?.writeText(url);
  }
  return (
    <section className="grid min-h-[calc(100vh-8.5rem)] items-center gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)] lg:gap-14">
      <VirtualCard className="aspect-[1.586] w-full max-w-[640px] rounded-[28px] p-8">
        <div className="flex h-full flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-3xl font-medium text-[#f4f8fc]">DustCard</div>
              <div className="mt-1 text-sm tracking-[0.18em] text-[#d5e4f2]">VIRTUAL</div>
            </div>
            <DustMark color="#e7f0f8" size={42} />
          </div>
          <div className="flex items-end justify-between gap-6">
            <div>
              <div className="text-2xl tracking-[0.18em] text-[#f4f8fc]">•••• {props.last4 ?? "····"}</div>
              <div className="mt-3 text-sm text-[#d5e4f2]">{props.demo ? "Sample " : ""}{formatUsd(props.balanceUsd)}</div>
            </div>
            {props.network && <div className="text-sm tracking-[0.12em] text-[#d5e4f2]">{props.network}</div>}
          </div>
        </div>
      </VirtualCard>
      <div className="max-w-md">
        <div className="flex items-center justify-between">
          <button onClick={props.onBack} aria-label="Back" className="flex h-10 w-10 items-center justify-center rounded-full text-[#111]">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M15 5 8 12l7 7" /></svg>
          </button>
          <button aria-label="Share" onClick={share} className="flex h-10 w-10 items-center justify-center rounded-full text-[#111]">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 4v10" /><path d="m8 8 4-4 4 4" /><path d="M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" /></svg>
          </button>
        </div>
        <h1 className="mt-6 text-5xl font-semibold tracking-[-0.04em]">Your card is ready</h1>
        <p className="mt-4 text-lg text-[#6b7280]">Start using your virtual card now. Apple Pay and Google Pay are available on live Vibed cards, not in demo or mock.</p>
        <div className="mt-8 space-y-3">
          {props.walletAddAvailable ? (
            <button className="btn-black w-full rounded-full py-3.5" onClick={props.onWallet}>Add to Apple Wallet</button>
          ) : (
            <p className="text-sm text-[#6b7280]">Wallet add available on live Vibed cards.</p>
          )}
          <button className="btn-soft w-full rounded-full py-3.5" onClick={props.onView}>View card</button>
        </div>
        <div className="mt-8">
          <h2 className="text-sm font-medium text-[#0f3d2e]">Next steps</h2>
          <ul className="mt-3 space-y-3 text-sm text-[#4b5563]">
            <li>Apple Pay and Google Pay are available on live Vibed cards. Demo and mock cannot add a card.</li>
            <li>
              <button className="text-left text-[#0f3d2e]" onClick={props.onView}>View card</button>
              {" "}to check the masked number, freeze it, or set a limit.
            </li>
            <li>
              <button className="text-left text-[#0f3d2e]" onClick={props.onSweep}>Sweep more dust</button>
              {" "}when you want to top the card up again.
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}

function CardReady(props: { last4: string | null; network: string | null; demo: boolean; walletAddAvailable: boolean; onBack: () => void; onView: () => void; onWallet: () => void }) {
  async function share() {
    const url = `${window.location.origin}/share`;
    const text = "I turned my dead bags into card money with DustCard.";
    if (navigator.share) {
      try {
        await navigator.share({ title: "DustCard", text, url });
        return;
      } catch {
        // Fall through to copying the share link.
      }
    }
    await navigator.clipboard?.writeText(url);
  }
  return (
    <section className="mx-auto flex min-h-screen max-w-md flex-col bg-white px-6 py-6 md:min-h-[calc(100vh-48px)] md:justify-center md:py-12">
      <div className="flex items-center justify-between">
        <button onClick={props.onBack} aria-label="Back" className="flex h-10 w-10 items-center justify-center rounded-full text-[#111]">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M15 5 8 12l7 7" /></svg>
        </button>
        <button aria-label="Share" onClick={share} className="flex h-10 w-10 items-center justify-center rounded-full text-[#111]">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 4v10" /><path d="m8 8 4-4 4 4" /><path d="M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" /></svg>
        </button>
      </div>
      <h1 className="mt-6 text-4xl font-semibold tracking-[-0.04em]">Your card is ready</h1>
      <p className="mt-3 text-[#6b7280]">Start using your virtual card now. Apple Pay and Google Pay are available on live Vibed cards, not in demo or mock.</p>
      <VirtualCard className="mx-auto mt-10 h-[340px] w-[210px] p-5">
        <div className="flex h-full flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-xl font-medium text-[#f4f8fc]">DustCard</div>
              <div className="text-xs tracking-[0.16em] text-[#d5e4f2]">VIRTUAL</div>
            </div>
            <DustMark color="#e7f0f8" size={28} />
          </div>
          <div>
            <div className="tracking-[0.16em] text-[#f4f8fc]">•••• {props.last4 ?? "····"}</div>
            {props.demo && <div className="mt-2 text-sm text-[#d5e4f2]">Sample card</div>}
            {props.network && <div className="mt-2 text-sm text-[#d5e4f2]">{props.network}</div>}
          </div>
        </div>
      </VirtualCard>
      <div className="mt-auto space-y-3 pt-10 md:mt-10">
        {props.walletAddAvailable ? (
          <button className="btn-black w-full rounded-full py-3.5" onClick={props.onWallet}>Add to Apple Wallet</button>
        ) : (
          <p className="text-center text-sm text-[#6b7280]">Wallet add available on live Vibed cards.</p>
        )}
        <button className="btn-soft w-full rounded-full py-3.5" onClick={props.onView}>View card</button>
      </div>
    </section>
  );
}

function Sweeping({ count }: { count: number }) {
  return (
    <section className="panel mx-auto max-w-md p-8 text-center">
      <VirtualCard className="mx-auto h-40 w-64 p-5 text-left">
        <div className="text-sm tracking-[0.16em] text-[#d5e4f2]">VIRTUAL</div>
        <div className="mt-10 text-[#f4f8fc]">DustCard</div>
      </VirtualCard>
      <h1 className="mt-6 text-3xl font-semibold">Sweeping</h1>
      <p className="mt-2 text-[#6b7280]">Swapping {count} tokens to USDC</p>
      <div className="mt-5 h-2 overflow-hidden rounded-full bg-[#ecece8]">
        <div className="h-2 w-2/3 rounded-full bg-[#0f3d2e]" />
      </div>
    </section>
  );
}

function JarBreakdown({ plan }: { plan: AppState["jarPlan"] }) {
  if (plan.kind === "first-card") {
    return (
      <ul className="mt-3 space-y-1 text-sm text-[#6b7280]">
        <li>Card issue {formatUsd(plan.issueUsd)}</li>
        <li>First top-up {formatUsd(plan.topupUsd)}</li>
        <li>Partner fee {plan.feePercent}% · {formatUsd(plan.feeUsd)}</li>
        <li>First card total {formatUsd(plan.targetUsd)}</li>
      </ul>
    );
  }
  return (
    <ul className="mt-3 space-y-1 text-sm text-[#6b7280]">
      <li>Next top-up minimum {formatUsd(plan.topupUsd)}</li>
      <li>Partner fee {plan.feePercent}% · {formatUsd(plan.feeUsd)}</li>
      <li>Jar needed {formatUsd(plan.targetUsd)}</li>
    </ul>
  );
}

function WalletAdd({ state, onWallet, dark = false }: { state: AppState; onWallet: () => void; dark?: boolean }) {
  if (!state.walletAddAvailable) {
    return <p className={`mt-4 text-xs ${dark ? "text-center text-[#6b7280]" : "text-[#d5e4f2]"}`}>Wallet add available on live Vibed cards.</p>;
  }
  return (
    <div className="mt-5 flex flex-wrap gap-2">
      <button className={dark ? "mx-auto mt-5 block rounded-full bg-[#111] px-4 py-2 text-sm text-white" : "rounded-lg bg-white/95 px-3 py-2 text-sm text-[#0a1624]"} onClick={onWallet}>Add to Apple Wallet</button>
      {!dark && <button className="rounded-lg bg-white/95 px-3 py-2 text-sm text-[#0a1624]" onClick={onWallet}>Add to Google Wallet</button>}
    </div>
  );
}

function JarCard({ state, onToggle }: { state: AppState; onToggle: (value: boolean) => void }) {
  return (
    <section className="panel p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-medium">Dust jar</h2>
        <span className="text-xs text-[#6b7280]">{state.user.autoSweep ? "Auto-sweep enabled" : "Auto-sweep off"}</span>
      </div>
      <div className="mt-4 h-2 rounded-full bg-[#ecece8]">
        <div className="h-2 rounded-full bg-[#0f3d2e]" style={{ width: `${Math.min(100, (state.user.jarUsd / state.jarThreshold) * 100)}%` }} />
      </div>
      <div className="mt-2 text-right text-sm">{formatUsd(state.user.jarUsd)} / {formatUsd(state.jarThreshold)}</div>
      <JarBreakdown plan={state.jarPlan} />
      <label className="mt-4 flex items-center justify-between text-sm">
        Auto-sweep enabled
        <input type="checkbox" checked={state.user.autoSweep} onChange={(e) => onToggle(e.target.checked)} />
      </label>
    </section>
  );
}

function ActivityList({ activity, compact = false }: { activity: AppState["activity"]; compact?: boolean }) {
  return (
    <section className={compact ? "panel p-5" : "panel p-5"}>
      <h2 className="font-medium">Recent activity</h2>
      <ul className="mt-3 divide-y divide-[#f0f0ec]">
        {activity.map((item) => (
          <li key={item.id} className="flex items-center justify-between py-3 text-sm">
            <span>
              <span className="block font-medium">{item.title}</span>
              {item.detail && <span className="text-[#6b7280]">{item.detail}</span>}
            </span>
            <span>{item.amountUsd !== null ? formatUsd(item.amountUsd) : item.amountSol !== null ? `+${item.amountSol.toFixed(3)} SOL` : ""}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Leaderboard({ rows, load }: { rows: { wallet: string; usd: number; sweeps: number }[]; load: () => void }) {
  useEffect(() => {
    load();
    // Load once when the leaderboard opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <section className="panel max-w-xl p-6">
      <h1 className="text-3xl font-semibold">Most dust swept</h1>
      <ul className="mt-4 divide-y divide-[#f0f0ec]">
        {rows.map((row, index) => (
          <li key={row.wallet} className="flex justify-between py-3 text-sm">
            <span>{index + 1}. {shortWallet(row.wallet)}</span>
            <span>{formatUsd(row.usd)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function SettingsPanel({ state, onSave, embedded = false }: { state: AppState; onSave: (payload: Record<string, unknown>) => void; embedded?: boolean }) {
  const [email, setEmail] = useState(state.user.email ?? "");
  const [phone, setPhone] = useState(state.user.phone ?? "");
  return (
    <section className={embedded ? "max-w-xl" : "panel max-w-xl p-6"}>
      <h1 className="text-3xl font-semibold">Settings</h1>
      <p className="mt-2 text-sm text-[#6b7280]">Vibed needs an email and mobile number to issue a virtual card. Load fee {state.feePercent}%.</p>
      <label className="mt-4 block text-sm">Email<input className="mt-1 w-full rounded-xl border border-[#e6e6e1] px-3 py-2" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      <label className="mt-3 block text-sm">Mobile<input className="mt-1 w-full rounded-xl border border-[#e6e6e1] px-3 py-2" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+14155550123" /></label>
      <button className="btn-forest mt-4 px-4 py-2" onClick={() => onSave({ email, phone })}>Save</button>
    </section>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div>
      <div className="text-sm text-[#6b7280]">{label}</div>
      <div className="text-2xl font-semibold">{value}</div>
      {hint && <div className="text-xs text-[#6b7280]">{hint}</div>}
    </div>
  );
}

function ActionIcon({ name }: { name: string }) {
  const common = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7 };
  if (name === "reveal") return <svg {...common}><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></svg>;
  if (name === "freeze") return <svg {...common}><path d="M12 3v18M5 7l14 10M19 7 5 17" /></svg>;
  if (name === "limit") return <svg {...common}><path d="M4 7h16M4 12h10M4 17h13" /><circle cx="18" cy="12" r="2" /></svg>;
  return <svg {...common}><circle cx="12" cy="12" r="3" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" /></svg>;
}

function Modal({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/20 p-4 md:items-center">
      <div className="panel w-full max-w-md p-6">
        {children}
        <button className="mt-4 text-sm text-[#6b7280]" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}
