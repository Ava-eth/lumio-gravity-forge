import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Download, ExternalLink, RefreshCw, CheckCircle2, XCircle, Users } from 'lucide-react';
import { exportWalletAddressesCSV } from '@/lib/csv-export';

interface BootcampSignup {
  id: string;
  user_id: string;
  wallet_address: string;
  display_name: string | null;
  avatar_url: string | null;
  full_name: string;
  discord_link: string | null;
  project_name: string;
  collection_address: string;
  collection_name: string | null;
  is_verified: boolean;
  verified_at: string | null;
  created_at: string;
}

export default function AdminBootcampSignups() {
  const [signups, setSignups] = useState<BootcampSignup[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'verified' | 'unverified'>('all');

  const fetchSignups = async () => {
    setLoading(true);
    try {
      const verifiedParam = filter === 'all' ? null : filter === 'verified';
      
      const { data, error } = await supabase.rpc('get_bootcamp_signups' as any, {
        p_limit: 1000,
        p_offset: 0,
        p_verified_only: verifiedParam
      });

      if (error) throw error;
      setSignups((data as any) || []);
    } catch (error) {
      console.error('Error fetching bootcamp signups:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSignups();
  }, [filter]);

  const handleExport = () => {
    if (signups.length === 0) {
      alert('No signups to export');
      return;
    }

    const data = signups.map(s => ({ wallet_address: s.wallet_address }));
    const filename = `bootcamp-participants-${filter}-${new Date().toISOString().split('T')[0]}.csv`;
    exportWalletAddressesCSV(data, filename);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatAddress = (address: string) => {
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  const verifiedSignups = signups.filter(s => s.is_verified);
  const unverifiedSignups = signups.filter(s => !s.is_verified);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold">Bootcamp Participants</h2>
          <p className="text-muted-foreground mt-1">
            Track and manage bootcamp signups
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={fetchSignups} variant="outline" disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button onClick={handleExport} variant="outline" disabled={loading || signups.length === 0}>
            <Download className="h-4 w-4 mr-2" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Signups</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-muted-foreground" />
              <div className="text-2xl font-bold">{signups.length}</div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Verified</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-500" />
              <div className="text-2xl font-bold">{verifiedSignups.length}</div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Unverified</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <XCircle className="h-5 w-5 text-orange-500" />
              <div className="text-2xl font-bold">{unverifiedSignups.length}</div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Card>
        <CardContent className="pt-6">
          <Tabs value={filter} onValueChange={(v) => setFilter(v as any)}>
            <TabsList className="grid w-full grid-cols-3 mb-6">
              <TabsTrigger value="all">All ({signups.length})</TabsTrigger>
              <TabsTrigger value="verified">Verified ({verifiedSignups.length})</TabsTrigger>
              <TabsTrigger value="unverified">Unverified ({unverifiedSignups.length})</TabsTrigger>
            </TabsList>

            <TabsContent value={filter}>
              {loading ? (
                <div className="text-center py-8 text-muted-foreground">Loading...</div>
              ) : signups.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">No signups found</div>
              ) : (
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>User</TableHead>
                        <TableHead>Wallet</TableHead>
                        <TableHead>Full Name</TableHead>
                        <TableHead>Project</TableHead>
                        <TableHead>Collection</TableHead>
                        <TableHead>Discord</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Signed Up</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {signups.map((signup) => (
                        <TableRow key={signup.id}>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              {signup.avatar_url && (
                                <img 
                                  src={signup.avatar_url} 
                                  alt={signup.display_name || 'User'} 
                                  className="h-8 w-8 rounded-full"
                                />
                              )}
                              <span className="font-medium">
                                {signup.display_name || 'Anonymous'}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <code className="text-xs bg-muted px-2 py-1 rounded">
                                {formatAddress(signup.wallet_address)}
                              </code>
                              <a
                                href={`https://explorer.gravity.xyz/address/${signup.wallet_address}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-muted-foreground hover:text-foreground"
                              >
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            </div>
                          </TableCell>
                          <TableCell>{signup.full_name}</TableCell>
                          <TableCell>{signup.project_name}</TableCell>
                          <TableCell>
                            <div className="flex flex-col gap-1">
                              {signup.collection_name && (
                                <span className="text-sm font-medium">{signup.collection_name}</span>
                              )}
                              <code className="text-xs bg-muted px-2 py-1 rounded">
                                {formatAddress(signup.collection_address)}
                              </code>
                            </div>
                          </TableCell>
                          <TableCell>
                            {signup.discord_link ? (
                              <a
                                href={signup.discord_link.startsWith('http') ? signup.discord_link : `https://discord.com/users/${signup.discord_link}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-blue-500 hover:underline text-sm"
                              >
                                {signup.discord_link.length > 20 
                                  ? signup.discord_link.substring(0, 20) + '...'
                                  : signup.discord_link
                                }
                              </a>
                            ) : (
                              <span className="text-muted-foreground text-sm">-</span>
                            )}
                          </TableCell>
                          <TableCell>
                            {signup.is_verified ? (
                              <Badge className="bg-green-500/10 text-green-700 dark:text-green-400">
                                <CheckCircle2 className="h-3 w-3 mr-1" />
                                Verified
                              </Badge>
                            ) : (
                              <Badge variant="secondary">
                                <XCircle className="h-3 w-3 mr-1" />
                                Unverified
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {formatDate(signup.created_at)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
