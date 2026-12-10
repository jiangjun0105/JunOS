// The 3D desktop: renderer + camera, terrain and OSM, landmark icons, camera flights, the frame loop. No React, no window UI:
// the shell (src/os/CityDesktop.tsx) tells it which app is open and how far the open window pushes the view left.
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { HOME, COLOR, MOTION, INTRO } from './config.js'
import { loadTerrain, buildGround, buildCoast, waveTime } from './terrain.js'
import { buildBridges } from './bridges.js'
import { buildSea } from './sea.js'
import { loadOSM, buildRoads, buildBuildings } from './osm.js'
import { createIcons } from './icons.js'
import { createFlights, orbitOf, EASE } from './camera.js'
import { createIntro, reveal, rise } from './reveal.js'

const DEG = Math.PI / 180

// → { focus(appId, shift), release(), home(), setShift(px), dispose() }
//   on.open(appId) when an icon is clicked, on.hover(appId | null), on.status(text) as the data loads
export function createCity(root, on) {
  let W = root.clientWidth,
    H = root.clientHeight

  // --- renderer, camera, controls, post ---
  const renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.setSize(W, H)
  root.appendChild(renderer.domElement)
  const leads = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  leads.classList.add('city-leads')
  const layer = document.createElement('div')
  layer.className = 'city-icons'
  root.append(leads, layer)

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(COLOR.bg)
  scene.fog = new THREE.FogExp2(COLOR.bg, 0.000045)

  // #cam=x,y,z,tx,ty,tz opens a fixed view (no auto-rotate), handy for screenshots and sharing
  const cam = location.hash
    .match(/cam=([-\d.,]+)/)?.[1]
    .split(',')
    .map(Number)
  const view = cam ? { pos: cam.slice(0, 3), tgt: cam.slice(3) } : HOME
  const camera = new THREE.PerspectiveCamera(42, W / H, 5, 90000)
  camera.position.set(...view.pos)
  const controls = new OrbitControls(camera, renderer.domElement)
  Object.assign(controls, {
    enableDamping: true,
    autoRotate: !cam,
    autoRotateSpeed: W < 700 ? 0.4 : 0.12, // phones turn faster, so off-screen icons come round sooner
    maxPolarAngle: 1.4,
    minDistance: 250,
    maxDistance: 30000,
  })
  controls.target.set(...view.tgt)
  const flights = createFlights(camera, controls)
  flights.resize(W, H)

  const intro = createIntro(INTRO),
    stage = intro.stages
  const sea = buildSea()
  scene.add(reveal(sea.group, stage.ground))

  const composer = new EffectComposer(renderer)
  composer.addPass(new RenderPass(scene, camera))
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), 0.55, 0.35, 0.22))
  composer.addPass(new OutputPass())

  // --- open / close. `shift` = px the open window pushes the view's centre left; icons stay clear of the window's strip ---
  let icons = null,
    focused = null,
    pending = null,
    shift = 0,
    back = null,
    traffic = null,
    disposed = false

  function focus(appId, px) {
    if (!icons) {
      pending = [appId, px]
      return
    }
    if (focused === appId) return
    if (!back) back = flights.orbit()
    focused = appId
    shift = px
    controls.autoRotate = false
    const pin = icons.pins.find((p) => p.app.id === appId)
    icons.focus(pin?.app ?? null)
    if (!pin) {
      flights.fly({ name: 'shift', shift, ms: MOTION.swing.ms })
      return
    } // a window with no landmark (an article): just make room
    const at = pin.ground
    // The open icon is pinned over its landmark on screen (icons.js), so its leader stays vertical through both legs.
    flights.fly(
      {
        name: 'swing',
        target: at.clone(),
        pitch: MOTION.view.pitch * DEG,
        dist: camera.position.distanceTo(at),
        shift,
        ms: MOTION.swing.ms,
        ease: EASE.out,
      },
      { name: 'dolly', dist: MOTION.view.dist, ms: MOTION.dolly.ms },
    )
  }

  function release() {
    pending = null
    if (!focused) return
    focused = null
    shift = 0
    icons.focus(null)
    controls.autoRotate = true
    flights.fly({ name: 'back', ...back, shift: 0, ms: MOTION.back.ms })
    back = null
  }

  const home = () =>
    flights.fly({
      name: 'home',
      ...orbitOf(new THREE.Vector3(...HOME.pos), new THREE.Vector3(...HOME.tgt)),
      shift,
      ms: MOTION.back.ms,
    })

  function setShift(px) {
    shift = px
    flights.setShift(px)
  }

  function resize() {
    W = root.clientWidth
    H = root.clientHeight
    renderer.setSize(W, H)
    composer.setSize(W, H)
    flights.resize(W, H)
  }
  addEventListener('resize', resize)

  // --- load + build, a layer at a time (reveal.js uncovers each): the coastline as soon as OSM is in, then the ground, the
  // roads, the buildings. Each source fails soft: no terrain → flat city, no OSM → terrain only ---
  const nextFrame = () => new Promise((ok) => requestAnimationFrame(ok)) // spreads the building work, so the reveal keeps moving
  const osmLoad = loadOSM().catch(() => null)
  osmLoad.then((osm) => {
    if (disposed) return
    if (osm) scene.add(reveal(buildCoast(osm.coast), stage.coast))
    intro.ready('coast', !!osm)
    if (osm && !icons) on.status('COASTLINE ✓ · LOADING ELEVATION …')
  })
  Promise.all([loadTerrain(), osmLoad]).then(async ([terrain, osm]) => {
    if (disposed) return
    scene.add(
      reveal(buildGround(terrain), stage.ground),
      reveal(buildBridges(terrain.y), stage.ground),
    )
    intro.ready('ground')
    icons = createIcons(scene, layer, leads, terrain.y, {
      open: (app) => on.open(app.id),
      hover: (app) => on.hover(app?.id ?? null),
    })
    if (pending) focus(...pending)
    if (!osm) {
      intro.ready('roads', false)
      intro.ready('blds', false)
      on.status('OSM UNAVAILABLE · TERRAIN ONLY')
      return
    }
    on.status(`ELEVATION ${terrain.city ? '✓' : '✗'} · RAISING THE CITY …`)
    await nextFrame()
    if (disposed) return
    const roads = buildRoads(osm.roads, terrain.y)
    scene.add(reveal(roads.group, stage.roads))
    traffic = roads.update
    intro.ready('roads')
    await nextFrame()
    if (disposed) return
    const blds = buildBuildings(osm.blds, terrain.y)
    scene.add(rise(blds.group, stage.blds))
    intro.ready('blds')
    on.status(
      `REAL DATA · ELEVATION ${terrain.city ? '✓' : '✗'} · ${blds.count} BUILDINGS · ${roads.count} ROADS · ${roads.cars} VEHICLES`,
    )
  })

  // #trace exposes internals for scripts/city/trace.mjs
  if (location.hash.includes('trace'))
    window.city = {
      camera,
      controls,
      flights,
      MOTION,
      intro,
      get icons() {
        return icons
      },
    }

  const clock = new THREE.Clock()
  let last = 0
  renderer.setAnimationLoop(() => {
    const t = clock.getElapsedTime()
    intro.update(Math.min(t - last, 0.05)) // a long frame (building a layer) pauses the reveal instead of skipping it
    last = t
    if (stage.blds.t >= 0) root.classList.add('lit') // the icons fade in with the buildings (city.css)
    flights.update()
    waveTime.value = t
    sea.update()
    traffic?.()
    controls.update()
    composer.render()
    icons?.update(t, camera, { W, H })
  })

  function dispose() {
    disposed = true
    renderer.setAnimationLoop(null)
    removeEventListener('resize', resize)
    controls.dispose()
    scene.traverse((o) => {
      o.geometry?.dispose()
      o.material?.dispose?.()
    })
    composer.dispose()
    renderer.dispose()
    root.replaceChildren()
    root.classList.remove('lit')
  }

  return { focus, release, home, setShift, dispose }
}
