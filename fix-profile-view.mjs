import { readFileSync, writeFileSync } from 'fs';

// Read the file
const filePath = 'src/pages/Profile.tsx';
const lines = readFileSync(filePath, 'utf8').split('\n');

// Delete lines 896-1404 (0-indexed: 895-1403) and insert correct code
const before = lines.slice(0, 895);  // Lines before 896
const after = lines.slice(1404);   // Lines after 1404

const newCode = [
  '        case "collectibles":',
  '          return <GravityCollectibles walletAddress={targetAddress} isOwnProfile={isOwnProfile} />;',
  '        case "contracts":',
  '          return <DeployedContracts walletAddress={targetAddress} />;',
  '        case "erc20":',
  '          return <UserERC20Manager />;',
  '        case "settings":',
  '          return <ProfileSettings profileUser={profileUser} onUpdateProfile={handleUpdateProfile} />;',
  '        case "create":',
  '          return <UnifiedNFTCreationInterface />;',
  '        case "auction":',
  '          return <AuctionInterface />;',
  '        case "verification":',
  '          return <VerificationPanel profileAddress={targetAddress} />;',
  '        default:',
  '          break; // Fall through to main profile view',
  '      }',
  '    }',
  '',
  '    // Main profile view for all users (new OpenSea style)',
  '    return (',
  '      <div className="space-y-4 sm:space-y-6 w-full max-w-7xl mx-auto">',
  '        {/* Profile header - OpenSea/Magic Eden style */',
  '        <div className="relative">',
];

const fixed = [...before, ...newCode, ...after].join('\n');

writeFileSync(filePath, fixed, 'utf8');
console.log('✅ Fixed Profile.tsx - removed lines 896-1404 (old view) and added proper switch cases');
