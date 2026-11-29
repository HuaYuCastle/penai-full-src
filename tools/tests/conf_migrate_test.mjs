// 提示词迁移与出厂文案回归
// - migrateFracPrompt：rev6 的局部替换函数，仍服务 rev<6 的老配置
// - rev7 起整段替换，因此直接对 DEFAULTS.systemPrompt 的文案质量做断言
// 用法：node tools/tests/conf_migrate_test.mjs
import { migrateFracPrompt, DEFAULTS, loadConf } from '../../src/utils/store.js'

const OLD_SEG = '（分数例外：请用 \\frac{分子}{分母} 写法，显示时会自动变成上下结构，比 1/2 横写更清晰）'
const cases = [
  {
    name: '旧括号段整体替换',
    input: '你是化学老师，只讲重点。' + OLD_SEG + '不要写表格。',
    want: ['只讲重点', '不要写表格', '½ 或 a/b 的紧凑形式'],
    notWant: ['上下结构']
  },
  {
    name: '自定义内容不丢失',
    input: '【自定义开头】' + OLD_SEG + '【自定义结尾】每题限 80 字。',
    want: ['【自定义开头】', '【自定义结尾】', '每题限 80 字'],
    notWant: ['上下结构']
  },
  {
    name: '无括号的散句',
    input: '公式用普通文本，显示时会自动变成上下结构这样更清楚，别用表格。',
    want: ['½ 或 a/b 的紧凑形式', '别用表格'],
    notWant: []
  },
  {
    name: '完全无关的自定义提示词保持原样',
    input: '你是一位小学老师，回答简短，用比喻。',
    want: ['小学老师'],
    notWant: []
  }
]

let fail = 0
for (const c of cases) {
  const out = migrateFracPrompt(c.input)
  for (const w of c.want) if (out.indexOf(w) < 0) { fail++; console.log('FAIL  ' + c.name + ' 缺少: ' + w + '\n      ' + out) }
  for (const w of c.notWant) if (out.indexOf(w) >= 0) { fail++; console.log('FAIL  ' + c.name + ' 仍含: ' + w + '\n      ' + out) }
}
const untouched = '你是一位小学老师，回答简短，用比喻。'
if (migrateFracPrompt(untouched) !== untouched) { fail++; console.log('FAIL  无关提示词被改写') }

// ---- rev7 出厂文案断言 ----
const P = DEFAULTS.systemPrompt

if (DEFAULTS.confRev !== 10) { fail++; console.log('FAIL  DEFAULTS.confRev 应为 10，实际 ' + DEFAULTS.confRev) }
if (DEFAULTS.model !== 'Sage-S2.1-Flash') { fail++; console.log('FAIL  调试默认模型应为 Sage-S2.1-Flash，实际 ' + DEFAULTS.model) }
if (DEFAULTS.keys.discovery !== '__PUBLIC_NO_KEY__') { fail++; console.log('FAIL  调试默认 discovery 密钥未换成测试密钥') }

// rev9：结构式输出要求带分子式，供客户端交叉校验
if (P.indexOf('分子式必须与 SMILES 一致') < 0) { fail++; console.log('FAIL  新提示词缺少分子式校验要求') }
if (P.indexOf('@//smiles/ 该分子的SMILES 中文名 分子式') < 0) { fail++; console.log('FAIL  @//smiles/ 约定没有分子式段') }

// rev7 的核心目的：消除「禁止 LaTeX」与「分数用 \frac」的自相矛盾
if (P.indexOf('frac') >= 0) { fail++; console.log('FAIL  新提示词仍含 frac 指令') }
if (P.indexOf('上下结构') >= 0) { fail++; console.log('FAIL  新提示词仍含「上下结构」旧承诺') }

// 时间由 stampTime 每次动态注入，提示词里写死年份明年就会自相矛盾
if (P.indexOf('现在是2026') >= 0 || P.indexOf('现在是2027') >= 0) {
  fail++; console.log('FAIL  新提示词硬编码了年份')
}
if (P.indexOf('时间基准') >= 0) { fail++; console.log('FAIL  提示词不该复述时间基准') }

