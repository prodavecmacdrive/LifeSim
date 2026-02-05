import { sdk } from '@smoud/playable-sdk';
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { World } from './engine/ECS';
import { 
    SceneComponent, 
    Object3DComponent, 
    AnimationComponent, 
    MannequinComponent,
    GameStateComponent,
    CameraControllerComponent
} from './components/Components';
import { RenderSystem } from './systems/RenderSystem';
import { CameraSystem } from './systems/CameraSystem';
import { GameLogicSystem } from './systems/GameLogicSystem';
import { UI3DSystem } from './systems/UI3DSystem';
import { MannequinSystem } from './systems/MannequinSystem';
import { SkyManager } from './SkyManager';
import { FreeCamera } from './FreeCamera';
import { FireworksSystem } from './systems/FireworksSystem';
import { AudioController } from './AudioController';

export class Game {
  private skyManager: SkyManager | null = null;
  private freeCamera: FreeCamera | null = null;
  private camController: CameraControllerComponent | null = null;
  private world: World;
  private clock: THREE.Clock;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  public isPaused: boolean = false;
  private isNightMode: boolean = false;
  private modelLoaded: boolean = false;
  private faceLight: THREE.SpotLight | null = null;
  private uiSystem: UI3DSystem | null = null;
  private fireworks: FireworksSystem | null = null;
  private audioController: AudioController | null = null;

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.code === 'KeyC') {
      this.toggleFreeCamera();
    }
  };

  constructor(width: number, height: number) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(window.devicePixelRatio);
    
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.position = 'absolute';
    document.body.appendChild(this.renderer.domElement);

    
    
    (this as any).shadowScale = window.devicePixelRatio && window.devicePixelRatio > 1.5 ? 0.5 : 1.0; 
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x87CEEB); 

    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    
    this.camera.position.set(-4, 2, 2);
    
    this.camera.lookAt(30, 1, 400);

    this.skyManager = new SkyManager(this.scene);
    this.skyManager.create();

    
    this.audioController = new AudioController(this.camera);

    
    this.fireworks = new FireworksSystem(this.scene, this.camera, this.audioController);
    
    (window as any).triggerFireworks = (count: number = 1) => this.fireworks?.triggerFireworks(count);
    (window as any).startFinalFireworks = () => this.fireworks?.setFinalShow(true);
    (window as any).stopFinalFireworks = () => this.fireworks?.setFinalShow(false);
    (window as any).triggerEditEffect = (payload: any, color?: number) => {
        if (!payload) return;
        let center: THREE.Vector3 | null = null;
        let size: THREE.Vector3 | null = null;
        if (payload && payload.center && payload.size) {
            center = new THREE.Vector3(payload.center.x, payload.center.y, payload.center.z);
            size = new THREE.Vector3(payload.size.x, payload.size.y, payload.size.z);
        } else if (payload && typeof payload.x === 'number') {
            center = new THREE.Vector3(payload.x, payload.y, payload.z);
        }
        if (!center) return;
        const col = typeof color === 'number' ? new THREE.Color(color) : undefined;
        const category = payload && typeof payload.category === 'string' ? payload.category : undefined;
        const variant = payload && typeof payload.variant === 'number' ? payload.variant : undefined;
        this.fireworks?.spawnEditEffect(center, col, size, category, variant);
    };

    
    (window as any).triggerGlitterEffect = (payload: any, color?: number) => {
        if (!payload) return;
        let center: THREE.Vector3 | null = null;
        let size: THREE.Vector3 | null = null;
        if (payload && payload.center && payload.size) {
            center = new THREE.Vector3(payload.center.x, payload.center.y, payload.center.z);
            size = new THREE.Vector3(payload.size.x, payload.size.y, payload.size.z);
        } else if (payload && typeof payload.x === 'number') {
            center = new THREE.Vector3(payload.x, payload.y, payload.z);
        }
        if (!center) return;
        const col = typeof color === 'number' ? new THREE.Color(color) : undefined;
        const category = payload && typeof payload.category === 'string' ? payload.category : undefined;
        const variant = payload && typeof payload.variant === 'number' ? payload.variant : undefined;
        this.fireworks?.spawnGlitterEffect(center, col, size, category, variant);
    };

    
    (window as any).triggerFullBodyGlitter = (color?: number) => {
        
        const center = new THREE.Vector3(0, 0.9, 0); 
        const size = new THREE.Vector3(0.6, 1.8, 0.3); 
        const col = typeof color === 'number' ? new THREE.Color(color) : undefined;
        this.fireworks?.spawnGlitterEffect(center, col, size, 'fullbody');
    };

    this.createFaceLight();

    
    this.createGrassGround();

    this.world = new World();
    this.clock = new THREE.Clock();

    this.freeCamera = new FreeCamera(this.camera, this.renderer);
    
    window.addEventListener('keydown', this.onKeyDown);

    const worldEntity = this.world.createEntity();
    worldEntity.addComponent(new SceneComponent(this.scene, this.camera, this.renderer));
    worldEntity.addComponent(new GameStateComponent());
    
    this.camController = new CameraControllerComponent();
    worldEntity.addComponent(this.camController);

    this.world.addSystem(new GameLogicSystem());
    this.world.addSystem(new CameraSystem(this.audioController));
    this.world.addSystem(new MannequinSystem());
    this.uiSystem = new UI3DSystem();
    if (this.audioController) this.uiSystem.setAudioController(this.audioController);
    this.uiSystem.setRenderer(this.renderer);
    this.uiSystem.resize(width, height);
    this.world.addSystem(this.uiSystem);
    const renderSystem = new RenderSystem();
    renderSystem.setUI3DSystem(this.uiSystem);
    this.world.addSystem(renderSystem);

    
    (window as any).setNightMode = (isNight: boolean) => {
      this.isNightMode = !!isNight;
      this.skyManager?.setNightMode(this.isNightMode);
    };
    
    
    this.loadAssets();
  }

  
  public async start(preloaded?: { gltf?: any }): Promise<void> {
    
    try {
      if (preloaded && preloaded.gltf) {
        this.handleModelLoaded(preloaded.gltf);
      } else if ((window as any).__PRELOADED_GLTF__) {
        this.handleModelLoaded((window as any).__PRELOADED_GLTF__);
      }
    } catch (e) {
      
    }

    
    try {
      if (this.audioController && this.audioController.preload) {
        await this.audioController.preload();
      }
    } catch (e) { }

    
    try { this.audioController && this.audioController.playMusic(); } catch (e) {}

    this.isPaused = false;
    this.clock.start();
    this.animate();

    try { sdk.start(); } catch (e) {}
  }

  private createFaceLight(): void {
    this.faceLight = new THREE.SpotLight(0xffffff, 17.5);
    this.faceLight.position.set(-5, 8, 5.5); 
    this.faceLight.target.position.set(0, 0, 0); 
    
    this.faceLight.angle = Math.PI / 3; 
    this.faceLight.penumbra = 0.3; 
    this.faceLight.distance = 20;
    this.faceLight.decay = 1;
    
    
    this.faceLight.castShadow = true;
    const faceMap = Math.floor(1024 * ((this as any).shadowScale || 1));
    this.faceLight.shadow.mapSize.width = faceMap; 
    this.faceLight.shadow.mapSize.height = faceMap;
    this.faceLight.shadow.bias = -0.0002;
    this.faceLight.shadow.normalBias = 0.08;
    
    this.faceLight.shadow.camera.near = 1.2;
    this.faceLight.shadow.camera.far = 4.0;
    this.faceLight.shadow.radius = 1.5; 
    
    this.scene.add(this.faceLight);
    this.scene.add(this.faceLight.target);
  }

  

  private createGrassGround(): void {
    const geometry = new THREE.PlaneGeometry(30, 30, 10, 10);
    const vertices = geometry.attributes.position.array;
    for (let i = 0; i < vertices.length; i += 3) {
      vertices[i + 2] = Math.random() * 0.06 + Math.sin(vertices[i] * 5) * 0.1 + Math.cos(vertices[i + 1] * 62) * 0.02;
    }
    geometry.attributes.position.needsUpdate = true;
    geometry.computeVertexNormals();

    const material = new THREE.MeshStandardMaterial({
      color: 0x4a7c3f,
      roughness: 0.9,
      metalness: 0.0,
      vertexColors: false,
    });

    const colors = new Float32Array(vertices.length);
    for (let i = 0; i < vertices.length; i += 3) {
      const variation = 0.7 + Math.random() * 0.3;
      colors[i] = 0.29 * variation;     
      colors[i + 1] = 0.49 * variation; 
      colors[i + 2] = 0.25 * variation; 
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    material.vertexColors = true;

    const ground = new THREE.Mesh(geometry, material);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.031;
    ground.receiveShadow = true;
    ground.renderOrder = 1; 
    
    this.scene.add(ground);

    
    const baseGeo = new THREE.PlaneGeometry(30, 30);
    
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x02481f, roughness: 7.0, metalness: 0.0 });
    const basePlane = new THREE.Mesh(baseGeo, baseMat);
    basePlane.rotation.x = -Math.PI / 2;
    basePlane.position.y = -0.02; 
    basePlane.receiveShadow = true;
    basePlane.renderOrder = 0; 
    this.scene.add(basePlane);
  }

  private loadAssets() {
    const loader = new GLTFLoader();
    const modelUrl = require('assets/gltf/man_Custom_compressed.glb');
    loader.load(modelUrl, (gltf) => {
      this.handleModelLoaded(gltf);
    });
  }

  private handleModelLoaded(gltf: GLTF) {
    
    if (this.modelLoaded) return;
    this.modelLoaded = true;
    
    const model = gltf.scene;
    
    
    model.position.set(0, 0, 0);
    model.scale.set(1, 1, 1);
    model.visible = true;
    
    let meshCount = 0;
    model.traverse((child: any) => {
        if (child instanceof THREE.Mesh) {
            meshCount++;
            (child as THREE.Mesh).castShadow = true;
            (child as THREE.Mesh).receiveShadow = true;
            (child as THREE.Mesh).visible = true; 
        }
    });
    
    this.scene.add(model);

    
    this.addMannequinShadow();

    const entity = this.world.createEntity();
    entity.addComponent(new Object3DComponent(model));

    if (gltf.animations.length > 0) {
        const animComp = new AnimationComponent(model);
        const action = animComp.mixer.clipAction(gltf.animations[0]);
        action.play();
        entity.addComponent(animComp);
    }

    const mannComp = new MannequinComponent();
    
    model.traverse((child) => {
         const name = child.name;
         const match = name.match(/^(\d+)_([a-zA-Z]+)/);
         
         if (match) {
             const id = name;
             const index = match[1];
             let category = match[2].toLowerCase();
             
             if (category === 'hair') {
                     let map = mannComp.parts.get('hair');
                     if(!map) { map = new Map(); mannComp.parts.set('hair', map); }
                     map.set(id, child);
                     
                     
                     if (index === '2') {
                         
                         child.traverse((c: any) => {
                             if (c instanceof THREE.Mesh && c.material && c.material.color) {
                                 const col = (c.material.color as THREE.Color).clone();
                                 const lum = 0.2126 * col.r + 0.7152 * col.g + 0.0722 * col.b;
                                 c.material.color.setScalar(lum);
                                 if (c.material.needsUpdate !== undefined) c.material.needsUpdate = true;
                             }
                         });

                         
                         setTimeout(() => {
                             const target = new THREE.Color('#ca7044');
                             
                             const hsl = { h: 0, s: 0, l: 0 };
                             target.getHSL(hsl);
                             hsl.s = Math.min(1, hsl.s * 1.4 + 0.05);
                             hsl.l = Math.min(1, hsl.l * 1.05 + 0.02);
                             target.setHSL(hsl.h, hsl.s, hsl.l);

                             child.traverse((c: any) => {
                                 if (c instanceof THREE.Mesh && c.material) {
                                     
                                     if (c.material.color) {
                                         c.material.color.copy(target);
                                     }
                                     
                                     if ((c.material as any).emissive !== undefined) {
                                         (c.material as any).emissive.copy(target).multiplyScalar(0.25);
                                     }
                                     
                                     if ((c.material as any).toneMapped !== undefined) {
                                         (c.material as any).toneMapped = false;
                                     }
                                     if (c.material.needsUpdate !== undefined) c.material.needsUpdate = true;
                                 }
                             });
                         }, 200);
                     }

                     if (index === '1') {
                         mannComp.currentSelection.set('hair', id);
                     }
                 } else if (category === 'eyebrow') {
                     let map = mannComp.parts.get('eyebrow');
                     if(!map) { map = new Map(); mannComp.parts.set('eyebrow', map); }
                     map.set(id, child);

                     if (index === '1') {
                         mannComp.currentSelection.set('eyebrow', id);
                     }
                 } else if (category === 'glasses') {
                     let map = mannComp.parts.get('glasses');
                     if(!map) { map = new Map(); mannComp.parts.set('glasses', map); }
                     map.set(id, child);
                     child.visible = false; 
                 } else if (category === 'shirt') {
                     let map = mannComp.parts.get('shirt');
                     if(!map) { map = new Map(); mannComp.parts.set('shirt', map); }
                     map.set(id, child);
                 }
             } else {
                 if (name.toLowerCase().includes('shirt') || name === 'Wolf3D_Outfit_Top') {
                     let map = mannComp.parts.get('shirt');
                     if(!map) { map = new Map(); mannComp.parts.set('shirt', map); }
                     map.set(name, child);
                 }
             }
    });
    
    entity.addComponent(mannComp);

    
    if (window.gameReady) {
        window.gameReady();
    }
  }

  private toggleFreeCamera(): void {
      if (!this.freeCamera || !this.camController) return;
      
      this.freeCamera.toggle();
      
      if (this.freeCamera.isActive()) {
          this.camController.mode = 'free';
      } else {
          
          
          this.camController.mode = 'orbit';
      }
  }

  private animate = () => {
    if (!this.isPaused) {
      requestAnimationFrame(this.animate);
      const dt = this.clock.getDelta();
      
      if (this.freeCamera?.isActive()) {
          this.freeCamera.update();
      }
      
      this.skyManager?.update(dt);
      
      
      this.fireworks?.update(dt);
      
      
      if (this.skyManager) {
        const sunProgress = this.skyManager.getSunTransitionProgress();
        const dayColor = new THREE.Color(0x87ceeb); 
        const nightColor = new THREE.Color(0x0a0a1e); 
        const currentBg = new THREE.Color().lerpColors(dayColor, nightColor, sunProgress);
        this.scene.background = currentBg;
      }

      this.world.update(dt);
    }
  }

  public resize(width: number, height: number): void {
    this.renderer.setSize(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.uiSystem?.resize(width, height);

    
    try {
      this.renderer.render(this.scene, this.camera);
      this.uiSystem?.render();
    } catch (e) {
      
    }
  }

  public pause(): void {
    this.isPaused = true;
    this.clock.stop();
  }

  public resume(): void {
    this.isPaused = false;
    this.clock.start();
    this.animate();
  }

  public volume(val: number): void {
    if (this.audioController) {
      this.audioController.setMasterVolume(val);
    }
  }

  private addMannequinShadow(): void {
    
    const shadowSize = 256;
    const canvas = document.createElement('canvas');
    canvas.width = shadowSize;
    canvas.height = shadowSize;
    const ctx = canvas.getContext('2d')!;

    
    const gradient = ctx.createRadialGradient(
      shadowSize / 2, shadowSize / 2, 0,
      shadowSize / 2, shadowSize / 2, shadowSize / 2
    );
    gradient.addColorStop(0, 'rgba(0, 0, 0, 0.3)'); 
    gradient.addColorStop(0.4, 'rgba(0, 0, 0, 0.15)'); 
    gradient.addColorStop(0.8, 'rgba(0, 0, 0, 0.05)'); 
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)'); 

    ctx.filter = 'blur(21px)'; 
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, shadowSize, shadowSize);

    const shadowTexture = new THREE.CanvasTexture(canvas);
    shadowTexture.needsUpdate = true;

    
    const shadowGeometry = new THREE.PlaneGeometry(1.2, 1.2); 
    const shadowMaterial = new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false, 
      depthTest: false, 
      opacity: 0.8, 
    });

    const shadowMesh = new THREE.Mesh(shadowGeometry, shadowMaterial);
    shadowMesh.rotation.x = -Math.PI / 2; 
    shadowMesh.position.set(0, -0.025, 0); 
    shadowMesh.receiveShadow = false; 
    shadowMesh.castShadow = false; 
    shadowMesh.renderOrder = -1; 

    this.scene.add(shadowMesh);
  }

  public finish(): void {
    
    try { this.isPaused = true; } catch (e) {}
    try { this.clock && this.clock.stop(); } catch (e) {}

    this.skyManager?.dispose();
    this.fireworks?.dispose();
    
    try { this.uiSystem?.dispose(); } catch (e) {}
    try { this.audioController?.dispose(); } catch (e) {}

    
    try { window.removeEventListener('keydown', this.onKeyDown); } catch (e) {}

    
    try { delete (window as any).triggerFireworks; } catch (e) {}
    try { delete (window as any).startFinalFireworks; } catch (e) {}
    try { delete (window as any).stopFinalFireworks; } catch (e) {}
    try { delete (window as any).triggerEditEffect; } catch (e) {}
    try { delete (window as any).triggerGlitterEffect; } catch (e) {}
    try { delete (window as any).triggerFullBodyGlitter; } catch (e) {}
    try { delete (window as any).setNightMode; } catch (e) {}

    if (this.faceLight) {
      this.scene.remove(this.faceLight);
      this.scene.remove(this.faceLight.target);
      this.faceLight.dispose();
    }

    
    try {
      if (this.renderer) {
        try { this.renderer.domElement && this.renderer.domElement.remove(); } catch (e) {}
        try { this.renderer.dispose(); } catch (e) {}
      }
    } catch (e) {}
  }
}
