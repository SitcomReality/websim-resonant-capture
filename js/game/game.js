import { Player } from './player.js';
import { Map } from './map.js';
import { ResourceNode } from './entities.js';
import { Egg } from './entities.js';
import { Renderer } from '../graphics/renderer.js';
import { Physics } from '../physics/physics.js';

export class Game {
    constructor(network) {
        this.network = network;
        this.renderer = new Renderer();
        this.physics = new Physics();
        this.map = new Map();
        this.player = null;
        this.otherPlayers = {};
        this.resourceNodes = {};
        this.eggs = {};
        
        this.gameRunning = false;
        this.lastUpdateTime = 0;
        
        // Control states
        this.keys = {
            up: false,
            down: false,
            left: false,
            right: false,
            shift: false,
            space: false
        };
    }
    
    initialize() {
        // Create game world container
        const container = document.getElementById('game-world');
        this.renderer.initialize(container);
        
        // Setup input handlers
        this.setupInputHandlers();
        
        // Initialize map
        this.initializeMap();
        
        // Create local player
        this.initializePlayer();
        
        // Set up UI callbacks
        this.bindUICallbacks();
        
        // Start game loop
        this.gameRunning = true;
        window.requestAnimationFrame(this.gameLoop.bind(this));
    }
    
    initializeMap() {
        const mapData = this.network.roomState.mapData || this.map.getDefaultMap();
        
        // Initialize resource nodes from map data
        if (mapData.resourceNodes) {
            Object.entries(mapData.resourceNodes).forEach(([id, nodeData]) => {
                this.resourceNodes[id] = new ResourceNode(id, nodeData.position, nodeData.resourceAmount);
                this.renderer.addResourceNode(this.resourceNodes[id]);
            });
        }
        
        // Add map boundaries and obstacles
        this.map.initialize(mapData);
        this.physics.setMapBounds(this.map.bounds);
        this.physics.setObstacles(this.map.obstacles);
        
        // Add map elements to renderer
        this.renderer.setMap(this.map);
        
        // Initialize eggs
        this.initializeEggs();
    }
    
    initializeEggs() {
        // Create red team egg
        const redEggState = this.network.roomState.redEggState || {
            position: this.map.getRedEggPosition(),
            carried: false,
            carriedBy: null
        };
        
        this.eggs.red = new Egg('red', redEggState.position);
        this.renderer.addEgg(this.eggs.red);
        
        // Create blue team egg
        const blueEggState = this.network.roomState.blueEggState || {
            position: this.map.getBlueEggPosition(),
            carried: false,
            carriedBy: null
        };
        
        this.eggs.blue = new Egg('blue', blueEggState.position);
        this.renderer.addEgg(this.eggs.blue);
        
        // Initialize room state for eggs if needed
        if (!this.network.roomState.redEggState) {
            this.network.updateRoomState({
                redEggState: redEggState,
                blueEggState: blueEggState
            });
        }
    }
    
    initializePlayer() {
        const team = this.network.presence[this.network.clientId]?.team;
        if (!team) {
            console.error('Player has no team!');
            return;
        }
        
        // Get spawn position for team
        const spawnPosition = team === 'red' ? this.map.getRedSpawnPosition() : this.map.getBlueSpawnPosition();
        
        // Create player
        this.player = new Player(
            this.network.clientId,
            team,
            spawnPosition,
            this.network.peers[this.network.clientId].username
        );
        
        // Add player to renderer
        this.renderer.addPlayer(this.player);
        
        // Update presence with initial position
        this.network.updatePresence({
            position: spawnPosition,
            velocity: { x: 0, y: 0 },
            energy: 100,
            resources: 0,
            hasEgg: false,
            isUsingAegis: false
        });
    }
    
    setupInputHandlers() {
        // Keyboard input
        window.addEventListener('keydown', (e) => {
            switch (e.key.toLowerCase()) {
                case 'w':
                case 'arrowup':
                    this.keys.up = true;
                    break;
                case 's':
                case 'arrowdown':
                    this.keys.down = true;
                    break;
                case 'a':
                case 'arrowleft':
                    this.keys.left = true;
                    break;
                case 'd':
                case 'arrowright':
                    this.keys.right = true;
                    break;
                case 'shift':
                    this.keys.shift = true;
                    this.useInfusedBurst();
                    break;
                case ' ':
                    this.keys.space = true;
                    this.useResonanceAegis();
                    break;
            }
        });
        
        window.addEventListener('keyup', (e) => {
            switch (e.key.toLowerCase()) {
                case 'w':
                case 'arrowup':
                    this.keys.up = false;
                    break;
                case 's':
                case 'arrowdown':
                    this.keys.down = false;
                    break;
                case 'a':
                case 'arrowleft':
                    this.keys.left = false;
                    break;
                case 'd':
                case 'arrowright':
                    this.keys.right = false;
                    break;
                case 'shift':
                    this.keys.shift = false;
                    break;
                case ' ':
                    this.keys.space = false;
                    // Stop using aegis when key is released
                    if (this.network.presence[this.network.clientId]?.isUsingAegis) {
                        this.network.updatePresence({ isUsingAegis: false });
                    }
                    break;
            }
        });
    }
    
