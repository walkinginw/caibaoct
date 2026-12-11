/**
 * CaibaoCT (`caibaoct.com`) — Native DeepSeek Harness (`dsh`) Plugin Bundle.
 *
 * Registers four read-only China A-share statutory financial forensics tools
 * (`caibaoct_stock_ct`, `caibaoct_screen_pool`, `caibaoct_industry_radar`,
 * `caibaoct_market_overview`), an optional bundled `caibaoct-ashare` workflow
 * skill, and scope-aware statutory compliance & citation prompt guidance.
 *
 * @module dsh-caibaoct
 */

import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import type { Context } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import { defineTool } from '@deepseek-ai/dsh-tools'
import type { GenericCallView, GenericResultView, ToolResult } from '@deepseek-ai/dsh-tools'

export const name = 'caibaoct'

export const inject = ['tools']

export const DEFAULT_API_BASE_URL = 'https://caibaoct.com'
export const DEFAULT_TIMEOUT_MS = 20_000
const BUNDLED_SKILL_RANK = 600
const SKILL_NAME = 'caibaoct-ashare'
const SKILL_BODY_URL = new URL('../assets/caibaoct-ashare.md', import.meta.url)
const SKILL_RESOURCE_BASE = {
  kind: 'directory',
  path: fileURLToPath(new URL('../assets/', import.meta.url)),
} as const

const CAIBAOCT_TOOL_NAMES = [
  'caibaoct_stock_ct',
  'caibaoct_screen_pool',
  'caibaoct_industry_radar',
  'caibaoct_market_overview',
] as const

export interface Config {
  /** Base origin for CaibaoCT API & Remote MCP gateway. Defaults to `https://caibaoct.com`. */
  apiBaseUrl?: string
  /** Optional free `X-Plugin-Key` (`ctk1....`) unlocking 10-stock full breakdown & pool sample items. */
  pluginKey?: string
  /** Cooperative per-call HTTP timeout budget in milliseconds. Defaults to 20000. */
  timeoutMs?: number
  /** Register the bundled `caibaoct-ashare` skill when the `skills` service is available. Defaults to true. */
  enableSkill?: boolean
  /** Register scope-aware objective compliance & citation guidance when `systemPrompt` is available. Defaults to true. */
  enableSystemPrompt?: boolean
}

export const Config: z<Config> = z.object({
  apiBaseUrl: z
    .string()
    .role('link')
    .default(DEFAULT_API_BASE_URL)
    .description({
      en: 'Base URL for CaibaoCT statutory financial forensics gateway (defaults to https://caibaoct.com).',
      zh: '财报CT 法定财报排雷网关基地址（默认 https://caibaoct.com）。',
    }),
  pluginKey: z
    .string()
    .role('secret')
    .default('')
    .description({
      en: 'Optional free X-Plugin-Key (ctk1....). Leave empty for zero-login anonymous mode (up to 5 stocks/call) or CAIBAOCT_PLUGIN_KEY env fallback; set to unlock 10 stocks/call full TTM cashflow & footnote breakdown.',
      zh: '可选免费 X-Plugin-Key（ctk1....）。留空默认走免注册匿名模式（单次最多5只核心结论）或读取环境变量 CAIBAOCT_PLUGIN_KEY；配置后解锁单次10只完整TTM现金流、审计红线与警示池样本拆解。',
    }),
  timeoutMs: z
    .number()
    .min(1000)
    .max(120000)
    .step(1)
    .default(DEFAULT_TIMEOUT_MS)
    .description({
      en: 'Cooperative timeout budget per CaibaoCT tool request in milliseconds (1000–120000).',
      zh: '单次财报CT工具请求的超时时间（毫秒，范围 1000–120000）。',
    }),
  enableSkill: z
    .boolean()
    .default(true)
    .description({
      en: 'Register the bundled caibaoct-ashare financial forensics workflow skill (/caibaoct-ashare).',
      zh: '注册内置 caibaoct-ashare A股财报排雷工作流技能（支持 /caibaoct-ashare 调用）。',
    }),
  enableSystemPrompt: z
    .boolean()
    .default(true)
    .description({
      en: 'Inject objective statutory data interpretation and non-advisory citation guidance when CaibaoCT tools are active.',
      zh: '当财报CT工具激活时，注入纯客观法定财报解读与免投顾合规引用指引。',
    }),
})