// 保留下来且必须存在的关键约束
const mustHave = [
  ['sin、cos、tan', '三角函数纯文本约束'],
  ['@//smiles/', '分子结构指令'],
  ['一次最多 3 个', 'SMILES 数量上限'],
  ['不要用表格', '禁用表格'],
  ['不能只给结论', '解析深度要求'],
  ['题目分析', '输出格式模板'],
  ['分步解析', '输出格式模板'],
  ['a/b', '分数写法'],
  ['(x+1)/(x-1)', '复杂分数加括号示例']
]
for (const [kw, why] of mustHave) {
  if (P.indexOf(kw) < 0) { fail++; console.log('FAIL  新提示词缺少「' + kw + '」（' + why + '）') }
}
// 用户要求（2026-11-29）：删去「高中老师/高三学生」角色段，核心规范直接开头
if (P.indexOf('高中老师') >= 0 || P.indexOf('高三') >= 0) {
  fail++; console.log('FAIL  角色段未删除干净')
}
if (P.indexOf('【最高优先级｜输出硬约束】') !== 0 || P.indexOf('公式写法') > 100) {
  fail++; console.log('FAIL  优先级段头/公式规范位置不对')
}
const FORMAT_MARKS = [
  ['1. 公式写法', '规则编号'],
  ['2. 化学结构', '规则编号'],
  ['生成前自检', '生成前自检清单'],
  ['正误示范', '正误成对示范'],
  ['结构化信息替代表格（三选一）', '结构化信息替代格式'],
  ['①键值对', '替代格式命名'],
  ['②分组文本', '替代格式命名'],
  ['③项目符号', '替代格式命名']
]
for (const [kw, why] of FORMAT_MARKS) {
  if (P.indexOf(kw) < 0) { fail++; console.log('FAIL  新提示词缺少「' + kw + '」（' + why + '）') }
}

// 格式模板结尾必须干净：最后一行是「答案」，不能粘着别的话
const lines = P.split('\n')
const ansIdx = lines.indexOf('答案')
if (ansIdx < 0) { fail++; console.log('FAIL  格式模板缺少独立的「答案」行') }
else if (ansIdx === lines.length - 1) { fail++; console.log('FAIL  「答案」后没有后续说明，模板结尾空洞') }
else {
  const next = lines[ansIdx + 1]
  if (/^[^\s]/.test(next) && next.indexOf('非解题类问题') !== 0) {
    fail++; console.log('FAIL  「答案」下一行被污染: ' + next.slice(0, 30))
  }
}

// ---- rev8：模型名迁移 + 新密钥槽补齐（走真实 loadConf）----
// 用内存桩替掉设备的 storage，验证从 rev7 老配置升级后的结果
globalThis.__PENAI = {}
globalThis.$falcon = {
  jsapi: {
    storage: {
      getStorage: async (o) => ({ data: globalThis.__PENAI[o.key] || '' }),
      setStorage: async (o) => { globalThis.__PENAI[o.key] = o.data; return true }
    }
  }
}

const oldConf = {
  confRev: 7,
  model: 'deepseek-v4.1-flash-1017',
  baseUrl: 'https://discovery-api.intern-ai.org.cn/v1',
  systemPrompt: DEFAULTS.systemPrompt,
  keys: { discovery: 'd', intern: 'i', aliyun: 'a' } // 老配置没有 deepseek 槽
}
globalThis.__PENAI['penai_conf_v1'] = JSON.stringify(oldConf)
const migrated = await loadConf()

if (migrated.model !== 'deepseek-flash') {
  fail++; console.log('FAIL  rev8 未把 deepseek-v4.1-flash-1017 迁到 deepseek-flash，实际 ' + migrated.model)
}
if (migrated.confRev !== 10) { fail++; console.log('FAIL  rev8/9/10 没写回 confRev，实际 ' + migrated.confRev) }
if (!migrated.keys.deepseek) { fail++; console.log('FAIL  老配置没有补齐 deepseek 密钥槽') }
if (migrated.keys.discovery !== 'd') { fail++; console.log('FAIL  用户已有的密钥被覆盖') }
if (migrated.baseUrl !== oldConf.baseUrl) { fail++; console.log('FAIL  rev8 不该改动用户填的 baseUrl') }