    bindUICallbacks() {
        const ui = window.app.ui;
        ui.bindAbilityButtons(
            this.useInfusedBurst.bind(this),
            this.useResonanceAegis.bind(this)
        );
    }
    
    gameLoop(timestamp) {
        if (!this.gameRunning) return;
        
        // Calculate delta time
        const deltaTime = this.lastUpdateTime ? (timestamp - this.lastUpdateTime) / 1000 : 0.016;
        this.lastUpdateTime = timestamp;
        
        // Update game state
        this.update(deltaTime);
        
        // Render game
        this.render();
        
        // Continue game loop
        window.requestAnimationFrame(this.gameLoop.bind(this));
    }
    
    update(deltaTime) {
        if (!this.player) return;
        
        // Update player movement based on input
        this.updatePlayerMovement(deltaTime);
        
        // Update physics
        this.physics.update(deltaTime);
        
        // Check for collisions with resource nodes
        this.checkResourceNodeCollisions();
        
        // Check for egg pickups and captures
        this.checkEggInteractions();
        
        // Update other players from network data
        this.updateOtherPlayers();
        
        // Update eggs from network data
        this.updateEggs();
        
        // Energy regeneration (0.5 energy per second)
        const currentEnergy = this.network.presence[this.network.clientId]?.energy || 0;
        const resources = this.network.presence[this.network.clientId]?.resources || 0;
        
        if (currentEnergy < 100 && resources > 0) {
            // Convert 1 resource to 20 energy
            const energyToAdd = Math.min(20, 100 - currentEnergy);
            if (energyToAdd > 0) {
                this.network.updatePresence({
                    energy: currentEnergy + energyToAdd,
                    resources: resources - 1
                });
            }
        }
        
        // Update UI
        this.updateUI();
    }
    
    updatePlayerMovement(deltaTime) {
        const clientPresence = this.network.presence[this.network.clientId];
        if (!clientPresence) return;
        
        // Calculate movement direction
        let dx = 0;
        let dy = 0;
        
        if (this.keys.up) dy -= 1;
        if (this.keys.down) dy += 1;
        if (this.keys.left) dx -= 1;
        if (this.keys.right) dx += 1;
        
        // Normalize diagonal movement
        if (dx !== 0 && dy !== 0) {
            const length = Math.sqrt(dx * dx + dy * dy);
            dx /= length;
            dy /= length;
        }
        
        // Apply movement speed
        const speed = clientPresence.hasEgg ? 100 : 200; // Slower when carrying egg
        dx *= speed;
        dy *= speed;
        
        // Update player position
        const newPosition = {
            x: clientPresence.position.x + dx * deltaTime,
            y: clientPresence.position.y + dy * deltaTime
        };
        
        // Check map boundaries and obstacles
        const adjustedPosition = this.physics.resolveCollisions(
            clientPresence.position,
            newPosition,
            20 // Player radius
        );
        
        // Update local player
        this.player.position = adjustedPosition;
        
        // Only update network if position changed
        if (
            adjustedPosition.x !== clientPresence.position.x ||
            adjustedPosition.y !== clientPresence.position.y
        ) {
            this.network.updatePresence({
                position: adjustedPosition,
                velocity: { x: dx, y: dy }
            });
        }
    }
    
    checkResourceNodeCollisions() {
        const clientPresence = this.network.presence[this.network.clientId];
        if (!clientPresence) return;
        
        // Check collisions with resource nodes
        Object.values(this.resourceNodes).forEach(node => {
            if (node.resources <= 0) return; // Skip empty nodes
            
            const distance = Math.hypot(
                node.position.x - clientPresence.position.x,
                node.position.y - clientPresence.position.y
            );
            
            if (distance < 30) { // Player radius + node radius
                // Collect resource
                node.resources--;
                
                // Update node in room state
                this.network.updateRoomState({
                    resourceNodes: {
                        [node.id]: {
                            resources: node.resources
                        }
                    }
                });
                
                // Update player resources
                this.network.requestPresenceUpdate(this.network.clientId, {
                    type: 'resourceCollect',
                    amount: 1
                });
                
                // Play resource collection sound
                this.network.send({
                    type: 'gameEvent',
                    eventType: 'resourceCollect',
                    position: node.position
                });
            }
        });
    }
    
