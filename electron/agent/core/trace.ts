/**
 * Per-session JSONL trace of one OpenCode run.
 * Every event of the session is appended as it arrives, together with this run's
 * own markers (open / run.start / prompt / run.end), so a turn that went wrong
 * can be analysed from the file after the fact.
 */
import fs from 'node:fs'
import path from 'node:path'

/** Same root as session storage (`agentRoot`); kept local so this module stays dependency-free. */
const AGENT_DIR = 'opencode-agent'

const TRACE_DIR = 'logs'
const TRACE_VERSION = 1
/** Below this length a string is kept as is; inline images are the only huge values. */
const BINARY_MIN_LENGTH = 2048
const BINARY_CHARS = /^[A-Za-z0-9+/=\r\n]+$/
const DATA_URI = /^(data:[^,]*,)/
/** A single line above this is unusable in an editor; keep a stub instead. */
const MAX_LINE_LENGTH = 4 * 1024 * 1024

export const sessionLogDir = (dataRoot: string) => path.join(dataRoot || process.cwd(), AGENT_DIR, TRACE_DIR)

const safeFileName = (value: string) =>
    String(value || '')
        .replace(/[^a-zA-Z0-9._-]/g, '_')
        .slice(0, 120) || 'session'

export const sessionLogPath = (dataRoot: string, sessionID: string) =>
    path.join(sessionLogDir(dataRoot), `${safeFileName(sessionID)}.jsonl`)

/** Base64 payloads (screenshots, pasted images) are replaced by their length. */
const safeString = (value: string) => {
    if (value.length < BINARY_MIN_LENGTH) return value
    const dataURI = value.match(DATA_URI)
    if (dataURI) return `${dataURI[1]}[omitted ${value.length} chars]`
    if (BINARY_CHARS.test(value)) return `[omitted ${value.length} chars of base64]`
    return value
}

export const traceSafe = (value: any, seen = new Set<any>()): any => {
    if (typeof value === 'string') return safeString(value)
    if (!value || typeof value !== 'object') return value
    if (seen.has(value)) return '[circular]'
    seen.add(value)
    if (Array.isArray(value)) return value.map((item) => traceSafe(item, seen))
    const result: Record<string, any> = {}
    for (const [key, item] of Object.entries(value)) result[key] = traceSafe(item, seen)
    return result
}

const serialize = (kind: string, data: Record<string, any>) => {
    const line = JSON.stringify({ts: new Date().toISOString(), kind, ...traceSafe(data)})
    if (line.length <= MAX_LINE_LENGTH) return line + '\n'
    return JSON.stringify({ts: new Date().toISOString(), kind, truncated: true, length: line.length}) + '\n'
}

export type SessionTrace = {
    /** Absolute path of this session's jsonl file */
    file: string
    write: (kind: string, data?: Record<string, any>) => void
    close: () => Promise<void>
}

export type SessionTraceOptions = {
    dataRoot: string
    sessionID: string
    business: string
    profile: string
    title: string
    modelID: string
    appVersion?: string
}

const emptyTrace = (file: string): SessionTrace => ({
    file,
    write: () => {},
    close: async () => {},
})

/**
 * Start recording the events of one run. The subscription is filtered by
 * session id because the host stream carries every session of the process.
 */
export const startSessionTrace = (host: any, options: SessionTraceOptions): SessionTrace => {
    const file = sessionLogPath(options.dataRoot, options.sessionID)
    let stream: fs.WriteStream | null = null
    try {
        fs.mkdirSync(sessionLogDir(options.dataRoot), {recursive: true})
        stream = fs.createWriteStream(file, {flags: 'a'})
    } catch {
        return emptyTrace(file)
    }
    let broken = false
    stream.on('error', () => {
        broken = true
    })

    const write = (kind: string, data: Record<string, any> = {}) => {
        if (broken || !stream) return
        stream.write(serialize(kind, data))
    }

    write('log.open', {
        trace: TRACE_VERSION,
        sessionID: options.sessionID,
        business: options.business,
        profile: options.profile,
        title: options.title,
        modelID: options.modelID,
        appVersion: options.appVersion || '',
    })

    const controller = new AbortController()
    const pump = (async () => {
        if (typeof host?.events?.subscribe !== 'function') return
        try {
            for await (const event of host.events.subscribe({signal: controller.signal})) {
                if (String(event?.data?.sessionID || '') !== options.sessionID) continue
                write('event', {event})
            }
        } catch {
            // Aborted by close(); a broken stream is reported by the app log instead.
        }
    })()

    return {
        file,
        write,
        async close() {
            controller.abort()
            await Promise.race([pump, new Promise((resolve) => setTimeout(resolve, 2000).unref?.())])
            write('log.close')
            await new Promise<void>((resolve) => {
                if (!stream) return resolve()
                stream.end(() => resolve())
            })
            stream = null
        },
    }
}

/** Drop the log of a removed session so deleted chats do not leave files behind. */
export const removeSessionLog = (dataRoot: string, sessionID: string) => {
    if (!dataRoot || !sessionID) return
    try {
        fs.unlinkSync(sessionLogPath(dataRoot, sessionID))
    } catch {}
}
