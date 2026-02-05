import { System, Entity } from '../engine/ECS';
import { GameStateComponent, GameStage, MannequinComponent, SceneComponent, CameraControllerComponent } from '../components/Components';
import { sdk } from '@smoud/playable-sdk';
import { openStoreUrl, installStore } from '../Store';
import * as THREE from 'three';
import { AudioController } from '../AudioController';


interface UIElement {
    mesh: THREE.Mesh;
    onClick?: () => void;
    data?: any;
}

export class UI3DSystem extends System {
    private scene: THREE.Scene;
    private camera: THREE.OrthographicCamera;
    private renderer: THREE.WebGLRenderer | null = null;
    private audio: AudioController | null = null;
    
    private uiElements: Map<string, UIElement> = new Map();
    private raycaster: THREE.Raycaster;
    private pointer: THREE.Vector2;
    
    private width: number = 1;
    private height: number = 1;
    
    
    private controlPanelGroup: THREE.Group;
    private colorSliderGroup: THREE.Group;
    private popupMesh: THREE.Mesh | null = null;
    private handMesh: THREE.Mesh | null = null;
    private logoMesh: THREE.Mesh | null = null; 
    private readonly LOGO_URL: string = 'https://example.com'; 
    
    
    private sliderHandle: THREE.Mesh | null = null;
    private sliderTrack: THREE.Mesh | null = null;
    private isDraggingSlider: boolean = false;
    private shirtColors: string[] = ['#036af2', '#010cfe', '#7400eb', '#dc0097', '#ff0019', '#c2b901', '#0ffe00', '#02b2c9'];
    
    
    private currentCategory: string = '';
    private selectedIndex: number = -1;
    private selectionHighlight: THREE.Mesh | null = null;
    private itemButtons: THREE.Mesh[] = [];

    
    private hairShowPending: boolean = false;
    private hairPendingTimer: number = 0;
    private hairWaitForCameraDone: boolean = false;

    
    private prevHighlightMesh: THREE.Mesh | null = null;
    private prevHighlightAnimProgress: number = 0;
    private prevHighlightAnimDuration: number = 0.25;
    private prevHighlightAnimating: boolean = false;

    
    private highlightAnimProgress: number = 0;
    private highlightAnimDuration: number = 0.25;
    private highlightAnimatingIn: boolean = false;

    
    private buttonAnimStates: Map<string, { progress: number; duration: number; baseScaleX: number; baseScaleY: number; }> = new Map();
    
    
    private hintTimer: number = 0;
    private hintState: 'waiting' | 'animating' | 'cooldown' = 'waiting';
    private readonly HINT_IDLE_THRESHOLD = 3.0;
    private readonly HINT_CYCLE_DURATION = 2.0;

    
    private popupOpacity: number = 0;
    private popupTargetOpacity: number = 0;

    private controlPanelOpacity: number = 0;
    private controlPanelTargetOpacity: number = 0;
    private controlPanelY: number = 0;
    private controlPanelYTarget: number = 0;

    private colorSliderOpacity: number = 0;
    private colorSliderTargetOpacity: number = 0;
    private colorSliderY: number = 0;
    private colorSliderYTarget: number = 0;

    private uiPulse: number = 0;

    private cachedEntities: Entity[] = [];
    
    private lastGameStage: GameStage | null = null;
    
    private prevPopupTargetOpacity: number = 0;
    
    private popupMinVisibleTimer: number = 0;

    
    private popupAnimating: boolean = false;
    private popupAnimProgress: number = 0;
    private popupAnimDuration: number = 0.35; 
    private popupAnimFrom: number = 0;
    private popupAnimTo: number = 0;
    
    private menus = {
        hair: { plashka: 'hair_plashka.webp', items: ['hair_1.webp', 'hair_2.webp', 'hair_3.webp'], prefix: 'Hair' },
        eyebrow: { plashka: 'eyebrow_plashka.webp', items: ['eyebrow_1.webp', 'eyebrow_2.webp', 'eyebrow_3.webp'], prefix: 'eyebrow' },
        glasses: { plashka: 'glasses_plashka.webp', items: ['glasses_1.webp', 'glasses_2.webp', 'glasses_3.webp'], prefix: 'Glasses' }
    };
    
    private plashkaMesh: THREE.Mesh | null = null;
    private shirtPlashkaMesh: THREE.Mesh | null = null;
    private uiInitialized: boolean = false;
    
    
    private textures: Map<string, THREE.Texture> = new Map();
    private textureLoader: THREE.TextureLoader;

    
    private _onPointerDown: (event: any) => void = () => {};
    private _onPointerMove: (event: any) => void = () => {};
    private _onPointerUp: (event?: any) => void = () => {};

    
    private pendingTimeouts: number[] = [];

    
    private createdTextures: THREE.Texture[] = [];
    private textureLoadPromises: Promise<void>[] = [];
    private allTexturesLoaded: boolean = false;
    private lastInteractionTime: number = 0;

    
    private finalLogoMesh: THREE.Mesh | null = null;
    private finalHandMesh: THREE.Mesh | null = null; 
    private finalLogoOpacity: number = 0;
    private finalLogoTargetOpacity: number = 0;
    private finalLogoY: number = 0;
    private finalLogoYTarget: number = 0;
    private finalSceneTimer: number = 0;
    private finalCameraComplete: boolean = false;
    private finalLogoShown: boolean = false;
    private finalHintActive: boolean = false;
    private finalHintTime: number = 0;
    private finalHelperLoopTimer: number = 0;
    private readonly FINAL_HELPER_INTERVAL: number = 3.0;
    private finalLogoBaseScaleX: number = 1;
    private finalLogoBaseScaleY: number = 1;
    private readonly FINAL_LOGO_DELAY: number = 3.0; 

    
    private partyGroup: THREE.Group | null = null;
    private partyLetters: Array<{ mesh: THREE.Mesh; baseX: number; baseY: number; phase: number; freq: number; bobAmp: number; swayAmp: number; appearDelay: number; }> = [];
    private partyVisible: boolean = false;
    private partyTimer: number = 0;
    private readonly PARTY_START_DELAY: number = 0.5; 
    private readonly PARTY_LETTER_STAGGER: number = 0.08; 
    private readonly PARTY_COLORS: string[] = ['#ff3b30', '#ff9500', '#ffcc00', '#4cd964', '#34c759', '#0abde3', '#5856d6', '#ff2d55'];
    
    private readonly PARTY_VERTICAL_OFFSET: number = 58;
    private updatePartyLayout?: () => void;

    
    private idleTimer: number = 0;
    private readonly IDLE_TIMEOUT: number = 30.0; 
    private idleLogoTriggered: boolean = false;
    private readonly BASE_FINAL_LOGO_WIDTH: number = 200;

    
    private readonly BASE_PLASHKA_WIDTH: number = 320;
    private readonly BASE_POPUP_WIDTH: number = 280;
    private readonly BASE_HAND_WIDTH: number = 60;
    private readonly BASE_LOGO_WIDTH: number = 120; 
    private readonly BASE_SLIDER_HANDLE_WIDTH: number = 40;
    private readonly BASE_SLIDER_TRACK_WIDTH: number = 234;
    private readonly BASE_SLIDER_TRACK_HEIGHT: number = 28;
    private readonly BASE_HIGHLIGHT_SIZE: number = 104;
    private readonly BASE_ITEM_BUTTON_WIDTH: number = 118;

    private currentUIScale: number = 1; 
    private baseHighlightScale: number = 1; 

    private setSpriteSize(mesh: THREE.Mesh, desiredWidth: number) {
        
        const mat = mesh.material as THREE.MeshBasicMaterial;
        const tex = mat.map;
        if (tex && tex.image && tex.image.width && tex.image.height) {
            const aspect = tex.image.height / tex.image.width;
            mesh.scale.set(desiredWidth, desiredWidth * aspect, 1);
        } else {
            
            mesh.scale.set(desiredWidth, desiredWidth, 1);
        }
    }

    private onTexturesLoaded(): void {
        this.allTexturesLoaded = true;
        
        this.applyUIScaling();

        
        try {
            const logoTex = this.textures.get('logo.webp');
            if (logoTex && this.logoMesh) {
                (this.logoMesh.material as THREE.MeshBasicMaterial).map = logoTex;
                (this.logoMesh.material as THREE.MeshBasicMaterial).needsUpdate = true;
                
                this.setSpriteSize(this.logoMesh, this.BASE_LOGO_WIDTH * 0.75);
            }
            const finalLogoTex = this.textures.get('logo_icon.webp');
            if (finalLogoTex && this.finalLogoMesh) {
                (this.finalLogoMesh.material as THREE.MeshBasicMaterial).map = finalLogoTex;
                (this.finalLogoMesh.material as THREE.MeshBasicMaterial).needsUpdate = true;
                this.setSpriteSize(this.finalLogoMesh, this.BASE_FINAL_LOGO_WIDTH);
            }
            if (this.popupMesh) {
                const t = this.textures.get('customize.webp');
                if (t) { (this.popupMesh.material as THREE.MeshBasicMaterial).map = t; (this.popupMesh.material as THREE.MeshBasicMaterial).needsUpdate = true; }
            }
            if (this.handMesh) {
                const t = this.textures.get('Hand.webp');
                if (t) { (this.handMesh.material as THREE.MeshBasicMaterial).map = t; (this.handMesh.material as THREE.MeshBasicMaterial).needsUpdate = true; }
            }
        } catch (e) {  }

        
        this.itemButtons.forEach(btn => {
            const desired = this.BASE_ITEM_BUTTON_WIDTH * this.currentUIScale;
            this.setSpriteSize(btn, desired);
        });
    }
    constructor() {
        super();
        
        this.scene = new THREE.Scene();
        this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
        this.camera.position.z = 10;
        
        this.raycaster = new THREE.Raycaster();
        this.pointer = new THREE.Vector2();
        
        this.controlPanelGroup = new THREE.Group();
        this.controlPanelGroup.visible = false;
        this.scene.add(this.controlPanelGroup);
        
        this.colorSliderGroup = new THREE.Group();
        this.colorSliderGroup.visible = false;
        this.scene.add(this.colorSliderGroup);
        
        this.textureLoader = new THREE.TextureLoader();
        
        this.loadTextures();
        this.setupEventListeners();

        
        
        try {
            if (!this.logoMesh) {
                
                this.logoMesh = this.createSprite('logo.webp', this.BASE_LOGO_WIDTH * 0.75);
                (this.logoMesh.material as THREE.MeshBasicMaterial).opacity = 1;
                this.logoMesh.visible = true;
                this.logoMesh.renderOrder = 1000;
                this.scene.add(this.logoMesh);
                
                this.uiElements.set('logo', { mesh: this.logoMesh, onClick: () => { try { openStoreUrl(this.LOGO_URL); } catch (e) {} } });
            }
        } catch (e) {
            
        }
    }
    
