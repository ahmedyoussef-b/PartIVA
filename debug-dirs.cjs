// Debug: list all content.md files in normalized
const fs = require('fs');
const path = require('path');
const normalized = path.join(__dirname, 'src', 'data', 'normalized');

function walkDir(dir, baseDir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkDir(fullPath, baseDir);
    } else if (entry.name.endsWith('content.md')) {
      const relative = path.relative(baseDir, fullPath);
      console.log('Found content.md:', relative);
    }
  }
}

walkDir(normalized, normalized);
console.log('Done');