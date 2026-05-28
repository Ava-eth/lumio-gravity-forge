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

// Primary Monetag smart links (first is primary, others are fallbacks)
const SMART_LINKS = [
  "https://omg10.com/4/11069102",
  "https://omg10.com/4/11069101",
  "https://omg10.com/4/11068973",
];
const AD_IFRAME_SRC = SMART_LINKS[0];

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

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [clicked, setClicked] = useState(false);
  const [returnedAfterClick, setReturnedAfterClick] = useState(false);
  const [now, setNow] = useState(Date.now());
  const iframeWrapRef = useRef<HTMLDivElement>(null);
  const hoverRef = useRef(false);

  // ticker
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  // Click detection: when the iframe is hovered AND the window loses focus,
  // the user almost certainly clicked the ad (cross-origin iframe stole focus).
  useEffect(() => {
    if (!sessionId || clicked) return;
    const onBlur = () => {
      if (hoverRef.current) {
        setClicked(true);
        markClicked(sessionId);
      }
    };
    const onVis = () => {
      if (document.hidden && hoverRef.current) {
        setClicked(true);
        markClicked(sessionId);
      } else if (!document.hidden && clicked) {
        setReturnedAfterClick(true);
      }
    };
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [sessionId, clicked, markClicked]);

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
        window.open(SMART_LINKS[0], "_blank");
      } catch (e) {
        // ignore popup blockers; the user can click the iframe manually
      }
      const r = await start();
      setSessionId(r.session_id);
      setStartedAt(new Date(r.started_at).getTime());
      setClicked(false);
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
            <div className="mt-2 text-[11px] text-muted-foreground">
              Alternate links: {SMART_LINKS.slice(1).map((l, i) => (
                <a key={i} href={l} target="_blank" rel="noreferrer" className="ml-2 underline">
                  {l}
                </a>
              ))}
            </div>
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
                label="Click ad"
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
                ? "Click the ad to continue"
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
