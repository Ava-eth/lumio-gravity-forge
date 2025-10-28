import { useWallet } from '@/hooks/useWallet';
import { useAdminPrivileges } from '@/hooks/useAdminPrivileges';
import { SupportTicketDialog } from '@/components/support/SupportTicketDialog';

export function ChatBubble() {
  const { isConnected } = useWallet();
  const { isAdmin } = useAdminPrivileges();

  // Hide chat bubble for admins - they use the admin panel instead
  // Also hide if wallet not connected
  if (!isConnected || isAdmin) return null;

  return (
    <div className="fixed bottom-6 right-6 z-[9999]">
      <SupportTicketDialog />
    </div>
  );
}
