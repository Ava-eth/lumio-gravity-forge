# Hero Carousel Flexible System

## Overview

The hero carousel now supports **3 types of slides**:
1. **Collection slides** - Link to NFT collections (existing functionality)
2. **Event slides** - Announcements, launches, events (no collection required)
3. **Advert slides** - Promotional content, partnerships, ads

## Database Schema

### New Table: `hero_slides`

```sql
CREATE TABLE public.hero_slides (
  id uuid PRIMARY KEY,
  slide_type text NOT NULL, -- 'collection', 'event', 'advert'
  priority integer NOT NULL, -- Display order
  is_active boolean NOT NULL DEFAULT true,
  
  -- Collection reference (only for type='collection')
  collection_address text,
  
  -- Custom content (for events/adverts)
  title text,
  subtitle text,
  description text,
  
  -- Images
  image_url text, -- Logo/profile image
  banner_url text NOT NULL, -- Main hero banner (required)
  
  -- Link/CTA
  link_url text, -- Where to navigate
  link_text text, -- CTA button text
  
  -- Custom stats (for events/adverts)
  stat1_label text,
  stat1_value text,
  stat2_label text,
  stat2_value text,
  
  -- Scheduling
  start_date timestamptz,
  end_date timestamptz,
  
  created_by uuid,
  created_at timestamptz,
  updated_at timestamptz
);
```

## Slide Types Explained

### 1. Collection Slides
**Purpose**: Showcase NFT collections  
**Requires**: `collection_address`  
**Auto-populated**: Collection name, image, stats (floor price, volume)  
**Click behavior**: Navigate to collection page

**Example**:
```json
{
  "slide_type": "collection",
  "collection_address": "0x123...",
  "banner_url": "https://...",
  "priority": 1
}
```

### 2. Event Slides
**Purpose**: Announce events, launches, milestones  
**Requires**: `title`, `banner_url`  
**Optional**: subtitle, stats, CTA button  
**Click behavior**: Navigate to custom URL or show details

**Example**:
```json
{
  "slide_type": "event",
  "title": "Lumio NFT Launch Event",
  "subtitle": "Join us for the biggest NFT drop of the year",
  "banner_url": "https://...",
  "link_url": "/collections",
  "link_text": "Explore Collections",
  "stat1_label": "Total Prizes",
  "stat1_value": "10,000 G",
  "stat2_label": "Participants",
  "stat2_value": "500+",
  "priority": 1
}
```

### 3. Advert Slides
**Purpose**: Promotional content, partnerships, platform features  
**Requires**: `title`, `banner_url`  
**Optional**: subtitle, stats, CTA button  
**Click behavior**: Navigate to URL (internal or external)

**Example**:
```json
{
  "slide_type": "advert",
  "title": "List Your NFT Today",
  "subtitle": "Zero gas fees for the first 100 listings",
  "banner_url": "https://...",
  "link_url": "/create",
  "link_text": "Start Creating",
  "stat1_label": "Platform Fee",
  "stat1_value": "2.5%",
  "stat2_label": "Active Users",
  "stat2_value": "10K+",
  "priority": 2
}
```

## Features

### ✅ Flexible Content
- No collection required for events/adverts
- Custom titles, subtitles, descriptions
- Custom stats display
- CTA buttons with custom text

### ✅ Scheduling
- `start_date`: When to start showing the slide
- `end_date`: When to stop showing the slide
- Automatic filtering based on dates

### ✅ Priority Ordering
- Lower priority number = shown first
- Easy reordering in admin panel

### ✅ Active/Inactive Toggle
- Quickly enable/disable slides without deleting

### ✅ External Links
- Support for both internal (`/path`) and external (`https://...`) links
- External links open in new tab

## Admin Interface

### Creating a New Slide

**For Events/Adverts**:
1. Go to Admin → Hero Slides
2. Click "Add New Slide"
3. Select type: Event or Advert
4. Fill in:
   - Title (required)
   - Subtitle (optional)
   - Banner image URL (required)
   - Link URL (where to go when clicked)
   - Link text (CTA button text)
   - Custom stats (optional)
   - Priority (display order)
   - Start/end dates (optional)
5. Save

**For Collections**:
1. Select type: Collection
2. Choose collection from dropdown
3. Optionally override banner image
4. Set priority
5. Save

### Managing Slides

- **Reorder**: Drag and drop or use up/down arrows
- **Edit**: Click edit icon to modify any field
- **Toggle**: Enable/disable with active toggle
- **Delete**: Remove slide permanently
- **Preview**: See how it looks before publishing

## Migration Path

### Step 1: Create Database Table
Run `CREATE_HERO_SLIDES_TABLE.sql` in Supabase

