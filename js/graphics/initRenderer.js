import * as THREE from 'three';

/**
 * Initializes the basic THREE.js environment.
 * @param {HTMLElement} container - The DOM element to append the renderer to.
 * @returns {object} An object containing the initialized scene, camera, and renderer.
 */
export function initializeThreeEnvironment(container) {
    // Create scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a1a2e); // Dark blue background

    // Create camera
    const camera = new THREE.OrthographicCamera(
        window.innerWidth / -2, window.innerWidth / 2,
        window.innerHeight / 2, window.innerHeight / -2,
        1, 1000
    );
    camera.position.z = 10; // Position camera

    // Create renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    container.appendChild(renderer.domElement);

    // Add lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.7); // Soft white light
    scene.add(ambientLight);
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.3);
    directionalLight.position.set(0, 0, 10);
    scene.add(directionalLight);

    // Add ground plane
    const planeGeometry = new THREE.PlaneGeometry(2000, 1000); // Adjust size as needed
    const planeMaterial = new THREE.MeshBasicMaterial({
        color: 0x0a0a1e, // Very dark blue/black for ground
        side: THREE.DoubleSide
    });
    const plane = new THREE.Mesh(planeGeometry, planeMaterial);
    plane.position.z = -1; // Slightly behind other objects
    scene.add(plane);

    return { scene, camera, renderer };
}

/**
 * Handles window resize events for the camera and renderer.
 * @param {THREE.OrthographicCamera} camera - The camera to update.
 * @param {THREE.WebGLRenderer} renderer - The renderer to update.
 */
export function handleResize(camera, renderer) {
    camera.left = window.innerWidth / -2;
    camera.right = window.innerWidth / 2;
    camera.top = window.innerHeight / 2;
    camera.bottom = window.innerHeight / -2;
    camera.updateProjectionMatrix();

    renderer.setSize(window.innerWidth, window.innerHeight);
}