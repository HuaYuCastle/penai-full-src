import { needSearch, searchWeb, injectSearch, SEARCH_API, searchSupported, searchConf } from '../../src/utils/api.js'
import { DEFAULTS } from '../../src/utils/store.js'

const yes = [
  '今天北京天气怎么样',
  '2026年11月14日有什么科技新闻',
  '帮我查一下 iPhone 17 的价格',
  '最近有什么好电影上映',
  '现在国足比分多少',
  '今天A股大盘怎么样',
  '搜一下今年诺贝尔物理学奖',
  '这周有什么新车发布'
]

const no = [
  '2+3等于几',
  '已知 sinθ=3/5，求 cosθ',
  '解方程 x^2-5x+6=0',
  '帮我写一篇关于春天的作文',
  '什么是光合作用',
  '计算 123*456',
  '请解释牛顿第二定律',
  '把这句话翻译成英文：我今天很累'
]

let bad = 0
for (const t of yes) {
  if (!needSearch(t)) { bad++; console.log('MISS  ', t) }
}
for (const t of no) {
  if (needSearch(t)) { bad++; console.log('FALSE+', t) }
}

// ---- searchWeb：真实返回结构（2026-11-15 抓包精简）----
const fixture = {
  results: [
    {
      title: '上海天气预报', site_name: '天气网', date: '2026-11-14T16:00:00+00:00',
      summary: '15日（今天）\n阴转多云\n19/14℃\n<3级', snippet: '…', url: 'https://x', content: ''
    },
    { title: '上海当前天气', site_name: null, date: null, summary: '小雨 15℃', url: 'https://y' },
    { title: '', site_name: '气象局', date: '2026-11-15T00:00:00Z', summary: '', snippet: '晴 18℃', url: 'https://z' }
  ]
}

let lastReq = null
globalThis.$falcon = {
  jsapi: {
    http: {
      request: async (o) => { lastReq = o; return { result: JSON.stringify(fixture) } }
    }
  }
}

const r = await searchWeb('  今天北京天气\n怎么样  ', 'sk-test', 4)
if (!r.ok) { bad++; console.log('FAIL  searchWeb 应成功，实际 ' + r.error) }
if (r.n !== 3) { bad++; console.log('FAIL  应取到 3 条，实际 ' + r.n) }
if (lastReq.url !== SEARCH_API) { bad++; console.log('FAIL  检索端点不对: ' + lastReq.url) }
if (lastReq.header['Authorization'] !== 'Bearer sk-test') { bad++; console.log('FAIL  检索没带密钥') }
if (lastReq.data.query !== '今天北京天气 怎么样') { bad++; console.log('FAIL  查询串没做空白归一: ' + JSON.stringify(lastReq.data.query)) }
if (lastReq.data.count !== 4) { bad++; console.log('FAIL  count 没传对') }

const b = r.block
if (b.indexOf('【联网检索结果】') !== 0) { bad++; console.log('FAIL  block 缺标题') }
if (b.indexOf('天气网 · 2026-11-14') < 0) { bad++; console.log('FAIL  block 缺站点/日期') }
if (b.indexOf('\n阴转多云') >= 0) { bad++; console.log('FAIL  摘要里的换行没压平，会在笔上撑出空白行') }
if (b.indexOf('undefined') >= 0 || b.indexOf('null') >= 0) { bad++; console.log('FAIL  block 漏出 null/undefined') }

// 超长查询要截到 128 字符以内（接口硬限制）
await searchWeb('啊'.repeat(400), 'sk-test', 2)
if (String(lastReq.data.query).length > 128) { bad++; console.log('FAIL  查询串没截断: ' + lastReq.data.query.length) }

// 设备 curl 层失败要能翻译成人话
globalThis.$falcon.jsapi.http.request = async () => ({ error: 3, result: '{"errorMessage":"errorCode: 28"}' })
const rFail = await searchWeb('今天天气', 'sk-test', 2)
if (rFail.ok) { bad++; console.log('FAIL  超时不该判成成功') }
if (rFail.error.indexOf('超时') < 0) { bad++; console.log('FAIL  超时没翻译成人话: ' + rFail.error) }

// 空结果
globalThis.$falcon.jsapi.http.request = async () => ({ result: '{"results":[]}' })
const rEmpty = await searchWeb('zzzz', 'sk-test', 2)
if (rEmpty.ok) { bad++; console.log('FAIL  空结果不该判成成功') }

