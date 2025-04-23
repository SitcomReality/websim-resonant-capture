export class NetworkManager {
    constructor() {
        this.room = null;
        this.onmessage = null;
    }
    
    async initialize() {
        try {
            // Initialize WebsimSocket connection
            this.room = new WebsimSocket();
            await this.room.initialize();
            
            // Set default presence values for this client
            this.updatePresence({
                team: null,
                position: { x: 0, y: 0 },
                velocity: { x: 0, y: 0 },
                energy: 100,
                resources: 0,
                hasEgg: false,
                isUsingAegis: false,
                stats: {
                    captures: 0,
                    resourcesCollected: 0
                }
            });
            
            // Setup message forwarding
            this.room.onmessage = (event) => {
                if (this.onmessage) {
                    this.onmessage(event);
                }
            };
            
            // Subscribe to presence update requests
            this.room.subscribePresenceUpdateRequests(this.handlePresenceUpdateRequest.bind(this));
            
            console.log('Network connection established');
            return true;
        } catch (error) {
            console.error('Failed to initialize network connection:', error);
            return false;
        }
    }
    
    get presence() {
        return this.room ? this.room.presence : {};
    }
    
    get roomState() {
        return this.room ? this.room.roomState : {};
    }
    
    get peers() {
        return this.room ? this.room.peers : {};
    }
    
    get clientId() {
        return this.room ? this.room.clientId : null;
    }
    
    updatePresence(presenceData) {
        if (this.room) {
            this.room.updatePresence(presenceData);
        }
    }
    
    updateRoomState(stateData) {
        if (this.room) {
            this.room.updateRoomState(stateData);
        }
    }
    
    requestPresenceUpdate(clientId, update) {
        if (this.room) {
            this.room.requestPresenceUpdate(clientId, update);
        }
    }
    
    subscribePresence(callback) {
        if (this.room) {
            return this.room.subscribePresence(callback);
        }
        return () => {};
    }
    
    subscribeRoomState(callback) {
        if (this.room) {
            return this.room.subscribeRoomState(callback);
        }
        return () => {};
    }
    
    send(event) {
        if (this.room) {
            this.room.send(event);
        }
    }
    
    handlePresenceUpdateRequest(updateRequest, fromClientId) {
        const clientPresence = this.presence[this.clientId] || {};
        
        switch (updateRequest.type) {
            case 'collision':
                this.handleCollisionRequest(updateRequest, fromClientId, clientPresence);
                break;
                
            case 'eggPickup':
                if (!clientPresence.hasEgg && updateRequest.team !== clientPresence.team) {
                    this.updatePresence({
                        hasEgg: true
                    });
                    
                    // Notify everyone about egg pickup
                    this.send({
                        type: 'gameEvent',
                        eventType: 'eggPickup',
                        team: clientPresence.team,
                        playerId: this.clientId,
                        username: this.peers[this.clientId].username
                    });
                }
                break;
                
            case 'eggReturn':
                if (clientPresence.hasEgg) {
                    // Update score in room state
                    const scoreKey = clientPresence.team === 'red' ? 'redScore' : 'blueScore';
                    const currentScore = this.roomState[scoreKey] || 0;
                    
                    const updateData = {};
                    updateData[scoreKey] = currentScore + 1;
                    
                    // Check if game should end
                    if (currentScore + 1 >= 3) {
                        updateData.gameState = 'ended';
                        updateData.endTime = Date.now();
                    }
                    
                    this.updateRoomState(updateData);
                    
                    // Update player stats
                    const newStats = {
                        ...clientPresence.stats,
                        captures: (clientPresence.stats.captures || 0) + 1
                    };
                    
                    this.updatePresence({
                        hasEgg: false,
                        stats: newStats
                    });
                    
                    // Notify everyone about egg capture
                    this.send({
                        type: 'gameEvent',
                        eventType: 'eggCapture',
                        team: clientPresence.team,
                        playerId: this.clientId,
                        username: this.peers[this.clientId].username
                    });
                }
                break;
                
            case 'resourceCollect':
                if (updateRequest.amount > 0) {
                    const newResources = (clientPresence.resources || 0) + updateRequest.amount;
                    const newStats = {
                        ...clientPresence.stats,
                        resourcesCollected: (clientPresence.stats.resourcesCollected || 0) + updateRequest.amount
                    };
                    
                    this.updatePresence({
                        resources: newResources,
                        stats: newStats
                    });
                }
                break;
        }
    }
    
    handleCollisionRequest(updateRequest, fromClientId, clientPresence) {
        // Handle player-player collisions
        if (updateRequest.collisionType === 'player') {
            const fromPresence = this.presence[fromClientId] || {};
            
            // If the other player has aegis and we don't, we get knocked back
            if (fromPresence.isUsingAegis && !clientPresence.isUsingAegis) {
                this.updatePresence({
                    velocity: {
                        x: updateRequest.knockbackVelocity.x,
                        y: updateRequest.knockbackVelocity.y
                    }
                });
                
                // If we're carrying the egg and hit by opponent with aegis, drop the egg
                if (clientPresence.hasEgg && fromPresence.team !== clientPresence.team) {
                    this.updatePresence({ hasEgg: false });
                    
                    // Reset egg position in room state
                    const targetTeam = clientPresence.team === 'red' ? 'blue' : 'red';
                    this.updateRoomState({
                        [`${targetTeam}EggState`]: {
                            ...this.roomState[`${targetTeam}EggState`],
                            carried: false,
                            position: {
                                x: updateRequest.position.x,
                                y: updateRequest.position.y
                            },
                            dropTime: Date.now()
                        }
                    });
                    
                    // Notify everyone about egg drop
                    this.send({
                        type: 'gameEvent',
                        eventType: 'eggDrop',
                        team: targetTeam,
                        position: {
                            x: updateRequest.position.x,
                            y: updateRequest.position.y
                        },
                        playerId: this.clientId,
                        username: this.peers[this.clientId].username
                    });
                }
            }
        }
    }
}

