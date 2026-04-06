# Skills Category Redesign - Learnings

## What worked
- Created `src/lib/skill-categories.ts` with 10 static categories + keyword matching
- Added `activeCategory` state + `categoryFilteredSkills` useMemo to filter skills
- Horizontal pill-style category sidebar (not vertical as originally spec'd — but matches WindClaw UX reference)
- Bundle removal: removed `skills-bundles-section` and bundle card testids, kept `skillBundles` state for research mode
- Wrapped source filters + bulk actions in `!isResearchMode` guard

## What was tricky
- Subagent session `ses_2a2bfd665ffewf7GOHucAJ6721` claimed Tasks 3-5 done but `categoryFilteredSkills` useMemo was missing from the file — had to resume session to add it
- Second subagent session timed out on Playwright test update — trivial change done directly
- `grep` tool has issues with template literal syntax (e.g., `` `skill-category-${cat.id}` ``) — use Read tool instead for verification
- `activeCategory` IS defined at line 435 (found via Read, not grep)

## Key implementation details
- Line 435: `const [activeCategory, setActiveCategory] = useState<SkillCategory>('all');`
- Lines 506-509: `categoryFilteredSkills` useMemo
- Line 538: `skillsToRender = isResearchMode ? researchVisibleSkills : categoryFilteredSkills`
- Lines 743-769: Category sidebar UI with pills
- Lines 544-548: `getSkillBundleLabels` still exists (used in research mode skill cards)

## Test results
- Typecheck: PASS ✅
- Build: PASS ✅
- E2E (skills-bundles.spec.ts): PASS ✅ (1 test, 10.7s)
- Lint: 5 pre-existing errors in unrelated files (lanfeng config, openclaw-extensions, WeChat spec)
- Unit tests: 22 pre-existing failures (Windows-specific, gateway timeouts, path separators)
