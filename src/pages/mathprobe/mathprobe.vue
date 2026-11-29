<template>
  <div class="page">
    <div class="bar">
      <text class="title">LaTeX/同位素探针 {{ ver }}</text>
      <text class="sum">{{ passCount }}/{{ totalCount }}</text>
      <text class="btn" @click="close">关闭</text>
    </div>
    <div class="body">
      <div class="col">
        <text v-for="(r, i) in rows" :key="i" :class="r.ok ? 'line ok' : 'line ng'">{{ r.text }}</text>
      </div>
      <div class="demo">
        <text v-for="(s, i) in samples" :key="'s' + i" class="stext">{{ s }}</text>
      </div>
    </div>
  </div>
</template>

<script>
import { plainify } from '../../utils/api.js'
import { APP_VERSION } from '../../utils/store.js'

// 真机判定探针（v1.19.8）：LaTeX 残留命令、加饰符组合字符、同位素上标。
// 左列在设备 QuickJS 里跑 plainify 逐条比对（和聊天页同一渲染管线），
// 右列直接渲染 plainify 产物——一张截图同时留「判定正确」和「字形正确」
// 两类证据（组合字符 â/ñ/x̄/F⃗ 是否豆腐块，肉眼+像素双看）。
var CASES = [
  ['X \\rightleftharpoons Y', '⇌'],
  ['A \\subset B', '⊂'],
  ['x \\in [1, +\\infty)', '∈'],
  ['\\uparrow \\downarrow', '↑'],
  ['\\triangle ABC \\cong \\triangle DEF', '≅'],
  ['f: A \\mapsto B', '→'],
  ['1, 2, \\cdots, n', '⋯'],
  ['\\hat{a}', 'a'],
  ['\\tilde{n}', 'n'],
  ['\\dot{v}', 'v'],
  ['F = m\\vec{a}', 'F'],
  ['14C（碳-14）测年', '¹⁴C'],
  ['1H、2H、3H 互为同位素', '²H'],
  ['235U 的衰变', '²³⁵U'],
  ['3C 产品', '3C']
]

var SAMPLES = [
  'â ñ x̄ AB̄（组合字符字形）',
  '¹⁴C ²H ³H ²³⁵U（同位素上标）',
  '⇌ ⊂ ∈ ↑ ↓ ≅ ⋯ ∅ ⊆ ⊙ ℏ ∀ ≪（新增符号全集）',
  'N₂ + 3H₂ ⇌ 2NH₃',
  '∈ ∪ ∩ ⇐ ⇔ ≃ ≫ ∃ ∧ ∨ ¬ ⊕ ℓ ⟨ ⟩'
]

export default {
  data() {
    return { rows: [], samples: [], passCount: 0, totalCount: 0, ver: APP_VERSION }
  },
  mounted() {
    this.run()
  },
  methods: {
    run() {
      var out = []
      var pass = 0
      for (var i = 0; i < CASES.length; i++) {
        var src = CASES[i][0]
        var want = CASES[i][1]
        var got = ''
        try { got = plainify(src) } catch (e) { got = '异常:' + e.message }
        var ok = got.indexOf(want) >= 0
        if (ok) pass++
        out.push({ ok: ok, text: (ok ? 'PASS' : 'FAIL') + ' ' + src.slice(0, 26) })
      }
      this.rows = out
      this.samples = SAMPLES
      this.passCount = pass
      this.totalCount = CASES.length
    },
    close() {
      this.$page.finish()
    }
  }
}
</script>

<style>
.page {
  width: 936px;
  height: 280px;
  background-color: #0d1117;
  flex-direction: column;
}
.bar {
  height: 34px;
  flex-direction: row;
  align-items: center;
  padding-left: 12px;
  padding-right: 12px;
}
.title {
  font-size: 15px;
  color: #c9d4e3;
}
.sum {
  font-size: 15px;
  color: #6ea8ff;
  padding-left: 14px;
  flex: 1;
}
.btn {
  font-size: 15px;
  color: #6ea8ff;
  padding-left: 12px;
  padding-right: 6px;
  padding-top: 4px;
  padding-bottom: 4px;
}
.body {
  flex: 1;
  flex-direction: row;
  padding-left: 12px;
  padding-right: 8px;
}
.col {
  width: 470px;
  flex-direction: column;
}
.line {
  font-size: 13px;
  color: #8b9bb0;
  margin-top: 4px;
}
.ok {
  color: #3fb950;
}
.ng {
  color: #f85149;
}
.demo {
  flex: 1;
  flex-direction: column;
  padding-left: 10px;
}
.stext {
  font-size: 14px;
  color: #c9d4e3;
  margin-top: 8px;
}
</style>