// 用户本来用 Sage：rev8 不该换模型，但 rev10 会把旧默认 Sage-A1.5 换成
// Sage-S2.1-Flash（调试测试模型切换）——这是预期行为，断言随之更新
globalThis.__PENAI['penai_conf_v1'] = JSON.stringify({
  confRev: 7, model: 'Sage-A1.5', baseUrl: oldConf.baseUrl,
  systemPrompt: DEFAULTS.systemPrompt, keys: { discovery: 'd' }
})
const keep = await loadConf()
if (keep.model !== 'Sage-S2.1-Flash') { fail++; console.log('FAIL  rev10 未把旧默认 Sage-A1.5 换成 Sage-S2.1-Flash：' + keep.model) }
if (keep.keys.discovery !== 'd') { fail++; console.log('FAIL  rev10 覆盖了用户手填的 discovery 密钥') }

// ---- rev10：调试测试模型与密钥切换 ----
// 场景 1：旧默认模型 + 旧内置密钥 → 双双换新
const OLD_KEY = '__PUBLIC_NO_KEY__'
globalThis.__PENAI['penai_conf_v1'] = JSON.stringify({
  confRev: 9, model: 'Sage-A1.5', baseUrl: oldConf.baseUrl,
  systemPrompt: DEFAULTS.systemPrompt, keys: { discovery: OLD_KEY }
})
const m10 = await loadConf()
if (m10.model !== 'Sage-S2.1-Flash') { fail++; console.log('FAIL  rev10 未换测试模型：' + m10.model) }
if (m10.keys.discovery !== DEFAULTS.keys.discovery) { fail++; console.log('FAIL  rev10 未换测试密钥') }
if (m10.confRev !== 10) { fail++; console.log('FAIL  rev10 没写回 confRev，实际 ' + m10.confRev) }

// 场景 2：用户手选模型 + 手填密钥 → 一律不动
globalThis.__PENAI['penai_conf_v1'] = JSON.stringify({
  confRev: 9, model: 'deepseek-flash', baseUrl: oldConf.baseUrl,
  systemPrompt: DEFAULTS.systemPrompt, keys: { discovery: '我的key' }
})
const keep10 = await loadConf()
if (keep10.model !== 'deepseek-flash') { fail++; console.log('FAIL  rev10 误改了用户手选的模型：' + keep10.model) }
if (keep10.keys.discovery !== '我的key') { fail++; console.log('FAIL  rev10 覆盖了用户手填的密钥') }

// ---- rev9：结构式约定补分子式，自定义内容保留 ----
const OLD_P8 = '自定义开头。需要展示某个分子结构时，另起一行单独写：@//smiles/ 该分子的SMILES 中文名，例如 @//smiles/ c1ccccc1O 苯酚。只对含碳骨架的有机物写这一行，离子和无机物用化学式文字表示即可。SMILES 必须化学正确，一次最多 3 个，不确定就不写。自定义结尾。'
globalThis.__PENAI['penai_conf_v1'] = JSON.stringify({
  confRev: 8, model: 'Sage-A1.5', systemPrompt: OLD_P8, keys: { discovery: 'd' }
})
const m9 = await loadConf()
if (m9.confRev !== 10) { fail++; console.log('FAIL  rev9/10 没写回 confRev，实际 ' + m9.confRev) }
if (m9.systemPrompt.indexOf('分子式必须与 SMILES 一致') < 0) {
  fail++; console.log('FAIL  rev9 没给旧提示词补上分子式要求')
}
if (m9.systemPrompt.indexOf('自定义开头') < 0 || m9.systemPrompt.indexOf('自定义结尾') < 0) {
  fail++; console.log('FAIL  rev9 覆盖了用户自定义内容：' + m9.systemPrompt)
}
if (m9.systemPrompt.indexOf('中文名，例如') >= 0) {
  fail++; console.log('FAIL  rev9 没替换掉旧的 @//smiles/ 例句')
}

// 完全自定义、没写过 @//smiles/ 的提示词一个字都不该动
const CUSTOM = '你是一位小学老师，回答简短，用比喻。'
globalThis.__PENAI['penai_conf_v1'] = JSON.stringify({
  confRev: 8, model: 'Sage-A1.5', systemPrompt: CUSTOM, keys: { discovery: 'd' }
})
const c9 = await loadConf()
if (c9.systemPrompt !== CUSTOM) { fail++; console.log('FAIL  rev9 改动了完全自定义的提示词') }

console.log(fail === 0 ? 'OK  conf_migrate_test 全部通过' : 'FAIL ' + fail + ' 项')
process.exit(fail === 0 ? 0 : 1)
