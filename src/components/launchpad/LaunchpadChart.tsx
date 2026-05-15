import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart3, TrendingUp } from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import { format } from "date-fns";

interface LaunchpadChartProps {
  projectId: string;
  chainProjectId?: number;
  hardCap: number;
  softCap: number;
  currentRaised: number;
}

export function LaunchpadChart({ projectId, chainProjectId, hardCap, softCap, currentRaised }: LaunchpadChartProps) {
  const { data: contributions } = useQuery({
    queryKey: ['launchpad-contributions-chart', projectId, chainProjectId ?? null],
    queryFn: async () => {
      const baseQuery = supabase
        .from('launchpad_contributions')
        .select('amount, created_at')
        .order('created_at', { ascending: true });

      let response = await baseQuery.eq('project_id', projectId);
      if ((!response.data || response.data.length === 0) && chainProjectId != null) {
        response = await baseQuery.eq('chain_project_id', chainProjectId as any);
      }

      return response.data || [];
    },
    enabled: !!projectId,
  });

  const chartData = useMemo(() => {
    if (!contributions || contributions.length === 0) {
      // Show current state as a single point if we have raised amount
      if (currentRaised > 0) {
        return [
          { time: 'Start', raised: 0, label: 'Start' },
          { time: 'Now', raised: currentRaised, label: 'Now' },
        ];
      }
      return [];
    }

    let cumulative = 0;
    const points = contributions.map((c) => {
      cumulative += c.amount;
      return {
        time: format(new Date(c.created_at), 'MMM d HH:mm'),
        raised: Number(cumulative.toFixed(4)),
        label: format(new Date(c.created_at), 'MMM d, HH:mm'),
      };
    });

    // Prepend zero point
    points.unshift({
      time: 'Start',
      raised: 0,
      label: 'Start',
    });

    return points;
  }, [contributions, currentRaised]);

  const hasData = chartData.length > 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-primary" />
          Raise Progress
        </CardTitle>
      </CardHeader>
      <CardContent>
        {!hasData ? (
          <div className="h-64 flex items-center justify-center text-muted-foreground">
            <div className="text-center">
              <TrendingUp className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p className="font-medium">No contributions yet</p>
              <p className="text-sm">Chart will update as contributions come in</p>
            </div>
          </div>
        ) : (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="raisedGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border/30" />
                <XAxis
                  dataKey="time"
                  tick={{ fontSize: 11 }}
                  className="fill-muted-foreground"
                />
                <YAxis
                  tick={{ fontSize: 11 }}
                  className="fill-muted-foreground"
                  tickFormatter={(v) => `${v} G`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'hsl(var(--card))',
                    border: '1px solid hsl(var(--border))',
                    borderRadius: '8px',
                    color: 'hsl(var(--foreground))',
                  }}
                  formatter={(value: number) => [`${value} G`, 'Total Raised']}
                />
                {softCap > 0 && (
                  <ReferenceLine
                    y={softCap}
                    stroke="hsl(var(--destructive))"
                    strokeDasharray="5 5"
                    label={{ value: `Soft Cap: ${softCap} G`, position: 'right', fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
                  />
                )}
                {hardCap > 0 && (
                  <ReferenceLine
                    y={hardCap}
                    stroke="#10b981"
                    strokeDasharray="5 5"
                    label={{ value: `Hard Cap: ${hardCap} G`, position: 'right', fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
                  />
                )}
                <Area
                  type="monotone"
                  dataKey="raised"
                  stroke="hsl(var(--primary))"
                  strokeWidth={2}
                  fill="url(#raisedGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
