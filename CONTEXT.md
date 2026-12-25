# Night sky guide: project context

Status: first version finished, not hosted yet (December 2026).

## What it is

A web app that shows the sky above any place at any time and tells you what is worth looking at tonight. It is a star map and stargazing planner for phones and computers. It was inspired by the SkyView app, but has its own name, design and code.

## Features

- **Sky map:** drag, zoom, or show the whole sky. Contains 5,044 stars (to magnitude 6), 88 constellations, the Sun, Moon and planets, 110 Messier objects and a Milky Way glow.
- **Object details:** tap an object for its direction, height, brightness, distance (Sun, Moon and planets), and rise, highest and set times. "Go to when it's up" jumps to a time when it is visible.
- **Tonight:** sunset, sunrise, hours of full darkness, Moon phase, best time for each planet, and easy targets up now.
- **Coming up:** new and full Moons, lunar and solar eclipses visible from the chosen place, and meteor showers.
- **Time:** slider 12 hours each way, Play, Tonight, Now, or any date from 1900 to 2100.
- **Place:** 24 cities (default Berlin) or typed coordinates. "Use my location" appears once hosted.
- **Show:** layers on or off, faintest stars, red night light, constellation names in Latin, English or German.
- **Point phone:** the map follows the phone's direction. Appears only when hosted, on touch devices.
- **Keyboard:** arrow keys look around, plus and minus zoom, when the map has focus.
- By day, the app opens on tonight's dark sky.

## Technology

Plain HTML, CSS and JavaScript. No framework, build step, server, account, tracking or outside requests.

| File | Purpose |
|---|---|
| `index.html` | Layout and all styling |
| `app.js` | All app logic and drawing |
| `sky-data.js` | Global `SKY`: stars, names, constellations, lines, Messier objects |
| `astronomy.browser.min.js` | Astronomy Engine 2.1.19: positions, rise and set, phases, eclipses |
| `jost-latin-wght-normal.woff2` | Jost font |
| `sw.js` | Offline copy after the first visit |
| `manifest.webmanifest`, `icon-*.png` | Home screen install |
| `LICENSES.txt` | Licences for the data, library and font |

## How the code works

1. Each object is stored as a J2000 unit vector.
2. `compute()` builds one rotation matrix for the current time and place, and updates the Sun, Moon and planets as seen from that place.
3. `turn()` rotates a vector into the local horizon (x north, y west, z up). `altaz()` turns it into height and direction.
4. `proj()` maps it to the screen with a stereographic projection.
5. `draw()` paints the canvas. `ask()` queues a redraw, so drawing happens only when something changes.

Other main parts of `app.js`:

| Name | Role |
|---|---|
| `CITIES`, `PL`, `MT`, `SHOWERS` | City list, planets, Messier types, meteor showers |
| `set`, `view`, `t`, `sel`, `tab` | Saved settings, camera, current time, selected object, open panel |
| `moveTo()` | Changes the time and refreshes everything |
| `place()` | Changes the location |
| `info()` | Object details card |
| `tonight()`, `events()` | Tonight plan and coming events, both cached |
| `PANEL` | Contents of the Tonight, Search, Place and Show panels |
| `ACT` | Button actions, linked by `data-a` attributes |
| `orient()` | Phone direction sensor |
| `window.SkyTest` | Hooks used for automated checks |

**Saved data:** place and display settings only, in browser storage under `night-sky-v1`. Keep this key and its fields when changing the app, so existing settings still load.

## Design

- Always dark, because it is used at night.
- Petrol: background `#06242c`, panels `#0c3640`, lines `#24545e`.
- Text `#eef6f2`, secondary text `#a5c3c4`, accent coral `#ff8468`.
- Jost, in the spirit of classic planetarium lettering.
- Phone: map on top, time bar and tabs below, panels cover the map. From 860 px wide: map on the left, panel on the right.

## Hosting

1. Upload the `sky/` folder to any static host, such as Cloudflare Pages, Netlify or GitHub Pages.
2. Serve it over HTTPS. Offline use, location and phone direction need it.
3. After changing files, raise the version `sky-v1` at the top of `sw.js`.

To run it on a computer, start `python3 -m http.server` in the folder above and open `http://localhost:8000/sky/`.

## Tested

- Jupiter, Moon and Saturn: the map's height and direction matched Astronomy Engine's own horizon calculation.
- No script errors in a browser at 390 x 800 and 1200 x 760.
- Places where the Sun does not set or rise (Tromsø, North Pole) and the southern hemisphere (Sydney).

Not tested: a real phone, the phone direction feature, or offline use on a live host.

## Known limits

- With typed coordinates, times use the device's time zone, not that place's.
- Meteor shower peaks are fixed yearly dates, and the hourly rates are approximate.
- Atmospheric refraction is not applied to the map, so objects right at the horizon appear slightly too low.
- The Milky Way is an artistic glow, not an exact map.
- No weather, light pollution, satellites, space station or notifications.

## Next steps

1. Host it and test on a real phone, especially the phone direction feature.
2. Add a cloud forecast to Tonight.
3. Add space station passes.
4. Use the correct time zone for typed coordinates.
