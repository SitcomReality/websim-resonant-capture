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
        console.log("APP: Subscribing to presence updates...");
        this.network.subscribePresence(this.updateLobby.bind(this));
        
        // Handle room state changes
        console.log("APP: Subscribing to room state updates...");
        this.network.subscribeRoomState(this.handleRoomStateChange.bind(this));
        
        // Setup message handlers
        this.network.onmessage = this.handleMessage.bind(this);
        
        // Initial lobby update
        this.updateLobby();
    }
    
    setupEventListeners() {
        // Team selection
        document.getElementById('join-red').addEventListener('click', () => {
            console.log("APP: Clicked Join Red");
            this.network.updatePresence({ team: 'red' });
        });
        
        document.getElementById('join-blue').addEventListener('click', () => {
            console.log("APP: Clicked Join Blue");
            this.network.updatePresence({ team: 'blue' });
        });
        
        // Start game button
        document.getElementById('start-game').addEventListener('click', () => {
            console.log("APP: Clicked Start Game");
            // Check if button is actually disabled first (visual check)
            if (document.getElementById('start-game').disabled) {
                 console.warn("APP: Start game button clicked while disabled.");
                 return;
            }
            this.network.updateRoomState({ gameState: 'starting', startTime: Date.now() + 3000 });
        });
        
        // Return to lobby button
        document.getElementById('return-lobby').addEventListener('click', () => {
            console.log("APP: Clicked Return to Lobby");
            this.ui.showLobby();
            this.network.updateRoomState({ gameState: 'lobby' });
            if (this.game) {
                this.game.destroy();
                this.game = null;
            }
        });
    }
    
    updateLobby() {
        console.log("APP: updateLobby called.");
        // console.log("APP: Current presence:", JSON.parse(JSON.stringify(this.network.presence))); // Optional: Log presence state

        const playerListEl = document.getElementById('player-list');
        playerListEl.innerHTML = ''; // Clear previous list

        const redTeam = [];
        const blueTeam = [];
        const spectators = [];

        // Ensure peers and presence are available
        if (!this.network.peers || !this.network.presence) {
             console.warn("APP: updateLobby - Peers or Presence not yet available.");
             // Maybe schedule a retry or wait? For now, just return.
             // Consider adding a loading state to the UI.
             playerListEl.innerHTML = 'Loading players...';
             // Disable buttons while loading
             document.getElementById('join-red').disabled = true;
             document.getElementById('join-blue').disabled = true;
             document.getElementById('start-game').disabled = true;
             return;
        } else {
             // Re-enable team buttons if peers/presence are loaded
             document.getElementById('join-red').disabled = false;
             document.getElementById('join-blue').disabled = false;
             // Start button state will be determined below
        }

        // Correctly iterate using Object.entries to get clientId
        Object.entries(this.network.peers).forEach(([clientId, peerInfo]) => {
            const presence = this.network.presence[clientId]; // Use clientId as the key

            // Check if presence exists for the peer
            if (!presence) {
                 // It's possible presence hasn't synced yet, especially on initial load or join.
                 // Treat as spectator for now.
                 console.warn(`APP: updateLobby - No presence found for peer ${clientId} (${peerInfo.username}). Assuming spectator.`);
                 // Pass necessary info for rendering
                 spectators.push({ id: clientId, username: peerInfo.username });
                 return;
            }

            const playerInfo = { id: clientId, username: peerInfo.username }; // Combine id and username

            if (presence.team === 'red') {
                redTeam.push(playerInfo);
            } else if (presence.team === 'blue') {
                blueTeam.push(playerInfo);
            } else {
                // Includes null or undefined teams
                spectators.push(playerInfo);
            }
        });

        console.log("APP: updateLobby - Teams:", { red: redTeam.length, blue: blueTeam.length, spectators: spectators.length });


        const createPlayerList = (players, teamName) => {
            if (players.length === 0) return '';

            const teamColor = teamName === 'Red' ? '#ff5252' : teamName === 'Blue' ? '#4fc3f7' : '#aaa';
            let html = `<div style="color: ${teamColor}; font-weight: bold; margin-top: 10px;">${teamName} Team (${players.length}):</div>`; // Add count

            // Use playerInfo.username from the correctly structured player list
            players.forEach(playerInfo => {
                html += `<div>${playerInfo.username}</div>`;
            });

            return html;
        };

        playerListEl.innerHTML = ''; // Clear loading message or previous list
        playerListEl.innerHTML += createPlayerList(redTeam, 'Red');
        playerListEl.innerHTML += createPlayerList(blueTeam, 'Blue');
        playerListEl.innerHTML += createPlayerList(spectators, 'Spectators');

        // Enable start button if we have at least one player on each team
        const startGameButton = document.getElementById('start-game');
        // Also check if the game isn't already starting/active from roomState
        const currentGameState = this.network.roomState?.gameState || 'lobby';
        const canStart = (redTeam.length > 0 || blueTeam.length > 0) && currentGameState === 'lobby';
        startGameButton.disabled = !canStart;
        console.log(`APP: updateLobby - Start button enabled: ${canStart} (Red: ${redTeam.length}, Blue: ${blueTeam.length}, State: ${currentGameState})`);
    }
    
    handleRoomStateChange() {
        console.log("APP: handleRoomStateChange called.");
        // console.log("APP: Current roomState:", JSON.parse(JSON.stringify(this.network.roomState))); // Optional: Log room state

        const gameState = this.network.roomState?.gameState || 'lobby'; // Use optional chaining
        console.log(`APP: handleRoomStateChange - Current gameState: ${gameState}`);

        // Update lobby buttons based on game state
        this.updateLobby(); // Re-run lobby logic to update button states based on gameState

        switch (gameState) {
            case 'lobby':
                if (this.ui.currentScreen !== 'lobby') { // Prevent unnecessary UI changes
                    this.ui.showLobby();
                    if (this.game) {
                        this.game.destroy();
                        this.game = null;
                    }
                }
                break;

            case 'starting':
                this.handleGameStarting();
                break;

            case 'active':
                if (!this.game) {
                    this.startGame();
                } else {
                     // If game exists but we somehow got back to 'active', maybe resume?
                     console.log("APP: handleRoomStateChange - Game already exists in 'active' state.");
                     if (!this.game.gameRunning) this.game.resume();
                }
                 if (this.ui.currentScreen !== 'game') { // Ensure game UI is shown
                    this.ui.showGame();
                }
                break;

            case 'ended':
                this.handleGameEnded();
                break;

            default:
                 console.warn(`APP: handleRoomStateChange - Unknown gameState: ${gameState}`);
                 // Optionally force back to lobby
                 // this.network.updateRoomState({ gameState: 'lobby' });
                 break; // Handle unknown state gracefully
        }
    }
    
    handleGameStarting() {
        const startTime = this.network.roomState.startTime;
        if (!startTime) {
             console.error("APP: handleGameStarting - startTime not found in roomState!");
             // Force back to lobby?
             this.network.updateRoomState({ gameState: 'lobby' });
             return;
        }
        
        const now = Date.now();
        const timeLeft = Math.max(0, Math.ceil((startTime - now) / 1000)); // Use ceil for better countdown display
        
        if (this.ui.currentScreen !== 'game') { // Ensure game UI is shown
            this.ui.showGame();
             if (this.game) { // If coming from game over, ensure game object is cleared
                this.game.destroy();
                this.game = null;
            }
        }
        
        if (timeLeft > 0) {
            this.ui.showGameMessage(`Game starting in ${timeLeft}...`);
            // Use requestAnimationFrame or a more robust timer if needed, but setTimeout is fine for now
            setTimeout(() => {
                // Check if state is still 'starting' before recursing
                if(this.network.roomState?.gameState === 'starting') {
                    this.handleGameStarting();
                }
            }, 1000);
        } else {
            // Check if we are the ones to transition state (avoid race conditions if possible)
            // Ideally, only one client (host?) should do this, but for now, any client can
             if (this.network.roomState?.gameState === 'starting') {
                 console.log("APP: handleGameStarting - Time up, transitioning to 'active'.");
                 this.network.updateRoomState({
                     gameState: 'active',
                     // startTime: Date.now(), // Keep original start time or update? Let's keep original for now.
                     redScore: 0,
                     blueScore: 0
                 });
             }
        }
    }
    
    startGame() {
        console.log("APP: startGame called.");
        this.ui.showGame(); // Ensure game screen is visible
        
        // Create new game instance
        this.game = new Game(this.network);
        
        // Initialize and start the game
        this.game.initialize();
    }
    
    handleGameEnded() {
        console.log("APP: handleGameEnded called.");
        if (this.game && this.game.gameRunning) { // Check if game is actually running before pausing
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
            const stats = presence.stats || {}; // Ensure stats object exists
            if (presence.team === 'red') {
                redTeam.push({ ...peer, stats: stats });
            } else if (presence.team === 'blue') {
                blueTeam.push({ ...peer, stats: stats });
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
        // console.log("APP: Received message:", data); // Optional: Log all messages
        
        switch (data.type) {
            case 'gameEvent':
                if (this.game) {
                    this.game.handleGameEvent(data);
                } else {
                     console.warn("APP: Received gameEvent but game is not active.", data);
                }
                break;
                
            case 'connected':
                console.log(`APP: Player connected: ${data.username} (${data.clientId})`);
                this.updateLobby(); // Update lobby when someone connects
                break;
                
            case 'disconnected':
                console.log(`APP: Player disconnected: ${data.username} (${data.clientId})`);
                this.updateLobby(); // Update lobby when someone disconnects
                 // Also need to handle if they were carrying an egg
                 if (this.game && this.network.roomState.gameState === 'active') {
                     // Check if the disconnected player was carrying an egg
                     ['red', 'blue'].forEach(team => {
                         const eggStateKey = `${team}EggState`;
                         const eggState = this.network.roomState[eggStateKey];
                         if (eggState?.carried && eggState.carriedBy === data.clientId) {
                             console.log(`APP: Player ${data.username} disconnected while carrying ${team} egg. Resetting egg.`);
                             // Reset egg state (needs map data)
                             const eggBasePos = team === 'red' ? this.game.map.getRedEggPosition() : this.game.map.getBlueEggPosition();
                              this.network.updateRoomState({
                                 [eggStateKey]: {
                                     position: eggBasePos,
                                     carried: false,
                                     carriedBy: null,
                                     dropTime: null
                                 }
                             });
                         }
                     });
                 }
                break;
                
             // Add default case for unhandled messages
             default:
                  if (!['presenceUpdate', 'roomStateUpdate'].includes(data.type)) { // Ignore internal sync messages
                     console.log("APP: Received unhandled message type:", data.type, data);
                  }
                 break;
        }
    }
}

// Initialize the application when the DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    console.log("APP: DOMContentLoaded, initializing App.");
    window.app = new App();
});