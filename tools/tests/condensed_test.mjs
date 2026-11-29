/* 结构简式 → SMILES 解析器探针（v1.18.6）
 * 覆盖中学常见缩写式：醇/醚/酸/醛/酮/酯/卤代/苯系/胺/硝基/烯炔/括号支链。
 * 判据：解析出的 SMILES 与期望做 VF2 同构（写法可以不同，骨架必须对）。
 * 拒绝类（分子式/离子/多取代苯）必须返回 null——宁可不画，不画错。
 * 用法：node tools/tests/condensed_test.mjs
 */
import { condensedToSmiles, condensedCheck } from '../../src/utils/condensed.js'

let bad = 0
function ok(cond, msg) {
  if (!cond) { console.log('FAIL ' + msg); bad++ }
  else console.log('ok   ' + msg)
}

// ---- 1. 醇与醚 ----
ok(condensedCheck('CH3OH', 'CO').ok, '甲醇 CH3OH → CO')
ok(condensedCheck('C2H5OH', 'CCO').ok, '乙醇 C2H5OH → CCO')
ok(condensedCheck('CH3CH2OH', 'CCO').ok, '乙醇 CH3CH2OH → CCO')
ok(condensedCheck('(CH3)2CHOH', 'CC(C)O').ok, '异丙醇 (CH3)2CHOH → CC(C)O')
ok(condensedCheck('(CH3)2CHCH2OH', 'CC(C)CO').ok, '异丁醇 (CH3)2CHCH2OH → CC(C)CO')
ok(condensedCheck('CH3OCH3', 'COC').ok, '甲醚 CH3OCH3 → COC')
ok(condensedCheck('C2H5OC2H5', 'CCOCC').ok, '乙醚 C2H5OC2H5 → CCOCC')

// ---- 2. 羧酸与醛 ----
ok(condensedCheck('HCOOH', 'OC=O').ok, '甲酸 HCOOH → OC=O')
ok(condensedCheck('CH3COOH', 'CC(=O)O').ok, '乙酸 CH3COOH → CC(=O)O')
ok(condensedCheck('C6H5COOH', 'c1ccccc1C(=O)O').ok, '苯甲酸 C6H5COOH')
ok(condensedCheck('HCHO', 'C=O').ok, '甲醛 HCHO → C=O')
ok(condensedCheck('CH3CHO', 'CC=O').ok, '乙醛 CH3CHO → CC=O')
ok(condensedCheck('CH3CH2CHO', 'CCC=O').ok, '丙醛 CH3CH2CHO → CCC=O')
ok(condensedCheck('C6H5CHO', 'c1ccccc1C=O').ok, '苯甲醛 C6H5CHO')

// ---- 3. 酮与酯 ----
ok(condensedCheck('CH3COCH3', 'CC(=O)C').ok, '丙酮 CH3COCH3 → CC(=O)C')
ok(condensedCheck('CH3COC2H5', 'CC(=O)CC').ok, '丁酮 CH3COC2H5 → CC(=O)CC')
ok(condensedCheck('CH3COOCH3', 'CC(=O)OC').ok, '乙酸甲酯 CH3COOCH3 → CC(=O)OC')
ok(condensedCheck('CH3COOC2H5', 'CC(=O)OCC').ok, '乙酸乙酯 CH3COOC2H5 → CC(=O)OCC')
ok(condensedCheck('HCOOCH3', 'COC=O').ok, '甲酸甲酯 HCOOCH3 → COC=O')
ok(condensedCheck('C2H5COOCH3', 'CCC(=O)OC').ok, '丙酸甲酯 C2H5COOCH3 → CCC(=O)OC')

