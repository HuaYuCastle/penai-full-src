<template>
  <div class="page">
    <div class="bar">
      <text class="title">化学速查探针 {{ ver }}</text>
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
import { chemCalcFromQuestion } from '../../utils/chemCalc.js'
import { plainify } from '../../utils/api.js'
import { APP_VERSION } from '../../utils/store.js'

// 化学速查判定探针（v1.19.4）：真机 QuickJS 里跑 chemCalcFromQuestion，
// 答案须含期望关键词（含下标后的形态），一张截图同时留「计算正确」与
// 「渲染正确」两类证据——样例区画的是 plainify 之后的最终显示文本。
var CASES = [
  ['水的摩尔质量是多少', '18 g/mol'],
  ['H2SO4 的摩尔质量', '2×1 + 32 + 4×16 = 98 g/mol'],
  ['CuSO4·5H2O 的摩尔质量', '250 g/mol'],
  ['碳酸钙的摩尔质量', '= 100 g/mol'],
  ['KMnO4 的摩尔质量', '= 158 g/mol'],
  ['硫酸根的摩尔质量', '= 96 g/mol'],
  ['铁的摩尔质量', '56 g/mol'],
  ['钠的原子序数', '11 号元素'],
  ['钠在周期表的什么位置', '第 3 周期 · 第 ⅠA 族'],
  ['铁的相对原子质量', '56 g/mol'],
  ['氯原子的核外电子排布', '2、8、7'],
  ['钙的原子结构示意图', '2、8、8、2'],
  ['铁原子的核外电子排布', null],
  // 离子排布（v1.19.6：按原子答 2、8、1 是错误教学信息，已修）
  ['钠离子的核外电子排布', '钠离子（Na⁺，核外 10 个电子）电子排布：2、8'],
  ['氯离子的核外电子排布', '氯离子（Cl⁻，核外 18 个电子）电子排布：2、8、8'],
  ['亚铁离子的核外电子排布', '2、8、14'],
  ['铁离子的核外电子排布', '2、8、13'],
  ['钡离子的核外电子排布', null],
  ['pH=3 的溶液中 c(H+)', '1×10⁻³'],
  ['c(H+)=1×10-11 的 pH', 'pH = 11'],
  // 物质的量互算（v1.19.7）
  ['8g 氧气的物质的量', 'n = m/M = 8 g ÷ 32 g/mol = 0.25 mol'],
  ['0.5mol 水的质量', 'm = n×M = 0.5 mol × 18 g/mol = 9 g'],
  ['标准状况下 22.4L CO2 的物质的量', '= 1 mol'],
  ['2mol 氧气在标况下的体积', '44.8 L'],
  ['3.01×10²³ 个水分子的物质的量', '= 0.5 mol'],
  ['1mol 甲烷完全燃烧生成多少 mol 水', null],
  ['0.2mol Na2SO4 中 Na+ 的数目', null],
  // 负样本：不该触发（交给模型）
  ['今天天气怎么样', null],
  ['苯的同分异构体有哪些', null]
]

var SAMPLES = [
  '水的摩尔质量是多少',
  'CuSO4·5H2O 的摩尔质量',
  '钠在周期表的什么位置',
  'pH=3 的溶液中 c(H+)',
  '氯原子的核外电子排布'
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
        var q = CASES[i][0]
        var want = CASES[i][1]
        var ans = null
        try { ans = chemCalcFromQuestion(q) } catch (e) {
          out.push({ ok: false, text: q.slice(0, 16) + ' 异常 ' + e.message })
          continue
        }
        var ok
        if (want === null) ok = !ans
        else ok = !!ans && plainify(ans).indexOf(plainify(want)) >= 0
        if (ok) pass++
        var head = want === null ? '不触发' : '含「' + want + '」'
        out.push({ ok: ok, text: (ok ? 'PASS' : 'FAIL') + ' ' + head + '  ' + q.slice(0, 18) })
      }
      var samples = []
      for (var j = 0; j < SAMPLES.length; j++) {
        var a = chemCalcFromQuestion(SAMPLES[j])
        samples.push('Q: ' + SAMPLES[j])
        samples.push('A: ' + (a ? plainify(a).split('\n').join('  ') : '(未触发)'))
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
}
.btn {
  font-size: 14px;
  color: #8ab4f8;
  margin-left: auto;
  padding-left: 16px;
  padding-right: 6px;
}
.body {
  flex: 1;
  flex-direction: row;
  padding-left: 12px;
  padding-right: 12px;
  padding-bottom: 8px;
}
.col {
  width: 470px;
  flex-direction: column;
}
.line {
  font-size: 13px;
  line-height: 19px;
}
.ok {
  color: #7ee2a8;
}
.ng {
  color: #ff7b72;
}
.demo {
  flex: 1;
  flex-direction: column;
  padding-left: 14px;
  padding-top: 4px;
}
.stext {
  font-size: 13px;
  line-height: 20px;
  color: #c9d4e3;
}
</style>
