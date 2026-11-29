/* LaTeX 残留命令 + 同位素显示回归（v1.19.8）
 * 覆盖：符号命令映射（含 v1.19.8 补缺的 50+ 个）、加饰符（vec/bar/hat/
 * tilde/dot/overline）、同位素质量数上标（语境门控）、系数+离子形态。
 * 用法：node tools/tests/latex_test.mjs
 */
import { plainify } from '../../src/utils/api.js'

let bad = 0
function ok(cond, msg) {
  if (!cond) { console.log('FAIL ' + msg); bad++ }
  else console.log('ok   ' + msg)
}

function R(s) { return String.raw(s) } // 模板原始串：保留反斜杠（cooked 对无效转义是 undefined）

// ---- 1. 符号命令：v1.19.8 前被静默丢弃（输出直接少符号） ----
const SYMS = [
  [R`X \rightleftharpoons Y`, '⇌', '可逆箭头（化学高频）'],
  [R`X \uparrow Y`, '↑', '气体上升箭头'],
  [R`X \downarrow Y`, '↓', '沉淀箭头'],
  [R`A \subset B`, '⊂', '子集'],
  [R`A \subseteq B`, '⊆', '子集或相等'],
  [R`A \supset B`, '⊃', '超集'],
  [R`A \supseteq B`, '⊇', ''],
  [R`x \in S`, '∈', '属于'],
  [R`x \notin S`, '∉', '不属于'],
  [R`A \cup B`, '∪', '并集'],
  [R`A \cap B`, '∩', '交集'],
  [R`\emptyset`, '∅', '空集'],
  [R`\varnothing`, '∅', '空集别名'],
  [R`A \Leftarrow B`, '⇐', ''],
  [R`A \Leftrightarrow B`, '⇔', '等价'],
  [R`f: A \mapsto B`, '→', '映射（↦ 字形缺失换 →）'],
  [R`A \longrightarrow B`, '→', '长箭头（⟶ 字形缺失换 →）'],
  [R`\triangle ABC \cong \triangle DEF`, '≅', '全等'],
  [R`a \ll b`, '≪', ''],
  [R`a \gg b`, '≫', ''],
  [R`1, 2, \cdots, n`, '⋯', ''],
  [R`a_1, a_2, \ldots`, '…', ''],
  [R`\forall x`, '∀', ''],
  [R`\exists x`, '∃', ''],
  [R`p \land q`, '∧', ''],
  [R`p \lor q`, '∨', ''],
  [R`\odot O`, '⊙', '圆'],
  [R`\hbar`, 'ℏ', ''],
  [R`\ell`, 'ℓ', '']
]
for (const [src, want, note] of SYMS) {
  const out = plainify(src)
  ok(out.indexOf(want) >= 0, (note || src) + ' 应含 ' + want + '，实得 ' + JSON.stringify(out))
}

// ---- 2. 既有命令不回归 ----
ok(plainify(R`\frac{-b \pm \sqrt{b^{2}-4ac}}{2a}`).indexOf('(-b ± √(b²-4ac))/2a') >= 0, '求根公式分式')
ok(plainify(R`^{238}_{92}U`).indexOf('²³⁸₉₂U') >= 0, '核素全形态')
ok(plainify(R`x^{2} + y^{2}`).indexOf('x² + y²') >= 0, '上标')
ok(plainify(R`x_{1} + x_{2}`).indexOf('x₁ + x₂') >= 0, '下标')
ok(plainify(R`\alpha \beta \Delta`).indexOf('αβΔ') >= 0, '希腊字母')
ok(plainify(R`\sqrt[3]{8}`).indexOf('³√(8)') >= 0, '立方根')
ok(plainify(R`\lim_{x \to 0}`).indexOf('→') >= 0, '极限')

// ---- 3. 加饰符（组合字符） ----
ok(plainify(R`F = m\vec{a}`).indexOf('a⃗') >= 0, '矢量 \vec{a} → a⃗')
ok(plainify(R`\bar{x}`).indexOf('x̄') >= 0, '平均 \bar{x} → x̄')
ok(plainify(R`\overline{AB}`).indexOf('AB̄') >= 0, '上划线 \overline{AB}')
ok(plainify(R`\hat{a}`).indexOf('â') >= 0, '\hat{a} → a+U+0302')
ok(plainify(R`\tilde{n}`).indexOf('n' + String.fromCharCode(0x0303)) >= 0, '\tilde{n} → n+U+0303')
ok(plainify(R`\dot{v}`).indexOf('v̇') >= 0, '\dot{v} → v+U+0307')

// ---- 4. 同位素：语境门控 + 质量数上标 ----
ok(plainify(R`14C（碳-14）测年`).indexOf('¹⁴C') >= 0, '14C → ¹⁴C（测年语境）')
ok(plainify(R`3H（氚）是放射性同位素`).indexOf('³H') >= 0, '3H → ³H')
ok(plainify(R`2H（氘）`).indexOf('²H') >= 0, '2H → ²H')
ok(plainify(R`1H、2H、3H 互为同位素`).indexOf('¹H、²H、³H') >= 0, '氕氘氚三个都转')
ok(plainify(R`235U 的衰变`).indexOf('²³⁵U') >= 0, '235U → ²³⁵U')
ok(plainify(R`18O 标记的氧气`).indexOf('¹⁸O') >= 0, '18O → ¹⁸O（标记语境）')
ok(plainify(R`碳的同位素 12C 是相对原子质量的基准`).indexOf('¹²C') >= 0, '12C → ¹²C（同位素语境）')
// 无语境不转（防 3C 产品 / 4K 电视误伤）
ok(plainify(R`3C 产品`) === '3C 产品', '无语境 3C 不转')
ok(plainify(R`4K 电视`) === '4K 电视', '无语境 4K 不转')
ok(plainify(R`2H2O通电分解`).indexOf('²H') < 0, '系数形态 2H2O 不当同位素转')
ok(plainify(R`23892U`) === '23892U', '全形态 23892U 数字过长不转（宁缺毋错）')

// ---- 5. LaTeX 源码里的化学式不冲突 ----
ok(plainify(R`N2 + 3H2 \rightleftharpoons 2NH3`).indexOf('N₂ + 3H₂ ⇌ 2NH₃') >= 0, '可逆反应全式')
ok(plainify(R`CaCO3 \xrightarrow{\Delta} CaO + CO2`).indexOf('CaCO₃') >= 0, 'xrightarrow 至少不破坏化学式')

console.log(bad === 0 ? 'OK  latex_test 全部通过' : 'FAIL latex_test 共 ' + bad + ' 处失败')
process.exit(bad ? 1 : 0)
