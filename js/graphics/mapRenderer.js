import * as THREE from 'three';

function worldToScreen(pos) {
    return {
        x: pos.x - window.innerWidth / 2,
        y: -pos.y + window.innerHeight / 2
    }
}


/**
 * Adds a base representation to the scene.
 * @param {THREE.Scene} scene - The scene to add the base to.
 * @param {object} position - The position {x, y} of the base.
 * @param {number} color - The color of the base.
 * @returns {THREE.Mesh} The created base mesh.
 */
function addBase(scene, position, color) {
    const screenPos = worldToScreen(position);
    const baseGeometry = new THREE.CircleGeometry(50, 32); // Base radius 50
    const baseMaterial = new THREE.MeshBasicMaterial({
        color: color,
        opacity: 0.3,
        transparent: true
    });
    const base = new THREE.Mesh(baseGeometry, baseMaterial);
    base.position.set(screenPos.x, screenPos.y, 0);
    scene.add(base);
    return base;
}

/**
 * Adds an obstacle representation to the scene.
 * @param {THREE.Scene} scene - The scene to add the obstacle to.
 * @param {object} obstacle - The obstacle data {x, y, width, height}.
 * @returns {THREE.Mesh} The created obstacle mesh.
 */
function addObstacle(scene, obstacle) {
    const screenPos = worldToScreen({ x: obstacle.x, y: obstacle.y });
    const obstacleGeometry = new THREE.BoxGeometry(obstacle.width, obstacle.height, 1);
    const obstacleMaterial = new THREE.MeshLambertMaterial({ color: 0x4a4a6a }); // Obstacle color
    const obstacleMesh = new THREE.Mesh(obstacleGeometry, obstacleMaterial);
    obstacleMesh.position.set(screenPos.x, screenPos.y, 0);
    scene.add(obstacleMesh);
    return obstacleMesh;
}

/**
 * Adds boundary lines to the scene.
 * @param {THREE.Scene} scene - The scene to add the boundary to.
 * @param {object} bounds - The map bounds {left, top, right, bottom}.
 * @returns {THREE.LineSegments} The created boundary lines.
 */
function addBoundary(scene, bounds) {
    const width = bounds.right - bounds.left;
    const height = bounds.bottom - bounds.top;
    const screenCenter = worldToScreen({ x: bounds.left + width/2, y: bounds.top + height/2 });

    const edgeGeometry = new THREE.EdgesGeometry(new THREE.BoxGeometry(width, height, 1));
    const edgeMaterial = new THREE.LineBasicMaterial({ color: 0x6666aa }); // Boundary color
    const boundary = new THREE.LineSegments(edgeGeometry, edgeMaterial);
    boundary.position.set(screenCenter.x, screenCenter.y, 0);
    scene.add(boundary);
    return boundary;
}

/**
 * Renders the map elements based on map data.
 * @param {THREE.Scene} scene - The THREE.js scene.
 * @param {Map} map - The map data object.
 * @param {Array} existingMapObjects - Array to store references to created map meshes.
 */
export function renderMap(scene, map, existingMapObjects) {
    // Clear existing map objects
    existingMapObjects.forEach(obj => scene.remove(obj));
    existingMapObjects.length = 0; // Clear the array

    // Add bases
    existingMapObjects.push(addBase(scene, map.getRedBasePosition(), 0xff5252)); // Red base color
    existingMapObjects.push(addBase(scene, map.getBlueBasePosition(), 0x4fc3f7)); // Blue base color

    // Add obstacles
    map.obstacles.forEach(obstacle => {
        existingMapObjects.push(addObstacle(scene, obstacle));
    });

    // Add boundary
    existingMapObjects.push(addBoundary(scene, map.bounds));
}