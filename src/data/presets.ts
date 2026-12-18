import type { DemoScenario, MaterialPreset } from '../types/inspection';

export const MATERIAL_PRESETS: MaterialPreset[] = [
  {
    id: 'aerospace-composite',
    name: 'Aerospace Composite',
    subtitle: 'CFRP / Honeycomb Sandwich Skin',
    lowBandHz: [220, 1300],
    highBandHz: [1800, 6800],
    weights: {
      centroid: 0.30,
      peak: 0.20,
      bandRatio: 0.30,
      decay: 0.20,
    },
    tapGuidance: 'Use light, uniform taps (~2–3 cm drop) with a steel coin or calibrated Delrin/brass tap hammer perpendicular to the skin.',
    physicalLimitsNote:
      'Thick laminate skins (>3 mm), internal stringers, and core-density transitions naturally lower tap pitch; entrapped moisture and skin-to-core disbonds can produce overlapping damped acoustic shifts.',
  },
  {
    id: 'tile-flooring',
    name: 'Tile / Flooring',
    subtitle: 'Ceramic or Porcelain over Mortar Bed',
    lowBandHz: [200, 1050],
    highBandHz: [1600, 5600],
    weights: {
      centroid: 0.28,
      peak: 0.22,
      bandRatio: 0.32,
      decay: 0.18,
    },
    tapGuidance: 'Tap the center and corners of each tile segment at consistent force, avoiding open grout lines directly.',
    physicalLimitsNote:
      'Thick natural stone (>15 mm), heated floor mats, and rigid epoxy grout bridges reduce hollow contrast; subfloor moisture beneath thinset can dampen ring-down similarly to an air void.',
  },
  {
    id: 'auto-body',
    name: 'Auto Body Panel',
    subtitle: 'Stamped Steel / Aluminum & Body Filler',
    lowBandHz: [180, 900],
    highBandHz: [1400, 5200],
    weights: {
      centroid: 0.25,
      peak: 0.20,
      bandRatio: 0.25,
      decay: 0.30,
    },
    tapGuidance: 'Tap gently with a wrapped coin or knuckle along flat panel runs away from sharp stamped crease lines.',
    physicalLimitsNote:
      'Internal brace ribs, factory butyl sound-deadening pads, and panel curvature alter resonant ring independently of body-filler (bondo) thickness or underlying corrosion.',
  },
  {
    id: 'plaster-concrete',
    name: 'Plaster / Concrete',
    subtitle: 'Skim Coat, Stucco & Masonry Delamination',
    lowBandHz: [160, 820],
    highBandHz: [1200, 4400],
    weights: {
      centroid: 0.30,
      peak: 0.25,
      bandRatio: 0.25,
      decay: 0.20,
    },
    tapGuidance: 'Use firmer coin or light steel rod taps ~15 cm apart to excite low-frequency drummy delamination pockets.',
    physicalLimitsNote:
      'Stud cavities behind lath/drywall and thick concrete overlays (>25 mm) mask near-surface debonding; damp masonry reduces Q-factor and mimics shallow voids.',
  },
  {
    id: 'wood',
    name: 'Wood & Laminate',
    subtitle: 'Structural Timber, Decking & Plywood',
    lowBandHz: [180, 980],
    highBandHz: [1400, 4800],
    weights: {
      centroid: 0.26,
      peak: 0.20,
      bandRatio: 0.24,
      decay: 0.30,
    },
    tapGuidance: 'Tap parallel to grain lines at consistent spacing, marking knots and fastener lines separately.',
    physicalLimitsNote:
      'Grain orientation, tight knots, and elevated wood moisture content heavily shift spectral centroid and decay duration; internal decay near supports requires resistance drilling to confirm.',
  },
];

export function getMaterialPreset(id: string): MaterialPreset {
  return MATERIAL_PRESETS.find((p) => p.id === id) ?? MATERIAL_PRESETS[0];
}

export const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: 'hollow-tile',
    name: 'Hollow Tile Pocket',
    subtitle: 'Porcelain floor grid · unbonded mortar void in B2–C3',
    materialId: 'tile-flooring',
    gridSize: 4,
    imageUrl: '/src/assets/images/demo_ceramic_tile_1797528488704.jpg',
    inspectorNote:
      'Kitchen entryway porcelain tiles installed 14 months ago. Client reported faint crunching sound near center seam.',
    // 4x4 row-major:
    // A1 A2 A3 A4
    // B1 B2 B3 B4
    // C1 C2 C3 C4
    // D1 D2 D3 D4
    cellProfiles: [
      'solid', 'mild', 'solid', 'solid',
      'mild', 'hollow', 'hollow', 'solid',
      'solid', 'hollow', 'hollow', 'mild',
      'solid', 'solid', 'solid', 'solid',
    ],
  },
  {
    id: 'composite-wing',
    name: 'Composite Wing Disbond',
    subtitle: 'CFRP honeycomb panel · skin-to-core disbond near C2–D2',
    materialId: 'aerospace-composite',
    gridSize: 4,
    imageUrl: '/src/assets/images/demo_composite_wing_1797528489920.jpg',
    inspectorNote:
      'Post-hail walkaround screening on upper inboard composite fairing adjacent to titanium fastener splice.',
    cellProfiles: [
      'solid', 'solid', 'solid', 'solid',
      'solid', 'mild', 'mild', 'solid',
      'solid', 'hollow', 'hollow', 'solid',
      'solid', 'hollow', 'mild', 'solid',
    ],
  },
];