export interface ResolvedRuntimeOptions {
  baseUrl: string
  pluginKey: string
  timeoutMs: number
  enableSkill: boolean
  enableSystemPrompt: boolean
}

export function normalizeBaseUrl(raw: string | undefined): string {
  const candidate = (raw ?? DEFAULT_API_BASE_URL).trim() || DEFAULT_API_BASE_URL
  let parsed: URL
  try {
    parsed = new URL(candidate)
  } catch {
    throw new Error(`caibaoct: apiBaseUrl must be a valid HTTP(S) URL (got ${JSON.stringify(raw)})`)
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error(`caibaoct: apiBaseUrl must use https: or http: (got ${parsed.protocol})`)
  }
  return candidate.replace(/\/+$/, '')
}

export function resolveRuntimeOptions(config: Config = {}): ResolvedRuntimeOptions {
  const baseUrl = normalizeBaseUrl(config.apiBaseUrl)
  const envKey = (process.env.CAIBAOCT_PLUGIN_KEY || process.env.X_PLUGIN_KEY || '').trim()
  const pluginKey = (config.pluginKey ?? '').trim() || envKey
  const timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > 120_000) {
    throw new Error('caibaoct: timeoutMs must be an integer between 1000 and 120000')
  }
  return {
    baseUrl,
    pluginKey,
    timeoutMs,
    enableSkill: config.enableSkill ?? true,
    enableSystemPrompt: config.enableSystemPrompt ?? true,
  }
}

function buildSignal(callerSignal: AbortSignal | undefined, timeoutMs: number): AbortSignal {
  const timer = AbortSignal.timeout(timeoutMs)
  return callerSignal ? AbortSignal.any([callerSignal, timer]) : timer
}

function buildHeaders(pluginKey: string, jsonBody = false): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json, text/event-stream',
    'User-Agent': 'dsh-caibaoct/9.0.0 (+https://caibaoct.com; DeepSeek-Harness)',
  }
  if (jsonBody) headers['Content-Type'] = 'application/json'
  if (pluginKey) headers['X-Plugin-Key'] = pluginKey
  return headers
}

function parseRpcPayload(rawText: string, contentType: string): Record<string, unknown> {
  if (contentType.toLowerCase().includes('text/event-stream')) {
    for (const line of rawText.split(/\r?\n/)) {
      if (line.startsWith('data:')) {
        const payload = line.slice(5).trim()
        if (payload) return JSON.parse(payload) as Record<string, unknown>
      }
    }
  }
  return JSON.parse(rawText) as Record<string, unknown>
}

export async function callCaibaoctMcpTool(
  options: ResolvedRuntimeOptions,
  mcpToolName: string,
  mcpArgs: Record<string, unknown>,
  callerSignal?: AbortSignal,
): Promise<string> {
  const endpoint = `${options.baseUrl}/mcp`
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: buildHeaders(options.pluginKey, true),
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: {
        name: mcpToolName,
        arguments: mcpArgs,
      },
    }),
    signal: buildSignal(callerSignal, options.timeoutMs),
  })

  const rawText = await response.text()
  if (!response.ok && !rawText.trim()) {
    throw new Error(`CaibaoCT gateway HTTP ${response.status} from ${endpoint}`)
  }
  if (!rawText.trim()) {
    throw new Error(`Empty response from CaibaoCT gateway (${endpoint})`)
  }

  let rpc: Record<string, unknown>
  try {
    rpc = parseRpcPayload(rawText, response.headers.get('content-type') || '')
  } catch (err) {
    throw new Error(`Invalid JSON-RPC response from ${endpoint}: ${err instanceof Error ? err.message : String(err)}`)
  }

  if (rpc.error && typeof rpc.error === 'object') {
    const errObj = rpc.error as Record<string, unknown>
    throw new Error(String(errObj.message || `CaibaoCT RPC error (${String(errObj.code ?? 'unknown')})`))
  }

  const result = (rpc.result && typeof rpc.result === 'object' ? rpc.result : {}) as Record<string, unknown>
  const blocks = Array.isArray(result.content) ? result.content : []
  const textParts = blocks
    .map((block) => (block && typeof block === 'object' && typeof (block as Record<string, unknown>).text === 'string'
      ? String((block as Record<string, unknown>).text)
      : ''))
    .filter(Boolean)
  const combined = textParts.join('\n\n').trim()

  if (result.isError === true) {
    throw new Error(combined || `CaibaoCT tool ${mcpToolName} returned an error`)
  }
  if (!combined) {
    throw new Error(`CaibaoCT tool ${mcpToolName} returned empty content`)
  }
  return combined
}

