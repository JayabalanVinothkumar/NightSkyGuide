{
const A = Astronomy, D = Math.PI / 180, $ = s => document.querySelector(s), cv = $('#c'), g = cv.getContext('2d');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const still = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(pointer:coarse)').matches, hosted = !window.claude && isSecureContext;
const CITIES = [['Berlin', 52.52, 13.405, 'Europe/Berlin'], ['Hamburg', 53.55, 9.99, 'Europe/Berlin'], ['Munich', 48.14, 11.58, 'Europe/Berlin'], ['Zurich', 47.38, 8.54, 'Europe/Zurich'], ['Vienna', 48.21, 16.37, 'Europe/Vienna'], ['Paris', 48.86, 2.35, 'Europe/Paris'], ['London', 51.51, -.13, 'Europe/London'], ['Madrid', 40.42, -3.7, 'Europe/Madrid'], ['Rome', 41.9, 12.5, 'Europe/Rome'], ['Istanbul', 41.01, 28.98, 'Europe/Istanbul'], ['Dubai', 25.2, 55.27, 'Asia/Dubai'], ['Mumbai', 19.08, 72.88, 'Asia/Kolkata'], ['Delhi', 28.61, 77.21, 'Asia/Kolkata'], ['Bengaluru', 12.97, 77.59, 'Asia/Kolkata'], ['Chennai', 13.08, 80.27, 'Asia/Kolkata'], ['Singapore', 1.35, 103.82, 'Asia/Singapore'], ['Tokyo', 35.68, 139.69, 'Asia/Tokyo'], ['Sydney', -33.87, 151.21, 'Australia/Sydney'], ['Cape Town', -33.92, 18.42, 'Africa/Johannesburg'], ['São Paulo', -23.55, -46.63, 'America/Sao_Paulo'], ['New York', 40.71, -74.01, 'America/New_York'], ['Chicago', 41.88, -87.63, 'America/Chicago'], ['Denver', 39.74, -104.99, 'America/Denver'], ['Los Angeles', 34.05, -118.24, 'America/Los_Angeles']];
const PL = [['Sun', '#ffe9b0', 'Our star'], ['Moon', '#f1efe6', 'Earth’s moon'], ['Mercury', '#d8c7b0', 'Planet'], ['Venus', '#fff6d8', 'Planet'], ['Mars', '#ff9a6b', 'Planet'], ['Jupiter', '#f6dcb4', 'Planet'], ['Saturn', '#ecd694', 'Planet'], ['Uranus', '#a9e6e4', 'Planet'], ['Neptune', '#8fb4ff', 'Planet']];
const MT = { e: 'Elliptical galaxy', gc: 'Globular star cluster', i: 'Irregular galaxy', oc: 'Open star cluster', pn: 'Planetary nebula', pos: 'Star group', rn: 'Reflection nebula', s: 'Spiral galaxy', sfr: 'Star-forming nebula', snr: 'Supernova remnant' };
const SHOWERS = [['Quadrantids', 1, 3, 110], ['Lyrids', 4, 22, 18], ['Eta Aquariids', 5, 6, 50], ['Perseids', 8, 12, 100], ['Orionids', 10, 21, 20], ['Leonids', 11, 17, 10], ['Geminids', 12, 14, 150], ['Ursids', 12, 22, 10]];
const DIRS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'], dirName = az => DIRS[Math.round(az / 45) % 8];

/* ---------- saved choices ---------- */
let set = { place: CITIES[0], lines: true, names: true, stars: true, messier: true, milky: true, red: false, mag: 5.6, lang: 1 };
try { const o = JSON.parse(localStorage.getItem('night-sky-v1')); if (o && Array.isArray(o.place) && isFinite(o.place[1]) && isFinite(o.place[2])) { new Intl.DateTimeFormat('en', { timeZone: o.place[3] }); set = { ...set, ...o }; } } catch {}
const keep = () => { try { localStorage.setItem('night-sky-v1', JSON.stringify(set)); } catch {} };
let base = Date.now(), t = base, live = true, playing = false, view = { az: 180, alt: 38, fov: 105 }, sel = null, tab = innerWidth < 860 ? 'sky' : 'tonight', find = '', compass = null;
let obs = new A.Observer(set.place[1], set.place[2], 0);

/* ---------- time in the chosen place ---------- */
const fmt = (d, o) => new Intl.DateTimeFormat('en-GB', { timeZone: set.place[3], ...o }).format(d);
const hm = d => d ? fmt(d.date || d, { hour: '2-digit', minute: '2-digit' }) : '–', day = d => fmt(d.date || d, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const offset = ms => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: set.place[3], year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' }).formatToParts(ms).map(x => [x.type, +x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000; };
const toLocal = ms => new Date(ms + offset(ms)).toISOString().slice(0, 16), fromLocal = s => { const u = Date.parse(s + 'Z'); let r = u - offset(u); return u - offset(r); };

/* ---------- sky positions: every object is a unit vector in J2000, turned into the local horizon by one matrix ---------- */
const vec = (ra, de) => [Math.cos(de * D) * Math.cos(ra * D), Math.cos(de * D) * Math.sin(ra * D), Math.sin(de * D)];
const stars = []; for (let i = 0; i < SKY.S.length; i += 4) { const [ra, de, mag, bv] = SKY.S.slice(i, i + 4), n = SKY.N[i / 4]; stars.push({ k: 'star', ra, de, mag, v: vec(ra, de), col: bv < 0 ? '#bcd6ff' : bv < .4 ? '#eaf2ff' : bv < .9 ? '#fff7e6' : bv < 1.4 ? '#ffe0b8' : '#ffc79a', name: n?.[0] || '', bayer: n?.[1] || '', con: n?.[2] || '' }); }
const conById = {}, cons = SKY.C.filter(c => !conById[c[0]] && (conById[c[0]] = c)).map(c => ({ k: 'con', id: c[0], names: [c[1], c[2], c[3]], rank: c[4], ra: c[5], de: c[6], v: vec(c[5], c[6]) }));
const lines = SKY.G.map(([id, ls]) => ({ id, ls: ls.map(l => l.map(p => vec(...p))) }));
const mess = SKY.M.map(m => ({ k: 'mess', name: m[0], alt: m[1], type: m[2], mag: m[3], ra: m[4], de: m[5], v: vec(m[4], m[5]) }));
const bodies = PL.map(p => ({ k: 'body', name: p[0], col: p[1], what: p[2], body: p[0], v: [0, 0, 1] }));
const cname = c => c.names[set.lang], title = o => o.k === 'con' ? cname(o) : o.k === 'mess' ? o.name + (o.alt ? ' ' + o.alt : '') : o.name || (o.bayer + ' in ' + cname(cons.find(c => c.id === o.con) || { names: [o.con, o.con, o.con] }));
const gal = A.Rotation_GAL_EQJ(), haze = []; { let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 330; i++) { const l = r() * 360, near = Math.cos(l * D / 2) ** 2, b = (r() + r() - 1) * (5 + 9 * near), v = vec(l, b), R = gal.rot; haze.push({ v: [0, 1, 2].map(j => R[0][j] * v[0] + R[1][j] * v[1] + R[2][j] * v[2]), a: .035 + .06 * near * r(), r: 5 + 7 * r() }); } }
let rot, sunAlt = -90;
const turn = v => { const R = rot.rot; return [R[0][0] * v[0] + R[1][0] * v[1] + R[2][0] * v[2], R[0][1] * v[0] + R[1][1] * v[1] + R[2][1] * v[2], R[0][2] * v[0] + R[1][2] * v[1] + R[2][2] * v[2]]; };
const altaz = v => { const h = turn(v); return { alt: Math.asin(Math.max(-1, Math.min(1, h[2]))) / D, az: (Math.atan2(-h[1], h[0]) / D + 360) % 360 }; };
function compute() {
  const T = A.MakeTime(new Date(t)); rot = A.Rotation_EQJ_HOR(T, obs);
  for (const b of bodies) { const q = A.Equator(b.body, T, obs, false, true), L = q.vec.Length(); b.v = [q.vec.x / L, q.vec.y / L, q.vec.z / L]; b.dist = q.dist; }
  sunAlt = altaz(bodies[0].v).alt; phase = A.MoonPhase(T); T0 = T;
}
let phase = 0, T0, W = 0, H = 0, k = 1, cam = {}, hits = [];
function setCam() { const a = view.az * D, h = view.alt * D, s = Math.sin, c = Math.cos; cam = { c: [c(h) * c(a), -c(h) * s(a), s(h)], r: [-s(a), -c(a), 0], u: [-s(h) * c(a), s(h) * s(a), c(h)] }; k = Math.min(W, H) / 2 / (2 * Math.tan(view.fov * D / 4)); }
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const proj = h => { const d = dot(h, cam.c); if (d < -.6) return null; const m = 2 * k / (1 + d); return [W / 2 + m * dot(h, cam.r), H / 2 - m * dot(h, cam.u)]; };

/* ---------- drawing ---------- */
const mix = (a, b, f) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - f) + parseInt(b.slice(i, i + 2), 16) * f).toString(16).padStart(2, '0')).join('');
const glow = document.createElement('canvas'); glow.width = glow.height = 64; { const x = glow.getContext('2d'), q = x.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#cfe9e6'); q.addColorStop(1, '#cfe9e600'); x.fillStyle = q; x.fillRect(0, 0, 64, 64); }
let queued = false; const ask = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; draw(); }); } };
function draw() {
  if (!W) return; setCam(); hits = []; const dusk = Math.max(0, Math.min(1, (sunAlt + 16) / 16)), noon = Math.max(0, Math.min(1, (sunAlt + 2) / 12)), dim = 1 - .55 * Math.max(0, Math.min(1, (sunAlt + 9) / 9));
  const hr = [W / 2, H / 2 - 2 * k * Math.cos(view.alt * D) / Math.sin(view.alt * D)], R = 2 * k / Math.sin(view.alt * D); // the horizon is a circle in this projection
  const zen = mix(mix('#031a21', '#0d4a63', dusk), '#2f86b5', noon), low = mix(mix('#12505a', '#e08a6a', dusk * .75), '#9fd0de', noon);
  const zp = proj([0, 0, 1]) || [W / 2, -H], grad = g.createRadialGradient(zp[0], zp[1], 0, zp[0], zp[1], Math.max(10, Math.hypot(W / 2 - zp[0], (hr[1] + R) - zp[1]))); grad.addColorStop(0, zen); grad.addColorStop(.55, mix(zen, low, .25)); grad.addColorStop(1, low);
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  if (set.milky) for (const z of haze) { const h = turn(z.v); if (h[2] < -.15) continue; const p = proj(h); if (!p) continue; const r = z.r * D * k * 1.5; g.globalAlpha = z.a * dim * 1.3 * (1 - dusk * .8); g.drawImage(glow, p[0] - r, p[1] - r, 2 * r, 2 * r); }
  g.globalAlpha = 1; g.lineCap = 'round'; const zoom = Math.sqrt(105 / view.fov);
  if (set.lines) for (const c of lines) { const on = sel?.k === 'con' && sel.id === c.id; g.strokeStyle = on ? '#ff8468' : '#8fcfd0'; g.globalAlpha = on ? 1 : .42 * dim; g.lineWidth = on ? 2 : 1.1; g.beginPath(); for (const l of c.ls) { let pen = false; for (const v of l) { const h = turn(v), p = h[2] > -.12 && proj(h); if (!p) { pen = false; continue; } pen ? g.lineTo(...p) : g.moveTo(...p); pen = true; } } g.stroke(); }
  const lim = Math.min(6.1, set.mag + (view.fov < 60 ? (60 - view.fov) / 60 : 0)) - noon * .8, lab = [];
  for (const s of stars) { if (s.mag > lim) break; const h = turn(s.v); if (h[2] < -.01) continue; const p = proj(h); if (!p || p[0] < -9 || p[1] < -9 || p[0] > W + 9 || p[1] > H + 9) continue;
    const r = Math.max(.55, (3.9 - s.mag * .62) * .82) * Math.min(1.7, zoom); g.globalAlpha = dim * Math.min(1, 1.15 - s.mag * .1); g.fillStyle = s.col; g.beginPath(); g.arc(p[0], p[1], r, 0, 7); g.fill(); if (s.mag < 1.3) { g.globalAlpha = .13 * dim; g.beginPath(); g.arc(p[0], p[1], r * 2.6, 0, 7); g.fill(); }
    if (s.name || s.bayer) hits.push({ o: s, p, w: s.mag }); if (set.stars && s.name && s.mag < (view.fov > 80 ? 1.6 : view.fov > 45 ? 2.6 : 4)) lab.push([s.name, p[0], p[1] + r + 13, '#dcebe8', 14, s.mag]); }
  if (set.messier) for (const m of mess) { if (m.mag > (view.fov > 80 ? 5 : view.fov > 45 ? 6.5 : 11)) continue; const h = turn(m.v); if (h[2] < 0) continue; const p = proj(h); if (!p) continue; g.globalAlpha = .8 * dim; g.strokeStyle = '#a8e0c8'; g.lineWidth = 1.3; g.setLineDash([2, 3]); g.beginPath(); g.ellipse(p[0], p[1], 7, 5, -.5, 0, 7); g.stroke(); g.setLineDash([]); hits.push({ o: m, p, w: 3 }); lab.push([m.alt || m.name, p[0], p[1] + 19, '#a8e0c8', 13, 4 + m.mag / 10]); }
  if (set.names) for (const c of cons) { if (view.fov > 80 && c.rank > 2) continue; const h = turn(c.v); if (h[2] < .04) continue; const p = proj(h); if (!p) continue; hits.push({ o: c, p, w: 9, far: 34 }); lab.push([cname(c), p[0], p[1], '#8fcfd0', 16, 2.2 + c.rank / 5]); }
  const bl = []; for (const b of [...bodies].reverse()) { const h = turn(b.v); if (h[2] < -.02) continue; const p = proj(h); if (!p) continue; const r = body(b, p, h, zoom); hits.push({ o: b, p, w: -9 }); bl.push([b.name, p[0], p[1] + r + 15, b.name === 'Sun' ? '#3a2205' : '#fff', 16, -5]); }
  g.globalAlpha = 1;
  g.fillStyle = '#04151a'; g.beginPath(); g.rect(0, 0, W, H); let first = true; // ground with a soft hill line
  for (let a = 0; a <= 360; a += 2) { const e = (1.1 + .7 * Math.sin(a * D * 3) + .5 * Math.sin(a * D * 7 + 1) + .25 * Math.sin(a * D * 23)) * D, h = [Math.cos(e) * Math.cos(a * D), -Math.cos(e) * Math.sin(a * D), Math.sin(e)], m = 2 * k / Math.max(.002, 1 + dot(h, cam.c)), x = W / 2 + m * dot(h, cam.r), y = H / 2 - m * dot(h, cam.u); first ? g.moveTo(x, y) : g.lineTo(x, y); first = false; } g.closePath(); g.fill('evenodd');
  g.textAlign = 'center'; const boxes = []; const text = (s, x, y, c, z, force) => { g.font = `500 ${z}px Jost,Futura,sans-serif`; const w = g.measureText(s).width / 2 + 4; if (x + w < 0 || x - w > W || y < 0 || y > H + 9) return; if (!force && boxes.some(b => x - w < b[2] && x + w > b[0] && y - z < b[3] && y + 3 > b[1])) return; boxes.push([x - w, y - z, x + w, y + 3]); g.fillStyle = c; g.fillText(s, x, y); };
  'N,NE,E,SE,S,SW,W,NW'.split(',').forEach((n, i) => { const a = i * 45 * D, e = -3.2 * D, p = proj([Math.cos(e) * Math.cos(a), -Math.cos(e) * Math.sin(a), Math.sin(e)]); if (p) { const wide = view.alt > 80; text(n, wide ? W / 2 + (p[0] - W / 2) * .97 : p[0], wide ? H / 2 + (p[1] - H / 2) * .97 + 5 : p[1] + 5, n.length < 2 ? '#ff8468' : '#a5c3c4', n.length < 2 ? 20 : 15, true); } });
  g.globalAlpha = Math.max(.75, dim); [...bl, ...lab.sort((a, b) => a[5] - b[5])].forEach(l => text(...l.slice(0, 5))); g.globalAlpha = 1;
  if (sel) { const h = turn(sel.v), p = proj(h); if (p && h[2] > -.02 && sel.k !== 'con') { g.strokeStyle = '#ff8468'; g.lineWidth = 2.5; g.beginPath(); g.arc(p[0], p[1], sel.body === 'Moon' || sel.body === 'Sun' ? 26 : 17, 0, 7); g.stroke(); } }
}
function body(b, p, h, zoom) {
  if (b.name === 'Sun') { const q = g.createRadialGradient(p[0], p[1], 8, p[0], p[1], 90); q.addColorStop(0, '#fff3c8'); q.addColorStop(.18, '#ffe39acc'); q.addColorStop(1, '#ffe39a00'); g.globalAlpha = 1; g.fillStyle = q; g.fillRect(p[0] - 90, p[1] - 90, 180, 180); g.fillStyle = '#fffbe8'; g.beginPath(); g.arc(p[0], p[1], 15, 0, 7); g.fill(); return 17; }
  if (b.name === 'Moon') { const r = 14 * Math.min(1.8, zoom), s = turn(bodies[0].v), q = [0, 1, 2].map(i => h[i] + .02 * (s[i] - dot(s, h) * h[i])), n = Math.hypot(...q), p2 = proj(q.map(x => x / n)) || p, a = Math.atan2(p2[1] - p[1], p2[0] - p[0]); g.globalAlpha = 1; moon(g, p[0], p[1], r, a); return r; }
  const mag = b.mag ?? (b.mag = A.Illumination(b.body, T0).mag), r = Math.max(2.2, 5.6 - mag * .75) * Math.min(1.5, zoom); if (mag > 5 && view.fov > 80) g.globalAlpha = .6; else g.globalAlpha = 1;
  g.fillStyle = b.col; g.beginPath(); g.arc(p[0], p[1], r, 0, 7); g.fill(); if (b.name === 'Saturn') { g.strokeStyle = b.col; g.lineWidth = 1.6; g.beginPath(); g.ellipse(p[0], p[1], r * 2, r * .65, -.35, 0, 7); g.stroke(); } if (mag < 1) { g.globalAlpha = .16; g.beginPath(); g.arc(p[0], p[1], r * 2.4, 0, 7); g.fill(); } return r;
}
function moon(x, cx, cy, r, a) { // lit side points along angle a, terminator is an ellipse
  x.save(); x.translate(cx, cy); x.rotate(a); x.fillStyle = '#29474d'; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill(); x.fillStyle = '#f4f1e4'; x.beginPath(); x.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); const c = Math.cos(phase * D); x.ellipse(0, 0, Math.abs(c) * r, r, 0, Math.PI / 2, -Math.PI / 2, c > 0); x.fill(); x.restore();
}

