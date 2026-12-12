import {exposeContext} from './util'
import {AppEnv} from './env'

import config from './config/render'
import log from './log/render'
import app from './app/render'
import storage from './storage/render'
import db from './db/render'
import file from './file/render'
import event from './event/render'
import ui from './ui/render'
import updater from './updater/render'
import statistics from './statistics/render'
import user from './user/render'
import misc from './misc/render'

import adb from './adb/render'
import tray from './tray/render'
import scrcpy from './scrcpy/render'
import serve from './serve/render'
import power from './power/render'
import task from './task/render'
import project from './project/render'
import history from './history/render'
import pyenv from './pyenv/render'
import cli from './cli/render'

import opencodeAgent from './opencode-agent/render'

export const MAPI = {
    init(env: typeof AppEnv = null) {
        if (!env) {
            // expose context
            exposeContext('$mapi', {
                app,
                log,
                config,
                storage,
                db,
                file,
                event,
                ui,
                updater,
                statistics,
                user,
                misc,

                adb,
                tray,
                scrcpy,
                serve,
                power,
                task,
                project,
                history,
                pyenv,
                cli,
                
                opencodeAgent,
            })
            db.init()
            event.init()
            ui.init()
        } else {
            // init context
            AppEnv.appRoot = env.appRoot
            AppEnv.appData = env.appData
            AppEnv.userData = env.userData
            AppEnv.dataRoot = env.dataRoot
            AppEnv.dataRootDefault = env.dataRootDefault
            AppEnv.dataRootIsDefault = env.dataRootIsDefault
            AppEnv.isInit = true
        }
    },
}