    checkEggInteractions() {
        const clientPresence = this.network.presence[this.network.clientId];
        if (!clientPresence) return;
        
        const team = clientPresence.team;
        const enemyTeam = team === 'red' ? 'blue' : 'red';
        
        // If player doesn't have egg, check for pickup
        if (!clientPresence.hasEgg) {
            const enemyEgg = this.eggs[enemyTeam];
            const enemyEggState = this.network.roomState[`${enemyTeam}EggState`];
            
            // Only allow pickup if egg is not carried and not in cooldown after drop
            if (
                enemyEgg && 
                !enemyEggState.carried && 
                (!enemyEggState.dropTime || Date.now() - enemyEggState.dropTime > 3000)
            ) {
                const distance = Math.hypot(
                    enemyEgg.position.x - clientPresence.position.x,
                    enemyEgg.position.y - clientPresence.position.y
                );
                
                if (distance < 30) { // Player radius + egg radius
                    // Request egg pickup
                    this.network.requestPresenceUpdate(this.network.clientId, {
                        type: 'eggPickup',
                        team: enemyTeam
                    });
                    
                    // Update egg state in room state
                    this.network.updateRoomState({
                        [`${enemyTeam}EggState`]: {
                            ...enemyEggState,
                            carried: true,
                            carriedBy: this.network.clientId
                        }
                    });
                }
            }
        } 
        // If player has egg, check for capture (reaching own base)
        else {
            const basePosition = team === 'red' ? this.map.getRedBasePosition() : this.map.getBlueBasePosition();
            
            const distance = Math.hypot(
                basePosition.x - clientPresence.position.x,
                basePosition.y - clientPresence.position.y
            );
            
            if (distance < 50) { // Distance to capture
                // Request egg capture
                this.network.requestPresenceUpdate(this.network.clientId, {
                    type: 'eggReturn'
                });
                
                // Reset enemy egg position
                const enemyEggBasePos = enemyTeam === 'red' ? this.map.getRedEggPosition() : this.map.getBlueEggPosition();
                
                this.network.updateRoomState({
                    [`${enemyTeam}EggState`]: {
                        position: enemyEggBasePos,
                        carried: false,
                        carriedBy: null
                    }
                });
            }
        }
    }
    
    updateOtherPlayers() {
        // Add or update other players based on presence data
        Object.entries(this.network.presence).forEach(([clientId, presence]) => {
            // Skip our own player
            if (clientId === this.network.clientId) return;
            
            // Skip players without positions (not in game yet)
            if (!presence.position) return;
            
            if (!this.otherPlayers[clientId]) {
                // Create new player
                const player = new Player(
                    clientId,
                    presence.team,
                    presence.position,
                    this.network.peers[clientId]?.username || 'Unknown'
                );
                
                this.otherPlayers[clientId] = player;
                this.renderer.addPlayer(player);
            } else {
                // Update existing player
                this.otherPlayers[clientId].position = presence.position;
                this.otherPlayers[clientId].hasEgg = presence.hasEgg;
                this.otherPlayers[clientId].isUsingAegis = presence.isUsingAegis;
            }
            
            // Check for player-player collisions
            this.checkPlayerCollision(clientId, presence);
        });
        
        // Remove disconnected players
        Object.keys(this.otherPlayers).forEach(clientId => {
            if (!this.network.presence[clientId]) {
                this.renderer.removePlayer(this.otherPlayers[clientId]);
                delete this.otherPlayers[clientId];
            }
        });
    }
    
    checkPlayerCollision(otherClientId, otherPresence) {
        const clientPresence = this.network.presence[this.network.clientId];
        if (!clientPresence) return;
        
        // Skip if same team
        if (otherPresence.team === clientPresence.team) return;
        
        const distance = Math.hypot(
            otherPresence.position.x - clientPresence.position.x,
            otherPresence.position.y - clientPresence.position.y
        );
        
        // Collision detected
        if (distance < 40) { // 2x player radius
            // Calculate knockback direction
            const dx = clientPresence.position.x - otherPresence.position.x;
            const dy = clientPresence.position.y - otherPresence.position.y;
            const length = Math.hypot(dx, dy) || 1;
            
            const knockbackVelocity = {
                x: (dx / length) * 400,
                y: (dy / length) * 400
            };
            
            // Request collision resolution from other player
            this.network.requestPresenceUpdate(otherClientId, {
                type: 'collision',
                collisionType: 'player',
                knockbackVelocity: knockbackVelocity,
                position: clientPresence.position
            });
        }
    }
    