    private loadTextures(): void {
        const imageNames = [
            'customize.webp', 'Hand.webp', 'logo.webp', 'logo_icon.webp',
            'hair_plashka.webp', 'hair_1.webp', 'hair_2.webp', 'hair_3.webp',
            'eyebrow_plashka.webp', 'eyebrow_1.webp', 'eyebrow_2.webp', 'eyebrow_3.webp',
            'glasses_plashka.webp', 'glasses_1.webp', 'glasses_2.webp', 'glasses_3.webp',
            'shirt_plashka.webp', 'slider.webp'
        ];

        this.textureLoader = new THREE.TextureLoader();

        const pre = (window as any).__PRELOADED_TEXTURES__ || {};

        imageNames.forEach(name => {
            try {
                if (pre[name]) {
                    
                    this.textures.set(name, pre[name]);
                    this.textureLoadPromises.push(Promise.resolve());
                } else {
                    const url = require(`assets/images/${name}`);
                    const p = new Promise<void>((resolve, reject) => {
                        this.textureLoader.load(url, (tex) => {
                            tex.colorSpace = (THREE as any).SRGBColorSpace || (THREE as any).SRGBTransfer || tex.colorSpace;
                            this.textures.set(name, tex);
                            resolve();
                        }, undefined, (err) => {
                            resolve(); 
                        });
                    });
                    this.textureLoadPromises.push(p);
                }
            } catch (e) {
                
            }
        });

        Promise.all(this.textureLoadPromises).then(() => this.onTexturesLoaded());
    }
    
    public setRenderer(renderer: THREE.WebGLRenderer): void {
        this.renderer = renderer;
    }

    public setAudioController(audio: AudioController): void {
        this.audio = audio;
    }
    
    public resize(width: number, height: number): void {
        this.width = width;
        this.height = height;
        
        const aspect = width / height;
        const viewHeight = 480;
        const viewWidth = viewHeight * aspect;
        
        this.camera.left = -viewWidth / 2;
        this.camera.right = viewWidth / 2;
        this.camera.top = viewHeight / 2;
        this.camera.bottom = -viewHeight / 2;
        this.camera.updateProjectionMatrix();
        
        this.updateUIPositions();
        
        this.applyUIScaling();
    }
    
    private updateUIPositions(): void {
        const halfWidth = (this.camera.right - this.camera.left) / 2;
        const halfHeight = (this.camera.top - this.camera.bottom) / 2;
        

        
        const offscreenBelow = -halfHeight - 200;
        
        if (this.popupMesh) {
            this.popupMesh.position.set(0, 0, 1);
        }

        
        if (this.logoMesh) {
            const margin = 12 * this.currentUIScale; 
            const logoWidth = this.BASE_LOGO_WIDTH * this.currentUIScale;
            const logoHeight = this.logoMesh.scale.y; 
            const x = -halfWidth + logoWidth / 2 + margin;
            const y = halfHeight - logoHeight / 2 - margin;
            this.logoMesh.position.set(x, y, 1);
        }
        
        const controlPanelOnY = -halfHeight + 90;
        const controlPanelOffY = offscreenBelow;
        
        if (this.controlPanelTargetOpacity > 0) {
            this.controlPanelYTarget = controlPanelOnY;
        } else {
            this.controlPanelYTarget = controlPanelOffY;
        }
        
        if (this.controlPanelY === 0 && this.controlPanelTargetOpacity > 0) {
            this.controlPanelY = controlPanelOffY;
        }
        this.controlPanelGroup.position.set(0, this.controlPanelY, 1);

        
        if (this.colorSliderGroup) {
            if (this.colorSliderTargetOpacity > 0) {
                this.colorSliderYTarget = controlPanelOnY;
            } else {
                this.colorSliderYTarget = controlPanelOffY;
            }
            if (this.colorSliderY === 0 && this.colorSliderTargetOpacity > 0) {
                this.colorSliderY = controlPanelOffY;
            }
            this.colorSliderGroup.position.set(0, this.colorSliderY, 1);
        }

        
        if (this.finalLogoMesh) {
            const finalLogoOnY = 0; 
            const finalLogoOffY = offscreenBelow;
            if (this.finalLogoTargetOpacity > 0) {
                this.finalLogoYTarget = finalLogoOnY;
            } else {
                this.finalLogoYTarget = finalLogoOffY;
            }
            
            if (this.finalLogoY === 0 && this.finalLogoTargetOpacity > 0) {
                this.finalLogoY = finalLogoOffY;
            }
            this.finalLogoMesh.position.set(0, this.finalLogoY, 1);
        }
    }

    private getMaxUIWidth(): number {
        
        return 0.96 * (this.camera.right - this.camera.left);
    }

    private applyUIScaling(): void {
        if (!this.camera) return;
        const maxWidth = this.getMaxUIWidth();

        
        const targetPlashkaWidth = Math.min(this.BASE_PLASHKA_WIDTH, maxWidth);
        this.currentUIScale = targetPlashkaWidth / this.BASE_PLASHKA_WIDTH;

        
        if (this.plashkaMesh) this.setSpriteSize(this.plashkaMesh, targetPlashkaWidth);
        if (this.shirtPlashkaMesh) this.setSpriteSize(this.shirtPlashkaMesh, targetPlashkaWidth);
        
        const popupWidth = Math.min(this.BASE_POPUP_WIDTH, maxWidth);
        if (this.popupMesh) this.setSpriteSize(this.popupMesh, popupWidth);

        
        if (this.handMesh) this.setSpriteSize(this.handMesh, this.BASE_HAND_WIDTH * this.currentUIScale);
        
        
        
        
        if (this.finalLogoMesh) {
            this.setSpriteSize(this.finalLogoMesh, this.BASE_FINAL_LOGO_WIDTH * this.currentUIScale);
            
            this.finalLogoBaseScaleX = this.finalLogoMesh.scale.x;
            this.finalLogoBaseScaleY = this.finalLogoMesh.scale.y;
        }
        
        if (this.finalHandMesh) this.setSpriteSize(this.finalHandMesh, this.BASE_HAND_WIDTH * this.currentUIScale);

        
        if (this.partyGroup) this.updatePartyLayout?.();

        
        if (this.selectionHighlight) {
            
            const highlightTargetWidth = this.BASE_ITEM_BUTTON_WIDTH * this.currentUIScale * 1.02; 
            const highlightScaleFactor = highlightTargetWidth / this.BASE_HIGHLIGHT_SIZE;
            this.selectionHighlight.scale.set(highlightScaleFactor, highlightScaleFactor, 1);
            this.baseHighlightScale = highlightScaleFactor;
        }
        
        if (this.prevHighlightMesh) {
            this.prevHighlightMesh.scale.set(this.baseHighlightScale, this.baseHighlightScale, 1);
        }

        
        if (this.sliderTrack) {
            this.sliderTrack.scale.set(this.currentUIScale, this.currentUIScale, 1);
            this.sliderTrack.position.y = -2 * this.currentUIScale;
        }
        if (this.sliderHandle) {
            this.setSpriteSize(this.sliderHandle, this.BASE_SLIDER_HANDLE_WIDTH * this.currentUIScale);
            this.sliderHandle.position.set(-(this.BASE_SLIDER_TRACK_WIDTH/2) * this.currentUIScale, -2 * this.currentUIScale, 0.1);
        }

        
        const baseSpacing = 144 / 1.6; 
        const spacing = baseSpacing * this.currentUIScale;
        const startX = -spacing;
        this.itemButtons.forEach((btn, idx) => {
            this.setSpriteSize(btn, this.BASE_ITEM_BUTTON_WIDTH * this.currentUIScale);
            btn.position.set(startX + idx * spacing, -22 * this.currentUIScale, 0.1);
        });
    }

