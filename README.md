# Strut Street

A 3D fashion dress-up game for the browser. Style a look, walk around town, enter runway shows and play mini-games to earn money for more clothes.

## Run it

There is no build step. Serve the folder with any static server and open the address it prints:

```sh
npx serve .
# or
python3 -m http.server 8000
```

You need an internet connection: Three.js (r128) loads from cdnjs and the fonts load from Google Fonts.

To host it, deploy the folder as a static site.

## Files

| File | What it holds |
|---|---|
| `index.html` | Page layout and styles, including the on-screen controller |
| `game.js` | Player, camera, styling studio, runway shows, mini-games, input and saving |
| `doll.js` | The 3D characters: bodies, faces, makeup, hair, clothes, poses and walking |
| `world.js` | The town, the styling studio and the runway hall |
| `data.js` | Clothes, prices, colours, themes, shows and judging |
| `audio.js` | Music and sound effects, synthesised with Web Audio |

The scripts are plain globals and load in this order: `doll.js`, `data.js`, `world.js`, `audio.js`, `game.js`.

To change prices, prizes or themes, edit `ITEM`, `SHOWS` and `THEMES` in `data.js`.

## Controls

| Action | Keyboard | PS5 controller |
|---|---|---|
| Walk | Arrow keys or WASD | Left stick |
| Run | Shift | R2 or L3 |
| Look around | Drag | Right stick |
| Jump | Space | ✕ |
| Go in | E | ✕ at a red ring |
| Menu | Menu button | Options |

Phones and tablets get an on-screen controller. iPhone browsers don't allow full screen for web pages.

## Saving

Progress is kept in the browser's `localStorage`. When the game runs as a Claude artifact it also saves to the player's private cloud storage; anywhere else that part switches itself off.
