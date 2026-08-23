import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const walk = (dir) => {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach((file) => {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);
    if (stat && stat.isDirectory()) {
      results = results.concat(walk(filePath));
    } else if (file.endsWith('.js')) {
      results.push(filePath);
    }
  });
  return results;
};

const srcDir = path.join(__dirname, '../src');
const files = walk(srcDir);

files.forEach((file) => {
  const content = fs.readFileSync(file, 'utf8');
  if (content.includes('upload') || content.includes('multer') || content.includes('cloudinary')) {
    const lines = content.split('\n');
    lines.forEach((line, idx) => {
      if (line.includes('upload') || line.includes('multer') || line.includes('cloudinary')) {
        console.log(`Found in ${path.basename(file)} L${idx + 1}: ${line.trim()}`);
      }
    });
  }
});
