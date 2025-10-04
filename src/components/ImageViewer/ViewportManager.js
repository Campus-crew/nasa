class ViewportManager {
  constructor() {
    this.tileSize = 512;
  }

  getVisibleTiles(viewport, imageData) {
    const { x, y, scale, width, height } = viewport;
    
    // Calculate visible area
    const visibleLeft = Math.max(0, -x / scale);
    const visibleTop = Math.max(0, -y / scale);
    const visibleRight = Math.min(imageData.width, (-x + width) / scale);
    const visibleBottom = Math.min(imageData.height, (-y + height) / scale);
    
    // Calculate tile boundaries
    const startTileX = Math.floor(visibleLeft / this.tileSize);
    const startTileY = Math.floor(visibleTop / this.tileSize);
    const endTileX = Math.ceil(visibleRight / this.tileSize);
    const endTileY = Math.ceil(visibleBottom / this.tileSize);
    
    // Add +5 buffer tiles in all directions
    const bufferTiles = 5;
    const bufferedStartX = Math.max(0, startTileX - bufferTiles);
    const bufferedStartY = Math.max(0, startTileY - bufferTiles);
    const bufferedEndX = Math.min(Math.ceil(imageData.width / this.tileSize), endTileX + bufferTiles);
    const bufferedEndY = Math.min(Math.ceil(imageData.height / this.tileSize), endTileY + bufferTiles);
    
    const tiles = [];
    
    for (let tileY = bufferedStartY; tileY < bufferedEndY; tileY++) {
      for (let tileX = bufferedStartX; tileX < bufferedEndX; tileX++) {
        const pixelX = tileX * this.tileSize;
        const pixelY = tileY * this.tileSize;
        
        tiles.push({
          x: tileX,
          y: tileY,
          pixelX: pixelX,
          pixelY: pixelY,
          width: Math.min(this.tileSize, imageData.width - pixelX),
          height: Math.min(this.tileSize, imageData.height - pixelY),
          id: `${tileX}_${tileY}`
        });
      }
    }
    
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
