<p align="center">
  <img src="src/assets/logo.svg" width="120" height="120" alt="OpenFreq Logo" />
</p>

<h1 align="center">OpenFreq (FreqClaw)</h1>

<p align="center">
  <strong>基于 ClawX & OpenClaw 打造的桌面端 AI 投研工作台</strong>
</p>

<p align="center">
  <a href="#核心特性">核心特性</a> •
  <a href="#内置投研技能矩阵">投研技能矩阵</a> •
  <a href="#快速开始">快速开始</a> •
  <a href="#架构设计">架构设计</a> •
  <a href="#开发与构建">开发与构建</a> •
  <a href="#免责声明">免责声明</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-blue" alt="Platform" />
  <img src="https://img.shields.io/badge/electron-40+-47848F?logo=electron" alt="Electron" />
  <img src="https://img.shields.io/badge/react-19-61DAFB?logo=react" alt="React" />
  <img src="https://img.shields.io/badge/OpenClaw-2026.4-orange" alt="OpenClaw" />
  <img src="https://img.shields.io/badge/license-MIT-green" alt="License" />
</p>

---

## 项目简介

**OpenFreq（应用名：FreqClaw）** 是一款面向个人投资者、研究员与交易员的开源桌面端 AI 投研工作台。项目基于 [ClawX](https://github.com/ValueCell-ai/ClawX) 与 [OpenClaw](https://github.com/OpenClaw) 二次开发，在保留跨平台桌面交互、多模型调度与多渠道自动化能力的基础上，深度定制了**金融投研人设上下文、专业金融数据扩展层、70+ 预装投研与办公技能，以及本地研报资料投喂工作流**。

无需复杂的命令行配置，开箱即用，将分散的资讯、公告、财报、资金流与研报转化为结构化的研究结论与可执行计划。

---

## 核心特性

### 1. 专属投研工作台与双模式切换
- **双模式工作区（Workspace Persona）**：支持在 **投研模式（`freq-claw`）** 与 **经典模式（`clawx`）** 之间自由切换。
- **金融投研人设上下文**：内置完整投研上下文模板（`IDENTITY` / `SOUL` / `TOOLS` / `USER` / `MEMORY` / `HEARTBEAT`），约束 Agent 以数据驱动、逻辑清晰、结构化的投研风格输出结论。
- **高效会话管理**：侧边栏按时间维度（今天 / 昨天 / 一周内 / 两周内 / 一个月内 / 更早）自动归档投研对话，支持多 Agent 协作与 `@agent` 定向路由。

### 2. 个性化投研助手与本地资料投喂
- **自定义助手形象**：支持自定义投研助手名称与用户称呼，并自动注入对话上下文。
- **本地学习资料库**：支持在「特性」页上传本地研报、公告、纪要与数据表（支持 `.pdf` / `.doc` / `.docx` / `.txt` / `.md` / `.xlsx` / `.xls`，单文件上限 50MB），点击 **「立即学习」** 即可一键带入新会话，让助手快速对齐你的研究语境。

### 3. 金融数据扩展层（Financial Data Extension）
- 内置自定义 OpenClaw 扩展（`openclaw-extensions/lanfeng_financial_data`），支持直接对接外部金融数据与投研工作流 API。
- 提供可视化配置面板，可在设置中直接管理 **Workflow Endpoint URL**、**自定义 Headers**、**请求超时时间** 与 **Default Session ID**，无需手动修改底层配置文件。

### 4. 开箱即用的投研技能中心
- 预装 **7 大投研技能包、70+ 细分技能**，覆盖市场总览、个股研究、交易决策、主题轮动、组合风控、政策机会与文档自动化。
- 技能页支持按投研场景分类检索、查看技能本地目录与一键启用。

### 5. 移动端多渠道联动与定时投研任务
- **微信 / 飞书 / 钉钉直连**：支持微信扫码快速绑定，以及飞书、钉钉机器人接入，并内置本地图文接入指引与排障指南（「养虾指南」），随时随地通过手机召唤投研助手。
- **Cron 自动化投研**：可视化配置定时任务（如每日开盘简报、盘后复盘、持仓风险扫描、公告跟踪），自动运行并将研究结果推送至指定渠道。

### 6. 多模型支持与本地安全
- 支持 OpenAI、Anthropic、Moonshot (Kimi) 及各类 OpenAI 兼容网关，API Key 存储于操作系统原生密钥链（Keychain）。
- 支持简体中文 / English / 日本語界面、明暗主题自适应、系统代理配置与内置 `OpenClaw Doctor` 一键诊断。

---

## 内置投研技能矩阵

| 技能包 | 适用场景 | 包含核心技能 |
| :--- | :--- | :--- |
| **市场总览** | 每日盘前/盘后宏观与市场全局扫描 | `每日投研简报`、`market-analysis`、`macro-analysis`、`板块比较`、`市场风险雷达` |
| **个股研究** | 单标的深度基本面、财报与估值拆解 | `个股问答总控`、`个股投资逻辑研究`、`stock-analysis`、`公告与财报分析`、`估值与定价框架`、`公司质地打分` |
| **交易决策** | 短线催化、资金结构与交易复盘 | `买卖点交易计划`、`事件驱动短线催化`、`资金流成交结构`、`仓位决策`、`盘后复盘`、`涨停龙头博弈`、`龙虎榜席位风格` |
| **主题轮动** | 市场主线识别与产业链传导梳理 | `A股市场主线识别`、`题材周期持续性`、`风格轮动`、`周期股景气拐点`、`产业链映射`、`宏观行业个股传导` |
| **组合风控** | 持仓体检、机构筹码与风险预警 | `持仓体检风险管理`、`机构持仓股东分析`、`北向资金行为`、`基金重仓拥挤度`、`分红与股东回报`、`反身性与泡沫识别` |
| **政策机会** | 政策受益映射、研报共识与纪要提炼 | `政策解读受益映射`、`研报共识分析`、`业绩预告博弈`、`出海链投资`、`专家访谈纪要提炼` |
| **文档自动化** | 研报、表格与汇报材料读写处理 | `excel-xlsx`、`word-docx`、`powerpoint-pptx`、`pdf-0.1.0`、`nano-pdf`、`markdown-converter`、`chart-image` |

---

## 快速开始

### 环境要求

- **操作系统**：macOS 11+ / Windows 10+ / Linux (Ubuntu 20.04+)
- **运行内存**：建议 8GB 及以上（最低 4GB）
- **开发依赖**：Node.js 22+（推荐 LTS）、pnpm 10+

### 从源码启动

```bash
# 1. 克隆仓库
git clone https://github.com/qxerp/openfreq.git
cd openfreq

# 2. 安装依赖并准备内置运行环境（包含 uv）
pnpm run init

# 3. 启动本地开发模式（自动准备预装技能）
pnpm dev
```

### 首次启动配置向导

首次打开应用后，引导向导将帮助你完成初始化：
1. **语言与工作区模式**：选择界面语言与默认工作台模式（投研模式 / 经典模式）。
2. **AI 模型供应商**：配置 API Key 或 OAuth 登录（支持 OpenAI、Anthropic、Kimi 及自定义网关）。
3. **金融数据连接器（可选）**：按需配置外部金融工作流 API 地址与请求头。
4. **投研技能包与消息渠道**：勾选推荐的投研技能组合，按需绑定微信 / 飞书 / 钉钉。

---

## 架构设计

OpenFreq 采用 **Electron 主进程 + React 渲染进程 + 独立 OpenClaw Gateway 进程** 的分层架构，确保长耗时投研任务与工具调用不阻塞界面响应：

```text
┌──────────────────────────────────────────────────────────────────┐
│                     OpenFreq (FreqClaw) Desktop                  │
│                                                                  │
│  ┌────────────────────────────┐   ┌────────────────────────────┐ │
│  │   React 19 Renderer UI     │   │   Electron Main Process    │ │
│  │ • 投研工作台 & 会话管理      │◄─►│ • 窗口 / 托盘 / 生命周期     │ │
│  │ • 技能中心 & 资料投喂        │IPC│ • 本地学习资料持久化存储    │ │
│  │ • 金融连接器 & 渠道配置      │   │ • Keychain 密钥与代理管理  │ │
│  │ • Zustand 状态管理          │   │ • Host API / HTTP 代理     │ │
│  └────────────────────────────┘   └─────────────┬──────────────┘ │
└─────────────────────────────────────────────────┼────────────────┘
                                                  │ WS / HTTP / IPC
                                                  ▼
┌──────────────────────────────────────────────────────────────────┐
│                         OpenClaw Gateway                         │
│  • 多 Agent 编排与人设上下文（*.clawx.md + *.lanfeng.md）         │
│  • 自定义金融扩展层（openclaw-extensions/lanfeng_financial_data）  │
│  • 预装 70+ 投研与文档技能（resources/preinstalled-skills-src）    │
│  • 消息渠道插件（微信 / 飞书 / 钉钉）与 Cron 定时任务调度           │
└──────────────────────────────────────────────────────────────────┘
```

### 目录结构

```text
openfreq/
├── electron/                        # Electron 主进程（API 路由、Gateway 管理、密钥与本地存储）
├── openclaw-extensions/             # 自定义 OpenClaw 扩展插件
│   └── lanfeng_financial_data/      # 金融数据与投研工作流连接器扩展
├── resources/
│   ├── context/                     # 投研人设与上下文模板（IDENTITY / SOUL / TOOLS 等）
│   ├── preinstalled-skills-src/     # 预装 70+ 投研与效率技能源码
│   ├── skills/                      # 技能包配置（bundles.json & preinstalled-manifest.json）
│   └── webpage/config/              # 内置飞书 / 钉钉渠道接入图文指南
├── src/
│   ├── components/
│   │   ├── layout/                  # ResearchWorkbenchLayout 投研工作台布局
│   │   └── wind/                    # 金融数据连接器配置面板
│   ├── pages/
│   │   ├── ResearchWorkbench/       # 投研特性、资料投喂、渠道、养虾指南等核心页面
│   │   ├── Chat / Skills / Cron / Channels / Models / Settings / Setup
│   ├── i18n/                        # 多语言资源（zh / en / ja）
│   └── stores/                      # Zustand 状态管理
├── scripts/                         # OpenClaw 运行时、扩展与技能打包脚本
└── tests/                           # Vitest 单元测试与 Playwright Electron E2E 测试
```

---

## 开发与构建

### 常用命令

```bash
# 本地开发
pnpm dev                  # 启动热更新开发环境

# 代码检查与测试
pnpm lint                 # ESLint 代码检查与自动修复
pnpm typecheck            # TypeScript 类型检查
pnpm test                 # 运行 Vitest 单元测试
pnpm run test:e2e         # 运行 Playwright Electron 端到端测试
pnpm run test:e2e:headed  # 有头模式运行 E2E 测试

# 打包发布
pnpm run build:vite       # 仅构建前端资源
pnpm run package          # 构建并打包 OpenClaw 运行时、扩展与预装技能
pnpm run package:mac      # 打包 macOS 安装包（DMG / ZIP）
pnpm run package:win      # 打包 Windows 安装包（NSIS，自动准备内置二进制）
pnpm run package:linux    # 打包 Linux 安装包（AppImage / deb / rpm）
```

### 技术栈

| 层级 | 技术选型 |
| :--- | :--- |
| 桌面运行时 | Electron 40+ |
| 前端框架 | React 19 + TypeScript + Vite |
| UI 与样式 | Tailwind CSS + Radix UI + Framer Motion + Lucide Icons |
| 状态与国际化 | Zustand + i18next / react-i18next |
| AI 编排引擎 | OpenClaw (`2026.4.1`) |
| 测试与打包 | Vitest + Playwright + electron-builder |

---

## 致谢

本项目站在以下优秀开源项目的肩膀上构建：

- [ClawX](https://github.com/ValueCell-ai/ClawX) — 提供强大的桌面端基础框架与多渠道架构
- [OpenClaw](https://github.com/OpenClaw) — 提供核心 AI Agent 运行时、技能体系与网关编排能力
- [Electron](https://www.electronjs.org/) / [React](https://react.dev/) / [Zustand](https://github.com/pmndrs/zustand)

---

## 免责声明

> **投资有风险，入市需谨慎。**  
> OpenFreq（FreqClaw）及内置投研技能所生成的所有市场分析、个股研究、财务拆解、交易计划与风控提示均由 AI 模型基于公开信息或用户自行接入的数据源自动生成，**仅用于个人研究与效率辅助，不构成任何形式的投资建议、收益承诺或交易指令**。请结合自身风险承受能力独立审慎决策。

---

## 开源协议

本项目基于 [MIT License](LICENSE) 开源。
