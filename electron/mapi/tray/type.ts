/**
 * One phone row shown in the tray (menu bar) list. The renderer owns the device
 * state, so it pushes a snapshot to the main process whenever something visible
 * changes (list, connection status, mirror status).
 */
export type TrayDevice = {
    id: string
    name: string
    connected: boolean
    // Main mirror (screen) is running for this phone
    mirroring: boolean
    // App / camera mirror is running, opening another mirror would fight for the encoder
    busy: boolean
}
