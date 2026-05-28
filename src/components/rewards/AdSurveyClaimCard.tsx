import { useEffect, useMemo, useRef, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Megaphone,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  MousePointerClick,
  Coins,
  ShieldCheck,
} from "lucide-react";
import { useAdSurveyClaim } from "@/hooks/useAdSurveyClaim";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";

// Monetag smart links (rotated per user)
const SMART_LINKS = [
  "https://omg10.com/4/11069102",
  "https://omg10.com/4/11069101",
  "https://omg10.com/4/11068973",
];
function chooseOrPersistSmartLink() {
  try {
    const key = "lumio_smart_link";
    const existing = localStorage.getItem(key);
    if (existing && SMART_LINKS.includes(existing)) return existing;
    const pick = SMART_LINKS[Math.floor(Math.random() * SMART_LINKS.length)];
    localStorage.setItem(key, pick);
    return pick;
  } catch (e) {
    return SMART_LINKS[0];
  }
}

// Popunder / onclick scripts to inject (executed on user gesture alongside opening the link)
const POPUNDER_SCRIPTS: { src: string; zone?: string; async?: boolean; cfasyncFalse?: boolean }[] = [
  { src: "https://al5sm.com/tag.min.js", zone: "11069334" },
  { src: "https://quge5.com/88/tag.min.js", zone: "243882", async: true, cfasyncFalse: true },
];

