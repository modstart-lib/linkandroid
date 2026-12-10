/**
 * Put the bundled `linkandroid` CLI on the user's PATH.
 *
 * macOS / Linux: a symlink in ~/.local/bin pointing at the app's own binary, so
 * an app upgrade is picked up without reinstalling anything.
 * Windows: a launcher in %LOCALAPPDATA%\LinkAndroid\bin (symlink when the user
 * allows it, .cmd shim otherwise) plus a user PATH entry, because Windows has no
 * shell profile to append to.
 */
import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {ipcMain} from 'electron'
import {t} from '../../config/lang'
import {isPackaged, platformArch, platformName} from '../../lib/env'
import {AppEnv} from '../env'
import {Log} from '../log/main'

export type CliLinkStatus = {
    /** Bundled CLI binary the launcher points at. */
    binaryPath: string
    /** Launcher created inside the install directory. */
    linkPath: string
    /** Directory that must be on PATH. */
    dir: string
    binaryExists: boolean
    installed: boolean
    inPath: boolean
    /** Shell line to add when `inPath` is false (empty on Windows). */
    pathHint: string
}

export type CliLinkResult = {
    ok: boolean
    error?: string
    status: CliLinkStatus
}

const isWin = () => platformName() === 'win'

const platformArchName = () => {
    const arch = platformArch() || (process.arch === 'arm64' ? 'arm64' : 'x86')
    return arch === 'x86' ? 'x64' : arch
}

/** Where a dev build can leave the CLI: `make build-cli` output first, then the packaged layout. */
const devBinaryCandidates = () => {
    const root = AppEnv.appRoot || process.env.APP_ROOT || process.cwd()
    const osName = platformName() === 'osx' ? 'darwin' : platformName()
    const extraArch = platformArch() || (process.arch === 'arm64' ? 'arm64' : 'x86')
    const sfx = isWin() ? '.exe' : ''
    return [
        path.join(root, 'dist-cli', `linkandroid-${osName}-${platformArchName()}${sfx}`),
        path.join(root, 'electron', 'resources', 'extra', `${platformName()}-${extraArch}`, `linkandroid${sfx}`),
    ]
}

const binaryPath = () => {
    if (isPackaged) {
        return path.join(process.resourcesPath, 'cli', isWin() ? 'linkandroid.exe' : 'linkandroid')
    }
    const candidates = devBinaryCandidates()
    return candidates.find((item) => fs.existsSync(item)) || candidates[0]
}

/** Every path our launcher may point at; dev builds switch between two locations. */
const ownBinaryPaths = () => {
    const list = [binaryPath()]
    if (!isPackaged) list.push(...devBinaryCandidates())
    return list.map((item) => path.resolve(item))
}

const installDir = () =>
    isWin()
        ? path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'LinkAndroid', 'bin')
        : path.join(os.homedir(), '.local', 'bin')

const linkPath = () => path.join(installDir(), isWin() ? 'linkandroid.exe' : 'linkandroid')

const shimPath = () => path.join(installDir(), 'linkandroid.cmd')

/** What the user will actually run: the .cmd fallback when Windows refused a symlink. */
const launcherPath = () => {
    if (isWin() && !pathExists(linkPath()) && isOurShim()) return shimPath()
    return linkPath()
}

const pathExists = (file: string) => {
    try {
        fs.lstatSync(file)
        return true
    } catch {
        return false
    }
}

/** True when `link` is a symlink we created, i.e. it points at one of our binaries. */
const isOurLink = (link: string) => {
    try {
        if (!fs.lstatSync(link).isSymbolicLink()) return false
        const target = path.resolve(path.dirname(link), fs.readlinkSync(link))
        return ownBinaryPaths().includes(target)
    } catch {
        return false
    }
}

/** Windows fallback launcher; only ours when it forwards to one of our binaries. */
const isOurShim = () => {
    try {
        const content = fs.readFileSync(shimPath(), 'utf8')
        return ownBinaryPaths().some((item) => content.includes(item))
    } catch {
        return false
    }
}

const isInstalled = () => (isWin() ? isOurLink(linkPath()) || isOurShim() : isOurLink(linkPath()))

const normalizeDir = (dir: string) => {
    const normalized = path.resolve(dir)
    return isWin() ? normalized.toLowerCase() : normalized
}

/** User PATH from the Windows registry; the running process PATH stays stale. */
const readUserPath = (): string => {
    try {
        return execFileSync(
            'powershell.exe',
            ['-NoProfile', '-NonInteractive', '-Command', '[Environment]::GetEnvironmentVariable("Path","User")'],
            {encoding: 'utf8', timeout: 10000, stdio: ['ignore', 'pipe', 'ignore']},
        ).trim()
    } catch (e: any) {
        Log.error('Cli.ReadUserPathFailed', {message: String(e?.message || e)})
        return ''
    }
}

const writeUserPath = (value: string) => {
    execFileSync(
        'powershell.exe',
        [
            '-NoProfile',
            '-NonInteractive',
            '-Command',
            '[Environment]::SetEnvironmentVariable("Path",$env:LINKANDROID_USER_PATH,"User")',
        ],
        {env: {...process.env, LINKANDROID_USER_PATH: value} as NodeJS.ProcessEnv, timeout: 10000, stdio: 'ignore'},
    )
}

