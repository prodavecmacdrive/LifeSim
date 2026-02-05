import * as THREE from 'three';

export class SceneComponent {
    constructor(public scene: THREE.Scene, public camera: THREE.PerspectiveCamera, public renderer: THREE.WebGLRenderer) {}
}

export class Object3DComponent {
    constructor(public object: THREE.Object3D) {}
}

export class AnimationComponent {
    public mixer: THREE.AnimationMixer;
    public actions: Map<string, THREE.AnimationAction> = new Map();
    
    constructor(root: THREE.Object3D) {
        this.mixer = new THREE.AnimationMixer(root);
    }
}

export class MannequinComponent {
    
    public parts: Map<string, Map<string, THREE.Object3D>> = new Map();
    public currentSelection: Map<string, string> = new Map();

    constructor() {
        this.parts.set('hair', new Map());
        this.parts.set('eyebrow', new Map());
        this.parts.set('glasses', new Map());
        this.parts.set('shirt', new Map());
    }
}

export enum GameStage {
    Start,
    CustomizePopup,
    Hair,
    Eyebrow,
    Glasses,
    Shirt,
    FinalReveal,
    Interval,
    End,
}

export class GameStateComponent {
    public stage: GameStage = GameStage.CustomizePopup;
    public nextStage: GameStage = GameStage.End;
    public stageTimer: number = 0;
    public totalTime: number = 0;
    public timeLimit: number = 30;
    public isGameOver: boolean = false;
    public levelCompleted: boolean = false; 
    public finalSceneInitialized: boolean = false;
    public mirrorSpawned: boolean = false;
    public finalSpawnScheduled: boolean = false;
    public finalSpawnDelay: number = 0.3;
    public finalCamDoneTimer: number = 0;
    public glassesPausePending: boolean = false;
    public glassesPauseTimer: number = 0;
    public glassesPauseDuration: number = 1.0;
    public finalFireworksStarted: boolean = false;
}

export class CameraControllerComponent {
    public originalPos: THREE.Vector3 = new THREE.Vector3(0, 5, 10);
    public targetPos: THREE.Vector3 = new THREE.Vector3(0, 1, 3);
    public progress: number = 0;
    public mode: 'orbit' | 'zoom' | 'static' | 'free' | 'fullBody' | 'finalReveal' = 'fullBody';
    public finalStartPos: THREE.Vector3 | null = null;
    public finalStartLook: THREE.Vector3 | null = null;
    public finalStartCaptured: boolean = false;
}
