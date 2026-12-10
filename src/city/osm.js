// OpenStreetMap layer: buildings, roads and the traffic running on them. Data = the static snapshot.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { COLOR } from './config.js'
import { rnd, polyline, lines, segs, movers } from './geo.js'

// → { blds: [{ h, pts }], roads: [{ deck, pts }], coast: [pts] }, pts in scene [x, z]
// sf-osm.json = { b: [[h, x, z, x, z, ...]], r: [[deck, x, z, ...]], c: [[x, z, ...]] }; built by build-sf-osm.py
export async function loadOSM() {
  const d = await (await fetch('/city/sf-osm.json')).json(),
    pairs = (a) => {
      const o = []
      for (let i = 0; i < a.length; i += 2) o.push([a[i], a[i + 1]])
      return o
    }
  return {
    blds: d.b.map(([h, ...a]) => ({ h, pts: pairs(a) })),
    roads: d.r.map(([deck, ...a]) => ({ deck: !!deck, pts: pairs(a) })),
    coast: d.c.map(pairs),
  }
}
// extruded footprints seated on the terrain at their centroid; dark fill + edges that brighten with height.
// Every vertex carries `rise` = [ground height, the building's distance from the origin (a little scattered)] for the load-in.
// → { group, count }
export function buildBuildings(blds, groundY) {
  const fills = [],
    edges = []
  blds.forEach(({ pts, h }, i) => {
    if (pts.length < 4) return
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length,
      cz = pts.reduce((s, p) => s + p[1], 0) / pts.length,
      y = groundY(cx, cz),
      far = Math.hypot(cx, cz) + ((i * 0.618) % 1) * 700
    const g = new THREE.ExtrudeGeometry(
      new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))),
      { depth: h, bevelEnabled: false },
    )
    g.deleteAttribute('uv')
    g.deleteAttribute('normal')
    g.translate(0, 0, y)
    const e = new THREE.EdgesGeometry(g, 30),
      p = e.attributes.position,
      c = []
    for (let k = 0; k < p.count; k++) {
      const u = Math.min(1, p.getZ(k) / 240) // z is still up here
      c.push(0.05 + 0.55 * u, 0.45 + 0.5 * u, 0.55 + 0.45 * u)
    }
    e.setAttribute('color', new THREE.Float32BufferAttribute(c, 3))
    for (const q of [g, e]) {
      const n = q.attributes.position.count,
        r = new Float32Array(n * 2)
      for (let k = 0; k < n; k++) r.set([y, far], k * 2)
      q.setAttribute('rise', new THREE.BufferAttribute(r, 2))
    }
    fills.push(g)
    edges.push(e)
  })
  const group = new THREE.Group().add(
    new THREE.Mesh(
      mergeGeometries(fills).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: COLOR.building,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1,
      }),
    ),
    new THREE.LineSegments(
      mergeGeometries(edges).rotateX(-Math.PI / 2),
      new THREE.LineBasicMaterial({ vertexColors: true }),
    ),
  )
  return { group, count: fills.length }
}

// light dots running both ways along random roads (pts = [x, z, y]); update() advances them one frame
function traffic(roads, n = 1500) {
  const cars = [],
    long = roads.filter((r) => r.length > 1)
  for (let i = 0; i < n; i++) {
    const path = polyline(long[Math.floor(rnd() * long.length)])
    if (path.len >= 60)
      cars.push({ path, s: rnd() * path.len, v: (3 + rnd() * 5) * (rnd() < 0.5 ? -1 : 1) })
  }
  const { points, update } = movers(
    cars,
    cars.flatMap((c) => (c.v > 0 ? [1, 0.85, 0.6] : [1, 0.3, 0.25])),
    new THREE.PointsMaterial({ size: 14, vertexColors: true }),
    (c) => {
      c.s = (c.s + c.v + c.path.len) % c.path.len
      const [x, z, y] = c.path.at(c.s).p
      return [x, y + 2, z]
    },
  )
  return { points, count: cars.length, update }
}

// roads draped over the terrain (bridge decks ride at ≥ 60 m), with the traffic. → { group, count, cars, update }
export function buildRoads(roads, groundY) {
  const r3 = roads.map((r) =>
    r.pts.map(([x, z]) => [x, z, r.deck ? Math.max(groundY(x, z) + 2, 60) : groundY(x, z) + 2]),
  )
  const cars = traffic(r3)
  const group = new THREE.Group().add(
    lines(
      r3.flatMap((r) => segs(r)),
      new THREE.LineBasicMaterial({ color: COLOR.cyan, transparent: true, opacity: 0.4 }),
    ),
    cars.points,
  )
  return { group, count: roads.length, cars: cars.count, update: cars.update }
}
