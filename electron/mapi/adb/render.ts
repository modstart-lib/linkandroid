import {Adb} from '@devicefarmer/adbkit'
import Client from '@devicefarmer/adbkit/dist/src/adb/client'
import dayjs from 'dayjs'
import {ipcRenderer} from 'electron'
import fs from 'node:fs'
import {resolveAdbBin} from '../../lib/env'
import {FileUtil, TimeUtil} from '../../lib/util'
import {Apps} from '../app'

let client = null
let activeScannerCallbackId: string | null = null
window.addEventListener('beforeunload', () => {
    // destroy()
})

const destroy = () => {
    if (client) {
        client.kill()
        client = null
    }
}

export const getBinPath = async (): Promise<string> => {
    return resolveAdbBin()
}

const getClient = async (): Promise<Client> => {
    if (!client) {
        client = Adb.createClient({
            bin: await getBinPath(),
        })
    }
    return client
}

const adbShell = async (args: string[], deviceId?: string) => {
    const controller = await spawnShell(args, {}, deviceId)
    return await controller.result()
}

const spawnShell = async (
    args: string[],
    option?: {
        stdout?: (data: string, process: any) => void
        stderr?: (data: string, process: any) => void
        success?: (process: any) => void
        error?: (msg: string, exitCode: number, process: any) => void
    } | null,
    deviceId?: string,
) => {
    const adbPath = await getBinPath()
    if (deviceId) {
        args = ['-s', deviceId, ...args]
    }
    return await Apps.spawnShell([adbPath, ...args], {
        ...option,
        shell: false,
    })
}

const devices = async () => {
    return (await getClient()).listDevicesWithPaths()
}

const shell = async (id: string, command: string) => {
    const client = await getClient()
    const res = await client.getDevice(id).shell(command).then(Adb.util.readAll)
    return res.toString()
}

const connect = async (host: string, port?: number) => {
    await (await getClient()).connect(host, port)
}

const disconnect = async (host: string, port?: number) => {
    await (await getClient()).disconnect(host, port)
}

const getDeviceIP = async (id: string) => {
    try {
        const stdout = await adbShell(['-s', id, 'shell', 'ip', '-f', 'inet', 'addr', 'show', 'wlan0'])
        const reg = /inet ([0-9.]+)\/\d+/
        const match = stdout.toString().match(reg)
        const value = match[1]
        return value
    } catch (error) {
        console.warn('adb.getDeviceIP.error', error.message)
    }
    return null
}

const tcpip = async (id, port = 5555) => {
    return (await getClient()).getDevice(id).tcpip(port)
}

const usb = async (id) => {
    return (await getClient()).getDevice(id).usb()
}

const screencap = async (deviceId: string) => {
    let fileStream = null
    try {
        const device = (await getClient()).getDevice(deviceId)
        fileStream = await device.screencap()
    } catch (error) {
        return null
    }
    if (!fileStream) {
        return null
    }
    return await FileUtil.streamToBase64(fileStream)
}

const getDisplaySize = async (deviceId: string): Promise<{width: number; height: number} | null> => {
    try {
        const stdout = await adbShell(['shell', 'wm', 'size'], deviceId)
        const match = stdout.toString().match(/Physical size:\s*(\d+)x(\d+)/)
        if (match) {
            return {width: parseInt(match[1]), height: parseInt(match[2])}
        }
    } catch (error) {
        console.warn('screenrecord.getDisplaySize.error', error.message)
    }
    return null
}

// Android screenrecord stops a single clip at 180 seconds by default; pin the
// value so the UI can tell the user the real limit instead of ending silently
const SCREENRECORD_TIME_LIMIT = 180

