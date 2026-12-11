# `dsh-caibaoct` — 财报CT DeepSeek Harness (`dsh`) 原生插件包

[English](README.md) | 中文

[![官网](https://img.shields.io/badge/Website-caibaoct.com-0F4C81)](https://caibaoct.com)
[![DeepSeek Harness](https://img.shields.io/badge/DeepSeek_Harness-dsh_plugin-0284C7)](https://github.com/deepseek-ai/deepseek-harness)
[![免注册](https://img.shields.io/badge/Auth-免费免注册即用-16A34A)](https://caibaoct.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**财报CT（[https://caibaoct.com](https://caibaoct.com)）** 面向 [DeepSeek Harness (`dsh`)](https://github.com/deepseek-ai/deepseek-harness) 打造的原生 Cordis 组合包插件：覆盖沪深北 **5,500+ 家 A 股上市公司** 的**公开法定财报排雷体检、跨年滚动 TTM 同业现金流校准、去噪存贷双高核查、纯客观审计/报表硬红线筛查、`#0001`/`#0002` 事前 SHA-256 电子封条对照与申万九大周期商品期货双口径加工价差雷达**。

![DeepSeek Harness 中的财报CT多股排雷体检](assets/screenshot-1.png)

---

## 一键安装

### 方式一：通过 npm 或 DSH「插件」页面安装

```bash
dsh plugin --profile web add dsh-caibaoct
```

### 方式二：从 GitHub 源码仓库直接安装（零构建脚本，免 `allowBuilds`）

本包内置预编译纯 ESM 产物（`lib/index.js`），**零第三方运行时依赖、零原生构建脚本**，在任何系统上均可直接安装启用：

```bash
dsh plugin --profile web add "github:walkinginw/caibaoct#path:/packages/dsh-caibaoct"
```

*(如使用自定义或 headless profile，请将 `web` 替换为你的实际 profile 名称。)*

---

## 插件能力清单

### 1. 四个原生只读工具 (`ctx.tools`)

1. **`caibaoct_stock_ct`** (`code_or_name`)：
   - 单股或多股批量法定财报排雷体检（支持 6 位代码如 `600519`、精确简称如 `贵州茅台`、小写拼音首字母如 `gzmt`，以及逗号/空格分隔的多股列表）。
   - 返回 `稳健` / `观察` / `高危` / `金融企业会计准则·暂不评分` 四档客观分级、`#0001` 与 `#0002` 双期事前封条对照、跨年滚动 TTM 现金流分位、存贷双高去噪、审计换所硬红线及巨潮法定公告自查指南。
   - 匿名免 Key 模式单次最多返回 5 只核心结论，配置免费 `X-Plugin-Key` 解锁单次 10 只完整财报拆解；超出单次批次上限时自动附带智能体分批续查指令。
2. **`caibaoct_screen_pool`** (`pool_type`, 可选 `sector`, 可选 `market_cap`)：
   - 排查三大纯排雷减法警示池：`white_horse_trap`（高预期背离观察池）、`silent_drop`（市值分档去噪特质性研报断更池）、`redline`（治理与报表硬红线核查池），支持申万 31 个一级行业与市值规模过滤。
3. **`caibaoct_industry_radar`** (`sector_or_chain`)：
   - 查询申万 31 行业财务风险分布与九大周期制造产业链商品期货双口径（当季累计均价环比对齐当季利润表 vs 近 20 日即期边际传导下季毛利 + 库存周转时滞）加工价差雷达。
4. **`caibaoct_market_overview`**：
   - 获取全市场 5,500+ 家 A 股排雷体检基线总览、四档灯号分布、卖方研报市值分档留存基准及 `#0001` / `#0002` 事前电子封条链更新日期。

### 2. 内置投研排雷技能 (`ctx.skills`)

- **`caibaoct-ashare`**（模型可自动调用，用户亦可通过 `/caibaoct-ashare` 直接唤起）：规范多股持仓自动分批联查、巨潮资讯网原始财报附注核验与周期期货库存会计时滞拆解流程。

### 3. 作用域感知合规指引与可视化设置面板 (`Config`)

- **`tool:caibaoct`** 系统提示词段落（仅在挂载了 `caibaoct_*` 工具的 Agent 作用域内生效，零多余 Token 开销）。
- 支持在 DSH 侧边栏 **插件 → 财报CT** 页面直接配置：
  - `apiBaseUrl`（默认 `https://caibaoct.com`）
  - `pluginKey`（可选密文 `X-Plugin-Key`；留空则读取环境变量 `CAIBAOCT_PLUGIN_KEY` 或走免注册匿名通道）
  - `timeoutMs`（单次超时毫秒数，默认 `20000`）
  - `enableSkill`（默认 `true`）
  - `enableSystemPrompt`（默认 `true`）

![财报CT 周期商品期货双口径价差与警示池筛查](assets/screenshot-2.png)

---

## 合规声明

所有指标均基于上市公司公开披露之法定定期报告原始科目、公开审计意见、公开研报频次与商品期货公开结算价按统一公式自动化计算生成，只做排雷减法、不提供看多选股池，**绝不预测短线股价涨跌，亦绝不构成任何证券买卖推荐或投资咨询建议**。
