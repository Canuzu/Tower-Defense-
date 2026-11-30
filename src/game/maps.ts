export const WORLD_W = 1600;
export const WORLD_H = 900;

export type MapTheme = 'meadow' | 'cave' | 'lava' | 'river' | 'snow' | 'candy';

export interface Obstacle {
  kind:
    | 'tree'
    | 'rock'
    | 'pond'
    | 'bush'
    | 'crystal'
    | 'pit'
    | 'lava'
    | 'mushroom'
    | 'stump'
    | 'water'
    | 'boulder'
    | 'vent'
    | 'pine'
    | 'snowman'
    | 'ice'
    | 'lollipop'
    | 'gumdrop'
    | 'cupcake'
    | 'choco';
  x: number;
  y: number;
  r: number;
  /** blocks tower placement */
  blocks: boolean;
  /** extra radii for ellipse ponds / lakes */
  ry?: number;
  rot?: number;
}

export interface MapDef {
  id: string;
  name: string;
  tier: 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert';
  theme: MapTheme;
  desc: string;
  paths: [number, number][][];
  pathWidth: number;
  obstacles: Obstacle[];
  seed: number;
  /** number of medals on the previous map required to unlock */
  unlockMedals: number;
  /**
   * Moving paths: the track switches between route groups (indices into `paths`) every `every`
   * rounds; stars only use the active group, the other routes are closed off. Towers can't be
   * placed on any route.
   */
  shift?: { every: number; groups: number[][] };
  /** set on the flipped copy a mirror-map game plays on (see mirrorMap) */
  mirrored?: boolean;
}

const meadow: MapDef = {
  id: 'meadow',
  name: 'Raccoon Meadow',
  tier: 'Beginner',
  theme: 'meadow',
  desc: 'A long, lazy dirt path past a sunny pond. The perfect place to learn.',
  pathWidth: 58,
  seed: 11,
  unlockMedals: 0,
  paths: [
    [
      [-60, 150], [380, 150], [470, 205], [485, 330], [405, 410], [235, 418], [158, 490], [165, 650], [250, 735],
      [650, 735], [740, 655], [748, 335], [820, 252], [985, 252], [1062, 335], [1070, 640], [1150, 735],
      [1330, 735], [1412, 650], [1415, 265], [1480, 165], [1660, 158],
    ],
  ],
  obstacles: [
    { kind: 'rock', x: 1200, y: 584, r: 18, blocks: true }, // tin can
    { kind: 'pond', x: 302, y: 284, r: 86, ry: 55, blocks: true },
    { kind: 'tree', x: 607, y: 112, r: 54, blocks: true },
    { kind: 'tree', x: 683, y: 458, r: 49, blocks: true },
    { kind: 'tree', x: 903, y: 492, r: 62, blocks: true },
    { kind: 'tree', x: 1243, y: 462, r: 54, blocks: true },
    { kind: 'tree', x: 1533, y: 810, r: 56, blocks: true },
    { kind: 'tree', x: 60, y: 803, r: 58, blocks: true },
    { kind: 'tree', x: 1245, y: 70, r: 52, blocks: true },
    { kind: 'rock', x: 907, y: 137, r: 30, blocks: true },
    { kind: 'rock', x: 475, y: 567, r: 28, blocks: true },
    { kind: 'rock', x: 1537, y: 410, r: 31, blocks: true },
    { kind: 'bush', x: 1183, y: 327, r: 32, blocks: true },
    { kind: 'bush', x: 588, y: 290, r: 29, blocks: true },
    { kind: 'stump', x: 328, y: 570, r: 23, blocks: true },
    { kind: 'mushroom', x: 915, y: 637, r: 18, blocks: true },
    { kind: 'bush', x: 60, y: 296, r: 30, blocks: true },
  ],
};

