// 模型清单、提供商选路与参数适配回归
// 数据来源：书生平台控制台 + DeepSeek 官方 /models（2026-11-15 实测核对）
// 用法：node tools/tests/models_test.mjs
import { MODELS, DEFAULTS } from '../../src/utils/store.js'
import { modelTraits, applyModelTraits, providerOf, canVision, routeConf, pickKey, PROVIDERS } from '../../src/utils/api.js'

let fail = 0
const bad = (msg) => { fail++; console.log('FAIL  ' + msg) }

// ---- 1. 在售模型必须都在列表里 ----
const MUST_HAVE = [
  'Sage-A1.5', 'Agents-A1', 'Sage-A1.5-Taiyi', 'Atria-Dawn',
  'intern-s2', 'qwen3.8-27b', 'glm-5.3', 'kimi-k3.1-pro',
  'deepseek-v4.1-flash-1017',
  'deepseek-flash', 'deepseek-v4-pro', 'qwen-plus'
]
const names = MODELS.map((m) => m.name)
for (const n of MUST_HAVE) {
  if (names.indexOf(n) < 0) bad('缺少模型 ' + n)
}
// 下线项：deepseek-chat 官方已不再返回；Decision-4B 走 SystemOne 协议调不通
// （书生托管的 1017 已于 v1.9.27 应用户要求加回，2026-11-19 实测 active）
for (const n of ['deepseek-chat', 'intern-decision-4b']) {
  if (names.indexOf(n) >= 0) bad(n + ' 不应出现在可选表里')
}
// 加回的书生 1017：必须标书生托管（intern-ds）且带价格
const ds1017 = MODELS.find((m) => m.name === 'deepseek-v4.1-flash-1017')
if (ds1017) {
  if (ds1017.prov !== 'intern-ds') bad('1017 应走 intern-ds 通道（intern 会被智能选路劫持），实际 ' + ds1017.prov)
  if (ds1017.meta.indexOf('书生托管') < 0) bad('1017 meta 应注明书生托管: ' + ds1017.meta)
  if (ds1017.meta.indexOf('1000/4000') < 0) bad('1017 meta 应带价格 1000/4000: ' + ds1017.meta)
}

// ---- 2. 每个模型都要有合法的 prov ----
const PROV_SET = ['intern', 'intern-ds', 'deepseek', 'aliyun']
for (const m of MODELS) {
  if (PROV_SET.indexOf(m.prov) < 0) bad(m.name + ' prov 非法: ' + m.prov)
  if (!PROVIDERS[m.prov]) bad(m.name + ' 的 prov 在 PROVIDERS 里没有对应端点: ' + m.prov)
}

// ---- 3. 元信息完整（类型 / 上下文 / 价格）----
// 调试后门模型（meta 含「调试测试模型」）仅内部测试用、不面向用户比价，
// 无公开价格可标——豁免价格断言；正式可选模型一律必须标。
for (const m of MODELS) {
  const s = m.meta || ''
  const isDebugBackdoor = s.indexOf('调试测试模型') >= 0
  if (!m.name || !m.label) bad('模型缺少 name 或 label: ' + JSON.stringify(m))
  if (!/\d+[KM]/.test(s)) bad(m.name + ' meta 缺上下文长度: ' + s)
  if (!/\d+\/\d+/.test(s) && !isDebugBackdoor) bad(m.name + ' meta 缺价格(输入/输出): ' + s)
  if (!/多模态|纯文本|智能体/.test(s)) bad(m.name + ' meta 缺类型标注: ' + s)
}

// ---- 4. canVision 与 meta 标注必须一致 ----
for (const m of MODELS) {
  const saysTextOnly = m.meta.indexOf('纯文本') >= 0
  if (saysTextOnly && canVision(m.name)) bad(m.name + ' 标了纯文本，canVision 却为真')
  if (!saysTextOnly && !canVision(m.name)) bad(m.name + ' 标了多模态，canVision 却为假')
}

// ---- 5. providerOf 以模型为准，其次看端点 ----
if (providerOf({ model: 'deepseek-flash', baseUrl: 'https://discovery-api.intern-ai.org.cn/v1' }) !== 'deepseek') {
  bad('providerOf 应以模型名优先，把 deepseek-flash 判成书生')
}
if (providerOf({ model: 'my-local-model', baseUrl: 'https://api.deepseek.com/v1' }) !== 'deepseek') {
  bad('providerOf 对未知模型应回落到 baseUrl 判断')
}
if (providerOf({ model: 'my-local-model', baseUrl: 'http://192.168.1.2:1234/v1' }) !== '') {
  bad('providerOf 对自建端点应返回空字符串')
}

// ---- 6. 智能选路不能劫持外部提供商 ----
const base = {
  smartRoute: true,
  thinkingMode: false,
  keys: DEFAULTS.keys,
  baseUrl: 'https://discovery-api.intern-ai.org.cn/v1'
}
const ds = routeConf(Object.assign({}, base, { model: 'deepseek-flash' }), false)
if (ds.model !== 'deepseek-flash') bad('选路把 deepseek-flash 换成了 ' + ds.model)
if (ds.baseUrl !== PROVIDERS.deepseek.baseUrl) bad('选路没把端点切到 DeepSeek：' + ds.baseUrl)
if (ds.apiKey !== DEFAULTS.keys.deepseek) bad('选路没带上 DeepSeek 密钥')

