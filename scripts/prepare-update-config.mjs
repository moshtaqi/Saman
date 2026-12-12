import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const output = fileURLToPath(new URL('../build/update-config.json', import.meta.url))
await mkdir(fileURLToPath(new URL('../build/', import.meta.url)), { recursive: true })
await writeFile(output, `${JSON.stringify({ url: process.env.SAMAN_UPDATE_URL?.trim() || null }, null, 2)}\n`, 'utf8')