const caverns: MapDef = {
  id: 'caverns',
  name: 'Crystal Mine',
  tier: 'Intermediate',
  theme: 'cave',
  desc: 'Lantern-lit mine tunnels where the track doubles back on itself. Mind the pits.',
  pathWidth: 56,
  seed: 23,
  unlockMedals: 1,
  paths: [
    [
      [-60, 700], [340, 700], [430, 615], [432, 255], [515, 168], [745, 168], [830, 255], [832, 615], [915, 702],
      [1145, 702], [1230, 615], [1232, 255], [1315, 168], [1660, 168],
    ],
  ],
  obstacles: [
    { kind: 'rock', x: 1466, y: 46, r: 34, blocks: true }, // mine cart
    { kind: 'rock', x: 798, y: 830, r: 30, blocks: true }, // crates
    { kind: 'rock', x: 45, y: 332, r: 17, blocks: true }, // lantern
    { kind: 'rock', x: 1355, y: 752, r: 17, blocks: true }, // lantern
    { kind: 'pit', x: 630, y: 468, r: 74, blocks: true },
    { kind: 'pit', x: 1430, y: 555, r: 68, blocks: true },
    { kind: 'crystal', x: 185, y: 350, r: 50, blocks: true },
    { kind: 'crystal', x: 1030, y: 390, r: 47, blocks: true },
    { kind: 'crystal', x: 978, y: 828, r: 42, blocks: true },
    { kind: 'crystal', x: 1518, y: 318, r: 40, blocks: true },
    { kind: 'crystal', x: 620, y: 72, r: 37, blocks: true },
    { kind: 'crystal', x: 228, y: 816, r: 42, blocks: true },
    { kind: 'boulder', x: 1438, y: 812, r: 42, blocks: true },
    { kind: 'boulder', x: 115, y: 116, r: 38, blocks: true },
    { kind: 'mushroom', x: 1050, y: 553, r: 20, blocks: true },
    { kind: 'mushroom', x: 630, y: 635, r: 20, blocks: true },
  ],
};

const forge: MapDef = {
  id: 'forge',
  name: 'Scrap Foundry',
  tier: 'Advanced',
  theme: 'lava',
  desc: 'A short, scorching junkyard track. Molten metal leaves little room to build.',
  pathWidth: 56,
  seed: 37,
  unlockMedals: 2,
  paths: [
    [
      [-60, 210], [470, 210], [585, 300], [600, 560], [700, 690], [1000, 700], [1100, 600], [1110, 420], [1200, 330],
      [1660, 330],
    ],
  ],
  obstacles: [
    { kind: 'rock', x: 1205, y: 200, r: 28, blocks: true }, // barrels
    { kind: 'rock', x: 663, y: 822, r: 34, blocks: true }, // crates
    { kind: 'rock', x: 1506, y: 226, r: 28, blocks: true }, // pallet
    { kind: 'rock', x: 1566, y: 495, r: 26, blocks: true }, // pallet
    { kind: 'rock', x: 467, y: 45, r: 22, blocks: true }, // tyres
    { kind: 'rock', x: 655, y: 126, r: 20, blocks: true }, // tyre
    { kind: 'rock', x: 1393, y: 473, r: 20, blocks: true }, // tyre
    { kind: 'rock', x: 90, y: 352, r: 22, blocks: true }, // crate
    { kind: 'lava', x: 254, y: 518, r: 155, ry: 100, blocks: true, rot: -0.1 },
    { kind: 'lava', x: 878, y: 323, r: 140, ry: 94, blocks: true, rot: 0.12 },
    { kind: 'lava', x: 1378, y: 648, r: 168, ry: 106, blocks: true, rot: 0.08 },
    { kind: 'lava', x: 1400, y: 78, r: 143, ry: 62, blocks: true },
    { kind: 'vent', x: 762, y: 120, r: 30, blocks: true },
    { kind: 'vent', x: 360, y: 828, r: 30, blocks: true },
    { kind: 'boulder', x: 1097, y: 830, r: 46, blocks: true },
    { kind: 'boulder', x: 62, y: 75, r: 50, blocks: true },
    { kind: 'rock', x: 765, y: 505, r: 44, blocks: true },
  ],
};

