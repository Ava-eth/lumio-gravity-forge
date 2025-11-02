# Enhanced About Us Editor - World-Class Document Editor

## 🎉 Overview

The new enhanced About Us editor is a world-class document editing experience with rich content blocks, emojis, images, code blocks, containers, and more. No SQL migrations required - all data is stored in the existing JSON `content` field.

## ✨ Key Features

### 1. **Content Blocks System**
Instead of simple text fields, content is now organized into blocks that can be:
- Reordered (move up/down)
- Deleted individually
- Mixed and matched to create rich layouts

### 2. **Block Types**

#### 📝 Text Block
- Rich text editor (ReactQuill) with full formatting toolbar
- Headers (1-5), bold, italic, underline, strike, blockquotes, code blocks
- Colors and background colors
- Text alignment (left, center, right)
- Lists (ordered, unordered)
- Indentation
- Links, images, videos
- Configurable title size (Small to Huge)
- Separate content formatting

#### 🖼️ Image Block
- URL-based image insertion (no file uploads = no SQL migrations!)
- Alt text for accessibility
- Optional captions
- Live preview
- Responsive sizing

#### 📦 Container Block (Callouts)
- **4 Types**: Info, Warning, Success, Error
- Color-coded backgrounds and borders
- Icons for each type:
  - Info: Blue with ℹ️ icon
  - Warning: Yellow with ⚠️ icon
  - Success: Green with ✓ icon
  - Error: Red with ⊗ icon
- Great for highlighting important information

#### 💻 Code Block
- Syntax-aware code editor
- **Supported Languages**:
  - JavaScript
  - TypeScript
  - Python
  - Solidity
  - Bash
  - JSON
- Monospace font
- Large text area for code snippets

#### 💬 Quote Block
- Formatted quotations
- Optional author attribution
- Styled with border and italic text
- Perfect for testimonials or notable quotes

#### ➖ Divider Block
- Simple horizontal rule
- Creates visual separation between sections
- Customizable styling

#### 😀 Emoji Block
- Standalone emoji display
- Large (6xl) size
- **5 Categories**:
  - 😀 Smileys (19 emojis)
  - 👍 Gestures (20 emojis)
  - 💻 Objects (15 emojis)
  - ❤️ Symbols (19 emojis)
  - 🌟 Nature (15 emojis)

### 3. **Rich Toolbar**

Enhanced ReactQuill toolbar with:
- **Headers**: H1-H5 + normal text
- **Text Formatting**: Bold, italic, underline, strikethrough, blockquote, code block
- **Colors**: Text color and background color pickers
- **Alignment**: Left, center, right
- **Lists**: Ordered, unordered, with indentation controls
- **Media**: Links, images, videos
- **Clean**: Remove formatting

### 4. **Emoji Picker**

- Beautiful dialog with categorized emojis
- 88 total emojis organized by category
- Click to insert into text or create emoji block
- Grid layout for easy browsing

### 5. **Quick Actions**

Each section has quick action buttons:
- 🖼️ **Add Image**: Opens dialog for URL-based image insertion
- 📦 **Add Container**: Opens dialog to create info/warning/success/error callout
- 😀 **Emoji**: Opens emoji picker
- ➕ **Add Block**: Dropdown to add text, quote, code, or divider blocks

### 6. **Block Management**

Each block has controls:
- ⬆️ **Move Up**: Move block higher in the list
- ⬇️ **Move Down**: Move block lower in the list
- 🗑️ **Delete**: Remove block (with confirmation dialog)

### 7. **Auto-Save**

- Toggle auto-save on/off
- Visual indicator when saving
- Preserves all block data in JSON format

## 🔧 Technical Architecture

### Data Structure

```typescript
interface ContentBlock {
  id: string;                    // Unique identifier
  type: 'text' | 'image' | 'container' | 'emoji' | 'divider' | 'code' | 'quote';
  content: any;                  // Block-specific content
  order: number;                 // Display order
}

// Stored in about_us_content.content as:
{
  blocks: ContentBlock[],
  // ... other legacy fields preserved for backward compatibility
}
```

### Block Content Structures

**Text Block:**
```typescript
{
  title: string;
  text: string;          // HTML from ReactQuill
  title_size: string;    // 'text-xl' to 'text-5xl'
  text_size: string;     // 'text-sm' to 'text-2xl'
  text_align: 'left' | 'center' | 'right';
}
```

**Image Block:**
```typescript
{
  url: string;
  alt: string;
  caption?: string;
}
```

**Container Block:**
```typescript
{
  type: 'info' | 'warning' | 'success' | 'error';
  content: string;
}
```

**Code Block:**
```typescript
{
  language: 'javascript' | 'typescript' | 'python' | 'solidity' | 'bash' | 'json';
  code: string;
}
```

**Quote Block:**
```typescript
{
  text: string;
  author?: string;
}
```

