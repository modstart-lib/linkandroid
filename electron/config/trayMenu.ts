import {MenuItemConstructorOptions} from 'electron'
import {TrayDevice} from '../mapi/tray/type'
import {t} from './lang'

export type TrayMenuActions = {
    showMain: () => void
    restart: () => void
    quit: () => void
    mirror: (deviceId: string) => void
}

const deviceLabel = (device: TrayDevice): string => {
    const name = device.name || device.id
    if (!device.connected) {
        return `${name} · ${t('tray.deviceDisconnected')}`
    }
    if (device.mirroring || device.busy) {
        return `${name} · ${t('device.mirrorAppRunningTag')}`
    }
    return name
}

const buildDeviceItems = (devices: TrayDevice[], actions: TrayMenuActions): MenuItemConstructorOptions[] => {
    return devices.map((device) => {
        return {
            label: deviceLabel(device),
            // App / camera mirror already holds the phone encoder: opening another mirror breaks both
            enabled: device.connected && !device.busy,
            click: () => {
                actions.mirror(device.id)
            },
        }
    })
}

/**
 * Tray menu template. Devices are grouped right under "show main window" so the
 * list is the first thing a click reveals.
 */
export const buildTrayMenuTemplate = (
    devices: TrayDevice[],
    actions: TrayMenuActions,
): MenuItemConstructorOptions[] => {
    const template: MenuItemConstructorOptions[] = [
        {
            label: t('tray.showMain'),
            click: actions.showMain,
        },
    ]
    if (devices.length > 0) {
        template.push({type: 'separator'})
        template.push({label: t('tray.devices'), enabled: false})
        template.push(...buildDeviceItems(devices, actions))
    }
    template.push({type: 'separator'})
    template.push({
        label: t('tray.restart'),
        click: actions.restart,
    })
    template.push({
        label: t('menu.quit'),
        click: actions.quit,
    })
    return template
}
