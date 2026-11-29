<template>
  <div class="page">
    <div class="bar">
      <text class="title">方程式条件探针 {{ ver }}</text>
      <text class="sum">{{ passCount }}/{{ totalCount }}</text>
      <text class="btn" @click="close">关闭</text>
    </div>
    <div class="body">
      <div class="col">
        <text v-for="(r, i) in rows" :key="i" :class="r.ok ? 'line ok' : 'line ng'">{{ r.text }}</text>
      </div>
      <div class="demo">
        <div v-for="(d, i) in samples" :key="'d' + i" class="eqrow">
          <div v-for="(sg, si) in d.frac" :key="'s' + i + '_' + si" class="row">
            <text v-if="sg.k === 't'" class="txt">{{ sg.s }}</text>
            <div v-if="sg.k === 'c'" class="cond">
              <text class="ctxt">{{ sg.cond }}</text>
              <text class="arrow">{{ sg.arrow }}</text>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { parseEqLine } from '../../utils/eq.js'
import { APP_VERSION } from '../../utils/store.js'

// 真机判定探针（v1.16.0）：
// 模型对反应条件有三种写法（端到端实测），本页在设备 QuickJS 里跑 parseEqLine
// 逐条比对，并按聊天页同样的「条件小字在上、箭头在下」结构画出样例，
// 一张截图同时留「判定正确」和「渲染正确」两类证据。
var CASES = [
  ['2H₂O₂ →（MnO₂ 催化）2H₂O + O₂↑', 1],
  ['C₂H₅OH + 3O₂ → 2CO₂ + 3H₂O（条件：点燃）', 1],
  ['N₂ + 3H₂ ⇌ 2NH₃（高温、高压、催化剂）', 1],
  ['C + O₂ =(点燃)= CO₂', 1],
  ['CH₄ + 2O₂ →(点燃) CO₂ + 2H₂O', 1],
  ['CaCO₃ →（高温）CaO + CO₂↑', 1],
  ['2H₂O →（通电）2H₂↑ + O₂↑', 1],
  // ASCII 夹条件（v1.19.2）：原始写法与 beautify 后的形态都要认
  ['CH₃CH₂OH --Cu/Δ--> CH₃CHO + H₂', 1],
  ['CH₃CH₂OH --Cu/Δ→ CH₃CHO + H₂', 1],
  ['2H₂ + O₂ = 2H₂O', 0],
  ['x = (-b±√(b²-4ac))/(2a)', 0],
  ['x = 1（舍）', 0],
  ['成绩 →（提高）90 分', 0],
  ['A → B（放热）', 0],
  ['步骤一 -- 3 → 步骤二', 0]
]

var SAMPLES = [
  '2H₂O₂ →（MnO₂ 催化）2H₂O + O₂↑',
  'N₂ + 3H₂ ⇌ 2NH₃（高温、高压、催化剂）',
  'C₂H₅OH + 3O₂ → 2CO₂ + 3H₂O（条件：点燃）',
  'CH₃CH₂OH --Cu/Δ--> CH₃CHO + H₂'
]

export default {
  data() {
    return {
      rows: [],
      samples: [],
      passCount: 0,
      totalCount: 0,
      ver: APP_VERSION
    }
  },
  mounted() {
    this.run()
  },
  methods: {
    run() {
      var out = []
      var pass = 0
      for (var i = 0; i < CASES.length; i++) {
        var line = CASES[i][0]
        var want = CASES[i][1]
        var got = -1
        try {
          var r = parseEqLine(line)
          got = r ? r.filter(function (x) { return x.k === 'c' }).length : 0
        } catch (e) {
          out.push({ ok: false, text: line.slice(0, 22) + ' 异常 ' + e.message })
          continue
        }
        var ok = got === want
        if (ok) pass++
        out.push({ ok: ok, text: '期望' + want + ' 实得' + got + ' ' + (ok ? 'PASS' : 'FAIL') + '  ' + line.slice(0, 20) })
      }
      var samples = []
      for (var j = 0; j < SAMPLES.length; j++) {
        samples.push({ t: SAMPLES[j], frac: parseEqLine(SAMPLES[j]) || [{ k: 't', s: SAMPLES[j] }] })
      }
      this.rows = out
      this.samples = samples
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
  width: 500px;
  flex-direction: column;
}
.line {
  font-size: 13px;
  height: 17px;
}
.ok {
  color: #54d18c;
}
.ng {
  color: #ff7a7a;
}
.demo {
  flex: 1;
  flex-direction: column;
  padding-left: 10px;
  padding-top: 8px;
}
.eqrow {
  flex-direction: row;
  align-items: center;
  margin-bottom: 8px;
}
.row {
  flex-direction: row;
  align-items: center;
}
.txt {
  font-size: 16px;
  color: #eef2fa;
}
.cond {
  flex-direction: column;
  align-items: center;
  margin-left: 3px;
  margin-right: 3px;
}
.ctxt {
  font-size: 10px;
  line-height: 11px;
  color: #c8cfdd;
}
.arrow {
  font-size: 17px;
  line-height: 20px;
  color: #eef2fa;
}
</style>
