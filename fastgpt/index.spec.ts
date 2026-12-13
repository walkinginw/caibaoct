import { describe, expect, it } from 'vitest';
import toolSet from './index.ts';

describe('caibaoctAshare FastGPT tool set', () => {
  it('exposes tool-set-level secretSchema with optional pluginKey', () => {
    expect(toolSet.getUserToolManifest().pluginId).toBe('caibaoctAshare');
    const schema = toolSet.getSecretSchema();
    expect(schema).toBeDefined();
    const parsed = schema.safeParse({});
    expect(parsed.success).toBe(true);
    expect(parsed.data).toEqual({ pluginKey: '' });
  });

  it('reaches caibaoct.com OpenAPI 3.0 endpoint', async () => {
    const res = await fetch('https://caibaoct.com/openapi.json', {
      signal: AbortSignal.timeout(15_000)
    });
    expect(res.ok).toBe(true);
    const doc = (await res.json()) as { openapi?: string };
    expect(doc.openapi).toBe('3.0.3');
  });
});
