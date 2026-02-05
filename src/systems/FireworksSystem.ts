import * as THREE from 'three';
import { AudioController } from '../AudioController';


interface Projectile {
    mesh: THREE.Mesh;
    active: boolean;
    velocity: THREE.Vector3;
    targetY: number;
    trail: THREE.Points | null;
    trailPositions: Float32Array;
    trailIndex: number;
}


interface Spark {
    position: THREE.Vector3;
    velocity: THREE.Vector3;
    life: number;
    maxLife: number;
    color: THREE.Color;
    size: number;
}


export class FireworksSystem {
    private scene: THREE.Scene;
    private camera: THREE.Camera;

    
    private projectiles: Projectile[] = [];
    private readonly POOL_SIZE = 8;

    
    private sparks: Spark[] = [];
    private sparkGeometry: THREE.BufferGeometry;
    private sparkMaterial: THREE.PointsMaterial;
    private sparkPoints: THREE.Points;
    private readonly REDUCTION_FACTOR = 0.6;
    private readonly MAX_SPARKS = Math.max(1, Math.floor(500 * this.REDUCTION_FACTOR));

    
    private smokeParticles: Array<{ mesh: THREE.Mesh; velocity: THREE.Vector3; life: number; maxLife: number; baseAlpha: number }>; 
    private smokeTexture: THREE.Texture | null = null;

    
    private glitterParticles: Array<{ mesh: THREE.Mesh; basePos: THREE.Vector3; velocity: THREE.Vector3; life: number; maxLife: number; baseAlpha: number; phase: number; horizAmp: number; horizFreq: number; baseFall: number; vertAmp: number; vertFreq: number; 
        baseHue: number; hueAmp: number; hueSpeed: number; sat: number; light: number; color: THREE.Color }>; 
    private glitterTexture: THREE.Texture | null = null;

    
    private pendingGlitterSpawns: Array<{ position: THREE.Vector3; baseColor?: THREE.Color; area?: THREE.Vector3 | null; category?: string; variant?: number; remaining: number; spawnPerSec: number; accum: number }>;
    
    private spawnTimer: number = 0;
    private nextSpawnDelay: number = 0;
    private autoSpawn: boolean = false; 

    
    private pendingTimeouts: number[] = [];

    
    private flashOverlayMesh: THREE.Mesh | null = null;
    private flashPeakOpacity: number = 0;
    private flashAnimTimer: number = 0;
    private flashFadeDuration: number = 0;
    private flashAnimating: boolean = false;

    
    private readonly GRAVITY = -9.8;
    private readonly SPARK_GRAVITY = -2.5; 

    
    private fireworkColors: THREE.Color[] = [
        new THREE.Color(0xff4444), 
        new THREE.Color(0x44ff44), 
        new THREE.Color(0x4444ff), 
        new THREE.Color(0xffff44), 
        new THREE.Color(0xff44ff), 
        new THREE.Color(0x44ffff), 
        new THREE.Color(0xffa500), 
        new THREE.Color(0xffffff), 
    ];

    
    private finalShow: boolean = false;
    
    private audio?: AudioController;


    constructor(scene: THREE.Scene, camera: THREE.Camera, audio?: AudioController) {
        this.scene = scene;
        this.camera = camera;
        this.audio = audio;

        this.initProjectilePool();
        this.initSparkSystem();
        

        this.smokeParticles = [];
        this.smokeTexture = this.createSmokeTexture();

        this.glitterParticles = [];
        this.glitterTexture = this.createGlitterTexture();

        this.pendingGlitterSpawns = [];

        
        this.createScreenFlashOverlay();
    }

