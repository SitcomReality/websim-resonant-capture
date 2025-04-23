import { Player } from '../player.js';

/**
 * Adds or updates player objects in the local game state based on network presence.
 */
export function syncOtherPlayers(network, renderer, otherPlayers, localPlayerId) {
    const currentPresence = network.presence;
    const currentPeers = network.peers;
    const currentOtherPlayerIds = Object.keys(otherPlayers);

    // Add or update players based on presence
    Object.keys(currentPresence).forEach(playerId => {
        if (playerId !== localPlayerId) {
            const presence = currentPresence[playerId];
            const peer = currentPeers[playerId];

            if (!otherPlayers[playerId]) {
                const player = new Player(
                    playerId,
                    presence.team,
                    presence.position,
                    peer.username
                );
                otherPlayers[playerId] = player;
                renderer.addPlayer(player);
            } else {
                otherPlayers[playerId].team = presence.team;
                otherPlayers[playerId].position = presence.position;
                otherPlayers[playerId].hasEgg = presence.hasEgg;
                otherPlayers[playerId].isUsingAegis = presence.isUsingAegis;
            }
        }
    });

    // Remove disconnected players
    currentOtherPlayerIds.forEach(playerId => {
        if (!(playerId in currentPresence)) {
            const player = otherPlayers[playerId];
            if (player) {
                renderer.removePlayer(player);
                delete otherPlayers[playerId];
            }
        }
    });
}

/**
 * Removes players that are no longer present in the network state.
 */
export function removeDisconnectedPlayers(network, renderer, otherPlayers) {
    const currentPresence = network.presence;
    const currentOtherPlayerIds = Object.keys(otherPlayers);

    currentOtherPlayerIds.forEach(playerId => {
        if (!(playerId in currentPresence)) {
            const player = otherPlayers[playerId];
            if (player) {
                renderer.removePlayer(player);
                delete otherPlayers[playerId];
            }
        }
    });
}