// Points from the track to the centre of the sun. The sky shader, shadow
// camera and any baked occlusion should agree in world space.
export const LIDO_SUN = [-35, 17, -43]
export const CALDERA_SUN = [-32, 24, -28]

// A full turn across the panorama, with a denser vertical crop around
// the horizon. The low resolution reflection image keeps the full sphere.
const tau = 2 * Math.PI
export const LIDO_LENS = {
  azimuth: 1 / tau,
  rotation: 0.25,
  elevation: 4096 / (tau * 1408),
  offset: (0.5 * 4096) / (tau * 1408)
}

// Crop the lower floor of Caldera while retaining extra vertical detail
// around the fins. Reflections use their own full-sphere projection.
export const CALDERA_LENS = {
  azimuth: 1 / tau,
  rotation: 0.25,
  elevation: 1 / 1.44,
  offset: 0.314 / 1.44
}
export const SPIRE_SUN = [-54.9, 6, -24.24]
