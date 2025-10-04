import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Stage, Layer } from 'react-konva';
import SimpleTileManager from './SimpleTileManager';
import ViewportManager from './ViewportManager';
import Controls from './Controls';
import InfoPanel from './InfoPanel';

const ImageViewer = () => {
  const stageRef = useRef();
  const [viewport, setViewport] = useState({
    x: 0,
    y: 0,
    scale: 0.1,
    width: window.innerWidth,
    height: window.innerHeight
  });
  
  const [imageData, setImageData] = useState({
    width: 42208,
    height: 9870,
    originalPath: 'Hubble_M31Mosaic_2025_42208x9870_STScI-01JGY8MZB6RAYKZ1V4CHGN37Q6.jpg'
  });
  
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  
  const viewportManager = useRef(new ViewportManager());

  useEffect(() => {
    const handleResize = () => {
      setViewport(prev => ({
        ...prev,
        width: window.innerWidth,
        height: window.innerHeight
      }));
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const animateZoom = useCallback((targetScale, targetX, targetY) => {
    const startScale = viewport.scale;
    const startX = viewport.x;
    const startY = viewport.y;
    const startTime = performance.now();
    const duration = 200;

    const animate = (currentTime) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      
      // Ease-in-out function
      const easeInOut = progress < 0.5 
        ? 2 * progress * progress 
        : 1 - Math.pow(-2 * progress + 2, 3) / 2;

      setViewport({
        ...viewport,
        scale: startScale + (targetScale - startScale) * easeInOut,
        x: startX + (targetX - startX) * easeInOut,
        y: startY + (targetY - startY) * easeInOut,
        width: viewport.width,
        height: viewport.height
      });

      if (progress < 1) {
        requestAnimationFrame(animate);
      }
    };

    requestAnimationFrame(animate);
  }, [viewport]);

  const handleWheel = useCallback((e) => {
    e.evt.preventDefault();
    
    const scaleBy = 1.08;
    const stage = stageRef.current;
    const oldScale = viewport.scale;
    const pointer = stage.getPointerPosition();
    
    const mousePointTo = {
      x: (pointer.x - viewport.x) / oldScale,
      y: (pointer.y - viewport.y) / oldScale,
    };

    const newScale = e.evt.deltaY > 0 ? oldScale / scaleBy : oldScale * scaleBy;
    const clampedScale = Math.max(0.01, Math.min(3, newScale));
    
    const newPos = {
      x: pointer.x - mousePointTo.x * clampedScale,
      y: pointer.y - mousePointTo.y * clampedScale,
    };

    // Direct update without animation for mouse wheel
    setViewport({
      ...viewport,
      scale: clampedScale,
      x: newPos.x,
      y: newPos.y
    });
  }, [viewport]);

  const handleMouseDown = useCallback((e) => {
    setIsDragging(true);
    const pos = e.target.getStage().getPointerPosition();
    setDragStart({ x: pos.x - viewport.x, y: pos.y - viewport.y });
  }, [viewport]);

  const handleMouseMove = useCallback((e) => {
    if (!isDragging) return;
    
    const pos = e.target.getStage().getPointerPosition();
    setViewport({
      ...viewport,
      x: pos.x - dragStart.x,
      y: pos.y - dragStart.y
    });
  }, [isDragging, dragStart, viewport]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  const handleZoomIn = useCallback((targetScale, targetX, targetY) => {
    animateZoom(targetScale, targetX, targetY);
  }, [animateZoom]);

  const handleZoomOut = useCallback((targetScale, targetX, targetY) => {
    animateZoom(targetScale, targetX, targetY);
  }, [animateZoom]);

  const handleReset = useCallback(() => {
    animateZoom(0.2, 0, 0);
  }, [animateZoom]);

  const zoomIn = useCallback(() => {
    const newScale = Math.min(3, viewport.scale * 1.5);
    setViewport({
      ...viewport,
      scale: newScale
    });
  }, [viewport]);

  const zoomOut = useCallback(() => {
    const newScale = Math.max(0.01, viewport.scale / 1.5);
    setViewport({
      ...viewport,
      scale: newScale
    });
  }, [viewport]);

  const resetView = useCallback(() => {
    const scaleX = viewport.width / imageData.width;
    const scaleY = viewport.height / imageData.height;
    const scale = Math.min(scaleX, scaleY);
    
    setViewport({
      ...viewport,
      scale: scale,
      x: (viewport.width - imageData.width * scale) / 2,
      y: (viewport.height - imageData.height * scale) / 2
    });
  }, [viewport, imageData]);

  const visibleTiles = viewportManager.current.getVisibleTiles(viewport, imageData);

  return (
    <div className="image-viewer">
      <Stage
        ref={stageRef}
        width={viewport.width}
        height={viewport.height}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMousemove={handleMouseMove}
        onMouseup={handleMouseUp}
        scaleX={viewport.scale}
        scaleY={viewport.scale}
        x={viewport.x}
        y={viewport.y}
      >
        <Layer>
          <SimpleTileManager
            tiles={visibleTiles}
            viewport={viewport}
          />
        </Layer>
      </Stage>
      
      <Controls 
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onReset={handleReset}
        viewport={viewport}
      />
      
      <InfoPanel
        viewport={viewport}
        imageData={imageData}
        visibleTiles={visibleTiles}
      />
    </div>
  );
};

export default ImageViewer;
