<template>
  <div class="page">
    <div class="bar">
      <text class="title">物理计算探针 {{ ver }}</text>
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
import { physicsCalcFromQuestion } from '../../utils/physicsCalc.js'
import { APP_VERSION } from '../../utils/store.js'

// 物理计算判定探针（v1.19.11）：真机 QuickJS 里跑 physicsCalcFromQuestion，
// 答案须含期望关键词；负样本必须返回 null（交模型）。
var CASES = [
  ['一辆汽车以72km/h的速度匀速行驶，行驶30km需要多少小时？', '1500 s'],
  ['小明骑自行车5分钟行驶了1500米，他的速度是多少', '18 km/h'],
  ['质量为54g的铝块体积是20cm³，求铝块的密度', '2.7 g/cm³'],
  ['体积是20cm³的铝块，它的质量是多少', '= 54 g'],
  ['质量540g的铝块，它的体积是多少', '= 200 cm³'],
  ['重600N的人站立，双脚与地面总接触面积300cm²，压强是多少', '20000 Pa'],
  ['质量45kg的学生站立，与地面总接触面积300cm²，压强是多少', '14700 Pa'],
  ['水深0.5m，水对容器底的压强是多少', '4900 Pa'],
  ['一物体浸没在水中，排开水的体积是500cm³，浮力是多少', '4.9 N'],
  ['物体重4N，弹簧测力计示数2.5N，浮力是多少', 'F浮 = G − F拉 = 4 N − 2.5 N = 1.5 N'],
  ['电阻22Ω的导体，电流0.5A，电压是多少', 'U = IR = 0.5 A × 22 Ω = 11 V'],
  ['用电器接220V，电流0.5A，电功率是多少', 'P = UI = 220 V × 0.5 A = 110 W'],
  ['「220V 100W」的灯泡正常工作，电流是多少', 'I = P/U'],
  ['电压6V，电流0.5A，电阻是多少', 'R = U/I = 6 V ÷ 0.5 A = 12 Ω'],
  ['电炉电阻44Ω，电流5A，10s内产生的热量是多少', 'Q = I²Rt = (5 A)² × 44 Ω × 10 s = 11000 J'],
  ['2kg水从20℃加热到100℃，吸收多少热量', 'Q = cmΔt = 4.2×10³ J/(kg·℃) × 2 kg × 80 ℃ = 6.72×10⁵ J'],
  ['10kg无烟煤热值3.4×10^7J/kg，完全燃烧放出多少热量', 'Q = mq = 10 kg × 3.4×10⁷ J/kg = 3.4×10⁸ J'],
  ['机器10s内做了1500J的功，功率是多少', 'P = W/t = 1500 J ÷ 10 s = 150 W'],
  ['g取10N/kg，质量5kg的物体受到的重力是多少', 'G = mg = 5 kg × 10 N/kg = 50 N'],
  // 负样本：不该触发
  ['每只脚接触面积150cm²，质量60kg，求压强', null],
  ['水的摩尔质量是多少', null],
  ['今天天气怎么样', null]
]

var SAMPLES = [
  '一辆汽车以72km/h的速度匀速行驶，行驶30km需要多少小时？',
  '质量为54g的铝块体积是20cm³，求铝块的密度',
  '水深0.5m，水对容器底的压强是多少',
  '「220V 100W」的灯泡正常工作，电流是多少',
  '2kg水从20℃加热到100℃，吸收多少热量'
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
        try { ans = physicsCalcFromQuestion(q) } catch (e) {
          out.push({ ok: false, text: q.slice(0, 16) + ' 异常 ' + e.message })
          continue
        }
        var ok
        if (want === null) ok = !ans
        else ok = !!ans && ans.indexOf(want) >= 0
        if (ok) pass++
        var head = want === null ? '不触发' : '含「' + want + '」'
        out.push({ ok: ok, text: (ok ? 'PASS' : 'FAIL') + ' ' + head + '  ' + q.slice(0, 18) })
      }
      var samples = []
      for (var j = 0; j < SAMPLES.length; j++) {
        var a = physicsCalcFromQuestion(SAMPLES[j])
        samples.push('Q: ' + SAMPLES[j])
        samples.push('A: ' + (a ? String(a).split('\n').join('  ') : '(未触发)'))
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
  font-size: 12px;
  line-height: 17px;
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
  font-size: 12px;
  line-height: 18px;
  color: #c9d4e3;
}
</style>
