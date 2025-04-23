import { Player } from './player.js';
import { Map } from './map.js';
import { ResourceNode } from './entities.js';
import { Egg } from './entities.js';
import { Renderer } from '../graphics/renderer.js';
import { Physics } from '../physics/physics.js';
import { InputManager } from '../input/input.js';

export class Game {
    constructor(network) {
        this.network = network;
        this.renderer = new Renderer();
        this.physics = new Physics();
        this.input = new InputManager();
        this.map = new Map();
        this.player = null;
        this.otherPlayers = {};
        this.resourceNodes = {};
        this.eggs = {};

        this.gameRunning = false;
        this.lastUpdateTime = 0;
    }

    initialize() {
        const container = document.getElementById('game-world');
        this.renderer.initialize(container);

        this.input.initialize();

        this.initializeMap();

        this.initializePlayer();

        this.bindUICallbacks();

        this.gameRunning = true;
        window.requestAnimationFrame(this.gameLoop.bind(this));
    }

    initializeMap() {
        const mapData = this.network.roomState.mapData || this.map.getDefaultMap();

        if (mapData.resourceNodes) {
            Object.entries(mapData.resourceNodes).forEach(([id, nodeData]) => {
                if (!this.resourceNodes[id]) {
                    const node = new ResourceNode(id, nodeData.position, nodeData.resourceAmount);
                    const roomNodeState = this.network.roomState.resourceNodes?.[id];
                    if (roomNodeState) {
                        node.resources = roomNodeState.resources;
                    }
                    this.resourceNodes[id] = node;
                    this.renderer.addResourceNode(node);
                }
            });
        }

        this.network.subscribeRoomState(this.handleResourceNodeUpdates.bind(this));

        this.map.initialize(mapData);
        this.physics.setMapBounds(this.map.bounds);
        this.physics.setObstacles(this.map.obstacles);

        this.renderer.setMap(this.map);

        this.initializeEggs();
    }

    initializeEggs() {
        const redEggState = this.network.roomState.redEggState || {
            position: this.map.getRedEggPosition(),
            carried: false,
            carriedBy: null,
            dropTime: null
        };

        this.eggs.red = new Egg('red', redEggState.position);
        this.renderer.addEgg(this.eggs.red);

        const blueEggState = this.network.roomState.blueEggState || {
            position: this.map.getBlueEggPosition(),
            carried: false,
            carriedBy: null,
            dropTime: null
        };

        this.eggs.blue = new Egg('blue', blueEggState.position);
        this.renderer.addEgg(this.eggs.blue);

        if (!this.network.roomState.redEggState || !this.network.roomState.blueEggState) {
            const update = {};
            if (!this.network.roomState.redEggState) update.redEggState = redEggState;
            if (!this.network.roomState.blueEggState) update.blueEggState = blueEggState;
            this.network.updateRoomState(update);
        }
    }

    initializePlayer() {
        const clientPresence = this.network.presence[this.network.clientId];
        const team = clientPresence?.team;
        if (!team) {
            console.error('Player has no team!');
            return;
        }

        const spawnPosition = team === 'red' ? this.map.getRedSpawnPosition() : this.map.getBlueSpawnPosition();

        this.player = new Player(
            this.network.clientId,
            team,
            clientPresence?.position || spawnPosition,
            this.network.peers[this.network.clientId].username
        );

        this.renderer.addPlayer(this.player);

        if (!clientPresence?.position) {
            this.network.updatePresence({
                position: spawnPosition,
                velocity: { x: 0, y: 0 },
                energy: 100,
                resources: 0,
                hasEgg: false,
                isUsingAegis: false,
                stats: { captures: 0, resourcesCollected: 0 }
            });
        }

        this.input.setPlayerContext(this.player, this.network);
    }

    bindUICallbacks() {
        const ui = window.app.ui;
        ui.bindAbilityButtons(
            () => this.input.triggerAbility('burst'),
            () => this.input.triggerAbility('aegis')
        );
    }

    gameLoop(timestamp) {
        if (!this.gameRunning) return;

        const deltaTime = this.lastUpdateTime ? (timestamp - this.lastUpdateTime) / 1000 : 0.016;
        this.lastUpdateTime = timestamp;

        this.update(deltaTime);

        this.render();

        window.requestAnimationFrame(this.gameLoop.bind(this));
    }

