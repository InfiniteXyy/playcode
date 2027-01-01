# PlayCode

[在线体验](https://infinitexyy.github.io/playcode/) · [English](README.md) · **简体中文**

PlayCode 支持在浏览器中编写和运行 **14 种语言**的单文件程序。选择语言，修改示例，点击 **Run** 就能看到结果。每种语言都有独立草稿，切换后再回来可以接着写。

![在 Python 编辑器中绘制一周骑行里程，右侧终端显示彩色柱状图](docs/images/workspace.png)

<details>
<summary>用 Python 试试图中的骑行里程图</summary>

打开 [Python 编辑器](https://infinitexyy.github.io/playcode/python/)，粘贴下方代码，按 **Ctrl + Enter** 或 **⌘ + Enter** 运行。修改每天的里程，再运行一次就能看到图表变化。

```python
# A week on two wheels
rides = {
    "Mon": 8, "Tue": 14, "Wed": 10, "Thu": 6,
    "Fri": 16, "Sat": 24, "Sun": 18,
}

mint = "\033[38;2;104;229;176m"
reset = "\033[0m"

print("Cycling distance\n")
for day, km in rides.items():
    bar = "█" * km
    print(f"{day}  {mint}{bar}{reset}  {km} km")

print(f"\nWeekly total  {sum(rides.values())} km")
```

</details>

## 使用指南

| 功能 | 操作 |
| --- | --- |
| 选择语言 | 打开左上角的语言菜单，输入名称或标识符搜索，例如 `cpp`、`js`、`ts`。可以点击、触屏选择，也可以用方向键和回车键确认。 |
| 编辑代码 | Monaco 提供语法高亮、输入建议、代码片段、查找和撤销。底栏显示光标行列，空间充足时还会显示缩进和编码。 |
| 保存草稿 | 每种语言的草稿自动、独立地保存在当前浏览器中。首页会恢复上次使用的语言。清除网站数据前，请先下载重要代码。 |
| 分享代码 | 点击编辑器工具栏的 **Share**，选择 **Create room** 联机编辑，或用 **Copy snapshot link** 发送当前代码的独立副本。普通语言页的网址仍然只打开对方的草稿或示例。 |
| 复制、下载与重置 | 编辑器工具栏可以复制源码，或按当前语言的扩展名下载文件。点击 **Reset code** 并确认后，会恢复该语言的示例并清空终端。撤销可找回重置前的代码。 |
| 运行与停止 | **Run** 会启动一次新的运行。点击 **Stop** 可停止程序并保留已有输出。切换语言会停止当前程序并清空输出。 |
| 查看结果 | 终端显示文本、ANSI 颜色、报错和运行状态。面板较宽时还会显示耗时。可以复制输出、清空终端，或修改代码后重新运行。 |
| 调整布局 | 桌面端可左右分栏或上下排列，窄屏自动上下排列。拖动分隔条调整比例，也可以单独放大任一面板。编辑器放大时运行代码，终端会自动重新显示。 |
| 个性化设置 | 切换深色或浅色主题。点击齿轮可调整 12 至 24 像素的字号，开关自动换行和行号。浏览器会记住这些设置和分栏布局。 |

### 联机编辑与代码快照

- **一起写代码**。选择 **Share → Create room → Copy**，把完整链接发给同伴。对方打开链接就能加入，双方可以看到彼此的编辑、光标和选区。撤销只影响自己的修改。新成员加入时，至少要有一位已收到代码的成员在线。所有人离开后，邀请链接本身无法恢复代码。
- **一起切换语言**。任何成员都可以在左上角选择语言，所有在线成员会同步切换。房间为每种语言单独保留代码，首次切到其他语言时会打开示例，切回来可以接着写。邀请链接保持不变，新成员加入后会看到房间当前的语言和代码。
- **只发当前版本**。选择 **Share → Copy snapshot link**。即使你关闭页面，对方仍能打开、编辑和运行这份副本，双方后续的修改互不影响。在房间里也可以生成快照。快照最多包含 256 KiB 的 UTF-8 源码，完整链接最长 16,384 个字符。聊天工具可能截断长链接，较大的文件可以直接下载后分享。
- **保留修改**。共享页面不会自动覆盖本地草稿。点击 **Share → Leave room** 或 **Close snapshot**，选择 **Keep my draft** 返回原稿，或选择 **Replace draft** 把当前代码保存为该语言的草稿。刷新快照会恢复链接中的版本。运行和终端输出仅在本机发生，打开链接不会自动运行代码。

房间链接包含加入凭据，快照链接包含压缩后的可读源码。只把链接发给可信的人，分享前先移除密钥等敏感内容。浏览器请求网页时不会发送 [`#` 后的片段](https://developer.mozilla.org/en-US/docs/Web/URI/Reference/Fragment)，但浏览器历史和聊天记录可能保留完整链接。

**切换网络**。换 Wi-Fi 或手机热点时，保持房间标签页打开。断网期间可以继续编辑，重新连上同伴后会自动核对并合并双方的修改。也可以点 **Share → Reconnect** 手动重连，编辑器和撤销历史都会保留。若双方一直无法重连，可先下载文件或发送快照。

房间使用 [Yjs](https://docs.yjs.dev/api/document-updates) 合并修改，通过 [y-monaco](https://github.com/yjs/y-monaco) 绑定编辑器。[Trystero](https://trystero.dev/docs/signaling-strategies/) 借助公共 Nostr 节点交换信令，通过 STUN 辅助建立 WebRTC 直连。直连可能让同伴获知你的 [IP 地址](https://www.rfc-editor.org/rfc/rfc8828.html)。房间还会通过 [MQTT.js](https://github.com/mqttjs/MQTT.js) 使用加密 WebSocket（WSS）发现同伴、同步和补齐修改。实时编辑优先走 WebRTC，无法直连时可单独使用 WSS。静态站点只需 HTTPS 或 localhost，无需自建服务器。

默认公共中继为 [EMQX](https://www.emqx.com/en/mqtt/public-mqtt5-broker)（端口 8084）和 [TBMQ](https://tbmq.io/live-demo/)（端口 443）。浏览器从邀请链接中的密钥派生加密密钥，用 AES-GCM 加密代码和光标数据后再发给中继。中继可以看到连接信息、房间主题、消息大小和时间。PlayCode 使用临时会话，发布消息时关闭保留选项。公共服务可能限流或中断，请勿分享敏感代码。如需换用 [Eclipse Mosquitto](https://mosquitto.org/) 等服务，构建前把 `VITE_ROOM_BROKERS` 设为一个或多个用英文逗号分隔的 MQTT 地址，例如 `wss://relay.example.org/mqtt`。构建配置对外可见，请勿写入私密凭据。

### 代码补全

JavaScript 和 TypeScript 使用 Monaco 内置的语言服务，支持类型推断、属性补全和参数提示。定义对象后输入 `route.`，即可看到可用属性。其他语言提供关键字、代码片段、附近的变量名和部分常用库成员建议，例如 Python 的 `math.sqrt` 和 C++ 的 `std::cout`。所有补全都在本地完成。

<p>
  <img src="docs/images/typescript.png" width="69%" alt="浅色主题与上下分栏中，TypeScript 正在补全 route 的属性" />
  <img src="docs/images/mobile.png" width="29.25%" alt="手机上运行 JavaScript，终端在编辑器下方显示结果" />
</p>

### 快捷键

点击底栏的键盘图标 **Shortcuts** 可随时查看。

| 操作 | Windows / Linux | macOS |
| --- | --- | --- |
| 运行 | Ctrl + Enter | ⌘ + Enter |
| 唤起补全 | Ctrl + Space | Ctrl + Space |
| 接受建议 | Tab | Tab |
| 查找 | Ctrl + F | ⌘ + F |
| 撤销 | Ctrl + Z | ⌘ + Z |
| 恢复双栏 | Esc | Esc |

## 支持的语言和运行环境

打开语言菜单时只加载图标，选择语言后才加载相应的编辑器支持。首次运行时才会下载该语言的编译器或运行时。浏览器允许存储时，PlayCode 会把 WASM 和工具链资源保存在 Cache Storage 中。刷新页面或切换语言后可以复用这些文件，运行环境仍需重新初始化。文件更新或浏览器清除缓存后，下一次运行会按需下载。

C、C++、Go、Java、Kotlin、PHP、Ruby、Rust 和 Swift 连续运行时还会复用内存中的工具链。每次都执行当前代码。点击 **Stop**、切换语言或刷新页面会释放这部分内存。

| 语言 | 下载文件 | 浏览器运行环境 |
| --- | --- | --- |
| [C](https://infinitexyy.github.io/playcode/c/) | `main.c` | FTLC（GNU C23，目标平台为 WASI） |
| [C++](https://infinitexyy.github.io/playcode/cpp/) | `main.cpp` | FTLC（C++23，目标平台为 WASI） |
| [C#](https://infinitexyy.github.io/playcode/csharp/) | `main.cs` | 运行在 .NET WebAssembly 上的 Roslyn |
| [Go](https://infinitexyy.github.io/playcode/go/) | `main.go` | Yaegi |
| [Java](https://infinitexyy.github.io/playcode/java/) | `main.java` | javac 和 TeaVM |
| [JavaScript](https://infinitexyy.github.io/playcode/javascript/) | `main.js` | 浏览器 JavaScript 引擎 |
| [Kotlin](https://infinitexyy.github.io/playcode/kotlin/) | `main.kt` | K2 编译到 JavaScript |
| [Lua](https://infinitexyy.github.io/playcode/lua/) | `main.lua` | Wasmoon |
| [PHP](https://infinitexyy.github.io/playcode/php/) | `main.php` | PHP.wasm |
| [Python](https://infinitexyy.github.io/playcode/python/) | `main.py` | Pyodide |
| [Ruby](https://infinitexyy.github.io/playcode/ruby/) | `main.rb` | WebAssembly 版 CRuby |
| [Rust](https://infinitexyy.github.io/playcode/rust/) | `main.rs` | Miri |
| [Swift](https://infinitexyy.github.io/playcode/swift/) | `main.swift` | Swift 前端和 wasm-ld |
| [TypeScript](https://infinitexyy.github.io/playcode/typescript/) | `main.ts` | Sucrase 和浏览器 JavaScript 引擎 |

### 语言页面与搜索引擎优化

点击上表中的语言名可以直达对应的编辑器，刷新后仍会打开该语言。[站点地图](https://infinitexyy.github.io/playcode/sitemap.xml)收录了首页和全部 14 个语言页。

构建时会为每个页面生成静态 HTML，包含独立的标题、简介、规范网址、Open Graph 标签、社交分享预览图和 `WebApplication` 结构化数据。即使关闭 JavaScript，访客和搜索引擎仍可读取语言示例和导航链接。编辑和运行代码需要启用 JavaScript。

### 运行限制

- 每次运行限时 **120 秒**，包含加载时间。输出上限为 **100,000 个字符**。
- 终端仅用于显示输出。需要输入数据时，请把测试数据写进代码里。可用的库和系统接口取决于相应的浏览器运行环境。
- C 和 C++ 共用一份内置标准库的 [FTLC WebAssembly 构建](https://github.com/ai-ecoverse/homescoop/tree/main/packages/wasi-ftlc)。FTLC 的 [WASI 目标平台](https://github.com/rysana-os/ftlc/blob/master/docs/targets/wasm.md)仍处于实验阶段，不支持进程、线程和套接字。
- 部分工具链需要下载数十 MB 的文件。Python 导入第三方库时，可能从 Pyodide 的 CDN 下载额外的包。程序在浏览器本地执行，无需编译服务器。
- 自动化测试使用 Chromium，建议用较新版本体验。

## 本地开发

使用 Node.js 24.18 或更高版本，以及 [package.json](package.json) 中锁定的 pnpm 12.29.0。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

### 构建和测试

```sh
pnpm typecheck
pnpm build
pnpm exec playwright install --only-shell chromium
pnpm test
pnpm serve
```

构建时会用 TypeScript 7 做类型检查，静态文件输出到 `dist/`。Playwright 测试会自行启动预览服务器。若要测试已在运行的站点，将 `PLAYCODE_URL` 设为完整的站点根地址。测试结束后，可执行 `pnpm serve` 手动预览。

### 项目结构

- [界面组件](src/components/)使用 React、[shadcn/ui](https://ui.shadcn.com/docs/installation/vite) 和 [Tailwind CSS](https://tailwindcss.com/docs/installation/using-vite)。[通用组件](src/components/ui/)可复用。主题配色分别位于[全局样式](src/style.css)、[编辑器主题](src/module/editor-theme.ts)和[终端组件](src/components/terminal.tsx)。
- [语言模块](src/languages/)包含语言列表、按需加载入口、示例和补全配置。Monaco 自带独立的 JavaScript 和 TypeScript 语言服务。
- [运行时适配器](src/runtime/)负责在 Worker 或浏览器沙箱里执行代码。[静态资源配置](scripts/runtimes.ts)维护开发和构建时所需的工具链文件。
- [分享链接](src/module/share-links.ts)负责房间凭据和快照编解码。[房间模块](src/module/room.ts)仅在创建或加入房间时加载。[协作测试](tests/sharing.spec.ts)在本地模拟信令节点和 MQTT 中继，用独立的 Chromium 会话建立真实 WebRTC 连接并测试网络中断与恢复。
- [浏览器测试](tests/)覆盖全部 14 种语言的示例、懒加载、补全、草稿恢复、停止运行、报错重试、键盘操作、移动端布局、静态页面和浏览器历史记录。

### 添加语言

1. 在[语言信息](src/languages/metadata.ts)中添加名称、页面简介和示例。语言 ID 会用作编辑器的网址路径。
2. 新建 `src/languages/<id>/index.ts`，实现 `LanguageSupport`。注册 Monaco 语言，提供扩展名和可选的补全配置，通过 `loadRunner` 延迟加载运行代码。在[语言列表](src/languages/index.ts)中注册懒加载图标和动态导入入口。
3. 复用现有适配器，或在该语言目录内实现运行器。响应传入的 `AbortSignal`，并在[资源配置](scripts/runtimes.ts)中登记需要的静态文件。
4. 在[浏览器测试](tests/playcode.spec.ts)中加入可运行的示例。

### 部署

[GitHub Actions 工作流](.github/workflows/main.yml)设置 `GH_PAGES=1`，使用 `/playcode/` 子路径构建并测试。推送到 `main` 后，检查通过的版本会发布到 `gh-pages`。

如果更换部署地址，请将 [src/site.ts](src/site.ts) 中的 `siteUrl` 改为以斜杠结尾的公开站点地址，确保 Vite 的基础路径与部署路径一致，并让每个目录返回[构建脚本](scripts/pages.tsx)为其生成的 `index.html`。

自行部署时，请托管完整的 `dist/` 目录，保留 `runtimes/` 目录结构和 C# 的 `_framework/` 目录。WebAssembly 文件使用 `application/wasm`。直接返回 `.gz` 文件的原始字节，避免 HTTP 层自动解压。公开的运行时资源需要允许沙箱跨域读取。

## 致谢与许可

PlayCode 使用 [Monaco Editor](https://github.com/microsoft/monaco-editor)、[xterm.js](https://github.com/xtermjs/xterm.js)，以及 Icônes 中的 [Devicon](https://icones.js.org/collection/devicon) 和 [Lucide](https://icones.js.org/collection/lucide) 图标。项目采用 [Apache 2.0](LICENSE) 许可。第三方声明见 [shadcn/ui 许可](public/licenses/shadcn-ui.txt)和构建产物中的 `dist/licenses/`、`dist/runtimes/licenses/`。