    public setFinalShow(enabled: boolean) {
        this.finalShow = enabled;
        this.setAutoSpawn(enabled);
        if (enabled) {
            
            this.spawnTimer = 0;
            this.scheduleNextSpawn();
        } else {
            
            for (const id of this.pendingTimeouts) clearTimeout(id);
            this.pendingTimeouts = [];
        }
    }

    
    private createScreenFlashOverlay(): void {
        try {
            const geo = new THREE.PlaneGeometry(2, 2);
            const mat = new THREE.MeshBasicMaterial({
                color: new THREE.Color(0xffffff),
                transparent: true,
                opacity: 0.0,
                depthTest: false,
                depthWrite: false,
                side: THREE.DoubleSide,
            });
            const mesh = new THREE.Mesh(geo, mat);
            mesh.renderOrder = 9999;
            mesh.frustumCulled = false;
            
            this.scene.add(mesh);
            mesh.userData.noReflection = true; 
            mesh.name = 'fireworks_screen_flash_overlay';
            
            try { this.scene.userData.fireworksFlashOverlay = mesh; } catch(e) {}
            this.flashOverlayMesh = mesh;
        } catch (e) {
            
            this.flashOverlayMesh = null;
        }
    }

    
    public triggerScreenFlash(intensity: number = 0.75, duration: number = 350, color?: THREE.Color) {
        if (!this.flashOverlayMesh) return;
        const mat = this.flashOverlayMesh.material as THREE.MeshBasicMaterial;
        
        const inten = Math.max(0, Math.min(1, intensity)) / 2; 
        if (color) mat.color.copy(color);
        else mat.color.set(0xffffff);

        
        mat.opacity = Math.max(mat.opacity || 0, inten);
        mat.needsUpdate = true;

        
        this.flashPeakOpacity = mat.opacity;
        this.flashAnimTimer = 0;
        this.flashFadeDuration = Math.max(0.01, duration / 1000);
        this.flashAnimating = true;
    }

    
    private initProjectilePool(): void {
        const glowTexture = this.createGlowTexture();

        for (let i = 0; i < this.POOL_SIZE; i++) {
            
            const geo = new THREE.PlaneGeometry(0.15, 0.15);
            const mat = new THREE.MeshBasicMaterial({
                map: glowTexture,
                transparent: true,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                side: THREE.DoubleSide,
            });
            const mesh = new THREE.Mesh(geo, mat);
            mesh.visible = false;
            this.scene.add(mesh);

            
            const trailCount = 12;
            const trailPositions = new Float32Array(trailCount * 3);
            const trailGeo = new THREE.BufferGeometry();
            trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
            const trailMat = new THREE.PointsMaterial({
                color: 0xffaa00,
                size: 0.08,
                transparent: true,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                opacity: 0.6,
            });
            const trail = new THREE.Points(trailGeo, trailMat);
            trail.visible = false;
            this.scene.add(trail);

            this.projectiles.push({
                mesh,
                active: false,
                velocity: new THREE.Vector3(),
                targetY: 0,
                trail,
                trailPositions,
                trailIndex: 0,
            });
        }
    }

    
    private createGlowTexture(): THREE.CanvasTexture {
        const size = 64;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d')!;

        const gradient = ctx.createRadialGradient(
            size / 2, size / 2, 0,
            size / 2, size / 2, size / 2
        );
        gradient.addColorStop(0, 'rgba(255, 255, 200, 1)');
        gradient.addColorStop(0.2, 'rgba(255, 200, 100, 0.8)');
        gradient.addColorStop(0.5, 'rgba(255, 150, 50, 0.4)');
        gradient.addColorStop(1, 'rgba(255, 100, 0, 0)');

        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, size, size);