    private setupEventListeners(): void {
        
        this._onPointerDown = (event: PointerEvent | TouchEvent) => {
            const now = Date.now();
            if (now - this.lastInteractionTime < 50) return; 
            this.lastInteractionTime = now;

            
            this.idleTimer = 0;

            event.preventDefault();
            
            let clientX: number, clientY: number;
            if ('touches' in event) {
                clientX = event.touches[0].clientX;
                clientY = event.touches[0].clientY;
            } else {
                clientX = event.clientX;
                clientY = event.clientY;
            }
            
            this.pointer.x = (clientX / this.width) * 2 - 1;
            this.pointer.y = -(clientY / this.height) * 2 + 1;
            
            this.raycaster.setFromCamera(this.pointer, this.camera);
            
            
            if (this.sliderHandle && this.colorSliderGroup.visible) {
                const sliderIntersects = this.raycaster.intersectObject(this.sliderHandle);
                if (sliderIntersects.length > 0) {
                    this.isDraggingSlider = true;
                    this.audio?.playIfStopped?.('click', 0.25);
                    this.resetHint();
                    return;
                }
                
                
                if (this.sliderTrack) {
                    const trackIntersects = this.raycaster.intersectObject(this.sliderTrack);
                    if (trackIntersects.length > 0) {
                        this.isDraggingSlider = true;
                        this.audio?.playIfStopped?.('click', 0.25);
                        this.onSliderMove(clientX);
                        this.resetHint();
                        return;
                    }
                }
            }
            
            
            const meshes = Array.from(this.uiElements.values()).map(e => e.mesh);
            const intersects = this.raycaster.intersectObjects(meshes);
            
            if (intersects.length > 0) {
                const mesh = intersects[0].object as THREE.Mesh;
                const entries = Array.from(this.uiElements.entries());
                for (let i = 0; i < entries.length; i++) {
                    const [key, element] = entries[i];
                    if (element.mesh === mesh && element.onClick) {
                        this.audio?.play('click', 0.25);
                        element.onClick();
                        this.resetHint();
                        break;
                    }
                }
            }
        };
        
        this._onPointerMove = (event: PointerEvent | TouchEvent) => {
            if (!this.isDraggingSlider) return;
            event.preventDefault();
            
            let clientX: number;
            if ('touches' in event) {
                clientX = event.touches[0].clientX;
            } else {
                clientX = event.clientX;
            }
            
            this.onSliderMove(clientX);
        };
        
        this._onPointerUp = () => {
            if (this.isDraggingSlider) {
                this.isDraggingSlider = false;

                
                try { (window as any).setNightMode?.(true); } catch(e) {  }

                
                try { this.setColorSliderVisible(false); } catch(e) {  }
                
                
                const id = window.setTimeout(() => {
                    let gameState: GameStateComponent | undefined;
                    for (const e of this.cachedEntities) {
                        if (e.hasComponent(GameStateComponent)) {
                            gameState = e.getComponent(GameStateComponent);
                        }
                    }
                    if (gameState && gameState.stage === GameStage.Shirt) {
                        gameState.levelCompleted = true;
                    }
                }, 2000);
                this.pendingTimeouts.push(id);
            }
        };
        
        window.addEventListener('pointerdown', this._onPointerDown);
        window.addEventListener('pointermove', this._onPointerMove);
        window.addEventListener('pointerup', this._onPointerUp);
    }
    
    private onSliderMove(clientX: number): void {
        if (!this.sliderTrack || !this.sliderHandle) return;
        
        
        const normalizedX = clientX / this.width;
        const uiX = this.camera.left + normalizedX * (this.camera.right - this.camera.left);
        
        
        const trackWidth = this.BASE_SLIDER_TRACK_WIDTH * this.currentUIScale;
        const trackLeft = this.colorSliderGroup.position.x - trackWidth / 2;
        const trackRight = this.colorSliderGroup.position.x + trackWidth / 2;
        
        const clampedX = Math.max(trackLeft, Math.min(trackRight, uiX));
        const t = (clampedX - trackLeft) / trackWidth;
        
        
        this.sliderHandle.position.x = clampedX - this.colorSliderGroup.position.x;
        
        
        (window as any).triggerFullBodyGlitter?.();
        
        
        this.updateShirtColor(t);
    }
    
    private updateShirtColor(t: number): void {
        
        if (this.sliderHandle) {
            const mat = this.sliderHandle.material as THREE.MeshBasicMaterial;
            mat.opacity = THREE.MathUtils.lerp(mat.opacity ?? 0, this.colorSliderOpacity, 0.15);
            mat.needsUpdate = true;
        }
        const segmentCount = this.shirtColors.length - 1;
        const index = Math.floor(t * segmentCount);
        const nextIndex = Math.min(index + 1, segmentCount);
        const segmentT = (t * segmentCount) - index;
        
        if (index >= this.shirtColors.length) return;
        
        const c1 = new THREE.Color(this.shirtColors[index]);
        const c2 = new THREE.Color(this.shirtColors[nextIndex]);
        c1.lerp(c2, segmentT);
        
        let mannComp: MannequinComponent | undefined;
        for (const e of this.cachedEntities) {
            if (e.hasComponent(MannequinComponent)) {
                mannComp = e.getComponent(MannequinComponent);
            }
        }
        
        if (mannComp) {
            const map = mannComp.parts.get('shirt');
            if (map) {
                map.forEach((obj) => {
                    obj.traverse((child) => {
                        if (child instanceof THREE.Mesh && child.material.color) {
                            child.material.color.copy(c1);
                        }
                    });
                });
            }
        }
        
        if (window.gameEnd) {
            window.gameEnd();
        }
    }
    
    private createSprite(textureName: string, desiredWidth: number): THREE.Mesh {
        const geometry = new THREE.PlaneGeometry(1, 1);
        const texture = this.textures.get(textureName) || null;
        const material = new THREE.MeshBasicMaterial({
            map: texture || null,
            transparent: true,
            depthTest: false
        });
        const mesh = new THREE.Mesh(geometry, material);
        
        if (texture && texture.image && texture.image.width && texture.image.height) {
            const aspect = texture.image.height / texture.image.width;
            mesh.scale.set(desiredWidth, desiredWidth * aspect, 1);
        } else {
            mesh.scale.set(desiredWidth, desiredWidth, 1);
        }
        return mesh;
    }
    
    private createUI(): void {
        if (this.uiInitialized) return;
        this.uiInitialized = true;

        
        try { this.createPartyText(); } catch(e) {  }


        
        
        this.popupMesh = this.createSprite('customize.webp', this.BASE_POPUP_WIDTH);
        (this.popupMesh.material as THREE.MeshBasicMaterial).opacity = 0;
        this.popupMesh.visible = true; 
        this.scene.add(this.popupMesh);
        
        
        this.handMesh = this.createSprite('Hand.webp', 60);
        (this.handMesh.material as THREE.MeshBasicMaterial).opacity = 0;
        this.handMesh.visible = true;
        this.scene.add(this.handMesh);

        
        if (!this.logoMesh) {
            this.logoMesh = this.createSprite('logo.webp', this.BASE_LOGO_WIDTH * 0.75);
            (this.logoMesh.material as THREE.MeshBasicMaterial).opacity = 1;
            this.logoMesh.visible = true;
            
            if (this.logoMesh) this.logoMesh.renderOrder = 1000;
            this.scene.add(this.logoMesh);
        } else {
            
            (this.logoMesh.material as THREE.MeshBasicMaterial).opacity = 1;
            this.logoMesh.visible = true;
            this.logoMesh.renderOrder = 1000;
        }
        
        if (!this.uiElements.has('logo') && this.logoMesh) {
            this.uiElements.set('logo', { mesh: this.logoMesh, onClick: () => { openStoreUrl(this.LOGO_URL); } });
        }

        
        this.finalLogoMesh = this.createSprite('logo_icon.webp', this.BASE_FINAL_LOGO_WIDTH);
        (this.finalLogoMesh.material as THREE.MeshBasicMaterial).opacity = 0;
        this.finalLogoMesh.visible = false;
        this.finalLogoMesh.renderOrder = 1001;
        this.scene.add(this.finalLogoMesh);
        
        this.uiElements.set('finalLogo', { mesh: this.finalLogoMesh, onClick: () => { installStore(); } });

        
        this.finalHandMesh = this.createSprite('Hand.webp', this.BASE_HAND_WIDTH);
        (this.finalHandMesh.material as THREE.MeshBasicMaterial).opacity = 0;
        this.finalHandMesh.visible = false;
        this.finalHandMesh.renderOrder = 1002;
        this.scene.add(this.finalHandMesh);
        
        
        const makeSelectionTexture = () => {
            const sizePx = 256;
            const canvas = document.createElement('canvas');
            canvas.width = sizePx;
            canvas.height = sizePx;
            const ctx = canvas.getContext('2d')!;

            const pad = 24;
            const w = sizePx - pad * 2;
            const h = sizePx - pad * 2;
            const radius = 70;

            
            const roundRect = (x: number, y: number, w: number, h: number, r: number) => {
                ctx.beginPath();
                ctx.moveTo(x + r, y);
                ctx.arcTo(x + w, y, x + w, y + h, r);
                ctx.arcTo(x + w, y + h, x, y + h, r);
                ctx.arcTo(x, y + h, x, y, r);
                ctx.arcTo(x, y, x + w, y, r);
                ctx.closePath();
            };

            
            ctx.fillStyle = '#21ed65';
            ctx.filter = 'blur(12px)';
            roundRect(pad, pad, w, h, radius);
            ctx.fill();

            
            ctx.filter = 'none';
            ctx.globalAlpha = 0.7;
            roundRect(pad + 6, pad + 6, w - 12, h - 12, Math.max(8, radius - 6));
            ctx.fill();

            const tex = new THREE.CanvasTexture(canvas);
            tex.minFilter = THREE.LinearFilter;
            tex.magFilter = THREE.LinearFilter;
            tex.needsUpdate = true;
            
            this.createdTextures.push(tex);
            return tex;
        };

        const selTex = makeSelectionTexture();
        const highlightGeo = new THREE.PlaneGeometry(this.BASE_HIGHLIGHT_SIZE, this.BASE_HIGHLIGHT_SIZE); 
        const highlightMat = new THREE.MeshBasicMaterial({
            map: selTex,
            transparent: true,
            opacity: 0.0,
            depthTest: false,
        });
        this.selectionHighlight = new THREE.Mesh(highlightGeo, highlightMat);
        this.selectionHighlight.visible = true;
        this.controlPanelGroup.add(this.selectionHighlight);
        
        
        this.plashkaMesh = this.createSprite('hair_plashka.webp', this.BASE_PLASHKA_WIDTH);
        (this.plashkaMesh.material as THREE.MeshBasicMaterial).opacity = 0;
        this.plashkaMesh.position.y = 0;
        this.controlPanelGroup.add(this.plashkaMesh);
        
        this.controlPanelOpacity = 0;
        this.controlPanelTargetOpacity = 0;        
        
        this.createColorSlider();
        
        
        if (this.allTexturesLoaded) this.onTexturesLoaded();
        
        this.updateUIPositions();
    }
    