export interface MarketOverviewSummary {
  totalStocks: number
  staticSnapshotDate: string
  methodologySealDate: string
  rollingRadarDate: string
  futuresAsOfDate: string
  markdown: string
  sourceUrl: string
}

export async function fetchMarketOverview(
  options: ResolvedRuntimeOptions,
  callerSignal?: AbortSignal,
): Promise<MarketOverviewSummary> {
  const endpoint = `${options.baseUrl}/api/v1/overview`
  const response = await fetch(endpoint, {
    method: 'GET',
    headers: buildHeaders(options.pluginKey, false),
    signal: buildSignal(callerSignal, options.timeoutMs),
  })
  if (!response.ok) {
    throw new Error(`CaibaoCT overview HTTP ${response.status} from ${endpoint}`)
  }
  const data = (await response.json()) as Record<string, unknown>
  const totalStocks = typeof data.total_stocks === 'number' ? data.total_stocks : 0
  const staticSnapshotDate = String(data.static_snapshot_date || '')
  const methodologySealDate = String(data.v8_methodology_seal_date || '')
  const rollingRadarDate = String(data.rolling_radar_date || '')
  const futuresAsOfDate = String(data.futures_as_of_date || '')
  const targetPeriod = String(data.target_period || 'A股法定财报排雷体检')
  const nextCatalystNote = String(data.next_catalyst_note || '')
  const legalAnchor = String(data.legal_defense_anchor || '')

  const counts = (data.signal_counts && typeof data.signal_counts === 'object'
    ? data.signal_counts
    : {}) as Record<string, unknown>
  const safeCnt = Number(counts.safe ?? 0)
  const watchCnt = Number(counts.watch ?? 0)
  const dangerCnt = Number(counts.danger ?? 0)
  const unratedCnt = Number(counts.unrated ?? 0)

  const cohorts = (data.analyst_cohort_benchmarks && typeof data.analyst_cohort_benchmarks === 'object'
    ? data.analyst_cohort_benchmarks
    : {}) as Record<string, Record<string, unknown>>
  const cohortLines = Object.entries(cohorts).map(([tierName, row]) => {
    const total = Number(row?.total_count ?? 0)
    const covered = Number(row?.covered_1y_count ?? 0)
    const retention = row?.active_90d_retention_pct !== undefined ? `${String(row.active_90d_retention_pct)}%` : '--'
    const dropRate = row?.systemic_drop_rate_pct !== undefined ? `${String(row.systemic_drop_rate_pct)}%` : '--'
    return `- **${tierName}**（共 ${total} 家，近1年有覆盖 ${covered} 家）：近90天活跃留存率 **${retention}** | 系统性自然断更基准 **${dropRate}**`
  })

  const lines = [
    `### 财报CT（${options.baseUrl}）全市场法定财报体检基线总览`,
    `- **体检周期与范围**：${targetPeriod}（覆盖沪深北 **${totalStocks}** 家上市公司）`,
    `- **时间锚点**：#0001 初封基准 **${staticSnapshotDate}** | #0002 纯硬红线封条 **${methodologySealDate}** | 动态行情/研报更新 **${rollingRadarDate}** | 期货价差更新 **${futuresAsOfDate}**`,
    ...(nextCatalystNote ? [`- **电子封条链状态**：${nextCatalystNote}`] : []),
    `- **全市场客观灯号分布**：稳健 **${safeCnt}** 家 | 观察 **${watchCnt}** 家 | 硬红线高危 **${dangerCnt}** 家 | 金融企业会计准则（暂不评分）**${unratedCnt}** 家`,
    ...(cohortLines.length > 0
      ? ['', '#### 卖方研报覆盖市值分档去噪基准', ...cohortLines]
      : []),
    '',
    '---',
    ...(legalAnchor ? [legalAnchor] : []),
    `完整交互看板与 #0001/#0002 SHA-256 本机验真器：${options.baseUrl}`,
  ]

  return {
    totalStocks,
    staticSnapshotDate,
    methodologySealDate,
    rollingRadarDate,
    futuresAsOfDate,
    markdown: lines.join('\n'),
    sourceUrl: options.baseUrl,
  }
}

