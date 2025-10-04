import React, { useState, useEffect, useRef } from 'react';
import { Image as KonvaImage, Rect } from 'react-konva';

const SimpleTileManager = ({ tiles, viewport }) => {
  const [loadedTiles, setLoadedTiles] = useState(new Map());
  const lowResImageRef = useRef(null);
  const highResImageRef = useRef(null);
  const loadingRef = useRef(new Set());

  // Load both quality images
  useEffect(() => {
    // Always load low res first
    if (!lowResImageRef.current) {
      const lowImg = new Image();
      lowImg.crossOrigin = 'anonymous';
      lowImg.onload = () => {
        lowResImageRef.current = lowImg;
        console.log('Low res image loaded:', lowImg.width, 'x', lowImg.height);
        setLoadedTiles(new Map());
      };
      lowImg.onerror = (e) => console.error('Failed to load low res image:', e);
      lowImg.src = '/media/Hubble_M31Mosaic_2025_10552x2468_STScI-01JGY92V0Z2HJTVH605N4WH9XQ.jpg';
    }

    // Load high res when zooming in
    if (!highResImageRef.current && viewport.scale > 0.3) {
      const highImg = new Image();
      highImg.crossOrigin = 'anonymous';
      highImg.onload = () => {
        highResImageRef.current = highImg;
        console.log('High res image loaded:', highImg.width, 'x', highImg.height);
        setLoadedTiles(new Map()); // Clear cache to regenerate tiles with high res
      };
      highImg.onerror = (e) => console.error('Failed to load high res image:', e);
      highImg.src = '/media/Hubble_M31Mosaic_2025_42208x9870_STScI-01JGY8MZB6RAYKZ1V4CHGN37Q6.jpg';
    }
  }, [viewport.scale]);

  // Progressive tile creation with quality transition
  const createTile = (tile) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    canvas.width = tile.width;
    canvas.height = tile.height;
    
    // Determine which image to use based on scale
    const useHighRes = viewport.scale > 0.5 && highResImageRef.current;
    const currentImage = useHighRes ? highResImageRef.current : lowResImageRef.current;
    
    if (!currentImage) return null;
    
    // Calculate scale ratio
    const scaleRatio = useHighRes ? 1 : (10552 / 42208);
    const sourceX = tile.pixelX * scaleRatio;
    const sourceY = tile.pixelY * scaleRatio;
    const sourceWidth = tile.width * scaleRatio;
    const sourceHeight = tile.height * scaleRatio;
    
    ctx.drawImage(
      currentImage,
      sourceX, sourceY, sourceWidth, sourceHeight,
      0, 0, tile.width, tile.height
    );
    
    // Smooth transition zone (0.4 - 0.6 scale)
    if (viewport.scale > 0.4 && viewport.scale < 0.6 && lowResImageRef.current && highResImageRef.current) {
      const alpha = (viewport.scale - 0.4) / 0.2; // 0 to 1 transition
      
      // Draw low res first
      ctx.globalAlpha = 1 - alpha;
      const lowScaleRatio = 10552 / 42208;
      ctx.drawImage(
        lowResImageRef.current,
        tile.pixelX * lowScaleRatio, tile.pixelY * lowScaleRatio,
        tile.width * lowScaleRatio, tile.height * lowScaleRatio,
        0, 0, tile.width, tile.height
      );
      
      // Overlay high res
      ctx.globalAlpha = alpha;
      ctx.drawImage(
        highResImageRef.current,
        tile.pixelX, tile.pixelY, tile.width, tile.height,
        0, 0, tile.width, tile.height
      );
      
      ctx.globalAlpha = 1;
    }
    
    const tileImage = new Image();
    tileImage.src = canvas.toDataURL('image/jpeg', 0.8);
    return tileImage;
  };

  // Load tiles synchronously when needed
  useEffect(() => {
    if (!lowResImageRef.current) return;
    
    tiles.forEach(tile => {
      const tileId = tile.id;
      
      if (!loadedTiles.has(tileId) && !loadingRef.current.has(tileId)) {
        loadingRef.current.add(tileId);
        
        requestAnimationFrame(() => {
          const tileImage = createTile(tile);
          if (tileImage) {
            tileImage.onload = () => {
              setLoadedTiles(prev => new Map(prev).set(tileId, tileImage));
              loadingRef.current.delete(tileId);
            };
          }
        });
      }
    });
  }, [tiles, viewport.scale]);

  return (
    <>
      {tiles.map(tile => {
        const tileId = tile.id;
        const image = loadedTiles.get(tileId);
        
        if (image && image.complete) {
          return (
            <KonvaImage
              key={tileId}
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
            key={`loading-${tileId}`}
            x={tile.pixelX}
            y={tile.pixelY}
            width={tile.width}
            height={tile.height}
            fill="#1a1a2e"
          />
        );
      })}
    </>
  );
};

export default SimpleTileManager;
