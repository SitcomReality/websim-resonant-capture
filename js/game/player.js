export class Player {
    constructor(id, team, position, username) {
        this.id = id;
        this.team = team;
        this.position = position;
        this.username = username;
        this.hasEgg = false;
        this.isUsingAegis = false;
        this.radius = 20;
        
        // Visual properties
        this.color = team === 'red' ? '#ff5252' : '#4fc3f7';
    }
    
    update(deltaTime) {
        // Player logic is handled in game.js
    }
}

