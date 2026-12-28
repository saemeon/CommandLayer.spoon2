<!-- A review by an Opus agent on 2026-12-28, read only. Its claims are the agent's: [V] means it read the code, [U] means a README or an inference. The coordinator checked findings 1 and 3 against our code; the rest is unchecked. Decisions taken from it are in devdocs/log.md, open work in ROADMAP.md. -->
# Review of awesome-hs2 against CommandLayer.spoon2 (HEAD 1816169, 0.7.0)

I read all 80 listed Spoons. I changed nothing in your repository and ran none of their code. Nothing was tested in the app or seen on screen.

**Marks**
- `[V]`: I read the code that the claim rests on.
- `[U]`: README, description or documentation only, or an inference.
- In the table, `E` means I read only the exports, settings and header, not the whole implementation. A "does it well" judgement there is weaker.

Paths under "theirs" are relative to `/private/tmp/claude-501/s/449541379386/scratchpad/hs2-refs/`. Paths under "ours" are relative to `/Users/simonniederberger/Git/CommandLayer.spoon2/CommandLayer.spoon2/`.

## 0. Do these first
1. **The Spoons bridge misses valid actions.** It ignores bindings written as a plain function, and bindings with only `released`. Five listed Spoons are affected (finding 1).
2. **The launcher stays on the screen where it first opened** (finding 2).
3. **Finder is missing from the app list** (finding 3).
4. **Read app menu shortcuts through Accessibility.** The log says this is impossible, but it is only missing from `getMenuItems()` (finding 4).
5. **Route instead of building:** snippets, clipboard history, reading aloud, colour picker, one-time codes, meeting mute, window undo and stepping (section 4). Most need no code from us once the bridge is fixed.

## 1. Repositories cloned
All were cloned with `--depth 1`. None was skipped; the largest is 18 MB.

| Repository | What it is | Licence | Last commit |
|---|---|---|---|
| cmsj/Spoons2 | 14 listed Spoons and Seal, by the Hammerspoon author | MIT | 2026-12-19 |
| blagerweij/Spoons2 | 14 small Spoons | Apache-2.0 | 2026-12-15 |
| dmgerman/hammer2spoons | 9 large Spoons, own test harness | MIT, with an added note (GitHub shows NOASSERTION) | 2026-12-22 |
| hirendra/hammerspoon2-config | personal config with Spoons | MIT | 2026-12-22 |
| treyg/hs2-spoons | 8 tidy Spoons, all with `bindings` or clear methods | MIT | 2026-12-21 |
| hugoh: AppBadgeWatcher, AppLauncher, AppSpecificHotkeys, AudioPilot, AutoCloseApps, ClaudeWatcher, MacWatcher, ProcessWatcher, RangeLock, TeamsControl | one Spoon each | MIT | 2026-12-26 |
| hugoh/Capture2Todoist | one Spoon | MIT | 2026-12-27 |
| trypsynth: Basespoon, Obj-Info | accessibility tools | MIT | 2026-11-28 |
| trypsynth: App-Info, Position-Info, audioswitch, linguist, menuext, recmon | accessibility tools | MIT | 2026-11-30 |
| nijaba/windOh | window manager with layouts | MIT | 2026-12-27 |
| znull/ClipHistory | clipboard manager like Maccy | MIT | 2026-11-28 |
| cowcfj/PopMenu | selection menu like PopClip | MIT | 2026-12-28 |
| IZakirzyanov/quake-apps | drop-down apps | MIT | 2026-12-02 |
| m-j-r/spoons2 | Notification | MIT | 2026-12-09 |
| asp55/MSTeams, asp55/WatchForMeeting | Teams and meeting state | MIT | 2026-11-17, 2026-12-03 |

I also cloned three that are not Spoons: hugoh/awesome-hs2 (2026-12-27), hugoh/hs2-mock (MIT, 2026-12-27) and Hammerspoon/Hammerspoon2 (app source, "Set the version to 2.0.1", 2026-12-26). The resource on the list, the Hammerspoon Spoons guide, is `docs/spoons-guide.md` in that last repository.

## 2. Findings, most valuable first

