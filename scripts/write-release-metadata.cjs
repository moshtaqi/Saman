const fs = require('node:fs/promises')
const crypto = require('node:crypto')
const path = require('node:path')

module.exports = async function writeReleaseMetadata(context) {
  const file = context.file
  if (!file || !/\.(exe|blockmap|yml)$/i.test(file)) return
  const bytes = await fs.readFile(file)
  const entry = {
    file: path.basename(file),
    bytes: bytes.length,
    sha256: crypto.createHash('sha256').update(bytes).digest('hex'),
  }
  await fs.writeFile(`${file}.sha256.json`, `${JSON.stringify(entry, null, 2)}\n`, 'utf8')
}