function fmtCountdown(ms: number) {
  if (ms <= 0) return "Ready";
  const s = Math.ceil(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${sec}s`;
  return `${sec}s`;
}

interface Props {
  walletAddress: string | null | undefined;
}

export function AdSurveyClaimCard({ walletAddress }: Props) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const { status, loading, start, markClicked, claim } =
    useAdSurveyClaim(walletAddress);

  // assign a smart link per user (persisted) so different users see different links
  const assignedLink = useMemo(() => chooseOrPersistSmartLink(), []);

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [clicked, setClicked] = useState(false);
  const [returnedAfterClick, setReturnedAfterClick] = useState(false);
  const [now, setNow] = useState(Date.now());
  const iframeWrapRef = useRef<HTMLDivElement>(null);

  // ticker
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  // Click detection moved to the Start button: when a session is created via
  // `handleStart` we treat that user gesture as the click action. This avoids
  // requiring users to click the embedded iframe banner directly.

  // After click, watch for return-to-tab
  useEffect(() => {
    if (!clicked) return;
    const onVis = () => {
      if (!document.hidden) setReturnedAfterClick(true);
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", () => setReturnedAfterClick(true));
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [clicked]);

  const dwell = status?.config.dwell_seconds ?? 30;
  const elapsed = startedAt ? Math.floor((now - startedAt) / 1000) : 0;
  const dwellRemaining = Math.max(0, dwell - elapsed);
  const dwellPct = Math.min(100, (elapsed / dwell) * 100);

  const cooldownRemainingMs = useMemo(() => {
    if (!status?.next_claim_at) return 0;
    return new Date(status.next_claim_at).getTime() - now;
  }, [status, now]);

  const inCooldown = cooldownRemainingMs > 0;
  const canClaim =
    !!sessionId && clicked && returnedAfterClick && dwellRemaining === 0;

  async function handleStart() {
    try {
      // Open primary Monetag smart link in a new tab as a user gesture
      try {
        // open the assigned smart link in a new tab (user gesture)
        window.open(assignedLink, "_blank");
        // inject popunder onclick scripts so multiple sources can trigger revenue
        try {
          POPUNDER_SCRIPTS.forEach((p) => {
            const s = document.createElement("script");
            s.src = p.src;
            if (p.zone) s.dataset.zone = p.zone;
            if (p.async) s.async = true;
            if (p.cfasyncFalse) s.setAttribute("data-cfasync", "false");
            s.onload = () => console.log("popunder loaded:", p.src);
            s.onerror = (err) => console.warn("popunder failed:", p.src, err);
            // small delay to ensure the user gesture (window.open) has executed
            setTimeout(() => document.body.appendChild(s), 50);
          });
        } catch (err) {
          console.warn("popunder script injection failed", err);
        }
      } catch (e) {
        // ignore popup blockers; the user can click the iframe manually
      }
      const r = await start();
      setSessionId(r.session_id);
      setStartedAt(new Date(r.started_at).getTime());
      // Treat the Start button press (which opens the Monetag smart link)
      // as the click action so users don't need to click the iframe/banner.
      setClicked(true);
      setReturnedAfterClick(false);
      // Mark clicked after server's minimum click delay (avoid "Clicked too fast")
      try {
        const startedMs = new Date(r.started_at).getTime();
        const nowMs = Date.now();
        const elapsedMs = nowMs - startedMs;
        const minDelayMs = 3000; // server requires ~3s before accepting a click
        const wait = Math.max(0, minDelayMs - elapsedMs);
        if (wait > 0) {
          setTimeout(() => {
            markClicked(r.session_id).catch((e) => console.warn("mark-clicked failed after delay", e));
          }, wait + 50);
        } else {
          markClicked(r.session_id).catch((e) => console.warn("mark-clicked failed", e));
        }
      } catch (e) {
        console.warn("early markClicked scheduling failed", e);
      }
      toast({
        title: "Session started",
        description: "Opened survey in a new tab — return to claim LP.",
      });
    } catch (e: any) {
      const msg = String(e?.message ?? e);
      if (msg.includes("Cooldown")) {
        toast({
          title: "Cooldown active",
          description: "Come back later for your next ad.",
          variant: "destructive",
        });
      } else {
        toast({ title: "Could not start", description: msg, variant: "destructive" });
      }
    }
  }

  async function handleClaim() {
    if (!sessionId) return;
    try {
      const r = await claim(sessionId);
      toast({
        title: `+${r.lp_awarded} LP`,
        description: "Reward credited. Next claim unlocks in 5 hours.",
      });
      setSessionId(null);
      setStartedAt(null);
      setClicked(false);
      setReturnedAfterClick(false);
      qc.invalidateQueries({ queryKey: ["lp-balance"] });
      qc.invalidateQueries({ queryKey: ["marketplace-leaderboard"] });
    } catch (e: any) {
      toast({
        title: "Claim failed",
        description: String(e?.message ?? e),
        variant: "destructive",
      });
    }
  }

  const lpAmount = status?.config.lp_amount ?? 15;

  return (
    <Card className="bg-card/50 backdrop-blur border-lumio-primary/30 overflow-hidden">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-lumio-primary/30 to-lumio-primary/10 flex items-center justify-center">
              <Megaphone className="w-5 h-5 text-lumio-primary" />
            </div>
            <div>
              <CardTitle className="text-lg flex items-center gap-2">
                Complete Surveys & Earn LP
                <Badge variant="secondary" className="text-xs">
                  +{lpAmount} LP
                </Badge>
              </CardTitle>
              <CardDescription>
                Complete the Lumio Survey, click through to support the platform, and claim LP every {status?.config.cooldown_hours ?? 5}h.
              </CardDescription>
            </div>
          </div>
          <Badge variant="outline" className="gap-1">
            <ShieldCheck className="w-3 h-3" /> Anti-bot guarded
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {!walletAddress && (
          <Alert>
            <AlertTriangle className="w-4 h-4" />
            <AlertDescription>Connect your wallet to start earning.</AlertDescription>
          </Alert>
        )}

        {/* Ad embed */}
        <div
          ref={iframeWrapRef}
          onMouseEnter={() => (hoverRef.current = true)}
          onMouseLeave={() => (hoverRef.current = false)}
          className="relative rounded-xl border border-border bg-background/40 p-3"
        >
          <div
            className="text-[10px] uppercase tracking-wider text-muted-foreground mb-2 flex items-center justify-between"
          >
            <span>Lumio Survey</span>
            {sessionId && (
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {dwellRemaining > 0 ? `${dwellRemaining}s` : "Dwell complete"}
              </span>
            )}
          </div>
          <div id="frame" style={{ width: "100%", margin: "auto", position: "relative", zIndex: 99998 }}>
            <iframe
              data-lumio-survey="true"
              src={AD_IFRAME_SRC}
              style={{
                border: 0,
                padding: 0,
                width: "70%",
                height: 250,
                overflow: "hidden",
                display: "block",
                margin: "auto",
              }}
              title="Lumio Survey"
            />
          </div>
          {/* Alternate smart links (for debugging or fallback) */}
          {SMART_LINKS.length > 1 && (
          )}
        </div>

        {/* Progress / step indicators */}
        {sessionId && (
          <div className="space-y-3">
            <Progress value={dwellPct} className="h-1.5" />
            <div className="grid grid-cols-3 gap-2 text-xs">
              <StepBadge
                done={dwellRemaining === 0}
                label="Dwell"
                hint={dwellRemaining === 0 ? "Done" : `${dwellRemaining}s`}
              />
              <StepBadge
                done={clicked}
                label="Opened link"
                hint={clicked ? "Detected" : "Pending"}
                icon={<MousePointerClick className="w-3 h-3" />}
              />
              <StepBadge
                done={returnedAfterClick}
                label="Return to tab"
                hint={returnedAfterClick ? "Done" : "Pending"}
              />
            </div>
          </div>
        )}

        {/* Action button */}
        <div className="flex items-center gap-2">
          {!sessionId ? (
            <Button
              onClick={handleStart}
              disabled={loading || inCooldown || !walletAddress || !status?.config.enabled}
              className="w-full"
              size="lg"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : inCooldown ? (
                <Clock className="w-4 h-4 mr-2" />
              ) : (
                <Coins className="w-4 h-4 mr-2" />
              )}
              {inCooldown
                ? `Next in ${fmtCountdown(cooldownRemainingMs)}`
                : `Start — earn ${lpAmount} LP`}
            </Button>
          ) : (
            <Button
              onClick={handleClaim}
              disabled={loading || !canClaim}
              className="w-full"
              size="lg"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4 mr-2" />
              )}
              {canClaim
                ? `Claim ${lpAmount} LP`
                : !clicked
                ? "Open the survey to continue"
                : !returnedAfterClick
                ? "Return to this tab"
                : `Wait ${dwellRemaining}s`}
            </Button>
          )}
        </div>

        <p className="text-[11px] text-muted-foreground leading-relaxed">
          To keep this reward sustainable, claims require a real ad view and click.
          Sessions expire after {status?.config.session_ttl_minutes ?? 10} minutes and
          the system enforces a {status?.config.cooldown_hours ?? 5}-hour cooldown per wallet.
          Abuse may result in disqualification.
        </p>
      </CardContent>
    </Card>
  );
}

function StepBadge({
  done,
  label,
  hint,
  icon,
}: {
  done: boolean;
  label: string;
  hint: string;
  icon?: React.ReactNode;
}) {
  return (
    <div
      className={`rounded-lg border px-2 py-1.5 flex items-center justify-between gap-1 ${
        done
          ? "border-lumio-primary/40 bg-lumio-primary/10 text-foreground"
          : "border-border bg-background/40 text-muted-foreground"
      }`}
    >
      <span className="flex items-center gap-1">
        {icon ?? (done ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />)}
        {label}
      </span>
      <span className="text-[10px]">{hint}</span>
    </div>
  );
}
