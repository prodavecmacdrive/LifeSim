import { System, Entity } from '../engine/ECS';
import { MannequinComponent } from '../components/Components';

export class MannequinSystem extends System {
    update(dt: number, entities: Entity[]): void {
        for (const entity of entities) {
            const mannequin = entity.getComponent(MannequinComponent);
            if (!mannequin) continue;

            mannequin.parts.forEach((partMap, category) => {
                if (category === 'shirt') return; 

                const selectedId = mannequin.currentSelection.get(category);
                
                partMap.forEach((object, id) => {
                   if (id === selectedId) {
                       if (!object.visible) {
                           object.visible = true;
                       }
                   } else {
                       if (object.visible) {
                           object.visible = false;
                       }
                   }
                });
            });
        }
    }
}
