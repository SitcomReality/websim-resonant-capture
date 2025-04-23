export class ResourceNode {
    constructor(id, position, resources = 10) {
        this.id = id;
        this.position = position;
        this.resources = resources;
        this.maxResources = resources;
        this.radius = 15;
        this.lastUpdateTime = Date.now();
        
        // Set up regeneration timer
        this.regenerationInterval = setInterval(() => {
            if (this.resources < this.maxResources) {
                this.resources++;
            }
        }, 10000); // Regenerate one resource every 10 seconds
    }
    
    update(deltaTime) {
        // Resource regeneration is handled by the interval
    }
    
    destroy() {
        clearInterval(this.regenerationInterval);
    }
}

export class Egg {
    constructor(team, position) {
        this.team = team;
        this.position = position;
        this.carried = false;
        this.radius = 15;
        
        // Visual properties
        this.color = team === 'red' ? '#ff3d00' : '#2979ff';
    }
    
    update(deltaTime) {
        // Egg position is updated from the network state
    }
}

