export class Map {
    constructor() {
        this.bounds = {
            left: 0,
            top: 0,
            right: 1600,
            bottom: 900
        };
        
        this.obstacles = [];
        this.redBase = { x: 100, y: 450 };
        this.blueBase = { x: 1500, y: 450 };
        this.redEggPosition = { x: 100, y: 450 };
        this.blueEggPosition = { x: 1500, y: 450 };
        this.redSpawn = { x: 200, y: 450 };
        this.blueSpawn = { x: 1400, y: 450 };
    }
    
    initialize(mapData) {
        // Set map bounds if provided
        if (mapData.bounds) {
            this.bounds = mapData.bounds;
        }
        
        // Set base positions if provided
        if (mapData.redBase) {
            this.redBase = mapData.redBase;
        }
        
        if (mapData.blueBase) {
            this.blueBase = mapData.blueBase;
        }
        
        // Set egg positions if provided
        if (mapData.redEggPosition) {
            this.redEggPosition = mapData.redEggPosition;
        }
        
        if (mapData.blueEggPosition) {
            this.blueEggPosition = mapData.blueEggPosition;
        }
        
        // Set spawn positions if provided
        if (mapData.redSpawn) {
            this.redSpawn = mapData.redSpawn;
        }
        
        if (mapData.blueSpawn) {
            this.blueSpawn = mapData.blueSpawn;
        }
        
        // Set obstacles
        this.obstacles = mapData.obstacles || this.getDefaultObstacles();
    }
    
    getDefaultMap() {
        return {
            bounds: {
                left: 0,
                top: 0,
                right: 1600,
                bottom: 900
            },
            obstacles: this.getDefaultObstacles(),
            redBase: { x: 100, y: 450 },
            blueBase: { x: 1500, y: 450 },
            redEggPosition: { x: 100, y: 450 },
            blueEggPosition: { x: 1500, y: 450 },
            redSpawn: { x: 200, y: 450 },
            blueSpawn: { x: 1400, y: 450 },
            resourceNodes: {
                'node1': { position: { x: 400, y: 200 }, resourceAmount: 10 },
                'node2': { position: { x: 400, y: 700 }, resourceAmount: 10 },
                'node3': { position: { x: 800, y: 200 }, resourceAmount: 10 },
                'node4': { position: { x: 800, y: 700 }, resourceAmount: 10 },
                'node5': { position: { x: 1200, y: 200 }, resourceAmount: 10 },
                'node6': { position: { x: 1200, y: 700 }, resourceAmount: 10 }
            }
        };
    }
    
    getDefaultObstacles() {
        return [
            // Center obstacles
            { x: 800, y: 300, width: 200, height: 50 },
            { x: 800, y: 600, width: 200, height: 50 },
            
            // Side obstacles
            { x: 400, y: 450, width: 50, height: 200 },
            { x: 1200, y: 450, width: 50, height: 200 }
        ];
    }
    
    getRedBasePosition() {
        return this.redBase;
    }
    
    getBlueBasePosition() {
        return this.blueBase;
    }
    
    getRedEggPosition() {
        return this.redEggPosition;
    }
    
    getBlueEggPosition() {
        return this.blueEggPosition;
    }
    
    getRedSpawnPosition() {
        return this.redSpawn;
    }
    
    getBlueSpawnPosition() {
        return this.blueSpawn;
    }
}

