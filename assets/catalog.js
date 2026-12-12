// The list of chapters and animations. The overview page and every animation page read it,
// so a new animation only needs an entry here plus its own folder.
// Chapter numbers follow the lecture notes of the course "Classical and Quantum Optics".

export const SITE = {
  title: 'Optics, animated',
  short: 'Optics animations',
  repo: 'Oisela/optics', // feedback opens an issue here
  version: '1.1',         // shown in the footer; every released round also gets a git tag v<version>
};

export const CHAPTERS = [
  { n: 1, title: 'Introduction and basics', blurb: 'Light as a wave: superposition, phase and group velocity, and how matter slows light down.' },
  { n: 2, title: 'Polarization', blurb: 'The direction in which the field swings, and how wave plates and polarizers move it around the Poincaré sphere.' },
  { n: 3, title: 'Ray optics', blurb: 'Fermat’s principle, what happens at an interface, and lens systems as 2×2 matrices.' },
  { n: 4, title: 'Wave properties', blurb: 'Huygens wavelets, diffraction, Fourier optics and the beams that solve the paraxial wave equation.' },
  { n: 5, title: 'Mechanical properties of light', blurb: 'Light carries momentum and angular momentum. That is enough to hold and spin small particles.' },
  { n: 6, title: 'Spectral properties, noise and correlations', blurb: 'Beam splitters, interferometers, and what coherence does to the fringes.' },
  { n: 7, title: 'Quantum properties of light', blurb: 'Every mode of the field is a harmonic oscillator. Counting the modes gives Planck’s law.' },
  { n: 8, title: 'Single-mode quantum optics', blurb: 'Fock, coherent and thermal states, seen through their photon statistics.' },
  { n: 9, title: 'Basic experiments in quantum optics', blurb: 'One and two photons on beam splitters: Mach–Zehnder, Hong–Ou–Mandel and homodyne detection.' },
  { n: 10, title: 'Quantum uncertainty of fields and quadratures', blurb: 'The same states again, now as noisy blobs in phase space.' },
  { n: 11, title: 'Quantum correlation functions', blurb: 'How photons arrive in time: bunched, random, or one by one.' },
  { n: 12, title: 'Non-linear optics, SPDC and induced coherence', blurb: 'One photon in, two photons out, and interference that depends on what could be known.' },
  { n: 13, title: 'Entanglement, EPR, Bell and local realism', blurb: 'Correlations between two photons that no local recipe can reproduce.' },
];

