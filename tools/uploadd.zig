// penai-uploadd: 极简 HTTP 上传服务（手机浏览器 → 笔）
// GET /          上传页（file input with capture，手机上点开即相机）
// POST /upload   multipart/form-data，保存图片到 /userdisk/PenAI_Images/UP_<ts>.jpg
const std = @import("std");

const SAVE_DIR = "/userdisk/PenAI_Images";
const PORT: u16 = 8080;

const HTML = 
    \\<!DOCTYPE html><html><head><meta charset="utf-8">
    \\<meta name="viewport" content="width=device-width,initial-scale=1">
    \\<title>传图给 PenAI</title><style>
    \\body{font-family:-apple-system,sans-serif;padding:24px;background:#111;color:#eee;margin:0}
    \\h2{margin:8px 0 4px}p{color:#889;font-size:14px;line-height:1.6}
    \\input[type=file]{display:none}
    \\.btn{display:block;width:100%;font-size:20px;padding:18px;border-radius:12px;
    \\border:none;background:#2a6df4;color:#fff;margin:16px 0;text-align:center}
    \\.pick{background:#222;border:1px dashed #444;color:#aaa;font-size:16px;padding:22px}
    \\.ok{background:#1a7f4b;padding:16px;border-radius:10px;margin:12px 0;display:none}
    \\img{max-width:100%;border-radius:10px;margin-top:12px}
    \\</style></head><body>
    \\<h2>传图给 PenAI</h2>
    \\<p>拍题目照片或从相册选图，上传后在词典笔上打开 PenAI →「图」即可使用。</p>
    \\<form method="post" action="/upload" enctype="multipart/form-data" id="f">
    \\<label class="btn pick" for="pic">点击选择 / 拍摄图片</label>
    \\<input type="file" id="pic" name="f" accept="image/*" onchange="show()">
    \\<img id="pv">
    \\<button class="btn" type="submit">上传</button>
    \\</form>
    \\<div class="ok" id="done">上传成功！回词典笔就能用了。</div>
    \\<script>
    \\function show(){var f=document.getElementById('pic').files[0];if(!f)return;
    \\document.getElementById('pv').src=URL.createObjectURL(f);}
    \\</script></body></html>
;

fn writeAll(stream: std.net.Stream, data: []const u8) !void {
    var off: usize = 0;
    while (off < data.len) {
        const w = try stream.write(data[off..]);
        off += w;
    }
}

fn sendHtml(stream: std.net.Stream, status: []const u8, body: []const u8) !void {
    var hdr: [256]u8 = undefined;
    const h = try std.fmt.bufPrint(&hdr, "HTTP/1.1 {s}\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {d}\r\nConnection: close\r\n\r\n", .{ status, body.len });
    try writeAll(stream, h);
    try writeAll(stream, body);
}

fn findSub(hay: []const u8, needle: []const u8, start: usize) ?usize {
    if (start >= hay.len) return null;
    const i = std.mem.indexOf(u8, hay[start..], needle) orelse return null;
    return start + i;
}

pub fn main() !void {
    const alloc = std.heap.page_allocator;
    const addr = try std.net.Address.parseIp("0.0.0.0", PORT);
    var server = try addr.listen(.{ .reuse_address = true });
    defer server.deinit();
    std.debug.print("penai-uploadd listening on :{d}\n", .{PORT});

    // 16MB 上限缓冲（手机照片足够）
    const cap: usize = 16 * 1024 * 1024;
    const buf = try alloc.alloc(u8, cap);
    defer alloc.free(buf);

    while (true) {
        const conn = server.accept() catch continue;
        defer conn.stream.close();
        handleConn(conn.stream, buf) catch {};
    }
}

fn handleConn(stream: std.net.Stream, buf: []u8) !void {
    var total: usize = 0;
    var header_end: ?usize = null;
    var content_len: usize = 0;
    var is_post = false;

    // 读 header
    while (total < 64 * 1024) {
        const n = try stream.read(buf[total..]);
        if (n == 0) break;
        total += n;
        if (std.mem.indexOf(u8, buf[0..total], "\r\n\r\n")) |he| {
            header_end = he;
            const head = buf[0..he];
            if (std.mem.startsWith(u8, head, "POST")) is_post = true;
            // Content-Length
            if (std.mem.indexOf(u8, head, "Content-Length:")) |cl| {
                const rest = head[cl + 15 ..];
                var s: usize = 0;
                while (s < rest.len and (rest[s] == ' ' or rest[s] == '\t')) s += 1;
                var e = s;
                while (e < rest.len and rest[e] >= '0' and rest[e] <= '9') e += 1;
                content_len = std.fmt.parseInt(usize, rest[s..e], 10) catch 0;
            }
            break;
        }
    }
    const he = header_end orelse return;
    const head = buf[0..he];

    if (!is_post) {
        try sendHtml(stream, "200 OK", HTML);
        return;
    }

    // 继续读 body 到 content_len
    const body_start = he + 4;
    const need = body_start + content_len;
    if (need > buf.len) {
        try sendHtml(stream, "413 Payload Too Large", "<h2>图片太大（上限16MB）</h2>");
        return;
    }
    while (total < need) {
        const n = stream.read(buf[total..need]) catch break;
        if (n == 0) break;
        total += n;
    }
    const body = buf[body_start..total];

    // 从 Content-Type 取 boundary
    const ct_idx = std.mem.indexOf(u8, head, "boundary=") orelse {
        try sendHtml(stream, "400 Bad Request", "<h3>缺少 boundary</h3>");
        return;
    };
    var b_end = ct_idx + 9;
    while (b_end < head.len and head[b_end] != '\r' and head[b_end] != ';') b_end += 1;
    const boundary = head[ct_idx + 9 .. b_end];

    // 找第一个 --boundary 之后 part header 的 \r\n\r\n，其后的数据直到 \r\n--boundary
    var marker: [128]u8 = undefined;
    const dash = std.fmt.bufPrint(&marker, "--{s}", .{boundary}) catch return;
    const p0 = findSub(body, dash, 0) orelse {
        try sendHtml(stream, "400 Bad Request", "<h3>解析失败</h3>");
        return;
    };
    const part_hdr_end = findSub(body, "\r\n\r\n", p0) orelse return;
    const data_start = part_hdr_end + 4;
    var ter: [160]u8 = undefined;
    const dash2 = std.fmt.bufPrint(&ter, "\r\n--{s}", .{boundary}) catch return;
    const data_end = findSub(body, dash2, data_start) orelse body.len;
    const data = body[data_start..data_end];
    if (data.len < 100) {
        try sendHtml(stream, "400 Bad Request", "<h3>没有收到图片数据</h3>");
        return;
    }

    // 判断格式并保存
    var ext: []const u8 = "jpg";
    const png_magic = [8]u8{ 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A };
    if (data.len > 8 and std.mem.eql(u8, data[0..8], &png_magic)) ext = "png";

    const ts = std.time.timestamp();
    var path_buf: [128]u8 = undefined;
    const path = try std.fmt.bufPrint(&path_buf, "{s}/UP_{d}.{s}", .{ SAVE_DIR, ts, ext });
    var f = try std.fs.cwd().createFile(path, .{});
    defer f.close();
    try f.writeAll(data);

    std.debug.print("saved {s} ({d} bytes)\n", .{ path, data.len });
    try sendHtml(stream, "200 OK", "<!DOCTYPE html><html><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><style>body{font-family:sans-serif;background:#111;color:#eee;padding:40px;text-align:center}h2{color:#4ade80}.b{display:inline-block;margin-top:20px;padding:14px 30px;background:#2a6df4;color:#fff;border-radius:12px;text-decoration:none;font-size:18px}</style></head><body><h2>上传成功</h2><p>回词典笔打开 PenAI →「图」即可看到这张照片。</p><a class=\"b\" href=\"/\">再传一张</a></body></html>");
}
