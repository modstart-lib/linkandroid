import {devProResolve, extraResolveBin, extraResolveWithPlatform, isDev, resolveAdbBin} from '../../lib/env'
import {Apps} from '../app'
import {Log} from '../log'

// Shared scrcpy process bootstrap; kept free of adb imports so the recorder can
// reuse it without creating a module cycle with adb/render.
export const getBinPath = async (): Promise<string> => {
    // Dev mode: try pro project scrcpy binary first
    const proBinary = devProResolve('x/app/scrcpy')
    if (proBinary) return proBinary
    return extraResolveBin('scrcpy/scrcpy')
}

export const spawnShell = async (
    args: string[],
    option: {
        stdout?: (data: string, process: any) => void
        stderr?: (data: string, process: any) => void
        success?: (process: any) => void
        error?: (msg: string, exitCode: number, process: any) => void
        cwd?: string
        outputEncoding?: string
        env?: Record<string, any>
        maxLogLines?: number
        successExitCodes?: number[]
    } | null = null,
) => {
    option = Object.assign(
        {
            env: {},
            args: [],
            maxLogLines: 0,
        },
        option,
    )

    // Resolve binary path
    let binary: string

    if (isDev) {
        const proBinary = devProResolve('x/app/scrcpy')
        if (proBinary) binary = proBinary
    }
    if (!binary) {
        binary = await getBinPath()
    }
    option.env['ADB'] = resolveAdbBin()
    option.env['SCRCPY_FONT_PATH'] = extraResolveWithPlatform('scrcpy/font.ttf')
    option.env['SCRCPY_ICON_ROOT_PATH'] = extraResolveWithPlatform('scrcpy')

    // Resolve SCRCPY_SERVER_PATH: try pro project first in dev mode
    option.env['SCRCPY_SERVER_PATH'] =
        devProResolve('x/server/scrcpy-server') || extraResolveWithPlatform('scrcpy/scrcpy-server')

    Log.info('Scrcpy.spawnShell', [binary, ...args].join(' '))
    return await Apps.spawnShell([binary, ...args], {
        ...option,
        shell: false,
    })
}
