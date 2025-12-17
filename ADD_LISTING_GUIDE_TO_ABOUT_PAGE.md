# Adding NFT Collection Listing Guide to /about Page

## ✅ NEW: Add New Section Button Available!

The About Us Editor now has an "Add New Section" button! Follow these steps:

### Step 1: Navigate to Admin Panel
1. Go to https://lumio.markets/admin
2. Connect your admin wallet
3. Click on "About Us" section in the admin menu

### Step 2: Create New Section
1. Click the **"+ Add New Section"** button (top right, above the tabs)
2. Enter Section Label: `List Your Collection`
3. Click "Create Section"
4. You'll see a new tab appear with a default text block

### Step 3: Add Content Blocks
Now you can add content blocks to your new section. Use the buttons at the top:

- **"+ Add Block"** dropdown - for Text, Quote, Code, Divider blocks
- **"Add Image"** button - for image blocks
- **"Add Container"** button - for info/warning/success/error boxes
- **"Emoji"** button - for emoji blocks

### Step 4: Copy Content from Documentation

Open `c:\Users\Avalo\Downloads\message (18).txt` and copy the formatted content sections into your blocks.

**Quick blocks to create:**

1. **Text Block**: Title "NFT Collection Listing Guide" + intro paragraph
2. **Container (info)**: Quick requirements checklist
3. **Text Block**: "1. Contract Requirements" + HTML content
4. **Text Block**: "2. Metadata Standards" + HTML content  
5. **Text Block**: "3. Submission Process" + HTML content
6. **Text Block**: "4. Verification Criteria" + HTML content
7. **Text Block**: "5. Indexing Process" + HTML content
8. **Text Block**: "6. Special Features" + HTML content
9. **Text Block**: "7. Contact & Support" + HTML content
10. **Text Block**: "8. FAQ" + HTML content
11. **Container (success)**: CTA "Ready to list? Email team@lumio.markets"

### Step 5: Save & Verify
1. Toggle "Auto-save" ON (top right) OR click "Save Changes" after each edit
2. Visit https://lumio.markets/about
3. Verify "List Your Collection" appears in the menu
4. Check all content displays correctly

---

## Alternative: Manual SQL Insert

If you prefer SQL (requires database access):

```sql
INSERT INTO about_us_content (
  section_id,
  section_label,
  content,
  section_order,
  is_active
) VALUES (
  'collection-listing',
  'List Your Collection',
  -- See add-collection-listing-guide.mjs for full JSON content
  '{...}'::jsonb,
  (SELECT COALESCE(MAX(section_order), 0) + 1 FROM about_us_content),
  true
);
```

---

   ### Block 1: Introduction
   - Type: **Text**
   - Title: `NFT Collection Listing Guide`
   - Title Size: `text-4xl`
   - Text: 
     ```
     Lumio Marketplace is a curated NFT marketplace on Gravity Chain (chainId: 1625) that showcases **verified collections only**. This guide explains the requirements and process for listing your NFT collection on our platform.
     ```

   ### Block 2: Quick Requirements
   - Type: **Container**
   - Container Type: `info`
   - Content:
     ```
     ✅ Quick Requirements: NFT contract on Gravity Chain (chainId: 1625) • ERC721/ERC1155 standard • OpenSea metadata format • IPFS or HTTPS hosting • Verified on Gravity Explorer (recommended)
     ```

   ### Block 3: Contract Requirements
   - Type: **Text**
   - Title: `1. Contract Requirements`
   - Title Size: `text-3xl`
   - Text: 
     ```html
     <h4 class="text-xl font-semibold mt-4 mb-2">Supported Token Standards</h4>
     <ul>
       <li><strong>ERC721</strong>: Must implement <code>tokenURI()</code>, <code>ownerOf()</code>, <code>balanceOf()</code></li>
       <li><strong>ERC1155</strong>: Must implement <code>uri()</code>, <code>balanceOf()</code></li>
     </ul>
     
     <h4 class="text-xl font-semibold mt-6 mb-2">Deployment Requirements</h4>
     <ul>
       <li>Deployed on <strong>Gravity Chain</strong> (chainId: 1625, RPC: https://rpc.gravity.xyz)</li>
       <li>Emit standard <strong>Transfer</strong> events</li>
       <li>Implement <code>tokenURI()</code> or <code>uri()</code> that returns valid metadata URI</li>
       <li>Publicly accessible (no paywalls)</li>
     </ul>
     ```

   Continue for all 11 blocks... (see full content in message (18).txt)

4. **Activate Section**:
   - Toggle "Is Active" to ON
   - Click "Save Changes"

5. **Verify**:
   - Visit https://lumio.markets/about
   - Check that "List Your Collection" appears in the menu

---

## Option 2: Direct SQL Insert (For Admin with Database Access)

If you have direct database access, run this SQL:

```sql
-- Insert the collection listing guide section
INSERT INTO about_us_content (
  section_id,
  section_label,
  content,
  section_order,
  is_active
) VALUES (
  'collection-listing',
  'List Your Collection',
  '{
    "blocks": [
      {
        "id": "intro",
        "type": "text",
        "order": 1,
        "content": {
          "title": "NFT Collection Listing Guide",
          "title_size": "text-4xl",
          "text": "<p>Lumio Marketplace is a curated NFT marketplace on Gravity Chain (chainId: 1625) that showcases <strong>verified collections only</strong>. This guide explains the requirements and process for listing your NFT collection on our platform.</p>",
          "text_align": "left"
        }
      },
      {
        "id": "requirements",
        "type": "container",
        "order": 2,
        "content": {
          "type": "info",
          "content": "✅ Quick Requirements: NFT contract on Gravity Chain (chainId: 1625) • ERC721/ERC1155 standard • OpenSea metadata format • IPFS or HTTPS hosting • Verified on Gravity Explorer (recommended)"
        }
      }
      // ... (add remaining blocks - see full JSON in add-collection-listing-guide.mjs)
    ]
  }'::jsonb,
  (SELECT COALESCE(MAX(section_order), 0) + 1 FROM about_us_content),
  true
);
```

---

## Option 3: Copy from Existing Documentation

Since RLS policies are blocking direct inserts, the easiest approach is:

1. Open the admin panel at `/admin`
2. Click "About Us Editor"
3. Use the visual editor to paste the content from `message (18).txt`
4. The editor handles all permissions correctly

---

## Quick Summary

**What**: Add complete NFT Collection Listing Guide to /about page  
**Where**: https://lumio.markets/about  
**How**: Use admin panel's About Us Editor (safest method)  
**Content Source**: `c:\Users\Avalo\Downloads\message (18).txt`

**Sections to include**:
1. Contract Requirements
2. Metadata Standards
3. Submission Process
4. Verification Criteria
5. Indexing Process
6. Special Features
7. Contact & Support
8. FAQ

**Contact info used**:
- Email: team@lumio.markets
- Discord: https://discord.gg/lumio
