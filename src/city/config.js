// Everything you would normally tweak: map extent, islands, camera, motion, colours. Landmarks live in landmarks.js.

export const EX = 1.6 // terrain height exaggeration
export const CITY = [37.7, 37.845, -122.525, -122.3] // [S, N, W, E] detailed terrain (z12) + OSM extent
export const REGION = [37.33, 38.22, -123.05, -121.8] // coarse ring (z10): Marin, East Bay hills, Mt Diablo, the Peninsula
// islands get z14 terrain and a fine mesh; build-sf-osm.py keeps every building inside these boxes too
export const ISLANDS = [
  { box: [37.824, 37.8295, -122.4265, -122.4195], step: 12 },
  { box: [37.805, 37.833, -122.38, -122.358], step: 20 },
]
export const HOME = { pos: [4240, 6970, 10505], tgt: [-1200, 0, -800] } // overview camera, scene metres

// Camera motion (see camera.js for yaw / pitch / dist). Opening an app = swing, then dolly; heading is kept throughout.
export const MOTION = {
  swing: { ms: 1000 }, // aim at the landmark and tilt to `view.pitch`, staying at the current distance
  dolly: { ms: 1400 }, // then push straight in to `view.dist`
  view: { pitch: 33, dist: 2025 }, // the open app's framing: degrees above the horizon, metres from the landmark
  back: { ms: 1800 }, // close / Overview: fly back in one eased leg
}

// Load-in (reveal.js): a wavefront per layer runs out from Civic Center, in this order. `at(t)` = its radius in metres after
// t seconds, `max` = the radius that ends the stage, `band` = metres of glow behind the front (for buildings: the distance over
// which one rises), `gap` = seconds the stage before it must have been running.
export const INTRO = {
  coast: { at: (t) => 7500 * t, max: 16000, band: 1400, gap: 0 },
  ground: { at: (t) => 8000 * t + 5000 * t ** 3, max: 70000, band: 1800, gap: 0.5 }, // terrain, sea, bridges, ferry routes
  roads: { at: (t) => 7000 * t, max: 16000, band: 1200, gap: 0.5 }, // and the traffic on them
  blds: { at: (t) => 4500 * t, max: 17000, band: 1600, gap: 0.6 },
}

// 3D colours. The DOM accent / cyan come from the CSS variables in src/styles/theme.css.
// The tokens are RGB triples ("255 178 63"); this module is only evaluated in the browser (scene.js is imported on mount).
const css = (name) =>
  `rgb(${getComputedStyle(document.documentElement).getPropertyValue(name).trim().split(/\s+/).join(',')})`
export const COLOR = {
  bg: css('--bg'),
  accent: css('--accent'),
  cyan: css('--cyan'),
  sea: 0x2f6dff,
  coast: 0x9ff4ff,
  building: 0x03141b,
  goldenGate: 0xff5a1f,
  bayBridge: 0xdfe9ff,
}
