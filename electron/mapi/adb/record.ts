import fs from 'node:fs'
import path from 'node:path'
import {resolveAdbBin} from '../../lib/env'
import {TimeUtil} from '../../lib/util'
import {Apps} from '../app'
import {FileIndex} from '../file'
import {Log} from '../log'
import {spawnShell as spawnScrcpy} from '../scrcpy/spawn'

// Android screenrecord stops a single clip at 180 seconds by default; pin the
// value so the UI can tell the user the real limit instead of ending silently
export const SCREENRECORD_TIME_LIMIT = 180

export type RecordMode = 'screenrecord' | 'scrcpy'

export type RecordController = {
    mode: RecordMode
    stop: () => void
    devicePath: string | null
    localPath: string | null
    timeLimit: number
    errorMessage: string | null
    stopRequested: boolean
    limitReached: boolean
}

export type RecordOption = {
    // Directory used by the scrcpy recorder for its local file
    localDir?: string | null
    progress?: (type: 'error' | 'success' | 'restart', data: any) => void
}

// Some ROMs (HarmonyOS among them) ship without the AOSP screenrecord binary,
// so the result is cached per device to avoid probing again on every recording
const screenrecordSupport = new Map<string, boolean>()

const adbShell = async (args: string[]): Promise<string> => {
    const adbPath = resolveAdbBin()
    const controller = await Apps.spawnShell([adbPath, ...args], {
        shell: false,
    })
    return await controller.result()
}

const hasScreenrecord = async (deviceId: string): Promise<boolean> => {
    const cached = screenrecordSupport.get(deviceId)
    if (undefined !== cached) {
        return cached
    }
    let supported = true
    try {
        const output = await adbShell(['-s', deviceId, 'shell', 'ls', '/system/bin/screenrecord'])
        supported = !/No such file|not found|inaccessible/i.test(output)
    } catch (error: any) {
        const message = String(error?.message || error)
        // "No such file / not found" means the binary is gone: use the fallback
        supported = !/No such file|not found|inaccessible/i.test(message)
        if (!supported) {
            Log.info('Record.screenrecordUnsupported', {deviceId})
        }
    }
    screenrecordSupport.set(deviceId, supported)
    return supported
}

const getDisplaySize = async (deviceId: string): Promise<{width: number; height: number} | null> => {
    try {
        const stdout = await adbShell(['-s', deviceId, 'shell', 'wm', 'size'])
        const match = stdout.toString().match(/Physical size:\s*(\d+)x(\d+)/)
        if (match) {
            return {width: parseInt(match[1]), height: parseInt(match[2])}
        }
    } catch (error: any) {
        console.warn('screenrecord.getDisplaySize.error', error.message)
    }
    return null
}

const createController = (): RecordController => ({
    mode: 'screenrecord',
    stop: () => {},
    devicePath: null,
    localPath: null,
    timeLimit: SCREENRECORD_TIME_LIMIT,
    errorMessage: null,
    stopRequested: false,
    limitReached: false,
})

const deleteDeviceFile = async (deviceId: string, devicePath: string | null) => {
    if (!devicePath) return
    try {
        await adbShell(['-s', deviceId, 'shell', 'rm', '-f', devicePath])
    } catch (error: any) {
        // Best effort only: a leftover clip on the phone must not break recording
        Log.info('Record.cleanup.error', {devicePath, error: String(error?.message || error)})
    }
}

const recordWithScrcpy = async (
    deviceId: string,
    controller: RecordController,
    option: RecordOption,
): Promise<RecordController> => {
    const dir = option.localDir || (await FileIndex.tempDir('record'))
    // MKV is streamable, so a forced kill still leaves a readable file that ffmpeg can convert
    const localPath = path.join(dir, 'record.mkv')
    try {
        if (fs.existsSync(localPath)) {
            fs.unlinkSync(localPath)
        }
    } catch (error: any) {
        Log.info('Record.cleanup.error', {localPath, error: String(error?.message || error)})
    }
    controller.mode = 'scrcpy'
    controller.devicePath = null
    controller.localPath = localPath
    controller.errorMessage = null
    controller.limitReached = false
    const startTimeInMs = Date.now()
    let limitTimer: ReturnType<typeof setTimeout> | null = null
    let finished = false
    const finish = (type: 'success' | 'error', message?: string) => {
        if (finished) return
        finished = true
        if (limitTimer) {
            clearTimeout(limitTimer)
            limitTimer = null
        }
        if (type === 'error') {
            option.progress?.('error', {message: controller.errorMessage || message})
            return
        }
        if (!controller.stopRequested) {
            const elapsedSeconds = Math.round((Date.now() - startTimeInMs) / 1000)
            controller.limitReached = elapsedSeconds >= SCREENRECORD_TIME_LIMIT - 2
        }
        option.progress?.('success', {limitReached: controller.limitReached})
    }
    const processControl = await spawnScrcpy(
        [
            '--serial',
            deviceId,
            // No window/audio: this process only records (a window would otherwise
            // pop up because playback is not the only reason scrcpy opens one)
            '--no-window',
            '--no-audio',
            '--video-bit-rate',
            '4M',
            '--record-format',
            'mkv',
            `--record=${localPath}`,
        ],
        {
            stderr: (data: string) => {
                if (data.includes('Encoder failed') || data.includes('err=-38')) {
                    controller.errorMessage = data.trim()
                }
            },
            success: () => finish('success'),
            error: (msg: string) => {
                // A stop that fell through to a forced kill still produced a usable file
                if (controller.stopRequested) {
                    finish('success')
                    return
                }
                finish('error', msg)
            },
        },
    )
    controller.stop = () => {
        controller.stopRequested = true
        if (limitTimer) {
            clearTimeout(limitTimer)
            limitTimer = null
        }
        processControl.stop()
    }
    // scrcpy records without any device side limit, so the clip length is enforced here
    limitTimer = setTimeout(() => {
        controller.limitReached = true
        controller.stop()
    }, SCREENRECORD_TIME_LIMIT * 1000)
    return controller
}

