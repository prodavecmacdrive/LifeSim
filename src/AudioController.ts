import * as THREE from 'three';

export class AudioController {
    private listener: THREE.AudioListener;
    private loader: THREE.AudioLoader;
    private sounds: Map<string, AudioBuffer> = new Map();
    private camera: THREE.Camera;
    private music: THREE.Audio | null = null;

    constructor(camera: THREE.Camera) {
        this.camera = camera;
        this.listener = new THREE.AudioListener();
        this.camera.add(this.listener);
        this.loader = new THREE.AudioLoader();
    }

    public preload(): Promise<void> {
        const soundFiles: {[key: string]: string} = {
            'click': require('assets/sounds/click.m4a'),
            'smoke': require('assets/sounds/smoke.m4a'),
            'glitter': require('assets/sounds/glitter.m4a'),
            'plaska_in': require('assets/sounds/plaska_in.m4a'),
            'plaska_out': require('assets/sounds/plaska_out.m4a'),
            'cam_in': require('assets/sounds/cam_in.m4a'),
            'cam_out': require('assets/sounds/cam_out.m4a'),
            'firework1': require('assets/sounds/firework1.m4a'),
            'firework2': require('assets/sounds/firework2.m4a'),
            'firework3': require('assets/sounds/firework3.m4a'),
            'firework4': require('assets/sounds/firework4.m4a'),
            'music': require('assets/sounds/music.m4a'),
        };

        const promises: Promise<void>[] = [];
        for (const [name, url] of Object.entries(soundFiles)) {
            const p = new Promise<void>((resolve) => {
                this.loader.load(url, (buffer) => {
                    this.sounds.set(name, buffer);
                    resolve();
                }, undefined, (err) => { resolve(); });
            });
            promises.push(p);
        }
        return Promise.all(promises).then(() => undefined);
    }

    private activeSounds: Map<string, THREE.Audio> = new Map();

    
    private pendingTimeouts: number[] = [];

    public play(name: string, volume: number = 1.0): void {
        const buffer = this.sounds.get(name);
        if (!buffer) return;
        
        if (this.listener.context.state === 'suspended') {
            this.listener.context.resume();
        }

        const sound = new THREE.Audio(this.listener);
        sound.setBuffer(buffer);
        sound.setVolume(volume);
        sound.play();

        
        try {
            this.activeSounds.set(name, sound);
            
            const dur = (buffer.duration && buffer.duration > 0) ? buffer.duration * 1000 : 1500;
            const id = window.setTimeout(() => {
                const cur = this.activeSounds.get(name);
                if (cur === sound) this.activeSounds.delete(name);
            }, dur + 100);
            this.pendingTimeouts.push(id);
        } catch (e) {
            
        }
    }

    
    public playIfStopped(name: string, volume: number = 1.0): boolean {
        const existing = this.activeSounds.get(name);
        if (existing && (existing as any).isPlaying) return false;
        this.play(name, volume);
        return true;
    }
    
    public playRandomFirework(): void {
        const id = Math.floor(Math.random() * 4) + 1;
        this.play(`firework${id}`, 0.6); 
    }

    public playMusic(volume: number = 0.28): void {
        if (this.music && this.music.isPlaying) return;

        const buffer = this.sounds.get('music');
        if (!buffer) {
            const id = window.setTimeout(() => this.playMusic(volume), 500);
            this.pendingTimeouts.push(id);
            return;
        }

        if (this.listener.context.state === 'suspended') {
            this.listener.context.resume().catch(() => {});
        }

        this.music = new THREE.Audio(this.listener);
        this.music.setBuffer(buffer);
        this.music.setLoop(true);
        this.music.setVolume(volume);
        this.music.play();
    }

    public setMasterVolume(val: number): void {
        this.listener.setMasterVolume(val);
    }

    public dispose(): void {
        try {
            if (this.music) {
                try { this.music.stop(); } catch (e) {}
                this.music = null;
            }
            
            this.activeSounds.forEach(s => { try { s.stop(); } catch (e) {} });
            this.activeSounds.clear();
            
            for (const id of this.pendingTimeouts) {
                try { clearTimeout(id); } catch (e) {}
            }
            this.pendingTimeouts = [];
            
            try { this.camera.remove(this.listener); } catch (e) {}
            
            this.sounds.clear();
        } catch (e) {}
    }
}
