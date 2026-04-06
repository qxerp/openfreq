# Skills Category Redesign Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Redesign the Skills page to use WindClaw-style category sidebar + independent skill list layout. Remove bundles section entirely.

**Architecture:** Left sidebar with category navigation, right panel showing filtered skill cards. Categories are defined as a static mapping + skill slug/keyword matching. No backend changes needed.

**Tech Stack:** React, Zustand, react-router-dom, Tailwind

---

## Task 1: Read and understand current Skills page structure

**Files:**
- Read: `src/pages/Skills/index.tsx` — full file (1275 lines)
- Read: `src/stores/skills.ts` — skill store interface
- Read: `src/types/skill.ts` — SkillBundle type

**Step 1: Read the full Skills page**

Run: `Read src/pages/Skills/index.tsx` — read the entire file to understand:
- Where bundles section is rendered (search for `skills-bundles-section`, `bundle-card`, `handleEnableBundle`)
- Where individual skills are rendered (search for `safeSkills`, `filteredSkills`)
- How the current category filter works (search for `sourceFilter`, `activeSource`)

**Step 2: Document findings**

In the plan notepad, record:
- Line ranges for bundles section
- Line ranges for skills list
- Line ranges for category filter (if any)
- What state drives the skill list

---

## Task 2: Define category mapping

**Files:**
- Create: `src/lib/skill-categories.ts` — category definitions

**Step 1: Create skill-categories.ts**

```typescript
export type SkillCategory =
  | 'all'
  | 'financial-research'
  | 'trading'
  | 'thematic'
  | 'portfolio'
  | 'policy'
  | 'stock'
  | 'productivity'
  | 'development'
  | 'basic';

export interface CategoryDefinition {
  id: SkillCategory;
  label: string;
  labelZh: string;
  icon: string;
  keywords: string[]; // skill slug/description keywords that match this category
}

export const SKILL_CATEGORIES: CategoryDefinition[] = [
  {
    id: 'all',
    label: 'All Skills',
    labelZh: '全部',
    icon: 'Sparkles',
    keywords: [],
  },
  {
    id: 'financial-research',
    label: 'Financial Research',
    labelZh: '金融研究',
    icon: 'TrendingUp',
    keywords: [
      'market-analysis',
      'macro-analysis',
      '每日投研简报',
      '研报共识分析',
      '公告与财报分析',
    ],
  },
  {
    id: 'trading',
    label: 'Trading',
    labelZh: '交易决策',
    icon: 'Zap',
    keywords: [
      '买卖点交易计划',
      '事件驱动短线催化',
      '资金流成交结构',
      '仓位决策',
      '盘后复盘',
      '涨停龙头博弈',
      '龙虎榜席位风格',
    ],
  },
  {
    id: 'thematic',
    label: 'Thematic',
    labelZh: '主题轮动',
    icon: 'Layers',
    keywords: [
      'A股市场主线识别',
      '题材周期持续性',
      '风格轮动',
      '周期股景气拐点',
      '产业链映射',
      '宏观行业个股传导',
    ],
  },
  {
    id: 'portfolio',
    label: 'Portfolio',
    labelZh: '组合风控',
    icon: 'Shield',
    keywords: [
      '持仓体检风险管理',
      '机构持仓股东分析',
      '北向资金行为',
      '基金重仓拥挤度',
      '分红与股东回报',
      '反身性与泡沫识别',
    ],
  },
  {
    id: 'policy',
    label: 'Policy',
    labelZh: '政策机会',
    icon: 'FileText',
    keywords: [
      '政策解读受益映射',
      '业绩预告博弈',
      '出海链投资',
      '专家访谈纪要提炼',
    ],
  },
  {
    id: 'stock',
    label: 'Stock',
    labelZh: '个股研究',
    icon: 'BarChart2',
    keywords: [
      '个股问答总控',
      '个股投资逻辑研究',
      'stock-analysis',
      '估值与定价框架',
      '公司质地打分',
    ],
  },
  {
    id: 'productivity',
    label: 'Productivity',
    labelZh: '效率工具',
    icon: 'Briefcase',
    keywords: [
      'excel-xlsx',
      'word-docx',
      'powerpoint-pptx',
      'pdf',
      'markdown-converter',
      'nano-pdf',
      'summarize',
    ],
  },
  {
    id: 'development',
    label: 'Development',
    labelZh: '开发工具',
    icon: 'Code',
    keywords: [
      'github',
      'coding-agent',
      'skill-creator',
      'file-search',
      'desktop-control',
    ],
  },
  {
    id: 'basic',
    label: 'Basic',
    labelZh: '基础工具',
    icon: 'Package',
    keywords: [
      'weather',
      'apple-reminders',
      'apple-notes',
      'notion',
      'openhue',
      'sonoscli',
    ],
  },
];

export function getSkillCategory(skill: { slug?: string; name: string; description: string }): SkillCategory {
  const text = `${skill.slug ?? ''} ${skill.name} ${skill.description}`.toLowerCase();
  for (const cat of SKILL_CATEGORIES) {
    if (cat.id === 'all') continue;
    for (const kw of cat.keywords) {
      if (text.includes(kw.toLowerCase())) return cat.id;
    }
  }
  return 'basic';
}
```

**Step 2: Verify the file compiles**

Run: `pnpm typecheck`
Expected: No new errors in skill-categories.ts

---

## Task 3: Add category state to Skills page

**Files:**
- Modify: `src/pages/Skills/index.tsx` — add `activeCategory` state

**Step 1: Add state variable**

After the existing `useState` declarations (around line 44), add:
```typescript
const [activeCategory, setActiveCategory] = useState<SkillCategory>('all');
```

