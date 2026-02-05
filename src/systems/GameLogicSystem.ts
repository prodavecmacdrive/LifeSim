import { System, Entity } from '../engine/ECS';
import { GameStateComponent, GameStage, CameraControllerComponent, SceneComponent } from '../components/Components';
import * as THREE from 'three';
import { Mirror } from '../scene/Mirror';

export class GameLogicSystem extends System {
    
    private animatedMirrors: Array<{ mesh: THREE.Object3D; frame?: THREE.Object3D; overlay?: THREE.Object3D; light?: THREE.Light; targetIntensity?: number; progress: number; duration: number }> = [];

    private customizeTimer: number = 0;

    update(dt: number, entities: Entity[]): void {
        let gameState: GameStateComponent | undefined;
        let camControl: CameraControllerComponent | undefined;
        let sceneComp: SceneComponent | undefined;

        for (const e of entities) {
            if (e.hasComponent(GameStateComponent)) gameState = e.getComponent(GameStateComponent);
            if (e.hasComponent(CameraControllerComponent)) camControl = e.getComponent(CameraControllerComponent);
            if (e.hasComponent(SceneComponent)) sceneComp = e.getComponent(SceneComponent);
        }

        if (!gameState || !camControl) return;

        // If we're on the Customize popup stage, wait for full-body view then hold for 2s, then proceed
        if (gameState.stage === GameStage.CustomizePopup) {
            if (camControl.mode === 'fullBody' && camControl.progress >= 1) {
                this.customizeTimer += dt;
                if (this.customizeTimer >= 2.0) {
                    this.customizeTimer = 0;
                    gameState.stage = GameStage.Start;
                    gameState.stageTimer = 0;
                }
            } else {
                this.customizeTimer = 0;
            }
        }

        if (this.animatedMirrors.length > 0) {
            for (let i = this.animatedMirrors.length - 1; i >= 0; i--) {
                const entry = this.animatedMirrors[i];
                entry.progress += dt;
                const t = Math.min(entry.progress / entry.duration, 1);

                
                const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

                
                const mirrorMat: any = (entry.mesh as any).material;
                if (mirrorMat) {
                    mirrorMat.transparent = true;
                    mirrorMat.opacity = eased;
                    mirrorMat.needsUpdate = true;
                }

                
                if (entry.frame) {
                    (entry.frame as any).traverse((child: any) => {
                        if (child.material) {
                            child.material.transparent = true;
                            child.material.opacity = eased;
                            
                            if (child.material.emissive) {
                                const baseEm = new THREE.Color(0xc9a86c); 
                                const em = baseEm.clone().multiplyScalar(eased * 0.6); 
                                child.material.emissive = em;
                            }
                            child.material.needsUpdate = true;
                        }
                    });
                }

                
                if (entry.overlay) {
                    const overlayMat: any = (entry.overlay as any).material;
                    if (overlayMat) {
                        overlayMat.transparent = true;
                        overlayMat.opacity = 1 - eased;
                        overlayMat.needsUpdate = true;
                    }
                }

                
                if (entry.light) {
                    const target = entry.targetIntensity ?? 1.0;
                    (entry.light as any).intensity = eased * target;
                }

                if (t >= 1) {
                    if (mirrorMat) mirrorMat.opacity = 1;
                    if (entry.frame) (entry.frame as any).traverse((child: any) => { if (child.material) child.material.opacity = 1; });
                    if (entry.overlay) {
                        
                        try { entry.overlay.parent?.remove(entry.overlay); } catch (e) {  }
                    }
                    this.animatedMirrors.splice(i, 1);
                }
            }
        }

        if (gameState.stage !== GameStage.End && gameState.stage !== GameStage.Start) {
            gameState.totalTime += dt;
            if (gameState.totalTime >= gameState.timeLimit) {
                this.endGame(gameState, false);
            } else if (Math.floor(gameState.totalTime) % 5 === 0 && gameState.totalTime - Math.floor(gameState.totalTime) < dt) {
            }
        }

        gameState.stageTimer += dt;

        switch (gameState.stage) {
            case GameStage.Start:
                
                
                
                
                if (camControl.mode === 'fullBody' || camControl.progress >= 1) {
                    
                    const DEV_SHOW_FINAL = false; 
                    if (DEV_SHOW_FINAL) {
                        gameState.stage = GameStage.FinalReveal;
                        gameState.stageTimer = 0;
                        
                        
                        camControl.progress = 0; 
                        
                        gameState.finalSpawnScheduled = false;
                        gameState.finalCamDoneTimer = 0;
                        gameState.mirrorSpawned = false;
                    } else {
                        gameState.stage = GameStage.Hair;
                        gameState.stageTimer = 0;
                        camControl.mode = 'zoom';
                        camControl.progress = 0; 
                    }
                }
                break;

            case GameStage.Hair:
                if (gameState.levelCompleted) {
                    gameState.levelCompleted = false;
                    this.startInterval(gameState, GameStage.Eyebrow);
                }
                break;

            case GameStage.Eyebrow:
                if (gameState.levelCompleted) {
                    gameState.levelCompleted = false;
                    this.startInterval(gameState, GameStage.Glasses);
                }
                break;

            case GameStage.Glasses:
                if (gameState.levelCompleted) {
                    
                    gameState.levelCompleted = false;
                    gameState.glassesPausePending = true;
                    gameState.glassesPauseTimer = 0;
                }

                
                if (gameState.glassesPausePending) {
                    gameState.glassesPauseTimer += dt;
                    if (gameState.glassesPauseTimer >= gameState.glassesPauseDuration) {
                        gameState.glassesPausePending = false;
                        gameState.glassesPauseTimer = 0;
                        
                        this.startInterval(gameState, GameStage.Shirt);
                        camControl.mode = 'fullBody';
                        camControl.progress = 0;
                    }
                }
                break;

            case GameStage.Shirt:
                 if (gameState.levelCompleted) {
                    gameState.levelCompleted = false;
                    
                    
                    gameState.stage = GameStage.FinalReveal;
                    gameState.stageTimer = 0;
                    
                    camControl.mode = 'finalReveal';
                    camControl.progress = 0;

                    
                    
                    if (sceneComp) {
                        camControl.finalStartPos = sceneComp.camera.position.clone();
                        const forward = new THREE.Vector3();
                        sceneComp.camera.getWorldDirection(forward);
                        camControl.finalStartLook = camControl.finalStartPos.clone().add(forward.multiplyScalar(10));
                        camControl.finalStartCaptured = true;
                    }

                    
                    gameState.finalFireworksStarted = true;
                    const win: any = window as any;
                    win.finalCameraReady = true;
                    setTimeout(() => {
                        if (win.startFinalFireworks) win.startFinalFireworks();
                        if (win.triggerFireworks) {
                            win.triggerFireworks(1);
                            setTimeout(() => win.triggerFireworks(1), 400);
                            setTimeout(() => win.triggerFireworks(2), 1100);
                            setTimeout(() => win.triggerFireworks(1), 1900);
                            setTimeout(() => win.triggerFireworks(2), 2800);
                        }
                    }, 3000);
                 }
                 break;

            case GameStage.FinalReveal:
                 if (!gameState.finalSceneInitialized && sceneComp) {
                     gameState.finalSceneInitialized = true;
                     this.startFinalSequence(sceneComp);
                 }
                 
                 
                 
                 
                 
                 const MIRROR_DELAY = 1.6; 
                 if (gameState.stageTimer >= MIRROR_DELAY && !gameState.mirrorSpawned && sceneComp) {
                     this.spawnMirror(sceneComp);
                     gameState.mirrorSpawned = true;
                 }

                 
                 const CAM_START = MIRROR_DELAY + 0.2; 
                 if (gameState.stageTimer >= CAM_START && camControl.mode !== 'finalReveal') {
                     camControl.mode = 'finalReveal';
                     camControl.progress = 0;

                    
                    
                    
                    if (sceneComp) {
                        camControl.finalStartPos = sceneComp.camera.position.clone();
                        const forward = new THREE.Vector3();
                        sceneComp.camera.getWorldDirection(forward);
                        camControl.finalStartLook = camControl.finalStartPos.clone().add(forward.multiplyScalar(10));
                        camControl.finalStartCaptured = true;
                    }
                }
                 
                 
                 const FIREWORKS_START_PROGRESS = 0.24;
                 if (camControl.mode === 'finalReveal' && camControl.progress >= FIREWORKS_START_PROGRESS && !gameState.finalFireworksStarted) {
                     gameState.finalFireworksStarted = true;
                     const win: any = window as any;
                     
                     win.finalCameraReady = true;
                     
                     setTimeout(() => { if (win.startFinalFireworks) win.startFinalFireworks(); }, 1000);
                 }
                 
                 
                 if (gameState.stageTimer >= 12.0) {
                     
                     this.endGame(gameState, true);
                 }
                 break;

            case GameStage.Interval:
                if (gameState.stageTimer >= 1.0) {
                    gameState.stage = gameState.nextStage;
                    gameState.stageTimer = 0;
                }
                break;
                
            case GameStage.End:
                break;
        }
    }

