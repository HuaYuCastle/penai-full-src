// 化学方程式条件排版测试（v1.16.0）
//
// 依据：2026-11-28 端到端实测（DeepSeek + CORE_PROMPT），模型对反应条件
// 有三种写法；本模块把它们统一成「条件小字画在箭头上方」。
// 失败模式有两种：条件没提出来（箭头还驮着一串括号文字），以及把普通文本
// 改坏（数学行、非化学行被当成方程式）。用例一半是"提得出"，一半是"不许动"。
//
// 用法：node tools/tests/eq_test.mjs
import { parseEqLine } from '../../src/utils/eq.js'
import { readFileSync } from 'fs'

let bad = 0
function ok(cond, msg) {
  if (!cond) { console.log('FAIL ' + msg); bad++ }
  else console.log('ok   ' + msg)
}

// ---- 1. 真实模型输出的三种写法（端到端实测原文） ----
{
  const r = parseEqLine('2H₂O₂ →（MnO₂ 催化）2H₂O + O₂↑')
  ok(!!r, '条件紧跟箭头：应识别')
  if (r) {
    ok(r.filter(s => s.k === 'c').length === 1, '条件紧跟箭头：恰 1 个条件段')
    const c = r.filter(s => s.k === 'c')[0]
    ok(c.arrow === '→' && c.cond === 'MnO₂ 催化', '条件紧跟箭头：箭头与条件内容正确（' + c.arrow + ',' + c.cond + '）')
    ok(r.map(s => s.k === 't' ? s.s : '').join('').indexOf('2H₂O₂') >= 0, '条件提出后反应物保留')
    ok(r.map(s => s.k === 't' ? s.s : '').join('').indexOf('O₂↑') >= 0, '条件提出后生成物与 ↑ 保留')
  }
}
{
  const r = parseEqLine('C₂H₅OH + 3O₂ → 2CO₂ + 3H₂O（条件：点燃）')
  ok(!!r, '条件在式子末尾（条件：前缀）：应识别')
  if (r) {
    const c = r.filter(s => s.k === 'c')[0]
    ok(c && c.cond === '点燃', '条件在式子末尾：前缀应剥掉，实得 ' + (c && c.cond))
    ok(r.map(s => s.k === 't' ? s.s : '').join('').indexOf('（条件') < 0, '条件在式子末尾：括号不残留')
  }
}
{
  const r = parseEqLine('N₂ + 3H₂ ⇌ 2NH₃（高温、高压、催化剂）')
  ok(!!r, '可逆反应尾缀条件：应识别')
  if (r) {
    const c = r.filter(s => s.k === 'c')[0]
    ok(c && c.arrow === '⇌', '可逆反应：箭头应为 ⇌')
    ok(c && c.cond === '高温、高压、催化剂', '可逆反应：多条件全文保留，实得 ' + (c && c.cond))
  }
}

// ---- 2. 其他写法 ----
{
  const r = parseEqLine('C + O₂ =(点燃)= CO₂')
  ok(!!r, '老式 =(点燃)=：应识别')
  if (r) {
    const c = r.filter(s => s.k === 'c')[0]
    ok(c && c.arrow === '=' && c.cond === '点燃', '老式写法：等号当箭头，条件点燃')
  }
}
{
  const r = parseEqLine('CH₄ + 2O₂ →(点燃) CO₂ + 2H₂O')
  ok(!!r && r.filter(s => s.k === 'c')[0].cond === '点燃', '半角括号写法：应识别')
}

