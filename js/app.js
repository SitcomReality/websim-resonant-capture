import { Game } from './game/game.js';
import { UIManager } from './ui/ui.js';
import { NetworkManager } from './network/network.js';

class App {
    constructor() {
        this.game = null;
        this.ui = new UIManager();
        this.network = new NetworkManager();
        
        this.init();
    }
    
    async init() {
        // Initialize network connection
        await this.network.initialize();
        
        // Set up UI event listeners
        this.setupEventListeners();
        
        // Update player list when presence changes
        this.network.subscribePresence(this.updateLobby.bind(this));
        
        // Handle room state changes
        this.network.subscribeRoomState(this.handleRoomStateChange.bind(this));
        
        // Setup message handlers
        this.network.onmessage = this.handleMessage.bind(this);
    }
    
    setupEventListeners() {
        // Team selection
        document.getElementById('join-red').addEventListener('click', () => {
            this.network.updatePresence({ team: 'red' });
        });
        
        document.getElementById('join-blue').addEventListener('click', () => {
            this.network.updatePresence({ team: 'blue' });
        });
        
        // Start game button
        document.getElementById('start-game').addEventListener('click', () => {
            this.network.updateRoomState({ gameState: 'starting', startTime: Date.now() + 3000 });
        });
        
        // Return to lobby button
        document.getElementById('return-lobby').addEventListener('click', () => {
            this.ui.showLobby();
            this.network.updateRoomState({ gameState: 'lobby' });
            if (this.game) {
                this.game.destroy();
                this.game = null;
            }
        });
    }
    
    updateLobby() {
        const playerListEl = document.getElementById('player-list');
        playerListEl.innerHTML = '';
        
        const redTeam = [];
        const blueTeam = [];
        const spectators = [];
        
        Object.values(this.network.peers).forEach(peer => {
            const presence = this.network.presence[peer.id] || {};
            if (presence.team === 'red') {
                redTeam.push(peer);
            } else if (presence.team === 'blue') {
                blueTeam.push(peer);
            } else {
                spectators.push(peer);
            }
        });
        
        const createPlayerList = (players, teamName) => {
            if (players.length === 0) return '';
            
            const teamColor = teamName === 'Red' ? '#ff5252' : teamName === 'Blue' ? '#4fc3f7' : '#aaa';
            let html = `<div style="color: ${teamColor}; font-weight: bold; margin-top: 10px;">${teamName} Team:</div>`;
            
            players.forEach(player => {
                html += `<div>${player.username}</div>`;
            });
            
            return html;
        };
        
        playerListEl.innerHTML += createPlayerList(redTeam, 'Red');
        playerListEl.innerHTML += createPlayerList(blueTeam, 'Blue');
        playerListEl.innerHTML += createPlayerList(spectators, 'Spectators');
        
        // Enable start button if we have at least one player on each team
        document.getElementById('start-game').disabled = redTeam.length === 0 || blueTeam.length === 0;
    }
    
    handleRoomStateChange() {
        const gameState = this.network.roomState.gameState || 'lobby';
        
        switch (gameState) {
            case 'lobby':
                this.ui.showLobby();
                if (this.game) {
                    this.game.destroy();
                    this.game = null;
                }
                break;
                
            case 'starting':
                this.handleGameStarting();
                break;
                
            case 'active':
                if (!this.game) {
                    this.startGame();
                }
                break;
                
            case 'ended':
                this.handleGameEnded();
                break;
        }
    }
    
    handleGameStarting() {
        const startTime = this.network.roomState.startTime;
        const now = Date.now();
        const timeLeft = Math.max(0, Math.floor((startTime - now) / 1000));
        
        if (timeLeft > 0) {
            this.ui.showGameMessage(`Game starting in ${timeLeft}...`);
            setTimeout(() => this.handleGameStarting(), 1000);
        } else {
            this.network.updateRoomState({ 
                gameState: 'active', 
                startTime: Date.now(),
                redScore: 0,
                blueScore: 0
            });
        }
    }
    
    startGame() {
        this.ui.showGame();
        
        // Create new game instance
        this.game = new Game(this.network);
        
        // Initialize and start the game
        this.game.initialize();
    }
    
    handleGameEnded() {
        if (this.game) {
            this.game.pause();
        }
        
        const redScore = this.network.roomState.redScore || 0;
        const blueScore = this.network.roomState.blueScore || 0;
        
        let winnerText = '';
        if (redScore > blueScore) {
            winnerText = '<span style="color: #ff5252;">Red Team Wins!</span>';
        } else if (blueScore > redScore) {
            winnerText = '<span style="color: #4fc3f7;">Blue Team Wins!</span>';
        } else {
            winnerText = 'It\'s a Tie!';
        }
        
        document.getElementById('winner-display').innerHTML = `${winnerText}<br>Score: Red ${redScore} - ${blueScore} Blue`;
        
        // Display player stats
        const statsEl = document.getElementById('player-stats');
        statsEl.innerHTML = '';
        
        const redTeam = [];
        const blueTeam = [];
        
        Object.values(this.network.peers).forEach(peer => {
            const presence = this.network.presence[peer.id] || {};
            if (presence.team === 'red') {
                redTeam.push({ ...peer, stats: presence.stats || {} });
            } else if (presence.team === 'blue') {
                blueTeam.push({ ...peer, stats: presence.stats || {} });
            }
        });
        
        const createStatsTable = (players, teamName) => {
            if (players.length === 0) return '';
            
            const teamColor = teamName === 'Red' ? '#ff5252' : '#4fc3f7';
            let html = `<div style="color: ${teamColor}; font-weight: bold; margin-top: 10px;">${teamName} Team:</div>`;
            
            html += '<table style="width: 100%; border-collapse: collapse; margin-top: 5px;">';
            html += '<tr><th style="text-align: left;">Player</th><th>Captures</th><th>Resources</th></tr>';
            
            players.forEach(player => {
                const stats = player.stats || {};
                html += `<tr>
                    <td>${player.username}</td>
                    <td style="text-align: center;">${stats.captures || 0}</td>
                    <td style="text-align: center;">${stats.resourcesCollected || 0}</td>
                </tr>`;
            });
            
            html += '</table>';
            return html;
        };
        
        statsEl.innerHTML += createStatsTable(redTeam, 'Red');
        statsEl.innerHTML += createStatsTable(blueTeam, 'Blue');
        
        this.ui.showGameOver();
    }
    
    handleMessage(event) {
        const data = event.data;
        
        switch (data.type) {
            case 'gameEvent':
                if (this.game) {
                    this.game.handleGameEvent(data);
                }
                break;
                
            case 'connected':
                console.log(`Player connected: ${data.username} (${data.clientId})`);
                break;
                
            case 'disconnected':
                console.log(`Player disconnected: ${data.username} (${data.clientId})`);
                break;
        }
    }
}

// Initialize the application when the DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.app = new App();
});

