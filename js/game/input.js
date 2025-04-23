export class InputManager {
    constructor() {
        this.keys = {
            up: false,
            down: false,
            left: false,
            right: false,
            shift: false,
            space: false,
            // Add other keys as needed
        };

        this.keyListeners = {
            down: {}, // { key: [callback, callback, ...] }
            up: {}    // { key: [callback, callback, ...] }
        };

        // Bind event listeners
        this._handleKeyDown = this._handleKeyDown.bind(this);
        this._handleKeyUp = this._handleKeyUp.bind(this);
    }

    initialize() {
        window.addEventListener('keydown', this._handleKeyDown);
        window.addEventListener('keyup', this._handleKeyUp);
    }

    destroy() {
        window.removeEventListener('keydown', this._handleKeyDown);
        window.removeEventListener('keyup', this._handleKeyUp);
        this.keyListeners.down = {};
        this.keyListeners.up = {};
    }

    _handleKeyDown(e) {
        const key = this._normalizeKey(e.key);
        if (key in this.keys && !this.keys[key]) { // Prevent repeated firing for held keys affecting state
            this.keys[key] = true;
            this._triggerListeners('down', key);
        } else if (key in this.keys) {
             // Still trigger listeners for held keys if needed, but don't change state again
            this._triggerListeners('down', key);
        }
    }

    _handleKeyUp(e) {
        const key = this._normalizeKey(e.key);
        if (key in this.keys) {
            this.keys[key] = false;
            this._triggerListeners('up', key);
        }
    }

    _normalizeKey(key) {
        key = key.toLowerCase();
        switch (key) {
            case 'w':
            case 'arrowup':
                return 'up';
            case 's':
            case 'arrowdown':
                return 'down';
            case 'a':
            case 'arrowleft':
                return 'left';
            case 'd':
            case 'arrowright':
                return 'right';
            case ' ': // Space key
                 return 'space';
            case 'shift':
                return 'shift';
            default:
                return key; // Return original key if not mapped
        }
    }

    _triggerListeners(type, key) {
        if (this.keyListeners[type][key]) {
            this.keyListeners[type][key].forEach(callback => callback());
        }
    }

    // Public methods
    isKeyDown(key) {
        return !!this.keys[key];
    }

    // Add a listener for a specific key event (up or down)
    addKeyListener(key, type, callback) {
        const normalizedKey = this._normalizeKey(key);
        if (!(type === 'up' || type === 'down')) {
            console.error(`Invalid listener type: ${type}. Must be 'up' or 'down'.`);
            return;
        }
        if (!this.keyListeners[type][normalizedKey]) {
            this.keyListeners[type][normalizedKey] = [];
        }
        this.keyListeners[type][normalizedKey].push(callback);
    }

    // Remove a specific listener
    removeKeyListener(key, type, callback) {
         const normalizedKey = this._normalizeKey(key);
         if (!(type === 'up' || type === 'down')) {
             console.error(`Invalid listener type: ${type}. Must be 'up' or 'down'.`);
             return;
         }
         if (this.keyListeners[type][normalizedKey]) {
             this.keyListeners[type][normalizedKey] = this.keyListeners[type][normalizedKey].filter(
                 listener => listener !== callback
             );
         }
     }
}