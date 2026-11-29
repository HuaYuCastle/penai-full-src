// 轮次边界与删除/重答/撤销的纯逻辑回归。
// 这些下标计算错了会出现「删了回答留下问题」「重答把后面的对话吞了」这类
// 半截状态，界面层再补也补不回来，所以单独锁死。
import {
  userIndexOf, roundEnd, removeRound, truncateAfter, restoreRound, hasImages
} from '../../src/utils/rounds.js'

let bad = 0
function ok(cond, msg) {
  if (!cond) { bad++; console.log('FAIL ' + msg) } else console.log('ok   ' + msg)
}
function mk() {
  return [
    { role: 'user', content: 'q1', ts: 1 },
    { role: 'assistant', content: 'a1', ts: 2 },
    { role: 'user', content: 'q2', ts: 3 },
    { role: 'assistant', content: 'a2a', ts: 4 },
    { role: 'assistant', content: 'a2b', ts: 5 },
    { role: 'user', content: 'q3', ts: 6 }
  ]
}

// ---- 1. 消息 → 所属提问 ----
const m1 = mk()
ok(userIndexOf(m1, 0) === 0, 'user 直接命中自己')
ok(userIndexOf(m1, 1) === 0, 'assistant 归到前一条 user')
ok(userIndexOf(m1, 4) === 2, '同轮多条 assistant 归到同一提问')
ok(userIndexOf(m1, 5) === 5, '末尾孤立提问命中自己')
ok(userIndexOf(m1, -1) === -1 && userIndexOf(m1, 99) === -1, '越界返回 -1')

// ---- 2. 轮边界 ----
ok(roundEnd(m1, 0) === 2, 'q1 轮在下一条 user 前结束')
ok(roundEnd(m1, 2) === 5, 'q2 轮含两条 assistant')
ok(roundEnd(m1, 5) === 6, '末尾轮结束于数组长度')

// ---- 3. 删除整轮 ----
const m2 = mk()
const buf = removeRound(m2, 1) // 点的是 a1，应删 q1+a1
ok(buf && buf.at === 0 && buf.msgs.length === 2, '删除 assistant 会带走它的提问')
ok(m2.length === 4 && m2[0].content === 'q2', '后面的轮次不受影响')
const m3 = mk()
removeRound(m3, 2) // 点 q2，应删 q2 + 2 条 assistant
ok(m3.length === 3 && m3[1].content === 'a1' && m3[2].content === 'q3', '删除提问带走全部回答，不碰上一轮')
const m4 = mk()
const b4 = removeRound(m4, 5) // 末尾孤立提问
ok(b4 && b4.msgs.length === 1 && m4.length === 5, '孤立提问只删自己')

// ---- 4. 重答：保留提问、清空后续 ----
const m5 = mk()
const n5 = truncateAfter(m5, 2)
ok(n5 === 3, 'truncateAfter 返回删掉的条数')
ok(m5.length === 3 && m5[2].content === 'q2', '重答保留提问本身')
const m6 = mk()
ok(truncateAfter(m6, 5) === 0 && m6.length === 6, '重答末尾提问不删任何内容')

// ---- 5. 撤销还原顺序 ----
const m7 = mk()
const b7 = removeRound(m7, 0)
ok(m7.length === 4, '删除后剩 4 条')
ok(restoreRound(m7, b7) === 2 && m7.length === 6, '撤销插回 2 条')
ok(m7[0].content === 'q1' && m7[1].content === 'a1' && m7[2].content === 'q2', '还原顺序与原会话一致')
ok(restoreRound(m7, null) === 0, '空撤销缓冲安全返回')

// ---- 6. 带图判断 ----
ok(hasImages('纯文本') === false, '字符串不算带图')
ok(hasImages([{ type: 'text', text: 'x' }]) === false, '纯文本段不算带图')
ok(hasImages([{ type: 'text', text: 'x' }, { type: 'image_url', image_url: { url: 'data:x' } }]) === true, 'image_url 段识别为带图')

if (bad) {
  console.log('\n' + bad + ' 条断言失败')
  process.exit(1)
}
console.log('\nrounds_test: 全部通过')
