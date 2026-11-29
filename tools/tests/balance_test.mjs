/* 方程式配平器回归（v1.18.9）
 * 覆盖：烃/醇/酸/酯燃烧与氧化、分解、分子式（Fe₃O₄/O₂）、下标、
 * 已配平式、无法配平拒绝、多自由度拒绝、验算环节。
 * 用法：node tools/tests/balance_test.mjs
 */
import { parseCounts, parseEquationLine, balanceEquation, balanceFromQuestion } from '../../src/utils/balance.js'

let bad = 0
function ok(cond, msg) {
  if (!cond) { console.log('FAIL ' + msg); bad++ }
  else console.log('ok   ' + msg)
}
function coeffs(line) {
  var r = balanceEquation(line)
  return r.ok ? r.coeffs : null
}

// ---- 1. 元素统计 ----
var c1 = parseCounts('CH₃COOH')
ok(c1 && c1.counts.C === 2 && c1.counts.H === 4 && c1.counts.O === 2, 'CH₃COOH → C2H4O2，实际 ' + JSON.stringify(c1))
var c2 = parseCounts('(CH₃)₂CHCH₂OH')
ok(c2 && c2.counts.C === 4 && c2.counts.H === 10 && c2.counts.O === 1, '(CH₃)₂CHCH₂OH → C4H10O，实际 ' + JSON.stringify(c2))
var c3 = parseCounts('Fe₃O₄')
ok(c3 && c3.counts.Fe === 3 && c3.counts.O === 4, 'Fe₃O₄ → Fe3O4，实际 ' + JSON.stringify(c3))
ok(parseCounts('H₂O') && parseCounts('H₂O').counts.H === 2 && parseCounts('H₂O').counts.O === 1, 'H₂O → H2O')
ok(parseCounts('C₆H₅OH') && parseCounts('C₆H₅OH').counts.C === 6 && parseCounts('C₆H₅OH').counts.H === 6, 'C₆H₅OH → C6H6O（H5+OH 的 H）')
ok(parseCounts('CuSO₄·5H₂O') === null, '水合符号拒绝（保守）')
ok(parseCounts('') === null, '空串拒绝')
// ---- 1b. 上标电荷 ----
ok(parseCounts('Ca²⁺') && parseCounts('Ca²⁺').charge === 2, 'Ca²⁺ 电荷 +2')
ok(parseCounts('CO₃²⁻') && parseCounts('CO₃²⁻').charge === -2, 'CO₃²⁻ 电荷 -2')
ok(parseCounts('H⁺') && parseCounts('H⁺').charge === 1, 'H⁺ 电荷 +1')
ok(parseCounts('CH₃COO⁻') && parseCounts('CH₃COO⁻').charge === -1 && parseCounts('CH₃COO⁻').counts.C === 2, 'CH₃COO⁻ 电荷 -1 + C2')
ok(parseCounts('H₂O').charge === 0, 'H₂O 电荷 0')

// ---- 2. 方程式行解析 ----
var e1 = parseEquationLine('CH₄ + O₂ → CO₂ + H₂O')
ok(e1 && e1.left.length === 2 && e1.right.length === 2 && e1.arrow === '→', '燃烧式解析')
ok(parseEquationLine('CH₃COOH + C₂H₅OH == CH₃COOC₂H₅ + H₂O') !== null, "'==' 写法解析")
ok(parseEquationLine('随便说句话') === null, '非方程式拒绝')
ok(parseEquationLine('A → B → C') === null, '多段（两个反应）拒绝')

// ---- 3. 配平：有机燃烧/氧化 ----
ok(JSON.stringify(coeffs('CH₄ + O₂ → CO₂ + H₂O')) === '[1,2,1,2]', 'CH₄ 燃烧 1,2,1，实际 ' + JSON.stringify(coeffs('CH₄ + O₂ → CO₂ + H₂O')))
ok(JSON.stringify(coeffs('C₃H₈ + O₂ → CO₂ + H₂O')) === '[1,5,3,4]', 'C₃H₈ 燃烧 1,5,3,4')
ok(JSON.stringify(coeffs('C₂H₆ + O₂ → CO₂ + H₂O')) === '[2,7,4,6]', 'C₂H₆ 燃烧 2,7,4,6')
ok(JSON.stringify(coeffs('C₂H₅OH + O₂ → CO₂ + H₂O')) === '[1,3,2,3]', '乙醇燃烧 1,3,2,3')
ok(JSON.stringify(coeffs('C₆H₁₂O₆ + O₂ → CO₂ + H₂O')) === '[1,6,6,6]', '葡萄糖燃烧 1,6,6,6')
ok(JSON.stringify(coeffs('C₂H₄ + O₂ → CO₂ + H₂O')) === '[1,3,2,2]', '乙烯燃烧 1,3,2,2')
ok(JSON.stringify(coeffs('CH₃CHO + O₂ → CH₃COOH')) === '[2,1,2]', '乙醛氧化 2,1,2')

// ---- 4. 配平：分子式/无机 ----
ok(JSON.stringify(coeffs('Fe + O₂ → Fe₃O₄')) === '[3,2,1]', '铁燃烧 3,2,1（分子式 Fe₃O₄）')
ok(JSON.stringify(coeffs('Al + HCl → AlCl₃ + H₂')) === '[2,6,2,3]', '铝与盐酸 2,6,2,3')
ok(JSON.stringify(coeffs('NaHCO₃ → Na₂CO₃ + H₂O + CO₂')) === '[2,1,1,1]', '小苏打分解 2,1,1,1')
ok(JSON.stringify(coeffs('H₂O₂ → H₂O + O₂')) === '[2,2,1]', '过氧化氢分解 2,2,1')

