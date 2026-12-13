// Retain the compilers' relative asset paths. None of these URLs are fetched until Run.
function copy(root: string, pattern: string, dest: string) {
  return {
    src: `${root}/${pattern}`,
    dest: 'runtimes/' + dest,
    rename: { stripBase: root.split('/').length },
  }
}

export const runtimeAssets = [
  copy('node_modules/@live-codes/clang-wasm/assets', '{bin/*,runtime-manifest.v1.json}', 'clang'),
  copy('node_modules/@live-codes/clang-wasm/dist', 'clang-wasm.global.js', 'clang'),
  copy('node_modules/@live-codes/kotlin-wasm/assets', 'js/**/*', 'kotlin'),
  copy('node_modules/@live-codes/kotlin-wasm/dist', 'kotlin-wasm.global.js', 'kotlin'),
  copy('node_modules/@live-codes/swift-wasm', '{dist,toolchain}/**/*', 'swift'),
  copy('node_modules/@live-codes/rust-wasm/dist', 'worker.iife.js', 'rust'),
  copy('node_modules/@live-codes/wasm-rustc', '{bin,lib}/**/*', 'rust'),
  copy('node_modules/@live-codes/blazor-wasm', '{_framework/**/*,blazor-wasm.js,refs.zip}', 'csharp'),
  copy('src/languages/csharp', 'host.html', 'csharp'),
  copy('node_modules/@browserrun/sandrun/dist', '*.js', 'sandrun'),
  copy('node_modules/@browserrun/sandrun/dist/runtimes', '{wasi,sucrase}.js', 'sandrun'),
  copy('node_modules/@browserrun/go', 'yaegi.wasm', 'go'),
  copy('node_modules/@browserrun/java', '*.{bin,js,wasm}', 'java'),
  copy('node_modules/@ruby/3.4-wasm-wasi/dist', 'ruby+stdlib.wasm', 'ruby/dist'),
  copy('node_modules/@ruby/wasm-wasi/dist', 'browser.umd.js', 'ruby/dist'),
  copy('node_modules/pyodide', '{*.mjs,*.wasm,pyodide-lock.json,python_stdlib.zip}', 'python'),
  copy('node_modules/@php-wasm/web-8-5', '{jspi,asyncify}/{php_8_5.js,*/php_8_5.wasm}', 'php'),
  copy(
    'node_modules',
    '@live-codes/{clang,blazor,kotlin,swift}-wasm/{LICENSE,NOTICE,THIRD-PARTY-NOTICES.md,licenses/*}',
    'licenses',
  ),
  copy('node_modules', '@browserrun/{go,java,sandrun}/{LICENSE,NOTICE.md,THIRD_PARTY_NOTICES.md}', 'licenses'),
  copy('node_modules', '@php-wasm/web-8-5/LICENSE', 'licenses'),
]