const screenrecord = async (
    deviceId: string,
    option?: {
        progress: (type: 'error' | 'success', data: any) => {} | null
    },
) => {
    option = option || ({} as any)
    const startTimeInMs = Date.now()
    const controller = {
        stop: null as Function | null,
        devicePath: null as string | null,
        errorMessage: null as string | null,
        timeLimit: SCREENRECORD_TIME_LIMIT,
        stopRequested: false,
        limitReached: false,
    }
    controller.devicePath = '/sdcard/LinkAndroid_screenshot_' + TimeUtil.timestampInMs() + '.mp4'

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

    const shellControl = await spawnShell(screenrecordArgs, {
        stdout: (data) => {
            // console.log('screenrecord.stdout', data)
        },
        stderr: (data) => {
            // console.log('screenrecord.stderr', data)
            if (data.includes('Encoder failed') || data.includes('err=-38')) {
                controller.errorMessage = data.trim()
            }
        },
        success: (data) => {
            // console.log('screenrecord.success', data)
            // Stopped by the device itself (time limit hit) instead of the user
            if (!controller.stopRequested) {
                const elapsedSeconds = Math.round((Date.now() - startTimeInMs) / 1000)
                controller.limitReached = elapsedSeconds >= SCREENRECORD_TIME_LIMIT - 2
            }
            option.progress?.('success', {limitReached: controller.limitReached})
        },
        error: (err) => {
            // console.log('screenrecord.error', err)
            option.progress?.('error', {message: controller.errorMessage || err})
        },
    })
    controller.stop = () => {
        controller.stopRequested = true
        shellControl.stop()
    }
    return controller
}

const install = async (id: string, path: string) => {
    return (await getClient()).getDevice(id).install(path)
}

const uninstall = async (id: string, pkg: string) => {
    return (await getClient()).getDevice(id).uninstall(pkg)
}

const isInstalled = async (id: string, pkg: string) => {
    return (await getClient()).getDevice(id).isInstalled(pkg)
}

const version = async () => {
    return (await getClient()).version()
}

const watch = async (callback: Function) => {
    const tracker = await (await getClient()).trackDevices()
    tracker.on('add', async (device) => {
        callback('add', device)
    })
    tracker.on('remove', (device) => {
        callback('remove', device)
    })
    tracker.on('end', (ret) => {
        callback('end', ret)
    })
    tracker.on('error', (err) => {
        callback('error', err)
    })
    const close = () => tracker.end()
    return close
}

const fileList = async (id: string, filePath: string) => {
    try {
        const value = await (await getClient()).getDevice(id).readdir(filePath)
        return value.map((item) => ({
            ...item,
            id: [filePath, item.name].join('/'),
            type: item.isFile() ? 'file' : 'directory',
            name: item.name,
            size: FileUtil.formatSize(item.size),
            sizeBytes: item.size,
            updateTime: dayjs(item.mtimeMs).format('YYYY-MM-DD HH:mm:ss'),
        }))
    } catch (error: any) {
        console.error('adb.fileList.error', error.message)
        // Let the renderer report the real reason instead of showing an empty folder
        throw error
    }
}

/** Transfer progress percent, null when the total size is unknown. */
const transferPercent = (transferred: number, total: number): number | null => {
    if (!total || total <= 0) return null
    return Math.max(0, Math.min(100, Math.round((transferred / total) * 100)))
}

const filePush = async (
    id: string,
    localPath: string,
    devicePath: string,
    options: {
        progress: Function | null
    } = null,
) => {
    const {progress} = options || {}
    let total = 0
    try {
        total = fs.statSync(localPath).size
    } catch {
        // local size unknown — progress stays indeterminate
    }
    const transfer = await (await getClient()).getDevice(id).push(localPath, devicePath)
    return new Promise((resolve, reject) => {
        transfer.on('progress', (stats: any) => {
            const bytesTransferred = stats?.bytesTransferred || 0
            progress?.({bytesTransferred, percent: transferPercent(bytesTransferred, total)})
        })
        transfer.on('end', () => {
            resolve({
                localPath,
                devicePath,
            })
        })
        transfer.on('error', (err) => {
            reject(err)
        })
    })
}

