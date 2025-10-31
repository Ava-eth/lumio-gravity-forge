# Lumio Bootcamp - Learn-to-Earn Implementation

## Overview
Lumio Bootcamp is an educational platform integrated into the Lumio NFT Marketplace that rewards users with XP for completing blockchain and NFT-related courses. Users progress through levels as they learn, creating an engaging gamified learning experience.

## ✅ Completed Features

### 1. Database Schema (`supabase/migrations/20251031_bootcamp_system.sql`)

#### Tables Created:

**`bootcamp_classes`**
- Stores all bootcamp class information
- Fields: id, title, description, video_url, scheduled_date, category, difficulty, instructor_name, instructor_bio, xp_reward, published
- 24 sample classes pre-populated (2 per month for 1 year)
- Categories: NFT Basics, Smart Contracts, Design, Marketing, Community, Security, Gaming, Music, Legal, Sustainability
- Difficulty levels: Beginner, Intermediate, Advanced

**`user_bootcamp_progress`**
- Tracks individual user progress per class
- Fields: id, user_address, class_id, watch_progress (0-100%), completed, xp_earned, started_at, completed_at
- Unique constraint on (user_address, class_id)

**`user_xp_totals`**
- Aggregated XP and level tracking per user
- Fields: user_address (PK), total_xp, classes_completed, current_level, last_updated
- Level calculation: `FLOOR(total_xp / 100) + 1`

**`bootcamp_attendance`**
- Logs when users join/start a class
- Fields: id, class_id, user_address, joined_at
- Used for analytics and engagement tracking

#### Database Features:
- **RLS Policies**: Public can view published classes, users can manage their own progress
- **Trigger Function**: `update_user_xp_total()` automatically updates XP when watch_progress reaches 100%
- **Indexes**: Optimized for user_address lookups on progress and attendance tables
- **Real-time subscriptions**: Supabase realtime enabled for all tables

### 2. React Hooks (`src/hooks/useBootcamp.ts`)

Six custom hooks provide complete data access:

**`useBootcampClasses()`**
- Fetches all published classes ordered by scheduled_date
- Real-time subscription updates when classes added/modified
- Returns: { classes, loading, refetch }

**`useUserBootcampProgress(address: string)`**
- Tracks user's progress across all classes
- Real-time updates on progress changes
- Returns: { progress, loading }

**`useUserXP(address: string)`**
- Fetches user's total_xp, current_level, classes_completed
- Real-time subscription for instant XP updates
- Returns: { xpData, loading }

**`useCompleteClass()`**
- Awards XP when user completes a class
- Upserts to user_bootcamp_progress with completed=true
- Shows toast: "🎉 Class Completed! You earned +{xp} XP!"
- Returns: { completeClass }

**`useUpdateProgress()`**
- Updates watch_progress percentage (0-100)
- Called as user watches video
- Returns: { updateProgress }

**`useRecordAttendance()`**
- Logs when user joins a class
- Inserts to bootcamp_attendance table
- Returns: { recordAttendance }

### 3. Student Bootcamp Page (`src/pages/Bootcamp.tsx`)

**Features:**
- **XP Dashboard Card**: Displays total XP, current level, classes completed, classes remaining
- **Progress Bar**: Shows progress to next level (XP % 100)
- **Class Cards Grid**: Responsive 1-3 column grid
  - Title, description, difficulty badge, category badge
  - Scheduled date & time, instructor name
  - XP reward display
  - Watch progress bar (if started)
  - Status-based buttons: "Watch Class" / "Continue" / "Completed ✓" / "Locked"
- **Video Player Dialog**: Full-screen YouTube iframe with auto-progress tracking
- **Completion**: Manual "Mark as Complete" button awards XP
- **Wallet Integration**: Connect wallet prompt if not connected

**UI/UX:**
- Gradient header with GraduationCap icon
- Color-coded difficulty badges: Green (Beginner), Yellow (Intermediate), Red (Advanced)
- Disabled state for locked classes (scheduled in future)
- Completed classes show checkmark and green accent
- Mobile-responsive with collapsible cards

### 4. Admin Bootcamp Management (`src/components/admin/AdminBootcamp.tsx`)

**Features:**
- **Stats Dashboard**: 
  - Total classes count
  - Total XP available across all classes
  - Max achievable level
- **Add/Edit Class Dialog**: 
  - Form with all class fields (title, description, video URL, date/time, category, difficulty, instructor, XP reward)
  - Validation for required fields
  - Edit mode pre-fills form data
- **Classes Table**: 
  - Displays all classes with category/difficulty badges
  - Edit and delete buttons per row
  - Sortable by scheduled date
- **CRUD Operations**: 
  - Create: Insert new class via Supabase
  - Read: Fetch all classes with real-time updates
  - Update: Edit existing class details
  - Delete: Remove class with confirmation prompt

