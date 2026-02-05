import { System, Entity } from '../engine/ECS';
import { SceneComponent, CameraControllerComponent } from '../components/Components';
import * as THREE from 'three';

import { AudioController } from '../AudioController';

export class CameraSystem extends System {
    
    private handheldTime: number = 0;
    
    private handheldAmp: THREE.Vector3 = new THREE.Vector3(0.00375, 0.001875, 0.005); 
    private handheldFreq: THREE.Vector3 = new THREE.Vector3(0.35, 0.45, 0.3); 
    private handheldPhase: THREE.Vector3 = new THREE.Vector3(Math.random() * Math.PI * 2, Math.random() * Math.PI * 2, Math.random() * Math.PI * 2);
    private handheldNoiseAmp: number = 0.001; 
    private handheldEnabled: boolean = true;
    private handheldPrevJitter: THREE.Vector3 = new THREE.Vector3();

    
    private cameraTargetPos: THREE.Vector3 = new THREE.Vector3();
    private cameraVelocity: THREE.Vector3 = new THREE.Vector3();
    private cameraTargetLook: THREE.Vector3 = new THREE.Vector3();
    private lookVelocity: THREE.Vector3 = new THREE.Vector3();
    private smoothedLook: THREE.Vector3 = new THREE.Vector3();
    private physicsInitialized: boolean = false;

    private cameraHandheldOffset: THREE.Vector3 = new THREE.Vector3();
    private cameraLookOffset: THREE.Vector3 = new THREE.Vector3();
    private cameraRotOffset: THREE.Vector3 = new THREE.Vector3();

    
    private cameraSpringK: number = 50; 
    private cameraSpringD: number = 12; 
    private lookSpringK: number = 80; 
    private lookSpringD: number = 20; 

    private audio?: AudioController;
    
    private prevModes: WeakMap<any, string> = new WeakMap();

    
    
    private modeStartMap: WeakMap<any, { pos: THREE.Vector3; look: THREE.Vector3 }> = new WeakMap();

    
    private vertigoStrength: number = 6.0; 
    private vertigoSmooth: number = 8.0; 
    private baseFovMap: WeakMap<THREE.Camera, number> = new WeakMap();
    private currentFovMap: WeakMap<THREE.Camera, number> = new WeakMap();

    constructor(audio?: AudioController) {
        super();
        this.audio = audio;
    }

