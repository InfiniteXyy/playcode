# PlayCode

[Open PlayCode](https://infinitexyy.github.io/playcode/) · **English** · [简体中文](README.zh-CN.md)

Write and run single-file programs in **14 languages** directly in your browser. Pick a language, edit its example and press **Run**. You can try a different language and come back to your draft later.

![Python code and its terminal output showing a weekly cycling chart](docs/images/workspace.png)

<details>
<summary>Try the cycling chart in Python</summary>

Open the [Python editor](https://infinitexyy.github.io/playcode/python/), paste the code below and press **Ctrl + Enter** or **⌘ + Enter**. Change the distances to redraw the chart.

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

## Using the playground

| Task | How it works |
| --- | --- |
| Choose a language | Open the language menu and search by name or identifier. Try `cpp`, `js` or `ts`. Use arrow keys and Enter, or tap an option. |
| Write code | Monaco highlights syntax, shows suggestions as you type and supports search, undo and snippets. The status bar shows the cursor position, indentation and encoding when space allows. |
| Keep a draft | Each language has a separate draft that saves automatically in this browser. The homepage restores the last language. Download important files before clearing site data. |
| Share code | Open **Share** in the editor toolbar. Choose **Create room** to edit together or **Copy snapshot link** to send an independent copy. A plain language URL still opens the recipient’s own draft or the starter example. |
| Export or reset | Copy your source or download it with its language extension. **Reset code** asks for confirmation, restores the starter example and clears the terminal. Undo can recover the code. |
| Run and stop | **Run** starts a fresh execution. **Stop** ends it and keeps output already received. Switching languages stops the current run and clears its output. |
| Inspect output | The terminal displays text, ANSI colors, errors and run status. Wider panes also show elapsed time. Copy the output, clear it or edit the code and run again. |
| Arrange the workspace | Choose side-by-side or stacked panes. Drag the divider to resize them, or maximize either pane. Small screens stack automatically. Running from a maximized editor reveals the terminal. |
| Customize the editor | Switch between dark and light themes. Open the gear menu to adjust the font from 12 to 24 px, word wrap and line numbers. The browser remembers these settings and your layout. |

### Live rooms and code snapshots

- **Edit together.** Choose **Share → Create room → Copy** and send the full link. Opening it joins the room. Participants see each other’s edits, cursors and selections. Undo affects your own edits. Keep at least one tab with the file open so new participants can join. Once everyone leaves, the invitation alone cannot recover the code.
- **Switch languages together.** Anyone can use the language menu to switch everyone in the room to another language. Each language has its own shared file. A new language opens with its example, and switching back restores the group’s edits. The invitation stays the same and opens the room’s current language and code.
- **Send one version.** Choose **Share → Copy snapshot link**, including from a live room. The recipient can open, edit and run the copy even after you close your tab. Later changes stay separate. Snapshots support up to 256 KiB of UTF-8 source and 16,384 characters in the complete URL. Messaging apps may truncate long links. Download the file to share larger programs.
- **Keep your changes.** Shared editors leave your drafts untouched. Use **Share → Leave room** or **Close snapshot**, then **Keep my draft** to return to the original or **Replace draft** to save the current file. Reloading a snapshot restores the linked version. Opening a link never runs code automatically. Each participant runs the program locally and has their own terminal.

Room links contain the credentials to join and edit. Snapshot links contain compressed, readable code. Share links only with people you trust and remove secrets first. Browsers omit the [URL fragment](https://developer.mozilla.org/en-US/docs/Web/URI/Reference/Fragment) from page requests, but browser history and messaging apps can retain the full link.

**Switching networks.** Keep the room tab open when you change Wi-Fi networks or hotspots. You can keep editing offline. PlayCode checks for missing changes and merges them when a collaborator reconnects. **Share → Reconnect** retries without reloading the editor or clearing your undo history. If the group cannot reconnect, download the file or share a snapshot.

[Yjs](https://docs.yjs.dev/api/document-updates) merges edits and [y-monaco](https://github.com/yjs/y-monaco) connects the document to Monaco. PlayCode uses [Trystero](https://trystero.dev/docs/signaling-strategies/) with public Nostr signaling and STUN for WebRTC. Direct connections can expose your [IP address](https://www.rfc-editor.org/rfc/rfc8828.html) to peers. Rooms also use [MQTT.js](https://github.com/mqttjs/MQTT.js) over secure WebSockets (WSS) for discovery, synchronization and recovery. The editor prefers WebRTC for live edits and can work over WSS alone. Hosting the site on HTTPS or localhost is sufficient.

The default public relays are [EMQX](https://www.emqx.com/en/mqtt/public-mqtt5-broker) on port 8084 and [TBMQ](https://tbmq.io/live-demo/) on port 443. Browsers encrypt code and cursor data with AES-GCM before publishing. The key is derived from the secret in the invitation. Brokers can see connection metadata, the room topic, message size and timing. PlayCode requests clean sessions and publishes without message retention. Public services can impose limits or go offline. Avoid sensitive code. To change the relays, set `VITE_ROOM_BROKERS` to a comma-separated list of WSS MQTT endpoints before building, for example `wss://relay.example.org/mqtt` with [Eclipse Mosquitto](https://mosquitto.org/). Build settings are public, so keep credentials out of them.

### Code suggestions

JavaScript and TypeScript use Monaco’s language service for type inference, property completion and parameter hints. Try typing `route.` after creating an object. Other languages offer local keywords, snippets, nearby identifiers and selected library members such as Python’s `math.sqrt` and C++’s `std::cout`. Suggestions run locally.

<p>
  <img src="docs/images/typescript.png" width="69%" alt="TypeScript suggesting properties of route in the light theme with stacked panes" />
  <img src="docs/images/mobile.png" width="29.25%" alt="JavaScript running on a narrow mobile screen with output below the editor" />
</p>

### Keyboard shortcuts

Open **Shortcuts** in the status bar for a quick reference.

| Action | Windows / Linux | macOS |
| --- | --- | --- |
| Run | Ctrl + Enter | ⌘ + Enter |
| Show suggestions | Ctrl + Space | Ctrl + Space |
| Accept a suggestion | Tab | Tab |
| Find | Ctrl + F | ⌘ + F |
| Undo | Ctrl + Z | ⌘ + Z |
| Restore both panes | Esc | Esc |

## Languages and runtimes

Opening the menu loads language icons. Selecting a language loads its editor support. The compiler or runtime downloads on the first run. When the browser allows storage, PlayCode saves WASM and toolchain files in Cache Storage. After a reload or language switch, the runtime still needs to initialize, but it can reuse those files. Changed or evicted files download on demand.

C, C++, Go, Java, Kotlin, PHP, Ruby, Rust and Swift also reuse the toolchain in memory for consecutive runs. Each run executes the current code. Clicking **Stop**, switching languages or reloading the page releases the toolchain from memory.

| Language | Download | Browser runtime |
| --- | --- | --- |
| [C](https://infinitexyy.github.io/playcode/c/) | `main.c` | FTLC targeting WASI (GNU C23) |
| [C++](https://infinitexyy.github.io/playcode/cpp/) | `main.cpp` | FTLC targeting WASI (C++23) |
| [C#](https://infinitexyy.github.io/playcode/csharp/) | `main.cs` | Roslyn on .NET WebAssembly |
| [Go](https://infinitexyy.github.io/playcode/go/) | `main.go` | Yaegi |
| [Java](https://infinitexyy.github.io/playcode/java/) | `main.java` | javac and TeaVM |
| [JavaScript](https://infinitexyy.github.io/playcode/javascript/) | `main.js` | Browser JavaScript engine |
| [Kotlin](https://infinitexyy.github.io/playcode/kotlin/) | `main.kt` | K2 targeting JavaScript |
| [Lua](https://infinitexyy.github.io/playcode/lua/) | `main.lua` | Wasmoon |
| [PHP](https://infinitexyy.github.io/playcode/php/) | `main.php` | PHP.wasm |
| [Python](https://infinitexyy.github.io/playcode/python/) | `main.py` | Pyodide |
| [Ruby](https://infinitexyy.github.io/playcode/ruby/) | `main.rb` | CRuby on WebAssembly |
| [Rust](https://infinitexyy.github.io/playcode/rust/) | `main.rs` | Miri |
| [Swift](https://infinitexyy.github.io/playcode/swift/) | `main.swift` | Swift frontend and wasm-ld |
| [TypeScript](https://infinitexyy.github.io/playcode/typescript/) | `main.ts` | Sucrase and the browser JavaScript engine |

### Language pages and SEO

Each language name in the table opens its editor directly. A refresh keeps the selected language. The [sitemap](https://infinitexyy.github.io/playcode/sitemap.xml) lists the homepage and all 14 language pages.

The build generates static HTML with a unique title, description, canonical URL, Open Graph tags, a social preview image and `WebApplication` structured data for each page. Visitors and crawlers can read the example and follow language links without JavaScript. Editing and running code require JavaScript.

### Execution limits

- Each run has a **120-second** time limit, including loading, and a **100,000-character** output limit.
- The terminal is output-only. Put sample inputs in your code. Library and system API support depends on the browser runtime.
- C and C++ share one [WebAssembly build of FTLC](https://github.com/ai-ecoverse/homescoop/tree/main/packages/wasi-ftlc) with built-in standard libraries. FTLC's [experimental WASI target](https://github.com/rysana-os/ftlc/blob/master/docs/targets/wasm.md) does not support processes, threads or sockets.
- Some toolchains download tens of megabytes. Python imports can fetch additional packages from the Pyodide CDN. The playground runs code locally without a compilation server.
- The automated tests use Chromium. Use a current version for the tested experience.

## Local development

Use Node.js 24.18 or later and pnpm 12.29.0, pinned in [package.json](package.json).

```sh
pnpm install --frozen-lockfile
pnpm dev
```

### Build and test

```sh
pnpm typecheck
pnpm build
pnpm exec playwright install --only-shell chromium
pnpm test
pnpm serve
```

The build type-checks with TypeScript 7 and writes the site to `dist/`. Playwright starts a preview server for the tests. To test a running server, set `PLAYCODE_URL` to its full base URL. Run `pnpm serve` after testing for a manual preview.

### Project structure

- [UI](src/components/) uses React, [shadcn/ui](https://ui.shadcn.com/docs/installation/vite) and [Tailwind CSS](https://tailwindcss.com/docs/installation/using-vite). Shared components are in [ui](src/components/ui/). Theme colors live in [style.css](src/style.css), [Monaco themes](src/module/editor-theme.ts) and the [terminal](src/components/terminal.tsx).
- [Language modules](src/languages/) define the catalog, lazy imports, examples and completions. Monaco bundles its own JavaScript and TypeScript language service.
- [Runtime adapters](src/runtime/) handle execution in workers or browser sandboxes. The [asset configuration](scripts/runtimes.ts) maps toolchain files for development and static builds.
- [Share links](src/module/share-links.ts) handle invitations and snapshot encoding. The [room module](src/module/room.ts) only loads when creating or joining a room. The [sharing tests](tests/sharing.spec.ts) simulate signaling and MQTT brokers locally, establish real WebRTC connections and test network interruptions in isolated Chromium sessions.
- [Tests](tests/) cover all 14 examples, lazy loading, completion, drafts, cancellation, error recovery, keyboard controls, mobile layouts, static pages and browser history.

### Add a language

1. Add the name, page description and example to [language metadata](src/languages/metadata.ts). The ID becomes the editor's URL path.
2. Implement `LanguageSupport` in `src/languages/<id>/index.ts`. Register the Monaco language and provide an extension and optional suggestions. Keep execution code behind `loadRunner`. Register the lazy icon and module in the [catalog](src/languages/index.ts).
3. Reuse a runtime adapter or add a runner beside the language. Honor the supplied `AbortSignal` and register any static assets in [scripts/runtimes.ts](scripts/runtimes.ts).
4. Add a runnable example to [the browser tests](tests/playcode.spec.ts).

### Deploy

The [GitHub Actions workflow](.github/workflows/main.yml) builds and tests with `GH_PAGES=1` for the `/playcode/` base path. Successful pushes to `main` publish to `gh-pages`.

When hosting elsewhere, set `siteUrl` in [src/site.ts](src/site.ts) to the public base URL with a trailing slash. Match the Vite base path to your hosting path. Serve each directory’s own `index.html` generated by the [page builder](scripts/pages.tsx).

To self-host, serve the entire `dist/` directory. Preserve `runtimes/` and the C# `_framework/` directory. Serve WebAssembly as `application/wasm` and `.gz` archives as raw bytes without HTTP gzip decoding. Allow cross-origin reads of public runtime assets for sandboxed execution.

## Credits and license

PlayCode uses [Monaco Editor](https://github.com/microsoft/monaco-editor) and [xterm.js](https://github.com/xtermjs/xterm.js). Icons come from the [Devicon](https://icones.js.org/collection/devicon) and [Lucide](https://icones.js.org/collection/lucide) collections on Icônes.

The project is licensed under [Apache 2.0](LICENSE). See the [shadcn/ui notice](public/licenses/shadcn-ui.txt) and the bundled notices in `dist/licenses/` and `dist/runtimes/licenses/`.
