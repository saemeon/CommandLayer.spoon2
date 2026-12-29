// The launcher in the right-click menu of other apps: two macOS Quick Actions, one for text and one
// for files. Each only opens an address of Hammerspoon; the launcher then reads what is selected.

"use strict"

const NAMES = { text: "Command Layer…", files: "Command Layer for Files…" }
const TYPES = {
    text: { send: "<key>NSSendTypes</key><array><string>public.utf8-plain-text</string></array>", input: "com.apple.Automator.text" },
    files: { send: "<key>NSRequiredContext</key><dict><key>NSApplicationIdentifier</key><string>com.apple.finder</string></dict><key>NSSendFileTypes</key><array><string>public.item</string></array>", input: "com.apple.Automator.fileSystemObject" },
}
const plist = (body) => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>${body}</dict></plist>
`

/**
 * The two files of a Quick Action.
 * @param {"text" | "files"} kind
 * @param {string} event The Hammerspoon URL event it opens
 */
function filesOf(kind, event) {
    const { send, input } = TYPES[kind]
    const strings = "<dict><key>Container</key><string>List</string><key>Types</key><array><string>com.apple.cocoa.string</string></array></dict>"
    return {
        "Info.plist": plist(`<key>NSServices</key><array><dict><key>NSMenuItem</key><dict><key>default</key><string>${NAMES[kind]}</string></dict><key>NSMessage</key><string>runWorkflowAsService</string>${send}</dict></array>`),
        "document.wflow": plist(`<key>AMApplicationBuild</key><string>534</string><key>AMApplicationVersion</key><string>2.10</string><key>AMDocumentVersion</key><string>2</string>
<key>actions</key><array><dict><key>action</key><dict>
<key>ActionBundlePath</key><string>/System/Library/Automator/Run Shell Script.action</string><key>ActionName</key><string>Run Shell Script</string>
<key>ActionParameters</key><dict><key>CheckedForUserDefaultShell</key><true/><key>COMMAND_STRING</key><string>/usr/bin/open -g 'hammerspoon2://${event}'</string><key>inputMethod</key><integer>1</integer><key>shell</key><string>/bin/zsh</string><key>source</key><string></string></dict>
<key>AMAccepts</key>${strings}<key>AMProvides</key>${strings}<key>AMActionVersion</key><string>2.0.3</string>
<key>BundleIdentifier</key><string>com.apple.RunShellScript</string><key>CFBundleVersion</key><string>2.0.3</string><key>Class Name</key><string>RunShellScriptAction</string>
<key>InputUUID</key><string>71F3911C-0BA7-4ED1-85F3-AF67BD379001</string><key>OutputUUID</key><string>679A958F-C26A-4633-B73B-060F57949002</string><key>UUID</key><string>F51F156C-0884-4CCC-924E-EAC7E0529003</string>
</dict></dict></array><key>connectors</key><dict/>
<key>workflowMetaData</key><dict><key>serviceInputTypeIdentifier</key><string>${input}</string><key>serviceOutputTypeIdentifier</key><string>com.apple.Automator.nothing</string><key>serviceProcessesInput</key><integer>0</integer><key>workflowTypeIdentifier</key><string>com.apple.Automator.servicesMenu</string></dict>`),
    }
}

const service = (host) => ({
    quickActions: {
        /**
         * @param {string} event
         * @returns {string | null} What went wrong, or null
         */
        add(event) {
            for (const kind of /** @type {const} */ (["text", "files"])) {
                const folder = `${host.home}/Library/Services/${NAMES[kind].replace("…", "")}.workflow/Contents`
                if (!hs.fs.isDirectory(folder) && !hs.fs.mkdir(folder)) return `Could not make ${folder}`
                for (const [name, text] of Object.entries(filesOf(kind, event))) if (!hs.fs.write(`${folder}/${name}`, text)) return `Could not write ${folder}/${name}`
            }
            // macOS looks for new ones by itself too, only later.
            host.exec("/System/Library/CoreServices/pbs", ["-update"])
            return null
        },
    },
})
module.exports = Object.assign(service, { filesOf })