    update(deltaTime) {
        if (!this.player) return;

        const clientPresence = this.network.presence[this.network.clientId];
        if (!clientPresence) return;

        this.input.update();

        this.updatePlayerMovement(deltaTime);

        this.physics.update(deltaTime);

        this.checkResourceNodeCollisions();

        this.checkEggInteractions();

        this.updateOtherPlayers();

        this.updateEggs();

        this.handleEnergyRegeneration(clientPresence);

        this.updateUI();
    }

    updatePlayerMovement(deltaTime) {
        const clientPresence = this.network.presence[this.network.clientId];
        if (!clientPresence) return;

        const movementDirection = this.input.getMovementDirection();
        const currentSpeed = clientPresence.hasEgg ? this.player.speedWhileCarrying : this.player.speed;

        const { newPosition, velocity } = this.player.calculateMovement(
            deltaTime,
            movementDirection,
            currentSpeed,
            this.physics
        );

        if (
            newPosition.x !== clientPresence.position.x ||
            newPosition.y !== clientPresence.position.y
        ) {
            this.player.position = newPosition;
            this.network.updatePresence({
                position: newPosition,
                velocity: velocity
            });
        } else if (clientPresence.velocity.x !== 0 || clientPresence.velocity.y !== 0) {
            this.network.updatePresence({ velocity: { x: 0, y: 0 } });
        }
    }

    checkResourceNodeCollisions() {
        const clientPresence = this.network.presence[this.network.clientId];
        if (!clientPresence) return;

        Object.values(this.resourceNodes).forEach(node => {
            const nodeState = this.network.roomState.resourceNodes?.[node.id];
            if (!nodeState || nodeState.resources <= 0) return;

            if (this.physics.checkCircleCollision(clientPresence.position, this.player.radius, node.position, node.radius)) {
                node.resources--;

                this.network.updateRoomState({
                    resourceNodes: {
                        [node.id]: {
                            resources: nodeState.resources - 1
                        }
                    }
                });

                this.network.requestPresenceUpdate(this.network.clientId, {
                    type: 'resourceCollect',
                    amount: 1
                });

                this.network.send({
                    type: 'gameEvent',
                    eventType: 'resourceCollect',
                    position: node.position
                });
            }
        });
    }

    handleResourceNodeUpdates() {
        const roomNodes = this.network.roomState.resourceNodes || {};
        Object.entries(roomNodes).forEach(([id, nodeState]) => {
            if (this.resourceNodes[id]) {
                this.resourceNodes[id].resources = nodeState.resources;
            } else if (nodeState) {
                const mapNodeData = this.map.getDefaultMap().resourceNodes?.[id];
                if (mapNodeData) {
                    const node = new ResourceNode(id, mapNodeData.position, mapNodeData.resourceAmount);
                    node.resources = nodeState.resources;
                    this.resourceNodes[id] = node;
                    this.renderer.addResourceNode(node);
                }
            }
        });

        Object.keys(this.resourceNodes).forEach(id => {
            if (!roomNodes[id]) {
                delete this.resourceNodes[id];
            }
        });
    }

    checkEggInteractions() {
        const clientPresence = this.network.presence[this.network.clientId];
        if (!clientPresence || !clientPresence.team) return;

        const team = clientPresence.team;
        const enemyTeam = team === 'red' ? 'blue' : 'red';
        const ownBase = team === 'red' ? this.map.getRedBasePosition() : this.map.getBlueBasePosition();
        const ownBaseRadius = 50;

        if (!clientPresence.hasEgg) {
            const enemyEgg = this.eggs[enemyTeam];
            const enemyEggState = this.network.roomState[`${enemyTeam}EggState`];

            if (
                enemyEgg &&
                enemyEggState &&
                !enemyEggState.carried &&
                (!enemyEggState.dropTime || Date.now() - enemyEggState.dropTime > 3000)
            ) {
                if (this.physics.checkCircleCollision(clientPresence.position, this.player.radius, enemyEgg.position, enemyEgg.radius)) {
                    this.network.requestPresenceUpdate(this.network.clientId, {
                        type: 'eggPickup',
                        team: enemyTeam
                    });

                    this.network.updateRoomState({
                        [`${enemyTeam}EggState`]: {
                            ...enemyEggState,
                            carried: true,
                            carriedBy: this.network.clientId,
                            dropTime: null
                        }
                    });
                }
            }
        } else {
            const enemyTeamOfHeldEgg = clientPresence.team === 'red' ? 'blue' : 'red';
            const enemyEggState = this.network.roomState[`${enemyTeamOfHeldEgg}EggState`];

            if (enemyEggState && enemyEggState.carriedBy === this.network.clientId) {
                if (this.physics.isPointInCircle(clientPresence.position, ownBase, ownBaseRadius)) {
                    this.network.requestPresenceUpdate(this.network.clientId, {
                        type: 'eggReturn'
                    });

                    const enemyEggBasePos = enemyTeam === 'red' ? this.map.getRedEggPosition() : this.map.getBlueEggPosition();
                    this.network.updateRoomState({
                        [`${enemyTeamOfHeldEgg}EggState`]: {
                            position: enemyEggBasePos,
                            carried: false,
                            carriedBy: null,
                            dropTime: null
                        }
                    });
                }
            }
        }
    }

