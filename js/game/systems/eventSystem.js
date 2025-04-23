/**
 * Handles game events broadcasted over the network.
 * Triggers visual effects and UI updates based on event type.
 */
export function handleGameEvent(event, renderer, ui) {
    switch (event.eventType) {
        case 'resourceCollect':
            if (event.position) {
                renderer.createResourceCollectEffect(event.position);
                // Maybe play a sound effect here
            }
            break;

        case 'burst':
            if (event.startPosition && event.endPosition) {
                renderer.createBurstEffect(event.startPosition, event.endPosition);
                // Maybe play a sound effect
            }
            break;

        case 'aegisActivate':
            if (event.position) {
                renderer.createAegisEffect(event.position);
                // Maybe play activation sound
            }
            break;

         case 'aegisCollision':
             if (event.position) {
                 // Could create a different effect for collision impact
                 // renderer.createAegisCollisionEffect(event.position);
                 // Maybe play impact sound
             }
             break;

        case 'eggPickup':
             if (event.username && event.team) {
                const teamColor = event.team === 'red' ? '#ff5252' : '#4fc3f7';
                const enemyTeam = event.team === 'red' ? 'Blue' : 'Red';
                ui.showGameMessage(`<span style="color: ${teamColor}">${event.username}</span> picked up the ${enemyTeam} Egg!`);
             }
            break;

        case 'eggCapture':
             if (event.username && event.team) {
                const teamColor = event.team === 'red' ? '#ff5252' : '#4fc3f7';
                ui.showGameMessage(`<span style="color: ${teamColor}">${event.username}</span> captured the Egg!`);
                // Maybe play capture sound/ fanfare
             }
            break;

        case 'eggDrop':
            if (event.username && event.team) {
                const teamColor = event.team === 'red' ? '#ff5252' : '#4fc3f7';
                 const eggTeamName = event.team === 'red' ? 'Red' : 'Blue';
                 ui.showGameMessage(`<span style="color: ${teamColor}">${event.username}</span> dropped the ${eggTeamName} Egg!`);
                 // Maybe play drop sound
                 // Maybe create a visual effect at the drop location event.position
            }
            break;

        default:
            console.log('Unhandled game event:', event);
            break;
    }
}