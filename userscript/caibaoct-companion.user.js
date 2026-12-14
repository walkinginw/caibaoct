// ==UserScript==
// @name         财报CT · A股看盘排雷侧边栏（雪球/东财/同花顺/巨潮/新浪期货）
// @name:zh-CN   财报CT · A股看盘排雷侧边栏（雪球/东财/同花顺/巨潮/新浪期货）
// @name:en      CaibaoCT · China A-Share Financial Forensics & Commodity Spread Sidebar
// @namespace    https://caibaoct.com/
// @version      1.1.0
// @description  在雪球、东方财富、同花顺、巨潮资讯网与新浪财经/期货页面右上角自动悬浮财报CT客观风险指示灯（绿/黄/红）与核心财务异常预警，点击滑出五维排雷侧边栏（跨年TTM现金流分位、存贷双高去噪、非标审计硬红线、事前SHA-256电子封条与九大商品期货双口径价差）。免登录纯客观排雷减法，绝不荐股。
// @description:en Objective statutory financial report forensics & commodity futures spread sidebar for China A-share stocks on Xueqiu, Eastmoney, 10jqka, Cninfo & Sina Finance. Zero login, no investment advice.
// @author       CaibaoCT (https://caibaoct.com)
// @homepageURL  https://caibaoct.com/?utm_source=userscript
// @supportURL   https://github.com/walkinginw/caibaoct/issues
// @downloadURL  https://raw.githubusercontent.com/walkinginw/caibaoct/main/userscript/caibaoct-companion.user.js
// @updateURL    https://raw.githubusercontent.com/walkinginw/caibaoct/main/userscript/caibaoct-companion.user.js
// @license      MIT
// @icon         https://caibaoct.com/favicon.ico
// @match        https://xueqiu.com/*
// @match        https://*.xueqiu.com/*
// @match        https://*.eastmoney.com/*
// @match        https://*.10jqka.com.cn/*
// @match        https://www.cninfo.com.cn/*
// @match        https://*.cninfo.com.cn/*
// @match        https://finance.sina.com.cn/*
// @match        https://vip.stock.finance.sina.com.cn/*
// @connect      caibaoct.com
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        GM.xmlHttpRequest
// @grant        GM.getValue
// @grant        GM.setValue
// @run-at       document-idle
// @noframes
// ==/UserScript==

