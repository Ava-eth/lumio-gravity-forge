# Deploy Edge Functions - Manual Steps

Since the Supabase CLI requires authentication, deploy these functions through the Supabase Dashboard:

## Step 1: Deploy via Supabase Dashboard

1. Go to your Supabase Dashboard
2. Navigate to **Edge Functions** section
3. Click **"New Function"** or **"Deploy new version"**

### Function 1: sync-external-collections

**Path**: `supabase/functions/sync-external-collections/index.ts`

Copy the entire file content and paste into the dashboard editor, then deploy.

### Function 2: update-collection-stats

**Path**: `supabase/functions/update-collection-stats/index.ts`

Copy the entire file content and paste into the dashboard editor, then deploy.

## Step 2: Get Function URLs

After deployment, your function URLs will be:
```
https://[YOUR_PROJECT_REF].supabase.co/functions/v1/sync-external-collections
https://[YOUR_PROJECT_REF].supabase.co/functions/v1/update-collection-stats
```

## Step 3: Initial Sync (see below)