const rivers: MapDef = {
  id: 'rivers',
  name: 'Twin Rivers',
  tier: 'Expert',
  theme: 'river',
  desc: 'Two short forest tracks with creeks in between. Stars alternate lanes.',
  pathWidth: 54,
  seed: 51,
  unlockMedals: 3,
  paths: [
    [
      [-60, 170], [470, 170], [590, 285], [1010, 285], [1130, 170], [1660, 170],
    ],
    [
      [-60, 730], [470, 730], [590, 615], [1010, 615], [1130, 730], [1660, 730],
    ],
  ],
  obstacles: [
    { kind: 'stump', x: 452, y: 83, r: 54, ry: 22, rot: 0.38, blocks: true }, // log
    { kind: 'stump', x: 1152, y: 821, r: 52, ry: 22, rot: 0.3, blocks: true }, // log
    { kind: 'water', x: 238, y: 446, r: 252, ry: 68, blocks: true },
    { kind: 'water', x: 798, y: 444, r: 197, ry: 56, blocks: true },
    { kind: 'water', x: 1366, y: 443, r: 255, ry: 70, blocks: true },
    { kind: 'tree', x: 796, y: 58, r: 58, blocks: true },
    { kind: 'tree', x: 800, y: 830, r: 58, blocks: true },
    { kind: 'rock', x: 520, y: 442, r: 28, blocks: true },
    { kind: 'rock', x: 1075, y: 442, r: 28, blocks: true },
    { kind: 'bush', x: 1556, y: 48, r: 38, blocks: true },
    { kind: 'bush', x: 28, y: 610, r: 36, blocks: true },
  ],
};

const fjord: MapDef = {
  id: 'fjord',
  name: 'Frozen Lake',
  tier: 'Intermediate',
  theme: 'snow',
  desc: 'A snowy zig-zag between the pines. The frozen lake leaves odd pockets to build in.',
  pathWidth: 56,
  seed: 61,
  unlockMedals: 0,
  paths: [
    [
      [-60, 625], [255, 625], [340, 540], [342, 232], [425, 150], [640, 150], [722, 232], [724, 520], [805, 602],
      [1020, 602], [1102, 520], [1104, 300], [1186, 218], [1418, 218], [1500, 300], [1505, 980],
    ],
  ],
  obstacles: [
    { kind: 'rock', x: 1069, y: 111, r: 30, ry: 18, rot: -0.35, blocks: true }, // sled
    { kind: 'rock', x: 1084, y: 736, r: 50, ry: 16, rot: -0.12, blocks: true }, // fence
    { kind: 'ice', x: 533, y: 398, r: 106, ry: 70, blocks: true, rot: 0.05 },
    { kind: 'ice', x: 1310, y: 557, r: 107, ry: 64, blocks: true, rot: -0.06 },
    { kind: 'pine', x: 155, y: 323, r: 44, blocks: true },
    { kind: 'pine', x: 87, y: 172, r: 44, blocks: true },
    { kind: 'pine', x: 898, y: 112, r: 47, blocks: true },
    { kind: 'pine', x: 955, y: 800, r: 47, blocks: true },
    { kind: 'pine', x: 602, y: 805, r: 46, blocks: true },
    { kind: 'pine', x: 1550, y: 112, r: 44, blocks: true },
    { kind: 'pine', x: 1234, y: 795, r: 46, blocks: true },
    { kind: 'snowman', x: 904, y: 372, r: 30, blocks: true },
    { kind: 'rock', x: 182, y: 782, r: 32, blocks: true },
    { kind: 'rock', x: 1302, y: 378, r: 27, blocks: true },
  ],
};

const candy: MapDef = {
  id: 'candy',
  name: 'Candy Lane',
  tier: 'Advanced',
  theme: 'candy',
  desc: "A sugary track through a sweet shop's backyard. Sweet, short and very dangerous.",
  pathWidth: 56,
  seed: 73,
  unlockMedals: 0,
  paths: [
    [
      [-60, 180], [515, 180], [600, 262], [602, 638], [684, 720], [916, 720], [998, 638], [1000, 262], [1082, 180],
      [1660, 180],
    ],
  ],
  obstacles: [
    { kind: 'cupcake', x: 738, y: 126, r: 26, blocks: true }, // painted cupcake
    { kind: 'choco', x: 290, y: 572, r: 207, ry: 205, blocks: true },
    { kind: 'choco', x: 1321, y: 570, r: 209, ry: 209, blocks: true },
    { kind: 'lollipop', x: 795, y: 295, r: 48, blocks: true },
    { kind: 'lollipop', x: 116, y: 333, r: 47, blocks: true },
    { kind: 'lollipop', x: 1502, y: 333, r: 47, blocks: true },
    { kind: 'cupcake', x: 800, y: 510, r: 36, blocks: true },
    { kind: 'cupcake', x: 311, y: 68, r: 48, blocks: true },
    { kind: 'cupcake', x: 1281, y: 68, r: 48, blocks: true },
    { kind: 'gumdrop', x: 702, y: 438, r: 27, blocks: true },
    { kind: 'gumdrop', x: 902, y: 438, r: 27, blocks: true },
    { kind: 'gumdrop', x: 800, y: 836, r: 28, blocks: true },
    { kind: 'gumdrop', x: 57, y: 836, r: 28, blocks: true },
    { kind: 'gumdrop', x: 1548, y: 840, r: 28, blocks: true },
  ],
};