    update(dt: number, entities: Entity[]): void {
        let sceneComp: SceneComponent | undefined;
        let camControl: CameraControllerComponent | undefined;

        for (const entity of entities) {
            if (entity.hasComponent(SceneComponent)) sceneComp = entity.getComponent(SceneComponent);
            if (entity.hasComponent(CameraControllerComponent)) camControl = entity.getComponent(CameraControllerComponent);
        }

        if (!sceneComp || !camControl) return;

        const camera = sceneComp.camera;

        
        if (!this.physicsInitialized) {
            this.cameraTargetPos.copy(camera.position); 
            const initialLook = new THREE.Vector3(-50, 5, -100);
            this.cameraTargetLook.copy(initialLook);
            this.smoothedLook.copy(initialLook);
            this.physicsInitialized = true;
        }

        
        const prev = this.prevModes.get(camControl) || camControl.mode;
        if (camControl.mode !== prev) {
            
            if (camControl.mode === 'zoom') {
                this.audio?.play('cam_in', 0.6);
            } else if (prev === 'zoom') {
                this.audio?.play('cam_out', 0.6);
            }
            
            
            this.modeStartMap.set(camControl, {
                pos: camera.position.clone(),
                look: this.smoothedLook.clone(),
            });
            this.prevModes.set(camControl, camControl.mode);
        }

        if (camControl.mode === 'orbit') {
             
             
             camControl.progress += dt * 0.85; 
             if (camControl.progress > 1) camControl.progress = 1;

             const t = camControl.progress;
             
             
             const startPos = this.modeStartMap.get(camControl)?.pos.clone() ?? new THREE.Vector3(-6, 2, 2);
             
             const endPos = new THREE.Vector3(0, 1.8, 2.0);
             
             
             const currentPos = new THREE.Vector3().copy(startPos).lerp(endPos, t);
             
             
             const arc = Math.sin(t * Math.PI) * 1.5;
             currentPos.y += arc;
             
             currentPos.y = Math.min(currentPos.y, startPos.y);
             
             
             const startLook = this.modeStartMap.get(camControl)?.look.clone() ?? new THREE.Vector3(-40, 2, -70);
             const endLook = new THREE.Vector3(0, 1.2, 0);
             
             
             const startOffset = new THREE.Vector3().copy(startLook).sub(startPos);
             const movingLook = new THREE.Vector3().copy(currentPos).add(startOffset);
             const currentLook = new THREE.Vector3().copy(movingLook).lerp(endLook, t);

             
             this.prepareHandheldOffsets(currentLook, camControl, dt);

             
             this.cameraTargetPos.copy(currentPos).add(this.cameraHandheldOffset);
             this.cameraTargetLook.copy(currentLook).add(this.cameraLookOffset);

             
             
             if (t >= 1) {
                 camControl.mode = 'fullBody';
                 camControl.progress = 0;
                 this.prevModes.set(camControl, 'fullBody');
                 this.modeStartMap.set(camControl, {
                     pos: this.cameraTargetPos.clone(),
                     look: this.cameraTargetLook.clone(),
                 });
             }

        } else if (camControl.mode === 'zoom') {
            
            camControl.progress += dt * 1.5;
            if (camControl.progress > 1) camControl.progress = 1;

            const t = camControl.progress;
            
            
            const startPos = this.modeStartMap.get(camControl)?.pos.clone() ?? new THREE.Vector3(0, 1.8, 2.0);
            const endPos = new THREE.Vector3(0, 1.65, 0.9);

            
            
            const distToTarget = startPos.distanceTo(endPos);
            if (distToTarget < 0.08) {
                camControl.mode = 'static';
                camControl.progress = 1;
                this.prevModes.set(camControl, 'static');
                this.modeStartMap.set(camControl, {
                    pos: endPos.clone(),
                    look: (this.modeStartMap.get(camControl)?.look.clone() ?? new THREE.Vector3(0, 1.6, 0)).clone(),
                });
                
                this.cameraTargetPos.copy(endPos).add(this.cameraHandheldOffset);
                this.cameraTargetLook.copy(this.modeStartMap.get(camControl)!.look).add(this.cameraLookOffset);
                return;
            }
            
            const currentPos = new THREE.Vector3().copy(startPos).lerp(endPos, t);
            const startLook = this.modeStartMap.get(camControl)?.look.clone() ?? new THREE.Vector3(0, 0.9, 0);
            const endLook = new THREE.Vector3(0, 1.6, 0);
            const currentLook = new THREE.Vector3().copy(startLook).lerp(endLook, t);

            this.prepareHandheldOffsets(currentLook, camControl, dt);
            this.cameraTargetPos.copy(currentPos).add(this.cameraHandheldOffset);
            this.cameraTargetLook.copy(currentLook).add(this.cameraLookOffset);

            
            try {
                const cam = camera as THREE.PerspectiveCamera;
                if (!this.baseFovMap.has(cam)) { this.baseFovMap.set(cam, cam.fov); this.currentFovMap.set(cam, cam.fov); }
                const baseFov = this.baseFovMap.get(cam)!;
                const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
                const targetFov = baseFov + this.vertigoStrength * eased;
                const currentFov = this.currentFovMap.get(cam)!;
                const lerpFov = currentFov + (targetFov - currentFov) * Math.min(1, this.vertigoSmooth * dt);
                this.currentFovMap.set(cam, lerpFov);
                cam.fov = lerpFov;
                cam.updateProjectionMatrix();
            } catch (e) {
                
            }

            
            
            if (t >= 1) {
                camControl.mode = 'static';
                camControl.progress = 1;
                this.prevModes.set(camControl, 'static');
                this.modeStartMap.set(camControl, {
                    pos: this.cameraTargetPos.clone(),
                    look: this.cameraTargetLook.clone(),
                });
            }

        } else if (camControl.mode === 'fullBody') {
            
            camControl.progress += dt * 1.5;
            if (camControl.progress > 1) camControl.progress = 1;

            const t = camControl.progress;
            
            
            
            const startPos = this.modeStartMap.get(camControl)?.pos.clone() ?? new THREE.Vector3(0, 1.65, 0.9);
            
            const endPos = new THREE.Vector3(-0.3, 1.3, 2.5);
            
            const currentPos = new THREE.Vector3().copy(startPos).lerp(endPos, t);
            const startLook = this.modeStartMap.get(camControl)?.look.clone() ?? new THREE.Vector3(0, 1.6, 0);
            const endLook = new THREE.Vector3(0, 0.9, 0);
            const currentLook = new THREE.Vector3().copy(startLook).lerp(endLook, t);

            this.prepareHandheldOffsets(currentLook, camControl, dt);
            this.cameraTargetPos.copy(currentPos).add(this.cameraHandheldOffset);
            this.cameraTargetLook.copy(currentLook).add(this.cameraLookOffset);

            
            try {
                const cam = camera as THREE.PerspectiveCamera;
                if (this.baseFovMap.has(cam)) {
                    const baseFov = this.baseFovMap.get(cam)!;
                    const currentFov = this.currentFovMap.get(cam) ?? cam.fov;
                    const lerpFov = currentFov + (baseFov - currentFov) * Math.min(1, this.vertigoSmooth * dt);
                    this.currentFovMap.set(cam, lerpFov);
                    cam.fov = lerpFov;
                    cam.updateProjectionMatrix();
                }
            } catch (e) {}

            
            
            
            if (t >= 1) {
                
                this.prevModes.set(camControl, 'fullBody');
                this.modeStartMap.set(camControl, {
                    pos: this.cameraTargetPos.clone(),
                    look: this.cameraTargetLook.clone(),
                });
            }
        } else if (camControl.mode === 'finalReveal') {
            
            
            camControl.progress += dt * 0.38;
            if (camControl.progress > 1) camControl.progress = 1;

            
            try {
                const cam = camera as THREE.PerspectiveCamera;
                if (this.baseFovMap.has(cam)) {
                    const baseFov = this.baseFovMap.get(cam)!;
                    const currentFov = this.currentFovMap.get(cam) ?? cam.fov;
                    const lerpFov = currentFov + (baseFov - currentFov) * Math.min(1, this.vertigoSmooth * dt);
                    this.currentFovMap.set(cam, lerpFov);
                    cam.fov = lerpFov;
                    cam.updateProjectionMatrix();
                }
            } catch (e) {}

            
            const tt = camControl.progress;
            const eased = tt < 0.5 ? 4 * tt * tt * tt : 1 - Math.pow(-2 * tt + 2, 3) / 2;

            
            
            let startPos = new THREE.Vector3(-0.3, 1.3, 2.5);
            let startLook = new THREE.Vector3(0, 0.9, 0);
            if (camControl.finalStartCaptured && camControl.finalStartPos) {
                startPos = camControl.finalStartPos.clone();
                if (camControl.finalStartLook) startLook = camControl.finalStartLook.clone();
                
                if (camControl.progress > 0.0001) {
                    camControl.finalStartCaptured = false;
                    camControl.finalStartPos = null;
                    camControl.finalStartLook = null;
                }
            }

            const endPos = new THREE.Vector3(0.6, 1.5, -1.5);

            const startAngle = Math.atan2(startPos.x, startPos.z);
            const endAngle = Math.atan2(endPos.x, endPos.z);

            const startRadius = Math.sqrt(startPos.x * startPos.x + startPos.z * startPos.z);
            const endRadius = Math.sqrt(endPos.x * endPos.x + endPos.z * endPos.z);

            const angle = THREE.MathUtils.lerp(startAngle, endAngle, eased);
            const radius = THREE.MathUtils.lerp(startRadius, endRadius, eased);
            const height = THREE.MathUtils.lerp(startPos.y, endPos.y, eased);

            const currentPos = new THREE.Vector3(Math.sin(angle) * radius, height, Math.cos(angle) * radius);

            const endLook = new THREE.Vector3(0, 1.2, 1.8);
            const currentLook = new THREE.Vector3().copy(startLook).lerp(endLook, eased);

            
            const shoulderOffset = new THREE.Vector3(THREE.MathUtils.lerp(0, 0.15, eased), 0, THREE.MathUtils.lerp(0, -0.05, eased));
            currentLook.add(shoulderOffset);

            this.prepareHandheldOffsets(currentLook, camControl, dt);
            this.cameraTargetPos.copy(currentPos).add(this.cameraHandheldOffset);
            this.cameraTargetLook.copy(currentLook).add(this.cameraLookOffset);
        }

        
        this.finalizeCameraPose(camera, dt);
    }

    
    private prepareHandheldOffsets(baseLook: THREE.Vector3, camControl: CameraControllerComponent, dt: number) {
        if (!this.handheldEnabled || camControl.mode === 'free') {
            this.cameraHandheldOffset.set(0, 0, 0);
            this.cameraLookOffset.set(0, 0, 0);
            this.cameraRotOffset.set(0, 0, 0);
            return;
        }

        this.handheldTime += dt;
        const t = this.handheldTime;

        
        const sx = Math.sin(t * this.handheldFreq.x + this.handheldPhase.x);
        const sy = Math.sin(t * this.handheldFreq.y + this.handheldPhase.y);
        const sz = Math.sin(t * this.handheldFreq.z + this.handheldPhase.z);

        
        const sharpen = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 1.2);

