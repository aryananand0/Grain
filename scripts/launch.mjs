// Plain black launch pictures, so the installed app does not flash white while iOS opens it. Run: node scripts/launch.mjs
// iOS only uses one whose size matches the screen exactly. Prints the tags for index.html.
import { deflateSync, crc32 } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
const SCREENS = [[375, 667, 2], [375, 812, 3], [390, 844, 3], [393, 852, 3], [402, 874, 3], [414, 896, 2], [414, 896, 3], [420, 912, 3], [428, 926, 3], [430, 932, 3], [440, 956, 3]]
const chunk = (type, data) => { const b = Buffer.concat([Buffer.from(type), data]), o = Buffer.alloc(b.length + 8); o.writeUInt32BE(data.length); b.copy(o, 4); o.writeUInt32BE(crc32(b), b.length + 4); return o }
mkdirSync('public/launch', { recursive: true })
for (const [w, h, d] of SCREENS) {
  const head = Buffer.alloc(13); head.writeUInt32BE(w * d); head.writeUInt32BE(h * d, 4); head[8] = 1 // one bit per pixel, greyscale
  const rows = Buffer.alloc((Math.ceil((w * d) / 8) + 1) * h * d)
  writeFileSync(`public/launch/${w * d}x${h * d}.png`, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]))
  console.log(`    <link rel="apple-touch-startup-image" media="(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${d}) and (orientation: portrait)" href="/launch/${w * d}x${h * d}.png" />`)
}
