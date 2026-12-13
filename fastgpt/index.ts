import {
  createToolHandler,
  defineToolSet,
  type InputSchemaMetaType,
  type OutputSchemaMetaType,
  type SecretSchemaMetaType
} from '@fastgpt-plugin/sdk-factory';
import z from 'zod';

const BASE_URL = 'https://caibaoct.com';

const secretSchema = z.object({
  pluginKey: z
    .string()
    .trim()
    .max(512)
    .default('')
    .meta({
      title: 'Optional X-Plugin-Key (留空即免Key免费使用)',
      description: 'Leave empty for zero-auth free mode (5 stocks/call), or paste ctk1.... for 10 stocks/call.',
      isSecret: true
    } satisfies SecretSchemaMetaType)
});

async function callMcpTool(
  toolName: string,
  args: Record<string, unknown>,
  accessCredential?: string
): Promise<string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'User-Agent': 'CaibaoCT-FastGPT-Plugin/9.0 (+https://caibaoct.com)'
  };
  if (accessCredential && accessCredential.trim()) {
    headers['X-Plugin-Key'] = accessCredential.trim();
  }
  const res = await fetch(`${BASE_URL}/mcp`, {
    method: 'POST',
    headers,
    signal: AbortSignal.timeout(20_000),
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: toolName, arguments: args }
    })
  });
  if (!res.ok) {
    throw new Error(`CaibaoCT MCP HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    error?: { code?: number; message?: string };
    result?: { isError?: boolean; content?: Array<{ text?: string }> };
  };
  if (data.error) {
    throw new Error(data.error.message || `CaibaoCT MCP JSON-RPC error (${data.error.code ?? 'unknown'})`);
  }
  const blocks = data.result?.content ?? [];
  const text = blocks.map((b) => b.text ?? '').filter(Boolean).join('\n\n');
  if (data.result?.isError) {
    throw new Error(text || `CaibaoCT MCP tool '${toolName}' execution failed`);
  }
  if (!text) {
    throw new Error(`CaibaoCT MCP tool '${toolName}' returned empty content`);
  }
  return text;
}

const getStockCtHandler = createToolHandler({
  secretSchema,
  inputSchema: z.object({
    codes: z
      .string()
      .trim()
      .min(1)
      .max(500)
      .meta({
        title: 'A股股票代码或简称（多股逗号分隔）',
        description: 'Comma-separated 6-digit China A-share stock codes or Chinese names (e.g. 600519,002594,601899).',
        isToolParam: true
      } satisfies InputSchemaMetaType)
  }),
  outputSchema: z.object({
    report: z.string().meta({ title: '财报CT排雷体检报告' } satisfies OutputSchemaMetaType)
  }),
  handler: async (input, ctx) => {
    const report = await callMcpTool('get_stock_ct', { code_or_name: input.codes }, ctx.secrets?.pluginKey);
    return { report };
  }
});

const screenRiskPoolHandler = createToolHandler({
  secretSchema,
  inputSchema: z.object({
    poolType: z
      .enum(['redline', 'white_horse_trap', 'silent_drop'])
      .default('redline')
      .meta({
        title: '风险警示池类型',
        description: 'redline (statutory hard redlines), white_horse_trap (consensus divergence), or silent_drop (analyst coverage drop).',
        isToolParam: true
      } satisfies InputSchemaMetaType),
    sector: z
      .string()
      .trim()
      .max(64)
      .default('ALL')
      .meta({
        title: '申万一级行业（默认 ALL）',
        description: 'Shenwan L1 sector name in Chinese (e.g. 医药生物, 基础化工) or ALL.',
        isToolParam: true
      } satisfies InputSchemaMetaType)
  }),
  outputSchema: z.object({
    report: z.string().meta({ title: '警示池筛查结果' } satisfies OutputSchemaMetaType)
  }),
  handler: async (input, ctx) => {
    const report = await callMcpTool(
      'screen_stocks',
      { pool_type: input.poolType, sector: input.sector || 'ALL' },
      ctx.secrets?.pluginKey
    );
    return { report };
  }
});

const commodityRadarHandler = createToolHandler({
  secretSchema,
  inputSchema: z.object({
    sectorOrChain: z
      .string()
      .trim()
      .max(64)
      .default('ALL')
      .meta({
        title: '申万行业或商品期货链（默认 ALL）',
        description: 'ALL or specific sector/chain (e.g. 基础化工, 有色金属, 钢铁, 生猪).',
        isToolParam: true
      } satisfies InputSchemaMetaType)
  }),
  outputSchema: z.object({
    report: z.string().meta({ title: '行业风险与期货双口径价差雷达' } satisfies OutputSchemaMetaType)
  }),
  handler: async (input, ctx) => {
    const report = await callMcpTool(
      'get_sector_commodity_radar',
      { sector_or_chain: input.sectorOrChain || 'ALL' },
      ctx.secrets?.pluginKey
    );
    return { report };
  }
});

export default defineToolSet({
  manifest: {
    pluginId: 'caibaoctAshare',
    version: '9.0.0',
    name: {
      en: 'CaibaoCT A-Share Financial Forensics',
      'zh-CN': '财报CT · A股财报排雷与期货雷达'
    },
    description: {
      en: 'Free zero-auth China A-share (5,500+ stocks) statutory financial forensics, TTM cashflow calibration, audit hard-redline scanner & commodity spread radar.',
      'zh-CN': '免费免Key的沪深北5500+家A股公开法定财报排雷体检、跨年TTM同业现金流校准、存贷双高去噪、审计硬红线与商品期货双口径价差雷达（客观排雷不荐股）。'
    },
    versionDescription: {
      en: 'V9.0.0 release with stateless Streamable HTTP MCP gateway',
      'zh-CN': 'V9.0.0 正式版：支持个股/组合批量CT排雷、三大警示池筛查与九大商品期货双口径雷达'
    },
    author: 'CaibaoCT (caibaoct.com)',
    repoUrl: 'https://github.com/walkinginw/caibaoct',
    tutorialUrl: 'https://github.com/walkinginw/caibaoct#readme',
    tags: ['finance', 'search'],
    permission: []
  },
  secretSchema,
  children: [
    {
      id: 'getStockCt',
      name: {
        en: 'Stock & Portfolio Financial CT',
        'zh-CN': '个股与持仓财报CT排雷体检'
      },
      description: {
        en: 'Query China A-share statutory financial risk signals, TTM cashflow percentiles, audit redlines, and Cninfo verification guides.',
        'zh-CN': '查询单只或多只A股公开法定财报排雷体检结论、TTM现金流同业校准、存贷双高去噪与财报附注自查指引。'
      },
      handler: getStockCtHandler
    },
    {
      id: 'screenRiskPool',
      name: {
        en: 'Screen Financial Risk Warning Pools',
        'zh-CN': '筛查三大财务隐患警示池'
      },
      description: {
        en: 'Screen A-share statutory redline, high-consensus divergence, or analyst silent-drop warning pools.',
        'zh-CN': '筛查A股治理与报表硬红线池、高预期背离池与特质性研报静默断更池。'
      },
      handler: screenRiskPoolHandler
    },
    {
      id: 'getSectorCommodityRadar',
      name: {
        en: 'Sector & Commodity Futures Spread Radar',
        'zh-CN': '申万行业与商品期货双口径雷达'
      },
      description: {
        en: 'Query Shenwan 31 industry risk distribution and dual-horizon commodity futures processing margin spreads.',
        'zh-CN': '查询申万31行业风险分布与九大周期产业链期货当季均价 vs 近20日即期边际价差。'
      },
      handler: commodityRadarHandler
    }
  ]
});