/** Directories a freshly opened terminal would see. */
const pathDirs = (): string[] => {
    const dirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean)
    if (isWin()) {
        dirs.push(...readUserPath().split(';').filter(Boolean))
    } else if (process.env.SHELL) {
        try {
            // The app is launched by the desktop, so its own PATH may lack the
            // login shell's entries (macOS especially).
            const out = execFileSync(process.env.SHELL, ['-lc', 'printf %s "$PATH"'], {
                encoding: 'utf8',
                timeout: 5000,
                stdio: ['ignore', 'pipe', 'ignore'],
            })
            dirs.push(...out.split(':').filter(Boolean))
        } catch {
            // a slow or missing shell profile must not break the status call
        }
    }
    return dirs.map(normalizeDir)
}

const inPath = () => pathDirs().includes(normalizeDir(installDir()))

const pathHint = (onPath: boolean) => {
    if (isWin() || onPath) return ''
    const dir = installDir()
    const home = os.homedir()
    const shown = dir.startsWith(home + path.sep) ? `$HOME${dir.slice(home.length)}` : dir
    return `export PATH="${shown}:$PATH"`
}

const status = (): CliLinkStatus => {
    const onPath = inPath()
    return {
        binaryPath: binaryPath(),
        linkPath: launcherPath(),
        dir: installDir(),
        binaryExists: fs.existsSync(binaryPath()),
        installed: isInstalled(),
        inPath: onPath,
        pathHint: pathHint(onPath),
    }
}

const ensureUserPath = () => {
    const current = readUserPath()
    const parts = current.split(';').filter(Boolean)
    const target = normalizeDir(installDir())
    if (parts.map(normalizeDir).includes(target)) return
    try {
        writeUserPath([...parts, installDir()].join(';'))
    } catch (e: any) {
        // the launcher still works when the user adds the directory by hand
        Log.error('Cli.EnsureUserPathFailed', {message: String(e?.message || e)})
    }
}

const removeUserPath = () => {
    const parts = readUserPath().split(';').filter(Boolean)
    const target = normalizeDir(installDir())
    const kept = parts.filter((item) => normalizeDir(item) !== target)
    if (kept.length === parts.length) return
    try {
        writeUserPath(kept.join(';'))
    } catch (e: any) {
        Log.error('Cli.RemoveUserPathFailed', {message: String(e?.message || e)})
    }
}

const install = (): CliLinkResult => {
    const binary = binaryPath()
    if (!fs.existsSync(binary)) {
        return {ok: false, error: t('cli.installBinaryMissing'), status: status()}
    }
    const link = linkPath()
    if (pathExists(link) && !isOurLink(link)) {
        return {ok: false, error: t('cli.installConflict', {path: link}), status: status()}
    }
    if (isWin() && pathExists(shimPath()) && !isOurShim()) {
        return {ok: false, error: t('cli.installConflict', {path: shimPath()}), status: status()}
    }
    try {
        fs.mkdirSync(installDir(), {recursive: true})
        if (isOurLink(link)) fs.rmSync(link, {force: true})
        if (isWin()) {
            if (isOurShim()) fs.rmSync(shimPath(), {force: true})
            try {
                fs.symlinkSync(binary, link)
            } catch {
                // Symlinks on Windows need admin rights or developer mode.
                fs.writeFileSync(shimPath(), `@echo off\r\n"${binary}" %*\r\n`, 'utf8')
            }
            ensureUserPath()
        } else {
            try {
                fs.chmodSync(binary, 0o755)
            } catch {
                // read-only volume (e.g. running the app straight from a DMG)
            }
            fs.symlinkSync(binary, link)
        }
    } catch (e: any) {
        const message = String(e?.message || e)
        Log.error('Cli.InstallFailed', {message})
        return {ok: false, error: message, status: status()}
    }
    Log.info('Cli.Installed', {link: launcherPath()})
    return {ok: true, status: status()}
}

const uninstall = (): CliLinkResult => {
    const link = linkPath()
    if (pathExists(link) && !isOurLink(link)) {
        return {ok: false, error: t('cli.uninstallConflict', {path: link}), status: status()}
    }
    if (isWin() && pathExists(shimPath()) && !isOurShim()) {
        return {ok: false, error: t('cli.uninstallConflict', {path: shimPath()}), status: status()}
    }
    try {
        if (pathExists(link)) fs.rmSync(link, {force: true})
        if (isWin()) {
            if (pathExists(shimPath())) fs.rmSync(shimPath(), {force: true})
            removeUserPath()
        }
    } catch (e: any) {
        const message = String(e?.message || e)
        Log.error('Cli.UninstallFailed', {message})
        return {ok: false, error: message, status: status()}
    }
    Log.info('Cli.Uninstalled')
    return {ok: true, status: status()}
}

ipcMain.handle('cli:status', () => status())
ipcMain.handle('cli:install', () => install())
ipcMain.handle('cli:uninstall', () => uninstall())

export const Cli = {
    binaryPath,
    status,
    install,
    uninstall,
}

export default Cli
