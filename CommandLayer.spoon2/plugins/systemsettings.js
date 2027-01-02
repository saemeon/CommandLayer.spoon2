/**
 * ```launcher
 * # A page of System Settings is found by its name
 * type system settings
 * press return
 * type screen
 * ```
 *
 * ## Changelog
 *
 * - 0.1.1 (2027-01-02): The pages for the battery and for headphones have names that people know.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `systemSettingsPane` (with `url`).
 * - `systemsettings.openPane`, `systemsettings.copyUrl` with `{ pane }`.
 */

// The panes of System Settings, read off the machine: Apple renames them between releases.

"use strict"

// JavaScript for Automation, because it reads some 300 property lists in one process.
// The old /System/Library/PreferencePanes is not read: several bundles there are empty stubs.
const SCAN = `ObjC.import("Foundation")
function run() {
  const root = "/System/Library/ExtensionKit/Extensions/"
  const read = (path) => $.NSDictionary.dictionaryWithContentsOfFile(path)
  const get = (dictionary, key) => dictionary.isNil() ? dictionary : dictionary.objectForKey(key)
  const text = (dictionary, key) => { const value = get(dictionary, key); return value.isNil() ? null : ObjC.unwrap(value) }
  const found = []
  for (const name of ObjC.deepUnwrap($.NSFileManager.defaultManager.contentsOfDirectoryAtPathError(root, null)) || []) {
    if (!name.endsWith(".appex")) continue
    const contents = root + name + "/Contents/"
    const info = read(contents + "Info.plist")
    if (text(get(info, "EXAppExtensionAttributes"), "EXExtensionPointIdentifier") !== "com.apple.Settings.extension.ui") continue
    found.push({
      id: text(info, "CFBundleIdentifier"),
      localisedName: text(get(read(contents + "Resources/InfoPlist.loctable"), "en"), "CFBundleDisplayName"),
      displayName: text(info, "CFBundleDisplayName"),
      bundleName: text(info, "CFBundleName"),
    })
  }
  return JSON.stringify(found)
}`

// SF Symbols by bundle id. A pane that is not here gets the gear.
const SYMBOLS = {
    "com.apple.AirDrop-Handoff-Settings.extension": "dot.radiowaves.left.and.right",
    "com.apple.Accessibility-Settings.extension": "accessibility",
    "com.apple.Appearance-Settings.extension": "circle.lefthalf.filled",
    "com.apple.Battery-Settings.extension": "battery.100",
    "com.apple.BluetoothSettings": "wave.3.right",
    "com.apple.CD-DVD-Settings.extension": "opticaldisc",
    "com.apple.ClassKit-Settings.extension": "chart.bar",
    "com.apple.Classroom-Settings.extension": "graduationcap",
    "com.apple.ControlCenter-Settings.extension": "menubar.rectangle",
    "com.apple.Coverage-Settings.extension": "checkmark.shield",
    "com.apple.Date-Time-Settings.extension": "clock",
    "com.apple.Desktop-Settings.extension": "dock.rectangle",
    "com.apple.Displays-Settings.extension": "display",
    "com.apple.Family-Settings.extension": "person.3",
    "com.apple.Focus-Settings.extension": "moon",
    "com.apple.FollowUpSettings.FollowUpSettingsExtension": "bell.badge",
    "com.apple.Game-Center-Settings.extension": "trophy",
    "com.apple.Game-Controller-Settings.extension": "gamecontroller",
    "com.apple.HeadphoneSettings": "headphones",
    "com.apple.Home.PrivacySettingsExtension": "house",
    "com.apple.Internet-Accounts-Settings.extension": "at",
    "com.apple.Keyboard-Settings.extension": "keyboard",
    "com.apple.Localization-Settings.extension": "globe",
    "com.apple.Lock-Screen-Settings.extension": "lock",
    "com.apple.LoginItems-Settings.extension": "list.bullet",
    "com.apple.Mouse-Settings.extension": "computermouse",
    "com.apple.Network-Settings.extension": "network",
    "com.apple.NetworkExtensionSettingsUI.NESettingsUIExtension": "lock.shield",
    "com.apple.Notifications-Settings.extension": "bell",
    "com.apple.Print-Scan-Settings.extension": "printer",
    "com.apple.Profiles-Settings.extension": "checkmark.seal",
    "com.apple.Screen-Time-Settings.extension": "hourglass",
    "com.apple.SecurityImprovements-Settings.extension": "shield",
    "com.apple.Sharing-Settings.extension": "person.2",
    "com.apple.Siri-Settings.extension": "mic",
    "com.apple.Software-Update-Settings.extension": "arrow.triangle.2.circlepath",
    "com.apple.Sound-Settings.extension": "speaker.wave.2",
    "com.apple.Spotlight-Settings.extension": "magnifyingglass",
    "com.apple.Startup-Disk-Settings.extension": "externaldrive",
    "com.apple.SystemProfiler.AboutExtension": "info.circle",
    "com.apple.Time-Machine-Settings.extension": "clock.arrow.circlepath",
    "com.apple.Touch-ID-Settings.extension": "touchid",
    "com.apple.Trackpad-Settings.extension": "rectangle.and.hand.point.up.left",
    "com.apple.Transfer-Reset-Settings.extension": "arrow.counterclockwise",
    "com.apple.Users-Groups-Settings.extension": "person.crop.circle",
    "com.apple.WalletSettingsExtension": "creditcard",
    "com.apple.Wallpaper-Settings.extension": "photo",
    "com.apple.settings.PrivacySecurity.extension": "hand.raised",
    "com.apple.settings.Storage": "internaldrive",
    "com.apple.systempreferences.AppleIDSettings": "person.crop.circle.fill",
    "com.apple.systempreferences.GeneralSettings": "gear",
    "com.apple.wifi-settings-extension": "wifi",
}

