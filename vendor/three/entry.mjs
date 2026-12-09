// Sumber bundel vendor/three/three-anim.min.js (three 0.187.0). Buat ulang dari folder berisi node_modules/three:
//   esbuild entry.mjs --bundle --minify --format=esm --legal-comments=inline --outfile=three-anim.min.js
export { Scene, PerspectiveCamera, WebGLRenderer, Color, Fog, HemisphereLight, DirectionalLight, Mesh, PlaneGeometry,
  MeshStandardMaterial, BufferGeometry, BufferAttribute, Points, PointsMaterial, Box3, Vector3, SRGBColorSpace, ACESFilmicToneMapping } from "three";
export { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
export { OrbitControls } from "three/addons/controls/OrbitControls.js";
