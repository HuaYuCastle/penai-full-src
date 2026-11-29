# -*- coding: utf-8 -*-
"""检查生成字典的键与联想链（诊断用）"""
import io

def load(path):
    s = io.open(path, encoding='utf-8').read()
    # JS 字符串里的换行/制表是转义的 \n \t 两个字符
    s = s.replace('\\n', '\n').replace('\\t', '\t')
    # 去掉 export default " 和结尾 "
    s = s[s.index('"') + 1:s.rindex('"')]
    return s

d = load('src/data/pinyin-data.js')
lines = {}
for ln in d.split('\n'):
    if '\t' in ln:
        k, v = ln.split('\t', 1)
        lines[k] = v.split(',')

print('总键数:', len(lines))
for pat in ['年间', '年末', '年轻', '拟定', '尼姑', '你的', '你好', '这道题', '爱国', '失败']:
    hit = None
    for k, v in lines.items():
        if pat in v:
            hit = (k, v.index(pat))
            break
    print(pat, '->', ('key=' + hit[0] + ' 位置' + str(hit[1])) if hit else '不在表内')

a = load('src/data/pinyin-assoc.js')
alines = {}
for ln in a.split('\n'):
    if '\t' in ln:
        k, v = ln.split('\t', 1)
        alines[k] = v.split(',')
print('assoc 键数:', len(alines))
for k in ['这', '那', '这道']:
    print('assoc', k, '->', alines.get(k, 'MISSING'))
