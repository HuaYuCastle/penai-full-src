# 生成发行版应用图标（960x960 PNG）：青绿渐变底 + 白色对话气泡 + 笔尖，
# 与调试版图标（蓝紫系）形成区分。
from PIL import Image, ImageDraw
import math

W = H = 960
img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
d = ImageDraw.Draw(img)

# 圆角方形底：青绿渐变（垂直插值 #0f766e -> #14b8a6）
radius = 180
def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))
c_top = (15, 118, 110)
c_bot = (20, 184, 166)
grad = Image.new('RGBA', (W, H), (0, 0, 0, 0))
gd = ImageDraw.Draw(grad)
for y in range(H):
    t = y / (H - 1)
    gd.rectangle([0, y, W, y], fill=lerp(c_top, c_bot, t) + (255,))
mask = Image.new('L', (W, H), 0)
md = ImageDraw.Draw(mask)
md.rounded_rectangle([0, 0, W - 1, H - 1], radius=radius, fill=255)
img.paste(grad, (0, 0), mask)

# 对话气泡（白色圆角矩形 + 左下尾巴）
bx0, by0, bx1, by1 = 150, 210, 810, 620
d.rounded_rectangle([bx0, by0, bx1, by1], radius=90, fill=(255, 255, 255, 235))
d.polygon([(300, 600), (300, 740), (440, 600)], fill=(255, 255, 255, 235))

# 气泡内三行"文本"：青绿短横线
line_y = [310, 400, 490]
line_w = [480, 420, 330]
for y, w in zip(line_y, line_w):
    d.rounded_rectangle([240, y, 240 + w, y + 46], radius=23, fill=(20, 184, 166, 255))

# 右下笔尖（斜 45° 铅笔造型）：笔杆 + 笔芯 + 笔尖三角
pen = Image.new('RGBA', (420, 420), (0, 0, 0, 0))
pd = ImageDraw.Draw(pen)
# 笔杆（白底金边）
pd.polygon([(90, 330), (280, 140), (350, 210), (160, 400)], fill=(255, 255, 255, 255), outline=(180, 130, 60, 255), width=6)
# 笔尖（三角）
pd.polygon([(90, 330), (160, 400), (50, 440)], fill=(250, 220, 150, 255), outline=(180, 130, 60, 255), width=4)
# 笔芯尖
pd.polygon([(50, 440), (78, 412), (95, 430)], fill=(40, 40, 40, 255))
# 笔杆高光线
pd.line([(120, 300), (280, 140)], fill=(230, 240, 250, 255), width=10)
img.alpha_composite(pen, (480, 400))

# 高光：左上弧形半透明
hl = Image.new('RGBA', (W, H), (0, 0, 0, 0))
hd = ImageDraw.Draw(hl)
hd.arc([60, 60, W - 60, H - 60], 200, 300, fill=(255, 255, 255, 90), width=26)
img = Image.alpha_composite(img, hl)

img.convert('RGB').save('F:/HugoMoveData/User/14414/Desktop/新闻解决方案/adb/penai/release_icon.png', 'PNG')
print('saved release_icon.png')
