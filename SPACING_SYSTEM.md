# LUMIO Spacing System

This document defines the standardized spacing system used across all components for consistent alignment and professional appearance.

## Global Spacing Standards

### Container Padding
- **Desktop/Tablet/Mobile**: `px-4` (16px horizontal padding)
- **Applied to**: `.container` wrappers in main page sections

### Section Vertical Spacing
- **Between major sections**: `space-y-12` (48px gap)
  - Applied to: Main page layout wrapper
  - Sections: Spotlight → Explore/Stats → Upcoming Projects

- **Individual section padding**: `py-8` (32px top/bottom)
  - Applied to: All major section components
  - Components: `<Spotlight>`, `<UpcomingProjects>`, etc.

### Component Internal Spacing
- **Component content gaps**: `space-y-6` (24px gap)
  - Applied to: Internal component elements
  - Components: NFTSortedList, TrendingCollectionsChart

### Grid Layouts
- **Default grid gap**: `gap-6` (24px)
- **Large screen grid gap**: `lg:gap-8` (32px)
- **Applied to**: Main two-column layout (Explore + Stats)

## Component-Specific Spacing

### Spotlight Section
```tsx
<section className="relative pt-8 px-4 max-w-7xl mx-auto">
```
- **Top padding**: `pt-8` (first section, less padding needed)
- **Horizontal padding**: `px-4` (consistent with containers)
- **Max width**: `max-w-7xl` (constrain very wide screens)

### NFTSortedList Component
```tsx
<div className="space-y-6 w-full">
```
- **No vertical padding**: Handled by parent grid
- **Internal spacing**: `space-y-6` between header and grid
- **Width**: `w-full` (fill grid column)

### TrendingCollectionsChart Component
```tsx
<section className="relative space-y-6 w-full">
```
- **No vertical padding**: Handled by parent grid
- **Internal spacing**: `space-y-6` between header and content
- **Table cell padding**: `p-2` (tight for sidebar)

### UpcomingProjects Component
```tsx
<section className="relative py-8">
```
- **Vertical padding**: `py-8` (consistent section padding)
- **No horizontal padding**: Uses parent container padding

## Card/Element Spacing

### Cards
- **Internal padding**: `p-3` to `p-6` (depends on card size)
- **Gap between cards**: `gap-4` or `gap-6`

### Table Cells
- **Dense tables**: `p-2` (TrendingCollectionsChart in sidebar)
- **Regular tables**: `p-3` to `p-4`

### Buttons & Form Elements
- **Gap between buttons**: `gap-2` to `gap-4`
- **Internal button padding**: Handled by button size variants

## Responsive Spacing

### Mobile (`< 768px`)
- **Container padding**: `px-4` (16px)
- **Grid gaps**: `gap-4` (16px)
- **Section spacing**: `space-y-8` to `space-y-12`

### Tablet (`md: 768px+`)
- **Container padding**: `px-4` (same as mobile)
- **Grid gaps**: `gap-6` (24px)
- **Section spacing**: `space-y-12` (48px)

### Desktop (`lg: 1024px+`)
- **Container padding**: `px-4` (same)
- **Grid gaps**: `lg:gap-8` (32px)
- **Section spacing**: `space-y-12` (48px)

## Rules for Consistency

1. **Never mix padding levels**
   - ❌ Don't use `py-6` in one section and `py-12` in another
   - ✅ Use `py-8` consistently across all sections

2. **Remove redundant spacing**
   - ❌ Don't add `py-6` to component AND parent container
   - ✅ Only apply padding at one level (preferably parent)

3. **Use space-y for vertical stacking**
   - ❌ Don't use individual `mb-4`, `mt-6`, etc.
   - ✅ Use `space-y-6` on parent container

4. **Grid gaps scale with screen size**
   - ❌ Don't use fixed gap across all breakpoints
   - ✅ Use `gap-6 lg:gap-8` for responsive scaling

5. **Maintain alignment**
   - All sections should align to same container width
   - All components should respect parent padding
   - No component should add extra horizontal padding

## Examples

### ✅ CORRECT: Consistent Spacing
```tsx
// Main page layout
<div className="flex-1 space-y-12">
  <Spotlight />
  
  <div className="container px-4 mx-auto">
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
      <NFTSortedList />
      <TrendingCollectionsChart />
    </div>
  </div>
  
  <div className="container px-4 mx-auto">
    <UpcomingProjects />
  </div>
</div>
```

### ❌ INCORRECT: Inconsistent Spacing
```tsx
// Mixed spacing (DON'T DO THIS)
<div className="flex-1 space-y-16"> {/* Too much gap */}
  <Spotlight />
  
  <div className="container px-6 mx-auto"> {/* Different padding */}
    <div className="grid gap-4"> {/* Missing responsive gap */}
      <div className="py-6"> {/* Extra padding */}
        <NFTSortedList />
      </div>
    </div>
  </div>
</div>
```

## Migration Checklist

When updating components for spacing consistency:

- [ ] Remove component-level vertical padding (`py-*`)
- [ ] Use parent container padding instead
- [ ] Standardize to `space-y-6` for internal gaps
- [ ] Use `py-8` for section-level padding
- [ ] Use `px-4` for container horizontal padding
- [ ] Use `gap-6 lg:gap-8` for grid layouts
- [ ] Remove redundant margins (`mb-*`, `mt-*`)
- [ ] Test on mobile, tablet, and desktop

## Maintenance

When adding new components:
1. Check this document for spacing standards
2. Use existing components as reference
3. Test alignment with existing sections
4. Avoid adding custom spacing that breaks alignment
5. Update this document if new spacing patterns are needed

---

**Last Updated**: 2024-11-19  
**Applies To**: All components in `/src/components` and `/src/pages`
