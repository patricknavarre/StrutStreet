# Strut Street

A 3D fashion dress-up game for the browser. Style a look, walk around town, enter runway shows and play mini-games to earn money for more clothes.

## Run it

There is no build step. Serve the folder with any static server and open the address it prints:

```sh
npx serve .
# or
python3 -m http.server 8000
```

Opening `index.html` directly from disk won't load the music, so use a server. You also need an internet connection: Three.js (r128) loads from cdnjs and the fonts load from Google Fonts.

To host it, deploy the folder as a static site.

## Files

| File | What it holds |
|---|---|
| `index.html` | Page layout and styles, including the on-screen controller |
| `game.js` | Player, camera, styling studio, runway shows, mini-games, input and saving |
| `doll.js` | The 3D characters: bodies, faces, makeup, hair, clothes, poses and walking |
| `world.js` | The town, the styling studio and the runway hall |
| `data.js` | Clothes, prices, colours, themes, shows and judging |
| `audio.js` | Soundtrack player and synthesised sound effects |
| `music/` | The soundtrack, as MP3s |

The scripts are plain globals and load in this order: `doll.js`, `data.js`, `world.js`, `audio.js`, `game.js`.

To change prices, prizes or themes, edit `ITEM`, `SHOWS` and `THEMES` in `data.js`.

## Music

The soundtrack is by backroomsociety: Tech Closer, Flat Tire, Leave the Lights On, Last Echo and Still Here. All run at approximately 122 to 124 BPM.

Every runway show starts its track from the beginning. On Mix, each show gets the next track; players can also pick one track in the menu. Beat Strut keeps a synthesised beat because its steps are timed to it.

In town the music comes from four speakers on the lampposts (`SPEAKERS` in `world.js`), positioned in 3D with Web Audio. The menu can switch that to the same volume everywhere, or off.

To add a track, put the MP3 in `music/` and add a line to `TRACKS` in `audio.js`.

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
