import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { writeIco } from './raster.mjs'
import './prepare-update-config.mjs'

const buildDirectory = fileURLToPath(new URL('../build/', import.meta.url))
const url = (p) => fileURLToPath(new URL(p, import.meta.url))

await mkdir(buildDirectory, { recursive: true })

// the installer / window icon: the full mark, plates and all
await sharp(url('../public/icon.svg')).resize(512, 512).png().toFile(url('../build/icon.png'))

// the tray runs at 20px, where the offset plates collapse into coloured fringe.
// Rasterising the simplified mark here means the tray never downsamples detail
// it cannot show.
await sharp(url('../public/tray.svg')).resize(64, 64).png().toFile(url('../build/tray.png'))

// Windows asks for the icon at eight sizes across the shell, the shortcut, the
// taskbar and the installer. Sizes at or below 24px come from the simplified
// mark for the same reason the tray does.
const sizes = await writeIco(url('../build/icon.ico'), {
  full: url('../public/icon.svg'),
  small: url('../public/tray.svg'),
})
console.log('build/icon.ico ->', sizes.join(', '))
