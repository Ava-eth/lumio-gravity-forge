import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Medal, Shield, Trophy, Crown, Loader2, Save, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

interface BadgeLPSystem {
  id: number;
  tier_name: 'Bronze' | 'Silver' | 'Gold' | 'Platinum';
  points_amount: number;
  interval_type: 'hours' | 'days';
  interval_value: number;
  button_text: string;
  enabled: boolean;
}

const TIER_CONFIG = {
  Bronze: { icon: Medal, color: 'text-amber-600', bgColor: 'bg-amber-500/10', borderColor: 'border-amber-500/30' },
  Silver: { icon: Shield, color: 'text-slate-500', bgColor: 'bg-slate-500/10', borderColor: 'border-slate-500/30' },
  Gold: { icon: Trophy, color: 'text-yellow-600', bgColor: 'bg-yellow-500/10', borderColor: 'border-yellow-500/30' },
  Platinum: { icon: Crown, color: 'text-purple-600', bgColor: 'bg-purple-500/10', borderColor: 'border-purple-500/30' },
};

export function AdminBadgeLPClaims() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editingStates, setEditingStates] = useState<Record<string, BadgeLPSystem>>({});

  // Fetch badge LP claim systems
  const { data: systems, isLoading, refetch } = useQuery({
    queryKey: ['admin-badge-lp-systems'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_badge_lp_claim_systems');
      if (error) throw error;
      return data as BadgeLPSystem[];
    },
  });

  // Update system mutation
  const updateMutation = useMutation({
    mutationFn: async (system: BadgeLPSystem) => {
      const { error } = await supabase
        .from('badge_lp_claim_systems')
        .update({
          points_amount: system.points_amount,
          interval_type: system.interval_type,
          interval_value: system.interval_value,
          button_text: system.button_text,
          enabled: system.enabled,
          updated_at: new Date().toISOString(),
        })
        .eq('tier_name', system.tier_name);

      if (error) throw error;
      return system;
    },
    onSuccess: (system) => {
      toast({
        title: 'Success',
        description: `${system.tier_name} badge LP claim system updated successfully.`,
      });
      queryClient.invalidateQueries({ queryKey: ['admin-badge-lp-systems'] });
      queryClient.invalidateQueries({ queryKey: ['badge-lp-claim-systems'] });
      
      // Clear editing state
      setEditingStates((prev) => {
        const newState = { ...prev };
        delete newState[system.tier_name];
        return newState;
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Error',
        description: error.message || 'Failed to update badge LP claim system.',
        variant: 'destructive',
      });
    },
  });

  const handleEdit = (system: BadgeLPSystem) => {
    setEditingStates((prev) => ({
      ...prev,
      [system.tier_name]: { ...system },
    }));
  };

  const handleCancel = (tierName: string) => {
    setEditingStates((prev) => {
      const newState = { ...prev };
      delete newState[tierName];
      return newState;
    });
  };

  const handleSave = (tierName: string) => {
    const editedSystem = editingStates[tierName];
    if (editedSystem) {
      updateMutation.mutate(editedSystem);
    }
  };

  const handleFieldChange = (
    tierName: string,
    field: keyof BadgeLPSystem,
    value: any
  ) => {
    setEditingStates((prev) => ({
      ...prev,
      [tierName]: {
        ...prev[tierName],
        [field]: value,
      },
    }));
  };

  const handleToggleEnabled = (system: BadgeLPSystem) => {
    updateMutation.mutate({
      ...system,
      enabled: !system.enabled,
    });
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Medal className="w-5 h-5 text-amber-600" />
            Badge Bonus LP Claims
          </CardTitle>
          <CardDescription>
            Manage LP claim bonuses for badge tier holders
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Medal className="w-5 h-5 text-amber-600" />
              Badge Bonus LP Claims
            </CardTitle>
            <CardDescription>
              Configure bonus LP claims for each badge tier. These appear as separate claim buttons alongside regular LP claims.
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isLoading}
          >
            <RefreshCw className={cn('w-4 h-4 mr-2', isLoading && 'animate-spin')} />
            Refresh
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {systems?.map((system) => {
          const isEditing = !!editingStates[system.tier_name];
          const editedSystem = editingStates[system.tier_name] || system;
          const config = TIER_CONFIG[system.tier_name];
          const Icon = config.icon;

          return (
            <Card
              key={system.tier_name}
              className={cn(
                'border-2',
                config.borderColor,
                config.bgColor
              )}
            >
              <CardContent className="pt-6">
                <div className="space-y-4">
                  {/* Header */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        'p-2.5 rounded-xl border-2 flex items-center justify-center',
                        config.borderColor,
                        config.bgColor
                      )}>
                        <Icon className={cn('w-6 h-6', config.color)} />
                      </div>
                      <div>
                        <h3 className={cn('text-lg font-bold', config.color)}>
                          {system.tier_name} Badge
                        </h3>
                        <p className="text-sm text-muted-foreground">
                          Bonus LP for {system.tier_name.toLowerCase()} badge holders
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={editedSystem.enabled}
                        onCheckedChange={() => {
                          if (isEditing) {
                            handleFieldChange(system.tier_name, 'enabled', !editedSystem.enabled);
                          } else {
                            handleToggleEnabled(system);
                          }
                        }}
                        disabled={updateMutation.isPending}
                      />
                      <span className={cn(
                        'text-sm font-medium',
                        editedSystem.enabled ? 'text-green-600' : 'text-muted-foreground'
                      )}>
                        {editedSystem.enabled ? 'Active' : 'Disabled'}
                      </span>
                    </div>
                  </div>

                  {/* Form Fields */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor={`points-${system.tier_name}`}>
                        Bonus LP Amount
                      </Label>
                      <Input
                        id={`points-${system.tier_name}`}
                        type="number"
                        min="1"
                        max="1000"
                        value={editedSystem.points_amount}
                        onChange={(e) =>
                          handleFieldChange(system.tier_name, 'points_amount', parseInt(e.target.value))
                        }
                        disabled={!isEditing}
                        className={!isEditing ? 'bg-muted' : ''}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor={`interval-${system.tier_name}`}>
                        Interval Value
                      </Label>
                      <Input
                        id={`interval-${system.tier_name}`}
                        type="number"
                        min="1"
                        max="365"
                        value={editedSystem.interval_value}
                        onChange={(e) =>
                          handleFieldChange(system.tier_name, 'interval_value', parseInt(e.target.value))
                        }
                        disabled={!isEditing}
                        className={!isEditing ? 'bg-muted' : ''}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor={`interval-type-${system.tier_name}`}>
                        Interval Type
                      </Label>
                      <select
                        id={`interval-type-${system.tier_name}`}
                        value={editedSystem.interval_type}
                        onChange={(e) =>
                          handleFieldChange(system.tier_name, 'interval_type', e.target.value as 'hours' | 'days')
                        }
                        disabled={!isEditing}
                        className={cn(
                          'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background',
                          !isEditing && 'bg-muted cursor-not-allowed'
                        )}
                      >
                        <option value="hours">Hours</option>
                        <option value="days">Days</option>
                      </select>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor={`button-text-${system.tier_name}`}>
                        Button Text
                      </Label>
                      <Input
                        id={`button-text-${system.tier_name}`}
                        value={editedSystem.button_text}
                        onChange={(e) =>
                          handleFieldChange(system.tier_name, 'button_text', e.target.value)
                        }
                        disabled={!isEditing}
                        className={!isEditing ? 'bg-muted' : ''}
                        maxLength={50}
                      />
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center justify-between pt-2 border-t">
                    <div className="text-sm text-muted-foreground">
                      Claimed every {editedSystem.interval_value} {editedSystem.interval_type}
                    </div>
                    <div className="flex items-center gap-2">
                      {isEditing ? (
                        <>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleCancel(system.tier_name)}
                            disabled={updateMutation.isPending}
                          >
                            Cancel
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => handleSave(system.tier_name)}
                            disabled={updateMutation.isPending}
                            className="gap-2"
                          >
                            {updateMutation.isPending ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Save className="w-4 h-4" />
                            )}
                            Save Changes
                          </Button>
                        </>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleEdit(system)}
                        >
                          Edit
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}

        {/* Info */}
        <div className="text-sm text-muted-foreground bg-muted/30 p-4 rounded-lg space-y-2">
          <p className="font-medium">ℹ️ How Badge LP Claims Work:</p>
          <ul className="list-disc list-inside space-y-1 ml-2">
            <li>Users with badge tiers see <strong>two separate claim buttons</strong></li>
            <li>Regular LP claim (managed in Discord LP Claims section)</li>
            <li>Badge bonus LP claim (configured here)</li>
            <li>Example: Bronze holder sees "5 LP" regular + "5 LP Bronze Bonus" = 10 LP total per day</li>
            <li>Each claim has its own cooldown timer</li>
            <li>Badge tiers are automatically detected from NFT ownership</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}

export default AdminBadgeLPClaims;
