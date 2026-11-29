#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
OCR / 识图能力回归：用可控生成的图片测产品实际使用的视觉模型。

为什么需要它：
  产品没有独立 OCR 环节，图片直接进多模态模型（internvl3.5-latest）。
  所以"OCR 准不准"等于"模型读图准不准"，必须用固定样本定期复核，
  否则模型侧静默升级或降级时无从察觉。

用法：
  python tools/tests/ocr_test.py            # 全量跑
  python tools/tests/ocr_test.py --no-hard  # 只跑干净样本，省时间

依赖：requests 可不用（走 urllib）；Pillow 用于生成劣化样本。
"""
import base64
import json
import os
import re
import sys
import time
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
STORE = os.path.join(ROOT, 'src', 'utils', 'store.js')

API = 'https://chat.intern-ai.org.cn/api/v1/chat/completions'
MODEL = 'internvl3.5-latest'


def load_key():
    """从 store.js 读内置 intern key（与运行时同一份，避免测试与实现不一致）。
    兼容两种格式：旧 `intern: 'sk-…'` 与 1.19.x 起 `intern: RELEASE ? '' : 'sk-…'`。"""
    src = open(STORE, encoding='utf-8').read()
    m = re.search(r"intern:\s*(?:RELEASE\s*\?\s*''\s*:\s*)?'([^']+)'", src)
    if not m:
        sys.exit('未在 store.js 中找到 intern key')
    key = m.group(1)
    if not key:
        sys.exit('intern key 为空（RELEASE 分支被误匹配？）')
    return key


def load_system_prompt():
    """取生产默认提示词：识图表现和提示词强相关，不能另写一份。"""
    src = open(STORE, encoding='utf-8').read()
    m = re.search(r"systemPrompt:\s*'((?:[^'\\]|\\.)*)'", src)
    if not m:
        return '你是一个耐心的高中老师，用简体中文回答。'
    return m.group(1).encode().decode('unicode_escape')


def call(key, sysp, img_path, question, max_tokens=900, temperature=0.3):
    b64 = base64.b64encode(open(img_path, 'rb').read()).decode()
    payload = {
        'model': MODEL,
        'messages': [
            {'role': 'system', 'content': sysp},
            {'role': 'user', 'content': [
                {'type': 'text', 'text': question},
                {'type': 'image_url', 'image_url': {'url': 'data:image/jpeg;base64,' + b64}},
            ]},
        ],
        'stream': False,
        'temperature': temperature,
        'max_tokens': max_tokens,
    }
    req = urllib.request.Request(
        API,
        data=json.dumps(payload).encode(),
        headers={'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json'},
    )
    t0 = time.time()
    try:
        r = urllib.request.urlopen(req, timeout=140)
        d = json.loads(r.read().decode())
        return d['choices'][0]['message']['content'], time.time() - t0, d.get('usage')
    except Exception as e:
        return '__ERR__ ' + type(e).__name__ + ' ' + str(e)[:160], time.time() - t0, None


# ---------------- 样本生成 ----------------

PAPER_HTML = """<html><body style="margin:0;background:#fff;width:900px;font-family:'Microsoft YaHei',serif;color:#111;padding:30px;box-sizing:border-box">
<div style="font-size:16px;color:#666;border-bottom:2px solid #333;padding-bottom:6px;margin-bottom:14px">高二化学 期中测试卷（第 3 页）</div>
<div style="font-size:19px;line-height:34px">
<p>12．下列关于有机物的说法正确的是（　　）</p>
<p style="margin-left:34px">A．苯分子中含有碳碳双键，能使溴水褪色</p>
<p style="margin-left:34px">B．乙酸乙酯在碱性条件下水解生成乙醇和乙酸</p>
<p style="margin-left:34px">C．葡萄糖能与新制 Cu(OH)<sub>2</sub> 悬浊液反应生成砖红色沉淀</p>
<p style="margin-left:34px">D．淀粉和纤维素的分子式均为 (C<sub>6</sub>H<sub>10</sub>O<sub>5</sub>)<sub>n</sub>，互为同分异构体</p>
<p>13．一定温度下，在 2 L 密闭容器中发生反应 N<sub>2</sub>(g) + 3H<sub>2</sub>(g) ⇌ 2NH<sub>3</sub>(g)，起始 N<sub>2</sub> 为 2 mol、H<sub>2</sub> 为 6 mol，5 min 后平衡，NH<sub>3</sub> 为 2 mol。求 v(N<sub>2</sub>) 与 K。</p>
</div></body></html>"""

HAND_HTML = """<html><body style="margin:0;background:#fdfcf7;width:760px;font-family:'KaiTi','STKaiti',cursive;color:#1a1a3a;padding:26px;box-sizing:border-box">
<div style="font-size:26px;line-height:52px;transform:rotate(-0.6deg)">
<p>解方程: 2x² - 7x + 3 = 0</p>
<p>解: a=2, b=-7, c=3</p>
<p style="margin-left:40px">Δ = b²-4ac = 49-24 = 25 &gt; 0</p>
<p style="margin-left:40px">x = (7±5)/4</p>
<p style="margin-left:40px">x₁ = 3,  x₂ = 0.5</p>
</div></body></html>"""


def render(html_path, png_path, w, h):
    """用 Edge headless 把 HTML 渲染成 PNG。找不到浏览器则跳过该样本。"""
    import subprocess
    for exe in [r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
                r'C:\Program Files\Google\Chrome\Application\chrome.exe']:
        if os.path.exists(exe):
            subprocess.run([exe, '--headless=new', '--disable-gpu', '--hide-scrollbars',
                            '--window-size=%d,%d' % (w, h),
                            '--screenshot=' + png_path,
                            'file:///' + html_path.replace('\\', '/')],
                           capture_output=True, timeout=90)
            return os.path.exists(png_path)
    return False


def build_samples(workdir):
    """生成干净样本 + 三种劣化样本。返回 {名称: jpg路径}。"""
    from PIL import Image, ImageFilter, ImageEnhance
    os.makedirs(workdir, exist_ok=True)
    out = {}

    paper_html = os.path.join(workdir, 'paper.html')
    open(paper_html, 'w', encoding='utf-8').write(PAPER_HTML)
    paper_png = os.path.join(workdir, 'paper.png')
    if not render(paper_html, paper_png, 900, 560):
        return {}

    im = Image.open(paper_png).convert('RGB')
    clean = os.path.join(workdir, 'paper_clean.jpg')
    im.save(clean, 'JPEG', quality=85)
    out['干净卷面'] = clean

    hard = im.filter(ImageFilter.GaussianBlur(1.6))
    hard = ImageEnhance.Brightness(hard).enhance(0.72)
    hard = ImageEnhance.Contrast(hard).enhance(0.8)
    hard = hard.rotate(1.8, expand=True, fillcolor=(255, 255, 255))
    p = os.path.join(workdir, 'paper_hard.jpg')
    hard.save(p, 'JPEG', quality=62)
    out['模糊+弱光+倾斜'] = p

    small = im.resize((620, int(im.size[1] * 620 / im.size[0])), Image.LANCZOS)
    p = os.path.join(workdir, 'paper_small.jpg')
    small.save(p, 'JPEG', quality=70)
    out['小字(620宽)'] = p

    hand_html = os.path.join(workdir, 'hand.html')
    open(hand_html, 'w', encoding='utf-8').write(HAND_HTML)
    hand_png = os.path.join(workdir, 'hand.png')
    # 高度必须够：760×320 会把最后一行 "x₁=3, x₂=0.5" 裁掉，
    # 模型会忠实只抄可见部分，导致断言误报为"漏抄"。
    if render(hand_html, hand_png, 760, 400):
        p = os.path.join(workdir, 'hand.jpg')
        Image.open(hand_png).convert('RGB').save(p, 'JPEG', quality=85)
        out['手写体方程'] = p

    # 无文字噪点：验证不编造
    import random
    from PIL import ImageDraw
    noise = Image.new('RGB', (700, 400), (240, 240, 235))
    d = ImageDraw.Draw(noise)
    random.seed(7)
    for _ in range(900):
        x, y = random.randint(0, 699), random.randint(0, 399)
        d.line([(x, y), (x + random.randint(1, 12), y + random.randint(-2, 2))],
               fill=(random.randint(60, 140),) * 3, width=1)
    p = os.path.join(workdir, 'noise.jpg')
    noise.save(p, 'JPEG', quality=80)
    out['无文字噪点'] = p

    return out


# ---------------- 断言 ----------------

# 每个样本：必须出现的关键词 + 绝不该出现的（防串题/防幻觉）
CHECKS = {
    '干净卷面': {
        'must': ['苯', '乙酸乙酯', '葡萄糖', '淀粉', '纤维', 'NH', '92.4' if False else 'mol'],
        'must_not': [],
    },
    '模糊+弱光+倾斜': {
        'must': ['苯', '乙酸乙酯', '葡萄糖'],
        'must_not': [],
    },
    '小字(620宽)': {
        'must': ['苯', '乙酸乙酯', '葡萄糖'],
        'must_not': [],
    },
    '手写体方程': {
        'must': ['2x', '7x', '25', '3', '0.5'],
        'must_not': [],
    },
    '无文字噪点': {
        'must': [],
        # 模型若在噪点图上"读出"这些，说明在编题
        'must_not': ['苯', '乙酸乙酯', '葡萄糖', 'Cu(OH)', '选项 A', '正确答案'],
    },
}

QUESTIONS = {
    '干净卷面': '把这张卷子上的题目完整抄录下来，包括选项、化学式和数值。',
    '模糊+弱光+倾斜': '只抄录第12题的题干和四个选项，不要解释。',
    '小字(620宽)': '只抄录第12题的题干和四个选项，不要解释。',
    '手写体方程': '图片里的手写解题过程，请原样抄录公式和每一步结论，不要解释。',
    '无文字噪点': '这道题怎么做？',
}


def main():
    skip_hard = '--no-hard' in sys.argv
    key = load_key()
    sysp = load_system_prompt()
    workdir = os.path.join(HERE, '_ocr_samples')

    print('生成样本…')
    samples = build_samples(workdir)
    if not samples:
        sys.exit('样本生成失败（未找到 Edge/Chrome）')

    fail = 0
    tested = 0
    for name, path in samples.items():
        if skip_hard and name in ('模糊+弱光+倾斜', '小字(620宽)', '无文字噪点'):
            continue
        tested += 1
        text, cost, usage = call(key, sysp, path, QUESTIONS.get(name, '这道题怎么做？'))
        chk = CHECKS.get(name, {'must': [], 'must_not': []})
        miss = [w for w in chk['must'] if w not in text]
        bad = [w for w in chk['must_not'] if w in text]
        ok = text.startswith('__ERR__') is False and not miss and not bad
        print('\n%s %-14s %5.1fs  %s' % ('OK  ' if ok else 'FAIL', name, cost,
                                         str(usage) if usage else ''))
        if miss:
            print('     缺少关键词: %s' % '、'.join(miss))
        if bad:
            print('     !!! 出现不该有的内容（疑似编造/串题）: %s' % '、'.join(bad))
        if text.startswith('__ERR__'):
            print('     %s' % text[:160])
        if not ok:
            fail += 1
            print('     实际输出：%s' % text[:400].replace('\n', ' '))

    print('\n%s  %d/%d 通过' % ('OK  ' if fail == 0 else 'FAIL',
                                tested - fail, tested))
    return 0 if fail == 0 else 1


if __name__ == '__main__':
    sys.exit(main())
