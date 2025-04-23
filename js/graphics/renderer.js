import * as THREE from 'three';
import { initializeThreeEnvironment, handleResize } from './initRenderer.js';
import { renderMap } from './mapRenderer.js';
import { createPlayerMesh, updatePlayerVisuals } from './playerRenderer.js';
import { createResourceNodeMesh, updateResourceNodeVisuals } from './resourceNodeRenderer.js';
import { createEggMesh, updateEggVisuals } from './eggRenderer.js';
import {
    createBurstEffectVisual,
    createAegisEffectVisual,
    createResourceCollectEffectVisual,
    updateEffects
} from './effectRenderer.js';

export class Renderer {
    constructor() {
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.container = null;

        // Object collections managed by the renderer
        this.players = {}; 
        this.resourceNodes = {}; 
        this.eggs = {}; 
        this.effects = []; 
        this.mapObjects = []; 

        this._onWindowResize = this._onWindowResize.bind(this);
    }

    initialize(container) {
        this.container = container;

        // Initialize core THREE.js components
        const { scene, camera, renderer } = initializeThreeEnvironment(container);
        this.scene = scene;
        this.camera = camera;
        this.renderer = renderer;

        // Handle window resize
        window.addEventListener('resize', this._onWindowResize);
    }

    _onWindowResize() {
        if (this.camera && this.renderer) {
            handleResize(this.camera, this.renderer);
        }
    }

    setMap(map) {
        if (this.scene) {
            renderMap(this.scene, map, this.mapObjects);
        }
    }

    addPlayer(player) {
         if (!this.players[player.id] && this.scene) {
             const { mesh, aegisMesh, eggMesh } = createPlayerMesh(player);
             this.scene.add(mesh);
             this.players[player.id] = { mesh, aegisMesh, eggMesh, player }; 
         }
     }

     removePlayer(playerId) {
         const playerObj = this.players[playerId];
         if (playerObj && this.scene) {
             this.scene.remove(playerObj.mesh);
             delete this.players[playerId];
         }
     }

    addResourceNode(node) {
         if (!this.resourceNodes[node.id] && this.scene) {
             const { mesh, label, labelCanvas, lastResourceCount } = createResourceNodeMesh(node);
             this.scene.add(mesh);
             this.resourceNodes[node.id] = { mesh, label, labelCanvas, node, lastResourceCount };
         }
     }

    addEgg(egg) {
        if (!this.eggs[egg.team] && this.scene) {
            const mesh = createEggMesh(egg);
            this.scene.add(mesh);
            this.eggs[egg.team] = { mesh, egg };
        }
    }

    createBurstEffect(startPosition, endPosition) {
        if (this.scene) {
            const effect = createBurstEffectVisual(this.scene, startPosition, endPosition);
            this.effects.push(effect);
        }
    }

    createAegisEffect(position) {
        if (this.scene) {
            const effect = createAegisEffectVisual(this.scene, position);
            this.effects.push(effect);
        }
    }

    createResourceCollectEffect(position) {
        if (this.scene) {
            const effect = createResourceCollectEffectVisual(this.scene, position);
            this.effects.push(effect);
        }
    }

    render() {
        if (!this.renderer || !this.scene || !this.camera) return;

        // Update players
        Object.values(this.players).forEach(playerObj => {
            updatePlayerVisuals(playerObj);
        });

        // Update eggs
        Object.values(this.eggs).forEach(eggObj => {
            updateEggVisuals(eggObj);
        });

        // Update resource nodes
        Object.values(this.resourceNodes).forEach(nodeObj => {
            updateResourceNodeVisuals(nodeObj);
        });

        // Update effects
        this.effects = updateEffects(this.scene, this.effects);

        // Render scene
        this.renderer.render(this.scene, this.camera);
    }

    destroy() {
        console.log("Destroying Renderer...");
        window.removeEventListener('resize', this._onWindowResize);

        // Stop rendering loop 

        // Clear scene
        if (this.scene) {
            Object.values(this.players).forEach(p => this.scene.remove(p.mesh));
            Object.values(this.resourceNodes).forEach(n => this.scene.remove(n.mesh));
            Object.values(this.eggs).forEach(e => this.scene.remove(e.mesh));
            this.effects.forEach(eff => this.scene.remove(eff.mesh));
            this.mapObjects.forEach(obj => this.scene.remove(obj));

             this.scene.traverse(object => { 
                 if (object.geometry) {
                     object.geometry.dispose();
                 }
                 if (object.material) {
                     if (object.material.map) {
                         object.material.map.dispose();
                     }
                     object.material.dispose();
                 }
             });
        }

        // Dispose renderer
        if (this.renderer) {
            this.renderer.dispose();
            if (this.renderer.domElement && this.container) {
                this.container.removeChild(this.renderer.domElement);
            }
        }

        // Nullify references
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.container = null;
        this.players = {};
        this.resourceNodes = {};
        this.eggs = {};
        this.effects = [];
        this.mapObjects = [];
        console.log("Renderer destroyed.");
    }
}