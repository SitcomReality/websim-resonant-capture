import * as THREE from 'three';

/**
 * Creates a burst effect (line) visual.
 * @param {THREE.Scene} scene - The scene to add the effect to.
 * @param {object} startPosition - The start position {x, y}.
 * @param {object} endPosition - The end position {x, y}.
 * @returns {object} An effect object { mesh, createTime, duration }.
 */
export function createBurstEffectVisual(scene, startPosition, endPosition) {
    const startScreen = worldToScreen(startPosition);
    const endScreen = worldToScreen(endPosition);

    const material = new THREE.LineBasicMaterial({
        color: 0x00ffff, // Cyan color for burst
        transparent: true,
        opacity: 1
    });

    const points = [
        new THREE.Vector3(startScreen.x, startScreen.y, 0),
        new THREE.Vector3(endScreen.x, endScreen.y, 0)
    ];

    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    const line = new THREE.Line(geometry, material);
    scene.add(line);

    return {
        mesh: line,
        createTime: Date.now(),
        duration: 500 // ms
    };
}

/**
 * Creates an aegis activation effect (particle burst).
 * @param {THREE.Scene} scene - The scene to add the effect to.
 * @param {object} position - The position {x, y} where the effect occurs.
 * @returns {object} An effect object { mesh, createTime, duration }.
 */
export function createAegisEffectVisual(scene, position) {
    const screenPos = worldToScreen(position);
    const particleCount = 20;
    const particles = new THREE.Group();
    const radius = 30; // Radius of particle spread

    for (let i = 0; i < particleCount; i++) {
        const angle = (i / particleCount) * Math.PI * 2;
        const x = screenPos.x + Math.cos(angle) * radius;
        const y = screenPos.y + Math.sin(angle) * radius;

        const particleGeometry = new THREE.CircleGeometry(5, 8); // Small particle size
        const particleMaterial = new THREE.MeshBasicMaterial({
            color: 0x9c27b0, // Aegis color
            transparent: true,
            opacity: 1
        });

        const particle = new THREE.Mesh(particleGeometry, particleMaterial);
        particle.position.set(x, y, 0);
        particles.add(particle);
    }
    scene.add(particles);

    return {
        mesh: particles,
        createTime: Date.now(),
        duration: 1000 // ms
    };
}

/**
 * Creates a resource collection effect (floating "+1" text).
 * @param {THREE.Scene} scene - The scene to add the effect to.
 * @param {object} position - The position {x, y} where the effect occurs.
 * @returns {object} An effect object { mesh, createTime, duration, initialPosition }.
 */
export function createResourceCollectEffectVisual(scene, position) {
    const screenPos = worldToScreen(position);
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const context = canvas.getContext('2d');
    context.font = '28px Arial';
    context.fillStyle = 'yellow';
    context.textAlign = 'center';
    context.fillText('+1', 32, 32); // Centered text

    const texture = new THREE.CanvasTexture(canvas);
    const material = new THREE.SpriteMaterial({
        map: texture,
        transparent: true,
        opacity: 1
    });

    const sprite = new THREE.Sprite(material);
    sprite.position.set(screenPos.x, screenPos.y, 1); // Slightly in front
    sprite.scale.set(40, 40, 1); // Adjust sprite size
    scene.add(sprite);

    return {
        mesh: sprite,
        createTime: Date.now(),
        duration: 1000, // ms
        initialPosition: { x: screenPos.x, y: screenPos.y } // Store initial screen position for animation
    };
}

/**
 * Updates active visual effects (fading, movement) and removes expired ones.
 * @param {THREE.Scene} scene - The scene containing the effects.
 * @param {Array} effects - The array of active effect objects.
 * @returns {Array} The updated array of active effects.
 */
export function updateEffects(scene, effects) {
    const now = Date.now();
    return effects.filter(effect => {
        const age = now - effect.createTime;

        if (age >= effect.duration) {
            scene.remove(effect.mesh); // Remove expired effect from scene
            // Dispose geometry/material if necessary
            if (effect.mesh.geometry) effect.mesh.geometry.dispose();
            if (effect.mesh.material) effect.mesh.material.dispose();
            if (effect.mesh.children) { // Handle groups
                 effect.mesh.children.forEach(child => {
                      if (child.geometry) child.geometry.dispose();
                      if (child.material) child.material.dispose();
                      if (child.material && child.material.map) child.material.map.dispose();
                 })
            }
            if (effect.mesh.material?.map) effect.mesh.material.map.dispose();

            return false; // Remove from effects array
        }

        // Calculate opacity for fade-out
        const opacity = 1 - (age / effect.duration);

        // Apply opacity
        if (effect.mesh.material) {
            effect.mesh.material.opacity = opacity;
        } else if (effect.mesh.children) {
            // Apply to all children materials if it's a group
            effect.mesh.children.forEach(child => {
                if (child.material) {
                    child.material.opacity = opacity;
                }
            });
        }

        // Animate floating text for resource collection
        if (effect.initialPosition) {
             // Move upwards based on age
             const riseAmount = (age / effect.duration) * 30; // Adjust 30 for total rise distance
             effect.mesh.position.y = effect.initialPosition.y + riseAmount;
        }

        return true; // Keep active effect
    });
}

function worldToScreen(pos) {
    return {
        x: pos.x - window.innerWidth / 2,
        y: -pos.y + window.innerHeight / 2
    }
}