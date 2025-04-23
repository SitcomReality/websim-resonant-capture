const BURST_COST = 25;
const AEGIS_COST = 50;
const BURST_DISTANCE = 150; // Distance to burst forward

/**
 * Attempts to use the Infused Burst ability.
 * Checks energy, calculates target position, and sends network updates.
 */
export function useInfusedBurst(playerPresence, input, physics, network) {
    if (!playerPresence || playerPresence.energy < BURST_COST) {
        return; // Not enough energy or player not ready
    }

    // Determine burst direction based on movement keys
    let dx = 0;
    let dy = 0;
    if (input.isKeyDown('up')) dy -= 1;
    if (input.isKeyDown('down')) dy += 1;
    if (input.isKeyDown('left')) dx -= 1;
    if (input.isKeyDown('right')) dx += 1;

    // If no direction key is pressed, default to forward (or handle differently)
    if (dx === 0 && dy === 0) {
        // Maybe burst in the direction the player is facing if we track that?
        // For now, let's just prevent burst if not moving.
        return;
    }

    const length = Math.hypot(dx, dy);
    if (length > 0) {
        dx /= length;
        dy /= length;
    }

    const startPosition = playerPresence.position;
    const targetPosition = {
        x: startPosition.x + dx * BURST_DISTANCE,
        y: startPosition.y + dy * BURST_DISTANCE
    };

    // Resolve collisions for the target position
    const finalPosition = physics.resolveCollisions(
        startPosition,
        targetPosition,
        playerPresence.radius || 20
    );

    // Consume energy and update position via network
    network.updatePresence({
        energy: playerPresence.energy - BURST_COST,
        position: finalPosition,
        velocity: { x: 0, y: 0 } // Stop movement after burst
    });

    // Send event for visual effect
    network.send({
        type: 'gameEvent',
        eventType: 'burst',
        startPosition: startPosition,
        endPosition: finalPosition,
        playerId: network.clientId,
        team: playerPresence.team
    });
}

/**
 * Attempts to activate the Resonance Aegis ability.
 * Checks energy and sends network updates.
 */
export function useResonanceAegis(playerPresence, network) {
     if (!playerPresence || playerPresence.energy < AEGIS_COST || playerPresence.isUsingAegis) {
         return; // Not enough energy, already using, or player not ready
     }

     // Consume energy and activate Aegis via network
     network.updatePresence({
         energy: playerPresence.energy - AEGIS_COST,
         isUsingAegis: true
     });

     // Send event for visual effect activation
     network.send({
         type: 'gameEvent',
         eventType: 'aegisActivate',
         position: playerPresence.position,
         playerId: network.clientId,
         team: playerPresence.team
     });

     // Note: Aegis deactivation is handled by the 'keyup' listener in game.js
}