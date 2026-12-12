import {app, Menu, nativeImage, Tray} from 'electron'
import {existsSync} from 'node:fs'
import {AppConfig} from '../../src/config'
import {isMac, isWin} from '../lib/env'
import {extraResolve} from '../lib/env'
import {AppRuntime} from '../mapi/env'
import {Events} from '../mapi/event/main'
import {TrayDevices} from '../mapi/tray/main'
import {trayPath} from './icon'
import {buildTrayMenuTemplate} from './trayMenu'

let tray: Tray | null = null
// Keep the built menu around: Windows pops it up manually on left click
let trayMenu: Menu | null = null

const getTrayImage = () => {
    const iconPath = existsSync(trayPath) ? trayPath : extraResolve('common/tray/icon.png')
    let image = nativeImage.createFromPath(iconPath)
    if (image.isEmpty()) {
        return null
    }
    if (isMac) {
        const size = image.getSize()
        if (size.width > 22 || size.height > 22) {
            image = image.resize({width: 16, height: 16})
        }
        image.setTemplateImage(true)
    }
    return image
}

const showApp = () => {
    if (!AppRuntime.mainWindow) {
        return
    }
    if (isMac) {
        app.dock.show()
        app.focus({steal: true})
    }
    AppRuntime.mainWindow.show()
    AppRuntime.mainWindow.focus()
}

const quitApp = () => {
    // @ts-ignore
    app.quitForce = true
    app.quit()
}

const restartApp = () => {
    app.relaunch()
    quitApp()
}

// Mirroring is owned by the renderer (it holds the device store and scrcpy processes),
// so the menu only asks it to start; failures are toasted there.
const mirrorDevice = (deviceId: string) => {
    Events.send('main', 'BROADCAST', {type: 'TrayDeviceMirror', data: {deviceId}})
}

const buildMenu = () => {
    return Menu.buildFromTemplate(
        buildTrayMenuTemplate(TrayDevices.getDevices(), {
            showMain: showApp,
            restart: restartApp,
            quit: quitApp,
            mirror: mirrorDevice,
        }),
    )
}

// Rebuild on every device list change: Electron keeps a static snapshot of the menu,
// and Linux (StatusNotifierItem) can only be served through setContextMenu.
const refresh = () => {
    if (!tray) {
        return
    }
    trayMenu = buildMenu()
    tray.setContextMenu(trayMenu)
}

const ready = () => {
    const image = getTrayImage()
    if (!image) {
        return
    }
    tray = new Tray(image)
    tray.setToolTip(AppConfig.title)

    if (isWin) {
        // Windows: left click used to show the main window, now it opens the phone list
        tray.on('click', () => {
            if (trayMenu) {
                tray?.popUpContextMenu(trayMenu)
            }
        })
    }

    refresh()
    TrayDevices.onChange(() => {
        refresh()
    })
}

export const ConfigTray = {
    ready,
    refresh,
}
