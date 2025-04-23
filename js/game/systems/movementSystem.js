/**
 * Updates the player's position based on input and resolves collisions.
 * Sends position updates over the network if changed.
 */
export function updatePlayerMovement(playerPresence, input, physics, network, deltaTime) {
    if (!playerPresence || !playerPresence.position) return;

    // Calculate movement direction from input state
    let dx = 0;
    let dy = 0;

    if (input.isKeyDown('up')) dy -= 1;
    if (input.isKeyDown('down')) dy += 1;
    if (input.isKeyDown('left')) dx -= 1;
    if (input.isKeyDown('right')) dx += 1;

    // Normalize diagonal movement
    const length = Math.hypot(dx, dy);
    if (length > 0) {
        dx /= length;
        dy /= length;
    }

    // Apply movement speed (slower when carrying egg)
    const speed = playerPresence.hasEgg ? 150 : 250; // Adjusted speeds
    const moveX = dx * speed;
    const moveY = dy * speed;

    // Calculate potential new position
    const newPosition = {
        x: playerPresence.position.x + moveX * deltaTime,
        y: playerPresence.position.y + moveY * deltaTime,
    };

    // Resolve collisions with map boundaries and obstacles
    const adjustedPosition = physics.resolveCollisions(
        playerPresence.position,
        newPosition,
        20 // Player radius
    );

    // Only update network if position actually changed
    if (
        adjustedPosition.x !== playerPresence.position.x ||
        adjustedPosition.y !== playerPresence.position.y ||
        moveX !== (playerPresence.velocity?.x || 0) || // Also send if velocity changes
        moveY !== (playerPresence.velocity?.y || 0)
    ) {
        network.updatePresence({
            position: adjustedPosition,
            velocity: { x: moveX, y: moveY } // Send current intended velocity
        });
        // Note: The presence update will eventually update the local player object via subscription
    } else if ((playerPresence.velocity?.x || 0) !== 0 || (playerPresence.velocity?.y || 0) !== 0) {
         // If stopped moving, send velocity update
         network.updatePresence({
             velocity: { x: 0, y: 0 }
         });
    }
}