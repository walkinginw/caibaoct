import { describe, expect, it } from 'vitest';

describe('caibaoct-ashare live endpoint smoke check', () => {
  it('reaches caibaoct.com OpenAPI 3.0 endpoint', async () => {
    const res = await fetch('https://caibaoct.com/openapi.json');
    expect(res.ok).toBe(true);
    const doc = (await res.json()) as { openapi?: string };
    expect(doc.openapi).toBe('3.0.3');
  });
});
