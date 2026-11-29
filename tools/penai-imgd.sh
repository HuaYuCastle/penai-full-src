#!/bin/sh
# penai-imgd v4.2 — 相册桥接 + 扫题增强守护
#
# 设计前提（重要）：
#   本机（有道词典笔 X7 Pro / RK3562 Buildroot）的摄像头 sensor 由系统常驻服务
#   CaptureFrame 独占管理，miniapp 层没有任何相机 API。任何直接 v4l2 抓帧都会
#   破坏系统相机的 pipeline（已实证两次全屏花屏），因此本脚本永久不碰摄像头。
#
# 职责：
#   1) 把系统相册 /userdisk/Pictures 的图片转成 base64，供 miniapp 读取
#      （miniapp 的 fs.readFile 读二进制会静默损坏，必须由 shell 侧 base64）
#   2) 预先批量转换，用户点选时直接命中，无需等待
#   3) 生成列表缩略图
IMGDIR=/userdisk/PenAI_Images
ALBDIR=/userdisk/Pictures
THUMBDIR=/userdisk/PenAI_Images/.albthumbs
LOG=/userdata/penai-imgd.log
mkdir -p "$IMGDIR" "$THUMBDIR"
echo "$(date) imgd v4.2 start" >> "$LOG"

make_thumb() {
    f=$1
    tb="$f.thumb"
    [ -f "$tb.jpg.b64" ] && return
    ffmpeg -y -loglevel error -i "$f" -vf scale=240:180 -q:v 7 "$tb.jpg" >/dev/null 2>&1
    [ -s "$tb.jpg" ] && base64 -w 0 "$tb.jpg" > "$tb.jpg.b64" 2>/dev/null
}

# 把一张相册图转成 SYS_*.jpg + .b64（原子写入，避免读到半截文件）
# 用法: conv_album <相册图片绝对路径>
conv_album() {
    af=$1
    [ -f "$af" ] || return 1
    abn=$(basename "$af")
    abase=${abn%.*}
    tgt="$IMGDIR/SYS_${abase}.jpg"
    [ -s "$tgt.b64" ] && return 0
    if [ ! -s "$tgt" ]; then
        # 统一重编码到宽 1100，避免把大图原样塞进请求体
        ffmpeg -y -loglevel error -i "$af" -vf "scale=1100:-2" -q:v 6 "$tgt.tmp.jpg" >/dev/null 2>&1
        if [ -s "$tgt.tmp.jpg" ]; then
            mv -f "$tgt.tmp.jpg" "$tgt"
        else
            rm -f "$tgt.tmp.jpg"
            cp "$af" "$tgt" 2>/dev/null
        fi
    fi
    [ -s "$tgt" ] || return 1
    base64 -w 0 "$tgt" > "$tgt.b64.tmp" 2>/dev/null && mv -f "$tgt.b64.tmp" "$tgt.b64"
    make_thumb "$tgt"
    return 0
}