// ready: false keeps an entry out of the overview until its page exists.
export const ITEMS = [
  { slug: 'wave-superposition', ch: 1, sec: '1.2, 1.6, 1.7', title: 'Superposition of two waves', blurb: 'Add two waves and watch interference, beats, and the difference between phase and group velocity.', ready: true },
  { slug: 'lorentz-oscillator', ch: 1, sec: '1.4, 1.5', title: 'Lorentz model', blurb: 'A bound electron driven by light. Its delayed response gives the refractive index and the absorption line.', ready: true },
  { slug: 'field-quadratures', ch: 1, sec: '1.8', title: 'Field quadratures', blurb: 'A light wave as a rotating pointer: amplitude and phase become two quadratures X and Y.', ready: true },
  { slug: 'romer', ch: 1, sec: '1.2', title: 'Rømer and the speed of light', blurb: 'The eclipses of Io arrive late when Earth moves away from Jupiter. The delay measures c.', ready: true },

  { slug: 'polarization-ellipse', ch: 2, sec: '2', title: 'Polarization ellipse', blurb: 'Two field components and one phase: linear, circular and elliptical light in 3D.', ready: true },
  { slug: 'polarizers', ch: 2, sec: '2.1', title: 'Polarizers and Malus’ law', blurb: 'Crossed polarizers block everything, until a third one is put between them.', ready: true },
  { slug: 'poincare-sphere', ch: 2, sec: '2.2', title: 'Wave plates on the Poincaré sphere', blurb: 'Send a polarization state through wave plates and polarizers and follow its path on the sphere.', ready: true },
  { slug: 'mixed-polarization', ch: 2, sec: '2.2.2, 2.2.3', title: 'Stokes parameters and mixed states', blurb: 'Measure three intensity differences and find the state, pure on the surface or mixed inside the sphere.', ready: true },

  { slug: 'fermat-snell', ch: 3, sec: '3.1, 3.2', title: 'Fermat’s principle and Snell’s law', blurb: 'Try every path across an interface. The real ray is the one where the optical path length is stationary.', ready: true },
  { slug: 'fresnel-coefficients', ch: 3, sec: '3.3', title: 'Fresnel coefficients', blurb: 'How much is reflected for s and p polarization, with Brewster’s angle and total internal reflection.', ready: true },
  { slug: 'abcd-4f', ch: 3, sec: '3.4', title: 'ABCD matrices and the 4f system', blurb: 'Trace rays through lenses with 2×2 matrices and see why B = 0 means imaging.', ready: true },

  { slug: 'slit-diffraction', ch: 4, sec: '4.4', title: 'Huygens wavelets and diffraction', blurb: 'Build the field behind slits from wavelets and walk the screen from the Fresnel to the Fraunhofer regime.', ready: true },
  { slug: 'fourier-optics', ch: 4, sec: '4.3', title: 'Fourier optics and the diffraction limit', blurb: 'A lens shows the spatial frequencies of an object. Cut some away and the image loses detail.', ready: true },
  { slug: 'gaussian-beam', ch: 4, sec: '4.6.1', title: 'Gaussian beam', blurb: 'Waist, Rayleigh range, curved wavefronts and the Gouy phase of a focused laser beam.', ready: true },
  { slug: 'beam-modes', ch: 4, sec: '4.6.2 to 4.6.4', title: 'Hermite-, Laguerre-Gauss and Bessel beams', blurb: 'The families of beam shapes, with intensity and phase side by side.', ready: true },

  { slug: 'radiation-pressure', ch: 5, sec: '5.1, 5.2', title: 'Radiation pressure', blurb: 'Light carries momentum. An absorber takes it once, a mirror twice, and a glass bead is pulled into the beam.', ready: true },
  { slug: 'angular-momentum', ch: 5, sec: '5.3', title: 'Spin and orbital angular momentum', blurb: 'Circular polarization spins a particle, a twisted wavefront makes it orbit.', ready: true },

  { slug: 'beam-splitter', ch: 6, sec: '6.1', title: 'Beam splitter', blurb: 'Two inputs, two outputs, and the phase of π that energy conservation demands.', ready: true },
  { slug: 'michelson-coherence', ch: 6, sec: '6.2, 6.3', title: 'Michelson interferometer and coherence time', blurb: 'Delay one arm and the fringes fade. The fading curve is g⁽¹⁾, the Fourier partner of the spectrum.', ready: true },
  { slug: 'fabry-perot', ch: 6, sec: '6.3', title: 'Fabry–Pérot resonator', blurb: 'Many round trips add up. Better mirrors make sharper transmission peaks and more light inside.', ready: true },
  { slug: 'double-slit-coherence', ch: 6, sec: '6.5', title: 'Double slit and transverse coherence', blurb: 'Each point of a wide source makes its own fringes. Together they wash out, and that measures the size of a star.', ready: true },

  { slug: 'planck-modes', ch: 7, sec: '7.9, 7.10.1', title: 'Counting modes and Planck’s law', blurb: 'Modes in a box times the mean energy per mode. Quantized energy tames the ultraviolet catastrophe.', ready: true },

  { slug: 'photon-statistics', ch: 8, sec: '8.1 to 8.3', title: 'Fock, coherent and thermal states', blurb: 'Three kinds of light with the same mean photon number and very different counting statistics.', ready: true },

  { slug: 'hong-ou-mandel', ch: 9, sec: '9.4', title: 'Hong–Ou–Mandel interference', blurb: 'Two identical photons meet on a beam splitter and always leave together. The coincidences show a dip.', ready: true },
  { slug: 'mach-zehnder', ch: 9, sec: '9.5', title: 'Mach–Zehnder with single photons', blurb: 'One photon, two paths. The clicks follow cos², unless the path could be known.', ready: true },
  { slug: 'homodyne', ch: 9, sec: '9.6', title: 'Homodyne detection', blurb: 'Mix a weak signal with a strong local oscillator and read out one quadrature at a time.', ready: true },

  { slug: 'phase-space', ch: 10, sec: '10.2 to 10.6', title: 'Quantum states in phase space', blurb: 'Vacuum, coherent, number and thermal states as uncertainty blobs, and the noisy field they produce.', ready: true },

  { slug: 'hbt-g2', ch: 11, sec: '11.2', title: 'Hanbury Brown–Twiss and g⁽²⁾', blurb: 'Split the light onto two detectors and count coincidences: bunched, random, or antibunched.', ready: true },

  { slug: 'spdc', ch: 12, sec: '12.1 to 12.3', title: 'Parametric down-conversion', blurb: 'A pump photon splits into signal and idler. Energy and momentum conservation decide colours and angles.', ready: true },
  { slug: 'induced-coherence', ch: 12, sec: '12.4', title: 'Induced coherence', blurb: 'Two crystals, one detector. Interference appears only if nobody could tell which crystal made the pair.', ready: true },

  { slug: 'bell-test', ch: 13, sec: '13.1', title: 'Entanglement and the Bell test', blurb: 'Photon pairs and two polarizers. A mixture is correlated in one basis only, an entangled pair in every basis.', ready: true },
];

export function chapterOf(n) {
  return CHAPTERS.find((c) => c.n === n);
}
