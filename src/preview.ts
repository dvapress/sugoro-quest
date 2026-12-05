/**
 * Model preview harness.  /preview.html?set=<name>[&anim=walk][&cam=near][&t=1.2]
 * Each model module registers a preview set via `registerPreview` in src/previewSets.ts.
 * Renders all items of the set in a grid with labels, animating them.
 * `t` = freeze time: advances the animation by t seconds then stops (deterministic screenshots).
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { PREVIEW_SETS } from './previewSets';
import type { AnimName } from './models/common';

const q = new URLSearchParams(location.search);
const setName = q.get('set') ?? Object.keys(PREVIEW_SETS)[0];
const anim = (q.get('anim') ?? 'idle') as AnimName;
const freeze = q.get('t') ? parseFloat(q.get('t')!) : null;
const only = q.get('only');

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(q.get('bg') ? '#' + q.get('bg') : 0x6a8fb5);
scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.2));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(6, 12, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
const sc = sun.shadow.camera as THREE.OrthographicCamera;
sc.left = sc.bottom = -20; sc.right = sc.top = 20;
scene.add(sun);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: 0x8a9a7a }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
if (q.get('ground') !== '0') scene.add(ground);

const items = PREVIEW_SETS[setName]?.() ?? [];
const filtered = only ? items.filter((i) => only.split(',').includes(i.name)) : items;
const cols = Math.ceil(Math.sqrt(filtered.length));
const spacing = parseFloat(q.get('spacing') ?? '') || Math.max(2, ...filtered.map((i) => i.size ?? 2));
const lbl = document.getElementById('lbl')!;
const labels: { el: HTMLDivElement; obj: THREE.Object3D; h: number }[] = [];
filtered.forEach((it, i) => {
  const c = i % cols, r = Math.floor(i / cols);
  it.object.position.set((c - (cols - 1) / 2) * spacing, 0, (r - (Math.ceil(filtered.length / cols) - 1) / 2) * spacing);
  scene.add(it.object);
  it.model?.play(anim);
  const el = document.createElement('div');
  el.textContent = it.name;
  lbl.appendChild(el);
  labels.push({ el, obj: it.object, h: 0 });
});

const extent = Math.max(3.2, spacing * cols);
const camera = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, 0.05, 500);
const near = q.get('cam') === 'near';
camera.position.set(0, extent * (near ? 0.35 : 0.55), extent * (near ? 0.75 : 1.05));
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, near ? 0.6 : 0.4, 0);
controls.update();

const clock = new THREE.Clock();
let simulated = 0;
function frame() {
  let dt = Math.min(0.05, clock.getDelta());
  if (freeze !== null) {
    if (simulated >= freeze) dt = 0;
    else { dt = Math.min(1 / 60, freeze - simulated); simulated += dt; }
  }
  for (const it of filtered) if (dt > 0) { it.model?.update(dt); it.update?.(dt); }
  renderer.render(scene, camera);
  const v = new THREE.Vector3();
  for (const l of labels) {
    v.copy(l.obj.position); v.y -= 0.15; v.project(camera);
    l.el.style.left = ((v.x + 1) / 2) * innerWidth + 'px';
    l.el.style.top = ((1 - v.y) / 2) * innerHeight + 'px';
  }
  requestAnimationFrame(frame);
}
// fast-forward deterministic freeze
if (freeze !== null) {
  while (simulated < freeze) { const dt = Math.min(1 / 60, freeze - simulated); simulated += dt; for (const it of filtered) { it.model?.update(dt); it.update?.(dt); } }
}
frame();
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
