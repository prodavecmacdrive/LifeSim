import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export class FreeCamera {
    private camera: THREE.PerspectiveCamera;
    private renderer: THREE.WebGLRenderer;
    private controls: OrbitControls | null = null;
    private isEnabled: boolean = false;
    private storedPosition: THREE.Vector3 = new THREE.Vector3();
    private storedQuaternion: THREE.Quaternion = new THREE.Quaternion();

    constructor(camera: THREE.PerspectiveCamera, renderer: THREE.WebGLRenderer) {
        this.camera = camera;
        this.renderer = renderer;
    }

    public enable(): void {
        if (this.isEnabled) return;
        
        
        this.storedPosition.copy(this.camera.position);
        this.storedQuaternion.copy(this.camera.quaternion);

        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.05;
        this.controls.screenSpacePanning = true;
        
        
        this.controls.minDistance = 0.1;
        this.controls.maxDistance = 1000;

        this.isEnabled = true;
    }

    public disable(): void {
        if (!this.isEnabled) return;

        if (this.controls) {
            this.controls.dispose();
            this.controls = null;
        }

        
        
        

        this.isEnabled = false;
    }

    public toggle(): void {
        if (this.isEnabled) {
            this.disable();
        } else {
            this.enable();
        }
    }

    public update(): void {
        if (this.isEnabled && this.controls) {
            this.controls.update();
        }
    }

    public isActive(): boolean {
        return this.isEnabled;
    }
}