**Step 2: Import category utilities**

Add at the top of the file:
```typescript
import { SKILL_CATEGORIES, getSkillCategory, type SkillCategory } from '@/lib/skill-categories';
```

---

## Task 4: Replace bundles section with category sidebar

**Files:**
- Modify: `src/pages/Skills/index.tsx` — replace bundles section

**Step 1: Find and remove bundles section**

Find the `skills-bundles-section` div (search for `data-testid="skills-bundles-section"`). Remove the entire bundles rendering block (typically renders bundle cards with `skills-bundle-card-*` testids).

**Step 2: Add category sidebar**

In the same location where the bundles section was, add a vertical sidebar:

```tsx
{/* Category Sidebar */}
<div className="w-48 flex-shrink-0 hidden lg:flex flex-col gap-1 pr-4 border-r border-border/50">
  <div className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-2 py-1">
    {t('skills:categories.label', { defaultValue: 'Categories' })}
  </div>
  {SKILL_CATEGORIES.map((cat) => {
    const count = cat.id === 'all'
      ? safeSkills.length
      : safeSkills.filter(s => getSkillCategory(s) === cat.id).length;
    return (
      <button
        key={cat.id}
        onClick={() => setActiveCategory(cat.id)}
        data-testid={`skill-category-${cat.id}`}
        className={cn(
          "flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors text-left",
          activeCategory === cat.id
            ? "bg-primary/10 text-primary font-medium"
            : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
        )}
      >
        <span className="text-base">{cat.icon === 'Sparkles' ? '✨' : cat.icon === 'TrendingUp' ? '📈' : cat.icon === 'Zap' ? '⚡' : cat.icon === 'Layers' ? '🔄' : cat.icon === 'Shield' ? '🛡️' : cat.icon === 'FileText' ? '📄' : cat.icon === 'BarChart2' ? '📊' : cat.icon === 'Briefcase' ? '💼' : cat.icon === 'Code' ? '💻' : '📦'}</span>
        <span className="flex-1">{language.startsWith('zh') ? cat.labelZh : cat.label}</span>
        <span className="text-xs text-muted-foreground">{count}</span>
      </button>
    );
  })}
</div>
```

Note: For the icon emoji mapping, use a `const CATEGORY_ICONS` object instead of inline conditionals:
```typescript
const CATEGORY_ICONS: Record<SkillCategory, string> = {
  'all': '✨',
  'financial-research': '📈',
  'trading': '⚡',
  'thematic': '🔄',
  'portfolio': '🛡️',
  'policy': '📄',
  'stock': '📊',
  'productivity': '💼',
  'development': '💻',
  'basic': '📦',
};
```

---

## Task 5: Filter skills by active category

**Files:**
- Modify: `src/pages/Skills/index.tsx` — add category filtering

**Step 1: Create filtered skills computed value**

Find where `filteredSkills` is defined (or create it). After the skill loading/filtering logic, add:

```typescript
const categoryFilteredSkills = useMemo(() => {
  if (activeCategory === 'all') return safeSkills;
  return safeSkills.filter(skill => getSkillCategory(skill) === activeCategory);
}, [safeSkills, activeCategory]);
```

Replace usages of `safeSkills` in the skills list rendering with `categoryFilteredSkills`.

**Step 2: Verify skills render**

Run: `pnpm dev` — navigate to Skills page, verify skills appear and category sidebar shows correct counts.

---

## Task 6: Verify bundles section is fully removed

**Step 1: Search for remaining bundle references**

Run: `grep "bundle|Bundle" src/pages/Skills/index.tsx`
Expected: No bundle UI rendering code remains (only `buildSkillPrefill` and similar utility function names are fine)

**Step 2: Check no broken references**

Run: `pnpm typecheck 2>&1 | Select-String "Skills/index"`
Expected: No errors in Skills/index.tsx

---

## Task 7: Update Playwright test for new layout

**Files:**
- Modify: `tests/e2e/skills-bundles.spec.ts` — remove/update bundle tests

**Step 1: Update bundle test**

The existing test `shows FreqClaw bundle cards on the skills page` should be removed or updated since bundles are gone.

Remove the test or change it to:
```typescript
test('shows category sidebar on the skills page', async ({ page }) => {
  await completeSetup(page);
  await page.getByTestId('sidebar-nav-skills').click();
  await expect(page.getByTestId('skill-category-all')).toBeVisible();
  await expect(page.getByTestId('skill-category-financial-research')).toBeVisible();
});
```

**Step 2: Run the updated test**

Run: `pnpm run test:e2e -- tests/e2e/skills-bundles.spec.ts`
Expected: PASS

---

## Task 8: Run full regression suite

**Step 1: Run skills-related tests**

Run: `pnpm run test:e2e -- tests/e2e/skills-bundles.spec.ts`
Run: `pnpm run test:e2e -- -g "skills"`
Expected: All pass

**Step 2: Run typecheck and lint**

Run: `pnpm typecheck`
Expected: Exit code 0

Run: `pnpm lint 2>&1 | Select-String -Pattern "src/pages/Skills"`
Expected: No new errors

---

## Verification Commands

| Check | Command |
|---|---|
| Skills page renders | `pnpm dev` → open Skills page |
| Category sidebar visible | Look for left sidebar with categories |
| No bundles section | Confirm no bundle cards shown |
| Skills filtered by category | Click category → skill list updates |
| TypeScript clean | `pnpm typecheck` |
| E2E pass | `pnpm run test:e2e -- tests/e2e/skills-bundles.spec.ts` |
| Full lint | `pnpm lint` |
