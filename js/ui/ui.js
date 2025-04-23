export class UIManager {
    constructor() {
        this.currentScreen = 'lobby';
        this.messageTimeout = null;
    }
    
    showLobby() {
        this.currentScreen = 'lobby';
        document.getElementById('lobby').style.display = 'block';
        document.getElementById('game-container').style.display = 'none';
        document.getElementById('game-over').style.display = 'none';
    }
    
    showGame() {
        this.currentScreen = 'game';
        document.getElementById('lobby').style.display = 'none';
        document.getElementById('game-container').style.display = 'block';
        document.getElementById('game-over').style.display = 'none';
    }
    
    showGameOver() {
        this.currentScreen = 'gameOver';
        document.getElementById('lobby').style.display = 'none';
        document.getElementById('game-container').style.display = 'none';
        document.getElementById('game-over').style.display = 'block';
    }
    
    updateEnergyBar(energy) {
        const energyBar = document.getElementById('energy-bar');
        const percentage = Math.max(0, Math.min(100, energy));
        energyBar.style.width = `${percentage}%`;
        
        // Change color based on energy level
        if (percentage > 60) {
            energyBar.style.background = 'linear-gradient(90deg, #4a00e0, #8e2de2)';
        } else if (percentage > 30) {
            energyBar.style.background = 'linear-gradient(90deg, #e09500, #e8d02e)';
        } else {
            energyBar.style.background = 'linear-gradient(90deg, #e03500, #e82e2e)';
        }
        
        // Update ability buttons
        const burstButton = document.getElementById('burst-button');
        const aegisButton = document.getElementById('aegis-button');
        
        burstButton.disabled = energy < 25;
        aegisButton.disabled = energy < 50;
    }
    
    updateResourceCounter(resources) {
        document.getElementById('resource-counter').textContent = `Resources: ${resources}`;
    }
    
    updateTeamScores(redScore, blueScore) {
        document.getElementById('red-team-score').textContent = `Red: ${redScore}`;
        document.getElementById('blue-team-score').textContent = `Blue: ${blueScore}`;
    }
    
    showGameMessage(message, duration = 3000) {
        const messageEl = document.getElementById('game-message');
        
        // Clear any existing timeout
        if (this.messageTimeout) {
            clearTimeout(this.messageTimeout);
        }
        
        // Set message and make visible
        messageEl.textContent = message;
        messageEl.style.opacity = '1';
        
        // Set timeout to hide message
        this.messageTimeout = setTimeout(() => {
            messageEl.style.opacity = '0';
        }, duration);
    }
    
    bindAbilityButtons(burstCallback, aegisCallback) {
        document.getElementById('burst-button').addEventListener('click', burstCallback);
        document.getElementById('aegis-button').addEventListener('click', aegisCallback);
    }
}