**1. The bridge drops valid actions.** `[V]` Plugin and host, small.
- Hammerspoon accepts three forms of binding: a bare function, or an object with `pressed`, `released` or `repeat`. The guide shows the bare function first (`docs/spoons-guide.md`, about line 424). The installed app does this in `/Applications/Hammerspoon 2.app/Contents/Resources/hs.spoons.js:47`:
```js
const binding = spoon.bindings[action];
if (typeof binding === "function") {
  return { pressed: binding, released: null, repeat: null, message: null };
}
```
- Ours: `host/services/spoons.js:24` keeps only entries whose `.pressed` is a function, and `:28` runs `.pressed`. `tests/spoons.test.js` uses a fake service, so it cannot catch this.
- Actions lost:
- `RangeLock` `toggle`, `cancelLock` (`init.js:97`)
- `TeamsControl` `toggleMute` (`:57`)
- `Capture2Todoist` `capture` (`:275`)
- `TypeSafariURL` `type`, released only (`:23`)
- `hs_interactive-gt`: its `bindings` is itself a function (`:1304`); see section 5.
- Change: normalise as Hammerspoon does, and use `pressed ?? released`.
- These actions have no `message`, so rows show `RangeLock: cancelLock`. Splitting camelCase into words would read better.

**2. The launcher does not follow you to another screen.** `[V]` in the app's source, not seen on screen. Presenter, small.
- `HSChooser.swift` `createWindow()` picks `NSScreen.main` once. `show()` only sets the height and never moves the panel.
- Ours keeps one chooser (`host/presenter.js:126`) and never sets `frame`.
- `znull-ClipHistory.spoon2/init.js:1556` sets `chooser.frame` before each show (cursor, window or centre).
- Change: before `show()`, set `chooser.frame = new HSRect(x, y, w, 0)` from `hs.screen.main().frame`. The height is ignored and the top left corner is pinned. The app's own position is centred, 25% from the top.

**3. Finder is not in the app list.** `[V]` Plugin, small.
- `plugins/apps.js:108` lists five folders. Finder is at `/System/Library/CoreServices/Finder.app`, outside all of them. My read-only `mdfind` over each configured folder did not return it.
- RecentIDEA adds it by hand (`init.js:35`), and GridCraft special-cases it.

**4. Menu shortcuts are readable.** `[V]` Host service and `plugins/appmenus.js`, medium.
- KSheet `lib/menu-shortcuts.js:90,115` walks `app.axElement().attributeValue("AXMenuBar")`. It reads `AXMenuItemCmdChar`, `CmdGlyph`, `CmdVirtualKey` and `CmdModifiers`, with limits of 4000 nodes and 5 s.
- Our menu rows are already late rows, so shortcuts can arrive later still.

**5. Better window list.** `[V]` for the code, their timings are `[U]`. Host and windows plugin, medium.
- hs_selectWindow-gt (`init.js:181,249`) uses `hs.windowfilter` and `filter.windows("focusedLast")`. This gives true recent-use order and includes minimised windows, hidden windows and other Spaces. They report 0.4 ms.
- Ours: `hs.window.orderedWindows()` (`host/services/windows.js:25`). Our log measured 12–32 ms, and 282 ms on the first call. It covers this Space only.
- To take over:
- Keep one listener so the filter keeps observing.
- Allow the role `AXDialog`; minimised windows report it.
- Show "minimised" or "Desktop 2" in the description.
- Skip apps slow to answer (200 ms limit, `:254`).

**6. Detail pane beside the native chooser is possible.** `[V]` Presenter and one view field, medium. Answers the ROADMAP Idea.
- Two independent examples: Clipboard (blagerweij, `init.js`, `showThumbnail`, about 15 lines) and ClipHistory (`:340,1183,1409`). Both use `chooser.onSelectionChange` and an `hs.canvas` beside the chooser.
- ClipHistory waits 0.25 s before the first preview and 0.06 s after. It places the canvas from `chooser.frame` and calls `clickActivating(false)`.

**7. Focusing apps and windows.** `[V]` Host, small.
- hs_selectWindow-gt `:695` falls back to `setFrontmost()` when `activate()` is refused. hs_window-gt `:219` calls `focus()` and then `raise()`. AppLauncher `:130` calls `launchOrFocus` only when the app is not running or has no main window.
- Ours: `host/services/applications.js` always calls `launchOrFocus`; `windows.js:37` only calls `focus()`.
- hs_interactive-gt `:451` notes that `focusedWindow()` can be Finder's desktop, not null. Our `windows.focused()` (`windows.js:36`) does not check `isStandard`, although `list` does. A layout command could therefore target the desktop.

