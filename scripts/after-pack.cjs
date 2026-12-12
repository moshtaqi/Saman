const path = require('node:path')

/**
 * Electron fuses: compile-time switches burned into the packaged binary.
 *
 * `GrantFileProtocolExtraPrivileges` is deliberately LEFT ON. Turning it off
 * looks like obvious hardening and silently bricks the app: among the
 * privileges it removes is the file:// protocol's ability to resolve paths
 * inside an asar archive, and the renderer is loaded as
 * `file://.../app.asar/dist/index.html`. With the fuse off every load fails
 * with ERR_FILE_NOT_FOUND and the window paints black — no crash, no dialog,
 * and the window title and icon still look correct, so it survives any check
 * that does not confirm the page actually rendered.
 *
 * The only way to safely disable it is to stop using file:// for the renderer
 * and register a custom protocol instead. Until then it stays on; the app is
 * already fenced by contextIsolation, sandbox, a strict CSP, and the
 * will-navigate / setWindowOpenHandler guards in main.cjs.
 */
module.exports = async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') return
  const { flipFuses, FuseVersion, FuseV1Options } = await import('@electron/fuses')
  const executable = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.exe`)
  await flipFuses(executable, {
    version: FuseVersion.V1,
    [FuseV1Options.RunAsNode]: false,
    [FuseV1Options.EnableCookieEncryption]: true,
    [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
    [FuseV1Options.EnableNodeCliInspectArguments]: false,
    [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
    [FuseV1Options.OnlyLoadAppFromAsar]: true,
    [FuseV1Options.LoadBrowserProcessSpecificV8Snapshot]: false,
    [FuseV1Options.GrantFileProtocolExtraPrivileges]: true,
    [FuseV1Options.WasmTrapHandlers]: true,
  })
}
