// One item in the menu bar, with a menu that is made each time it opens.

"use strict"

const NAME = "CommandLayer"

module.exports = () => {
    /** @type {HSMenuBarItem | null} */
    let item = null
    return {
        menubar: {
            /**
             * Shows the item, or changes the one that is there.
             * @param {{ symbol: string, tooltip: string, entries: () => { title: string, run?: () => void }[] }} menu
             *   `symbol` is an SF Symbol. An entry titled `-` is a line
             */
            show({ symbol, tooltip, entries }) {
                item ??= hs.menubar.create(true, NAME)
                const image = HSImage.fromSymbol(symbol)
                // A template takes the menu bar's colour, light or dark.
                if (image) image.template = true
                item.setIcon(image)
                item.setTooltip(tooltip)
                item.setMenu(() => entries().map(({ title, run }) => ({ title, fn: run })))
                item.show()
            },
            hide() { item?.hide() },
        },
    }
}