    updateOtherPlayers() {
        const currentOtherPlayerIds = new Set(Object.keys(this.otherPlayers));

        Object.entries(this.network.presence).forEach(([clientId, presence]) => {
            if (clientId === this.network.clientId) return;

            if (!presence.position || !presence.team) {
                if (this.otherPlayers[clientId]) {
                    this.renderer.removePlayer(this.otherPlayers[clientId]);
                    delete this.otherPlayers[clientId];
                }
                return;
            };

            currentOtherPlayerIds.delete(clientId);

            if (!this.otherPlayers[clientId]) {
                const player = new Player(
                    clientId,
                    presence.team,
                    presence.position,
                    this.network.peers[clientId]?.username || 'Unknown'
                );
                this.otherPlayers[clientId] = player;
                this.renderer.addPlayer(player);
            } else {
                const player = this.otherPlayers[clientId];
                player.position = presence.position;
                player.hasEgg = presence.hasEgg;
                player.isUsingAegis = presence.isUsingAegis;

                if (player.team !== presence.team) {
                    player.team = presence.team;
                    player.updateVisuals();
                }
            }

            this.checkPlayerCollision(clientId, presence);
        });

        currentOtherPlayerIds.forEach(clientId => {
            if (this.otherPlayers[clientId]) {
                this.renderer.removePlayer(this.otherPlayers[clientId]);
                delete this.otherPlayers[clientId];
            }
        });
    }

    checkPlayerCollision(otherClientId, otherPresence) {
        const clientPresence = this.network.presence[this.network.clientId];
        if (!clientPresence || !this.player) return;

        if (otherPresence.team === clientPresence.team) return;

        if (this.physics.checkCircleCollision(clientPresence.position, this.player.radius, otherPresence.position, this.player.radius)) {
            const clientUsingAegis = clientPresence.isUsingAegis;
            const otherUsingAegis = otherPresence.isUsingAegis;

            const dx = clientPresence.position.x - otherPresence.position.x;
            const dy = clientPresence.position.y - otherPresence.position.y;
            const length = Math.hypot(dx, dy) || 1;
            const knockbackBase = { x: dx / length, y: dy / length };
            const knockbackStrength = 400;

            if (clientUsingAegis && otherUsingAegis) {
            } else if (otherUsingAegis && !clientUsingAegis) {
                this.network.requestPresenceUpdate(this.network.clientId, {
                    type: 'collision',
                    knockbackVelocity: {
                        x: knockbackBase.x * knockbackStrength,
                        y: knockbackBase.y * knockbackStrength
                    },
                    position: clientPresence.position,
                    collidedWithAegis: true
                });
            } else if (clientUsingAegis && !otherUsingAegis) {
                this.network.requestPresenceUpdate(otherClientId, {
                    type: 'collision',
                    knockbackVelocity: {
                        x: -knockbackBase.x * knockbackStrength,
                        y: -knockbackBase.y * knockbackStrength
                    },
                    position: otherPresence.position,
                    collidedWithAegis: true
                });
            } else {
                this.network.requestPresenceUpdate(otherClientId, {
                    type: 'collision',
                    position: otherPresence.position,
                    collidedWithAegis: false
                });

                this.network.requestPresenceUpdate(this.network.clientId, {
                    type: 'collision',
                    position: clientPresence.position,
                    collidedWithAegis: false
                });
            }
        }
    }

