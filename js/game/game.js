import { Player } from './player.js';
import { Map } from './map.js';
import { ResourceNode } from './entities.js';
import { Egg } from './entities.js';
import { Renderer } from '../graphics/renderer.js';
import { Physics } from '../physics/physics.js';
import { InputManager } from './input.js';
import { GameLoop } from './loop.js';
import * as movementSystem from './systems/movementSystem.js';
import * as resourceSystem from './systems/resourceSystem.js';
import * as eggSystem from './systems/eggSystem.js';
import * as playerSyncSystem from './systems/playerSyncSystem.js';
import * as collisionSystem from './systems/collisionSystem.js';
import * as abilitySystem from './systems/abilitySystem.js';
import * as energySystem from './systems/energySystem.js';
import * as eventSystem from './systems/eventSystem.js';

export class Game {
    constructor(network) {
        this.network = network;
        this.renderer = new Renderer();
        this.physics = new Physics();
        this.map = new Map();
        this.input = new InputManager();
        this.loop = new GameLoop(this.update.bind(this), this.render.bind(this));
        this.ui = window.app.ui;

        this.player = null;
        this.otherPlayers = {};
        this.resourceNodes = {};
        this.eggs = {};

        this.gameRunning = false;
    }

    initialize() {
        const container = document.getElementById('game-world');
        this.renderer.initialize(container);

        this.input.initialize();

        this.initializeMap();

        this.initializePlayer();

        this.bindUICallbacks();

        this.gameRunning = true;
        this.loop.start();
    }

    initializeMap() {
        const mapData = this.network.roomState.mapData || this.map.getDefaultMap();

        const nodesData = this.network.roomState.resourceNodes || mapData.resourceNodes;
        if (nodesData) {
            Object.entries(nodesData).forEach(([id, nodeState]) => {
                const position = mapData.resourceNodes[id]?.position || nodeState.position;
                const resourceAmount = mapData.resourceNodes[id]?.resourceAmount || 10;

                if (!this.resourceNodes[id]) {
                    this.resourceNodes[id] = new ResourceNode(id, position, resourceAmount);
                    this.renderer.addResourceNode(this.resourceNodes[id]);
                }
                this.resourceNodes[id].resources = nodeState.resources ?? resourceAmount;
            });
        }

        this.map.initialize(mapData);
        this.physics.setMapBounds(this.map.bounds);
        this.physics.setObstacles(this.map.obstacles);

        this.renderer.setMap(this.map);

        this.initializeEggs();

        if (!this.network.roomState.resourceNodes && mapData.resourceNodes) {
            const initialNodeState = {};
            Object.entries(mapData.resourceNodes).forEach(([id, nodeData]) => {
                initialNodeState[id] = { resources: nodeData.resourceAmount };
            });
            this.network.updateRoomState({ resourceNodes: initialNodeState });
        }
    }

    initializeEggs() {
        const redEggState = this.network.roomState.redEggState || {
            position: this.map.getRedEggPosition(),
            carried: false,
            carriedBy: null
        };

        this.eggs.red = new Egg('red', redEggState.position);
        this.renderer.addEgg(this.eggs.red);

        const blueEggState = this.network.roomState.blueEggState || {
            position: this.map.getBlueEggPosition(),
            carried: false,
            carriedBy: null
        };

        this.eggs.blue = new Egg('blue', blueEggState.position);
        this.renderer.addEgg(this.eggs.blue);

        if (!this.network.roomState.redEggState) {
            this.network.updateRoomState({
                redEggState: redEggState,
                blueEggState: blueEggState
            });
        }
    }

    initializePlayer() {
        const clientPresence = this.network.presence[this.network.clientId];
        if (!clientPresence || !clientPresence.team) {
            console.error('Player has no team or presence!', this.network.clientId, clientPresence);
            return;
        }
        const team = clientPresence.team;

        const spawnPosition = team === 'red' ? this.map.getRedSpawnPosition() : this.map.getBlueSpawnPosition();

        this.player = new Player(
            this.network.clientId,
            team,
            spawnPosition,
            this.network.peers[this.network.clientId]?.username || 'Player'
        );

        this.renderer.addPlayer(this.player);

        this.network.updatePresence({
            position: spawnPosition,
            velocity: { x: 0, y: 0 },
            energy: 100,
            resources: 0,
            hasEgg: false,
            isUsingAegis: false,
            stats: {
                captures: 0,
                resourcesCollected: 0
            }
        });
    }

