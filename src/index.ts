import { NgModule } from '@angular/core'
import TabbyCoreModule, { ConfigProvider, HotkeyProvider } from 'tabby-core'
import { TerminalDecorator } from 'tabby-terminal'

import { HintsDecorator } from './decorator'
import { HintsConfigProvider } from './config'
import { HintsHotkeyProvider } from './hotkeys'

@NgModule({
    imports: [
        TabbyCoreModule,
    ],
    providers: [
        { provide: TerminalDecorator, useClass: HintsDecorator, multi: true },
        { provide: ConfigProvider, useClass: HintsConfigProvider, multi: true },
        { provide: HotkeyProvider, useClass: HintsHotkeyProvider, multi: true },
    ],
})
export default class HintsModule { }
