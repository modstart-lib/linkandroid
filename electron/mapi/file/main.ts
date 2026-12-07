import {dialog, ipcMain} from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import {ConfigMain} from '../config/main'
import fileIndex from './index'

// Remember the last folder picked in any file dialog so the next one opens there
const LAST_DIR_KEY = 'file.lastDir'

const getLastDir = async (): Promise<string> => {
    const dir = await ConfigMain.get(LAST_DIR_KEY, '').catch(() => '')
    if (typeof dir !== 'string' || !dir) {
        return ''
    }
    try {
        return fs.existsSync(dir) ? dir : ''
    } catch (e) {
        return ''
    }
}

const rememberDir = async (dir: string) => {
    if (!dir) {
        return
    }
    try {
        if (!fs.existsSync(dir)) {
            return
        }
        await ConfigMain.set(LAST_DIR_KEY, dir)
    } catch (e) {
        // Remembering the folder is a convenience and must never block the dialog
    }
}

ipcMain.handle(
    'file:openFile',
    async (
        event,
        options: {
            filters?: {
                name: string
                extensions: string[]
            }[]
            properties?: ('multiSelections' | 'openFile')[]
        } = {},
    ): Promise<string | string[] | null> => {
        options = Object.assign(
            {
                filters: [],
                properties: [],
            },
            options,
        )
        if (!options.properties.includes('openFile')) {
            options.properties.push('openFile')
        }
        // @ts-ignore
        options.properties.push('noResolveAliases')
        const lastDir = await getLastDir()
        const res = await dialog
            .showOpenDialog({
                ...(lastDir ? {defaultPath: lastDir} : {}),
                ...options,
            })
            .catch((e) => {})
        if (!res || res.canceled) {
            return null
        }
        const picked = options.properties.includes('multiSelections')
            ? res.filePaths || null
            : res.filePaths?.[0] || null
        if (picked) {
            const first = Array.isArray(picked) ? picked[0] : picked
            rememberDir(path.dirname(first)).then()
        }
        return picked
    },
)

ipcMain.handle('file:openDirectory', async (_, options): Promise<string | null> => {
    const lastDir = await getLastDir()
    const res = await dialog
        .showOpenDialog({
            ...(lastDir ? {defaultPath: lastDir} : {}),
            properties: ['openDirectory'],
            ...options,
        })
        .catch((e) => {})
    if (!res || res.canceled) {
        return null
    }
    const picked = res.filePaths?.[0] || null
    if (picked) {
        rememberDir(picked).then()
    }
    return picked
})

ipcMain.handle('file:openSave', async (_, options: {defaultPath?: string} = {}): Promise<string | null> => {
    const lastDir = await getLastDir()
    let defaultPath = options.defaultPath
    if (defaultPath && !path.isAbsolute(defaultPath)) {
        // A bare file name keeps its name and opens inside the remembered folder
        defaultPath = lastDir ? path.join(lastDir, defaultPath) : defaultPath
    } else if (!defaultPath && lastDir) {
        defaultPath = lastDir
    }
    const res = await dialog
        .showSaveDialog({
            ...options,
            ...(defaultPath ? {defaultPath} : {}),
        })
        .catch((e) => {})
    if (!res || res.canceled) {
        return null
    }
    const picked = res.filePath || null
    if (picked) {
        rememberDir(path.dirname(picked)).then()
    }
    return picked
})

const autoCleanTemp = async () => {
    fileIndex.autoCleanTemp(1).finally(() => {
        setTimeout(
            () => {
                autoCleanTemp()
            },
            10 * 60 * 1000,
        )
    })
}

setTimeout(() => {
    autoCleanTemp().then()
}, 5000)

export default {
    ...fileIndex,
}

export const Files = {
    ...fileIndex,
}
