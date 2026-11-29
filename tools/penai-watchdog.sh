#!/bin/sh
# PenAI 看护进程：imgd（相册转换）与 streamd（流式持流）意外退出时自动拉起
LOG=/userdata/penai-imgd.log
echo "$(date) watchdog start" >> "$LOG"

while true; do
    # 每轮先补执行权限：adb push 覆盖脚本会丢 x 位（2026-11-20 事故：
    # streamd push 后 644，start-stop-daemon exec 静默失败 rc=0，
    # 看护以为拉起成功，实际服务消失一小时，所有 AI 请求 90 秒超时）。
    chmod +x /userdata/penai-imgd.sh /userdata/penai-streamd.sh 2>/dev/null

    if ! ps | grep -q '[/]userdata/penai-imgd.sh'; then
        /userdata/penai-imgd.sh >/dev/null 2>&1 &
        echo "$(date) watchdog: imgd restarted" >> "$LOG"
    fi
    # streamd 判活走 pidfile + cmdline 校验：ps|grep 会匹配到任何 cmdline
    # 含脚本路径的进程（调试命令、adb shell 残留都会误报"活着"）。
    # pidfile 为空/进程死/cmdline 不符 → 判死 → 拉起。
    if ! grep -q 'penai-streamd' "/proc/$(cat /var/run/penai-streamd.pid 2>/dev/null)/cmdline" 2>/dev/null; then
        /userdata/penai-streamd.sh >/dev/null 2>&1 &
        echo "$(date) watchdog: streamd restarted" >> "$LOG"
        # 拉起后 3 秒复查：还不在说明启动即死，打错误日志别再装没事
        sleep 3
        if ! grep -q 'penai-streamd' "/proc/$(cat /var/run/penai-streamd.pid 2>/dev/null)/cmdline" 2>/dev/null; then
            echo "$(date) watchdog: streamd FAILED to stay up" >> "$LOG"
        fi
    fi
    sleep 45
done