    private createColorSlider(): void {
        
        this.shirtPlashkaMesh = this.createSprite('shirt_plashka.webp', this.BASE_PLASHKA_WIDTH);
        (this.shirtPlashkaMesh.material as THREE.MeshBasicMaterial).opacity = 0;
        this.shirtPlashkaMesh.position.y = 0;
        this.colorSliderGroup.add(this.shirtPlashkaMesh);
        this.colorSliderOpacity = 0;
        this.colorSliderTargetOpacity = 0;
        
        
        const trackGeo = new THREE.PlaneGeometry(this.BASE_SLIDER_TRACK_WIDTH, this.BASE_SLIDER_TRACK_HEIGHT);
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 32;
        const ctx = canvas.getContext('2d')!;
        const gradient = ctx.createLinearGradient(0, 0, 256, 0);
        this.shirtColors.forEach((color, i) => {
            gradient.addColorStop(i / (this.shirtColors.length - 1), color);
        });
        
        const radius = canvas.height / 2;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.beginPath();
        ctx.moveTo(radius, 0);
        ctx.lineTo(canvas.width - radius, 0);
        ctx.quadraticCurveTo(canvas.width, 0, canvas.width, radius);
        ctx.lineTo(canvas.width, canvas.height - radius);
        ctx.quadraticCurveTo(canvas.width, canvas.height, canvas.width - radius, canvas.height);
        ctx.lineTo(radius, canvas.height);
        ctx.quadraticCurveTo(0, canvas.height, 0, canvas.height - radius);
        ctx.lineTo(0, radius);
        ctx.quadraticCurveTo(0, 0, radius, 0);
        ctx.closePath();
        ctx.fillStyle = gradient;
        ctx.fill();

        const trackTexture = new THREE.CanvasTexture(canvas);
        const trackMat = new THREE.MeshBasicMaterial({
            map: trackTexture,
            transparent: true,
            depthTest: false,
            opacity: 0
        });
        this.sliderTrack = new THREE.Mesh(trackGeo, trackMat);
        this.sliderTrack.position.y = -2;
        this.colorSliderGroup.add(this.sliderTrack);
        
        
        this.sliderHandle = this.createSprite('slider.webp', this.BASE_SLIDER_HANDLE_WIDTH);
        (this.sliderHandle.material as THREE.MeshBasicMaterial).opacity = 0;
        
        this.sliderHandle.position.set(-(this.BASE_SLIDER_TRACK_WIDTH/2), -2, 0.1);
        this.colorSliderGroup.add(this.sliderHandle);
        
        this.colorSliderOpacity = 0;
        this.colorSliderTargetOpacity = 0;
    }
    
    private buildMenu(category: 'hair' | 'eyebrow' | 'glasses'): void {
        this.selectedIndex = -1;
        
        if (!this.uiInitialized) {
            this.createUI();
        }
        if (this.selectionHighlight) this.selectionHighlight.visible = false;
        
        
        this.itemButtons.forEach(btn => {
            this.controlPanelGroup.remove(btn);
            this.uiElements.delete(`btn_${btn.uuid}`);
        });
        this.itemButtons = [];
        
        const config = this.menus[category];
        
        
        const plashkaTexture = this.textures.get(config.plashka);
        if (this.plashkaMesh && plashkaTexture) {
            (this.plashkaMesh.material as THREE.MeshBasicMaterial).map = plashkaTexture;
            (this.plashkaMesh.material as THREE.MeshBasicMaterial).needsUpdate = true;
        } else if (!this.plashkaMesh) {
        }
        
        
        const baseSpacing = 144 / 1.6;
        const spacing = baseSpacing * this.currentUIScale;
        const startX = -spacing;
        
        config.items.forEach((item, index) => {
            const btn = this.createSprite(item, this.BASE_ITEM_BUTTON_WIDTH * this.currentUIScale);
            (btn.material as THREE.MeshBasicMaterial).opacity = 0;
            btn.position.set(startX + index * spacing, -22 * this.currentUIScale, 0.1);
            
            this.setSpriteSize(btn, this.BASE_ITEM_BUTTON_WIDTH * this.currentUIScale);
            this.controlPanelGroup.add(btn);
            this.itemButtons.push(btn);
            
            this.uiElements.set(`btn_${btn.uuid}`, {
                mesh: btn,
                onClick: () => this.onItemClick(category, index, config.prefix, btn),
                data: { category, index }
            });
        });
        
        this.applyUIScaling();
    }
    
    private onItemClick(category: string, index: number, prefix: string, btn: THREE.Mesh): void {
        let mannComp: MannequinComponent | undefined;
        let gameComp: GameStateComponent | undefined;
        
        for (const e of this.cachedEntities) {
            if (e.hasComponent(MannequinComponent)) mannComp = e.getComponent(MannequinComponent);
            if (e.hasComponent(GameStateComponent)) gameComp = e.getComponent(GameStateComponent);
        }
        
        if (!mannComp || !gameComp) return;
        
        if (this.selectedIndex === index) {
            
            
            try {
                const modelId = `${index + 1}_${prefix}`;
                const partsMap = mannComp.parts.get(category);
                if (partsMap) {
                    const obj = partsMap.get(modelId);
                    if (obj) {
                        const box = new THREE.Box3().setFromObject(obj);
                        const center = new THREE.Vector3();
                        const size = new THREE.Vector3();
                        box.getCenter(center);
                        box.getSize(size);
                        if (size.z < 0.02) size.z = 0.02;
                        (window as any).triggerGlitterEffect?.({ center: { x: center.x, y: center.y, z: center.z }, size: { x: size.x, y: size.y, z: size.z }, category, variant: index + 1 });
                    } else {
                        (window as any).triggerGlitterEffect?.({ center: { x: 0, y: 1.6, z: 0 }, size: { x: 0.15, y: 0.15, z: 0.06 }, category, variant: index + 1 });
                    }
                } else {
                    (window as any).triggerGlitterEffect?.({ x: 0, y: 1.6, z: 0, category, variant: index + 1 });
                }
            } catch (e) {
            }
            gameComp.levelCompleted = true;
        } else {
            const previousIndex = this.selectedIndex;
            this.selectedIndex = index;

            
            if (this.selectionHighlight && previousIndex >= 0 && this.selectionHighlight.visible) {
                if (this.prevHighlightMesh) {
                    
                    this.controlPanelGroup.remove(this.prevHighlightMesh);
                    this.prevHighlightMesh = null;
                    this.prevHighlightAnimating = false;
                }
                const prev = this.selectionHighlight.clone();
                
                prev.material = (this.selectionHighlight.material as THREE.MeshBasicMaterial).clone();
                prev.position.copy(this.selectionHighlight.position);
                prev.position.z = 0.05;
                this.controlPanelGroup.add(prev);
                this.prevHighlightMesh = prev;
                this.prevHighlightAnimProgress = 0;
                this.prevHighlightAnimating = true;
            }

            
            if (this.selectionHighlight) {
                this.selectionHighlight.position.copy(btn.position);
                this.selectionHighlight.position.z = 0.05;
                this.selectionHighlight.visible = true;
                
                this.highlightAnimProgress = 0;
                this.highlightAnimatingIn = true;
                
                (this.selectionHighlight.material as THREE.MeshBasicMaterial).opacity = 0;
                (this.selectionHighlight.material as THREE.MeshBasicMaterial).needsUpdate = true;
            }

            
            try {
                const baseX = btn.scale.x;
                const baseY = btn.scale.y;
                this.buttonAnimStates.set(btn.uuid, { progress: 0, duration: 0.35, baseScaleX: baseX, baseScaleY: baseY });
            } catch (e) {
                
            }

            
            const modelId = `${index + 1}_${prefix}`;
            mannComp.currentSelection.set(category, modelId);

            
            try {
                const partsMap = mannComp.parts.get(category);
                if (partsMap) {
                    const obj = partsMap.get(modelId);
                    if (obj) {
                        
                        const box = new THREE.Box3().setFromObject(obj);
                        const center = new THREE.Vector3();
                        const size = new THREE.Vector3();
                        box.getCenter(center);
                        box.getSize(size);
                        
                        if (size.z < 0.02) size.z = 0.02;
                        
                        (window as any).triggerEditEffect?.({ center: { x: center.x, y: center.y, z: center.z }, size: { x: size.x, y: size.y, z: size.z }, category, variant: index + 1 });
                    } else {
                        
                        (window as any).triggerEditEffect?.({ center: { x: 0, y: 1.6, z: 0 }, size: { x: 0.15, y: 0.15, z: 0.06 }, category });
                    }
                } else {
                    
                    (window as any).triggerEditEffect?.({ x: 0, y: 1.6, z: 0, category });
                }
            } catch (e) {
            }
        }
    }
    
    private hintSequenceTime: number = 0;

