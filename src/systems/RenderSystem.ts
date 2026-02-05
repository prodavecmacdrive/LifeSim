import { System, Entity } from '../engine/ECS';
import { SceneComponent, AnimationComponent } from '../components/Components';
import { UI3DSystem } from './UI3DSystem';

export class RenderSystem extends System {
    private ui3DSystem: UI3DSystem | null = null;
    
    public setUI3DSystem(uiSystem: UI3DSystem): void {
        this.ui3DSystem = uiSystem;
    }
    
    update(dt: number, entities: Entity[]): void {
        let sceneComp: SceneComponent | undefined;

        for (const entity of entities) {
            if (entity.hasComponent(SceneComponent)) {
                sceneComp = entity.getComponent(SceneComponent);
                break;
            }
        }

        if (!sceneComp) return;

        for (const entity of entities) {
            const anim = entity.getComponent(AnimationComponent);
            if (anim) {
                anim.mixer.update(dt);
            }
        }

        sceneComp.renderer.render(sceneComp.scene, sceneComp.camera);
        
        if (this.ui3DSystem) {
            this.ui3DSystem.render();
        }
    }
}
