/**
 * Minimal QR code encoder: byte mode, error correction level M, versions 1–6
 * (up to 106 bytes — plenty for the site address). Follows ISO/IEC 18004;
 * structure after Project Nayuki's reference encoder.
 * Returns the module grid: true = dark, indexed [row][column].
 */

/* per version (index = version): raw codewords, EC codewords per block, number of blocks (level M) */
const RAW = [0, 26, 44, 70, 100, 134, 172]
const ECC_PER_BLOCK = [0, 10, 16, 26, 18, 24, 16]
const BLOCKS = [0, 1, 1, 1, 2, 2, 4]
const ALIGN = [[], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34]]

/* ---------------------------------------------------------------- Reed–Solomon over GF(256), poly 0x11D */
function mul(x: number, y: number) {
  let z = 0
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d)
    z ^= ((y >>> i) & 1) * x
  }
  return z & 0xff
}
function divisor(degree: number) {
  const r = new Array(degree).fill(0)
  r[degree - 1] = 1
  let root = 1
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < r.length; j++) {
      r[j] = mul(r[j], root)
      if (j + 1 < r.length) r[j] ^= r[j + 1]
    }
    root = mul(root, 0x02)
  }
  return r
}
function remainder(data: number[], div: number[]) {
  const r = new Array(div.length).fill(0)
  for (const b of data) {
    const f = b ^ (r.shift() as number)
    r.push(0)
    div.forEach((c, i) => (r[i] ^= mul(c, f)))
  }
  return r
}

export function qrMatrix(text: string): boolean[][] {
  const bytes = Array.from(new TextEncoder().encode(text))
  let ver = 1
  while (ver <= 6 && 4 + 8 + bytes.length * 8 > (RAW[ver] - ECC_PER_BLOCK[ver] * BLOCKS[ver]) * 8) ver++
  if (ver > 6) throw new Error("QR text too long")
  const dataLen = RAW[ver] - ECC_PER_BLOCK[ver] * BLOCKS[ver]

  /* ---- data codewords: mode 0100, 8-bit length, bytes, terminator, pad */
  const bits: number[] = []
  const put = (v: number, n: number) => {
    for (let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1)
  }
  put(0b0100, 4)
  put(bytes.length, 8)
  bytes.forEach((b) => put(b, 8))
  put(0, Math.min(4, dataLen * 8 - bits.length))
  put(0, (8 - (bits.length % 8)) % 8)
  for (let pad = 0xec; bits.length < dataLen * 8; pad ^= 0xec ^ 0x11) put(pad, 8)
  const data: number[] = []
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(""), 2))

  /* ---- error correction + interleaving */
  const nb = BLOCKS[ver]
  const ecLen = ECC_PER_BLOCK[ver]
  const raw = RAW[ver]
  const shortBlocks = nb - (raw % nb)
  const shortLen = Math.floor(raw / nb)
  const div = divisor(ecLen)
  const blocks: number[][] = []
  for (let i = 0, k = 0; i < nb; i++) {
    const dat = data.slice(k, k + shortLen - ecLen + (i < shortBlocks ? 0 : 1))
    k += dat.length
    const ecc = remainder(dat, div)
    if (i < shortBlocks) dat.push(0)
    blocks.push(dat.concat(ecc))
  }
  const words: number[] = []
  for (let i = 0; i < blocks[0].length; i++)
    blocks.forEach((b, j) => {
      if (i !== shortLen - ecLen || j >= shortBlocks) words.push(b[i])
    })

  /* ---- function patterns */
  const size = ver * 4 + 17
  const mod: boolean[][] = Array.from({ length: size }, () => new Array(size).fill(false))
  const fn: boolean[][] = Array.from({ length: size }, () => new Array(size).fill(false))
  const set = (x: number, y: number, dark: boolean) => {
    mod[y][x] = dark
    fn[y][x] = true
  }
  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0)
    set(i, 6, i % 2 === 0)
  }
  const finder = (cx: number, cy: number) => {
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) {
        const d = Math.max(Math.abs(dx), Math.abs(dy))
        const x = cx + dx
        const y = cy + dy
        if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, d !== 2 && d !== 4)
      }
  }
  finder(3, 3)
  finder(size - 4, 3)
  finder(3, size - 4)
  const al = ALIGN[ver]
  al.forEach((ay, i) =>
    al.forEach((ax, j) => {
      const last = al.length - 1
      if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1)
    }),
  )
  const format = (mask: number) => {
    const d = (0 << 3) | mask // level M = 00
    let rem = d
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537)
    const b = ((d << 10) | rem) ^ 0x5412
    const bit = (i: number) => ((b >>> i) & 1) === 1
    for (let i = 0; i <= 5; i++) set(8, i, bit(i))
    set(8, 7, bit(6))
    set(8, 8, bit(7))
    set(7, 8, bit(8))
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i))
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i))
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i))
    set(8, size - 8, true)
  }
  format(0) // reserve the format areas

  /* ---- codewords, zigzag from the bottom right */
  let i = 0
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    for (let v = 0; v < size; v++)
      for (let j = 0; j < 2; j++) {
        const x = right - j
        const up = ((right + 1) & 2) === 0
        const y = up ? size - 1 - v : v
        if (!fn[y][x] && i < words.length * 8) {
          mod[y][x] = ((words[i >>> 3] >>> (7 - (i & 7))) & 1) === 1
          i++
        }
      }
  }

  /* ---- masks: try all eight, keep the lowest penalty */
  const maskFn = [
    (x: number, y: number) => (x + y) % 2 === 0,
    (_x: number, y: number) => y % 2 === 0,
    (x: number) => x % 3 === 0,
    (x: number, y: number) => (x + y) % 3 === 0,
    (x: number, y: number) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
    (x: number, y: number) => ((x * y) % 2) + ((x * y) % 3) === 0,
    (x: number, y: number) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
    (x: number, y: number) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
  ]
  const apply = (m: number) => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fn[y][x] && maskFn[m](x, y)) mod[y][x] = !mod[y][x]
  }
  const penalty = () => {
    let p = 0
    const line = (get: (a: number, b: number) => boolean) => {
      for (let a = 0; a < size; a++) {
        let run = 1
        for (let b = 1; b <= size; b++) {
          if (b < size && get(a, b) === get(a, b - 1)) run++
          else {
            if (run >= 5) p += run - 2
            run = 1
          }
        }
      }
    }
    line((y, x) => mod[y][x])
    line((x, y) => mod[y][x])
    for (let y = 0; y + 1 < size; y++)
      for (let x = 0; x + 1 < size; x++) {
        const c = mod[y][x]
        if (c === mod[y][x + 1] && c === mod[y + 1][x] && c === mod[y + 1][x + 1]) p += 3
      }
    let dark = 0
    mod.forEach((r) => r.forEach((d) => d && dark++))
    p += Math.floor(Math.abs((dark * 20) / (size * size) - 10)) * 10
    return p
  }
  let best = 0
  let bestP = Infinity
  for (let m = 0; m < 8; m++) {
    apply(m)
    format(m)
    const p = penalty()
    if (p < bestP) {
      bestP = p
      best = m
    }
    apply(m) // undo
  }
  apply(best)
  format(best)
  return mod
}