// ---- 4. 卤代烃与苯系 ----
ok(condensedCheck('CH3Cl', 'CCl').ok, '氯甲烷 CH3Cl → CCl')
ok(condensedCheck('C2H5Br', 'CCBr').ok, '溴乙烷 C2H5Br → CCBr')
ok(condensedCheck('CH2=CHBr', 'C=CBr').ok, '溴乙烯 CH2=CHBr → C=CBr')
ok(condensedCheck('C6H5Br', 'c1ccccc1Br').ok, '溴苯 C6H5Br')
ok(condensedCheck('C6H5OH', 'c1ccccc1O').ok, '苯酚 C6H5OH')
ok(condensedCheck('C6H5CH3', 'c1ccccc1C').ok, '甲苯 C6H5CH3')
ok(condensedCheck('C6H5NO2', 'c1ccccc1N(=O)=O').ok, '硝基苯 C6H5NO2')
ok(condensedCheck('C6H5NH2', 'c1ccccc1N').ok, '苯胺 C6H5NH2')

// ---- 5. 胺/硝基/烯/炔/括号 ----
ok(condensedCheck('CH3NH2', 'CN').ok, '甲胺 CH3NH2 → CN')
ok(condensedCheck('C2H5NH2', 'CCN').ok, '乙胺 C2H5NH2 → CCN')
ok(condensedCheck('CH3NO2', 'CN(=O)=O').ok, '硝基甲烷 CH3NO2 → CN(=O)=O')
ok(condensedCheck('CH2=CH2', 'C=C').ok, '乙烯 CH2=CH2 → C=C')
ok(condensedCheck('CH#CH', 'C#C').ok, '乙炔 CH#CH → C#C')
ok(condensedCheck('CH3CH=CH2', 'CC=C').ok, '丙烯 CH3CH=CH2 → CC=C')
ok(condensedCheck('CH2=CHCOOH', 'C=CC(=O)O').ok, '丙烯酸 CH2=CHCOOH → C=CC(=O)O')
ok(condensedCheck('C(CH3)4', 'C(C)(C)(C)C').ok, '新戊烷 C(CH3)4')
ok(condensedCheck('(CH3)3CC(CH3)3', 'CC(C)(C)C(C)(C)C').ok, '六甲基乙烷 (CH3)3CC(CH3)3')

// ---- 6. 必须拒绝：分子式/歧义/离子/无碳 ----
ok(condensedToSmiles('C2H6O') === null, 'C2H6O 是分子式不是简式，拒绝')
ok(condensedToSmiles('C6H6') === null, 'C6H6 单独出现拒绝')
ok(condensedToSmiles('C6H12') === null, 'C6H12 拒绝')
ok(condensedToSmiles('C6H4(CH3)2') === null, '二甲苯多取代苯拒绝')
ok(condensedToSmiles('H2O') === null, '水无碳拒绝')
ok(condensedToSmiles('CH3COO-') === null, '乙酸根离子拒绝（电荷）')
ok(condensedCheck('CH3CH2OCH2CH3', 'CCOCC').ok, '乙醚全写 CH3CH2OCH2CH3 → CCOCC')