**8. Selected text: copy ReadAloud's method.** `[V]` Planned `selection` plugin, small. `treyg-hs2-spoons/ReadAloud.spoon2/init.js:170-188`:
```js
for (let i = 0; i < 20 && hs.eventtap.currentModifiers().length; i++) await sleep(50)
const saved = hs.pasteboard.readItems()
const before = hs.pasteboard.changeCount
hs.eventtap.keyStroke(["cmd"], "c")
```
- It asks Accessibility first (`AXSelectedText`), and uses this copy only as a fallback. It then restores the clipboard with `writeItems`.
- The wait for released modifiers also matters for our `press` (`plugins/system.js:25`), which waits a fixed 0.1 s. A global key that runs `system.paste` may still have its own modifiers down.

**9. Secure Input has an API.** `[V]` Small. `hs.eventtap.isSecureInputEnabled()` and `secureInputPID()`, used by ClipHistory `:883` before it pastes. This answers the "check how" in the `secureinput` item.

**10. Keep awake without a child process.** `[V]` for the API, `[U]` for the orphan risk. `plugins/keepawake.js`, small to medium.
- KeepAwake (treyg `:170`) and Caffeine use `hs.power.preventSleep("display")` and `allowSleep`. The types file also has `"systemIdle"`, `isSleepPrevented` and `currentAssertions()`.
- Ours starts `/usr/bin/caffeinate` (`:53`) without `-w <pid>` and parses `pmset`. If Hammerspoon crashes, caffeinate could keep running.
- `currentAssertions()` could replace `parseHolders`. KeepAwake also stores its end time, so it survives a reload; ours is lost.

**11. "Busiest first" lags in the process list.** `[V]` `plugins/processes.js:43`, small to medium.
- `ps` `%cpu` is "a decaying average over up to a minute" (man page). recmon uses the second sample of `top -l 2 -s 1`. ProcessWatcher (`lib/ps.js`) computes CPU from the difference in `time=` between two reads. That suits our 2 s refresh and needs no extra wait.
- ProcessWatcher also checks a process's start time and name before it sends a signal. This guards against a reused pid. Ours sends to the pid only (`:60`).

**12. Smaller points** (all `[V]` in their code, all small unless noted)
- **Media keys:** `hs.eventtap.systemKeyStroke("PLAY")` exists (types about line 4998). The `media` plugin is three commands.
- **URL handler:** `hs.urlevent.bind(name, (name, params, senderPID, url))`. windOh notes that links can come from any app, so it refuses to overwrite without an explicit mode (`init.js`, `handleURL`). Our `urlhandler` would run any command from any web page. It needs an allow list or a confirmation. Please decide this before building.
- **Right-click menu:** `chooser.contextMenu` with `onContextMenuSelect` (ClipHistory `:1461`). It could offer "Show Actions".
- **Chord symbols:** hs_interactive-gt `keyLabel :1268` shows ⌃⌥⇧⌘. Ours shows the raw chord (`core/kernel.js:470`).
- **Glyph colour:** fixed grey in `host/presenter.js:13`. `hs.hostinfo.interfaceStyle()` can pick it.
- **Audio rows:** Audioswitch shows the connection type (USB, Bluetooth) and volume. Ours shows only "Current".
- **App names** can hold invisible characters, for example WhatsApp with U+200E (`nijaba-windOh/docs/api-inventory.md:93`) `[U]`. Compare by bundle id.
- **Path of the open document:** `AXDocument` of the focused window (CopyPath `documentPath`). Useful for the `context` plugin.
- **Paste on "Dvorak – QWERTY ⌘"** needs key code 9 (ClipHistory `pasteKeyForCurrentLayout`).
- **Dead menu extras:** an app that does not answer costs 1.5 s per lookup; MenuExt remembers slow apps. Listing menu bar extras (`AXExtrasMenuBar`) would be a new source, medium. Idea only.

**13. hs2-mock is not ready for our presenter.** `[V]` This answers the ROADMAP Idea.
- Its chooser lacks `refreshChoices`, `selectedRow`, `query`, `visibleRows`, `width`, `onInvalid` and `onQueryChange`. It has no `hs.canvas` and no `eventtap.currentModifiers`.
- It would work for small host services such as `spoons`, and would have caught finding 1.