        const jx = sharpen(sx) * this.handheldAmp.x + (Math.random() - 0.5) * this.handheldNoiseAmp;
        const jy = sharpen(sy) * this.handheldAmp.y + (Math.random() - 0.5) * this.handheldNoiseAmp;
        const jz = sharpen(sz) * this.handheldAmp.z + (Math.random() - 0.5) * this.handheldNoiseAmp;

        const rawJitter = new THREE.Vector3(jx, jy, jz);

        
        const lerpFactor = 1 - Math.exp(-6 * dt);
        this.handheldPrevJitter.lerp(rawJitter, lerpFactor);

        
        this.cameraHandheldOffset.copy(this.handheldPrevJitter);
        const lookJitter = this.handheldPrevJitter.clone().multiplyScalar(1.0);
        this.cameraLookOffset.copy(lookJitter);

        const rotX = lookJitter.y * 0.35;
        const rotY = -lookJitter.x * 0.35;
        const rotZ = lookJitter.z * 0.12;
        this.cameraRotOffset.set(rotX, rotY, rotZ);
    }

    
    private finalizeCameraPose(camera: THREE.Camera, dt: number) {
        
        const toTarget = new THREE.Vector3().copy(this.cameraTargetPos).sub(camera.position);
        this.cameraVelocity.add(toTarget.multiplyScalar(this.cameraSpringK * dt));
        this.cameraVelocity.multiplyScalar(Math.max(0, 1 - this.cameraSpringD * dt));
        camera.position.add(this.cameraVelocity.clone().multiplyScalar(dt));

        
        const toLook = new THREE.Vector3().copy(this.cameraTargetLook).sub(this.smoothedLook);
        this.lookVelocity.add(toLook.multiplyScalar(this.lookSpringK * dt));
        this.lookVelocity.multiplyScalar(Math.max(0, 1 - this.lookSpringD * dt));
        this.smoothedLook.add(this.lookVelocity.clone().multiplyScalar(dt));

        camera.lookAt(this.smoothedLook);

        
        camera.rotateX(this.cameraRotOffset.x * 0.8);
        camera.rotateY(this.cameraRotOffset.y * 0.8);
        camera.rotateZ(this.cameraRotOffset.z * 0.8);
    }
}
