// 构建发行版 PenAI
//
// 单代码库 + 构建期参数：把主工程复制到 ../penai-release/，打四个补丁：
//   1. store.js  RELEASE = false → true（唯一开关，驱动所有差异）
//   2. package.json  appid 换成发行版号、版本走 1.0.0 独立版本线
//   3. node_modules 用 junction 链接（不复制，秒级完成）
//   4. 产物 .amr 名由构建工具按 appid 自动命名
//
// RELEASE=true 后的行为差异（全部在源码里由该常量驱动）：
//   存储目录 /userdisk/penair（与调试版 /userdisk/penai 完全隔离）
//   内置服务商密钥清空（接口/密钥/模型全部由用户自己填）
//   系统提示词 = 角色 + CORE_PROMPT（公式/化学，锁定）+ 格式 + 用户补充
//   诊断后门（diagRun）整体短路
//   appid 8001123456789110 → 与调试版 8001123456789012 并存安装
//
// 用法：node tools/make_release.mjs            （构建发行包）
//       node tools/make_release.mjs --no-build （只刷新目录，不构建）

import fs from 'fs'
import path from 'path'
import { execSync, execFileSync } from 'child_process'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const OUT = path.resolve(ROOT, '../penai-release')

const RELEASE_APPID = '8001123456789110'
// 1.0.1：纳入全部优化（输入法词库与单字联想、结构校验带电原子/元素表修复、
// 结构图放大与恢复原状、方程式结构提取修复）。
// 1.0.2：重构安装包自包含性，构建后逐项校验 manifest 与包内文件一致。
// 1.0.2 后续修正：移除随包原生模块——它是云游戏实验用的 cgmedia 播放模块，
// 小笔AI 发行页面不引用；发行版不得携带其他项目的组件。
// 1.0.3：同步 v1.12→v1.18.9 全部能力——化学渲染全套（三态表示法、官能团
// 缩写、立体标注、VF2 名称核对、同分异构体枚举与核对、电子式、方程式结构
// 简式渲染与反应式行、方程式配平器含离子方程式、不饱和度显示）、交互反馈
// （搜索耗时/上下文占用）、SVG 导出。版本号必须递增，否则设备上同版本
// install 不覆盖旧文件。
// 1.0.4：同步 v1.19.1→v1.19.2——水分子 H-O-H 按 104.5° 真实键角排布（原先
// 误画直线）、ASCII 夹条件写法 `--Cu/Δ-->` 支持（含 fixArrow 转换后的
// `--Cu/Δ→` 形态）、isomer 核对 warn（多余/重复结构提示）、splitFormula
// 电荷解析修正（NH4+ 不再吞成电荷+4）、fixIon 离子显示修正（NH4+ → NH₄⁺）。
// 1.0.5：同步 v1.19.3→v1.19.10——fixIon 离子显示判定重写（两字母元素/
// 多位数字/系数+离子 `2Fe³⁺`）、chemCalc 化学速查与计算全套（摩尔质量、
// 元素卡片、核外电子排布含离子、pH↔c(H⁺)、物质的量 n/m/V/N/c 互算，
// 本地直答 0s）、fixIsotope 同位素质量数上标（语境门控）、50+ LaTeX 命令
// 补齐 + 缺字形符号等价替换（mapsto/lfloor 等）+ hat/tilde 组合符、
// 配平器带系数方程式拒收修复、水分子 104.5° 键角与 ASCII 条件写法
// （1.0.4 已含）。
// 1.0.6：同步 v1.19.11→v1.19.14——物理计算本地直答（physicsCalc）、
// 输入体验打磨（物理垂直词库 21 条 + 拼音行音节切分 zhedaoti→zhe·dao·ti）、
// 以及用户要求的提示词变更：删除「耐心的高中老师/高三学生」角色段，
// 默认提示词直接从公式/化学核心规范开头（核心段保留，用户仍只能追加补充要求）。
// 1.0.7：提示词格式改造（只改组织格式，规则内容不变）——最高优先级声明、
// 1./2. 编号、生成前自检清单、正误成对示范、结构化信息三选一替代格式。
// 1.0.8/1.0.9：上架前合规审查——发行版设置页新增「开源许可与第三方数据说明」
// 入口，1.0.9 改为独立可滚动页面（license）；列出 pinyin-data /
// phrase-pinyin-data / jieba 的 MIT 全文与版权通知，以及 Unihan（Unicode
// License v3）、CC-CEDICT（CC BY-SA 3.0）等上游来源。
const RELEASE_VERSION = '1.0.11'