# ——— 扫题 ———
# miniapp 通过 .scan_request 传一个开始时间戳（秒）。这里在相册里找「比它新」
# 的最新一张（就是用户刚在系统「AI拍照」里拍下的），做扫描件增强后落到
# SCAN_cur.jpg，再用 .scan_result 回报成败：
#   OK <源文件>   成功，SCAN_cur.jpg.b64 可读
#   ERR no_new    相册里没有比请求时间更新的照片（用户中途退出/没拍）
#   ERR ffmpeg    解码或滤镜失败
# 增强只做三件事：放大到 1500 宽、拉平亮度（阴影、台灯光斑）、锐化笔画。
# 不转灰度——红笔批注、彩色示意图对解题有用，去掉反而丢信息。
SCAN="$IMGDIR/SCAN_cur.jpg"
do_scan() {
    TS=$(sed -n 1p "$IMGDIR/.scan_request" 2>/dev/null | tr -dc '0-9')
    rm -f "$IMGDIR/.scan_request" "$IMGDIR/.scan_result" "$SCAN" "$SCAN.b64"
    [ -z "$TS" ] && TS=0
    SRC=""
    BEST=0
    for af in "$ALBDIR"/*.JPG "$ALBDIR"/*.jpg; do
        [ -f "$af" ] || continue
        mt=$(stat -c %Y "$af" 2>/dev/null || echo 0)
        [ "$mt" -lt "$TS" ] && continue
        if [ "$mt" -ge "$BEST" ]; then BEST=$mt; SRC=$af; fi
    done
    if [ -z "$SRC" ]; then
        echo "ERR no_new" > "$IMGDIR/.scan_result"
        return
    fi
    VF="scale=1500:-2:flags=lanczos,normalize=blackpt=black:whitept=white:smoothing=40,unsharp=5:5:0.7"
    # 临时文件必须带 .jpg 后缀：ffmpeg 靠扩展名判断封装格式，.tmp 会直接报错
    #
    # 体积上限：试卷在 q3 下通常 100KB 左右，够清楚；但对着整页插图或
    # 杂乱背景拍会到 500KB+，笔上发请求会明显变慢，极端情况还会超时。
    # 所以先按 q3 编，超过 300KB 就逐级降质量重编——分辨率不变，
    # 只牺牲压缩质量，文字仍然可读。三分支都是确定性的，不靠估算。
    for q in 3 6 8; do
        ffmpeg -y -loglevel error -i "$SRC" -vf "$VF" -q:v "$q" "$IMGDIR/SCAN_tmp.jpg" >/dev/null 2>&1
        [ -s "$IMGDIR/SCAN_tmp.jpg" ] || break
        SZQ=$(stat -c %s "$IMGDIR/SCAN_tmp.jpg" 2>/dev/null || echo 0)
        [ "$SZQ" -le 307200 ] && break
    done
    if [ ! -s "$IMGDIR/SCAN_tmp.jpg" ]; then
        echo "ERR ffmpeg" > "$IMGDIR/.scan_result"
        return
    fi
    mv -f "$IMGDIR/SCAN_tmp.jpg" "$SCAN"
    base64 -w 0 "$SCAN" > "$SCAN.b64.tmp" 2>/dev/null && mv -f "$SCAN.b64.tmp" "$SCAN.b64"
    echo "OK $SRC" > "$IMGDIR/.scan_result"
}

# miniapp 点选相册图时投递 .import_request，这里立刻转（不走预转换队列）
do_import() {
    SRC=$(cat "$IMGDIR/.import_request" 2>/dev/null)
    rm -f "$IMGDIR/.import_request"
    [ -f "$SRC" ] || return
    conv_album "$SRC" && echo "$(date) imported: $SRC" >> "$LOG"
}

# 相册预转换：每轮只做一张，避免长时间占满 CPU 影响前台交互
preconvert_one() {
    now=$(date +%s)
    for af in "$ALBDIR"/*.JPG "$ALBDIR"/*.jpg; do
        [ -f "$af" ] || continue
        abn=$(basename "$af")
        abase=${abn%.*}
        tgt="$IMGDIR/SYS_${abase}.jpg"
        [ -s "$tgt.b64" ] && continue
        # 5 秒内刚被动过的目标文件可能正被 do_import 处理，下一轮再来
        mt=$(stat -c %Y "$tgt" 2>/dev/null || echo 0)
        if [ -s "$tgt" ] && [ $((now - mt)) -lt 5 ]; then
            continue
        fi
        conv_album "$af" && echo "$(date) preconvert: $abn" >> "$LOG"
        return
    done
}

# 相册缩略图：每轮最多补 2 张
make_album_thumbs() {
    ACNT=0
    for af in "$ALBDIR"/*.JPG "$ALBDIR"/*.jpg; do
        [ -f "$af" ] || continue
        abn=$(basename "$af")
        atb="$THUMBDIR/$abn.thumb.jpg.b64"
        [ -f "$atb" ] && continue
        ffmpeg -y -loglevel error -i "$af" -vf scale=240:135 -q:v 7 /tmp/at.jpg >/dev/null 2>&1
        [ -s /tmp/at.jpg ] && base64 -w 0 /tmp/at.jpg > "$atb.tmp" 2>/dev/null && mv -f "$atb.tmp" "$atb"
        rm -f /tmp/at.jpg
        ACNT=$((ACNT + 1))
        [ $ACNT -ge 2 ] && break
    done
}

IPWRITE=0
while true; do
    IPWRITE=$((IPWRITE + 1))
    # IP 仅用于诊断，不再对外提供上传服务（产品要求：全部功能在笔上独立完成）
    if [ $((IPWRITE % 30)) = 1 ]; then
        IP=$(ip route get 1 2>/dev/null | awk '{for(i=1;i<=NF;i++) if($i=="src") print $(i+1)}')
        [ -n "$IP" ] && echo "$IP" > /userdisk/penai_ip.txt
    fi

    [ -f "$IMGDIR/.import_request" ] && do_import
    [ -f "$IMGDIR/.scan_request" ] && do_scan

    make_album_thumbs
    preconvert_one

    sleep 1
done
