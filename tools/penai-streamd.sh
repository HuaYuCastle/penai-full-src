#!/bin/sh
# penai-streamd.sh — 为小笔 AI 提供 SSE 持流能力
#
# 背景：miniapp 的 jsapi 只有 http.request（整包返回），拿不到分块数据。
# 本脚本在笔上常驻，监听 /tmp/penai_stream 下的 *.req 请求文件，
# 用系统自带 curl 发流式请求，把响应逐块写入 *.out，JS 侧轮询读取增量。
#
# 请求文件格式（UTF-8，三部分）：
#   第 1 行：完整 URL
#   第 2 行：API Key（不含 "Bearer " 前缀）
#   第 3 行起：JSON 请求体
#
# 产物：
#   <id>.out   响应原文（SSE 文本，追加写入）
#   <id>.err   curl 的 stderr
#   <id>.done  完成标记（空文件）
#
# 生命周期：JS 读完负责删除产物；本脚本兜底清理 10 分钟前的残留。

DIR=/tmp/penai_stream
PIDFILE=/var/run/penai-streamd.pid
mkdir -p "$DIR" 2>/dev/null

# 单实例保护：重复拉起会让多个进程抢同一个请求目录。
# 必须 cmdline 校验（/proc/PID/cmdline 含本脚本名）：仅 kill -0 判活会被
# PID 复用误判——旧 PID 被无关进程占住时新实例永远起不来（syssetd 踩过同款坑）。
if [ -f "$PIDFILE" ]; then
  OLD=$(cat "$PIDFILE" 2>/dev/null)
  if [ -n "$OLD" ] && [ -r "/proc/$OLD/cmdline" ] && grep -q 'penai-streamd' "/proc/$OLD/cmdline" 2>/dev/null; then
    exit 0
  fi
fi
echo $$ > "$PIDFILE"
# INT/TERM 必须显式退出：busybox ash 的 trap 执行完会继续主循环，不写 exit 就杀不掉
trap 'rm -f "$PIDFILE"; exit 0' INT TERM
trap 'rm -f "$PIDFILE"' EXIT
CLEAN_N=0

while true; do
  for req in "$DIR"/*.req; do
    [ -e "$req" ] || continue
    base=${req%.req}
    mv "$req" "$base.run" 2>/dev/null || continue
    (
      url=$(sed -n '1p' "$base.run")
      key=$(sed -n '2p' "$base.run")
      sed -n '3,$p' "$base.run" > "$base.body"

      # 凭据走 --config 文件，不进命令行：ps 里只看到 -K，看不到 Key
      {
        printf 'url = "%s"\n' "$url"
        printf 'header = "Authorization: Bearer %s"\n' "$key"
        printf 'header = "Content-Type: application/json"\n'
        printf 'header = "Accept: text/event-stream"\n'
      } > "$base.cfg"

      # -N 关闭 stdout 缓冲：实测写文件逐块落盘；
      # 超时策略：总时长 10 分钟封顶，但真正生效的是"90 秒没有新字节"才算断流，
      # 这样深度思考+长回答不会因为总时长被误杀。
      # 停止生成：JS 侧写 <id>.stop → 守护循环杀掉 curl → 立即落 done。
      curl -sS -N --max-time 600 --speed-time 90 --speed-limit 1 --keepalive-time 20 \
        -K "$base.cfg" \
        -X POST \
        --data-binary "@$base.body" \
        > "$base.out" 2> "$base.err" &
      CPID=$!
      while kill -0 "$CPID" 2>/dev/null; do
        if [ -f "$base.stop" ]; then
          kill "$CPID" 2>/dev/null
          break
        fi
        sleep 0.15
      done
      wait "$CPID" 2>/dev/null

      : > "$base.done"
      rm -f "$base.body" "$base.run" "$base.cfg" "$base.stop"
    ) &
  done

  # 兜底清理 10 分钟前的残留。别每轮都跑：主循环 0.1s 一圈，6 个 find
  # 连轴转会吃 CPU（实测几分钟烧 4 秒），降到约 30 秒清一次。
  CLEAN_N=$((CLEAN_N + 1))
  if [ $((CLEAN_N % 300)) -eq 0 ]; then
    find "$DIR" -name "*.out" -mmin +10 -delete 2>/dev/null
    find "$DIR" -name "*.err" -mmin +10 -delete 2>/dev/null
    find "$DIR" -name "*.done" -mmin +10 -delete 2>/dev/null
    find "$DIR" -name "*.run" -mmin +10 -delete 2>/dev/null
    find "$DIR" -name "*.body" -mmin +10 -delete 2>/dev/null
    find "$DIR" -name "*.cfg" -mmin +10 -delete 2>/dev/null
  fi

  sleep 0.1
done
