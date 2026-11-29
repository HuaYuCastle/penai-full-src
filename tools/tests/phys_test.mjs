// 模型输出 → 屏幕文本 的清洗测试（物理/数学表达式）
//
// api.js 是 ESM 且依赖 fs / fmt.js / store.js，而项目没有 type:module。
// 这里把三个文件复制到临时目录改成 .mjs 再动态 import，测的是真实链路，
// 不是复刻一份规则——复刻的规则永远不会发现"改了源码忘了改测试"。
//
// 用法：node penai/tools/tests/phys_test.mjs
import fs from 'fs'
import os from 'os'
import path from 'path'
import { fileURLToPath, pathToFileURL } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const UTILS = path.resolve(__dirname, '../../src/utils')

let fail = 0
const ok = (cond, msg) => {
  if (cond) console.log('ok    ' + msg)
  else { fail++; console.log('FAIL  ' + msg) }
}
const eq = (got, want, msg) => ok(got === want, msg + (got === want ? '' : '（得到 ' + JSON.stringify(got) + '，期望 ' + JSON.stringify(want) + '）'))

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'penai-phys-'))
const rewrites = [
  ["from 'fs'", "from 'node:fs'"],
  ["from './fmt.js'", "from './fmt.mjs'"],
  ["from './store.js'", "from './store.mjs'"]
]
for (const [src, dst] of [['api.js', 'api.mjs'], ['fmt.js', 'fmt.mjs'], ['store.js', 'store.mjs']]) {
  let s = fs.readFileSync(path.join(UTILS, src), 'utf8')
  for (const [a, b] of rewrites) s = s.split(a).join(b)
  fs.writeFileSync(path.join(tmp, dst), s)
}

const { plainify } = await import(pathToFileURL(path.join(tmp, 'api.mjs')).href)
const BS = String.fromCharCode(92)
const cmd = (name, arg) => BS + name + (arg === undefined ? '' : '{' + arg + '}')

// ---- 复合下标：物理里 F_net / v_avg / E_kx 很常见 ----
eq(plainify('F_net=ma'), 'Fₙₑₜ=ma', 'F_net 整体转下标')
// Unicode 没有下标 g，avg 只能降级成括号——这是正确行为，断言"不再出现下划线"
const vavg = plainify('v_avg=Δx/Δt')
ok(vavg.indexOf('_') < 0 && vavg.indexOf('{') < 0, 'v_avg 整体作为下标（无字形时整段降级，得到 ' + JSON.stringify(vavg) + '）')
eq(plainify('v_0=1'), 'v₀=1', 'v_0 单位数字下标不受影响')

// ---- 矢量/平均符：不能把花括号漏到正文 ----
const vec = plainify(cmd('vec', 'F') + '=m' + cmd('vec', 'a'))
ok(vec.indexOf('{') < 0 && vec.indexOf('}') < 0, '矢量命令不漏花括号（得到 ' + JSON.stringify(vec) + '）')
ok(vec.indexOf(String.fromCharCode(0x20d7)) > 0, '矢量带组合箭头 U+20D7')

const bar = plainify(cmd('bar', 'v'))
ok(bar.indexOf('{') < 0 && bar.indexOf(String.fromCharCode(0x0304)) > 0, '平均值带上横线 U+0304')

const vec2 = plainify(BS + 'vec F=m' + BS + 'vec a')
ok(vec2.indexOf('{') < 0 && vec2.indexOf('vec') < 0, '无括号写法 \\vec F 也吃掉命令词')

// ---- 指数：纯数字不加括号，表达式保留括号 ----
eq(plainify('3.0×10^{8} m/s'), '3.0×10⁸ m/s', '10^{8} → 10⁸（不加括号）')
eq(plainify('v^2=2gh'), 'v²=2gh', '^2 → ²')
ok(plainify('x^{n+1}').indexOf('⁽') >= 0, '表达式指数保留括号 x^(n+1) → x⁽ⁿ⁺¹⁾')

// ---- 希腊字母：命令后的排版空格要去掉 ----
eq(plainify(BS + 'Delta x=v_0t'), 'Δx=v₀t', '\\Delta x → Δx')
eq(plainify(BS + 'mu N'), 'μN', '\\mu N → μN')
ok(plainify(BS + 'alpha ' + BS + 'beta').indexOf(' ') < 0, '连续希腊字母不留空格')

// ---- 根号与三角函数 ----
eq(plainify(BS + 'sqrt{2gh}'), '√(2gh)', '\\sqrt{2gh} → √(2gh)')
eq(plainify(BS + 'sqrt[3]{8}'), '³√(8)', '\\sqrt[3]{8} → ³√(8)')
ok(plainify('W=Fs' + BS + 'cos' + BS + 'theta').indexOf(BS) < 0, '三角函数命令不漏反斜杠')

// ---- 分式：仍输出 a/b，交给 frac.js 竖排 ----
eq(plainify(BS + 'frac{1}{2}'), '½', '\\frac{1}{2} 在清洗层合并成 ½（frac.js 会还原成竖排）')
// 后面紧跟变量时不合并成 ½（正则要求 ½ 后不能再跟字母），保持 a/b 交给竖排
eq(plainify('E_k=' + BS + 'frac{1}{2}mv^2'), 'Eₖ=1/2mv²', '公式里的 \\frac 正常转换')

fs.rmSync(tmp, { recursive: true, force: true })
console.log(fail === 0 ? 'OK  phys_test 全部通过' : 'FAIL ' + fail + ' 项')
process.exit(fail === 0 ? 0 : 1)