// ---- 3. 不许动的（无条件 / 非化学 / 数学） ----
const noTouch = [
  ['2H₂ + O₂ = 2H₂O', '化学方程式但没写条件'],
  ['x = (-b±√(b²-4ac))/(2a)', '数学：求根公式'],
  ['y = 2x/3 + 1/4', '数学：分式'],
  ['x = 1（舍）', '数学：增根标注'],
  ['成绩 →（提高）90 分', '非化学：中文主语'],
  ['ΔH = -571.6 kJ/mol', '物理：焓变'],
  ['x → 0（当 x→0+）', '数学：极限记号'],
  ['2H₂O₂ → 2H₂O + O₂↑', '化学方程式但无任何条件括号'],
  ['A → B（放热）', '括号里不是条件词'],
  ['A → B（气体）', '括号里是状态说明'],
  ['ab', '短文本'],
  ['', '空串']
]
for (const [line, why] of noTouch) {
  ok(parseEqLine(line) === null, '不许动：' + why + '（' + line.slice(0, 24) + '）')
}

// ---- 4. 条件词表的边界（用真实化学式；A/B 这类无数字符号过不了化学门槛） ----
ok(parseEqLine('2H₂ + O₂ →（点燃）2H₂O') !== null, '条件词表：点燃')
ok(parseEqLine('H₂ →（Δ）H₂') !== null, '条件词表：Δ')
{
  const r = parseEqLine('CaCO₃ →（高温）CaO + CO₂↑')
  ok(r !== null, '条件词表：高温')
  const r2 = parseEqLine('2H₂O →（通电）2H₂↑ + O₂↑')
  ok(r2 !== null, '条件词表：电解')
  const r3 = parseEqLine('CaCO₃ →（煅烧）CaO + CO₂↑')
  ok(r3 !== null, '条件词表：煅烧')
  const r4 = parseEqLine('C₂H₅OH →（浓硫酸，170℃）C₂H₄↑ + H₂O')
  ok(r4 !== null, '条件词表：浓硫酸+温度')
}

// ---- 4b. ASCII 夹条件（v1.19.2）：'--Cu/Δ-->' 与 beautify 后的 '--Cu/Δ→' ----
{
  const a = parseEqLine('CH₃CH₂OH --Cu/Δ--> CH₃CHO + H₂')
  ok(a !== null, 'ASCII 夹条件：原始写法应识别')
  if (a) ok(a.some(s => s.k === 'c' && s.cond === 'Cu/Δ'), 'ASCII 夹条件：条件提为 Cu/Δ')
  // 真实管线里 fmt.fixArrow 先把 '-->' 转成 '→'，设备上实际是 '--Cu/Δ→'
  const b = parseEqLine('CH₃CH₂OH --Cu/Δ→ CH₃CHO + H₂')
  ok(b !== null && b.some(s => s.k === 'c' && s.cond === 'Cu/Δ'), 'ASCII 夹条件：beautify 后形态同样识别')
  const c = parseEqLine('N₂ + 3H₂ --高温高压催化剂--> 2NH₃')
  ok(c !== null && c.some(s => s.k === 'c' && s.cond === '高温高压催化剂'), 'ASCII 夹条件：中文长条件')
  // 不许动：双横线里夹的不是条件
  ok(parseEqLine('步骤一 -- 3 → 步骤二') === null, 'ASCII 夹条件：无词条数字不误伤')
  ok(parseEqLine('x -- 2 → 5') === null, 'ASCII 夹条件：数学式不误伤')
}

// ---- 5. 接线（源码级断言；v1.17 起管线在 utils/lines.js，两页共用） ----
const chatSrc = readFileSync(new URL('../../src/pages/chat/chat.vue', import.meta.url), 'utf8')
const linesSrc = readFileSync(new URL('../../src/utils/lines.js', import.meta.url), 'utf8')
ok(linesSrc.indexOf("from './eq.js'") >= 0, 'lines.js 应引入 eq.js')
ok(chatSrc.indexOf("from '../../utils/lines.js'") >= 0, 'chat.vue 应走共享 lines.js 管线')
ok(chatSrc.indexOf("sg.k === 'c'") >= 0, 'chat.vue 模板应有条件段渲染')
ok(/parseFracLine\(line\) \|\| parseEqLine\(line\)/.test(linesSrc), 'wrapText 应把条件行视同分式行不劈开')

console.log(bad ? 'eq_test ' + bad + ' 项失败' : 'OK  eq_test 全部通过')
process.exit(bad ? 1 : 0)