/* ---------- facts about one object ---------- */
const hiRise = (o, dir, from, days = 1) => { try { if (o.k === 'body') return A.SearchRiseSet(o.body, obs, dir, from, days); A.DefineStar('Star1', (o.ra + 360) % 360 / 15, o.de, 1000); return A.SearchRiseSet('Star1', obs, dir, from, days); } catch { return null; } };
const transit = o => { try { if (o.k !== 'body') A.DefineStar('Star1', (o.ra + 360) % 360 / 15, o.de, 1000); return A.SearchHourAngle(o.k === 'body' ? o.body : 'Star1', obs, 0, T0, 1).time; } catch { return null; } };
const high = a => a < 0 ? 'below the horizon' : a < 12 ? 'very low' : a < 30 ? 'low' : a < 60 ? 'about halfway up' : a < 80 ? 'high' : 'almost overhead';
function info() {
  const el = $('#info'); el.hidden = !sel; if (!sel) return; const o = sel, p = altaz(o.v), c = o.k === 'con' ? null : A.Constellation(...(q => [q.ra, q.dec])(A.EquatorFromVector(new A.Vector(...o.v, T0)))), cc = c && cons.find(x => x.id === c.symbol), up = hiRise(o, 1, T0), down = hiRise(o, -1, T0), tr = transit(o), I = o.k === 'body' && o.body !== 'Sun' ? A.Illumination(o.body, T0) : null;
  const mag = o.k === 'body' ? I?.mag : o.mag, need = mag == null ? '' : mag < 4 ? 'Visible without equipment from a town' : mag < 6 ? 'Visible to the eye under a dark sky' : mag < 9.5 ? 'Needs binoculars' : 'Needs a telescope';
  el.innerHTML = `<button class="x" data-a="unsel" aria-label="Close">×</button><h2>${esc(title(o))}</h2><p class="m">${o.k === 'body' ? o.what : o.k === 'mess' ? MT[o.type] || 'Deep-sky object' : o.k === 'con' ? 'Constellation' + (n => n === cname(o) ? '' : ', ' + esc(n))(o.names[set.lang === 1 ? 0 : 1]) : 'Star'}${cc ? ' in ' + esc(cname(cc)) : ''}</p>
  <p style="margin-top:6px">${p.alt > 0 ? `Look ${dirName(p.az)}, ${high(p.alt)} (${Math.round(p.alt)}°).` : `Below the horizon now.${up ? ` Rises at ${hm(up)}.` : ' It does not rise here today.'}`}</p>
  <p class="m">${p.alt > 0 && !down ? 'It does not set here today. ' : ''}${up ? 'Next rise ' + hm(up) + '. ' : ''}${down ? 'Sets ' + hm(down) + '. ' : ''}${tr && (up || p.alt > 0) ? 'Highest ' + hm(tr) + '.' : ''}</p>
  ${mag != null ? `<p class="m">Brightness ${mag.toFixed(1)}. ${o.body === 'Moon' ? Math.round(I.phase_fraction * 100) + '% lit.' : need + '.'}</p>` : ''}${o.dist ? `<p class="m">${o.body === 'Moon' ? Math.round(o.dist * 149597.871).toLocaleString('en-GB') + ' km away' : (o.dist * 149.597871).toFixed(0) + ' million km away'}</p>` : ''}
  <div class="row" style="margin-top:8px">${p.alt > 0 ? '<button class="b" data-a="goto">Centre</button>' : up ? '<button class="b" data-a="torise">Go to when it’s up</button>' : ''}</div>`;
}
function look(az, alt, fov) { const a = { ...view }, dz = ((az - a.az + 540) % 360) - 180, to = { az, alt: Math.max(3, Math.min(89.5, alt)), fov: fov || a.fov }; if (still || document.hidden) { view = to; return ask(); } const s = performance.now(), my = look.id = (look.id || 0) + 1; const f = n => { if (my !== look.id) return; const q = Math.min(1, (n - s) / 500), e = 1 - (1 - q) ** 3; view = { az: (a.az + dz * e + 360) % 360, alt: a.alt + (to.alt - a.alt) * e, fov: a.fov + (to.fov - a.fov) * e }; draw(); if (q < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); }
const pickO = (o, centre) => { sel = o; if (centre) { const p = altaz(o.v); if (p.alt > 0) look(p.az, p.alt, Math.min(view.fov, 75)); } info(); ask(); };

/* ---------- tonight ---------- */
let memo = {};
function tonight() {
  const key = [Math.floor(t / 18e5), set.place.join()].join(); if (memo.key === key) return memo;
  const S = d => ({ rise: (f, n) => A.SearchRiseSet('Sun', obs, 1, f, n), set: (f, n) => A.SearchRiseSet('Sun', obs, -1, f, n) })[d], tw = (dir, f) => { try { return A.SearchAltitude('Sun', obs, dir, f, 1, -18); } catch { return null; } };
  let sunset = sunAlt > -.8 ? S('set')(T0, 1) : null, sunrise; if (sunAlt <= -.8) { sunrise = S('rise')(T0, 1); if (sunrise) { sunset = S('set')(sunrise.AddDays(-1), 1); } } else if (sunset) sunrise = S('rise')(sunset, 1);
  const a = sunset || T0.AddDays(-.25), b = sunrise || a.AddDays(.6), n = 72, dt = (b.ut - a.ut) / n, plan = [];
  const steps = [...Array(n + 1)].map((_, i) => { const T = a.AddDays(i * dt), q = A.Equator('Sun', T, obs, true, true); return { T, sun: A.Horizon(T, obs, q.ra, q.dec).altitude }; });
  for (const bd of bodies.slice(1)) { const lim = bd.name === 'Uranus' || bd.name === 'Neptune' ? -14 : bd.name === 'Mercury' ? -4 : -6; let s = null, e = null, best = null; steps.forEach((x, i) => { const q = A.Equator(bd.body, x.T, obs, true, true), h = A.Horizon(x.T, obs, q.ra, q.dec); if (h.altitude > (bd.name === 'Mercury' ? 4 : 8) && x.sun < lim) { s ??= i; e = i; if (!best || h.altitude > best.alt) best = { alt: h.altitude, az: h.azimuth, T: x.T }; } }); plan.push({ bd, s, e, best, I: A.Illumination(bd.body, a.AddDays((b.ut - a.ut) / 2)) }); }
  const dark = sunset && tw(-1, sunset), dawn = dark && sunrise && dark.ut < sunrise.ut ? tw(1, dark) : null;
  return memo = { key, sunset, sunrise, dark: dark && sunrise && dark.ut < sunrise.ut ? dark : null, dawn, a, b, steps, n, plan };
}
const phaseName = p => p < 6 || p > 354 ? 'New moon' : p < 84 ? 'Waxing crescent' : p < 96 ? 'First quarter' : p < 174 ? 'Waxing gibbous' : p < 186 ? 'Full moon' : p < 264 ? 'Waning gibbous' : p < 276 ? 'Last quarter' : 'Waning crescent';
let ev = {};
function events() {
  const key = Math.floor(t / 864e5) + set.place.join(); if (ev.key === key) return ev.list; const L = [], add = (T, a, b) => L.push([T.date.getTime(), a, b]);
  let q = A.SearchMoonQuarter(T0); for (let i = 0; i < 4; i++) { if (q.quarter === 0) add(q.time, 'New moon', 'Darkest nights for faint objects'); if (q.quarter === 2) add(q.time, 'Full moon', 'Bright all night'); q = A.NextMoonQuarter(q); }
  let e = A.SearchLunarEclipse(T0), got = 0; for (let i = 0; i < 12 && !got; i++) { const m = A.Equator('Moon', e.peak, obs, true, true); if (e.kind !== 'penumbral' && A.Horizon(e.peak, obs, m.ra, m.dec).altitude > 0) { add(e.peak, (e.kind === 'total' ? 'Total' : 'Partial') + ' lunar eclipse', 'Moon is up here at mid-eclipse'); got = 1; } e = A.NextLunarEclipse(e.peak); }
  try { let s = A.SearchLocalSolarEclipse(T0, obs); for (let i = 0; i < 6 && s.peak.altitude < 0; i++) s = A.NextLocalSolarEclipse(s.peak.time, obs); if (s.peak.altitude > 0) add(s.peak.time, (s.kind === 'total' ? 'Total' : s.kind === 'annular' ? 'Annular' : 'Partial') + ' solar eclipse', `${Math.round(s.obscuration * 100)}% of the Sun covered here at ${hm(s.peak.time)}. Use certified eclipse glasses.`); } catch {}
  const y = +fmt(t, { year: 'numeric' }); for (const Y of [y, y + 1]) for (const [n, m, d, z] of SHOWERS) { const x = Date.UTC(Y, m - 1, d, 22); if (x > t - 864e5 && x < t + 2e10) L.push([x, n + ' meteor shower', `Peak around this night, about ${z} an hour under a perfect sky`]); }
  L.sort((a, b) => a[0] - b[0]); return (ev = { key, list: L }).list;
}
const PANEL = {
  sky: () => '',
  tonight() {
    const N = tonight(), I = A.Illumination('Moon', T0), pct = x => Math.max(0, Math.min(100, (x.ut - N.a.ut) / (N.b.ut - N.a.ut) * 100)), col = s => s > -1 ? '#d98d6c' : s > -6 ? '#a5706a' : s > -12 ? '#3f6470' : s > -18 ? '#164450' : '#021217', cur = pct(T0), good = N.plan.filter(p => p.best && p.bd.name !== 'Moon');
    return `<h2>Tonight over ${esc(set.place[0])}</h2>${N.sunset ? `<div class="night" style="background:linear-gradient(90deg,${N.steps.filter((_, i) => i % 6 === 0).map(s => col(s.sun)).join(',')})">${T0.ut >= N.a.ut ? `<i style="left:${cur}%"></i>` : ''}</div><div class="row m"><span>Sunset ${hm(N.sunset)}</span><span style="margin-left:auto">Sunrise ${N.sunrise ? hm(N.sunrise) : '–'}</span></div><p>${N.dark ? `Fully dark from ${hm(N.dark)}${N.dawn ? ` to ${hm(N.dawn)}` : ''}.` : 'It does not get fully dark tonight.'}</p>` : '<p>The Sun does not set here today.</p>'}
    <button class="li" data-a="sel" data-v="b:Moon" style="margin-top:12px"><canvas id="mo" width="120" height="120" style="position:static;width:60px;height:60px;flex:none"></canvas><span><b>${phaseName(phase)}</b>, ${Math.round(I.phase_fraction * 100)}% lit<br><span class="m">${I.phase_fraction > .5 ? 'Its light will hide faint stars while it is up' : 'Good for faint stars'}</span></span></button>
    <h2>Planets worth finding</h2>${good.sort((a, b) => a.I.mag - b.I.mag).map(p => `<button class="li" data-a="plan" data-v="${p.bd.name}" data-t="${p.best.T.date.getTime()}"><span class="orb" style="background:${p.bd.col}"></span><span><b>${p.bd.name}</b> ${p.s === p.e ? 'around ' + hm(N.steps[p.s].T) : hm(N.steps[p.s].T) + ' to ' + hm(N.steps[p.e].T)}<br><span class="m">Best at ${hm(p.best.T)}, ${high(p.best.alt)} in the ${dirName(p.best.az)}${p.I.mag > 5.5 ? '. Needs binoculars' : ''}</span><span class="vis" style="display:block"><i style="left:${p.s / N.n * 100}%;width:${Math.max(2, (p.e - p.s) / N.n * 100)}%"></i></span></span></button>`).join('') || '<p>No planets are well placed tonight.</p>'}
    ${(l => l.length ? `<p class="m" style="margin-top:8px">Not well placed tonight: ${l.join(', ')}.</p>` : '')(N.plan.filter(p => !p.best && p.bd.name !== 'Moon').map(p => p.bd.name))}
    <h2>Easy targets up now</h2>${targets()}<h2>Coming up</h2>${events().slice(0, 9).map(e => `<div class="li"><span></span><span><b>${e[1]}</b><br><span class="m">${e[2]}</span></span><span>${day(new Date(e[0]))}</span></div>`).join('')}<p class="m" style="margin-top:14px">Weather and street lights are not included. Meteor rates are approximate.</p>`;
  },
  find() { return `<h2>Search the sky</h2><input id="q" type="search" placeholder="Orion, Jupiter, M31, Sirius" aria-label="Search the sky" value="${esc(find)}" autocomplete="off"><div id="res">${results()}</div>`; },
  place() { const p = set.place; return `<h2>Where are you?</h2><label>City<select id="city"><option value="">Other place</option>${CITIES.map((c, i) => `<option value="${i}"${c[0] === p[0] ? ' selected' : ''}>${c[0]}</option>`).join('')}</select></label>${hosted && navigator.geolocation ? '<div class="row" style="margin-top:12px"><button class="b" data-a="gps">Use my location</button></div>' : ''}<div class="two"><label>Latitude<input id="lat" type="number" step="any" min="-90" max="90" value="${+p[1]}"></label><label>Longitude<input id="lon" type="number" step="any" min="-180" max="180" value="${+p[2]}"></label></div><p class="m" style="margin-top:6px">North and east are positive. Times are shown for ${esc(p[3])}.</p><div class="row" style="margin-top:12px"><button class="b" data-a="coords">Use these coordinates</button></div><p id="perr" style="color:var(--hot)"></p><h2>Date and time there</h2><input type="datetime-local" id="dt" aria-label="Date and time" value="${toLocal(t)}">`; },
  show() { const c = (k, s) => `<label class="ck"><input type="checkbox" id="s-${k}" data-s="${k}" ${set[k] ? 'checked' : ''}>${s}</label>`; return `<h2>On the map</h2>${c('lines', 'Constellation lines')}${c('names', 'Constellation names')}${c('stars', 'Star names')}${c('messier', 'Galaxies, nebulae and clusters')}${c('milky', 'Milky Way')}<label>Faintest stars<input type="range" id="mag" min="3" max="6" step="0.1" value="${+set.mag}"></label><label>Constellation names in<select id="lang"><option value="1"${set.lang === 1 ? ' selected' : ''}>Latin</option><option value="0"${set.lang === 0 ? ' selected' : ''}>English</option><option value="2"${set.lang === 2 ? ' selected' : ''}>German</option></select></label><h2>Outdoors</h2>${c('red', 'Red light, to keep your eyes used to the dark')}`; }
};
const byName = {}; stars.forEach(s => { if (s.name) byName['s:' + s.name] = s; }); cons.forEach(c => byName['c:' + c.id] = c); mess.forEach(m => byName['m:' + m.name] = m); bodies.forEach(b => byName['b:' + b.name] = b);
const row = ([key, o]) => { const p = altaz(o.v); return `<button class="li" data-a="sel" data-v="${esc(key)}"><span></span><span><b>${esc(title(o))}</b><br><span class="m">${o.k === 'con' ? 'Constellation' : o.k === 'mess' ? MT[o.type] : o.k === 'body' ? o.what : 'Star'}</span></span><span class="m">${p.alt > 0 ? dirName(p.az) + ', ' + Math.round(p.alt) + '°' : 'not up'}</span></button>`; };
const targets = () => ['m:M45', 'm:M42', 'm:M31', 'm:M13', 'm:M44', 'm:M8', 'm:M7', 'c:Ori', 'c:UMa', 'c:Cas', 'c:Cyg', 'c:Sco', 'c:Leo', 'c:Cru', 'c:Lyr'].map(x => [x, byName[x]]).filter(x => altaz(x[1].v).alt > 22).slice(0, 5).map(row).join('') || '<p>Nothing bright is well placed right now.</p>';
function results() { const q = find.trim().toLowerCase(); const all = Object.entries(byName), l = q ? all.filter(([, o]) => (o.k === 'con' ? [...o.names, o.id] : [o.name, o.alt || '']).some(n => n.toLowerCase().replace(/^m /, 'm').includes(q.replace(/^m (?=\d)/, 'm')))).sort((a, b) => (b[1].name || b[1].names[1]).toLowerCase().startsWith(q) - (a[1].name || a[1].names[1]).toLowerCase().startsWith(q)) : all.filter(([k]) => /^b:|^c:(Ori|UMa|Cas|Cyg|Cru)$/.test(k)); return l.slice(0, 30).map(row).join('') || '<p style="margin-top:14px">Nothing found. Try a star, planet, constellation or a number such as M42.</p>'; }

/* ---------- screen updates ---------- */
function panel() { const el = $('#panel'), wide = innerWidth >= 860; if (wide && tab === 'sky') tab = 'tonight'; el.hidden = tab === 'sky'; el.innerHTML = PANEL[tab](); $('#tabs').innerHTML = [['sky', 'Sky'], ['tonight', 'Tonight'], ['find', 'Search'], ['place', 'Place'], ['show', 'Show']].map(([k, n]) => `<button data-a="tab" data-v="${k}" data-t="${k}" aria-pressed="${tab === k}">${n}</button>`).join(''); const m = $('#mo'); if (m) moon(m.getContext('2d'), 60, 60, 54, (phase < 180 ? 0 : Math.PI) + (set.place[1] < 0 ? Math.PI : 0)); }
const label = () => { $('#when').textContent = fmt(t, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + (sunAlt > -.8 ? ', day' : sunAlt > -18 ? ', twilight' : ', dark'); $('#place').textContent = set.place[0]; $('#play').textContent = playing ? 'Pause' : 'Play'; $('#play').setAttribute('aria-pressed', playing); $('#red').hidden = !set.red; };
const dirs = () => $('#dirs').innerHTML = (hosted && touch && 'DeviceOrientationEvent' in window ? `<button class="b" data-a="compass" aria-pressed="${!!compass}">Point phone</button>` : '') + `<button class="b" data-a="dome">Whole sky</button><button class="b" data-a="in" aria-label="Zoom in">+</button><button class="b" data-a="out" aria-label="Zoom out">−</button>`;
function moveTo(ms, o = {}) { t = Math.max(Date.UTC(1900, 0), Math.min(Date.UTC(2100, 0), ms)); live = !!o.live; if (!o.scrub) { base = t; $('#scrub').value = 0; } bodies.forEach(b => delete b.mag); compute(); label(); if (sel && !playing) info(); if (!o.quiet && tab === 'tonight') panel(); ask(); }
function place(p) { set.place = p; keep(); obs = new A.Observer(p[1], p[2], 0); moveTo(t, { live }); panel(); }
const zoomBy = f => { view.fov = Math.max(12, Math.min(205, view.fov * f)); ask(); };
const ACT = {
  tab: v => { tab = v; panel(); $('#panel').scrollTop = 0; if (v === 'find' && !touch) $('#q').focus(); }, now: () => { playing = false; moveTo(Date.now(), { live: true }); },
  dark: () => { playing = false; const N = tonight(), T = N.dark || N.sunset; T ? moveTo(T.date.getTime() + (N.dark ? 18e5 : 54e5)) : moveTo(Date.now(), { live: true }); },
  play: () => { playing = !playing; label(); if (playing) requestAnimationFrame(tick); else moveTo(t); }, dome: () => look(180, 89.5, 204), in: () => zoomBy(.75), out: () => zoomBy(1.33), unsel: () => { sel = null; info(); ask(); }, goto: () => pickO(sel, true),
  torise: () => { const u = hiRise(sel, 1, T0); if (!u) return; const o = sel, d = hiRise(o, -1, u), T = u.date.getTime() + Math.min(2.5 * 36e5, d ? (d.ut - u.ut) * 432e5 : 9e6); moveTo(T); pickO(o, true); },
  sel: v => { const o = byName[v]; if (innerWidth < 860) { tab = 'sky'; panel(); } pickO(o, true); }, plan: (v, b) => { moveTo(+b.dataset.t); ACT.sel('b:' + v); },
  coords: () => { const a = parseFloat($('#lat').value), o = parseFloat($('#lon').value); if (!(Math.abs(a) <= 90 && Math.abs(o) <= 180)) return $('#perr').textContent = 'Latitude must be -90 to 90 and longitude -180 to 180.'; place(['My place', a, o, Intl.DateTimeFormat().resolvedOptions().timeZone]); },
  gps: () => navigator.geolocation.getCurrentPosition(p => place(['My location', +p.coords.latitude.toFixed(2), +p.coords.longitude.toFixed(2), Intl.DateTimeFormat().resolvedOptions().timeZone]), () => { const e = $('#perr'); if (e) e.textContent = 'Your location is not available. Pick a city or type coordinates.'; }),
  compass: async () => { if (compass) { stopC(); return; } try { if (DeviceOrientationEvent.requestPermission && await DeviceOrientationEvent.requestPermission() !== 'granted') return; } catch { return; } compass = { off: 0, seen: false }; addEventListener('deviceorientationabsolute', orient); addEventListener('deviceorientation', orient); view.fov = 70; dirs(); setTimeout(() => { if (compass && !compass.seen) stopC(); }, 2000); }
};
const stopC = () => { compass = null; removeEventListener('deviceorientationabsolute', orient); removeEventListener('deviceorientation', orient); dirs(); };
function orient(e) { // where the back of the phone points
  if (!compass || e.beta == null || (compass.abs && e.type === 'deviceorientation')) return; compass.seen = true; if (e.type === 'deviceorientationabsolute') compass.abs = true; let al = e.alpha || 0; if (e.webkitCompassHeading != null) { if (compass.cal == null || Math.abs(e.beta) < 50) compass.cal = 360 - e.webkitCompassHeading - al; al += compass.cal; }
  const a = al * D, b = e.beta * D, c = e.gamma * D, s = Math.sin, k = Math.cos, x = -(k(a) * s(c) + s(a) * s(b) * k(c)), y = -(s(a) * s(c) - k(a) * s(b) * k(c)), z = -k(b) * k(c), az = (Math.atan2(x, y) / D + compass.off + 720) % 360, alt = Math.max(3, Math.min(89, Math.asin(z) / D)), d = ((az - view.az + 540) % 360) - 180; view.az = (view.az + d * .2 + 360) % 360; view.alt += (alt - view.alt) * .2; ask();
}
let last = 0; function tick(n) { if (!playing) return; if (n - last > 33) { last = n; moveTo(t + 9e4, { quiet: true }); } requestAnimationFrame(tick); }
setInterval(() => { if (live && !document.hidden) { t = base = Date.now(); compute(); label(); ask(); } }, 15000);

document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) ACT[b.dataset.a](b.dataset.v, b); });
document.addEventListener('input', e => { const i = e.target; if (i.id === 'q') { find = i.value; $('#res').innerHTML = results(); } if (i.id === 'scrub') { playing = false; moveTo(base + i.value * 6e4, { scrub: true, quiet: true }); } if (i.id === 'mag') { set.mag = +i.value; keep(); ask(); } });
document.addEventListener('change', e => { const i = e.target; if (i.dataset.s) { set[i.dataset.s] = i.checked; keep(); label(); ask(); } if (i.id === 'lang') { set.lang = +i.value; keep(); info(); ask(); } if (i.id === 'city' && i.value !== '') place(CITIES[i.value]); if (i.id === 'dt' && i.value) moveTo(fromLocal(i.value)); if (i.id === 'scrub' && tab === 'tonight') panel(); });
const pts = new Map(); let moved = 0, pinch = 0;
cv.addEventListener('pointerdown', e => { look.id = (look.id || 0) + 1; try { cv.setPointerCapture(e.pointerId); } catch {} pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) moved = 0; pinch = 0; });
cv.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy);
  if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoomBy(pinch / d); pinch = d; return; }
  const z = 1 / k / D, da = dx * z / Math.max(.3, Math.cos(view.alt * D)); if (compass) compass.off -= da; view.az = (view.az - da + 360) % 360; view.alt = Math.max(3, Math.min(89.5, view.alt + dy * z)); ask(); });
