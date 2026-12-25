# 免 Key 远程 MCP Server (`/mcp`) 与全宿主 AI Agent 接入指南

[![Live Statutory Signal Badge (600519)](https://caibaoct.com/badge/stock/600519.svg)](https://caibaoct.com/stock/600519?utm_source=docs_site)

财报CT提供**免注册、免 API Key、即插即用的只读远程 Streamable HTTP MCP 服务端点**：`https://caibaoct.com/mcp`（Official MCP Registry 官方签名认证命名空间：**`com.caibaoct/ashare-ct`**，公钥验真：`https://caibaoct.com/.well-known/mcp-registry-auth`）。

---

## 一、 核心 MCP 工具契约（3 Tools）

| 工具名 (`tool`) | 输入参数 | 功能与防幻觉机制 |
| :--- | :--- | :--- |
| **`get_stock_ct`** | `code_or_name` *(支持 6 位代码如 `600519`、标准简称如 `贵州茅台`、唯一口语简称如 `茅台`，或多股逗号分隔)* | 返回法定财报四档客观信号、`trigger_rules` 阈值对照、跨年 TTM 同业现金流分位、存贷双高去噪核查与巨潮公告自查指引。**内置防静默丢股保护**：对 `平安/长电` 等多股碰撞词显式返回 `ambiguous` 候选列表禁盲查，对非 A 股或无效输入显式返回 `unresolved`；联查 2 只以上自动附带独立成行的官网本机持仓沙盒链接 `https://caibaoct.com/#p=600519-300750`。 |
| **`screen_stocks`** | `pool_type` (`redline` / `white_horse_trap` / `silent_drop`), `sector?`, `market_cap?` | 查询法定硬红线池、高预期弱现金流观察池或市值校准卖方研报静默断更池分布。 |
| **`get_sector_commodity_radar`** | `sector_or_chain` *(申万一级行业名或九大周期商品链名)* | 查询申万行业风险密度及九大周期期货链「当季累计均价 vs 近 20 日即期脉冲 + 242 日同比」双口径传导快照。 |

---

## 二、 主流 AI 客户端一键配置

### 1. 支持远程 `Streamable HTTP` 的客户端（Claude Code / Cursor / Cherry Studio / Dify）

无需安装任何本地运行时，直接挂载 `https://caibaoct.com/mcp`：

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

Claude Code 命令行一键添加：

```bash
claude mcp add --transport http caibaoct-ashare https://caibaoct.com/mcp
# 或通过公开门户仓安装原生插件与 Skill：
# /plugin marketplace add walkinginw/caibaoct
```

### 2. 仅支持本地 `stdio` 的桌面客户端（Claude Desktop / Continue / Zed）

使用零第三方依赖的官方 npm 桥接包 [`caibaoct-mcp`](https://www.npmjs.com/package/caibaoct-mcp) 或 Python [`uvx caibaoct-mcp`](https://pypi.org/project/caibaoct/)：

```json
{
  "mcpServers": {
    "caibaoct-ashare": {
      "command": "npx",
      "args": ["-y", "caibaoct-mcp"]
    }
  }
}
```

### 3. Agent Skills (`skills.sh` / Gemini CLI / DeepSeek Harness `dsh` / Docker)

```bash
# Vercel skills.sh 技能安装
npx skills add walkinginw/caibaoct

# Google Gemini CLI Extension
gemini extensions install https://github.com/walkinginw/caibaoct

# DeepSeek Harness (dsh) 原生插件
dsh plugin --profile web add dsh-caibaoct

# Docker 双架构轻量容器 (linux/amd64 & linux/arm64)
docker run -i --rm zheng401/caibaoct-mcp
```

---

## 三、 JSON-RPC 2.0 原始调用自测（`curl`）

```bash
curl -fsS -X POST https://caibaoct.com/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"get_stock_ct","arguments":{"code_or_name":"600519, 300750"}}}'
```

更多全市场静态排雷数据与多股对比图表，请直接访问 **[财报CT官网工作台](https://caibaoct.com/)** 与 **[方法论白皮书](https://caibaoct.com/methodology)**。
