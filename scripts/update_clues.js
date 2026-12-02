const fs = require('fs');
const path = require('path');

const CLUES = {
  1: { ar: 'عهد ومحبة', en: 'Secret Covenant' },
  2: { ar: 'ماء حي', en: 'Living Water' },
  3: { ar: 'موقدة الشتاء', en: 'Winter Hearth' },
  4: { ar: 'نسيج ودم', en: 'Stained Fabric' },
  5: { ar: 'إيمان وأصدقاء', en: 'Faithful Friends' },
  6: { ar: 'طمع خفي', en: 'Hidden Greed' },
  7: { ar: 'رحلة بحرية', en: 'Winter Voyage' },
  8: { ar: 'برد ولهيب', en: 'Cold Embers' },
  9: { ar: 'ندى الصباح', en: 'Morning Dew' },
  10: { ar: 'سراج الليل', en: 'Midnight Lamps' },
  11: { ar: 'بلا خطية', en: 'Without Sin' },
  12: { ar: 'سطور جدارية', en: 'Mysterious Script' },
  13: { ar: 'هروب مفاجئ', en: 'Hasty Escape' },
  14: { ar: 'موكب ملكي', en: 'Royal Procession' },
  15: { ar: 'خيمة وهودج', en: 'Camel Saddle' },
  16: { ar: 'دليل الطريق', en: 'Silent Guide' },
  17: { ar: 'حرارة الحطب', en: 'Kindled Firewood' },
  18: { ar: 'فوق النهر', en: 'River Wonder' },
  19: { ar: 'نقش أثينا', en: 'Ancient Inscription' },
  20: { ar: 'اختبار النبع', en: 'Spring Test' },
  21: { ar: 'ظل الشجرة', en: 'Desert Shade' },
  22: { ar: 'عمق الجب', en: 'Deep Cistern' },
  23: { ar: 'حجر الحصن', en: 'Tower Stone' },
  24: { ar: 'حلم ليل', en: "Soldier's Dream" },
  25: { ar: 'معسكر نائم', en: 'Slumbering Camp' },
  26: { ar: 'طريق مستقيم', en: 'Straight Path' },
  27: { ar: 'دواء طبيعي', en: 'Sweet Poultice' },
  28: { ar: 'أرض مقدسة', en: 'Sacred Soil' },
  29: { ar: 'طعام المرارة', en: 'Pot Remedy' },
  30: { ar: 'سلاح مخفي', en: 'Concealed Blade' },
  31: { ar: 'رهن الأمانة', en: 'Roadside Pledge' },
  32: { ar: 'بركة الحصاد', en: 'Harvest Measure' },
  33: { ar: 'قربان تعويض', en: 'Golden Tribute' },
  34: { ar: 'رماد مكشوف', en: 'Telltale Dust' },
  35: { ar: 'خوف ليلة', en: 'Secret Trench' },
  36: { ar: 'شفاء الماء', en: 'Sweetened Springs' },
  37: { ar: 'فراش الخدعة', en: 'Clever Guise' },
  38: { ar: 'غابة البلوط', en: 'Dense Forest' },
  39: { ar: 'فرحة اللقاء', en: 'Joyful Return' },
  40: { ar: 'خيمة القائد', en: "General's Canopy" },
  41: { ar: 'خلطة غريبة', en: 'Lethal Morsel' },
  42: { ar: 'أشجار الحديقة', en: 'Garden Trees' },
  43: { ar: 'أتون النار', en: 'Blazing Hearth' },
  44: { ar: 'شمس ومذبح', en: 'Sunlit Flame' },
  45: { ar: 'نور خفي', en: 'Hidden Light' },
  46: { ar: 'فتات المائدة', en: 'Royal Crumbs' },
  47: { ar: 'دفء وأسفار', en: 'Winter Memories' },
  48: { ar: 'بوابة المدينة', en: 'City Gate' },
  49: { ar: 'إشارة نبوية', en: 'Prophetic Token' },
  50: { ar: 'حصى الوادي', en: 'Brook Stones' }
};

// 1. Update pics.json
const picsPath = path.join(__dirname, '..', 'pics.json');
const pics = JSON.parse(fs.readFileSync(picsPath, 'utf8'));
pics.forEach(p => {
  if (CLUES[p.id]) {
    p.hint = CLUES[p.id];
  }
});
fs.writeFileSync(picsPath, JSON.stringify(pics, null, 2), 'utf8');
console.log('✓ Updated pics.json with 1-2 word subtle clues');

// 2. Update js/images-bank.js
const bankPath = path.join(__dirname, '..', 'js', 'images-bank.js');
let bankContent = fs.readFileSync(bankPath, 'utf8');
global.window = {};
eval(bankContent);

window.PICS_DATA.forEach(p => {
  if (CLUES[p.id]) {
    p.hint = CLUES[p.id];
  }
});

const newBankCode = `/**
 * Bilingual Images Bank for Picture Reveal Bible Trivia
 * Arabic: Smith & Van Dyck (فاندايك)
 * English: New King James Version (NKJV)
 * Supports single-language and bilingual rendering.
 * Each scene includes difficulty rating (1: Easy, 2: Medium, 3: Hard) and contextual hints.
 */
window.PICS_DATA = ${JSON.stringify(window.PICS_DATA, null, 2)};
`;

fs.writeFileSync(bankPath, newBankCode, 'utf8');
console.log('✓ Updated js/images-bank.js with 1-2 word subtle clues');
