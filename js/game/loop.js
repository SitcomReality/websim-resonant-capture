export class GameLoop {
    constructor(updateCallback, renderCallback) {
        this.update = updateCallback;
        this.render = renderCallback;
        this.lastUpdateTime = 0;
        this.animationFrameId = null;
        this.isRunning = false;

        this._loop = this._loop.bind(this);
    }

    _loop(timestamp) {
        if (!this.isRunning) return;

        // Calculate delta time (in seconds)
        const deltaTime = this.lastUpdateTime ? (timestamp - this.lastUpdateTime) / 1000 : 1 / 60; // Default to 60fps if first frame
        this.lastUpdateTime = timestamp;

        // Clamp deltaTime to prevent large jumps if tab was inactive
        const maxDeltaTime = 1 / 15; // Max step for 15 FPS
        const dtClamped = Math.min(deltaTime, maxDeltaTime);


        // Call update logic
        this.update(dtClamped);

        // Call rendering logic
        this.render();

        // Request next frame
        this.animationFrameId = window.requestAnimationFrame(this._loop);
    }

    start() {
        if (!this.isRunning) {
            this.isRunning = true;
            this.lastUpdateTime = performance.now(); // Use performance.now for higher precision
            this.animationFrameId = window.requestAnimationFrame(this._loop);
        }
    }

    stop() {
        if (this.isRunning) {
            this.isRunning = false;
            if (this.animationFrameId) {
                window.cancelAnimationFrame(this.animationFrameId);
                this.animationFrameId = null;
            }
            this.lastUpdateTime = 0; // Reset last update time
        }
    }
}