import { ConfigProvider } from 'tabby-core'

export class HintsConfigProvider extends ConfigProvider {
    defaults = {
        hotkeys: {
            'toggle-hints': ['Ctrl-Shift-P'],
        },
    }
}
