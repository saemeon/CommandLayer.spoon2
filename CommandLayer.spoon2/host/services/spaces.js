// The desktops and fullscreen apps of each screen, as plain data, and what can be done to one by its id.
// Going to, adding and removing one opens Mission Control for a moment: macOS has no direct way.

"use strict"

/**
 * Describes a space as plain data.
 * @param {HSSpace} space
 * @returns {{ id: number, number: number | null, fullscreen: boolean, screen: string, screenId: number | null, current: boolean, focused: boolean, windows: number[] }}
 *   `number` as Mission Control counts, `null` for a fullscreen app; `current` is shown on its screen,
 *   `focused` has the keyboard; `windows` are ids
 */
const describe = (space) => ({
    id: space.id, number: space.desktopNumber, fullscreen: space.type === "fullscreen", screen: space.screen?.name ?? "", screenId: space.screen?.id ?? null,
    current: space.isCurrent, focused: space.isFocused, windows: space.windowIDs(),
})

const known = (id) => {
    const space = hs.screen.spaceForID(id)
    if (!space) throw new Error("it is no longer there")
    return space
}

// Each rejects with the reason when macOS did not do it.
module.exports = () => ({
    spaces: {
        list: () => hs.screen.allSpaces().map(describe),
        goTo: async (id) => { await known(id).goto() },
        remove: async (id) => { await known(id).remove() },
        // On the screen with the keyboard.
        async add() {
            const screen = hs.screen.main()
            if (!screen) throw new Error("there is no screen")
            return describe(await screen.addSpace())
        },
        missionControl: () => hs.screen.toggleMissionControl(),
        appExpose: () => hs.screen.toggleAppExpose(),
        showDesktop: () => hs.screen.toggleShowDesktop(),
    },
})
