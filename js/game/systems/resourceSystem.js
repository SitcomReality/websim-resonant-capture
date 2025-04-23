/**
 * Checks for collisions between the player and resource nodes.
 * If a collision occurs, requests a resource update from the network.
 */
export function checkResourceNodeCollisions(playerPresence, resourceNodes, network) {
    if (!playerPresence || !playerPresence.position) return;

    Object.values(resourceNodes).forEach(node => {
        // Check if the node object exists and has resources (check local cache first)
        if (!node || node.resources <= 0) return;

        const distance = Math.hypot(
            node.position.x - playerPresence.position.x,
            node.position.y - playerPresence.position.y
        );

        const collisionThreshold = (playerPresence.radius || 20) + node.radius;

        if (distance < collisionThreshold) {
            // Check server state to prevent double collection due to latency
             const nodeServerState = network.roomState?.resourceNodes?.[node.id];
             if (nodeServerState && nodeServerState.resources > 0) {
                 // Temporarily decrement local cache to reduce visual glitches
                 node.resources--;

                 // Request the server to decrement the node and increment player resources
                 network.updateRoomState({
                     resourceNodes: {
                         [node.id]: {
                             resources: nodeServerState.resources - 1
                         }
                     }
                 });

                 network.requestPresenceUpdate(network.clientId, {
                     type: 'resourceCollect',
                     amount: 1,
                     nodeId: node.id // Include node ID for potential validation server-side
                 });

                 // Send event for visual/audio effects
                 network.send({
                     type: 'gameEvent',
                     eventType: 'resourceCollect',
                     position: node.position,
                     playerId: network.clientId
                 });
             }
        }
    });
}

/**
 * Updates the local resource node objects based on network state.
 */
export function syncResourceNodes(network, localResourceNodes) {
    const serverNodesState = network.roomState?.resourceNodes;
    if (!serverNodesState) return;

    Object.entries(serverNodesState).forEach(([id, state]) => {
        if (localResourceNodes[id]) {
            localResourceNodes[id].resources = state.resources;
        }
        // Note: Assumes nodes are initialized elsewhere based on map data
    });
}