import { Map } from '../map.js'; // Import Map to access base positions

/**
 * Checks for player interactions with eggs (pickup or capture).
 * Sends appropriate requests/updates to the network.
 */
export function checkEggInteractions(playerPresence, eggs, map, network) {
    if (!playerPresence || !playerPresence.position || !playerPresence.team) return;

    const team = playerPresence.team;
    const enemyTeam = team === 'red' ? 'blue' : 'red';
    const playerRadius = playerPresence.radius || 20;

    // --- Check for Egg Pickup ---
    if (!playerPresence.hasEgg) {
        const enemyEgg = eggs[enemyTeam];
        const enemyEggState = network.roomState[`${enemyTeam}EggState`];

        // Ensure egg and its state exist, it's not carried, and not in cooldown
        if (
            enemyEgg &&
            enemyEggState &&
            !enemyEggState.carried &&
            (!enemyEggState.dropTime || Date.now() - enemyEggState.dropTime > 3000) // 3 sec cooldown
        ) {
            const distance = Math.hypot(
                enemyEgg.position.x - playerPresence.position.x,
                enemyEgg.position.y - playerPresence.position.y
            );

            const pickupThreshold = playerRadius + enemyEgg.radius;

            if (distance < pickupThreshold) {
                // Request egg pickup from self
                network.requestPresenceUpdate(network.clientId, {
                    type: 'eggPickup',
                    team: enemyTeam // The team whose egg is being picked up
                });

                // Update egg state in room state (optimistic update, server confirms)
                network.updateRoomState({
                    [`${enemyTeam}EggState`]: {
                        ...enemyEggState,
                        carried: true,
                        carriedBy: network.clientId,
                        position: playerPresence.position // Update position to player's
                    }
                });
            }
        }
    }
    // --- Check for Egg Capture ---
    else {
        // Ensure player is carrying the correct (enemy) egg
         const carriedEggTeam = playerPresence.carryingEggTeam; // Assumes presence includes this
         if (carriedEggTeam !== enemyTeam) {
             // This case might happen briefly due to latency, ignore or log warning
             // console.warn("Player carrying egg but presence doesn't match enemy team.");
             return;
         }

        const basePosition = team === 'red' ? map.getRedBasePosition() : map.getBlueBasePosition();
        const baseRadius = 50; // Radius of the base capture zone

        const distance = Math.hypot(
            basePosition.x - playerPresence.position.x,
            basePosition.y - playerPresence.position.y
        );

        const captureThreshold = playerRadius + baseRadius;

        if (distance < captureThreshold) {
            // Request egg return/capture from self
            network.requestPresenceUpdate(network.clientId, {
                type: 'eggReturn'
            });

            // Reset enemy egg position in room state (optimistic)
            const enemyEggBasePos = enemyTeam === 'red' ? map.getRedEggPosition() : map.getBlueEggPosition();
            network.updateRoomState({
                [`${enemyTeam}EggState`]: {
                     // Reset necessary fields
                     position: enemyEggBasePos,
                     carried: false,
                     carriedBy: null,
                     dropTime: null // Clear drop timer
                }
            });
        }
    }
}

/**
 * Updates the local egg objects based on network room state.
 */
export function syncEggs(network, localEggs, otherPlayers, localPlayer) {
    ['red', 'blue'].forEach(team => {
        const eggState = network.roomState[`${team}EggState`];
        const localEgg = localEggs[team];

        if (eggState && localEgg) {
            localEgg.carried = eggState.carried;

            if (eggState.carried && eggState.carriedBy) {
                 // Find the carrier (could be local player or another player)
                 let carrierPresence = null;
                 if (eggState.carriedBy === network.clientId) {
                     carrierPresence = network.presence[network.clientId];
                 } else if (otherPlayers[eggState.carriedBy]) {
                      carrierPresence = network.presence[eggState.carriedBy]; // Use network presence for position
                 }

                 if (carrierPresence && carrierPresence.position) {
                     localEgg.position = carrierPresence.position;
                     // Update player's carrying state if it's them
                     if(eggState.carriedBy === network.clientId && localPlayer) {
                         localPlayer.hasEgg = true;
                     }
                 }
            } else {
                // If not carried, position is from state
                localEgg.position = eggState.position;
            }
        }
    });
}