let fail = 0
function ok(cond, msg) {
  if (cond) console.log('ok    ' + msg)
  else { fail++; console.log('FAIL  ' + msg) }
}

// fs.cpSync 在本机（Windows + msys）复制 src 时会无输出崩溃（exit 127），
// 换成手写递归复制，行为可预期。
function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true })
  for (const it of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, it.name)
    const d = path.join(dst, it.name)
    if (it.isDirectory()) copyDir(s, d)
    else if (it.isFile()) fs.copyFileSync(s, d)
    // 符号链接一律跳过：发行副本不需要指向构建目录内部的链接
  }
}

// 本机 node 的 rmSync 被 safe-delete shim 钩住转回收站，遇到 junction 会
// 递归进实体目录（几万文件）直到超时崩溃。自写删除：junction/symlink 只
// unlink 链接本身，实体文件直接删，不经过任何回收站。
function rmTree(p) {
  let st
  try { st = fs.lstatSync(p) } catch (e) { return }
  if (!st.isDirectory()) { fs.unlinkSync(p); return }
  for (const it of fs.readdirSync(p, { withFileTypes: true })) {
    const c = path.join(p, it.name)
    if (it.isSymbolicLink()) fs.unlinkSync(c)       // junction：只拆链接
    else if (it.isDirectory()) rmTree(c)
    else fs.unlinkSync(c)
  }
  fs.rmdirSync(p)
}

console.log('[1/5] 清理输出目录')
rmTree(OUT)
fs.mkdirSync(OUT, { recursive: true })

console.log('[2/5] 复制源码与资源')
copyDir(path.join(ROOT, 'src'), path.join(OUT, 'src'))
// ★ 发行版不携带任何原生模块：main 工程 libs/ 下是云游戏实验用的
// cgmedia 播放模块（源码自述 PenCG 范式验证），小笔AI 发行页面不引用它。
// 开源的是小笔AI，不得混入其他项目组件；构建产物里出现 libs/ 视为缺陷。
const libsOut = path.join(OUT, 'libs')
if (fs.existsSync(libsOut)) {
  rmTree(libsOut)
  ok(true, '已剔除误入的 libs/ 原生模块')
}
ok(true, '发行版不含任何原生模块')
for (const f of ['app_icon.png', 'pages.json']) {
  const p = path.join(ROOT, f)
  if (fs.existsSync(p)) fs.copyFileSync(p, path.join(OUT, f))
}
// 发行版专用图标（青绿气泡笔尖，与调试版蓝紫系区分）
const relIcon = path.join(ROOT, 'release_icon.png')
if (fs.existsSync(relIcon)) {
  fs.copyFileSync(relIcon, path.join(OUT, 'app_icon.png'))
  ok(true, '发行版专用图标已替换（release_icon.png）')
} else {
  ok(false, '缺少 release_icon.png，发行版沿用了调试版图标')
}

// 发行版剔除调试页面：index（图片通路自测）/ probe（SVG 探针）/
// chemprobe（化学判定）/ fracprobe（分式判定）/ lewisprobe（电子式）/
// stereoprobe（立体化学）/ scanprobe（扫描与键盘）/ gstprobe（手势）。
// 这些页是开发期工具，不该出现在用户设备上，也是「安装包东缺西缺」的来源
// 之一——页面注册还在但功能属调试性质。新增探针页时必须同步加进这两个名单，
// release_test 会扫描 src/pages 下所有 *probe 目录守住这一点。
// 注意：app.json 的 "index" 键同时是主页入口（指向 pages/chat/chat.vue），
// 只删文件、不删该键——否则应用启动无主页，直接黑屏（实测踩过）。
const DEBUG_PAGES = [
  'index', 'probe', 'chemprobe', 'fracprobe', 'lewisprobe', 'stereoprobe',
  'eqprobe', 'scanprobe', 'gstprobe', 'calcprobe', 'mathprobe', 'physprobe', 'pinprobe'
]
const DEBUG_KEYS = [
  'probe', 'chemprobe', 'fracprobe', 'lewisprobe', 'stereoprobe',
  'eqprobe', 'scanprobe', 'gstprobe', 'calcprobe', 'mathprobe', 'physprobe', 'pinprobe'
]
for (const pg of DEBUG_PAGES) {
  const dir = path.join(OUT, 'src', 'pages', pg)
  if (fs.existsSync(dir)) {
    rmTree(dir)
    ok(true, '已剔除调试页面 pages/' + pg)
  }
}
const appJsonPath = path.join(OUT, 'src', 'app.json')
const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'))
for (const pg of DEBUG_KEYS) delete appJson.pages[pg]
if (!appJson.pages.index) {
  console.log('FAIL  app.json 丢失主页入口 index')
  fail++
}
fs.writeFileSync(appJsonPath, JSON.stringify(appJson, null, 2) + '\n')
ok(true, 'app.json 已移除调试页注册，主页 index=' + appJson.pages.index + '，保留 ' + Object.keys(appJson.pages).join(','))

