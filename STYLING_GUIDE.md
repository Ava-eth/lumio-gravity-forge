# LUMIO Styling Guide

## Theme: Ultra-Dark + Orange

**Primary Color:** `#F97316` (LUMIO Orange)  
**Background:** Near-black `#060708`  
**Philosophy:** Dark UI with vibrant orange accents - **NO WHITE OUTLINES OR BORDERS**

---

## 🚫 CRITICAL: NO WHITE OUTLINES

### The Problem
Default Tailwind/Radix focus rings use `ring-offset-background` which creates **white gaps** around focused elements on dark themes. This looks unprofessional and breaks the LUMIO aesthetic.

### The Solution
**ALWAYS** use LUMIO orange for focus rings with **NO offset**:

```typescript
// ✅ CORRECT - LUMIO orange, no offset
className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lumio-primary/50"

// ❌ WRONG - creates white gap
className="ring-offset-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
```

---

## Focus Ring Patterns

### Interactive Elements (Buttons, Inputs, etc.)

```tsx
// ✅ Good Pattern
<input 
  className="border border-input bg-background focus-visible:ring-2 focus-visible:ring-lumio-primary/50"
/>

// ❌ Bad Pattern (has white offset)
<input 
  className="border border-input ring-offset-background focus-visible:ring-offset-2"
/>
```

### Custom Components

When building new components, follow this template:

```tsx
const MyComponent = React.forwardRef<HTMLDivElement, Props>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        "rounded-md border border-border bg-background",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lumio-primary/50",
        "transition-colors",
        className
      )}
      {...props}
    />
  )
);
```

---

## Border Colors

### DO Use:
- `border-border` - Dark orange border (default)
- `border-input` - Input field borders
- `border-lumio-primary/20` - Subtle orange borders
- `border-muted` - Very subtle borders

### DON'T Use:
- ❌ `border-white` - Never
- ❌ `border-gray-500` - Use semantic tokens
- ❌ Any hardcoded light colors

---

## Color Tokens

Always use semantic tokens from `src/index.css`:

```typescript
// Primary colors
--lumio-primary: 30 90% 50%      // Orange
--lumio-secondary: 25 70% 35%    // Dark orange
--lumio-accent: 35 95% 55%       // Bright orange

// Backgrounds
--background: 210 14% 3%         // Near black
--card: 20 15% 8%                // Card background
--muted: 20 10% 12%              // Muted surfaces

// Borders
--border: 25 20% 15%             // Default border
--input: 25 20% 15%              // Input borders
```

### Usage in Tailwind:

```tsx
// ✅ Correct
<div className="bg-lumio-primary text-primary-foreground border-border">

// ❌ Wrong (hardcoded colors)
<div className="bg-[#F97316] text-white border-gray-800">
```

---

## Component Examples

### Button

```tsx
// ✅ Good
<Button className="focus-visible:ring-2 focus-visible:ring-lumio-primary/50">
  Click Me
</Button>

// ❌ Bad (white ring offset)
<Button className="ring-offset-background focus-visible:ring-offset-2">
  Click Me
</Button>
```

### Input

```tsx
// ✅ Good
<Input 
  className="border-input focus-visible:ring-2 focus-visible:ring-lumio-primary/50"
  placeholder="Enter text..."
/>

// ❌ Bad
<Input 
  className="border-white focus:ring-white"
  placeholder="Enter text..."
/>
```

### Dialog/Modal

```tsx
// ✅ Good
<DialogContent className="border-border bg-background">
  <DialogClose className="focus:ring-2 focus:ring-lumio-primary/50" />
</DialogContent>

// ❌ Bad
<DialogContent className="border-white bg-background">
  <DialogClose className="ring-offset-background focus:ring-offset-2" />
</DialogContent>
```

---

## Global CSS Override

The following is already set in `src/index.css` to enforce LUMIO orange focus:

```css
/* Global focus ring styling - LUMIO orange only */
*:focus-visible {
  @apply outline-none ring-2 ring-lumio-primary/50 ring-offset-0;
}

/* Override default focus rings */
button:focus-visible,
input:focus-visible,
textarea:focus-visible,
select:focus-visible {
  @apply outline-none ring-2 ring-lumio-primary/50 ring-offset-0;
}

/* Ensure no white outlines anywhere */
*:focus {
  outline: none !important;
}
```

---

## UI Component Checklist

All shadcn components in `src/components/ui/` have been updated:

- ✅ `button.tsx` - LUMIO orange focus
- ✅ `input.tsx` - LUMIO orange focus
- ✅ `textarea.tsx` - LUMIO orange focus
- ✅ `select.tsx` - LUMIO orange focus
- ✅ `dialog.tsx` - LUMIO orange focus, border-border
- ✅ `sheet.tsx` - LUMIO orange focus
- ✅ `checkbox.tsx` - LUMIO orange focus
- ✅ `switch.tsx` - LUMIO orange focus
- ✅ `tabs.tsx` - LUMIO orange focus
- ✅ `toggle.tsx` - LUMIO orange focus
- ✅ `slider.tsx` - LUMIO orange focus

**When creating NEW components**, follow the patterns above.

---

## Debugging White Outlines

If you spot a white outline or border:

1. **Check for `ring-offset-*`** classes - remove them
2. **Replace `ring-ring`** with `ring-lumio-primary/50`
3. **Replace `ring-offset-background`** - delete it entirely
4. **Replace `border-white`** with `border-border` or `border-lumio-primary/20`
5. **Check Radix UI primitives** - they often have default ring styles

### Quick Fix Pattern:

```typescript
// Before (white outline issue)
className="ring-offset-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"

// After (LUMIO orange, no offset)
className="focus-visible:ring-2 focus-visible:ring-lumio-primary/50"
```

---

## Design Principles

1. **Dark First** - All designs assume dark background
2. **Orange Accent** - LUMIO orange for all interactive states
3. **Subtle Borders** - Use `border-border` (dark orange) not white/gray
4. **No Offsets** - Focus rings sit directly on the element (no white gaps)
5. **Consistent Opacity** - Use `/50` for subtle effects, `/20` for very subtle

---

## Common Mistakes to Avoid

❌ **DON'T:**
```typescript
// White ring offset
focus-visible:ring-offset-2 ring-offset-background

// White borders
border-white border-gray-500

// Hardcoded colors
bg-[#ffffff] text-[#000000]

// Generic ring color
focus-visible:ring-ring
```

✅ **DO:**
```typescript
// LUMIO orange ring, no offset
focus-visible:ring-2 focus-visible:ring-lumio-primary/50

// Semantic borders
border-border border-input border-lumio-primary/20

// Semantic colors
bg-background text-foreground bg-lumio-primary

// Specific orange ring
focus-visible:ring-lumio-primary/50
```

---

## Summary

**Remember:** This is a **dark theme with orange accents**. Every focus state, hover effect, and interactive indicator should use LUMIO orange, not white. The global CSS handles most cases, but always double-check when building new components.

**When in doubt:** Look at existing UI components in `src/components/ui/` for reference patterns.