// ---- 5. 配平：结构简式方程式 ----
ok(JSON.stringify(coeffs('CH₃COOH + C₂H₅OH → CH₃COOC₂H₅ + H₂O')) === '[1,1,1,1]', '酯化 1,1,1,1（已配平式）')
ok(JSON.stringify(coeffs('CH₃CHO + Cu(OH)₂ → CH₃COOH + Cu₂O + H₂O')) === '[1,2,1,1,2]', '醛与氢氧化铜 1,2,1,1,2（括号，产物含 2H₂O）')
ok(JSON.stringify(coeffs('C₆H₅OH + Br₂ → C₆H₂Br₃OH + HBr')) === '[1,3,1,3]', '苯酚溴水 1,3,1,3（多取代分子式）')

// ---- 5b. 离子方程式（电荷守恒，v1.19.0）----
ok(JSON.stringify(coeffs('CH₃COO⁻ + H⁺ → CH₃COOH')) === '[1,1,1]', '乙酸根 + 氢离子 1,1,1（电荷守恒）')
ok(JSON.stringify(coeffs('Ca²⁺ + CO₃²⁻ → CaCO₃')) === '[1,1,1]', '钙离子 + 碳酸根 1,1,1')
ok(JSON.stringify(coeffs('H⁺ + OH⁻ → H₂O')) === '[1,1,1]', '中和 1,1,1')
ok(JSON.stringify(coeffs('CO₂ + OH⁻ → HCO₃⁻')) === '[1,1,1]', 'CO₂ + 氢氧根 1,1,1')
ok(JSON.stringify(coeffs('Fe³⁺ + OH⁻ → Fe(OH)₃')) === '[1,3,1]', '铁离子沉淀 1,3,1（括号 + 电荷）')

// ---- 6. 拒绝类 ----
ok(balanceEquation('H₂O → H₂O₂').ok === false, '无正整数解拒绝（H2O → H2O2）')
ok(balanceEquation('随便说句话').ok === false, '非方程式拒绝')
ok(balanceEquation('X₁ + Y₂ → Z₃').ok === false, '虚构元素拒绝（解为负）')
ok(balanceFromQuestion('今天天气怎么样') === null, '无「配平」不触发')
ok(balanceFromQuestion('帮我配平：\nCH₄ + O₂ → CO₂ + H₂O') !== null, '问题含配平 + 方程式触发')
ok(balanceFromQuestion('帮我配平：\n这句话不是方程式') === null, '配平但无方程式 → null（走模型）')

// ---- 7. 验算与文本 ----
var r7 = balanceEquation('C₂H₆ + O₂ → CO₂ + H₂O')
ok(r7.ok && r7.text === '2C₂H₆ + 7O₂ → 4CO₂ + 6H₂O', '输出文本系数正确：' + r7.text)
var r8 = balanceEquation('CH₄ + O₂ → CO₂ + H₂O')
ok(r8.ok && r8.text === 'CH₄ + 2O₂ → CO₂ + 2H₂O', '系数 1 省略：' + r8.text)

// ---- 8. ASCII 夹条件（v1.19.2）：'--Cu/Δ-->' 与 beautify 后的 '--Cu/Δ→' ----
var r9 = balanceEquation('CH₃CH₂OH --Cu/Δ--> CH₃CHO + H₂')
ok(r9.ok && r9.text === 'CH₃CH₂OH →（Cu/Δ） CH₃CHO + H₂', 'ASCII 夹条件：配平输出用规范条件格式：' + (r9.text || r9.reason))
var r10 = balanceEquation('CH₃CH₂OH --Cu/Δ→ CH₃CHO + H₂')
ok(r10.ok && r10.cond === 'Cu/Δ', 'ASCII 夹条件：beautify 后形态同样识别')
ok(balanceEquation('CH₃CH₂OH -- 3 --> CH₃CHO').ok === false, 'ASCII 夹条件：无中文/Δ 的杂讯不认（配平拒绝）')

// ---- 9. 带系数输入（v1.19.6）：学生验算自己写的方程式是高频场景。
// 旧实现 subs 剥系数前没剥前导空格，'+ 2H2O' 的系数剥不掉 → 整题失败。
ok(coeffs('CH₄ + 2O₂ → CO₂ + 2H₂O') !== null && coeffs('CH₄ + 2O₂ → CO₂ + 2H₂O').join(',') === '1,2,1,2', '带系数输入：系数正确复算')
ok(coeffs('2H₂ + O₂ → 2H₂O') !== null && coeffs('2H₂ + O₂ → 2H₂O').join(',') === '2,1,2', '带系数输入：首位系数也剥')
ok(coeffs('2H₂ + O₂ --点燃--> 2H₂O') !== null && coeffs('2H₂ + O₂ --点燃--> 2H₂O').join(',') === '2,1,2', '带系数 + ASCII 条件：两者兼容')

console.log(bad ? 'FAIL balance_test 共 ' + bad + ' 处失败' : 'OK  balance_test 全部通过')
process.exit(bad ? 1 : 0)