**Emoji Block:**
```typescript
{
  emoji: string;  // Single emoji character
}
```

**Divider Block:**
```typescript
{}  // No content needed
```

### Backward Compatibility

The editor automatically converts old format:
```typescript
{
  title: "...",
  content: "...",
  title_size: "...",
  content_size: "...",
  text_align: "..."
}
```

To new block format:
```typescript
{
  blocks: [{
    id: "1",
    type: "text",
    content: { /* old fields */ },
    order: 1
  }]
}
```

## 🎨 Styling

### Container Types

| Type | Background | Border | Icon |
|------|------------|--------|------|
| Info | Blue 50/950 | Blue 200/800 | ℹ️ Blue |
| Warning | Yellow 50/950 | Yellow 200/800 | ⚠️ Yellow |
| Success | Green 50/950 | Green 200/800 | ✓ Green |
| Error | Red 50/950 | Red 200/800 | ⊗ Red |

Dark mode support built-in with Tailwind dark: variants.

## 📝 Usage Guide

### Adding Content

1. **Select a Tab**: Choose which section to edit (About, Mission, Team, etc.)

2. **Add Blocks**:
   - Click "Add Image" for image blocks
   - Click "Add Container" for callout boxes
   - Click "Emoji" for standalone emojis
   - Use "Add Block" dropdown for text, quote, code, or dividers

3. **Edit Blocks**: Each block type has its own editing interface:
   - Text blocks have rich editor + title controls
   - Image blocks have URL + alt text fields
   - Containers have type selector + content textarea
   - Code blocks have language selector + code textarea
   - Quote blocks have text + optional author

4. **Reorder**: Use ⬆️⬇️ buttons to move blocks

5. **Save**: 
   - Enable auto-save for automatic saving
   - Or click "Save Changes" button manually

### Best Practices

1. **Use Containers for Important Info**: Highlight key points with info/warning/success containers
2. **Add Alt Text to Images**: Always provide descriptive alt text for accessibility
3. **Break Up Long Text**: Use multiple text blocks with dividers instead of one huge block
4. **Use Quotes for Testimonials**: Quote blocks are perfect for user testimonials or notable statements
5. **Code Blocks for Examples**: Use code blocks to showcase code snippets with proper syntax highlighting
6. **Emojis Sparingly**: Large emoji blocks work great as section headers or attention grabbers

### Image Guidelines

Since images are URL-based:
1. Host images on a CDN or image hosting service
2. Use absolute URLs (https://...)
3. Ensure images are publicly accessible
4. Consider image optimization for fast loading
5. Use descriptive alt text for SEO and accessibility

## 🚀 Migration from Old Editor

No migration needed! The new editor:
- ✅ Reads old format automatically
- ✅ Converts to blocks on first load
- ✅ Preserves all existing data
- ✅ Saves in new format going forward

## 🛠️ Component Location

- **New Editor**: `/src/components/admin/AboutUsEditorNew.tsx`
- **Old Editor**: `/src/components/admin/AboutUsEditor.tsx` (preserved for reference)
- **Admin Page**: `/src/pages/Admin.tsx` (updated to use new editor)

## 🔒 Security

- Admin-only access via `x-admin-wallet` header
- Wallet address validation
- Supabase Row Level Security (RLS) policies
- HTML sanitization via ReactQuill

## 🎯 Future Enhancements

Possible additions (without SQL migrations):
- [ ] Columns/grid layouts
- [ ] Tables
- [ ] Embeds (YouTube, Twitter, etc.)
- [ ] Accordions/collapsibles
- [ ] Tabs within sections
- [ ] Custom CSS classes per block
- [ ] Block templates/presets
- [ ] Markdown import/export
- [ ] Preview mode
- [ ] Revision history
- [ ] Block duplication
- [ ] Drag & drop reordering
- [ ] Media library modal
- [ ] Color theme presets

## 📖 Example Usage

```tsx
// The editor automatically manages all blocks
// Just render the component:

import { AboutUsEditorNew } from '@/components/admin/AboutUsEditorNew';

function AdminPage() {
  return (
    <div>
      <AboutUsEditorNew />
    </div>
  );
}
```

## 🐛 Troubleshooting

### Blocks Not Saving
- Check auto-save toggle is enabled, or click "Save Changes"
- Verify wallet is connected and has admin privileges
- Check browser console for errors

### Images Not Displaying
- Verify URL is absolute and publicly accessible
- Check CORS headers on image host
- Ensure URL uses https://

### Rich Text Not Formatting
- ReactQuill requires proper HTML
- Use toolbar buttons instead of manual HTML
- Check browser console for Quill errors

## 📚 Resources

- [ReactQuill Docs](https://github.com/zenoamaro/react-quill)
- [Quill Editor](https://quilljs.com/)
- [TailwindCSS](https://tailwindcss.com/)
- [Lucide Icons](https://lucide.dev/)

---

**Built with ❤️ for Lumio Gravity Forge**
