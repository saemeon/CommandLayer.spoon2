/**
 * ## For keys and plugins of your own
 *
 * - `fortune.show`.
 */

// A short saying of the old Unix program fortune.

"use strict"

module.exports = (cl) => ({
    name: "fortune", displayName: "Fortune", version: "0.1.0",
    description: "Shows a short random saying from the program fortune.",
    categories: ["Your Own Entries"],
    links: { fortune: "https://github.com/shlomif/fortune-mod" },
    requires: ["fortuneInstalled"],
    context: { fortuneInstalled: { title: "fortune", instant: true, get: () => cl.host.hasProgram("fortune"), hint: "brew install fortune" } },
    configurationDefaults: { "fortune.enabled": false },
    commands: [{
        id: "fortune.show", title: "Fortune", category: "Fun", icon: { symbol: "sparkles" },
        run: async () => {
            const { code, stdout } = await cl.exec("fortune", ["-s"])
            cl.alert(code === 0 && stdout.trim() ? stdout.trim().replace(/\t/g, " ") : "fortune is not installed (brew install fortune)")
        },
    }],
})
