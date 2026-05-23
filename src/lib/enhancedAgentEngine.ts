/**
 * Enhanced Agent Engine — thin wrapper that delegates to the local agent engine.
 * (Legacy implementation queried tables that no longer match the schema; rewritten
 * to keep types clean while preserving the import surface used by LumioAI.tsx.)
 */
import type { AIAction } from '@/hooks/useAIActions';

interface AgentResponse {
  reply: string;
  actions?: Partial<AIAction>[];
  images?: { id: number; svg: string }[];
  metadata?: Record<string, unknown>[];
  workflowHint?: string;
}

export async function generateEnhancedResponse(
  userMessage: string,
  walletAddress?: string
): Promise<AgentResponse> {
  const { generateLocalResponse } = await import('./localAgentEngine');
  return generateLocalResponse(userMessage, walletAddress) as Promise<AgentResponse>;
}
