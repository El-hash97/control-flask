// Sumber bundel vendor/three/three-anim.min.js (three 0.187.0). Buat ulang dari folder berisi node_modules/three:
//   esbuild entry.mjs --bundle --minify --format=esm --legal-comments=inline --outfile=three-anim.min.js
export { Scene, Group, PerspectiveCamera, WebGLRenderer, PMREMGenerator, Color, HemisphereLight, DirectionalLight, Mesh, PlaneGeometry, Plane,
  InstancedMesh, InstancedBufferAttribute, MeshLambertMaterial, Matrix4, MeshBasicMaterial, BufferGeometry, BufferAttribute, Points, PointsMaterial, CanvasTexture, WebGLRenderTarget, DepthTexture, Vector3, SRGBColorSpace, NeutralToneMapping, DoubleSide } from "three";
export { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
export { OrbitControls } from "three/addons/controls/OrbitControls.js";
export { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
