// 扫题链路契约回归
// 一端是页面里的判定（scanResultAction），另一端是设备上 imgd 的文件协议。
// 两边靠「文件名 + 三种结果字符串」耦合，任何一边改名都会静默失效，
// 所以这里把协议字面量与判定函数一起钉死。
// 用法：node tools/tests/scan_test.mjs
import fs from 'fs'
import { scanResultAction } from '../../src/utils/api.js'

let fail = 0
const bad = (m) => { fail++; console.log('FAIL  ' + m) }

// ---- 1. 结果判定 ----
const cases = [
  ['', 'wait'],
  ['   ', 'wait'],
  ['OK /userdisk/Pictures/IMG_1.JPG', 'attach'],
  ['OK\n', 'attach'],
  ['ERR no_new', 'nonew'],
  ['ERR no_new\n', 'nonew'],
  ['ERR ffmpeg', 'fail'],
  ['ERR something_else', 'fail'],
  ['garbage', 'fail']
]
for (const [input, want] of cases) {
  const got = scanResultAction(input)
  if (got !== want) bad(`scanResultAction(${JSON.stringify(input)}) = ${got}，期望 ${want}`)
}

// OK 但后面跟 no_new 字样时不能被误判成 nonew（顺序敏感）
if (scanResultAction('OK /tmp/ERR no_new/x.jpg') !== 'attach') {
  bad('以 OK 开头的行应判 attach，不能被路径里的 no_new 干扰')
}

// ---- 2. imgd 脚本协议 ----
const sh = fs.readFileSync(new URL('../penai-imgd.sh', import.meta.url), 'utf8')
const must = [
  ['.scan_request', '页面投递请求的文件名'],
  ['.scan_result', '回报结果的文件名'],
  ['SCAN_cur.jpg', '供页面读取的成品图'],
  ['SCAN_tmp.jpg', 'ffmpeg 临时文件必须带 .jpg 后缀'],
  ['do_scan', '处理函数'],
  ['normalize=', '亮度归一化滤镜'],
  ['unsharp=', '锐化滤镜']
]
for (const [kw, why] of must) {
  if (sh.indexOf(kw) < 0) bad('imgd 缺少「' + kw + '」（' + why + '）')
}

// ffmpeg 的输出不能写成 .tmp：ffmpeg 靠扩展名判断封装格式，会直接报错
if (/ffmpeg[^\n]*-q:v\s+\d+\s+"\$SCAN\.tmp"/.test(sh)) {
  bad('ffmpeg 输出仍指向 $SCAN.tmp（无扩展名会失败，已踩过）')
}

// 体积上限：整页插图类的照片在 q3 下会到 500KB+，笔上发请求明显变慢
if (!/for q in 3 6 8; do/.test(sh)) bad('imgd 缺少体积兜底的质量降级循环')
if (!/-le 307200/.test(sh)) bad('imgd 没有 300KB 的体积判定')

// 主循环里必须真的调用
if (!/\[ -f "\$IMGDIR\/\.scan_request" \] && do_scan/.test(sh)) {
  bad('主循环没有挂 do_scan')
}

// 三种结果字符串必须由脚本产出，且与判定函数对齐
for (const tag of ['OK ', 'ERR no_new', 'ERR ffmpeg']) {
  if (sh.indexOf(tag) < 0) bad('imgd 不会产出「' + tag + '」')
}

// ---- 3. 页面侧必须注册回程监听 ----
const chat = fs.readFileSync(new URL('../../src/pages/chat/chat.vue', import.meta.url), 'utf8')
if (chat.indexOf('penai_appshow') < 0) bad('chat.vue 没有监听 penai_appshow')
if (chat.indexOf("$falcon.off('penai_appshow'") < 0) bad('chat.vue 销毁时没有解绑 penai_appshow')
const app = fs.readFileSync(new URL('../../src/app.js', import.meta.url), 'utf8')
if (app.indexOf("trigger('penai_appshow'") < 0) bad('app.js onShow 没有触发 penai_appshow')

// SCAN_TS 必须在模块级（页面被销毁重建后仍要能续上）
if (!/var SCAN_TS = 0/.test(chat)) bad('SCAN_TS 不是模块级变量，页面重建后会丢扫题状态')

// ---- 4. 自检入口（设备上 send_event 注不进应用层，这条链路只能靠它回归）----
// scan     ：立刻跑一遍取件（写请求 → imgd → b64 → pendingImgs）
// scanarm ：只把 SCAN_TS 置位，用来验证「从别的应用切回来时是否自动取件」
if (!/scan:\s*function \(\) \{ self\.diagScan\(\) \}/.test(chat)) bad('诊断入口缺少 scan')
if (!/scanarm:\s*function \(\) \{ self\.diagScanArm\(\) \}/.test(chat)) bad('诊断入口缺少 scanarm')
if (!/scanTrace\(tag\)/.test(chat)) bad('resumeScan 缺少观测点 scanTrace')
for (const tag of ["'attach'", "'nonew'", "'fail'", "'timeout'"]) {
  if (chat.indexOf('scanTrace(' + tag) < 0) bad('resumeScan 的 ' + tag + ' 分支没有埋观测点')
}
// 交付状态不能让正常用户多写文件：SCAN_TRACE 必须默认 false，且 scanTrace 首行就返回
if (!/var SCAN_TRACE = false/.test(chat)) bad('SCAN_TRACE 默认值不是 false，正常使用会多写文件')
if (!/scanTrace\(tag\) \{\s*\n\s*if \(!SCAN_TRACE\) return/.test(chat)) {
  bad('scanTrace 没有在入口处判 SCAN_TRACE，正常使用会落盘')
}

console.log(fail === 0 ? 'OK  scan_test 全部通过' : 'FAIL ' + fail + ' 项')
process.exit(fail === 0 ? 0 : 1)
