// The only three.js names the entrance room uses. `npm run build:three` tree-shakes three@0.188.0
// down to these and writes vendor/three.min.js (committed, so the site itself still has no build step).
export {
  WebGLRenderer, Scene, OrthographicCamera, Group, Mesh,
  BoxGeometry, CylinderGeometry, PlaneGeometry, ConeGeometry, TorusGeometry,
  MeshStandardMaterial, MeshBasicMaterial, LineBasicMaterial, EdgesGeometry, LineSegments,
  CanvasTexture, HemisphereLight, DirectionalLight, PointLight,
  Raycaster, Vector2, SRGBColorSpace,
} from 'three';
