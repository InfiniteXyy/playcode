self.fetch = (function runtimeFetch(base, hashes) {
	const download = globalThis.fetch.bind(globalThis);
	const files = new Map(Object.entries(hashes).map(([path, hash]) => [new URL(path, base).href, hash]));
	let storage;
	async function open() {
		try {
			return await caches.open("playcode-runtimes-v1");
		} catch {
			return;
		}
	}
	return async (input, init) => {
		const url = input instanceof Request ? input.url : String(input);
		const hash = files.get(url);
		const method = init?.method ?? (input instanceof Request ? input.method : "GET");
		if (!hash || method !== "GET") return download(input, init);
		const cache = await (storage ??= open());
		const hit = await cache?.match(url).catch(() => void 0);
		init?.signal?.throwIfAborted();
		if (hit?.ok && hit.body && hit.headers.get("X-PlayCode-Hash") === hash) return hit;
		const response = await download(url + "?v=" + encodeURIComponent(hash.slice(0, 16)), {
			...init,
			integrity: "sha256-" + hash
		});
		if (!response.ok) throw new Error(`Could not load ${url} (HTTP ${response.status})`);
		const file = await response.blob();
		if (cache) {
			const entry = new Response(file, { headers: { "X-PlayCode-Hash": hash } });
			await cache.put(url, entry).catch(() => {});
		}
		return new Response(file);
	};
})(new URL("./", self.location.href).href, {"clang/runtime-manifest.v1.json":"FCCAjQOR/y2KL98qn2u86Pco4Gse0WUQKe2AsiYQFEQ=","clang/bin/clang.wasm.gz":"sRdEONmme3/xHmI1QbmgVywCSp55gIS5sCHdnaLaCHQ=","clang/bin/lld.wasm.gz":"+EKptd88bTJvAmC/0xPBHC4ivIuK4Dh97t6aSvVXec0=","clang/bin/memfs.wasm.gz":"y8qeJ86vvKhAYDo5/HHk+Dv7CFI3yOq4T9BAGsdoBsc=","clang/bin/sysroot.tar.gz":"GV6Ag7rOG6+GAU8TSiENs1TNd4JZiOqsfSYhYc9JbE8=","kotlin/js/kotlin-assets.json":"rsDqUTbNhvkqK9G0r5VgtGSpRquGi5k0IFaEasL8LxU=","kotlin/js/kotlin-stdlib-js.bin.gz":"4kvcDeTahXH6OudSFzOxvxI/rP6ocyNVrM6Yk3y6dl4=","kotlin/js/kotlin-compiler-worker.js.wasm.gz.0":"GTXvQaNkXYyo64j9ElKm4ht5FTcx50RM0S9FMfrNJFw=","kotlin/js/kotlin-compiler-worker.js.wasm.gz.1":"rliaYTjJjOoZDEqoGlRbxfPCpJ8S70WsVcuDZq5adr0=","kotlin/js/libraries/atomicfu.bin.gz":"nRMyTl/C2hsuACWzRrC3h6l7HqQqyZFZk1mH6aPkpMI=","kotlin/js/libraries/kotlin-dom-api-compat.bin.gz":"QnUqFCJfrtvNVkCwt5of3qgI0gm9/JbAOeEBrrzua2I=","kotlin/js/libraries/kotlin-libraries.json":"Ty1OAkkz2+ghgomDQFySTd2+W3eC+0H10rz3IuXo+qE=","kotlin/js/libraries/kotlin-test.bin.gz":"BPbq3Z7cRFPcJJAprZ2MDpeiN8IYwYEuPYRqMYBSB8Q=","kotlin/js/libraries/kotlinx-browser.bin.gz":"rd+Myclj6WhnM7WgH/hwDcw56U1jJ9QmOrCrL6DWSLg=","kotlin/js/libraries/kotlinx-collections-immutable.bin.gz":"tl48YEgaKaewjXxUDuKdOhooW3IoAYXhmbeEnnuyQMs=","kotlin/js/libraries/kotlinx-coroutines-core.bin.gz":"gGtUDXMRAhif08hFmJWV/SsprfSHF1e1T4sE1v6j5WM=","kotlin/js/libraries/kotlinx-datetime.bin.gz":"9aZAAo/HdjCDDMLPPNCxoYUNEuVKwxKfHh7kcdP0PTQ=","kotlin/js/libraries/kotlinx-html.bin.gz":"A++hf9xaGK8vHlh5Xdu+nkBqWzBGyQTD4gFl7z902IA=","kotlin/js/libraries/kotlinx-serialization-core.bin.gz":"3wlabf4il5h0qKjzBP5QtLJsbqr4rJaZKlenaQaW1W8=","kotlin/js/libraries/kotlinx-serialization-json.bin.gz":"IHPjJI5L24cQsmSmDlZDpPpmzS8FuUlh2gr02N2nE4M="});
// Kotlin starts the compiler in a nested data: worker without Cache Storage.
// Only that compiler can request its static files, never the program worker.
function shareKotlinAssets(baseUrl) {
  const root = new URL('js/', baseUrl).href
  self.Worker = class extends Worker {
    constructor(url, options) {
      super(url, options)
      if (options?.name !== 'kotlin-compiler') return
      this.addEventListener('message', async (event) => {
        if (event.data?.type !== 'asset') return
        event.stopImmediatePropagation()
        const port = event.ports[0]
        try {
          const url = new URL(event.data.url).href
          if (!url.startsWith(root)) throw new Error('Invalid Kotlin asset')
          const response = await fetch(url)
          port.postMessage(await response.blob())
        } catch {
          port.postMessage(null)
        } finally {
          port.close()
        }
      })
    }
  }
}

let engine
self.onmessage = async ({ data: { code, script, library, args } }) => {
  try {
    if (!engine) {
      if (library === 'kotlinWasm') shareKotlinAssets(args[0].baseUrl)
      importScripts(script)
      engine = await self[library].createCompiler(...args)
    }
    const result = await engine.run(code)
    if (result.output) self.postMessage({ type: 'write', text: result.output })
    let error
    if (result.errors.length || result.exitCode !== 0) {
      const details = result.errors.join('\n')
      error = details && !result.output.includes(details) ? details : `Exited with code ${result.exitCode}`
    }
    self.postMessage({ type: 'done', error })
  } catch (error) {
    self.postMessage({ type: 'error', text: error.message ?? String(error) })
  }
}
