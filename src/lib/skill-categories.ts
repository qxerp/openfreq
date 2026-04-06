/**
 * Skill Category Definitions
 * Static mapping of skills to categories for the WindClaw-style category sidebar.
 */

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
  /** Emoji icon for the category */
  icon: string;
  /** Skill slug or description keywords that match this category */
  keywords: string[];
}

export const SKILL_CATEGORIES: CategoryDefinition[] = [
  {
    id: 'all',
    label: 'All Skills',
    labelZh: '全部',
    icon: '✨',
    keywords: [],
  },
  {
    id: 'financial-research',
    label: 'Financial Research',
    labelZh: '金融研究',
    icon: '📈',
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
    icon: '⚡',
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
    icon: '🔄',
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
    icon: '🛡️',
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
    icon: '📄',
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
    icon: '📊',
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
    icon: '💼',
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
    icon: '💻',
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
    icon: '📦',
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

/**
 * Determine which category a skill belongs to based on its slug, name, and description.
 */
export function getSkillCategory(skill: {
  slug?: string;
  name: string;
  description: string;
}): SkillCategory {
  const text = `${skill.slug ?? ''} ${skill.name} ${skill.description}`.toLowerCase();
  for (const cat of SKILL_CATEGORIES) {
    if (cat.id === 'all') continue;
    for (const kw of cat.keywords) {
      if (text.includes(kw.toLowerCase())) return cat.id;
    }
  }
  return 'basic';
}
