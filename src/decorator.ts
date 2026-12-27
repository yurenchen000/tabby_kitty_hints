import { Injectable } from '@angular/core'
import { Subscription } from 'rxjs'
import { AppService, BaseTabComponent, HotkeysService, SplitTabComponent } from 'tabby-core'
import { TerminalDecorator, BaseTerminalTabComponent, XTermFrontend } from 'tabby-terminal'
import { HintsOverlay } from './overlay'

@Injectable()
export class HintsDecorator extends TerminalDecorator {
    private overlay: HintsOverlay | null = null
    private overlayTab: BaseTerminalTabComponent<any> | null = null
    private hotkeySub: Subscription | null = null

    constructor (
        private app: AppService,
        private hotkeys: HotkeysService,
    ) {
        super()
        this.hotkeySub = this.hotkeys.hotkey$.subscribe(hotkey => {
            if (hotkey === 'toggle-hints') {
                this.toggle()
            }
        })
    }

    attach (tab: BaseTerminalTabComponent<any>): void {
        // overlay is created lazily on hotkey press
    }

    detach (tab: BaseTerminalTabComponent<any>): void {
        if (this.overlayTab === tab) {
            this.overlay?.close()
            this.overlay = null
            this.overlayTab = null
        }
        super.detach(tab)
    }

    private toggle (): void {
        if (this.overlay?.isOpen) {
            this.overlay.close()
            this.overlay = null
            this.overlayTab = null
            return
        }
        const active = this.app.activeTab
        let tab: BaseTabComponent | null = active
        if (tab instanceof SplitTabComponent) {
            tab = tab.getFocusedTab() ?? tab.getAllTabs().find(t => t instanceof BaseTerminalTabComponent) ?? null
        }
        if (!(tab instanceof BaseTerminalTabComponent)) {
            return
        }
        if (!(tab.frontend instanceof XTermFrontend)) {
            return
        }
        this.overlayTab = tab
        this.overlay = new HintsOverlay(tab)
        this.overlay.show()
    }
}
