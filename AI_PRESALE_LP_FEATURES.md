# 🆕 AI Agent - Presale & LP Migration Features

## Overview

The AI Market Agent has been enhanced with comprehensive support for:
- 💎 **Token Presale Participation** - Guide users through contributing to presales
- 🚀 **Presale Creation** - Help creators launch tokens with presales
- 🔄 **LP Migration** - Assist users in converting LP to project tokens
- 💰 **LP Balance & Rewards** - Explain LP earning and claiming

---

## ✅ Implementation Status: COMPLETE

### Files Modified
- `src/lib/enhancedAgentEngine.ts` - Added 3 new query handlers

### New Query Handlers

#### 1. Presale Queries Handler
**Triggers:** presale, token launch, ico, ido

**Sub-categories:**
- **Participation** - "participate", "contribute", "buy", "join"
- **Creation** - "create", "launch", "start"
- **General** - Default presale information

**Features:**
- Step-by-step participation guide
- Presale creation workflow
- Requirements and fees
- What to look for in projects
- Presale stages explanation
- Navigation to Launchpad

#### 2. LP Migration Handler
**Triggers:** lp + (migrate, migration, convert)

**Features:**
- LP migration explanation
- Step-by-step process
- Requirements and eligibility
- Exchange rate information
- Important warnings (one-way, irreversible)
- Navigation to Rewards page

#### 3. LP Balance & Rewards Handler
**Triggers:** lp + (balance, earn, reward, claim)

**Features:**
- LP token explanation
- Ways to earn LP
- Daily claim eligibility
- Migration options
- Navigation to Rewards page

---

## 📝 Query Examples

### Presale Participation

```
User: "How do I participate in a presale?"
AI: 💎 Participate in Token Presales

    How to Participate:
    1. Browse active presales on the Launchpad
    2. Review project details and tokenomics
    3. Check min/max contribution limits
    4. Contribute with G (Gravity native token)
    5. Claim tokens after presale ends

    What to Look For:
    • ✅ Verified projects
    • 📊 Clear tokenomics
    • 🎯 Realistic soft/hard caps
    • 👥 Active community
    • 🔒 Liquidity lock commitment

    Presale Stages:
    • Active - Contribute now
    • Ended (Funded) - Claim tokens
    • Ended (Failed) - Request refund

    Ready to explore presales?

    [Browse Presales] [My Contributions]
```

### Presale Creation

```
User: "How do I launch a token with presale?"
AI: 🚀 Launch Your Token with Presale

    Presale Creation Process:
    1. Deploy your ERC-20 token
    2. Create presale with parameters:
       • Soft cap (minimum to succeed)
       • Hard cap (maximum raise)
       • Min/max contribution per wallet
       • Presale rate (tokens per G)
       • Listing rate (DEX listing price)
       • Start/end time
    3. Deposit tokens to escrow
    4. Start presale
    5. After success: Finalize and launch on DEX

    Presale Fee: 4000 G

    Requirements:
    • Token must be deployed first
    • Sufficient tokens for presale + liquidity
    • Clear project documentation

    Want to create a presale?

    [Create Presale] [Deploy Token First]
```

### LP Migration

```
User: "How do I migrate my LP?"
AI: 🔄 LP Migration - Convert LP to Tokens

    What is LP Migration?
    LP Migration allows you to convert your Lumio LP tokens 
    into project tokens at a fixed exchange rate.

    How It Works:
    1. Check your LP balance and eligibility
    2. Enter amount of LP to migrate
    3. Sign migration request (off-chain)
    4. Confirm on-chain claim
    5. Receive tokens, LP is burned

    Requirements:
    • Must hold LP tokens
    • Migration must be active
    • May require presale participation (project-specific)
    • Small migration fee (deducted from LP)

    Exchange Rate:
    The rate is set by the project and displayed in the 
    migration widget.

    Important:
    • LP tokens are burned (permanently removed)
    • Migration is one-way (cannot reverse)
    • Check rate carefully before migrating

    Ready to migrate your LP?

    [LP Migration] [Check LP Balance]
```

### LP Balance & Rewards

```
User: "How do I earn LP?"
AI: 💰 LP Tokens & Rewards

    What are LP Tokens?
    LP (Liquidity Provider) tokens represent your share of 
    platform activity and can be:
    • Earned through platform usage
    • Purchased directly
    • Claimed daily (if eligible)
    • Migrated to project tokens

    How to Earn LP:
    • 🎨 Create NFT collections
    • 💎 Mint NFTs
    • 🛒 Trade on marketplace
    • 🚀 Launch tokens
    • 📦 Open mystery boxes

    Daily LP Claims:
    Check the Rewards page to see if you're eligible for 
    daily LP distributions.

    LP Migration:
    Convert your LP to project tokens when migration is active.

    Want to check your LP balance?

    [View LP Balance] [Claim Daily LP] [LP Migration]
```

---

## 🎯 User Workflows

### Workflow 1: Participate in Presale
1. User asks: "Show me active presales"
2. AI provides presale participation guide
3. User clicks "Browse Presales"
4. User reviews projects on Launchpad
5. User contributes to chosen presale
6. After presale ends, user claims tokens

