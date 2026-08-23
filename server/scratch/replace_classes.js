import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const clientDir = path.join(__dirname, '../../client/src/pages');
const filesToProcess = [
  path.join(clientDir, 'RestaurantDashboard.jsx'),
  path.join(clientDir, 'RiderDashboard.jsx')
];

// Mapping rules
const replacements = [
  // Backgrounds & Cards
  { target: /className="min-h-\[calc\(100vh-4rem\)\] flex items-center justify-center bg-slate-50/g, replacement: 'className="min-h-[calc(100vh-4rem)] flex items-center justify-center bg-slate-50 dark:bg-[#0B0F14]' },
  { target: /className="bg-white rounded-3xl p-6 border border-slate-100 shadow-2xl max-w-sm w-full relative z-10 space-y-4 animate-scale-up text-slate-800"/g, replacement: 'className="bg-white dark:bg-[#121821] rounded-3xl p-6 border border-slate-100 dark:border-[#293342] shadow-2xl max-w-sm w-full relative z-10 space-y-4 animate-scale-up text-slate-800 dark:text-[#CBD5E1]"' },
  { target: /className="bg-white rounded-3xl p-6 border border-slate-100 shadow-card space-y-6"/g, replacement: 'className="bg-white dark:bg-[#121821] rounded-3xl p-6 border border-slate-100 dark:border-[#293342] shadow-card space-y-6 text-[#111827] dark:text-[#F8FAFC]"' },
  { target: /className="bg-white rounded-3xl p-5 border border-slate-100 shadow-card space-y-4"/g, replacement: 'className="bg-white dark:bg-[#121821] rounded-3xl p-5 border border-slate-100 dark:border-[#293342] shadow-card space-y-4 text-[#111827] dark:text-[#F8FAFC]"' },
  { target: /className="bg-white rounded-3xl p-5 border border-slate-100 shadow-card space-y-5"/g, replacement: 'className="bg-white dark:bg-[#121821] rounded-3xl p-5 border border-slate-100 dark:border-[#293342] shadow-card space-y-5 text-[#111827] dark:text-[#F8FAFC]"' },
  { target: /className="bg-white rounded-2xl p-5 border border-slate-100 shadow-card flex items-center justify-between"/g, replacement: 'className="bg-white dark:bg-[#121821] border border-slate-100 dark:border-[#293342] rounded-2xl p-5 shadow-card flex items-center justify-between text-[#111827] dark:text-[#F8FAFC]"' },
  { target: /className="bg-white rounded-2xl p-4 border border-slate-100 shadow-card text-center space-y-1"/g, replacement: 'className="bg-white dark:bg-[#121821] border border-slate-100 dark:border-[#293342] rounded-2xl p-4 shadow-card text-center space-y-1 text-[#111827] dark:text-[#F8FAFC]"' },
  { target: /className="bg-white rounded-xl p-3 border border-slate-200\/40 shadow-xs space-y-3"/g, replacement: 'className="bg-white dark:bg-[#121821] rounded-xl p-3 border border-slate-200/40 dark:border-[#293342] shadow-xs space-y-3 text-[#111827] dark:text-[#F8FAFC]"' },
  { target: /className="bg-white rounded-xl p-3 border border-slate-200\/40 shadow-sm space-y-3"/g, replacement: 'className="bg-white dark:bg-[#121821] rounded-xl p-3 border border-slate-200/40 dark:border-[#293342] shadow-sm space-y-3 text-[#111827] dark:text-[#F8FAFC]"' },
  { target: /className="bg-white rounded-3xl p-6 border border-slate-100 shadow-premium border border-slate-100 max-w-md w-full p-8 text-center space-y-6 animate-scale-up"/g, replacement: 'className="bg-white dark:bg-[#121821] rounded-3xl border border-slate-100 dark:border-[#293342] shadow-premium max-w-md w-full p-8 text-center space-y-6 animate-scale-up text-[#111827] dark:text-[#F8FAFC]"' },
  
  // Modals & Popups
  { target: /bg-white rounded-3xl shadow-premium border border-slate-100/g, replacement: 'bg-white dark:bg-[#121821] border border-slate-100 dark:border-[#293342] rounded-3xl shadow-premium' },
  { target: /bg-white rounded-2xl border border-slate-100 shadow-premium/g, replacement: 'bg-white dark:bg-[#121821] rounded-2xl border border-slate-100 dark:border-[#293342] shadow-premium text-slate-800 dark:text-slate-200' },
  
  // Kanban columns
  { target: /className="bg-slate-100 rounded-2xl p-3 space-y-3 shrink-0 flex flex-col max-h-\[550px\] border border-slate-200\/50"/g, replacement: 'className="bg-slate-100 dark:bg-[#19212C] rounded-2xl p-3 space-y-3 shrink-0 flex flex-col max-h-[550px] border border-slate-200/50 dark:border-[#293342] text-[#111827] dark:text-[#F8FAFC]"' },
  { target: /className="flex bg-slate-100 p-1 rounded-xl text-xs font-bold text-slate-500 shadow-inner"/g, replacement: 'className="flex bg-slate-100 dark:bg-[#19212C] p-1 rounded-xl text-xs font-bold text-slate-500 dark:text-[#AAB4C3] shadow-inner border border-transparent dark:border-[#293342]"' },
  { target: /className="flex bg-slate-100 p-1 rounded-xl text-\[10px\] font-black text-slate-500 shadow-inner w-full uppercase tracking-wider"/g, replacement: 'className="flex bg-slate-100 dark:bg-[#19212C] p-1 rounded-xl text-[10px] font-black text-slate-500 dark:text-[#AAB4C3] shadow-inner w-full uppercase tracking-wider border border-transparent dark:border-[#293342]"' },
  
  // Active/Inactive tab styles
  { target: /className={`px-4 py-2 rounded-lg transition \${activeSubTab === 'kanban' \? 'bg-white text-slate-950 shadow-xs' : 'hover:text-slate-800'}`}/g, replacement: 'className={`px-4 py-2 rounded-lg transition ${activeSubTab === \'kanban\' ? \'bg-white dark:bg-[#121821] text-slate-950 dark:text-white shadow-xs\' : \'text-slate-600 dark:text-[#AAB4C3] hover:text-slate-800 dark:hover:text-white\'}`}' },
  { target: /className={`px-4 py-2 rounded-lg transition \${activeSubTab === 'menu' \? 'bg-white text-slate-950 shadow-xs' : 'hover:text-slate-800'}`}/g, replacement: 'className={`px-4 py-2 rounded-lg transition ${activeSubTab === \'menu\' ? \'bg-white dark:bg-[#121821] text-slate-950 dark:text-white shadow-xs\' : \'text-slate-600 dark:text-[#AAB4C3] hover:text-slate-800 dark:hover:text-white\'}`}' },
  { target: /className={`px-4 py-2 rounded-lg transition \${activeSubTab === 'analytics' \? 'bg-white text-slate-950 shadow-xs' : 'hover:text-slate-800'}`}/g, replacement: 'className={`px-4 py-2 rounded-lg transition ${activeSubTab === \'analytics\' ? \'bg-white dark:bg-[#121821] text-slate-950 dark:text-white shadow-xs\' : \'text-slate-600 dark:text-[#AAB4C3] hover:text-slate-800 dark:hover:text-white\'}`}' },
  { target: /className={`px-4 py-2 rounded-lg transition \${activeSubTab === 'riders' \? 'bg-white text-slate-950 shadow-xs' : 'hover:text-slate-800'}`}/g, replacement: 'className={`px-4 py-2 rounded-lg transition ${activeSubTab === \'riders\' ? \'bg-white dark:bg-[#121821] text-slate-950 dark:text-white shadow-xs\' : \'text-slate-600 dark:text-[#AAB4C3] hover:text-slate-800 dark:hover:text-white\'}`}' },
  { target: /className={`px-4 py-2 rounded-lg transition \${activeSubTab === 'coupons' \? 'bg-white text-slate-950 shadow-xs' : 'hover:text-slate-800'}`}/g, replacement: 'className={`px-4 py-2 rounded-lg transition ${activeSubTab === \'coupons\' ? \'bg-white dark:bg-[#121821] text-slate-950 dark:text-white shadow-xs\' : \'text-slate-600 dark:text-[#AAB4C3] hover:text-slate-800 dark:hover:text-white\'}`}' },
  { target: /className={`px-4 py-2 rounded-lg transition \${activeSubTab === 'settings' \? 'bg-white text-slate-950 shadow-xs' : 'hover:text-slate-800'}`}/g, replacement: 'className={`px-4 py-2 rounded-lg transition ${activeSubTab === \'settings\' ? \'bg-white dark:bg-[#121821] text-slate-950 dark:text-white shadow-xs\' : \'text-slate-600 dark:text-[#AAB4C3] hover:text-slate-800 dark:hover:text-white\'}`}' },
  { target: /className={`flex-1 py-2 rounded-lg transition \${activeTab === 'overview' \? 'bg-white text-slate-950 shadow-xs' : 'hover:text-slate-800'}`}/g, replacement: 'className={`flex-1 py-2 rounded-lg transition ${activeTab === \'overview\' ? \'bg-white dark:bg-[#121821] text-slate-955 dark:text-white shadow-xs\' : \'text-slate-600 dark:text-[#AAB4C3] hover:text-slate-800 dark:hover:text-white\'}`}' },
  { target: /className={`flex-1 py-2 rounded-lg transition \${activeTab === 'restaurants' \? 'bg-white text-slate-950 shadow-xs' : 'hover:text-slate-800'}`}/g, replacement: 'className={`flex-1 py-2 rounded-lg transition ${activeTab === \'restaurants\' ? \'bg-white dark:bg-[#121821] text-slate-955 dark:text-white shadow-xs\' : \'text-slate-600 dark:text-[#AAB4C3] hover:text-slate-800 dark:hover:text-white\'}`}' },
  
  // Specific inline layouts & tables
  { target: /className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs focus:outline-none focus:border-brand-500 transition"/g, replacement: 'className="w-full bg-slate-50 dark:bg-[#151C26] border border-slate-200 dark:border-[#293342] rounded-lg p-2 text-xs focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-slate-500"' },
  { target: /className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800"/g, replacement: 'className="w-full bg-slate-50 dark:bg-[#151C26] border border-slate-200 dark:border-[#293342] rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-slate-500"' },
  { target: /className="bg-slate-50 border border-slate-100 rounded-2xl p-3.5 flex justify-between items-center"/g, replacement: 'className="bg-slate-50 dark:bg-[#19212C] border border-slate-100 dark:border-[#293342] rounded-2xl p-3.5 flex justify-between items-center text-slate-800 dark:text-white"' },
  { target: /className="bg-slate-50 border border-slate-100 rounded-xl p-3 text-\[11px\] leading-relaxed text-slate-500 font-medium"/g, replacement: 'className="bg-slate-50 dark:bg-[#19212C] border border-slate-100 dark:border-[#293342] rounded-xl p-3 text-[11px] leading-relaxed text-slate-500 dark:text-slate-350 font-medium"' },
  { target: /className="text-center py-12 bg-white border border-slate-100 rounded-3xl p-6 shadow-card text-slate-400"/g, replacement: 'className="text-center py-12 bg-white dark:bg-[#121821] border border-slate-100 dark:border-[#293342] rounded-3xl p-6 shadow-card text-slate-450 dark:text-slate-400"' },
  
  // Table theme styling fixes
  { target: /className="divide-y divide-slate-100 text-slate-700 font-medium"/g, replacement: 'className="divide-y divide-slate-100 dark:divide-[#293342] text-slate-700 dark:text-[#CBD5E1] font-medium"' },
  { target: /className="bg-slate-50 text-slate-500 font-bold uppercase border-b border-slate-100"/g, replacement: 'className="bg-slate-50 dark:bg-[#19212C] text-slate-500 dark:text-[#AAB4C3] font-bold uppercase border-b border-slate-100 dark:border-[#293342]"' },
  { target: /className="font-bold text-slate-800"/g, replacement: 'className="font-bold text-slate-800 dark:text-white"' },
  { target: /className="text-slate-500"/g, replacement: 'className="text-slate-500 dark:text-[#AAB4C3]"' },
  { target: /className="text-slate-700"/g, replacement: 'className="text-slate-700 dark:text-[#CBD5E1]"' },
  { target: /className="text-slate-800"/g, replacement: 'className="text-slate-800 dark:text-[#F8FAFC]"' },
  { target: /className="text-slate-900"/g, replacement: 'className="text-slate-900 dark:text-white"' },
  
  // Borders
  { target: /border-slate-100/g, replacement: 'border-slate-100 dark:border-[#293342]' },
  { target: /border-slate-200/g, replacement: 'border-slate-200 dark:border-[#293342]' },
];

for (const file of filesToProcess) {
  if (fs.existsSync(file)) {
    console.log(`Processing file: ${file}`);
    let content = fs.readFileSync(file, 'utf8');
    let original = content;
    
    for (const rule of replacements) {
      content = content.replace(rule.target, rule.replacement);
    }
    
    if (content !== original) {
      fs.writeFileSync(file, content, 'utf8');
      console.log(`✅ Success: updated themes/classes in ${path.basename(file)}`);
    } else {
      console.log(`ℹ No changes needed in ${path.basename(file)}`);
    }
  } else {
    console.warn(`⚠️ File not found: ${file}`);
  }
}