    private resetHint(): void {
        this.hintTimer = 0;
        this.hintSequenceTime = 0;
        this.hintState = 'waiting';
        if (this.handMesh) {
             (this.handMesh.material as THREE.MeshBasicMaterial).opacity = 0;
             this.handMesh.visible = false;
        }
    }
    
    
    private updateHandVisuals(opacity: number, scale: number, x: number, y: number) {
        if (!this.handMesh) return;
        const mat = this.handMesh.material as THREE.MeshBasicMaterial;
        mat.opacity = opacity;
        mat.needsUpdate = true;
        this.setSpriteSize(this.handMesh, this.BASE_HAND_WIDTH * this.currentUIScale * scale);
        
        this.handMesh.position.set(x, y, 2);
        this.handMesh.visible = opacity > 0.01;
    }

    
    private getFadeIn(t: number, start: number, duration: number): number {
        if (t < start) return 0;
        if (t >= start + duration) return 1;
        return (t - start) / duration;
    }
    
    
    private getFadeOut(t: number, start: number, duration: number): number {
        if (t < start) return 1;
        if (t >= start + duration) return 0;
        return 1 - (t - start) / duration;
    }

    
    private getTapScale(t: number, start: number, duration: number): number {
        if (t < start || t > start + duration) return 1;
        const localT = (t - start) / duration;
        
        if (localT < 0.5) return THREE.MathUtils.lerp(1, 0.8, localT * 2);
        else return THREE.MathUtils.lerp(0.8, 1, (localT - 0.5) * 2);
    }

    
    private getTapPressScale(t: number, start: number, duration: number): number {
        if (t < start) return 1;
        if (t > start + duration) return 0.8;
        const localT = (t - start) / duration;
        return THREE.MathUtils.lerp(1, 0.8, localT);
    }

    
    private easeOutCubic(t: number): number {
        const tt = Math.max(0, Math.min(1, t));
        return 1 - Math.pow(1 - tt, 3);
    }

    private easeInOutCubic(t: number): number {
        const tt = Math.max(0, Math.min(1, t));
        return tt < 0.5 ? 4 * tt * tt * tt : 1 - Math.pow(-2 * tt + 2, 3) / 2;
    }

    private animateButtonsSequence(t: number): boolean {
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        const END_TIME = 3.61;
        if (t >= END_TIME) return true;

        if (this.itemButtons.length === 0) return true;

        let opacity = 1;
        let scale = 1;
        let posTarget = 0; 

        
        if (t < 0.15) opacity = this.getFadeIn(t, 0, 0.15);
        else if (t >= 3.46) opacity = this.getFadeOut(t, 3.46, 0.15);
        
        
        if (t >= 0.65 && t < 0.88) scale = this.getTapScale(t, 0.65, 0.23);
        else if (t >= 1.74 && t < 1.97) scale = this.getTapScale(t, 1.74, 0.23);
        else if (t >= 2.93 && t < 3.16) scale = this.getTapScale(t, 2.93, 0.23);

        
        if (t < 1.28) posTarget = 0;
        else if (t < 1.54) posTarget = THREE.MathUtils.lerp(0, 1, (t - 1.28) / 0.26);
        else if (t < 2.27) posTarget = 1;
        else if (t < 2.53) posTarget = THREE.MathUtils.lerp(1, 2, (t - 2.27) / 0.26);
        else posTarget = 2; 

        
        const idx = Math.min(posTarget, this.itemButtons.length - 1); 
        
        const i1 = Math.floor(idx);
        const i2 = Math.min(i1 + 1, this.itemButtons.length - 1);
        const fr = idx - i1;
        
        const b1 = this.itemButtons[i1];
        const b2 = this.itemButtons[i2];
        const lx = THREE.MathUtils.lerp(b1.position.x, b2.position.x, fr);
        const ly = THREE.MathUtils.lerp(b1.position.y, b2.position.y, fr);
        const wx = this.controlPanelGroup.position.x + lx + 20 * this.currentUIScale;
        const wy = this.controlPanelGroup.position.y + ly - 20 * this.currentUIScale;

        this.updateHandVisuals(opacity, scale, wx, wy);
        return false;
    }

    private animateConfirmHint(t: number): boolean {
        
        
        
        
        
        
        
        const END_TIME = 1.43;
        if (t >= END_TIME) return true;

        if (this.selectedIndex < 0 || this.selectedIndex >= this.itemButtons.length) return true;

        let opacity = 1;
        let scale = 1;

        if (t < 0.15) opacity = this.getFadeIn(t, 0, 0.15);
        else if (t >= 1.28) opacity = this.getFadeOut(t, 1.28, 0.15);

        if (t >= 0.65 && t < 0.88) scale = this.getTapScale(t, 0.65, 0.23);

        const btn = this.itemButtons[this.selectedIndex];
        const wx = this.controlPanelGroup.position.x + btn.position.x + 20 * this.currentUIScale;
        const wy = this.controlPanelGroup.position.y + btn.position.y - 20 * this.currentUIScale;

        this.updateHandVisuals(opacity, scale, wx, wy);
        return false;
    }

    private animateSliderHint(t: number): boolean {
        
        
        
        
        
        
        
        const END_TIME = 1.58;
        if (t >= END_TIME) return true;
        if (!this.sliderHandle) return true;

        let opacity = 1;
        let scale = 1;
        let moveFactor = 0; 

        if (t < 0.15) opacity = this.getFadeIn(t, 0, 0.15);
        else if (t >= 1.18) opacity = this.getFadeOut(t, 1.18, 0.40);

        if (t >= 0.65) scale = this.getTapPressScale(t, 0.65, 0.13); 

        if (t >= 0.78) moveFactor = Math.min(1, (t - 0.78) / 0.80);

        
        
        
        
        const trackW = this.BASE_SLIDER_TRACK_WIDTH * this.currentUIScale;
        const startX = -trackW / 2;
        const endX = 0;
        const lx = THREE.MathUtils.lerp(startX, endX, moveFactor);
        
        
        
        
        let handW = this.handMesh?.scale.x ?? (this.BASE_HAND_WIDTH * this.currentUIScale);
        let handH = this.handMesh?.scale.y ?? (this.BASE_HAND_WIDTH * this.currentUIScale);
        
        if (!handW || !handH) {
            handW = this.BASE_HAND_WIDTH * this.currentUIScale;
            handH = this.BASE_HAND_WIDTH * this.currentUIScale;
        }
        const offsetX = 0.4 * handW;
        const offsetY = -0.5 * handH;

        const wx = this.colorSliderGroup.position.x + lx + offsetX;
        const wy = this.colorSliderGroup.position.y + 15 * this.currentUIScale + offsetY;

        this.updateHandVisuals(opacity, scale, wx, wy);
        return false;
    }

    
    private animateFinalHand(t: number): boolean {
        
        const END_TIME = 3.61;
        if (t >= END_TIME) return true;
        if (!this.finalHandMesh || !this.finalLogoMesh) return true;

        let opacity = 1;
        let scale = 1;

        
        if (t < 0.15) opacity = this.getFadeIn(t, 0, 0.15);
        else if (t >= 3.46) opacity = this.getFadeOut(t, 3.46, 0.15);

        
        if (t >= 0.65 && t < 0.88) scale = this.getTapScale(t, 0.65, 0.23);
        else if (t >= 1.74 && t < 1.97) scale = this.getTapScale(t, 1.74, 0.23);
        else if (t >= 2.93 && t < 3.16) scale = this.getTapScale(t, 2.93, 0.23);

        
        const logoX = this.finalLogoMesh.position.x;
        const logoY = this.finalLogoMesh.position.y;
        const handW = this.finalHandMesh.scale.x || (this.BASE_HAND_WIDTH * this.currentUIScale);
        const handH = this.finalHandMesh.scale.y || (this.BASE_HAND_WIDTH * this.currentUIScale);
        
        const offsetX = 0.3 * handW;
        const offsetY = -0.4 * handH;
        const wx = logoX + offsetX;
        const wy = logoY + offsetY;

        
        const mat = this.finalHandMesh.material as THREE.MeshBasicMaterial;
        mat.opacity = opacity;
        mat.needsUpdate = true;
        this.setSpriteSize(this.finalHandMesh, this.BASE_HAND_WIDTH * this.currentUIScale * scale);
        this.finalHandMesh.position.set(wx, wy, 2);
        this.finalHandMesh.visible = opacity > 0.01;

        
        const s1 = this.getTapScale(t, 0.65, 0.23);
        const s2 = this.getTapScale(t, 1.74, 0.23);
        const s3 = this.getTapScale(t, 2.93, 0.23);
        const sMin = Math.min(s1, s2, s3);
        
        const logoScaleFactor = 1 - (1 - sMin) * 0.25;
        if (this.finalLogoMesh) {
            this.finalLogoMesh.scale.set(this.finalLogoBaseScaleX * logoScaleFactor, this.finalLogoBaseScaleY * logoScaleFactor, 1);
        }

        
        if (this.partyVisible) {
            
            const bump = 1 - sMin; 
            for (const l of this.partyLetters) {
                
                l.mesh.position.x = l.baseX + Math.sign(Math.sin((this.partyTimer + l.phase) * l.freq)) * bump * 6 * this.currentUIScale;
                l.mesh.position.y = l.baseY + Math.sign(Math.cos((this.partyTimer + l.phase) * l.freq)) * bump * 4 * this.currentUIScale;
            }
        }

        return false;
    }

    private updateHint(dt: number, gameState: GameStateComponent): void {
        
        this.updateAnimations(dt);

        const isButtonStage = gameState.stage === GameStage.Hair || 
                            gameState.stage === GameStage.Eyebrow || 
                            gameState.stage === GameStage.Glasses;
        const isSliderStage = gameState.stage === GameStage.Shirt;
        
        if (!isButtonStage && !isSliderStage) {
            this.resetHint();
            return;
        }

        
        if (isSliderStage && this.isDraggingSlider) {
             this.resetHint();
             return;
        }
        
        if (this.hintState === 'waiting') {
            this.hintTimer += dt;
             
             
             
             if (this.handMesh) this.handMesh.visible = false;

            if (this.hintTimer >= 3.0) {
                this.hintState = 'animating';
                this.hintSequenceTime = 0;
                if (this.handMesh) {
                    this.handMesh.visible = true;
                    (this.handMesh.material as THREE.MeshBasicMaterial).opacity = 0;
                }
            }
        } else if (this.hintState === 'animating') {
            this.hintSequenceTime += dt;
            let finished = false;

            if (isButtonStage) {
                 if (this.selectedIndex !== -1) {
                     finished = this.animateConfirmHint(this.hintSequenceTime);
                 } else {
                     finished = this.animateButtonsSequence(this.hintSequenceTime);
                 }
            } else if (isSliderStage) {
                 finished = this.animateSliderHint(this.hintSequenceTime);
            }
            
            if (finished) {
                 this.hintState = 'waiting';
                 this.hintTimer = 0;
                 if (this.handMesh) this.handMesh.visible = false;
            }
        }
    }

