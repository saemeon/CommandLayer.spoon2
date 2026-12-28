// The other Spoons that are loaded: each action a Spoon exports in `bindings` is a row that
// runs it, and any plugin or key can call a Spoon's method by name.

"use strict"

function plugin(cl) {
    const spoons = () => cl.host.spoons.list().filter((spoon) => !cl.setting("skip").includes(spoon.name))

    function rows() {
        const made = []
        for (const spoon of spoons()) {
            for (const action of spoon.actions) {
                made.push({
                    kind: "spoonAction", id: `${spoon.name}.${action.name}`, label: `${spoon.name}: ${action.message || action.name}`,
                    description: "Spoon", keywords: [action.name], command: "spoons.run", args: { spoon: spoon.name, action: action.name },
                })
            }
        }
        return made
    }

    function failed(what, error) {
        cl.alert(`${what} failed`)
        cl.log("error", `${what}: ${error}`)
    }

    function run({ spoon, action }) {
        const result = cl.host.spoons.run(spoon, action)
        if (result.error) failed(`${spoon}: ${action}`, result.error)
        else if (!result.found) cl.alert(`There is no action ${action} in the Spoon ${spoon}`)
    }

    /**
     * @param {{ spoon: string, method: string, args?: any[], fallback?: string }} values `fallback`
     *   is what opens when the Spoon is not loaded: a URL, a file or an app's path
     */
    function call({ spoon, method, args, fallback }) {
        const result = cl.host.spoons.call(spoon, method, Array.isArray(args) ? args : [])
        if (result.error) return failed(`${spoon}.${method}()`, result.error)
        if (result.found) return result.value
        if (fallback) return cl.executeCommand("system.open", { target: fallback })
        cl.alert(cl.host.spoons.list().some((each) => each.name === spoon)
            ? `The Spoon ${spoon} has no ${method}()` : `The Spoon ${spoon} is not loaded`)
        return undefined
    }

    return {
        name: "spoons",
        configuration: {
            skip: { type: "array", default: ["CommandLayer"], description: "Spoons whose actions are not offered." },
        },
        commands: [
            { id: "spoons.run", run },
            { id: "spoons.call", run: call },
        ],
        sources: { "spoons.actions": { mode: "list", kinds: ["spoonAction"], pickers: ["root", "spoons"], rows } },
        pickers: [{ name: "spoons", title: "Spoons", prefix: "spoons ", placeholder: "Run an action of a Spoon", empty: "No other Spoon exports actions" }],
    }
}

module.exports = plugin