const autumn: MapDef = {
  id: 'autumn',
  name: 'Autumn Grove',
  tier: 'Intermediate',
  theme: 'meadow',
  desc: 'Golden leaves and a winding path with three deep bends. Lots of room on the inside.',
  pathWidth: 58,
  seed: 83,
  unlockMedals: 0,
  paths: [
    [
      [-60, 450], [200, 450], [290, 370], [295, 180], [380, 100], [610, 100], [695, 180], [700, 700], [785, 785],
      [1000, 785], [1085, 700], [1090, 260], [1170, 175], [1390, 175], [1475, 260], [1480, 540], [1545, 620],
      [1660, 625],
    ],
  ],
  obstacles: [
    { kind: 'pond', x: 497, y: 452, r: 92, ry: 62, blocks: true },
    { kind: 'tree', x: 488, y: 690, r: 55, blocks: true },
    { kind: 'tree', x: 893, y: 440, r: 60, blocks: true },
    { kind: 'tree', x: 1285, y: 520, r: 58, blocks: true },
    { kind: 'tree', x: 92, y: 150, r: 56, blocks: true },
    { kind: 'tree', x: 100, y: 770, r: 58, blocks: true },
    { kind: 'tree', x: 1330, y: 810, r: 52, blocks: true },
    { kind: 'tree', x: 1545, y: 85, r: 50, blocks: true },
    { kind: 'tree', x: 890, y: 95, r: 50, blocks: true },
    { kind: 'bush', x: 485, y: 255, r: 30, blocks: true },
    { kind: 'bush', x: 1285, y: 335, r: 30, blocks: true },
    { kind: 'bush', x: 215, y: 610, r: 30, blocks: true },
    { kind: 'rock', x: 893, y: 640, r: 28, blocks: true },
    { kind: 'rock', x: 1560, y: 400, r: 28, blocks: true },
    { kind: 'stump', x: 610, y: 565, r: 23, blocks: true },
    { kind: 'mushroom', x: 1190, y: 700, r: 18, blocks: true },
  ],
};

const tunnels: MapDef = {
  id: 'tunnels',
  name: 'Echo Tunnels',
  tier: 'Advanced',
  theme: 'cave',
  desc: 'The miners flip the rail switch every few rounds: stars take the upper or the lower tunnel.',
  pathWidth: 56,
  seed: 89,
  unlockMedals: 1,
  shift: { every: 3, groups: [[0], [1]] },
  paths: [
    [
      [-60, 450], [230, 450], [310, 370], [310, 200], [390, 120], [790, 120], [870, 200], [870, 370], [950, 450],
      [1230, 450], [1310, 370], [1310, 210], [1390, 130], [1660, 130],
    ],
    [
      [-60, 450], [230, 450], [310, 530], [310, 700], [390, 780], [790, 780], [870, 700], [870, 530], [950, 450],
      [1230, 450], [1310, 370], [1310, 210], [1390, 130], [1660, 130],
    ],
  ],
  obstacles: [
    { kind: 'crystal', x: 590, y: 450, r: 50, blocks: true },
    { kind: 'pit', x: 590, y: 290, r: 62, blocks: true },
    { kind: 'pit', x: 1090, y: 260, r: 64, blocks: true },
    { kind: 'crystal', x: 590, y: 620, r: 44, blocks: true },
    { kind: 'crystal', x: 1090, y: 680, r: 46, blocks: true },
    { kind: 'crystal', x: 1500, y: 420, r: 42, blocks: true },
    { kind: 'crystal', x: 85, y: 200, r: 40, blocks: true },
    { kind: 'boulder', x: 1500, y: 720, r: 42, blocks: true },
    { kind: 'boulder', x: 90, y: 720, r: 40, blocks: true },
    { kind: 'rock', x: 150, y: 340, r: 17, blocks: true },
    { kind: 'rock', x: 1540, y: 560, r: 30, blocks: true },
    { kind: 'mushroom', x: 1090, y: 520, r: 20, blocks: true },
    { kind: 'mushroom', x: 440, y: 450, r: 20, blocks: true },
  ],
};

