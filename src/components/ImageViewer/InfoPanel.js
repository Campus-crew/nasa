import React from 'react';

const InfoPanel = ({ viewport, imageData, visibleTiles }) => {
  const formatNumber = (num) => {
    return new Intl.NumberFormat().format(Math.round(num));
  };

  const getVisibleArea = () => {
    const visibleWidth = viewport.width / viewport.scale;
    const visibleHeight = viewport.height / viewport.scale;
    return {
      width: Math.min(visibleWidth, imageData.width),
      height: Math.min(visibleHeight, imageData.height)
    };
  };

  const visibleArea = getVisibleArea();
  const zoomPercentage = Math.round(viewport.scale * 100);

  return (
    <div className="info-panel">
      <div>Image: {formatNumber(imageData.width)} × {formatNumber(imageData.height)} px</div>
      <div>Zoom: {zoomPercentage}%</div>
      <div>Position: ({formatNumber(-viewport.x / viewport.scale)}, {formatNumber(-viewport.y / viewport.scale)})</div>
      <div>Visible Area: {formatNumber(visibleArea.width)} × {formatNumber(visibleArea.height)} px</div>
      <div>Active Tiles: {visibleTiles.length}</div>
      <div>Scale: {viewport.scale.toFixed(3)}</div>
    </div>
  );
};

export default InfoPanel;
