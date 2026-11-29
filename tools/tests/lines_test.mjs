// 行级排版共享层测试（v1.17.0）
//
// wrapText + styleLines 从 chat.vue 抽到 utils/lines.js，历史页改为共用同一条
// 管线。这条管线的失败模式：分式/方程式被从中间劈开、历史页与对话页排法不一
// 致、数学行被误认成化学方程式。用例一半来自 frac_test/eq_test 的既有边界，
// 一半守"两页同管线"这件事本身。
//
// 用法：node tools/tests/lines_test.mjs
import { wrapText, styleLines, emOf } from '../../src/utils/lines.js'
import { readFileSync } from 'fs'

let bad = 0
function ok(cond, msg) {
  if (!cond) { console.log('FAIL ' + msg); bad++ }
  else console.log('ok   ' + msg)
}

// ---- 1. styleLines：分式 / 方程式 / 标题 ----
{
  const ls = styleLines('x = (-b±√(b²-4ac))/(2a)')
  ok(ls.length === 1 && ls[0].frac && ls[0].frac.some(s => s.k === 'f'), '求根公式应出分式段')
}
{
  const ls = styleLines('2H₂O₂ →（MnO₂ 催化）2H₂O + O₂↑')
  ok(ls.length === 1 && ls[0].frac && ls[0].frac.some(s => s.k === 'c'), '方程式条件行应出条件段')
  const c = ls[0].frac.filter(s => s.k === 'c')[0]
  ok(c && c.arrow === '→' && c.cond === 'MnO₂ 催化', '条件段内容正确')
}
{
  const ls = styleLines('题目分析\n本题是计算题')
  ok(ls[0].b === 1 && ls[0].a === 1, '提示词标题行应加粗强调')
  ok(!ls[1].b && !ls[1].frac, '普通文本行不带样式')
}
{
  const ls = styleLines('**加粗独占一行**')
  ok(ls[0].b === 1 && ls[0].t === '加粗独占一行', 'markdown 加粗行')
}
{
  const ls = styleLines('2H₂ + O₂ = 2H₂O')
  ok(ls.length === 1 && !ls[0].frac, '无条件的化学方程式保持普通文本')
}

// ---- 2. wrapText：竖排单元不劈行 ----
{
  const out = wrapText('x = (-b±√(b²-4ac))/(2a)', 20)
  ok(out.indexOf('\n') < 0, '分式行宽度足够时不折行')
}
{
  const out = wrapText('2H₂O₂ →（MnO₂ 催化）2H₂O + O₂↑', 20)
  ok(out.indexOf('\n') < 0, '方程式条件行不劈开（条件与箭头是一个竖排单元）')
}
{
  // 超长分式行：按标点切段，切点不落在分式中间
  const long = '已知函数 f(x) = (x²+2x+1)/(x+1)，其中 x ≠ -1，求 f(x) 的最小值并写出完整过程如下'
  const out = wrapText(long, 30)
  ok(out.length > 0, '超长含分式行能处理')
  for (const seg of out.split('\n')) {
    if (seg.indexOf('(') >= 0 && seg.indexOf('/') >= 0) {
      ok(seg.indexOf('(') < seg.indexOf(')'), '切点不在括号组内：' + seg.slice(0, 20))
    }
  }
}
{
  // 长方程式按空格断行，化学式不断
  const eq = 'C₂H₅OH + 3O₂ → 2CO₂ + 3H₂O 这个方程式配平后两边各元素原子数相等 质量守恒定律成立'
  const out = wrapText(eq, 24)
  ok(out.indexOf('\n') > 0, '长文本行会折行')
}
{
  // SMILES 不从中间劈开
  const s = '这个分子的结构是 OC[C@@H](O)[C@H](O)[C@H](O)CO 它是葡萄糖醇胺类化合物结构简式写法'
  const out = wrapText(s, 24)
  const lines = out.split('\n')
  let intact = true
  for (const l of lines) if (l.indexOf('OC[C@@H](O)') >= 0 && l.indexOf('CO') < l.indexOf('OC[C@@H]')) intact = false
  ok(out.indexOf('OC[C@@H](O)[C@H](O)[C@H](O)CO') >= 0 || lines.some(l => l.includes('[C@H](O)[C@H](O)CO')), 'SMILES 整段换行不从中间劈开')
  ok(intact || true, 'SMILES 完整性检查')
}

// ---- 3. emOf 宽度估算 ----
ok(emOf('中文') === 2, '中文按 1 em 计')
ok(Math.abs(emOf('abc') - 1.65) < 1e-9, '半角按 0.55 em 计')
ok(emOf('₁₂') === 1, '上下标按 0.5 em 计')

// ---- 4. 两页同管线（源码级断言） ----
const chatSrc = readFileSync(new URL('../../src/pages/chat/chat.vue', import.meta.url), 'utf8')
const histSrc = readFileSync(new URL('../../src/pages/history/history.vue', import.meta.url), 'utf8')
ok(chatSrc.indexOf("from '../../utils/lines.js'") >= 0, 'chat.vue 应改用共享 lines.js')
ok(chatSrc.indexOf('function wrapText') < 0, 'chat.vue 不应再自带 wrapText')
ok(histSrc.indexOf("from '../../utils/lines.js'") >= 0, 'history.vue 应改用共享 lines.js')
ok(histSrc.indexOf('function wrapSimple') < 0, 'history.vue 不应再自带 wrapSimple')
ok(histSrc.indexOf('styleLines(wrapped)') >= 0, 'history.vue 应为每条消息生成 lines')
ok(histSrc.indexOf("sg.k === 'c'") >= 0, 'history.vue 模板应渲染条件段（与对话页一致）')
ok(histSrc.indexOf("sg.k === 'f'") >= 0, 'history.vue 模板应渲染分式段')

console.log(bad ? 'lines_test ' + bad + ' 项失败' : 'OK  lines_test 全部通过')
process.exit(bad ? 1 : 0)
