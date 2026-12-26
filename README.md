# 🩺 财报CT (`caibaoct.com`) — A股公开法定财报排雷体检 · 远程 MCP / OpenAPI · 官方防改口电子封条库

[![Official Website](https://img.shields.io/badge/Website-https%3A%2F%2Fcaibaoct.com-0F4C81)](https://caibaoct.com)
[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25620724.svg)](https://doi.org/10.5281/zenodo.25620724)
[![Developer Docs](https://img.shields.io/badge/Docs-caibaoct.readthedocs.io-0284C7)](https://caibaoct.readthedocs.io/en/latest/)
[![GitHub Pages](https://img.shields.io/badge/GitHub_Pages-walkinginw.github.io%2Fcaibaoct-0369A1)](https://walkinginw.github.io/caibaoct/)
[![Feishu Bitable Template](https://img.shields.io/badge/飞书多维表格-一键复制排雷母版-3370FF)](https://my.feishu.cn/base/RXtzb7IXcaFlRUsd0vqcsif967e)
[![MCP Registry](https://img.shields.io/badge/MCP_Registry-com.caibaoct%2Fashare--ct-0284C7)](https://registry.modelcontextprotocol.io)
[![PyPI caibaoct](https://img.shields.io/pypi/v/caibaoct?label=PyPI%20caibaoct&color=0D9488)](https://pypi.org/project/caibaoct/)
[![DeepSeek Harness](https://img.shields.io/badge/DeepSeek_Harness-dsh--caibaoct-0EA5E9)](./packages/dsh-caibaoct)
[![Glama MCP Connector](https://glama.ai/mcp/connectors/com.caibaoct/ashare-ct/badges/score.svg)](https://glama.ai/mcp/connectors/com.caibaoct/ashare-ct)
[![OpenAPI 3.0](https://img.shields.io/badge/OpenAPI_3.0-caibaoct.com%2Fopenapi.json-0D9488)](https://caibaoct.com/openapi.json)
[![Free & No Login](https://img.shields.io/badge/Free-无需注册_%C2%B7_持仓不出本机-16A34A)](https://caibaoct.com)

> **🔥 不写代码的普通投资者？直接一键复制《A股持仓股批量排雷 · 飞书多维表格母版》（免费 · 零隐私上传 · 内置 DeepSeek 附注追问 + 免费排雷 API）**
> 👉 **直达母版链接**：[https://my.feishu.cn/base/RXtzb7IXcaFlRUsd0vqcsif967e](https://my.feishu.cn/base/RXtzb7IXcaFlRUsd0vqcsif967e)
> *(包含置顶「持仓排雷驾驶舱」仪表盘、红黄绿灯看板、九大周期期货双口径价差表与 13 只跨准则代表 A 股示例；点右上角「创建副本」克隆到个人飞书空间即可永久私密自用，开启左下角【自动化】开关后填入任意 A 股代码自动回写最新排雷信号！)*

**「财报CT」（[https://caibaoct.com](https://caibaoct.com)）** 是面向沪深北 **5,500+ 家 A 股上市公司** 的**公开法定财报排雷体检、跨年滚动 TTM 同业现金流校准、纯客观审计/报表硬红线核查与申万三级商品期货双口径价差检索工具**（免费、合规、无需注册、只做排雷减法、绝不荐股）。

> *China A-Share Statutory Financial Report Forensics, Peer-Calibrated TTM Cashflow Diagnostics, Audit Hard-Redline Scanner & Commodity Spread Radar — Available via Zero-Login Web App, One-Click Feishu Bitable Template, Stateless Remote Streamable HTTP MCP Server (`com.caibaoct/ashare-ct`), Agent Skill, and OpenAPI 3.0.*

---

## 🚀 一、 五大即开即用入口（免费 · 免注册）

### 1. 网页端交互看板（支持手机/微信/桌面 · 日夜间护眼模式）
- **持仓一键排雷首页**：[https://caibaoct.com](https://caibaoct.com)（可直接粘贴同花顺/东方财富/雪球自选股杂乱文字自动提取；支持 `#p=` 本机锚点书签，持仓绝不上传服务器）
- **主流 A 股静态体检目录**：[https://caibaoct.com/directory](https://caibaoct.com/directory)（及个股直达快照 `https://caibaoct.com/stock/600519`，附巨潮资讯网法定原公告直达核验）

### 2. 飞书多维表格现成排雷母版（内置免费 API + DeepSeek 字段捷径 · 一键复制）
- **一键复制母版**：[https://my.feishu.cn/base/RXtzb7IXcaFlRUsd0vqcsif967e](https://my.feishu.cn/base/RXtzb7IXcaFlRUsd0vqcsif967e)
- **核心亮点**：预置置顶驾驶舱仪表盘（高危/观察/稳健指标卡 + 持仓占比饼图）、红黄绿灯排雷看板视图、本地仓位涉险动态预警公式，以及 `DeepSeek` 法定财报附注 3 问捷径；
- **专用免 Key 扁平接口**：`GET/POST https://caibaoct.com/api/v1/feishu/stock?code=600519`（零 404 软容错）与批量卡片接口 `POST https://caibaoct.com/api/v1/feishu/batch`。

### 3. 远程只读 MCP Server（Claude Desktop / Cursor / Cherry Studio / Windsurf / VS Code）
已正式收录于 **MCP 全球官方注册中心（`com.caibaoct/ashare-ct`）**，基于 Cloudflare Edge 无状态 **Streamable HTTP** 协议，免安装、免 Key 即开即用：

```json
{
  "mcpServers": {
    "caibaoct-ashare": {
      "type": "streamable-http",
      "url": "https://caibaoct.com/mcp"
    }
  }
}
```

- **内置 3 个只读工具 (`readOnlyHint: true`)**：
  1. `get_stock_ct`：单只或多只 A 股（支持代码、简称、拼音缩写批量传入）财报排雷体检、稳健/观察/高危客观信号（金融股暂不评分，高危仅由硬红线触发）、`#0001`/`#0002` 双期封条对照、TTM 现金流校准、存贷双高去噪与《散户自查公告指南》；
  2. `screen_stocks`：三大风险核查警示池（`white_horse_trap` 高预期背离观察池 / `silent_drop` 特质性研报静默断更池 / `redline` 治理与报表硬红线核查池）；
  3. `get_sector_commodity_radar`：申万行业风险分布与九大周期产业链期货双口径（当季累计均价对齐利润表 vs 近 20 日即期边际传导下季毛利）雷达。
- **内置 3 套投研 Prompt 模板**：`portfolio_ct_audit` / `accounting_forensics_deep_dive` / `sector_commodity_margin_check`。
- **Glama 在线目录与免安装测试**：可在 [Glama MCP Connector (`com.caibaoct/ashare-ct`)](https://glama.ai/mcp/connectors/com.caibaoct/ashare-ct) 浏览完整工具参数与质量评分，并使用 [MCP Inspector](https://glama.ai/mcp/inspector) 在线交互实测；亦支持本地 Stdio 桥接 `npx -y caibaoct-mcp`（源码见本仓库 `bin/caibaoct-mcp.mjs`）。
- *(可选：在官网底部点击「接入AI -> 免费申请 X-Plugin-Key」，在 `headers` 中添加 `"X-Plugin-Key": "ctk1...."` 可由单次 5 只核心结论升级至单次 10 只完整财报拆解。)*

### 4. 一仓通吃 8 大 AI 宿主与 Python 量化生态（一键安装速查）

| 目标 AI 客户端 / 量化宿主 | 一键接入命令 | 仓库内对应标准构件 |
| :--- | :--- | :--- |
| **Claude Desktop / Cursor / Cherry Studio / Zed** (`stdio`) | `npx -y caibaoct-mcp` | `package.json` + `bin/caibaoct-mcp.mjs` |
| **Claude Code 原生插件市场**（自动挂载 `/mcp` + `SKILL.md`） | `/plugin marketplace add walkinginw/caibaoct` | `.claude-plugin/plugin.json` + `marketplace.json` + `.mcp.json` |
| **Vercel `skills.sh` / ClawHub / SkillHub 技能生态** | `npx skills add walkinginw/caibaoct` | `skills/caibaoct-ashare/SKILL.md` |
| **Google Gemini CLI Extensions** | `gemini extensions install https://github.com/walkinginw/caibaoct` | `gemini-extension.json` + `GEMINI.md` |
| **Cline VS Code MCP 市场 & Glama 容器满分扫描** | Cline 侧边栏搜索 `CaibaoCT`（自动读取安装指南） | `llms-install.md` + `assets/logo-400.png` + `Dockerfile` |
| **Python PyPI / `uvx` & 聚宽/掘金/VN.PY 量化负向剔除滤网** | `pip install caibaoct` / `uvx --from caibaoct caibaoct-mcp` | `pyproject.toml` + `python/caibaoct/`（纯标准库零依赖） |
| **DeepSeek Harness (`dsh`) 原生插件包** | `dsh plugin --profile web add dsh-caibaoct` | `packages/dsh-caibaoct` + `dsh-index.json` |
| **看盘伴生浏览器扩展与油猴脚本**（雪球/东财/同花顺/巨潮/新浪期货） | [Edge (国内直连)](https://microsoftedge.microsoft.com/addons/detail/kaakkfkogcjleimbbihgbfpklkdpmkon) · [Chrome](https://chromewebstore.google.com/detail/ebfllhmippbfgmehbbcimcoecablldfg) · [Firefox](https://addons.mozilla.org/zh-CN/firefox/addon/caibaoct-companion/) · [Greasy Fork](https://greasyfork.org/zh-CN/scripts/610797) · [脚本猫](https://scriptcat.org/zh-CN/script-show-page/9625) | `userscript/caibaoct-companion.user.js` |
| **FastGPT / Dify / OpenAPI 3.0 工作流** | 导入 `https://caibaoct.com/openapi.json` | `fastgpt/` + `.well-known/ai-plugin.json` |

### 5. 通用 OpenAPI 3.0 批量联查与 Python 量化排雷包（Dify / FastGPT / 聚宽 / 掘金 / VN.PY）
- **OpenAPI 3.0.3 描述文件**：`https://caibaoct.com/openapi.json`（只读 `x-openai-isConsequential: false`，兼容 Custom GPT Actions）
- **多股批量联查接口**：`GET https://caibaoct.com/api/v1/stock/batch?codes=600519,000858,601899`
- **零依赖官方 PyPI 包安装与量化候选池硬红线剔除（[pypi.org/project/caibaoct](https://pypi.org/project/caibaoct/)）**：
  ```bash
  pip install caibaoct
  caibaoct filter 600519 002594 002031
  ```
  ```python
  from caibaoct import filter_candidate_pool
  passed_codes, vetoed_details = filter_candidate_pool(["600519.XSHG", "002594.XSHE", "002031.XSHE"])
  ```
- **零依赖单文件示例与客户端配置**：[`examples/python_quant_risk_filter.py`](./examples/python_quant_risk_filter.py) · [`examples/mcp_client_configs.json`](./examples/mcp_client_configs.json)
- **大模型单次全市场快照与方法论白皮书**：`https://caibaoct.com/llms-full.txt` · `https://caibaoct.com/methodology`

---

## 🛡️ 二、 官方防改口电子封条存证库（`#0001` 初封 + `#0002` 硬红线校准）

本公开仓库同时作为「财报CT」每一期财报排雷体检季前锁定的 **高危风险预警封存箱 (`csv/*.7z`)** 与 **官方服务器时间戳公章 (GitHub Releases)** 永久存证库，彻底杜绝任何“事后改单马后炮”与“偷偷删败绩抽单”。

> **口径变更公开记录（透明留痕）**：
> - **`#0001`（`2026-12-02` 初封底稿，552 家）**：包含高预期背离、财务尾部承压与研报断更叠加样本，原件与哈希永久保留在本仓库第 1 期供对照核验。
> - **`#0002`（`2026-12-06` 方法论切换封条，380 家）**：判定体系于 2026-12-06 由 `#0001` 初封的非ST统计软信号模型整体切换为全市场纯客观法定硬红线一票否决体系（涵盖 ST/*ST 风险警示、保留/无法表示/否定审计意见、异常存贷双高叠加TTM现金流背离、刚性短债挤兑及高比例质押红线；高预期背离、带强调事项段无保留意见等软信号移入「观察」，两期属独立方法论切换而非子集收窄），并通过 `Prev7zSHA256` 咬合 `#0001` 加密包指纹。

### 🔍 三重防伪机制（零密码学基础也能 30 秒看懂）

1. **🔒 防偷看与防穷举（AES-256 全加密 `.7z` 保险箱）**
   - 在每年业绩预告与正式财报披露前，系统将筛出的高危排雷底稿锁入**连内部文件名都加密 (`-mhe=on`) 的 `.7z` 压缩包**（32 位随机密码离线封存，且收官前不暴露未加盐明文哈希，防止任何人提前暴力猜出个股引发跟风砸盘）。
2. **⏱️ 防马后炮（GitHub / 微软官方服务器时间戳公章）**
   - 任何投资者现在即可在本仓库 [`csv/`](./csv) 目录或 [**Releases 官方盖章页**](https://github.com/walkinginw/caibaoct/releases) 下载当期 `.7z` 加密包留底。推送时间与 Release 发布时间均由 GitHub 官方服务器按 UTC / 北京时间自动记录，任何个人无法回溯修改。
3. **🔗 防删败绩抽单（`#0001, #0002...` 连号发票 + `Prev7zSHA256` 环环相扣指纹链）**
   - 每一期加密包严格按 `0001_...7z`、`0002_...7z` 连续递增命名，并将**上一期 `.7z` 的真实 `SHA-256`** 刻入本期提交链头与官方盖章正文中。中间若敢删除或替换任何一期，序号与指纹锁当场同时断链报警！

### 🧪 外部投资人与公众两阶段抽检指引

- **阶段一（如 2027年1月下旬 · 年报业绩预告密集期 · 单股零泄密局部验证）**：
  - 当同批次其余数百只股票尚未披露年报时，为保护未披露标的，系统暂不公开整包 `.7z` 解压密码，但可通过已公开锁定的 **加盐 Merkle Root** 单独出示某只已发暴雷公告公司的局部路径凭证，在官网核验器一键验真。
- **阶段二（如 2027年5月1日后 · 法定年报披露收官 · 公布 32 位密码当众开箱对账）**：
  - 法定年报披露结束后，官方直接在本仓库公开当期 `.7z` 的 **32 位解压密码** 与 Tushare 实盘核对账本。
  - 您无需信任任何脚本：直接拿您几个月前下载留底的 `.7z` 文件，用电脑自带的 **7-Zip / WinRAR / Keka** 输入密码解压，即可亲眼核对数月前锁死的原始排雷名单！

---

## ⚖️ 合规声明
本工具及仓库存证内容纯属基于上市公司公开定期财务报告、公开审计意见、公开研报频次与商品期货公开结算价计算的客观风险统计研究记录，仅供财务阅读与学术复盘验证，**绝不预测短线股价涨跌，亦绝不构成任何证券买卖推荐或投资咨询建议**。
