import type {UpdaterAsset, UpdaterBlocker, UpdaterDownloadChannel, UpdaterState} from '../lib/updater'

type DefsPage = {
    onShow: (cb: Function) => void
    onHide: (cb: Function) => void
    onMaximize: (cb: Function) => void
    onUnmaximize: (cb: Function) => void
    onEnterFullScreen: (cb: Function) => void
    onLeaveFullScreen: (cb: Function) => void
    onShowQuitConfirmDialog: (cb: Function) => void
    onBroadcast: (type: string, cb: (data: any) => void) => void
    offBroadcast: (type: string, cb: (data: any) => void) => void
    registerCallPage: (
        name: string,
        cb: (resolve: (data: any) => void, reject: (error: string) => void, data: any) => void,
    ) => void
    createChannel: (cb: (data: any) => void) => string
    destroyChannel: (channel: string) => void
    ipcSendToHost: (channel: string, type: string, data?: any) => void
    ipcSend: (channel: string, type: string, data?: any) => void
}
type DefsMapi = {
    app: {
        getPreload: () => Promise<string>
        resourcePathResolve: (filePath: string) => Promise<string>
        extraPathResolve: (filePath: string) => Promise<string>
        platformName: () => 'win' | 'osx' | 'linux' | null
        platformArch: () => 'x86' | 'arm64' | null
        isPlatform: (platform: 'win' | 'osx' | 'linux') => boolean
        quit: () => Promise<void>
        restart: () => Promise<void>
        windowMin: (name?: string) => Promise<void>
        windowMax: (name?: string) => Promise<void>
        windowSetSize: (
            name: string | null,
            width: number,
            height: number,
            option?: {
                includeMinimumSize: boolean
                center: boolean
            },
        ) => Promise<void>
        windowOpen: (name: string, option?: any) => Promise<void>
        windowHide: (name?: string) => Promise<void>
        windowClose: (name?: string) => Promise<void>
        windowMove: (
            name: string | null,
            data: {
                mouseX: number
                mouseY: number
                width: number
                height: number
            },
        ) => Promise<void>
        openExternal: (url: string) => Promise<void>
        openPath: (url: string) => Promise<void>
        showItemInFolder: (url: string) => Promise<void>
        resourcePathResolve: (filePath: string) => Promise<string>
        platformName: () => 'win' | 'osx' | 'linux'
        appEnv: () => Promise<any>
        setRenderAppEnv: (env: any) => Promise<void>
        isDarkMode: () => Promise<boolean>
        shell: (
            command: string,
            option?: {
                cwd?: string
                outputEncoding?: string
                shell?: boolean
            },
        ) => Promise<{
            stdout: string
            stderr: string
        }>
        spawnShell: (
            command: string | string[],
            option: {
                stdout?: (data: string, process: any) => void
                stderr?: (data: string, process: any) => void
                success?: (process: any) => void
                error?: (msg: string, exitCode: number, process: any) => void
                cwd?: string
                outputEncoding?: string
                env?: Record<string, any>
                shell?: boolean
                successExitCodes?: number[]
            } | null,
        ) => Promise<{
            stop: () => void
            send: (data: any) => void
            result: () => Promise<string>
            isRunning: () => boolean
        }>
        spawnBinary: (
            binary: string,
            args: string[],
            option?: {
                stdout?: (data: string, process: any) => void
                stderr?: (data: string, process: any) => void
                success?: (process: any) => void
                error?: (msg: string, exitCode: number, process: any) => void
                cwd?: string
                outputEncoding?: string
                env?: Record<string, any>
                shell?: boolean
            } | null,
        ) => Promise<string>
        availablePort: (start: number, lockKey?: string, lockTime?: number) => Promise<number>
        fixExecutable: (executable: string) => Promise<void>
        getClipboardText: () => Promise<string>
        setClipboardText: (text: string) => Promise<void>
        getClipboardImage: () => Promise<string>
        setClipboardImage: (image: string) => Promise<void>
        getUserAgent: () => string
        toast: (
            msg: string,
            option?: {
                duration?: number
                status?: 'success' | 'error'
            },
        ) => Promise<void>
        setupList: () => Promise<
            {
                name: string
                title: string
                status: 'success' | 'fail'
                desc: string
                steps: {
                    title: string
                    image: string
                }[]
            }[]
        >
        setupOpen: (name: string) => Promise<void>
        setupIsOk: () => Promise<boolean>
        getBuildInfo: () => Promise<{
            buildTime: string
        }>
        collect: (options?: {}) => Promise<any>
        setAutoLaunch: (enable: boolean, options?: {}) => Promise<boolean>
        getAutoLaunch: (options?: {}) => Promise<boolean>
        ensureAienv: () => Promise<{ok: boolean; error?: string}>
    }
    config: {
        get: (key: string, defaultValue: any = null) => Promise<any>
        set: (key: string, value: any) => Promise<void>
        all: () => Promise<any>
        getEnv: (key: string, defaultValue: any = null) => Promise<any>
        setEnv: (key: string, value: any) => Promise<void>
        allEnv: () => Promise<any>
    }
    log: {
        root: () => string
        info: (msg: string, data: any = null) => Promise<void>
        error: (msg: string, data: any = null) => Promise<void>
        collect: (option?: {startTime?: string; endTime?: string; limit?: number}) => Promise<string>
    }
    storage: {
        all: () => Promise<any>
        get: (group: string, key: string, defaultValue: any) => Promise<any>
        set: (group: string, key: string, value: any) => Promise<void>
        write: (group: string, value: any) => Promise<void>
        read: (group: string, defaultValue: any = null) => Promise<any>
    }
    db: {
        execute: (sql: string, params: any = []) => Promise<any>
        insert: (sql: string, params: any = []) => Promise<any>
        first: (sql: string, params: any = []) => Promise<any>
        select: (sql: string, params: any = []) => Promise<any>
        update: (sql: string, params: any = []) => Promise<any>
        delete: (sql: string, params: any = []) => Promise<any>
    }
    file: {
        fullPath: (path: string) => Promise<string>
        exists: (path: string, option?: {isDataPath?: boolean}) => Promise<boolean>
        isDirectory: (path: string, option?: {isDataPath?: boolean}) => Promise<boolean>
        mkdir: (path: string, option?: {isDataPath?: boolean}) => Promise<void>
        list: (
            path: string,
            option?: {isDataPath?: boolean},
        ) => Promise<
            {
                name: string
                pathname: string
                isDirectory: boolean
                size: number
                lastModified: number
            }[]
        >
        listAll: (path: string, option?: {isDataPath?: boolean}) => Promise<any[]>
        write: (path: string, data: any, option?: {isDataPath?: boolean}) => Promise<void>
        writeBuffer: (path: string, data: any, option?: {isDataPath?: boolean}) => Promise<void>
        writeStream: (path: string, stream: any, option?: {isDataPath?: boolean}) => Promise<void>
        read: (path: string, option?: {isDataPath?: boolean}) => Promise<any>
        readBuffer: (path: string, option?: {isDataPath?: boolean}) => Promise<any>
        readStream: (path: string, option?: {isDataPath?: boolean}) => Promise<ReadableStream | null>
        deletes: (path: string, option?: {isDataPath?: boolean}) => Promise<void>
        clean: (paths: string[], option?: {isDataPath?: boolean}) => Promise<void>
        rename: (
            pathOld: string,
            pathNew: string,
            option?: {
                isDataPath?: boolean
                overwrite?: boolean
            },
        ) => Promise<void>
        copy: (
            pathOld: string,
            pathNew: string,
            option?: {
                isDataPath?: boolean
                overwrite?: boolean
            },
        ) => Promise<void>
        temp: (ext: string = 'tmp', prefix: string = 'file', suffix: string = '') => Promise<string>
        tempDir: (prefix: string = 'dir') => Promise<string>
        watchText: (
            path: string,
            callback: (data: {}) => void,
            option?: {
                isDataPath?: boolean
                limit?: number
            },
        ) => Promise<{
            stop: Function
        }>
        appendText: (path: string, data: any, option?: {isDataPath?: boolean}) => Promise<void>
        download: (
            url: string,
            path?: string | null,
            option?: {
                isDataPath?: boolean
                userAgent?: string
                progress?: (percent: number, total: number) => void
            },
        ) => Promise<string>
        openFile: (
            options: {
                filters?: {
                    name: string
                    extensions: string[]
                }[]
                properties?: 'multiSelections'[]
            } = {},
        ) => Promise<string | null>
        openDirectory: (options: {} = {}) => Promise<string | null>
        openSave: (options: {} = {}) => Promise<string | null>
        pathForFile: (file: File) => string
        ext: (path: string) => Promise<string>
        stat: (
            path: string,
            option?: {isDataPath?: boolean},
        ) => Promise<{
            size: number
            isDirectory: boolean
            lastModified: number
        }>
        textToName: (text: string, ext: string = '', maxLimit: number = 100) => string
        pathToName: (path: string, includeExt: boolean = true, maxLimit: number = 100) => string
        hubRootDefault: () => Promise<string>
        hubRoot: () => Promise<string>
        hubSave: (
            file: string,
            option?: {
                ext?: string
                returnFullPath?: boolean
                ignoreWhenInHub?: boolean
                cleanOld?: boolean
                saveGroup?: string
                savePath?: string
                savePathParam?: {
                    [key: string]: any
                }
            },
        ) => Promise<string>
        hubSaveContent: (
            content: string,
            option: {
                ext: string
                returnFullPath?: boolean
                saveGroup?: string
                savePath?: string
                savePathParam?: {
                    [key: string]: any
                }
            },
        ) => Promise<string>
        hubDelete: (
            file: string,
            option?: {
                isDataPath?: boolean
                ignoreWhenNotInHub?: boolean
                tryLaterWhenFailed?: boolean
            },
        ) => Promise<void>
        hubFullPath: (file: string) => Promise<string>
        hubFile: (
            ext: string,
            option?: {
                returnFullPath?: boolean
                saveGroup?: string
                savePath?: string
                savePathParam?: {
                    [key: string]: any
                }
            },
        ) => Promise<string>
        isHubFile: (file: string) => Promise<boolean>
        cacheForget: (key: any) => Promise<void>
        cacheSet: (key: any, data: any) => Promise<void>
        cacheGet: <T>(key: any) => Promise<T | null>
        cacheGetPath: (key: any) => Promise<string | null>
    }
    updater: {
        checkForUpdate: () => Promise<UpdaterState>
        getCheckAtLaunch: () => Promise<'yes' | 'no'>
        setCheckAtLaunch: (value: 'yes' | 'no') => Promise<void>
        getState: () => Promise<UpdaterState>
        probe: (
            channels: UpdaterDownloadChannel[],
        ) => Promise<Array<{title: string; url: string; ok: boolean; latency: number}>>
        download: (payload?: {url?: string; asset?: UpdaterAsset}) => Promise<UpdaterState>
        cancelDownload: () => Promise<UpdaterState>
        preflight: () => Promise<UpdaterBlocker[]>
        stopBlockers: () => Promise<UpdaterBlocker[]>
        install: () => Promise<{
            ok: boolean
            error?: string
            result?: {message: string; restartRequired: boolean}
            blockers: UpdaterBlocker[]
            state: UpdaterState
        }>
        openDownloadedFile: () => Promise<boolean>
        openDownloadPage: () => Promise<boolean>
        onState: (cb: (state: UpdaterState) => void) => () => void
    }
    statistics: {
        tick: (name: string, data: any = null) => Promise<void>
    }
    event: {
        send: (name: string, type: string, data: any) => void
        callPage: (
            name: string,
            type: string,
            data?: any,
            option?: {
                waitReadyTimeout?: number
                timeout?: number
            },
        ) => Promise<ApiResult<any>>
        channelSend: (channel: string, data: any) => Promise<void>
    }
    user: {
        open: (option?: {
            readyParam: {
                page?: string
                [key: string]: any
            }
        }) => Promise<void>
        get: () => Promise<{
            apiToken: string
            user: {
                id: string
                name: string
                avatar: string
            }
            data: {}
            basic: {}
        }>
        refresh: () => Promise<void>
        save: (data: {apiToken: string; user: any; data: any; basic: any}) => Promise<void>
        getApiToken: () => Promise<string>
        getWebEnterUrl: (url: string) => Promise<string>
        openWebUrl: (url: string) => Promise<void>
        apiPost: (
            url: string,
            data: Record<string, any>,
            option?: {
                throwException?: boolean
            },
        ) => Promise<any>
    }
    misc: {
        getZipFileContent: (path: string, pathInZip: string) => Promise<string>
        unzip: (zipPath: string, dest: string, option?: {process: Function}) => Promise<void>
        zip: (zipPath: string, sourceDir: string, option?: {end?: (archive: any) => void}) => Promise<void>
        request: (option: {
            url: string
            method?: 'GET' | 'POST'
            responseType?: 'json' | 'text' | 'arraybuffer'
            headers?: any
            data?: any
        }) => Promise<any>
        getNetworkInterfaces: () => Promise<
            Array<{
                name: string
                address: string
                family: string
                internal: boolean
            }>
        >
    }

    adb: {
        getBinPath: () => Promise<string>
        shell: (id: string, command: string) => Promise<string>
        spawnShell: (
            args: string[],
            option?: {
                stdout?: Function | null
                stderr?: Function | null
                success?: Function | null
                error?: Function | null
            },
            deviceId?: string,
        ) => Promise<string>
        devices: () => Promise<any>
        screencap: (serial: string) => Promise<string>
        screenrecord: (
            serial: string,
            option?: {
                localDir?: string | null
                progress: (type: 'error' | 'success' | 'restart' | 'stdout' | 'stderr', data: any) => void
            },
        ) => Promise<{
            mode: 'screenrecord' | 'scrcpy'
            stop: Function | null
            devicePath: string | null
            localPath: string | null
            timeLimit: number
            stopRequested: boolean
            limitReached: boolean
        }>
        watch: (callback: (type: string, data: any) => void) => Promise<void>
        fileList: (serial: string, filePath: string) => Promise<any>
        filePush: (
            serial: string,
            localPath: string,
            devicePath: string,
            options?: {
                progress: Function | null
            },
        ) => Promise<void>
        filePull: (
            serial: string,
            devicePath: string,
            localPath: string,
            options?: {
                progress: Function | null
            },
        ) => Promise<any>
        fileDelete: (serial: string, devicePath: string) => Promise<void>
        install: (serial: string, localPath: string) => Promise<void>
        uninstall: (serial: string, packageName: string) => Promise<void>
        listApps: (serial: string) => Promise<any[]>
        connect: (host: string, port: number) => Promise<void>
        disconnect: (host: string, port: number) => Promise<void>
        getDeviceIP: (serial: string) => Promise<string>
        tcpip: (serial: string, port: number) => Promise<number>
        usb: (serial: string) => Promise<void>
        info: (serial: string) => Promise<{
            version: number
        }>
        pair: (
            host: string,
            pairingCode: string,
            option?: {
                success?: (data: any) => void
                error?: (msg: string) => void
            },
        ) => Promise<any>
        scannerConnect: (
            password: string,
            onStatus?: (status: string, error?: string) => void,
            serviceName?: string,
        ) => Promise<{
            success: boolean
            device?: any
            error?: string
        }>
        scannerCancel: () => Promise<{success: boolean}>
    }
    tray: {
        updateDevices: (
            devices: {
                id: string
                name: string
                connected: boolean
                mirroring: boolean
                busy: boolean
            }[],
        ) => Promise<void>
        getDevices: () => Promise<
            {
                id: string
                name: string
                connected: boolean
                mirroring: boolean
                busy: boolean
            }[]
        >
    }
    scrcpy: {
        getBinPath: (returnEmptyWhenDefault: boolean = false) => Promise<string>
        spawnShell: (
            args: string[],
            option?: {
                stdout?: Function | null
                stderr?: Function | null
                success?: Function | null
                error?: Function | null
            },
        ) => Promise<any>
        listApps: (serial: string) => Promise<{id: string; name: string; system: boolean}[]>
        listCameras: (
            serial: string,
            option?: {timeoutMs?: number},
        ) => Promise<
            {
                id: string
                facing: 'front' | 'back' | 'external' | 'unknown'
                activeSize: string
                fps: number[]
                zoomRange: {min: number; max: number} | null
                sizes: string[]
                highSpeed: {size: string; fps: number[]}[]
            }[]
        >
        mirror: (
            serial: string,
            option: {
                title?: string
                args?: string[]
                stdout?: (data: string, process: any) => void
                stderr?: (data: string, process: any) => void
                success?: (process: any) => void
                error?: (msg: string, exitCode: number, process: any) => void
                env?: Record<string, any>
                maxLogLines?: number
                successExitCodes?: number[]
            },
        ) => Promise<any>
    }
    serve: {
        start: () => Promise<number>
        stop: () => Promise<void>
        getPort: () => Promise<number>
        getAddress: () => Promise<string>
        getToken: () => Promise<string>
        shortcutsSync: () => Promise<boolean>
    }
    power: {
        start: (reason?: 'prevent-app-suspension' | 'prevent-display-sleep') => Promise<number>
        stop: () => Promise<boolean>
        isStarted: () => Promise<boolean>
    }
    task: {
        startScheduler: () => Promise<void>
        stopScheduler: () => Promise<void>
        isSchedulerRunning: () => Promise<boolean>
        getSchedulerStatus: () => Promise<
            Array<{
                id: number
                name: string
                cronExpression: string
                nextRun: string | null
                lastTriggeredAt: string | null
            }>
        >
        getNextRunTime: (cronExpression: string) => Promise<string | null>
        resetTaskTrigger: (taskId: number) => Promise<void>
    }
    project: {
        save: (data: {
            id?: number
            name: string
            description?: string
            requirement?: string
            code: string
            language?: string
            runMode?: string
            cronExpression?: string
            deviceIds?: string[]
            runOnAllDevices?: boolean
            copyFromId?: number
        }) => Promise<any>
        remove: (id: number) => Promise<void>
        copy: (id: number) => Promise<any>
        pathInfo: (id: number) => Promise<{id: number; uuid?: string; dir: string; entry: string; exists: boolean}>
        listFiles: (id: number) => Promise<Array<{path: string; size: number; isDir: boolean; updatedAt: string}>>
        readFile: (id: number, relPath: string) => Promise<string>
        writeFile: (id: number, relPath: string, content: string) => Promise<void>
        deleteFile: (id: number, relPath: string) => Promise<void>
        renameFile: (id: number, fromPath: string, toPath: string) => Promise<void>
        openDir: (id: number) => Promise<string>
        exportToFile: (id: number, targetPath: string) => Promise<{path: string; size: number}>
        exportAllTo: (dir: string) => Promise<{exported: number; failed: Array<{name: string; error: string}>}>
        previewImport: (
            zipPaths: string[],
        ) => Promise<Array<{path: string; name: string; exists: boolean; error?: string}>>
        importFromFile: (
            zipPath: string,
            overwrite?: boolean,
        ) => Promise<
            {ok: true; id: number; name: string; overwritten: boolean} | {ok: false; code: 'NameExists'; name: string}
        >
        
        manifest: (id: number) => Promise<any>
        setDependencies: (id: number, dependencies: string[]) => Promise<string[]>
    }
    history: {
        record: (input: {
            uuid: string
            taskName?: string
            source: 'repair' | 'chat' | 'restore'
            sessionId?: number
            refId?: string
            previousCode: string
            nextCode: string
            diff: Array<{type: 'same' | 'add' | 'remove'; text: string}>
            stats: {added: number; removed: number}
        }) => Promise<{seq: number; at: string} | null>
        list: (uuid: string) => Promise<{
            readSeq: number
            versions: Array<{
                seq: number
                at: string
                source: 'baseline' | 'repair' | 'chat' | 'restore'
                sessionId: number
                refId: string
                taskName: string
                added: number
                removed: number
                size: number
            }>
        }>
        read: (
            uuid: string,
            seq: number,
        ) => Promise<{
            seq: number
            at: string
            source: 'baseline' | 'repair' | 'chat' | 'restore'
            sessionId: number
            refId: string
            taskName: string
            code: string
            diff: Array<{type: 'same' | 'add' | 'remove'; text: string}>
            stats: {added: number; removed: number}
        } | null>
        markRead: (uuid: string, seq?: number) => Promise<void>
        summaries: () => Promise<
            Record<string, {unread: number; total: number; latestAt: string; latestSource: string}>
        >
        remove: (uuid: string) => Promise<void>
        tidy: (uuid: string) => Promise<void>
    }
    pyenv: {
        info: () => Promise<{
            pythonVersion: string
            overlayPath: string
            size: number
            packages: Array<{name: string; version: string; builtin: boolean}>
        }>
        install: (
            packages: string[],
            option?: {indexUrl?: string},
        ) => Promise<{ok: boolean; log: string; error?: string}>
        uninstall: (name: string) => Promise<{ok: boolean; removed: number}>
        clear: () => Promise<{ok: boolean}>
        check: (requirements: string[]) => Promise<string[]>
        openDir: () => Promise<string>
        taskEnv: () => Promise<Record<string, string>>
        onInstallLog: (
            cb: (data: {packages: string[]; line: string; done?: boolean; ok?: boolean}) => void,
        ) => () => void
    }
    cli: {
        status: () => Promise<{
            binaryPath: string
            linkPath: string
            dir: string
            binaryExists: boolean
            installed: boolean
            inPath: boolean
            pathHint: string
        }>
        install: () => Promise<{
            ok: boolean
            error?: string
            status: {
                binaryPath: string
                linkPath: string
                dir: string
                binaryExists: boolean
                installed: boolean
                inPath: boolean
                pathHint: string
            }
        }>
        uninstall: () => Promise<{
            ok: boolean
            error?: string
            status: {
                binaryPath: string
                linkPath: string
                dir: string
                binaryExists: boolean
                installed: boolean
                inPath: boolean
                pathHint: string
            }
        }>
    }
    
    opencodeAgent: {
        runTaskAgent: (input: {
            provider: {
                type: string
                apiUrl: string
                apiHost: string
                apiPath: string
                apiKey: string
                modelId: string
            }
            requirement: string
            currentCode: string
            deviceBasicInfo: string
            xmlInfo: string
            screenshotDataUrl?: string
            userImages?: string[]
            updateReadyMessage: string
            failureLog?: string
            deviceId?: string
            clientId?: string
            timeoutMs?: number
            opencodeSessionId?: string
            business?: 'ai-chat' | 'task-chat' | 'task-repair' | 'generate'
            businessId?: string
            refId?: string
            title?: string
        }) => Promise<{
            ok: boolean
            code?: string
            message: string
            requestId: string
            durationMs: number
            messages?: any[]
            error?: {code?: string; message: string}
            opencodeSessionId: string
            newMessageIds?: string[]
        }>
        interrupt: (input?: {clientId?: string}) => Promise<{ok: boolean}>
        onProgress: (callback: (data: {clientId?: string; messages: any[]}) => void) => () => void
        runChatAgent: (input: {
            provider: {
                type: string
                apiUrl: string
                apiHost: string
                apiPath: string
                apiKey: string
                modelId: string
            }
            history: {role: 'user' | 'assistant'; content: string}[]
            text: string
            images?: string[]
            deviceId?: string
            devices?: Array<{id: string; name?: string; model?: string; status?: string}>
            clientId?: string
            timeoutMs?: number
            opencodeSessionId?: string
            business?: 'ai-chat' | 'task-chat' | 'task-repair' | 'generate'
            businessId?: string
            refId?: string
            title?: string
        }) => Promise<{
            ok: boolean
            message: string
            requestId: string
            durationMs: number
            messages?: any[]
            error?: {code?: string; message: string}
            opencodeSessionId: string
            newMessageIds?: string[]
        }>
        generateText: (input: {
            provider: {
                type: string
                apiUrl: string
                apiHost: string
                apiPath: string
                apiKey: string
                modelId: string
            }
            prompt: string
            systemPrompt?: string
            timeoutMs?: number
            opencodeSessionId?: string
            business?: 'ai-chat' | 'task-chat' | 'task-repair' | 'generate'
            businessId?: string
            refId?: string
            title?: string
        }) => Promise<{
            code: number
            msg: string
            data?: {content?: string}
            durationMs: number
            opencodeSessionId?: string
        }>
        sessionRemove: (input: {opencodeSessionId: string}) => Promise<{ok: boolean}>
        sessionRemoveBusiness: (input: {
            business: Array<'ai-chat' | 'task-chat' | 'task-repair' | 'generate'>
            businessId: string
        }) => Promise<{removed: number}>
        sessionList: (input: {
            business?: 'ai-chat' | 'task-chat' | 'task-repair' | 'generate'
            businessId?: string
        }) => Promise<{
            sessions: Array<{id: string; title: string; metadata?: Record<string, any>}>
        }>
        sessionContext: (input: {opencodeSessionId: string}) => Promise<{messages: any[]}>
        sessionLog: (input: {opencodeSessionId?: string}) => Promise<{
            /** jsonl file of this OpenCode session; empty until the session exists */
            path: string
            /** Directory holding every session trace */
            dir: string
            exists: boolean
        }>
    }
}

declare global {
    interface Window {
        __page: DefsPage
        $mapi: DefsMapi
        __test: import('../utils/test').TestRegistry
        /** 自动化测试模式标志，由 preload 在检测到 --remote-debugging-port 时注入 */
        __TEST_MODE__: boolean
    }

    const __page: DefsPage
    const $mapi: DefsMapi
}

export {}
