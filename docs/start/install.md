# Install and permissions

The launcher runs in Hammerspoon 2 and needs macOS 26. This is an early version.

## Install

1. Install [Hammerspoon 2](https://github.com/Hammerspoon/Hammerspoon2).
2. Put this into `~/.config/Hammerspoon2/init.js`:

    ```js
    hs.spoons.use("CommandLayer", {
        source: "saemeon/CommandLayer.spoon2",
        start: true,
    })
    ```

3. Reload Hammerspoon.
4. Press `alt+space`, type a few letters, and press return.

That is all the launcher needs. Three other Spoons are recommended with it, for a nicer list, voice and screen effects. With them, `init.js` has this instead:

```js
hs.spoons.use("RichChooser", { source: "saemeon/Spoons2" }) // nicer looking chooser
hs.spoons.use("VoiceInput", { source: "saemeon/Spoons2" }) // control the launcher by voice: ctrl+alt+v (experimental)
hs.spoons.use("ScreenEffects", { source: "saemeon/Spoons2" }) // screen effects like confetti and fireworks
hs.spoons.use("CommandLayer", {
    source: "saemeon/CommandLayer.spoon2",
    start: true,
})
```

[More Spoons](../extensions/spoons.md#other-spoons) can be added in the same way, at any time.

## The start page

The start page opens by itself once, on the very first start. It shows the permissions, the programs that are missing and the plugins you can switch on. "Welcome" opens it again.

## Permissions

macOS asks for most of these when a feature first needs them. It never asks for Full Disk Access: switch that on in System Settings, Privacy & Security.

- The control of other apps: their windows and menu items, the notifications on screen, and keys sent to an app. Its name depends on your macOS:
    - **System & App Protection Override** from macOS 27.3 on. There, "Accessibility" is a setting of its own for assistive technology, and the launcher does not need it. You can allow single apps only; the launcher then controls those and no others. What you allowed before 27.3 stays allowed.
    - **Device Control and Data Access** in macOS 27.0 to 27.2.
    - **Accessibility** in older versions.
- **Automation**, per app: the browser (tabs), Finder, Terminal, Notes, Calendar, and System Events (restart, shut down, log out, dark mode).
- **Files & Folders**, per folder: Downloads, Documents, Desktop and other disks, for the lists of files. A list [says so](https://saemeon.github.io/CommandLayer.spoon2/plugin-files.html#when-macos-guards-a-folder) when a folder is not allowed.
- **Full Disk Access**: only for the browser's bookmarks and history.
- **Data from other apps**: only for [what you copied before](https://saemeon.github.io/CommandLayer.spoon2/plugin-maccy.html), which Maccy keeps.
- **Calendars** and **Reminders**: only for your events, and to list, add and complete reminders.
- For a Spoon: the **Microphone** (VoiceInput), **Screen Recording** (TextCapture), the **Local Network** (WiiM), and **Notifications** (Timers), which you give in Hammerspoon's settings. Without it a timer only plays its sound.

## Programs

Some plugins call a program, such as ripgrep or `gh`. While it is missing, their commands are at the end of the list and say what they need. Pick one to see how to install it.