function presentPendingCall(title: string, rawInput?: unknown): GenericCallView {
  return {
    card: 'generic',
    kind: 'fetch',
    title,
    ...(rawInput !== undefined ? { rawInput } : {}),
  }
}

function presentCompletedCall(title: string, result: ToolResult): GenericResultView | undefined {
  if (result.isError) return undefined
  return {
    card: 'generic',
    title,
  }
}

export function apply(ctx: Context, config: Config = {}): void {
  const options = resolveRuntimeOptions(config)
  const tierLabel = options.pluginKey ? 'signed_key' : 'anonymous'

  ctx.tools.register(
    defineTool({
      name: 'caibaoct_stock_ct',
      description:
        'Run objective China A-share statutory financial report forensics (财报CT排雷体检) for one or multiple listed companies (accepts 6-digit codes like "600519", exact Chinese names like "贵州茅台", lowercase pinyin initials like "gzmt", or comma/space-separated batches like "600519, 000858, 601899"). Returns Safe/Watch/Danger/Financial-Unrated tiers, #0001/#0002 pre-earnings SHA-256 seal status, peer-calibrated TTM cashflow diagnostics, deposit-loan denoising, audit hard redlines, and Cninfo statutory report verification steps. Read-only and strictly non-advisory.',
      parameters: {
        code_or_name: {
          type: 'string',
          required: true,
          description:
            'Single or comma/space-separated China A-share stock codes, exact Chinese short names, or lowercase pinyin initials (e.g. "600519" or "600519, 000858, 比亚迪").',
        },
      },
      output: {
        schema: {
          type: 'object',
          additionalProperties: false,
          properties: {
            query: { type: 'string', required: true },
            tier: { type: 'string', required: true },
            markdown: { type: 'string', required: true },
            sourceUrl: { type: 'string', required: true },
          },
        },
        render: (_args, value) => [{ type: 'text', text: value.markdown }],
      },
      timeoutMs: options.timeoutMs,
      isConcurrencySafe: () => true,
      async execute(args, exec) {
        const query = args.code_or_name.trim()
        if (!query) {
          throw new Error('code_or_name must be a non-empty A-share stock code or company name')
        }
        const markdown = await callCaibaoctMcpTool(
          options,
          'get_stock_ct',
          { code_or_name: query },
          exec.signal,
        )
        return {
          query,
          tier: tierLabel,
          markdown,
          sourceUrl: options.baseUrl,
        }
      },
      presentCall: (args) => presentPendingCall(`财报CT 个股/批量排雷体检: ${args.code_or_name}`, args.code_or_name),
      presentResult: (args, result) => presentCompletedCall(`财报CT 个股/批量排雷体检: ${args.code_or_name}`, result),
    }),
  )

  ctx.tools.register(
    defineTool({
      name: 'caibaoct_screen_pool',
      description:
        'Screen China A-share companies across three objective financial risk warning pools (pure risk subtraction, never stock-picking): "white_horse_trap" (high-expectation divergence watch pool), "silent_drop" (idiosyncratic analyst coverage silent-drop pool), or "redline" (statutory governance & audit hard-redline pool). Optional filtering by Shenwan L1 sector and market-cap tier.',
      parameters: {
        pool_type: {
          type: 'string',
          required: true,
          enum: ['white_horse_trap', 'silent_drop', 'redline'],
          description:
            'Risk pool type: "white_horse_trap" = 高预期背离观察池, "silent_drop" = 特质性研报静默断更池, "redline" = 治理与报表硬红线核查池.',
        },
        sector: {
          type: 'string',
          description:
            'Optional Shenwan L1 sector filter (e.g. "ALL", "医药生物", "电子", "电力设备", "基础化工", "食品饮料", "计算机", "机械设备"). Defaults to "ALL".',
        },
        market_cap: {
          type: 'string',
          enum: ['ALL', 'large', 'mid', 'small'],
          description:
            'Optional market-cap filter: "ALL" (≥2B RMB), "large" (≥30B RMB), "mid" (8B–30B RMB), "small" (2B–8B RMB).',
        },
      },
      output: {
        schema: {
          type: 'object',
          additionalProperties: false,
          properties: {
            poolType: { type: 'string', required: true },
            sector: { type: 'string', required: true },
            marketCap: { type: 'string', required: true },
            tier: { type: 'string', required: true },
            markdown: { type: 'string', required: true },
            sourceUrl: { type: 'string', required: true },
          },
        },
        render: (_args, value) => [{ type: 'text', text: value.markdown }],
      },
      timeoutMs: options.timeoutMs,
      isConcurrencySafe: () => true,
      async execute(args, exec) {
        const sector = (args.sector ?? 'ALL').trim() || 'ALL'
        const marketCap = args.market_cap ?? 'ALL'
        const markdown = await callCaibaoctMcpTool(
          options,
          'screen_stocks',
          {
            pool_type: args.pool_type,
            sector,
            market_cap: marketCap,
          },
          exec.signal,
        )
        return {
          poolType: args.pool_type,
          sector,
          marketCap,
          tier: tierLabel,
          markdown,
          sourceUrl: `${options.baseUrl}/?pool=${encodeURIComponent(args.pool_type)}`,
        }
      },
      presentCall: (args) =>
        presentPendingCall(
          `财报CT 警示池筛查: ${args.pool_type}${args.sector ? ` (${args.sector})` : ''}`,
          args,
        ),
      presentResult: (args, result) =>
        presentCompletedCall(
          `财报CT 警示池筛查: ${args.pool_type}${args.sector ? ` (${args.sector})` : ''}`,
          result,
        ),
    }),
  )

  ctx.tools.register(
    defineTool({
      name: 'caibaoct_industry_radar',
      description:
        'Query China A-share Shenwan 31-sector financial risk distribution and 9 cyclical manufacturing commodity futures dual-window processing-spread chains (comparing quarterly cumulative average QoQ aligned to current income statements vs 20-day spot margin changes with inventory turnover lag days).',
      parameters: {
        sector_or_chain: {
          type: 'string',
          description:
            'Shenwan sector or commodity chain keyword (e.g. "ALL", "基础化工", "钢铁", "有色金属", "生猪", "新能源", "造纸", "建材"). Omit or pass "ALL" for full overview.',
        },
      },
      output: {
        schema: {
          type: 'object',
          additionalProperties: false,
          properties: {
            sectorOrChain: { type: 'string', required: true },
            markdown: { type: 'string', required: true },
            sourceUrl: { type: 'string', required: true },
          },
        },
        render: (_args, value) => [{ type: 'text', text: value.markdown }],
      },
      timeoutMs: options.timeoutMs,
      isConcurrencySafe: () => true,
      async execute(args, exec) {
        const sectorOrChain = (args.sector_or_chain ?? 'ALL').trim() || 'ALL'
        const markdown = await callCaibaoctMcpTool(
          options,
          'get_sector_commodity_radar',
          { sector_or_chain: sectorOrChain },
          exec.signal,
        )
        return {
          sectorOrChain,
          markdown,
          sourceUrl: options.baseUrl,
        }
      },
      presentCall: (args) =>
        presentPendingCall(`财报CT 行业与期货双口径雷达: ${args.sector_or_chain || 'ALL'}`, args.sector_or_chain || 'ALL'),
      presentResult: (args, result) =>
        presentCompletedCall(`财报CT 行业与期货双口径雷达: ${args.sector_or_chain || 'ALL'}`, result),
    }),
  )

  ctx.tools.register(
    defineTool({
      name: 'caibaoct_market_overview',
      description:
        'Fetch the market-wide China A-share statutory financial health baseline from CaibaoCT, including total covered companies (5,500+), Safe/Watch/Danger/Unrated counts, #0001 and #0002 SHA-256 pre-earnings electronic seal dates, rolling futures/research update dates, and market-cap analyst coverage retention benchmarks.',
      parameters: {},
      output: {
        schema: {
          type: 'object',
          additionalProperties: false,
          properties: {
            totalStocks: { type: 'integer', required: true },
            staticSnapshotDate: { type: 'string', required: true },
            methodologySealDate: { type: 'string', required: true },
            rollingRadarDate: { type: 'string', required: true },
            futuresAsOfDate: { type: 'string', required: true },
            markdown: { type: 'string', required: true },
            sourceUrl: { type: 'string', required: true },
          },
        },
        render: (_args, value) => [{ type: 'text', text: value.markdown }],
      },
      timeoutMs: options.timeoutMs,
      isConcurrencySafe: () => true,
      async execute(_args, exec) {
        return fetchMarketOverview(options, exec.signal)
      },
      presentCall: () => presentPendingCall('财报CT 全市场排雷基线与电子封条总览'),
      presentResult: (_args, result) => presentCompletedCall('财报CT 全市场排雷基线与电子封条总览', result),
    }),
  )

  if (options.enableSkill) {
    ctx.inject(['skills'], (skillCtx) => {
      const description =
        'China A-share (沪深北 5,500+ 上市公司) statutory financial report forensics, peer-calibrated TTM cashflow diagnostics, deposit-loan denoising, audit hard-redline screening, and Shenwan cyclical commodity futures spread workflow via CaibaoCT (caibaoct.com).'
      const candidate = {
        name: SKILL_NAME,
        description,
        invocation: { modelInvocable: true, userInvocable: true } as const,
        provider: SKILL_NAME,
        source: 'bundled' as const,
        resourceBase: SKILL_RESOURCE_BASE,
        rank: BUNDLED_SKILL_RANK,
        locator: SKILL_BODY_URL,
      }
      const skillsService = (skillCtx as unknown as {
        skills: {
          registerProvider: (factory: () => unknown) => void
        }
      }).skills
      skillsService.registerProvider(() => ({
        name: SKILL_NAME,
        list: () => Promise.resolve([candidate]),
        async get() {
          return {
            name: candidate.name,
            description: candidate.description,
            invocation: candidate.invocation,
            provider: candidate.provider,
            source: candidate.source,
            resourceBase: SKILL_RESOURCE_BASE,
            content: await readFile(SKILL_BODY_URL, 'utf8'),
          }
        },
      }))
    })
  }

  if (options.enableSystemPrompt) {
    ctx.inject(['systemPrompt'], (promptCtx) => {
      const sp = (promptCtx as unknown as {
        systemPrompt: {
          section: (spec: {
            name: string
            order: number
            interpolate?: boolean
            text: (assembleCtx: { scope?: unknown; toolSet?: unknown }) => string
          }) => void
        }
      }).systemPrompt
      sp.section({
        name: 'tool:caibaoct',
        order: 3150,
        interpolate: false,
        text: ({ scope, toolSet }) => {
          const toolsApi = ctx.tools as unknown as {
            get?: (toolName: string, s?: unknown, ts?: unknown) => unknown
          }
          if (typeof toolsApi.get === 'function') {
            const anyVisible = CAIBAOCT_TOOL_NAMES.some(
              (toolName) => toolsApi.get!(toolName, scope, toolSet) !== undefined,
            )
            if (!anyVisible) return ''
          }
          return (
            'CaibaoCT (`caibaoct_*` tools) returns objective statutory financial statement forensics, peer-calibrated TTM cashflow metrics, audit hard redlines, and commodity futures spread statistics for China A-share companies. '
            + 'Present its four statutory classifications (`稳健` / `观察` / `高危` / `金融企业会计准则·暂不评分`) faithfully as historical and cross-sectional facts, never as buy/sell recommendations or price forecasts, and preserve the returned CaibaoCT board and official exchange filing verification links.'
          )
        },
      })
    })
  }
}