console.log('[3/5] node_modules junction')
try {
  fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(OUT, 'node_modules'), 'junction')
  ok(true, 'node_modules junction 建立成功')
} catch (e) {
  // junction 失败（极端文件系统）退回复制，慢但可靠
  fs.cpSync(path.join(ROOT, 'node_modules'), path.join(OUT, 'node_modules'), { recursive: true })
  console.log('      junction 失败已退回复制：' + e.message)
}

console.log('[4/5] 打发行版补丁')
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'))
const MAIN_APPID = pkg.appid
pkg.appid = RELEASE_APPID
pkg.version = RELEASE_VERSION
fs.writeFileSync(path.join(OUT, 'package.json'), JSON.stringify(pkg, null, 2) + '\n')

const storePath = path.join(OUT, 'src/utils/store.js')
let store = fs.readFileSync(storePath, 'utf8')
const FLAG = 'export var RELEASE = false'
if (store.indexOf(FLAG) < 0) {
  console.log('FAIL  在发行副本的 store.js 里找不到开关行：' + FLAG)
  fail++
} else {
  store = store.replace(FLAG, 'export var RELEASE = true')
  // 版本号同源：界面左上角读 APP_VERSION，必须与发行包 package.json 一致，
  // 否则会出现「安装包 1.0.1、界面还显示 1.0.0」的误判（version_test 守住调试版，
  // 发行分支在这里由 RELEASE_VERSION 统一改写）。
  store = store.replace(
    /export var APP_VERSION = RELEASE \? '[^']+' : '([^']+)'/,
    "export var APP_VERSION = RELEASE ? '" + RELEASE_VERSION + "' : '$1'"
  )
  // 抹掉内置密钥明文：发行包里不能带调试版的服务商密钥（.amr 字节码
  // 可被反编译提取，带着 key 等于把账号送出去）。运行时本来就是
  // RELEASE ? '' : 'sk-...'，这里连源码里的明文一起删掉。
  const sk = store.match(/sk-[A-Za-z0-9]{20,}/g) || []
  store = store.replace(/discovery: RELEASE \? '' : 'sk-[^']+'/, "discovery: ''")
  store = store.replace(/intern: RELEASE \? '' : 'sk-[^']+'/, "intern: ''")
  store = store.replace(/aliyun: RELEASE \? '' : 'sk-[^']+'/, "aliyun: ''")
  store = store.replace(/deepseek: RELEASE \? '' : 'sk-[^']+'/, "deepseek: ''")
  // rev10 迁移块里的旧测试密钥字面量（调试版配置迁移的等值比对）：发行版
  // 已用 !RELEASE 跳过该迁移，但扫描是文本级的——死代码里的字面量也算泄露，
  // 替换成占位符（比较恒为假，行为等价）。新增迁移代码若带密钥字面量，
  // 必须同时在这里加替换。
  store = store.replace(/conf\.keys\.discovery === 'sk-[A-Za-z0-9]{20,}'/, "conf.keys.discovery === '__legacy_debug_key__'")
  fs.writeFileSync(storePath, store)
  ok(true, 'RELEASE 开关已置 true，抹掉 ' + sk.length + ' 处密钥明文')
}

// 上架净化：发行版虽由 diagRun 的 RELEASE 短路关闭诊断门闩，但源码字符串
// 仍会被编译进 .amr。应用商店的静态扫描常把任何 sk- 开头的串判为硬编码密钥，
// errTest 门闩文件名也会被当成调试后门。这里在发行副本里把测试字面量换成
// 无害占位符（诊断已被短路，替换后行为完全等价），避免审核误报。
const chatPath = path.join(OUT, 'src/pages/chat/chat.vue')
let chat = fs.readFileSync(chatPath, 'utf8')
const PURGE = [
  ["'http://127.0.0.1:9/v1'", "'__unreachable_test_endpoint__'"],
  ["'sk-selftest'", "'__selftest_placeholder__'"],
  ["'penai_errtest.on'", "'__errtest_gate_disabled__'"],
  // errTest 方法体里的完整路径串（门闩文件的 exists/rm 调用）
  ["/userdisk/penai_errtest.on", "/userdisk/__errtest_gate_disabled__"]
]
let purged = 0
for (const [from, to] of PURGE) {
  if (chat.indexOf(from) >= 0) { chat = chat.split(from).join(to); purged++ }
}
fs.writeFileSync(chatPath, chat)
ok(purged === 4, '诊断门闩/假密钥字面量已净化（' + purged + '/4）')
// 保险：确认整个副本里只剩这一处 true 开关、不存在第二处误替换
ok(fs.readFileSync(storePath, 'utf8').split('export var RELEASE = true').length === 2, '开关行唯一')
ok(
  fs.readFileSync(storePath, 'utf8').indexOf("RELEASE ? '" + RELEASE_VERSION + "'") > 0,
  '界面版本号 APP_VERSION 与发行版本一致（' + RELEASE_VERSION + '）'
)

console.log('[5/5] 校验发行副本')
const rel = JSON.parse(fs.readFileSync(path.join(OUT, 'package.json'), 'utf8'))
ok(rel.appid === RELEASE_APPID && rel.appid !== MAIN_APPID, 'appid 已切换：' + rel.appid)
ok(rel.version === RELEASE_VERSION, '版本号 ' + rel.version)

const store2 = fs.readFileSync(storePath, 'utf8')
ok(/export var SESSION_DIR = RELEASE \? '\/userdisk\/penair'/.test(store2), '存储目录隔离')
ok(/discovery: ''/.test(store2), '内置密钥清空')
ok(/export var CORE_PROMPT =/.test(store2), '核心提示词段存在')

// 全 src 扫描：发行包任何文件都不能残留密钥明文
function scanSk(dir) {
  let hits = 0
  for (const it of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, it.name)
    if (it.isDirectory()) hits += scanSk(p)
    else if (/sk-[A-Za-z0-9]{4,}/.test(fs.readFileSync(p, 'utf8'))) {
      console.log('      残留明文：' + path.relative(OUT, p))
      hits++
    }
  }
  return hits
}
ok(scanSk(path.join(OUT, 'src')) === 0, '发行 src 无密钥明文')

