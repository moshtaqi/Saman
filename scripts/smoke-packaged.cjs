/**
 * Smoke test for the PACKAGED app.
 *
 * `npm run smoke:win` after a `dir` or full build.
 *
 * This exists because a packaged Electron app can fail in a way that every
 * cheap check passes: the process starts, the window opens, the title and the
 * icon are correct, and the page is completely blank. That is what a bad fuse
 * or a missing renderer asset looks like. So this asserts the two things that
 * actually distinguish a working build:
 *
 *   1. the main process never reported a failed URL load, and
 *   2. the window is not a flat field of one colour.
 *
 * The pixel check is what catches a renderer that loaded but threw.
 */
const { spawn, execFileSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const EXE = process.argv[2] || path.join(__dirname, '..', 'release', 'win-unpacked', 'SamanPersianPlanner.exe')
const SHOT = path.join(os.tmpdir(), `saman-smoke-${process.pid}.png`)
const WAIT_MS = 15000

const CAPTURE_PS = `
Add-Type -AssemblyName System.Drawing
$src = @"
using System;using System.Runtime.InteropServices;
public class SmokeCap {
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr hdc, uint f);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out R r);
  public struct R { public int L,T,Rr,B; }
}
"@
if (-not ("SmokeCap" -as [type])) { Add-Type -TypeDefinition $src }
$p = Get-Process -Name ([System.IO.Path]::GetFileNameWithoutExtension($env:SMOKE_EXE)) -ErrorAction SilentlyContinue |
     Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1
if (-not $p) { Write-Output "NO_WINDOW"; exit 1 }
$h = $p.MainWindowHandle
$r = New-Object SmokeCap+R
[void][SmokeCap]::GetWindowRect($h, [ref]$r)
$w = $r.Rr - $r.L; $ht = $r.B - $r.T
$bmp = New-Object System.Drawing.Bitmap($w, $ht)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$hdc = $g.GetHdc(); [void][SmokeCap]::PrintWindow($h, $hdc, 2); $g.ReleaseHdc($hdc); $g.Dispose()
$bmp.Save($env:SMOKE_SHOT, [System.Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose()
Write-Output ("OK " + $w + "x" + $ht + " " + $p.MainWindowTitle)
`

function fail(message) {
  console.error('SMOKE FAILED: ' + message)
  process.exitCode = 1
}

async function main() {
  if (!fs.existsSync(EXE)) return fail('no packaged executable at ' + EXE)
  console.log('running ' + EXE)

  const child = spawn(EXE, [], { env: { ...process.env, ELECTRON_ENABLE_LOGGING: '1' } })
  let stderr = ''
  child.stderr.on('data', (d) => (stderr += d.toString()))
  await new Promise((r) => setTimeout(r, WAIT_MS))

  let capture = ''
  try {
    capture = execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', CAPTURE_PS], {
      env: { ...process.env, SMOKE_EXE: EXE, SMOKE_SHOT: SHOT },
      encoding: 'utf8',
    }).trim()
  } catch (e) {
    capture = 'CAPTURE_FAILED ' + (e.stdout || e.message)
  }
  try { child.kill() } catch { /* already gone */ }

  console.log('window: ' + capture)

  const loadFailure = stderr.split('\n').find((l) => l.includes('Failed to load URL') || l.includes('ERR_FILE_NOT_FOUND'))
  if (loadFailure) return fail('renderer never loaded -> ' + loadFailure.trim())
  const renderFailure = stderr.includes('[saman] render failed')
  if (renderFailure) return fail('the error boundary caught a render failure on startup')
  if (!capture.startsWith('OK')) return fail('no window appeared (' + capture + ')')

  // a blank window is a flat field; a rendered one has many distinct colours
  const sharp = require('sharp')
  const { data, info } = await sharp(SHOT).resize(240, null, { fit: 'inside' }).raw().toBuffer({ resolveWithObject: true })
  const seen = new Set()
  for (let i = 0; i < data.length; i += info.channels) {
    seen.add((data[i] >> 4) + ',' + (data[i + 1] >> 4) + ',' + (data[i + 2] >> 4))
  }
  fs.unlinkSync(SHOT)
  console.log('distinct colour buckets: ' + seen.size)
  if (seen.size < 6) return fail('window painted only ' + seen.size + ' colour(s) - the page is blank')

  console.log('SMOKE PASSED: packaged app launched and rendered')
}

main().catch((e) => fail(e.message))
