import { useState, useEffect, useCallback } from "react";
import { usePublicClient, useAccount } from "wagmi";
import { createPublicClient, http, parseAbiItem } from "viem";
import { resolveUrl } from "@/lib/ipfs-resolver";
import { supabase } from "@/integrations/supabase/client";
import { monadChain } from "@/config/chains";

const DEBUG = import.meta.env.DEV && false;

interface NFT {
  contractAddress: string;
  tokenId: string;
  name?: string;
  image?: string;
  collectionName?: string;
  standard: "ERC721" | "ERC1155";
  balance?: string;
}

interface PaginatedResult {
  nfts: NFT[];
  hasMore: boolean;
  totalDiscovered: number;
  loading: boolean;
  error: string | null;
  loadNextPage: () => void;
  currentPage: number;
}

const ERC721_ABI = [
  {
    inputs: [{ name: "tokenId", type: "uint256" }],
    name: "ownerOf",
    outputs: [{ name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "tokenId", type: "uint256" }],
    name: "tokenURI",
    outputs: [{ name: "", type: "string" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "name",
    outputs: [{ name: "", type: "string" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "owner", type: "address" }],
    name: "balanceOf",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "owner", type: "address" }, { name: "index", type: "uint256" }],
    name: "tokenOfOwnerByIndex",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
] as const;

// Known Gravity NFT contracts
const KNOWN_GRAVITY_CONTRACTS: `0x${string}`[] = [
  '0xcbe29f1a6685a90f68552988898baebb59ea4374',
  '0xf6b77432899d5c9c988c46742b2af9eb34352be3',
  '0x7b64d4cc248fd06b95899a9b74c3ec27cb2d94c0',
  '0xca87f1f30fe4636b885401b301256cccf5912516',
  '0x509badc4abe2d2e442d5c258123b55c7fc27481d',
  '0xfeeac5b657ad731d90d13dcd8f300607e6314433',
  '0xf61e4ccc7220073e197a4d75dd96f9c9ea23ee32',
  '0xefd9010fc626fc47fc8f291dcda7b2f486a59d6d',
  '0x474e8e9f3ca66ebd6338f70482a32f212d27efba',
  '0x7a6d4b0fdc6613f419233fd8a2181fd56700bc3e',
  '0x0db8e3fce764f45e828ef9eb47ac76d6b456a214',
  '0x4fa716c2bf5eb2ed2464f5cde11cee9ebf77f694',
  '0x529e680ed9042765d1d3b306934193b7c6e8a924',
  '0x74316de712d9db0eb8c2f247ff7689154def6c7b',
  '0x46874edd92d5a33216fe2e151759ead76ff43747',
  '0xed4ee325b1bbf7d7dd3fcf13ab2a61dfdbb71050',
  '0xafa5f9313f1f2b599173f24807a882f498be118c',
  '0x00000000001594c61dd8a6804da9ab58ed2483ce',
  '0x00bcb8ec3d1f7750d3d2f9b437548374c7e255f8',
  '0x018470be472806b13cd5ef665b568fc2453fd533',
  '0x03d6e49748eb7d6cfb66b017b689d8257b45939a',
  '0x04de38603608913e9f0ff70146e0f0caf0043cc4',
  '0x05bc6a6e832c344c55928952ac722d2901640c05',
  '0x05c04fb213e622c446f738178ef823fcb9898271',
  '0x06fabd02d5eba0aa745dd9c602fd3da53cf71a44',
  '0x0748437118e4010c3f79dc684470b3ff98fba589',
  '0x08aaa543ba506dd3a45980e73bef3486cca03b40',
  '0x09dc64c395f05ccc26d1dc210b6403a56bf77471',
  '0x0a081bb118f977b8616645e1c2cca4061a90a17a',
  '0x0ae6516f0a0b430452e384f3f2f7d120d59785f4',
  '0x0b95445b8d9b65454d316341e97e09554bd771e1',
  '0x0c5559f2fa6fd815c613c4f60b4cb05717865df7',
  '0x0ce662f8634cc1df5d95f72ebc98996bd67b7581',
  '0x0cfa5fee7f49ec948743b4ea7c07f51f116e30d8',
  '0x0f7b026e7e8b45b439a8726d832642cb2848223a',
  '0x0f90b0ec6d563d06433bd41bb45dc0a64a358a61',
  '0x143dd8debf864911440d0038dea7adba85ab48ab',
  '0x15ec955a2f08673ae78df81f2a89c34c912fe759',
  '0x17809f85f2a610282fb8586eabf9b78e364c5d67',
  '0x184f8f54065f37c440fcc08ac1dead156d92ee83',
  '0x18ca7afbd9c3bf718416e0cd4356eee06f9f5dd4',
  '0x19640236664317c6e47fd09e2ce8194034777c3c',
  '0x197200c3cb9d6a61dec782cfb1e0bbc9b947915e',
  '0x19b5c43f68330ff1b867e10856b1dda22e3017db',
  '0x19b683a2f45012318d9b2ae1280d68d3ec54d663',
  '0x1ad52809d7f0690b486e9771ec0bf8343475ed4e',
  '0x1b472e29a2688a27618c05dab79b8776164d8969',
  '0x1b8d207857d2757a6f2d75b27f5cdd9879dd3eab',
  '0x1ca5a18f991d8ab5d23b69115c3d2a9e874d0a3e',
  '0x1f2e8f4a4830f4d4d0493d9552b712e207286b3e',
  '0x22421992b8693349945c24a2a55f9a57a397aa59',
  '0x23f94d8604c302c666ff61279e8b57cdbcee4d3e',
  '0x2707a4ff8b3d05a88b4dd28511a5609c876ca824',
  '0x2747ad9ec7c9fabc61f832491ec8c3f85bd8bc45',
  '0x27c8e391a8c98f2b6f55f6e9e4a6305b480f1b19',
  '0x284f30cc85f3c87a7adaf748d32e2202cf3a0088',
  '0x2875900b23bd5c3ae756b366ad48304c93a6b899',
  '0x2c9a7aff2f18244e5b645725da75f247513a5ba9',
  '0x2ce653562a39f667a69b4fa5fbfdced36b8a7a5f',
  '0x302028a5250515e28eaea7eb9c9df73a0cd293ef',
  '0x304c51283d706be295a1f1c764817b6fb2003d6f',
  '0x30a4bd5b1a9e9c0d80e9a45ef486bc1f1bc8e230',
  '0x34fa179965be9cf9e24b9d0b9ff2112961f934c2',
  '0x360c8b4429c4f998822e936b896c84ee7707292c',
  '0x36944be51fa9a2cca5a0722a1b7b27e9acef3b55',
  '0x369b0290726fb46a90038104b991e7a5e5f9b483',
  '0x37af67b341405a278806bb078ec93a0bcc4db3ef',
  '0x38eb34f838b2c4e2a8024e97d1ecb20047d17f03',
  '0x3a0472a13cd272f807347a741f18b19209527b79',
  '0x3ae866d2443c5d531fce5e7e0969b0b00c8ef770',
  '0x3d2ef87cb4ca0276f88937dba61df41f711c16a0',
  '0x3d5734643c831ed0c81bd68e69860dedf97c8f4f',
  '0x3e962a075d9f3b3c02739b8c59778260284f9ba9',
  '0x3ec11fc2feafd9ee6a6a1809b454a854e77ea7cf',
  '0x412b48ba757fa4b3a4366886dfa982ff65ead8d0',
  '0x428ed7d0a2c5b4dc6e3e4d96823cb56f1b4cb6df',
  '0x44f4e5353b045be3b3875e467e85d71547e54180',
  '0x45e9363f2c0dc270d95237f87a4bfa73c95346f3',
  '0x4676aa965b4c31be8d1726c56519093a52353624',
  '0x46874edd92d5a33216fe2e151759ead76ff43747',
  '0x46c9fb831184e17b99e8a93dcadc973d15fd664a',
  '0x474e8e9f3ca66ebd6338f70482a32f212d27efba',
  '0x483e4e2e8a5d1fb863867bf35189dcb0af6a94a5',
  '0x4aa0f75b4c26f08a6e1d26be3707485b7dc06207',
  '0x4acbdad21d53a94693cb856d2ebd5fb8a08dec24',
  '0x4b5785824fad78ade10562548932a4242f3f6284',
  '0x4bab14134448e45c0dd6045d499b5560f7ac1163',
  '0x4d3144b5a428abf390b9adfee4b9ebfb934e7788',
  '0x5053372a37431f83ef1071fe42c2ebfff9cc4ff6',
  '0x50590687b1a80200f916c682ac2d0771995f6aae',
  '0x529e680ed9042765d1d3b306934193b7c6e8a924',
  '0x54dcccabba745bca718c1967a8c2b0d777347d3c',
  '0x54f87b847ab0f6f067b6abf72cdc0af49578a934',
  '0x553677e411403abbd6b32755610377ff1593530f',
  '0x559811aab7f67815276bb80bddbb2526e4294be1',
  '0x55c063ccf80a9d5f3c0898e7a365fd32276ba575',
  '0x5893b6684057eabdecb400526c8410eafca6d541',
  '0x5a0e0a1d021325a759a7ac1cb9108e57c90b403a',
  '0x5a619409540fc5dd8f350731241152d9b571fb21',
  '0x5c2079396ddcf067381f76e7cad77f371f41f125',
  '0x5ca7b32773d966da5361bc8895eb1ba4ace08f53',
  '0x5cb6952c5c9c9a808c88dadb81145fee6119c8b8',
  '0x6261c65cbf7f0ac3ab0bc9b53b47dec96827a3e2',
  '0x62785991b73fd3f24b51d8c6218df960bce0802a',
  '0x6377eb3e56c447f31b668a24ac6f137b6b58db1d',
  '0x645c29d11a972c6e667e9015f96d256838e2d13e',
  '0x645e2718513280fe4b7a7a54b3fb02a822b5208b',
  '0x649e77636497174e9fc8a4657593dd7da52f4d21',
  '0x6520441aa14c9731a8ddde44be0503c94a961c13',
  '0x6c012895173cc4ead4df17ea92d9899ee4585a49',
  '0x6c18918f4d3e87d05c2a6000e35e5017a15dbc12',
  '0x6fe04e0d4369d8f5f6956fb76bec17c8e672f2dd',
  '0x6ffe3d9871e90043b2c30edb2cd5989cd8836a3b',
  '0x70c4c75d674442f58ed68da8b0cb2d9065bcda3f',
  '0x70df0454274aab2572a8218bf5d9878e63e86e72',
  '0x7110d66c0091c4267a287a342d4e6f41449b508e',
  '0x749bd2a5cbce4625575059abab59cdc200303688',
  '0x77e2911c092c327702ace1ed6c35e9c5e337c75b',
  '0x7a6d4b0fdc6613f419233fd8a2181fd56700bc3e',
  '0x7ab45e48003876f2b31134560885708760f81f99',
  '0x7daa3fe218c4559521503ef6072784fa6aac29d6',
  '0x7dfec535beda21bba0a888830af883b9ff6754e3',
  '0x7f5e9bae94b95a60db93570934078d7454b3489e',
  '0x7fa3f7cfa1ef75c3c2dd5fa166caf0b7474019aa',
  '0x7fd4a4f5e1d441910cc442d3fc83eb6f9a3b636f',
  '0x831b2fa5f91111be2a0c3bec8b2fbfb0aa0291ae',
  '0x83976c6b0d61231a640c43a63037701fb1710e27',
  '0x845bcff6d81a70b3d167f378d19831ff276e4d88',
  '0x856fbc1ebdc5f49c0c1df2cea519c22f75a940b7',
  '0x8a9c713d895b301e77396c2b88a5d0ac4682e833',
  '0x8c2ef213c74be956495de8c2468783d2db71d243',
  '0x8cf89ccdd4558b81945c4dac7b7c2db3806a0873',
  '0x90651523b4ac0810fef70d2e74b41b128d89b5f8',
  '0x915432295adf8161fd12fad558ef5946e46495d2',
  '0x93310b471e273441b70a2015fa723feb9c8e5f14',
  '0x939fa84b5c03f1e3184b3f452dd18710113f65dd',
  '0x94e7beed59b18e20e07612055cb4b0c52dd9f9ee',
  '0x95f61f2e40a15952a0b87393a6cd5412be1249a5',
  '0x9a64489d181f7283c5d41546422408ad9ed24562',
  '0x9d22ff421193fb52545f9b7314f9548a865b1e4a',
  '0xa43f952581bdf6f989e9d71e769fbe9339ee49bf',
  '0xa700d8b0b37d4ca7f19ff3e09388a897e0c2a89a',
  '0xa76f15e9d78f2ea32d4f1218a7d771e7e2090ea7',
  '0xa782d37794e4ad740e71063e9c9fcd2722808559',
  '0xa8e774ae3b10558e4a3b253efcd8286bf84a6398',
  '0xa9b0d496cb4ec79c2392e940ebcd59141c5f201b',
  '0xaa77daf18f09775acc0adc1301166c8192ef6200',
  '0xabd27cbce705464485fa726550d5c453c2f97a34',
  '0xabf648f4d4fab7061109a095f8eb52ba38918050',
  '0xad6fccb311dee13af8563fb58b0ab593ad41dc26',
  '0xae1ca62c41f7c981caa479093811024d6e549c3d',
  '0xb2414d8d32de56895b01c6c7d9e21dad247c5aae',
  '0xb2d901141aa3a4bebf168b3c8cde27ec6cc16c64',
  '0xb564f3ad5c358cc66a2b4f749197ca5535b005e1',
  '0xb6dbb50290c69347986473456d516ae29b2d6c6a',
  '0xb720132ed99cc810b79851c7fa9b244612f84bd7',
  '0xb976b7e9ecf3b2e635f6574db57482f09ee0fd55',
  '0xb9eba15497b66bf08b2266ba7e098f8ce77299a7',
  '0xbad1b184251a7c570a823cbd5cd911764dd851fe',
  '0xbb0dcf7f71302a5bda5895479b29c1f785319894',
  '0xbdd64143f318023cf1cc08d6a23b033e2fdb5032',
  '0xbfa5d6544b49c4686f8ade0498309c6de47161e7',
  '0xc2912e24bc3ff29c997eb4a5f2b83bf9b96c877c',
  '0xc54280a2aad75f7a198dd041e6346c62b34d2863',
  '0xc64917fc44b61f72a140eb82cca8988f205d49ca',
  '0xc6e7a6af0b0947235f3035f332d344c116686dcd',
  '0xc820f03d324fb22c9280f3346e7aa989991128a2',
  '0xc8df31cf254a6d8ecbf2d18e6bb3ba23bafa8ec9',
  '0xc8e7f9bc19ede496776c43e7338ba11d9e579e5f',
  '0xc8ebd3951862b3eabe20d384b06dfd1a0fd3734d',
  '0xc913d73ef333a7b9be966e7e30a959c667e968a2',
  '0xc93dfb48448540cd4fb3b064f947321a60a54c6b',
  '0xcb73e6b40a6d573b5136f77e1a281c86cebc316f',
  '0xcb74de3a0b5517adc8f182b1739c1553334d0630',
  '0xcc342e79c8ea62051e7f2b51f571c9b7bd45becb',
  '0xcdc5e510323fec7a6f2301881afd3bd523023aca',
  '0xce3115c00ca337f3beae17b5b65659e23ad62b5e',
  '0xce8ddd450ecf6c08854291911c854edebef1ca29',
  '0xcf3bf77db33de0983b1e4e66427292e4804a5334',
  '0xcf86e9c11edae84a74068ba12c86f380c0e4db59',
  '0xd1f9e45f5334a4e84a23bf2b25bcde516cc56dab',
  '0xd2bb9d6310e566ab55790ef7723ea4bdf8b332fd',
  '0xd33ce18a4b0d3196586dd505b4d6b2e45dfbe0e2',
  '0xd49f486906c229fedfd5afbdf82a6ad830057f7c',
  '0xd5df8969d221c213a462b40031d2269b42774ebe',
  '0xd60e30caeb925bf1fa711470ee319f08d5446bef',
  '0xd7f1dbd6132141befd8eacb7a47ad62b90f532d6',
  '0xd9fbaddadd092a7622700260fb716cec15a74e3d',
  '0xda7430116ba979032bb9f844c131828d5b237980',
  '0xdb593e0e066b50de97522c538771e4bebf0e86ff',
  '0xdda7ef24ce34efefdcef68a7a80d534d85475a0a',
  '0xe0de3b1f33f7b2edb50360a8ab57be76a51d3674',
  '0xe1291cb89350f05daa63e4d863aecf760359ba30',
  '0xe1a71bf9c761ed4673b82f841df3652e61b310f3',
  '0xe36be212595642b890dc19fc623be3d7dccfde4a',
  '0xe42f927e194810e7b3c6b8805627fcd06910bb02',
  '0xe4b4dd641e394789895954192b5decc60307aa8b',
  '0xe6f5af35175d048ce5619614f48a429791933d53',
  '0xe70d3e35975245a54c2b467ce691188d5d99da6b',
  '0xe807461bdacb2cd47e833be3433bcd5c3290b9b1',
  '0xe94c800b360836555a1f5cfa81c9f9beda2f1820',
  '0xe9b82d0fb7dad04bd085d7271cd12e109adb77db',
  '0xeaeb9a4f0114504a76673e7bb5742f2cca7ad212',
  '0xebc36ad46b435e1953a1712699d4d9891ca23187',
  '0xedbb92f68fff7a390081ad02053c66364775c63e',
  '0xee8c46076358336c8aaab2d4b82a390697341a2f',
  '0xef0a59196a935156d34a3220b126050b2f499485',
  '0xefb2fa195583b9093d26da2908958c0b558b582e',
  '0xf030f4cc088abfe0be4279d05ea8c5191f0e9e2f',
  '0xf7b4810fad006a1dda012112ae34e6c3aa69aa4e',
  '0xf8066ee31e2536e882fafd3ae839b60b7a253d4e',
  '0xf877a53ebc734bfc7908641fee7dd9737db701f4',
  '0xf8d9d86a4594ffc975ca9c760c5887bd9a3b6232',
  '0xfac9710a585c1b370c2b0a82700375bac3e6af1b',
  '0xfd176f1d0870be2e9c21d37243061d4cbf0bdc3f',
  '0xfea2e7485d5c7bb7b667a40a110991d0a5341c39',
  '0xfeeac5b657ad731d90d13dcd8f300607e6314433'
];

const MONAD_RPC = 'https://rpc.ankr.com/monad_mainnet/ab7f0177d213b9ffd6ef2613887d334bdd13c1fe64136feeac65857ae3a8cee9';
const MONAD_CHAIN_ID = 143;

const ITEMS_PER_PAGE = 12;

async function fetchMetadata(uri: string): Promise<{ name?: string; image?: string } | null> {
  try {
    if (uri.startsWith("ipfs://")) {
      uri = uri.replace("ipfs://", "https://ipfs.io/ipfs/");
    }
    const response = await fetch(uri);
    if (!response.ok) return null;
    const data = await response.json();
    let image = data.image;
    if (image && image.startsWith("ipfs://")) {
      image = image.replace("ipfs://", "https://ipfs.io/ipfs/");
    }
    return { name: data.name, image };
  } catch (error) {
    return null;
  }
}

/**
 * Get a dedicated viem public client for Monad RPC
 * This prevents cross-chain RPC contamination when wagmi's active chain differs
 */
function getMonadClient() {
  return createPublicClient({
    chain: {
      id: MONAD_CHAIN_ID,
      name: 'Monad',
      nativeCurrency: { name: 'MON', symbol: 'MON', decimals: 18 },
      rpcUrls: {
        default: { http: [MONAD_RPC] },
      },
    },
    transport: http(MONAD_RPC),
  });
}

/**
 * Discover NFTs on Monad by:
 * 1. Getting all factory-deployed contracts from DB
 * 2. Checking balanceOf on each via Monad RPC
 * 3. Enumerating owned token IDs
 */
async function discoverMonadNFTs(
  address: `0x${string}`,
  onProgress: (checked: number, total: number) => void
): Promise<NFT[]> {
  const monadClient = getMonadClient();
  const discovered: NFT[] = [];

  // Get factory-deployed contracts from DB
  // Monad uses V3 factory — match case-insensitively and filter by chain_id
  const { data: contracts } = await supabase
    .from('user_contracts')
    .select('contract_address, contract_name, factory_version, chain_id')
    .eq('chain_id', MONAD_CHAIN_ID)
    .ilike('factory_version', 'v3')
    .order('deployed_at', { ascending: false });

  // Also get any nft_metadata entries on Monad chain for this wallet (previously synced)
  const { data: monadNFTs } = await supabase
    .from('nft_metadata')
    .select('collection_address, token_id, name, image_url')
    .eq('owner_address', address.toLowerCase())
    .eq('chain_id', MONAD_CHAIN_ID);

  // Build a set of known Monad collection addresses from DB NFTs
  const monadCollections = new Set<string>();
  if (monadNFTs) {
    for (const nft of monadNFTs) {
      monadCollections.add(nft.collection_address.toLowerCase());
    }
  }

  // Combine factory contracts + known Monad collections
  const contractsToCheck: { address: string; name: string }[] = [];
  
  if (contracts) {
    for (const c of contracts) {
      contractsToCheck.push({ address: c.contract_address, name: c.contract_name });
    }
  }
  
  // Add any Monad collections from nft_metadata not already in the list
  for (const addr of monadCollections) {
    if (!contractsToCheck.find(c => c.address.toLowerCase() === addr)) {
      contractsToCheck.push({ address: addr, name: 'Monad Collection' });
    }
  }

  if (contractsToCheck.length === 0) {
    // No contracts to scan - return any cached NFTs from DB
    if (monadNFTs && monadNFTs.length > 0) {
      return monadNFTs.map(nft => ({
        contractAddress: nft.collection_address,
        tokenId: nft.token_id.toString(),
        name: nft.name || `Token #${nft.token_id}`,
        image: nft.image_url || undefined,
        collectionName: 'Monad Collection',
        standard: 'ERC721' as const,
      }));
    }
    return [];
  }

  DEBUG && console.log(`🔍 Monad: Scanning ${contractsToCheck.length} contracts`);

  for (let i = 0; i < contractsToCheck.length; i++) {
    const contract = contractsToCheck[i];
    onProgress(i + 1, contractsToCheck.length);

    try {
      const balance = await monadClient.readContract({
        address: contract.address as `0x${string}`,
        abi: ERC721_ABI,
        functionName: 'balanceOf',
        args: [address],
      } as any);

      if ((balance as bigint) > 0n) {
        DEBUG && console.log(`✅ Monad: Found ${balance} NFTs in ${contract.name}`);

        // Try to enumerate tokens
        let foundCount = 0;
        const balanceNum = Number(balance as bigint);

        for (let tokenId = 0; tokenId < 200 && foundCount < balanceNum; tokenId++) {
          try {
            const owner = await monadClient.readContract({
              address: contract.address as `0x${string}`,
              abi: ERC721_ABI,
              functionName: 'ownerOf',
              args: [BigInt(tokenId)],
            } as any) as string;

            if (owner.toLowerCase() === address.toLowerCase()) {
              foundCount++;

              // Check if we have cached metadata from DB
              const cachedNFT = monadNFTs?.find(
                n => n.collection_address.toLowerCase() === contract.address.toLowerCase() && n.token_id === tokenId
              );

              discovered.push({
                contractAddress: contract.address,
                tokenId: tokenId.toString(),
                name: cachedNFT?.name || undefined,
                image: cachedNFT?.image_url || undefined,
                collectionName: contract.name,
                standard: 'ERC721',
              });

              // Background sync to nft_metadata
              supabase
                .from('nft_metadata')
                .upsert({
                  collection_address: contract.address.toLowerCase(),
                  token_id: tokenId,
                  owner_address: address.toLowerCase(),
                  name: cachedNFT?.name || `${contract.name} #${tokenId}`,
                  chain_id: MONAD_CHAIN_ID,
                  last_synced_at: new Date().toISOString(),
                }, { onConflict: 'collection_address,token_id' })
                .then(() => {});
            }
          } catch {
            // Token doesn't exist, skip
          }
        }
      }
    } catch (err) {
      DEBUG && console.log(`❌ Monad: Error checking ${contract.address}:`, err);
    }
  }

  return discovered;
}

export function useWalletNFTsPaginated(address: `0x${string}` | undefined): PaginatedResult {
  const [allDiscoveredNFTs, setAllDiscoveredNFTs] = useState<NFT[]>([]);
  const [displayedNFTs, setDisplayedNFTs] = useState<NFT[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [initialLoadDone, setInitialLoadDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [contractsChecked, setContractsChecked] = useState(0);
  const [totalContracts, setTotalContracts] = useState(0);
  const publicClient = usePublicClient();
  const { chain } = useAccount();

  const isMonad = chain?.id === MONAD_CHAIN_ID;

  // Reset when chain or address changes
  useEffect(() => {
    setAllDiscoveredNFTs([]);
    setDisplayedNFTs([]);
    setCurrentPage(1);
    setInitialLoadDone(false);
    setContractsChecked(0);
    setTotalContracts(0);
    setError(null);
  }, [address, chain?.id]);

  // Discover all NFTs in background
  useEffect(() => {
    if (!address || initialLoadDone) return;
    // For Gravity, we need publicClient; for Monad we use dedicated client
    if (!isMonad && !publicClient) return;

    let isMounted = true;

    async function discoverNFTs() {
      if (!address) return;

      if (isMonad) {
        // Monad: use dedicated RPC client + DB contracts
        DEBUG && console.log("🔍 Starting Monad NFT discovery for", address);
        if (isMounted) setTotalContracts(1); // Will be updated in callback

        try {
          const nfts = await discoverMonadNFTs(address, (checked, total) => {
            if (isMounted) {
              setContractsChecked(checked);
              setTotalContracts(total);
            }
          });

          if (isMounted) {
            setAllDiscoveredNFTs(nfts);
            setInitialLoadDone(true);
          }
        } catch (err) {
          DEBUG && console.error("Monad discovery error:", err);
          if (isMounted) {
            setError("Failed to discover Monad NFTs");
            setInitialLoadDone(true);
          }
        }
        return;
      }

      // Gravity: use known contracts list
      DEBUG && console.log("🔍 Starting Gravity NFT discovery for", address);
      const discovered: NFT[] = [];
      setTotalContracts(KNOWN_GRAVITY_CONTRACTS.length);

      for (let i = 0; i < KNOWN_GRAVITY_CONTRACTS.length; i++) {
        if (!isMounted) break;
        
        const contractAddress = KNOWN_GRAVITY_CONTRACTS[i];
        
        try {
          const balance = await publicClient!.readContract({
            address: contractAddress,
            abi: ERC721_ABI,
            functionName: "balanceOf",
            args: [address],
          } as any);
          
          if ((balance as bigint) > 0n) {
            let collectionName = undefined;
            try {
              collectionName = await publicClient!.readContract({
                address: contractAddress,
                abi: ERC721_ABI,
                functionName: "name",
              } as any);
            } catch (e) {}
            
            const tokenIds: bigint[] = [];
            for (let j = 0; j < Number(balance as bigint) && j < 50; j++) {
              try {
                const tokenId = await publicClient!.readContract({
                  address: contractAddress,
                  abi: ERC721_ABI,
                  functionName: "tokenOfOwnerByIndex",
                  args: [address, BigInt(j)],
                } as any);
                tokenIds.push(tokenId as bigint);
              } catch (e) {
                break;
              }
            }
            
            if (tokenIds.length > 0) {
              for (const tokenId of tokenIds) {
                discovered.push({
                  contractAddress,
                  tokenId: tokenId.toString(),
                  collectionName: collectionName as string,
                  standard: "ERC721",
                });
              }
            } else {
              discovered.push({
                contractAddress,
                tokenId: "0",
                collectionName: collectionName as string,
                standard: "ERC721",
                balance: (balance as bigint).toString(),
              });
            }
          }
        } catch (err) {
          DEBUG && console.log(`❌ Error checking contract ${i + 1}:`, err);
        }
        
        if (isMounted) setContractsChecked(i + 1);
      }

      // Also add factory-deployed contracts from DB (Gravity ones)
      try {
        const { data: factoryContracts } = await supabase
          .from('user_contracts')
          .select('contract_address, contract_name')
          .neq('factory_version', 'v3') // Non-V3 = Gravity
          .order('deployed_at', { ascending: false });

        if (factoryContracts && publicClient) {
          for (const fc of factoryContracts) {
            // Skip if already in known list
            if (KNOWN_GRAVITY_CONTRACTS.includes(fc.contract_address.toLowerCase() as `0x${string}`)) continue;
            if (discovered.find(d => d.contractAddress.toLowerCase() === fc.contract_address.toLowerCase())) continue;

            try {
              const balance = await publicClient.readContract({
                address: fc.contract_address as `0x${string}`,
                abi: ERC721_ABI,
                functionName: "balanceOf",
                args: [address],
              } as any);

              if ((balance as bigint) > 0n) {
                let foundCount = 0;
                for (let tokenId = 0; tokenId < 100 && foundCount < Number(balance as bigint); tokenId++) {
                  try {
                    const owner = await publicClient.readContract({
                      address: fc.contract_address as `0x${string}`,
                      abi: ERC721_ABI,
                      functionName: "ownerOf",
                      args: [BigInt(tokenId)],
                    } as any) as string;

                    if (owner.toLowerCase() === address.toLowerCase()) {
                      foundCount++;
                      discovered.push({
                        contractAddress: fc.contract_address,
                        tokenId: tokenId.toString(),
                        collectionName: fc.contract_name,
                        standard: "ERC721",
                      });
                    }
                  } catch { }
                }
              }
            } catch { }
          }
        }
      } catch { }

      if (isMounted) {
        setAllDiscoveredNFTs(discovered);
        setInitialLoadDone(true);
      }
    }

    discoverNFTs();

    return () => {
      isMounted = false;
    };
  }, [address, publicClient, initialLoadDone, isMonad, chain?.id]);

  // Load metadata for current page
  const loadCurrentPage = useCallback(async () => {
    if (allDiscoveredNFTs.length === 0) return;

    setLoading(true);
    setError(null);

    try {
      const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
      const endIndex = startIndex + ITEMS_PER_PAGE;
      const pageNFTs = allDiscoveredNFTs.slice(startIndex, endIndex);

      // For Monad, use dedicated client; for Gravity use wagmi client
      const client = isMonad ? getMonadClient() : publicClient;

      if (!client) {
        setDisplayedNFTs(pageNFTs);
        setLoading(false);
        return;
      }

      const nftsWithMetadata = await Promise.all(
        pageNFTs.map(async (nft) => {
          if (nft.name || nft.image) return nft;

          try {
            const tokenURI = await client.readContract({
              address: nft.contractAddress as `0x${string}`,
              abi: ERC721_ABI,
              functionName: "tokenURI",
              args: [BigInt(nft.tokenId)],
            } as any);

            const metadata = await fetchMetadata(tokenURI as string);
            
            return {
              ...nft,
              name: metadata?.name,
              image: metadata?.image,
            };
          } catch (err) {
            return nft;
          }
        })
      );

      setDisplayedNFTs(nftsWithMetadata);
    } catch (err: any) {
      setError(err.message || "Failed to load NFT metadata");
    } finally {
      setLoading(false);
    }
  }, [publicClient, allDiscoveredNFTs, currentPage, isMonad]);

  // Load page when it changes
  useEffect(() => {
    if (initialLoadDone && allDiscoveredNFTs.length > 0) {
      loadCurrentPage();
    }
  }, [currentPage, initialLoadDone, allDiscoveredNFTs, loadCurrentPage]);

  const loadNextPage = useCallback(() => {
    const totalPages = Math.ceil(allDiscoveredNFTs.length / ITEMS_PER_PAGE);
    if (currentPage < totalPages) {
      setCurrentPage(prev => prev + 1);
    }
  }, [currentPage, allDiscoveredNFTs.length]);

  const hasMore = currentPage < Math.ceil(allDiscoveredNFTs.length / ITEMS_PER_PAGE);
  const maxContracts = totalContracts || (isMonad ? 1 : KNOWN_GRAVITY_CONTRACTS.length);
  const isDiscovering = !initialLoadDone && contractsChecked < maxContracts;

  return {
    nfts: displayedNFTs,
    hasMore,
    totalDiscovered: allDiscoveredNFTs.length,
    loading: loading || isDiscovering,
    error,
    loadNextPage,
    currentPage,
  };
}
