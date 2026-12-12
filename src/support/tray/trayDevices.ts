import {watch} from 'vue'
import {t} from '../../lang'
import {mapError} from '../../lib/error'
import {useDeviceStore} from '../../store/modules/device'
import {DeviceRecord, EnumDeviceStatus} from '../../types/Device'

/**
 * Tray (menu bar) phone list.
 *
 * The tray menu lives in the main process, but the device list / status / mirror
 * processes all live in this renderer, so we push a small snapshot to the main
 * process whenever anything visible changes, and handle the click it sends back.
 */

const deviceStore = useDeviceStore()

const isBusyMirroring = (record: DeviceRecord): boolean => {
    const runtime = deviceStore.runtimeOf(record)
    return (runtime.appMirrors?.length || 0) > 0 || !!runtime.cameraController
}

const traySnapshot = () => {
    const list: {
        id: string
        name: string
        connected: boolean
        mirroring: boolean
        busy: boolean
    }[] = []
    for (const record of deviceStore.records) {
        if (record.setting?.trayShow !== 'yes') {
            continue
        }
        list.push({
            id: record.id,
            name: record.name || record.id,
            connected: record.status === EnumDeviceStatus.CONNECTED,
            mirroring: deviceStore.isMirroring(record),
            busy: isBusyMirroring(record),
        })
    }
    return list
}

const mirrorFromTray = async (deviceId: string) => {
    const record = deviceStore.records.find((item) => item.id === deviceId)
    // The tray snapshot can be older than the store (device deleted meanwhile)
    if (!record) {
        return
    }
    if (record.status !== EnumDeviceStatus.CONNECTED) {
        $mapi.app.toast(t('device.notConnected'), {status: 'error'}).then()
        return
    }
    if (deviceStore.isMirroring(record) || isBusyMirroring(record)) {
        $mapi.app.toast(t('device.alreadyMirroring')).then()
        return
    }
    try {
        await deviceStore.doMirror(record)
    } catch (error) {
        // The main window may be hidden, so use the desktop toast instead of an in-page dialog
        $mapi.app.toast(mapError(error), {status: 'error'}).then()
    }
}

if (window.__page) {
    window.__page.onBroadcast('TrayDeviceMirror', (data: {deviceId?: string}) => {
        if (!data?.deviceId) {
            return
        }
        mirrorFromTray(data.deviceId).then()
    })
}

watch(
    traySnapshot,
    (devices) => {
        $mapi.tray.updateDevices(devices).catch(() => {})
    },
    {immediate: true},
)
