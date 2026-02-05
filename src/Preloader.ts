import * as THREE from 'three';

export interface PreloadedAssets {
  textures?: { [key: string]: THREE.Texture };
  gltf?: any | null;
  audios?: { [key: string]: string };
}

const uiImageNames = [
  'customize.webp', 'Hand.webp', 'logo.webp', 'logo_icon.webp',
  'hair_plashka.webp', 'hair_1.webp', 'hair_2.webp', 'hair_3.webp',
  'eyebrow_plashka.webp', 'eyebrow_1.webp', 'eyebrow_2.webp', 'eyebrow_3.webp',
  'glasses_plashka.webp', 'glasses_1.webp', 'glasses_2.webp', 'glasses_3.webp',
  'shirt_plashka.webp', 'slider.webp'
];

const audioFileNames: string[] = [
  'click', 'smoke', 'glitter', 'plaska_in', 'plaska_out', 'cam_in', 'cam_out',
  'firework1', 'firework2', 'firework3', 'firework4', 'music'
];

function loadImageTexture(name: string): Promise<THREE.Texture> {
  return new Promise((resolve) => {
    try {
      const url = require(`assets/images/${name}`);
      const img = new Image();
      img.src = url;
      img.onload = () => {
        const tex = new THREE.Texture(img);
        tex.needsUpdate = true;
        
        (tex as any).colorSpace = (THREE as any).SRGBColorSpace || (THREE as any).SRGBTransfer || (tex as any).colorSpace;
        resolve(tex);
      };
      img.onerror = () => {
        resolve(new THREE.Texture());
      };
    } catch (e) {
      resolve(new THREE.Texture());
    }
  });
}

async function loadGLTF(): Promise<any> {
  return new Promise(async (resolve, reject) => {
    try {
      
      const mod = await import('three/examples/jsm/loaders/GLTFLoader.js');
      const GLTFLoader = (mod as any).GLTFLoader;
      const loader = new GLTFLoader();
      const modelUrl = require('assets/gltf/man_Custom_compressed.glb');
      loader.load(modelUrl, (gltf: any) => resolve(gltf), undefined, (err: any) => reject(err));
    } catch (e) {
      reject(e);
    }
  });
}

function preloadAudio(url: string): Promise<string> {
  return new Promise((resolve) => {
    try {
      const audio = new Audio();
      audio.preload = 'auto';
      audio.src = url;
      const cleanup = () => {
        audio.removeEventListener('canplaythrough', onReady);
        audio.removeEventListener('error', onErr);
      };
      const onReady = () => {
        cleanup();
        resolve(url);
      };
      const onErr = () => {
        cleanup();
        resolve(url);
      };
      audio.addEventListener('canplaythrough', onReady);
      audio.addEventListener('error', onErr);
    } catch (e) {
      resolve(url);
    }
  });
}

export async function preloadAll(update: (msg: string) => void): Promise<PreloadedAssets> {
  const out: PreloadedAssets = {};

  
  update('Loading UI textures...');
  const texMap: { [key: string]: THREE.Texture } = {};
  for (const name of uiImageNames) {
    update(`Loading texture: ${name}`);
    
    const t = await loadImageTexture(name);
    texMap[name] = t;
  }
  
  (window as any).__PRELOADED_TEXTURES__ = texMap;
  out.textures = texMap;

  
  update('Loading 3D model...');
  try {
    const gltf = await loadGLTF();
    (window as any).__PRELOADED_GLTF__ = gltf;
    out.gltf = gltf;
  } catch (e) {
    out.gltf = null;
  }

  
  update('Preloading audio...');
  const audioResults: { [key: string]: string } = {};
  for (const key of audioFileNames) {
    let url = '';
    try { url = require(`assets/sounds/${key}.m4a`); } catch (e) { url = ''; }
    if (!url) continue;
    update(`Loading audio: ${key}`);
    
    const r = await preloadAudio(url);
    audioResults[key] = r;
  }
  out.audios = audioResults;

  update('Ready!');
  return out;
}