## 3. Every listed Spoon (80)
Licence and date are in section 1. "b:" means `bindings`. "m:" means methods only. `start` and `stop` are left out.
- **USE:** route to it.
- **LEARN:** take the named idea.
- **–:** nothing for us.
- **†:** the bridge cannot show it today.

| Spoon (owner) | Does | Public API | Verdict |
|---|---|---|---|
| hs_selectWindow-gt (dmgerman) | window switcher with previews | m: windowSelect, applicationSelect, windowByTitleSelect(pattern), order, bindHotkeys † | LEARN 5, 6, 7 |
| hs_window-gt (dmgerman) E | move, resize, undo, swap, number keys | m: about 60, e.g. undo, redo, fractionWidth(n), tileWith, isolationToggle † | USE for undo, swap, isolation |
| MiroWindowsManager (hirendra) E | snap with cycling | m: bindHotkeys † | – |
| WindowScreenLeftAndRight (hirendra) E | window to left or right display | m: bindHotkeys † | – |
| ScreenManagement (blagerweij) | window to next or previous screen | b: next, previous | LEARN: leaves full screen first, returns after |
| WindowManagement (blagerweij) | halves and maximise | b: maximize, left, right | – (ours does more) |
| windOh (nijaba) E | layouts per display, grid, undo | m: handleURL, perform; URL `hammerspoon2://windoh?action=…` † | USE for saved layouts, through its URL |
| WindowSteps (treyg) | step width by quarters | b: right, left, maximize, center | USE for stepping |
| AppHotkeys (cmsj) E | key per app, toggles it | m: toggle(name) † | – (`apps.toggle`) |
| AppLauncher (hugoh) | key per app | m: registerMappings † | LEARN 7 |
| AppSpecificHotkeys (hugoh) | keys while an app is in front | m: register, isRunning † | – (`when`) |
| hs_interactive-gt (dmgerman) | Emacs M-x for Hammerspoon | m: commands(), call, callInteractively † | LEARN; see section 5 |
| hs_menu-gt (dmgerman) E | on-screen letter menus | m: onScreenShow(menu) † | – |
| hs_streamdeckMenus-gt (dmgerman) E | those menus on a Stream Deck | m: menuSet † | – |
| KSheet (hirendra) | sheet of menu shortcuts | m: show, hide † | LEARN 4; USE for the sheet |
| QuakeApps (IZakirzyanov) | drop-down apps | m: toggle, bindHotkeys † | USE if wanted |
| RecentIDEA (blagerweij) | apps and IntelliJ projects | b: show | LEARN 3 |
| Seal (cmsj) | launcher with plugins | b: show, toggle | LEARN: `vpn` source (`scutil --nc`) |
| TerminalSwitch (blagerweij) | terminal and back | b: toggle | USE |
| URLDispatcher (cmsj) | links to browsers by rule | m: configure † | USE; runs by itself |
| Basespoon (trypsynth) | Base64 dialogs | b: encode, decode | USE |
| Clipboard (blagerweij) | 10 clips in memory | b: show | LEARN 6 |
| ClipboardHistory (treyg) | clipboard history with pins | b: toggle; m: items(), clear, quietly(fn) | USE |
| ClipHistory (znull) | Maccy-like, SQLite, OCR | b: toggle, open, clear, pause, ignoreNext | USE; closest to Maccy |
| CopyPath (treyg) | path of selection or document | b: copy; m: paths() | LEARN `AXDocument` |
| hs_clipboard-gt (dmgerman) E | clipboard history | m: historyShow, historyEntries † | – (two better ones) |
| OTP (cmsj) | one-time codes from the keychain | b: copy; m: copyCode(name) | USE |
| PopMenu (cowcfj) E | menu on selected text | b: openMenu, openPreferences, toggleEnabled | USE |
| Snippets (treyg) | text expansion and a list | b: list | USE |
| TypeSafariURL (cmsj) | types Safari's URL | b: type, released only † | USE after finding 1 |
| AudioPilot (hugoh) E | device by priority list | m: none beyond start † | USE; runs by itself |
| Audioswitch (trypsynth) | next or previous device, spoken | b: 7 actions | – (ours lists devices) |
| Calendar (blagerweij) | join the next Zoom or Teams meeting | b: meetings | USE |
| MSTeams (asp55) E | Teams local API | m: toggleMute, toggleVideo, raiseHand, leaveCall, and more † | USE through `spoons.call` |
| Mute (blagerweij) | mute the mic in Zoom and Teams too | b: toggle, toggleAlt | USE; LEARN `event.post(app)` |
| SpeakerUnbrick (cmsj) E | fixes silent speakers | b: unbrick | USE |
| TeamsControl (hugoh) E | Teams mute, checks that it worked | b: toggleMute, function † | USE after finding 1 |
| WatchForMeeting (asp55) E | "in a meeting" state | m: meetingState, mode, on † | LEARN: a context key later |
| Capture2Todoist (hugoh) E | open page to a Todoist task | b: capture, function † | USE after finding 1 |
| hs_appleMusic-gt (dmgerman) E | Apple Music control | m: playPauseToggle, trackNext, albumPlay(band, album) † | USE through `spoons.call` |
| Reminder (blagerweij) | new reminder | b: add | USE |
| Slack (blagerweij) | Slack's channel switcher | b: switchChannel | USE |
| Spotify (blagerweij) | play or pause | b: playpause | – (media keys) |
| StreamDeckPlugin (cmsj) E | drives the Elgato app | m: key, dial, on † | – |
| ColorPicker (treyg) | pick a colour, copy hex | b: pick | USE; compiles Swift on first use |
| FadeLogo (hirendra) E | logo at start | m: configure † | – |
| FocusBorder (cmsj) E | border on the focused window | m: refresh † | – |
| FocusFlash (treyg) | flash the focused window | m: flash(win), next() † | LEARN: `next()` before we focus a window |
| Mouse (blagerweij) | find the pointer | b: show | USE |
| MouseCircle (cmsj) E | find the pointer | b: show | USE |
| Presentify (blagerweij) E | draw, spotlight, highlight | b: draw, spotlight, highlight | USE |
| RoundedCorners (cmsj) E | rounded screen corners | m: render † | – |
| AppBadgeWatcher (hugoh) E | Dock badges in the menu bar | m: none † | – |
| AutoCloseApps (hugoh) E | quits idle apps | m: monitor † | – |
| Caffeine (cmsj) | menu bar awake toggle | b: toggle | LEARN 10 |
| ClaudeWatcher (hugoh) E | Claude Code sessions | m: none † | LEARN: `claude agents --json` as a rows source |
| Coffee (hirendra) E | awake with durations | m: toggle, startSession(minutes) † | LEARN: ends on low battery |
| hs_countdown-gt (dmgerman) E | countdown bar | m: countdownStart(minutes), pauseToggle, countdownCancel † | USE; best case for method rows |
| hs_usbc-gt (dmgerman) E | what a USB-C cable can do | m: portChoices() returns rows, cableReportShow(value) † | USE; best case for list rows |
| KeepAwake (treyg) | awake with end time | b: toggle; m: set, isOn, status | LEARN 10 |
| MacWatcher (hugoh) E | commands on sleep, wake, Wi-Fi | m: whenResume, onWifiChange, and more † | – |
| Notification (m-j-r) E | other apps' notifications | m: filter.new, subscribe; needs Full Disk Access † | – |
| ProcessWatcher (hugoh) E | alerts on heavy processes | m: kill, ignore, status † | LEARN 11 |
| RangeLock (hugoh) E | locks when the phone is away | b: toggle, cancelLock, functions † | USE after finding 1 |
| ScreenSharing (cmsj) E | share another Mac's screen | b: connect, disconnect, toggle | USE |
| ScreenSharingWatcher (cmsj) | event when shared | m: isSessionActive, on † | – |
| Stats (blagerweij) | CPU and memory icon | m: none † | – |
| Statuslets (cmsj) E | status dots | m: update † | – |
| TimeMachine (blagerweij) | excludes build folders | m: none † | – |
| WiFiTransitions (hirendra) E | callback on Wi-Fi change | m: getState † | – |
| AppInfo (trypsynth) | speaks app details | b: speak | – |
| Linguist (trypsynth) | translates the selection, spoken | b: yes (I did not list the names) | LEARN: `hs.translation` for `selection` |
| MenuExt (trypsynth) | speaks menu bar extras | hotkeys by slot; exports not listed | LEARN: `AXExtrasMenuBar` |
| ObjInfo (trypsynth) | attributes of the focused element | b: show | USE for `developer` |
| PositionInfo (trypsynth) | speaks list or text position | b: speak | – |
| recmon (trypsynth) E | battery, devices, top processes | exports not listed | LEARN 11 |
| ReadAloud (treyg) | reads the selection | b: toggle; m: read(text) | USE; LEARN 8 |
| ConfigReloader (cmsj) E | reloads on file change | m: pause, resume, whilePaused † | USE; runs by itself |
| GridCraft (hirendra) E | action grids | m: Grid, Action † | – |
| ModifiersBinding (blagerweij) | double or triple tap a modifier | setting `action` † | USE to open the launcher with a double tap |

