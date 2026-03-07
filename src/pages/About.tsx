import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Card, CardContent } from "@/components/ui/card";
import {
  Rocket,
  Users,
  Shield,
  Zap,
  Target,
  Heart,
  Code,
  Coins,
  Globe,
  Info,
  AlertTriangle,
  CheckCircle,
  AlertCircle,
  Terminal,
  BookOpen,
  Key,
  Ticket,
  Hash,
  ShieldCheck,
  TrendingDown,
  Clock3,
} from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { supabase } from "@/integrations/supabase/client";
import { Loader2 } from "lucide-react";
import 'react-quill/dist/quill.snow.css';

// Icon mapping
const iconMap: Record<string, any> = {
  Shield,
  Users,
  Zap,
  Heart,
  Rocket,
  Globe,
  Target,
  Code,
  Coins,
};

/* ── Static Developer API section (not CMS-driven) ── */
const DEVELOPER_SECTION_ID = "developer-api";
const DEVELOPER_SECTION_LABEL = "Developer API";

const renderDeveloperSection = () => (
  <div className="space-y-8">
    <div className="flex items-center gap-3 mb-4">
      <Terminal className="w-8 h-8 text-primary" />
      <h2 className="text-3xl font-bold">Developer API</h2>
    </div>

    <p className="text-muted-foreground text-sm max-w-2xl">
      Build on top of Lumio&apos;s marketplace intelligence layer. The API gives you a clean integration surface —
      configure your own contracts, wallets, and UI while leveraging our AI-powered marketplace engine on Gravity Chain.
    </p>

    {/* Overview */}
    <Card className="rounded-xl border-primary/20">
      <CardContent className="p-6 space-y-4">
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-primary" />
          <h3 className="text-xl font-semibold">Overview</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          The Lumio API exposes two operational modes through a single chat endpoint. All responses are JSON.
          In <strong>agent</strong> mode, the AI returns executable action blocks that you can map to your own
          on-chain contract calls.
        </p>
        <div className="grid sm:grid-cols-2 gap-3">
          <div className="p-3 rounded-lg bg-green-50 border border-green-200">
            <p className="text-sm font-semibold text-green-700">Support Mode — Free</p>
            <p className="text-xs text-green-600 mt-1">Guidance, diagnostics, how-to. No actions emitted. Unlimited usage.</p>
          </div>
          <div className="p-3 rounded-lg bg-orange-50 border border-orange-200">
            <p className="text-sm font-semibold text-orange-700">Agent Mode — 1.5 credits/message</p>
            <p className="text-xs text-orange-600 mt-1">Full execution: marketplace, launchpad &amp; token operations. Requires holding 5 LUMI.</p>
          </div>
        </div>
      </CardContent>
    </Card>

    {/* Authentication */}
    <Card className="rounded-xl">
      <CardContent className="p-6 space-y-3">
        <div className="flex items-center gap-2">
          <Key className="w-5 h-5 text-primary" />
          <h3 className="text-xl font-semibold">Authentication</h3>
        </div>
        <p className="text-sm text-muted-foreground">Generate an API key from the Lumio AI Developer sidebar. Include it in every request.</p>
        <div className="bg-gray-900 rounded-lg p-4 overflow-x-auto">
          <pre className="text-sm text-green-400 font-mono whitespace-pre">{`Authorization: Bearer lm_sk_your_key_here
Content-Type: application/json`}</pre>
        </div>
      </CardContent>
    </Card>

    {/* Chat Endpoint */}
    <Card className="rounded-xl">
      <CardContent className="p-6 space-y-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-green-600 bg-green-50 px-2 py-0.5 rounded">POST</span>
          <code className="text-sm font-mono text-foreground">/functions/v1/lumio-ai-chat</code>
        </div>
        <p className="text-sm text-muted-foreground">
          Send a conversational message. In agent mode, the response may include executable action blocks alongside the AI reply.
        </p>
        <div className="bg-gray-900 rounded-lg p-4 overflow-x-auto">
          <pre className="text-sm text-green-400 font-mono whitespace-pre">{`// Request
{
  "messages": [
    { "role": "user", "content": "Deploy a token called DEMO" }
  ],
  "mode": "agent",
  "wallet_address": "0xYourWallet"
}

// Response
{
  "reply": "I'll deploy DEMO for you...",
  "actions": [
    {
      "type": "create_token",
      "label": "Deploy DEMO Token",
      "params": {
        "name": "DEMO",
        "symbol": "DEMO",
        "initialSupply": "1000000",
        "features": { "mintable": true, "burnable": true }
      }
    }
  ]
}`}</pre>
        </div>
      </CardContent>
    </Card>

    {/* Action Types */}
    <Card className="rounded-xl">
      <CardContent className="p-6 space-y-4">
        <h3 className="text-xl font-semibold">Supported Action Types</h3>
        <p className="text-sm text-muted-foreground">
          Each action has a <code className="bg-muted px-1.5 py-0.5 rounded text-xs">type</code>, 
          <code className="bg-muted px-1.5 py-0.5 rounded text-xs">params</code>, and optional 
          <code className="bg-muted px-1.5 py-0.5 rounded text-xs">estimatedCost</code>. 
          Map these to contract calls on your side.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <p className="text-sm font-semibold">Marketplace</p>
            <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
              <li><code className="text-primary">list_nft</code> — List an NFT for sale</li>
              <li><code className="text-primary">buy_nft</code> — Purchase a listed NFT</li>
              <li><code className="text-primary">make_offer</code> — Make an offer</li>
              <li><code className="text-primary">accept_offer</code> — Accept an offer</li>
              <li><code className="text-primary">create_auction</code> — Start an auction</li>
              <li><code className="text-primary">place_bid</code> — Bid on an auction</li>
              <li><code className="text-primary">make_collection_offer</code> — Collection-wide offer</li>
            </ul>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-semibold">Launchpad</p>
            <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
              <li><code className="text-primary">create_token</code> — Deploy ERC-20 token</li>
              <li><code className="text-primary">create_presale</code> — Create a presale</li>
              <li><code className="text-primary">contribute_presale</code> — Contribute to presale</li>
            </ul>
            <p className="text-sm font-semibold mt-3">Open Market</p>
            <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
              <li><code className="text-primary">open_market_list</code> — List external NFT</li>
              <li><code className="text-primary">open_market_buy</code> — Buy external NFT</li>
              <li><code className="text-primary">open_market_offer</code> — Offer on external NFT</li>
            </ul>
          </div>
        </div>
      </CardContent>
    </Card>

    {/* Integration Flow */}
    <Card className="rounded-xl">
      <CardContent className="p-6 space-y-3">
        <h3 className="text-xl font-semibold">Integration Flow</h3>
        <p className="text-sm text-muted-foreground mb-2">How to build a custom frontend on top of the API:</p>
        <ol className="text-sm text-muted-foreground space-y-2 list-decimal list-inside">
          <li>Send a user prompt in <code className="bg-muted px-1 rounded text-xs">agent</code> mode</li>
          <li>Parse the <code className="bg-muted px-1 rounded text-xs">actions[]</code> array in the response</li>
          <li>Present each action to the user for confirmation</li>
          <li>Map the action <code className="bg-muted px-1 rounded text-xs">type</code> and <code className="bg-muted px-1 rounded text-xs">params</code> to a contract call using your wallet/signer</li>
          <li>Execute the on-chain transaction</li>
          <li>Send a follow-up message with the tx hash for automatic conversation continuation</li>
        </ol>
      </CardContent>
    </Card>

    {/* Credits & Rate Limits */}
    <Card className="rounded-xl">
      <CardContent className="p-6 space-y-3">
        <h3 className="text-xl font-semibold">Credits & Rate Limits</h3>
        <div className="space-y-2 text-sm text-muted-foreground">
          <p>LUMI credits are <strong>not purchasable</strong> — they are earned daily based on your Lumio token holdings.</p>
          <p>Free beta users receive 5 credits per day. LUMI holders get LUMI ÷ 2 credits daily. Agent mode costs 1.5 credits per message; support mode is free.</p>
          <p>API rate limit: <strong>60 requests/minute</strong> per key.</p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2">
          <div className="p-2 rounded bg-muted text-center">
            <p className="text-xs text-muted-foreground">429</p>
            <p className="text-[11px] text-muted-foreground/70">Rate limited</p>
          </div>
          <div className="p-2 rounded bg-muted text-center">
            <p className="text-xs text-muted-foreground">401</p>
            <p className="text-[11px] text-muted-foreground/70">Bad API key</p>
          </div>
          <div className="p-2 rounded bg-muted text-center">
            <p className="text-xs text-muted-foreground">402</p>
            <p className="text-[11px] text-muted-foreground/70">No credits</p>
          </div>
          <div className="p-2 rounded bg-muted text-center">
            <p className="text-xs text-muted-foreground">403</p>
            <p className="text-[11px] text-muted-foreground/70">Insufficient LUMI</p>
          </div>
        </div>
      </CardContent>
    </Card>

    {/* Chain Info */}
    <Card className="rounded-xl">
      <CardContent className="p-6 space-y-3">
        <h3 className="text-xl font-semibold">Network</h3>
        <p className="text-sm text-muted-foreground">
          All on-chain operations target <strong>Gravity Chain</strong> (chainId 1625). Configure your integration with:
        </p>
        <div className="space-y-1.5 text-sm text-muted-foreground font-mono">
          <p>RPC: <span className="text-foreground">https://rpc.gravity.xyz</span></p>
          <p>Explorer: <span className="text-foreground">https://explorer.gravity.xyz</span></p>
          <p>API Docs: <span className="text-foreground">https://explorer.gravity.xyz/api-docs</span></p>
        </div>
      </CardContent>
    </Card>

    <p className="text-xs text-muted-foreground/50 text-center pt-4">
      For questions or partnership inquiries, reach out via the Lumio community channels.
    </p>
  </div>
);

