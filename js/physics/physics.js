export class Physics {
    constructor() {
        this.mapBounds = {
            left: 0,
            top: 0,
            right: 1600,
            bottom: 900
        };

        this.obstacles = [];
    }

    setMapBounds(bounds) {
        this.mapBounds = bounds;
    }

    setObstacles(obstacles) {
        this.obstacles = obstacles;
    }

    update(deltaTime) {
        // No global physics simulation step needed currently
    }

    /**
     * Resolves collisions between a moving circle and static boundaries/obstacles.
     * @param {object} currentPosition - The starting position {x, y}.
     * @param {object} newPosition - The intended new position {x, y}.
     * @param {number} radius - The radius of the moving circle.
     * @returns {object} The adjusted position {x, y} after collision resolution.
     */
    resolveCollisions(currentPosition, newPosition, radius) {
        let resolvedPosition = {
            x: newPosition.x,
            y: newPosition.y
        };

        // 1. Check map boundaries first
        resolvedPosition = this.resolveMapBoundaryCollision(resolvedPosition, radius);

        // 2. Check obstacle collisions
        // If position changed after boundary check, use that as the new target
        resolvedPosition = this.resolveObstacleCollisions(currentPosition, resolvedPosition, radius);

        return resolvedPosition;
    }

    resolveMapBoundaryCollision(position, radius) {
        const correctedX = Math.max(this.mapBounds.left + radius, Math.min(this.mapBounds.right - radius, position.x));
        const correctedY = Math.max(this.mapBounds.top + radius, Math.min(this.mapBounds.bottom - radius, position.y));
        return { x: correctedX, y: correctedY };
    }

    resolveObstacleCollisions(currentPosition, targetPosition, radius) {
        let resolvedPosition = { ...targetPosition };

        for (const obstacle of this.obstacles) {
            // Calculate closest point to obstacle
            const closestX = Math.max(obstacle.x - obstacle.width/2, Math.min(resolvedPosition.x, obstacle.x + obstacle.width/2));
            const closestY = Math.max(obstacle.y - obstacle.height/2, Math.min(resolvedPosition.y, obstacle.y + obstacle.height/2));

            // Calculate distance from closest point
            const distanceX = resolvedPosition.x - closestX;
            const distanceY = resolvedPosition.y - closestY;
            const distance = Math.sqrt(distanceX * distanceX + distanceY * distanceY);

            // If distance is less than radius, there is a collision
            if (distance < radius) {
                if (distance === 0) {
                    // Exactly on edge, push away by radius
                    resolvedPosition.x = closestX + radius;
                    resolvedPosition.y = closestY + radius;
                } else {
                    // Calculate minimum translation distance
                    const dx = distanceX / distance * (radius - distance);
                    const dy = distanceY / distance * (radius - distance);

                    resolvedPosition.x += dx;
                    resolvedPosition.y += dy;
                }
            }

            // For line-based collision resolution (horizontal or vertical movement)
            if (this.lineIntersectsRectangle(
                currentPosition.x, currentPosition.y,
                resolvedPosition.x, resolvedPosition.y,
                obstacle.x - obstacle.width/2 - radius, obstacle.y - obstacle.height/2 - radius,
                obstacle.width + radius * 2, obstacle.height + radius * 2
            )) {
                // Check if movement is more horizontal or vertical
                const dx = Math.abs(resolvedPosition.x - currentPosition.x);
                const dy = Math.abs(resolvedPosition.y - currentPosition.y);

                if (dx > dy) {
                    // Horizontal movement, adjust y
                    if (currentPosition.y < obstacle.y - obstacle.height/2) {
                        resolvedPosition.y = obstacle.y - obstacle.height/2 - radius;
                    } else if (currentPosition.y > obstacle.y + obstacle.height/2) {
                        resolvedPosition.y = obstacle.y + obstacle.height/2 + radius;
                    }
                } else {
                    // Vertical movement, adjust x
                    if (currentPosition.x < obstacle.x - obstacle.width/2) {
                        resolvedPosition.x = obstacle.x - obstacle.width/2 - radius;
                    } else if (currentPosition.x > obstacle.x + obstacle.width/2) {
                        resolvedPosition.x = obstacle.x + obstacle.width/2 + radius;
                    }
                }
            }
        }

        return resolvedPosition;
    }

    lineIntersectsRectangle(x1, y1, x2, y2, rx, ry, rw, rh) {
        // Check if the line intersects any of the rectangle's edges
        return (
            this.lineIntersectsLine(x1, y1, x2, y2, rx, ry, rx + rw, ry) ||
            this.lineIntersectsLine(x1, y1, x2, y2, rx + rw, ry, rx + rw, ry + rh) ||
            this.lineIntersectsLine(x1, y1, x2, y2, rx + rw, ry + rh, rx, ry + rh) ||
            this.lineIntersectsLine(x1, y1, x2, y2, rx, ry + rh, rx, ry)
        );
    }

    lineIntersectsLine(x1, y1, x2, y2, x3, y3, x4, y4) {
        // Calculate line intersection using determinants
        const denominator = ((y4 - y3) * (x2 - x1)) - ((x4 - x3) * (y2 - y1));

        // Lines are parallel if denominator is zero
        if (denominator === 0) {
            return false;
        }

        const ua = (((x4 - x3) * (y1 - y3)) - ((y4 - y3) * (x1 - x3))) / denominator;
        const ub = (((x2 - x1) * (y1 - y3)) - ((y2 - y1) * (x1 - x3))) / denominator;

        // Check if intersection point is on both line segments
        return (ua >= 0 && ua <= 1 && ub >= 0 && ub <= 1);
    }
}