// ---- 7. 方程式行提取（extractMols 集成）----
import { extractMols, buildMolRows } from '../../src/utils/molsRender.js'
const eq1 = extractMols('乙酸和乙醇发生酯化反应：\nCH3COOH + C2H5OH ⇌ CH3COOC2H5 + H2O\n酯化反应是可逆反应。')
ok(eq1.mols.length === 3, '酯化方程式提出 3 个结构（H2O 分子式跳过），实际 ' + eq1.mols.length)
ok(eq1.mols[0] && eq1.mols[0].label === 'CH3COOH', '首个结构 label 保留原简式')
ok(eq1.text.indexOf('CH3COOH + C2H5OH') >= 0, '方程式文字保留在正文')
const eq2 = extractMols('甲醇完全燃烧：\n2CH3OH + 3O2 → 2CO2 + 4H2O')
ok(eq2.mols.length === 1, '燃烧方程式只提出 CH3OH（O2/CO2/H2O 跳过），实际 ' + eq2.mols.length)
const eq3 = extractMols('乙醛与新制氢氧化铜反应：\nCH3CHO + 2Cu(OH)2 → CH3COOH + Cu2O↓ + 2H2O')
ok(eq3.mols.length === 2, '醛氧化方程式提出 2 个结构（Cu 系跳过），实际 ' + eq3.mols.length)
const eq4 = extractMols('解：由 (2x+1)/(x-1)=3 得 x=2')
ok(eq4.mols.length === 0, '数学行不误判（含 = 与 /）')
const eq5 = extractMols('苯酚与浓溴水反应：\nC6H5OH + 3Br2 → C6H2Br3OH↓ + 3HBr')
ok(eq5.mols.length === 1, '苯酚溴水反应只提出苯酚（三溴苯酚多取代拒绝），实际 ' + eq5.mols.length)
// ---- 8. '==' 条件写法（v1.18.7）----
const eq6 = extractMols('乙酸乙酯的水解：\nCH3COOC2H5 + H2O == CH3COOH + C2H5OH')
ok(eq6.mols.length === 3, "'==' 方程式提出 3 个结构（H2O 跳过），实际 " + eq6.mols.length)
ok(eq6.mols[0] && eq6.mols[0].label === 'CH3COOC2H5', "'==' 方程式 label 保留原简式")
ok(extractMols('x == 2').mols.length === 0, "数学 'x==2' 不提取（0 个解析成功）")
ok(extractMols('(2x+1)/(x-1) == 3').mols.length === 0, "数学分式 '==' 不提取（mathLike）")
ok(extractMols('解：x == 3 或 y == 5').mols.length === 0, "数学多等式不提取")


// ---- 9. 下标数字（beautify 美化后的真实输入——线上文本先过 plainify）----
ok(condensedCheck('CH₃COOH', 'CC(=O)O').ok, '下标乙酸 CH₃COOH')
ok(condensedCheck('C₂H₅OH', 'CCO').ok, '下标乙醇 C₂H₅OH')
ok(condensedCheck('CH₃COOC₂H₅', 'CC(=O)OCC').ok, '下标乙酸乙酯 CH₃COOC₂H₅')
ok(condensedCheck('H₂O', 'O') === false || condensedToSmiles('H₂O') === null, '下标水无碳拒绝')
const exSub = extractMols('CH₃COOH + C₂H₅OH ⇌ CH₃COOC₂H₅ + H₂O')
ok(exSub.mols.length === 3, '下标方程式提出 3 个结构（H₂O 跳过），实际 ' + exSub.mols.length)

// ---- 10. 反应式行布局（v1.18.8）----

// ---- 10.5 括号条件紧贴物质（真机验收 1.20.5 发现的回归）----
// '⇌（浓硫酸/Δ）CH3COOC2H5' 括号后无空格，整 token 解析失败导致乙酸乙酯
// 消失。修复后：条件剥出挂箭头，物质继续解析。
const eqBr = extractMols('配平：CH3CH2OH + CH3COOH ⇌（浓硫酸/Δ）CH3COOC2H5 + H2O')
ok(eqBr.mols.length === 4, '括号条件方程式提出 4 个结构（含乙酸乙酯 + H2O 放行），实际 ' + eqBr.mols.length)
ok(eqBr.mols[2] && eqBr.mols[2].label === 'CH3COOC2H5' && eqBr.mols[2].eqArrow === '⇌', '乙酸乙酯带 ⇌ 箭头')
ok(eqBr.mols[2] && eqBr.mols[2].cond === '浓硫酸/Δ', '条件「浓硫酸/Δ」剥括号捕获')
ok(eqBr.mols[3] && eqBr.mols[3].label === 'H2O', '配平行 H2O 按映射放行')
ok(exSub.mols.every(function (x) { return x.eq }), '方程式物质全带 eq 标记')
ok(!exSub.mols[0].eqArrow && exSub.mols[2].eqArrow === '⇌', '反应物无箭头、生成物首物质带 ⇌')
var eqRows = buildMolRows(exSub.mols, 3)
ok(eqRows.rows.length === 1, '反应式布局单行，实际 ' + eqRows.rows.length)
var eqRow = eqRows.rows[0]
ok(eqRow.length === 4, '反应式行 3 物质 + 1 箭头 = 4 项，实际 ' + eqRow.length)
ok(!eqRow[0].arrow && eqRow[0].label === 'CH₃COOH', '行首是乙酸（反应物）')
ok(eqRow[2].arrow === '⇌', '第 3 项是 ⇌ 箭头')
ok(!eqRow[3].arrow && eqRow[3].label === 'CH₃COOC₂H₅', '行尾是乙酸乙酯（生成物）')
// 混合来源（@smiles + 方程式）不进反应式布局——退回网格
const exMix = extractMols('@//smiles/ CCO 乙醇\nCH₃COOH + C₂H₅OH ⇌ CH₃COOC₂H₅ + H₂O')
ok(exMix.mols.length === 3, '混合来源去重后 3 个，实际 ' + exMix.mols.length)
ok(buildMolRows(exMix.mols, 3).rows.every(function (r) { return r.every(function (g) { return !g.arrow }) }), '混合来源退回网格布局（无箭头项）')

