import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PKG_ROOT = path.resolve(__dirname, '..')

test('package.json, cordis.patch.yml, locales, and screenshots satisfy DSH bundle spec', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(PKG_ROOT, 'package.json'), 'utf8'))
  assert.equal(pkg.name, 'dsh-caibaoct')
  assert.equal(pkg.type, 'module')
  assert.equal(pkg.dsh?.bundle?.patch, './cordis.patch.yml')
  assert.equal(pkg.dependencies, undefined, 'official @deepseek-ai/* must stay in peerDependencies only')

  const patchText = fs.readFileSync(path.join(PKG_ROOT, 'cordis.patch.yml'), 'utf8').trim()
  assert.equal(patchText, '- insert:\n    - id: caibaoct\n      name: dsh-caibaoct')

  for (const loc of ['en', 'zh']) {
    const locJson = JSON.parse(fs.readFileSync(path.join(PKG_ROOT, 'locale', `${loc}.json`), 'utf8'))
    assert.ok(locJson.meta?.title?.length > 0)
    assert.ok(locJson.meta?.description?.length > 0)
    assert.ok(fs.existsSync(path.join(PKG_ROOT, locJson.meta.detail)))
  }

  const shots = JSON.parse(fs.readFileSync(path.join(PKG_ROOT, 'screenshots.json'), 'utf8'))
  assert.ok(Array.isArray(shots) && shots.length >= 2)
  for (const rel of shots) {
    assert.ok(!rel.startsWith('/') && !rel.includes('..'))
    assert.ok(fs.existsSync(path.join(PKG_ROOT, rel)), `missing screenshot ${rel}`)
  }
  assert.ok(fs.existsSync(path.join(PKG_ROOT, 'icon.svg')))
  assert.ok(fs.existsSync(path.join(PKG_ROOT, 'assets', 'icon-180.png')))
})

test('mounts cleanly in Cordis with real dsh-tools, dsh-skill, dsh-system-prompt & live caibaoct.com API', async () => {
  const plugin = await import(new URL('../lib/index.js', import.meta.url).href)
  const { Context } = await import('@deepseek-ai/cordis')

  // Verify Config schema defaults & validation
  const resolvedDefaults = plugin.Config({})
  assert.equal(resolvedDefaults.apiBaseUrl, 'https://caibaoct.com')
  assert.equal(resolvedDefaults.pluginKey, '')
  assert.equal(resolvedDefaults.timeoutMs, 20000)
  assert.equal(resolvedDefaults.enableSkill, true)
  assert.equal(resolvedDefaults.enableSystemPrompt, true)

  assert.throws(() => plugin.normalizeBaseUrl('ftp://invalid.example.com'))
  assert.equal(plugin.normalizeBaseUrl('https://caibaoct.com///'), 'https://caibaoct.com')

  // Minimal Cordis host wiring providing tools, skills, and systemPrompt services
  const ctx = new Context()
  const registeredTools = new Map()
  const registeredSkills = []
  const registeredSections = []

  ctx.provide('tools', {
    register(toolDef) {
      registeredTools.set(toolDef.name, toolDef)
      return () => registeredTools.delete(toolDef.name)
    },
    get(toolName) {
      return registeredTools.get(toolName)
    },
  })
  ctx.provide('skills', {
    registerProvider(factory) {
      registeredSkills.push(factory())
      return () => {}
    },
  })
  ctx.provide('systemPrompt', {
    section(sec) {
      registeredSections.push(sec)
      return () => {}
    },
  })

  ctx.plugin(plugin, {})
  await new Promise((r) => setTimeout(r, 50))

  // 1) Check 4 tools registered
  assert.deepEqual(
    [...registeredTools.keys()].sort(),
    [
      'caibaoct_industry_radar',
      'caibaoct_market_overview',
      'caibaoct_screen_pool',
      'caibaoct_stock_ct',
    ],
  )

  // 2) Check bundled skill registered and readable
  assert.equal(registeredSkills.length, 1)
  const skillCandidates = await registeredSkills[0].list()
  assert.equal(skillCandidates.length, 1)
  assert.equal(skillCandidates[0].name, 'caibaoct-ashare')
  const skillDef = await registeredSkills[0].get(skillCandidates[0])
  assert.ok(skillDef.content.includes('caibaoct_stock_ct'))

  // 3) Check scope-aware systemPrompt section
  assert.equal(registeredSections.length, 1)
  assert.equal(registeredSections[0].name, 'tool:caibaoct')
  const promptText = registeredSections[0].text({})
  assert.ok(promptText.includes('稳健'))

  // 4) Execute all 4 tools LIVE against https://caibaoct.com
  const abortCtrl = new AbortController()
  const execCtx = {
    callId: 'call_test_1',
    rootCallId: 'call_test_1',
    name: 'test',
    arguments: {},
    token: Symbol('tok'),
    signal: abortCtrl.signal,
    deferContext() {},
  }

  // 4a) caibaoct_market_overview
  const overviewTool = registeredTools.get('caibaoct_market_overview')
  const ovRes = await overviewTool.execute({}, execCtx)
  assert.ok(ovRes.totalStocks >= 5000, `expected >=5000 stocks, got ${ovRes.totalStocks}`)
  assert.ok(ovRes.markdown.includes('#0002'))
  const ovRendered = overviewTool.output.render({}, ovRes)
  assert.equal(ovRendered[0].type, 'text')

  // 4b) caibaoct_stock_ct
  const stockTool = registeredTools.get('caibaoct_stock_ct')
  const pendingView = stockTool.presentCall({ code_or_name: '600519' })
  assert.equal(pendingView?.card, 'generic')
  const stRes = await stockTool.execute({ code_or_name: '600519' }, execCtx)
  assert.ok(stRes.markdown.includes('贵州茅台'))
  assert.equal(stRes.sourceUrl, 'https://caibaoct.com')

  // 4c) caibaoct_screen_pool
  const poolTool = registeredTools.get('caibaoct_screen_pool')
  const plRes = await poolTool.execute({ pool_type: 'redline', sector: 'ALL', market_cap: 'ALL' }, execCtx)
  assert.equal(plRes.poolType, 'redline')
  assert.ok(plRes.markdown.length > 40)

  // 4d) caibaoct_industry_radar
  const radarTool = registeredTools.get('caibaoct_industry_radar')
  const rdRes = await radarTool.execute({ sector_or_chain: '基础化工' }, execCtx)
  assert.equal(rdRes.sectorOrChain, '基础化工')
  assert.ok(rdRes.markdown.includes('期货') || rdRes.markdown.includes('价差'))
})
