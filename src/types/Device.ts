import {ComputedRef} from 'vue'

export enum EnumDeviceStatus {
    WAIT_CONNECTING = 'waitConnecting',
    CONNECTED = 'connected',
    DISCONNECTED = 'disconnected',
}

export enum EnumDeviceType {
    USB = 'usb',
    WIFI = 'wifi',
}

export type DeviceRaw = {
    id: string
    type?: string
    model?: string
    [key: string]: unknown
}

export type DeviceSetting = {
    // 显示在顶部菜单（托盘），'yes' 才列出
    trayShow?: string
    autoMirror?: string
    dimWhenMirror?: string
    alwaysTop?: string
    mirrorSound?: string
    previewImage?: string
    videoBitRate?: string
    maxFps?: string
    scrcpyArgs?: string
    panelShow?: string
    powerSaveBlock?: string
    windowBorderless?: string
    keyboardMode?: string
    windowWidth?: string
    windowHeight?: string
    windowX?: string
    windowY?: string
    appPackage?: string
    appDisplaySize?: string
    appDisplayDpi?: string
}

export type ShellController = {
    stop: () => void
    send: (data: string) => void
    result: () => Promise<string>
    // 进程是否仍在运行（已结束的控制器可以用来识别残留的运行态）
    isRunning?: () => boolean
}

export type DeviceRecord = {
    id: string
    type: EnumDeviceType
    name: string | null
    raw: DeviceRaw

    status?: any
    runtime?: any
    screenshot?: string | null
    setting?: DeviceSetting
}

export type AppMirror = {
    package: string
    name: string
    controller: ShellController | null
}

export type DeviceRuntime = {
    status: EnumDeviceStatus
    mirrorController: ShellController | null
    // 摄像头投屏独立于屏幕投屏，单独保存进程控制器，便于设备断开或重复启动时收尾
    cameraController: ShellController | null
    // 应用投屏支持同时投屏多个应用，每个应用对应一个独立的 scrcpy 虚拟屏窗口
    appMirrors: AppMirror[]
    screenBrightness?: number
    previewImage: string
}

export type DeviceGroup = {
    id: string
    name: string
    deviceIds: string[]
}
