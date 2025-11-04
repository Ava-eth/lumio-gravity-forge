# Bootcamp Signup System Guide

## Overview

The Bootcamp Signup System allows users to register for the Lumio Bootcamp and enables administrators to track and manage participant signups. The system includes collection ownership verification to ensure participants have deployed collections on the Gravity Chain.

## Features

### For Users (Bootcamp Page)

1. **Signup Dialog**
   - Accessible via prominent "Sign Up for Free" button on the bootcamp page
   - Collects essential participant information:
     - Full Name
     - Discord Link (for community connection)
     - Project Name
     - Collection Address (NFT contract deployed on Gravity Chain)
   - Real-time validation of Ethereum addresses
   - Collection ownership verification before signup completion

2. **Floating Video Button**
   - Fixed-position button (bottom-right corner)
   - Quick access to video content during bootcamp classes
   - Doesn't scroll with page for easy access
   - Only appears when a class video is selected

3. **Verification Process**
   - Automatically verifies that the connected wallet owns the provided collection address
   - Checks against the `user_contracts` table in the database
   - Only verified signups are marked as complete
   - Prevents duplicate signups (unique constraints on user_id and wallet_address)

### For Admins (Admin Panel)

1. **Participants Tab**
   - Located within the Bootcamp section of the admin panel
   - Two tabs: "Classes" (existing) and "Participants" (new)

2. **Statistics Dashboard**
   - Total signups count
   - Verified participants count
   - Recent signups (last 24 hours)

3. **Participant Management**
   - **Search**: By name, wallet address, or project name
   - **Filters**: View all, verified only, or unverified only
   - **Real-time Updates**: Automatically refreshes when new signups occur
   - **Auto-refresh**: Every 30 seconds to stay current

4. **Participant Information**
   - User avatar and full name
   - Wallet address with link to blockchain explorer
   - Project name
   - Collection address with collection name (from blockchain)
   - Discord link
   - Verification status badge
   - Registration timestamp

5. **CSV Export**
   - Export wallet addresses of participants
   - Filters apply to export (e.g., export only verified participants)
   - One-click download for marketing/communication purposes

## Database Schema

### `bootcamp_signups` Table

```sql
CREATE TABLE bootcamp_signups (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id),
  wallet_address TEXT NOT NULL,
  full_name TEXT NOT NULL,
  discord_link TEXT,
  project_name TEXT NOT NULL,
  collection_address TEXT NOT NULL,
  is_verified BOOLEAN DEFAULT false,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id),
  UNIQUE(wallet_address)
);
```

### Key Columns

- **user_id**: References authenticated user (auth.users)
- **wallet_address**: Connected wallet address (unique)
- **full_name**: Participant's full name
- **discord_link**: Discord profile or server link
- **project_name**: Name of their NFT project
- **collection_address**: Smart contract address of their NFT collection
- **is_verified**: Whether collection ownership has been verified
- **verified_at**: Timestamp of verification

## Security & Permissions

### Row Level Security (RLS)

1. **User Access**
   - Users can view only their own signup
   - Users can insert their own signup
   - Users can update their own signup

2. **Admin Access**
   - Platform admins can view all signups
   - Platform admins can update verification status
   - Admin check: `(auth.uid() IN (SELECT id FROM users WHERE (privileges->>'platform_admin')::boolean = true))`

### Verification Function

```sql
CREATE OR REPLACE FUNCTION verify_collection_ownership(
  p_wallet_address TEXT,
  p_collection_address TEXT
) RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM user_contracts
    WHERE LOWER(user_wallet) = LOWER(p_wallet_address)
      AND LOWER(contract_address) = LOWER(p_collection_address)
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

## Components

### 1. BootcampSignupDialog.tsx

**Location**: `src/components/bootcamp/BootcampSignupDialog.tsx`

**Props**:
- `open`: boolean - Controls dialog visibility
- `onOpenChange`: (open: boolean) => void - Callback when dialog state changes

**Features**:
- Form validation for all fields
- Ethereum address format validation
- Collection ownership verification via RPC
- Loading states for submission and verification
- Error handling with toast notifications
- Success feedback with verification status

**Usage**:
```tsx
<BootcampSignupDialog 
  open={showSignupDialog} 
  onOpenChange={setShowSignupDialog}
/>
```

### 2. FloatingVideoButton.tsx

**Location**: `src/components/bootcamp/FloatingVideoButton.tsx`

**Props**:
- `videoUrl`: string (optional) - Direct video URL to display
- `onOpenVideoPanel`: () => void (optional) - Callback to open custom video player

**Features**:
- Fixed position (bottom-right corner)
- Gradient purple-to-blue styling
- Play icon with tooltip
- Hover animation (scale effect)
- Fallback to dialog if no callback provided

**Usage**:
```tsx
<FloatingVideoButton 
  videoUrl={selectedClass.video_url}
  onOpenVideoPanel={() => setSelectedClass(selectedClass)}
/>
```

### 3. AdminBootcampSignups.tsx

**Location**: `src/components/admin/AdminBootcampSignups.tsx`

**Features**:
- Real-time subscription to signup changes
- Search and filter functionality
- Stats cards with counts
- Data table with all participant information
- CSV export functionality
- Auto-refresh every 30 seconds

**Integration**:
```tsx
// In AdminBootcamp.tsx
<Tabs value={activeTab} onValueChange={setActiveTab}>
  <TabsList>
    <TabsTrigger value="classes">Classes</TabsTrigger>
    <TabsTrigger value="participants">Participants</TabsTrigger>
  </TabsList>
  
  <TabsContent value="classes">
    {/* Existing class management */}
  </TabsContent>
  
  <TabsContent value="participants">
    <AdminBootcampSignups />
  </TabsContent>