    bindUICallbacks() {
        this.ui.bindAbilityButtons(
            () => abilitySystem.useInfusedBurst(this.getLocalPlayerPresence(), this.input, this.physics, this.network),
            () => abilitySystem.useResonanceAegis(this.getLocalPlayerPresence(), this.network)
        );

        this.input.addKeyListener('shift', 'down', () => {
            abilitySystem.useInfusedBurst(this.getLocalPlayerPresence(), this.input, this.physics, this.network);
        });
        this.input.addKeyListener(' ', 'down', () => {
            abilitySystem.useResonanceAegis(this.getLocalPlayerPresence(), this.network);
        });
        this.input.addKeyListener(' ', 'up', () => {
            const presence = this.getLocalPlayerPresence();
            if (presence?.isUsingAegis) {
                this.network.updatePresence({ isUsingAegis: false });
            }
        });
    }

    getLocalPlayerPresence() {
        return this.network.presence[this.network.clientId];
    }

    update(deltaTime) {
        if (!this.gameRunning || !this.player) return;

        const localPlayerPresence = this.getLocalPlayerPresence();
        if (!localPlayerPresence) {
            console.error("Local player presence not found during update.");
            this.pause();
            return;
        }

        playerSyncSystem.syncOtherPlayers(this.network, this.renderer, this.otherPlayers, this.network.clientId);
        playerSyncSystem.removeDisconnectedPlayers(this.network, this.renderer, this.otherPlayers);

        eggSystem.syncEggs(this.network, this.eggs, this.otherPlayers, this.player);

        resourceSystem.syncResourceNodes(this.network, this.resourceNodes);

        movementSystem.updatePlayerMovement(localPlayerPresence, this.input, this.physics, this.network, deltaTime);
        if (localPlayerPresence.position) {
            this.player.position = localPlayerPresence.position;
            this.player.hasEgg = localPlayerPresence.hasEgg;
            this.player.isUsingAegis = localPlayerPresence.isUsingAegis;
        }

        resourceSystem.checkResourceNodeCollisions(localPlayerPresence, this.resourceNodes, this.network);

        eggSystem.checkEggInteractions(localPlayerPresence, this.eggs, this.map, this.network);

        collisionSystem.checkPlayerCollisions(this.network.clientId, localPlayerPresence, this.otherPlayers, this.network);

        energySystem.updateEnergy(localPlayerPresence, this.network);

        this.updateUI(localPlayerPresence);
    }

    updateUI(localPlayerPresence) {
        if (!localPlayerPresence) return;

        this.ui.updateEnergyBar(localPlayerPresence.energy ?? 0);
        this.ui.updateResourceCounter(localPlayerPresence.resources ?? 0);
        this.ui.updateTeamScores(
            this.network.roomState.redScore || 0,
            this.network.roomState.blueScore || 0
        );
    }

    render() {
        this.renderer.render();
    }

    handleGameEvent(event) {
        eventSystem.handleGameEvent(event, this.renderer, this.ui);
    }

    pause() {
        if (this.gameRunning) {
            this.gameRunning = false;
            this.loop.stop();
            console.log("Game paused");
        }
    }

    resume() {
        if (!this.gameRunning) {
            this.gameRunning = true;
            this.loop.start();
            console.log("Game resumed");
        }
    }

    destroy() {
        console.log("Destroying game instance...");
        this.pause();

        this.input.destroy();

        if (this.renderer) {
            this.renderer.destroy();
        }

        Object.values(this.resourceNodes).forEach(node => node.destroy());
        this.resourceNodes = {};
        this.otherPlayers = {};
        this.eggs = {};
        this.player = null;

        console.log("Game instance destroyed.");
    }
}