const drift: MapDef = {
  id: 'drift',
  name: 'Snowdrift Pass',
  tier: 'Advanced',
  theme: 'snow',
  desc: 'Snowdrifts close one way at a time: the long loop around the lake or the short dash across.',
  pathWidth: 56,
  seed: 97,
  unlockMedals: 1,
  shift: { every: 3, groups: [[0], [1]] },
  paths: [
    [
      [-60, 230], [400, 230], [480, 310], [480, 610], [560, 690], [1040, 690], [1120, 610], [1120, 310], [1200, 230],
      [1660, 230],
    ],
    [[-60, 230], [400, 230], [800, 230], [1200, 230], [1660, 230]],
  ],
  obstacles: [
    { kind: 'ice', x: 800, y: 462, r: 160, ry: 100, blocks: true },
    { kind: 'pine', x: 100, y: 90, r: 44, blocks: true },
    { kind: 'pine', x: 250, y: 430, r: 46, blocks: true },
    { kind: 'pine', x: 140, y: 700, r: 46, blocks: true },
    { kind: 'pine', x: 700, y: 92, r: 44, blocks: true },
    { kind: 'pine', x: 1500, y: 90, r: 44, blocks: true },
    { kind: 'pine', x: 1440, y: 460, r: 46, blocks: true },
    { kind: 'pine', x: 1340, y: 790, r: 46, blocks: true },
    { kind: 'pine', x: 330, y: 810, r: 44, blocks: true },
    { kind: 'pine', x: 800, y: 822, r: 46, blocks: true },
    { kind: 'snowman', x: 1300, y: 540, r: 30, blocks: true },
    { kind: 'rock', x: 600, y: 812, r: 30, blocks: true },
    { kind: 'rock', x: 1060, y: 92, r: 30, ry: 18, rot: -0.35, blocks: true },
    { kind: 'ice', x: 1520, y: 660, r: 92, ry: 56, blocks: true, rot: -0.06 },
  ],
};

const crossing: MapDef = {
  id: 'crossing',
  name: 'Willow Crossing',
  tier: 'Advanced',
  theme: 'river',
  desc: 'Two forest tracks cross right in the middle. One bandit there reaches both.',
  pathWidth: 54,
  seed: 101,
  unlockMedals: 2,
  paths: [
    [[-60, 160], [360, 160], [440, 240], [1160, 660], [1240, 740], [1660, 740]],
    [[-60, 740], [360, 740], [440, 660], [1160, 240], [1240, 160], [1660, 160]],
  ],
  obstacles: [
    { kind: 'water', x: 150, y: 450, r: 150, ry: 92, rot: Math.PI / 2, blocks: true },
    { kind: 'water', x: 1450, y: 450, r: 150, ry: 92, rot: Math.PI / 2, blocks: true },
    { kind: 'water', x: 800, y: 105, r: 175, ry: 52, blocks: true },
    { kind: 'water', x: 800, y: 795, r: 175, ry: 52, blocks: true },
    { kind: 'tree', x: 800, y: 292, r: 50, blocks: true },
    { kind: 'tree', x: 800, y: 608, r: 50, blocks: true },
    { kind: 'tree', x: 60, y: 60, r: 50, blocks: true },
    { kind: 'tree', x: 1540, y: 60, r: 50, blocks: true },
    { kind: 'tree', x: 60, y: 845, r: 50, blocks: true },
    { kind: 'tree', x: 1540, y: 845, r: 50, blocks: true },
    { kind: 'rock', x: 470, y: 450, r: 28, blocks: true },
    { kind: 'rock', x: 1130, y: 450, r: 28, blocks: true },
    { kind: 'bush', x: 560, y: 60, r: 34, blocks: true },
    { kind: 'bush', x: 1040, y: 845, r: 34, blocks: true },
  ],
};

