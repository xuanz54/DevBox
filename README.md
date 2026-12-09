# DevBox

本地优先的开发者工具箱（24 个工具，桌面绿色单文件 exe）。基于 **Neutralino.js + React + Vite + Tailwind CSS**，所有数据本地处理；仅「汇率换算」在刷新汇率时需要联网，其余工具完全离线可用。

## 直接使用

从 [GitHub Releases](https://github.com/xuanz54/DevBox/releases) 下载 `DevBox-win_x64.exe`，双击运行。

- **系统要求**：Windows 10/11 **x64**；需 WebView2 运行时（Win11 自带，部分 Win10 需安装一次）
- 免安装、单文件；不依赖 Node.js 或源码
- 仓库内 `dist/` 不提交 exe，**请通过 Release 获取**

## 界面预览

### 首页（亮色）

![DevBox 首页（亮色）](docs/screenshots/home.png)

打开即见全部工具：顶部大搜索框支持 **Ctrl+K** 全局搜索，分类胶囊一键筛选，下方按分类分组排列工具卡片；右上角可快速切换亮/暗主题、把窗口置顶。

### 首页（暗色）

![DevBox 首页（暗色）](docs/screenshots/home-dark.png)

同一套导航与卡片，一键切换暗色主题，适合夜间使用。

### JSON 格式化

![JSON 格式化](docs/screenshots/json-format.png)

左栏粘贴原始 JSON，右栏实时美化/压缩结果；可校验格式、调整缩进，并一键复制或保存输出。

### URL 拆解

![URL 拆解](docs/screenshots/url-parts.png)

「拆解」页把完整网址拆成协议、主机、端口、路径、锚点和查询参数，逐项修改后实时还原；查询参数可增删，结果一键复制。

### Markdown 预览

![Markdown 预览](docs/screenshots/markdown-preview.png)

左边写 Markdown 源文，右边实时渲染为网页效果；支持标题、列表、代码块、表格等，可一键复制生成的 HTML。

### 时间戳

![时间戳](docs/screenshots/timestamp.png)

Unix 时间戳（秒/毫秒）与日期互转：展示当前时间戳，支持时间戳→本地/UTC/ISO、日期→时间戳，并自动识别秒或毫秒。

### 二维码生成

![二维码生成](docs/screenshots/qrcode.png)

文本或链接本地生成二维码：可调尺寸、容错级别、前景/背景色，预览后一键保存 PNG。

### 二维码识别

![二维码识别](docs/screenshots/qr-read.png)

「识别」页支持点击选择、拖入图片或按 **Ctrl+V** 粘贴截图，在本地解码二维码内容；结果显示后可一键复制，图片不会上传。

### 随机决策

![随机决策](docs/screenshots/random-decision.png)

每行一个选项（或逗号分隔），支持「抽取一次」与「打乱顺序」；使用加密安全随机数，并记录抽取历史。

### 汇率换算

![汇率换算](docs/screenshots/exchange.png)

金额 + 两个币种下拉即可换算；汇率来自 ExchangeRate-API 免费开放接口（每日更新，含新台币等常用币种），自动缓存到本地，之后离线也能用，点「刷新汇率」获取最新数据。

### 设置

![设置](docs/screenshots/settings.png)

右上角齿轮进入设置页：主题支持「跟随系统 / 浅色 / 深色」三态切换；界面缩放提供 90% / 100% / 110% / 125% 四档，选择会自动记住；关于区展示应用版本、GitHub 仓库链接（用系统默认浏览器打开）与运行环境信息。

## 功能（24）

| 分类 | 工具 |
|---|---|
| 编码/转换 | JSON 格式化、JSON 对比、Base64、URL 编解码、HTML 实体、进制转换、JWT 解析、单位换算、汇率换算、YAML ⇄ JSON、CSV ⇄ JSON |
| 时间 | 时间戳、日期计算 |
| 文本 | 正则测试、文本 Diff、文本统计、命名转换、Markdown 预览 |
| 生成/哈希 | 哈希计算、UUID、密码生成、二维码生成 / 识别、随机决策、颜色工具 |

其他：全局搜索（Ctrl+K）、分类胶囊筛选、主题三态（跟随系统/浅色/深色）、界面缩放四档（90%–125%）、窗口置顶（桌面端）、URL 拆解、设置页、外链用系统默认浏览器打开、剪贴板/文件打开保存（桌面端原生对话框）、颜色工具支持「屏幕取色」（桌面版会隐藏主窗口并弹出取色浮窗，鼠标可在任意软件上自由移动和点击，浮窗实时显示光标下的颜色，按 Ctrl+Alt+O 取色、Esc 取消）。界面文案以中文为主，专有名词均附中文解释。

## 环境要求（开发）

- Node.js 20+
- Neutralino CLI：`npm i -g @neutralinojs/neu`（或 `npx @neutralinojs/neu`）
- Windows 上需 WebView2 运行时

## 从克隆到跑起来

```bash
git clone https://github.com/xuanz54/DevBox.git
cd DevBox
npm install
npm run dev        # 浏览器调试 UI（不加载原生 API）
neu run            # 桌面窗口 + Vite HMR（首次会下载 bin/ 运行时）
```

说明：`/bin` 与 `/dist` 不在 Git 中；`neu run` 首次会自动拉取对应平台二进制。

### 日常命令

```bash
npm run typecheck  # tsc --noEmit
npm test           # vitest（仅测 core 纯函数）
npm run build      # 前端产物写入 resources/
neu run            # 开发窗口
```

## 添加自定义工具

以 `base64` 为模板，三步完成注册（**不必改** `App.tsx` 路由）：

1. **`src/tools/<id>/core.ts`** — 纯逻辑，返回 `Result`（`src/lib/result.ts` 的 `ok` / `err`）
2. **`src/tools/<id>/Tool.tsx`** — `export default` 组件，用 `src/components/ui.tsx` 的 `ToolPage`、`Pane`、`btn` 等
3. （推荐）**`src/tools/<id>/core.test.ts`** — vitest 测 `core` 导出的纯函数

注册两处：

```ts
// src/tools/registry.ts → tools 数组追加
{
  id: 'my-tool',
  path: '/my-tool',
  name: '我的工具',
  desc: '一句话说明',
  category: 'encode', // encode | time | text | gen
  keywords: ['my', '工具'],
}

// src/tools/components.ts → import + toolComponents
'my-tool': MyTool,
```

首页卡片、分类胶囊、Ctrl+K 搜索会随 `registry` 自动出现；未挂组件时路由显示占位页。

## 其他定制

| 项 | 位置 |
|---|---|
| 应用图标 / 任务栏 | `resources/icons/appIcon.png`、`resources/favicon.ico`、`src/icons/logo.png` |
| 窗口尺寸 / 标题 | `neutralino.config.json` → `modes.window`（首次启动按屏幕可用区域自适应为约 94%×92%，之后记住用户调过的尺寸） |
| 原生 API 白名单 | `neutralino.config.json` → `nativeAllowList` |
| 主题 | `src/stores/theme.ts` |
| Windows 文件属性 | 根节点 `applicationName` / `description` / `author` / `copyright` / `applicationIcon` |

## 打包绿色 exe

```bash
# 打包前先结束已运行的 DevBox-win_x64，避免文件占用
neu build --embed-resources --release
```

产物：`dist/DevBox/DevBox-win_x64.exe`（资源已内嵌，单文件）。构建脚本会先自动清空 `resources/assets` 旧产物，避免历史文件堆积。  
`/dist` 已在 `.gitignore`，**不要**把 exe 提交进仓库。

## 发布 GitHub Release

用户侧只认 Release 下载（见上文「直接使用」）。

**网页（推荐首次）：**

1. 打开仓库 → **Releases** → **Create a new release**
2. **Tag**：`v1.4.0`（与 `package.json` / config 的 `version` 一致；Target 选 `main`）
3. **Release title**：如 `v1.4.0`
4. **Release notes**：写清改动；可点 Generate release notes
5. 把 `dist/DevBox/DevBox-win_x64.exe` 拖到附件区
6. Publish release

**命令行（可选）：**

```bash
git tag v1.4.0
git push origin v1.4.0
gh release create v1.4.0 dist/DevBox/DevBox-win_x64.exe \
  --title "v1.4.0" \
  --notes "新增二维码识别、URL 拆解、窗口置顶与界面缩放，并优化整体界面与交互"
```

每次发新版本：改 `version` → 打包 → 新 tag → 新 Release 上传 exe。

## 目录结构

```
src/
  components/     # 通用 UI（复制、面板、文件/剪贴板）
  lib/            # Result 等基础类型
  stores/         # zustand（主题、界面缩放/置顶）
  tools/          # 每个工具：core.ts（纯逻辑+可测）+ Tool.tsx（UI）
resources/        # Neutralino 资源（Vite 构建输出 + 图标 + client）
docs/screenshots/ # README 用应用截图
neutralino.config.json
```

## 约定

- 纯逻辑与 UI 分离，单测只测 core 导出的纯函数
- 界面文案用中文，英文专有名词需附中文名称或解释
- 无 Webhook / 无云同步 / 无账号；数据全在本地
