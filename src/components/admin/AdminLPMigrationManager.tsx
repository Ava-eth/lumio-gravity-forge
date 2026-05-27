import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useLPMigrationConfig, useUpdateLPMigrationConfig } from "@/hooks/useLPMigration";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Loader2, Save, ArrowRightLeft, Shield } from "lucide-react";
import { toast } from "sonner";
import { LPMigrationContractDiagnostics } from "./LPMigrationContractDiagnostics";

export function AdminLPMigrationManager() {
  const { data: config, isLoading } = useLPMigrationConfig();
  const updateConfig = useUpdateLPMigrationConfig();

  const [form, setForm] = useState<Record<string, any>>({});
  const [dirty, setDirty] = useState(false);

  // Fetch launchpad projects for the presale selector
  const { data: projects = [] } = useQuery({
    queryKey: ["admin-launchpad-projects-for-migration"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("launchpad_projects")
        .select("id, token_name, token_symbol, status")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  // Initialize form from config
  const getVal = (key: string) => {
    if (key in form) return form[key];
    return config?.[key as keyof typeof config] ?? "";
  };

  const setVal = (key: string, value: any) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };

  const handleSave = () => {
    if (!dirty || Object.keys(form).length === 0) return;
    updateConfig.mutate(form as any, {
      onSuccess: () => {
        setForm({});
        setDirty(false);
      },
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
    );
  }

  const truncate = (a?: string | null) =>
    a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "—";

  return (
    <div className="space-y-6">
      {/* Current saved configuration snapshot */}
      <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Shield className="w-4 h-4" />
            Current Saved Configuration
            <Badge variant={config?.is_enabled ? "default" : "secondary"} className="ml-2">
              {config?.is_enabled ? "ACTIVE" : "DISABLED"}
            </Badge>
          </CardTitle>
          <CardDescription>
            This is what is currently live in the database. Edit below and save to update.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          <Stat label="Token" value={`${config?.token_symbol || "—"} (${config?.token_decimals ?? 18}d)`} />
          <Stat label="Exchange Rate" value={`1 LP = ${config?.exchange_rate ?? 0}`} />
          <Stat label="Migration Fee" value={`${config?.migration_fee_lp ?? 0} LP`} />
          <Stat label="Max / Wallet" value={config?.max_claim_per_wallet ? String(config.max_claim_per_wallet) : "Unlimited"} />
          <Stat label="Gravity Contract" value={truncate(config?.gravity_contract_address)} mono />
          <Stat label="Monad Contract" value={truncate(config?.monad_contract_address)} mono />
          <Stat label="Token (Gravity)" value={truncate(config?.token_address_gravity)} mono />
          <Stat label="Token (Monad)" value={truncate(config?.token_address_monad)} mono />
          <Stat label="Oracle Signer" value={truncate(config?.oracle_signer_address)} mono />
          <Stat label="Presale Gate" value={config?.presale_project_id ? "Gated" : "Open to all"} />
          <Stat
            label="Holder Gate"
            value={
              config?.holder_gate_token_address && Number(config?.holder_gate_min_balance || 0) > 0
                ? `≥ ${config.holder_gate_min_balance} ${config.holder_gate_token_symbol || "tokens"}`
                : "Disabled"
            }
          />
        </CardContent>
      </Card>
      {/* Live on-chain diagnostics + emergency withdraw */}
      {config?.gravity_contract_address && (
        <LPMigrationContractDiagnostics
          contractAddress={config.gravity_contract_address}
          tokenAddress={config.token_address_gravity}
          tokenDecimals={config.token_decimals}
          tokenSymbol={config.token_symbol}
          expectedOracle={config.oracle_signer_address}
          expectedRate={Number(config.exchange_rate || 1)}
          chainId={1625}
        />
      )}


      {/* Status Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <ArrowRightLeft className="w-5 h-5" />
                LP-to-Token Migration
              </CardTitle>
              <CardDescription>
                Configure the LP migration system. Users exchange LP for tokens via signed claims.
              </CardDescription>
            </div>
            <Badge variant={getVal("is_enabled") ? "default" : "secondary"}>
              {getVal("is_enabled") ? "ACTIVE" : "DISABLED"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Enable Toggle */}
          <div className="flex items-center justify-between p-4 border rounded-lg">
            <div>
              <Label className="text-base font-medium">Enable Migration</Label>
              <p className="text-sm text-muted-foreground">
                When enabled, eligible users can swap LP for tokens
              </p>
            </div>
            <Switch
              checked={!!getVal("is_enabled")}
              onCheckedChange={(v) => setVal("is_enabled", v)}
            />
          </div>

          {/* Presale Gate */}
          <div className="space-y-2">
            <Label>Gate by Presale Project</Label>
            <Select
              value={getVal("presale_project_id") || "none"}
              onValueChange={(v) =>
                setVal("presale_project_id", v === "none" ? null : v)
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Select a presale project..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No gate (open to all)</SelectItem>
                {projects.map((p: any) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.token_name} ({p.token_symbol}) — {p.status}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Only users who contributed to this presale can claim
            </p>
          </div>

          {/* Token Holder Gate */}
          <div className="space-y-3 rounded-lg border border-primary/20 p-4 bg-primary/5">
            <div>
              <Label className="text-base font-medium">Token Holder Gate</Label>
              <p className="text-xs text-muted-foreground">
                Only wallets holding ≥ min balance of this ERC-20 across Gravity, Monad, or Base can migrate.
                Leave address empty to disable.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Gate Token Address</Label>
                <Input
                  value={getVal("holder_gate_token_address") || ""}
                  onChange={(e) => setVal("holder_gate_token_address", e.target.value || null)}
                  placeholder="0x..."
                  className="font-mono text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Token Symbol</Label>
                <Input
                  value={getVal("holder_gate_token_symbol") || ""}
                  onChange={(e) => setVal("holder_gate_token_symbol", e.target.value || null)}
                  placeholder="e.g. LUMI"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Token Decimals</Label>
                <Input
                  type="number"
                  value={getVal("holder_gate_token_decimals") ?? 18}
                  onChange={(e) => setVal("holder_gate_token_decimals", Number(e.target.value))}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Minimum Balance (human units)</Label>
                <Input
                  type="number"
                  step="0.0001"
                  value={getVal("holder_gate_min_balance") ?? 0}
                  onChange={(e) => setVal("holder_gate_min_balance", Number(e.target.value))}
                  placeholder="0 = disabled"
                />
              </div>
            </div>
          </div>

          {/* Token Config */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Token Symbol</Label>
              <Input
                value={getVal("token_symbol")}
                onChange={(e) => setVal("token_symbol", e.target.value)}
                placeholder="e.g. LUMIO"
              />
            </div>
            <div className="space-y-2">
              <Label>Token Decimals</Label>
              <Input
                type="number"
                value={getVal("token_decimals")}
                onChange={(e) => setVal("token_decimals", Number(e.target.value))}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Exchange Rate (tokens per LP)</Label>
              <Input
                type="number"
                step="0.001"
                value={getVal("exchange_rate")}
                onChange={(e) => setVal("exchange_rate", Number(e.target.value))}
              />
              <p className="text-xs text-muted-foreground">
                e.g. 1 = 1 LP = 1 token, 0.5 = 2 LP = 1 token
              </p>
            </div>
            <div className="space-y-2">
              <Label>Max Claim Per Wallet (0 = unlimited)</Label>
              <Input
                type="number"
                value={getVal("max_claim_per_wallet")}
                onChange={(e) =>
                  setVal("max_claim_per_wallet", Number(e.target.value))
                }
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Migration Fee (LP)</Label>
            <Input
              type="number"
              min={0}
              value={getVal("migration_fee_lp")}
              onChange={(e) => setVal("migration_fee_lp", Number(e.target.value))}
              placeholder="2000"
            />
            <p className="text-xs text-muted-foreground">
              Flat fee deducted from every claim. e.g. fee=2000, user migrates 2500 LP → only 500 LP converts to tokens.
            </p>
          </div>

          {/* Contract Addresses */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <Shield className="w-4 h-4" /> Contract Addresses
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Gravity Contract</Label>
                <Input
                  value={getVal("gravity_contract_address")}
                  onChange={(e) =>
                    setVal("gravity_contract_address", e.target.value)
                  }
                  placeholder="0x..."
                  className="font-mono text-xs"
                />
              </div>
              <div className="space-y-2">
                <Label>Monad Contract</Label>
                <Input
                  value={getVal("monad_contract_address")}
                  onChange={(e) =>
                    setVal("monad_contract_address", e.target.value)
                  }
                  placeholder="0x..."
                  className="font-mono text-xs"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Token Address (Gravity)</Label>
                <Input
                  value={getVal("token_address_gravity")}
                  onChange={(e) =>
                    setVal("token_address_gravity", e.target.value)
                  }
                  placeholder="0x..."
                  className="font-mono text-xs"
                />
              </div>
              <div className="space-y-2">
                <Label>Token Address (Monad)</Label>
                <Input
                  value={getVal("token_address_monad")}
                  onChange={(e) =>
                    setVal("token_address_monad", e.target.value)
                  }
                  placeholder="0x..."
                  className="font-mono text-xs"
                />
              </div>
            </div>
          </div>

          {/* Oracle Signer */}
          <div className="space-y-2">
            <Label>Oracle Signer Address</Label>
            <Input
              value={getVal("oracle_signer_address")}
              onChange={(e) => setVal("oracle_signer_address", e.target.value)}
              placeholder="0x... (derived from LP_MIGRATION_SIGNER_PRIVATE_KEY)"
              className="font-mono text-xs"
            />
            <p className="text-xs text-muted-foreground">
              Must match the public address of the signer key configured in edge function secrets
            </p>
          </div>

          {/* Save Button */}
          <Button
            onClick={handleSave}
            disabled={!dirty || updateConfig.isPending}
            className="w-full"
          >
            {updateConfig.isPending ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Save className="w-4 h-4 mr-2" />
            )}
            Save Configuration
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

function Stat({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="rounded-md border border-border/50 bg-background/40 p-2">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={`mt-0.5 text-xs ${mono ? "font-mono" : "font-medium"} truncate`}>{value}</div>
    </div>
  );
}
