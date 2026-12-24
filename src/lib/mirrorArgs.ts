export const KEYBOARD_MODES = ['sdk', 'uhid', 'aoa', 'disabled'] as const

export type MirrorWindowKeyboardSetting = {
    keyboardMode?: string
    windowWidth?: string
    windowHeight?: string
    windowX?: string
    windowY?: string
}

const parseIntegerInRange = (value: unknown, min: number, max: number): number | null => {
    const text = String(value ?? '').trim()
    if (!/^-?\d+$/.test(text)) {
        return null
    }
    const num = Number(text)
    if (!Number.isInteger(num) || num < min || num > max) {
        return null
    }
    return num
}

export const normalizeKeyboardMode = (value: unknown): string => {
    const mode = String(value ?? '')
        .trim()
        .toLowerCase()
    return (KEYBOARD_MODES as readonly string[]).includes(mode) ? mode : ''
}

export const hasInvalidWindowSetting = (setting?: MirrorWindowKeyboardSetting): boolean => {
    if (!setting) {
        return false
    }
    const optionalInvalid = (value: unknown, parse: (v: unknown) => number | null) => {
        const text = String(value ?? '').trim()
        return text !== '' && parse(text) === null
    }
    return (
        optionalInvalid(setting.windowWidth, (v) => parseIntegerInRange(v, 1, 65535)) ||
        optionalInvalid(setting.windowHeight, (v) => parseIntegerInRange(v, 1, 65535)) ||
        optionalInvalid(setting.windowX, (v) => parseIntegerInRange(v, -32767, 32767)) ||
        optionalInvalid(setting.windowY, (v) => parseIntegerInRange(v, -32767, 32767))
    )
}

export const buildWindowAndKeyboardArgs = (setting?: MirrorWindowKeyboardSetting): string[] => {
    if (!setting) {
        return []
    }
    const args: string[] = []
    const keyboardMode = normalizeKeyboardMode(setting.keyboardMode)
    if (keyboardMode) {
        args.push(`--keyboard=${keyboardMode}`)
    }
    const windowWidth = parseIntegerInRange(setting.windowWidth, 1, 65535)
    if (windowWidth !== null) {
        args.push(`--window-width=${windowWidth}`)
    }
    const windowHeight = parseIntegerInRange(setting.windowHeight, 1, 65535)
    if (windowHeight !== null) {
        args.push(`--window-height=${windowHeight}`)
    }
    const windowX = parseIntegerInRange(setting.windowX, -32767, 32767)
    if (windowX !== null) {
        args.push(`--window-x=${windowX}`)
    }
    const windowY = parseIntegerInRange(setting.windowY, -32767, 32767)
    if (windowY !== null) {
        args.push(`--window-y=${windowY}`)
    }
    return args
}
