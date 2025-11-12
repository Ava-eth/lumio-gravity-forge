import { useState, useEffect, useCallback } from "react";
import { usePublicClient } from "wagmi";
import { parseAbiItem } from "viem";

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

const ERC721_TRANSFER_EVENT = parseAbiItem(
  "event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)"
);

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
  '0x00000000001594c61dd8a6804da9ab58ed2483ce',
  '0x009c256e95924980dccbd77fcb84edde4159e5ca',
  '0x00bcb8ec3d1f7750d3d2f9b437548374c7e255f8',
  '0x01486f87481b0333c28e4e6951b6c92c79f378db',
  '0x018470be472806b13cd5ef665b568fc2453fd533',
  '0x03d6e49748eb7d6cfb66b017b689d8257b45939a',
  '0x04de38603608913e9f0ff70146e0f0caf0043cc4',
  '0x05a0cac752d1cfc7afebbd0a7165cd19928f4ef0',
  '0x05bc6a6e832c344c55928952ac722d2901640c05',
  '0x05c04fb213e622c446f738178ef823fcb9898271',
  '0x06cff9651d87bc798f9944041f8d1e0d08a42869',
  '0x06fabd02d5eba0aa745dd9c602fd3da53cf71a44',
  '0x0748437118e4010c3f79dc684470b3ff98fba589',
  '0x07978eef7228602d71145bd43a4951238ae2ccca',
  '0x08aaa543ba506dd3a45980e73bef3486cca03b40',
  '0x08ca6d82727ba0d59ea69467dc9cf1bf2140ef3b',
  '0x0960a76fe5fe289f6ee46876635e93cec27caf74',
  '0x09dc64c395f05ccc26d1dc210b6403a56bf77471',
  '0x0a081bb118f977b8616645e1c2cca4061a90a17a',
  '0x0ae6516f0a0b430452e384f3f2f7d120d59785f4',
  '0x0b95445b8d9b65454d316341e97e09554bd771e1',
  '0x0c5559f2fa6fd815c613c4f60b4cb05717865df7',
  '0x0ce662f8634cc1df5d95f72ebc98996bd67b7581',
  '0x0cee09dc0b7cc6f51835049adda5760f47d4f0d3',
  '0x0cfa5fee7f49ec948743b4ea7c07f51f116e30d8',
  '0x0db8e3fce764f45e828ef9eb47ac76d6b456a214',
  '0x0dfdd886932b4702b49e717d736f8f6424983eb6',
  '0x0e72b86397a7255ae7f824663f0dab4b966a77cd',
  '0x0f7b026e7e8b45b439a8726d832642cb2848223a',
  '0x0f90b0ec6d563d06433bd41bb45dc0a64a358a61',
  '0x1077ba647d7cc3727373ffd9c59b5faff0368370',
  '0x1352026a441af8dd0e97532dce441c35822aa11f',
  '0x13b17d27068358411d33d17250a842eb8d50cfd9',
  '0x143dd8debf864911440d0038dea7adba85ab48ab',
  '0x14eb9ce8f60e239e20880c7956115a226ba2a3b5',
  '0x15ec955a2f08673ae78df81f2a89c34c912fe759',
  '0x1756a51ac0976eec5cbdf6b04633d073a70f583f',
  '0x17809f85f2a610282fb8586eabf9b78e364c5d67',
  '0x17d44830194bc17a4d250edd56e171321bd389a3',
  '0x17dcdb584982ac03d749b95f755ff0bd6b19dad7',
  '0x184f8f54065f37c440fcc08ac1dead156d92ee83',
  '0x18ca7afbd9c3bf718416e0cd4356eee06f9f5dd4',
  '0x1944bcfb34586ff6d4594c56d0305e1263a5caa3',
  '0x19463cb63f635936472798f262752811cf709dc2',
  '0x19640236664317c6e47fd09e2ce8194034777c3c',
  '0x197200c3cb9d6a61dec782cfb1e0bbc9b947915e',
  '0x19b5c43f68330ff1b867e10856b1dda22e3017db',
  '0x19b683a2f45012318d9b2ae1280d68d3ec54d663',
  '0x1a3a31c5e81757761c21dc75895c106d0ca09d63',
  '0x1a7fce4c7af9044155d6c5e665ca4ee87a20df13',
  '0x1acf9781e5aa770cea6967047d1c08500f360967',
  '0x1ad52809d7f0690b486e9771ec0bf8343475ed4e',
  '0x1b472e29a2688a27618c05dab79b8776164d8969',
  '0x1b8d207857d2757a6f2d75b27f5cdd9879dd3eab',
  '0x1ca5a18f991d8ab5d23b69115c3d2a9e874d0a3e',
  '0x1d0559b9e6259cf99f2cefce38224eec12519dd6',
  '0x1e41fed78e105d05fde9a446ed935dfcf6e6f308',
  '0x1efbad97a89f9d3517feb1f54f48c28c1d401db0',
  '0x1f2e8f4a4830f4d4d0493d9552b712e207286b3e',
  '0x1f95487cb122e5acd7eef4da63c4ed609b0ab7ce',
  '0x1f9668954ce124a348de055d8b66106daf904e17',
  '0x205f009a1efbff4efb79f641a38dd7ee0f94a623',
  '0x22421992b8693349945c24a2a55f9a57a397aa59',
  '0x22577173c45a9da2abee6a9619636ffe38b68339',
  '0x22ba992a5b5f9b96d6e70f66c6d17ca0973eddd2',
  '0x234665629696e684710e62edc2b7a00b7cdb004f',
  '0x23f94d8604c302c666ff61279e8b57cdbcee4d3e',
  '0x2513b164d713079e262f8fc69ef73eb5dbfd3125',
  '0x25ecfa1574b2210cfebb735aae31fe8a1019f7b0',
  '0x25f491289eee65ca508ef50cd9f2442714d1991c',
  '0x2707a4ff8b3d05a88b4dd28511a5609c876ca824',
  '0x2718c789675b781e1fd3500f060cca73980ee261',
  '0x2747ad9ec7c9fabc61f832491ec8c3f85bd8bc45',
  '0x275741a169c533ae86284b79290799901806aa2c',
  '0x27c8e391a8c98f2b6f55f6e9e4a6305b480f1b19',
  '0x284f30cc85f3c87a7adaf748d32e2202cf3a0088',
  '0x2875900b23bd5c3ae756b366ad48304c93a6b899',
  '0x298b14955a2edf2307abce5425dd4349a6ea52c6',
  '0x29fa76b5e91f0bf628b79b23f51d91437550af59',
  '0x2a0bd9c592d0d5bd47c802d4b369ac0810554738',
  '0x2b07f067e6d4a6be83090aae6b3ba565a98b7158',
  '0x2c9a7aff2f18244e5b645725da75f247513a5ba9',
  '0x2cdb9eaa0799b266544f26c05c0cd1f587243b94',
  '0x2ce653562a39f667a69b4fa5fbfdced36b8a7a5f',
  '0x2e8d52b24437585cc1dd8005630eaa01ccbdb20a',
  '0x302028a5250515e28eaea7eb9c9df73a0cd293ef',
  '0x304c51283d706be295a1f1c764817b6fb2003d6f',
  '0x30a4bd5b1a9e9c0d80e9a45ef486bc1f1bc8e230',
  '0x31db185ebac8466b39e440fd03da1cf2d81e7712',
  '0x3201048c7acfe12f8fadb169e42030416d5a8824',
  '0x32374ccc01282e1811d6a60ed732e6e274d159fc',
  '0x337bc90803fa775164e3de6bcc29ec8ad56db72e',
  '0x3483b845241308761b06a845e9c97fef4fa2e5a1',
  '0x348bf1010811ccc613c1f00123e12398a3e443cf',
  '0x34fa179965be9cf9e24b9d0b9ff2112961f934c2',
  '0x3508766f7d6a346dfc429c115103fc79851452b6',
  '0x360c8b4429c4f998822e936b896c84ee7707292c',
  '0x368cd70ce10bcbf644a8f546619a77e6cd3e8f11',
  '0x36944be51fa9a2cca5a0722a1b7b27e9acef3b55',
  '0x369b0290726fb46a90038104b991e7a5e5f9b483',
  '0x379a8592a7cb2d28ea1cdfe0d6a2b2df3404d1fe',
  '0x37af67b341405a278806bb078ec93a0bcc4db3ef',
  '0x381d5117fa6dd17e547fe1fed799fa156f6d73bb',
  '0x389673b55036ba4f17f1263a82de4fd71a8500de',
  '0x38eb34f838b2c4e2a8024e97d1ecb20047d17f03',
  '0x3a0472a13cd272f807347a741f18b19209527b79',
  '0x3ae866d2443c5d531fce5e7e0969b0b00c8ef770',
  '0x3d2ef87cb4ca0276f88937dba61df41f711c16a0',
  '0x3d5734643c831ed0c81bd68e69860dedf97c8f4f',
  '0x3e962a075d9f3b3c02739b8c59778260284f9ba9',
  '0x3ec11fc2feafd9ee6a6a1809b454a854e77ea7cf',
  '0x4017588131a12c390ae92e1403967bef6407bb98',
  '0x40a0cd9e77630f5fdc41dde94334b44d21d2ebc1',
  '0x412b48ba757fa4b3a4366886dfa982ff65ead8d0',
  '0x428ed7d0a2c5b4dc6e3e4d96823cb56f1b4cb6df',
  '0x42db11ca3ce157c724ca7922213ef533f0e8f6ae',
  '0x432f067f35a7d834cad935a64c7eb0a58e137aa0',
  '0x43c9aa42579df5a5e04374eb263fbee7f2f0972c',
  '0x44f4e5353b045be3b3875e467e85d71547e54180',
  '0x45e9363f2c0dc270d95237f87a4bfa73c95346f3',
  '0x46231c7b75c46cdc84b09688ea10c6a22f64ff28',
  '0x462c3cff6cc46bb2d38f0ced8a4a1cab63147fd5',
  '0x4676aa965b4c31be8d1726c56519093a52353624',
  '0x46874edd92d5a33216fe2e151759ead76ff43747',
  '0x46c9fb831184e17b99e8a93dcadc973d15fd664a',
  '0x474e8e9f3ca66ebd6338f70482a32f212d27efba',
  '0x478092b09319b8ff0610144e7be63f7f28954d06',
  '0x483698da733bd26a8ea23351477a1a0f642e98bc',
  '0x483e4e2e8a5d1fb863867bf35189dcb0af6a94a5',
  '0x4aa0f75b4c26f08a6e1d26be3707485b7dc06207',
  '0x4acbdad21d53a94693cb856d2ebd5fb8a08dec24',
  '0x4b5785824fad78ade10562548932a4242f3f6284',
  '0x4bab14134448e45c0dd6045d499b5560f7ac1163',
  '0x4c0a26037e619e4b90ef04f28259ac2373f577b0',
  '0x4d3144b5a428abf390b9adfee4b9ebfb934e7788',
  '0x4d405c5cca1ad270a1ea4844a1bf61a382045b23',
  '0x4d7fba5eb70ac1471a32c0a3e3d4e1411a8582b5',
  '0x4e902f9e3072d4f26ff3a513155fcef411ede48a',
  '0x4fa716c2bf5eb2ed2464f5cde11cee9ebf77f694',
  '0x500608d7a3daef2d91abfc416f1dd895c04bd47f',
  '0x5053372a37431f83ef1071fe42c2ebfff9cc4ff6',
  '0x50590687b1a80200f916c682ac2d0771995f6aae',
  '0x509badc4abe2d2e442d5c258123b55c7fc27481d',
  '0x51cca40ca02b0a49cb52904b36bb9146e9442142',
  '0x529e680ed9042765d1d3b306934193b7c6e8a924',
  '0x52bdafea668a204eac2f7291c68fb22b6bf1fc47',
  '0x53edfbaa10916ad990c7cee4ad8f00dc4a371591',
  '0x54dcccabba745bca718c1967a8c2b0d777347d3c',
  '0x54f87b847ab0f6f067b6abf72cdc0af49578a934',
  '0x553677e411403abbd6b32755610377ff1593530f',
  '0x555783e574682a3ec590ef11fc1ea9484d3f283a',
  '0x559811aab7f67815276bb80bddbb2526e4294be1',
  '0x55c063ccf80a9d5f3c0898e7a365fd32276ba575',
  '0x55d1e7725769f7560472e9ae05cf3e3530c2df72',
  '0x56353252298d203fce87a573560f9e1a012f0dc3',
  '0x56b76a42ac772ba8182209654a6b85fc5beb4460',
  '0x5893b6684057eabdecb400526c8410eafca6d541',
  '0x58b0a2c14a6c54e91d0e5dfd5103b1a7b7bf896d',
  '0x5a0acd0acd9e48321b7bda0a56946445ff83505e',
  '0x5a0e0a1d021325a759a7ac1cb9108e57c90b403a',
  '0x5a619409540fc5dd8f350731241152d9b571fb21',
  '0x5b402ac4a4b41f0391906b59a241f199a0cb718e',
  '0x5c2079396ddcf067381f76e7cad77f371f41f125',
  '0x5c5c71af8a1443c933d2d54b5383e083e753d195',
  '0x5c7d95412287c3d6793084bc4bd1b87577325a66',
  '0x5ca7b32773d966da5361bc8895eb1ba4ace08f53',
  '0x5cb6952c5c9c9a808c88dadb81145fee6119c8b8',
  '0x609a839381c17bfc775b20aaa10b07e42e9f1017',
  '0x61035db2f3bc5f318f735ebaa5b2c8b6de315677',
  '0x615af74bdd0961297235419520e9ffeb869282ad',
  '0x620f530983b6284568d005e1fda72adc1592115a',
  '0x6261c65cbf7f0ac3ab0bc9b53b47dec96827a3e2',
  '0x62778115eb04f330eb89ab69437c74b38ca1ee65',
  '0x62785991b73fd3f24b51d8c6218df960bce0802a',
  '0x636f287852bdf11f6f7aa1a56427495c2f4aa515',
  '0x6377eb3e56c447f31b668a24ac6f137b6b58db1d',
  '0x63e4bf79751131dc6c80761cbb87ac22ec16d3fb',
  '0x643327c063306111949170f657dbb170b2724f99',
  '0x645c29d11a972c6e667e9015f96d256838e2d13e',
  '0x645e2718513280fe4b7a7a54b3fb02a822b5208b',
  '0x64950f85c11aa509e94347e419ee39966d91220b',
  '0x649e77636497174e9fc8a4657593dd7da52f4d21',
  '0x6520441aa14c9731a8ddde44be0503c94a961c13',
  '0x6649f69481fae7fd3d25581f49972ad9014ab967',
  '0x668f5382cf30d7f96223c19cf74397d2c41915af',
  '0x66e3b3af5f726e16ab3a9f4c1c05e5d8270c6a6a',
  '0x67dc2f344cfa960885314623747fec3fc564952d',
  '0x67e144cf4c0f51234cb966be1b4e758f3e5863d8',
  '0x681ba6f4ad057d678f20293a69a504a1a5001604',
  '0x6918bbfe2c45b98b235d542174eecadf07e116c9',
  '0x6c012895173cc4ead4df17ea92d9899ee4585a49',
  '0x6c18918f4d3e87d05c2a6000e35e5017a15dbc12',
  '0x6e577ccec2ddfe7411b5bf323681e0d7c16bd8e7',
  '0x6f4e748b83aab8eeae05884081b1700a4d3a55d1',
  '0x6fc942d4add9307e21f55711e98e473317af3cfa',
  '0x6fe04e0d4369d8f5f6956fb76bec17c8e672f2dd',
  '0x6ffe3d9871e90043b2c30edb2cd5989cd8836a3b',
  '0x70757e7a1f7545e05a437ad973d86560dfbacc7d',
  '0x70c4c75d674442f58ed68da8b0cb2d9065bcda3f',
  '0x70df0454274aab2572a8218bf5d9878e63e86e72',
  '0x7110d66c0091c4267a287a342d4e6f41449b508e',
  '0x73b4be8224d0be69e20032fb25c452e647a5c511',
  '0x73b9cbe24e7ef92db278b2d967d16dfbd3b9503c',
  '0x74316de712d9db0eb8c2f247ff7689154def6c7b',
  '0x749bd2a5cbce4625575059abab59cdc200303688',
  '0x76bb439d4252109a8e0eab1256b727c4cb83abdb',
  '0x76e95b8205de3b7ddf5c65ba76b8d43886d22b44',
  '0x77e2911c092c327702ace1ed6c35e9c5e337c75b',
  '0x7870bc1a0c3e29088266a90e6525cfe92989165f',
  '0x799ee1f85b2ed5c90a183c29dac4eb75822f57e6',
  '0x7a6d4b0fdc6613f419233fd8a2181fd56700bc3e',
  '0x7ab45e48003876f2b31134560885708760f81f99',
  '0x7abccaac6f2ec6cf4dc75a10b6c3a9fbedffa08b',
  '0x7b64d4cc248fd06b95899a9b74c3ec27cb2d94c0',
  '0x7c4d7d35a65a302d44f33d73cf8535ce1043f436',
  '0x7daa3fe218c4559521503ef6072784fa6aac29d6',
  '0x7dfec535beda21bba0a888830af883b9ff6754e3',
  '0x7f5e9bae94b95a60db93570934078d7454b3489e',
  '0x7fa3ea0871378088c1820f4f525a14989450eda3',
  '0x7fa3f7cfa1ef75c3c2dd5fa166caf0b7474019aa',
  '0x7fd4a4f5e1d441910cc442d3fc83eb6f9a3b636f',
  '0x802c02246ed0e2264167f55ee75fe3cb3eda41cb',
  '0x80de23531209bc8d01ff466b806db0ed94419d76',
  '0x8298f28d20188eb70b00d6899336076405067c1c',
  '0x831b2fa5f91111be2a0c3bec8b2fbfb0aa0291ae',
  '0x83976c6b0d61231a640c43a63037701fb1710e27',
  '0x83c5ee1bedf9c0a8650662586f30dd833533c69a',
  '0x83d22e931d5542b9a2fd1ff4b70fa57f7d98f765',
  '0x845bcff6d81a70b3d167f378d19831ff276e4d88',
  '0x856fbc1ebdc5f49c0c1df2cea519c22f75a940b7',
  '0x86540c1043228bd85ef99c12525ccb5e571b0f73',
  '0x878a77b320ee4afe3c6e826d53243c8554992aa7',
  '0x880de9cb1deabeab83c0ba63d0e51e8f6447ab60',
  '0x8820ea1fba76a7bd4a9980795c33ab88d7cfafaa',
  '0x88adda9b856fa78135247d2050be4393cd5207e0',
  '0x8a9c713d895b301e77396c2b88a5d0ac4682e833',
  '0x8c2ef213c74be956495de8c2468783d2db71d243',
  '0x8cf89ccdd4558b81945c4dac7b7c2db3806a0873',
  '0x8d295dab94f5fdc3cb5b0b2f6273da379bdcafaf',
  '0x903ff696555923d6bdf9670d7d9828c5e983e1e6',
  '0x90651523b4ac0810fef70d2e74b41b128d89b5f8',
  '0x9067273b94e8945fe017c57e691721dcea03cd80',
  '0x90aad32b83f87aff08ef397eff42616ec99d3732',
  '0x915432295adf8161fd12fad558ef5946e46495d2',
  '0x916bb013f6839305e1ffcdad58012cf0facc2031',
  '0x93310b471e273441b70a2015fa723feb9c8e5f14',
  '0x939fa84b5c03f1e3184b3f452dd18710113f65dd',
  '0x94e7beed59b18e20e07612055cb4b0c52dd9f9ee',
  '0x954c2238903f13084ad60cc3fb13fb6236854120',
  '0x95f61f2e40a15952a0b87393a6cd5412be1249a5',
  '0x9806de2837a7f396d6d4f761af65165bb58dce93',
  '0x98b40b31ca64c2c972b8a0c63819e56692baf673',
  '0x99f63aeb290a8b6aec1b931bf156d18b8a4f2a64',
  '0x9a64489d181f7283c5d41546422408ad9ed24562',
  '0x9ad26bb8e1b6a45a3d24eff9e1c269158d6577cc',
  '0x9bd7d37a9fcaa2668087e748c9a2450b84f77158',
  '0x9d22ff421193fb52545f9b7314f9548a865b1e4a',
  '0x9d4cd88150fcdb741950934617533942c331a701',
  '0x9e102ccc4a96df96ffa9e8d27f2f3102b02f37e9',
  '0x9fe6398f835f9648144187768a8e6f632f087c11',
  '0xa0a309d89c46b7f20c5c8f34cf2b687a1087f113',
  '0xa18cb95245566ffba18fe669f2a388edd8a2c14a',
  '0xa191d3c35f558e4586b9f638ba417ff93e962d7a',
  '0xa31753ece2fa1734d8b783aad6b31a1fe890b37f',
  '0xa3dec6151ca9b8aa827033b668522ecfb9516484',
  '0xa42b4af22fd9539b85111f21a3ec7b0a32425ffa',
  '0xa43f952581bdf6f989e9d71e769fbe9339ee49bf',
  '0xa4cb7108aa5a9c8451368e807217a079491f8471',
  '0xa52707f92f38cef5f74101f563e5d7e142d03d8c',
  '0xa5b1d0eedb63ebab596129955538dca615bff275',
  '0xa6a01002718b3ff0992ead6d4c8a105e21d52a84',
  '0xa700d8b0b37d4ca7f19ff3e09388a897e0c2a89a',
  '0xa75862d0d1cd989a59c0ef6bb9ea2abab6f23241',
  '0xa76f15e9d78f2ea32d4f1218a7d771e7e2090ea7',
  '0xa782d37794e4ad740e71063e9c9fcd2722808559',
  '0xa8aea1b2d9551d7be88023adc2c33678733553b2',
  '0xa8e774ae3b10558e4a3b253efcd8286bf84a6398',
  '0xa903754287703dc75cb845017e87a9dbdc74a0dd',
  '0xa9b0d496cb4ec79c2392e940ebcd59141c5f201b',
  '0xaa77daf18f09775acc0adc1301166c8192ef6200',
  '0xabc5ac239909f41c3ff1afe790e03f11c60c55b0',
  '0xabd27cbce705464485fa726550d5c453c2f97a34',
  '0xabf648f4d4fab7061109a095f8eb52ba38918050',
  '0xac076bf71ac6c6212bb6fa30a6a5d407a0684fb5',
  '0xac70a8c8a5208e625327c3f96b35239b21b3891e',
  '0xace9749c2229b412234aab248af57a9ba5242656',
  '0xad6fccb311dee13af8563fb58b0ab593ad41dc26',
  '0xae1ca62c41f7c981caa479093811024d6e549c3d',
  '0xaecc76534be075a3eb852fca5a95103e51e59c18',
  '0xafa5f9313f1f2b599173f24807a882f498be118c',
  '0xb0b435c75343dad6ad1d641a7190599733da59f3',
  '0xb131b36c5a49b8d9a97a998d398f109905e08b49',
  '0xb18c88512eb17fd9325bccca0ec0acb45e72ccb9',
  '0xb1a5db69ba9a7ffe606e00fcbf071c941f81d66a',
  '0xb202fff092a713a06a82cb7f91f2dd8bb926072e',
  '0xb2414d8d32de56895b01c6c7d9e21dad247c5aae',
  '0xb2996d17a7f5a0f6fceb832e7f3cc87ba2a0f8fd',
  '0xb2d901141aa3a4bebf168b3c8cde27ec6cc16c64',
  '0xb39c229cbfc6f7590112f5a32f034d0619739521',
  '0xb3c942e01266e699a4c45d62418c6b76dab06a44',
  '0xb564f3ad5c358cc66a2b4f749197ca5535b005e1',
  '0xb6dbb50290c69347986473456d516ae29b2d6c6a',
  '0xb6e47c96271663f443128f35c4ece9929afbfd8d',
  '0xb720132ed99cc810b79851c7fa9b244612f84bd7',
  '0xb8354a58dfd43446f55a4d2d405fd63053b5a674',
  '0xb853658f22e51edd991a64fa2c0b782489e1a9eb',
  '0xb88c5ed0a3c228ed69e88433a9b9887a9728e2dc',
  '0xb976b7e9ecf3b2e635f6574db57482f09ee0fd55',
  '0xb9eba15497b66bf08b2266ba7e098f8ce77299a7',
  '0xbad1b184251a7c570a823cbd5cd911764dd851fe',
  '0xbb0dcf7f71302a5bda5895479b29c1f785319894',
  '0xbce26307b08fa82d8a437d190500c45d1c0a2b2b',
  '0xbd2f09e916fb9f414de95e37c8a7257c1a570d24',
  '0xbdd64143f318023cf1cc08d6a23b033e2fdb5032',
  '0xbe06b1ae434806f4ae16de8e05e69d38abd8d50b',
  '0xbe8a34a334392a8b2e298d3b807e89bae9c81f58',
  '0xbecb44ec6e72f3a0c04701910afd3d0cac79b9f1',
  '0xbfa5d6544b49c4686f8ade0498309c6de47161e7',
  '0xbfba53fd78cee527da921e1eb0aa42ce97fa55fa',
  '0xc04d816624ab48b9481133e0269566ddc22b14c1',
  '0xc1842e31d7fc607c4807558366ef8e5307bcf817',
  '0xc1cf47b924efc45f8b6619ef547a230fd1fe5b8c',
  '0xc2912e24bc3ff29c997eb4a5f2b83bf9b96c877c',
  '0xc54280a2aad75f7a198dd041e6346c62b34d2863',
  '0xc54857a78593c3901b3c00d4c2db8cf8abbcbb6b',
  '0xc64917fc44b61f72a140eb82cca8988f205d49ca',
  '0xc66b06b972a6e7c815212c1485ce0640a77f819d',
  '0xc6e7a6af0b0947235f3035f332d344c116686dcd',
  '0xc820f03d324fb22c9280f3346e7aa989991128a2',
  '0xc8825d59a3a0644052e6ea2f89655994b23ad669',
  '0xc8df31cf254a6d8ecbf2d18e6bb3ba23bafa8ec9',
  '0xc8e7f9bc19ede496776c43e7338ba11d9e579e5f',
  '0xc8ebd3951862b3eabe20d384b06dfd1a0fd3734d',
  '0xc913d73ef333a7b9be966e7e30a959c667e968a2',
  '0xc93dfb48448540cd4fb3b064f947321a60a54c6b',
  '0xc9f4cf202fc1053b88390351945ea9bbda6ca760',
  '0xca4f089eddc404a867fd510ca14f9338f8d82bba',
  '0xca87f1f30fe4636b885401b301256cccf5912516',
  '0xcb73e6b40a6d573b5136f77e1a281c86cebc316f',
  '0xcb74de3a0b5517adc8f182b1739c1553334d0630',
  '0xcbe29f1a6685a90f68552988898baebb59ea4374',
  '0xcc342e79c8ea62051e7f2b51f571c9b7bd45becb',
  '0xcd2aab652f5ad4e3c7c2fe4ab8ffc4a686438b50',
  '0xcdc5e510323fec7a6f2301881afd3bd523023aca',
  '0xce3115c00ca337f3beae17b5b65659e23ad62b5e',
  '0xce8ddd450ecf6c08854291911c854edebef1ca29',
  '0xcf2e5985013543dfe9f7a960a028f33908351b65',
  '0xcf3bf77db33de0983b1e4e66427292e4804a5334',
  '0xcf86e9c11edae84a74068ba12c86f380c0e4db59',
  '0xd04bc90c72a7245a785eb814d5d41f5a32754be3',
  '0xd08fd9ebfb0ea94d8601bd9e31326532d2c2c54e',
  '0xd135ba80cb8197857a1ec16b87f2607502e0bf18',
  '0xd14e73f7ea718d3b6c6e7165dad282be22935153',
  '0xd1f9e45f5334a4e84a23bf2b25bcde516cc56dab',
  '0xd2bb9d6310e566ab55790ef7723ea4bdf8b332fd',
  '0xd33ce18a4b0d3196586dd505b4d6b2e45dfbe0e2',
  '0xd385dc3997fd217a421d3df1f6e06136be9ffc58',
  '0xd49f486906c229fedfd5afbdf82a6ad830057f7c',
  '0xd4a0b64891091cd761a7ccb591c93931d262819b',
  '0xd5df8969d221c213a462b40031d2269b42774ebe',
  '0xd60e30caeb925bf1fa711470ee319f08d5446bef',
  '0xd7f1dbd6132141befd8eacb7a47ad62b90f532d6',
  '0xd81b0a7e126109820b8b4459eca1df23ff2e2517',
  '0xd9fa5f095d315713eaed68ed35b28bad23aebb76',
  '0xd9fbaddadd092a7622700260fb716cec15a74e3d',
  '0xda31c5d5d460d7ee8f434e1e557abd893c4be828',
  '0xda4dda9e43132bed7c7caa8102183a610af594f2',
  '0xda7430116ba979032bb9f844c131828d5b237980',
  '0xdb1a6c490d569dc03c9e5f900be56f205329b1a7',
  '0xdb593e0e066b50de97522c538771e4bebf0e86ff',
  '0xdc5ca464a678b0d67d58bedb15f1662dda5fc91e',
  '0xdda7ef24ce34efefdcef68a7a80d534d85475a0a',
  '0xddfbb1cae510d13d4cf4acf41670aad8be45b443',
  '0xde5f426ebb7b74e95554ce30738440ff9b42024e',
  '0xdf8fc927ead7fa7cb1a85ff6820cfa9030dcf0af',
  '0xe07dd4271d944480f70ee5b95c8172c65b250721',
  '0xe0de3b1f33f7b2edb50360a8ab57be76a51d3674',
  '0xe1291cb89350f05daa63e4d863aecf760359ba30',
  '0xe13c9250329769968cedd5b52c42848eceae3628',
  '0xe1a71bf9c761ed4673b82f841df3652e61b310f3',
  '0xe1d6220cc992ffe32408e357af6d5e02ef2da414',
  '0xe2990db4823e866e0f1baf4c8671a51bf9b19c1c',
  '0xe36be212595642b890dc19fc623be3d7dccfde4a',
  '0xe42f927e194810e7b3c6b8805627fcd06910bb02',
  '0xe4b4dd641e394789895954192b5decc60307aa8b',
  '0xe5eabd6324aa9c1f9944aeb5c8bc0799a98ced71',
  '0xe6f5af35175d048ce5619614f48a429791933d53',
  '0xe70d3e35975245a54c2b467ce691188d5d99da6b',
  '0xe807461bdacb2cd47e833be3433bcd5c3290b9b1',
  '0xe94c800b360836555a1f5cfa81c9f9beda2f1820',
  '0xe962de9cd81c1d8c82480a6e0457fcf18a49a38d',
  '0xe9b82d0fb7dad04bd085d7271cd12e109adb77db',
  '0xeac2f7b2215e7c282ec5767d2b784f9f2f1f674f',
  '0xeaeb9a4f0114504a76673e7bb5742f2cca7ad212',
  '0xeb27b16a739a11e34fd56b0a7aa8644c8fea6ff3',
  '0xeb73d310a192301e69f8e6545ce9375dbee3add1',
  '0xebc36ad46b435e1953a1712699d4d9891ca23187',
  '0xec60b47492d842c482abc53db96a662210aedf20',
  '0xed4ee325b1bbf7d7dd3fcf13ab2a61dfdbb71050',
  '0xed6dc225808ad7a113d0c28a378b2b107ec7e38e',
  '0xedbb92f68fff7a390081ad02053c66364775c63e',
  '0xee8c46076358336c8aaab2d4b82a390697341a2f',
  '0xef0a59196a935156d34a3220b126050b2f499485',
  '0xef7eb1e77026a1e7268c618888c4477194411d77',
  '0xefb2fa195583b9093d26da2908958c0b558b582e',
  '0xefd9010fc626fc47fc8f291dcda7b2f486a59d6d',
  '0xefe1fbc633bb7a4068cfef321facc7b3634a8b5b',
  '0xf030f4cc088abfe0be4279d05ea8c5191f0e9e2f',
  '0xf2254b436ca129d16104e7fb92b823042e9e8b94',
  '0xf3e39c0499ef642531031505926b8bb080ae3b15',
  '0xf44b0ae1f6e394703dc6f3fc306cbaa93bdb6f03',
  '0xf51b45ebf3728778a6a25e465f38bae091b097ec',
  '0xf5caf8d7a39593a9481cc2ad9a04c7e38efecb25',
  '0xf61e4ccc7220073e197a4d75dd96f9c9ea23ee32',
  '0xf695277e3f29b0ed1f495e046000312767fbe80f',
  '0xf6b77432899d5c9c988c46742b2af9eb34352be3',
  '0xf6f4dab44a34cce09063d13d5de9d04c249855ab',
  '0xf7b4810fad006a1dda012112ae34e6c3aa69aa4e',
  '0xf8066ee31e2536e882fafd3ae839b60b7a253d4e',
  '0xf86038c4ce667ea8496a473332177fd9182b60b1',
  '0xf877a53ebc734bfc7908641fee7dd9737db701f4',
  '0xf8d9d86a4594ffc975ca9c760c5887bd9a3b6232',
  '0xf91f10b6da7ed7d72faa597a1d25053ac46376e3',
  '0xf92e2fc91721536fc20ef73b885136b564f7d6b2',
  '0xfac9710a585c1b370c2b0a82700375bac3e6af1b',
  '0xfafbf5959e8939fcfa15db1afbe448c70730cc4e',
  '0xfc20986b4b1574e1b30738b830dc051ecc90c35b',
  '0xfd176f1d0870be2e9c21d37243061d4cbf0bdc3f',
  '0xfe23bdb9bf3d493b35f4103d0158b55eff4e23b3',
  '0xfe7a7d15199f1d0114f31b4bdfca287014f17401',
  '0xfea2e7485d5c7bb7b667a40a110991d0a5341c39',
  '0xfeeac5b657ad731d90d13dcd8f300607e6314433',
  '0xff409018f2a42922160df2fde96aa0004c24176e',
  '0xffc6dacd03ff6f48f491538f402c55cd887a7d93'
];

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