    private updateAnimationPlaceholder(dt: number) {} 



    
    private setPopupVisible(visible: boolean, playSound: boolean = true): void {

        const wasVisible = this.popupTargetOpacity > 0;
        this.popupTargetOpacity = visible ? 1 : 0;
        
        if (!visible && this.popupMinVisibleTimer > 0) {
            return;
        }

        
        if (visible && !this.uiInitialized) {
            this.createUI();
        }

        
        if (wasVisible !== visible) {
            if (playSound) this.audio?.play(visible ? 'plaska_in' : 'plaska_out', 0.25);
            
            if (visible) this.popupMinVisibleTimer = 0.3;

            
            this.popupAnimFrom = this.popupOpacity;
            this.popupAnimTo = visible ? 1 : 0;
            this.popupAnimProgress = 0;
            this.popupAnimating = true;
            this.popupAnimDuration = visible ? 0.35 : 0.25;

            if (visible) {
                if (this.popupMesh) {
                    this.popupMesh.visible = true;
                    (this.popupMesh.material as THREE.MeshBasicMaterial).opacity = this.popupAnimFrom;
                    (this.popupMesh.material as THREE.MeshBasicMaterial).needsUpdate = true;
                }
            }
        }
    }

    private setControlPanelVisible(visible: boolean): void {
        const wasVisible = this.controlPanelTargetOpacity > 0;
        this.controlPanelTargetOpacity = visible ? 1 : 0;
        const halfHeight = (this.camera.top - this.camera.bottom) / 2;
        const onY = -halfHeight + 90;
        const offY = -halfHeight - 200; 
        this.controlPanelYTarget = visible ? onY : offY;
        if (visible && !wasVisible) {
            this.controlPanelGroup.visible = true;
            
            this.controlPanelY = offY;
        }
        if (visible !== wasVisible) {
            this.audio?.play(visible ? 'plaska_in' : 'plaska_out', 0.25);
        }
    }

    private setColorSliderVisible(visible: boolean): void {
        const wasVisible = this.colorSliderTargetOpacity > 0;
        this.colorSliderTargetOpacity = visible ? 1 : 0;
        const halfHeight = (this.camera.top - this.camera.bottom) / 2;
        const onY = -halfHeight + 90;
        const offY = -halfHeight - 200;
        this.colorSliderYTarget = visible ? onY : offY;
        if (visible && !wasVisible) {
            this.colorSliderGroup.visible = true;
            
            this.colorSliderY = offY;
        }
        if (visible !== wasVisible) {
            this.audio?.play(visible ? 'plaska_in' : 'plaska_out', 0.25);
        }
    }

    private setFinalLogoVisible(visible: boolean): void {
        const wasVisible = this.finalLogoTargetOpacity > 0;
        this.finalLogoTargetOpacity = visible ? 1 : 0;
        const halfHeight = (this.camera.top - this.camera.bottom) / 2;
        
        const onY = -halfHeight + 90; 
        const offY = -halfHeight - 200;
        this.finalLogoYTarget = visible ? onY : offY;
        if (visible && !wasVisible) {
            if (this.finalLogoMesh) this.finalLogoMesh.visible = true;
            
            this.finalLogoY = offY;
            
            this.finalHelperLoopTimer = 0;
            this.finalHintActive = true;
            this.finalHintTime = 0;
            if (this.finalHandMesh) {
                this.finalHandMesh.visible = true;
                (this.finalHandMesh.material as THREE.MeshBasicMaterial).opacity = 0;
            }
            
            try { if (!this.partyGroup) this.createPartyText(); } catch(e) {  }
            if (this.partyGroup) {
                this.partyGroup.visible = false;
                this.partyVisible = false;
                this.partyTimer = 0;
            }
        }
        if (visible !== wasVisible) {
            this.audio?.play(visible ? 'plaska_in' : 'plaska_out', 0.25);
        }
    }
    private updateAnimations(dt: number): void {
        
        if (this.popupAnimating) {
            this.popupAnimProgress += dt;
            const tNorm = Math.min(1, this.popupAnimProgress / Math.max(0.0001, this.popupAnimDuration));
            const eased = this.easeInOutCubic(tNorm);
            this.popupOpacity = THREE.MathUtils.lerp(this.popupAnimFrom, this.popupAnimTo, eased);
            if (tNorm >= 1) {
                this.popupAnimating = false;
                if (this.popupAnimTo <= 0 && this.popupMesh) {
                    this.popupMesh.visible = false;
                }
            }
        } else {
            
            this.popupOpacity = THREE.MathUtils.lerp(this.popupOpacity, this.popupTargetOpacity, Math.min(1, dt * 6));
        }

        
        if (this.partyGroup && !this.partyVisible) {
            this.partyLetters.forEach(l => {
                (l.mesh.material as THREE.MeshBasicMaterial).opacity = 0;
                l.mesh.visible = false;
            });
        }

        
        if (this.partyGroup && this.partyVisible) {
            this.partyGroup.visible = true;
            
        }
        if (this.popupMesh) {
            (this.popupMesh.material as THREE.MeshBasicMaterial).opacity = this.popupOpacity;
            (this.popupMesh.material as THREE.MeshBasicMaterial).needsUpdate = true;
            const shouldBeVisible = this.popupOpacity > 0.001 || (this.popupAnimating && this.popupAnimTo > 0);
            if (this.popupMesh.visible !== shouldBeVisible) {
            }
            this.popupMesh.visible = shouldBeVisible;
        }

        
        this.controlPanelOpacity = THREE.MathUtils.lerp(this.controlPanelOpacity, this.controlPanelTargetOpacity, Math.min(1, dt * 6));
        this.controlPanelY = THREE.MathUtils.lerp(this.controlPanelY, this.controlPanelYTarget, Math.min(1, dt * 8));
        this.controlPanelGroup.position.y = this.controlPanelY;
        if (this.plashkaMesh) {
            (this.plashkaMesh.material as THREE.MeshBasicMaterial).opacity = this.controlPanelOpacity;
            (this.plashkaMesh.material as THREE.MeshBasicMaterial).needsUpdate = true;
        }
        this.itemButtons.forEach(btn => {
            const mat = btn.material as THREE.MeshBasicMaterial;
            mat.opacity = this.controlPanelOpacity;
            mat.needsUpdate = true;
        });
        if (this.selectionHighlight) {
            
            const targetBase = 0.4 * this.controlPanelOpacity;
            if (this.highlightAnimatingIn) {
                this.highlightAnimProgress += dt;
                const tNorm = Math.min(1, this.highlightAnimProgress / Math.max(0.0001, this.highlightAnimDuration));
                const eased = this.easeInOutCubic(tNorm);
                (this.selectionHighlight.material as THREE.MeshBasicMaterial).opacity = THREE.MathUtils.lerp(0, targetBase, eased);
                (this.selectionHighlight.material as THREE.MeshBasicMaterial).needsUpdate = true;
                if (tNorm >= 1) {
                    this.highlightAnimatingIn = false;
                }
            } else {
                (this.selectionHighlight.material as THREE.MeshBasicMaterial).opacity = targetBase;
                (this.selectionHighlight.material as THREE.MeshBasicMaterial).needsUpdate = true;
            }
            
            const pulse = 1.0 + 0.02 * Math.sin(this.uiPulse * 2);
            const bs = this.baseHighlightScale || 1;
            this.selectionHighlight.scale.set(bs * pulse, bs * pulse, 1);
        }

        
        if (this.prevHighlightMesh && this.prevHighlightAnimating) {
            this.prevHighlightAnimProgress += dt;
            const tNorm = Math.min(1, this.prevHighlightAnimProgress / Math.max(0.0001, this.prevHighlightAnimDuration));
            const eased = this.easeOutCubic(tNorm);
            const mat = this.prevHighlightMesh.material as THREE.MeshBasicMaterial;
            mat.opacity = THREE.MathUtils.lerp(mat.opacity ?? 1, 0, eased);
            mat.needsUpdate = true;
            
            const s = 1 - 0.08 * eased;
            if (this.prevHighlightMesh) this.prevHighlightMesh.scale.setScalar(s * (this.baseHighlightScale || 1));
            if (tNorm >= 1) {
                this.controlPanelGroup.remove(this.prevHighlightMesh);
                this.prevHighlightMesh = null;
                this.prevHighlightAnimating = false;
            }
        }

        
        const finished: string[] = [];
        this.buttonAnimStates.forEach((state, id) => {
            state.progress += dt;
            const tNorm = Math.min(1, state.progress / Math.max(0.0001, state.duration));
            
            const shrinkAmount = 0.08; 
            const anim = Math.sin(tNorm * Math.PI);
            const scaleFactor = 1 - shrinkAmount * anim;
            const btn = this.itemButtons.find(b => b.uuid === id);
            if (btn) {
                btn.scale.set(state.baseScaleX * scaleFactor, state.baseScaleY * scaleFactor, 1);
            }
            if (tNorm >= 1) {
                
                if (btn) btn.scale.set(state.baseScaleX, state.baseScaleY, 1);
                finished.push(id);
            }
        });
        finished.forEach(id => this.buttonAnimStates.delete(id));

        this.controlPanelGroup.visible = this.controlPanelOpacity > 0.001;

        
        this.colorSliderOpacity = THREE.MathUtils.lerp(this.colorSliderOpacity, this.colorSliderTargetOpacity, Math.min(1, dt * 6));
        this.colorSliderY = THREE.MathUtils.lerp(this.colorSliderY, this.colorSliderYTarget, Math.min(1, dt * 8));
        this.colorSliderGroup.position.y = this.colorSliderY;
        if (this.shirtPlashkaMesh) {
            (this.shirtPlashkaMesh.material as THREE.MeshBasicMaterial).opacity = this.colorSliderOpacity;
            (this.shirtPlashkaMesh.material as THREE.MeshBasicMaterial).needsUpdate = true;
        }
        if (this.sliderTrack) {
            (this.sliderTrack.material as THREE.MeshBasicMaterial).opacity = this.colorSliderOpacity;
            (this.sliderTrack.material as THREE.MeshBasicMaterial).needsUpdate = true;
        }
        if (this.sliderHandle) {
            (this.sliderHandle.material as THREE.MeshBasicMaterial).opacity = this.colorSliderOpacity;
            (this.sliderHandle.material as THREE.MeshBasicMaterial).needsUpdate = true;
        }
        this.colorSliderGroup.visible = this.colorSliderOpacity > 0.001;

        
        this.finalLogoOpacity = THREE.MathUtils.lerp(this.finalLogoOpacity, this.finalLogoTargetOpacity, Math.min(1, dt * 6));
        this.finalLogoY = THREE.MathUtils.lerp(this.finalLogoY, this.finalLogoYTarget, Math.min(1, dt * 8));
        if (this.finalLogoMesh) {
            this.finalLogoMesh.position.y = this.finalLogoY;
            (this.finalLogoMesh.material as THREE.MeshBasicMaterial).opacity = this.finalLogoOpacity;
            (this.finalLogoMesh.material as THREE.MeshBasicMaterial).needsUpdate = true;
            this.finalLogoMesh.visible = this.finalLogoOpacity > 0.001;
        }

        
        if (this.finalLogoMesh && this.finalLogoMesh.visible) {
            if (!this.finalHintActive) {
                this.finalHelperLoopTimer += dt;
                if (this.finalHelperLoopTimer >= this.FINAL_HELPER_INTERVAL) {
                    this.finalHelperLoopTimer = 0;
                    this.finalHintActive = true;
                    this.finalHintTime = 0;
                    if (this.finalHandMesh) {
                        this.finalHandMesh.visible = true;
                        (this.finalHandMesh.material as THREE.MeshBasicMaterial).opacity = 0;
                    }
                }
            } else if (this.finalHandMesh) {
                this.finalHintTime += dt;
                const handAnimResult = this.animateFinalHand(this.finalHintTime);
                if (handAnimResult) {
                    
                    this.finalHintActive = false;
                    this.finalHintTime = 0;
                    this.finalHandMesh.visible = false;
                    (this.finalHandMesh.material as THREE.MeshBasicMaterial).opacity = 0;
                    
                    if (this.finalLogoMesh) this.finalLogoMesh.scale.set(this.finalLogoBaseScaleX, this.finalLogoBaseScaleY, 1);
                    
                    this.finalHelperLoopTimer = 0;
                }
            }
        } else {
            
            this.finalHelperLoopTimer = 0;
        }

        
        if (this.partyGroup && this.partyVisible && this.partyLetters.length > 0) {
            this.partyTimer += dt;
            
            for (let i = 0; i < this.partyLetters.length; i++) {
                const letter = this.partyLetters[i];
                const appearT = Math.max(0, this.partyTimer - letter.appearDelay);
                const mesh = letter.mesh;
                
                const fadeIn = Math.min(1, appearT / 0.25);
                (mesh.material as THREE.MeshBasicMaterial).opacity = fadeIn;
                (mesh.material as THREE.MeshBasicMaterial).needsUpdate = true;
                
                const time = this.partyTimer + letter.phase;
                const yOffset = Math.sin(time * letter.freq * 2 * Math.PI) * letter.bobAmp * 0.5;
                const xOffset = Math.sin(time * letter.freq * 2 * Math.PI * 0.6) * letter.swayAmp * 0.5;
                mesh.position.set(letter.baseX + xOffset, letter.baseY + yOffset, mesh.position.z);
                mesh.rotation.z = Math.sin(time * letter.freq * 2 * Math.PI * 0.8) * 0.12 * (letter.swayAmp / 6);
            }
        } else {
            this.partyTimer = 0; 
        }
    }
    
