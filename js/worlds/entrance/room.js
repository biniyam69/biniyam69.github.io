// The entrance's 3d room. Lazy: entrance.js imports this with import(), never statically.
import * as THREE from '../../../vendor/three.min.js';

export async function createRoom() {
  return THREE ? null : null;
}
