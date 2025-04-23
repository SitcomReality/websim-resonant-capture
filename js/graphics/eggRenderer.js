import * as THREE from 'three';

/**
 * Creates the visual representation of an egg.
 * @param {object} egg - The egg data { team, position, radius, color }.
 * @returns {THREE.Mesh} The created egg mesh.
 */
export function createEggMesh(egg) {
    const screenPos = worldToScreen(egg.position);
    const geometry = new THREE.CircleGeometry(egg.radius, 16);
    const material = new THREE.MeshLambertMaterial({ color: egg.color });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(screenPos.x, screenPos.y, 0); // Position mesh
    return mesh;
}

/**
 * Updates the position and visibility of an egg's mesh.
 * @param {object} eggObject - The stored egg object containing mesh ref and data.
 */
export function updateEggVisuals(eggObject) {
     if (!eggObject || !eggObject.mesh || !eggObject.egg) return;

     const { mesh, egg } = eggObject;

     if (!egg.carried) {
         const screenPos = worldToScreen(egg.position);
         mesh.position.set(screenPos.x, screenPos.y, 0);
         mesh.visible = true;
     } else {
         mesh.visible = false; // Hide the egg when it's carried
     }
}

function worldToScreen(pos) {
    return {
        x: pos.x - window.innerWidth / 2,
        y: -pos.y + window.innerHeight / 2
    }
}