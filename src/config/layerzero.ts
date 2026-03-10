/**
 * LayerZero V2 configuration for cross-chain OFT operations.
 * Reference: https://docs.layerzero.network/v2/deployments/chains/gravity
 */

// ============================================================
// LAYERZERO ENDPOINT & CHAIN CONFIGS
// ============================================================

export const LZ_ENDPOINTS = {
  gravity: {
    chainId: 1625,
    eid: 30294,
    endpointV2: '0x1a44076050125825900e736c501f859c50fE728c' as `0x${string}`,
    sendUln302: '0xe1844c5D63a9543023008D332Bd3d2e6f1FE1043' as `0x${string}`,
    receiveUln302: '0x2367325334447C5E1E0f1b3a6fB947b262F58312' as `0x${string}`,
    executor: '0xcCE466a522984415bC91338c232d98869193D46e' as `0x${string}`,
    dvns: {
      layerZeroLabs: '0x9c061c9a4782294eef65ef28cb88233a987f4bdd' as `0x${string}`,
      nethermind: '0x4b92bc2a7d681bf5230472c80d92acfe9a6b9435' as `0x${string}`,
      stargate: '0x70bf42c69173d6e33b834f59630dac592c70b369' as `0x${string}`,
    },
  },
  base: {
    chainId: 8453,
    eid: 30184,
    endpointV2: '0x1a44076050125825900e736c501f859c50fE728c' as `0x${string}`,
  },
  ethereum: {
    chainId: 1,
    eid: 30101,
    endpointV2: '0x1a44076050125825900e736c501f859c50fE728c' as `0x${string}`,
  },
  arbitrum: {
    chainId: 42161,
    eid: 30110,
    endpointV2: '0x1a44076050125825900e736c501f859c50fE728c' as `0x${string}`,
  },
  polygon: {
    chainId: 137,
    eid: 30109,
    endpointV2: '0x1a44076050125825900e736c501f859c50fE728c' as `0x${string}`,
  },
  avalanche: {
    chainId: 43114,
    eid: 30106,
    endpointV2: '0x1a44076050125825900e736c501f859c50fE728c' as `0x${string}`,
  },
  bnb: {
    chainId: 56,
    eid: 30102,
    endpointV2: '0x1a44076050125825900e736c501f859c50fE728c' as `0x${string}`,
  },
  optimism: {
    chainId: 10,
    eid: 30111,
    endpointV2: '0x1a44076050125825900e736c501f859c50fE728c' as `0x${string}`,
  },
  monad: {
    chainId: 143,
    eid: 30390,
    endpointV2: '0x6F475642a6e85809B1c36Fa62763669b1b48DD5B' as `0x${string}`,
    sendUln302: '0xC39161c743D0307EB9BCc9FEF03eeb9Dc4802de7' as `0x${string}`,
    receiveUln302: '0xe1844c5D63a9543023008D332Bd3d2e6f1FE1043' as `0x${string}`,
    executor: '0x4208D6E27538189bB48E603D6123A94b8Abe0A0b' as `0x${string}`,
  },
} as const;

// Supported destination chains for the UI
export const LZ_DESTINATION_CHAINS = [
  { name: 'Base', eid: LZ_ENDPOINTS.base.eid, chainId: LZ_ENDPOINTS.base.chainId },
  { name: 'Ethereum', eid: LZ_ENDPOINTS.ethereum.eid, chainId: LZ_ENDPOINTS.ethereum.chainId },
  { name: 'Arbitrum', eid: LZ_ENDPOINTS.arbitrum.eid, chainId: LZ_ENDPOINTS.arbitrum.chainId },
  { name: 'Polygon', eid: LZ_ENDPOINTS.polygon.eid, chainId: LZ_ENDPOINTS.polygon.chainId },
  { name: 'Avalanche', eid: LZ_ENDPOINTS.avalanche.eid, chainId: LZ_ENDPOINTS.avalanche.chainId },
  { name: 'BNB Chain', eid: LZ_ENDPOINTS.bnb.eid, chainId: LZ_ENDPOINTS.bnb.chainId },
  { name: 'Optimism', eid: LZ_ENDPOINTS.optimism.eid, chainId: LZ_ENDPOINTS.optimism.chainId },
  { name: 'Monad', eid: LZ_ENDPOINTS.monad.eid, chainId: LZ_ENDPOINTS.monad.chainId },
] as const;