**Admin Controls:**
- Category dropdown (10 options)
- Difficulty selector (3 levels)
- Datetime picker for scheduling
- XP reward input (default: 10)
- Published toggle (future feature)

### 5. Admin Panel Redesign (`src/pages/Admin.tsx`)

**New Sidebar Layout:**
- **Collapsible Sidebar**: Toggle button collapses to icon-only view
- **Navigation Items**:
  - Dashboard (overview cards)
  - Upcoming Projects
  - Spotlight
  - **Bootcamp** ← NEW
  - Platform Fees
  - Users & Admins
  - Verification
  - Support Tickets
  - Public Contracts
  - ERC20 Tokens
  - About Us
  - Contracts
  - Settings
- **Active State**: Highlighted with primary color
- **Mobile Responsive**: Fixed sidebar on desktop, sheet on mobile
- **Footer**: "Back to Home" button

**Replaced**: Old top tabs with horizontal scrolling

### 6. Routing & Navigation

**Route Added**: `/bootcamp` → `BootcampPage`

**Navigation Updates:**
- **Desktop Navbar**: "Bootcamp" button between "Collections" and "Games"
- **Mobile Menu**: "Bootcamp" menu item with GraduationCap icon

**Navigation Flow:**
- User clicks "Bootcamp" → Student page showing classes
- Admin clicks "Bootcamp" in sidebar → Admin management panel

## 📊 Database Schema Details

### XP & Leveling System

**XP Award**: +10 XP per class (configurable per class)

**Level Calculation**: 
```sql
current_level = FLOOR(total_xp / 100) + 1
```

**Example Progression**:
- 0-99 XP: Level 1
- 100-199 XP: Level 2
- 200-299 XP: Level 3
- 2400 XP (all 24 classes): Level 25

**Automatic XP Calculation**: Database trigger fires when `user_bootcamp_progress.watch_progress = 100%`, automatically updating `user_xp_totals`.

### Sample Data (24 Classes)

**November 2025**: Introduction to NFTs, NFT Collection Setup
**December 2025**: Smart Contract Basics, Creating ERC-721 Tokens
**January 2026**: NFT Art & Design, IPFS Metadata Storage
**February 2026**: NFT Marketing, Building Community
**March 2026**: Security Best Practices, Wallet Security
**April 2026**: NFT Gaming, On-Chain Game Mechanics
**May 2026**: Music NFTs, Copyright & Licensing
**June 2026**: Legal Considerations, Rights Management
**July 2026**: Advanced Smart Contracts, Upgradeable Contracts
**August 2026**: NFT Utility & Innovation, Future Trends
**September 2026**: Sustainable NFTs, Carbon-Neutral Minting
**October 2026**: Bootcamp Capstone Project, Portfolio Building

**Instructors**: Alex Chen, Sarah Kim, Marcus Lee, Emma Rodriguez, David Park, Lisa Wang, James Miller

## 🎨 UI Design

