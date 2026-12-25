# 事前防改口连号 SHA-256 电子封条（`#0001 → #0002`）独立验真手册

[![Live Statutory Signal Badge (600519)](https://caibaoct.com/badge/stock/600519.svg)](https://caibaoct.com/stock/600519?utm_source=docs_site)

许多股票评分工具在上市公司暴雷或被出具非标审计意见后，才会通过重算参数将历史评级事后改低（即量化回测中的未来函数与马后炮偏差）。为建立**零信任可验证的财务排雷公信力**，财报CT（[https://caibaoct.com/methodology](https://caibaoct.com/methodology)）在财报披露季开启前将高危底稿加密封存于 GitHub 公开仓库 [`walkinginw/caibaoct`](https://github.com/walkinginw/caibaoct)。

---

## 一、 密码学封存架构与 `#0001 → #0002` 方法论切换透明记录

1. **连文件名 AES-256 锁箱（`7-Zip AES-256 + -mhe=on`）**：
   在法定年报收官（`2027-05-01`）前，使用 32 位高熵随机密码将高危名单连同压缩包内部文件名一并加密，确保披露期前任何外部人员无法窥探具体名单引发跟风交易，待法定年报披露收官后公开密码供全网逐字对账。
2. **连号哈希链咬合（`Prev7zSHA256`）**：
   - **第 1 期初封 `#0001`（封存基准日 `2026-12-02`，锁定 `552` 家）**：基于初封非 ST 统计尾部失速概率与高预期背离/研报断更软信号模型；
     - 归档路径：`csv/0001_2026Q4_2026-12-02.7z`
     - 原件 SHA-256：`edf7546922f3eb2e18eac6a7ebae5e916cfd981e4ff938d450dfbc4129816ed5`
   - **第 2 期方法论切换封条 `#0002`（封存基准日 `2026-12-06`，锁定 `380` 家）**：判定体系整体切换为**全市场纯客观法定硬红线一票否决体系**（新增纳入全市场 `196` 家 `ST/*ST` 风险警示及重大非标审计、去噪后异常存贷双高伴 TTM 现金流背离、刚性短债缺口与高比例质押样本；两期独立方法论重叠 `26` 家，原软信号样本统一转入观察档）。`#0001` 初封 `.7z` 原件字节流零改动保留，并作为 `#0002` 的前置链头哈希咬合。
     - 归档路径：`csv/0002_2026Q4_v8_2026-12-06.7z`
     - 原件 SHA-256：`587798e2ef1b8f21e01616258ce505601140b9e17929814f00d2dfea7e98656c`
3. **静态封条与盘后动态雷达物理隔离**：
   单股数据中的 `sealed_rating_20261202`（`#0001`）与 `sealed_rating_v8_seq0002`（`#0002`）由只读哈希锁死，不随每日盘后刷新改变；盘后新披露的业绩预告、审计异动或商品期货波动仅写入 `live_radar_overlay` 动态叠加层。

---

## 二、 三种零信任独立核验方式

### 方式 1：官网浏览器内存 WebCrypto 一键静默验真（国内免翻墙）
打开 **[https://caibaoct.com/](https://caibaoct.com/?utm_source=docs_site)** 顶部「防改口电子封条」抽屉，浏览器直接拉取同源 `/static/seals/*.7z` 原始字节流至内存 `ArrayBuffer`，调用标准 `crypto.subtle.digest("SHA-256", buf)` 实时算出哈希指纹（零文件落地污染下载夹），同时支持在开发者折叠面板内一键直连 `api.github.com` 或查阅国内免翻墙镜像 [`gitcode.com/kkkk2024/caibaoct`](https://gitcode.com/kkkk2024/caibaoct)。

### 方式 2：macOS / Linux 终端 10 秒命令核验

```bash
curl -fsSLO https://raw.githubusercontent.com/walkinginw/caibaoct/main/csv/0001_2026Q4_2026-12-02.7z
curl -fsSLO https://raw.githubusercontent.com/walkinginw/caibaoct/main/csv/0002_2026Q4_v8_2026-12-06.7z
shasum -a 256 0001_2026Q4_2026-12-02.7z 0002_2026Q4_v8_2026-12-06.7z
```

核对终端输出完全等于：

```text
edf7546922f3eb2e18eac6a7ebae5e916cfd981e4ff938d450dfbc4129816ed5  0001_2026Q4_2026-12-02.7z
587798e2ef1b8f21e01616258ce505601140b9e17929814f00d2dfea7e98656c  0002_2026Q4_v8_2026-12-06.7z
```

### 方式 3：Windows PowerShell 独立核验

```powershell
Invoke-WebRequest -Uri "https://raw.githubusercontent.com/walkinginw/caibaoct/main/csv/0002_2026Q4_v8_2026-12-06.7z" -OutFile "0002_2026Q4_v8_2026-12-06.7z"
Get-FileHash .\0002_2026Q4_v8_2026-12-06.7z -Algorithm SHA256
```

进一步查阅完整实证数据与全市场行业分布，请访问 **[财报CT方法论白皮书](https://caibaoct.com/methodology)** 与 **[全市场静态排雷目录](https://caibaoct.com/directory)**。