</Tabs>
```

## API Endpoints

### RPC Functions

#### `get_bootcamp_signups(p_limit, p_offset, p_verified_only)`

Returns paginated list of bootcamp signups with user details and collection names.

**Parameters**:
- `p_limit`: INTEGER - Number of records to return (default: 100)
- `p_offset`: INTEGER - Number of records to skip (default: 0)
- `p_verified_only`: BOOLEAN - Filter to only verified signups (default: false)

**Returns**:
```json
[
  {
    "id": "uuid",
    "user_id": "uuid",
    "wallet_address": "0x...",
    "full_name": "John Doe",
    "discord_link": "https://discord.gg/...",
    "project_name": "My NFT Project",
    "collection_address": "0x...",
    "collection_name": "My Collection",
    "is_verified": true,
    "verified_at": "2024-11-04T12:00:00Z",
    "created_at": "2024-11-04T10:00:00Z",
    "avatar_url": "https://...",
    "username": "johndoe"
  }
]
```

#### `verify_collection_ownership(p_wallet_address, p_collection_address)`

Verifies that a wallet address owns a specific collection.

**Parameters**:
- `p_wallet_address`: TEXT - Wallet address to verify
- `p_collection_address`: TEXT - Collection contract address

**Returns**: BOOLEAN - true if ownership verified, false otherwise

## User Flow

### Signup Process

1. User visits Bootcamp page
2. Clicks "Sign Up for Free" button in the CTA banner
3. Dialog opens with signup form
4. User fills in:
   - Full Name
   - Discord Link
   - Project Name
   - Collection Address (must be deployed on Gravity Chain)
5. User submits form
6. System verifies collection ownership:
   - Checks `user_contracts` table
   - Confirms connected wallet owns the collection
7. If verified:
   - Record inserted with `is_verified = true`
   - Success message shown
8. If not verified:
   - Error message explaining verification failed
   - User can correct collection address and retry

### Admin Monitoring

1. Admin logs into admin panel
2. Navigates to Bootcamp section
3. Clicks "Participants" tab
4. Views all signups with filtering options:
   - All Signups
   - Verified Only
   - Unverified Only
5. Can search by name, wallet, or project
6. Exports wallet addresses for communication

## Migration

### Apply Database Migration

**Option 1: Supabase CLI**
```bash
cd /workspaces/lumio-gravity-forge
supabase db push
```

**Option 2: Supabase Dashboard**
1. Go to Supabase Dashboard → SQL Editor
2. Open `supabase/migrations/20251104_bootcamp_signups.sql`
3. Copy and paste the SQL
4. Run the migration

### Verify Migration

```sql
-- Check table exists
SELECT * FROM bootcamp_signups LIMIT 1;

-- Test verification function
SELECT verify_collection_ownership('0xYourWallet', '0xYourCollection');

-- Test RPC function
SELECT * FROM get_bootcamp_signups(10, 0, false);
```

## Testing

### Test Signup Flow

1. Connect wallet on bootcamp page
2. Click "Sign Up for Free"
3. Fill in form with valid collection address
4. Submit and verify success message
5. Try signing up again (should show "already signed up" error)
6. Check admin panel to see your signup

### Test Admin Panel

1. Log in as platform admin
2. Go to Bootcamp → Participants tab
3. Verify you see the test signup
4. Test search functionality
5. Test filter tabs (All, Verified, Unverified)
6. Test CSV export

### Test Floating Video Button

1. On bootcamp page, click any class card
2. Video dialog opens
3. Verify floating play button appears in bottom-right
4. Click floating button to reopen video
5. Verify button stays fixed during scrolling

## Troubleshooting

### Signup Not Working

1. **Check wallet connection**: Ensure wallet is connected
2. **Verify collection address**: Must be valid Ethereum address format (0x...)
3. **Check ownership**: Wallet must actually own the collection (check `user_contracts` table)
4. **Database errors**: Check Supabase logs for RLS policy issues

### Admin Panel Not Showing Signups

1. **Check admin privileges**: Verify user has `platform_admin` in privileges JSON
2. **Check RLS policies**: Ensure policies are applied correctly
3. **Check migration**: Verify `bootcamp_signups` table exists

### Floating Button Not Appearing

1. **Check class selection**: Button only shows when a class is selected
2. **Check video URL**: Ensure class has a valid video_url
3. **Check component mount**: Verify FloatingVideoButton is in JSX

## Future Enhancements

- Email notifications for new signups
- Automated verification via blockchain API
- Participant dashboard to track bootcamp progress
- Certificate generation upon bootcamp completion
- Integration with Discord for automatic role assignment
- Analytics on signup conversion rates
- Waitlist functionality for upcoming bootcamp cohorts

## Related Documentation

- [USER_TRACKING_IMPLEMENTATION.md](./USER_TRACKING_IMPLEMENTATION.md) - Admin user tracking system
- [BOOTCAMP_IMPLEMENTATION.md](./BOOTCAMP_IMPLEMENTATION.md) - Overall bootcamp system
- [CONTRACT_UPDATE_COMPLETE.md](./CONTRACT_UPDATE_COMPLETE.md) - Smart contract details

## Support

For issues or questions:
1. Check Supabase logs for database errors
2. Check browser console for frontend errors
3. Verify migration was applied successfully
4. Ensure wallet is connected and has proper permissions