const filePull = async (
    id: string,
    devicePath: string,
    localPath: string,
    option: {
        progress: Function | null
    } = null,
) => {
    const {progress} = option || {}
    const device = (await getClient()).getDevice(id)
    let total = 0
    try {
        total = (await device.stat(devicePath)).size || 0
    } catch {
        // device side size unknown — progress stays indeterminate
    }
    const transfer = await device.pull(devicePath)
    transfer.on('progress', (stats: any) => {
        const bytesTransferred = stats?.bytesTransferred || 0
        progress?.({bytesTransferred, percent: transferPercent(bytesTransferred, total)})
    })
    return new Promise((resolve, reject) => {
        transfer.on('end', () => {
            // console.log('filePull.end')
            resolve({
                devicePath,
                localPath,
            })
        })
        transfer.on('error', (err) => {
            // console.log('filePull.error', err)
            reject(err)
        })
        transfer.pipe(fs.createWriteStream(localPath))
    })
}

const fileDelete = async (id: string, devicePath: string) => {
    await adbShell(['-s', id, 'shell', 'rm', '-rf', `${devicePath}`])
}

const listApps = async (id: string) => {
    const res = await shell(id, 'pm list packages -3')
    const records = res
        .split('\n')
        .filter((item) => item)
        .map((item) => item.replace('package:', ''))
        .map((item) => ({
            id: item,
            name: item,
        }))
    return records
}

const info = async (id: string) => {
    const result = {}
    // get android version : adb shell getprop ro.build.version.release
    result['version'] = parseInt(await shell(id, 'getprop ro.build.version.release'))
    return result
}

const pair = async (
    host: string,
    pairingCode: string,
    option?: {
        success?: (data: any) => void
        error?: (msg: string) => void
    },
) => {
    const controller = await spawnShell(['pair', `${host}`, `${pairingCode}`], {
        stdout: (data, process) => {
            // Check if pairing succeeded
            if (data.includes('Successfully paired')) {
                option?.success?.({message: data})
            }
        },
        stderr: (data, process) => {
            // ADB sometimes outputs success messages to stderr
            if (data.includes('Successfully paired')) {
                option?.success?.({message: data})
            } else if (data.includes('failed') || data.includes('error')) {
                option?.error?.(data)
            }
        },
        success: (process) => {
            // Process completed successfully
        },
        error: (msg, exitCode, process) => {
            option?.error?.(msg)
        },
    })

    return controller
}

const scannerConnect = async (
    password: string,
    onStatus?: (status: string, error?: string) => void,
    serviceName?: string,
) => {
    // 生成唯一的回调 ID
    const callbackId = Math.random().toString(36).substring(2)
    activeScannerCallbackId = callbackId

    console.log('[Render] scannerConnect start, callbackId:', callbackId)

    // 监听状态更新
    const statusListener = (_event: any, data: {status: string; error?: string}) => {
        console.log('[Render] Status update received:', data)
        try {
            if (onStatus) {
                onStatus(data.status, data.error)
            }
        } catch (error) {
            console.error('[Render] Status callback failed:', error)
        }
    }

    const channelName = `adb-scanner-status-${callbackId}`
    ipcRenderer.on(channelName, statusListener)

    try {
        console.log('[Render] Calling Main process adb:scannerConnect')
        const result = await ipcRenderer.invoke('adb:scannerConnect', password, callbackId, serviceName)
        console.log('[Render] Result received:', result)

        // 等待一小段时间确保所有状态消息都已接收
        await new Promise((resolve) => setTimeout(resolve, 100))

        return result
    } catch (error) {
        console.error('[Render] scannerConnect call failed:', error)
        throw error
    } finally {
        // 清理监听器
        console.log('[Render] Cleaning up listener:', channelName)
        ipcRenderer.removeAllListeners(channelName)
        if (activeScannerCallbackId === callbackId) {
            activeScannerCallbackId = null
        }
    }
}

const scannerCancel = async () => {
    if (!activeScannerCallbackId) return {success: true}
    return await ipcRenderer.invoke('adb:scannerCancel', activeScannerCallbackId)
}

export default {
    getBinPath,
    spawnShell,
    devices,
    shell,
    connect,
    disconnect,
    getDeviceIP,
    tcpip,
    usb,
    screencap,
    screenrecord,
    install,
    uninstall,
    isInstalled,
    version,
    watch,
    fileList,
    filePush,
    filePull,
    fileDelete,
    listApps,
    info,
    pair,
    scannerConnect,
    scannerCancel,
}

export const ADB = {
    getBinPath,
}