// The name of a program and not of a page, such as PowerPreferences for Battery.
const BUILD_NAME = /^[A-Z][a-z]+[A-Z]\w*(?:Preferences|Settings|Extension)$|^[A-Z][a-z]+Preferences$/
/** A pane with a build name only is named after its id, com.apple.Battery-Settings.extension. */
const readable = (name, id) => BUILD_NAME.test(name) ? /^com\.apple\.([A-Z][\w-]*?)-?Settings/.exec(id)?.[1].replaceAll("-", " ") ?? name : name

const isText = (value) => typeof value === "string" && value !== ""

/**
 * Reads what the scan prints. The name is the one System Settings shows, which is the
 * localised one where the bundle has it: the others can be build names.
 * @param {string} stdout
 * @returns {{ id: string, name: string }[]} Sorted by name, each pane once
 */
function parsePanes(stdout) {
    /** @type {Map<string, { id: string, name: string }>} */
    const panes = new Map()
    for (const { id, localisedName, displayName, bundleName } of JSON.parse(stdout)) {
        const name = [localisedName, displayName, bundleName].find(isText)
        if (isText(id) && name && !panes.has(id)) panes.set(id, { id, name: readable(name, id) })
    }
    return [...panes.values()].sort((a, b) => a.name.localeCompare(b.name))
}

// Apple writes "Wi‑Fi" and "Apple Pay" with characters nobody types.
const typeable = (name) => name.replace(/\u2011/g, "-").replace(/\u00a0/g, " ")

function row({ id, name }) {
    const typed = typeable(name)
    const item = { kind: "systemSettingsPane", id, url: `x-apple.systempreferences:${id}`, label: name }
    return {
        ...item, args: { pane: item }, description: "System Settings",
        keywords: typed === name ? [] : [typed], icon: { symbol: SYMBOLS[id] ?? "gear" }, command: "systemsettings.openPane",
    }
}

function plugin(cl) {
    /** @type {Promise<any[]> | null} */
    let scan = null

    async function read() {
        const result = await cl.exec("/usr/bin/osascript", ["-l", "JavaScript", "-e", SCAN])
        try {
            if (result.code !== 0) throw new Error(result.stderr)
            return parsePanes(result.stdout).map(row)
        } catch (error) {
            cl.log("error", `scan: ${error.message}`)
            // The next open tries again.
            scan = null
            return []
        }
    }

    /** @type {any[] | null} */
    let kept = null

    // One scan per start: only a macOS update changes the folder, and an update restarts the Mac.
    function rows() {
        if (kept) return kept
        scan ??= read().then((found) => {
            if (found.length > 0) kept = found
            return found
        })
        return scan
    }

    const pane = { kind: "systemSettingsPane", pick: "systemsettings", placeholder: "Which pane", empty: "No panes" }

    // Runs a command with the pane's URL; a key can name a pane that has none.
    const withUrl = (use) => ({ pane: item }) => {
        if (isText(item?.url)) return use(item)
        cl.alert("System Settings: there is no pane to use")
        return undefined
    }

    return {
        name: "systemsettings", displayName: "System Settings", version: "0.1.1",
        description: "Opens a page of macOS System Settings, or copies its link.",
        categories: ["The Mac"],
        commands: [
            {
                id: "systemsettings.openPane", title: "Open Pane", category: "System Settings", icon: { symbol: "gear" }, palette: false, args: { pane },
                run: withUrl((item) => cl.executeCommand("system.open", { target: item.url, title: item.label })),
            },
            {
                id: "systemsettings.copyUrl", title: "Copy URL", category: "System Settings", icon: { symbol: "link" }, args: { pane },
                run: withUrl((item) => cl.executeCommand("system.copy", { text: item.url })),
            },
        ],
        sources: { systemsettings: { mode: "list", kinds: ["systemSettingsPane"], pickers: ["root", "systemsettings"], rows } },
        pickers: [{ name: "systemsettings", description: "The pages of macOS System Settings.", title: "System Settings", placeholder: "Open a pane of System Settings", empty: "No panes" }],
    }
}

module.exports = Object.assign(plugin, { parsePanes })
