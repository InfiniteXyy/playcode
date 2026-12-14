function e(e){let t=e=>self.postMessage(e);self.onmessage=async({data:{code:n}})=>{try{let r=await e(n,e=>t({type:`write`,text:e}));t({type:`done`,error:r||void 0})}catch(e){t({type:`error`,text:e instanceof Error?e.message:String(e)})}}}function t(e){return new URL(`/playcode/runtimes/${e}`,location.origin).href}e(async(e,n)=>{let r=t(`python/`),{loadPyodide:i}=await import(
/* @vite-ignore */
r+`pyodide.mjs`),a=await i({indexURL:r,packageBaseUrl:`https://cdn.jsdelivr.net/pyodide/v314.0.8/full/`,stdout:e=>n(e+`
`),stderr:e=>n(e+`
`)});await a.loadPackagesFromImports(e),await a.runPythonAsync(e)});