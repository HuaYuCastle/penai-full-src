// penai-raw2gray: RK CIF packed RAW10 -> 8bit grayscale (2x2 RGGB downsample)
// usage: penai-raw2gray <in.raw> <out.gray> <W> <H> [nframes]
// nframes > 1 时按连续多帧平均降噪（帧大小 = stride*H）
const std = @import("std");

fn unpack4(p: []const u8) [4]u16 {
    const b0: u16 = p[0];
    const b1: u16 = p[1];
    const b2: u16 = p[2];
    const b3: u16 = p[3];
    const b4: u16 = p[4];
    return .{
        (b0 << 2) | (b4 & 3),
        (b1 << 2) | ((b4 >> 2) & 3),
        (b2 << 2) | ((b4 >> 4) & 3),
        (b3 << 2) | ((b4 >> 6) & 3),
    };
}

pub fn main() !void {
    var it = try std.process.argsWithAllocator(std.heap.page_allocator);
    _ = it.next();
    const in_path = it.next() orelse return;
    const out_path = it.next() orelse return;
    const w_str = it.next() orelse return;
    const h_str = it.next() orelse return;
    const nf_str = it.next() orelse "1";
    const W = try std.fmt.parseInt(usize, w_str, 10);
    const H = try std.fmt.parseInt(usize, h_str, 10);
    const NF = try std.fmt.parseInt(usize, nf_str, 10);

    var inf = try std.fs.cwd().openFile(in_path, .{});
    defer inf.close();
    var outf = try std.fs.cwd().createFile(out_path, .{});
    defer outf.close();

    const stride: usize = 4096; // RK CIF bytes-per-line (incl. padding)
    const OW = W / 2;
    const OH = H / 2;

    // 累加器: 10bit 值 x NF(NF<=16 -> max 16320) 恰好 u16 安全
    const acc = try std.heap.page_allocator.alloc(u16, OW * OH);
    defer std.heap.page_allocator.free(acc);
    @memset(acc, 0);

    const out_row = try std.heap.page_allocator.alloc(u8, OW);
    defer std.heap.page_allocator.free(out_row);
    var row_a = try std.heap.page_allocator.alloc(u8, stride);
    defer std.heap.page_allocator.free(row_a);
    var row_b = try std.heap.page_allocator.alloc(u8, stride);
    defer std.heap.page_allocator.free(row_b);

    var used: usize = 0;
    var f: usize = 0;
    while (f < NF) : (f += 1) {
        // 流式读帧
        var ok = true;
        var y: usize = 0;
        while (y + 1 < H) : (y += 2) {
            const ga = inf.readAll(row_a) catch break;
            const gb = inf.readAll(row_b) catch break;
            if (ga < stride or gb < stride) {
                ok = false;
                break;
            }
            const ay = y / 2 * OW;
            var x4: usize = 0;
            while (x4 + 4 <= W) : (x4 += 4) {
                const base = x4 * 5 / 4;
                const pa = unpack4(row_a[base .. base + 5]);
                const pb = unpack4(row_b[base .. base + 5]);
                var i: usize = 0;
                while (i < 4) : (i += 2) {
                    const r = pa[i];
                    const g1 = pa[i + 1];
                    const g2 = pb[i];
                    const b = pb[i + 1];
                    const g = (g1 + g2) / 2;
                    const v10 = (r * 3 + g * 6 + b) / 10;
                    const idx = ay + (x4 / 2 + i / 2);
                    acc[idx] +|= v10;
                }
            }
        }
        if (!ok) break;
        used += 1;
    }
    if (used == 0) return;

    // 输出: 平均 -> 10bit -> 8bit
    var oy: usize = 0;
    while (oy < OH) : (oy += 1) {
        var ox: usize = 0;
        while (ox < OW) : (ox += 1) {
            const v10 = acc[oy * OW + ox] / @as(u16, @intCast(used));
            out_row[ox] = @intCast((v10 >> 2) & 0xFF);
        }
        outf.writeAll(out_row) catch break;
    }
}
