/**
 * Checks for collisions between the local player and other players.
 * Sends collision requests to the network if interactions occur (e.g., Aegis collision).
 */
export function checkPlayerCollisions(localPlayerId, localPlayerPresence, otherPlayers, network) {
    if (!localPlayerPresence || !localPlayerPresence.position) return;

    const playerRadius = localPlayerPresence.radius || 20;

    Object.entries(otherPlayers).forEach(([otherPlayerId, otherPlayer]) => {
        const otherPresence = network.presence[otherPlayerId];
        if (!otherPresence || !otherPresence.position || !otherPresence.team) return;

        // Don't collide with teammates unless one has Aegis (potentially)
        // For now, only handle collisions triggering effects (Aegis vs non-Aegis)
        const isEnemy = localPlayerPresence.team !== otherPresence.team;

        const distance = Math.hypot(
            otherPresence.position.x - localPlayerPresence.position.x,
            otherPresence.position.y - localPlayerPresence.position.y
        );

        const collisionThreshold = playerRadius + (otherPresence.radius || 20);

        if (distance < collisionThreshold) {
            // Collision detected

            // --- Aegis vs Normal Player Collision ---
            const localHasAegis = localPlayerPresence.isUsingAegis;
            const otherHasAegis = otherPresence.isUsingAegis;

            if (localHasAegis && !otherHasAegis) {
                // Calculate knockback direction
                const dx = otherPresence.position.x - localPlayerPresence.position.x;
                const dy = otherPresence.position.y - localPlayerPresence.position.y;
                const magnitude = Math.sqrt(dx * dx + dy * dy);
                const knockbackStrength = 500; // Adjust as needed
                const knockbackVelocity = {
                    x: magnitude > 0 ? (dx / magnitude) * knockbackStrength : knockbackStrength,
                    y: magnitude > 0 ? (dy / magnitude) * knockbackStrength : 0
                };

                // Send request to the other player to apply knockback and potential egg drop
                network.requestPresenceUpdate(otherPlayerId, {
                    type: 'collision',
                    collisionType: 'player',
                    knockbackVelocity: knockbackVelocity,
                    position: otherPresence.position, // Position where collision occurred
                    fromTeam: localPlayerPresence.team
                });

                // Send event for visual/audio effects
                network.send({
                    type: 'gameEvent',
                    eventType: 'aegisCollision',
                    position: localPlayerPresence.position, // Center effect between players?
                    team: localPlayerPresence.team
                });

            } else if (!localHasAegis && otherHasAegis) {
                // The other player's client will handle sending the request to us.
                // We might want a small visual effect here too.
                 network.send({
                     type: 'gameEvent',
                     eventType: 'aegisCollision',
                     position: localPlayerPresence.position,
                     team: otherPresence.team // The team whose aegis hit
                 });
            }

            // --- Player vs Player (No Aegis) ---
            // Simple pushback could be handled client-side via physics resolution,
            // but might cause desync. For now, no specific action.

            // --- Player vs Player (Both Aegis) ---
            // Could cancel each other out, create a bigger effect, etc.
            // For now, no specific action.
        }
    });
}