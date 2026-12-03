/**
 * Pure translation helpers shared by the main process and the agent worker.
 * Must stay free of Electron / IPC imports: the agent worker runs in a utility
 * process where `ipcMain` does not exist, and importing any module that
 * registers IPC handlers at top level would crash it on load.
 */
export const defaultLocale = 'zh-CN'

let locale = defaultLocale

// Auto-discover language modules (import.meta.glob matches lang/en-US.ts and lang/zh-CN.ts)
const enUSModules = import.meta.glob('/src/**/lang/en-US.ts', {eager: true, import: 'default'})
const zhCNModules = import.meta.glob('/src/**/lang/zh-CN.ts', {eager: true, import: 'default'})

export const langMessageList = [
    {
        name: 'en-US',
        label: 'English',
        messages: Object.assign({}, ...Object.values(enUSModules)) as Record<string, string>,
    },
    {
        name: 'zh-CN',
        label: '简体中文', // language name in its own language, not translated
        messages: Object.assign({}, ...Object.values(zhCNModules)) as Record<string, string>,
    },
]

const buildMessages = (): any => {
    const messages: Record<string, any> = {}
    for (const m of langMessageList) {
        messages[m.name] = m.messages
    }
    return messages
}

const messages = buildMessages()

export const t = (text: string, param: object | null = null) => {
    if (messages[locale]) {
        if (messages[locale][text]) {
            if (param) {
                return messages[locale][text].replace(/\{(\w+)\}/g, function (match, key) {
                    return key in param ? (param as any)[key] : match
                })
            }
            return messages[locale][text]
        }
    }
    if (param) {
        return text.replace(/\{(\w+)\}/g, function (match, key) {
            return key in param ? (param as any)[key] : match
        })
    }
    return text
}

export const setLocale = (value: string) => {
    locale = value || defaultLocale
}

export const getLocale = () => {
    return locale
}
