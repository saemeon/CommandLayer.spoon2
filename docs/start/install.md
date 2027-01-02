# Install and permissions

The launcher runs in Hammerspoon 2, a free app that automates macOS with JavaScript. You need macOS 26 or later. This is an early version of the launcher.

## Install

1. Install [Hammerspoon 2](https://github.com/Hammerspoon/Hammerspoon2) and open it once.
2. Open the file `~/.config/Hammerspoon2/init.js` in a text editor, or make it if it is not there. In Finder, `cmd+shift+g` goes to the folder `~/.config/Hammerspoon2`, which is hidden otherwise. Put this into the file:

    ```js
    hs.spoons.use("CommandLayer", {
        source: "saemeon/CommandLayer.spoon2",
        start: true,
    })
    ```

3. Quit Hammerspoon 2 and open it again. This loads the file. After a later change, run `Hammerspoon: Reload` in the launcher.
4. Press `alt+space`, type a few letters, and press `return`.

If nothing happens, click Hammerspoon's icon in the Dock. Its console says what went wrong. Another app may also use `alt+space`: [give the launcher another key](../configure/keys.md). [Something does not work](problems.md) has more to check.

The launcher needs nothing else. We recommend three other Spoons with it. A Spoon is a package for Hammerspoon. These add a list with themes, voice and screen effects:

```js
hs.spoons.use("RichChooser", { source: "saemeon/Spoons2" }) // a list with themes and a grid
hs.spoons.use("VoiceInput", { source: "saemeon/Spoons2" }) // control the launcher by voice: ctrl+alt+v (experimental)
hs.spoons.use("ScreenEffects", { source: "saemeon/Spoons2" }) // screen effects like confetti and fireworks
hs.spoons.use("CommandLayer", {
    source: "saemeon/CommandLayer.spoon2",
    start: true,
})
```

Voice also needs the microphone and Apple's command line tools. To install these, run `xcode-select --install` in a terminal.

[Add more Spoons](../extensions/spoons.md#load-a-spoon) in the same way, with a line for each.

## The start page

The start page opens by itself once, on the very first start. It shows the permissions, the programs that are missing and the plugins you can switch on. `Welcome` opens it again.

## Permissions

macOS asks for most of these when a feature first needs them. It never asks for Full Disk Access. If you want the bookmarks and the history of your browser, switch it on in System Settings, Privacy & Security.

- **Control of other apps**: their windows and menu items, the notifications on screen, and keys sent to an app. Its name depends on your macOS:
    - **System & App Protection Override** from macOS 27.3 on. There, "Accessibility" is a setting of its own for assistive technology, and the launcher does not need it. You can allow single apps only; the launcher then controls those and no others. What you allowed before 27.3 stays allowed.
    - **Device Control and Data Access** in macOS 27.0 to 27.2.
    - **Accessibility** in older versions.
- **Automation**, per app: the browser (tabs), Finder, Terminal, Notes, Calendar, and System Events (restart, shut down, log out, dark mode).
- **Files & Folders**, per folder: Downloads, Documents, Desktop and other disks, for the lists of files. If a folder is not allowed, the list says so: see [When macOS guards a folder](https://saemeon.github.io/CommandLayer.spoon2/plugin-files.html#when-macos-guards-a-folder).
- **Full Disk Access**: only for the browser's bookmarks and history, the icons of their websites, and its tabs if you do not allow Automation.
- **Data from other apps**: only for [what you copied before](https://saemeon.github.io/CommandLayer.spoon2/plugin-maccy.html), which Maccy keeps.
- **Calendars** and **Reminders**: only for your events, and to list, add and complete reminders.
- For a Spoon: the **Microphone** (VoiceInput), **Screen Recording** (TextCapture), and the **Local Network** (WiiM). Timers needs **Notifications**, which you allow in Hammerspoon's settings. Without them a timer only plays its sound.

## Programs

Some plugins call a program, such as ripgrep or `gh`. While it is missing, their commands are at the end of the list and say what they need. Pick one to see how to install it.

## Update or remove

To get a newer version, run `hs.spoons.update("CommandLayer")` in Hammerspoon's console, then `Hammerspoon: Reload` in the launcher.

To remove the launcher, take its lines out of `init.js`, quit Hammerspoon 2 and open it again. Your settings stay in `~/.config/Hammerspoon2/commandlayer/`.
