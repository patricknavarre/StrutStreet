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
| `doll.js` | The 3D characters: bodies, clothes, accessories, poses and walking |
| `people.js` | Heads, painted faces and makeup, hands, and every hairstyle, strand by strand |
| `fx.js` | The finish: glow, soft contact shadows, colour grade, surface patterns, sky and grass |
| `world.js` | The town, the styling studio and the runway hall |
| `data.js` | Clothes, prices, colours, themes, shows and judging |
| `estate.js` | The house, the cars and the pets |
| `decor.js` | The rooms inside the house, the furniture, wallpaper and floors |
| `rooms.js` | Decorating contests: the themes, the judging, and packing a house to send to friends |
| `shops.js` | The walk-in shops and restaurants, their staff, all the food, and the recipes |
| `net.js` | Rooms and connections for playing with friends |
| `audio.js` | Soundtrack player and synthesised sound effects |
| `music/` | The soundtrack, as MP3s |

The scripts are plain globals and load in this order: `doll.js`, `people.js`, `data.js`, `fx.js`, `world.js`, `estate.js`, `decor.js`, `rooms.js`, `shops.js`, `audio.js`, `net.js`, `game.js`.

To change prices, prizes or themes, edit `ITEM`, `SHOWS` and `THEMES` in `data.js`.

## Music

The soundtrack is by backroomsociety: Tech Closer, Flat Tire, Leave the Lights On, Last Echo, Still Here, Runway Ready and Runway Ready 2. Bouncy Bedtime and Fuzzy Memories play only on the record player in the house.

Every runway show starts its track from the beginning. On Mix, each show gets the next track; players can also pick one track in the menu. Beat Strut keeps a synthesised beat because its steps are timed to it.

In town the music comes from four speakers on the lampposts (`SPEAKERS` in `world.js`), positioned in 3D with Web Audio. The menu can switch that to the same volume everywhere, or off.

To add a track, put the MP3 in `music/` and add a line to `TRACKS` in `audio.js`. A third entry, `'house'`, keeps a song for the record player.

## The house on Maple Lane

The arch on the east side of the square leads to a house that costs $20,000. Anyone can look around first. Once it is bought it has:

- a closet, which opens the styling studio
- a three-car garage, with six cars to choose from, free repainting and a loop road to drive on
- a yard for up to five pets, which can be named and recoloured. One can come along into town, where friends see it too. The axolotl lives in the pond and travels in a water bubble

Prices are at the top of `estate.js`, in `HOUSE_PRICE`, `CARS` and `PETS`. Cars sell back for half.

### Inside the house

The front door opens into a living room, a bedroom, a kitchen and a closet. Press **Decorate** (B on a keyboard, △ on a controller) to see the whole floor from above.

- Drag furniture from the drawer into the room, or click it and press Buy. The patch under it is green where it fits and red where it doesn't.
- Click something in the room to move, turn, recolour, put away or sell it for half. Things put away cost nothing to place again.
- Rugs go under furniture, pictures hang on walls, and small things stand on tables and move with them.
- R turns, Z undoes, and dragging an empty spot turns the view. On a controller, L1 and R1 turn, ✕ places, ○ cancels, and △ reaches into the room.

Some things do something: the record player chooses the music, the piano plays, the trophy shelf and photo wall fill up with wins, mannequins wear your looks, the tank holds your axolotl, and other pets sleep in pet beds.

Furniture is listed in `DECOR` in `decor.js`, with wallpaper in `WALLS` and floors in `FLOORS`. A house holds up to 200 things (`DECOR_MAX`).

Stairs lead up to a loft, a big bedroom, a guest room and a bathroom with a bubble bath. Outside, the pool is for swimming: walk in, use the diving board, or relax on the float.

### House parties

Press **Party** inside your house. With friends in your room, each gets an invitation; they can look around, sit down, change the record and dance, and only you can move the furniture. Dancing together fills the mood bar and pays everyone. On your own, neighbours come round for two and a half minutes and ask for songs, dances and company. Saying yes earns tips.

## Shops, food and feeling good

Walk into any shop. Staff greet you, customers browse, and racks, shelves, mirrors and mannequins open the matching part of the styling studio.

- **Restaurants**: Sunny Side Diner and Dough Re Mi Pizza. Take a seat and a waiter comes over, the chef cooks, and the food is brought to your table.
- **Crumbs Bakery** and **Fresh Pick Market** sell treats, ingredients and recipe kits.
- **Cooking**: stand at the kitchen counter in your house (or use a fridge), pick a recipe and stop the marker in the green three times.
- **The heart meter** shows food, energy and fun. The bars drift down slowly and nothing bad happens when they are low. Keep them high and shows and games pay 10% extra.

Food is in `FOODS`, recipes in `RECIPES`, menus in `MENUS` and staff in `CREW`, all in `shops.js`.

## Room Rumble

The purple shop on the west side of the square runs decorating contests. You get a bare house, a theme and a budget that isn't your own money, then tour three rivals' houses. You don't need to own a house. Friends can enter one together from the room panel. Out of 100, furniture that suits the theme counts 40, colours 18, walls and floors 14, using every room 16, and finishing touches 12. Themes are in `DESIGNS` in `rooms.js`.

| Driving | Keyboard | PS5 or on-screen controller |
|---|---|---|
| Gas and brake | Up and Down, or W and S | R2 and L2 |
| Steer | Left and Right, or A and D | Left stick |
| Horn | Space | ✕ |
| Get out | E | ○ |

## How shows are judged

The outfit that fits the theme best wins. Out of 100 points, 80 are for the outfit's theme match: three quarters on style, piece by piece, and a quarter on theme colours. On-theme makeup is worth 6, on-theme extras 5 and the walk 9. In a friends' show, your friends' hearts make up a tenth of the total. The weights are in `scoreLook` and `showScore` in `data.js`.

## Playing with friends

Play at https://patricknavarre.github.io/StrutStreet/. Nobody needs an account.

1. Press **Play with friends**, then **Open a room**, and send the invite link. Up to three friends can open it, or type in the five character code.
2. You all walk around the same town and see each other's looks and emotes.
3. When everyone presses **Ready for a show**, any of you can start one. You style the same theme for four minutes, walk the same runway and score each other. Rivals fill any empty places.

There is no typed chat. The room closes when the person who opened it leaves.

The players' browsers connect directly to each other with WebRTC, so each can technically see the others' IP addresses. [PeerJS](https://peerjs.com) (MIT, in `lib/`) and its free public server introduce the browsers. Some networks block this kind of connection, and then the game needs a relay. Put the address of one in `relay.json`, as `{"url": "..."}`, where the address returns a list of ICE servers. Never put an account's secret key there, because the file is public.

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

## Graphics

`fx.js` draws each frame in high dynamic range, then adds contact shadows, glow and a colour grade. Each place has its own settings in `LOOK`. **Menu, Graphics** offers Auto, High and Fast. Auto steps down by itself when a device is slow, and browsers without the needed features get the plain picture. Surface patterns such as siding, planks, stone and leaves are made in the shader, so there are no texture files to load.