    updateEggs() {
        // Update red egg
        const redEggState = this.network.roomState.redEggState;
        if (redEggState) {
            if (redEggState.carried) {
                // If egg is carried, position is updated by carrier
                const carrier = this.network.presence[redEggState.carriedBy];
                if (carrier && carrier.position) {
                    this.eggs.red.position = carrier.position;
                    this.eggs.red.carried = true;
                }
            } else {
                // If egg is not carried, position is from state
                this.eggs.red.position = redEggState.position;
                this.eggs.red.carried = false;
            }
        }
        
        // Update blue egg
        const blueEggState = this.network.roomState.blueEggState;
        if (blueEggState) {
            if (blueEggState.carried) {
                // If egg is carried, position is updated by carrier
                const carrier = this.network.presence[blueEggState.carriedBy];
                if (carrier && carrier.position) {
                    this.eggs.blue.position = carrier.position;
                    this.eggs.blue.carried = true;
                }
            } else {
                // If egg is not carried, position is from state
                this.eggs.blue.position = blueEggState.position;
                this.eggs.blue.carried = false;
            }
        }
    }
    
    useInfusedBurst() {
        const clientPresence = this.network.presence[this.network.clientId];
        if (!clientPresence) return;
        
        // Check if player has enough energy
        if (clientPresence.energy < 25) return;
        
        // Calculate burst direction based on movement keys
        let dx = 0;
        let dy = 0;
        
        if (this.keys.up) dy -= 1;
        if (this.keys.down) dy += 1;
        if (this.keys.left) dx -= 1;
        if (this.keys.right) dx += 1;
        
        // If no direction keys pressed, use last velocity
        if (dx === 0 && dy === 0) {
            dx = clientPresence.velocity.x;
            dy = clientPresence.velocity.y;
        }
        
        // Normalize direction
        const length = Math.hypot(dx, dy);
        if (length === 0) return; // No direction to burst
        
        dx /= length;
        dy /= length;
        
        // Calculate burst distance (further when not carrying egg)
        const burstDistance = clientPresence.hasEgg ? 100 : 200;
        
        // Calculate new position
        const newPosition = {
            x: clientPresence.position.x + dx * burstDistance,
            y: clientPresence.position.y + dy * burstDistance
        };
        
        // Check map boundaries and obstacles
        const adjustedPosition = this.physics.resolveCollisions(
            clientPresence.position,
            newPosition,
            20 // Player radius
        );
        
        // Update energy
        this.network.updatePresence({
            position: adjustedPosition,
            energy: clientPresence.energy - 25
        });
        
        // Send burst event for visual/audio effects
        this.network.send({
            type: 'gameEvent',
            eventType: 'infusedBurst',
            position: clientPresence.position,
            newPosition: adjustedPosition,
            playerId: this.network.clientId
        });
    }
    
    useResonanceAegis() {
        const clientPresence = this.network.presence[this.network.clientId];
        if (!clientPresence) return;
        
        // Check if player has enough energy
        if (clientPresence.energy < 50) return;
        
        // Activate aegis
        this.network.updatePresence({
            isUsingAegis: true,
            energy: clientPresence.energy - 50
        });
        
        // Send aegis activation event
        this.network.send({
            type: 'gameEvent',
            eventType: 'resonanceAegis',
            position: clientPresence.position,
            playerId: this.network.clientId
        });
    }
    
    updateUI() {
        const clientPresence = this.network.presence[this.network.clientId];
        if (!clientPresence) return;
        
        // Update UI components
        window.app.ui.updateEnergyBar(clientPresence.energy);
        window.app.ui.updateResourceCounter(clientPresence.resources);
        window.app.ui.updateTeamScores(
            this.network.roomState.redScore || 0,
            this.network.roomState.blueScore || 0
        );
    }
    
    render() {
        // Tell renderer to draw the game
        this.renderer.render();
    }
    
    handleGameEvent(event) {
        switch (event.eventType) {
            case 'infusedBurst':
                this.renderer.createBurstEffect(event.position, event.newPosition);
                break;
                
            case 'resonanceAegis':
                this.renderer.createAegisEffect(event.position);
                break;
                
            case 'resourceCollect':
                this.renderer.createResourceCollectEffect(event.position);
                break;
                
            case 'eggPickup':
                window.app.ui.showGameMessage(`${event.username} took the ${event.team} team's egg!`);
                break;
                
            case 'eggDrop':
                window.app.ui.showGameMessage(`${event.username} dropped the ${event.team} team's egg!`);
                break;
                
            case 'eggCapture':
                window.app.ui.showGameMessage(`${event.username} captured the egg for ${event.team} team!`, 5000);
                break;
        }
    }
    
    pause() {
        this.gameRunning = false;
    }
    
    resume() {
        if (!this.gameRunning) {
            this.gameRunning = true;
            this.lastUpdateTime = 0;
            window.requestAnimationFrame(this.gameLoop.bind(this));
        }
    }
    
    destroy() {
        // Clean up event listeners
        window.removeEventListener('keydown', this.handleKeyDown);
        window.removeEventListener('keyup', this.handleKeyUp);
        
        // Clean up renderer
        this.renderer.destroy();
        
        // Stop game loop
        this.gameRunning = false;
    }
}