        const texture = new THREE.CanvasTexture(canvas);
        texture.needsUpdate = true;
        return texture;
    }

    
    private createSmokeTexture(): THREE.CanvasTexture {
        const size = 128;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d')!;

        const cx = size / 2;
        const cy = size / 2;
        const r = size / 2;

        const grad = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
        grad.addColorStop(0, 'rgba(255,255,255,1)');
        grad.addColorStop(0.2, 'rgba(200,200,200,0.8)');
        grad.addColorStop(0.6, 'rgba(150,150,150,0.5)');
        grad.addColorStop(1, 'rgba(80,80,80,0)');

        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);

        const tex = new THREE.CanvasTexture(canvas);
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.needsUpdate = true;
        return tex;
    }

    
    private createGlitterTexture(): THREE.CanvasTexture {
        const size = 64;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d')!;

        const cx = size / 2;
        const cy = size / 2;
        const r = size / 2;

        const grad = ctx.createRadialGradient(cx, cy, r * 0.0, cx, cy, r);
        grad.addColorStop(0, 'rgba(255,255,255,1)');
        grad.addColorStop(0.2, 'rgba(255,235,200,0.95)');
        grad.addColorStop(0.5, 'rgba(255,180,80,0.6)');
        grad.addColorStop(1, 'rgba(255,150,50,0)');

        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);

        const tex = new THREE.CanvasTexture(canvas);
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.needsUpdate = true;
        return tex;
    }

    
    private initSparkSystem(): void {
        const positions = new Float32Array(this.MAX_SPARKS * 3);
        const colors = new Float32Array(this.MAX_SPARKS * 3);
        const sizes = new Float32Array(this.MAX_SPARKS);

        
        for (let i = 0; i < this.MAX_SPARKS; i++) {
            positions[i * 3] = 0;
            positions[i * 3 + 1] = -1000;
            positions[i * 3 + 2] = 0;
        }

        this.sparkGeometry = new THREE.BufferGeometry();
        this.sparkGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        this.sparkGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        this.sparkGeometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

        
        this.sparkMaterial = new THREE.PointsMaterial({
            size: 0.12,
            vertexColors: true,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            sizeAttenuation: true,
        });

        this.sparkPoints = new THREE.Points(this.sparkGeometry, this.sparkMaterial);
        this.sparkPoints.frustumCulled = false;
        this.scene.add(this.sparkPoints);
    }

    
    private updateScreenFlash(dt: number): void {
        if (!this.flashOverlayMesh) return;
        
        try {
            
            const cam = this.camera as THREE.PerspectiveCamera;
            this.flashOverlayMesh.position.copy(this.camera.position);
            this.flashOverlayMesh.quaternion.copy(this.camera.quaternion);
            
            const offset = -(cam.near + 0.1);
            this.flashOverlayMesh.translateZ(offset);

            const mat = this.flashOverlayMesh.material as THREE.MeshBasicMaterial;
            if (this.flashAnimating) {
                this.flashAnimTimer += dt;
                const t = Math.min(1, this.flashAnimTimer / Math.max(0.0001, this.flashFadeDuration));
                
                const eased = 1 - Math.pow(1 - t, 3);
                mat.opacity = THREE.MathUtils.lerp(this.flashPeakOpacity, 0, eased);
                mat.needsUpdate = true;
                if (t >= 1) {
                    this.flashAnimating = false;
                    mat.opacity = 0;
                    mat.needsUpdate = true;
                }
            }

            
            this.flashOverlayMesh.visible = (mat.opacity ?? 0) > 0.001;
        } catch (e) {
            
        }
    }

    
    private scheduleNextSpawn(): void {
        this.nextSpawnDelay = 300 + Math.random() * 1700; 
        this.spawnTimer = 0;
    }

    
    private launchProjectile(): void {
        
        const proj = this.projectiles.find(p => !p.active);
        if (!proj) return;

        
        
        let spawnX: number, spawnY: number, spawnZ: number;
        if (this.finalShow) {
            spawnX = (Math.random() - 0.5) * 8; 
            spawnY = -0.5 + Math.random() * 0.6; 
            spawnZ = -6 - Math.random() * 4;     
        } else {
            spawnX = (Math.random() - 0.5) * 6; 
            spawnY = -1 + Math.random() * 0.5;   
            spawnZ = -3 - Math.random() * 2;     
        }

        proj.mesh.position.set(spawnX, spawnY, spawnZ);
        proj.mesh.visible = true;

        
        
        const targetY = (this.finalShow ? 4 + Math.random() * 2 : 3 + Math.random() * 2); 
        proj.targetY = targetY;

        
        const speed = (this.finalShow ? 5 + Math.random() * 2 : 4 + Math.random() * 2); 
        const angleX = (Math.random() - 0.5) * (this.finalShow ? 0.45 : 0.3); 
        proj.velocity.set(angleX, speed, 0);

        proj.active = true;

        
        if (proj.trail) {
            proj.trail.visible = true;
            proj.trailIndex = 0;
            proj.trailPositions.fill(0);
        }

        
        const color = this.fireworkColors[Math.floor(Math.random() * this.fireworkColors.length)];
        (proj.mesh.material as THREE.MeshBasicMaterial).color.copy(color);
        if (proj.trail) {
            (proj.trail.material as THREE.PointsMaterial).color.copy(color);
        }
    }

    
    private spawnExplosion(position: THREE.Vector3, baseColor: THREE.Color): void {
        this.audio?.playRandomFirework();
        const sparkCount = Math.max(1, Math.round((20 + Math.floor(Math.random() * 21)) * 0.6)); // reduced by 40%

        for (let i = 0; i < sparkCount; i++) {
            if (this.sparks.length >= this.MAX_SPARKS) break;

            
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.random() * Math.PI;
            const speed = 1.5 + Math.random() * 2; 

            const vx = Math.sin(phi) * Math.cos(theta) * speed;
            const vy = Math.cos(phi) * speed * 0.8 + Math.random() * 0.5; 
            const vz = Math.sin(phi) * Math.sin(theta) * speed;

            
            const colorVariation = new THREE.Color().copy(baseColor);
            colorVariation.offsetHSL(
                (Math.random() - 0.5) * 0.1,
                (Math.random() - 0.5) * 0.2,
                (Math.random() - 0.5) * 0.2
            );

            
            const intensity = Math.min(0.95, 0.35 + (sparkCount - 20) / 40); 
            const duration = 220 + Math.random() * 180;
            
            const winAny: any = window as any;
            if (winAny.finalCameraReady) {
                this.triggerScreenFlash(intensity, duration, colorVariation);
            }

            this.sparks.push({
                position: position.clone(),
                velocity: new THREE.Vector3(vx, vy, vz),
                life: 0,
                maxLife: 1.2 + Math.random() * 0.8, 
                color: colorVariation,
                size: 0.08 + Math.random() * 0.06,
            });
        }
    }

    
    private spawnFinalExplosion(position: THREE.Vector3, baseColor: THREE.Color): void {
        this.audio?.playRandomFirework();
        const sparkCount = Math.max(1, Math.round((30 + Math.floor(Math.random() * 21)) * 0.6)); // reduced by 40%

        
        const flashIntensity = Math.min(1.0, 0.6 + (sparkCount - 30) / 40); 
        const flashDuration = 300 + Math.random() * 300;
        
        const winAny: any = window as any;
        if (winAny.finalCameraReady) this.triggerScreenFlash(flashIntensity, flashDuration, baseColor);

        for (let i = 0; i < sparkCount; i++) {
            if (this.sparks.length >= this.MAX_SPARKS) break;

            
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1); 
            const speed = 2.0 + Math.random() * 2.5; 

            const vx = Math.sin(phi) * Math.cos(theta) * speed;
            const vy = Math.cos(phi) * speed * 0.6 + Math.random() * 0.8; 
            const vz = Math.sin(phi) * Math.sin(theta) * speed;

            
            const colorVariation = new THREE.Color().copy(baseColor);
            colorVariation.offsetHSL(
                (Math.random() - 0.5) * 0.15, 
                (Math.random() - 0.5) * 0.15, 
                (Math.random() - 0.5) * 0.25  
            );

            this.sparks.push({
                position: position.clone(),
                velocity: new THREE.Vector3(vx, vy, vz),
                life: 0,
                maxLife: 1.8 + Math.random() * 1.2, 
                color: colorVariation,
                size: 0.1 + Math.random() * 0.08, 
            });
        }
    }

    
    public launchFinalFirework(): void {
        
        const proj = this.projectiles.find(p => !p.active);
        if (!proj) {
            return;
        }

        
        
        const side = Math.random() > 0.5 ? 1 : -1;
        const spawnX = side * (2 + Math.random() * 3); 
        const spawnY = -0.5 + Math.random() * 0.5;      
        const spawnZ = -5 - Math.random() * 3;          

        proj.mesh.position.set(spawnX, spawnY, spawnZ);
        proj.mesh.visible = true;

        
        const targetY = 5 + Math.random() * 3; 
        proj.targetY = targetY;

        
        const speed = 5 + Math.random() * 2; 
        const angleX = (Math.random() - 0.5) * 0.2; 
        proj.velocity.set(angleX - side * 0.3, speed, 0.2); 

        proj.active = true;

        
        (proj as any).isFinalFirework = true;

        
        if (proj.trail) {
            proj.trail.visible = true;
            proj.trailIndex = 0;
            proj.trailPositions.fill(0);
        }

        
        const finaleColors = [
            new THREE.Color(0xff3333), 
            new THREE.Color(0x33ff33), 
            new THREE.Color(0x3333ff), 
            new THREE.Color(0xffff33), 
            new THREE.Color(0xff33ff), 
            new THREE.Color(0x33ffff), 
            new THREE.Color(0xff8800), 
            new THREE.Color(0xffffff), 
        ];
        const color = finaleColors[Math.floor(Math.random() * finaleColors.length)];
        (proj.mesh.material as THREE.MeshBasicMaterial).color.copy(color);
        if (proj.trail) {
            (proj.trail.material as THREE.PointsMaterial).color.copy(color);
        }

    }

    public spawnEditEffect(position: THREE.Vector3, baseColor?: THREE.Color, areaSize?: THREE.Vector3 | null, category?: string, variant?: number): void {
        this.audio?.play('smoke', 0.5);
        
        const smokeBase = baseColor ? baseColor.clone() : new THREE.Color(0xffffff);
        const smokeColor = new THREE.Color().copy(smokeBase).lerp(new THREE.Color(0xffffff), 0.85);

        
        let cloudScale = 1.0;
        if (category === 'hair') {
            if (variant === 1 || variant === 3) cloudScale = 1.2;
            else if (variant === 2) cloudScale = 0.8; 
        }

        
        const smokeCountBase = 8 + Math.floor(Math.random() * 8);
        
        const baseMultiplier = 6;
        let smokeCount = smokeCountBase * baseMultiplier;

        
        const area = (areaSize && (areaSize.x > 0 || areaSize.y > 0 || areaSize.z > 0)) ? areaSize.clone() : null;
        if (area) {
            const volume = Math.abs(area.x * area.y * area.z);
            
            const sizeFactor = Math.max(1, Math.min(6, 1 + volume * 1200));
            smokeCount = Math.round(smokeCountBase * baseMultiplier * sizeFactor);
            
            smokeCount = Math.min(smokeCount, 800);
        }

        
        smokeCount = Math.max(3, Math.round(smokeCount / 2));

        
        if (category === 'hair') {
            smokeCount = Math.round(smokeCount * 1.8); 
        } else if (category === 'glasses' || category === 'eyebrow') {
            smokeCount = Math.round(smokeCount * 0.9); 
        }
        smokeCount = Math.max(3, Math.min(smokeCount, 800));

        for (let i = 0; i < smokeCount; i++) {
            let spawnPos: THREE.Vector3;
            if (area) {
                
                const rxMax = area.x / 2;
                const ryMax = area.y / 2;
                let ax = 0, ay = 0, rz = 0;
                let accept = false;
                let attempts = 0;

                if (category === 'hair') {
                    
                    const rMax = Math.min(rxMax, ryMax) * 1.02 * cloudScale; 
                    const exponent = 180; 
                    while (!accept && attempts < 12) {
                        const angle = Math.random() * Math.PI * 2;
                        const rr = Math.sqrt(Math.random()); 
                        ax = Math.cos(angle) * rr * rMax;
                        ay = Math.sin(angle) * rr * rMax;
                        rz = (Math.random() - 0.5) * area.z;

                        const acceptProb = 1 - Math.pow(rr, exponent);
                        if (Math.random() <= acceptProb) accept = true;
                        attempts++;
                    }
                } else {
                    
                    const exponent = 180;
                    while (!accept && attempts < 12) {
                        const angle = Math.random() * Math.PI * 2;
                        const rr = Math.sqrt(Math.random());
                        ax = Math.cos(angle) * rr * rxMax * cloudScale;
                        ay = Math.sin(angle) * rr * ryMax * cloudScale;
                        rz = (Math.random() - 0.5) * area.z;

                        const acceptProb = 1 - Math.pow(rr, exponent);
                        if (Math.random() <= acceptProb) accept = true;
                        attempts++;
                    }
                }

                
                const rxClamp = rxMax * cloudScale;
                const ryClamp = ryMax * cloudScale;
                ax = Math.max(-rxClamp, Math.min(rxClamp, ax));
                ay = Math.max(-ryClamp, Math.min(ryClamp, ay));
                spawnPos = position.clone().add(new THREE.Vector3(ax, ay, rz));
            } else {
                
                if (category === 'hair') {
                    const maxR = 0.035 * cloudScale; 
                    const angle = Math.random() * Math.PI * 2;
                    const r = Math.sqrt(Math.random()) * maxR;
                    const rx = Math.cos(angle) * r;
                    const ry = Math.sin(angle) * r;
                    const rz = (Math.random() - 0.5) * 0.012;
                    spawnPos = position.clone().add(new THREE.Vector3(rx, ry, rz));
                } else {
                    const jitter = new THREE.Vector3((Math.random() - 0.5) * 0.012, (Math.random() - 0.5) * 0.012, (Math.random() - 0.5) * 0.012);
                    spawnPos = position.clone().add(jitter);
                }
            }

            
            const dirToCamera = new THREE.Vector3().subVectors(this.camera.position, spawnPos).normalize();
            spawnPos.add(dirToCamera.multiplyScalar(0.01 + Math.random() * 0.01));

            
            const theta = Math.random() * Math.PI * 2;
            const speed = 0.012 + Math.random() * 0.012; 
            const vx = Math.cos(theta) * speed;
            const vz = Math.sin(theta) * speed;
            const vy = 0.002 + Math.random() * 0.006; 

            
            const size = (0.012 + Math.random() * 0.012) * 3 * cloudScale; 
            
            const baseAlpha = 0.6 + Math.random() * 0.4; 
            
            const life = 0.8; 

            
            const mat = new THREE.MeshBasicMaterial({
                map: this.smokeTexture || undefined,
                transparent: true,
                opacity: baseAlpha,
                depthWrite: false,
                depthTest: false,
                blending: THREE.NormalBlending,
                color: smokeColor.clone(),
                side: THREE.DoubleSide
            });
            const geo = new THREE.PlaneGeometry(size, size);
            const mesh = new THREE.Mesh(geo, mat);
            mesh.position.copy(spawnPos);
            mesh.renderOrder = 900;
            mesh.lookAt(this.camera.position);
            this.scene.add(mesh);

            this.smokeParticles.push({ mesh, velocity: new THREE.Vector3(vx, vy, vz), life: 0, maxLife: life, baseAlpha });
        }
    }

    
    public spawnGlitterEffect(position: THREE.Vector3, baseColor?: THREE.Color, areaSize?: THREE.Vector3 | null, category?: string, variant?: number): void {
        
        if (category === 'shirt' || category === 'fullbody') {
            this.audio?.playIfStopped?.('glitter', 0.5);
        } else {
            this.audio?.play('glitter', 0.5);
        }

        const col = baseColor ? baseColor.clone() : new THREE.Color(0xffffff);

        
        let count = 18 + Math.floor(Math.random() * 15); 

        
        const area = (areaSize && (areaSize.x > 0 || areaSize.y > 0 || areaSize.z > 0)) ? areaSize.clone() : null;
        if (area) {
            const volume = Math.abs(area.x * area.y * Math.max(area.z, 0.02));
            const sizeFactor = Math.max(1, Math.min(3, 1 + volume * 600));
            count = Math.round(count * sizeFactor);
            count = Math.min(count, 80);
        }

        
        if (category === 'hair') count = Math.round(count * 1.25);
        else if (category === 'glasses' || category === 'eyebrow') count = Math.round(count * 0.9);
        else if (category === 'fullbody') count = Math.round(count * 0.01); 

        
        
        if (category !== 'fullbody') {
            count = Math.round(count * 10);
        }
        count = Math.max(3, Math.min(count, 800));

        
        if (category !== 'shirt') {
            count = Math.round(count / 6);
        }

        
        const initialBurst = Math.min(8, count);
        const remaining = count - initialBurst;

        
        const spawnOne = () => {
            
            let spawnPos: THREE.Vector3;
            if (area) {
                const rx = area.x / 2;
                const ry = area.y / 2;
                const angle = Math.random() * Math.PI * 2;
                const rr = Math.sqrt(Math.random());
                const ax = Math.cos(angle) * rr * rx;
                const ay = Math.sin(angle) * rr * ry;
                const rz = (Math.random() - 0.2) * area.z; 
                spawnPos = position.clone().add(new THREE.Vector3(ax, ay + Math.abs(ry) * 0.25, rz)); 
            } else {
                const maxR = 0.02;
                const angle = Math.random() * Math.PI * 2;
                const r = Math.sqrt(Math.random()) * maxR;
                const rx = Math.cos(angle) * r;
                const ry = Math.sin(angle) * r + 0.01; 
                const rz = (Math.random() - 0.5) * 0.012;
                spawnPos = position.clone().add(new THREE.Vector3(rx, ry, rz));
            }

            
            const vx = (Math.random() - 0.5) * 0.01;
            const baseFall = - (0.02 + Math.random() * 0.03); 
            const vz = (Math.random() - 0.5) * 0.01;

            const baseAlpha = 0.9 + Math.random() * 0.1;
            
            const baseLife = 1.2 + Math.random() * 0.9; 
            const height = Math.max(0, spawnPos.y - position.y); 
            const lifeMultiplier = 1 + height * 6; 
            const lifeScale = 1 / 1.6; 
            const maxLife = Math.min(baseLife * lifeMultiplier * lifeScale, 3.5 * lifeScale); 

            
            const sizeMultiplier = category === 'fullbody' ? 0.4 : 0.125; 
            const size = (0.012 + Math.random() * 0.018) * sizeMultiplier; 

            
            const baseHue = Math.random(); 
            const hueAmp = 0.6 + Math.random() * 1.0; 
            const hueSpeed = 2 + Math.random() * 6.0; 
            const sat = 0.98 + Math.random() * 0.02; 
            const light = 0.88 + Math.random() * 0.07; 
            
            const brightAlpha = 1.0;

            const mat = new THREE.MeshBasicMaterial({
                map: this.glitterTexture || undefined,
                transparent: true,
                opacity: brightAlpha,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
                color: new THREE.Color().setHSL(baseHue, sat, light),
                side: THREE.DoubleSide
            });
            const geo = new THREE.PlaneGeometry(size, size);
            const mesh = new THREE.Mesh(geo, mat);
            mesh.position.copy(spawnPos);
            mesh.renderOrder = 950;
            mesh.lookAt(this.camera.position);
            this.scene.add(mesh);

            
            const horizFreq = 2 + Math.random() * 3;
            const vertFreq = 3 + Math.random() * 4; 
            const vertAmp = 0.01 + Math.random() * 0.03; 
            this.glitterParticles.push({ mesh, basePos: spawnPos.clone(), velocity: new THREE.Vector3(vx, 0, vz), life: 0, maxLife, baseAlpha, phase: Math.random() * Math.PI * 2, horizAmp: 0.01 + Math.random() * 0.03, horizFreq, baseFall, vertAmp, vertFreq, baseHue, hueAmp, hueSpeed, sat, light, color: col.clone() });
        };

        
        for (let i = 0; i < initialBurst; i++) spawnOne();

        if (remaining > 0) {
            
            const duration = Math.min(1.2, 0.25 + (remaining / 300));
            const spawnPerSec = remaining / duration;
            this.pendingGlitterSpawns.push({ position: position.clone(), baseColor: col ? col.clone() : undefined, area: area, category, variant, remaining, spawnPerSec, accum: 0 });
        }
    }

    
    private updateProjectiles(dt: number): void {
        for (const proj of this.projectiles) {
            if (!proj.active) continue;

            
            proj.mesh.position.x += proj.velocity.x * dt;
            proj.mesh.position.y += proj.velocity.y * dt;
            proj.mesh.position.z += proj.velocity.z * dt;

            
            proj.velocity.y += this.GRAVITY * 0.15 * dt;

            
            if (proj.trail && proj.trailPositions) {
                
                for (let i = proj.trailPositions.length - 3; i >= 3; i -= 3) {
                    proj.trailPositions[i] = proj.trailPositions[i - 3];
                    proj.trailPositions[i + 1] = proj.trailPositions[i - 2];
                    proj.trailPositions[i + 2] = proj.trailPositions[i - 1];
                }
                
                proj.trailPositions[0] = proj.mesh.position.x;
                proj.trailPositions[1] = proj.mesh.position.y;
                proj.trailPositions[2] = proj.mesh.position.z;

                (proj.trail.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
            }

            
            proj.mesh.lookAt(this.camera.position);

            
            if (proj.velocity.y <= 0.5 || proj.mesh.position.y >= proj.targetY) {
                
                const color = (proj.mesh.material as THREE.MeshBasicMaterial).color;
                
                
                if ((proj as any).isFinalFirework) {
                    this.spawnFinalExplosion(proj.mesh.position.clone(), color);
                    (proj as any).isFinalFirework = false; 
                } else {
                    this.spawnExplosion(proj.mesh.position.clone(), color);
                }

                
                proj.active = false;
                proj.mesh.visible = false;
                if (proj.trail) proj.trail.visible = false;
            }
        }
    }

    
    private updateSparks(dt: number): void {
        const positions = this.sparkGeometry.attributes.position.array as Float32Array;
        const colors = this.sparkGeometry.attributes.color.array as Float32Array;
        const sizes = this.sparkGeometry.attributes.size.array as Float32Array;

        
        const aliveSparks: Spark[] = [];

        for (const spark of this.sparks) {
            spark.life += dt;
            if (spark.life >= spark.maxLife) continue; 

            
            spark.velocity.y += this.SPARK_GRAVITY * dt;

            
            spark.velocity.multiplyScalar(0.98);

            
            spark.position.add(spark.velocity.clone().multiplyScalar(dt));

            aliveSparks.push(spark);
        }

        this.sparks = aliveSparks;

        
        for (let i = 0; i < this.MAX_SPARKS; i++) {
            if (i < this.sparks.length) {
                const spark = this.sparks[i];
                const lifeRatio = spark.life / spark.maxLife;

                
                positions[i * 3] = spark.position.x;
                positions[i * 3 + 1] = spark.position.y;
                positions[i * 3 + 2] = spark.position.z;

                
                const alpha = 1 - this.easeInQuad(lifeRatio); 
                colors[i * 3] = spark.color.r * alpha;
                colors[i * 3 + 1] = spark.color.g * alpha;
                colors[i * 3 + 2] = spark.color.b * alpha;

                
                sizes[i] = spark.size * (1 - lifeRatio * 0.5);
            } else {
                
                positions[i * 3] = 0;
                positions[i * 3 + 1] = -1000; 
                positions[i * 3 + 2] = 0;
                colors[i * 3] = 0;
                colors[i * 3 + 1] = 0;
                colors[i * 3 + 2] = 0;
                sizes[i] = 0;
            }
        }

        (this.sparkGeometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
        (this.sparkGeometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
        (this.sparkGeometry.attributes.size as THREE.BufferAttribute).needsUpdate = true;


        
        for (let i = this.smokeParticles.length - 1; i >= 0; i--) {
            const sp = this.smokeParticles[i];
            sp.life += dt;
            if (sp.life >= sp.maxLife) {
                this.scene.remove(sp.mesh);
                sp.mesh.geometry.dispose();
                (sp.mesh.material as THREE.Material).dispose();
                this.smokeParticles.splice(i, 1);
                continue;
            }

            
            sp.velocity.x += (Math.random() - 0.5) * 0.008 * dt;
            sp.velocity.z += (Math.random() - 0.5) * 0.008 * dt;

            
            sp.mesh.position.add(sp.velocity.clone().multiplyScalar(dt));

            
            sp.mesh.lookAt(this.camera.position);

            
            const tSmoke = sp.life / sp.maxLife;
            const a = Math.max(0, sp.baseAlpha * (1 - tSmoke));
            (sp.mesh.material as THREE.MeshBasicMaterial).opacity = a;
            (sp.mesh.material as THREE.MeshBasicMaterial).needsUpdate = true;

            
            const growth = 1 + 0.35 * tSmoke;
            sp.mesh.scale.set(growth, growth, 1);
        }

        
        for (let i = this.glitterParticles.length - 1; i >= 0; i--) {
            const gp = this.glitterParticles[i];
            gp.life += dt;
            if (gp.life >= gp.maxLife) {
                this.scene.remove(gp.mesh);
                gp.mesh.geometry.dispose();
                (gp.mesh.material as THREE.Material).dispose();
                this.glitterParticles.splice(i, 1);
                continue;
            }

            
            const vertOsc = gp.vertAmp * Math.sin(gp.phase + gp.life * gp.vertFreq);
            const vy = gp.baseFall + vertOsc; 

            
            gp.basePos.y += vy * dt;

            
            gp.basePos.x += gp.velocity.x * dt;
            gp.basePos.z += gp.velocity.z * dt;

            
            const lx = Math.sin(gp.phase + gp.life * gp.horizFreq) * gp.horizAmp;
            const lz = Math.cos(gp.phase + gp.life * gp.horizFreq) * gp.horizAmp * 0.35;

            gp.mesh.position.set(gp.basePos.x + lx, gp.basePos.y, gp.basePos.z + lz);

            
            const lifeRatio = gp.life / gp.maxLife;
            
            let flicker = 1.0 + 0.9 * Math.sin(gp.life * 40 + gp.phase);
            
            flicker = Math.max(0, flicker);
            let alpha = Math.max(0, gp.baseAlpha * (1 - lifeRatio) * flicker);
            
            alpha = Math.min(1, alpha);
            const mat = gp.mesh.material as THREE.MeshBasicMaterial;

            
            const hueOsc = gp.hueAmp * Math.sin(gp.phase + gp.life * gp.hueSpeed);
            
            const ampFade = 1 - Math.pow(lifeRatio, 1.2); 
            let hue = gp.baseHue + hueOsc * ampFade;
            
            hue = ((hue % 1) + 1) % 1;
            mat.color.setHSL(hue, gp.sat, gp.light);

            mat.opacity = alpha;
            mat.needsUpdate = true;

            const scale = 1 + 0.4 * Math.sin(gp.life * 10 + gp.phase);
            gp.mesh.scale.set(scale, scale, 1);

            
            gp.mesh.lookAt(this.camera.position);
        }
    }

    
    private easeInQuad(t: number): number {
        return t * t;
    }

    private easeOutCubic(t: number): number {
        const tt = Math.max(0, Math.min(1, t));
        return 1 - Math.pow(1 - tt, 3);
    }

    
    private processPendingGlitter(dt: number): void {
        if (!this.pendingGlitterSpawns || this.pendingGlitterSpawns.length === 0) return;

        for (let i = this.pendingGlitterSpawns.length - 1; i >= 0; i--) {
            const task = this.pendingGlitterSpawns[i];
            
            task.accum += task.spawnPerSec * dt;
            const toSpawn = Math.floor(task.accum);
            if (toSpawn > 0) {
                task.accum -= toSpawn;
                for (let s = 0; s < toSpawn && task.remaining > 0; s++) {
                    
                    
                    let spawnPos: THREE.Vector3;
                    if (task.area) {
                        const rx = task.area.x / 2;
                        const ry = task.area.y / 2;
                        const angle = Math.random() * Math.PI * 2;
                        const rr = Math.sqrt(Math.random());
                        const ax = Math.cos(angle) * rr * rx;
                        const ay = Math.sin(angle) * rr * ry;
                        const rz = (Math.random() - 0.2) * task.area.z;
                        spawnPos = task.position.clone().add(new THREE.Vector3(ax, ay + Math.abs(ry) * 0.25, rz));
                    } else {
                        const maxR = 0.02;
                        const angle = Math.random() * Math.PI * 2;
                        const r = Math.sqrt(Math.random()) * maxR;
                        const rx = Math.cos(angle) * r;
                        const ry = Math.sin(angle) * r + 0.01;
                        const rz = (Math.random() - 0.5) * 0.012;
                        spawnPos = task.position.clone().add(new THREE.Vector3(rx, ry, rz));
                    }

                    const vx = (Math.random() - 0.5) * 0.01;
                    const baseFall = - (0.02 + Math.random() * 0.03);
                    const vz = (Math.random() - 0.5) * 0.01;

                    const baseAlpha = 0.9 + Math.random() * 0.1;
                    const baseLife = 1.2 + Math.random() * 0.9;
                    const height = Math.max(0, spawnPos.y - task.position.y);
                    const lifeMultiplier = 1 + height * 6;
                    const lifeScale = 1 / 1.6; 
                    const maxLife = Math.min(baseLife * lifeMultiplier * lifeScale, 3.5 * lifeScale);

                    const size = (0.012 + Math.random() * 0.018) * 0.125;

                    const baseHue = Math.random();
                    const hueAmp = 0.6 + Math.random() * 1.0;
                    const hueSpeed = 2 + Math.random() * 6.0;
                    const sat = 0.98 + Math.random() * 0.02;
                    const light = 0.88 + Math.random() * 0.07;
                    const brightAlpha = 1.0;

                    const mat = new THREE.MeshBasicMaterial({
                        map: this.glitterTexture || undefined,
                        transparent: true,
                        opacity: brightAlpha,
                        depthWrite: false,
                        blending: THREE.AdditiveBlending,
                        color: new THREE.Color().setHSL(baseHue, sat, light),
                        side: THREE.DoubleSide
                    });
                    const geo = new THREE.PlaneGeometry(size, size);
                    const mesh = new THREE.Mesh(geo, mat);
                    mesh.position.copy(spawnPos);
                    mesh.renderOrder = 950;
                    mesh.lookAt(this.camera.position);
                    this.scene.add(mesh);

                    const horizFreq = 2 + Math.random() * 3;
                    const vertFreq = 3 + Math.random() * 4;
                    const vertAmp = 0.01 + Math.random() * 0.03;
                    this.glitterParticles.push({ mesh, basePos: spawnPos.clone(), velocity: new THREE.Vector3(vx, 0, vz), life: 0, maxLife, baseAlpha, phase: Math.random() * Math.PI * 2, horizAmp: 0.01 + Math.random() * 0.03, horizFreq, baseFall, vertAmp, vertFreq, baseHue, hueAmp, hueSpeed, sat, light, color: task.baseColor ? task.baseColor.clone() : new THREE.Color(0xffffff) });

                    task.remaining--;
                }
            }

            if (task.remaining <= 0) {
                this.pendingGlitterSpawns.splice(i, 1);
            }
        }
    }

    
    public triggerFireworks(count: number = 1): void {
        for (let i = 0; i < count; i++) {
            const delay = 300 + Math.random() * 1700; 
            const id = window.setTimeout(() => {
                this.launchProjectile();
            }, delay);
            this.pendingTimeouts.push(id);
        }
    }

    
    public setAutoSpawn(enabled: boolean): void {
        this.autoSpawn = enabled;
        if (enabled) this.scheduleNextSpawn();
    }

    
    public update(dt: number): void {
        
        if (this.autoSpawn) {
            this.spawnTimer += dt * 1000; 
            if (this.spawnTimer >= this.nextSpawnDelay) {
                this.launchProjectile();
                this.scheduleNextSpawn();
            }
        }

        
        this.updateProjectiles(dt);
        this.updateSparks(dt);

        
        this.processPendingGlitter(dt);

        
        this.updateScreenFlash(dt);
    }

    
    public dispose(): void {
        
        for (const id of this.pendingTimeouts) clearTimeout(id);
        this.pendingTimeouts = [];

        
        if (this.flashOverlayMesh) {
            try { this.scene.remove(this.flashOverlayMesh); } catch (e) {}
            try { (this.flashOverlayMesh.geometry as THREE.BufferGeometry).dispose(); } catch (e) {}
            try { (this.flashOverlayMesh.material as THREE.Material).dispose(); } catch (e) {}
            this.flashOverlayMesh = null;
        }

        for (const proj of this.projectiles) {
            this.scene.remove(proj.mesh);
            proj.mesh.geometry.dispose();
            (proj.mesh.material as THREE.Material).dispose();
            if (proj.trail) {
                this.scene.remove(proj.trail);
                proj.trail.geometry.dispose();
                (proj.trail.material as THREE.Material).dispose();
            }
        }

        
        for (const sp of this.smokeParticles) {
            this.scene.remove(sp.mesh);
            sp.mesh.geometry.dispose();
            (sp.mesh.material as THREE.Material).dispose();
        }
        this.smokeParticles = [];

        this.scene.remove(this.sparkPoints);
        this.sparkGeometry.dispose();
        this.sparkMaterial.dispose();
    }
}
