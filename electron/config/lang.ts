/**
 * Main-process language config. The translation data itself lives in
 * `lib/i18n` so the agent worker can translate without pulling in IPC modules.
 */
import {ConfigMain} from '../mapi/config/main'
import {defaultLocale, getLocale, setLocale} from '../lib/i18n'

export {defaultLocale, langMessageList, t} from '../lib/i18n'

const readyAsync = async () => {
    setLocale(await ConfigMain.get('lang', defaultLocale))
}

export const ConfigLang = {
    readyAsync,
    getLocale,
}
