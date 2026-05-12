import { gravityChain, monadChain } from './chains';
import { getQuickSwapConfigForChain } from './contracts';

export { getQuickSwapConfigForChain };

export const QUICKSWAP_ABI = [
  // ── Reads
  { inputs: [], name: 'owner', outputs: [{ name: '', type: 'address' }], stateMutability: 'view', type: 'function' },
  { inputs: [], name: 'treasury', outputs: [{ name: '', type: 'address' }], stateMutability: 'view', type: 'function' },
  { inputs: [], name: 'swapFeeBps', outputs: [{ name: '', type: 'uint256' }], stateMutability: 'view', type: 'function' },
  { inputs: [], name: 'protocolFeeShareBps', outputs: [{ name: '', type: 'uint256' }], stateMutability: 'view', type: 'function' },
  { inputs: [], name: 'paused', outputs: [{ name: '', type: 'bool' }], stateMutability: 'view', type: 'function' },
  { inputs: [], name: 'pairCount', outputs: [{ name: '', type: 'uint256' }], stateMutability: 'view', type: 'function' },
  { inputs: [{ name: '', type: 'address' }], name: 'allowedStable', outputs: [{ name: '', type: 'bool' }], stateMutability: 'view', type: 'function' },
  { inputs: [{ name: '', type: 'address' }], name: 'listingAdmin', outputs: [{ name: '', type: 'bool' }], stateMutability: 'view', type: 'function' },
  {
    inputs: [{ name: 'offset', type: 'uint256' }, { name: 'limit', type: 'uint256' }],
    name: 'getPairsPaginated',
    outputs: [
      {
        components: [
          { name: 'token', type: 'address' },
          { name: 'stable', type: 'address' },
          { name: 'reserveToken', type: 'uint256' },
          { name: 'reserveStable', type: 'uint256' },
          { name: 'totalShares', type: 'uint256' },
          { name: 'active', type: 'bool' },
          { name: 'creator', type: 'address' },
          { name: 'createdAt', type: 'uint256' },
        ],
        name: 'result',
        type: 'tuple[]',
      },
      { name: 'ids', type: 'bytes32[]' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  // ── Writes
  { inputs: [{ name: 'stable', type: 'address' }, { name: 'allowed', type: 'bool' }], name: 'setAllowedStable', outputs: [], stateMutability: 'nonpayable', type: 'function' },
  { inputs: [{ name: 'admin', type: 'address' }, { name: 'allowed', type: 'bool' }], name: 'setListingAdmin', outputs: [], stateMutability: 'nonpayable', type: 'function' },
  { inputs: [{ name: '_swapFeeBps', type: 'uint256' }, { name: '_protocolShareBps', type: 'uint256' }], name: 'setSwapFee', outputs: [], stateMutability: 'nonpayable', type: 'function' },
  { inputs: [{ name: '_treasury', type: 'address' }], name: 'setTreasury', outputs: [], stateMutability: 'nonpayable', type: 'function' },
  { inputs: [], name: 'pause', outputs: [], stateMutability: 'nonpayable', type: 'function' },
  { inputs: [], name: 'unpause', outputs: [], stateMutability: 'nonpayable', type: 'function' },
  { inputs: [{ name: 'pairId', type: 'bytes32' }], name: 'deactivatePair', outputs: [], stateMutability: 'nonpayable', type: 'function' },
  {
    inputs: [
      { name: 'token', type: 'address' },
      { name: 'stable', type: 'address' },
      { name: 'tokenAmount', type: 'uint256' },
      { name: 'stableAmount', type: 'uint256' },
    ],
    name: 'createPair',
    outputs: [{ name: 'pairId', type: 'bytes32' }],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [
      { name: 'pairId', type: 'bytes32' },
      { name: 'tokenAmount', type: 'uint256' },
      { name: 'maxStableAmount', type: 'uint256' },
    ],
    name: 'addLiquidity',
    outputs: [{ name: 'stableUsed', type: 'uint256' }, { name: 'sharesMinted', type: 'uint256' }],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  { inputs: [{ name: 'pairId', type: 'bytes32' }, { name: 'shareAmount', type: 'uint256' }], name: 'removeLiquidity', outputs: [{ name: 'tokenOut', type: 'uint256' }, { name: 'stableOut', type: 'uint256' }], stateMutability: 'nonpayable', type: 'function' },
] as const;

export const SUPPORTED_QUICKSWAP_CHAINS = [gravityChain.id, monadChain.id] as const;