### Step 2: Migrate Existing Collections (Optional)
```sql
-- Migrate existing hero_priority collections to hero_slides
INSERT INTO hero_slides (
  slide_type,
  priority,
  collection_address,
  banner_url,
  is_active
)
SELECT 
  'collection',
  hero_priority,
  contract_address,
  COALESCE(banner_image, display_image),
  true
FROM user_contracts
WHERE hero_priority IS NOT NULL
ORDER BY hero_priority;
```

### Step 3: Update Frontend
- ✅ HeroCarousel component updated (supports both old and new format)
- ⏳ Create HeroSlidesManager admin component
- ⏳ Add hook to fetch hero_slides
- ⏳ Update Index page to use new system

## Usage Examples

### Scenario 1: NFT Collection Launch
```sql
INSERT INTO hero_slides (slide_type, title, subtitle, banner_url, link_url, link_text, priority)
VALUES (
  'event',
  'New Collection: Cyber Punks',
  'Mint starts in 24 hours - Don''t miss out!',
  'https://example.com/cyber-punks-banner.jpg',
  '/collection/0x123...',
  'View Collection',
  1
);
```

### Scenario 2: Platform Feature Announcement
```sql
INSERT INTO hero_slides (slide_type, title, subtitle, banner_url, link_url, link_text, stat1_label, stat1_value, priority)
VALUES (
  'advert',
  'Introducing: Lazy Minting',
  'Create NFTs without upfront gas fees',
  'https://example.com/lazy-mint-banner.jpg',
  '/guide#lazy-minting',
  'Learn More',
  'Gas Savings',
  'Up to 90%',
  2
);
```

### Scenario 3: Partnership Announcement
```sql
INSERT INTO hero_slides (slide_type, title, subtitle, banner_url, link_url, link_text, start_date, end_date, priority)
VALUES (
  'advert',
  'Partnership with OpenSea',
  'Cross-marketplace listings now available',
  'https://example.com/opensea-partnership.jpg',
  'https://opensea.io',
  'Visit OpenSea',
  '2024-01-01',
  '2024-01-31',
  3
);
```

### Scenario 4: Time-Limited Event
```sql
INSERT INTO hero_slides (
  slide_type, title, subtitle, banner_url, link_url, link_text,
  stat1_label, stat1_value, stat2_label, stat2_value,
  start_date, end_date, priority
)
VALUES (
  'event',
  'Holiday NFT Giveaway',
  'Win exclusive NFTs - Limited time only!',
  'https://example.com/holiday-giveaway.jpg',
  '/events/holiday-giveaway',
  'Enter Now',
  'Prize Pool',
  '50 NFTs',
  'Time Left',
  '3 Days',
  '2024-12-20',
  '2024-12-31',
  1
);
```

## Benefits

### For Admins
- ✅ No need to create fake collections for events
- ✅ Full control over content and messaging
- ✅ Easy scheduling and management
- ✅ Mix collections with promotional content

### For Users
- ✅ More engaging homepage
- ✅ Clear CTAs for events and features
- ✅ Better discovery of platform features
- ✅ Timely announcements and updates

## Next Steps

1. ✅ Create database table (`CREATE_HERO_SLIDES_TABLE.sql`)
2. ✅ Update HeroCarousel component (supports both formats)
3. ⏳ Create admin interface (HeroSlidesManager component)
4. ⏳ Create hook to fetch slides (`useHeroSlides`)
5. ⏳ Update Index page to use new system
6. ⏳ Migrate existing hero collections (optional)
7. ⏳ Add image upload functionality
8. ⏳ Add preview mode

## API Reference

### Fetch Active Slides
```typescript
const { data: slides } = useQuery({
  queryKey: ['hero-slides'],
  queryFn: async () => {
    const { data, error } = await supabase
      .from('hero_slides')
      .select('*')
      .eq('is_active', true)
      .or(`start_date.is.null,start_date.lte.${new Date().toISOString()}`)
      .or(`end_date.is.null,end_date.gte.${new Date().toISOString()}`)
      .order('priority', { ascending: true });
    
    if (error) throw error;
    return data;
  }
});
```

### Create New Slide
```typescript
const { error } = await supabase
  .from('hero_slides')
  .insert({
    slide_type: 'event',
    title: 'My Event',
    banner_url: 'https://...',
    priority: 1,
    is_active: true
  });
```

### Update Slide
```typescript
const { error } = await supabase
  .from('hero_slides')
  .update({ title: 'Updated Title' })
  .eq('id', slideId);
```

### Delete Slide
```typescript
const { error } = await supabase
  .from('hero_slides')
  .delete()
  .eq('id', slideId);
```

---

**Status**: Database schema ready, HeroCarousel component updated  
**Next**: Create admin interface and hook
