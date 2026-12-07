import {resolveAdbBin} from '../../lib/env'
import {Apps} from '../app'

export type AdbDeviceItem = {
    id: string
    type: string
    path: string | null
}

// Parse `adb devices -l` output. Shape matches adbkit's listDevicesWithPaths so
// callers (HTTP API / task scheduler) keep working unchanged.
export const parseAdbDevices = (output: string): AdbDeviceItem[] => {
    const devices: AdbDeviceItem[] = []
    for (const raw of String(output || '').split(/\r?\n/)) {
        const line = raw.trim()
        // Skip the header, blank lines and adb daemon notices ("* daemon ...")
        if (!line || line.startsWith('List of devices') || line.startsWith('*')) {
            continue
        }
        const parts = line.split(/\s+/)
        const id = parts[0]
        if (!id) {
            continue
        }
        devices.push({
            id,
            type: parts[1] || '',
            path: parts[2] || null,
        })
    }
    return devices
}

// List devices through the bundled adb binary. Do NOT use adbkit's client.kill()
// here: it sends host:kill (equiv. `adb kill-server`), which disconnects every
// phone and every running scrcpy session.
export const listAdbDevices = async (): Promise<AdbDeviceItem[]> => {
    let bin = 'adb'
    try {
        bin = resolveAdbBin()
    } catch {
        // fall back to system adb
    }
    let stdout = ''
    const controller = await Apps.spawnShell([bin, 'devices', '-l'], {
        shell: false,
        successExitCodes: [0],
        stdout: (data: string) => {
            stdout += data
        },
    })
    await controller.result()
    return parseAdbDevices(stdout)
}
