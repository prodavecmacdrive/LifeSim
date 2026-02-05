import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import type { SceneComponent } from '../components/Components';

export interface MirrorParts {
    group: THREE.Group;
    mirror: THREE.Object3D;
    frame?: THREE.Object3D;
    overlay?: THREE.Object3D;
    light?: THREE.Light;
    base?: THREE.Object3D;
}

export class Mirror {
    static create(sceneComp: SceneComponent, width = 1.6, height = 2.4): MirrorParts {
        const mirrorWidth = width;
        const mirrorHeight = height;
        const raise = 0.12; 

        const group = new THREE.Group();

        const mirrorGeo = new THREE.PlaneGeometry(mirrorWidth, mirrorHeight);
        const mirror = new Reflector(mirrorGeo, {
            clipBias: 0.003,
            textureWidth: Math.floor(window.innerWidth * window.devicePixelRatio),
            textureHeight: Math.floor(window.innerHeight * window.devicePixelRatio),
            color: 0x7f7f7f
        });

        mirror.position.set(0, mirrorHeight / 2, 1.8);
        mirror.rotation.y = Math.PI;
        mirror.scale.set(1, 1, 1);
        const mirrorMat: any = (mirror as any).material;
        if (mirrorMat) { mirrorMat.transparent = true; mirrorMat.opacity = 0; mirrorMat.needsUpdate = true; }
        
        mirror.traverse((c: any) => { if ((c as any).isMesh) { (c as any).castShadow = false; (c as any).receiveShadow = false; } });
        group.add(mirror);

        
        const frameGroup = new THREE.Group();
        const frameThickness = 0.08;
        const frameDepth = 0.05;
        const frameMat = new THREE.MeshStandardMaterial({ color: 0xc9a86c, roughness: 0.3, metalness: 0.7 });

        const topGeo = new THREE.BoxGeometry(mirrorWidth + frameThickness * 2, frameThickness, frameDepth);
        const topFrame = new THREE.Mesh(topGeo, frameMat);
        topFrame.position.set(0, mirrorHeight + frameThickness / 2, mirror.position.z + 0.01);
        frameGroup.add(topFrame);

        const bottomFrame = new THREE.Mesh(topGeo, frameMat);
        bottomFrame.position.set(0, frameThickness / 2, mirror.position.z + 0.01);
        frameGroup.add(bottomFrame);

        const sideGeo = new THREE.BoxGeometry(frameThickness, mirrorHeight, frameDepth);
        const leftFrame = new THREE.Mesh(sideGeo, frameMat);
        leftFrame.position.set(-mirrorWidth / 2 - frameThickness / 2, mirrorHeight / 2 + frameThickness, mirror.position.z + 0.01);
        frameGroup.add(leftFrame);

        const rightFrame = new THREE.Mesh(sideGeo, frameMat);
        rightFrame.position.set(mirrorWidth / 2 + frameThickness / 2, mirrorHeight / 2 + frameThickness, mirror.position.z + 0.01);
        frameGroup.add(rightFrame);

        
        frameGroup.traverse((c: any) => { if (c.material) { c.material.transparent = true; c.material.opacity = 0; c.material.needsUpdate = true; } });
        
        frameGroup.traverse((c: any) => { if ((c as any).isMesh) { (c as any).castShadow = false; (c as any).receiveShadow = false; } });
        group.add(frameGroup);

        
        const overlayGeo = new THREE.PlaneGeometry(mirrorWidth, mirrorHeight);
        const overlayMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1, depthWrite: false });
        const overlay = new THREE.Mesh(overlayGeo, overlayMat);
        overlay.position.copy(mirror.position);
        overlay.position.z -= 0.01;
        overlay.rotation.y = mirror.rotation.y;
        group.add(overlay);

        
        const lightColor = new THREE.Color(0xfff2d8);
        const point = new THREE.PointLight(lightColor.getHex(), 0.0, 6, 2);
        point.position.set(mirror.position.x, mirror.position.y + 0.2, mirror.position.z - 0.5);
        point.castShadow = false; 
        group.add(point);

        
        const baseRadius = Math.max(mirrorWidth * 0.6, 0.4);
        const baseGeo = new THREE.CylinderGeometry(baseRadius, baseRadius, 0.04, 32);
        const baseMat = new THREE.MeshStandardMaterial({ color: 0xDCC79A, roughness: 0.95, metalness: 0.0 });
        const base = new THREE.Mesh(baseGeo, baseMat);
        
        base.position.set(mirror.position.x, -0.02, mirror.position.z);
        base.receiveShadow = true;
        base.castShadow = false;
        group.add(base);

        
        group.position.y += raise;

        
        sceneComp.scene.add(group);

        
        return { group, mirror, frame: frameGroup, overlay, light: point, base };
    }
}
