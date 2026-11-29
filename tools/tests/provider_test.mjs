// 请求体构造回归：三个提供商的端点拼接、思考开关、密钥、搜索参数
// 用桩替掉设备 jsapi，只验「发出去的 JSON 长什么样」
// 用法：node tools/tests/provider_test.mjs
import { chatOnce } from '../../src/utils/api.js'
import { DEFAULTS } from '../../src/utils/store.js'

let last = null
globalThis.$falcon = {
  jsapi: {
    http: {
      request: async (o) => {
        last = o
        return { result: JSON.stringify({ choices: [{ message: { content: '好' } }], usage: { total_tokens: 1 } }) }
      }
    }
  }
}

let fail = 0
const bad = (m) => { fail++; console.log('FAIL  ' + m) }
const ask = (conf) => chatOnce(Object.assign({ keys: DEFAULTS.keys, temperature: 0.6 }, conf), [
  { role: 'user', content: '你好' }
])

// ---- DeepSeek 官方 ----
await ask({ baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-flash', thinkingMode: false })
if (last.url !== 'https://api.deepseek.com/v1/chat/completions') bad('DeepSeek 端点拼接错误: ' + last.url)
if (!last.header.Authorization.endsWith(DEFAULTS.keys.deepseek)) bad('DeepSeek 没选对密钥')
if (!last.data.thinking || last.data.thinking.type !== 'disabled') {
  bad('关闭深度思考时必须下发 thinking.type=disabled，实际 ' + JSON.stringify(last.data.thinking))
}
if (last.data.model !== 'deepseek-flash') bad('模型名被改: ' + last.data.model)
// 时间基准要注入
if (last.data.messages[0].role !== 'system' || last.data.messages[0].content.indexOf('时间基准') < 0) {
  bad('DeepSeek 请求缺时间基准 system')
}

await ask({ baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-flash', thinkingMode: true })
if (!last.data.thinking || last.data.thinking.type !== 'enabled') {
  bad('开启深度思考时应下发 thinking.type=enabled，实际 ' + JSON.stringify(last.data.thinking))
}

// DeepSeek 不该被塞书生专属参数
if (last.data.enable_thinking !== undefined || last.data.thinking_mode !== undefined) {
  bad('DeepSeek 请求里混进了书生专属思考参数')
}

// ---- 书生 discovery ----
await ask({ baseUrl: 'https://discovery-api.intern-ai.org.cn/v1', model: 'Sage-A1.5', thinkingMode: false })
if (last.url !== 'https://discovery-api.intern-ai.org.cn/v1/chat/completions') bad('书生端点拼接错误: ' + last.url)
if (last.data.enable_thinking !== false) bad('书生关闭思考应下发 enable_thinking=false')
if (last.data.thinking !== undefined) bad('书生请求里混进了 thinking 对象')

// Taiyi 不认思考参数
await ask({ baseUrl: 'https://discovery-api.intern-ai.org.cn/v1', model: 'Sage-A1.5-Taiyi', thinkingMode: false })
if (last.data.enable_thinking !== undefined) bad('Taiyi 不能下发 enable_thinking（实测 400）')

// ---- 阿里云 ----
await ask({ baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus', webSearch: true })
if (!last.data.enable_search) bad('阿里云普通联网应下发 enable_search=true')
if (last.data.search_options !== undefined) bad('非强制搜索不该带 search_options')

await ask({ baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus', webSearch: true, searchOn: true })
if (!last.data.search_options || last.data.search_options.forced_search !== true) {
  bad('强制搜索应下发 forced_search=true')
}

// ---- 温度约束 ----
await ask({ baseUrl: 'https://discovery-api.intern-ai.org.cn/v1', model: 'kimi-k3.1-pro', temperature: 0.3 })
if (last.data.temperature !== 1) bad('Kimi 温度应被强制为 1，实际 ' + last.data.temperature)

// ---- 空密钥 ----
const r0 = await chatOnce({ baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-flash', keys: {} }, [{ role: 'user', content: 'x' }])
if (r0.ok || r0.error.indexOf('密钥') < 0) bad('缺密钥应直接拦下并提示，实际 ' + r0.error)

console.log(fail === 0 ? 'OK  provider_test 全部通过' : 'FAIL ' + fail + ' 项')
process.exit(fail === 0 ? 0 : 1)
