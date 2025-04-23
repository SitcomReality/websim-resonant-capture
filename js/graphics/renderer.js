import * as THREE from 'three';

export class Renderer {
    constructor() {
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.container = null;
        
        // Object collections
        this.players = {};
        this.resourceNodes = {};
        this.eggs = {};
        this.effects = [];
        
        // Map elements
        this.mapObjects = [];
    }
    
    initialize(container) {
        this.container = container;
        
        // Create scene
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x1a1a2e);
        
        // Create camera
        this.camera = new THREE.OrthographicCamera(
            window.innerWidth / -2,
            window.innerWidth / 2,
            window.innerHeight / 2,
            window.innerHeight / -2,
            1,
            1000
        );
        this.camera.position.z = 10;
        
        // Create renderer
        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        container.appendChild(this.renderer.domElement);
        
        // Add lighting
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
        this.scene.add(ambientLight);
        
        const directionalLight = new THREE.DirectionalLight(0xffffff, 0.3);
        directionalLight.position.set(0, 0, 10);
        this.scene.add(directionalLight);
        
        // Handle window resize
        window.addEventListener('resize', this.onWindowResize.bind(this));
        
        // Add ground plane
        this.addGroundPlane();
    }
    
    onWindowResize() {
        this.camera.left = window.innerWidth / -2;
        this.camera.right = window.innerWidth / 2;
        this.camera.top = window.innerHeight / 2;
        this.camera.bottom = window.innerHeight / -2;
        this.camera.updateProjectionMatrix();
        
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }
    
    addGroundPlane() {
        const planeGeometry = new THREE.PlaneGeometry(2000, 1000);
        const planeMaterial = new THREE.MeshBasicMaterial({ 
            color: 0x0a0a1e,
            side: THREE.DoubleSide
        });
        const plane = new THREE.Mesh(planeGeometry, planeMaterial);
        this.scene.add(plane);
    }
    
    setMap(map) {
        // Clear existing map objects
        this.mapObjects.forEach(obj => this.scene.remove(obj));
        this.mapObjects = [];
        
        // Add bases
        this.addBase(map.getRedBasePosition(), 0xff5252);
        this.addBase(map.getBlueBasePosition(), 0x4fc3f7);
        
        // Add obstacles
        map.obstacles.forEach(obstacle => {
            this.addObstacle(obstacle);
        });
        
        // Add boundary
        this.addBoundary(map.bounds);
    }
    
    addBase(position, color) {
        const baseGeometry = new THREE.CircleGeometry(50, 32);
        const baseMaterial = new THREE.MeshBasicMaterial({ 
            color: color,
            opacity: 0.3,
            transparent: true
        });
        const base = new THREE.Mesh(baseGeometry, baseMaterial);
        base.position.set(position.x - window.innerWidth/2, -position.y + window.innerHeight/2, 0);
        
        this.scene.add(base);
        this.mapObjects.push(base);
    }
    
    addObstacle(obstacle) {
        const obstacleGeometry = new THREE.BoxGeometry(obstacle.width, obstacle.height, 1);
        const obstacleMaterial = new THREE.MeshLambertMaterial({ color: 0x4a4a6a });
        const obstacleMesh = new THREE.Mesh(obstacleGeometry, obstacleMaterial);
        
        obstacleMesh.position.set(
            obstacle.x - window.innerWidth/2, 
            -obstacle.y + window.innerHeight/2, 
            0
        );
        
        this.scene.add(obstacleMesh);
        this.mapObjects.push(obstacleMesh);
    }
    
    addBoundary(bounds) {
        const width = bounds.right - bounds.left;
        const height = bounds.bottom - bounds.top;
        
        const edgeGeometry = new THREE.EdgesGeometry(
            new THREE.BoxGeometry(width, height, 1)
        );
        const edgeMaterial = new THREE.LineBasicMaterial({ color: 0x6666aa });
        const boundary = new THREE.LineSegments(edgeGeometry, edgeMaterial);
        
        boundary.position.set(
            (bounds.left + width/2) - window.innerWidth/2, 
            -(bounds.top + height/2) + window.innerHeight/2, 
            0
        );
        
        this.scene.add(boundary);
        this.mapObjects.push(boundary);
    }
    
    addPlayer(player) {
        // Create player mesh
        const geometry = new THREE.CircleGeometry(player.radius, 32);
        const material = new THREE.MeshLambertMaterial({ color: player.color });
        const mesh = new THREE.Mesh(geometry, material);
        
        // Create name label
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 64;
        const context = canvas.getContext('2d');
        context.font = '24px Arial';
        context.fillStyle = 'white';
        context.textAlign = 'center';
        context.fillText(player.username, 128, 24);
        
        const texture = new THREE.CanvasTexture(canvas);
        const labelMaterial = new THREE.SpriteMaterial({ 
            map: texture,
            transparent: true
        });
        const label = new THREE.Sprite(labelMaterial);
        label.scale.set(100, 25, 1);
        label.position.y = 30;
        
        // Create aegis effect (initially invisible)
        const aegisGeometry = new THREE.RingGeometry(player.radius, player.radius + 10, 32);
        const aegisMaterial = new THREE.MeshBasicMaterial({ 
            color: 0x9c27b0,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.7,
            visible: false
        });
        const aegisMesh = new THREE.Mesh(aegisGeometry, aegisMaterial);
        
        // Create egg indicator (initially invisible)
        const eggGeometry = new THREE.CircleGeometry(8, 16);
        const eggMaterial = new THREE.MeshBasicMaterial({
            color: player.team === 'red' ? 0x2979ff : 0xff3d00,
            visible: false
        });
        const eggMesh = new THREE.Mesh(eggGeometry, eggMaterial);
        eggMesh.position.set(0, 0, 1);
        
        // Create player group
        const group = new THREE.Group();
        group.add(mesh);
        group.add(label);
        group.add(aegisMesh);
        group.add(eggMesh);
        
        // Position group
        this.updatePlayerPosition(group, player.position);
        
        // Add to scene
        this.scene.add(group);
        
        // Store reference
        this.players[player.id] = {
            mesh: group,
            aegisMesh,
            eggMesh,
            player
        };
    }
    
    updatePlayerPosition(mesh, position) {
        mesh.position.set(
            position.x - window.innerWidth/2, 
            -position.y + window.innerHeight/2, 
            0
        );
    }
    
    addResourceNode(node) {
        const geometry = new THREE.CircleGeometry(node.radius, 16);
        const material = new THREE.MeshBasicMaterial({ color: 0x8e44ad });
        const mesh = new THREE.Mesh(geometry, material);
        
        mesh.position.set(
            node.position.x - window.innerWidth/2, 
            -node.position.y + window.innerHeight/2, 
            0
        );
        
        // Create label for resource count
        const canvas = document.createElement('canvas');
        canvas.width = 64;
        canvas.height = 64;
        const context = canvas.getContext('2d');
        context.font = '24px Arial';
        context.fillStyle = 'white';
        context.textAlign = 'center';
        context.fillText(node.resources, 32, 24);
        
        const texture = new THREE.CanvasTexture(canvas);
        const labelMaterial = new THREE.SpriteMaterial({ 
            map: texture,
            transparent: true
        });
        const label = new THREE.Sprite(labelMaterial);
        label.scale.set(30, 30, 1);
        
        // Create node group
        const group = new THREE.Group();
        group.add(mesh);
        group.add(label);
        
        this.scene.add(group);
        
        this.resourceNodes[node.id] = {
            mesh: group,
            label,
            node,
            lastResourceCount: node.resources
        };
    }
    
    addEgg(egg) {
        const geometry = new THREE.CircleGeometry(egg.radius, 16);
        const material = new THREE.MeshLambertMaterial({ color: egg.color });
        const mesh = new THREE.Mesh(geometry, material);
        
        this.updateEggPosition(mesh, egg.position);
        
        this.scene.add(mesh);
        
        this.eggs[egg.team] = {
            mesh,
            egg
        };
    }
    
    updateEggPosition(mesh, position) {
        mesh.position.set(
            position.x - window.innerWidth/2, 
            -position.y + window.innerHeight/2, 
            0
        );
    }
    
    createBurstEffect(startPosition, endPosition) {
        // Create line between start and end positions
        const material = new THREE.LineBasicMaterial({
            color: 0x00ffff,
            transparent: true,
            opacity: 1
        });
        
        const points = [
            new THREE.Vector3(
                startPosition.x - window.innerWidth/2, 
                -startPosition.y + window.innerHeight/2,
                0
            ),
            new THREE.Vector3(
                endPosition.x - window.innerWidth/2, 
                -endPosition.y + window.innerHeight/2,
                0
            )
        ];
        
        const geometry = new THREE.BufferGeometry().setFromPoints(points);
        const line = new THREE.Line(geometry, material);
        
        this.scene.add(line);
        
        // Fade out and remove after a delay
        const effect = {
            mesh: line,
            createTime: Date.now(),
            duration: 500 // ms
        };
        
        this.effects.push(effect);
    }
    
    createAegisEffect(position) {
        // Create particle burst effect
        const particleCount = 20;
        const particles = new THREE.Group();
        
        for (let i = 0; i < particleCount; i++) {
            const angle = (i / particleCount) * Math.PI * 2;
            const radius = 30;
            
            const x = position.x + Math.cos(angle) * radius;
            const y = position.y + Math.sin(angle) * radius;
            
            const particleGeometry = new THREE.CircleGeometry(5, 8);
            const particleMaterial = new THREE.MeshBasicMaterial({
                color: 0x9c27b0,
                transparent: true,
                opacity: 1
            });
            
            const particle = new THREE.Mesh(particleGeometry, particleMaterial);
            particle.position.set(
                x - window.innerWidth/2, 
                -y + window.innerHeight/2,
                0
            );
            
            particles.add(particle);
        }
        
        this.scene.add(particles);
        
        // Fade out and remove after a delay
        const effect = {
            mesh: particles,
            createTime: Date.now(),
            duration: 1000 // ms
        };
        
        this.effects.push(effect);
    }
    
    createResourceCollectEffect(position) {
        // Create floating text effect
        const canvas = document.createElement('canvas');
        canvas.width = 64;
        canvas.height = 64;
        const context = canvas.getContext('2d');
        context.font = '28px Arial';
        context.fillStyle = 'yellow';
        context.textAlign = 'center';
        context.fillText('+1', 32, 28);
        
        const texture = new THREE.CanvasTexture(canvas);
        const material = new THREE.SpriteMaterial({ 
            map: texture,
            transparent: true,
            opacity: 1
        });
        
        const sprite = new THREE.Sprite(material);
        sprite.position.set(
            position.x - window.innerWidth/2, 
            -position.y + window.innerHeight/2,
            0
        );
        sprite.scale.set(40, 40, 1);
        
        this.scene.add(sprite);
        
        // Animate up and fade out
        const effect = {
            mesh: sprite,
            createTime: Date.now(),
            duration: 1000, // ms
            position: {
                x: position.x - window.innerWidth/2,
                y: -position.y + window.innerHeight/2
            }
        };
        
        this.effects.push(effect);
    }
    
    removePlayer(player) {
        const playerObj = this.players[player.id];
        if (playerObj) {
            this.scene.remove(playerObj.mesh);
            delete this.players[player.id];
        }
    }
    
    render() {
        // Update players
        Object.values(this.players).forEach(({mesh, aegisMesh, eggMesh, player}) => {
            this.updatePlayerPosition(mesh, player.position);
            
            // Update aegis visibility
            aegisMesh.material.visible = player.isUsingAegis;
            
            // Update egg visibility
            eggMesh.material.visible = player.hasEgg;
        });
        
        // Update eggs
        Object.values(this.eggs).forEach(({mesh, egg}) => {
            if (!egg.carried) {
                this.updateEggPosition(mesh, egg.position);
                mesh.visible = true;
            } else {
                mesh.visible = false;
            }
        });
        
        // Update resource nodes
        Object.values(this.resourceNodes).forEach(({mesh, label, node, lastResourceCount}) => {
            // Only update label if resource count changed
            if (node.resources !== lastResourceCount) {
                const canvas = label.material.map.image;
                const context = canvas.getContext('2d');
                context.clearRect(0, 0, canvas.width, canvas.height);
                context.font = '24px Arial';
                context.fillStyle = 'white';
                context.textAlign = 'center';
                context.fillText(node.resources, 32, 24);
                
                label.material.map.needsUpdate = true;
                this.resourceNodes[node.id].lastResourceCount = node.resources;
            }
        });
        
        // Update effects
        const now = Date.now();
        this.effects = this.effects.filter(effect => {
            const age = now - effect.createTime;
            
            if (age >= effect.duration) {
                this.scene.remove(effect.mesh);
                return false;
            }
            
            // Update opacity for fade-out
            const opacity = 1 - (age / effect.duration);
            
            if (effect.mesh.material) {
                effect.mesh.material.opacity = opacity;
            } else if (effect.mesh.children) {
                effect.mesh.children.forEach(child => {
                    if (child.material) {
                        child.material.opacity = opacity;
                    }
                });
            }
            
            // Animate floating text
            if (effect.position) {
                effect.mesh.position.y += 0.5;
            }
            
            return true;
        });
        
        // Render scene
        this.renderer.render(this.scene, this.camera);
    }
    
    destroy() {
        // Clean up THREE.js resources
        this.renderer.dispose();
        this.container.removeChild(this.renderer.domElement);
        
        // Remove window event listeners
        window.removeEventListener('resize', this.onWindowResize);
        
        // Clean up resource node intervals
        Object.values(this.resourceNodes).forEach(({node}) => {
            node.destroy();
        });
    }
}

