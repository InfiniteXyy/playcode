const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/compiler-D13ypAfb.js","assets/client-CPZQ_TpX.js","assets/reusable-BxoZCc42.js","assets/types-Bi6zO7cJ.js"])))=>i.map(i=>d[i]);
import"./register-CZbhAfyK.js";import{i as e}from"./index-PJT_5vbF.js";var t={extension:`cpp`,keywords:`alignas auto bool break case catch char class const constexpr continue cout cin cerr decltype default delete double else enum false float for if int long namespace new nullptr private protected public return short sizeof static std string struct switch template this throw true try typename unsigned using vector virtual void while printf scanf size_t endl push_back`,members:{"std::":`array cout cin cerr endl string vector pair map unordered_map set queue stack sort max min find size move make_unique make_shared getline to_string`},snippets:{main:`int main() {
	$0
	return 0;
}`,cout:"std::cout << ${1:value} << std::endl;",include:"#include <${1:iostream}>",for:`for (int \${1:i} = 0; $1 < \${2:n}; ++$1) {
	$0
}`},loadRunner:async()=>(await e(async()=>{let{clang:e}=await import(`./compiler-D13ypAfb.js`);return{clang:e}},__vite__mapDeps([0,1,2,3]))).clang(`cpp`)};export{t as default};