## 4. The list mapped onto our work

**Planned plugins (ROADMAP)**

| Item | A listed Spoon does it? | Advice |
|---|---|---|
| snippets | Yes. treyg Snippets: `bindings.list` and expansion while typing | Route. Drop or shrink the item; it now only opens Raycast |
| maccy | Yes, if the Maccy app may go: ClipHistory or treyg ClipboardHistory | Owner decides: keep Maccy (tiny plugin) or route |
| media | Partly (Spotify, hs_appleMusic-gt) | Build it: three `systemKeyStroke` commands |
| selection | Actions on the selection: PopMenu, ReadAloud, Linguist. None offers it as a value to others | Build only the `selectedText` key; route the actions |
| window providers | windOh and hs_window-gt are further providers | Build as planned; reach windOh through its URL |
| hammerspoon | ConfigReloader covers automatic reload only | Build; small |
| urlhandler | No. windOh and hirendra show the pattern | Build, with the safety rule from finding 12 |
| secureinput | No; API known (finding 9) | Build; small |
| Open With | URLDispatcher covers links by rule, not a picked file | Build |
| keybindings | KSheet shows other apps' keys, not ours | Build |
| context | CopyPath `paths()` gives Finder's selection or the document | Build; take `AXDocument` |
| developer | ObjInfo shows the focused element | Build; route inspection |
| ambient | MacWatcher and WiFiTransitions give events, not values | Build |
| browser history, sites, session files, Safari tabs | Nothing listed. hirendra's config has an unlisted browser-tabs module | Build |
| github, grep, help, raycast, rerun, settings, ssh, systemsettings, tasks, vscode, vscodebridge, webview, wezterm, yabai, zoxide | None found | Build, or drop if unused |

