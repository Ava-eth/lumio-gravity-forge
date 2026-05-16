import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useParams, useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAccount, useWriteContract, usePublicClient, useSwitchChain } from "wagmi";
import { WalletSwitcher } from "@/components/ui/wallet-switcher";
import { cn } from "@/lib/utils";
import { InfoTip } from "@/components/ui/info-tip";
import { TransactionProgress } from "@/components/ui/transaction-progress";
import {
  Rocket,
  ExternalLink,
  Globe,
  Clock,
  Users,
  Target,
  Calendar,
  Copy,
  Check,
  ChevronLeft,
  TrendingUp,
  BarChart3,
  AlertTriangle,
  Lock,
  Flame,
  Coins,
  Twitter,
  MessageCircle,
  Share2,
  Loader2,
  Gift,
  RefreshCw,
  Star, CircleCheckBig, Pencil } from
"lucide-react";
import VerifiedBadge from "@/components/ui/verified-badge";
import { FaDiscord, FaTelegram, FaMedium, FaGithub } from "react-icons/fa";
import { Navbar } from "@/components/layout/navbar";
import { LaunchpadChart } from "@/components/launchpad/LaunchpadChart";
import DegenPoolCreate from "@/components/launchpad/DegenPoolCreate";
import CreatorCard from "@/components/launchpad/CreatorCard";
import { Footer } from "@/components/layout/footer";
import { useLaunchpadProject, useUserLaunchpadContributions } from "@/hooks/useLaunchpadProjects";
import { useLaunchpadEventListener } from "@/hooks/useContractEventListeners";
import { useGalxePassportCheck } from "@/hooks/useGalxePassportCheck";
import { useGTokenPrice } from "@/hooks/useGTokenPrice";
import { UsdEquivalent } from "@/components/ui/UsdEquivalent";
import { useLaunchpadFactory, useUserContribution, useLaunchpadProject as useLaunchpadProjectOnChain, useRequiredTokens, useEscrowInfo, LAUNCHPAD_FACTORY_ABI } from "@/hooks/useLaunchpadFactory";
import { useUsdtContribute, type UsdtContributeStep } from "@/hooks/useUsdtContribute";
import { formatDistanceToNow, format } from "date-fns";
import { toast } from "sonner";
import { parseEther } from "viem";
import gravityLogo from "@/assets/gravity-logo.png";
import usdtLogo from "@/assets/usdt-logo.png";
import CrossChainContribute from "@/components/launchpad/CrossChainContribute";
import ContributorsTable from "@/components/launchpad/ContributorsTable";
import { getChainIdFromFactoryAddress, getLaunchpadConfigForChain, GRAVITY_LAUNCHPAD_LEGACY } from "@/config/contracts";
import { gravityChain, monadChain, getExplorerUrl } from "@/config/chains";