export function useWalletNFTsPaginated(address: `0x${string}` | undefined): PaginatedResult {
  const [allDiscoveredNFTs, setAllDiscoveredNFTs] = useState<NFT[]>([]);
  const [displayedNFTs, setDisplayedNFTs] = useState<NFT[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [initialLoadDone, setInitialLoadDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [contractsChecked, setContractsChecked] = useState(0);
  const publicClient = usePublicClient();

  // Discover all NFTs in background (one-time)
  useEffect(() => {
    if (!address || !publicClient || initialLoadDone) {
      return;
    }

    let isMounted = true;

    async function discoverNFTs() {
      if (!address || !publicClient) return;

      console.log("🔍 Starting background NFT discovery for", address);
      const discovered: NFT[] = [];

      // Check known contracts one by one
      for (let i = 0; i < KNOWN_GRAVITY_CONTRACTS.length; i++) {
        if (!isMounted) break;
        
        const contractAddress = KNOWN_GRAVITY_CONTRACTS[i];
        
        try {
          const balance = await publicClient.readContract({
            address: contractAddress,
            abi: ERC721_ABI,
            functionName: "balanceOf",
            args: [address],
          } as any);
          
          if ((balance as bigint) > 0n) {
            console.log(`✅ Found ${(balance as bigint).toString()} NFTs in contract ${i + 1}/${KNOWN_GRAVITY_CONTRACTS.length}`);
            
            let collectionName = undefined;
            try {
              collectionName = await publicClient.readContract({
                address: contractAddress,
                abi: ERC721_ABI,
                functionName: "name",
              } as any);
            } catch (e) {
              // Ignore
            }
            
            // Try to get token IDs
            const tokenIds: bigint[] = [];
            for (let j = 0; j < Number(balance as bigint) && j < 50; j++) {
              try {
                const tokenId = await publicClient.readContract({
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
            
            // Add NFTs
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
              // If can't enumerate, just show we have some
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
          console.log(`❌ Error checking contract ${i + 1}:`, err);
        }
        
        setContractsChecked(i + 1);
      }

      if (isMounted) {
        console.log(`🎉 Discovery complete! Found ${discovered.length} NFTs total`);
        setAllDiscoveredNFTs(discovered);
        setInitialLoadDone(true);
      }
    }

    discoverNFTs();

    return () => {
      isMounted = false;
    };
  }, [address, publicClient, initialLoadDone]);

  // Load metadata for current page
  const loadCurrentPage = useCallback(async () => {
    if (!publicClient || allDiscoveredNFTs.length === 0) return;

    setLoading(true);
    setError(null);

    try {
      const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
      const endIndex = startIndex + ITEMS_PER_PAGE;
      const pageNFTs = allDiscoveredNFTs.slice(startIndex, endIndex);

      console.log(`📄 Loading page ${currentPage}: NFTs ${startIndex + 1}-${Math.min(endIndex, allDiscoveredNFTs.length)}`);

      // Fetch metadata for this page only
      const nftsWithMetadata = await Promise.all(
        pageNFTs.map(async (nft) => {
          // Skip if we already have metadata
          if (nft.name || nft.image) return nft;

          try {
            const tokenURI = await publicClient.readContract({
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
            return nft; // Return without metadata
          }
        })
      );

      setDisplayedNFTs(nftsWithMetadata);
      console.log(`✅ Page ${currentPage} loaded with ${nftsWithMetadata.length} NFTs`);
    } catch (err: any) {
      console.error("Error loading page:", err);
      setError(err.message || "Failed to load NFT metadata");
    } finally {
      setLoading(false);
    }
  }, [publicClient, allDiscoveredNFTs, currentPage]);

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

  // Show progress during initial discovery
  const isDiscovering = !initialLoadDone && contractsChecked < KNOWN_GRAVITY_CONTRACTS.length;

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
