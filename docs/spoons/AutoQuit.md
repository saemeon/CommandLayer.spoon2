<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# AutoQuit

Quits the apps you name when you have not used them for some minutes.

Version 0.1.0 · by Simon Niederberger · [Apps and Windows](../plugins/README.md#apps-and-windows) · [Source and documentation](https://github.com/saemeon/Spoons2#autoquit)

## Before you start

- This is a [Spoon of its own](../configuration.md#other-spoons). Load it in your `init.js`, and reload Hammerspoon:

    ```js
    hs.spoons.use("AutoQuit", { source: "saemeon/Spoons2", config: { apps: { "com.apple.Preview": 30 } }, start: true })
    ```

<!-- Written by hand from here on. -->

It quits only the apps that you name in `init.js`, each after its minutes without use. From the launcher you can pause it.

<!-- Written by hand up to here. -->

## Actions

They are in the first list, as `AutoQuit: Pause or Resume`. The others: Pause for an Hour.
