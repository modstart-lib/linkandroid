/**
 * Copy / open the jsonl trace of one agent session.
 * Chat pages only know the OpenCode session id, so the main process resolves the path.
 */
import {t} from '../../lang'
import {Dialog} from '../../lib/dialog'

export type AgentSessionLogInfo = {path: string; dir: string; exists: boolean}

export const loadAgentSessionLog = async (opencodeSessionId?: string): Promise<AgentSessionLogInfo> => {
    return window.$mapi.opencodeAgent.sessionLog({opencodeSessionId: opencodeSessionId || ''})
}

/**
 * Copy the session's own jsonl file. A session that never ran (or whose log is
 * gone) falls back to the log directory, so the button always copies something.
 */
export const copyAgentSessionLog = async (opencodeSessionId?: string) => {
    try {
        const info = await loadAgentSessionLog(opencodeSessionId)
        const file = info?.exists ? info.path : ''
        const target = file || info?.dir || ''
        if (!target) throw new Error(t('chat.logPathMissing'))
        await window.$mapi.app.setClipboardText(target)
        Dialog.tipSuccess(t(file ? 'chat.logPathCopied' : 'chat.logDirCopied'))
    } catch (error: any) {
        Dialog.tipError(t('chat.logPathFailed', {error: String(error?.message || error)}))
    }
}

export const openAgentSessionLogDir = async (opencodeSessionId?: string) => {
    try {
        const info = await loadAgentSessionLog(opencodeSessionId)
        if (info?.dir) await window.$mapi.app.openPath(info.dir)
    } catch (error: any) {
        Dialog.tipError(t('chat.logPathFailed', {error: String(error?.message || error)}))
    }
}
