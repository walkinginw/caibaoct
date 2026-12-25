# Python / TypeScript SDK、OpenAPI 3.0 与 AI 缓存安全镜像路由

[![Live Statutory Signal Badge (600519)](https://caibaoct.com/badge/stock/600519.svg)](https://caibaoct.com/stock/600519?utm_source=docs_site)

除 MCP 协议外，财报CT（[https://caibaoct.com](https://caibaoct.com)）为量化回测前置过滤、飞书多维表格及无插件联网大模型提供了零依赖标准库 SDK 与 REST / Markdown 接口。

---

## 一、 Python 量化硬红线负向剔除 SDK（`pip install caibaoct`）

官方 PyPI 包 [`caibaoct`](https://pypi.org/project/caibaoct/) 采用 100% Python 标准库实现（零 `pandas` / `requests` 版本冲突，直接兼容聚宽、掘金、VN.PY、Google Colab 与 Kaggle）：

```python
import caibaoct

# 将多因子候选股票池传入财报CT硬红线负向滤网（默认剔除 danger 法定硬红线标的）
candidate_pool = ["600519", "300750", "002594", "600036", "002031"]
result = caibaoct.filter_candidate_pool(candidate_pool, drop_watch=False)

print("保留标的:", result["kept"])
for veto in result["removed"]:
    print(f"剔除 {veto['ts_code']} ({veto['name']}): {veto['signal_label']} | 红线数={veto['redline_count']}")
    print(f"  官方核查深链: {veto['deep_link']}")
```

CLI 一键终端核查：

```bash
pip install caibaoct
python3 -m caibaoct.cli --filter 600519,300750,002031
```

---

## 二、 TypeScript / ESM / Deno / Cloudflare Workers SDK（`@caibaoct/mcp`）

已发布至现代注册表 [`jsr.io/@caibaoct/mcp`](https://jsr.io/@caibaoct/mcp)（100% 显式类型签名，零第三方运行时依赖）：

```typescript
import { filterCandidatePool } from "jsr:@caibaoct/mcp";

const res = await filterCandidatePool(["600519", "300750", "002031"]);
console.log(res.kept, res.sandboxUrl);
```

---

## 三、 OpenAPI 3.0.3、飞书多维表格接口与批次限额规范

- **OpenAPI 3.0.3 规范文件**：`https://caibaoct.com/openapi.json`（全部只读端点显式声明 `x-openai-isConsequential: false`，直接兼容 OpenAI Custom GPT Actions、扣子 Coze、FastGPT 与 LobeChat）。
- **核心只读 REST 路由**：
  - `GET https://caibaoct.com/api/v1/overview` — 全市场四档分布、研报市值分档基线与最新封条摘要；
  - `GET https://caibaoct.com/api/v1/sectors` — 申万 31 个一级行业排雷统计与九大周期期货链快照；
  - `POST https://caibaoct.com/api/v1/stock/batch` — 批量个股排雷摘要（免 Key 默认单次最多 `5` 只；携带免费无状态 `X-Plugin-Key` 解锁单次 `10` 只完整结构化拆解）；
  - `GET https://caibaoct.com/api/v1/feishu/stock?code=600519` & `POST /api/v1/feishu/batch` — 飞书多维表格字段扁平化专用接口。

!!! warning "防拖库合规边界"
    财报CT面向真实投资者与开发者提供交互核查与候选池负向排雷服务，前后端物理禁绝全市场 `.xlsx` / `.xls` / `.csv` 批量表格拖库接口。行业级与回测指数级公开实证聚合表请查阅 [Kaggle 公开基准数据集](https://www.kaggle.com/datasets/caibaoctcom/china-a-share-statutory-financial-risk-benchmark)。

---

## 四、 面向联网 AI 的缓存安全 Markdown 镜像与动态徽章

1. **全市场风险与期货宏观快照**：`https://caibaoct.com/llms-full.txt` 与精简索引 `https://caibaoct.com/llms.txt`。
2. **显式 `.md` 镜像路由（物理隔离 CDN 缓存键）**：
   - 单股 Markdown 体检单：`https://caibaoct.com/stock/600519.md`
   - 申万一级行业 Markdown 汇总：`https://caibaoct.com/sector/电子.md`
3. **跨域可嵌入动态客观灯号 SVG 徽章**：
   - `https://caibaoct.com/badge/stock/600519.svg`（高危标的严格仅显示 `高危 (硬红线)` 客观文字，不输出数字分；可直接嵌入 GitHub README、Notion、语雀或飞书文档，并链回 `[https://caibaoct.com/stock/600519](https://caibaoct.com/stock/600519)`）。