const LaunchpadProjectDetail = () => {
  const { id } = useParams<{id: string;}>();
  const navigate = useNavigate();
  const { address, isConnected } = useAccount();
  const [contributionAmount, setContributionAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<'G' | 'USDT'>('G');
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");
  const [depositLoading, setDepositLoading] = useState(false);
  const [approveLoading, setApproveLoading] = useState(false);
  const [externalTokenApprovalLoading, setExternalTokenApprovalLoading] = useState(false);
  const [isExternalTokenApproved, setIsExternalTokenApproved] = useState(false);
  const [showDepositReminder, setShowDepositReminder] = useState(false);

  // Enable launchpad event listeners for real-time updates
  useLaunchpadEventListener();

  const { data: project, isLoading, error, refetch: refetchProject } = useLaunchpadProject(id);
  const { data: galxeCheck } = useGalxePassportCheck(project?.creator_wallet);
  const { data: userContributions, refetch: refetchContributions } = useUserLaunchpadContributions(address);
  const { usdPrice: gPrice } = useGTokenPrice();

  // Detect which chain this project belongs to from its factory_address
  const projectChainId = useMemo(() => getChainIdFromFactoryAddress(project?.factory_address), [project?.factory_address]);
  const isMonadProject = projectChainId === monadChain.id;
  const isLegacyGravityProject = !project?.factory_address && projectChainId === gravityChain.id;
  const projectFactoryAddress = project?.factory_address ?? (isLegacyGravityProject ? GRAVITY_LAUNCHPAD_LEGACY : null);
  const projectCurrency = isMonadProject ? 'MON' : 'G';
  const projectLaunchpadConfig = useMemo(() => getLaunchpadConfigForChain(projectChainId), [projectChainId]);
  const projectExplorerBase = isMonadProject ? 'https://explorer.monad.xyz' : 'https://explorer.gravity.xyz';

  // Contract hooks
  const {
    contribute,
    claimTokens,
    requestRefund,
    depositTokensToEscrow,
    startPresale,
    withdrawRaisedFunds,
    finalizePresale,
    isPending: isTransactionPending,
    isConfirming: isTransactionConfirming,
    isSuccess: transactionSuccess,
    hash: transactionHash
  } = useLaunchpadFactory();

  const publicClient = usePublicClient();
  const { writeContractAsync } = useWriteContract();
  const { switchChain } = useSwitchChain();
  const usdtContribute = useUsdtContribute();

  // Track which action is in progress
  const [activeAction, setActiveAction] = useState<'contribute' | 'claim' | 'refund' | 'startPresale' | 'withdraw' | 'finalize' | null>(null);
  const isContributing = activeAction === 'contribute' && (isTransactionPending || isTransactionConfirming);
  const isClaiming = activeAction === 'claim' && (isTransactionPending || isTransactionConfirming);
  const isRefunding = activeAction === 'refund' && (isTransactionPending || isTransactionConfirming);
  const isStartingPresale = activeAction === 'startPresale' && (isTransactionPending || isTransactionConfirming);
  const isWithdrawing = activeAction === 'withdraw' && (isTransactionPending || isTransactionConfirming);
  const isFinalizing = activeAction === 'finalize' && (isTransactionPending || isTransactionConfirming);

  // Get on-chain presale info and user contribution — pass project's chain ID + factory
  const chainProjectId = project?.chain_project_id;
  const hasChainId = chainProjectId !== undefined && chainProjectId !== null;
  const { project: onChainProject } = useLaunchpadProjectOnChain(hasChainId ? Number(chainProjectId) : undefined, projectChainId, projectFactoryAddress);
  const { contribution: onChainContributionStr, refunded: onChainRefunded, refetch: refetchContribution } = useUserContribution(
    hasChainId ? Number(chainProjectId) : undefined,
    address as `0x${string}` | undefined,
    projectChainId,
    projectFactoryAddress
  );
  const onChainContribution = onChainContributionStr ? BigInt(Math.floor(Number(onChainContributionStr) * 1e18)) : 0n;

  const userContribution = userContributions?.find((c) => c.project_id === id);

  // Creator check & escrow info — pass project's chain ID + factory
  const isCreator = address && project?.creator_wallet && address.toLowerCase() === project.creator_wallet.toLowerCase();
  const { required: requiredTokens, deposited: depositedTokens, refetch: refetchRequired } = useRequiredTokens(
    hasChainId ? Number(chainProjectId) : undefined,
    projectChainId,
    projectFactoryAddress
  );
  const { escrowInfo, refetch: refetchEscrow } = useEscrowInfo(
    hasChainId ? Number(chainProjectId) : undefined,
    projectChainId,
    projectFactoryAddress
  );
  const tokensFullyDeposited = Number(depositedTokens) >= Number(requiredTokens) && Number(requiredTokens) > 0;

  // Check on-chain presale status
  const onChainStatusPending = onChainProject?.status === 0; // ProjectStatus.PENDING
  const onChainStatusActive = onChainProject?.status === 1; // ProjectStatus.PRESALE_ACTIVE

  // Use on-chain raised amount when available, fallback to Supabase
  const effectiveRaised = onChainProject ? Number(onChainProject.totalRaised) : project?.raised_amount || 0;
  const effectiveParticipants = onChainProject ? onChainProject.participants : project?.participants_count || 0;
  const effectiveProgress = project?.hard_cap && project.hard_cap > 0 ?
  Math.min(effectiveRaised / project.hard_cap * 100, 100) :
  0;

  // Auto-sync on-chain data to DB when values differ
  useEffect(() => {
    if (!project?.id || !onChainProject) return;
    const onChainRaised = Number(onChainProject.totalRaised);
    const onChainParts = onChainProject.participants;
    const dbRaised = project.raised_amount || 0;
    const dbParts = project.participants_count || 0;
    
    if (Math.abs(onChainRaised - dbRaised) > 0.001 || onChainParts !== dbParts) {
      supabase
        .from('launchpad_projects')
        .update({
          raised_amount: onChainRaised,
          participants_count: onChainParts,
          updated_at: new Date().toISOString(),
        })
        .eq('id', project.id)
        .then(() => {
          // Silently synced — no toast needed
        });
    }
  }, [project?.id, onChainProject, project?.raised_amount, project?.participants_count]);

  // Check if presale is funded (raised >= soft cap)
  const isFunded = onChainProject ? Number(onChainProject.totalRaised) >= Number(onChainProject.presaleConfig?.softCap || 0) : false;
  const isPresaleEnded = onChainProject?.presaleConfig ? onChainProject.presaleConfig.endTime <= Math.floor(Date.now() / 1000) : false;
  // On-chain status: 0=PENDING, 1=PRESALE_ACTIVE, 2=PRESALE_ENDED, 3=LAUNCHED, 4=FAILED, 5=CANCELLED
  const onChainStatus = onChainProject?.status != null ? Number(onChainProject.status) : null;
  const needsFinalization = isPresaleEnded && onChainStatus === 1; // Still PRESALE_ACTIVE but time has passed
  const isFinalized = onChainStatus === 3 || onChainStatus === 4; // LAUNCHED or FAILED
  const isFailed = onChainStatus === 4; // FAILED on-chain
  const isLaunched = onChainStatus === 3; // LAUNCHED on-chain
  // Claim only if LAUNCHED (status 3) and user has contribution
  const canClaim = isLaunched && onChainContribution > 0n;
  // Refund only if FAILED (status 4), user has contribution, and hasn't already been refunded
  const canRefund = isFailed && onChainContribution > 0n && !onChainRefunded;

  // Handle contribution
  const handleContribute = async () => {
    if (!hasChainId || !contributionAmount) return;

    // Debug: log on-chain state for troubleshooting
    console.log('[Contribute Debug]', {
      chainProjectId,
      onChainStatus: onChainProject?.status,
      onChainTotalRaised: onChainProject?.totalRaised,
      presaleConfig: onChainProject?.presaleConfig,
      userContribution: onChainContributionStr,
      contributionAmount,
      paymentMethod,
    });

    // Pre-flight validation using on-chain data
    if (onChainProject) {
      const now = Math.floor(Date.now() / 1000);
      const status = onChainProject.status;
      const config = onChainProject.presaleConfig;

      // Status check (1 = PRESALE_ACTIVE)
      if (status !== 1) {
        const statusLabels: Record<number, string> = { 0: 'Pending (not yet started)', 2: 'Presale Ended', 3: 'Launched', 4: 'Failed', 5: 'Cancelled' };
        toast.error(`Cannot contribute: presale is ${statusLabels[status] || `in status ${status}`}`);
        return;
      }

      if (config) {
        if (now < config.startTime) {
          toast.error(`Presale hasn't started yet. Starts ${new Date(config.startTime * 1000).toLocaleString()}`);
          return;
        }
        if (now > config.endTime) {
          toast.error(`Presale has ended (ended ${new Date(config.endTime * 1000).toLocaleString()})`);
          return;
        }

        const amount = parseFloat(contributionAmount);
        const minC = parseFloat(config.minContribution);
        const maxC = parseFloat(config.maxContribution);
        const hardCap = parseFloat(config.hardCap);
        const raised = parseFloat(onChainProject.totalRaised);
        const existingContrib = parseFloat(onChainContributionStr || '0');

        if (amount < minC) {
          toast.error(`Below minimum contribution of ${minC} ${projectCurrency}`);
          return;
        }
        if (existingContrib + amount > maxC) {
          toast.error(`Exceeds max contribution of ${maxC} ${projectCurrency} (you already contributed ${existingContrib.toFixed(2)} ${projectCurrency})`);
          return;
        }
        if (raised + amount > hardCap) {
          toast.error(`Would exceed hard cap of ${hardCap} ${projectCurrency} (${(hardCap - raised).toFixed(2)} ${projectCurrency} remaining)`);
          return;
        }
      }
    }

    try {
      setActiveAction('contribute');
      
      if (paymentMethod === 'USDT') {
        // One-click USDT flow: swap USDT→G then contribute
        const q = await usdtContribute.fetchQuote(contributionAmount);
        if (!q) {
          toast.error("Failed to get USDT swap quote");
          setActiveAction(null);
          return;
        }
        const hash = await usdtContribute.execute(Number(chainProjectId), q);
        if (hash) {
          toast.success(`Contributed via USDT! Swap + contribute complete.`);
        }
      } else {
        // Check if this is an external token presale
        const isExternal = onChainProject?.isExternalToken || false;
        console.log('[Contribute] isExternalToken:', isExternal, 'projectId:', chainProjectId, 'amount:', contributionAmount);
        await contribute(Number(chainProjectId), contributionAmount, isExternal, projectFactoryAddress);
      }
    } catch (err: any) {
      console.error("Contribution error:", err);
      toast.error(err?.message || "Failed to contribute");
      setActiveAction(null);
    }
  };

  // Handle start presale (activate on-chain)
  const handleStartPresale = async () => {
    if (!hasChainId) return;
    if (!tokensFullyDeposited) {
      toast.error(
        `Escrow needs ${Number(requiredTokens).toLocaleString()} ${project?.token_symbol || 'tokens'} before the presale can start. Currently deposited: ${Number(depositedTokens).toLocaleString()}.`
      );
      return;
    }
    try {
      setActiveAction('startPresale');
      await startPresale(Number(chainProjectId), projectFactoryAddress);
      toast.success("Presale activated on-chain!");
    } catch (err: any) {
      console.error("Start presale error:", err);
      toast.error(err?.message || "Failed to start presale");
    } finally {
      setActiveAction(null);
    }
  };

  // Handle finalize presale (must be called before claim/refund)
  const handleFinalize = async () => {
    if (!hasChainId) return;
    try {
      setActiveAction('finalize');
      await finalizePresale(Number(chainProjectId), projectFactoryAddress);
    } catch (err: any) {
      console.error("Finalize error:", err);
      toast.error(err?.message || "Failed to finalize presale");
      setActiveAction(null);
    }
  };

  // Handle claim tokens
  const handleClaim = async () => {
    if (!hasChainId) return;

    try {
      setActiveAction('claim');
      await claimTokens(Number(chainProjectId), projectFactoryAddress);
    } catch (err: any) {
      console.error("Claim error:", err);
      toast.error(err?.message || "Failed to claim tokens");
      setActiveAction(null);
    }
  };

  // Handle refund
  const handleRefund = async () => {
    if (!hasChainId) return;

    try {
      setActiveAction('refund');
      await requestRefund(Number(chainProjectId), projectFactoryAddress);
    } catch (err: any) {
      console.error("Refund error:", err);
      toast.error(err?.message || "Failed to process refund");
      setActiveAction(null);
    }
  };

  // Handle creator withdraw raised funds
  const handleWithdrawFunds = async () => {
    if (!hasChainId) return;
    try {
      setActiveAction('withdraw');
      await withdrawRaisedFunds(Number(chainProjectId), projectFactoryAddress);
    } catch (err: any) {
      console.error("Withdraw error:", err);
      toast.error(err?.message || "Failed to withdraw funds");
      setActiveAction(null);
    }
  };

  // ERC20 ABI for approve
  const ERC20_APPROVE_ABI = [
  {
    inputs: [{ name: 'spender', type: 'address' }, { name: 'amount', type: 'uint256' }],
    name: 'approve',
    outputs: [{ name: '', type: 'bool' }],
    stateMutability: 'nonpayable',
    type: 'function'
  }] as
  const;

  // Handle approve + deposit tokens to escrow
  const handleDepositTokens = async () => {
    if (!hasChainId || !project?.token_address || !writeContractAsync || !publicClient) return;

    const amount = requiredTokens; // deposit full required amount
    if (Number(amount) <= 0) return;

    // Check if user is on the correct chain
    if (address && projectChainId && projectChainId !== publicClient.chain?.id) {
      if (switchChain) {
        try {
          await switchChain({ chainId: projectChainId });
          toast.info(`Switched to ${projectCurrency} chain`);
        } catch (err) {
          toast.error("Failed to switch chain. Please switch manually in your wallet.");
          return;
        }
      } else {
        toast.error(`Please switch to ${projectCurrency} chain (Chain ID: ${projectChainId})`);
        return;
      }
    }

    try {
      // Resolve the correct factory address (project's own factory wins over chain default)
      const spender = (projectFactoryAddress || projectLaunchpadConfig.address) as `0x${string}`;

      setApproveLoading(true);
      // Step 1: Approve factory to spend tokens on the project's chain
      const approveTx = await (writeContractAsync as any)({
        address: project.token_address as `0x${string}`,
        abi: ERC20_APPROVE_ABI,
        functionName: 'approve',
        chainId: projectChainId, // Approve on the project's chain
        args: [spender, parseEther(amount)]
      });

      toast.success("Approval submitted, waiting for confirmation...");
      await publicClient.waitForTransactionReceipt({ hash: approveTx });
      setApproveLoading(false);

      // Step 2: Deposit tokens to escrow on the same factory's chain
      setDepositLoading(true);
      await depositTokensToEscrow(chainProjectId, amount, projectFactoryAddress);

      toast.success("Tokens deposited to escrow!");
      refetchRequired();
      refetchEscrow();
      setDepositLoading(false);
    } catch (err: any) {
      console.error("Deposit error:", err);
      toast.error(err?.shortMessage || err?.message || "Failed to deposit tokens");
      setApproveLoading(false);
      setDepositLoading(false);
    }
  };

  // Handle approve external token for contribution
  const handleApproveExternalToken = async () => {
    if (!onChainProject?.externalToken || !writeContractAsync || !publicClient || !contributionAmount) return;

    try {
      setExternalTokenApprovalLoading(true);

      const ERC20_ABI = [
        {
          inputs: [{ name: 'spender', type: 'address' }, { name: 'amount', type: 'uint256' }],
          name: 'approve',
          outputs: [{ name: '', type: 'bool' }],
          stateMutability: 'nonpayable',
          type: 'function'
        }
      ] as const;

      // Get token decimals (assume 18 for now, would need to fetch in production)
      const approveAmount = parseEther(contributionAmount);

      const approveTx = await (writeContractAsync as any)({
        address: onChainProject.externalToken as `0x${string}`,
        abi: ERC20_ABI,
        functionName: 'approve',
        args: [(projectFactoryAddress || projectLaunchpadConfig.address) as `0x${string}`, approveAmount]
      });

      toast.success("Approval transaction submitted...");
      await publicClient.waitForTransactionReceipt({ hash: approveTx });

      setIsExternalTokenApproved(true);
      toast.success(`Successfully approved ${contributionAmount} ${onChainProject.externalTokenSymbol || 'tokens'}`);
      setExternalTokenApprovalLoading(false);
    } catch (err: any) {
      console.error("External token approval error:", err);
      toast.error(err?.shortMessage || err?.message || "Failed to approve tokens");
      setExternalTokenApprovalLoading(false);
    }
  };

  // Transaction progress action label
  const txProgressLabel = activeAction === 'contribute' ? 'Contributing' :
  activeAction === 'claim' ? 'Claiming Tokens' :
  activeAction === 'refund' ? 'Processing Refund' :
  activeAction === 'startPresale' ? 'Activating Presale' :
  activeAction === 'withdraw' ? 'Withdrawing Funds' :
  activeAction === 'finalize' ? 'Finalizing Presale' : 'Transaction';

  // Refetch data after successful transactions
  useEffect(() => {
    if (transactionSuccess && activeAction) {
      refetchProject();
      refetchContributions();
      refetchContribution();
      const prevAction = activeAction;
      setActiveAction(null);

      if (prevAction === 'finalize') {
        // After finalization, sync DB status based on funding outcome
        const newStatus = isFunded ? 'ended' : 'failed';
        if (project?.id) {
          supabase
            .from('launchpad_projects')
            .update({ status: newStatus, updated_at: new Date().toISOString() })
            .eq('id', project.id)
            .then(() => refetchProject());
        }
        toast.success(
          isFunded
            ? "Presale finalized! Contributors can now claim tokens."
            : "Presale finalized as failed. Contributors can now request refunds."
        );
      } else {
        toast.success(
          prevAction === 'contribute' ? "Contribution successful!" :
          prevAction === 'claim' ? "Tokens claimed successfully!" :
          prevAction === 'startPresale' ? "Presale activated on-chain!" :
          prevAction === 'withdraw' ? "Funds withdrawn successfully!" :
          prevAction === 'refund' ? "Refund processed successfully!" :
          "Transaction successful!"
        );
      }
    }
  }, [transactionSuccess, activeAction, refetchProject, refetchContributions, refetchContribution, isFunded, project?.id]);

  // Show deposit reminder for creator when presale is live/upcoming but tokens not deposited
  useEffect(() => {
    if (isCreator && hasChainId && !tokensFullyDeposited && (
    project?.status === "live" || project?.status === "upcoming")) {
      // Small delay so the page renders first
      const timer = setTimeout(() => setShowDepositReminder(true), 1000);
      return () => clearTimeout(timer);
    }
  }, [isCreator, hasChainId, tokensFullyDeposited, project?.status]);

  // Calculate time remaining
  const getTimeStatus = () => {
    if (!project?.start_time || !project?.end_time) return null;

    const now = new Date();
    const start = new Date(project.start_time);
    const end = new Date(project.end_time);

    if (project.status === "upcoming" || now < start) {
      return { label: "Starts in", value: formatDistanceToNow(start, { addSuffix: false }) };
    } else if (project.status === "live" || now < end) {
      return { label: "Ends in", value: formatDistanceToNow(end, { addSuffix: false }) };
    }
    return { label: "Ended", value: formatDistanceToNow(end, { addSuffix: true }) };
  };

  const timeStatus = getTimeStatus();

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success("Copied to clipboard");
    setTimeout(() => setCopied(false), 2000);
  };

  const formatValue = (value: number, prefix = "") => {
    if (value >= 1_000_000_000) return `${prefix}${(value / 1_000_000_000).toFixed(2)}B`;
    if (value >= 1_000_000) return `${prefix}${(value / 1_000_000).toFixed(2)}M`;
    if (value >= 1_000) return `${prefix}${(value / 1_000).toFixed(2)}K`;
    return `${prefix}${value.toLocaleString()}`;
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "live":return "bg-green-500/20 text-green-500 border-green-500/30";
      case "upcoming":return "bg-blue-500/20 text-blue-500 border-blue-500/30";
      case "ended":return "bg-gray-500/20 text-gray-400 border-gray-500/30";
      case "cancelled":return "bg-red-500/20 text-red-500 border-red-500/30";
      default:return "bg-yellow-500/20 text-yellow-500 border-yellow-500/30";
    }
  };

  const getModeIcon = (mode: string) => {
    switch (mode) {
      case "PRESALE":return <Rocket className="h-4 w-4" />;
      case "DEGEN":return <Flame className="h-4 w-4" />;
      case "FAIR_LAUNCH":return <Users className="h-4 w-4" />;
      default:return <Coins className="h-4 w-4" />;
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-8 max-w-6xl">
          <Skeleton className="h-64 w-full mb-6" />
          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <Skeleton className="h-48 w-full" />
              <Skeleton className="h-32 w-full" />
            </div>
            <Skeleton className="h-96 w-full" />
          </div>
        </div>
        <Footer />
      </div>);

  }

  if (error || !project) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-20 text-center">
          <AlertTriangle className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
          <h1 className="text-2xl font-bold mb-2">Project Not Found</h1>
          <p className="text-muted-foreground mb-6">
            This project doesn't exist or has been removed.
          </p>
          <Button onClick={() => navigate("/launchpad")}>
            <ChevronLeft className="h-4 w-4 mr-2" />
            Back to Launchpad
          </Button>
        </div>
        <Footer />
      </div>);

  }

  return (
    <div className="min-h-screen bg-background">
      {/* Deposit Reminder Dialog for Creator */}
      <AlertDialog open={showDepositReminder} onOpenChange={setShowDepositReminder}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-yellow-500" />
              Tokens Not Deposited
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <p>
                Your presale is <strong>{project?.status === "live" ? "LIVE" : "starting soon"}</strong> but you haven't deposited the required tokens into the escrow contract yet.
              </p>
              <p>
                Contributors won't be able to claim their tokens until you deposit. Please deposit <strong>{Number(requiredTokens).toLocaleString()} {project?.token_symbol}</strong> to the escrow as soon as possible.
              </p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Remind Me Later</AlertDialogCancel>
            <AlertDialogAction onClick={() => {
              setShowDepositReminder(false);
              setActiveTab("overview");
              // Scroll to deposit card
              setTimeout(() => {
                document.querySelector('[data-deposit-card]')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }, 100);
            }}>
              <Coins className="h-4 w-4 mr-2" />
              Deposit Now
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Navbar />
      {/* Banner */}
      <div
        className="relative h-48 md:h-64 bg-gradient-to-r from-primary/20 to-primary/5 overflow-hidden"
        style={project.token_banner_url ? {
          backgroundImage: `url(${project.token_banner_url})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center'
        } : undefined}>

        <div className="absolute inset-0 bg-gradient-to-t from-background to-transparent" />
        <div className="container mx-auto px-4 h-full flex items-end pb-6">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/launchpad")}
            className="absolute top-4 left-4 bg-background/50 backdrop-blur-sm">

            <ChevronLeft className="h-4 w-4 mr-1" />
            Back
          </Button>
        </div>
      </div>
      
      <div className="container mx-auto px-4 -mt-16 relative z-10 max-w-6xl">
        {/* Header Card */}
        <Card className="mb-6">
          <CardContent className="p-6">
            <div className="flex flex-col md:flex-row gap-6">
              {/* Logo */}
              <div className="flex-shrink-0">
                <Avatar className="h-24 w-24 rounded-xl border-4 border-background shadow-lg">
                  <AvatarImage src={project.token_logo_url || undefined} alt={project.token_name} />
                  <AvatarFallback className="text-2xl font-bold bg-primary/20">
                    {project.token_symbol.slice(0, 2)}
                  </AvatarFallback>
                </Avatar>
              </div>
              
              {/* Info */}
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <h1 className="text-2xl md:text-3xl font-bold flex items-center gap-2">
                    {project.token_name}
                    {project.is_verified && <VerifiedBadge size="lg" />}
                  </h1>
                  {project.status === "live" &&
                  <Badge className={getStatusColor(project.status)}>
                      <span className="h-1.5 w-1.5 rounded-full bg-current mr-1.5 animate-pulse" />
                      LIVE
                    </Badge>
                  }
                </div>
                
                <p className="text-muted-foreground mb-4 max-w-2xl">
                  {project.token_description || "No description provided."}
                </p>
                
                {/* Socials */}
                <div className="flex flex-wrap items-center gap-2">
                  {project.website_url &&
                  <Button variant="outline" size="sm" asChild>
                      <a href={project.website_url} target="_blank" rel="noopener noreferrer">
                        <Globe className="h-4 w-4 mr-1" />
                        Website
                      </a>
                    </Button>
                  }
                  {project.twitter_url &&
                  <Button variant="outline" size="sm" asChild>
                      <a href={project.twitter_url} target="_blank" rel="noopener noreferrer">
                        <Twitter className="h-4 w-4 mr-1" />
                        Twitter
                      </a>
                    </Button>
                  }
                  {project.telegram_url &&
                  <Button variant="outline" size="sm" asChild>
                      <a href={project.telegram_url} target="_blank" rel="noopener noreferrer">
                        <FaTelegram className="h-4 w-4 mr-1" />
                        Telegram
                      </a>
                    </Button>
                  }
                  {project.discord_url &&
                  <Button variant="outline" size="sm" asChild>
                      <a href={project.discord_url} target="_blank" rel="noopener noreferrer">
                        <FaDiscord className="h-4 w-4 mr-1" />
                        Discord
                      </a>
                    </Button>
                  }
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => copyToClipboard(window.location.href)}>

                    {copied ? <Check className="h-4 w-4 mr-1" /> : <Share2 className="h-4 w-4 mr-1" />}
                    Share
                  </Button>
                </div>
              </div>
              
              {/* Time Status */}
              {timeStatus &&
              <div className="text-right">
                  <p className="text-sm text-muted-foreground">{timeStatus.label}</p>
                  <p className="text-xl font-bold text-primary">{timeStatus.value}</p>
                </div>
              }
            </div>
          </CardContent>
        </Card>
        
        {/* Main Content */}
        <div className="grid lg:grid-cols-3 gap-6 mb-12">
          {/* Left - Details */}
          <div className="lg:col-span-2 space-y-6">
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className={cn("grid w-full", isCreator ? "grid-cols-5" : "grid-cols-4")}>
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="tokenomics">Tokenomics</TabsTrigger>
                <TabsTrigger value="chart">Chart</TabsTrigger>
                <TabsTrigger value="contributors">Contributors</TabsTrigger>
                {isCreator && <TabsTrigger value="manage">Manage</TabsTrigger>}
              </TabsList>
              
              <TabsContent value="overview" className="mt-6 space-y-6">
                {/* Progress Card */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Target className="h-5 w-5 text-primary" />
                      Raise Progress
                      <InfoTip side="right">
                        Shows the total tokens raised vs. the hard cap goal. The soft cap is the minimum required for the presale to succeed.
                      </InfoTip>
                      {(() => {
                        // Trend indicator: green arrow if activity in last 2 days, red if refunding, dash if idle
                        const updatedAt = project.updated_at ? new Date(project.updated_at).getTime() : 0;
                        const twoDaysAgo = Date.now() - 2 * 24 * 60 * 60 * 1000;
                        if (project.status === "refunding" || project.status === "cancelled") {
                          return <span className="flex items-center text-red-500 text-sm font-normal ml-auto"><TrendingUp className="h-4 w-4 rotate-180 mr-1" />Refunding</span>;
                        }
                        if (effectiveRaised > 0 && updatedAt > twoDaysAgo) {
                          return <span className="flex items-center text-green-500 text-sm font-normal ml-auto"><TrendingUp className="h-4 w-4 mr-1" />Active</span>;
                        }
                        return <span className="flex items-center text-muted-foreground text-sm font-normal ml-auto">— Idle</span>;
                      })()}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="mb-4">
                      <div className="flex justify-between mb-2">
                        <div>
                          <span className="text-2xl font-bold">
                            {formatValue(effectiveRaised)} {projectCurrency}
                          </span>
                          <UsdEquivalent amount={effectiveRaised} tokenPriceUsd={gPrice} size="xs" className="ml-2" />
                        </div>
                        <div className="text-right">
                          <span className="text-muted-foreground">
                            / {formatValue(project.hard_cap)} {projectCurrency}
                          </span>
                          <UsdEquivalent amount={project.hard_cap} tokenPriceUsd={gPrice} size="xs" className="ml-1" />
                        </div>
                      </div>
                      <Progress value={effectiveProgress} className="h-3" />
                      <div className="flex justify-between mt-2 text-sm text-muted-foreground">
                        <span>{effectiveProgress.toFixed(1)}% raised</span>
                        <span>Soft: {formatValue(project.soft_cap)} {projectCurrency} <UsdEquivalent amount={project.soft_cap} tokenPriceUsd={gPrice} size="xs" /></span>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4 border-t">
                      <div>
                        <p className="text-sm text-muted-foreground flex items-center gap-1">
                          Participants
                          <InfoTip>Number of unique wallets that have contributed to this presale.</InfoTip>
                        </p>
                        <p className="text-lg font-semibold">{effectiveParticipants}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground flex items-center gap-1">
                          Token Price
                          <InfoTip>Price per token during this presale phase. May differ from the listing price.</InfoTip>
                        </p>
                        <p className="text-lg font-semibold">{project.token_price} {projectCurrency}</p>
                        <UsdEquivalent amount={project.token_price} tokenPriceUsd={gPrice} size="xs" />
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground flex items-center gap-1">
                          Min
                          <InfoTip>Minimum contribution per wallet required to participate.</InfoTip>
                        </p>
                        <p className="text-lg font-semibold">{project.min_contribution} {projectCurrency}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground flex items-center gap-1">
                          Max
                          <InfoTip>Maximum contribution per wallet. "∞" means no cap.</InfoTip>
                        </p>
                        <p className="text-lg font-semibold">{project.max_contribution || "∞"} {projectCurrency}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                
                {/* Schedule */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Calendar className="h-5 w-5 text-primary" />
                      Schedule
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="p-4 rounded-lg bg-muted/50">
                        <p className="text-sm text-muted-foreground mb-1">Start Time</p>
                        <p className="font-semibold">
                          {project.start_time ?
                          format(new Date(project.start_time), "PPP 'at' p") :
                          "TBA"
                          }
                        </p>
                      </div>
                      <div className="p-4 rounded-lg bg-muted/50">
                        <p className="text-sm text-muted-foreground mb-1">End Time</p>
                        <p className="font-semibold">
                          {project.end_time ?
                          format(new Date(project.end_time), "PPP 'at' p") :
                          "TBA"
                          }
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                
                {/* Features */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Features</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                      {/* Launch Type */}
                      <div className="p-3 rounded-lg border border-primary/30 bg-primary/10 text-center">
                        {getModeIcon(project.mode)}
                        <p className="text-sm font-medium mt-1">Type</p>
                        <p className="text-xs text-muted-foreground">{project.mode.replace("_", " ")}</p>
                      </div>
                      {/* Verified */}
                      <div className={cn(
                        "p-3 rounded-lg border text-center",
                        project.is_verified ? "border-blue-500/30 bg-blue-500/10" : "border-border"
                      )}>
                        <Check className={cn("h-5 w-5 mx-auto mb-1", project.is_verified ? "text-blue-500" : "text-muted-foreground")} />
                        <p className="text-sm font-medium">Verified</p>
                        <p className="text-xs text-muted-foreground">{project.is_verified ? "Yes" : "No"}</p>
                      </div>
                      {/* KYC */}
                      <div className={cn(
                        "p-3 rounded-lg border text-center",
                        galxeCheck?.verified ? "border-purple-500/30 bg-purple-500/10" : "border-border"
                      )}>
                        <Users className={cn("h-5 w-5 mx-auto mb-1", galxeCheck?.verified ? "text-purple-500" : "text-muted-foreground")} />
                        <p className="text-sm font-medium">KYC</p>
                        <p className="text-xs text-muted-foreground">{galxeCheck?.verified ? "Galxe Verified" : "Not Verified"}</p>
                      </div>
                      {/* Vesting */}
                      <div className={cn(
                        "p-3 rounded-lg border text-center",
                        project.vesting_enabled ? "border-green-500/30 bg-green-500/10" : "border-border"
                      )}>
                        <Lock className={cn("h-5 w-5 mx-auto mb-1", project.vesting_enabled ? "text-green-500" : "text-muted-foreground")} />
                        <p className="text-sm font-medium flex items-center justify-center gap-1">
                          Vesting
                          <InfoTip>Vesting locks tokens and releases them over time. TGE% is unlocked immediately at launch.</InfoTip>
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {project.vesting_enabled ? `${project.tge_unlock_percent || 0}% TGE` : "Disabled"}
                        </p>
                      </div>
                      {/* Whitelist */}
                      <div className={cn(
                        "p-3 rounded-lg border text-center",
                        project.whitelist_enabled ? "border-blue-500/30 bg-blue-500/10" : "border-border"
                      )}>
                        <Users className={cn("h-5 w-5 mx-auto mb-1", project.whitelist_enabled ? "text-blue-500" : "text-muted-foreground")} />
                        <p className="text-sm font-medium flex items-center justify-center gap-1">
                          Whitelist
                          <InfoTip>When enabled, only pre-approved wallets can contribute. "Public" means anyone can participate.</InfoTip>
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {project.whitelist_enabled ? "Required" : "Public"}
                        </p>
                      </div>
                      {/* Auto-List */}
                      <div className={cn(
                        "p-3 rounded-lg border text-center",
                        project.listing_price ? "border-purple-500/30 bg-purple-500/10" : "border-border"
                      )}>
                        <TrendingUp className={cn("h-5 w-5 mx-auto mb-1", project.listing_price ? "text-purple-500" : "text-muted-foreground")} />
                        <p className="text-sm font-medium flex items-center justify-center gap-1">
                          Auto-List
                          <InfoTip>If enabled, the token will automatically be listed on a DEX after the presale ends at the specified price.</InfoTip>
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {project.listing_price ? `${project.listing_price} ${projectCurrency}` : "Manual"}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                
                {/* Creator Info */}
                <CreatorCard
                  project={project}
                  galxeVerified={galxeCheck?.verified || false}
                  isOwner={address?.toLowerCase() === project.creator_wallet.toLowerCase()}
                  copyToClipboard={copyToClipboard}
                  onUpdate={refetchProject}
                />
              </TabsContent>
              
              <TabsContent value="tokenomics" className="mt-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      Token Distribution
                      <InfoTip>Breakdown of total token supply and how much is available for purchase during this presale.</InfoTip>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="p-4 rounded-lg bg-muted/50">
                        <p className="text-sm text-muted-foreground">Total Supply</p>
                        <p className="text-xl font-bold">{formatValue(project.total_supply)}</p>
                      </div>
                      <div className="p-4 rounded-lg bg-muted/50">
                        <p className="text-sm text-muted-foreground">For Sale</p>
                        <p className="text-xl font-bold">{formatValue(project.tokens_for_sale)}</p>
                        <p className="text-xs text-muted-foreground">
                          {(project.tokens_for_sale / project.total_supply * 100).toFixed(1)}% of supply
                        </p>
                      </div>
                    </div>
                    
                    {project.vesting_enabled &&
                    <div className="p-4 rounded-lg border">
                        <h4 className="font-semibold mb-3 flex items-center gap-2">
                          <Lock className="h-4 w-4 text-primary" />
                          Vesting Schedule
                          <InfoTip>TGE Unlock is the percentage released immediately. Cliff is the waiting period before linear vesting begins. Duration is how long the remaining tokens vest.</InfoTip>
                        </h4>
                        <div className="grid grid-cols-3 gap-4 text-center">
                          <div>
                            <p className="text-2xl font-bold text-primary">{project.tge_unlock_percent || 0}%</p>
                            <p className="text-sm text-muted-foreground">TGE Unlock</p>
                          </div>
                          <div>
                            <p className="text-2xl font-bold">{project.vesting_cliff_days || 0}</p>
                            <p className="text-sm text-muted-foreground">Cliff (Days)</p>
                          </div>
                          <div>
                            <p className="text-2xl font-bold">{project.vesting_duration_days || 0}</p>
                            <p className="text-sm text-muted-foreground">Duration (Days)</p>
                          </div>
                        </div>
                      </div>
                    }
                    
                    {project.liquidity_percent &&
                    <div className="p-4 rounded-lg border">
                        <h4 className="font-semibold mb-2 flex items-center gap-1">
                          Liquidity
                          <InfoTip>Percentage of raised funds that will be locked in a liquidity pool to ensure trading availability after launch.</InfoTip>
                        </h4>
                        <p className="text-muted-foreground">
                          {project.liquidity_percent}% of raised funds will be added to liquidity
                        </p>
                      </div>
                    }
                  </CardContent>
                </Card>
              </TabsContent>
              
              <TabsContent value="chart" className="mt-6">
                <LaunchpadChart
                  projectId={id || ''}
                    chainProjectId={project?.chain_project_id ?? undefined}
                  hardCap={project?.hard_cap || 0}
                  softCap={project?.soft_cap || 0}
                  currentRaised={effectiveRaised} />

              </TabsContent>

              <TabsContent value="contributors" className="mt-6">
                <ContributorsTable
                  projectId={id || ''}
                  chainProjectId={project?.chain_project_id ?? undefined}
                  tokenPrice={project?.token_price || 0}
                  tokenSymbol={project?.token_symbol || 'TOKEN'}
                />
              </TabsContent>
              
              {/* Creator Manage Tab */}
              {isCreator &&
              <TabsContent value="manage" className="mt-6 space-y-6">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg flex items-center gap-2">
                        <Star className="h-5 w-5 text-amber-500" />
                        Project Management
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {/* On-chain status */}
                      <div className="grid grid-cols-2 gap-4">
                        <div className="p-3 rounded-lg border">
                          <p className="text-xs text-muted-foreground">Chain Project ID</p>
                          <p className="font-bold text-lg">{hasChainId ? chainProjectId : <span className="text-yellow-500">Not Set</span>}</p>
                        </div>
                        <div className="p-3 rounded-lg border">
                          <p className="text-xs text-muted-foreground">Status</p>
                          <p className="font-bold text-lg capitalize">{project?.status}</p>
                        </div>
                        <div className="p-3 rounded-lg border">
                          <p className="text-xs text-muted-foreground">Token Address</p>
                          <p className="font-mono text-xs truncate">{project?.token_address || "Not deployed"}</p>
                        </div>
                        <div className="p-3 rounded-lg border">
                          <p className="text-xs text-muted-foreground">Escrow Address</p>
                          <p className="font-mono text-xs truncate">{project?.escrow_address || "Not set"}</p>
                        </div>
                      </div>

                      {/* Escrow balances (only if chain ID exists) */}
                      {hasChainId &&
                    <div className="p-4 rounded-lg border bg-muted/30">
                          <h4 className="font-semibold mb-3 flex items-center gap-2">
                            <Coins className="h-4 w-4 text-primary" />
                            Escrow Balances
                            <InfoTip>The escrow contract holds tokens for the presale. All required tokens must be deposited before the presale can be activated.</InfoTip>
                          </h4>
                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <p className="text-xs text-muted-foreground">Tokens Deposited</p>
                              <p className="font-bold">{Number(depositedTokens).toLocaleString()} {project?.token_symbol}</p>
                            </div>
                            <div>
                              <p className="text-xs text-muted-foreground">Required</p>
                              <p className="font-bold">{Number(requiredTokens).toLocaleString()} {project?.token_symbol}</p>
                            </div>
                          </div>
                          <Progress value={Number(requiredTokens) > 0 ? Number(depositedTokens) / Number(requiredTokens) * 100 : 0} className="h-2 mt-3" />
                          {tokensFullyDeposited ?
                      <p className="text-xs text-green-500 mt-2 flex items-center gap-1"><Check className="h-3 w-3" /> Fully deposited</p> :

                      <p className="text-xs text-yellow-500 mt-2 flex items-center gap-1"><AlertTriangle className="h-3 w-3" /> Tokens not fully deposited</p>
                      }
                        </div>
                    }

                      {/* Start Presale button - shown when on-chain status is PENDING */}
                      {hasChainId && onChainStatusPending && tokensFullyDeposited &&
                    <div className="p-4 rounded-lg border border-amber-500/30 bg-amber-500/5">
                          <h4 className="font-semibold mb-2 flex items-center gap-2 text-amber-500">
                            <Rocket className="h-4 w-4" />
                            Presale Not Active On-Chain
                            <InfoTip>The contract status is PENDING. You need to activate it so contributors can send funds.</InfoTip>
                          </h4>
                          <Button
                        onClick={handleStartPresale}
                        disabled={isStartingPresale}
                        className="w-full">

                            {isStartingPresale ?
                        <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Activating...</> :

                        <><Rocket className="h-4 w-4 mr-2" /> Start Presale On-Chain</>
                        }
                          </Button>
                        </div>
                    }

                      {/* Raise stats */}
                      <div className="p-4 rounded-lg border bg-muted/30">
                        <h4 className="font-semibold mb-3">Raise Summary</h4>
                        <div className="grid grid-cols-3 gap-4 text-center">
                          <div>
                            <p className="text-xl font-bold text-primary">{formatValue(effectiveRaised)} {projectCurrency}</p>
                            <p className="text-xs text-muted-foreground">Raised</p>
                          </div>
                          <div>
                            <p className="text-xl font-bold">{effectiveParticipants}</p>
                            <p className="text-xs text-muted-foreground">Participants</p>
                          </div>
                          <div>
                            <p className="text-xl font-bold">{effectiveProgress.toFixed(1)}%</p>
                            <p className="text-xs text-muted-foreground">Filled</p>
                          </div>
                        </div>
                      </div>

                      {/* Creator Withdraw Raised Funds */}
                      {hasChainId && isPresaleEnded && isFunded &&
                    <div className="p-4 rounded-lg border border-green-500/30 bg-green-500/5">
                          <h4 className="font-semibold mb-2 flex items-center gap-2 text-green-500">
                            <Coins className="h-4 w-4" />
                            Withdraw Raised Funds
                            <InfoTip>Withdraw the tokens raised during the presale (minus the liquidity portion). Only available after a successful presale.</InfoTip>
                          </h4>
                          <p className="text-sm text-muted-foreground mb-3">
                            Withdrawable: {formatValue(effectiveRaised * (1 - (project?.liquidity_percent || 0) / 100))} {projectCurrency}
                          </p>
                          <Button
                        onClick={handleWithdrawFunds}
                        disabled={isWithdrawing}
                        className="w-full">

                            {isWithdrawing ?
                        <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Withdrawing...</> :

                        <><Coins className="h-4 w-4 mr-2" /> Withdraw Funds</>
                        }
                          </Button>
                        </div>
                    }

                      {!hasChainId &&
                    <div className="p-4 rounded-lg border border-yellow-500/30 bg-yellow-500/5">
                          <h4 className="font-semibold mb-2 flex items-center gap-2 text-yellow-500">
                            <AlertTriangle className="h-4 w-4" />
                            Action Required
                            <InfoTip>The on-chain project ID is missing. Contact support to recover it from your creation transaction hash.</InfoTip>
                          </h4>
                        </div>
                    }
                    </CardContent>
                  </Card>
                </TabsContent>
              }
            </Tabs>
          </div>
          
          {/* Right - Contribution Widget */}
          <div className="space-y-6">
            {/* Creator: Missing Chain ID Warning */}
            {isCreator && !hasChainId &&
            <Card className="border-yellow-500/50 bg-yellow-500/5">
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-yellow-500" />
                    On-Chain Setup Incomplete
                    <InfoTip>The on-chain project ID wasn't saved during creation. Contact support or use the recovery process to link your project to the blockchain.</InfoTip>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="p-3 rounded-lg bg-muted/50 text-xs space-y-1">
                    <p className="font-medium text-foreground">Project Info:</p>
                    <p>DB ID: <code className="bg-muted px-1 rounded">{project?.id}</code></p>
                    <p>Status: <code className="bg-muted px-1 rounded">{project?.status}</code></p>
                    <p>Token: <code className="bg-muted px-1 rounded">{project?.token_address || "Not set"}</code></p>
                    <p>Chain Project ID: <code className="bg-muted px-1 rounded text-yellow-500">Missing</code></p>
                  </div>
                </CardContent>
              </Card>
            }

            {/* Creator Deposit Card */}
            {isCreator && chainProjectId !== undefined && chainProjectId !== null && !tokensFullyDeposited &&
            <Card className="border-primary/50" data-deposit-card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Coins className="h-5 w-5 text-primary" />
                    Deposit Tokens to Escrow
                    <InfoTip>You must deposit the full token amount into the escrow contract before the presale can accept contributions. This is a 2-step process: approve + deposit.</InfoTip>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="p-3 rounded-lg bg-muted/50 space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Required</span>
                      <span className="font-medium">{Number(requiredTokens).toLocaleString()} {project?.token_symbol}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Deposited</span>
                      <span className="font-medium">{Number(depositedTokens).toLocaleString()} {project?.token_symbol}</span>
                    </div>
                    <Progress value={Number(requiredTokens) > 0 ? Number(depositedTokens) / Number(requiredTokens) * 100 : 0} className="h-2" />
                  </div>
                  <Button
                  className="w-full"
                  size="lg"
                  onClick={handleDepositTokens}
                  disabled={approveLoading || depositLoading}>

                    {approveLoading ?
                  <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Approving...
                      </> :
                  depositLoading ?
                  <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Depositing...
                      </> :

                  <>
                        <Coins className="h-4 w-4 mr-2" />
                        Approve & Deposit Tokens
                      </>
                  }
                  </Button>
                </CardContent>
              </Card>
            }

            {/* Creator: Tokens Deposited Confirmation */}
            {isCreator && tokensFullyDeposited &&
            <Card className="border-green-500/30">
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 text-green-500">
                    <Check className="h-5 w-5" />
                    <span className="font-medium">Tokens deposited to escrow</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {Number(depositedTokens).toLocaleString()} {project?.token_symbol} ready for presale
                  </p>
                </CardContent>
              </Card>
            }

            {/* Degen Mode: Pool Creation & Liquidity */}
            {project.mode === "DEGEN" && project.token_address && (
              <DegenPoolCreate
                tokenAddress={project.token_address}
                tokenSymbol={project.token_symbol || "TOKEN"}
                tokenName={project.token_name || project.token_symbol || "TOKEN"}
                isCreator={!!isCreator}
              />
            )}

            <Card className="sticky top-4">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  Contribute
                  <InfoTip>Send tokens to participate in this presale. You'll receive project tokens proportional to your contribution.</InfoTip>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Transaction Progress */}
                {activeAction &&
                <TransactionProgress
                  isPending={isTransactionPending}
                  isConfirming={isTransactionConfirming}
                  isSuccess={transactionSuccess}
                  hash={transactionHash}
                  label={txProgressLabel}
                  onComplete={() => setActiveAction(null)} />

                }
                {project.status === "live" ?
                <>
                    {isConnected ?
                  <>
                        {/* Payment Method Toggle — USDT swap only available on Gravity */}
                        {!isMonadProject && (
                        <div className="flex gap-2 mb-3">
                          <Button
                            variant={paymentMethod === 'G' ? 'default' : 'outline'}
                            size="sm"
                            className="flex-1"
                            onClick={() => { setPaymentMethod('G'); usdtContribute.reset(); }}>
                            <img src={gravityLogo} alt="G" className="h-4 w-4 rounded-full mr-1" /> Pay with {projectCurrency}
                          </Button>
                          <Button
                            variant={paymentMethod === 'USDT' ? 'default' : 'outline'}
                            size="sm"
                            className="flex-1"
                            onClick={() => setPaymentMethod('USDT')}>
                            <img src={usdtLogo} alt="USDT" className="h-4 w-4 rounded-full mr-1" /> Pay with USDT
                          </Button>
                        </div>
                        )}

                        <div className="space-y-2">
                          <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">
                              {paymentMethod === 'USDT' ? 'USDT amount to spend' : `Amount (${projectCurrency})`}
                            </span>
                            <span className="text-muted-foreground">
                              {paymentMethod === 'G' ? `Min: ${project.min_contribution} / Max: ${project.max_contribution || "∞"}` : ''}
                            </span>
                          </div>
                          <Input
                            type="number"
                            placeholder={paymentMethod === 'USDT' ? "Enter USDT amount" : `Enter amount in ${projectCurrency}`}
                            value={contributionAmount}
                            onChange={(e) => {
                              setContributionAmount(e.target.value);
                              setIsExternalTokenApproved(false); // Reset approval when amount changes
                              if (paymentMethod === 'USDT') usdtContribute.reset();
                            }}
                            min={paymentMethod === 'G' ? project.min_contribution : undefined}
                            max={paymentMethod === 'G' ? (project.max_contribution || undefined) : undefined}
                            disabled={isContributing || usdtContribute.isActive} />

                          {contributionAmount && paymentMethod === 'G' && (
                            <div className="space-y-0.5">
                              <p className="text-sm text-muted-foreground">
                                You'll receive ~{formatValue(Number(contributionAmount) / project.token_price)} {project.token_symbol}
                              </p>
                              <UsdEquivalent amount={contributionAmount} tokenPriceUsd={gPrice} size="xs" />
                            </div>
                          )}
                          {contributionAmount && paymentMethod === 'USDT' && !usdtContribute.quote && !usdtContribute.isActive && (
                            <p className="text-xs text-muted-foreground">
                              Click contribute to get a swap quote and see estimated G received.
                            </p>
                          )}

                          {/* USDT Quote Preview */}
                          {paymentMethod === 'USDT' && usdtContribute.quote && (
                            <div className="p-3 rounded-lg border border-primary/30 bg-primary/5 space-y-1">
                              <p className="text-sm font-medium">USDT Swap Quote</p>
                              <div className="flex justify-between text-xs text-muted-foreground">
                                <span>You pay:</span>
                                <span className="font-semibold text-foreground">{usdtContribute.quote.usdtAmount} USDT</span>
                              </div>
                              <div className="flex justify-between text-xs text-muted-foreground">
                                <span>Estimated G received:</span>
                                <span>~{usdtContribute.quote.estimatedG} G</span>
                              </div>
                              <div className="flex justify-between text-xs text-muted-foreground">
                                <span>Min. G (after slippage):</span>
                                <span>{usdtContribute.quote.minG} G</span>
                              </div>
                              <div className="flex justify-between text-xs text-muted-foreground">
                                <span>Gas cost:</span>
                                <span>~${usdtContribute.quote.gasCostUSD}</span>
                              </div>
                            </div>
                          )}

                          {/* USDT Step Progress */}
                          {paymentMethod === 'USDT' && usdtContribute.isActive && (
                            <div className="p-3 rounded-lg border border-primary/30 bg-primary/5 space-y-2">
                              <p className="text-sm font-semibold flex items-center gap-2">
                                <Loader2 className="h-3 w-3 animate-spin" />
                                {usdtContribute.step === 'quoting' && 'Getting swap quote...'}
                                {usdtContribute.step === 'approving' && 'Approving USDT spend...'}
                                {usdtContribute.step === 'swapping' && 'Swapping USDT → G via LI.FI...'}
                                {usdtContribute.step === 'contributing' && 'Contributing G to presale...'}
                              </p>
                              <div className="flex gap-1">
                                {['approving', 'swapping', 'contributing'].map((s, i) => (
                                  <div
                                    key={s}
                                    className={cn(
                                      "h-1 flex-1 rounded-full",
                                      ['approving', 'swapping', 'contributing'].indexOf(usdtContribute.step) >= i
                                        ? "bg-primary"
                                        : "bg-muted"
                                    )}
                                  />
                                ))}
                              </div>
                            </div>
                          )}

                          {/* USDT Error */}
                          {paymentMethod === 'USDT' && usdtContribute.error && (
                            <p className="text-sm text-destructive">{usdtContribute.error}</p>
                          )}
                        </div>

                        {/* External Token Approval Section */}
                        {onChainProject?.isExternalToken && paymentMethod === 'G' && (
                          <div className="space-y-2">
                            {!isExternalTokenApproved ? (
                              <div className="p-3 rounded-lg border border-amber-500/30 bg-amber-500/5">
                                <p className="text-sm text-amber-600 mb-2">
                                  External token detected. You need to approve the tokens before contributing.
                                </p>
                                <Button
                                  className="w-full"
                                  size="sm"
                                  variant="outline"
                                  onClick={handleApproveExternalToken}
                                  disabled={externalTokenApprovalLoading || !contributionAmount || Number(contributionAmount) <= 0}>
                                  {externalTokenApprovalLoading ? (
                                    <>
                                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                      Approving {contributionAmount} {onChainProject.externalTokenSymbol || 'tokens'}...
                                    </>
                                  ) : (
                                    <>
                                      <Check className="h-4 w-4 mr-2" />
                                      Approve {contributionAmount} {onChainProject.externalTokenSymbol || 'tokens'}
                                    </>
                                  )}
                                </Button>
                              </div>
                            ) : (
                              <div className="p-2 rounded-lg border border-green-500/30 bg-green-500/5 flex items-center gap-2">
                                <Check className="h-4 w-4 text-green-600" />
                                <p className="text-xs text-green-600">Tokens approved ✓</p>
                              </div>
                            )}
                          </div>
                        )}
                        
                        <Button
                          className="w-full"
                          size="lg"
                          onClick={handleContribute}
                          disabled={
                            isContributing || 
                            usdtContribute.isActive || 
                            !contributionAmount || 
                            Number(contributionAmount) <= 0 || 
                            !hasChainId ||
                            (onChainProject?.isExternalToken && paymentMethod === 'G' && !isExternalTokenApproved)
                          }>
                          {isContributing || usdtContribute.isActive ? (
                            <>
                              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                              {paymentMethod === 'USDT' ? 'Processing USDT...' : 'Contributing...'}
                            </>
                          ) : (
                            <>
                              <Rocket className="h-4 w-4 mr-2" />
                              {paymentMethod === 'USDT' ? 'Contribute with USDT' : 'Contribute'}
                            </>
                          )}
                        </Button>
                        
                        {/* User's contribution from database */}
                        {userContribution &&
                    <div className="p-3 rounded-lg bg-primary/10 border border-primary/30">
                            <p className="text-sm font-medium">Your Contribution</p>
                            <p className="text-lg font-bold">{userContribution.amount} {projectCurrency}</p>
                            <p className="text-xs text-muted-foreground">
                              ≈ {formatValue(userContribution.tokens_allocated)} {project.token_symbol}
                            </p>
                          </div>
                    }
                        
                        {/* On-chain contribution info */}
                        {onChainContribution && onChainContribution > 0n &&
                    <div className="p-3 rounded-lg bg-green-500/10 border border-green-500/30">
                            <p className="text-sm font-medium text-green-400">On-chain Contribution</p>
                            <p className="text-lg font-bold">{(Number(onChainContribution) / 1e18).toFixed(4)} {projectCurrency}</p>
                          </div>
                    }

                        {/* Cross-chain contribution — works for any project chain */}
                        {hasChainId && (
                          <CrossChainContribute
                            chainProjectId={Number(chainProjectId)}
                            destChainId={projectChainId}
                            minContribution={project.min_contribution}
                            maxContribution={project.max_contribution}
                            disabled={!isConnected}
                          />
                        )}
                      </> :

                  <div className="text-center py-6">
                        <p className="text-muted-foreground mb-4">Connect wallet to contribute</p>
                        <WalletSwitcher variant="default" />
                      </div>
                  }
                  </> :
                project.status === "upcoming" ?
                <div className="text-center py-6">
                    <Clock className="h-12 w-12 text-primary mx-auto mb-3" />
                    <p className="font-semibold">Sale Not Started</p>
                    <p className="text-sm text-muted-foreground">
                      {project.start_time ?
                    `Starts ${formatDistanceToNow(new Date(project.start_time), { addSuffix: true })}` :
                    "Start time TBA"
                    }
                    </p>
                  </div> :

                <div className="space-y-4">
                    {/* Sale Ended Status */}
                    <div className="text-center py-4">
                      {isFunded ?
                    <>
                          <Check className="h-12 w-12 text-green-500 mx-auto mb-3" />
                          <p className="font-semibold text-green-500">Successfully Funded!</p>
                        </> :

                    <>
                          <AlertTriangle className="h-12 w-12 text-yellow-500 mx-auto mb-3" />
                          <p className="font-semibold text-yellow-500">Funding Goal Not Reached</p>
                        </>
                    }
                      <p className="text-sm text-muted-foreground">
                        Final raise: {formatValue(effectiveRaised)} {projectCurrency}
                      </p>
                    </div>
                    
                    {/* Finalize Presale — any connected user can finalize */}
                    {isConnected && needsFinalization && hasChainId &&
                  <div className="space-y-3">
                        <Separator />
                        <div className="p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/30">
                          <p className="text-sm text-yellow-500 mb-2">
                            This presale has ended but hasn't been finalized on-chain yet. Finalize it to enable {isFunded ? 'token claims' : 'refunds'}.
                          </p>
                          <Button
                            className="w-full"
                            size="lg"
                            variant="outline"
                            onClick={handleFinalize}
                            disabled={isFinalizing}>
                            {isFinalizing ?
                              <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                Finalizing...
                              </> :
                              <>
                                <Check className="h-4 w-4 mr-2" />
                                Finalize Presale
                              </>
                            }
                          </Button>
                        </div>
                      </div>
                    }

                    {/* Claim/Refund Actions */}
                    {isConnected && onChainContribution && onChainContribution > 0n && !needsFinalization &&
                  <div className="space-y-3">
                        <Separator />
                        <div className="p-3 rounded-lg bg-muted/50">
                          <p className="text-sm font-medium mb-1">Your Contribution</p>
                          <p className="text-lg font-bold">{(Number(onChainContribution) / 1e18).toFixed(4)} {projectCurrency}</p>
                        </div>
                        
                        {canClaim &&
                    <Button
                      className="w-full"
                      size="lg"
                      onClick={handleClaim}
                      disabled={isClaiming}>
                            {isClaiming ?
                      <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                Claiming...
                              </> :
                      <>
                                <Gift className="h-4 w-4 mr-2" />
                                Claim Tokens
                              </>
                      }
                          </Button>
                    }
                        
                        {canRefund &&
                    <Button
                      className="w-full"
                      size="lg"
                      variant="destructive"
                      onClick={handleRefund}
                      disabled={isRefunding}>
                            {isRefunding ?
                      <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                Processing Refund...
                              </> :
                      <>
                                <RefreshCw className="h-4 w-4 mr-2" />
                                Claim Refund ({(Number(onChainContribution) / 1e18).toFixed(4)} {projectCurrency})
                              </>
                      }
                          </Button>
                    }

                        {/* Already refunded state */}
                        {isFailed && onChainContribution > 0n && onChainRefunded &&
                          <div className="p-3 rounded-lg bg-green-500/10 border border-green-500/30 text-center">
                            <Check className="h-5 w-5 text-green-500 mx-auto mb-1" />
                            <p className="text-sm font-medium text-green-500">Refund Already Claimed</p>
                            <p className="text-xs text-muted-foreground">Your contribution has been refunded.</p>
                          </div>
                        }

                        {/* Waiting for finalization message for contributors */}
                        {needsFinalization && onChainContribution > 0n &&
                          <div className="p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/30 text-center">
                            <Clock className="h-5 w-5 text-yellow-500 mx-auto mb-1" />
                            <p className="text-sm font-medium text-yellow-500">Awaiting Finalization</p>
                            <p className="text-xs text-muted-foreground">
                              The presale must be finalized before you can {isFunded ? 'claim tokens' : 'request a refund'}.
                            </p>
                          </div>
                        }
                      </div>
                  }
                  </div>
                }
                
                <Separator />
                
                {/* Token Contract */}
                {project.token_address &&
                <div>
                    <p className="text-sm text-muted-foreground mb-2">Token Contract</p>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 bg-muted px-3 py-2 rounded text-xs truncate">
                        {project.token_address}
                      </code>
                      <Button
                      variant="outline"
                      size="sm"
                      onClick={() => copyToClipboard(project.token_address!)}>

                        <Copy className="h-3 w-3" />
                      </Button>
                      <Button variant="outline" size="sm" asChild>
                        <a
                        href={`${projectExplorerBase}/address/${project.token_address}`}
                        target="_blank"
                        rel="noopener noreferrer">

                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </Button>
                    </div>
                  </div>
                }
              </CardContent>
            </Card>
            
            {/* Safety Tips */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-yellow-500" />
                  Safety
                  <InfoTip side="left">
                    Always do your own research (DYOR). Check the team's background & KYC status. Review tokenomics and vesting schedules. Never invest more than you can afford to lose.
                  </InfoTip>
                </CardTitle>
              </CardHeader>
            </Card>
          </div>
        </div>
      </div>
      
      <Footer />
    </div>);

};

export default LaunchpadProjectDetail;