// 结构式三态与立体标注回归（v1.18.0）
// 用法：node tools/tests/mol_style_test.mjs
//
// 覆盖：
//   1) 结构简式（默认）保留 CH3/OH 口径
//   2) 键线式不标端基 CH3，杂原子 H 仍显示
//   3) 结构式把隐式 H 展开成真实原子/键，标签里不再带 H
//   4) 超过规模上限时结构式自动回退结构简式
//   5) 单手性中心在图上标 R/S；多中心不标（CIP 次序未实现）
//   6) 简单 C=C 标 E/Z
import { buildPrimitives } from '../../src/utils/mol.js'

let bad = 0
function ok(cond, msg) {
  if (!cond) { console.log('FAIL ' + msg); bad++ }
  else console.log('ok   ' + msg)
}

function labelsOf(geo) {
  var out = []
  for (var i = 0; i < geo.prims.length; i++) {
    var p = geo.prims[i]
    if (p.t === 'g') out.push({ text: p.toks.map(function (t) { return t[0] }).join(''), s: p.s || 1 })
  }
  return out
}
function has(labels, text) {
  for (var i = 0; i < labels.length; i++) if (labels[i].text === text) return labels[i]
  return null
}
function count(labels, text) {
  var n = 0
  for (var i = 0; i < labels.length; i++) if (labels[i].text === text) n++
  return n
}

// ---- 1. 结构简式（默认） ----
var cond = buildPrimitives('CCO')
var cl = labelsOf(cond)
ok(cond.style === 'condensed', '默认走结构简式')
ok(!!has(cl, 'CH3'), '结构简式保留端基 CH3')
ok(!!has(cl, 'OH'), '结构简式杂原子带 H')

// ---- 2. 键线式 ----
var sk = buildPrimitives('CCO', { style: 'skeletal' })
var sl = labelsOf(sk)
ok(sk.style === 'skeletal', '键线式模式生效')
ok(!has(sl, 'CH3'), '键线式不标端基 CH3')
ok(!!has(sl, 'OH'), '键线式仍显示杂原子 H')

// ---- 3. 结构式 ----
var ex = buildPrimitives('CCO', { style: 'expanded' })
var el = labelsOf(ex)
ok(ex.style === 'expanded', '结构式模式生效')
ok(ex.atoms === 9, '乙醇展开后 9 个原子（3 重原子 + 6 H），实际 ' + ex.atoms)
ok(ex.bonds === 8, '乙醇展开后 8 根键（2 骨架 + 6 C-H/O-H），实际 ' + ex.bonds)
ok(count(el, 'H') === 6, '6 个独立 H 标签，实际 ' + count(el, 'H'))
ok(!has(el, 'CH3'), '结构式不再用 CH3 缩写')
ok(!has(el, 'OH'), '结构式 O 上的 H 也拆成独立原子')

// ---- 4. 规模上限回退 ----
var big = buildPrimitives('CCCCCCCCCCCCCCCCCCCCCCCC', { style: 'expanded' })
ok(big.style === 'condensed', '24 个重原子超出展开上限，回退结构简式')

// ---- 5. 手性标注 ----
var lac = buildPrimitives('C[C@H](O)C(=O)O')
var ll = labelsOf(lac)
var rs = has(ll, 'S') || has(ll, 'R')
ok(!!rs, '单手性中心在图上标 R/S，实际 "' + (rs ? rs.text : '无') + '"')
ok(!!rs && rs.s < 0.7, 'R/S 标注用小字号（0.55 倍）')
ok(lac.stereo.chiral.length === 1, '乳酸识别为 1 个手性中心')

var multi = buildPrimitives('C[C@H](O)[C@H](N)C')
var ml = labelsOf(multi)
ok(multi.stereo.chiral.length === 2, '双中心分子识别为 2 个手性中心')
ok(!has(ml, 'R') && !has(ml, 'S'), '多手性中心不标 R/S（避免 CIP 次序错误）')

// ---- 6. 双键 E/Z ----
var trans = labelsOf(buildPrimitives('C/C=C/C'))
ok(!!has(trans, 'E'), '反-2-丁烯标 E')
var cis = labelsOf(buildPrimitives('C/C=C\\C'))
ok(!!has(cis, 'Z'), '顺-2-丁烯标 Z')

// ---- 7. 官能团缩写（结构简式） ----
var ac = labelsOf(buildPrimitives('CC(=O)O'))
ok(!!has(ac, 'COOH'), '乙酸端基收成 COOH，实际 ' + JSON.stringify(ac))
ok(!has(ac, 'OH'), 'COOH 内的 OH 不再单独出现')
var ald = labelsOf(buildPrimitives('CC=O'))
ok(!!has(ald, 'CHO'), '乙醛端基收成 CHO，实际 ' + JSON.stringify(ald))
var nit = labelsOf(buildPrimitives('C[N+](=O)[O-]'))
ok(!!has(nit, 'NO2'), '硝基收成 NO2，实际 ' + JSON.stringify(nit))
var sul = labelsOf(buildPrimitives('CS(=O)(=O)O'))
ok(!!has(sul, 'SO3H'), '磺酸基收成 SO3H，实际 ' + JSON.stringify(sul))
var cnl = labelsOf(buildPrimitives('CC#N'))
ok(!!has(cnl, 'CN'), '腈基收成 CN，实际 ' + JSON.stringify(cnl))
var est = labelsOf(buildPrimitives('CC(=O)OC'))
ok(!has(est, 'COO') && !has(est, 'COOH'), '酯基不做缩写，保持展开')
var skAc = labelsOf(buildPrimitives('CC(=O)O', { style: 'skeletal' }))
ok(!has(skAc, 'COOH'), '键线式不启用官能团缩写')
var exAc = labelsOf(buildPrimitives('CC(=O)O', { style: 'expanded' }))
ok(!has(exAc, 'COOH'), '结构式不启用官能团缩写')

// ---- 8. SVG 产物可用性（缩放标注不能产生 NaN 路径） ----
import { molInfo } from '../../src/utils/mol.js'
var svgEx = molInfo('CC(=O)O', '#eef2fa', 300, 110, 'expanded')
ok(!!svgEx && /^data:image\/svg\+xml/.test(svgEx.uri), '结构式输出 SVG data URI')
ok(!!svgEx && svgEx.uri.indexOf('NaN') < 0 && svgEx.uri.indexOf('undefined') < 0, '结构式 SVG 无 NaN/undefined 路径')
var svgChi = molInfo('C[C@H](O)C(=O)O', '#eef2fa', 300, 110, 'condensed')
ok(!!svgChi && svgChi.uri.indexOf('NaN') < 0, '手性标注 SVG 无 NaN 路径')

console.log(bad ? ('RESULT=FAIL ' + bad) : 'RESULT=OK')
process.exit(bad ? 1 : 0)