// ============================================================
// OFT CONTRACT ABI (LumioOFTToken)
// ============================================================

export const LUMIO_OFT_ABI = [
  // ERC20
  {
    inputs: [{ name: 'account', type: 'address' }],
    name: 'balanceOf',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'name',
    outputs: [{ name: '', type: 'string' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'symbol',
    outputs: [{ name: '', type: 'string' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'decimals',
    outputs: [{ name: '', type: 'uint8' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'totalSupply',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  // OFT quoteSend
  {
    inputs: [
      {
        name: '_sendParam',
        type: 'tuple',
        components: [
          { name: 'dstEid', type: 'uint32' },
          { name: 'to', type: 'bytes32' },
          { name: 'amountLD', type: 'uint256' },
          { name: 'minAmountLD', type: 'uint256' },
          { name: 'extraOptions', type: 'bytes' },
          { name: 'composeMsg', type: 'bytes' },
          { name: 'oftCmd', type: 'bytes' },
        ],
      },
      { name: '_payInLzToken', type: 'bool' },
    ],
    name: 'quoteSend',
    outputs: [
      {
        name: 'fee',
        type: 'tuple',
        components: [
          { name: 'nativeFee', type: 'uint256' },
          { name: 'lzTokenFee', type: 'uint256' },
        ],
      },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  // OFT send
  {
    inputs: [
      {
        name: '_sendParam',
        type: 'tuple',
        components: [
          { name: 'dstEid', type: 'uint32' },
          { name: 'to', type: 'bytes32' },
          { name: 'amountLD', type: 'uint256' },
          { name: 'minAmountLD', type: 'uint256' },
          { name: 'extraOptions', type: 'bytes' },
          { name: 'composeMsg', type: 'bytes' },
          { name: 'oftCmd', type: 'bytes' },
        ],
      },
      {
        name: '_fee',
        type: 'tuple',
        components: [
          { name: 'nativeFee', type: 'uint256' },
          { name: 'lzTokenFee', type: 'uint256' },
        ],
      },
      { name: '_refundAddress', type: 'address' },
    ],
    name: 'send',
    outputs: [
      {
        name: 'receipt',
        type: 'tuple',
        components: [
          { name: 'guid', type: 'bytes32' },
          { name: 'nonce', type: 'uint64' },
          {
            name: 'fee',
            type: 'tuple',
            components: [
              { name: 'nativeFee', type: 'uint256' },
              { name: 'lzTokenFee', type: 'uint256' },
            ],
          },
        ],
      },
    ],
    stateMutability: 'payable',
    type: 'function',
  },
  // Peer management
  {
    inputs: [{ name: '_eid', type: 'uint32' }],
    name: 'peers',
    outputs: [{ name: '', type: 'bytes32' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: '_eid', type: 'uint32' }],
    name: 'isPeerSet',
    outputs: [{ name: '', type: 'bool' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [
      { name: '_eid', type: 'uint32' },
      { name: '_peer', type: 'bytes32' },
    ],
    name: 'setPeer',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  // Rate limit
  {
    inputs: [{ name: '_eid', type: 'uint32' }],
    name: 'getRateLimitRemaining',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  // Helpers
  {
    inputs: [{ name: '_addr', type: 'address' }],
    name: 'addressToBytes32',
    outputs: [{ name: '', type: 'bytes32' }],
    stateMutability: 'pure',
    type: 'function',
  },
  // Events
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'guid', type: 'bytes32' },
      { indexed: true, name: 'dstEid', type: 'uint32' },
      { indexed: true, name: 'from', type: 'address' },
      { name: 'amountSentLD', type: 'uint256' },
      { name: 'amountReceivedLD', type: 'uint256' },
    ],
    name: 'OFTSent',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'guid', type: 'bytes32' },
      { indexed: true, name: 'srcEid', type: 'uint32' },
      { indexed: true, name: 'to', type: 'address' },
      { name: 'amountReceivedLD', type: 'uint256' },
    ],
    name: 'OFTReceived',
    type: 'event',
  },
] as const;
