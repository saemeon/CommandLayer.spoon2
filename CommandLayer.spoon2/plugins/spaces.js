// The desktops of macOS: a list to go to one, and Mission Control's other actions.

"use strict"

function plugin(cl) {
    const nameOf = (space) => space.fullscreen ? "Fullscreen App" : `Desktop ${space.number ?? "?"}`

    function rows() {
        const windows = new Map(cl.host.windows.list().map((win) => [win.id, win.app]))
        return cl.host.spaces.list().map((space) => {
            const apps = [...new Set(space.windows.map((id) => windows.get(id)).filter(Boolean))]
            return {
                kind: space.fullscreen ? "fullscreenSpace" : "desktop", id: String(space.id), space: space.id,
                label: space.fullscreen && apps.length ? apps.join(", ") : nameOf(space),
                description: [
                    space.fullscreen ? "fullscreen" : apps.slice(0, 4).join(", "), space.screen,
                    space.focused ? "you are here" : space.current && "shown",
                ].filter(Boolean).join(" · "),
                icon: { symbol: space.fullscreen ? "macwindow" : "rectangle.3.group" }, command: "spaces.goTo",
            }
        })
    }

    /** Does what opens Mission Control, and says why when it did not work. */
    async function attempt(what, action) {
        try {
            await action()
        } catch (error) {
            cl.alert(`Could not ${what}: ${error?.message ?? error}`)
        }
    }

    // `space` is a row, or a desktop's number from a keybinding.
    async function goTo({ space }) {
        const id = space?.space ?? cl.host.spaces.list().find((each) => each.number === Number(space))?.id
        if (id === undefined) cl.alert(`There is no Desktop ${space}`)
        else await attempt("go to it", () => cl.host.spaces.goTo(id))
    }

    // The one beside the space with the keyboard, on the same screen; after the last comes the first.
    async function step(by) {
        const all = cl.host.spaces.list()
        const here = all.find((each) => each.focused)
        const beside = all.filter((each) => each.screenId === here?.screenId)
        if (!here || beside.length < 2) { cl.alert("This screen has only one desktop"); return }
        const next = beside[(beside.indexOf(here) + by + beside.length) % beside.length]
        await attempt("go to it", () => cl.host.spaces.goTo(next.id))
    }

    const space = (kind) => ({ space: { kind, pick: "spaces", placeholder: "Which desktop", empty: "No desktops" } })

    return {
        name: "spaces", displayName: "Spaces",
        description: "Lists the desktops and fullscreen apps of each screen and goes to the one you pick. Adds and removes desktops. macOS allows this only through Mission Control, which opens for a moment.",
        commands: [
            { id: "spaces.goTo", title: "Go to Desktop…", category: "Spaces", keywords: ["workspace"], icon: { symbol: "rectangle.3.group" }, args: space(["desktop", "fullscreenSpace"]), run: goTo },
            { id: "spaces.next", title: "Next Desktop", category: "Spaces", keywords: ["workspace"], icon: { symbol: "chevron.right" }, run: () => step(1) },
            { id: "spaces.previous", title: "Previous Desktop", category: "Spaces", keywords: ["workspace"], icon: { symbol: "chevron.left" }, run: () => step(-1) },
            { id: "spaces.add", title: "Add Desktop", category: "Spaces", icon: { symbol: "plus" }, run: () => attempt("add a desktop", () => cl.host.spaces.add()) },
            { id: "spaces.remove", title: "Remove Desktop…", category: "Spaces", icon: { symbol: "trash" }, args: space("desktop"), run: ({ space: row }) => attempt(`remove ${row.label}`, () => cl.host.spaces.remove(row.space)) },
            { id: "spaces.missionControl", title: "Mission Control", category: "Spaces", icon: { symbol: "macwindow.on.rectangle" }, run: () => cl.host.spaces.missionControl() },
            { id: "spaces.appExpose", title: "App Exposé", category: "Spaces", icon: { symbol: "macwindow.on.rectangle" }, run: () => cl.host.spaces.appExpose() },
            { id: "spaces.showDesktop", title: "Show Desktop", category: "Spaces", icon: { symbol: "macwindow" }, run: () => cl.host.spaces.showDesktop() },
        ],
        sources: {
            spaces: { mode: "list", kinds: ["desktop", "fullscreenSpace"], pickers: ["spaces"], rows },
        },
        pickers: [{ name: "spaces", description: "The desktops and fullscreen apps of every screen, to go to one.", title: "Spaces", prefix: "spaces ", placeholder: "Desktops", empty: "No desktops", order: "given" }],
    }
}

module.exports = plugin