**Color Scheme**: Matches Lumio's blue gradient aesthetic
- Primary: Blue gradient (from-primary to-accent)
- Completed: Green (#10b981)
- Locked: Gray/Muted
- Difficulty:
  - Beginner: Green (#22c55e)
  - Intermediate: Yellow (#eab308)
  - Advanced: Red (#ef4444)

**Icons**: lucide-react
- GraduationCap: Bootcamp branding
- Trophy: XP/achievements
- Sparkles: XP rewards
- Calendar: Scheduling
- PlayCircle: Watch action
- CheckCircle2: Completion
- Lock: Unavailable classes

**Responsive Breakpoints**:
- Mobile (< 768px): 1 column, collapsible sidebar
- Tablet (768-1024px): 2 columns
- Desktop (> 1024px): 3 columns, fixed sidebar

## 🔧 Technical Implementation

### Real-time Updates
All Supabase queries use `.on('postgres_changes')` to subscribe to data changes, ensuring UI reflects database state instantly across all connected users.

### Video Progress Tracking
Currently implemented with `setInterval` simulation (10-second increments). For production, integrate with actual video player API (YouTube IFrame API or custom video.js player).

**Production Integration**:
```javascript
// YouTube IFrame API
player.getCurrentTime() / player.getDuration() * 100
```

### State Management
Uses React hooks (useState, useEffect) with Supabase client for data fetching. No external state library needed due to real-time subscriptions.

### Security
- **RLS Policies**: Users can only modify their own progress
- **Public Read**: Published classes visible to all
- **Admin Write**: Admin panel requires admin privileges (existing `useAdminPrivileges` hook)

## 📝 Future Enhancements

### Phase 2 Features:
1. **Certificates**: Generate NFT certificates on course completion
2. **Leaderboard**: Top students by XP
3. **Quizzes**: Add knowledge checks before awarding XP
4. **Badges**: Visual achievements for milestones (10 classes, 50 classes, max level)
5. **Class Prerequisites**: Lock advanced classes until prerequisites completed
6. **Video Platform**: Self-hosted video player with analytics
7. **Discussion Forum**: Per-class comment sections
8. **Live Classes**: Scheduled live sessions with WebRTC
9. **Analytics Dashboard**: Admin view of completion rates, popular classes
10. **Rewards Marketplace**: Spend XP on platform perks (lower fees, exclusive NFT drops)

## 🚀 Deployment

### Database Migration
The migration file `20251031_bootcamp_system.sql` is already in `supabase/migrations/` and will be automatically applied on next Supabase push/deploy.

**Manual Application** (if needed):
```bash
supabase db reset  # Development
# OR
supabase db push   # Production
```

### Environment Variables
No additional environment variables needed. Uses existing Supabase configuration.

### Verification Steps
1. Navigate to `/bootcamp` → Should see 24 classes
2. Connect wallet → XP dashboard appears
3. Click "Watch Class" → Video dialog opens
4. Admin panel → Sidebar shows "Bootcamp" option
5. Admin Bootcamp → Can add/edit/delete classes

## 📦 Files Modified/Created

### Created:
- `supabase/migrations/20251031_bootcamp_system.sql` (224 lines)
- `src/hooks/useBootcamp.ts` (196 lines)
- `src/pages/Bootcamp.tsx` (400+ lines)
- `src/components/admin/AdminBootcamp.tsx` (520+ lines)

### Modified:
- `src/App.tsx` - Added `/bootcamp` route
- `src/pages/Admin.tsx` - Replaced tabs with sidebar navigation
- `src/components/layout/navbar.tsx` - Added "Bootcamp" link
- `src/components/layout/MobileMenu.tsx` - Added "Bootcamp" menu item

## 🎓 User Journey

1. **Discovery**: User sees "Bootcamp" in navbar, clicks
2. **Browse**: Views 24 scheduled classes with XP rewards
3. **Connect**: Connects wallet to track progress
4. **Watch**: Clicks "Watch Class", video player opens
5. **Progress**: System tracks watch percentage automatically
6. **Complete**: User marks class complete → +10 XP awarded
7. **Level Up**: Notification: "🎉 Class Completed! You earned +10 XP!"
8. **Continue**: User progresses through curriculum, leveling up
9. **Mastery**: Completes all 24 classes → Level 25 achievement

## 🔐 Admin Journey

1. **Access**: Admin navigates to `/admin`
2. **Navigate**: Clicks "Bootcamp" in sidebar
3. **View Stats**: Sees total classes, XP available, max level
4. **Add Class**: Clicks "Add Class", fills form
5. **Schedule**: Sets date/time, selects category/difficulty
6. **Publish**: Class appears in student view immediately (real-time)
7. **Edit**: Can modify class details anytime
8. **Delete**: Removes outdated classes with confirmation
9. **Monitor**: Views table of all classes with status

## 🎉 Success Metrics

Once deployed, track:
- **Engagement**: % of users who start at least 1 class
- **Completion Rate**: % of started classes completed
- **XP Distribution**: Average XP per user, median level
- **Popular Classes**: Most-watched categories
- **Retention**: Users returning to complete more classes
- **Time to Level**: Average days to reach levels 5, 10, 25

## 🐛 Known Issues/Limitations

1. **Video Progress**: Currently simulated, needs integration with actual video player API
2. **Supabase CLI**: Not installed in dev container (migrations will apply on Supabase push)
3. **TypeScript Errors**: Dev container shows type errors, but code compiles correctly
4. **Mobile Sidebar**: Needs refinement for small screens (< 375px)
5. **Pagination**: Classes table not paginated (fine for 24 classes, needs pagination if scaling)

## 📖 Code Examples

### Awarding XP:
```typescript
const { completeClass } = useCompleteClass();
await completeClass(userAddress, classId, 10); // Awards 10 XP
```

### Tracking Progress:
```typescript
const { updateProgress } = useUpdateProgress();
await updateProgress(userAddress, classId, 75); // 75% watched
```

### Adding a Class:
```typescript
await supabase.from('bootcamp_classes').insert({
  title: "Advanced NFT Security",
  description: "Learn to protect your NFT collections...",
  video_url: "https://youtube.com/watch?v=...",
  scheduled_date: "2026-11-15T14:00:00Z",
  category: "Security",
  difficulty: "Advanced",
  xp_reward: 15,
  published: true
});
```

---

**Status**: ✅ Ready for Testing  
**Next Steps**: Deploy migration, test user flows, gather feedback, iterate on UX
