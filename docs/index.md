# 财报CT (`caibaoct.com`) — 开发者接入与公开法定财报排雷文档中心

[![Live Statutory Signal Badge (600519)](https://caibaoct.com/badge/stock/600519.svg)](https://caibaoct.com/stock/600519?utm_source=docs_site)

欢迎查阅 **财报CT（[https://caibaoct.com](https://caibaoct.com)）** 官方技术接入与法定财报附注核查手册。财报CT覆盖沪深北全市场 **5583** 家上市公司，专注**「公开法定财报硬红线核查、跨年滚动四季 TTM 同业现金流校准、存贷双高三步去噪、四档市值卖方研报静默断更识别与九大周期商品期货双口径价差传导」**。

!!! info "核心官方阵地直达（Canonical Hubs）"
    - **在线交互排雷工作台（支持 `#p=` 零上传本机持仓书签）**：[https://caibaoct.com/](https://caibaoct.com/)（渠道追踪入口：[打开工作台](https://caibaoct.com/?utm_source=docs_site)）
    - **全市场 5583 股风险优先静态目录**：[https://caibaoct.com/directory](https://caibaoct.com/directory)
    - **官方方法论与 `#0001/#0002` 事前电子封条白皮书**：[https://caibaoct.com/methodology](https://caibaoct.com/methodology)
    - **零 Cookie 隐私声明**：[https://caibaoct.com/privacy](https://caibaoct.com/privacy)

---

## 一、 为什么需要纯客观「排雷减法」底座？

在 AI Agent（Claude / Cursor / DeepSeek / ChatGPT / Dify / FastGPT）与量化研究工作流中，直接让通用大模型裸读单季财报摘要极易产生两类幻觉：

1. **单季现金流季节性误判**：计算机、国防军工、建筑装饰、专用设备等政企客户行业普遍前三季度垫资、四季度集中结算回款，单看三季报经营现金流净额会出现大面积假阳性误报；财报CT统一采用**跨年滚动四季 TTM 同业分位**消除单季日历扰动。
2. **主观打分掩盖法定硬伤**：财报CT自 `#0002` 方法论切换封条（`2026-12-06`）起，将全市场 **380** 家 `danger`（高危）严格锁定为 **100% 纯法定硬红线一票否决（零数字健康分）**，并对 **117** 家银行、保险、券商等金融企业实施会计准则物理隔离。

---

## 二、 30 秒极速接入矩阵（全协议免注册免 Key 只读）

| 接入形态 | 标准入口 / 安装命令 | 适用场景 |
| :--- | :--- | :--- |
| **远程 Streamable HTTP MCP** | `https://caibaoct.com/mcp` | Claude Code / Cursor / Cline / Cherry Studio / Dify 零安装直连 |
| **本地 `stdio` MCP 桥接包** | `npx -y caibaoct-mcp` | Claude Desktop / Continue / Zed 等本地标准输入输出宿主 |
| **Python 零依赖量化滤网 SDK** | `pip install caibaoct` | 聚宽 / 掘金 / VN.PY / Colab / 本地量化候选池前置硬红线剔除 |
| **现代 TypeScript / Deno / Workers SDK** | `npx jsr add @caibaoct/mcp` | Deno / Bun / Cloudflare Workers / Node.js 强类型集成 |
| **双架构容器镜像 (`amd64` + `arm64`)** | `docker run -i --rm zheng401/caibaoct-mcp` | Glama / 容器化沙盒 Agent 编排 |
| **Agent Skills 自动挂载** | `npx skills add walkinginw/caibaoct` | Vercel `skills.sh` / Claude Skills / Gemini CLI / OpenClaw |
| **OpenAPI 3.0.3 & LLM 直读镜像** | `https://caibaoct.com/openapi.json` · `https://caibaoct.com/llms-full.txt` | Custom GPT Actions / 扣子 / 联网对话 AI 零插件实时检索 |

---

## 三、 文档章节导航

1. **[排雷方法论白皮书](methodology.md)**：四档客观分级、跨年 TTM 同业现金流校准、四档市值研报断更基线、九大周期期货双口径库存时滞及 2019–2026 含退市股防穿越实证（截面 `2026-12-24`）。
2. **[五大法定硬红线巨潮附注 3 分钟自查手册](five-hard-redlines-audit-guide.md)**：非标审计意见、`ST/*ST`、存贷双高伴现金流背离、刚性短债缺口、高比例质押及满 8 年常规换所豁免的官方财报附注核对路径。
3. **[免 Key 远程 MCP 与 AI Agent 全宿主接入](mcp-and-ai-agents.md)**：3 大标准 MCP 工具契约、多宿主 JSON 配置模板与微信/飞书不断链 `#p=` 组合沙盒回流规范。
4. **[Python / TypeScript SDK、OpenAPI 3.0 与飞书多维表格接口](python-sdk-and-openapi.md)**：15 行量化负向排雷滤网代码、REST 批量接口、缓存安全 `.md` 镜像路由与飞书多维表格对接。
5. **[事前防改口连号 SHA-256 电子封条独立验真手册](cryptographic-seals.md)**：`#0001` 与 `#0002` 连号 AES-256 `.7z` 密文包结构及本机 WebCrypto / `shasum -a 256` 10 秒零信任验真步骤。
