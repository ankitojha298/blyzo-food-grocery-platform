import fs from 'fs';
import path from 'path';

const filePath = path.resolve('../client/src/pages/AdminDashboard.jsx');

console.log('🔄 Loading AdminDashboard.jsx...');
let content = fs.readFileSync(filePath, 'utf8');

// 1. Add toast import
if (!content.includes("import { toast } from 'react-hot-toast';")) {
  content = content.replace(
    "import api from '../utils/api.js';",
    "import api from '../utils/api.js';\nimport { toast } from 'react-hot-toast';"
  );
  console.log('🟢 Toast import added.');
}

// 2. Perform replacement
let updatedCount = 0;
const alertRegex = /alert\((.*?)\);/g;

content = content.replace(alertRegex, (match, arg) => {
  updatedCount++;
  const argLower = arg.toLowerCase();
  
  if (
    argLower.includes('failed') || 
    argLower.includes('error') || 
    argLower.includes('exceed') || 
    argLower.includes('required') || 
    argLower.includes('invalid') || 
    argLower.includes('please')
  ) {
    return `toast.error(${arg});`;
  } else if (
    argLower.includes('success') || 
    argLower.includes('completed') || 
    argLower.includes('restored') || 
    argLower.includes('approved') || 
    argLower.includes('copied') ||
    argLower.includes('dispatched')
  ) {
    return `toast.success(${arg});`;
  } else {
    return `toast(${arg});`;
  }
});

console.log(`🟢 Replaced ${updatedCount} alert calls with toast.`);

fs.writeFileSync(filePath, content, 'utf8');
console.log('✅ AdminDashboard.jsx updated successfully!');
