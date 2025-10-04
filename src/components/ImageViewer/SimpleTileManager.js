import React, { useState, useEffect, useRef } from 'react';
import { Image as KonvaImage, Rect } from 'react-konva';

const SimpleTileManager = ({ tiles, viewport }) => {
  const [loadedTiles, setLoadedTiles] = useState(new Map());
  const [currentQuality, setCurrentQuality] = useState('low');
  const lowResImageRef = useRef(null);
  const highResImageRef = useRef(null);
  const loadingRef = useRef(new Set());
  const lastScaleRef = useRef(viewport.scale);
  const lastViewportRef = useRef(viewport);
  const lastQualityRef = useRef('low');
  const loadingQueueRef = useRef([]);
  const maxConcurrentLoads = 6; // Increased for better responsiveness
  const preloadingRef = useRef(new Set());
  const preloadTimeoutRef = useRef(null);
  const tileGenerationCache = useRef(new Map()); // Cache tiles across scale changes

  // Determine quality based on scale
  const getRequiredQuality = (scale) => {
    return scale > 0.4 ? 'high' : 'low';
  };

  // Load images and manage quality transitions
  useEffect(() => {
    const requiredQuality = getRequiredQuality(viewport.scale);
    const scaleChanged = Math.abs(viewport.scale - lastScaleRef.current) > 0.01;
    
    // Always load low res first
    if (!lowResImageRef.current) {
      const lowImg = new Image();
      lowImg.crossOrigin = 'anonymous';
      lowImg.onload = () => {
        lowResImageRef.current = lowImg;
        console.log('Low res image loaded:', lowImg.width, 'x', lowImg.height);
        setCurrentQuality('low');
        setLoadedTiles(new Map());
      };
      lowImg.onerror = (e) => console.error('Failed to load low res image:', e);
      lowImg.src = '/media/Hubble_M31Mosaic_2025_10552x2468_STScI-01JGY92V0Z2HJTVH605N4WH9XQ.jpg';
    }

    // Predictive preloading: Load high res when approaching threshold (75% of the way to 0.4 scale)
    const preloadThreshold = 0.3; // Start preloading at 75% of threshold (0.3 is 75% of 0.4)
    const isApproachingHighRes = viewport.scale > preloadThreshold && viewport.scale <= 0.4;
    const isZoomingIn = viewport.scale > lastScaleRef.current;
    
    if ((requiredQuality === 'high' || (isApproachingHighRes && isZoomingIn)) && !highResImageRef.current) {
      const highImg = new Image();
      highImg.crossOrigin = 'anonymous';
      highImg.onload = () => {
        highResImageRef.current = highImg;
        console.log('High res image preloaded:', highImg.width, 'x', highImg.height);
        if (getRequiredQuality(viewport.scale) === 'high') {
          setCurrentQuality('high');
          setLoadedTiles(new Map()); // Clear cache to regenerate tiles with high res
        }
      };
      highImg.onerror = (e) => console.error('Failed to load high res image:', e);
      highImg.src = '/media/Hubble_M31Mosaic_2025_42208x9870_STScI-01JGY8MZB6RAYKZ1V4CHGN37Q6.jpg';
    }

    // Handle quality changes - only clear tiles when quality actually changes
    const qualityChanged = requiredQuality !== lastQualityRef.current;
    
    if (qualityChanged) {
      if (requiredQuality === 'low' && currentQuality === 'high') {
        console.log('Quality changed: Switching to low quality due to zoom out');
        setCurrentQuality('low');
        setLoadedTiles(new Map()); // Clear high-res tiles only on quality change
        loadingRef.current.clear(); // Clear loading queue
        tileGenerationCache.current.clear(); // Clear generation cache
        
        // Optional: Unload high-res image to free memory (aggressive cleanup)
        if (viewport.scale < 0.2) {
          highResImageRef.current = null;
          console.log('High res image unloaded to free memory');
        }
      } else if (requiredQuality === 'high' && currentQuality === 'low' && highResImageRef.current) {
        console.log('Quality changed: Switching to high quality due to zoom in');
        setCurrentQuality('high');
        setLoadedTiles(new Map()); // Clear low-res tiles only on quality change
        loadingRef.current.clear(); // Clear loading queue
        tileGenerationCache.current.clear(); // Clear generation cache
      }
      lastQualityRef.current = requiredQuality;
    }

    lastScaleRef.current = viewport.scale;
    lastViewportRef.current = viewport;
  }, [viewport.scale, currentQuality]);

  // Predictive tile prefetching based on movement direction
  useEffect(() => {
    if (preloadTimeoutRef.current) {
      clearTimeout(preloadTimeoutRef.current);
    }

    // Calculate movement direction and speed
    const deltaX = viewport.x - lastViewportRef.current.x;
    const deltaY = viewport.y - lastViewportRef.current.y;
    const movementSpeed = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
    
    // Only prefetch if there's significant movement
    if (movementSpeed > 10 && currentQuality && (lowResImageRef.current || highResImageRef.current)) {
      preloadTimeoutRef.current = setTimeout(() => {
        prefetchDirectionalTiles(deltaX, deltaY, tiles);
      }, 100); // Small delay to avoid prefetching during rapid movement
    }
  }, [viewport.x, viewport.y, tiles, currentQuality]);

  // Prefetch tiles in the direction of movement
  const prefetchDirectionalTiles = (deltaX, deltaY, currentTiles) => {
    if (!currentTiles.length) return;

    // Determine movement direction
    const isMovingRight = deltaX < -20;
    const isMovingLeft = deltaX > 20;
    const isMovingDown = deltaY < -20;
    const isMovingUp = deltaY > 20;

    // Get tiles that are just outside current view in movement direction
    const prefetchTiles = currentTiles.filter(tile => {
      const isInPrefetchZone = 
        (isMovingRight && tile.bufferLevel === 1) ||
        (isMovingLeft && tile.bufferLevel === 1) ||
        (isMovingDown && tile.bufferLevel === 1) ||
        (isMovingUp && tile.bufferLevel === 1);
      
      return isInPrefetchZone && tile.priority <= 2; // Only prefetch high and medium priority
    });

    // Prefetch a limited number of tiles
    prefetchTiles.slice(0, 3).forEach(tile => {
      const tileId = `${currentQuality}_${tile.id}`;
      if (!loadedTiles.has(tileId) && !loadingRef.current.has(tileId) && !preloadingRef.current.has(tileId)) {
        preloadingRef.current.add(tileId);
        
        setTimeout(() => {
          if (loadingRef.current.size < maxConcurrentLoads) {
            loadingRef.current.add(tileId);
            
            requestAnimationFrame(() => {
              const tileImage = createTile(tile);
              if (tileImage) {
                tileImage.onload = () => {
                  setLoadedTiles(prev => {
                    const newMap = new Map(prev);
                    newMap.set(tileId, tileImage);
                    return newMap;
                  });
                  loadingRef.current.delete(tileId);
                  preloadingRef.current.delete(tileId);
                };
              } else {
                loadingRef.current.delete(tileId);
                preloadingRef.current.delete(tileId);
              }
            });
          } else {
            preloadingRef.current.delete(tileId);
          }
        }, 50);
      }
    });
  };

  // Progressive tile creation with quality transition
  const createTile = (tile) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    canvas.width = tile.width;
    canvas.height = tile.height;
    
    // Use current quality state instead of scale-based decision
    const useHighRes = currentQuality === 'high' && highResImageRef.current;
    const currentImage = useHighRes ? highResImageRef.current : lowResImageRef.current;
    
    if (!currentImage) return null;
    
    // Calculate scale ratio
    const scaleRatio = useHighRes ? 1 : (10552 / 42208);
    const sourceX = tile.pixelX * scaleRatio;
    const sourceY = tile.pixelY * scaleRatio;
    const sourceWidth = tile.width * scaleRatio;
    const sourceHeight = tile.height * scaleRatio;
    
    // Ensure we don't draw outside image bounds
    const clampedSourceX = Math.max(0, Math.min(sourceX, currentImage.width - 1));
    const clampedSourceY = Math.max(0, Math.min(sourceY, currentImage.height - 1));
    const clampedSourceWidth = Math.min(sourceWidth, currentImage.width - clampedSourceX);
    const clampedSourceHeight = Math.min(sourceHeight, currentImage.height - clampedSourceY);
    
    ctx.drawImage(
      currentImage,
      clampedSourceX, clampedSourceY, clampedSourceWidth, clampedSourceHeight,
      0, 0, tile.width, tile.height
    );
    
    const tileImage = new Image();
    tileImage.src = canvas.toDataURL('image/jpeg', 0.8);
    return tileImage;
  };

  // Progressive tile loading with priority system - only load new tiles
  useEffect(() => {
    if (!lowResImageRef.current) return;
    
    const qualityPrefix = currentQuality;
    
    // Log adaptive tile sizing info (reduced frequency)
    if (tiles.length > 0 && Math.random() < 0.1) { // Only log 10% of the time to reduce spam
      const firstTile = tiles[0];
      console.log(`Adaptive tiles: ${tiles.length} tiles, size: ${firstTile.tileSize}px, scale: ${firstTile.scale.toFixed(3)}`);
    }
    
    // Separate tiles by priority
    const immediateTiles = tiles.filter(tile => tile.priority === 0); // IMMEDIATE
    const highPriorityTiles = tiles.filter(tile => tile.priority === 1); // HIGH
    const mediumPriorityTiles = tiles.filter(tile => tile.priority === 2); // MEDIUM
    const lowPriorityTiles = tiles.filter(tile => tile.priority === 3); // LOW
    
    // Optimized tile processing - avoid regenerating existing tiles
    const processTilesBatch = (tileBatch, delay = 0, staggerDelay = 5) => {
      tileBatch.forEach((tile, index) => {
        const tileId = `${qualityPrefix}_${tile.id}`;
        const baseTileId = tile.id; // Base ID without quality prefix for caching
        
        // Check if tile already exists or is being loaded
        if (!loadedTiles.has(tileId) && !loadingRef.current.has(tileId)) {
          // Check if we have a cached version from tile generation cache
          const cachedTile = tileGenerationCache.current.get(`${qualityPrefix}_${baseTileId}`);
          
          if (cachedTile) {
            // Use cached tile instead of regenerating
            setLoadedTiles(prev => {
              const newMap = new Map(prev);
              newMap.set(tileId, cachedTile);
              return newMap;
            });
            return;
          }
          
          // Generate new tile only if not cached
          setTimeout(() => {
            if (loadingRef.current.size < maxConcurrentLoads) {
              loadingRef.current.add(tileId);
              
              requestAnimationFrame(() => {
                const tileImage = createTile(tile);
                if (tileImage) {
                  tileImage.onload = () => {
                    // Cache the generated tile
                    tileGenerationCache.current.set(`${qualityPrefix}_${baseTileId}`, tileImage);
                    
                    setLoadedTiles(prev => {
                      const newMap = new Map(prev);
                      newMap.set(tileId, tileImage);
                      return newMap;
                    });
                    loadingRef.current.delete(tileId);
                  };
                } else {
                  loadingRef.current.delete(tileId);
                }
              });
            }
          }, delay + index * staggerDelay);
        }
      });
    };
    
    // Faster loading with reduced delays
    processTilesBatch(immediateTiles, 0, 2);        // Load immediately with minimal stagger
    processTilesBatch(highPriorityTiles, 20, 5);    // Very small delay
    processTilesBatch(mediumPriorityTiles, 100, 8); // Reduced delay
    processTilesBatch(lowPriorityTiles, 300, 10);   // Moderate delay
    
  }, [tiles, currentQuality]);

  // Cleanup tiles that are far out of view to prevent memory bloat
  useEffect(() => {
    const currentTileIds = new Set(tiles.map(tile => `${currentQuality}_${tile.id}`));
    
    setLoadedTiles(prev => {
      const newMap = new Map();
      for (const [tileId, image] of prev) {
        // Keep tiles that are still in current view or match current quality
        // Also keep tiles from similar scales to avoid excessive regeneration
        const isCurrentTile = currentTileIds.has(tileId);
        const isCurrentQuality = tileId.startsWith(currentQuality);
        
        if (isCurrentTile || isCurrentQuality) {
          newMap.set(tileId, image);
        }
      }
      return newMap;
    });
  }, [tiles, currentQuality]);

  // Cleanup effect to prevent memory leaks
  useEffect(() => {
    const loadingRefCurrent = loadingRef.current;
    const preloadingRefCurrent = preloadingRef.current;
    const preloadTimeoutRefCurrent = preloadTimeoutRef.current;
    const tileGenerationCacheCurrent = tileGenerationCache.current;
    
    return () => {
      // Clear all caches on unmount
      setLoadedTiles(new Map());
      loadingRefCurrent.clear();
      preloadingRefCurrent.clear();
      tileGenerationCacheCurrent.clear();
      if (preloadTimeoutRefCurrent) {
        clearTimeout(preloadTimeoutRefCurrent);
      }
      lowResImageRef.current = null;
      highResImageRef.current = null;
    };
  }, []);

  return (
    <>
      {tiles.map(tile => {
        const qualityTileId = `${currentQuality}_${tile.id}`;
        const image = loadedTiles.get(qualityTileId);
        
        if (image && image.complete) {
          return (
            <KonvaImage
              key={qualityTileId}
              x={tile.pixelX}
              y={tile.pixelY}
              width={tile.width}
              height={tile.height}
              image={image}
            />
          );
        }
        
        return (
          <Rect
            key={`loading-${qualityTileId}`}
            x={tile.pixelX}
            y={tile.pixelY}
            width={tile.width}
            height={tile.height}
            fill="#413b42"
          />
        );
      })}
    </>
  );
};

export default SimpleTileManager;