const recordWithScreenrecord = async (
    deviceId: string,
    controller: RecordController,
    option: RecordOption,
    onUnavailable: (message: string) => void,
): Promise<RecordController> => {
    const startTimeInMs = Date.now()
    controller.mode = 'screenrecord'
    controller.devicePath = '/sdcard/LinkAndroid_screenshot_' + TimeUtil.timestampInMs() + '.mp4'
    controller.localPath = null

    const screenrecordArgs = ['-s', deviceId, 'shell', 'screenrecord']

    // Query device display size and pass explicit --size for encoder compatibility
    const displaySize = await getDisplaySize(deviceId)
    if (displaySize) {
        // Ensure even dimensions (required by most encoders)
        const w = displaySize.width % 2 === 0 ? displaySize.width : displaySize.width - 1
        const h = displaySize.height % 2 === 0 ? displaySize.height : displaySize.height - 1
        screenrecordArgs.push('--size', `${w}x${h}`)
    }

    // Explicit bit-rate for better encoder compatibility (4Mbps default)
    screenrecordArgs.push('--bit-rate', '4000000')

    // Explicit time limit so the recording length is known and can be reported
    screenrecordArgs.push('--time-limit', String(SCREENRECORD_TIME_LIMIT))

    screenrecordArgs.push(controller.devicePath)

    const adbPath = resolveAdbBin()
    const shellControl = await Apps.spawnShell([adbPath, ...screenrecordArgs], {
        shell: false,
        stderr: (data: string) => {
            if (data.includes('Encoder failed') || data.includes('err=-38')) {
                controller.errorMessage = data.trim()
            }
        },
        success: () => {
            // Stopped by the device itself (time limit hit) instead of the user
            if (!controller.stopRequested) {
                const elapsedSeconds = Math.round((Date.now() - startTimeInMs) / 1000)
                controller.limitReached = elapsedSeconds >= SCREENRECORD_TIME_LIMIT - 2
            }
            option.progress?.('success', {limitReached: controller.limitReached})
        },
        error: (err) => {
            // The device accepted the command but could not record: fall back to
            // scrcpy instead of failing outright (e.g. a ROM hiding screenrecord)
            if (!controller.stopRequested) {
                const message = controller.errorMessage || err
                Log.info('Record.screenrecordFailed', {deviceId, message})
                onUnavailable(message)
                return
            }
            option.progress?.('error', {message: controller.errorMessage || err})
        },
    })
    controller.stop = () => {
        controller.stopRequested = true
        shellControl.stop()
    }
    return controller
}

const screenrecord = async (deviceId: string, option: RecordOption = {}): Promise<RecordController> => {
    const controller = createController()
    // Recording restarts in scrcpy mode must not inherit an earlier user stop
    controller.stopRequested = false

    const fallback = async (message: string) => {
        if ('scrcpy' === controller.mode) {
            option.progress?.('error', {message})
            return
        }
        await deleteDeviceFile(deviceId, controller.devicePath)
        controller.stopRequested = false
        try {
            await recordWithScrcpy(deviceId, controller, option)
            option.progress?.('restart', {mode: 'scrcpy', localPath: controller.localPath, message})
        } catch (error: any) {
            option.progress?.('error', {message: String(error?.message || error)})
        }
    }

    if (await hasScreenrecord(deviceId)) {
        await recordWithScreenrecord(deviceId, controller, option, (message) => {
            fallback(message).then()
        })
        return controller
    }

    await recordWithScrcpy(deviceId, controller, option)
    return controller
}

export default {
    SCREENRECORD_TIME_LIMIT,
    screenrecord,
}