const up = e => { if (!pts.delete(e.pointerId) || moved > 8 || e.type !== 'pointerup') return; const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, c = hits.map(h => ({ ...h, d: Math.hypot(h.p[0] - x, h.p[1] - y) })).filter(h => h.d < (h.far || 24)).sort((a, b) => a.d + a.w * 2 - b.d - b.w * 2)[0]; if (c) pickO(c.o); else ACT.unsel(); };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', e => { e.preventDefault(); zoomBy(Math.exp(e.deltaY * .0015)); }, { passive: false });
cv.addEventListener('keydown', e => { const s = view.fov / 12, m = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, s], ArrowDown: [0, -s] }[e.key]; if (m) { view.az = (view.az + m[0] + 360) % 360; view.alt = Math.max(3, Math.min(89.5, view.alt + m[1])); e.preventDefault(); ask(); } if (e.key === '+' || e.key === '=') zoomBy(.8); if (e.key === '-') zoomBy(1.25); });
const ro = new ResizeObserver(() => { const d = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); draw(); }); 
matchMedia('(min-width:860px)').addEventListener('change', panel);
window.claude?.hot?.snapshot?.(() => ({ t: live ? 0 : t, view, tab, find }));
compute(); dirs(); label(); panel(); ro.observe(cv); document.fonts?.ready.then(ask);
if (sunAlt > -6) ACT.dark(); // by day, open on tonight's sky
window.claude?.hot?.ready?.(d => { if (!d?.view) return; view = d.view; tab = PANEL[d.tab] ? d.tab : tab; find = d.find || ''; if (d.t) moveTo(d.t); panel(); ask(); });
window.SkyTest = { byName, altaz, set: ms => moveTo(ms), place, tonight, events, view: v => { view = v; draw(); }, state: () => ({ t, sunAlt, phase, view }) };
if (hosted && location.protocol === 'https:' && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