const qw = routeConf(Object.assign({}, base, { model: 'qwen-plus' }), false)
if (qw.model !== 'qwen-plus') bad('选路把 qwen-plus 换成了 ' + qw.model + '（老版本会劫持成 intern-latest）')
if (qw.baseUrl !== PROVIDERS.aliyun.baseUrl) bad('选路没把端点切到阿里云：' + qw.baseUrl)

const sg = routeConf(Object.assign({}, base, { model: 'Sage-A1.5' }), false)
if (sg.model !== 'intern-latest') bad('书生文字通道应仍走快端点 intern-latest，实际 ' + sg.model)
if (sg.baseUrl !== 'https://chat.intern-ai.org.cn/api/v1') bad('书生文字通道端点不对：' + sg.baseUrl)

const sgImg = routeConf(Object.assign({}, base, { model: 'Sage-A1.5' }), true)
if (sgImg.model !== 'internvl3.5-latest') bad('书生图片通道应走 internvl3.5-latest，实际 ' + sgImg.model)

// 书生托管的 1017：模型必须原样保留（这是 v1.9.27 加回它的意义所在），
// 端点与密钥切到 discovery
const ds1017route = routeConf(Object.assign({}, base, { model: 'deepseek-v4.1-flash-1017' }), false)
if (ds1017route.model !== 'deepseek-v4.1-flash-1017') bad('选路把书生 1017 劫持成了 ' + ds1017route.model)
if (ds1017route.baseUrl !== PROVIDERS['intern-ds'].baseUrl) bad('1017 选路端点不对：' + ds1017route.baseUrl)
if (ds1017route.apiKey !== DEFAULTS.keys.discovery) bad('1017 选路没带上 discovery 密钥')

// 发图 + 纯文本模型 → 就近换成同家视觉模型
const proImg = routeConf(Object.assign({}, base, { model: 'deepseek-v4-pro' }), true)
if (proImg.model !== 'deepseek-flash') bad('DeepSeek-V4-Pro 发图应降到 deepseek-flash，实际 ' + proImg.model)

// 关掉智能选路时原样返回
const off = { smartRoute: false, model: 'deepseek-v4-pro', baseUrl: 'https://api.deepseek.com/v1' }
if (routeConf(off, true) !== off) bad('关闭选路后不应改动配置对象')

// ---- 7. 密钥映射 ----
if (pickKey({ baseUrl: 'https://api.deepseek.com/v1', keys: DEFAULTS.keys }) !== DEFAULTS.keys.deepseek) {
  bad('pickKey 没给 DeepSeek 官方端点配上密钥')
}
if (pickKey({ baseUrl: 'https://api.deepseek.com/v1', apiKey: 'sk-mine', keys: DEFAULTS.keys }) !== 'sk-mine') {
  bad('手填 apiKey 应优先于内置密钥')
}

// ---- 8. 参数约束 ----
const t1 = modelTraits('Sage-A1.5-Taiyi')
if (!t1.noThinkParam) bad('Taiyi 应跳过思考参数（实测传了直接 400）')
if (t1.forceTempOne) bad('Taiyi 不该强制温度 1')

const t2 = modelTraits('kimi-k3.1-pro')
if (!t2.forceTempOne) bad('Kimi 应强制温度 1（实测其他值 400）')
if (t2.noThinkParam) bad('Kimi 不该跳过思考参数')

const t3 = modelTraits('Sage-A1.5')
if (t3.noThinkParam || t3.forceTempOne) bad('普通模型不该被加约束')

if (!modelTraits('KIMI-K3.1-PRO').forceTempOne) bad('模型名匹配应忽略大小写')

// DeepSeek 官方没有 temperature 限制，不能误加约束
const t4 = modelTraits('deepseek-flash')
if (t4.forceTempOne || t4.noThinkParam) bad('DeepSeek-Flash 不该被套 Kimi/Taiyi 的约束')

// ---- 9. applyModelTraits 实际改写请求体 ----
const b1 = { temperature: 0.8, model: 'kimi-k3.1-pro' }
applyModelTraits(b1, { model: 'kimi-k3.1-pro' })
if (b1.temperature !== 1) bad('Kimi 请求体温度应被改成 1，实际 ' + b1.temperature)

const b2 = { temperature: 0.8, model: 'Sage-A1.5' }
applyModelTraits(b2, { model: 'Sage-A1.5' })
if (b2.temperature !== 0.8) bad('普通模型温度不该被改，实际 ' + b2.temperature)

const b3 = { temperature: 0.3 }
applyModelTraits(b3, { model: 'Sage-A1.5-Taiyi' })
if (b3.temperature !== 0.3) bad('Taiyi 温度应保持用户设置')

console.log(fail === 0 ? 'OK  models_test 全部通过（' + MODELS.length + ' 个模型）' : 'FAIL ' + fail + ' 项')
process.exit(fail === 0 ? 0 : 1)
