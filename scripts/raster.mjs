import sharp from 'sharp'

/**
 * Windows raster formats that sharp does not write.
 *
 * `.ico` and the NSIS wizard bitmaps are both required by the installer and
 * neither is in sharp's output list, so the two container formats are assembled
 * here from raw pixels. Both are small, fully specified formats; the fiddly
 * parts are that DIB rows run bottom-up and that every row is padded to a
 * four-byte boundary.
 */

/** Raw BGRA, bottom-up, as Windows DIBs expect. */
async function bgraBottomUp(svgPath, size) {
  const { data } = await sharp(svgPath)
    .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .raw()
    .ensureAlpha()
    .toBuffer({ resolveWithObject: true })

  const out = Buffer.alloc(size * size * 4)
  for (let y = 0; y < size; y++) {
    const src = (size - 1 - y) * size * 4
    for (let x = 0; x < size; x++) {
      const s = src + x * 4
      const d = (y * size + x) * 4
      out[d] = data[s + 2] // B
      out[d + 1] = data[s + 1] // G
      out[d + 2] = data[s] // R
      out[d + 3] = data[s + 3] // A
    }
  }
  return out
}

function dibEntry(bgra, size) {
  const header = Buffer.alloc(40)
  header.writeUInt32LE(40, 0) // biSize
  header.writeInt32LE(size, 4) // biWidth
  header.writeInt32LE(size * 2, 8) // biHeight: XOR image plus AND mask
  header.writeUInt16LE(1, 12) // biPlanes
  header.writeUInt16LE(32, 14) // biBitCount
  // The AND mask is unused at 32bpp but the structure still requires it.
  const maskRow = Math.ceil(size / 8 / 4) * 4
  const mask = Buffer.alloc(maskRow * size, 0)
  return Buffer.concat([header, bgra, mask])
}

/**
 * A multi-resolution icon whose small entries come from a different drawing.
 *
 * The full mark's three offset plates are about one pixel each at 16px and the
 * whole thing turns to mush, so anything at or below `smallCutoff` is rendered
 * from the simplified mark instead. Windows picks the entry that matches the
 * context, so the taskbar and Explorer's small view get the legible drawing
 * while the shortcut and the installer get the full one.
 */
export async function writeIco(outPath, { full, small, smallCutoff = 24, sizes = [16, 20, 24, 32, 48, 64, 128, 256] }) {
  const entries = []
  for (const size of sizes) {
    const source = size <= smallCutoff ? small : full
    // PNG entries are the modern encoding but small sizes are kept as DIBs,
    // which every shell and NSIS build reads without question.
    const payload =
      size >= 64
        ? await sharp(source).resize(size, size).png({ compressionLevel: 9 }).toBuffer()
        : dibEntry(await bgraBottomUp(source, size), size)
    entries.push({ size, payload })
  }

  const dir = Buffer.alloc(6)
  dir.writeUInt16LE(0, 0)
  dir.writeUInt16LE(1, 2) // 1 = icon
  dir.writeUInt16LE(entries.length, 4)

  let offset = 6 + entries.length * 16
  const table = []
  for (const { size, payload } of entries) {
    const e = Buffer.alloc(16)
    e.writeUInt8(size === 256 ? 0 : size, 0)
    e.writeUInt8(size === 256 ? 0 : size, 1)
    e.writeUInt8(0, 2) // palette count
    e.writeUInt8(0, 3)
    e.writeUInt16LE(1, 4) // planes
    e.writeUInt16LE(32, 6) // bit depth
    e.writeUInt32LE(payload.length, 8)
    e.writeUInt32LE(offset, 12)
    table.push(e)
    offset += payload.length
  }

  const { writeFile } = await import('node:fs/promises')
  await writeFile(outPath, Buffer.concat([dir, ...table, ...entries.map((e) => e.payload)]))
  return entries.map((e) => e.size)
}

/**
 * A 24-bit BMP, which is what the NSIS wizard wants for its header and sidebar.
 * The images are opaque, so alpha is composited onto the given ground rather
 * than carried — a BMP with an alpha channel renders as garbage in the wizard.
 */
export async function pngToBmp24(pngBuffer, outPath, background = '#090909') {
  const { data, info } = await sharp(pngBuffer)
    .flatten({ background })
    .raw()
    .toBuffer({ resolveWithObject: true })

  const { width, height, channels } = info
  const rowBytes = Math.ceil((width * 3) / 4) * 4
  const pixels = Buffer.alloc(rowBytes * height, 0)
  for (let y = 0; y < height; y++) {
    const dstRow = (height - 1 - y) * rowBytes
    for (let x = 0; x < width; x++) {
      const s = (y * width + x) * channels
      const d = dstRow + x * 3
      pixels[d] = data[s + 2]
      pixels[d + 1] = data[s + 1]
      pixels[d + 2] = data[s]
    }
  }

  const fileHeader = Buffer.alloc(14)
  const infoHeader = Buffer.alloc(40)
  fileHeader.write('BM', 0)
  fileHeader.writeUInt32LE(14 + 40 + pixels.length, 2)
  fileHeader.writeUInt32LE(14 + 40, 10)
  infoHeader.writeUInt32LE(40, 0)
  infoHeader.writeInt32LE(width, 4)
  infoHeader.writeInt32LE(height, 8)
  infoHeader.writeUInt16LE(1, 12)
  infoHeader.writeUInt16LE(24, 14)
  infoHeader.writeUInt32LE(pixels.length, 20)
  infoHeader.writeInt32LE(2835, 24) // 72 dpi
  infoHeader.writeInt32LE(2835, 28)

  const { writeFile } = await import('node:fs/promises')
  await writeFile(outPath, Buffer.concat([fileHeader, infoHeader, pixels]))
  return { width, height, bytes: 14 + 40 + pixels.length }
}
