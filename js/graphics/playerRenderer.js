import * as THREE from 'three';

/**
 * Creates the visual representation of a player.
 * @param {object} player - The player data object { id, team, username, radius, position, color }.
 * @returns {object} An object containing the player's group mesh and specific parts (aegis, egg).
 */
export function createPlayerMesh(player) {
    const screenPos = worldToScreen(player.position);

    // Create player mesh
    const geometry = new THREE.CircleGeometry(player.radius, 32);
    const material = new THREE.MeshLambertMaterial({ color: player.color });
    const mesh = new THREE.Mesh(geometry, material);

    // Create name label
    const label = createNameLabel(player.username);

    // Create aegis effect (initially invisible)
    const aegisMesh = createAegisRing(player.radius);

    // Create egg indicator (initially invisible)
    const eggMesh = createCarriedEggIndicator(player.team);

    // Create player group
    const group = new THREE.Group();
    group.add(mesh);
    group.add(label);
    group.add(aegisMesh);
    group.add(eggMesh);

    // Position group
    updatePlayerMeshPosition(group, player.position);

    return { mesh: group, aegisMesh, eggMesh };
}

function createNameLabel(username) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const context = canvas.getContext('2d');
    context.font = '24px Arial';
    context.fillStyle = 'white';
    context.textAlign = 'center';
    context.fillText(username, 128, 24); // Draw text centered

    const texture = new THREE.CanvasTexture(canvas);
    const labelMaterial = new THREE.SpriteMaterial({
        map: texture,
        transparent: true
    });
    const label = new THREE.Sprite(labelMaterial);
    label.scale.set(100, 25, 1); // Adjust scale as needed
    label.position.y = 30; // Position label above the player circle
    return label;
}

function createAegisRing(playerRadius) {
    const aegisGeometry = new THREE.RingGeometry(playerRadius, playerRadius + 10, 32);
    const aegisMaterial = new THREE.MeshBasicMaterial({
        color: 0x9c27b0, // Aegis color (purple)
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.7,
        visible: false // Start invisible
    });
    return new THREE.Mesh(aegisGeometry, aegisMaterial);
}

function createCarriedEggIndicator(playerTeam) {
     const eggColor = playerTeam === 'red' ? 0x2979ff : 0xff3d00; // Enemy egg color
     const eggGeometry = new THREE.CircleGeometry(8, 16); // Small circle for egg
     const eggMaterial = new THREE.MeshBasicMaterial({
         color: eggColor,
         visible: false // Start invisible
     });
     const eggMesh = new THREE.Mesh(eggGeometry, eggMaterial);
     eggMesh.position.set(0, 0, 1); // Slightly in front of the player
     return eggMesh;
 }


/**
 * Updates the position of a player's mesh group.
 * @param {THREE.Group} mesh - The player's group mesh.
 * @param {object} position - The new position {x, y}.
 */
export function updatePlayerMeshPosition(mesh, position) {
     const screenPos = worldToScreen(position);
     mesh.position.set(screenPos.x, screenPos.y, 0);
 }

/**
 * Updates the visual state of a player (position, aegis, carried egg).
 * @param {object} playerObject - The stored player object containing mesh refs and data.
 */
export function updatePlayerVisuals(playerObject) {
    if (!playerObject || !playerObject.mesh || !playerObject.player) return;

    const { mesh, aegisMesh, eggMesh, player } = playerObject;

    // Update position
    updatePlayerMeshPosition(mesh, player.position);

    // Update aegis visibility
    if (aegisMesh) {
        aegisMesh.material.visible = player.isUsingAegis;
    }

    // Update egg visibility
    if (eggMesh) {
        eggMesh.material.visible = player.hasEgg;
    }
}

function worldToScreen(pos) {
    return {
        x: pos.x - window.innerWidth / 2,
        y: -pos.y + window.innerHeight / 2
    }
}