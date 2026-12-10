import {ipcRenderer} from 'electron'
import type {CliLinkResult, CliLinkStatus} from './main'

const status = async (): Promise<CliLinkStatus> => {
    return ipcRenderer.invoke('cli:status')
}

const install = async (): Promise<CliLinkResult> => {
    return ipcRenderer.invoke('cli:install')
}

const uninstall = async (): Promise<CliLinkResult> => {
    return ipcRenderer.invoke('cli:uninstall')
}

export default {
    status,
    install,
    uninstall,
}
