import {BUILDINGS, CITY_COVER, DEPOT_WALLS} from './world';

export type Part = [x: number, y: number, z: number, w: number, h: number, d: number, color: string, angle?: number];

function batches() {
  return {solid: [] as Part[], light: [] as Part[]};
}

/** Only static boxes sharing the same surface finish. Keep the moving shutter,
 * state light, signs, interactive terminals and extraction ring independent. */
export function cityShell(adventure: boolean) {
  const {solid, light} = batches();
  for (const {id, x, z, w, d, h, color} of BUILDINGS) {
    if (adventure && id === 'join-tower') continue;
    if (id === 'archive-west') {
      // The depot is walkable. A single box here would seal its doorway.
      for (const wall of DEPOT_WALLS) {
        solid.push([wall.x, wall.h / 2, wall.z, wall.w, wall.h, wall.d, color]);
      }
      solid.push([x, 6.3, 17, 3, 3.4, .4, color], [x, .035, z, 9, .07, 8, '#405349']);
      light.push([x, 4.5, 17.1, 3, .08, .15, '#d7ff7f']);
    } else {
      solid.push([x, h / 2, z, w, h, d, color]);
    }
    solid.push([x, h + .12, z, w + .45, .25, d + .45, '#4b5a64']);
  }

  for (const {x, z, w, d, h} of CITY_COVER) {
    solid.push([x, h / 2, z, w - .04, h, d - .04, '#324955'], [x, .08, z, w, .16, d, '#142632']);
    light.push([x, h - .09, z, w, .075, d, h < 1 ? '#71e6d5' : '#d7ff7f']);
    for (const side of [-1, 1]) {
      solid.push([x + side * (w / 2 - .18), h / 2, z, .14, h, d - .01, '#547080']);
    }
  }

  solid.push([0, 6, 3, 13, .7, 1.5, '#39454f']);
  for (const side of [-1, 1]) {
    solid.push([side * 5.8, 3, 3, 1.3, 6, 1.4, '#47545a'],
      [side * 16.5, .7, 3, 21, 1.4, .6, '#2d3f46'],
      [side * 26.7, .45, -5, .25, .9, 56, '#6a8c86']);
    light.push([side * 16.5, 4.7, 3, 21, .08, .2, '#70d7cf']);
  }
  for (const z of [-32.7, 22.7]) solid.push([0, .45, z, 54, .9, .25, '#6a8c86']);
  return {solid, light};
}

export function lobbySkyline() {
  const {solid, light} = batches();
  for (let i = 0; i < 24; i++) {
    const x = (i - 12) * 5.5, z = -43 - (i % 3) * 6, h = 8 + ((i * 7) % 18);
    solid.push([x, h / 2, z, 3.4, h, 4, i % 2 ? '#23313a' : '#1c2b34']);
    light.push([x, h, z, 3.5, .07, 4.1, i % 3 ? '#446663' : '#9bc88a'],
      [x - 1.5, h / 2, z + 2.05, .05, h, .05, '#477b7a']);
  }
  return {solid, light};
}