    updateEggs() {
        const redEggState = this.network.roomState.redEggState;
        if (this.eggs.red && redEggState) {
            this.eggs.red.carried = redEggState.carried;
            if (redEggState.carried) {
                const carrier = this.network.presence[redEggState.carriedBy];
                if (carrier && carrier.position) {
                    this.eggs.red.position = carrier.position;
                } else if (redEggState.carriedBy && !carrier) {
                    console.warn(`Red egg carrier ${redEggState.carriedBy} not found. Resetting egg.`);
                    this.network.updateRoomState({
                        redEggState: {
                            position: this.map.getRedEggPosition(),
                            carried: false,
                            carriedBy: null,
                            dropTime: Date.now()
                        }
                    });
                }
            } else {
                this.eggs.red.position = redEggState.position;
            }
        }

        const blueEggState = this.network.roomState.blueEggState;
        if (this.eggs.blue && blueEggState) {
            this.eggs.blue.carried = blueEggState.carried;
            if (blueEggState.carried) {
                const carrier = this.network.presence[blueEggState.carriedBy];
                if (carrier && carrier.position) {
                    this.eggs.blue.position = carrier.position;
                } else if (blueEggState.carriedBy && !carrier) {
                    console.warn(`Blue egg carrier ${blueEggState.carriedBy} not found. Resetting egg.`);
                    this.network.updateRoomState({
                        blueEggState: {
                            position: this.map.getBlueEggPosition(),
                            carried: false,
                            carriedBy: null,
                            dropTime: Date.now()
                        }
                    });
                }
            } else {
                this.eggs.blue.position = blueEggState.position;
            }
        }
    }

    handleEnergyRegeneration(clientPresence) {
        const currentEnergy = clientPresence.energy || 0;
        const resources = clientPresence.resources || 0;
        const maxEnergy = 100;
        const resourceToEnergyRate = 20;

        if (currentEnergy < maxEnergy && resources > 0) {
            const energyNeeded = maxEnergy - currentEnergy;
            const energyToAdd = Math.min(energyNeeded, resourceToEnergyRate);

            this.network.updatePresence({
                energy: currentEnergy + energyToAdd,
                resources: resources - 1
            });
        }
    }

    updateUI() {
        const clientPresence = this.network.presence[this.network.clientId];
        if (!clientPresence) return;

        window.app.ui.updateEnergyBar(clientPresence.energy || 0);
        window.app.ui.updateResourceCounter(clientPresence.resources || 0);
        window.app.ui.updateTeamScores(
            this.network.roomState.redScore || 0,
            this.network.roomState.blueScore || 0
        );
    }

    render() {
        this.renderer.render();
    }

    handleGameEvent(event) {
        switch (event.eventType) {
            case 'infusedBurst':
                this.renderer.createBurstEffect(event.position, event.newPosition);
                break;

            case 'resonanceAegis':
                this.renderer.createAegisEffect(event.position);
                const playerObj = event.playerId === this.player?.id ? this.player : this.otherPlayers[event.playerId];
                if(playerObj) {
                    playerObj.isUsingAegis = true;
                }
                break;

            case 'resourceCollect':
                this.renderer.createResourceCollectEffect(event.position);
                break;

            case 'eggPickup':
                const pickupUsername = event.username || this.network.peers[event.playerId]?.username || 'Someone';
                const pickupTeam = event.team;
                window.app.ui.showGameMessage(`${pickupUsername} took the ${pickupTeam} team's egg!`);
                break;

            case 'eggDrop':
                const dropUsername = event.username || this.network.peers[event.playerId]?.username || 'Someone';
                const dropTeam = event.team;
                window.app.ui.showGameMessage(`${dropUsername} dropped the ${dropTeam} team's egg!`);
                this.renderer.createAegisEffect(event.position);
                break;

            case 'eggCapture':
                const captureUsername = event.username || this.network.peers[event.playerId]?.username || 'Someone';
                const scoringTeam = event.team;
                window.app.ui.showGameMessage(`${captureUsername} captured the egg for the ${scoringTeam} team!`, 5000);
                break;
        }
    }

    pause() {
        this.gameRunning = false;
        this.input.setActive(false);
    }

    resume() {
        if (!this.gameRunning) {
            this.gameRunning = true;
            this.lastUpdateTime = performance.now();
            this.input.setActive(true);
            window.requestAnimationFrame(this.gameLoop.bind(this));
        }
    }

    destroy() {
        this.input.destroy();

        if (this.renderer) {
            this.renderer.destroy();
            this.renderer = null;
        }

        this.gameRunning = false;

        Object.values(this.resourceNodes).forEach(node => node.destroy());
        this.resourceNodes = {};
        this.otherPlayers = {};
        this.eggs = {};
    }
}