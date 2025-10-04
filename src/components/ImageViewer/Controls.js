import React from 'react';

const Controls = ({ onZoomIn, onZoomOut, onReset, viewport }) => {
  const handleZoomIn = () => {
    const centerX = viewport.width / 2;
    const centerY = viewport.height / 2;
    const mousePointTo = {
      x: (centerX - viewport.x) / viewport.scale,
      y: (centerY - viewport.y) / viewport.scale,
    };
    
    const newScale = Math.min(3, viewport.scale * 1.5);
    const newPos = {
      x: centerX - mousePointTo.x * newScale,
      y: centerY - mousePointTo.y * newScale,
    };
    
    onZoomIn(newScale, newPos.x, newPos.y);
  };

  const handleZoomOut = () => {
    const centerX = viewport.width / 2;
    const centerY = viewport.height / 2;
    const mousePointTo = {
      x: (centerX - viewport.x) / viewport.scale,
      y: (centerY - viewport.y) / viewport.scale,
    };
    
    const newScale = Math.max(0.01, viewport.scale / 1.5);
    const newPos = {
      x: centerX - mousePointTo.x * newScale,
      y: centerY - mousePointTo.y * newScale,
    };
    
    onZoomOut(newScale, newPos.x, newPos.y);
  };

  return (
    <div className="controls">
      <button className="control-button" onClick={handleZoomIn} title="Zoom In">
        +
      </button>
      <button className="control-button" onClick={handleZoomOut} title="Zoom Out">
        −
      </button>
      <button className="control-button" onClick={onReset} title="Reset View">
        ⌂
      </button>
    </div>
  );
};

export default Controls;
