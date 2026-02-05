export type ComponentClass<T> = new (...args: any[]) => T;

export class Entity {
    public id: number;
    public components: Map<string, any> = new Map();

    constructor(id: number) {
        this.id = id;
    }

    addComponent<T>(component: T): void {
        
        this.components.set(component.constructor.name, component);
    }

    getComponent<T>(componentClass: ComponentClass<T>): T | undefined {
        return this.components.get(componentClass.name);
    }
    
    hasComponent<T>(componentClass: ComponentClass<T>): boolean {
        return this.components.has(componentClass.name);
    }

    removeComponent<T>(componentClass: ComponentClass<T>): void {
        this.components.delete(componentClass.name);
    }
}

export abstract class System {
    public abstract update(deltaTime: number, entities: Entity[]): void;
}

export class World {
    private entities: Entity[] = [];
    private systems: System[] = [];
    private nextId = 0;

    createEntity(): Entity {
        const entity = new Entity(this.nextId++);
        this.entities.push(entity);
        return entity;
    }

    addSystem(system: System): void {
        this.systems.push(system);
    }

    update(deltaTime: number): void {
        for (const system of this.systems) {
            system.update(deltaTime, this.entities);
        }
    }
    
    getEntities(): Entity[] {
        return this.entities;
    }
}
