// 动效等级测试
//
// 客户反馈「界面死板」，v1.9.35 新增三档动效（关闭/标准/流畅）。
// 这里守住四件事，避免以后改页面时把开关改没了或档位对不上：
//   1) 配置默认值存在且合法（默认标准）
//   2) 设置页三档齐全、能写回配置、能读到屏幕刷新率
//   3) 对话页确实消费 animLevel，且四个动效函数都在
//   4) 关闭档不会创建动画定时器（ensureDeco 里先判 animOn）
//
// 用法：node penai/tools/tests/anim_test.mjs
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { DEFAULTS } from '../../src/utils/store.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../..')

let fail = 0
function ok(cond, msg) {
  if (cond) console.log('ok    ' + msg)
  else { fail++; console.log('FAIL  ' + msg) }
}

ok(DEFAULTS.animLevel === 1, 'DEFAULTS.animLevel 默认标准（1），实际 ' + DEFAULTS.animLevel)
ok([0, 1, 2].indexOf(DEFAULTS.animLevel) >= 0, '默认值在 0/1/2 之内')

const settings = fs.readFileSync(path.join(ROOT, 'src/pages/settings/settings.vue'), 'utf8')
ok(/animList/.test(settings), '设置页有 animList')
ok(/v: 0, label: '关闭'/.test(settings), '设置页有「关闭」档')
ok(/v: 1, label: '标准'/.test(settings), '设置页有「标准」档')
ok(/v: 2, label: '流畅'/.test(settings), '设置页有「流畅」档')
ok(/setAnim\(v\)/.test(settings), '设置页能写入 animLevel')
ok(/detectHz/.test(settings), '设置页会探测屏幕刷新率')
ok(/summary/.test(settings) && /Display mode/.test(settings), '刷新率取自 DRM 当前模式')
ok(/thinkModeStyle/.test(settings), '深度思考与展示思考过程不再共用同一个 computed')

const chat = fs.readFileSync(path.join(ROOT, 'src/pages/chat/chat.vue'), 'utf8')
ok(/animLv\(\)/.test(chat), '对话页有 animLv')
ok(/msgWrapStyle\(i\)/.test(chat), '消息容器挂了 msgWrapStyle')
ok(/playEnter\(/.test(chat), '有入场动画 playEnter')
ok(/ensureDeco\(/.test(chat), '有装饰动效驱动 ensureDeco')
ok(/stopDeco\(/.test(chat), '有 stopDeco，页面销毁能收干净')
ok(/liveShown/.test(chat), '流式正文接了光标闪烁')
ok(/spinOn/.test(chat) && /sweepOn/.test(chat), '流畅档的旋转指示与扫描条已接')
ok(/this\.ensureDeco\(\)/.test(chat), '发送时启动装饰动效')
ok(/this\.stopDeco\(\)/.test(chat), '落屏时停止装饰动效')

// ensureDeco 必须先判 animOn：关闭档一个定时器都不建，否则「关闭」还在耗电
const deco = chat.slice(chat.indexOf('    ensureDeco() {'), chat.indexOf('    stopDeco() {'))
ok(/if \(!this\.animOn \|\| this\.decoTimer\) return/.test(deco), '关闭档不创建装饰定时器')
ok(/animLv >= 2 \? 80 : 250/.test(deco), '标准/流畅的出帧间隔不同（250ms / 80ms）')

const play = chat.slice(chat.indexOf('    playEnter(list) {'), chat.indexOf('    ensureDeco() {'))
ok(/animLv >= 2 \? 260 : 180/.test(play), '标准 180ms / 流畅 260ms')
ok(/Math\.min\(this\.hz \|\| 60, 60\)/.test(play), '流畅档按屏幕刷新率出帧（上限 60）')
ok(/Math\.max\(16, Math\.round\(1000 \/ fps\)\)/.test(play), '帧间隔由刷新率换算，最低 16ms')
ok(/detectHz\(\)/.test(chat), '对话页会读 DRM 当前模式的刷新率')

console.log(fail === 0 ? 'OK  anim_test 全部通过' : 'FAIL ' + fail + ' 项')
process.exit(fail === 0 ? 0 : 1)
