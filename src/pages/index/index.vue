<template>
  <div style="display: flex; flex-direction: column; width: 100%; height: 100%; background-color: #101014;">
    <div style="display: flex; flex-direction: row; align-items: center; justify-content: space-between; padding-left: 12px; padding-right: 12px; background-color: #1a1a22;">
      <text style="font-size: 20px; color: #7ec8ff;">自测 — 图片通路</text>
      <text style="font-size: 18px; color: #ffffff; background-color: #3a3f52; padding: 4px 14px; border-radius: 5px;" @click="goChat">去聊天</text>
    </div>
    <scroller style="flex: 1;" scroll-direction="vertical" :show-scrollbar="true">
      <text v-for="(l, i) in lines" :key="i" style="font-size: 19px; line-height: 26px; color: #d6d6de; padding: 0 10px;">{{ l }}</text>
      <div style="height: 20px;"></div>
    </scroller>
  </div>
</template>

<script>
import fs from 'fs'
import { loadConf } from '../utils/store.js'
import { pickKey } from '../utils/api.js'

function errStr(e) {
  if (!e) return 'ERR'
  if (typeof e === 'string') return e
  try { return String(e.message || e.msg || e) } catch (x) { return 'ERR' }
}

// 纯 JS base64 编码（latin1 语义，QuickJS 无 btoa）
var B64CH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
function b64encode(str) {
  var out = []
  var i = 0
  while (i + 2 < str.length) {
    var a = str.charCodeAt(i) & 0xFF
    var b = str.charCodeAt(i + 1) & 0xFF
    var c = str.charCodeAt(i + 2) & 0xFF
    out.push(B64CH[a >> 2], B64CH[((a & 3) << 4) | (b >> 4)], B64CH[((b & 15) << 2) | (c >> 6)], B64CH[c & 63])
    i += 3
  }
  var n = str.length - i
  if (n === 1) {
    var x = str.charCodeAt(i) & 0xFF
    out.push(B64CH[x >> 2], B64CH[(x & 3) << 4], '=', '=')
  } else if (n === 2) {
    var y = str.charCodeAt(i) & 0xFF
    var z = str.charCodeAt(i + 1) & 0xFF
    out.push(B64CH[y >> 2], B64CH[((y & 3) << 4) | (z >> 4)], B64CH[(z & 15) << 2], '=')
  }
  return out.join('')
}

export default {
  data() {
    return { lines: [], running: false }
  },
  mounted() {
    var self = this
    self.add('== page mounted ==')
    setTimeout(function () { self.run() }, 400)
    try { self.run() } catch (e) { self.add('MOUNTED RUN ERR ' + errStr(e)) }
  },
  methods: {
    add(s) { this.lines.push(String(s)) },
    goChat() {
      $falcon.navTo('chat', {})
    },
    async run() {
      if (this.running) return
      this.running = true
      // 运行时标记：确认 run 已执行（写到应用目录，fs 沙箱允许）
      try { await fs.writeFile('/userdisk/penai/run_started.txt', 'yes') } catch (e) { }
      this.lines = []
      var self = this
      function add(s) { self.add(s) }

      add('== 读 .b64 文本文件 ==')
      var data = ''
      try {
        var t0 = Date.now()
        data = await fs.readFile('/userdisk/penai_test.jpg.b64')
        add('read: len=' + data.length + ' ms=' + (Date.now() - t0))
        var head = []
        for (var i = 0; i < 8; i++) head.push(data.charCodeAt(i))
        add('head: ' + head.join(','))
        add('期望: 255,216,255,224,0,16,74,70...共266字节')
        if (head[0] === 255 && head[1] === 216) {
          add('>> LATIN1 保真 OK，base64 通路可用')
        } else if (head[0] === 65533) {
          add('>> 二进制被 UTF-8 解码损坏，需另想办法')
        } else {
          add('>> 未知编码，需分析')
        }
      } catch (e) { add('read ERR ' + errStr(e)) }

      if (data && data.length > 100) {
        add('== 2. base64 + 书生VL 识图 ==')
        try {
          var b64 = String(data).replace(/\s+/g, '')
          add('b64 len=' + b64.length + ' head=' + b64.slice(0, 12))
          var conf = await loadConf()
          var r = await $falcon.jsapi.http.request({
            url: 'https://chat.intern-ai.org.cn/api/v1/chat/completions',
            method: 'POST',
            header: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + pickKey(conf) },
            data: {
              model: 'internvl3.5-latest',
              messages: [{
                role: 'user',
                content: [
                  { type: 'text', text: '图里主要是什么颜色？一句话' },
                  { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + b64 } }
                ]
              }]
            },
            timeout: 90000
          })
          if (r && r.error) {
            add('VL ERR: ' + JSON.stringify(r).slice(0, 200))
          } else {
            var body = r && r.result
            var parsed = null
            try { parsed = typeof body === 'string' ? JSON.parse(body) : body } catch (e2) {}
            if (parsed && parsed.choices) {
              add('VL OK: ' + String(parsed.choices[0].message.content).slice(0, 80))
            } else {
              add('VL 异常: ' + String(body).slice(0, 150))
            }
          }
        } catch (e3) { add('VL EXC ' + errStr(e3)) }
      }

      add('== 完成 ==')
      this.running = false
    }
  }
}
</script>
