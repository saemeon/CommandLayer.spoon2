<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Timers

Countdown timers with names, several at once, and Pomodoro rounds, in the menu bar.

Version 0.1.0 · by Simon Niederberger · [Answers and Dates](../plugins/README.md#answers-and-dates) · [Source and documentation](https://github.com/saemeon/Spoons2#timers)

## Before you start

- This is a [Spoon of its own](../configuration.md#other-spoons). Load it in your `init.js`, and reload Hammerspoon:

    ```js
    hs.spoons.use("Timers", { source: "saemeon/Spoons2", start: true })
    ```

- Allow [Notifications](../using.md#permissions) to show that a timer is over; without it a timer only plays its sound.

<!-- Written by hand from here on. -->

`timer ` and a time and a name, such as `timer 4 min tea`, starts a timer. `timer ` alone lists those that run. The Pomodoro rounds are commands.

<!-- Written by hand up to here. -->

## Actions

They are in the first list, as `Timers: Start Timer…`. The others: Pause or Resume Timer, Stop Timer, Start, Pause or Resume Pomodoro, Skip Pomodoro Phase, Stop Pomodoro.

## Commands

| Command | Id |
| --- | --- |
| Pause | `timers.pause` |
| Resume | `timers.resume` |
| Skip | `timers.skip` |
| Start Pomodoro | `timers.pomodoro` |
| Start Timer | `timers.start` |
| Stop | `timers.stop` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Timers | `timer ` | The running timers with the time left. Type a length and a name to start one. | `timers` |
