/**
 * ```launcher
 * # The keyboard layout is changed from a list
 * type keyboard layout
 * press return
 * press down
 * ```
 *
 * ## For keys and plugins of your own
 *
 * - `layouts.select` with `{ layout }` (its name), `layouts.next`.
 */

// The keyboard layouts and input methods of this Mac: a pick switches to one.

"use strict"

module.exports = (cl) => {
    const list = () => cl.host.layouts.list()

    function select(layout) {
        if (!layout) cl.alert("No such keyboard layout")
        else if (cl.host.layouts.select(layout)) cl.alert(layout.name)
        else cl.alert(`Could not switch to ${layout.name}`)
    }

    function next() {
        const all = list()
        if (all.length < 2) cl.alert("There is only one keyboard layout. Add others in System Settings, Keyboard.")
        else select(all[(all.findIndex((each) => each.current) + 1) % all.length])
    }

    return {
        name: "layouts", displayName: "Keyboard Layouts", version: "0.1.0",
        description: "Switches the keyboard layout or the input method. Lists those that are switched on in System Settings, Keyboard.",
        categories: ["The Mac"],
        commands: [
            {
                id: "layouts.select", title: "Change Keyboard Layout…", category: "Keyboard", keywords: ["input source", "language"], icon: { symbol: "keyboard" },
                args: { layout: { placeholder: "Which keyboard layout", options: () => list().map(({ name, current }) => ({ label: name, value: name, key: name, description: current ? "Current" : undefined })) } },
                run: ({ layout }) => select(list().find(({ name }) => name === layout)),
            },
            { id: "layouts.next", title: "Next Keyboard Layout", category: "Keyboard", icon: { symbol: "keyboard" }, run: next },
        ],
    }
}
