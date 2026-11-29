<template>
  <div class="page">
    <div class="bar">
      <text class="btn" @click="prev">上一页</text>
      <text class="tip">{{ page + 1 }} / {{ pages }}</text>
      <text class="btn" @click="next">下一页</text>
      <text class="btn" @click="close">关闭</text>
    </div>
    <div class="row">
      <div class="cell" v-for="(m, i) in view" :key="i">
        <image class="pic" :src="m.uri" :style="m.st"></image>
        <text class="name">{{ m.name }}</text>
      </div>
    </div>
    <text class="tip2">若结构图空白，说明 SVG text 或动态尺寸不受支持</text>
  </div>
</template>

<script>
import { molInfo, svgUri } from '../../utils/mol.js'

// 能力探测：device 的 SVG 渲染器到底支持哪些元素
function capSvg(inner, w, h) {
  return '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h +
    '" viewBox="0 0 ' + w + ' ' + h + '">' + inner + '</svg>'
}

var CAPS = []

var CASES = [
  ['c1ccccc1O', '苯酚'],
  ['O=S(=O)(O)O', '硫酸'],
  ['c1ccncc1', '吡啶'],
  ['c1ccc2ccccc2c1', '萘'],
  ['Oc1ccc(cc1)C(=O)O', '对羟基苯甲酸'],
  ['CC(=O)Nc1ccccc1', '乙酰苯胺'],
  ['c1ccc2[nH]ccc2c1', '吲哚'],
  ['O=C1CCCCC1', '环己酮'],
  ['ClC(Cl)Cl', '氯仿'],
  ['OC(=O)c1ccccc1', '苯甲酸'],
  ['c1ccc2c(c1)ccc(=O)o2', '香豆素'],
  ['CN1C=NC2=C1C(=O)N(C(=O)N2C)C', '咖啡因']
]

var PER_PAGE = 4
var MAX_H = 116

export default {
  data() {
    return {
      page: 0,
      pages: 1,
      view: [],
      items: []
    }
  },
  mounted() {
    this.build()
    this.loadPage()
  },
  methods: {
    build() {
      var list = []
      for (var c = 0; c < CAPS.length; c++) list.push(CAPS[c])
      for (var i = 0; i < CASES.length; i++) {
        var name = CASES[i][1]
        var info = null
        try { info = molInfo(CASES[i][0], '#eef2fa', 200, 200) } catch (e) { info = null }
        if (!info) {
          list.push({ name: name + '(解析失败)', uri: '', st: 'width: 40px; height: 40px;' })
          continue
        }
        var ar = info.w / info.h
        var h = MAX_H
        var w = Math.round(h * ar)
        if (w > 200) { w = 200; h = Math.round(200 / ar) }
        info = molInfo(CASES[i][0], '#eef2fa', w, h) || info
        w = info.w
        h = info.h
        list.push({
          name: name,
          uri: info.uri,
          st: 'width: ' + w + 'px; height: ' + h + 'px;'
        })
      }
      this.items = list
      this.pages = Math.ceil(list.length / PER_PAGE)
    },
    loadPage() {
      var start = this.page * PER_PAGE
      this.view = this.items.slice(start, start + PER_PAGE)
    },
    prev() {
      if (this.page > 0) this.page--
      this.loadPage()
    },
    next() {
      if (this.page + 1 < this.pages) this.page++
      this.loadPage()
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
  height: 32px;
  flex-direction: row;
  align-items: center;
  padding-left: 12px;
  padding-right: 12px;
}
.btn {
  font-size: 15px;
  color: #6ea8ff;
  padding-left: 10px;
  padding-right: 10px;
  padding-top: 3px;
  padding-bottom: 3px;
}
.tip {
  font-size: 14px;
  color: #8492a6;
  padding-left: 8px;
  padding-right: 8px;
}
.row {
  flex-direction: row;
  align-items: flex-start;
  padding-left: 8px;
  padding-right: 8px;
  height: 190px;
}
.cell {
  flex-direction: column;
  align-items: center;
  margin-right: 12px;
  width: 214px;
}
.pic {
  background-color: #141a24;
}
.name {
  font-size: 13px;
  color: #c8cfdd;
  padding-top: 3px;
}
.tip2 {
  font-size: 12px;
  color: #5b6478;
  padding-left: 12px;
}
</style>
