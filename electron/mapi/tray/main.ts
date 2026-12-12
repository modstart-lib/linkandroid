import {ipcMain} from 'electron'
import {TrayDevice} from './type'

let devices: TrayDevice[] = []
const listeners: Array<(devices: TrayDevice[]) => void> = []

const normalize = (list: TrayDevice[]): TrayDevice[] => {
    if (!Array.isArray(list)) {
        return []
    }
    const result: TrayDevice[] = []
    for (const item of list) {
        if (!item || typeof item.id !== 'string' || !item.id) {
            continue
        }
        result.push({
            id: item.id,
            name: String(item.name || item.id),
            connected: item.connected === true,
            mirroring: item.mirroring === true,
            busy: item.busy === true,
        })
    }
    return result
}

const getDevices = (): TrayDevice[] => devices

const updateDevices = (list: TrayDevice[]) => {
    const next = normalize(list)
    // The renderer pushes on every reactive change; keep the menu rebuild cheap
    if (JSON.stringify(next) === JSON.stringify(devices)) {
        return
    }
    devices = next
    for (const listener of listeners) {
        listener(devices)
    }
}

const onChange = (callback: (devices: TrayDevice[]) => void) => {
    listeners.push(callback)
    return () => {
        const index = listeners.indexOf(callback)
        if (index !== -1) {
            listeners.splice(index, 1)
        }
    }
}

ipcMain.handle('tray:updateDevices', (_event, list: TrayDevice[]) => {
    updateDevices(list)
})

ipcMain.handle('tray:getDevices', () => {
    return getDevices()
})

export const TrayDevices = {
    getDevices,
    updateDevices,
    onChange,
}

export default {}
