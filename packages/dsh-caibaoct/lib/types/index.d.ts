import type { Context } from '@deepseek-ai/cordis'
import type z from '@deepseek-ai/schemastery'

export declare const name: 'caibaoct'
export declare const inject: string[]
export declare const DEFAULT_API_BASE_URL: 'https://caibaoct.com'
export declare const DEFAULT_TIMEOUT_MS: 20000

export interface Config {
  apiBaseUrl?: string
  pluginKey?: string
  timeoutMs?: number
  enableSkill?: boolean
  enableSystemPrompt?: boolean
}

export declare const Config: z<Config>

export interface ResolvedRuntimeOptions {
  baseUrl: string
  pluginKey: string
  timeoutMs: number
  enableSkill: boolean
  enableSystemPrompt: boolean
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

export declare function normalizeBaseUrl(raw: string | undefined): string
export declare function resolveRuntimeOptions(config?: Config): ResolvedRuntimeOptions
export declare function callCaibaoctMcpTool(
  options: ResolvedRuntimeOptions,
  mcpToolName: string,
  mcpArgs: Record<string, unknown>,
  callerSignal?: AbortSignal,
): Promise<string>
export declare function fetchMarketOverview(
  options: ResolvedRuntimeOptions,
  callerSignal?: AbortSignal,
): Promise<MarketOverviewSummary>
export declare function apply(ctx: Context, config?: Config): void
