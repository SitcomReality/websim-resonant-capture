import * as THREE from 'three';

/**
 * Creates the visual representation of a resource node.
 * @param {object} node - The resource node data { id, position, radius, resources }.
 * @returns {object} An object containing the node's group mesh, label sprite, and last resource count.
 */
export function createResourceNodeMesh(node) {
    const screenPos = worldToScreen(node.position);

    // Create node mesh
    const geometry = new THREE.CircleGeometry(node.radius, 16);
    const material = new THREE.MeshBasicMaterial({ color: 0x8e44ad }); // Node color (purple)
    const mesh = new THREE.Mesh(geometry, material);

    // Create label for resource count
    const { label, canvas } = createResourceLabel(node.resources);

    // Create node group
    const group = new THREE.Group();
    group.add(mesh);
    group.add(label);
    group.position.set(screenPos.x, screenPos.y, 0);

    return { mesh: group, label, labelCanvas: canvas, lastResourceCount: node.resources };
}

function createResourceLabel(resourceCount) {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const context = canvas.getContext('2d');
    context.font = '24px Arial';
    context.fillStyle = 'white';
    context.textAlign = 'center';
    context.fillText(resourceCount, 32, 40); // Adjust text position

    const texture = new THREE.CanvasTexture(canvas);
    const labelMaterial = new THREE.SpriteMaterial({
        map: texture,
        transparent: true
    });
    const label = new THREE.Sprite(labelMaterial);
    label.scale.set(30, 30, 1); // Adjust label size

    return { label, canvas };
}

/**
 * Updates the visual state of a resource node, specifically the resource count label if changed.
 * @param {object} nodeObject - The stored node object containing mesh refs and data.
 */
export function updateResourceNodeVisuals(nodeObject) {
    if (!nodeObject || !nodeObject.mesh || !nodeObject.node) return;

    const { label, labelCanvas, node, lastResourceCount } = nodeObject;

    // Only update label if resource count changed
    if (node.resources !== lastResourceCount) {
        const context = labelCanvas.getContext('2d');
        context.clearRect(0, 0, labelCanvas.width, labelCanvas.height); // Clear previous text
        context.font = '24px Arial';
        context.fillStyle = 'white';
        context.textAlign = 'center';
        context.fillText(node.resources, 32, 40); // Draw updated count

        label.material.map.needsUpdate = true; // Tell THREE to update the texture
        nodeObject.lastResourceCount = node.resources; // Update stored count
    }

    // Hide node mesh if resources are 0
    const nodeMesh = nodeObject.mesh.children[0]; // Assuming the circle is the first child
    if (nodeMesh) {
        nodeMesh.visible = node.resources > 0;
    }
    // Optionally hide label too when resources are 0
    label.visible = node.resources > 0;
}

function worldToScreen(pos) {
    return {
        x: pos.x - window.innerWidth / 2,
        y: -pos.y + window.innerHeight / 2
    }
}