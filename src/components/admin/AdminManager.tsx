import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Plus, Trash2, Shield } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { z } from "zod";

const adminSchema = z.object({
  wallet_address: z.string().regex(/^0x[a-fA-F0-9]{40}$/, "Invalid Ethereum address"),
});

export function AdminManager() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [newWallet, setNewWallet] = useState("");

  // Fetch all admins
  const { data: admins = [] } = useQuery({
    queryKey: ['admin-wallets'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('admin_wallets')
        .select('*')
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data;
    }
  });

  // Add admin mutation
  const addMutation = useMutation({
    mutationFn: async (walletAddress: string) => {
      const { error } = await supabase
        .from('admin_wallets')
        .insert({
          wallet_address: walletAddress.toLowerCase(),
          privileges: {
            platform_admin: true,
            deploy_free: true,
            manage_upcoming: true,
          }
        });
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-wallets'] });
      toast({ title: "Admin added successfully" });
      setIsOpen(false);
      setNewWallet("");
    },
    onError: (error: any) => {
      toast({
        title: "Failed to add admin",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  // Update privilege mutation
  const updatePrivilegeMutation = useMutation({
    mutationFn: async ({ id, privileges }: { id: string; privileges: any }) => {
      const { error } = await supabase
        .from('admin_wallets')
        .update({ privileges })
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-wallets'] });
      toast({ title: "Privileges updated" });
    },
    onError: () => {
      toast({ title: "Failed to update privileges", variant: "destructive" });
    }
  });

  // Delete admin mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('admin_wallets')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-wallets'] });
      toast({ title: "Admin removed" });
    },
    onError: () => {
      toast({ title: "Failed to remove admin", variant: "destructive" });
    }
  });

  const handleAdd = () => {
    try {
      adminSchema.parse({ wallet_address: newWallet });
      addMutation.mutate(newWallet);
    } catch (error) {
      if (error instanceof z.ZodError) {
        toast({
          title: "Invalid wallet address",
          description: error.errors[0].message,
          variant: "destructive"
        });
      }
    }
  };

  const togglePrivilege = (adminId: string, currentPrivileges: any, privilege: string) => {
    const newPrivileges = {
      ...currentPrivileges,
      [privilege]: !currentPrivileges[privilege]
    };
    updatePrivilegeMutation.mutate({ id: adminId, privileges: newPrivileges });
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Admin Management
            </CardTitle>
            <CardDescription>
              Manage platform administrators and their privileges
            </CardDescription>
          </div>
          <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Add Admin
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add New Admin</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label>Wallet Address</Label>
                  <Input
                    placeholder="0x..."
                    value={newWallet}
                    onChange={(e) => setNewWallet(e.target.value)}
                    className="mt-2 font-mono"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Enter the Ethereum wallet address for the new admin
                  </p>
                </div>
                <Button onClick={handleAdd} className="w-full">
                  Add Admin
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Wallet Address</TableHead>
              <TableHead>Platform Admin</TableHead>
              <TableHead>Deploy Free</TableHead>
              <TableHead>Manage Projects</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {admins.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground">
                  No admins found
                </TableCell>
              </TableRow>
            ) : (
              admins.map((admin: any) => (
                <TableRow key={admin.id}>
                  <TableCell className="font-mono text-sm">
                    {admin.wallet_address}
                  </TableCell>
                  <TableCell>
                    <Switch
                      checked={admin.privileges?.platform_admin || false}
                      onCheckedChange={() => togglePrivilege(admin.id, admin.privileges, 'platform_admin')}
                    />
                  </TableCell>
                  <TableCell>
                    <Switch
                      checked={admin.privileges?.deploy_free || false}
                      onCheckedChange={() => togglePrivilege(admin.id, admin.privileges, 'deploy_free')}
                    />
                  </TableCell>
                  <TableCell>
                    <Switch
                      checked={admin.privileges?.manage_upcoming || false}
                      onCheckedChange={() => togglePrivilege(admin.id, admin.privileges, 'manage_upcoming')}
                    />
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => deleteMutation.mutate(admin.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        <div className="mt-4 p-4 bg-muted rounded-lg">
          <h4 className="font-semibold mb-2">Privilege Descriptions:</h4>
          <ul className="space-y-1 text-sm text-muted-foreground">
            <li><strong>Platform Admin:</strong> Full access to all admin features</li>
            <li><strong>Deploy Free:</strong> Can deploy NFT contracts without fees</li>
            <li><strong>Manage Projects:</strong> Can manage upcoming projects and spotlight</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