if (fail) {
  console.log('发行包目录准备失败，终止')
  process.exit(1)
}

if (process.argv.includes('--no-build')) {
  console.log('目录已就绪（--no-build 跳过构建）')
  process.exit(0)
}

console.log('构建发行包…')
execSync('npm run build', { cwd: OUT, stdio: 'inherit' })
const amr = path.join(OUT, RELEASE_APPID + '.' + RELEASE_VERSION.replace(/\./g, '_') + '.amr')
ok(fs.existsSync(amr), '发行包已生成：' + path.basename(amr) + ' ' + (fs.existsSync(amr) ? fs.statSync(amr).size : 0) + ' 字节')

// ★ 安装包自包含校验：直接读 .amr（zip），逐项比对 manifest.cert 与包内条目，
// 并要求 app.js/index.js/每个注册页面/native libs 都在包里。缺一项就构建失败，
// 不等到设备端 install 完才发现少组件。
if (fs.existsSync(amr)) {
  execFileSync('python', [path.join(__dirname, 'check_amr.py'), amr], { stdio: 'inherit' })
  ok(true, '.amr 自包含校验通过（manifest 与文件一一对应、无缺失依赖）')
  // 上架净化复核：编译后的 .bin 里不能有 sk- 字样或测试端点（商店静态扫描会误报）
  const scanCode = [
    'import sys,zipfile,re',
    'z=zipfile.ZipFile(sys.argv[1])',
    'hits=[]',
    'for n in z.namelist():',
    ' d=z.read(n)',
    " m=re.findall(rb'sk-[A-Za-z0-9]{4,}|127\\.0\\.0\\.1:9', d)",
    ' if m: hits.append((n,m[:2]))',
    "print('   sk/测试端点扫描:', hits if hits else 'clean')",
    'sys.exit(1 if hits else 0)'
  ].join('\n')
  try {
    execFileSync('python', ['-c', scanCode, amr], { stdio: 'inherit' })
    ok(true, '.amr 编译产物无 sk- 假密钥/测试端点残留')
  } catch (e) {
    fail++
    console.log('FAIL  .amr 编译产物残留测试字面量')
  }
}
console.log(fail ? '有 FAIL 项' : '发行版构建完成')
process.exit(fail ? 1 : 0)
