<div align="center">

<img src="public/favicon.svg" width="68" height="68" alt="TradeReview Logo" />

# TradeReview 盈透交易复盘与看盘系统

![Version](https://img.shields.io/badge/Version-v1.0.1-2563eb?style=flat-square)
![Windows](https://img.shields.io/badge/Platform-Windows-0078D6?style=flat-square&logo=windows&logoColor=white)
![macOS](https://img.shields.io/badge/Platform-macOS-000000?style=flat-square&logo=apple&logoColor=white)
![Linux](https://img.shields.io/badge/Platform-Linux-FCC624?style=flat-square&logo=linux&logoColor=black)
![Android](https://img.shields.io/badge/Platform-Android-3DDC84?style=flat-square&logo=android&logoColor=white)
![iOS](https://img.shields.io/badge/Platform-iOS-999999?style=flat-square&logo=apple&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-16a34a?style=flat-square&logo=opensourceinitiative&logoColor=white)

<p>面向盈透证券（Interactive Brokers）的跨平台交易复盘与实时看盘工作台，可在浏览器、Windows / macOS / Linux 桌面端及 Android / iOS 移动端本地解析账单、追踪实时持仓与行情走势。</p>

<p>
  <a href="#downloads">安装包与架构</a> ·
  <a href="#modes">运行模式</a> ·
  <a href="#features">主要功能</a> ·
  <a href="#quickstart">快速上手</a> ·
  <a href="#dev">本地开发</a> ·
  <a href="#faq">常见问题</a> ·
  <a href="#license">开源协议</a>
</p>

</div>

---

<div align="center">
<h2 id="downloads">📦 安装包与直接下载</h2>

所有桌面端与移动端安装包均托管于 [GitHub Releases](https://github.com/lovelyterry/TradeReview/releases/tag/v1.0.1)，按 CPU 架构分包构建，体积已极致精简：

| 平台 | 推荐下载 | 说明 |
| :---: | :--- | :--- |
| **Windows** | [`TradeReview_1.0.1_x64-setup.exe`](https://github.com/lovelyterry/TradeReview/releases/download/v1.0.1/TradeReview_1.0.1_x64-setup.exe) | x64 桌面安装版（含免安装便携版与 `.msi`） |
| **macOS** | [`TradeReview_1.0.1_aarch64.dmg`](https://github.com/lovelyterry/TradeReview/releases/download/v1.0.1/TradeReview_1.0.1_aarch64.dmg) | Apple Silicon（M 系列芯片） |
| **Linux** | [`TradeReview_1.0.1_amd64.deb`](https://github.com/lovelyterry/TradeReview/releases/download/v1.0.1/TradeReview_1.0.1_amd64.deb) | Debian / Ubuntu（x86_64） |
| **Android** | [`TradeReview-android-arm64.apk`](https://github.com/lovelyterry/TradeReview/releases/download/v1.0.1/TradeReview-android-arm64.apk) | 主流 64 位手机 / 平板（`arm64-v8a`） |
| **iOS** | [`TradeReview-ios-arm64-unsigned.ipa`](https://github.com/lovelyterry/TradeReview/releases/download/v1.0.1/TradeReview-ios-arm64-unsigned.ipa) | 未签名 `arm64` 包（需自签工具安装，或直接用浏览器访问网页版） |
| **Web 网页版** | [lovelyterry.github.io/tradereview](https://lovelyterry.github.io/tradereview/) | 无需下载安装，浏览器直接运行静态复盘 |

<details>
<summary>展开查看全部平台与架构直链（ARM64 / Intel / 便携版 / AppImage / 32 位与 x86）</summary>

<br />

| 平台 | 架构 / 格式 | 直链 |
| :--- | :--- | :--- |
| **Windows** | x64 安装包 / `.msi` / 便携版 | [`x64-setup.exe`](https://github.com/lovelyterry/TradeReview/releases/download/v1.0.1/TradeReview_1.0.1_x64-setup.exe) · [`x64_en-US.msi`](https://github.com/lovelyterry/TradeReview/releases/download/v1.0.1/TradeReview_1.0.1_x64_en-US.msi) · [`windows-x64-portable.exe`](https://github.com/lovelyterry/TradeReview/releases/download/v1.0.1/TradeReview-windows-x64-portable.exe) |
| **Windows** | ARM64 安装包 / `.msi` / 便携版 | [`arm64-setup.exe`](https://github.com/lovelyterry/TradeReview/releases/download/v1.0.1/TradeReview_1.0.1_arm64-setup.exe) · [`arm64_en-US.msi`](https://github.com/lovelyterry/TradeReview/releases/download/v1.0.1/TradeReview_1.0.1_arm64_en-US.msi) · [`windows-arm64-portable.exe`](https://github.com/lovelyterry/TradeReview/releases/download/v1.0.1/TradeReview-windows-arm64-portable.exe) |
| **macOS** | Intel (`.dmg`) | [`TradeReview_1.0.1_x64.dmg`](https://github.com/lovelyterry/TradeReview/releases/download/v1.0.1/TradeReview_1.0.1_x64.dmg) |
| **Linux** | x86_64 `.AppImage` | [`TradeReview_1.0.1_amd64.AppImage`](https://github.com/lovelyterry/TradeReview/releases/download/v1.0.1/TradeReview_1.0.1_amd64.AppImage) |
| **Linux** | ARM64 `.deb` / `.AppImage` | [`TradeReview_1.0.1_arm64.deb`](https://github.com/lovelyterry/TradeReview/releases/download/v1.0.1/TradeReview_1.0.1_arm64.deb) · [`TradeReview_1.0.1_aarch64.AppImage`](https://github.com/lovelyterry/TradeReview/releases/download/v1.0.1/TradeReview_1.0.1_aarch64.AppImage) |
| **Android** | `armeabi-v7a` / `x86` / `x86_64` | [`armv7.apk`](https://github.com/lovelyterry/TradeReview/releases/download/v1.0.1/TradeReview-android-armv7.apk) · [`x86.apk`](https://github.com/lovelyterry/TradeReview/releases/download/v1.0.1/TradeReview-android-x86.apk) · [`x86_64.apk`](https://github.com/lovelyterry/TradeReview/releases/download/v1.0.1/TradeReview-android-x86_64.apk) |

</details>

</div>

---

<div align="center">
<h2 id="modes">🔗 运行模式与数据边界</h2>

<table>
  <thead>
    <tr>
      <th width="50%" align="center">本地离线复盘（全平台通用）</th>
      <th width="50%" align="center">实时看盘引擎（客户端 / 独立后端）</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td valign="top" align="left">
        <ul>
          <li><strong>纯本地解析</strong>：拖入 IBKR 导出的 <code>.csv</code> 交易明细后，所有账单解析、成本摊薄与盈亏计算均在本地完成，不上传任何交易隐私数据。</li>
          <li><strong>跨端持久化</strong>：支持暗色/浅色主题、红涨绿跌/绿涨红跌配色、线性/对数收益率口径、隐私脱敏模式及自定义图表示例保存。</li>
        </ul>
      </td>
      <td valign="top" align="left">
        <ul>
          <li><strong>内置 Rust 行情内核</strong>：桌面端与移动端集成 <code>yfinance-rs</code> 引擎，支持自选股 WebSocket 实时推送、多周期 K 线、期权实时报价与希腊字母链。</li>
          <li><strong>独立后端可选</strong>：网页版也可配合编译出的 <code>tradereview-server</code> 后端接入实时行情、搜索与市场榜单能力。</li>
        </ul>
      </td>
    </tr>
  </tbody>
</table>

</div>

> [!NOTE]
> - **隐私安全**：你的 IBKR 交易记录、持仓成本与账户净值不会离开当前设备。
> - **应用内升级**：桌面端与移动端可在【系统设置】最底部手动点击 **「检查更新」**，自动匹配当前系统与 CPU 架构并流式下载最新 Release 升级包。

---

<div align="center">
<h2 id="features">✨ 主要功能</h2>

| 功能模块 | 说明 |
| :---: | :--- |
| **交易日历看板** | 按日展示交易笔数与净盈亏热力图，支持年 / 月 / 周多维度汇总与穿透查看当日逐笔明细。 |
| **真实摊薄成本** | 按移动加权平均法自动计算股票做 T 收益、已平仓期权权利金、股息分红及税费，还原每只标的的真实底仓单价。 |
| **期权全生命周期** | 独立隔离未到期期权仓位（支持 Covered Call 与卖方期权实时市值/净值计入），精确归因到期归零、行权交割与提前平仓盈亏。 |
| **收益率与风险绩效** | 展示投入本金、实时总市值、XIRR 资金加权年化、收益率曲线（主曲线支持线性/对数切换，回撤固定按实际资金缩水比例）及夏普/索提诺/卡玛比率。 |
| **富途风格个股看盘** | 支持自定义自选分类、左右滑动切换分组、长按/右键图标宫格菜单（删除自选、固顶/取消固顶、移到最前/最后、归类）、20+ 主副图技术指标与完整财报/股东/期权链。 |
| **市场榜单** | 集成全球主要指数行情条，直接展示基于 `yfinance-rs` 的实时热门榜单与自定义多条件选股筛选。 |

</div>

---

<div align="center">
<h2 id="quickstart">🧭 快速上手</h2>

### 1. 导出 IBKR 交易账单

1. 登录盈透证券（Interactive Brokers）网页端。
2. 进入 **报表** → **交易明细**（或 **活动报表**）→ 选择需要复盘的日期范围。
3. 导出格式选择 **CSV** 并下载到本地。

### 2. 导入并开始复盘

1. 打开 **TradeReview**（桌面客户端、手机 App 或在线网页版）。
2. 将 `.csv` 文件直接拖入页面，或点击上传按钮导入，即可自动生成交易日历、持仓成本与收益曲线。

</div>

---

<div align="center">
<h2 id="dev">🛠️ 本地开发与构建</h2>

```bash
# 1. 克隆仓库并安装前端依赖
git clone https://github.com/lovelyterry/TradeReview.git
cd tradereview
npm install

# 2. 启动纯前端开发服务
npm run dev

# 3. 启动 Tauri 桌面端（含 Rust 行情内核）
npm run tauri:dev

# 4. 构建生产版本（前端 / 桌面端 / Android）
npm run build
npm run tauri:build
npm run tauri:android:build
```

</div>

---

<div align="center">
<h2 id="faq">❓ 常见问题</h2>

| 问题 | 解答 |
| :--- | :--- |
| **为什么网页版不能看个股实时 K 线与期权链？** | 静态网页版仅做纯本地账单复盘；实时行情、搜索与市场榜单需要运行桌面客户端、Android/iOS 客户端或连接 `tradereview-server` 后端。 |
| **对数坐标系下为什么主曲线和回撤口径不同？** | 主收益曲线按连续复利 $\ln(\text{NAV})$ 绘制以便观察复利斜率；回撤固定按实际资金缩水 $(\text{NAV}-\text{Peak})/\text{Peak}$ 计算，避免大回撤时对数突破 `-100%`。 |
| **如何发布新版本供应用内升级？** | 推送 `v*` 版本标签（如 `git tag v1.0.1 && git push origin v1.0.1`），GitHub Actions 会自动同步版本号、分立编译全平台最小体积产物并正式发布 Release。 |

</div>

---

<div align="center">
<h2 id="license">📄 开源协议</h2>

本项目基于 [MIT License](LICENSE) 开源。

</div>