// ---- injectSearch：挂到 system 且不改原数组 ----
const orig = [
  { role: 'system', content: '你是老师。' },
  { role: 'user', content: '今天天气' }
]
const injected = injectSearch(orig, '【联网检索结果】\n1. 晴')
if (orig[0].content !== '你是老师。') { bad++; console.log('FAIL  injectSearch 改了原数组（重试会重复叠加）') }
if (injected[0].content.indexOf('你是老师。') !== 0) { bad++; console.log('FAIL  没保留原 system') }
if (injected[0].content.indexOf('【联网检索结果】') < 0) { bad++; console.log('FAIL  没挂上检索结果') }
if (injected[1].content !== '今天天气') { bad++; console.log('FAIL  用户消息被改') }

// 没有 system 时补一条
const inj2 = injectSearch([{ role: 'user', content: 'x' }], '【联网检索结果】\n1. y')
if (inj2.length !== 2 || inj2[0].role !== 'system') { bad++; console.log('FAIL  无 system 时应补一条') }

// 空 block 原样返回
if (injectSearch(orig, '') !== orig) { bad++; console.log('FAIL  空检索结果不该动 messages') }

// ---- v1.12.1：检索开关按「密钥」判断，不再绑 baseUrl ----
// 背景：配置书生（discovery）端点时，旧实现 searchSupported 返回 false、
// searchConf 恒为 null，DeepSeek 检索一失败就静默退回普通回答。
const supported = [
  [{ baseUrl: 'https://api.deepseek.com/v1', keys: {} }, true, '官方 DeepSeek 端点'],
  [{ baseUrl: 'https://discovery-api.intern-ai.org.cn/v1', keys: { deepseek: 'k' } }, true, '第三方中转 + 自备 DeepSeek 密钥'],
  [{ baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus', keys: {} }, true, '阿里云 qwen 系列'],
  [{ baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'Sage-A1.5', keys: {} }, false, '阿里云端点但模型不是 qwen'],
  [{ baseUrl: 'https://x.example/v1', model: 'Sage-A1.5', keys: {} }, false, '自定义端点且无检索密钥'],
  [{ baseUrl: 'https://x.example/v1', model: 'Sage-A1.5', keys: { aliyun: 'k' } }, true, '自定义端点但备了阿里云密钥']
]
for (const [c, want, note] of supported) {
  const got = searchSupported(c)
  if (got !== want) { bad++; console.log('FAIL  searchSupported ' + note + ' 应为 ' + want + '，实际 ' + got) }
}

// searchConf：只要用户填了阿里云密钥就必须给出兜底通道（与 baseUrl 无关）
const sc1 = searchConf({ webSearch: true, baseUrl: 'https://discovery-api.intern-ai.org.cn/v1', model: 'Sage-A1.5', keys: { aliyun: 'ak' } })
if (!sc1) { bad++; console.log('FAIL  书生端点 + 阿里云密钥应能兜底，实际 null') }
else {
  if (sc1.baseUrl !== 'https://dashscope.aliyuncs.com/compatible-mode/v1') { bad++; console.log('FAIL  兜底端点不对: ' + sc1.baseUrl) }
  if (sc1.model !== 'qwen-plus') { bad++; console.log('FAIL  兜底模型不对: ' + sc1.model) }
  if (sc1.apiKey !== 'ak') { bad++; console.log('FAIL  兜底没带阿里云密钥') }
  if (sc1.searchOn !== true || sc1.thinkingMode !== false) { bad++; console.log('FAIL  兜底通道没关思考/没开搜索') }
}

// 关掉开关就不给通道
if (searchConf({ webSearch: false, keys: { aliyun: 'ak' } })) { bad++; console.log('FAIL  开关关闭时不该返回通道') }

// 主接口就是 dashscope 时，允许复用主密钥（调试版有出厂阿里云密钥时优先用它）
const factoryAliyun = (DEFAULTS.keys && DEFAULTS.keys.aliyun) || ''
const sc2 = searchConf({ webSearch: true, baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', apiKey: 'mk', keys: {} })
if (!sc2 || sc2.apiKey !== (factoryAliyun || 'mk')) {
  bad++
  console.log('FAIL  dashscope 主密钥没被复用（实际 ' + (sc2 && sc2.apiKey) + '）')
}

console.log(bad === 0 ? `OK  ${yes.length + no.length} 条判定 + 检索格式化 全部通过` : `FAIL ${bad}`)
process.exit(bad === 0 ? 0 : 1)
