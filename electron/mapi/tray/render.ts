import {ipcRenderer} from 'electron'
import {TrayDevice} from './type'

const updateDevices = async (devices: TrayDevice[]) => {
    return ipcRenderer.invoke('tray:updateDevices', devices)
}

const getDevices = async (): Promise<TrayDevice[]> => {
    return ipcRenderer.invoke('tray:getDevices')
}

export default {
    updateDevices,
    getDevices,
}