**Written plugins**

| Plugin | Overlap | Advice |
|---|---|---|
| keepawake | KeepAwake, Caffeine, Coffee | Keep; it has a panel. Take finding 10 |
| audio | Audioswitch, AudioPilot, Mute | Keep; it is small and lists by name. Mute and TeamsControl also handle the meeting app, ours does not |
| windows | hs_window-gt, windOh, WindowSteps | Keep the list and layouts. Add no undo, stepping, tiling or saved layouts: route those |
| processes | ProcessWatcher, recmon | Keep; no listed Spoon lists processes to pick from. Take finding 11 |
| apps | AppLauncher, AppHotkeys, Seal | Keep; ours ranks better. Take findings 3 and 7 |
| appmenus | KSheet | Keep; take finding 4 |
| calculator, quicklinks | Seal's `calc` and `useractions` | Keep; Seal's cannot be called from outside |
| shortcuts, files, git, projects, terminal and the rest | none | Keep |

## 5. What the bridge needs
In order of value:
1. **All binding forms** (finding 1). Small.
2. **Rows for methods, declared in settings.** 40 of the 80 Spoons are marked †, most because they have no `bindings`. `spoons.call` already takes `args`, but only a keybinding can use it. The pattern exists in `shell.commands`. Small. Proposed shape:
```json
"spoons.methods": [
{ "title": "Countdown 25 min", "spoon": "hs_countdown-gt", "method": "countdownStart", "args": [25] }
]
```
3. **One typed argument.** The same entry with `${query}`, as quicklinks do. Fits `countdownStart(minutes)`, `startSession(minutes)`, `copyCode(name)`. Numbers need a type. Small to medium.
4. **A list method as rows.** An entry `{ list, pick }`: call `list`, show the result, call `pick` with the chosen value. Medium.
 - `hs_usbc-gt.portChoices()` already returns a promise of `{ text, subText, value }`, and `cableReportShow(value)` takes the value (`init.js:702`).
 - `ClipboardHistory.items()` and `hs_interactive-gt.commands()` (`{ name, doc }`, then `callInteractively`) also fit.
 - The chooser's own `{ text, subText, image }` is the natural shape to accept.
