import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export class SkyManager {
  private scene: THREE.Scene;
  private sun: THREE.Mesh | null = null;
  private moon: THREE.Mesh | null = null; 
  private moonLight: THREE.DirectionalLight | null = null; 
  private sunLight: THREE.DirectionalLight | null = null;
  private mainLight: THREE.DirectionalLight | null = null; 
  private ambientLight: THREE.AmbientLight | null = null;
  private clouds: THREE.Group;
  private cloudMeshes: THREE.Mesh[] = [];
  private cirrusClouds: THREE.Mesh[] = [];
  private stormClouds: THREE.Mesh[] = [];
  private isNightMode: boolean = false;
  
  private readonly LIGHT_SCALE: number = 0.5; 
  
  
  
  private sunDayPosition: THREE.Vector3 = new THREE.Vector3(-30, 98, -260);
  private sunNightPosition: THREE.Vector3 = new THREE.Vector3(-30, -50, -260); 
  
  
  private moonDayPosition: THREE.Vector3 = new THREE.Vector3(90, -50, -260); 
  private moonNightPosition: THREE.Vector3 = new THREE.Vector3(-30, 50, -260); 
  
  
  
  private mainLightDayPosition: THREE.Vector3 = new THREE.Vector3(-6, 19.6, -52); 
  private mainLightNightPosition: THREE.Vector3 = new THREE.Vector3(-6, -10, -52); 
  
  private sunTransitionProgress: number = 0;
  private sunTransitionSpeed: number = 0.8; 
  private targetNightMode: boolean = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.clouds = new THREE.Group();
  }

  public create(): void {
    this.createAmbientLight();
    this.createSun();
    this.createMoon();
    this.createMainLight();
    this.createClouds();
    this.createCirrusClouds();
    this.createStormClouds();
  }

  private createAmbientLight(): void {
    
    this.ambientLight = new THREE.AmbientLight(0xffffff, 1.32 * this.LIGHT_SCALE); 
    this.scene.add(this.ambientLight);
    
  }

  private createSun(): void {
    
    const sunGeometry = new THREE.SphereGeometry(22.4, 32, 32);
    const sunMaterial = new THREE.MeshStandardMaterial({ 
      color: 0xffff00,
      emissive: 0xffaa00,
      emissiveIntensity: 2.0, 
      roughness: 0.0,
      metalness: 0.0
    });
    
    this.sun = new THREE.Mesh(sunGeometry, sunMaterial);
    
    
    this.sun.position.copy(this.sunDayPosition);
    
    this.scene.add(this.sun);
    
    
    this.sunLight = new THREE.DirectionalLight(0xfff4e6, 1.32 * this.LIGHT_SCALE); 
    this.sunLight.position.copy(this.sun.position);
    this.sunLight.target.position.set(0, 0, 0); 
    
    
    this.sunLight.castShadow = false;
    
    
    this.sunLight.shadow.mapSize.width = 4096;
    this.sunLight.shadow.mapSize.height = 4096;
    this.sunLight.shadow.camera.near = 0.5;
    this.sunLight.shadow.camera.far = 100;
    
    
    const shadowSize = 60;
    this.sunLight.shadow.camera.left = -shadowSize;
    this.sunLight.shadow.camera.right = shadowSize;
    this.sunLight.shadow.camera.top = shadowSize;
    this.sunLight.shadow.camera.bottom = -shadowSize;
    
    
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);
    
  }

  private createMoon(): void {
    
    const moonGeometry = new THREE.SphereGeometry(18, 32, 32); 
    const moonMaterial = new THREE.MeshStandardMaterial({ 
      color: 0xccccee, 
      emissive: 0x6666aa,
      emissiveIntensity: 0.5,
      roughness: 0.8,
      metalness: 0.1
    });
    
    this.moon = new THREE.Mesh(moonGeometry, moonMaterial);
    
    
    this.moon.position.copy(this.moonDayPosition);
    
    this.scene.add(this.moon);
    
    
    this.moonLight = new THREE.DirectionalLight(0xaaddff, 0); 
    this.moonLight.position.copy(this.moon.position);
    this.moonLight.target.position.set(0, 0, 0); 
    
    
    this.moonLight.castShadow = false;
    
    
    this.moonLight.shadow.mapSize.width = 2048;
    this.moonLight.shadow.mapSize.height = 2048;
    this.moonLight.shadow.camera.near = 0.5;
    this.moonLight.shadow.camera.far = 400;
    
    
    const shadowSize = 50;
    this.moonLight.shadow.camera.left = -shadowSize;
    this.moonLight.shadow.camera.right = shadowSize;
    this.moonLight.shadow.camera.top = shadowSize;
    this.moonLight.shadow.camera.bottom = -shadowSize;
    
    
    this.moonLight.shadow.bias = -0.0005;
    this.moonLight.shadow.normalBias = 0.02;
    
    this.scene.add(this.moonLight);
    this.scene.add(this.moonLight.target);
    
  }

  private createMainLight(): void {
    
    
    
    
    
    const lightPosition = this.mainLightDayPosition.clone();
    
    this.mainLight = new THREE.DirectionalLight(0xffffff, 5.5 * this.LIGHT_SCALE); 
    this.mainLight.position.copy(lightPosition);
    this.mainLight.target.position.set(0, 0, 0); 
    
    
    this.mainLight.castShadow = false;
    
    
    this.mainLight.shadow.mapSize.width = 4096;  
    this.mainLight.shadow.mapSize.height = 4096;
    this.mainLight.shadow.camera.near = 1;
    this.mainLight.shadow.camera.far = 100;
    
    
    const shadowSize = 30; 
    this.mainLight.shadow.camera.left = -shadowSize;
    this.mainLight.shadow.camera.right = shadowSize;
    this.mainLight.shadow.camera.top = shadowSize;
    this.mainLight.shadow.camera.bottom = -shadowSize;
    
    
    this.mainLight.shadow.bias = -0.0005;
    this.mainLight.shadow.normalBias = 0.02;
    this.mainLight.shadow.radius = 1; 
    
    this.scene.add(this.mainLight);
    this.scene.add(this.mainLight.target);
    
  }

  private createClouds(): void {
    
    
    const cloudPositions = [
      
      { x: 0, y: 64, z: -100, scale: 6.0 },  
      { x: -20, y: 56, z: -130, scale: 5.5 },  
      
      
      { x: 40, y: 72, z: -120, scale: 4.0 },  
      { x: 60, y: 83.2, z: -140, scale: 5.5 },  
      { x: 55, y: 64, z: -105, scale: 6.0 },   
      
      
      { x: 110, y: 67.2, z: -95, scale: 4.5 },  
      { x: 130, y: 80, z: -115, scale: 6.5 },   
      { x: 140, y: 64, z: -135, scale: 4.75 }   
    ];

    cloudPositions.forEach((pos, index) => {
      const cloud = this.createCloud();
      cloud.position.set(pos.x, pos.y, pos.z);
      cloud.scale.setScalar(pos.scale);
      
      
      cloud.castShadow = false;
      cloud.receiveShadow = false;
      
      this.clouds.add(cloud);
      this.cloudMeshes.push(cloud);
    });

    this.scene.add(this.clouds);
    
    
    this.cloneCloudsInRing();
  }

  private cloneCloudsInRing(): void {
    
    const originalClouds = [...this.cloudMeshes, ...this.cirrusClouds];
    const clonedClouds: THREE.Mesh[] = [];
    
    originalClouds.forEach((cloud) => {
      
      const originalPos = cloud.position.clone();
      
      
      const radius = Math.sqrt(originalPos.x * originalPos.x + originalPos.z * originalPos.z);
      
      
      const originalAngle = Math.atan2(originalPos.z, originalPos.x);
      
      
      const angles = [Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
      
      angles.forEach((angleOffset) => {
        const newAngle = originalAngle + angleOffset;
        
        
        const newX = radius * Math.cos(newAngle);
        const newZ = radius * Math.sin(newAngle);
        
        
        const clonedCloud = cloud.clone();
        clonedCloud.position.set(newX, originalPos.y, newZ);
        
        
        clonedCloud.rotation.y = cloud.rotation.y + angleOffset;
        
        this.clouds.add(clonedCloud);
        clonedClouds.push(clonedCloud);
      });
    });
    
    
    clonedClouds.forEach((cloud) => {
      
      const material = cloud.material as THREE.MeshBasicMaterial;
      if (material.opacity === 0.6) {
        this.cirrusClouds.push(cloud);
      } else if (material.color.getHex() === 0xe8e8e8) {
        this.stormClouds.push(cloud);
      } else {
        this.cloudMeshes.push(cloud);
      }
    });
    
  }

  private createCloud(): THREE.Mesh {
    
    const cloudGeometry = new THREE.BufferGeometry();
    const cloudMaterial = new THREE.MeshBasicMaterial({ 
      color: 0xffffff,
      transparent: true,
      opacity: 0.8
    });

    
    const sphereGeometries: THREE.SphereGeometry[] = [];
    
    
    const positions = [
      { x: 0, y: 0, z: 0, radius: 3 },
      { x: 2.5, y: 0.5, z: 0, radius: 2.5 },
      { x: -2.5, y: 0.3, z: 0, radius: 2.3 },
      { x: 1, y: 1.5, z: 0, radius: 2 },
      { x: -1.5, y: 1.2, z: 0, radius: 1.8 },
      { x: 0, y: -0.5, z: 0.5, radius: 2.2 },
      
      { x: 3.5, y: -0.3, z: 0, radius: 2.1 },
      { x: -3.2, y: -0.5, z: 0, radius: 2.0 },
      { x: 0.5, y: 2.0, z: 0.3, radius: 1.5 },
      { x: -2.0, y: 1.8, z: -0.2, radius: 1.6 },
      { x: 1.8, y: -0.8, z: 0.5, radius: 1.9 },
      { x: -1.0, y: -0.7, z: -0.3, radius: 1.7 }
    ];

    positions.forEach(pos => {
      const sphere = new THREE.SphereGeometry(pos.radius, 8, 8); 
      sphere.translate(pos.x, pos.y, pos.z);
      sphereGeometries.push(sphere);
    });

    
    const mergedGeometry = BufferGeometryUtils.mergeGeometries(sphereGeometries);
    
    const cloud = new THREE.Mesh(mergedGeometry, cloudMaterial);
    
    return cloud;
  }

  private createCirrusClouds(): void {
    
    
    
    
    const cirrusPositions = [
      { x: -60, y: 32.14, z: -220, scale: 1.5, rotation: 0.1 },
      { x: -20, y: 34.29, z: -240, scale: 1.3, rotation: -0.05 },
      { x: 60, y: 35.71, z: -230, scale: 1.6, rotation: 0 },
      { x: 140, y: 33.57, z: -210, scale: 1.4, rotation: -0.1 },
      { x: 180, y: 34.29, z: -250, scale: 1.7, rotation: 0.08 },
      { x: -40, y: 31.43, z: -270, scale: 1.4, rotation: 0.12 },
      { x: 160, y: 33, z: -235, scale: 1.55, rotation: -0.15 }
    ];

    cirrusPositions.forEach((pos) => {
      const cirrus = this.createCirrusCloud();
      cirrus.position.set(pos.x, pos.y, pos.z);
      cirrus.scale.set(pos.scale * 1.5, pos.scale * 0.3, pos.scale); 
      cirrus.rotation.y = pos.rotation; 
      
      this.clouds.add(cirrus);
      this.cirrusClouds.push(cirrus);
    });

  }

  private createCirrusCloud(): THREE.Mesh {
    
    const cirrusGeometry = new THREE.BufferGeometry();
    const cirrusMaterial = new THREE.MeshBasicMaterial({ 
      color: 0xffffff,
      transparent: true,
      opacity: 0.6, 
      side: THREE.DoubleSide
    });

    
    const ellipsoidGeometries: THREE.SphereGeometry[] = [];
    
    
    const positions = [
      { x: 0, y: 0, z: 0, sx: 8, sy: 0.4, sz: 1 },
      { x: 6, y: 0.2, z: 0.3, sx: 5, sy: 0.3, sz: 0.8 },
      { x: -6, y: -0.1, z: -0.2, sx: 5, sy: 0.35, sz: 0.9 },
      { x: 10, y: 0.1, z: 0, sx: 3, sy: 0.25, sz: 0.7 },
      { x: -9, y: 0.15, z: 0.1, sx: 3.5, sy: 0.28, sz: 0.75 },
      { x: 3, y: -0.2, z: 0.5, sx: 4, sy: 0.3, sz: 0.6 },
      { x: -3, y: 0.25, z: -0.3, sx: 4.5, sy: 0.32, sz: 0.65 }
    ];

    positions.forEach(pos => {
      const sphere = new THREE.SphereGeometry(1, 8, 8);
      sphere.scale(pos.sx, pos.sy, pos.sz); 
      sphere.translate(pos.x, pos.y, pos.z);
      ellipsoidGeometries.push(sphere);
    });

    
    const mergedGeometry = BufferGeometryUtils.mergeGeometries(ellipsoidGeometries);
    
    const cirrus = new THREE.Mesh(mergedGeometry, cirrusMaterial);
    
    return cirrus;
  }

  private createStormClouds(): void {
    
    
    
    const stormPositions = [
      { x: -140, y: 90, z: -180, scale: 9.0 }, 
      { x: 240, y: 85, z: -200, scale: 8.4 }   
      
    ];

    stormPositions.forEach((pos) => {
      const storm = this.createStormCloud();
      storm.position.set(pos.x, pos.y, pos.z);
      storm.scale.setScalar(pos.scale);
      
      
      storm.castShadow = false;
      storm.receiveShadow = false;
      
      this.clouds.add(storm);
      this.stormClouds.push(storm);
    });

  }

  private createStormCloud(): THREE.Mesh {
    
    
    const stormMaterial = new THREE.MeshBasicMaterial({ 
      color: 0xe8e8e8, 
      transparent: true,
      opacity: 0.85
    });

    const sphereGeometries: THREE.SphereGeometry[] = [];
    
    
    
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2;
      const radius = 8 + Math.random() * 4;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const sphere = new THREE.SphereGeometry(3 + Math.random() * 2, 8, 8); 
      sphere.translate(x, -2, z);
      sphereGeometries.push(sphere);
    }

    
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2 + 0.15;
      const radius = 6 + Math.random() * 3;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const sphere = new THREE.SphereGeometry(3.5 + Math.random() * 1.5, 8, 8);
      sphere.translate(x, 2, z);
      sphereGeometries.push(sphere);
    }

    
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2;
      const radius = 5 + Math.random() * 2.5;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const sphere = new THREE.SphereGeometry(3 + Math.random() * 1.8, 8, 8);
      sphere.translate(x, 6, z);
      sphereGeometries.push(sphere);
    }

    
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2 + 0.1;
      const radius = 4 + Math.random() * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const sphere = new THREE.SphereGeometry(2.5 + Math.random() * 1.5, 8, 8);
      sphere.translate(x, 10, z);
      sphereGeometries.push(sphere);
    }

    
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2;
      const radius = 6 + Math.random() * 3; 
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const sphere = new THREE.SphereGeometry(2 + Math.random() * 1.2, 8, 8);
      sphere.translate(x, 14, z);
      sphereGeometries.push(sphere);
    }

    
    const mergedGeometry = BufferGeometryUtils.mergeGeometries(sphereGeometries);
    
    const storm = new THREE.Mesh(mergedGeometry, stormMaterial);
    
    return storm;
  }

  public update(delta: number): void {
    
    this.cloudMeshes.forEach((cloud, index) => {
      
      const driftSpeed = (0.3 + (index % 3) * 0.1) * 5;
      cloud.position.x += driftSpeed * delta;

      
      if (cloud.position.x > 300) {
        cloud.position.x = -300;
      }
    });

    
    this.cirrusClouds.forEach((cirrus, index) => {
      
      const driftSpeed = (0.08 + (index % 3) * 0.02) * 5;
      cirrus.position.x += driftSpeed * delta;

      
      if (cirrus.position.x > 400) {
        cirrus.position.x = -400;
      }
    });

    
    this.stormClouds.forEach((storm, index) => {
      
      const driftSpeed = (0.05 + (index % 2) * 0.02) * 5;
      storm.position.x += driftSpeed * delta;

      
      if (storm.position.x > 220) {
        storm.position.x = -220;
      }
    });

    
    this.updateSunTransition(delta);
  }

  private updateSunTransition(delta: number): void {
    if (!this.sun || !this.sunLight || !this.moon) return;

    
    const targetProgress = this.targetNightMode ? 1 : 0;
    
    
    if (this.sunTransitionProgress !== targetProgress) {
      const direction = targetProgress > this.sunTransitionProgress ? 1 : -1;
      this.sunTransitionProgress += direction * this.sunTransitionSpeed * delta;
      
      
      this.sunTransitionProgress = Math.max(0, Math.min(1, this.sunTransitionProgress));
      
      
      const t = this.sunTransitionProgress;
      const easedT = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; 
      
      
      this.sun.position.lerpVectors(this.sunDayPosition, this.sunNightPosition, easedT);
      this.sunLight.position.copy(this.sun.position);
      
      
      this.moon.position.lerpVectors(this.moonDayPosition, this.moonNightPosition, easedT);
      
      
      if (this.moonLight) {
        this.moonLight.position.copy(this.moon.position);
        
        if (t > 0.3) {
          const nightT = (t - 0.3) / 0.7; 
          this.moonLight.intensity = nightT * 0.836 * this.LIGHT_SCALE; 
        } else {
          this.moonLight.intensity = 0; 
        }
      }
      
      
      if (this.mainLight) {
        this.mainLight.position.lerpVectors(this.mainLightDayPosition, this.mainLightNightPosition, easedT);
      }
      
      
      const material = this.sun.material as THREE.MeshStandardMaterial;
      
      if (t < 0.5) {
        
        const sunsetT = t * 2; 
        material.color.lerpColors(
          new THREE.Color(0xffff00), 
          new THREE.Color(0xff6600), 
          sunsetT
        );
        material.emissive.lerpColors(
          new THREE.Color(0xffaa00),
          new THREE.Color(0xff4400),
          sunsetT
        );
        material.emissiveIntensity = 2.0 - sunsetT * 0.5;
      } else {
        
        const nightT = (t - 0.5) * 2; 
        material.color.lerpColors(
          new THREE.Color(0xff6600), 
          new THREE.Color(0xff4400), 
          nightT
        );
        material.emissive.lerpColors(
          new THREE.Color(0xff4400),
          new THREE.Color(0x441100),
          nightT
        );
        material.emissiveIntensity = 1.5 - nightT * 1.3; 
      }
      
      
      const moonMaterial = this.moon.material as THREE.MeshStandardMaterial;
      moonMaterial.emissiveIntensity = t * 0.8; 
      
      
      if (this.sunLight) {
        this.sunLight.intensity = (1.32 - t * 1.188) * this.LIGHT_SCALE; 
        const dayColor = new THREE.Color(0xfff4e6);
        const nightColor = new THREE.Color(0xaaddff);
        this.sunLight.color.lerpColors(dayColor, nightColor, t);
      }
      
      if (this.mainLight) {
        this.mainLight.intensity = (5.5 - t * 4.4) * this.LIGHT_SCALE; 
        const dayColor = new THREE.Color(0xffffff);
        const nightColor = new THREE.Color(0xaaddff);
        this.mainLight.color.lerpColors(dayColor, nightColor, t);
      }
      
      if (this.ambientLight) {
        this.ambientLight.intensity = (1.32 - t * 0.99) * this.LIGHT_SCALE; 
        const dayColor = new THREE.Color(0xffffff);
        const nightColor = new THREE.Color(0x8899bb);
        this.ambientLight.color.lerpColors(dayColor, nightColor, t);
      }
      
      
      this.cloudMeshes.forEach(cloud => {
        const material = cloud.material as THREE.MeshBasicMaterial;
        const dayColor = new THREE.Color(0xffffff);
        const nightColor = new THREE.Color(0x555566);
        material.color.lerpColors(dayColor, nightColor, t);
        material.opacity = 0.8 - t * 0.2; 
      });
      
      this.cirrusClouds.forEach(cirrus => {
        const material = cirrus.material as THREE.MeshBasicMaterial;
        const dayColor = new THREE.Color(0xffffff);
        const nightColor = new THREE.Color(0x444455);
        material.color.lerpColors(dayColor, nightColor, t);
        material.opacity = 0.6 - t * 0.2; 
      });
      
      this.stormClouds.forEach(storm => {
        const material = storm.material as THREE.MeshBasicMaterial;
        const dayColor = new THREE.Color(0xe8e8e8);
        const nightColor = new THREE.Color(0x333344);
        material.color.lerpColors(dayColor, nightColor, t);
        material.opacity = 0.85 - t * 0.15; 
      });
    }
  }

  public setNightMode(isNight: boolean): void {
    this.targetNightMode = isNight;
    this.isNightMode = isNight;
  }

  public getSunTransitionProgress(): number {
    return this.sunTransitionProgress;
  }

  public dispose(): void {
    if (this.moon) {
      this.scene.remove(this.moon);
      this.moon.geometry.dispose();
      (this.moon.material as THREE.Material).dispose();
    }

    if (this.moonLight) {
      this.scene.remove(this.moonLight);
      this.scene.remove(this.moonLight.target);
      this.moonLight.dispose();
    }

    if (this.sunLight) {
      this.scene.remove(this.sunLight);
      this.scene.remove(this.sunLight.target);
      this.sunLight.dispose();
    }

    if (this.mainLight) {
      this.scene.remove(this.mainLight);
      this.scene.remove(this.mainLight.target);
      this.mainLight.dispose();
    }

    if (this.ambientLight) {
      this.scene.remove(this.ambientLight);
      this.ambientLight.dispose();
    }

    this.cloudMeshes.forEach(cloud => {
      cloud.geometry.dispose();
      (cloud.material as THREE.Material).dispose();
    });

    this.cirrusClouds.forEach(cirrus => {
      cirrus.geometry.dispose();
      (cirrus.material as THREE.Material).dispose();
    });

    this.stormClouds.forEach(storm => {
      storm.geometry.dispose();
      (storm.material as THREE.Material).dispose();
    });
    
    this.scene.remove(this.clouds);
    this.cloudMeshes = [];
    this.cirrusClouds = [];
    this.stormClouds = [];
  }
}
