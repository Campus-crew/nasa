class ViewportManager {
  constructor() {
    this.baseTileSize = 512;
    this.maxConcurrentLoads = 6; // Limit concurrent tile loading
    this.priorityLevels = {
      IMMEDIATE: 0,  // Currently visible tiles
      HIGH: 1,       // 1-tile buffer around visible
      MEDIUM: 2,     // 2-tile buffer
      LOW: 3         // 3-tile buffer
    };
    this.tileSizeCache = new Map(); // Cache calculated tile sizes
  }

  // Calculate adaptive tile size based on scale
  getAdaptiveTileSize(scale) {
    // Create a cache key for the scale (rounded to avoid too many cache entries)
    const scaleKey = Math.round(scale * 100) / 100;
    
    if (this.tileSizeCache.has(scaleKey)) {
      return this.tileSizeCache.get(scaleKey);
    }

    let tileSize;
    
    if (scale <= 0.1) {
      // Very zoomed out: large tiles for fewer requests
      tileSize = 1024;
    } else if (scale <= 0.3) {
      // Zoomed out: medium-large tiles
      tileSize = 768;
    } else if (scale <= 0.6) {
      // Medium zoom: standard tiles
      tileSize = 512;
    } else if (scale <= 1.0) {
      // Zoomed in: smaller tiles for better granularity
      tileSize = 384;
    } else if (scale <= 2.0) {
      // High zoom: small tiles
      tileSize = 256;
    } else {
      // Very high zoom: very small tiles for precise loading
      tileSize = 192;
    }

    this.tileSizeCache.set(scaleKey, tileSize);
    return tileSize;
  }

  getVisibleTiles(viewport, imageData) {
    const { x, y, scale, width, height } = viewport;
    
    // Get adaptive tile size based on current scale
    const tileSize = this.getAdaptiveTileSize(scale);
    
    // Calculate visible area
    const visibleLeft = Math.max(0, -x / scale);
    const visibleTop = Math.max(0, -y / scale);
    const visibleRight = Math.min(imageData.width, (-x + width) / scale);
    const visibleBottom = Math.min(imageData.height, (-y + height) / scale);
    
    // Calculate core visible tile boundaries using adaptive tile size
    const startTileX = Math.floor(visibleLeft / tileSize);
    const startTileY = Math.floor(visibleTop / tileSize);
    const endTileX = Math.ceil(visibleRight / tileSize);
    const endTileY = Math.ceil(visibleBottom / tileSize);
    
    return this.getTilesWithPriority(startTileX, startTileY, endTileX, endTileY, imageData, tileSize, scale);
  }

  getTilesWithPriority(startX, startY, endX, endY, imageData, tileSize, scale) {
    const tiles = [];
    const centerX = (startX + endX) / 2;
    const centerY = (startY + endY) / 2;
    
    // Adaptive buffer based on scale - smaller buffer at high zoom, larger at low zoom
    let maxBuffer;
    if (scale <= 0.2) {
      maxBuffer = 2; // Fewer tiles needed when zoomed out with large tiles
    } else if (scale <= 0.6) {
      maxBuffer = 3; // Standard buffer
    } else {
      maxBuffer = 4; // More tiles needed when zoomed in with small tiles
    }
    
    for (let buffer = 0; buffer <= maxBuffer; buffer++) {
      const bufferedStartX = Math.max(0, startX - buffer);
      const bufferedStartY = Math.max(0, startY - buffer);
      const bufferedEndX = Math.min(Math.ceil(imageData.width / tileSize), endX + buffer);
      const bufferedEndY = Math.min(Math.ceil(imageData.height / tileSize), endY + buffer);
      
      for (let tileY = bufferedStartY; tileY < bufferedEndY; tileY++) {
        for (let tileX = bufferedStartX; tileX < bufferedEndX; tileX++) {
          // Skip if already added in inner buffer
          if (buffer > 0 && tileX >= startX - buffer + 1 && tileX < endX + buffer - 1 && 
              tileY >= startY - buffer + 1 && tileY < endY + buffer - 1) {
            continue;
          }
          
          const pixelX = tileX * tileSize;
          const pixelY = tileY * tileSize;
          
          // Calculate priority based on distance from center and buffer level
          let priority = this.priorityLevels.LOW;
          if (buffer === 0) {
            priority = this.priorityLevels.IMMEDIATE;
          } else if (buffer === 1) {
            priority = this.priorityLevels.HIGH;
          } else if (buffer === 2) {
            priority = this.priorityLevels.MEDIUM;
          }
          
          const distance = Math.sqrt(Math.pow(tileX - centerX, 2) + Math.pow(tileY - centerY, 2));
          
          tiles.push({
            x: tileX,
            y: tileY,
            pixelX: pixelX,
            pixelY: pixelY,
            width: Math.min(tileSize, imageData.width - pixelX),
            height: Math.min(tileSize, imageData.height - pixelY),
            tileSize: tileSize, // Include tile size in tile data
            scale: scale, // Include scale for cache management
            id: `${tileX}_${tileY}_${tileSize}`, // Include tile size in ID for proper caching
            priority: priority,
            distance: distance,
            bufferLevel: buffer
          });
        }
      }
    }
    
    // Sort by priority first, then by distance
    tiles.sort((a, b) => {
      if (a.priority !== b.priority) {
        return a.priority - b.priority;
      }
      return a.distance - b.distance;
    });
    
    return tiles;
  }
  
  calculateLevelOfDetail(scale) {
    // Optimized level calculation for better performance
    if (scale < 0.2) return 0; // Use low quality image
    if (scale < 0.8) return 1; // Transition zone
    return 2; // Use high quality image
  }
  
  calculateTilePriority(tileX, tileY, startX, startY, endX, endY) {
    // Calculate distance from center of visible area
    const centerX = (startX + endX) / 2;
    const centerY = (startY + endY) / 2;
    const distance = Math.sqrt(Math.pow(tileX - centerX, 2) + Math.pow(tileY - centerY, 2));
    return distance;
  }

  getTileUrl(tile, imageData) {
    // Generate URL for tile based on level of detail
    const level = tile.level;
    const baseName = imageData.originalPath.split('/').pop().split('.')[0];
    return `/tiles/${baseName}/level_${level}/${tile.id}.jpg`;
  }
  
  isInViewport(tile, viewport, imageData) {
    const tileScreenX = tile.pixelX * viewport.scale + viewport.x;
    const tileScreenY = tile.pixelY * viewport.scale + viewport.y;
    const tileScreenWidth = tile.width * viewport.scale;
    const tileScreenHeight = tile.height * viewport.scale;
    
    return !(
      tileScreenX + tileScreenWidth < 0 ||
      tileScreenY + tileScreenHeight < 0 ||
      tileScreenX > viewport.width ||
      tileScreenY > viewport.height
    );
  }
}

export default ViewportManager;