### Workflow 2: Create Token Presale
1. User asks: "How do I launch a token with presale?"
2. AI provides presale creation workflow
3. User deploys ERC-20 token first
4. User creates presale with parameters
5. User deposits tokens to escrow
6. User starts presale
7. After success, user finalizes and launches on DEX

### Workflow 3: Migrate LP to Tokens
1. User asks: "How do I migrate my LP?"
2. AI provides LP migration guide
3. User clicks "LP Migration"
4. User checks LP balance and eligibility
5. User enters amount to migrate
6. User signs migration request
7. User confirms on-chain claim
8. User receives tokens (LP burned)

### Workflow 4: Check LP Balance
1. User asks: "Check my LP balance"
2. AI provides LP balance guide
3. User clicks "View LP Balance"
4. User sees LP holdings on Rewards page
5. User can claim daily LP or migrate

---

## 🔍 Pattern Matching

### Presale Patterns
```typescript
// Triggers
normalized.includes('presale') || 
normalized.includes('token launch') || 
normalized.includes('ico') || 
normalized.includes('ido')

// Sub-patterns
// Participation
normalized.includes('participate') || 
normalized.includes('contribute') || 
normalized.includes('buy') || 
normalized.includes('join')

// Creation
normalized.includes('create') || 
normalized.includes('launch') || 
normalized.includes('start')
```

### LP Migration Patterns
```typescript
// Triggers
normalized.includes('lp') && (
  normalized.includes('migrate') || 
  normalized.includes('migration') || 
  normalized.includes('convert')
)
```

### LP Balance Patterns
```typescript
// Triggers
normalized.includes('lp') && (
  normalized.includes('balance') || 
  normalized.includes('earn') || 
  normalized.includes('reward') || 
  normalized.includes('claim')
)
```

---

## 📊 Response Structure

### All Responses Include:

1. **Title** - Emoji + descriptive title
2. **Main Content** - Formatted explanation with:
   - Step-by-step instructions
   - Requirements
   - Important notes
   - Tips and warnings
3. **Actions** - Navigation buttons to relevant pages

### Action Types:
- `navigate` - Go to specific page
  - `/launchpad` - Browse presales
  - `/launchpad?view=create` - Create presale
  - `/launchpad?view=contributions` - My contributions
  - `/rewards` - LP balance and migration

---

## 🎨 Response Formatting

### Markdown Elements Used:
- **Bold** - Important terms and headings
- `•` Bullet points - Lists
- `✅` Checkmarks - Requirements
- `📊` Emojis - Visual categorization
- `**Stage**` - Emphasis on stages/steps

### Consistent Structure:
1. Introduction paragraph
2. How It Works section
3. Requirements section
4. Important notes/warnings
5. Call to action
6. Action buttons

---

## 🧪 Testing Checklist

### Presale Queries
- [ ] "How do I participate in a presale?"
- [ ] "Show me active presales"
- [ ] "I want to join a token launch"
- [ ] "How do I create a presale?"
- [ ] "Launch a token with presale"
- [ ] "What is a presale?"

### LP Migration Queries
- [ ] "How do I migrate my LP?"
- [ ] "Convert LP to tokens"
- [ ] "LP migration"
- [ ] "What is LP migration?"

### LP Balance Queries
- [ ] "Check my LP balance"
- [ ] "How do I earn LP?"
- [ ] "LP rewards"
- [ ] "Daily LP claim"
- [ ] "What are LP tokens?"

---

## 🎉 Benefits

### For Users
- ✅ **Easy Discovery** - Natural language queries
- ✅ **Clear Guidance** - Step-by-step instructions
- ✅ **Quick Navigation** - Direct links to relevant pages
- ✅ **Complete Information** - All details in one response

### For Platform
- ✅ **Increased Engagement** - Users discover features easily
- ✅ **Reduced Support** - Self-service guidance
- ✅ **Better UX** - Seamless feature discovery
- ✅ **Higher Conversion** - Clear paths to action

---

## 📈 Expected Impact

### User Behavior
- More presale participation
- Increased LP migration usage
- Better understanding of LP rewards
- Higher feature discovery rate

### Metrics to Track
- Presale query frequency
- LP migration query frequency
- Click-through rate on action buttons
- Time from query to action completion

---

## 🔮 Future Enhancements

### Phase 2: Active Presale Data
- Fetch live presale data from database
- Show specific presale details
- Display user's contributions
- Real-time presale status

### Phase 3: LP Migration Data
- Fetch user's LP balance
- Show migration eligibility
- Display exchange rate
- Calculate expected tokens

### Phase 4: Personalized Recommendations
- Recommend presales based on user history
- Suggest LP migration timing
- Optimize LP earning strategies
- Alert on new presales

---

## 📝 Summary

**Status:** ✅ COMPLETE

The AI Market Agent now provides comprehensive guidance for:
- 💎 Presale participation and creation
- 🔄 LP migration process
- 💰 LP balance and rewards

Users can now discover and use these features through natural conversation, making the entire Lumio ecosystem accessible via AI.

**The AI is now the complete guide to the Lumio platform!** 🚀