const spiral: MapDef = {
  id: 'spiral',
  name: 'Lollipop Spiral',
  tier: 'Expert',
  theme: 'candy',
  desc: 'A long sugar spiral that ends at the giant cookie. Long track, but cramped spots.',
  pathWidth: 54,
  seed: 107,
  unlockMedals: 2,
  paths: [
    [
      [-60, 110], [1390, 110], [1480, 195], [1485, 700], [1400, 790], [200, 790], [115, 705], [115, 360], [200, 275],
      [1150, 275], [1235, 360], [1240, 540], [1155, 625], [560, 625], [480, 560], [490, 470], [580, 445], [700, 445],
    ],
  ],
  obstacles: [
    { kind: 'choco', x: 862, y: 450, r: 112, ry: 112, blocks: true },
    { kind: 'gumdrop', x: 1100, y: 450, r: 27, blocks: true },
    { kind: 'gumdrop', x: 400, y: 192, r: 27, blocks: true },
    { kind: 'cupcake', x: 800, y: 192, r: 34, blocks: true },
    { kind: 'gumdrop', x: 1200, y: 192, r: 27, blocks: true },
    { kind: 'cupcake', x: 300, y: 707, r: 36, blocks: true },
    { kind: 'lollipop', x: 700, y: 707, r: 38, blocks: true },
    { kind: 'gumdrop', x: 1100, y: 707, r: 27, blocks: true },
    { kind: 'lollipop', x: 1362, y: 450, r: 47, blocks: true },
    { kind: 'cupcake', x: 280, y: 470, r: 40, blocks: true },
    { kind: 'gumdrop', x: 1560, y: 850, r: 28, blocks: true },
    { kind: 'lollipop', x: 1560, y: 40, r: 30, blocks: true },
    { kind: 'gumdrop', x: 40, y: 860, r: 28, blocks: true },
  ],
};

const magma: MapDef = {
  id: 'magma',
  name: 'Magma Junction',
  tier: 'Expert',
  theme: 'lava',
  desc: 'Two scorching tracks merge in the middle of the foundry. Stars come from both sides.',
  pathWidth: 56,
  seed: 113,
  unlockMedals: 3,
  paths: [
    [
      [-60, 170], [520, 170], [600, 250], [600, 370], [680, 450], [1100, 450], [1180, 530], [1180, 700], [1260, 780],
      [1660, 780],
    ],
    [
      [-60, 730], [520, 730], [600, 650], [600, 530], [680, 450], [1100, 450], [1180, 530], [1180, 700], [1260, 780],
      [1660, 780],
    ],
  ],
  obstacles: [
    { kind: 'lava', x: 300, y: 450, r: 150, ry: 95, blocks: true, rot: -0.05 },
    { kind: 'lava', x: 900, y: 250, r: 140, ry: 85, blocks: true, rot: 0.1 },
    { kind: 'lava', x: 900, y: 655, r: 140, ry: 85, blocks: true, rot: -0.08 },
    { kind: 'lava', x: 1410, y: 330, r: 150, ry: 98, blocks: true, rot: 0.06 },
    { kind: 'vent', x: 1450, y: 610, r: 30, blocks: true },
    { kind: 'vent', x: 210, y: 70, r: 30, blocks: true },
    { kind: 'boulder', x: 70, y: 845, r: 45, blocks: true },
    { kind: 'boulder', x: 1550, y: 60, r: 46, blocks: true },
    { kind: 'rock', x: 780, y: 830, r: 28, blocks: true },
    { kind: 'rock', x: 1010, y: 70, r: 32, blocks: true },
    { kind: 'rock', x: 1260, y: 620, r: 20, blocks: true },
  ],
};

export const MAPS: MapDef[] = [meadow, caverns, fjord, forge, candy, rivers, autumn, tunnels, drift, crossing, spiral, magma];
export const MAP_BY_ID: Record<string, MapDef> = Object.fromEntries(MAPS.map((m) => [m.id, m]));

/** Mirror map: the same map flipped left to right (the stars enter from the other side). */
export function mirrorMap(m: MapDef): MapDef {
  return {
    ...m,
    mirrored: true,
    paths: m.paths.map((p) => p.map(([x, y]) => [WORLD_W - x, y] as [number, number])),
    obstacles: m.obstacles.map((o) => ({ ...o, x: WORLD_W - o.x, rot: o.rot !== undefined ? -o.rot : undefined })),
  };
}
