# Night sky guide: project context

Status: live at https://jayabalanvinothkumar.github.io/NightSkyGuide/. Redesigned as a full-screen sky with Material 3 (Flutter-style) controls in December 2026.

## What it is

A web app that shows the sky above any place at any time and tells you what is worth looking at tonight. It is a star map and stargazing planner for phones and computers. It was inspired by the SkyView app, but has its own name, design and code.

## Features

- **Sky map:** drag, zoom, or show the whole sky. Contains 5,044 stars (to magnitude 6), 88 constellations, the Sun, Moon and planets, 110 Messier objects and a Milky Way glow.
- **Object details:** tap an object for its direction, height, brightness, distance (Sun, Moon and planets), and rise, highest and set times. "Go to when it's up" jumps to a time when it is visible.
- **Tonight:** sunset, sunrise, hours of full darkness, Moon phase, best time for each planet, and easy targets up now.
- **Coming up:** new and full Moons, lunar and solar eclipses visible from the chosen place, and meteor showers.
- **Time strip:** 24 hours painted in the colour of the sky, so day, dusk and full darkness show at a glance. Drag it to move time. With an object chosen, a line shows its height through the day. Also Play, To dark, Now, or any date from 1900 to 2100.
- **Place:** 24 cities (default Berlin) or typed coordinates. "Use my location" appears once hosted.
- **Options:** layers on or off, keep the controls on screen, faintest stars, red night light, constellation names in Latin, English or German.
- **Point phone:** the map follows the phone's direction. Appears only when hosted, on touch devices.
- **Keyboard:** arrow keys look around, plus and minus zoom, when the map has focus.
- By day, the app opens on tonight's dark sky.

## Technology

Plain HTML, CSS and JavaScript. No framework, build step, server, account, tracking or outside requests.

| File | Purpose |
|---|---|
| `index.html` | Layout and all styling |
| `app.js` | All app logic and drawing |
| `render.js` | The 3D sky in WebGL 2: air, Milky Way, stars, globes, landscape. Without WebGL 2 the app paints a simple sky instead |
| `tex/*.webp` | Pictures for `render.js` and the panel material |
| `sky-data.js` | Global `SKY`: stars, names, constellations, lines, Messier objects |
| `astronomy.browser.min.js` | Astronomy Engine 2.1.19: positions, rise and set, phases, eclipses |
| `jost-latin-wght-normal.woff2` | Jost font, for the map |
| `roboto-latin-wght-normal.woff2` | Roboto font, for the controls |
| `sw.js` | Offline copy after the first visit |
| `manifest.webmanifest`, `icon-*.png` | Home screen install |
| `LICENSES.txt` | Licences for the data, library and font |

## How the code works

1. Each object is stored as a J2000 unit vector.
2. `compute()` builds one rotation matrix for the current time and place, and updates the Sun, Moon and planets as seen from that place.
3. `turn()` rotates a vector into the local horizon (x north, y west, z up). `altaz()` turns it into height and direction.
4. `proj()` maps it to the screen with a stereographic projection.
5. `draw()` paints lines and labels on canvas `#c`, and passes the camera to `Render.frame()`, which paints canvas `#gl` below it. `ask()` queues a redraw, so drawing happens only when something changes.

Other main parts of `app.js`:

| Name | Role |
|---|---|
| `CITIES`, `PL`, `MT`, `SHOWERS` | City list, planets, Messier types, meteor showers |
| `set`, `view`, `t`, `sel`, `tab`, `from` | Saved settings, camera, current time, selected object, open panel, panel to go back to |
| `sheet()` | Shows the one sheet: a panel, an object, or closed |
| `centre()` | Moves the middle of the view clear of the sheet and controls |
| `strip()`, `scrubTo()` | Paints and drags the time strip |
| `wake()`, `hush()` | Bring back or fade the controls |
| `toast()` | Short messages |
| `moveTo()` | Changes the time and refreshes everything |
| `place()` | Changes the location |
| `info()` | Object details, shown in the sheet |
| `tonight()`, `events()` | Tonight plan and coming events, both cached |
| `PANEL` | Contents of the Tonight, Search, Place and Options panels |
| `ACT` | Button actions, linked by `data-a` attributes |
| `pose()`, `solid()` | Turn and light the Moon and planets as they are at that moment |
| `globes()` | Draws the globe on the object sheet and the small ones in Tonight |
| `orient()` | Phone direction sensor |
| `window.SkyTest` | Hooks used for automated checks |

**Saved data:** place and display settings only, in browser storage under `night-sky-v1`. Keep this key and its fields when changing the app, so existing settings still load.

## Design

- Always dark, because it is used at night.
- Petrol surfaces from `#04151a` (lowest) to `#1c4853` (highest).
- Text `#e8f2f0`, secondary text `#adc8c9`, primary coral `#ff8468`.
- Jost for the lettering on the map, in the spirit of classic planetariums. Roboto for the controls.
- Material 3 components written in plain CSS: search bar, navigation bar (a rail on wide screens), extended floating button for Point phone, bottom sheet, grouped lists, switches, filled fields, chips, snackbar and touch ripple. Colour roles are variables at the top of `index.html`.
- Realistic 3D materials on top of that: brushed petrol metal, inset wells, lacquered coral button, metal switch knobs, glass over the time strip. All are lit from above.
- The sky fills the screen at every size. The controls fade after 5 seconds or when the sky is dragged, and return with a tap, a key or the mouse.
- Everything else opens in one sheet that slides up from the bottom. From 700 px wide it sits beside the navigation rail, 380 px wide.
- Coral marks only the main action, the current selection and state (and the four main compass points).
- Every empty or refused case has its own message: no sunset, no planets, nothing found, location or direction refused.

## Hosting

1. Upload the `sky/` folder to any static host, such as Cloudflare Pages, Netlify or GitHub Pages.
2. Serve it over HTTPS. Offline use, location and phone direction need it.
3. After changing files, raise the version (now `sky-v5`) at the top of `sw.js`.

To run it on a computer, start `python3 -m http.server` in the folder above and open `http://localhost:8000/sky/`.

## Tested

- Jupiter, Moon and Saturn: the map's height and direction matched Astronomy Engine's own horizon calculation.
- No script errors in a browser at 320 x 568, 390 x 800, 800 x 370 and 1280 x 760.
- Safari's engine (WebKitGTK), not only Chrome. The two measure the page in a different order.
- Point phone with simulated sensor readings, and offline use after the first visit.
- Places where the Sun does not set or rise (Tromsø, North Pole) and the southern hemisphere (Sydney).

Not tested: the phone direction feature with a real phone's sensors.

## Known limits

- With typed coordinates, times use the device's time zone, not that place's.
- Meteor shower peaks are fixed yearly dates, and the hourly rates are approximate.
- Atmospheric refraction is not applied to the map, so objects right at the horizon appear slightly too low.
- The Milky Way is a real photo panorama, softened, placed by galactic coordinates.
- The landscape is one fixed photo, not the real view from the chosen place. Its hills are drawn at under half their height so they hide less of the sky.
- The Moon, Sun and planets are drawn larger than they look. Star globes are illustrations.
- No weather, light pollution, satellites, space station or notifications.

## Next steps

1. Test the phone direction feature on a real phone.
2. Add a cloud forecast to Tonight.
3. Add space station passes.
4. Use the correct time zone for typed coordinates.
