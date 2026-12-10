// The load-in: instead of popping in when the data lands, each layer is uncovered by a wavefront running out from the scene
// origin (Civic Center). Stages run in order (config.js INTRO), each starting once its layer is built and the stage before
// it has a head start. It all happens in the shaders, off one radius uniform per stage; when a stage ends the radius jumps
// to FAR and the layer looks exactly as it would without the intro.
const FAR = 1e9
const GLOW = 'vec3(.7, 1., 1.)' // the colour of the wavefront

// spec = { name: { at: (seconds) => radius in metres, max: radius at which the stage is over, band: metres, gap: seconds } }
// → { stages, ready(name, has = true), update(dt) }
export function createIntro(spec) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches // then layers just appear as they load
  const stages = {}
  let prev = null
  for (const [name, s] of Object.entries(spec))
    prev = stages[name] = {
      ...s,
      r: { value: -1 },
      band: { value: s.band },
      t: -1,
      built: false,
      prev,
    }
  return {
    stages,
    // the layer is in the scene (or, with has = false, will never be: its stage counts as over)
    ready(name, has = true) {
      stages[name].built = true
      if (!has) stages[name].t = Infinity
    },
    update(dt) {
      for (const s of Object.values(stages)) {
        if (s.t < 0) {
          if (!s.built || (!still && s.prev && s.prev.t < s.gap)) continue
          s.t = 0
        } else s.t += dt
        const r = s.at(s.t)
        s.r.value = still || !(r < s.max) ? FAR : r
      }
    },
  }
}

// Patch every material under `obj` once; the stage is looked up when the shader compiles, so a shared material can be re-bound.
const bound = new WeakMap()
function patch(obj, stage, kind, hook) {
  obj.traverse(({ material: m }) => {
    if (!m) return
    const first = !bound.has(m)
    bound.set(m, stage)
    m.needsUpdate = true
    if (!first) return
    const before = m.onBeforeCompile,
      key = m.customProgramCacheKey()
    m.onBeforeCompile = (sh, renderer) => {
      before.call(m, sh, renderer)
      const s = bound.get(m)
      sh.uniforms.revealR = s.r
      sh.uniforms.revealBand = s.band
      hook(sh)
    }
    m.customProgramCacheKey = () => key + kind
  })
  return obj
}

// Lines and points: nothing beyond the wavefront is drawn, and the front itself glows, fading over `band` metres behind it.
export const reveal = (obj, stage) =>
  patch(obj, stage, 'reveal', (sh) => {
    sh.vertexShader =
      'varying float vReveal;\n' +
      sh.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n  vReveal = length(position.xz);',
      )
    sh.fragmentShader =
      'uniform float revealR, revealBand;\nvarying float vReveal;\n' +
      sh.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  float revealBehind = revealR - vReveal;
  if (revealBehind < 0.) discard;
  diffuseColor = mix(diffuseColor, vec4(${GLOW}, 1.), .85 * exp(-revealBehind / revealBand));`,
      )
  })

// Buildings: each one grows out of the ground as the front crosses it, its edges lit while it rises.
// Needs a `rise` attribute per vertex: [ground height, distance of the building from the origin].
export const rise = (obj, stage) =>
  patch(obj, stage, 'rise', (sh) => {
    sh.vertexShader =
      'attribute vec2 rise;\nuniform float revealR, revealBand;\n' +
      sh.vertexShader
        .replace(
          '#include <color_vertex>',
          `float riseK = clamp((revealR - rise.y) / revealBand, 0., 1.);
  #include <color_vertex>
  #ifdef USE_COLOR
    vColor.rgb = mix(vColor.rgb, ${GLOW}, 1. - riseK);
  #endif`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
  transformed.y = rise.x + (transformed.y - rise.x) * (1. - pow(1. - riseK, 3.));`,
        )
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
  if (riseK <= 0.) gl_Position = vec4(2., 2., 2., 1.); // not reached yet: off screen`,
        )
  })
