# Snowfall

A winter scene for the Hermes Desktop app.

![Snow falling over the Hermes chat box, with a snowman and a Christmas tree](docs/snowfall.gif)

*A real recording of the Hermes Desktop app, cropped to the chat area. [Watch it as a video](docs/snowfall.mp4).*

- Snow falls gently across the whole window.
- A drift of snow lies along the top of the chat box.
- A little snowman stands in the snow.
- Beside him is a Christmas tree with twinkling coloured lights and a gold star on top.

It is decoration only. It adds nothing to the agent and changes nothing about how Hermes works.

## Turning it on and off

Open the command palette (⌘K on a Mac, Ctrl+K elsewhere) and run one of these:

| Command | What it does |
|---|---|
| Snow: turn on or off | Shows or hides the whole scene |
| Snow: Christmas tree on or off | Shows or hides the tree, for a snowman-only scene |

You can also switch the plugin off under Capabilities → Plugins → Snowfall.

## Install

Once it is listed in the Hermes Marketplace:

```bash
hermes plugins install snowfall
hermes plugins enable snowfall
```

Then restart the Desktop app once so it picks up the new plugin.

To try it without installing anything, copy `desktop/plugin.js` to
`~/.hermes/desktop-plugins/snowfall/plugin.js`. The app loads it within a few seconds.

## What it touches

- **No network.** It never makes a request of any kind.
- **No files.** It reads and writes nothing on disk.
- **Two saved switches.** Whether the snow is on and whether the tree is on are kept in the plugin's own storage.
- **It draws on top of the window.** One see-through layer sits over the app. It never takes clicks, and it sits under menus and dialogs.
- **It reads where the chat box is.** The plugin adds an invisible marker to the `composer.top` slot and, from that marker, looks up the chat box (and a to-do or queue tray stacked on it) to learn its position and size, so the snow can sit on it. It only reads positions. It never restyles, hides, clicks or rewrites any part of the app. `hermes plugins validate` flags these lookups for the reviewer as "app markup selector".
- **It respects "reduce motion".** With that system setting on, the snow stays still and the lights, the star and the snowman stop moving.

## Good to know

- Tested by hand on macOS only. It uses nothing specific to one system, but it has not been run on Windows or Linux.
- The tree hides by itself when the chat box is too narrow or there is no room above it.
- The scene is hidden while a dialog or another page covers the chat box.
- The Desktop app shares its plugins across every agent, so the snow shows in every agent's window.
