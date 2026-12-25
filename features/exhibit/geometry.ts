/**
 * Where things are in the two hall pictures, in frame units.
 * The same numbers drive art/blender/layout.json, so replacing the picture
 * only means changing them here.
 */
export type Rect = [left: number, top: number, right: number, bottom: number];

export type Frame = {
  /** Picture bounds. */
  plate: Rect;
  niches: Rect[];
  /** What the close-up picture of each niche covers. */
  crops: Rect[];
  dancer: Rect;
  /** Lamp cells: when a cell is dark, that lamp is off. */
  cells: Rect[];
};

export const WIDE: Frame = {
  plate: [0, -140, 1440, 1160],
  niches: [
    [61, 155, 262, 582],
    [347, 155, 553, 582],
    [625, 155, 818, 582],
    [895, 155, 1095, 582],
    [1182, 155, 1383, 582],
  ],
  crops: [
    [31, 95, 292, 612],
    [317, 95, 583, 612],
    [595, 95, 848, 612],
    [865, 95, 1125, 612],
    [1152, 95, 1413, 612],
  ],
  dancer: [1227, 208, 1313, 374],
  cells: [
    [-60, -200, 304, 1200],
    [304, -200, 589, 1200],
    [589, -200, 856, 1200],
    [856, -200, 1138, 1200],
    [1138, -200, 1500, 1200],
  ],
};

export const TALL: Frame = {
  plate: [-125, 0, 515, 1000],
  niches: [
    [78, 66, 188, 300],
    [202, 66, 312, 300],
    [11.5, 344, 121.5, 577],
    [140, 344, 250, 577],
    [268.5, 344, 378.5, 577],
  ],
  crops: [
    [70, 36, 196, 312],
    [194, 36, 320, 312],
    [4, 314, 130, 590],
    [132, 314, 258, 590],
    [260, 314, 386, 590],
  ],
  dancer: [295, 368, 347, 462],
  cells: [
    [-140, -40, 195, 322],
    [195, -40, 530, 322],
    [-140, 322, 131, 1040],
    [131, 322, 259, 1040],
    [259, 322, 530, 1040],
  ],
};