/* ── Static LP Raffle section ── */
const RAFFLE_SECTION_ID = "lp-raffle-system";
const RAFFLE_SECTION_LABEL = "LP Raffle System";

const renderRaffleSection = () => (
  <div className="space-y-8">
    <div className="flex items-center gap-3 mb-4">
      <Ticket className="w-8 h-8 text-primary" />
      <div>
        <h2 className="text-3xl font-bold">LP Raffle System</h2>
        <p className="text-xs text-muted-foreground mt-0.5">Last updated: March 3, 2026</p>
      </div>
    </div>

    {/* Introduction */}
    <Card className="rounded-xl border-primary/20">
      <CardContent className="p-6 space-y-3">
        <h3 className="text-xl font-semibold">Introduction</h3>
        <p className="text-sm text-muted-foreground">
          The LP Raffle System is a short-duration GameFi mechanism built into the Lumio Marketplace.
          Users spend <strong>Lumio Points (LP)</strong> to purchase raffle tickets for a chance to win
          <strong> G tokens</strong> or custom prizes such as NFTs or whitelist spots.
        </p>
        <p className="text-sm text-muted-foreground">
          What makes this system unique is its <strong>Provably Fair Randomizer</strong>, which seeds every
          draw from a live Gravity Chain block hash — making results publicly verifiable and tamper-proof.
        </p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          {[
            { label: "Publicly Verifiable", desc: "Anyone can recompute the result" },
            { label: "Deterministic", desc: "Same inputs → same winner, always" },
            { label: "Tamper-Proof", desc: "Block hash is immutable after mining" },
            { label: "Weighted", desc: "More tickets = higher win chance" },
          ].map(f => (
            <div key={f.label} className="p-3 rounded-lg bg-orange-50 border border-orange-200">
              <p className="text-sm font-semibold text-orange-700">{f.label}</p>
              <p className="text-xs text-orange-600 mt-1">{f.desc}</p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>

    {/* Architecture */}
    <Card className="rounded-xl">
      <CardContent className="p-6 space-y-4">
        <h3 className="text-xl font-semibold">System Architecture</h3>
        <div className="grid md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <p className="text-sm font-semibold text-primary">1. User Layer</p>
            <div className="bg-gray-900 rounded-lg p-3 overflow-x-auto">
              <pre className="text-xs text-green-400 font-mono whitespace-pre">{`/rewards
  └─ RaffleSectionV2.tsx
       ├─ useLPRaffle.ts
       ├─ useLPBalance.ts
       └─ Supabase RPC`}</pre>
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-semibold text-primary">2. Admin Layer</p>
            <div className="bg-gray-900 rounded-lg p-3 overflow-x-auto">
              <pre className="text-xs text-green-400 font-mono whitespace-pre">{`/admin → LP Raffle
  └─ AdminLPRaffleManager
       ├─ Create / Edit
       ├─ View participants
       └─ Pick Winner`}</pre>
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-semibold text-primary">3. Backend Layer</p>
            <div className="bg-gray-900 rounded-lg p-3 overflow-x-auto">
              <pre className="text-xs text-green-400 font-mono whitespace-pre">{`PostgreSQL
  ├─ raffles
  ├─ raffle_entries
  ├─ raffle_winners
  ├─ lp_raffle_tickets
  └─ pick_raffle_winner()`}</pre>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>

    {/* Raffle Lifecycle */}
    <Card className="rounded-xl">
      <CardContent className="p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Clock3 className="w-5 h-5 text-primary" />
          <h3 className="text-xl font-semibold">Raffle Lifecycle</h3>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm font-mono">
          {["upcoming", "active", "ended", "completed"].map((s, i, arr) => (
            <span key={s} className="flex items-center gap-2">
              <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                s === "active" ? "bg-green-100 text-green-700" :
                s === "completed" ? "bg-blue-100 text-blue-700" :
                s === "ended" ? "bg-orange-100 text-orange-700" :
                "bg-gray-100 text-gray-600"
              }`}>{s}</span>
              {i < arr.length - 1 && <span className="text-muted-foreground">→</span>}
            </span>
          ))}
        </div>
        <ol className="text-sm text-muted-foreground space-y-2 list-decimal list-inside">
          <li><strong>Admin creates raffle</strong> — status becomes <code className="bg-muted px-1 rounded text-xs">active</code> immediately (duration 2–8 hours)</li>
          <li><strong>Users buy tickets</strong> — LP deducted, entries updated, totals incremented</li>
          <li><strong>Raffle ends</strong> — status becomes <code className="bg-muted px-1 rounded text-xs">ended</code></li>
          <li><strong>Admin picks winner</strong> — calls <code className="bg-muted px-1 rounded text-xs">pick_raffle_winner()</code> → status becomes <code className="bg-muted px-1 rounded text-xs">completed</code></li>
          <li><strong>7-hour claim window</strong> — winner must claim before <code className="bg-muted px-1 rounded text-xs">claim_deadline</code></li>
        </ol>
      </CardContent>
    </Card>

    {/* Provably Fair Randomizer */}
    <Card className="rounded-xl border-blue-200">
      <CardContent className="p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Hash className="w-5 h-5 text-blue-600" />
          <h3 className="text-xl font-semibold">Provably Fair Randomizer</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          Traditional server-side <code className="bg-muted px-1 rounded text-xs">random()</code> is invisible and unverifiable.
          Lumio seeds winner selection from a <strong>live Gravity Chain block hash</strong> fetched at draw time.
          Because block hashes are unknown before mining, no party — including the admin — can predict or manipulate the outcome.
        </p>

        <div className="space-y-2">
          <p className="text-sm font-semibold">Algorithm</p>
          <div className="bg-gray-900 rounded-lg p-4 overflow-x-auto">
            <pre className="text-sm text-green-400 font-mono whitespace-pre">{`seed_input  = block_hash + "|​" + raffle_id
hash        = SHA256(seed_input)        -- 32 bytes
6-byte int  = bytes[0..5] big-endian    -- 48 bits of entropy
ticket_idx  = 6-byte int % total_tickets

-- Walk entries sorted by wallet ASC
cumulative = 0
for entry in raffle_entries ORDER BY user_wallet ASC:
    cumulative += entry.ticket_count
    if cumulative > ticket_idx:
        winner = entry.user_wallet
        break`}</pre>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b">
                <th className="text-left py-2 pr-4 font-semibold">Property</th>
                <th className="text-left py-2 font-semibold">How it's achieved</th>
              </tr>
            </thead>
            <tbody className="text-muted-foreground">
              {[
                ["Unpredictable", "Block hash is unknown until the block is mined (after raffle ends)"],
                ["Tamper-proof", "Admin cannot choose a 'better' block — only the latest block is used"],
                ["Deterministic", "Same block_hash + raffle_id always yields the same winner"],
                ["Publicly verifiable", "Anyone can check explorer.gravity.xyz and rerun SHA256"],
                ["Weighted by tickets", "More tickets = proportionally higher win chance"],
              ].map(([prop, how]) => (
                <tr key={prop} className="border-b last:border-0">
                  <td className="py-2 pr-4 font-medium text-foreground whitespace-nowrap">{prop}</td>
                  <td className="py-2">{how}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>

    {/* PostgreSQL Function */}
    <Card className="rounded-xl">
      <CardContent className="p-6 space-y-4">
        <h3 className="text-xl font-semibold">PostgreSQL Function</h3>
        <div className="bg-gray-900 rounded-lg p-4 overflow-x-auto">
          <pre className="text-sm text-green-400 font-mono whitespace-pre">{`pick_raffle_winner(
  p_raffle_id    UUID,
  p_block_hash   TEXT DEFAULT NULL,
  p_block_number BIGINT DEFAULT NULL
) RETURNS JSON`}</pre>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <p className="text-sm font-semibold text-green-600">Success response</p>
            <div className="bg-gray-900 rounded-lg p-3 overflow-x-auto">
              <pre className="text-xs text-green-400 font-mono whitespace-pre">{`{
  "success": true,
  "winner": "0xabc...",
  "ticket_count": 12,
  "total_tickets": 340,
  "win_probability": 3.53,
  "verification": {
    "method": "gravity-block-hash",
    "block_number": 8291045,
    "seed_hash": "a3f1...64 chars",
    "winning_index": 117
  }
}`}</pre>
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-semibold text-red-500">Failure response</p>
            <div className="bg-gray-900 rounded-lg p-3 overflow-x-auto">
              <pre className="text-xs text-green-400 font-mono whitespace-pre">{`{
  "success": false,
  "reason": "No participants"
}`}</pre>
            </div>
            <div className="p-3 rounded-lg bg-yellow-50 border border-yellow-200">
              <p className="text-xs text-yellow-700"><strong>Fallback:</strong> If Gravity RPC is unreachable, PostgreSQL <code>random()</code> is used and recorded as <code>method: 'server-random'</code>.</p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>

    {/* Public Verification */}
    <Card className="rounded-xl">
      <CardContent className="p-6 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-primary" />
          <h3 className="text-xl font-semibold">Public Verification</h3>
        </div>
        <p className="text-sm text-muted-foreground">Anyone can independently verify any raffle draw:</p>
        <ol className="text-sm text-muted-foreground space-y-2 list-decimal list-inside">
          <li>Find the raffle in <code className="bg-muted px-1 rounded text-xs">raffle_winners</code> — note <code className="bg-muted px-1 rounded text-xs">random_seed</code> and <code className="bg-muted px-1 rounded text-xs">random_block_number</code></li>
          <li>Verify the block hash on <code className="bg-muted px-1 rounded text-xs">explorer.gravity.xyz/block/{'{'}random_block_number{'}'}</code></li>
          <li>Compute: <code className="bg-muted px-1 rounded text-xs">SHA256(random_seed + "|​" + raffle_id)</code></li>
          <li>Convert first 6 bytes to big-endian integer</li>
          <li>Modulo by <code className="bg-muted px-1 rounded text-xs">total_entries</code></li>
          <li>Sort <code className="bg-muted px-1 rounded text-xs">raffle_entries</code> by <code className="bg-muted px-1 rounded text-xs">user_wallet ASC</code> and walk cumulative ticket counts</li>
          <li>The wallet that crosses the winning index is the winner</li>
        </ol>
      </CardContent>
    </Card>

    {/* LP Economics & Claim Window */}
    <div className="grid sm:grid-cols-2 gap-4">
      <Card className="rounded-xl">
        <CardContent className="p-6 space-y-3">
          <div className="flex items-center gap-2">
            <TrendingDown className="w-5 h-5 text-primary" />
            <h3 className="text-lg font-semibold">LP Economics</h3>
          </div>
          <ul className="text-sm text-muted-foreground space-y-1.5 list-disc list-inside">
            <li>LP consumed permanently on ticket purchase</li>
            <li>Default cost: <strong>50 LP</strong> per ticket</li>
            <li>LP spent tracked per raffle</li>
            <li>G token prizes funded and sent manually by admin</li>
            <li>LP burn creates <strong>deflationary pressure</strong> on Lumio Points supply</li>
          </ul>
        </CardContent>
      </Card>
      <Card className="rounded-xl">
        <CardContent className="p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Clock3 className="w-5 h-5 text-primary" />
            <h3 className="text-lg font-semibold">Claim Window</h3>
          </div>
          <ul className="text-sm text-muted-foreground space-y-1.5 list-disc list-inside">
            <li><code className="bg-muted px-1 rounded text-xs">claim_deadline</code> = NOW + 7 hours</li>
            <li><code className="bg-muted px-1 rounded text-xs">claim_status</code> starts as <code className="bg-muted px-1 rounded text-xs">pending</code></li>
            <li>Admin sends prize within the window</li>
            <li>Status updated to <code className="bg-muted px-1 rounded text-xs">claimed</code> once sent</li>
            <li>No automatic reroll if unclaimed — handled manually</li>
          </ul>
        </CardContent>
      </Card>
    </div>

    {/* Security */}
    <Card className="rounded-xl">
      <CardContent className="p-6 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-primary" />
          <h3 className="text-xl font-semibold">Security Notes</h3>
        </div>
        <ul className="text-sm text-muted-foreground space-y-1.5 list-disc list-inside">
          <li><code className="bg-muted px-1 rounded text-xs">pick_raffle_winner</code> runs as <code className="bg-muted px-1 rounded text-xs">SECURITY DEFINER</code> — RLS cannot block it</li>
          <li>Only <code className="bg-muted px-1 rounded text-xs">authenticated</code> users may call the function (admin check enforced at application layer)</li>
          <li><code className="bg-muted px-1 rounded text-xs">winner_wallet IS NOT NULL</code> guard prevents double-draws on the same raffle</li>
          <li>Block hash is fetched client-side and passed to the function — admin cannot retry with different blocks as raffle status gates re-entry</li>
          <li>All verification data stored immutably in <code className="bg-muted px-1 rounded text-xs">raffle_winners</code></li>
        </ul>
      </CardContent>
    </Card>

    <p className="text-xs text-muted-foreground/50 text-center pt-4">
      The LP Raffle System combines GameFi engagement with cryptographic transparency —
      every draw is fair, auditable, and manipulation-resistant.
    </p>
  </div>
);

const About = () => {
  const { section } = useParams<{ section?: string }>();
  const navigate = useNavigate();
  const [sections, setSections] = useState<any[]>([]);
  const [activeSection, setActiveSection] = useState("");
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState({ image_url: "", alt_text: "" });

  useEffect(() => {
    fetchContent();

    // Subscribe to real-time updates
    const channel = supabase
      .channel("about-us-changes")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "about_us_content",
        },
        () => {
          fetchContent();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // Update active section when URL parameter changes
  useEffect(() => {
    if (section === DEVELOPER_SECTION_ID) {
      setActiveSection(DEVELOPER_SECTION_ID);
      return;
    }
    if (section === RAFFLE_SECTION_ID) {
      setActiveSection(RAFFLE_SECTION_ID);
      return;
    }
    if (section && sections.length > 0) {
      const matchingSection = sections.find(s => s.section_id === section);
      if (matchingSection) {
        setActiveSection(section);
      }
    }
  }, [section, sections]);

  const fetchContent = async () => {
    try {
      const { data, error } = await supabase
        .from("about_us_content")
        .select("*")
        .eq("is_active", true)
        .order("section_order");

      if (error) throw error;

      const bannerSection = data?.find((s) => s.section_id === "banner");
      const contentSections = data?.filter((s) => s.section_id !== "banner") || [];

      if (bannerSection && typeof bannerSection.content === "object") {
        const contentObj = bannerSection.content as any;
        // Handle block-based banner
        const contentBlocks = contentObj?.blocks;
        if (contentBlocks && Array.isArray(contentBlocks)) {
          const imageBlock = contentBlocks.find((b: any) => b.type === "image");
          if (imageBlock) {
            setBanner({ image_url: imageBlock.content.url, alt_text: imageBlock.content.alt });
          }
        } else {
          setBanner(contentObj as { image_url: string; alt_text: string });
        }
      }

      setSections(contentSections);

      // Set active section based on URL parameter or default to first section
      if (section) {
        const matchingSection = contentSections.find(s => s.section_id === section);
        if (matchingSection) {
          setActiveSection(section);
        } else if (contentSections.length > 0) {
          // If section in URL doesn't exist, redirect to first section
          navigate(`/about/${contentSections[0].section_id}`, { replace: true });
        }
      } else if (contentSections.length > 0) {
        // If no section in URL, redirect to first section
        navigate(`/about/${contentSections[0].section_id}`, { replace: true });
      }
    } catch (error) {
      console.error("Error fetching content:", error);
    } finally {
      setLoading(false);
    }
  };

  const getContainerStyles = (type: string) => {
    switch (type) {
      case "info":
        return {
          bg: "bg-blue-50",
          border: "border-blue-300",
          icon: <Info className="w-5 h-5 text-blue-600" />,
          textColor: "text-blue-900",
        };
      case "warning":
        return {
          bg: "bg-yellow-50",
          border: "border-yellow-300",
          icon: <AlertTriangle className="w-5 h-5 text-yellow-600" />,
          textColor: "text-yellow-900",
        };
      case "success":
        return {
          bg: "bg-green-50",
          border: "border-green-300",
          icon: <CheckCircle className="w-5 h-5 text-green-600" />,
          textColor: "text-green-900",
        };
      case "error":
        return {
          bg: "bg-red-50",
          border: "border-red-300",
          icon: <AlertCircle className="w-5 h-5 text-red-600" />,
          textColor: "text-red-900",
        };
      default:
        return {
          bg: "bg-gray-50",
          border: "border-gray-300",
          icon: <Info className="w-5 h-5 text-gray-600" />,
          textColor: "text-gray-900",
        };
    }
  };

  const renderBlock = (block: any, index: number) => {
    switch (block.type) {
      case "text":
        const textAlign =
          block.content.text_align === "center"
            ? "text-center"
            : block.content.text_align === "right"
              ? "text-right"
              : "text-left";
        return (
          <div key={block.id || index} className={`space-y-4 ${textAlign}`}>
            {block.content.title && (
              <h3 className={`${block.content.title_size || "text-2xl"} font-bold text-gray-900`}>{block.content.title}</h3>
            )}
            {block.content.text && (
              <div
                className="bg-white ql-editor [&_*]:text-gray-900 [&_p]:text-gray-900 [&_h1]:text-gray-900 [&_h2]:text-gray-900 [&_h3]:text-gray-900 [&_h4]:text-gray-900 [&_strong]:text-gray-900 [&_em]:text-gray-900 [&_a]:text-blue-600 [&_a]:underline [&_li]:text-gray-900 [&_blockquote]:text-gray-900 [&_code]:bg-gray-900 [&_code]:text-gray-100 [&_code]:px-2 [&_code]:py-0.5 [&_code]:rounded [&_code]:text-sm [&_pre]:bg-gray-900 [&_pre]:text-gray-100 [&_pre]:p-4 [&_pre]:rounded [&_pre]:overflow-x-auto [&_pre_code]:bg-transparent [&_pre_code]:p-0"
                dangerouslySetInnerHTML={{ __html: block.content.text }}
              />
            )}
          </div>
        );

      case "image":
        return (
          <div key={block.id || index} className="my-6">
            <img
              src={block.content.url}
              alt={block.content.alt || ""}
              className="w-full rounded-lg max-h-[500px] object-cover shadow-sm"
            />
            {block.content.caption && (
              <p className="text-sm text-gray-600 text-center mt-2 italic">{block.content.caption}</p>
            )}
          </div>
        );

      case "container":
        const styles = getContainerStyles(block.content.type);
        return (
          <div key={block.id || index} className={`${styles.bg} ${styles.border} border-l-4 rounded p-4 flex gap-3 items-start my-6`}>
            <div className="flex-shrink-0 mt-0.5">
              {styles.icon}
            </div>
            <div className={`text-sm flex-1 ${styles.textColor}`}>
              {block.content.content}
            </div>
          </div>
        );

      case "code":
        return (
          <div key={block.id || index} className="my-6">
            <div className="rounded overflow-hidden">
              <pre className="bg-gray-900 text-gray-100 p-4 overflow-x-auto">
                <code className="text-sm font-mono">{block.content.code}</code>
              </pre>
            </div>
          </div>
        );

      case "quote":
        return (
          <div key={block.id || index} className="border-l-4 border-gray-300 bg-gray-50 pl-6 py-4 my-6 italic">
            <p className="text-base text-gray-900">{block.content.text}</p>
            {block.content.author && (
              <p className="text-sm text-gray-700 mt-2 not-italic">— {block.content.author}</p>
            )}
          </div>
        );

      case "divider":
        return <hr key={block.id || index} className="my-12 border-t-2 border-border/50" />;

      case "emoji":
        return (
          <div key={block.id || index} className="text-7xl text-center my-10 animate-in fade-in duration-300">
            {block.content.emoji || "😀"}
          </div>
        );

      default:
        return null;
    }
  };

  const renderSection = (section: any) => {
    const content = section.content || {};

    // NEW: Check if content has blocks (new format)
    if (content.blocks && Array.isArray(content.blocks)) {
      return (
        <section className="space-y-6">
          {content.blocks
            .sort((a: any, b: any) => a.order - b.order)
            .map((block: any, index: number) => renderBlock(block, index))}
        </section>
      );
    }

    // OLD FORMAT: Keep existing rendering logic for backward compatibility
    const Icon = content.icon ? iconMap[content.icon] : null;
    const titleSize = `text-${content.title_size || "3xl"}`;
    const contentSize = `text-${content.content_size || "base"}`;
    const textAlign =
      content.text_align === "center" ? "text-center" : content.text_align === "right" ? "text-right" : "text-left";

    // FAQ Section
    if (content.faqs) {
      return (
        <section className="space-y-8">
          <h2 className={`${titleSize} font-bold ${textAlign}`}>{content.title}</h2>
          <Accordion type="single" collapsible className="w-full max-w-2xl mx-auto">
            {content.faqs.map((faq: any, i: number) => (
              <AccordionItem key={i} value={`item-${i}`}>
                <AccordionTrigger>{faq.question}</AccordionTrigger>
                <AccordionContent>{faq.answer}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>
      );
    }

    // Cards Section
    if (content.cards) {
      return (
        <section className="space-y-10">
          <h2 className={`${titleSize} font-bold ${textAlign}`}>{content.title}</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {content.cards.map((item: any, i: number) => {
              const CardIcon = iconMap[item.icon];
              return (
                <Card key={i} className="rounded-xl hover:shadow-md transition-shadow">
                  <CardContent className="p-6">
                    <div className="p-3 bg-primary/10 rounded-lg w-fit mb-4">
                      {CardIcon && <CardIcon className="w-6 h-6 text-primary" />}
                    </div>
                    <h3 className="text-xl font-semibold mb-2">{item.title}</h3>
                    <p className="text-muted-foreground text-sm">{item.description}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      );
    }

    // Subsections
    if (content.subsections) {
      return (
        <section className="space-y-6">
          {Icon && (
            <div className="flex items-center gap-3 mb-4">
              <Icon className="w-8 h-8 text-primary" />
              <h2 className={`${titleSize} font-bold`}>{content.title}</h2>
            </div>
          )}
          {!Icon && <h2 className={`${titleSize} font-bold ${textAlign}`}>{content.title}</h2>}

          {content.content && (
            <div
              className={`${contentSize} text-${content.content_color || "foreground"} max-w-2xl ${textAlign === "text-center" ? "mx-auto" : ""} [&_ul]:list-disc [&_ul]:ml-6 [&_ol]:list-decimal [&_ol]:ml-6 [&_li]:mb-1`}
              dangerouslySetInnerHTML={{ __html: content.content }}
            />
          )}

          <div className="grid gap-8">
            {content.subsections.map((sub: any, i: number) => (
              <div key={i}>
                <h3 className={`text-${sub.title_size || "xl"} font-semibold mb-3`}>{sub.title}</h3>
                <ul className="list-disc list-inside text-muted-foreground space-y-1">
                  {sub.items?.map((item: string, j: number) => (
                    <li key={j}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      );
    }

    // Card with Items
    if (content.card) {
      return (
        <section className="space-y-8">
          {Icon && (
            <div className="flex items-center gap-3">
              <Icon className="w-8 h-8 text-primary" />
              <h2 className={`${titleSize} font-bold`}>{content.title}</h2>
            </div>
          )}
          {!Icon && <h2 className={`${titleSize} font-bold ${textAlign}`}>{content.title}</h2>}

          {content.content && (
            <div
              className={`${contentSize} text-${content.content_color || "foreground"} max-w-2xl ${textAlign === "text-center" ? "mx-auto" : ""} [&_ul]:list-disc [&_ul]:ml-6 [&_ol]:list-decimal [&_ol]:ml-6 [&_li]:mb-1`}
              dangerouslySetInnerHTML={{ __html: content.content }}
            />
          )}

          <Card className="rounded-xl border-primary/20">
            <CardContent className="p-6 space-y-3">
              <h3 className={`font-semibold text-${content.card.title_size || "xl"}`}>{content.card.title}</h3>
              <ul className="list-disc list-inside text-muted-foreground space-y-1">
                {content.card.items?.map((item: string, i: number) => (
                  <li key={i} dangerouslySetInnerHTML={{ __html: item }} />
                ))}
              </ul>
            </CardContent>
          </Card>
        </section>
      );
    }

    // Items List
    if (content.items) {
      return (
        <section className="space-y-8">
          {Icon && (
            <div className="flex items-center gap-3">
              <Icon className="w-8 h-8 text-primary" />
              <h2 className={`${titleSize} font-bold`}>{content.title}</h2>
            </div>
          )}
          {!Icon && <h2 className={`${titleSize} font-bold ${textAlign}`}>{content.title}</h2>}

          {content.content && (
            <div
              className={`${contentSize} text-${content.content_color || "foreground"} max-w-2xl ${textAlign === "text-center" ? "mx-auto" : ""} [&_ul]:list-disc [&_ul]:ml-6 [&_ol]:list-decimal [&_ol]:ml-6 [&_li]:mb-1`}
              dangerouslySetInnerHTML={{ __html: content.content }}
            />
          )}

          <ul className="list-disc list-inside text-muted-foreground space-y-1">
            {content.items.map((item: string, i: number) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </section>
      );
    }

    // Simple Content Section
    return (
      <section className={`space-y-6 ${textAlign}`}>
        {Icon && (
          <div className="flex items-center gap-3 mb-4">
            <Icon className="w-8 h-8 text-primary" />
            <h2 className={`${titleSize} font-bold`}>{content.title}</h2>
          </div>
        )}
        {!Icon && content.title && <h2 className={`${titleSize} font-bold`}>{content.title}</h2>}

        {content.content && (
          <div
            className={`${contentSize} text-${content.content_color || "foreground"} max-w-2xl ${textAlign === "text-center" ? "mx-auto" : ""} [&_ul]:list-disc [&_ul]:ml-6 [&_ol]:list-decimal [&_ol]:ml-6 [&_li]:mb-1`}
            dangerouslySetInnerHTML={{ __html: content.content }}
          />
        )}
      </section>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />

      {/* Dynamic Banner */}
      {banner.image_url && (
        <div className="relative w-full h-72 md:h-96 overflow-hidden">
          <img src={banner.image_url} alt={banner.alt_text || "Lumio banner"} className="w-full h-full object-cover" />
        </div>
      )}

      <main className="flex flex-1 container mx-auto px-4 sm:px-6 py-12 gap-10 flex-col md:flex-row">
        {/* Sidebar for desktop */}
        <aside className="hidden md:block w-64 pr-6 sticky top-24 self-start">
          <div className="bg-white rounded-lg p-4 shadow-md">
            <nav className="space-y-1">
              {sections.map((section) => (
                <button
                  key={section.section_id}
                  onClick={() => navigate(`/about/${section.section_id}`)}
                  className={`block w-full text-left px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                    activeSection === section.section_id
                      ? "bg-primary text-white"
                      : "text-gray-700 hover:bg-gray-100"
                  }`}
                >
                  {section.section_label}
                </button>
              ))}
              <button
                onClick={() => { setActiveSection(DEVELOPER_SECTION_ID); navigate(`/about/${DEVELOPER_SECTION_ID}`); }}
                className={`block w-full text-left px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                  activeSection === DEVELOPER_SECTION_ID
                    ? "bg-primary text-white"
                    : "text-gray-700 hover:bg-gray-100"
                }`}
              >
                {DEVELOPER_SECTION_LABEL}
              </button>
              <button
                onClick={() => { setActiveSection(RAFFLE_SECTION_ID); navigate(`/about/${RAFFLE_SECTION_ID}`); }}
                className={`block w-full text-left px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                  activeSection === RAFFLE_SECTION_ID
                    ? "bg-primary text-white"
                    : "text-gray-700 hover:bg-gray-100"
                }`}
              >
                {RAFFLE_SECTION_LABEL}
              </button>
            </nav>
          </div>
        </aside>

        {/* Mobile horizontal menu */}
        <div className="md:hidden overflow-x-auto no-scrollbar mb-6">
          <div className="flex space-x-3 pb-2 border-b border-border">
            {sections.map((section) => (
              <button
                key={section.section_id}
                onClick={() => navigate(`/about/${section.section_id}`)}
                className={`whitespace-nowrap px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                  activeSection === section.section_id
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted hover:bg-primary/10 text-muted-foreground"
                }`}
              >
                {section.section_label}
              </button>
            ))}
            <button
              onClick={() => { setActiveSection(DEVELOPER_SECTION_ID); navigate(`/about/${DEVELOPER_SECTION_ID}`); }}
              className={`whitespace-nowrap px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                activeSection === DEVELOPER_SECTION_ID
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted hover:bg-primary/10 text-muted-foreground"
              }`}
            >
              {DEVELOPER_SECTION_LABEL}
            </button>
            <button
              onClick={() => { setActiveSection(RAFFLE_SECTION_ID); navigate(`/about/${RAFFLE_SECTION_ID}`); }}
              className={`whitespace-nowrap px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                activeSection === RAFFLE_SECTION_ID
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted hover:bg-primary/10 text-muted-foreground"
              }`}
            >
              {RAFFLE_SECTION_LABEL}
            </button>
          </div>
        </div>

        {/* Dynamic Content Area */}
        <div className="flex-1 animate-fadeIn max-w-5xl">
          {activeSection === DEVELOPER_SECTION_ID && (
            <div className="bg-white rounded-lg p-8 shadow-md">
              {renderDeveloperSection()}
            </div>
          )}
          {activeSection === RAFFLE_SECTION_ID && (
            <div className="bg-white rounded-lg p-8 shadow-md">
              {renderRaffleSection()}
            </div>
          )}
          {sections.map(
            (section) =>
              activeSection === section.section_id && (
                <div key={section.section_id} className="bg-white rounded-lg p-8 shadow-md">
                  {renderSection(section)}
                </div>
              ),
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default About;