    public render(): void {
        if (!this.renderer) return;
                
        this.updateAnimations(1/60);
        
        this.renderer.autoClear = false;
        this.renderer.clearDepth();
        this.renderer.render(this.scene, this.camera);
        this.renderer.autoClear = true;
    }

    
    private createPartyText(): void {
        if (this.partyGroup) return;
        this.partyGroup = new THREE.Group();
        this.scene.add(this.partyGroup);

        const words = ["LET'S", 'PARTY'];
        const letters: Array<{ char: string; mesh: THREE.Mesh; line: number; }> = [];

        
        let colorIndex = 0;
        for (let lineIdx = 0; lineIdx < words.length; lineIdx++) {
            const word = words[lineIdx];
            for (let i = 0; i < word.length; i++) {
                const ch = word[i];
                const sizePx = 256;
                const canvas = document.createElement('canvas');
                canvas.width = sizePx;
                canvas.height = sizePx;
                const ctx = canvas.getContext('2d')!;
                
                ctx.clearRect(0, 0, sizePx, sizePx);
                ctx.fillStyle = this.PARTY_COLORS[colorIndex % this.PARTY_COLORS.length];
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                
                ctx.font = 'bold 180px sans-serif';
                
                ctx.shadowColor = 'rgba(0,0,0,0.25)';
                ctx.shadowBlur = 8;
                ctx.fillText(ch, sizePx / 2, sizePx / 2 + 8);

                const tex = new THREE.CanvasTexture(canvas);
                tex.minFilter = THREE.LinearFilter;
                tex.magFilter = THREE.LinearFilter;
                
                this.createdTextures.push(tex);
                const geo = new THREE.PlaneGeometry(1, 1);
                const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthTest: false });
                const mesh = new THREE.Mesh(geo, mat);
                mesh.renderOrder = 2000;
                mesh.visible = false;
                this.partyGroup.add(mesh);
                letters.push({ char: ch, mesh, line: lineIdx });
                colorIndex++;
            }
        }

        
        const halfWidth = (this.camera.right - this.camera.left) / 2;
        const maxLineWidth = (this.camera.right - this.camera.left) * 0.9;

        
        const lines: Array<{ meshes: THREE.Mesh[]; totalWidth: number; }> = [];
        for (let ln = 0; ln < words.length; ln++) {
            const meshes = letters.filter(l => l.line === ln).map(l => l.mesh);
            
            const baseWidth = 48 * this.currentUIScale; 
            let total = meshes.length * baseWidth;
            let s = 1;
            if (total > maxLineWidth) {
                s = maxLineWidth / total;
                total = maxLineWidth;
            }
            lines.push({ meshes, totalWidth: total });
            
            const spacing = (total / meshes.length) * 1.02;
            const start = -total / 2 + spacing / 2;
            for (let i = 0; i < meshes.length; i++) {
                const m = meshes[i];
                const desiredW = spacing * s;
                
                m.scale.set(desiredW, desiredW, 1);
                const x = start + i * spacing;
                const yTop = (this.camera.top - this.camera.bottom) / 2;
                const margin = 24 * this.currentUIScale;
                const lineY = yTop - margin - ln * (desiredW + 8 * this.currentUIScale) - this.PARTY_VERTICAL_OFFSET * this.currentUIScale;
                m.position.set(x, lineY, 1);
            }
        }

        
        this.partyLetters = [];
        let idx = 0;
        for (const ln of lines) {
            for (const m of ln.meshes) {
                const phase = Math.random() * Math.PI * 2;
                const freq = 0.9 + Math.random() * 0.6; 
                const bobAmp = 6 * this.currentUIScale * (0.8 + Math.random() * 0.5);
                const swayAmp = 5 * this.currentUIScale * (0.6 + Math.random() * 0.8);
                const appearDelay = idx * this.PARTY_LETTER_STAGGER;
                this.partyLetters.push({ mesh: m, baseX: m.position.x, baseY: m.position.y, phase, freq, bobAmp, swayAmp, appearDelay });
                idx++;
            }
        }

        
        this.partyGroup.visible = false;

        
        this.updatePartyLayout = () => {
            if (!this.partyGroup) return;
            const halfWidth = (this.camera.right - this.camera.left) / 2;
            const maxLineWidth = (this.camera.right - this.camera.left) * 0.9;
            const words = [["L","E","T","'","S"], ["P","A","R","T","Y"]];
            
            let letterIdx = 0;
            for (let lineIdx = 0; lineIdx < words.length; lineIdx++) {
                const meshes = this.partyLetters.filter(l => l.mesh && l.mesh.position && Math.abs(l.mesh.position.y - 0) >= -999).slice(0,0); 
                
                const lineMeshes: THREE.Mesh[] = [];
                for (let i = 0; i < words[lineIdx].length; i++) {
                    const l = this.partyLetters[letterIdx];
                    if (l) lineMeshes.push(l.mesh);
                    letterIdx++;
                }
                const baseWidth = 48 * this.currentUIScale;
                let total = lineMeshes.length * baseWidth;
                let s = 1;
                if (total > maxLineWidth) {
                    s = maxLineWidth / total;
                    total = maxLineWidth;
                }
                const spacing = (total / lineMeshes.length) * 1.02;
                const start = -total / 2 + spacing / 2;
                for (let i = 0; i < lineMeshes.length; i++) {
                    const m = lineMeshes[i];
                    const desiredW = spacing * s;
                    m.scale.set(desiredW, desiredW, 1);
                    const x = start + i * spacing;
                    const yTop = (this.camera.top - this.camera.bottom) / 2;
                    const margin = 24 * this.currentUIScale;
                    const lineY = yTop - margin - lineIdx * (desiredW + 8 * this.currentUIScale) - this.PARTY_VERTICAL_OFFSET * this.currentUIScale;
                    m.position.set(x, lineY, 1);
                }
            }
            
            this.partyLetters.forEach(l => { l.baseX = l.mesh.position.x; l.baseY = l.mesh.position.y; });
        };
    }

    update(dt: number, entities: Entity[]): void {
        this.cachedEntities = entities;
        
        
        if (!this.renderer) {
            for (const e of entities) {
                if (e.hasComponent(SceneComponent)) {
                    const sc = e.getComponent(SceneComponent);
                    if (sc && sc.renderer) {
                        this.renderer = sc.renderer;
                        this.createUI();
                    }
                    break;
                }
            }
        }
        
        let gameState: GameStateComponent | undefined;
        for (const e of entities) {
            if (e.hasComponent(GameStateComponent)) {
                gameState = e.getComponent(GameStateComponent);
            }
        }
        
        if (!gameState) return;

        
        if (Date.now() - this.lastInteractionTime < 1000) {
            this.idleTimer = 0;
        }
        
        
        if (this.popupMinVisibleTimer > 0) this.popupMinVisibleTimer = Math.max(0, this.popupMinVisibleTimer - dt);
        
        this.updateHint(dt, gameState);
        
        
        const stage = gameState.stage;
        if (this.lastGameStage !== stage) {
            switch (stage) {
                case GameStage.CustomizePopup:
                    
                    this.setPopupVisible(true, false);
                    this.setControlPanelVisible(false);
                    this.setColorSliderVisible(false);
                    break;
                case GameStage.Start:
                    this.setPopupVisible(false, this.lastGameStage !== GameStage.CustomizePopup);
                    this.setControlPanelVisible(false);
                    this.setColorSliderVisible(false);
                    break;
                case GameStage.Hair:
                    this.setPopupVisible(false, this.lastGameStage !== GameStage.CustomizePopup);
                    this.setColorSliderVisible(false);
                    if (this.currentCategory !== 'hair') {
                        this.currentCategory = 'hair';
                        this.buildMenu('hair');

                        
                        
                        let camControl: CameraControllerComponent | undefined;
                        for (const e of this.cachedEntities) {
                            if (e.hasComponent(CameraControllerComponent)) camControl = e.getComponent(CameraControllerComponent);
                        }
                        if (camControl && camControl.mode === 'zoom' && camControl.progress < 1) {
                            this.hairShowPending = true;
                            this.hairPendingTimer = 0;
                            this.hairWaitForCameraDone = true;
                        } else {
                            this.setControlPanelVisible(true);
                        }
                    }
                    break;
                case GameStage.Eyebrow:
                    if (this.currentCategory !== 'eyebrow') {
                        this.currentCategory = 'eyebrow';
                        this.buildMenu('eyebrow');
                        this.setControlPanelVisible(true);
                    }
                    break;
                case GameStage.Glasses:
                    if (this.currentCategory !== 'glasses') {
                        this.currentCategory = 'glasses';
                        this.buildMenu('glasses');
                        this.setControlPanelVisible(true);
                    }
                    break;
                case GameStage.Shirt:
                    this.setControlPanelVisible(false);
                    this.setColorSliderVisible(true);
                    if (this.currentCategory !== 'shirt') {
                        this.currentCategory = 'shirt';
                    }
                    break;
                case GameStage.End:
                case GameStage.Interval:
                case GameStage.FinalReveal:
                    this.setPopupVisible(false, this.lastGameStage !== GameStage.CustomizePopup);
                    this.setControlPanelVisible(false);
                    this.setColorSliderVisible(false);
                    break;
                default:
                    break;
            }
            this.lastGameStage = stage;
        }

        
        if (stage === GameStage.Glasses && gameState.glassesPausePending) {
            this.setControlPanelVisible(false);
        }

        
        if (this.popupTargetOpacity !== this.prevPopupTargetOpacity) {
            this.prevPopupTargetOpacity = this.popupTargetOpacity;
        }

        
        this.uiPulse += dt * 2.0;

        
        if (this.hairShowPending) {
            
            if (this.hairWaitForCameraDone) {
                let camControl: CameraControllerComponent | undefined;
                for (const e of this.cachedEntities) {
                    if (e.hasComponent(CameraControllerComponent)) camControl = e.getComponent(CameraControllerComponent);
                }
                if (camControl) {
                    if (camControl.mode !== 'zoom' || camControl.progress >= 1) {
                        this.hairWaitForCameraDone = false;
                        this.hairPendingTimer = 0;
                    }
                } else {
                    
                    this.hairWaitForCameraDone = false;
                    this.hairPendingTimer = 0;
                }
            } else {
                this.hairPendingTimer += dt;
                if (this.hairPendingTimer >= 1.0) {
                    this.setControlPanelVisible(true);
                    this.hairShowPending = false;
                    this.hairPendingTimer = 0;
                }
            }
        }

        
        if (stage === GameStage.FinalReveal || stage === GameStage.End) {
            let camControl: CameraControllerComponent | undefined;
            for (const e of this.cachedEntities) {
                if (e.hasComponent(CameraControllerComponent)) camControl = e.getComponent(CameraControllerComponent);
            }

            
            if (camControl && camControl.mode === 'finalReveal' && camControl.progress >= 1 && !this.finalCameraComplete) {
                this.finalCameraComplete = true;
                this.finalSceneTimer = 0;
            }

            
            if (this.finalCameraComplete && !this.finalLogoShown) {
                this.finalSceneTimer += dt;
                if (this.finalSceneTimer >= this.FINAL_LOGO_DELAY) {
                    this.finalLogoShown = true;
                    this.setFinalLogoVisible(true);
                }
                
                if (!this.partyVisible && this.finalSceneTimer >= this.PARTY_START_DELAY) {
                    this.showPartyText(true);
                }
            }
        }

        
        
        if (!this.idleLogoTriggered && !this.finalLogoShown && 
            stage !== GameStage.Start && stage !== GameStage.CustomizePopup) {
            this.idleTimer += dt;
            if (this.idleTimer >= this.IDLE_TIMEOUT) {
                this.idleLogoTriggered = true;
                this.finalLogoShown = true;
                this.setFinalLogoVisible(true);
                
                if (!this.partyVisible) this.showPartyText(true);
            }
        }

    }

    private showPartyText(visible: boolean) {
        if (!this.partyGroup) this.createPartyText();
        if (!this.partyGroup) return;
        this.partyVisible = visible;
        this.partyGroup.visible = visible;
        this.partyTimer = 0;
        
        this.partyLetters.forEach((l) => {
            (l.mesh.material as THREE.MeshBasicMaterial).opacity = 0;
            l.mesh.visible = visible;
            
            l.baseX = l.mesh.position.x;
            l.baseY = l.mesh.position.y;
        });
    }

    
    private disposeMesh(mesh?: THREE.Mesh | null) {
        if (!mesh) return;
        try {
            
            const mat = mesh.material as any;
            if (Array.isArray(mat)) {
                mat.forEach((m: any) => {
                    if (m.map) try { (m.map as THREE.Texture).dispose(); } catch(e) {}
                    if (m.dispose) try { m.dispose(); } catch(e) {}
                });
            } else if (mat) {
                if (mat.map) try { (mat.map as THREE.Texture).dispose(); } catch(e) {}
                if (mat.dispose) try { mat.dispose(); } catch(e) {}
            }
            
            if (mesh.geometry && (mesh.geometry as any).dispose) try { (mesh.geometry as any).dispose(); } catch(e) {}
        } catch (e) {
            
        }
        
        if (mesh.parent) mesh.parent.remove(mesh);
    }

    
    public dispose(): void {
        
        try {
            window.removeEventListener('pointerdown', this._onPointerDown);
            window.removeEventListener('pointermove', this._onPointerMove);
            window.removeEventListener('pointerup', this._onPointerUp);
        } catch (e) {}

        
        for (const id of this.pendingTimeouts) {
            try { clearTimeout(id); } catch (e) {}
        }
        this.pendingTimeouts = [];

        
        for (const t of this.createdTextures) {
            try { t.dispose(); } catch (e) {}
        }
        this.createdTextures = [];

        
        try {
            this.textures.forEach((t) => { try { t.dispose(); } catch (e) {} });
            this.textures.clear();
        } catch (e) {}

        
        this.disposeMesh(this.popupMesh);
        this.disposeMesh(this.handMesh);
        this.disposeMesh(this.logoMesh);
        this.disposeMesh(this.finalLogoMesh);
        this.disposeMesh(this.finalHandMesh);
        this.disposeMesh(this.plashkaMesh);
        this.disposeMesh(this.shirtPlashkaMesh);
        this.disposeMesh(this.sliderHandle);
        this.disposeMesh(this.sliderTrack);
        this.disposeMesh(this.selectionHighlight);
        this.disposeMesh(this.prevHighlightMesh);

        
        for (const btn of this.itemButtons) {
            this.disposeMesh(btn);
        }
        this.itemButtons = [];

        
        if (this.partyLetters) {
            for (const l of this.partyLetters) {
                try {
                    const mat = l.mesh.material as any;
                    if (mat.map) try { (mat.map as THREE.Texture).dispose(); } catch (e) {}
                    if (mat.dispose) try { mat.dispose(); } catch (e) {}
                    if (l.mesh.geometry && (l.mesh.geometry as any).dispose) try { (l.mesh.geometry as any).dispose(); } catch (e) {}
                } catch (e) {}
                if (l.mesh.parent) l.mesh.parent.remove(l.mesh);
            }
        }
        this.partyLetters = [];

        
        if (this.partyGroup && this.partyGroup.parent) this.partyGroup.parent.remove(this.partyGroup);
        this.partyGroup = null;

        
        this.uiElements.clear();

        
        this.popupMesh = null;
        this.handMesh = null;
        this.logoMesh = null;
        this.finalLogoMesh = null;
        this.finalHandMesh = null;
        this.plashkaMesh = null;
        this.shirtPlashkaMesh = null;

        
        this.finalHintActive = false;
        this.finalHelperLoopTimer = 0;
    }
}