    private startInterval(state: GameStateComponent, next: GameStage) {
        state.stage = GameStage.Interval;
        state.nextStage = next;
        state.stageTimer = 0;
    }

    private endGame(state: GameStateComponent, success: boolean) {
        state.stage = GameStage.End;
        
        
        if ((window as any).gameEnd) {
            (window as any).gameEnd();
        }
    }

    private startFinalSequence(sceneComp: SceneComponent) {
        
        
    }

    private spawnMirror(sceneComp: SceneComponent) {
        
        const parts = Mirror.create(sceneComp, 0.92, 2.4); 

        
        const flashOverlay = sceneComp.scene.userData && sceneComp.scene.userData.fireworksFlashOverlay ? sceneComp.scene.userData.fireworksFlashOverlay as THREE.Mesh : null;
        if (flashOverlay) {
            const orig = (parts.mirror as any).onBeforeRender;
            (parts.mirror as any).onBeforeRender = function (this: THREE.Object3D, renderer: any, scene: any, camera: any, geometry: any, material: any, group: any) {
                try { flashOverlay.visible = false; } catch (e) {}
                if (typeof orig === 'function') orig.apply(this, arguments as any);
                try { flashOverlay.visible = true; } catch (e) {}
            } as any;
        }

        this.animatedMirrors.push({ mesh: parts.mirror, frame: parts.frame, overlay: parts.overlay, light: parts.light, targetIntensity: 3.52, progress: 0, duration: 2.7 });
    }
}