// ---- 11. 配平行：分子式映射放行（H₂O/CO₂/O₂/低级烷烃结构唯一）----
const exBal = extractMols('配平：2C₂H₆ + 7O₂ → 4CO₂ + 6H₂O')
ok(exBal.mols.length === 4, '配平行 4 个物质全提取，实际 ' + exBal.mols.length)
ok(exBal.mols[0].smiles === 'CC', 'C₂H₆ → CC（结构唯一），实际 ' + exBal.mols[0].smiles)
ok(exBal.mols[1].smiles === 'O=O', 'O₂ → O=O，实际 ' + exBal.mols[1].smiles)
ok(exBal.mols[2].smiles === 'O=C=O', 'CO₂ → O=C=O，实际 ' + exBal.mols[2].smiles)
ok(exBal.mols[3].smiles === 'O', 'H₂O → O，实际 ' + exBal.mols[3].smiles)
ok(exBal.mols[0].label === '2C₂H₆', 'label 保留系数：' + exBal.mols[0].label)
var balRows = buildMolRows(exBal.mols, 3)
ok(balRows.rows.length === 1 && balRows.rows[0].length === 5, '配平反应式行 4 物质 + 1 箭头 = 5 项，实际 ' + (balRows.rows[0] || []).length)
ok(balRows.rows[0][2].arrow === '→', '第 3 项是 → 箭头（反应物与生成物之间）')
// 非「配平」行保持跳过分子式（C₂H₆ 是分子式形态，condensedToSmiles 拒绝）
ok(extractMols('C₂H₆ + 7O₂ → 4CO₂ + 6H₂O').mols.length === 0, '非配平行分子式全跳过（0 个）')

// ---- 12. 反应条件上标（v1.19.0）----
const exCond = extractMols('CH₃COOH + C₂H₅OH ⇌ 浓硫酸/Δ CH₃COOC₂H₅ + H₂O')
ok(exCond.mols.length === 3, '条件行提取 3 个物质，实际 ' + exCond.mols.length)
ok(exCond.mols[2].cond === '浓硫酸/Δ', '条件文字捕获到生成物首物质的箭头上：' + JSON.stringify(exCond.mols[2].cond))
ok(!exCond.mols[0].cond && !exCond.mols[1].cond, '反应物不挂条件')
var condRows = buildMolRows(exCond.mols, 3)
ok(condRows.rows[0][2].arrow === '⇌' && condRows.rows[0][2].cond === '浓硫酸/Δ', '箭头项带条件：' + JSON.stringify(condRows.rows[0][2]))

console.log(bad ? 'FAIL condensed_test 共 ' + bad + ' 处失败' : 'OK  condensed_test 全部通过')
process.exit(bad ? 1 : 0)
