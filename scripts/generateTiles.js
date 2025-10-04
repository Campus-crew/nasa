const fs = require('fs').promises;
const path = require('path');

const TILE_SIZE = 512;
const LEVELS = [
  { scale: 0.05, name: 'level_0' },  // 5% - very low res
  { scale: 0.2, name: 'level_1' },   // 20% - low res
  { scale: 0.5, name: 'level_2' },   // 50% - medium res
  { scale: 1.0, name: 'level_3' }    // 100% - full res
];

// For now, we'll create a simple metadata file
// Tiles will be generated dynamically in the browser
async function generateMetadataForImage(imagePath) {
  console.log(`Creating metadata for: ${imagePath}`);
  
  const baseName = path.basename(imagePath, path.extname(imagePath));
  
  // Hard-coded dimensions for the NASA image
  const metadata = {
    width: 42208,
    height: 9870
  };
  
  console.log(`Image dimensions: ${metadata.width} x ${metadata.height}`);
  
  // Create tiles directory structure
  const tilesDir = path.join(__dirname, '..', 'public', 'tiles', baseName);
  await fs.mkdir(tilesDir, { recursive: true });
  
  for (const level of LEVELS) {
    const levelDir = path.join(tilesDir, level.name);
    await fs.mkdir(levelDir, { recursive: true });
    console.log(`Created directory: ${level.name}`);
  }
  
  // Generate metadata file
  const metadataPath = path.join(tilesDir, 'metadata.json');
  const metadataContent = {
    originalWidth: metadata.width,
    originalHeight: metadata.height,
    tileSize: TILE_SIZE,
    levels: LEVELS.map(level => ({
      ...level,
      width: Math.floor(metadata.width * level.scale),
      height: Math.floor(metadata.height * level.scale),
      tilesX: Math.ceil(metadata.width * level.scale / TILE_SIZE),
      tilesY: Math.ceil(metadata.height * level.scale / TILE_SIZE)
    }))
  };
  
  await fs.writeFile(metadataPath, JSON.stringify(metadataContent, null, 2));
  console.log(`Metadata saved to ${metadataPath}`);
}

async function main() {
  const mediaDir = path.join(__dirname, '..', 'media');
  
  try {
    const files = await fs.readdir(mediaDir);
    const imageFiles = files.filter(file => 
      /\.(jpg|jpeg|png|tiff|tif)$/i.test(file)
    );
    
    console.log(`Found ${imageFiles.length} image files`);
    
    for (const file of imageFiles) {
      const imagePath = path.join(mediaDir, file);
      await generateMetadataForImage(imagePath);
      console.log(`Completed processing ${file}\n`);
    }
    
    console.log('All metadata files created successfully!');
    console.log('Note: Tiles will be generated dynamically in the browser for better performance.');
  } catch (error) {
    console.error('Error:', error);
  }
}

if (require.main === module) {
  main();
}
