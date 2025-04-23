const ENERGY_REGEN_RATE = 5; // Energy per second
const MAX_ENERGY = 100;

let lastUpdateTime = 0;

/**
 * Updates the player's energy based on regeneration rate.
 * Sends network updates if energy changes.
 */
export function updateEnergy(playerPresence, network) {
    if (!playerPresence || playerPresence.isUsingAegis) {
        lastUpdateTime = 0; // Reset timer if aegis is active or no presence
        return; // No regeneration while Aegis is active or if presence is missing
    }

    const now = Date.now();
    if (!lastUpdateTime) {
        lastUpdateTime = now; // Initialize on first run
        return;
    }

    const deltaTime = (now - lastUpdateTime) / 1000; // Time since last update in seconds
    lastUpdateTime = now;

    const currentEnergy = playerPresence.energy || 0;
    if (currentEnergy < MAX_ENERGY) {
        const energyToAdd = ENERGY_REGEN_RATE * deltaTime;
        const newEnergy = Math.min(MAX_ENERGY, currentEnergy + energyToAdd);

        // Only send update if energy actually changes significantly (e.g., by a whole number)
        if (Math.floor(newEnergy) > Math.floor(currentEnergy)) {
            network.updatePresence({
                energy: newEnergy
            });
        }
    }
}