5. **Failed promises.** `attempt` catches only a synchronous throw. A rejected promise from an action gives no alert. Await the value in `run` and `call`. Small.
6. **State for toggles.** `KeepAwake.isOn()` and `status()` could fill a row's description. Optional, later.
7. **A Spoon that offers rows itself.** windOh ships a small plugin for Seal (`seal/windoh.js`: `query` returns rows, `select` runs one). So authors will write launcher adapters. Our `plugins/` folder already allows this; documenting one example is enough. Do not invent a new protocol.

## 6. Being listed on awesome-hs2
**Rules** `[V]` (`hugoh-awesome-hs2/CONTRIBUTING.md`, `data/`)
- Public, not archived, installable with `hs.spoons.use()`, useful outside the author's own config.
- The Spoon sits at the top level, in `*.spoon2`, or in `Spoons/`.
- `spoon.json` has non-empty `name`, `author`, `version`, `description`, with `init.js` beside it.
- Topic `hammerspoon2-spoon`.
- The entry goes in `data/spoons.yaml` with a category (ours: `launchers`). The list's README is generated; nobody edits it.
- A job finds repositories by topic twice a month and opens a report issue. **Ours has the topic, so it may be found before you choose.** Remove the topic if that is too early. It is not in their data today.

**We already meet** layout, manifest, licence (MIT), topic and an install snippet in the README.

**Missing or different**

| File | Change | Needed? |
|---|---|---|
| `CommandLayer.spoon2/spoon.json` | add `minimumHSVersion` (we tested only 2.0.1) | recommended; most others set it |
| `CommandLayer.spoon2/spoon.json` | description says "VS Code's command palette" but not what it opens; name apps, files, windows | optional |
| `README.md` | sections others have: Install, Permissions (Accessibility, Automation), default hotkey, prefixes, settings, a screenshot | recommended |
| git tags and releases | only `contract-1..3` exist. hugoh, windOh and PopMenu publish release zips; cmsj, treyg and znull do not. `hs.spoons.update` works by `version` | optional |
| changelog for users | none; `devdocs/log.md` is internal | optional |
| remote | local commits must be pushed first (owner) | required |

Convention for depending on another Spoon: read `hs.spoons["Name"]` when needed and never install it yourself. Our bridge does this.

## 7. What we already do better or differently
- fzf matching with frequency and recency; the others use substring search (Seal, RecentIDEA) or the chooser's own filter.
- One contract with `when`, arguments, actions on rows and user keybindings. Only hs_interactive-gt has a comparable command registry.
- App list from a kept `mdfind`; Seal runs a live Spotlight query.
- Mistakes in settings are shown to the person; most others log to the Console.
- `/usr/bin/osascript` instead of `hs.osascript`. hirendra's browser-tabs module (`:223`) says concurrent `hs.osascript` calls crash its helper `[U]`.
- The native chooser does not take focus. treyg's ClipboardHistory uses a web view and must activate Hammerspoon (`init.js:187`).
- Microphone mute covers every input device and checks the result.

## 8. Contradictions with our notes
- **`devdocs/log.md:187`**: "The menu item shortcuts … are gone: Hammerspoon 2 does not report them." True for `getMenuItems()`, false through `hs.ax` (finding 4).
- **`devdocs/log.md:65-68`**, **`:283`** and **`devdocs/design.md:156`**: "offers the `bindings` of every loaded Spoon". Not true for function and `released` bindings (finding 1).
- **`devdocs/log.md:341`**: glyph images do not follow light and dark. Still true, but `hs.hostinfo.interfaceStyle()` gives a way round it.
- **Confirmed:** no styled row text in the chooser. `ChooserRowView.swift` draws plain `Text(item.text)`, so highlighting matched letters needs an upstream change.

## 9. Not checked
- Nothing was run. Screen placement, Finder focus, the caffeinate orphan and the modifier timing need a check in the app.
- Rows marked `E` were not read in full. Read PopMenu (2633 lines), windOh and hs_window-gt before relying on them.
- "Listed Spoon does it well" is a judgement from code, not from use.

**For the owner to decide:** keep Maccy or route to ClipHistory; drop the `snippets` item in favour of treyg's Spoon; whether to remove the GitHub topic until you want to be listed.