(function initCaibaoCtUserscriptBundle() {
  "use strict";

  // ---------------------------------------------------------------------------
  // 0. Userscript 零污染词法隔离适配层（GM_xmlhttpRequest + GM_getValue/setValue）
  //    仅在本闭包内提供 fetch 与 chrome 兼容层，绝不改动看盘网页原生 window.fetch
  // ---------------------------------------------------------------------------
  const gmXhr =
    typeof GM_xmlhttpRequest === "function"
      ? GM_xmlhttpRequest
      : typeof GM !== "undefined" && GM && typeof GM.xmlHttpRequest === "function"
      ? GM.xmlHttpRequest.bind(GM)
      : null;

  async function gmReadStorage(key) {
    try {
      if (typeof GM_getValue === "function") {
        return GM_getValue(key, undefined);
      }
      if (typeof GM !== "undefined" && GM && typeof GM.getValue === "function") {
        return await GM.getValue(key, undefined);
      }
      const raw = window.localStorage.getItem("__ct_us_" + key);
      return raw ? JSON.parse(raw) : undefined;
    } catch (_e) {
      return undefined;
    }
  }

  async function gmWriteStorage(key, val) {
    try {
      if (typeof GM_setValue === "function") {
        GM_setValue(key, val);
        return;
      }
      if (typeof GM !== "undefined" && GM && typeof GM.setValue === "function") {
        await GM.setValue(key, val);
        return;
      }
      window.localStorage.setItem("__ct_us_" + key, JSON.stringify(val));
    } catch (_e) {
      // ignore storage quota errors
    }
  }

  const fetch = function ctUserscriptFetch(url, options) {
    const opts = options || {};
    const targetUrl = String(url || "");
    if (!gmXhr) {
      return window.fetch(targetUrl, opts);
    }
    return new Promise(function (resolve, reject) {
      let settled = false;
      const reqHandle = gmXhr({
        method: opts.method || "GET",
        url: targetUrl,
        headers: opts.headers || {},
        data: opts.body || undefined,
        timeout: 10000,
        onload: function (res) {
          if (settled) return;
          settled = true;
          const status = Number(res.status || 200);
          const bodyText = typeof res.responseText === "string" ? res.responseText : "";
          resolve({
            ok: status >= 200 && status < 300,
            status: status,
            text: function () {
              return Promise.resolve(bodyText);
            },
            json: function () {
              try {
                return Promise.resolve(JSON.parse(bodyText));
              } catch (err) {
                return Promise.reject(err);
              }
            },
          });
        },
        onerror: function (err) {
          if (settled) return;
          settled = true;
          reject(new Error((err && err.statusText) || "GM_xmlhttpRequest network error"));
        },
        ontimeout: function () {
          if (settled) return;
          settled = true;
          reject(new Error("GM_xmlhttpRequest timeout"));
        },
      });
      if (opts.signal && typeof opts.signal.addEventListener === "function") {
        opts.signal.addEventListener("abort", function () {
          if (!settled) {
            settled = true;
            if (reqHandle && typeof reqHandle.abort === "function") {
              try { reqHandle.abort(); } catch (_e) {}
            }
            reject(new Error("Aborted"));
          }
        });
      }
    });
  };

  const storageListeners = [];
  const runtimeListeners = [];

  const chrome = {
    storage: {
      local: {
        get: async function (key) {
          const k = typeof key === "string" ? key : Object.keys(key || {})[0];
          const val = await gmReadStorage(k);
          const out = {};
          if (val !== undefined) out[k] = val;
          return out;
        },
        set: async function (obj) {
          const keys = Object.keys(obj || {});
          const changes = {};
          for (let i = 0; i < keys.length; i++) {
            const k = keys[i];
            const oldVal = await gmReadStorage(k);
            const newVal = obj[k];
            await gmWriteStorage(k, newVal);
            changes[k] = { oldValue: oldVal, newValue: newVal };
          }
          for (let j = 0; j < storageListeners.length; j++) {
            try {
              storageListeners[j](changes, "local");
            } catch (_e) {}
          }
        },
      },
      onChanged: {
        addListener: function (fn) {
          if (typeof fn === "function") storageListeners.push(fn);
        },
      },
    },
    runtime: {
      lastError: null,
      onMessage: {
        addListener: function (fn) {
          if (typeof fn === "function") runtimeListeners.push(fn);
        },
      },
      sendMessage: function (payload, callback) {
        const bgApi = globalThis.CaibaoCtBackground;
        const p =
          bgApi && typeof bgApi.handleRuntimeMessage === "function"
            ? bgApi.handleRuntimeMessage(payload, { tab: { id: 1 } })
            : Promise.resolve({ ok: false, message: "Userscript 后台模块尚未就绪" });
        p.then(function (res) {
          if (typeof callback === "function") callback(res);
        }).catch(function (err) {
          if (typeof callback === "function") {
            callback({ ok: false, message: (err && err.message) || "查询异常" });
          }
        });
      },
    },
    action: {
      setBadgeText: function () { return Promise.resolve(); },
      setBadgeBackgroundColor: function () { return Promise.resolve(); },
      setBadgeTextColor: function () { return Promise.resolve(); },
    },
  };

  const module = undefined;
  const exports = undefined;
  const importScripts = undefined;

  // ---------------------------------------------------------------------------
  // 1. URL 证券/期货代码精准识别与产业链映射引擎 (url_detector.js)
  // ---------------------------------------------------------------------------
/**
 * 财报CT · A股看盘排雷侧边栏 — URL 证券/期货代码精准识别与产业链映射引擎
 * ============================================================================
 * 覆盖场景：
 *   1. 雪球个股页 (xueqiu.com/S/SH600519, SZ000858, BJ920001 及子路由) & 国内期货合约页
 *   2. 东方财富个股页 (quote.eastmoney.com, guba.eastmoney.com, emweb F10, data.eastmoney.com) & 期货页 (/qihuo/*, /unify/r/113.*)
 *   3. 新浪期货品种页 (finance.sina.com.cn/futures/quotes/RB0.shtml, LC2505.shtml 等) & 新浪A股个股页
 *   4. 同花顺个股与F10页 (stockpage.10jqka.com.cn/600519/, basic.10jqka.com.cn/600519/, 期货 q.10jqka.com.cn/qh/*)
 *   5. 巨潮资讯网法定公告页 (www.cninfo.com.cn/new/disclosure/stock?stockCode=600519 及全文代码检索页)
 *
 * 防误判护栏：
 *   - 严格区分交易所号段：SH 仅限 60/68 开头（自动排除 SH000001 上证指数、SH510300 ETF、SH113xxx 转债）；
 *     SZ 仅限 00/30 开头（自动排除 SZ399006 创业板指、SZ159xxx ETF、SZ128xxx 转债）；BJ 仅限 92/43/83/87 开头。
 *   - 雪球 /S/ 期货要求必带合约数字后缀（如 RB2505），彻底杜绝与美股代码（JD / MA / V / C / NI）撞车。
 *   - 新浪期货要求国内连续/月份数字后缀（如 SI0 / RB2505），自动排除外盘（COMEX SI.shtml）与股指/国债期货（IF/IC/IM/T/TL）。
 */
(function initCaibaoCtDetector(root) {
  "use strict";

  /**
   * 国内商品期货品种 -> 财报CT 九大周期制造双口径价差链 (`chain_id`) 精准映射表
   * 与 `caibaoct.com/api/v1/industry/radar` 的 9 条 `commodity_chains` 100% 对齐
   */
  const FUTURES_VARIETY_MAP = {
    // 1. 黑色冶金链 (steel) & 火电燃煤链 (utility_coal) & 中游成本 (mfg_cost)
    RB: { code: "RB", name: "螺纹钢", exchange: "上期所", role: "钢铁成材端", chains: ["steel", "mfg_cost"], sectors: ["钢铁", "建筑装饰"] },
    HC: { code: "HC", name: "热轧卷板", exchange: "上期所", role: "板材成材端", chains: ["steel", "mfg_cost"], sectors: ["钢铁", "汽车", "家用电器"] },
    SS: { code: "SS", name: "不锈钢", exchange: "上期所", role: "特钢成材端", chains: ["steel", "nonferrous"], sectors: ["钢铁", "有色金属"] },
    WR: { code: "WR", name: "线材", exchange: "上期所", role: "钢铁成材端", chains: ["steel"], sectors: ["钢铁"] },
    I: { code: "I", name: "铁矿石", exchange: "大商所", role: "上游炉料成本端", chains: ["steel"], sectors: ["钢铁"] },
    J: { code: "J", name: "焦炭", exchange: "大商所", role: "上游冶金炉料端", chains: ["steel", "utility_coal", "chem"], sectors: ["钢铁", "煤炭", "公用事业"] },
    JM: { code: "JM", name: "焦煤", exchange: "大商所", role: "上游炼焦/燃煤端", chains: ["utility_coal", "steel", "chem", "glass_bldg"], sectors: ["公用事业", "煤炭", "钢铁"] },
    ZC: { code: "ZC", name: "动力煤", exchange: "郑商所", role: "火电燃料成本端", chains: ["utility_coal"], sectors: ["公用事业", "煤炭"] },
    SF: { code: "SF", name: "硅铁", exchange: "郑商所", role: "铁合金炉料端", chains: ["steel"], sectors: ["钢铁", "基础化工"] },
    SM: { code: "SM", name: "锰硅", exchange: "郑商所", role: "铁合金炉料端", chains: ["steel"], sectors: ["钢铁"] },

    // 2. 新能源链 (new_energy)
    LC: { code: "LC", name: "碳酸锂", exchange: "广期所", role: "锂电核心材料端", chains: ["new_energy"], sectors: ["电力设备", "有色金属"] },
    SI: { code: "SI", name: "工业硅", exchange: "广期所", role: "光伏/有机硅材料端", chains: ["new_energy", "chem"], sectors: ["电力设备", "有色金属", "基础化工"] },
    PS: { code: "PS", name: "多晶硅", exchange: "广期所", role: "光伏硅料核心端", chains: ["new_energy"], sectors: ["电力设备"] },
    NI: { code: "NI", name: "沪镍", exchange: "上期所", role: "三元锂电/有色端", chains: ["new_energy", "nonferrous"], sectors: ["有色金属", "电力设备"] },

    // 3. 有色与贵金属链 (nonferrous) & 中游制造成本 (mfg_cost)
    CU: { code: "CU", name: "沪铜", exchange: "上期所", role: "工业金属核心端", chains: ["nonferrous", "mfg_cost"], sectors: ["有色金属", "家用电器", "电力设备"] },
    BC: { code: "BC", name: "国际铜", exchange: "上期能源", role: "工业金属核心端", chains: ["nonferrous", "mfg_cost"], sectors: ["有色金属", "机械设备"] },
    AL: { code: "AL", name: "沪铝", exchange: "上期所", role: "轻金属冶炼/成本端", chains: ["nonferrous", "mfg_cost"], sectors: ["有色金属", "汽车", "机械设备"] },
    AO: { code: "AO", name: "氧化铝", exchange: "上期所", role: "电解铝原料端", chains: ["nonferrous"], sectors: ["有色金属"] },
    ZN: { code: "ZN", name: "沪锌", exchange: "上期所", role: "工业金属端", chains: ["nonferrous"], sectors: ["有色金属"] },
    PB: { code: "PB", name: "沪铅", exchange: "上期所", role: "工业金属端", chains: ["nonferrous"], sectors: ["有色金属"] },
    SN: { code: "SN", name: "沪锡", exchange: "上期所", role: "半导体焊料/有色端", chains: ["nonferrous"], sectors: ["有色金属", "电子"] },
    AU: { code: "AU", name: "沪金", exchange: "上期所", role: "贵金属矿冶端", chains: ["nonferrous"], sectors: ["有色金属"] },
    AG: { code: "AG", name: "沪银", exchange: "上期所", role: "贵金属/光伏银浆端", chains: ["nonferrous", "new_energy"], sectors: ["有色金属", "电力设备"] },

    // 4. 基础化工与石化链 (chem)
    SC: { code: "SC", name: "原油", exchange: "上期能源", role: "上游油气成本锚", chains: ["chem"], sectors: ["石油石化", "基础化工"] },
    FU: { code: "FU", name: "燃料油", exchange: "上期所", role: "炼化/工业燃料端", chains: ["chem", "glass_bldg"], sectors: ["石油石化", "基础化工", "建筑材料"] },
    LU: { code: "LU", name: "低硫燃料油", exchange: "上期能源", role: "炼化航运燃料端", chains: ["chem"], sectors: ["石油石化", "交通运输"] },
    BU: { code: "BU", name: "石油沥青", exchange: "上期所", role: "炼化基建制品端", chains: ["chem"], sectors: ["石油石化", "建筑材料"] },
    PG: { code: "PG", name: "液化石油气", exchange: "大商所", role: "炼化C3/C4原料端", chains: ["chem"], sectors: ["石油石化", "基础化工"] },
    TA: { code: "TA", name: "PTA", exchange: "郑商所", role: "聚酯化纤核心端", chains: ["chem"], sectors: ["基础化工", "石油石化", "纺织服饰"] },
    PX: { code: "PX", name: "对二甲苯", exchange: "郑商所", role: "聚酯芳烃原料端", chains: ["chem"], sectors: ["石油石化", "基础化工"] },
    PF: { code: "PF", name: "短纤", exchange: "郑商所", role: "聚酯纺服制品端", chains: ["chem"], sectors: ["基础化工", "纺织服饰"] },
    PR: { code: "PR", name: "瓶片", exchange: "郑商所", role: "聚酯包装材料端", chains: ["chem"], sectors: ["基础化工", "轻工制造"] },
    EG: { code: "EG", name: "乙二醇", exchange: "大商所", role: "聚酯化工原料端", chains: ["chem"], sectors: ["基础化工", "石油石化"] },
    MA: { code: "MA", name: "甲醇", exchange: "郑商所", role: "煤化工/烯烃原料端", chains: ["chem"], sectors: ["基础化工", "煤炭"] },
    PP: { code: "PP", name: "聚丙烯", exchange: "大商所", role: "烯烃通用塑料端", chains: ["chem", "mfg_cost"], sectors: ["基础化工", "家用电器", "汽车"] },
    L: { code: "L", name: "聚乙烯(LLDPE)", exchange: "大商所", role: "烯烃农膜包装端", chains: ["chem", "mfg_cost"], sectors: ["基础化工", "轻工制造"] },
    V: { code: "V", name: "PVC", exchange: "大商所", role: "氯碱型材管材端", chains: ["chem", "mfg_cost", "glass_bldg"], sectors: ["基础化工", "建筑材料"] },
    EB: { code: "EB", name: "苯乙烯", exchange: "大商所", role: "家电汽车树脂端", chains: ["chem", "mfg_cost"], sectors: ["基础化工", "家用电器"] },
    UR: { code: "UR", name: "尿素", exchange: "郑商所", role: "煤化工农资化肥端", chains: ["chem"], sectors: ["基础化工", "农林牧渔"] },
    SH: { code: "SH", name: "烧碱", exchange: "郑商所", role: "氯碱/氧化铝耗材端", chains: ["chem", "nonferrous"], sectors: ["基础化工", "有色金属"] },
    RU: { code: "RU", name: "天然橡胶", exchange: "上期所", role: "轮胎橡胶成本端", chains: ["mfg_cost", "chem"], sectors: ["汽车", "基础化工"] },
    NR: { code: "NR", name: "20号胶", exchange: "上期能源", role: "轮胎橡胶成本端", chains: ["mfg_cost", "chem"], sectors: ["汽车", "基础化工"] },
    BR: { code: "BR", name: "合成橡胶", exchange: "上期所", role: "合成橡胶制品端", chains: ["chem", "mfg_cost"], sectors: ["基础化工", "汽车"] },

    // 5. 建材家居链 (glass_bldg)
    FG: { code: "FG", name: "浮法玻璃", exchange: "郑商所", role: "竣工建材成品端", chains: ["glass_bldg"], sectors: ["建筑材料"] },
    SA: { code: "SA", name: "纯碱", exchange: "郑商所", role: "玻璃原料成本端", chains: ["glass_bldg", "chem"], sectors: ["建筑材料", "基础化工"] },

    // 6. 造纸轻工链 (pulp_light)
    SP: { code: "SP", name: "纸浆", exchange: "上期所", role: "造纸木浆成本端", chains: ["pulp_light"], sectors: ["轻工制造"] },
    LG: { code: "LG", name: "原木", exchange: "大商所", role: "轻工家居木材端", chains: ["pulp_light"], sectors: ["轻工制造"] },

    // 7. 农牧养殖链 (hog)
    LH: { code: "LH", name: "生猪", exchange: "大商所", role: "生猪养殖出栏端", chains: ["hog"], sectors: ["农林牧渔", "食品饮料"] },
    C: { code: "C", name: "玉米", exchange: "大商所", role: "能量饲料成本端", chains: ["hog"], sectors: ["农林牧渔"] },
    CS: { code: "CS", name: "玉米淀粉", exchange: "大商所", role: "农产品深加工端", chains: ["hog"], sectors: ["农林牧渔", "食品饮料"] },
    M: { code: "M", name: "豆粕", exchange: "大商所", role: "蛋白饲料成本端", chains: ["hog"], sectors: ["农林牧渔"] },
    RM: { code: "RM", name: "菜籽粕", exchange: "郑商所", role: "水产禽畜饲料端", chains: ["hog"], sectors: ["农林牧渔"] },
    A: { code: "A", name: "豆一", exchange: "大商所", role: "国产大豆粮食端", chains: ["hog"], sectors: ["农林牧渔", "食品饮料"] },
    B: { code: "B", name: "豆二", exchange: "大商所", role: "油脂压榨原料端", chains: ["hog"], sectors: ["农林牧渔"] },
    Y: { code: "Y", name: "豆油", exchange: "大商所", role: "植物油脂消费端", chains: ["hog"], sectors: ["农林牧渔", "食品饮料"] },
    OI: { code: "OI", name: "菜籽油", exchange: "郑商所", role: "植物油脂消费端", chains: ["hog"], sectors: ["农林牧渔", "食品饮料"] },
    P: { code: "P", name: "棕榈油", exchange: "大商所", role: "食用餐饮油脂端", chains: ["hog"], sectors: ["食品饮料", "农林牧渔"] },
    JD: { code: "JD", name: "鸡蛋", exchange: "大商所", role: "禽蛋养殖消费端", chains: ["hog"], sectors: ["农林牧渔"] },
    CF: { code: "CF", name: "棉花", exchange: "郑商所", role: "棉纺种植原料端", chains: ["hog"], sectors: ["纺织服饰", "农林牧渔"] },
    CY: { code: "CY", name: "棉纱", exchange: "郑商所", role: "纺织纱线原料端", chains: ["hog"], sectors: ["纺织服饰"] },
    SR: { code: "SR", name: "白糖", exchange: "郑商所", role: "制糖食品饮料端", chains: ["hog"], sectors: ["食品饮料", "农林牧渔"] },
    AP: { code: "AP", name: "苹果", exchange: "郑商所", role: "果蔬农产品端", chains: ["hog"], sectors: ["农林牧渔"] },
    CJ: { code: "CJ", name: "红枣", exchange: "郑商所", role: "果品加工消费端", chains: ["hog"], sectors: ["农林牧渔", "食品饮料"] },
    PK: { code: "PK", name: "花生", exchange: "郑商所", role: "油脂油料农产品端", chains: ["hog"], sectors: ["农林牧渔", "食品饮料"] },
  };

  // 中金所金融期货品种黑名单（防止 IM2503 中证1000股指期货被误拆为 I 铁矿石）
  const CFFEX_FINANCIAL_FUTURES = new Set(["IF", "IH", "IC", "IM", "TF", "TS", "TL", "T"]);

  /**
   * 校验 6 位 A 股代码及可选交易所前缀，彻底剔除指数 (SH000001/SZ399006)、ETF (510/159)、可转债 (11/12) 与 B 股
   */
  function validateAShareSymbol(rawCode6, exchangeHint) {
    const code = String(rawCode6 || "").trim();
    if (!/^\d{6}$/.test(code)) return null;

    const p2 = code.slice(0, 2);
    const hint = exchangeHint ? String(exchangeHint).trim().toUpperCase() : null;

    if (hint === "SH") {
      if (p2 === "60" || p2 === "68") {
        return { symbol: code, exchange: "SH", tsCode: code + ".SH" };
      }
      return null;
    }
    if (hint === "SZ") {
      if (p2 === "00" || p2 === "30") {
        return { symbol: code, exchange: "SZ", tsCode: code + ".SZ" };
      }
      return null;
    }
    if (hint === "BJ") {
      if (p2 === "92" || p2 === "43" || p2 === "83" || p2 === "87") {
        return { symbol: code, exchange: "BJ", tsCode: code + ".BJ" };
      }
      return null;
    }
    if (hint === "SZ_OR_BJ") {
      if (p2 === "00" || p2 === "30") {
        return { symbol: code, exchange: "SZ", tsCode: code + ".SZ" };
      }
      if (p2 === "92" || p2 === "43" || p2 === "83" || p2 === "87") {
        return { symbol: code, exchange: "BJ", tsCode: code + ".BJ" };
      }
      return null;
    }

    // 无明确交易所前缀时，按 A 股法定唯一号段推断
    if (p2 === "60" || p2 === "68") {
      return { symbol: code, exchange: "SH", tsCode: code + ".SH" };
    }
    if (p2 === "00" || p2 === "30") {
      return { symbol: code, exchange: "SZ", tsCode: code + ".SZ" };
    }
    if (p2 === "92" || p2 === "43" || p2 === "83" || p2 === "87") {
      return { symbol: code, exchange: "BJ", tsCode: code + ".BJ" };
    }
    return null;
  }

  /**
   * 解析期货合约字符串为标准品种映射
   * @param {string} rawContract  如 "RB0", "RB2505", "lcm", "TA505", "im" (东财qihuo铁矿石主力)
   * @param {{ requireDigits?: boolean, allowEastmoneyMainSuffix?: boolean }} opts
   */
  function resolveFuturesContract(rawContract, opts) {
    const options = opts || {};
    const cleaned = String(rawContract || "")
      .trim()
      .replace(/^(?:SHFE|DCE|CZCE|GFEX|INE)[._-]?/i, "");
    if (!cleaned) return null;

    // 1. 标准「字母品种 + 数字合约/连续0」(如 RB0, LC2505, TA505, I2509)
    const stdMatch = cleaned.match(/^([A-Za-z]{1,2})(\d{1,4})$/);
    if (stdMatch) {
      const variety = stdMatch[1].toUpperCase();
      const contractSuffix = stdMatch[2];
      if (CFFEX_FINANCIAL_FUTURES.has(variety)) return null;
      const spec = FUTURES_VARIETY_MAP[variety];
      if (!spec) return null;
      return {
        variety: spec.code,
        contract: variety + contractSuffix,
        varietyName: spec.name,
        exchangeName: spec.exchange,
        role: spec.role,
        primaryChainId: spec.chains[0],
        chainIds: spec.chains.slice(),
        sectors: spec.sectors.slice(),
      };
    }

    if (options.requireDigits) {
      return null;
    }

    // 2. 东方财富期货主力连续后缀 (如 rbm -> RB, lcm -> LC, im -> I, mm -> M, TA -> TA)
    if (options.allowEastmoneyMainSuffix) {
      const up = cleaned.toUpperCase();
      // 先看是否直接为 1-2 位纯商品品种代码（排除中金所品种）
      if (!CFFEX_FINANCIAL_FUTURES.has(up) && FUTURES_VARIETY_MAP[up]) {
        const directSpec = FUTURES_VARIETY_MAP[up];
        return {
          variety: directSpec.code,
          contract: directSpec.code + "主力",
          varietyName: directSpec.name,
          exchangeName: directSpec.exchange,
          role: directSpec.role,
          primaryChainId: directSpec.chains[0],
          chainIds: directSpec.chains.slice(),
          sectors: directSpec.sectors.slice(),
        };
      }
      // 去除末尾 M / MAIN / L8 / L9 (如 rbm -> RB, im -> I, mm -> M, fgm -> FG)
      const strippedMain = up.replace(/(?:MAIN|M|L\d)$/i, "");
      if (strippedMain && !CFFEX_FINANCIAL_FUTURES.has(strippedMain) && FUTURES_VARIETY_MAP[strippedMain]) {
        const mSpec = FUTURES_VARIETY_MAP[strippedMain];
        return {
          variety: mSpec.code,
          contract: mSpec.code + "主力",
          varietyName: mSpec.name,
          exchangeName: mSpec.exchange,
          role: mSpec.role,
          primaryChainId: mSpec.chains[0],
          chainIds: mSpec.chains.slice(),
          sectors: mSpec.sectors.slice(),
        };
      }
    }

    return null;
  }

  function makeStockTarget(stockInfo, platform) {
    return {
      kind: "stock",
      key: "stock:" + stockInfo.symbol,
      platform: platform,
      symbol: stockInfo.symbol,
      exchange: stockInfo.exchange,
      tsCode: stockInfo.tsCode,
    };
  }

  function makeFuturesTarget(futInfo, platform) {
    return {
      kind: "futures",
      key: "futures:" + futInfo.variety,
      platform: platform,
      variety: futInfo.variety,
      contract: futInfo.contract,
      varietyName: futInfo.varietyName,
      exchangeName: futInfo.exchangeName,
      role: futInfo.role,
      primaryChainId: futInfo.primaryChainId,
      chainIds: futInfo.chainIds,
      sectors: futInfo.sectors,
    };
  }

  /**
   * 从当前浏览器页面 URL 识别证券或商品期货目标
   * @param {string} urlStr
   * @returns {null | { kind: "stock" | "futures", key: string, platform: string, [k: string]: any }}
   */
  function detectPageTarget(urlStr) {
    if (!urlStr || typeof urlStr !== "string") return null;
    let url;
    try {
      url = new URL(urlStr);
    } catch (_e) {
      return null;
    }

    const host = url.hostname.toLowerCase();
    const path = url.pathname;
    const search = url.search || "";
    const hash = url.hash || "";

    // =========================================================================
    // 1. 雪球 (xueqiu.com/S/...)
    // =========================================================================
    if (host === "xueqiu.com" || host.endsWith(".xueqiu.com")) {
      const xqMatch = path.match(/^\/[Ss]\/([A-Za-z0-9._-]+)(?:\/|$)/);
      if (!xqMatch || !xqMatch[1]) return null;
      const seg = xqMatch[1].trim();

      // 1a. 带交易所前缀 A 股: /S/SH600519, /S/SZ000858, /S/BJ920001
      const xqPrefixed = seg.match(/^(SH|SZ|BJ)(\d{6})$/i);
      if (xqPrefixed) {
        const st = validateAShareSymbol(xqPrefixed[2], xqPrefixed[1]);
        return st ? makeStockTarget(st, "xueqiu") : null;
      }

      // 1b. 纯 6 位数字 A 股: /S/600519
      if (/^\d{6}$/.test(seg)) {
        const st = validateAShareSymbol(seg, null);
        return st ? makeStockTarget(st, "xueqiu") : null;
      }

      // 1c. 雪球国内商品期货合约页 (必须带数字后缀如 RB2505 / LC2505，避免与美股 JD / MA / V / C 混淆)
      const xqFut = resolveFuturesContract(seg, { requireDigits: true });
      if (xqFut) {
        return makeFuturesTarget(xqFut, "xueqiu");
      }
      return null;
    }

    // =========================================================================
    // 2. 东方财富网 (*.eastmoney.com)
    // =========================================================================
    if (host === "eastmoney.com" || host.endsWith(".eastmoney.com")) {
      // 2a. 排除指数专页 (/zs000001.html, /gb/zs..., list,zssh000001.html, /gzqh/ 股指期货)
      if (/\/zs(?:sh|sz|bj)?\d{6}\.html/i.test(path) || /\/list,zs/i.test(path) || /\/gzqh\//i.test(path)) {
        return null;
      }

      // 2b. 东方财富商品期货页: quote.eastmoney.com/qihuo/rbm.html, /qihuo/lc2505.html
      const emQihuo = path.match(/\/qihuo\/([A-Za-z0-9_-]+)\.html/i);
      if (emQihuo && emQihuo[1]) {
        const fut = resolveFuturesContract(emQihuo[1], { allowEastmoneyMainSuffix: true });
        return fut ? makeFuturesTarget(fut, "eastmoney") : null;
      }

      // 2c. 东方财富统一行情路由 (/unify/r/{market}.{code})
      //     股票: 1.600519 (沪A), 0.000858 / 0.300750 / 0.920001 (深A/北交所)
      //     商品期货市场号: 113(上期所), 114(大商所), 115(郑商所), 142(上期能源), 225(广期所)
      const emUnify = path.match(/\/unify\/r\/(\d+)\.([A-Za-z0-9_-]+)/i);
      if (emUnify && emUnify[1] && emUnify[2]) {
        const mktId = emUnify[1];
        const rawSym = emUnify[2];
        if (mktId === "1") {
          const st = validateAShareSymbol(rawSym, "SH");
          return st ? makeStockTarget(st, "eastmoney") : null;
        }
        if (mktId === "0") {
          const st = validateAShareSymbol(rawSym, "SZ_OR_BJ");
          return st ? makeStockTarget(st, "eastmoney") : null;
        }
        if (mktId === "113" || mktId === "114" || mktId === "115" || mktId === "142" || mktId === "225") {
          const fut = resolveFuturesContract(rawSym, { allowEastmoneyMainSuffix: true });
          return fut ? makeFuturesTarget(fut, "eastmoney") : null;
        }
        return null;
      }

      // 2d. 标准行情页: quote.eastmoney.com/sh600519.html, /sz000858.html, /bj920001.html, /concept/sh600519.html
      const emPrefixedHtml = path.match(/\/(sh|sz|bj)(\d{6})\.html$/i);
      if (emPrefixedHtml) {
        const st = validateAShareSymbol(emPrefixedHtml[2], emPrefixedHtml[1]);
        return st ? makeStockTarget(st, "eastmoney") : null;
      }

      // 2e. 科创板 / 创业板行情页: quote.eastmoney.com/kcb/688981.html
      const emBoardHtml = path.match(/\/(?:kcb|cyb|bj)\/(\d{6})\.html$/i);
      if (emBoardHtml) {
        const st = validateAShareSymbol(emBoardHtml[1], null);
        return st ? makeStockTarget(st, "eastmoney") : null;
      }

      // 2f. 股吧个股页: guba.eastmoney.com/list,600519.html, /list,sh600519,f_1.html, /news,600519,12345.html
      if (host.startsWith("guba.")) {
        const gubaMatch = path.match(/\/(?:list|news),(?:(sh|sz|bj))?(\d{6})(?:[,_.]|\.html)/i);
        if (gubaMatch) {
          const st = validateAShareSymbol(gubaMatch[2], gubaMatch[1] || null);
          return st ? makeStockTarget(st, "eastmoney") : null;
        }
      }

      // 2g. F10 资料与数据中心页 (emweb.securities.eastmoney.com / data.eastmoney.com / f1.html)
      const combinedQueryAndHash = search + "&" + hash.replace(/^#(?:\?|\/*[^?]*\?)?/, "");
      const codeParamMatch =
        combinedQueryAndHash.match(/(?:^|[?&])(?:code|stockcode|secucode)=(?:(SH|SZ|BJ))?(\d{6})(?:\.(SH|SZ|BJ))?(?:&|$|#)/i);
      if (codeParamMatch) {
        const marketParam = (url.searchParams.get("market") || "").trim();
        const exFromParam =
          codeParamMatch[1] ||
          codeParamMatch[3] ||
          (marketParam === "1" ? "SH" : marketParam === "0" ? "SZ_OR_BJ" : null);
        const st = validateAShareSymbol(codeParamMatch[2], exFromParam);
        if (st) return makeStockTarget(st, "eastmoney");
      }

      if (host.startsWith("data.")) {
        const dataMatch = path.match(/\/(?:bbsj|stockdata|zjlx|yjyg|yjkb|gpzy|gdhs|jgdy|xg)\/(?:[a-z]+\/)?(\d{6})\.html$/i);
        if (dataMatch) {
          const st = validateAShareSymbol(dataMatch[1], null);
          if (st) return makeStockTarget(st, "eastmoney");
        }
      }

      return null;
    }

    // =========================================================================
    // 3. 新浪期货 & 新浪财经 (finance.sina.com.cn / vip.stock.finance.sina.com.cn)
    // =========================================================================
    if (host === "finance.sina.com.cn" || host === "vip.stock.finance.sina.com.cn") {
      // 3a. 新浪期货品种页: /futures/quotes/RB0.shtml, /futures/quotes/LC2505.shtml
      const sinaFutPath = path.match(/\/futures\/quotes\/([A-Za-z]{1,2}\d{1,4})\.s?html$/i);
      if (sinaFutPath && sinaFutPath[1]) {
        const fut = resolveFuturesContract(sinaFutPath[1], { requireDigits: true });
        return fut ? makeFuturesTarget(fut, "sina_futures") : null;
      }

      // 3b. 新浪期货参数型页面: /money/future/...?symbol=RB0 或 ?code=LC2505
      if (path.includes("/future")) {
        const symQ = url.searchParams.get("symbol") || url.searchParams.get("code") || "";
        const fut = resolveFuturesContract(symQ, { requireDigits: true });
        if (fut) return makeFuturesTarget(fut, "sina_futures");
      }

      // 3c. 新浪财经 A 股个股页: /realstock/company/sh600519/nc.shtml
      const sinaStock = path.match(/\/realstock\/company\/(sh|sz|bj)(\d{6})(?:\/|\.|$)/i);
      if (sinaStock) {
        const st = validateAShareSymbol(sinaStock[2], sinaStock[1]);
        return st ? makeStockTarget(st, "sina_stock") : null;
      }

      return null;
    }

    // =========================================================================
    // 4. 同花顺 (10jqka.com.cn / *.10jqka.com.cn)
    // =========================================================================
    if (host === "10jqka.com.cn" || host.endsWith(".10jqka.com.cn")) {
      // 4a. 严格排除同花顺概念/行业/地域/指数详情页（如 q.10jqka.com.cn/gn/detail/code/300800/ 的 300800 是概念号而非创业板股！）
      if (/\/(?:gn|thshy|dy|zs|index|hk|usa)\//i.test(path)) {
        return null;
      }

      // 4b. 同花顺期货行情页: q.10jqka.com.cn/qh/detail/code/RB2505/ 或 goodsfu.10jqka.com.cn
      const thsFutPath = path.match(/\/qh\/detail\/code\/([A-Za-z]{1,2}\d{1,4})(?:\/|\.|$)/i);
      if (thsFutPath && thsFutPath[1]) {
        const fut = resolveFuturesContract(thsFutPath[1], { requireDigits: true });
        return fut ? makeFuturesTarget(fut, "10jqka") : null;
      }
      if (host.startsWith("goodsfu.")) {
        const futSeg = path.match(/\/([A-Za-z]{1,2}(?:\d{1,4}|main|m))(?:\/|\.html|$)/i);
        if (futSeg && futSeg[1]) {
          const fut = resolveFuturesContract(futSeg[1], { allowEastmoneyMainSuffix: true });
          if (fut) return makeFuturesTarget(fut, "10jqka");
        }
      }

      // 4c. 同花顺个股主页 / F10 基本资料页 (stockpage.10jqka.com.cn/600519/, basic.10jqka.com.cn/600519/finance.html)
      if (host === "stockpage.10jqka.com.cn" || host === "basic.10jqka.com.cn") {
        const thsStock = path.match(/^\/(?:(sh|sz|bj))?(\d{6})(?:\/|\.s?html|$)/i);
        if (thsStock) {
          const st = validateAShareSymbol(thsStock[2], thsStock[1] || null);
          return st ? makeStockTarget(st, "10jqka") : null;
        }
      }

      // 4d. 同花顺移动端个股页 & 论股堂 (m.10jqka.com.cn/stockpage/hs_600519/, t.10jqka.com.cn/guba/600519/)
      const thsSubStock = path.match(/\/(?:stockpage|guba)\/(?:hs_|(?:17|33|151)_)?(?:(sh|sz|bj)[,_]?)?(\d{6})(?:\/|,|\.s?html|$)/i);
      if (thsSubStock) {
        const st = validateAShareSymbol(thsSubStock[2], thsSubStock[1] || null);
        return st ? makeStockTarget(st, "10jqka") : null;
      }

      return null;
    }

    // =========================================================================
    // 5. 巨潮资讯网法定披露平台 (www.cninfo.com.cn / *.cninfo.com.cn)
    // =========================================================================
    if (host === "cninfo.com.cn" || host.endsWith(".cninfo.com.cn")) {
      const combinedCninfo = search + "&" + hash.replace(/^#(?:\?|\/*[^?]*\?)?/, "");

      // 排除港股 (gshk...)、基金 (jj...)、债券等非 A 股 orgId
      const orgMatch = combinedCninfo.match(/(?:^|[?&])orgId=([A-Za-z0-9_-]+)/i);
      const orgId = orgMatch ? orgMatch[1].toLowerCase() : "";
      if (orgId && /^(?:gshk|jj|fund|bond|qs)/.test(orgId)) {
        return null;
      }
      const orgExchangeHint = orgId.startsWith("gssh")
        ? "SH"
        : orgId.startsWith("gssz")
        ? "SZ"
        : orgId.startsWith("gsbj")
        ? "BJ"
        : null;

      // 5a. 个股公告主页 (?stockCode=600519&orgId=gssh0600519 或 #/company?stockCode=000858)
      const cnStockMatch = combinedCninfo.match(/(?:^|[?&])(?:stockCode|secCode)=(?:(SH|SZ|BJ))?(\d{6})(?:\.(SH|SZ|BJ))?(?:&|$|#)/i);
      if (cnStockMatch) {
        const st = validateAShareSymbol(
          cnStockMatch[2],
          cnStockMatch[1] || cnStockMatch[3] || orgExchangeHint
        );
        return st ? makeStockTarget(st, "cninfo") : null;
      }

      // 5b. 巨潮全文检索输入精确 6 位 A 股代码 (?keyWord=600519 或 ?keyWord=SH600519)
      if (/\/fulltextSearch/i.test(path)) {
        let kw = (url.searchParams.get("keyWord") || "").trim();
        if (!kw) {
          const kwHash = combinedCninfo.match(/(?:^|[?&])keyWord=([^&#]+)/i);
          if (kwHash && kwHash[1]) {
            try {
              kw = decodeURIComponent(kwHash[1]).trim();
            } catch (_e) {
              kw = kwHash[1].trim();
            }
          }
        }
        const kwMatch = kw.match(/^(?:(SH|SZ|BJ))?(\d{6})(?:\.(SH|SZ|BJ))?$/i);
        if (kwMatch) {
          const st = validateAShareSymbol(kwMatch[2], kwMatch[1] || kwMatch[3] || orgExchangeHint);
          return st ? makeStockTarget(st, "cninfo") : null;
        }
      }

      return null;
    }

    return null;
  }

  /**
   * 供弹窗快捷搜索框使用：支持直接输入 6位A股代码 / SH600519 / 期货品种代码(如 LC、RB0、碳酸锂、螺纹钢)
   */
  function parseQuickLookupInput(rawInput) {
    const text = String(rawInput || "").trim();
    if (!text) return null;

    // 1. A股代码 (SH600519 / 600519.SH / 600519)
    const mPref = text.match(/^(?:(SH|SZ|BJ))?(\d{6})(?:\.(SH|SZ|BJ))?$/i);
    if (mPref) {
      const st = validateAShareSymbol(mPref[2], mPref[1] || mPref[3] || null);
      if (st) return makeStockTarget(st, "popup");
    }

    // 2. 期货合约或品种代码 (LC, LC0, LC2505, RB, RB0)
    const futByCode = resolveFuturesContract(text, { allowEastmoneyMainSuffix: true });
    if (futByCode) return makeFuturesTarget(futByCode, "popup");

    // 3. 期货品种中文名精确匹配 (如 "碳酸锂"、"螺纹钢"、"生猪"、"纯碱"、"玻璃"、"纸浆")
    const cleanZh = text.replace(/期货|主力|连续$/g, "").trim();
    for (const key of Object.keys(FUTURES_VARIETY_MAP)) {
      const item = FUTURES_VARIETY_MAP[key];
      if (item.name === cleanZh || item.name.replace(/\(.*\)/, "") === cleanZh) {
        return makeFuturesTarget(
          {
            variety: item.code,
            contract: item.code + "0",
            varietyName: item.name,
            exchangeName: item.exchange,
            role: item.role,
            primaryChainId: item.chains[0],
            chainIds: item.chains.slice(),
            sectors: item.sectors.slice(),
          },
          "popup"
        );
      }
    }

    // 4. 其余中文简称或拼音交由后端 `/api/v1/stock/batch?codes=...` 精确解析
    return {
      kind: "stock_query",
      key: "stock_query:" + text.toLowerCase(),
      platform: "popup",
      query: text,
    };
  }

  const exported = {
    FUTURES_VARIETY_MAP: FUTURES_VARIETY_MAP,
    validateAShareSymbol: validateAShareSymbol,
    resolveFuturesContract: resolveFuturesContract,
    detectPageTarget: detectPageTarget,
    parseQuickLookupInput: parseQuickLookupInput,
  };

  root.CaibaoCtDetector = exported;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);

  // ---------------------------------------------------------------------------
  // 2. 财报CT 边缘接口通信、TTL 缓存与红/黄/绿灯号归一化层 (background.js)
  // ---------------------------------------------------------------------------
/**
 * 财报CT · A股看盘排雷侧边栏 — Manifest V3 Background Service Worker
 * ============================================================================
 * 核心职责：
 *   1. 100% 复用 `https://caibaoct.com` 现成 V9 边缘只读接口（零后端侵入、即装即用）：
 *      - 个股优先通道：配置 `X-Plugin-Key` 时走 `/api/v1/stock/batch`（Wildcard CORS + 完整拆解）；
 *        免 Key 默认走 `/api/v1/stock/{symbol}` 获取完整拆解，遇跨域/配额降级时无缝切换 `/api/v1/stock/batch` 官方轻量摘要。
 *      - 期货双口径通道：调用 `/api/v1/industry/radar?sector_or_chain=ALL`（30分钟全链缓存，切换品种 0ms 响应），
 *        遇异常自动回退 `/mcp` (`get_sector_commodity_radar`)。
 *   2. 内存 + `chrome.storage.local` 双层 TTL 缓存与并发请求去重（防重复消耗配额）。
 *   3. 统一归一化「绿 / 黄 / 红（及金融蓝紫）CT 风险指示灯 + 1 条核心异常预警 + 侧边栏结构化视图模型」。
 *   4. 动态同步当前标签页浏览器工具栏角标（Badge）。
 */
/* global importScripts, chrome */

if (typeof importScripts === "function" && typeof globalThis.CaibaoCtDetector === "undefined") {
  try {
    importScripts("./url_detector.js");
  } catch (_err) {
    // Node 测试环境下通过 require 注入
  }
}

(function initCaibaoCtBackground(root) {
  "use strict";

  const API_ORIGIN = "https://caibaoct.com";
  const STOCK_CACHE_TTL_MS = 15 * 60 * 1000; // 15分钟个股缓存
  const RADAR_CACHE_TTL_MS = 30 * 60 * 1000; // 30分钟九大期货产业链缓存
  const REQUEST_TIMEOUT_MS = 9000;
  const SETTINGS_STORAGE_KEY = "caibaoct_ext_settings_v1";

  const DEFAULT_SETTINGS = {
    enabled: true,
    pluginKey: "",
    themeMode: "auto", // "auto" | "light" | "dark"
    defaultCollapsed: false,
    floatingTopPx: 76,
    clickBehavior: "drawer", // "drawer" (滑出侧边栏) | "official" (直跳官网详情页)
  };

  const memoryCache = new Map();
  const inflightMap = new Map();

  function getChromeApi() {
    if (typeof chrome !== "undefined" && chrome && chrome.runtime) {
      return chrome;
    }
    return null;
  }

  async function getSettings() {
    const ch = getChromeApi();
    if (!ch || !ch.storage || !ch.storage.local) {
      return Object.assign({}, DEFAULT_SETTINGS);
    }
    try {
      const stored = await ch.storage.local.get(SETTINGS_STORAGE_KEY);
      return Object.assign({}, DEFAULT_SETTINGS, stored[SETTINGS_STORAGE_KEY] || {});
    } catch (_e) {
      return Object.assign({}, DEFAULT_SETTINGS);
    }
  }

  async function saveSettings(partial) {
    const current = await getSettings();
    const next = Object.assign({}, current, partial || {});
    if (typeof next.pluginKey === "string") {
      next.pluginKey = next.pluginKey.trim();
    }
    const ch = getChromeApi();
    if (ch && ch.storage && ch.storage.local) {
      const payload = {};
      payload[SETTINGS_STORAGE_KEY] = next;
      await ch.storage.local.set(payload);
    }
    return next;
  }

  function readCache(cacheKey, ttlMs) {
    const hit = memoryCache.get(cacheKey);
    if (!hit) return null;
    if (Date.now() - hit.ts > ttlMs) {
      memoryCache.delete(cacheKey);
      return null;
    }
    return hit.data;
  }

  function writeCache(cacheKey, data) {
    if (memoryCache.size > 300) {
      const oldestKey = memoryCache.keys().next().value;
      if (oldestKey !== undefined) memoryCache.delete(oldestKey);
    }
    memoryCache.set(cacheKey, { ts: Date.now(), data: data });
  }

  async function fetchJsonWithTimeout(url, options, timeoutMs) {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(function () { controller.abort(); }, timeoutMs || REQUEST_TIMEOUT_MS) : null;
    try {
      const fetchOpts = Object.assign({}, options || {});
      if (controller) fetchOpts.signal = controller.signal;
      const res = await fetch(url, fetchOpts);
      const text = await res.text();
      let json = null;
      try {
        json = text ? JSON.parse(text) : null;
      } catch (_parseErr) {
        json = null;
      }
      return { ok: res.ok, status: res.status, json: json, rawText: text };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function stripLeadingTag(text) {
    return String(text || "")
      .replace(/^\[[^\]]{1,12}\]\s*/, "")
      .trim();
  }

  function fmtSignedPct(val) {
    if (val === null || val === undefined || Number.isNaN(Number(val))) return "--";
    const n = Number(val);
    return (n >= 0 ? "+" : "") + n.toFixed(1) + "%";
  }

  /**
   * 提炼个股「1 条核心异常预警」（优先展示最尖锐的硬红线 / 封存后动态异动 / 首位风险项）
   */
  function pickStockCoreWarning(raw) {
    const sig = raw.signal_level || "watch";
    const overlay = raw.live_radar_overlay;
    const riskPts = Array.isArray(raw.risk_points) ? raw.risk_points : [];
    const riskReasons = Array.isArray(raw.risk_reasons) ? raw.risk_reasons : [];
    const gov = raw.governance_redlines || {};

    if (sig === "unrated" || raw.scoring_applicable === false) {
      return (
        raw.primary_conclusion ||
        "银行及非银金融执行专项金融监管准则（暂不纳入工商排雷评分），请重点核对不良率、拨备覆盖率与资本充足率。"
      );
    }

    if (sig === "danger") {
      if (raw.top_risk_summary) return String(raw.top_risk_summary).trim();
      if (gov.summary_text && gov.hard_veto_triggered) return String(gov.summary_text).trim();
      if (riskPts.length > 0 && riskPts[0]) {
        return (riskPts[0].title ? riskPts[0].title + "：" : "") + (riskPts[0].detail || "");
      }
      if (riskReasons.length > 0) return stripLeadingTag(riskReasons[0]);
      return raw.signal_basis_note || raw.primary_conclusion || "触发法定财报或审计客观硬红线，建议核查原公告附注。";
    }

    if (overlay && overlay.has_overlay_alert && Array.isArray(overlay.triggered_events) && overlay.triggered_events.length > 0) {
      if (overlay.overlay_tone === "negative" || overlay.overlay_tone === "caution" || sig === "watch") {
        return "动态叠加预警：" + overlay.triggered_events[0];
      }
    }

    if (sig === "watch") {
      if (raw.top_risk_summary) return String(raw.top_risk_summary).trim();
      if (riskPts.length > 0 && riskPts[0]) {
        return (riskPts[0].title ? riskPts[0].title + "：" : "") + (riskPts[0].detail || "");
      }
      if (riskReasons.length > 0) return stripLeadingTag(riskReasons[0]);
      return raw.primary_conclusion || raw.signal_basis_note || "部分跨年TTM现金流或先行科目处于观察区，建议留意年报预告。";
    }

    // safe (稳健绿灯)：主结论优先；若有常规核查提示则在侧边栏展开
    return raw.primary_conclusion || "公开法定财报核心现金流、存贷结构与审计科目未见客观硬红线异常。";
  }

  /**
   * 将后端个股响应（完整 `StockDetailV8` 或匿名轻量 `anonymousBrief`）归一化为统一前端渲染模型
   */
  function normalizeStockPayload(raw, meta) {
    const sig = raw.signal_level || "watch";
    let lamp = "yellow";
    let lampText = raw.signal_label || "观察";
    let badgeShort = "观察";

    if (sig === "danger") {
      lamp = "red";
      lampText = raw.signal_label || "高危";
      badgeShort = "高危";
    } else if (sig === "safe") {
      lamp = "green";
      lampText = raw.signal_label || "稳健";
      badgeShort = "稳健";
    } else if (sig === "unrated" || raw.scoring_applicable === false) {
      lamp = "indigo";
      lampText = raw.signal_label || "金融暂不评分";
      badgeShort = "金融";
    } else {
      lamp = "yellow";
      lampText = raw.signal_label || "观察";
      badgeShort = "观察";
    }

    const symbol = String(raw.symbol || (raw.ts_code ? raw.ts_code.slice(0, 6) : "")).trim();
    const tsCode = String(raw.ts_code || symbol).trim();
    const redlineCount =
      raw.redline_count !== undefined
        ? Number(raw.redline_count)
        : raw.governance_redlines && raw.governance_redlines.redline_count !== undefined
        ? Number(raw.governance_redlines.redline_count)
        : 0;
    const healthScore =
      raw.health_score !== null && raw.health_score !== undefined && Number.isFinite(Number(raw.health_score))
        ? Math.round(Number(raw.health_score))
        : null;

    let metricPill = "";
    if (sig === "danger") {
      metricPill = "硬红线 " + (redlineCount > 0 ? redlineCount : 1) + " 项";
    } else if (sig === "unrated" || raw.scoring_applicable === false) {
      metricPill = "金融会计准则";
    } else if (healthScore !== null) {
      metricPill = "体检 " + healthScore + "/100";
    } else {
      metricPill = lampText;
    }

    const probs = raw.probabilities || {};
    const pTail =
      raw.p_tail_pct !== undefined && raw.p_tail_pct !== null
        ? Number(raw.p_tail_pct)
        : probs.tail_risk_pct !== undefined && probs.tail_risk_pct !== null
        ? Number(probs.tail_risk_pct)
        : null;
    const mktAvgTail =
      raw.prob_benchmark && raw.prob_benchmark.market_avg_tail_pct !== undefined
        ? Number(raw.prob_benchmark.market_avg_tail_pct)
        : probs.market_avg_tail_pct !== undefined
        ? Number(probs.market_avg_tail_pct)
        : null;
    const sectorAvgTail =
      raw.prob_benchmark && raw.prob_benchmark.sector_avg_tail_pct !== undefined && raw.prob_benchmark.sector_avg_tail_pct !== null
        ? Number(raw.prob_benchmark.sector_avg_tail_pct)
        : probs.sector_avg_tail_pct !== undefined && probs.sector_avg_tail_pct !== null
        ? Number(probs.sector_avg_tail_pct)
        : null;
    const plainConsequence =
      (raw.prob_benchmark && raw.prob_benchmark.plain_consequence) || probs.plain_consequence || "";

    const riskList = [];
    if (Array.isArray(raw.risk_points) && raw.risk_points.length > 0) {
      for (let i = 0; i < raw.risk_points.length; i++) {
        const rp = raw.risk_points[i];
        if (rp) {
          riskList.push({
            tag: rp.tag || "风险核查",
            title: rp.title || "",
            detail: rp.detail || "",
          });
        }
      }
    } else if (Array.isArray(raw.risk_reasons)) {
      for (let i = 0; i < raw.risk_reasons.length; i++) {
        const str = String(raw.risk_reasons[i] || "");
        const m = str.match(/^\[([^\]]+)\]\s*([^：:]+)[：:]([\s\S]*)$/);
        if (m) {
          riskList.push({ tag: m[1], title: m[2], detail: m[3] });
        } else if (str) {
          riskList.push({ tag: "重点核查", title: "", detail: str });
        }
      }
    }

    const normalList = [];
    const rawNormals = Array.isArray(raw.normal_points)
      ? raw.normal_points
      : Array.isArray(raw.bull_points)
      ? raw.bull_points
      : [];
    if (rawNormals.length > 0) {
      for (let i = 0; i < rawNormals.length; i++) {
        const np = rawNormals[i];
        if (np) {
          normalList.push({
            tag: np.tag || "常规科目",
            title: np.title || "",
            detail: np.detail || "",
          });
        }
      }
    } else if (Array.isArray(raw.normal_reasons)) {
      for (let i = 0; i < raw.normal_reasons.length; i++) {
        const str = String(raw.normal_reasons[i] || "");
        const m = str.match(/^\[([^\]]+)\]\s*([^：:]+)[：:]([\s\S]*)$/);
        if (m) {
          normalList.push({ tag: m[1], title: m[2], detail: m[3] });
        } else if (str) {
          normalList.push({ tag: "未见异常", title: "", detail: str });
        }
      }
    }

    const industryText =
      raw.industry ||
      [raw.sw_l1_name, raw.sw_l3_name].filter(Boolean).join(" · ") ||
      "A股上市公司";

    const seal1 = raw.sealed_rating_20261202 || null;
    const seal2 = raw.sealed_rating_v8_seq0002 || null;
    const deepLink = raw.deep_link || API_ORIGIN + "/?code=" + encodeURIComponent(symbol);
    const staticSeoUrl = raw.static_seo_url || API_ORIGIN + "/stock/" + encodeURIComponent(symbol);
    const cninfoUrl =
      raw.cninfo_announcement_url ||
      "https://www.cninfo.com.cn/new/fulltextSearch?notautosubmit=&keyWord=" + encodeURIComponent(symbol);

    const isBriefMode = Boolean(
      (meta && meta.isBriefMode) ||
        (!raw.balance_sheet_forensics && !raw.radar_5d && riskList.length === 0)
    );

    return {
      kind: "stock",
      isBriefMode: isBriefMode,
      keyWarningNotice: (meta && meta.keyWarningNotice) || "",
      symbol: symbol,
      tsCode: tsCode,
      name: raw.name || symbol,
      isSt: Boolean(raw.is_st),
      industry: industryText,
      swL1: raw.sw_l1_name || "",
      swL3: raw.sw_l3_name || "",
      scoringApplicable: raw.scoring_applicable !== false,
      signalLevel: sig,
      signalLabel: lampText,
      lamp: lamp, // "green" | "yellow" | "red" | "indigo"
      badgeShort: badgeShort,
      metricPill: metricPill,
      healthScore: healthScore,
      redlineCount: redlineCount,
      coreWarning: pickStockCoreWarning(raw),
      primaryConclusion: raw.primary_conclusion || "",
      signalBasisNote: raw.signal_basis_note || "",
      qoqTrend: raw.qoq_trend || null,
      probabilities: {
        tailPct: pTail,
        steadyPct: pTail !== null ? Math.max(0, Number((100 - pTail).toFixed(1))) : null,
        marketAvgTailPct: mktAvgTail,
        sectorAvgTailPct: sectorAvgTail,
        plainConsequence: plainConsequence,
      },
      radar5d: raw.radar_5d || null,
      seals: {
        seq0001Label: seal1 ? seal1.sealed_signal_label || seal1.signal_label || "" : "",
        seq0001Date: seal1 ? seal1.sealed_date || "2026-12-02" : "2026-12-02",
        seq0002Label: seal2 ? seal2.sealed_signal_label || "" : lampText,
        seq0002Date: seal2 ? seal2.sealed_date || "2026-12-06" : "2026-12-06",
      },
      liveOverlay: raw.live_radar_overlay || null,
      forensics: raw.balance_sheet_forensics || null,
      governance: raw.governance_redlines || null,
      analystCoverage: raw.analyst_coverage || (
        raw.ana_org_365d_cnt !== undefined
          ? {
              as_of_date: raw.analyst_as_of_date || "",
              org_count_365d: raw.ana_org_365d_cnt,
              report_count_90d: raw.ana_rpt_90d_cnt,
              is_silent_drop: Boolean(raw.silent_drop),
              status_text:
                raw.analyst_cohort && raw.analyst_cohort.deflation_note
                  ? raw.analyst_cohort.deflation_note
                  : "过去1年 " + raw.ana_org_365d_cnt + " 家机构覆盖，近90天 " + (raw.ana_rpt_90d_cnt || 0) + " 篇",
            }
          : null
      ),
      financialHighlights: {
        reportPeriod: raw.l0_end_date || (raw.financial_highlights && raw.financial_highlights.report_period) || "",
        coreGrowthPct:
          raw.core_g_l0_pct !== undefined
            ? raw.core_g_l0_pct
            : raw.financial_highlights
            ? raw.financial_highlights.real_operating_growth_pct
            : null,
        roeTtmPct:
          raw.roe_ttm_pct !== undefined
            ? raw.roe_ttm_pct
            : raw.financial_highlights
            ? raw.financial_highlights.roe_ttm_pct
            : null,
        goodwillEqPct:
          raw.goodwill_eq_pct !== undefined
            ? raw.goodwill_eq_pct
            : raw.financial_highlights
            ? raw.financial_highlights.goodwill_to_equity_pct
            : null,
        pledgeRatioPct:
          raw.pledge_ratio_pct !== undefined
            ? raw.pledge_ratio_pct
            : raw.financial_highlights
            ? raw.financial_highlights.pledge_ratio_pct
            : null,
      },
      commodityChains: Array.isArray(raw.commodity_chains) ? raw.commodity_chains : [],
      riskList: riskList,
      normalList: normalList,
      selfCheckGuide: raw.self_check_guide || null,
      officialVerifyHint: raw.official_report_verify_hint || "",
      cninfoUrl: cninfoUrl,
      deepLink: deepLink,
      staticSeoUrl: staticSeoUrl,
      peers: Array.isArray(raw.peers) ? raw.peers.slice(0, 4) : [],
      legalAnchor:
        raw.legal_defense_anchor ||
        "依据上市公司公开法定定期报告、审计意见与公开行情按全市场统一统计公式计算，不预测短线涨跌，不构成任何证券投资建议。",
    };
  }

  /**
   * 将期货产业链雷达数据归一化为「绿 / 黄 / 红 CT 指示灯 + 1 条核心异常预警 + 关联申万行业排雷分布」
   */
  function normalizeFuturesPayload(futuresTarget, radarBundle) {
    const allChains = Array.isArray(radarBundle.commodity_chains) ? radarBundle.commodity_chains : [];
    const allSectors = Array.isArray(radarBundle.sectors) ? radarBundle.sectors : [];

    const matchedChains = [];
    for (let i = 0; i < futuresTarget.chainIds.length; i++) {
      const cid = futuresTarget.chainIds[i];
      const found = allChains.find(function (c) { return c.chain_id === cid; });
      if (found) matchedChains.push(found);
    }
    const primaryChain = matchedChains[0] || allChains[0] || null;

    let lamp = "green";
    let lampText = primaryChain ? primaryChain.signal || "平稳震荡" : "平稳震荡";
    let badgeShort = "平稳";

    if (primaryChain) {
      const q4Chg = Number(primaryChain.q4_avg_qoq_chg ?? primaryChain.qoq_chg ?? 0);
      const tone = String(primaryChain.tone || "neutral");
      const sig = String(primaryChain.signal || "");

      if (tone === "negative" || sig.includes("挤压")) {
        lamp = "red";
        badgeShort = "挤压";
      } else if (
        tone === "caution" ||
        sig.includes("承压") ||
        sig.includes("前压") ||
        sig.includes("后抑") ||
        q4Chg <= -1.5
      ) {
        lamp = "yellow";
        badgeShort = "承压";
      } else {
        lamp = "green";
        badgeShort = sig.includes("扩张") || sig.includes("偏强") ? "偏强" : "平稳";
      }
    }

    const q4Val = primaryChain ? (primaryChain.q4_avg_qoq_chg ?? primaryChain.qoq_chg) : null;
    const spot20Val = primaryChain ? primaryChain.spot_20d_chg : null;
    const metricPill = "当季 " + fmtSignedPct(q4Val);

    let coreWarning = "暂无对应周期产业链加工价差数据。";
    if (primaryChain) {
      coreWarning =
        primaryChain.name +
        "【" +
        primaryChain.signal +
        "】：当季累计均价环比 " +
        fmtSignedPct(q4Val) +
        "（对齐当季利润表），近20日即期 " +
        fmtSignedPct(spot20Val) +
        "（库存周转约 " +
        (primaryChain.inventory_lag_days || "30–60天") +
        "）。";
    }

    const sectorNameSet = new Set(futuresTarget.sectors || []);
    if (primaryChain && Array.isArray(primaryChain.sw_sectors)) {
      for (let i = 0; i < primaryChain.sw_sectors.length; i++) {
        sectorNameSet.add(primaryChain.sw_sectors[i]);
      }
    }

    const linkedSectors = [];
    sectorNameSet.forEach(function (secName) {
      const secObj = allSectors.find(function (s) { return s.sw_l1_name === secName; });
      if (secObj) linkedSectors.push(secObj);
    });

    return {
      kind: "futures",
      variety: futuresTarget.variety,
      contract: futuresTarget.contract,
      varietyName: futuresTarget.varietyName,
      exchangeName: futuresTarget.exchangeName,
      role: futuresTarget.role,
      lamp: lamp,
      signalLabel: lampText,
      badgeShort: badgeShort,
      metricPill: metricPill,
      coreWarning: coreWarning,
      futuresAsOfDate: radarBundle.futures_as_of_date || (primaryChain && primaryChain.as_of_date) || "",
      targetPeriod: radarBundle.target_period || "年报排雷体检",
      accountingLagMethodology:
        radarBundle.accounting_lag_methodology ||
        "区分当季累计均价环比（对齐移动加权平均库存成本法下的当季利润表与期末存货跌价测试）与近20交易日即期边际（经1–2个月库存周转传导至下季毛利端）。",
      primaryChain: primaryChain,
      matchedChains: matchedChains,
      linkedSectors: linkedSectors,
      deepLink: API_ORIGIN + "/?tab=sector",
      poolBaseUrl: API_ORIGIN + "/?pool=white_horse_trap",
      legalAnchor:
        "依据交易所公开商品期货结算价与申万行业公开法定定期报告按统一统计公式计算，不构成任何期货或证券投资建议。",
    };
  }

  /**
   * 拉取个股财报CT体检数据（带缓存、并发去重、X-Plugin-Key 优先与免 Key 双轨降级）
   */
  async function fetchStockCtData(codeOrQuery, forceRefresh) {
    const cleanQuery = String(codeOrQuery || "").trim();
    if (!cleanQuery) {
      return { ok: false, error: "EMPTY_CODE", message: "未提供有效的股票代码。" };
    }

    const settings = await getSettings();
    const pluginKey = (settings.pluginKey || "").trim();
    const cacheTierTag = pluginKey ? "key" : "anon";
    const cacheKey = "stock:" + cacheTierTag + ":" + cleanQuery.toUpperCase();

    if (!forceRefresh) {
      const cached = readCache(cacheKey, STOCK_CACHE_TTL_MS);
      if (cached) return { ok: true, data: cached, fromCache: true };
    }

    if (inflightMap.has(cacheKey)) {
      return inflightMap.get(cacheKey);
    }

    const task = (async function () {
      let keyWarningNotice = "";

      // 通道 A：用户已配置免费 X-Plugin-Key -> 直接走 Wildcard CORS 的 `/api/v1/stock/batch` 获取 100% 完整拆解
      if (pluginKey) {
        const batchKeyUrl = API_ORIGIN + "/api/v1/stock/batch?codes=" + encodeURIComponent(cleanQuery);
        const keyRes = await fetchJsonWithTimeout(batchKeyUrl, {
          method: "GET",
          headers: {
            Accept: "application/json",
            "X-Plugin-Key": pluginKey,
          },
        });

        if (keyRes.ok && keyRes.json && Array.isArray(keyRes.json.items) && keyRes.json.items.length > 0) {
          const normalized = normalizeStockPayload(keyRes.json.items[0], { isBriefMode: false });
          writeCache(cacheKey, normalized);
          writeCache("stock:key:" + normalized.symbol, normalized);
          return { ok: true, data: normalized, fromCache: false };
        }

        if (keyRes.status === 404) {
          return {
            ok: false,
            error: "STOCK_NOT_FOUND",
            message: (keyRes.json && keyRes.json.detail) || "未在 A 股库中找到匹配代码：" + cleanQuery,
          };
        }

        if (keyRes.status === 401 || keyRes.status === 403) {
          keyWarningNotice = "已配置的 X-Plugin-Key 无效或已过期，已自动切换至免 Key 基础通道。";
        } else if (keyRes.status === 429) {
          return {
            ok: false,
            error: "RATE_LIMITED",
            message: (keyRes.json && keyRes.json.detail) || "当前查询较密集，请稍候片刻再试。",
          };
        }
      }

      // 通道 B：免 Key 零配置直连
      // 若是精确 6 位数字代码，先走 `/api/v1/stock/{symbol}`（MV3 Service Worker 简单 GET 无 Origin 头时直接返回完整五维拆解）
      const isExactSix = /^\d{6}$/.test(cleanQuery);
      if (isExactSix) {
        try {
          const directUrl = API_ORIGIN + "/api/v1/stock/" + encodeURIComponent(cleanQuery);
          const directRes = await fetchJsonWithTimeout(directUrl, {
            method: "GET",
          });
          if (directRes.ok && directRes.json && directRes.json.symbol) {
            const isShuffled = Boolean(directRes.json.desensitized_by_anti_shuffle);
            const normalized = normalizeStockPayload(directRes.json, {
              isBriefMode: isShuffled,
              keyWarningNotice: keyWarningNotice,
            });
            writeCache(cacheKey, normalized);
            return { ok: true, data: normalized, fromCache: false };
          }
          if (directRes.status === 404) {
            return {
              ok: false,
              error: "STOCK_NOT_FOUND",
              message: (directRes.json && directRes.json.detail) || "未找到 A 股代码：" + cleanQuery,
            };
          }
        } catch (_directErr) {
          // 网络抖动或环境拦截时无缝降级至 Wildcard CORS 批量接口
        }
      }

      // 通道 C：Wildcard CORS 保底公开接口 `/api/v1/stock/batch?codes=...`
      const fallbackUrl = API_ORIGIN + "/api/v1/stock/batch?codes=" + encodeURIComponent(cleanQuery);
      const batchRes = await fetchJsonWithTimeout(fallbackUrl, {
        method: "GET",
        headers: { Accept: "application/json" },
      });

      if (batchRes.ok && batchRes.json && Array.isArray(batchRes.json.items) && batchRes.json.items.length > 0) {
        const item = batchRes.json.items[0];
        // 如果输入的是中文股票简称（如弹窗搜“贵州茅台”），拿到 6 位代码后再尝试一次免 Key 完整详情补全
        if (!isExactSix && item.symbol && !pluginKey) {
          try {
            const enrichRes = await fetchJsonWithTimeout(
              API_ORIGIN + "/api/v1/stock/" + encodeURIComponent(item.symbol),
              { method: "GET" }
            );
            if (enrichRes.ok && enrichRes.json && enrichRes.json.symbol) {
              const enriched = normalizeStockPayload(enrichRes.json, {
                isBriefMode: Boolean(enrichRes.json.desensitized_by_anti_shuffle),
                keyWarningNotice: keyWarningNotice,
              });
              writeCache(cacheKey, enriched);
              writeCache("stock:anon:" + enriched.symbol, enriched);
              return { ok: true, data: enriched, fromCache: false };
            }
          } catch (_enrichErr) {
            // 保持轻量摘要返回
          }
        }

        const normalizedBrief = normalizeStockPayload(item, {
          isBriefMode: Boolean(batchRes.json.anonymous_brief_mode),
          keyWarningNotice: keyWarningNotice,
        });
        writeCache(cacheKey, normalizedBrief);
        return { ok: true, data: normalizedBrief, fromCache: false };
      }

      if (batchRes.status === 404) {
        return {
          ok: false,
          error: "STOCK_NOT_FOUND",
          message: (batchRes.json && batchRes.json.detail) || "未在 A 股库中找到匹配标的：" + cleanQuery,
        };
      }

      if (batchRes.status === 429) {
        return {
          ok: false,
          error: "RATE_LIMITED",
          requireKeyHint: true,
          message:
            (batchRes.json && batchRes.json.detail) ||
            "短时间内匿名连续查询较多不同股票，可在插件设置中填入免费 X-Plugin-Key 解锁高配额。",
        };
      }

      return {
        ok: false,
        error: "NETWORK_ERROR",
        message: "连接财报CT边缘网关超时或繁忙，请稍后点击重试。",
      };
    })().finally(function () {
      inflightMap.delete(cacheKey);
    });

    inflightMap.set(cacheKey, task);
    return task;
  }

  /**
   * 从远程 MCP (`POST /mcp` -> `get_sector_commodity_radar`) 解析回退产业链结构（当 REST 接口受限时的 Wildcard CORS 兜底）
   */
  async function fetchRadarBundleViaMcpFallback() {
    const rpcRes = await fetchJsonWithTimeout(API_ORIGIN + "/mcp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: "ext_radar_1",
        method: "tools/call",
        params: {
          name: "get_sector_commodity_radar",
          arguments: { sector_or_chain: "ALL" },
        },
      }),
    });

    if (!rpcRes.ok || !rpcRes.json || !rpcRes.json.result) {
      return null;
    }
    const contentArr = rpcRes.json.result.content || [];
    const text = (contentArr[0] && contentArr[0].text) || "";
    if (!text) return null;

    const dateMatch = text.match(/期货滚动更新日：\*\*([0-9-]+)\*\*/);
    const asOfDate = dateMatch ? dateMatch[1] : "";
    const nameToId = {
      "黑色冶金": "steel",
      "基础化工": "chem",
      "有色与贵金属": "nonferrous",
      "农牧养殖": "hog",
      "建材家居": "glass_bldg",
      "中游制造": "mfg_cost",
      "新能源链": "new_energy",
      "造纸轻工": "pulp_light",
      "火电公用": "utility_coal",
    };

    const chains = [];
    const lines = text.split("\n");
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      const m = line.match(
        /^-\s*\*\*([^*]+)\*\*（关联：([^）]+)）：\*\*([^*]+)\*\*\s*\|\s*\*\*当季累计均价环比\s*([+-]?[0-9.]+)%\*\*[^|]*\|\s*\*\*近20日即期边际\s*([+-]?[0-9.]+)%\*\*（传导下季毛利，库存周转约\s*([^）]+)）\s*\|\s*同比\s*([+-]?[0-9.]+)%/
      );
      if (m) {
        const fullName = m[1].trim();
        const prefix = fullName.split("·")[0].trim();
        const cid = nameToId[prefix] || prefix;
        const sig = m[3].trim();
        const q4 = Number(m[4]);
        const s20 = Number(m[5]);
        const lag = m[6].trim();
        const yoy = Number(m[7]);
        const tone = sig.includes("挤压") ? "negative" : sig.includes("承压") ? "caution" : sig.includes("扩张") ? "positive" : "neutral";
        chains.push({
          chain_id: cid,
          name: fullName,
          sw_sectors: m[2].split("、").map(function (s) { return s.trim(); }),
          signal: sig,
          tone: tone,
          q4_avg_qoq_chg: q4,
          qoq_chg: q4,
          spot_20d_chg: s20,
          yoy_chg: yoy,
          inventory_lag_days: lag,
          accounting_lag_note:
            "当季累计均价环比 " + fmtSignedPct(q4) + "（对齐当季利润表），近20日即期边际 " + fmtSignedPct(s20) + "（库存周转约 " + lag + "）。",
          as_of_date: asOfDate,
        });
      }
    }

    if (chains.length === 0) return null;
    return {
      futures_as_of_date: asOfDate,
      commodity_chains: chains,
      sectors: [],
    };
  }

  /**
   * 拉取九大商品期货双口径雷达全集并映射当前期货品种
   */
  async function fetchFuturesCtData(futuresTarget, forceRefresh) {
    if (!futuresTarget || !futuresTarget.variety) {
      return { ok: false, error: "INVALID_FUTURES", message: "未识别到支持的商品期货品种。" };
    }

    const bundleCacheKey = "radar:ALL";
    let bundle = !forceRefresh ? readCache(bundleCacheKey, RADAR_CACHE_TTL_MS) : null;

    if (!bundle) {
      if (inflightMap.has(bundleCacheKey)) {
        bundle = await inflightMap.get(bundleCacheKey);
      } else {
        const radarTask = (async function () {
          try {
            const res = await fetchJsonWithTimeout(
              API_ORIGIN + "/api/v1/industry/radar?sector_or_chain=ALL",
              { method: "GET" }
            );
            if (res.ok && res.json && Array.isArray(res.json.commodity_chains)) {
              writeCache(bundleCacheKey, res.json);
              return res.json;
            }
          } catch (_e) {
            // 继续尝试 MCP Wildcard CORS 回退通道
          }
          const mcpBundle = await fetchRadarBundleViaMcpFallback();
          if (mcpBundle) {
            writeCache(bundleCacheKey, mcpBundle);
            return mcpBundle;
          }
          return null;
        })().finally(function () {
          inflightMap.delete(bundleCacheKey);
        });

        inflightMap.set(bundleCacheKey, radarTask);
        bundle = await radarTask;
      }
    }

    if (!bundle) {
      return {
        ok: false,
        error: "RADAR_FETCH_FAILED",
        message: "拉取周期期货双口径价差雷达失败，请稍后重试。",
      };
    }

    return {
      ok: true,
      data: normalizeFuturesPayload(futuresTarget, bundle),
      fromCache: true,
    };
  }

  /**
   * 同步更新当前看盘标签页的 Chrome / Edge 扩展图标角标（红/黄/绿）
   */
  function updateTabActionBadge(tabId, viewModel) {
    const ch = getChromeApi();
    if (!ch || !ch.action || typeof tabId !== "number") return;

    if (!viewModel) {
      ch.action.setBadgeText({ tabId: tabId, text: "" }).catch(function () {});
      return;
    }

    const colorMap = {
      red: "#DC2626",
      yellow: "#D97706",
      green: "#059669",
      indigo: "#4F46E5",
    };
    const bgColor = colorMap[viewModel.lamp] || "#0F4C81";
    const text = viewModel.badgeShort || "CT";

    ch.action.setBadgeBackgroundColor({ tabId: tabId, color: bgColor }).catch(function () {});
    if (ch.action.setBadgeTextColor) {
      ch.action.setBadgeTextColor({ tabId: tabId, color: "#FFFFFF" }).catch(function () {});
    }
    ch.action.setBadgeText({ tabId: tabId, text: text }).catch(function () {});
  }

  /**
   * 统一处理来自 Content Script 与 Toolbar Popup 的消息
   */
  async function handleRuntimeMessage(msg, sender) {
    if (!msg || typeof msg !== "object") {
      return { ok: false, error: "INVALID_MESSAGE" };
    }

    const tabId = sender && sender.tab && typeof sender.tab.id === "number" ? sender.tab.id : null;

    if (msg.type === "CT_GET_SETTINGS") {
      const settings = await getSettings();
      return { ok: true, settings: settings };
    }

    if (msg.type === "CT_SAVE_SETTINGS") {
      const saved = await saveSettings(msg.settings || {});
      if (msg.clearCache) {
        memoryCache.clear();
      }
      return { ok: true, settings: saved };
    }

    if (msg.type === "CT_CLEAR_BADGE") {
      if (tabId !== null) updateTabActionBadge(tabId, null);
      return { ok: true };
    }

    if (msg.type === "CT_QUERY_TARGET") {
      const target = msg.target;
      const forceRefresh = Boolean(msg.forceRefresh);
      if (!target || !target.kind) {
        return { ok: false, error: "MISSING_TARGET", message: "缺少待识别证券/期货目标。" };
      }

      let result;
      if (target.kind === "stock") {
        result = await fetchStockCtData(target.symbol, forceRefresh);
      } else if (target.kind === "stock_query") {
        result = await fetchStockCtData(target.query, forceRefresh);
      } else if (target.kind === "futures") {
        result = await fetchFuturesCtData(target, forceRefresh);
      } else {
        result = { ok: false, error: "UNKNOWN_KIND", message: "未知查询类型：" + target.kind };
      }

      if (tabId !== null) {
        updateTabActionBadge(tabId, result.ok ? result.data : null);
      }
      return result;
    }

    return { ok: false, error: "UNKNOWN_MESSAGE_TYPE" };
  }

  const ch = getChromeApi();
  if (ch && ch.runtime && ch.runtime.onMessage) {
    ch.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
      handleRuntimeMessage(msg, sender)
        .then(function (res) {
          sendResponse(res);
        })
        .catch(function (err) {
          sendResponse({
            ok: false,
            error: "INTERNAL_BG_ERROR",
            message: err && err.message ? err.message : "后台服务异常",
          });
        });
      return true; // 保持异步消息通道开启
    });
  }

  const exported = {
    API_ORIGIN: API_ORIGIN,
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    pickStockCoreWarning: pickStockCoreWarning,
    normalizeStockPayload: normalizeStockPayload,
    normalizeFuturesPayload: normalizeFuturesPayload,
    fetchStockCtData: fetchStockCtData,
    fetchFuturesCtData: fetchFuturesCtData,
    handleRuntimeMessage: handleRuntimeMessage,
    _clearMemoryCache: function () { memoryCache.clear(); },
  };

  root.CaibaoCtBackground = exported;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
})(typeof globalThis !== "undefined" ? globalThis : self);

  // ---------------------------------------------------------------------------
  // 3. Shadow DOM 右上角悬浮风险指示灯与 416px 排雷侧边栏 (content.js)
  // ---------------------------------------------------------------------------
/**
 * 财报CT · A股看盘排雷侧边栏 — Content Script (Shadow DOM 悬浮风险指示灯 + 滑出式侧边栏)
 * ====================================================================================
 * 注入范围：雪球 (xueqiu.com)、东方财富 (*.eastmoney.com)、新浪期货/新浪财经 (finance.sina.com.cn)
 * 特性：
 *   1. 全隔离 Shadow DOM 渲染：彻底杜绝与看盘网页 K 线图、顶栏菜单的 CSS 污染冲突。
 *   2. 物理三色交通指示灯（红/黄/绿，金融股专属蓝紫标）+ 1 条核心异常预警，右上角零遮挡悬浮，支持上下拖拽记忆与迷你胶囊折叠。
 *   3. 点击悬浮窗丝滑滑出 410px 深度排雷侧边栏（也可一键直跳 caibaoct.com 官网详情页）。
 *   4. 原生兼容 SPA 路由无刷新切股（History pushState / popstate / hashchange 自动重识别）。
 */
/* global chrome */

(function initCaibaoCtContentScript() {
  "use strict";

  if (window.top !== window.self) {
    // 仅在顶层看盘主窗口挂载，不在行情内嵌广告或分时子 iframe 重复悬浮
    return;
  }
  if (window.__CAIBAOCT_COMPANION_MOUNTED__) {
    return;
  }
  window.__CAIBAOCT_COMPANION_MOUNTED__ = true;

  const detector = globalThis.CaibaoCtDetector;
  if (!detector || typeof detector.detectPageTarget !== "function") {
    return;
  }

  const HOST_ID = "caibaoct-companion-shadow-host";

  const state = {
    settings: {
      enabled: true,
      pluginKey: "",
      themeMode: "auto",
      defaultCollapsed: false,
      floatingTopPx: 76,
      clickBehavior: "drawer",
    },
    currentUrl: "",
    currentTarget: null,
    loading: false,
    errorMsg: "",
    requireKeyHint: false,
    data: null,
    collapsed: false,
    drawerOpen: false,
    keyPanelOpen: false,
    requestSeq: 0,
  };

  function escHtml(val) {
    if (val === null || val === undefined) return "";
    return String(val)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fmtSigned(val, suffix) {
    const sfx = suffix === undefined ? "%" : suffix;
    if (val === null || val === undefined || Number.isNaN(Number(val))) return "--";
    const n = Number(val);
    return (n >= 0 ? "+" : "") + n.toFixed(1) + sfx;
  }

  function fmtNum(val, digits, suffix, fallback) {
    if (val === null || val === undefined || Number.isNaN(Number(val))) {
      return fallback || "--";
    }
    return Number(val).toFixed(digits === undefined ? 1 : digits) + (suffix || "");
  }

  function sendBgMessage(payload) {
    return new Promise(function (resolve) {
      if (typeof chrome === "undefined" || !chrome.runtime || !chrome.runtime.sendMessage) {
        resolve({ ok: false, message: "浏览器扩展连接已更新，请刷新当前页面。" });
        return;
      }
      try {
        chrome.runtime.sendMessage(payload, function (resp) {
          if (chrome.runtime.lastError) {
            resolve({
              ok: false,
              message: "扩展后台已升级，请刷新当前看盘页面后继续使用。",
            });
            return;
          }
          resolve(resp || { ok: false, message: "未收到后台响应" });
        });
      } catch (_err) {
        resolve({ ok: false, message: "扩展上下文已失效，请刷新当前页面。" });
      }
    });
  }

  function resolveEffectiveTheme() {
    const mode = (state.settings && state.settings.themeMode) || "auto";
    if (mode === "dark" || mode === "light") return mode;
    // 自动跟随系统深色模式或雪球/东财夜间页面背景
    if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
      return "dark";
    }
    try {
      const docCls = (document.documentElement.className + " " + (document.body ? document.body.className : "")).toLowerCase();
      if (docCls.includes("dark") || docCls.includes("night")) return "dark";
    } catch (_e) {
      // ignore
    }
    return "light";
  }

  const SHADOW_STYLES = `
    :host {
      all: initial;
      position: fixed;
      inset: 0;
      z-index: 2147483640;
      pointer-events: none;
      font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Segoe UI", sans-serif;
    }

    .ct-root {
      --ct-bg: rgba(255, 255, 255, 0.97);
      --ct-bg-solid: #FFFFFF;
      --ct-bg-subtle: #F8FAFC;
      --ct-bg-muted: #F1F5F9;
      --ct-border: #E2E8F0;
      --ct-border-strong: #CBD5E1;
      --ct-text: #0F172A;
      --ct-text-sec: #334155;
      --ct-text-muted: #64748B;
      --ct-brand: #0F4C81;
      --ct-brand-accent: #0284C7;
      --ct-brand-soft: #F0F9FF;
      --ct-brand-border: #BAE6FD;

      --ct-red: #EF4444;
      --ct-red-text: #B91C1C;
      --ct-red-bg: #FEF2F2;
      --ct-red-border: #FECACA;

      --ct-yellow: #F59E0B;
      --ct-yellow-text: #B45309;
      --ct-yellow-bg: #FFFBEB;
      --ct-yellow-border: #FDE68A;

      --ct-green: #10B981;
      --ct-green-text: #047857;
      --ct-green-bg: #ECFDF5;
      --ct-green-border: #A7F3D0;

      --ct-indigo: #6366F1;
      --ct-indigo-text: #4338CA;
      --ct-indigo-bg: #EEF2FF;
      --ct-indigo-border: #C7D2FE;

      --ct-shadow: 0 12px 32px rgba(15, 23, 42, 0.14), 0 2px 6px rgba(15, 23, 42, 0.06);
      --ct-drawer-shadow: -12px 0 40px rgba(15, 23, 42, 0.22);
      color: var(--ct-text);
      font-size: 13px;
      line-height: 1.5;
      box-sizing: border-box;
    }

    .ct-root[data-theme="dark"] {
      --ct-bg: rgba(13, 27, 46, 0.96);
      --ct-bg-solid: #0D1B2E;
      --ct-bg-subtle: #112238;
      --ct-bg-muted: #172D49;
      --ct-border: #1E3654;
      --ct-border-strong: #2A4A73;
      --ct-text: #F1F5F9;
      --ct-text-sec: #CBD5E1;
      --ct-text-muted: #94A3B8;
      --ct-brand: #38BDF8;
      --ct-brand-accent: #38BDF8;
      --ct-brand-soft: rgba(2, 132, 199, 0.18);
      --ct-brand-border: rgba(56, 189, 248, 0.36);

      --ct-red: #F87171;
      --ct-red-text: #FCA5A5;
      --ct-red-bg: rgba(220, 38, 38, 0.18);
      --ct-red-border: rgba(248, 113, 113, 0.40);

      --ct-yellow: #FBBF24;
      --ct-yellow-text: #FCD34D;
      --ct-yellow-bg: rgba(217, 119, 6, 0.18);
      --ct-yellow-border: rgba(251, 191, 36, 0.38);

      --ct-green: #34D399;
      --ct-green-text: #6EE7B7;
      --ct-green-bg: rgba(16, 185, 129, 0.18);
      --ct-green-border: rgba(52, 211, 153, 0.36);

      --ct-indigo: #818CF8;
      --ct-indigo-text: #C7D2FE;
      --ct-indigo-bg: rgba(99, 102, 241, 0.18);
      --ct-indigo-border: rgba(129, 140, 248, 0.38);

      --ct-shadow: 0 14px 36px rgba(2, 6, 23, 0.55), 0 0 0 1px rgba(56, 189, 248, 0.12);
      --ct-drawer-shadow: -16px 0 48px rgba(2, 6, 23, 0.72);
    }

    .ct-root *, .ct-root *::before, .ct-root *::after {
      box-sizing: border-box;
    }

    /* ==================== 右上角悬浮风险指示灯卡片 ==================== */
    .ct-float-wrap {
      position: fixed;
      right: 16px;
      top: 76px;
      pointer-events: auto;
      z-index: 2147483641;
      transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.2s ease;
    }

    .ct-float-card {
      width: 332px;
      background: var(--ct-bg);
      -webkit-backdrop-filter: blur(12px);
      backdrop-filter: blur(12px);
      border: 1px solid var(--ct-border);
      border-radius: 14px;
      box-shadow: var(--ct-shadow);
      overflow: hidden;
      transition: border-color 0.2s ease, box-shadow 0.2s ease;
    }

    .ct-float-card[data-lamp="red"] {
      border-color: var(--ct-red-border);
    }
    .ct-float-card[data-lamp="yellow"] {
      border-color: var(--ct-yellow-border);
    }
    .ct-float-card[data-lamp="green"] {
      border-color: var(--ct-green-border);
    }
    .ct-float-card[data-lamp="indigo"] {
      border-color: var(--ct-indigo-border);
    }

    .ct-float-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px 10px 7px 11px;
      background: linear-gradient(90deg, rgba(15, 76, 129, 0.08), transparent);
      border-bottom: 1px solid var(--ct-border);
      gap: 6px;
    }

    .ct-brand-row {
      display: flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
      flex: 1;
    }

    .ct-drag-handle {
      cursor: grab;
      color: var(--ct-text-muted);
      font-size: 12px;
      padding: 1px 3px;
      border-radius: 4px;
      user-select: none;
      line-height: 1;
    }
    .ct-drag-handle:hover {
      background: var(--ct-bg-muted);
      color: var(--ct-text);
    }

    .ct-logo-dot {
      width: 18px;
      height: 18px;
      border-radius: 5px;
      background: linear-gradient(135deg, #0B2545, #0284C7);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .ct-target-title {
      font-weight: 700;
      font-size: 13px;
      color: var(--ct-text);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .ct-target-code {
      font-size: 11px;
      color: var(--ct-text-muted);
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      flex-shrink: 0;
    }

    .ct-top-actions {
      display: flex;
      align-items: center;
      gap: 3px;
      flex-shrink: 0;
    }

    .ct-icon-btn {
      appearance: none;
      border: none;
      background: transparent;
      color: var(--ct-text-muted);
      width: 22px;
      height: 22px;
      border-radius: 6px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 13px;
      padding: 0;
      transition: background 0.15s ease, color 0.15s ease;
    }
    .ct-icon-btn:hover {
      background: var(--ct-bg-muted);
      color: var(--ct-text);
    }

    .ct-float-body {
      display: flex;
      align-items: stretch;
      gap: 10px;
      padding: 10px 12px;
      cursor: pointer;
      transition: background 0.15s ease;
    }
    .ct-float-body:hover {
      background: var(--ct-bg-subtle);
    }

    /* 物理三灯交通信号灯槽 (红 / 黄 / 绿) */
    .ct-traffic-housing {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 5px;
      padding: 6px 5px;
      background: #0B192C;
      border-radius: 999px;
      border: 1px solid rgba(148, 163, 184, 0.28);
      flex-shrink: 0;
      align-self: center;
    }

    .ct-led {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: rgba(148, 163, 184, 0.22);
      transition: all 0.2s ease;
    }

    .ct-led.is-red-on {
      background: #EF4444;
      box-shadow: 0 0 8px #EF4444, 0 0 14px rgba(239, 68, 68, 0.7);
      animation: ctPulseRed 1.8s infinite ease-in-out;
    }
    .ct-led.is-yellow-on {
      background: #F59E0B;
      box-shadow: 0 0 8px #F59E0B, 0 0 13px rgba(245, 158, 11, 0.6);
    }
    .ct-led.is-green-on {
      background: #10B981;
      box-shadow: 0 0 8px #10B981, 0 0 13px rgba(16, 185, 129, 0.55);
    }
    .ct-led.is-indigo-on {
      background: #818CF8;
      box-shadow: 0 0 8px #818CF8, 0 0 12px rgba(129, 140, 248, 0.55);
    }

    @keyframes ctPulseRed {
      0%, 100% { transform: scale(1); opacity: 1; }
      50% { transform: scale(1.16); opacity: 0.82; }
    }

    .ct-signal-main {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    .ct-signal-header {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }

    .ct-lamp-badge {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 1px 8px;
      border-radius: 999px;
      font-size: 11.5px;
      font-weight: 700;
      border: 1px solid transparent;
    }
    .ct-lamp-badge[data-lamp="red"] {
      background: var(--ct-red-bg);
      color: var(--ct-red-text);
      border-color: var(--ct-red-border);
    }
    .ct-lamp-badge[data-lamp="yellow"] {
      background: var(--ct-yellow-bg);
      color: var(--ct-yellow-text);
      border-color: var(--ct-yellow-border);
    }
    .ct-lamp-badge[data-lamp="green"] {
      background: var(--ct-green-bg);
      color: var(--ct-green-text);
      border-color: var(--ct-green-border);
    }
    .ct-lamp-badge[data-lamp="indigo"] {
      background: var(--ct-indigo-bg);
      color: var(--ct-indigo-text);
      border-color: var(--ct-indigo-border);
    }

    .ct-metric-tag {
      font-size: 11.5px;
      font-weight: 600;
      color: var(--ct-text-sec);
      background: var(--ct-bg-muted);
      padding: 1px 7px;
      border-radius: 6px;
    }

    .ct-core-warning {
      font-size: 12px;
      line-height: 1.48;
      color: var(--ct-text-sec);
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
      word-break: break-word;
    }

    .ct-float-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 6px 11px;
      border-top: 1px solid var(--ct-border);
      background: var(--ct-bg-subtle);
      font-size: 11.5px;
    }

    .ct-link-btn {
      appearance: none;
      border: none;
      background: none;
      color: var(--ct-brand-accent);
      font-weight: 600;
      font-size: 11.5px;
      cursor: pointer;
      padding: 2px 4px;
      border-radius: 4px;
      text-decoration: none;
      display: inline-flex;
      align-items: center;
      gap: 3px;
    }
    .ct-link-btn:hover {
      background: var(--ct-brand-soft);
    }

    .ct-ext-link {
      color: var(--ct-text-muted);
      text-decoration: none;
      font-size: 11px;
      padding: 2px 5px;
      border-radius: 4px;
      transition: color 0.15s ease, background 0.15s ease;
    }
    .ct-ext-link:hover {
      color: var(--ct-brand-accent);
      background: var(--ct-brand-soft);
    }

    /* 折叠态迷你指示灯胶囊 */
    .ct-mini-pill {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 6px 11px 6px 9px;
      background: var(--ct-bg);
      -webkit-backdrop-filter: blur(12px);
      backdrop-filter: blur(12px);
      border: 1px solid var(--ct-border-strong);
      border-radius: 999px;
      box-shadow: var(--ct-shadow);
      cursor: pointer;
      user-select: none;
      font-size: 12px;
      font-weight: 600;
      color: var(--ct-text);
      transition: transform 0.15s ease;
    }
    .ct-mini-pill:hover {
      transform: translateX(-2px);
    }
    .ct-mini-pill[data-lamp="red"] { border-color: var(--ct-red-border); }
    .ct-mini-pill[data-lamp="yellow"] { border-color: var(--ct-yellow-border); }
    .ct-mini-pill[data-lamp="green"] { border-color: var(--ct-green-border); }

    .ct-mini-dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      flex-shrink: 0;
    }
    .ct-mini-dot[data-lamp="red"] {
      background: #EF4444;
      box-shadow: 0 0 8px #EF4444;
      animation: ctPulseRed 1.8s infinite ease-in-out;
    }
    .ct-mini-dot[data-lamp="yellow"] {
      background: #F59E0B;
      box-shadow: 0 0 7px #F59E0B;
    }
    .ct-mini-dot[data-lamp="green"] {
      background: #10B981;
      box-shadow: 0 0 7px #10B981;
    }
    .ct-mini-dot[data-lamp="indigo"] {
      background: #6366F1;
      box-shadow: 0 0 7px #6366F1;
    }

    /* ==================== 右侧滑出式深度排雷侧边栏 ==================== */
    .ct-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.28);
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.24s ease;
      z-index: 2147483642;
    }
    .ct-backdrop.is-open {
      opacity: 1;
      pointer-events: auto;
    }

    .ct-drawer {
      position: fixed;
      top: 0;
      right: 0;
      bottom: 0;
      width: 416px;
      max-width: 94vw;
      background: var(--ct-bg-solid);
      border-left: 1px solid var(--ct-border);
      box-shadow: var(--ct-drawer-shadow);
      transform: translateX(104%);
      transition: transform 0.28s cubic-bezier(0.16, 1, 0.3, 1);
      pointer-events: auto;
      z-index: 2147483643;
      display: flex;
      flex-direction: column;
    }
    .ct-drawer.is-open {
      transform: translateX(0);
    }

    .ct-drawer-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 13px 16px;
      border-bottom: 1px solid var(--ct-border);
      background: var(--ct-bg-subtle);
      flex-shrink: 0;
    }

    .ct-drawer-brand {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .ct-drawer-brand-title {
      font-size: 14px;
      font-weight: 800;
      color: var(--ct-text);
      letter-spacing: 0.2px;
    }
    .ct-drawer-brand-sub {
      font-size: 11px;
      color: var(--ct-text-muted);
    }

    .ct-drawer-controls {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .ct-pill-btn {
      appearance: none;
      border: 1px solid var(--ct-border);
      background: var(--ct-bg-solid);
      color: var(--ct-text-sec);
      font-size: 11.5px;
      font-weight: 600;
      padding: 4px 9px;
      border-radius: 7px;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .ct-pill-btn:hover {
      border-color: var(--ct-brand-border);
      color: var(--ct-brand-accent);
      background: var(--ct-brand-soft);
    }

    .ct-drawer-scroll {
      flex: 1;
      overflow-y: auto;
      padding: 14px 16px 20px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .ct-section-card {
      border: 1px solid var(--ct-border);
      border-radius: 12px;
      padding: 12px 13px;
      background: var(--ct-bg-solid);
    }
    .ct-section-card.is-hero[data-lamp="red"] {
      background: var(--ct-red-bg);
      border-color: var(--ct-red-border);
    }
    .ct-section-card.is-hero[data-lamp="yellow"] {
      background: var(--ct-yellow-bg);
      border-color: var(--ct-yellow-border);
    }
    .ct-section-card.is-hero[data-lamp="green"] {
      background: var(--ct-green-bg);
      border-color: var(--ct-green-border);
    }
    .ct-section-card.is-hero[data-lamp="indigo"] {
      background: var(--ct-indigo-bg);
      border-color: var(--ct-indigo-border);
    }

    .ct-hero-top {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 8px;
    }

    .ct-hero-name {
      font-size: 17px;
      font-weight: 800;
      color: var(--ct-text);
      line-height: 1.25;
    }
    .ct-hero-meta {
      font-size: 11.5px;
      color: var(--ct-text-muted);
      margin-top: 3px;
    }

    .ct-hero-conclusion {
      font-size: 13px;
      font-weight: 600;
      color: var(--ct-text);
      line-height: 1.52;
      margin-top: 6px;
    }
    .ct-hero-basis {
      font-size: 11.5px;
      color: var(--ct-text-sec);
      margin-top: 5px;
      line-height: 1.45;
    }

    .ct-seal-strip {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 9px;
      padding-top: 8px;
      border-top: 1px dashed var(--ct-border-strong);
      font-size: 11px;
      color: var(--ct-text-sec);
    }
    .ct-seal-chip {
      background: var(--ct-bg-solid);
      border: 1px solid var(--ct-border);
      border-radius: 6px;
      padding: 2px 7px;
      font-weight: 600;
    }

    .ct-sec-title {
      font-size: 12.5px;
      font-weight: 700;
      color: var(--ct-text);
      margin: 0 0 8px 0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }

    .ct-dual-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
      margin-bottom: 8px;
    }

    .ct-stat-box {
      background: var(--ct-bg-subtle);
      border: 1px solid var(--ct-border);
      border-radius: 9px;
      padding: 8px 10px;
    }
    .ct-stat-label {
      font-size: 11px;
      color: var(--ct-text-muted);
    }
    .ct-stat-val {
      font-size: 15px;
      font-weight: 800;
      color: var(--ct-text);
      margin-top: 2px;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }
    .ct-stat-sub {
      font-size: 10.5px;
      color: var(--ct-text-muted);
      margin-top: 2px;
      line-height: 1.35;
    }

    .ct-radar-bars {
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin-top: 8px;
    }
    .ct-bar-row {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 11.5px;
    }
    .ct-bar-label {
      width: 56px;
      color: var(--ct-text-sec);
      flex-shrink: 0;
    }
    .ct-bar-track {
      flex: 1;
      height: 7px;
      background: var(--ct-bg-muted);
      border-radius: 999px;
      overflow: hidden;
    }
    .ct-bar-fill {
      height: 100%;
      background: linear-gradient(90deg, #0F4C81, #0284C7);
      border-radius: 999px;
    }
    .ct-bar-num {
      width: 28px;
      text-align: right;
      font-family: ui-monospace, SFMono-Regular, monospace;
      font-size: 11px;
      color: var(--ct-text-muted);
    }

    .ct-point-list {
      display: flex;
      flex-direction: column;
      gap: 7px;
    }
    .ct-point-item {
      padding: 8px 10px;
      border-radius: 8px;
      background: var(--ct-bg-subtle);
      border-left: 3px solid var(--ct-brand-accent);
      font-size: 12px;
      line-height: 1.48;
      color: var(--ct-text-sec);
    }
    .ct-point-item.is-risk {
      border-left-color: var(--ct-yellow);
      background: var(--ct-yellow-bg);
    }
    .ct-point-item.is-danger {
      border-left-color: var(--ct-red);
      background: var(--ct-red-bg);
    }

    .ct-point-tag {
      display: inline-block;
      font-size: 10.5px;
      font-weight: 700;
      padding: 1px 6px;
      border-radius: 4px;
      background: var(--ct-bg-muted);
      color: var(--ct-text);
      margin-right: 5px;
    }

    .ct-kv-list {
      display: flex;
      flex-direction: column;
      gap: 6px;
      font-size: 12px;
      color: var(--ct-text-sec);
    }
    .ct-kv-item strong {
      color: var(--ct-text);
    }

    .ct-guide-box {
      background: var(--ct-brand-soft);
      border: 1px solid var(--ct-brand-border);
      border-radius: 10px;
      padding: 11px 12px;
      font-size: 12px;
      color: var(--ct-text-sec);
    }

    .ct-key-box {
      background: var(--ct-bg-subtle);
      border: 1px solid var(--ct-brand-border);
      border-radius: 10px;
      padding: 11px 12px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .ct-input-row {
      display: flex;
      gap: 6px;
    }
    .ct-text-input {
      flex: 1;
      border: 1px solid var(--ct-border-strong);
      background: var(--ct-bg-solid);
      color: var(--ct-text);
      border-radius: 7px;
      padding: 6px 9px;
      font-size: 12px;
      outline: none;
    }
    .ct-text-input:focus {
      border-color: var(--ct-brand-accent);
    }

    .ct-drawer-footer {
      padding: 11px 16px;
      border-top: 1px solid var(--ct-border);
      background: var(--ct-bg-subtle);
      display: flex;
      flex-direction: column;
      gap: 8px;
      flex-shrink: 0;
    }

    .ct-cta-row {
      display: flex;
      gap: 8px;
    }

    .ct-btn-primary {
      flex: 1.25;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      padding: 9px 12px;
      border-radius: 9px;
      background: linear-gradient(135deg, #0F4C81, #0284C7);
      color: #FFFFFF;
      font-weight: 700;
      font-size: 12.5px;
      text-decoration: none;
      border: none;
      cursor: pointer;
      transition: opacity 0.15s ease;
    }
    .ct-btn-primary:hover {
      opacity: 0.92;
    }

    .ct-btn-secondary {
      flex: 1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      padding: 9px 10px;
      border-radius: 9px;
      background: var(--ct-bg-solid);
      color: var(--ct-text);
      font-weight: 600;
      font-size: 12px;
      text-decoration: none;
      border: 1px solid var(--ct-border-strong);
      cursor: pointer;
    }
    .ct-btn-secondary:hover {
      border-color: var(--ct-brand-accent);
      color: var(--ct-brand-accent);
    }

    .ct-legal-note {
      font-size: 10.5px;
      color: var(--ct-text-muted);
      line-height: 1.4;
    }
  `;

  let shadowHost = null;
  let shadowRoot = null;
  let rootContainer = null;

  function ensureShadowDom() {
    if (shadowHost && document.documentElement.contains(shadowHost)) {
      return;
    }
    const existing = document.getElementById(HOST_ID);
    if (existing) existing.remove();

    shadowHost = document.createElement("div");
    shadowHost.id = HOST_ID;
    shadowRoot = shadowHost.attachShadow({ mode: "open" });

    const styleEl = document.createElement("style");
    styleEl.textContent = SHADOW_STYLES;
    shadowRoot.appendChild(styleEl);

    rootContainer = document.createElement("div");
    rootContainer.className = "ct-root";
    shadowRoot.appendChild(rootContainer);

    rootContainer.addEventListener("click", handleShadowClick);
    document.documentElement.appendChild(shadowHost);
  }

  function unmountShadowDom() {
    if (shadowHost && shadowHost.parentNode) {
      shadowHost.parentNode.removeChild(shadowHost);
    }
    shadowHost = null;
    shadowRoot = null;
    rootContainer = null;
  }

  function renderLogoSvg() {
    return (
      '<span class="ct-logo-dot" aria-hidden="true">' +
      '<svg width="13" height="13" viewBox="0 0 64 64" fill="none">' +
      '<circle cx="32" cy="32" r="21" stroke="#7DD3FC" stroke-width="5" stroke-dasharray="22 8"/>' +
      '<path d="M16 32H25L29 22L35 42L39 32H48" stroke="#FFFFFF" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>' +
      "</svg></span>"
    );
  }

  function renderTrafficLightHtml(lamp) {
    const redCls = lamp === "red" ? "ct-led is-red-on" : "ct-led";
    const yelCls = lamp === "yellow" ? "ct-led is-yellow-on" : "ct-led";
    const grnCls =
      lamp === "green"
        ? "ct-led is-green-on"
        : lamp === "indigo"
        ? "ct-led is-indigo-on"
        : "ct-led";

    return (
      '<div class="ct-traffic-housing" title="CT 风险指示灯（红=高危硬红线 / 黄=观察或承压 / 绿=稳健平稳）">' +
      '<span class="' + redCls + '"></span>' +
      '<span class="' + yelCls + '"></span>' +
      '<span class="' + grnCls + '"></span>' +
      "</div>"
    );
  }

  function renderFloatingWidgetHtml() {
    if (!state.settings.enabled || !state.currentTarget) {
      return "";
    }

    const topPx = Math.max(12, Math.min(window.innerHeight - 80, Number(state.settings.floatingTopPx) || 76));
    const t = state.currentTarget;
    const fallbackTitle = t.kind === "futures" ? t.varietyName + "期货" : "A股 " + (t.symbol || "");
    const fallbackCode = t.kind === "futures" ? t.contract : t.tsCode || t.symbol || "";

    if (state.loading && !state.data) {
      return (
        '<div class="ct-float-wrap" style="top:' + topPx + 'px">' +
        '<div class="ct-mini-pill" data-lamp="green">' +
        renderLogoSvg() +
        "<span>财报CT 正在扫描 " + escHtml(fallbackTitle) + "...</span>" +
        "</div></div>"
      );
    }

    if (state.errorMsg && !state.data) {
      return (
        '<div class="ct-float-wrap" style="top:' + topPx + 'px">' +
        '<div class="ct-float-card" data-lamp="yellow">' +
        '<div class="ct-float-top">' +
        '<div class="ct-brand-row">' +
        '<span class="ct-drag-handle" data-ct-drag="1" title="上下拖动调整悬浮位置">⋮⋮</span>' +
        renderLogoSvg() +
        '<span class="ct-target-title">财报CT · ' + escHtml(fallbackTitle) + "</span>" +
        "</div>" +
        '<div class="ct-top-actions">' +
        '<button class="ct-icon-btn" data-ct-action="collapse" title="收起为迷你胶囊">—</button>' +
        "</div></div>" +
        '<div class="ct-float-body" data-ct-action="retry">' +
        '<div class="ct-signal-main">' +
        '<div class="ct-core-warning">' + escHtml(state.errorMsg) + "</div>" +
        "</div></div>" +
        '<div class="ct-float-footer">' +
        '<button class="ct-link-btn" data-ct-action="retry">↻ 点击重试</button>' +
        (state.requireKeyHint
          ? '<button class="ct-link-btn" data-ct-action="open-drawer-key">🔑 填入免费Key</button>'
          : '<a class="ct-ext-link" href="https://caibaoct.com" target="_blank" rel="noopener noreferrer">官网直查 ↗</a>') +
        "</div></div></div>"
      );
    }

    const d = state.data;
    if (!d) return "";

    const titleText = d.kind === "futures" ? d.varietyName + "期货" : (d.isSt ? d.name : d.name);
    const codeText = d.kind === "futures" ? d.variety + " · " + d.exchangeName : d.symbol;

    if (state.collapsed) {
      return (
        '<div class="ct-float-wrap" style="top:' + topPx + 'px">' +
        '<div class="ct-mini-pill" data-lamp="' + escHtml(d.lamp) + '" data-ct-action="expand" title="点击展开财报CT排雷预警卡片">' +
        '<span class="ct-mini-dot" data-lamp="' + escHtml(d.lamp) + '"></span>' +
        "<span>CT · " + escHtml(titleText) + "</span>" +
        '<span class="ct-lamp-badge" data-lamp="' + escHtml(d.lamp) + '">' + escHtml(d.signalLabel) + "</span>" +
        "</div></div>"
      );
    }

    const primaryClickAction = state.settings.clickBehavior === "official" ? "open-official" : "open-drawer";
    const primaryCtaLabel =
      state.settings.clickBehavior === "official" ? "打开财报CT官网详情 ↗" : "滑出排雷侧边栏 ▸";

    return (
      '<div class="ct-float-wrap" style="top:' + topPx + 'px">' +
      '<div class="ct-float-card" data-lamp="' + escHtml(d.lamp) + '">' +
      '<div class="ct-float-top">' +
      '<div class="ct-brand-row">' +
      '<span class="ct-drag-handle" data-ct-drag="1" title="按住上下拖动位置">⋮⋮</span>' +
      renderLogoSvg() +
      '<span class="ct-target-title">' + escHtml(titleText) + "</span>" +
      '<span class="ct-target-code">' + escHtml(codeText) + "</span>" +
      "</div>" +
      '<div class="ct-top-actions">' +
      '<button class="ct-icon-btn" data-ct-action="open-drawer" title="展开右侧深度排雷侧边栏">☷</button>' +
      '<button class="ct-icon-btn" data-ct-action="collapse" title="折叠为迷你指示灯">—</button>' +
      "</div></div>" +
      '<div class="ct-float-body" data-ct-action="' + primaryClickAction + '" title="点击查看详细财报CT排雷拆解">' +
      renderTrafficLightHtml(d.lamp) +
      '<div class="ct-signal-main">' +
      '<div class="ct-signal-header">' +
      '<span class="ct-lamp-badge" data-lamp="' + escHtml(d.lamp) + '">' + escHtml(d.signalLabel) + "</span>" +
      '<span class="ct-metric-tag">' + escHtml(d.metricPill) + "</span>" +
      "</div>" +
      '<div class="ct-core-warning">' + escHtml(d.coreWarning) + "</div>" +
      "</div></div>" +
      '<div class="ct-float-footer">' +
      '<button class="ct-link-btn" data-ct-action="' + primaryClickAction + '">' + escHtml(primaryCtaLabel) + "</button>" +
      '<a class="ct-ext-link" href="' + escHtml(d.deepLink) + '" target="_blank" rel="noopener noreferrer">官网看板 ↗</a>' +
      "</div></div></div>"
    );
  }

  function renderKeyConfigBoxHtml() {
    if (!state.keyPanelOpen && !(state.data && state.data.isBriefMode)) {
      return "";
    }
    const hasKey = Boolean((state.settings.pluginKey || "").trim());
    return (
      '<div class="ct-key-box">' +
      '<div style="font-size:12px;font-weight:700;color:var(--ct-text);">🔑 免费投研凭证（X-Plugin-Key）</div>' +
      '<div style="font-size:11.5px;color:var(--ct-text-sec);line-height:1.45;">' +
      (state.data && state.data.isBriefMode && !hasKey
        ? "当前为匿名简版摘要模式；填入免费 X-Plugin-Key 可解锁完整 TTM 现金流、存贷双高、五维评分与 600只/24h 高配额（微信搜公众号「财报CT」回复 Key 即可自动领取）。"
        : "配置免费 X-Plugin-Key 可获独立 600只/24h 高配额与完整财报附注拆解（公众号「财报CT」发送 Key 秒领）。") +
      "</div>" +
      '<div class="ct-input-row">' +
      '<input id="ct-plugin-key-input" class="ct-text-input" type="password" placeholder="粘贴 ctk1.... 凭证（留空保存即清除）" value="' +
      escHtml(state.settings.pluginKey || "") +
      '" />' +
      '<button class="ct-pill-btn" data-ct-action="save-key">保存生效</button>' +
      "</div></div>"
    );
  }

  function renderStockDrawerContentHtml(d) {
    const parts = [];

    // 1. 顶部主结论卡片
    const qoqBadge =
      d.qoqTrend && d.qoqTrend.badge_text
        ? '<span class="ct-metric-tag">' + escHtml(d.qoqTrend.badge_text) + "</span>"
        : "";
    parts.push(
      '<div class="ct-section-card is-hero" data-lamp="' + escHtml(d.lamp) + '">' +
      '<div class="ct-hero-top">' +
      "<div>" +
      '<div class="ct-hero-name">' + escHtml(d.name) + ' <span style="font-weight:500;font-size:13px;color:var(--ct-text-muted);">(' + escHtml(d.tsCode) + ")</span></div>" +
      '<div class="ct-hero-meta">' + escHtml(d.industry) + (d.financialHighlights.reportPeriod ? " · 财报期 " + escHtml(d.financialHighlights.reportPeriod) : "") + "</div>" +
      "</div>" +
      '<div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px;">' +
      '<span class="ct-lamp-badge" data-lamp="' + escHtml(d.lamp) + '">' + escHtml(d.signalLabel) + "</span>" +
      '<span class="ct-metric-tag">' + escHtml(d.metricPill) + "</span>" +
      qoqBadge +
      "</div></div>" +
      '<div class="ct-hero-conclusion">' + escHtml(d.primaryConclusion || d.coreWarning) + "</div>" +
      (d.signalBasisNote ? '<div class="ct-hero-basis">判定依据：' + escHtml(d.signalBasisNote) + "</div>" : "") +
      '<div class="ct-seal-strip">' +
      (d.seals.seq0001Label ? '<span class="ct-seal-chip">🔒 #0001初封(' + escHtml(d.seals.seq0001Date) + ")：" + escHtml(d.seals.seq0001Label) + "</span>" : "") +
      (d.seals.seq0002Label ? '<span class="ct-seal-chip">🛡️ #0002硬红线校准(' + escHtml(d.seals.seq0002Date) + ")：" + escHtml(d.seals.seq0002Label) + "</span>" : "") +
      "</div></div>"
    );

    if (d.keyWarningNotice) {
      parts.push(
        '<div class="ct-point-item is-risk">' + escHtml(d.keyWarningNotice) + "</div>"
      );
    }

    // 2. 封存后高频动态叠加预警
    if (d.liveOverlay && d.liveOverlay.has_overlay_alert && Array.isArray(d.liveOverlay.triggered_events) && d.liveOverlay.triggered_events.length > 0) {
      parts.push(
        '<div class="ct-section-card">' +
        '<div class="ct-sec-title"><span>⚡ 封存后高频动态叠加层</span><span style="font-size:11px;color:var(--ct-text-muted);">截至 ' + escHtml(d.liveOverlay.as_of_date || "") + "</span></div>" +
        '<div class="ct-point-item is-risk">' + escHtml(d.liveOverlay.triggered_events.join("；")) + "</div>" +
        "</div>"
      );
    }

    // 3. 重点风险核查项
    if (d.riskList && d.riskList.length > 0) {
      const itemCls = d.lamp === "red" ? "ct-point-item is-danger" : "ct-point-item is-risk";
      const rows = d.riskList
        .map(function (r) {
          return (
            '<div class="' + itemCls + '">' +
            (r.tag ? '<span class="ct-point-tag">' + escHtml(r.tag) + "</span>" : "") +
            (r.title ? "<strong>" + escHtml(r.title) + "：</strong>" : "") +
            escHtml(r.detail) +
            "</div>"
          );
        })
        .join("");
      parts.push(
        '<div class="ct-section-card">' +
        '<div class="ct-sec-title"><span>🚨 年报重点排雷核查项（' + d.riskList.length + "项）</span></div>" +
        '<div class="ct-point-list">' + rows + "</div></div>"
      );
    }

    // 4. 尾部失速概率参照系 & 五维财务画像
    if (d.scoringApplicable && (d.probabilities.tailPct !== null || d.radar5d)) {
      let probBoxes = "";
      if (d.probabilities.tailPct !== null) {
        probBoxes =
          '<div class="ct-dual-grid">' +
          '<div class="ct-stat-box">' +
          '<div class="ct-stat-label">年报尾部失速风险</div>' +
          '<div class="ct-stat-val">' + fmtNum(d.probabilities.tailPct, 1, "%") + "</div>" +
          '<div class="ct-stat-sub">全A工商均值 ' + fmtNum(d.probabilities.marketAvgTailPct, 1, "%") + "</div>" +
          "</div>" +
          '<div class="ct-stat-box">' +
          '<div class="ct-stat-label">常规平稳缓冲概率</div>' +
          '<div class="ct-stat-val">' + fmtNum(d.probabilities.steadyPct, 1, "%") + "</div>" +
          '<div class="ct-stat-sub">同业均值失速 ' + fmtNum(d.probabilities.sectorAvgTailPct, 1, "%") + "</div>" +
          "</div></div>" +
          (d.probabilities.plainConsequence
            ? '<div style="font-size:11.5px;color:var(--ct-text-sec);margin-bottom:6px;">' + escHtml(d.probabilities.plainConsequence) + "</div>"
            : "");
      }

      let radarHtml = "";
      if (d.radar5d) {
        const dims = [
          ["order", "订单储备"],
          ["quality", "盈利收现"],
          ["safety", "报表安全"],
          ["consensus", "机构跟踪"],
          ["industry", "产业景气"],
        ];
        const barRows = dims
          .map(function (pair) {
            const val = d.radar5d[pair[0]];
            if (val === null || val === undefined || !Number.isFinite(Number(val))) return "";
            const pct = Math.max(4, Math.min(100, Math.round(Number(val))));
            return (
              '<div class="ct-bar-row">' +
              '<span class="ct-bar-label">' + pair[1] + "</span>" +
              '<div class="ct-bar-track"><div class="ct-bar-fill" style="width:' + pct + '%"></div></div>' +
              '<span class="ct-bar-num">' + pct + "</span>" +
              "</div>"
            );
          })
          .join("");
        if (barRows) {
          radarHtml = '<div class="ct-radar-bars">' + barRows + "</div>";
        }
      }

      if (probBoxes || radarHtml) {
        parts.push(
          '<div class="ct-section-card">' +
          '<div class="ct-sec-title"><span>📊 统计排雷分位与五维体检</span></div>' +
          probBoxes +
          radarHtml +
          "</div>"
        );
      }
    }

    // 5. 资产负债表取证、存贷双高去噪与治理硬红线
    if (d.forensics || d.governance || d.analystCoverage) {
      const kvItems = [];
      if (d.forensics) {
        if (d.forensics.cash_quality_status) {
          kvItems.push("<div><strong>跨年TTM收现校准：</strong>" + escHtml(d.forensics.cash_quality_status) + "</div>");
        }
        if (d.forensics.deposit_loan_status) {
          kvItems.push("<div><strong>存贷双高去噪核查：</strong>" + escHtml(d.forensics.deposit_loan_status) + "</div>");
        }
        if (d.forensics.short_debt_coverage) {
          kvItems.push("<div><strong>刚性短债偿付缓冲：</strong>" + escHtml(d.forensics.short_debt_coverage) + "</div>");
        }
      }
      if (d.governance && d.governance.summary_text) {
        kvItems.push("<div><strong>审计意见与治理红线：</strong>" + escHtml(d.governance.summary_text) + "</div>");
      }
      if (d.analystCoverage && d.analystCoverage.status_text) {
        kvItems.push("<div><strong>机构研报跟踪(去噪)：</strong>" + escHtml(d.analystCoverage.status_text) + "</div>");
      }
      if (kvItems.length > 0) {
        parts.push(
          '<div class="ct-section-card">' +
          '<div class="ct-sec-title"><span>🔍 现金流、存贷结构与审计底稿核查</span></div>' +
          '<div class="ct-kv-list">' + kvItems.join("") + "</div></div>"
        );
      }
    }

    // 6. 关联周期期货双口径价差（若该股属于周期制造链）
    if (d.commodityChains && d.commodityChains.length > 0) {
      const chainCards = d.commodityChains
        .map(function (c) {
          const q4 = c.q4_avg_qoq_chg !== undefined && c.q4_avg_qoq_chg !== null ? c.q4_avg_qoq_chg : c.qoq_chg;
          return (
            '<div class="ct-point-item">' +
            "<strong>" + escHtml(c.name) + "（" + escHtml(c.signal) + "）：</strong>" +
            "当季累计均价环比 <strong>" + fmtSigned(q4) + "</strong>（对齐当季利润表） / 近20日即期 <strong>" +
            fmtSigned(c.spot_20d_chg) + "</strong>（传导约 " + escHtml(c.inventory_lag_days || "30–60天") + "）" +
            "</div>"
          );
        })
        .join("");
      parts.push(
        '<div class="ct-section-card">' +
        '<div class="ct-sec-title"><span>⛓️ 关联大宗商品双口径成本传导</span></div>' +
        '<div class="ct-point-list">' + chainCards + "</div></div>"
      );
    }

    // 7. 散户自查公告指南 + 巨潮资讯网法定原公告直达
    const verifySteps =
      d.selfCheckGuide && Array.isArray(d.selfCheckGuide.steps) ? d.selfCheckGuide.steps : [];
    const nextWindow = (d.selfCheckGuide && d.selfCheckGuide.next_catalyst_window) || "";
    if (d.officialVerifyHint || verifySteps.length > 0) {
      parts.push(
        '<div class="ct-guide-box">' +
        '<div style="font-weight:700;color:var(--ct-text);margin-bottom:5px;">📖 官方财报附注核查指引</div>' +
        (d.officialVerifyHint ? '<div style="margin-bottom:6px;">' + escHtml(d.officialVerifyHint) + "</div>" : "") +
        (verifySteps.length > 0 && verifySteps[0] !== d.officialVerifyHint
          ? '<div style="margin-bottom:6px;">• ' + escHtml(verifySteps[0]) + "</div>"
          : "") +
        (nextWindow ? '<div style="font-size:11.5px;color:var(--ct-brand-accent);font-weight:600;margin-bottom:8px;">⏰ ' + escHtml(nextWindow) + "</div>" : "") +
        '<a class="ct-link-btn" href="' + escHtml(d.cninfoUrl) + '" target="_blank" rel="noopener noreferrer">📄 前往巨潮资讯网查阅该司法定原公告 ↗</a>' +
        "</div>"
      );
    }

    // 8. 报表未见异常项
    if (d.normalList && d.normalList.length > 0) {
      const normHtml = d.normalList
        .slice(0, 3)
        .map(function (n) {
          return (
            '<div class="ct-point-item">' +
            (n.tag ? '<span class="ct-point-tag">' + escHtml(n.tag) + "</span>" : "") +
            (n.title ? "<strong>" + escHtml(n.title) + "：</strong>" : "") +
            escHtml(n.detail) +
            "</div>"
          );
        })
        .join("");
      parts.push(
        '<div class="ct-section-card">' +
        '<div class="ct-sec-title"><span>✅ 报表未见异常科目</span></div>' +
        '<div class="ct-point-list">' + normHtml + "</div></div>"
      );
    }

    parts.push(renderKeyConfigBoxHtml());
    return parts.join("");
  }

  function renderFuturesDrawerContentHtml(d) {
    const parts = [];
    const pc = d.primaryChain;

    // 1. 期货品种映射产业链主结论
    parts.push(
      '<div class="ct-section-card is-hero" data-lamp="' + escHtml(d.lamp) + '">' +
      '<div class="ct-hero-top">' +
      "<div>" +
      '<div class="ct-hero-name">' + escHtml(d.varietyName) + "期货 (" + escHtml(d.variety) + ")</div>" +
      '<div class="ct-hero-meta">' + escHtml(d.exchangeName) + " · " + escHtml(d.role) + (d.futuresAsOfDate ? " · 结算截至 " + escHtml(d.futuresAsOfDate) : "") + "</div>" +
      "</div>" +
      '<div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px;">' +
      '<span class="ct-lamp-badge" data-lamp="' + escHtml(d.lamp) + '">' + escHtml(d.signalLabel) + "</span>" +
      '<span class="ct-metric-tag">' + escHtml(d.metricPill) + "</span>" +
      "</div></div>" +
      '<div class="ct-hero-conclusion">' + escHtml(pc ? pc.name : "周期制造产业链双口径价差雷达") + "</div>" +
      '<div class="ct-hero-basis">' + escHtml(pc && pc.accounting_lag_note ? pc.accounting_lag_note : d.coreWarning) + "</div>" +
      "</div>"
    );

    // 2. 库存成本会计时滞双口径对照卡
    if (pc) {
      const q4Val = pc.q4_avg_qoq_chg !== undefined && pc.q4_avg_qoq_chg !== null ? pc.q4_avg_qoq_chg : pc.qoq_chg;
      parts.push(
        '<div class="ct-section-card">' +
        '<div class="ct-sec-title"><span>⚖️ 库存会计时滞双口径拆解</span><span style="font-size:11px;color:var(--ct-text-muted);">周转时滞 ' + escHtml(pc.inventory_lag_days || "30–60天") + "</span></div>" +
        '<div class="ct-dual-grid">' +
        '<div class="ct-stat-box">' +
        '<div class="ct-stat-label">当季累计均价环比</div>' +
        '<div class="ct-stat-val">' + fmtSigned(q4Val) + "</div>" +
        '<div class="ct-stat-sub">对齐当季利润表与期末存货跌价测试</div>' +
        "</div>" +
        '<div class="ct-stat-box">' +
        '<div class="ct-stat-label">近20日即期边际脉冲</div>' +
        '<div class="ct-stat-val">' + fmtSigned(pc.spot_20d_chg) + "</div>" +
        '<div class="ct-stat-sub">经库存周转传导至下一季毛利端</div>' +
        "</div></div>" +
        '<div style="font-size:11.5px;color:var(--ct-text-sec);line-height:1.45;">同比基数变动：<strong>' +
        fmtSigned(pc.yoy_chg) +
        "</strong> · " +
        escHtml(d.accountingLagMethodology) +
        "</div></div>"
      );
    }

    // 3. 跨产业链联动（若同一品种涉及多条上下游加工链，如焦煤/纯碱/沪铜）
    if (d.matchedChains && d.matchedChains.length > 1) {
      const extraChains = d.matchedChains
        .slice(1)
        .map(function (c) {
          const q4 = c.q4_avg_qoq_chg !== undefined && c.q4_avg_qoq_chg !== null ? c.q4_avg_qoq_chg : c.qoq_chg;
          return (
            '<div class="ct-point-item">' +
            "<strong>" + escHtml(c.name) + "【" + escHtml(c.signal) + "】：</strong>" +
            "当季均价环比 <strong>" + fmtSigned(q4) + "</strong> / 近20日即期 <strong>" + fmtSigned(c.spot_20d_chg) + "</strong>（时滞 " + escHtml(c.inventory_lag_days || "--") + "）" +
            "</div>"
          );
        })
        .join("");
      parts.push(
        '<div class="ct-section-card">' +
        '<div class="ct-sec-title"><span>🔗 上下游交叉关联产业链</span></div>' +
        '<div class="ct-point-list">' + extraChains + "</div></div>"
      );
    }

    // 4. 映射 A 股申万一级行业风险排雷分布
    if (d.linkedSectors && d.linkedSectors.length > 0) {
      const secCards = d.linkedSectors
        .map(function (s) {
          const trapUrl =
            "https://caibaoct.com/?pool=white_horse_trap&sector=" + encodeURIComponent(s.sw_l1_name);
          const redUrl =
            "https://caibaoct.com/?pool=redline&sector=" + encodeURIComponent(s.sw_l1_name);
          return (
            '<div class="ct-point-item" style="display:flex;flex-direction:column;gap:5px;">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;">' +
            "<strong>申万 · " + escHtml(s.sw_l1_name) + "（" + escHtml(s.stock_count) + "家A股）</strong>" +
            '<span style="font-size:11px;color:var(--ct-text-muted);">均分 ' +
            (s.avg_health !== null ? Math.round(s.avg_health) : "--") +
            " | 均值失速 " +
            fmtNum(s.avg_p_tail, 1, "%") +
            "</span></div>" +
            '<div style="font-size:11.5px;color:var(--ct-text-sec);">' +
            "硬红线高危 <strong>" + escHtml(s.high_risk_count) + "</strong> 家 · " +
            "高预期背离 <strong>" + escHtml(s.trap_count) + "</strong> 家 · " +
            "研报特质断更 <strong>" + escHtml(s.silent_drop_count) + "</strong> 家" +
            "</div>" +
            '<div style="display:flex;gap:10px;margin-top:2px;">' +
            '<a class="ct-link-btn" href="' + escHtml(trapUrl) + '" target="_blank" rel="noopener noreferrer">排查高预期背离股 ↗</a>' +
            '<a class="ct-link-btn" href="' + escHtml(redUrl) + '" target="_blank" rel="noopener noreferrer">排查硬红线股 ↗</a>' +
            "</div></div>"
          );
        })
        .join("");

      parts.push(
        '<div class="ct-section-card">' +
        '<div class="ct-sec-title"><span>🏭 映射A股板块财报排雷分布</span></div>' +
        '<div class="ct-point-list">' + secCards + "</div></div>"
      );
    }

    parts.push(renderKeyConfigBoxHtml());
    return parts.join("");
  }

  function renderDrawerHtml() {
    const d = state.data;
    const isOpen = Boolean(state.drawerOpen && d);
    const backdropCls = isOpen ? "ct-backdrop is-open" : "ct-backdrop";
    const drawerCls = isOpen ? "ct-drawer is-open" : "ct-drawer";

    if (!d) {
      return '<div class="ct-backdrop"></div><aside class="ct-drawer"></aside>';
    }

    const bodyContent =
      d.kind === "futures" ? renderFuturesDrawerContentHtml(d) : renderStockDrawerContentHtml(d);
    const primaryOfficialUrl = d.deepLink || "https://caibaoct.com";
    const primaryBtnText =
      d.kind === "futures" ? "打开九大期货与行业全景雷达 ↗" : "打开官网完整五维CT与封条验真 ↗";

    return (
      '<div class="' + backdropCls + '" data-ct-action="close-drawer"></div>' +
      '<aside class="' + drawerCls + '" aria-label="财报CT排雷侧边栏">' +
      '<div class="ct-drawer-header">' +
      '<div class="ct-drawer-brand">' +
      renderLogoSvg() +
      "<div>" +
      '<div class="ct-drawer-brand-title">财报CT · 看盘排雷侧边栏</div>' +
      '<div class="ct-drawer-brand-sub">caibaoct.com · 纯客观排雷减法 · 绝不荐股</div>' +
      "</div></div>" +
      '<div class="ct-drawer-controls">' +
      '<button class="ct-pill-btn" data-ct-action="toggle-key-panel" title="配置免费 X-Plugin-Key">🔑 Key</button>' +
      '<button class="ct-pill-btn" data-ct-action="toggle-theme" title="切换日间/夜间主题">◐ 主题</button>' +
      '<button class="ct-icon-btn" data-ct-action="close-drawer" title="关闭侧边栏 (Esc)" style="font-size:16px;">✕</button>' +
      "</div></div>" +
      '<div class="ct-drawer-scroll">' +
      bodyContent +
      "</div>" +
      '<div class="ct-drawer-footer">' +
      '<div class="ct-cta-row">' +
      '<a class="ct-btn-primary" href="' + escHtml(primaryOfficialUrl) + '" target="_blank" rel="noopener noreferrer">' + escHtml(primaryBtnText) + "</a>" +
      '<a class="ct-btn-secondary" href="https://caibaoct.com/" target="_blank" rel="noopener noreferrer">多股批量排雷 ↗</a>' +
      "</div>" +
      '<div class="ct-legal-note">' + escHtml(d.legalAnchor) + "</div>" +
      "</div></aside>"
    );
  }

  function renderAll() {
    if (!state.settings.enabled || !state.currentTarget) {
      unmountShadowDom();
      return;
    }
    ensureShadowDom();
    if (!rootContainer) return;

    rootContainer.setAttribute("data-theme", resolveEffectiveTheme());
    rootContainer.innerHTML = renderFloatingWidgetHtml() + renderDrawerHtml();
    bindDragHandle();
  }

  function bindDragHandle() {
    if (!rootContainer) return;
    const handle = rootContainer.querySelector("[data-ct-drag]");
    const wrap = rootContainer.querySelector(".ct-float-wrap");
    if (!handle || !wrap) return;

    handle.addEventListener("mousedown", function (e) {
      e.preventDefault();
      e.stopPropagation();
      const startY = e.clientY;
      const startTop = Number(state.settings.floatingTopPx) || 76;

      function onMove(ev) {
        const nextTop = Math.max(12, Math.min(window.innerHeight - 90, startTop + (ev.clientY - startY)));
        state.settings.floatingTopPx = nextTop;
        wrap.style.top = nextTop + "px";
      }

      function onUp() {
        window.removeEventListener("mousemove", onMove, true);
        window.removeEventListener("mouseup", onUp, true);
        sendBgMessage({
          type: "CT_SAVE_SETTINGS",
          settings: { floatingTopPx: state.settings.floatingTopPx },
        });
      }

      window.addEventListener("mousemove", onMove, true);
      window.addEventListener("mouseup", onUp, true);
    });
  }

  async function handleShadowClick(e) {
    const actionEl = e.target && e.target.closest ? e.target.closest("[data-ct-action]") : null;
    if (!actionEl) return;

    const action = actionEl.getAttribute("data-ct-action");
    if (!action) return;

    e.stopPropagation();

    if (action === "collapse") {
      state.collapsed = true;
      renderAll();
      return;
    }
    if (action === "expand") {
      state.collapsed = false;
      renderAll();
      return;
    }
    if (action === "open-drawer") {
      state.drawerOpen = true;
      renderAll();
      return;
    }
    if (action === "open-drawer-key") {
      state.keyPanelOpen = true;
      if (state.data) {
        state.drawerOpen = true;
        renderAll();
      } else {
        window.open("https://caibaoct.com", "_blank", "noopener,noreferrer");
      }
      return;
    }
    if (action === "open-official") {
      const targetUrl = (state.data && state.data.deepLink) || "https://caibaoct.com";
      window.open(targetUrl, "_blank", "noopener,noreferrer");
      return;
    }
    if (action === "close-drawer") {
      state.drawerOpen = false;
      renderAll();
      return;
    }
    if (action === "retry") {
      if (state.currentTarget) {
        loadTargetData(state.currentTarget, true);
      }
      return;
    }
    if (action === "toggle-theme") {
      const curr = resolveEffectiveTheme();
      const nextTheme = curr === "dark" ? "light" : "dark";
      state.settings.themeMode = nextTheme;
      renderAll();
      await sendBgMessage({
        type: "CT_SAVE_SETTINGS",
        settings: { themeMode: nextTheme },
      });
      return;
    }
    if (action === "toggle-key-panel") {
      state.keyPanelOpen = !state.keyPanelOpen;
      renderAll();
      return;
    }
    if (action === "save-key") {
      const input = shadowRoot && shadowRoot.getElementById("ct-plugin-key-input");
      const val = input ? String(input.value || "").trim() : "";
      state.settings.pluginKey = val;
      state.keyPanelOpen = false;
      await sendBgMessage({
        type: "CT_SAVE_SETTINGS",
        settings: { pluginKey: val },
        clearCache: true,
      });
      if (state.currentTarget) {
        loadTargetData(state.currentTarget, true);
      }
    }
  }

  async function loadTargetData(target, forceRefresh) {
    const seq = ++state.requestSeq;
    state.loading = true;
    state.errorMsg = "";
    state.requireKeyHint = false;
    if (!forceRefresh) {
      state.data = null;
    }
    renderAll();

    const resp = await sendBgMessage({
      type: "CT_QUERY_TARGET",
      target: target,
      forceRefresh: Boolean(forceRefresh),
    });

    if (seq !== state.requestSeq) {
      return; // 已被更新的切股请求取代
    }

    state.loading = false;
    if (resp && resp.ok && resp.data) {
      state.data = resp.data;
      state.errorMsg = "";
    } else {
      state.data = null;
      state.errorMsg = (resp && resp.message) || "暂时无法获取排雷数据";
      state.requireKeyHint = Boolean(resp && resp.requireKeyHint);
    }
    renderAll();
  }

  function evaluateCurrentUrl(force) {
    const href = window.location.href;
    if (!force && href === state.currentUrl) return;
    state.currentUrl = href;

    const detected = detector.detectPageTarget(href);
    const prevKey = state.currentTarget ? state.currentTarget.key : null;
    const nextKey = detected ? detected.key : null;

    if (!force && prevKey === nextKey) return;

    state.currentTarget = detected;
    state.drawerOpen = false;

    if (!detected || !state.settings.enabled) {
      state.data = null;
      state.errorMsg = "";
      sendBgMessage({ type: "CT_CLEAR_BADGE" });
      unmountShadowDom();
      return;
    }

    loadTargetData(detected, false);
  }

  // Esc 快捷键收起侧边栏
  window.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && state.drawerOpen) {
      state.drawerOpen = false;
      renderAll();
    }
  });

  // 监听弹窗修改配置（如开关悬浮窗、保存 X-Plugin-Key、切换深浅色）实时同步到所有打开的看盘标签页
  if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener(function (changes, area) {
      if (area === "local" && changes.caibaoct_ext_settings_v1) {
        const nextSettings = changes.caibaoct_ext_settings_v1.newValue;
        if (nextSettings) {
          const prevKey = state.settings.pluginKey;
          const prevEnabled = state.settings.enabled;
          state.settings = Object.assign({}, state.settings, nextSettings);
          if (!state.settings.enabled) {
            unmountShadowDom();
            return;
          }
          if (!prevEnabled && state.settings.enabled) {
            evaluateCurrentUrl(true);
            return;
          }
          if (prevKey !== state.settings.pluginKey && state.currentTarget) {
            loadTargetData(state.currentTarget, true);
            return;
          }
          renderAll();
        }
      }
    });
  }

  // 接收来自 Toolbar Popup 的「在当前页展开侧边栏」指令
  if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener(function (msg, _sender, sendResponse) {
      if (msg && msg.type === "CT_OPEN_DRAWER_ON_PAGE") {
        if (state.currentTarget && state.data) {
          state.collapsed = false;
          state.drawerOpen = true;
          renderAll();
          sendResponse({ ok: true });
        } else {
          sendResponse({ ok: false });
        }
      }
    });
  }

  // 初始化读取配置并启动 SPA 路由监听（兼容雪球与东方财富 F10 无刷新切股）
  (async function bootstrap() {
    const cfgRes = await sendBgMessage({ type: "CT_GET_SETTINGS" });
    if (cfgRes && cfgRes.ok && cfgRes.settings) {
      state.settings = Object.assign({}, state.settings, cfgRes.settings);
      state.collapsed = Boolean(state.settings.defaultCollapsed);
    }

    evaluateCurrentUrl(true);

    window.addEventListener("popstate", function () { evaluateCurrentUrl(false); });
    window.addEventListener("hashchange", function () { evaluateCurrentUrl(false); });
    setInterval(function () {
      if (document.visibilityState !== "hidden") {
        evaluateCurrentUrl(false);
      }
    }, 650);
  })();
})();

  // ---------------------------------------------------------------------------
  // 4. 油猴菜单快捷入口（快查任意股票、切换主题、配置免费 X-Plugin-Key、重置位置）
  // ---------------------------------------------------------------------------
  if (typeof GM_registerMenuCommand === "function") {
    GM_registerMenuCommand("🔎 输入股票代码/简称打开财报CT详情", function () {
      const q = window.prompt("请输入 6 位 A 股代码或中文简称（如 600519、比亚迪）：", "");
      if (q && q.trim()) {
        window.open(
          "https://caibaoct.com/?code=" + encodeURIComponent(q.trim()) + "&utm_source=userscript",
          "_blank",
          "noopener,noreferrer"
        );
      }
    });
    GM_registerMenuCommand("🔑 配置或清除免费 X-Plugin-Key 高配额凭证", async function () {
      const bgApi = globalThis.CaibaoCtBackground;
      if (!bgApi) return;
      const cur = await bgApi.handleRuntimeMessage({ type: "CT_GET_SETTINGS" }, {});
      const prev = (cur && cur.settings && cur.settings.pluginKey) || "";
      const next = window.prompt("粘贴免费 X-Plugin-Key（留空确定可清除）：", prev);
      if (next !== null) {
        await bgApi.handleRuntimeMessage(
          { type: "CT_SAVE_SETTINGS", settings: { pluginKey: next.trim() }, clearCache: true },
          {}
        );
      }
    });
    GM_registerMenuCommand("📍 重置右上角悬浮指示灯默认位置", async function () {
      const bgApi = globalThis.CaibaoCtBackground;
      if (!bgApi) return;
      await bgApi.handleRuntimeMessage(
        { type: "CT_SAVE_SETTINGS", settings: { floatingTopPx: 76, defaultCollapsed: false, enabled: true } },
        {}
      );
    });
  }
})();
