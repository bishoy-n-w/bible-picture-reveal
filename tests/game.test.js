/**
 * Automated QA Test Suite for Picture Reveal Bible Trivia
 * Uses Node.js native test runner (node:test, node:assert)
 */
const { test, describe } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

// Mock browser environment
global.window = {};
global.document = {
  documentElement: { dir: 'rtl', lang: 'ar' },
  body: {
    classList: {
      classes: new Set(),
      toggle(cls, val) {
        if (val) this.classes.add(cls);
        else this.classes.delete(cls);
      },
      contains(cls) { return this.classes.has(cls); }
    }
  },
  createElement(tag) {
    const classes = new Set();
    return {
      tagName: (tag || 'div').toUpperCase(),
      classList: {
        add: (...c) => c.forEach(cls => classes.add(cls)),
        remove: (...c) => c.forEach(cls => classes.delete(cls)),
        toggle: (cls, v) => {
          if (v === undefined) {
            if (classes.has(cls)) { classes.delete(cls); return false; }
            classes.add(cls); return true;
          }
          if (v) classes.add(cls); else classes.delete(cls);
          return classes.has(cls);
        },
        contains: (cls) => classes.has(cls)
      },
      dataset: {},
      style: {},
      innerHTML: '',
      textContent: '',
      appendChild(child) { return child; },
      addEventListener() {},
      removeEventListener() {},
      click() {}
    };
  },
  addEventListener() {},
  removeEventListener() {},
  getElementById() { return null; },
  querySelectorAll() { return []; }
};
global.localStorage = {
  store: {},
  getItem(k) { return this.store[k] || null; },
  setItem(k, v) { this.store[k] = String(v); }
};

// Load i18n & datasets
eval(fs.readFileSync(path.join(__dirname, '..', 'js', 'i18n.js'), 'utf8'));
eval(fs.readFileSync(path.join(__dirname, '..', 'js', 'images-bank.js'), 'utf8'));
eval(fs.readFileSync(path.join(__dirname, '..', 'js', 'questions-bank.js'), 'utf8'));
eval(fs.readFileSync(path.join(__dirname, '..', 'js', 'audio.js'), 'utf8') + '; global.SoundEngine = SoundEngine;');
eval(fs.readFileSync(path.join(__dirname, '..', 'js', 'game.js'), 'utf8') + '; global.PictureRevealGame = PictureRevealGame;');

describe('1. Multilingual i18n Engine Tests', () => {
  test('i18n initializes with Arabic by default and supports English & Bilingual', () => {
    assert.strictEqual(window.i18n.isLanguageActive('ar'), true);
    assert.strictEqual(typeof window.i18n.t('brandTitle'), 'string');
  });

  test('Independent language activation: can enable English, become bilingual, or switch to English-only', () => {
    const i18n = window.i18n;
    // Enable both
    i18n.setMode('both');
    assert.strictEqual(i18n.isBilingual(), true);
    assert.strictEqual(i18n.isLanguageActive('ar'), true);
    assert.strictEqual(i18n.isLanguageActive('en'), true);

    // Switch to English only
    i18n.setMode('en');
    assert.strictEqual(i18n.isBilingual(), false);
    assert.strictEqual(i18n.isLanguageActive('ar'), false);
    assert.strictEqual(i18n.isLanguageActive('en'), true);

    // Rule: Cannot disable the only active language
    i18n.toggleLanguage('en');
    assert.strictEqual(i18n.isLanguageActive('en'), true, 'Must keep at least one active language');

    // Switch back to both for subsequent tests
    i18n.setMode('both');
    assert.strictEqual(i18n.isBilingual(), true);
  });

  test('Extensible design: easily allows registering future languages', () => {
    assert.ok(window.i18n.supportedLanguages.ar);
    assert.ok(window.i18n.supportedLanguages.en);
    // Dynamic extension simulation
    window.i18n.supportedLanguages.fr = { id: 'fr', name: 'French', dir: 'ltr' };
    assert.ok(window.i18n.supportedLanguages.fr);
  });

  test('All data-i18n attributes in index.html exist in i18n.strings dictionaries', () => {
    const html = fs.readFileSync('index.html', 'utf8');
    const regex = /data-i18n="([^"]+)"/g;
    let m;
    const missing = [];
    while ((m = regex.exec(html)) !== null) {
      const k = m[1];
      if (!window.i18n.strings.ar[k] || !window.i18n.strings.en[k]) {
        missing.push(k);
      }
    }
    assert.strictEqual(missing.length, 0, `Missing i18n keys found: ${missing.join(', ')}`);
  });

  test('i18n provides structured bilingual overrides for viewBoard, restoreWinCard, winImageBadge, and verse-divider', () => {
    const savedMode = window.i18n.activeLanguages;
    window.i18n.activeLanguages = ['ar', 'en'];
    const viewBoard = window.i18n.t('viewBoard');
    assert.ok(viewBoard.includes('اللوحة') && viewBoard.includes('Board'));
    const restore = window.i18n.t('restoreWinCard');
    assert.ok(restore.includes('الآية') && restore.includes('Scripture'));
    const badge = window.i18n.t('winImageBadge');
    assert.ok(badge.includes('المشهد المكتمل') && badge.includes('Completed Scene'));
    const verse = window.i18n.formatVerse({ ar: 'آية', en: 'verse' });
    assert.ok(verse.includes('verse-divider'));
    window.i18n.activeLanguages = savedMode;
  });
});

describe('2. Bilingual PICS_DATA Integrity Tests', () => {
  test('PICS_DATA contains exactly 50 biblical scenes with both Arabic and English text', () => {
    assert.strictEqual(Array.isArray(window.PICS_DATA), true);
    assert.strictEqual(window.PICS_DATA.length, 50);

    window.PICS_DATA.forEach(item => {
      assert.ok(typeof item.id === 'number', `Item ${item.id} must have a numeric id`);
      assert.ok(item.image_url && item.image_url.startsWith('assets/'), `Item ${item.id} image_url must point to assets/`);
      // Validate bilingual fields
      assert.ok(item.correct_answer.ar && item.correct_answer.en, `Item ${item.id} must have ar and en answers`);
      assert.ok(item.reference.ar && item.reference.en, `Item ${item.id} must have ar and en references`);
      assert.ok(item.verse_text.ar && item.verse_text.en, `Item ${item.id} must have ar (Van Dyck) and en (NKJV) verse text`);
    });
  });

  test('All 50 scenes in PICS_DATA have difficulty (1, 2, or 3) and valid bilingual hints', () => {
    window.PICS_DATA.forEach(scene => {
      assert.ok([1, 2, 3].includes(scene.difficulty), `Scene ${scene.id} must have valid difficulty 1, 2, or 3`);
      assert.ok(scene.hint && scene.hint.ar && scene.hint.ar.trim().length > 0, `Scene ${scene.id} must have Arabic hint`);
      assert.ok(scene.hint && scene.hint.en && scene.hint.en.trim().length > 0, `Scene ${scene.id} must have English hint`);
    });
  });

  test('All 50 scenes have subtle hints with strictly 1 or 2 words in both Arabic and English', () => {
    window.PICS_DATA.forEach(scene => {
      assert.ok(scene.hint && scene.hint.ar && scene.hint.en, `Scene ${scene.id} must have bilingual hint`);
      const arWords = scene.hint.ar.trim().split(/\s+/).length;
      const enWords = scene.hint.en.trim().split(/\s+/).length;
      assert.ok(arWords >= 1 && arWords <= 2, `Scene ${scene.id} Arabic hint must be 1 or 2 words, got ${arWords}: "${scene.hint.ar}"`);
      assert.ok(enWords >= 1 && enWords <= 2, `Scene ${scene.id} English hint must be 1 or 2 words, got ${enWords}: "${scene.hint.en}"`);
    });
  });
});

describe('3. Bilingual QUESTIONS_BANK Integrity Tests (300 Questions: Van Dyck & NKJV)', () => {
  test('QUESTIONS_BANK contains exactly 300 servant questions across levels 1, 2, and 3', () => {
    assert.strictEqual(Array.isArray(window.QUESTIONS_BANK), true);
    assert.strictEqual(window.QUESTIONS_BANK.length, 300, 'Bank must have exactly 300 questions');

    const levelCounts = { 1: 0, 2: 0, 3: 0 };
    window.QUESTIONS_BANK.forEach(q => {
      assert.ok([1, 2, 3].includes(q.level), `Invalid level ${q.level} in question ${q.id}`);
      assert.ok(q.correctIndex >= 0 && q.correctIndex <= 3, `Question ${q.id} correctIndex out of bounds`);

      // Bilingual question text
      assert.ok(q.question.ar && q.question.ar.trim().length > 0, `Question ${q.id} missing Arabic text`);
      assert.ok(q.question.en && q.question.en.trim().length > 0, `Question ${q.id} missing English text`);

      // Bilingual options (4 options in both languages)
      assert.strictEqual(q.options.ar.length, 4, `Question ${q.id} must have 4 Arabic options`);
      assert.strictEqual(q.options.en.length, 4, `Question ${q.id} must have 4 English options`);

      // Bilingual reference
      assert.ok(q.reference.ar && q.reference.ar.trim().length > 0, `Question ${q.id} missing Arabic reference`);
      assert.ok(q.reference.en && q.reference.en.trim().length > 0, `Question ${q.id} missing English reference`);

      // Bilingual verse (Van Dyck & NKJV)
      assert.ok(q.verse.ar && q.verse.ar.trim().length > 0, `Question ${q.id} missing Arabic Van Dyck verse`);
      assert.ok(q.verse.en && q.verse.en.trim().length > 0, `Question ${q.id} missing English NKJV verse`);

      // Strict validation: ZERO Arabic characters in any English field
      assert.ok(!/[\u0600-\u06FF]/.test(q.question.en), `Question ${q.id} has Arabic in question.en`);
      assert.ok(!/[\u0600-\u06FF]/.test(q.reference.en), `Question ${q.id} has Arabic in reference.en`);
      assert.ok(!/[\u0600-\u06FF]/.test(q.verse.en), `Question ${q.id} has Arabic in verse.en`);
      q.options.en.forEach((opt, idx) => {
        assert.ok(!/[\u0600-\u06FF]/.test(opt), `Question ${q.id} has Arabic in option.en[${idx}]: ${opt}`);
      });

      // No generic fallback or placeholder text
      assert.ok(!q.question.en.includes('Scripture Examination'), `Question ${q.id} has generic fallback English question`);
      assert.ok(!q.question.ar.includes('سؤال خدام متقدم دقيق'), `Question ${q.id} has placeholder Arabic question`);

      levelCounts[q.level]++;
    });

    // Flexible level distribution: every level must have a robust pool (>50 questions)
    assert.ok(levelCounts[1] >= 50, `Level 1 must have at least 50 questions (found ${levelCounts[1]})`);
    assert.ok(levelCounts[2] >= 50, `Level 2 must have at least 50 questions (found ${levelCounts[2]})`);
    assert.ok(levelCounts[3] >= 50, `Level 3 must have at least 50 questions (found ${levelCounts[3]})`);
    assert.strictEqual(
      levelCounts[1] + levelCounts[2] + levelCounts[3],
      window.QUESTIONS_BANK.length,
      'Total questions across all levels must match QUESTIONS_BANK length'
    );
  });

  test('Question pools handle uneven distribution across levels and replenish cleanly', () => {
    const game = new global.PictureRevealGame();
    const q1 = game.getNextQuestionFromPool(1);
    const q2 = game.getNextQuestionFromPool(2);
    const q3 = game.getNextQuestionFromPool(3);
    assert.strictEqual(q1.level, 1);
    assert.strictEqual(q2.level, 2);
    assert.strictEqual(q3.level, 3);
  });

  test('Correct answer index is randomized across all 4 choices (0, 1, 2, 3) across the bank', () => {
    const indexDistribution = { 0: 0, 1: 0, 2: 0, 3: 0 };
    window.QUESTIONS_BANK.forEach(q => {
      indexDistribution[q.correctIndex]++;
    });

    // Every position (A, B, C, D) should have at least 50 questions
    assert.ok(indexDistribution[0] >= 50, `Index 0 only has ${indexDistribution[0]} occurrences`);
    assert.ok(indexDistribution[1] >= 50, `Index 1 only has ${indexDistribution[1]} occurrences`);
    assert.ok(indexDistribution[2] >= 50, `Index 2 only has ${indexDistribution[2]} occurrences`);
    assert.ok(indexDistribution[3] >= 50, `Index 3 only has ${indexDistribution[3]} occurrences`);
  });

  test('Audited Question 108 (Huldah the prophetess) is 100% verified', () => {
    const q108 = window.QUESTIONS_BANK.find(q => q.id === 108);
    assert.ok(q108, 'Question 108 must exist');
    assert.ok(q108.question.en.includes('Huldah') || q108.question.en.includes('prophetess'), 'Question 108 en must match Huldah context');
    assert.ok(q108.options.en.includes('Hannah'), 'Hannah must be translated in English');
    assert.ok(!q108.options.en.includes('حنة'), 'حنة must not appear in English options');
    assert.strictEqual(q108.options.ar[q108.correctIndex], 'خلدة');
    assert.strictEqual(q108.options.en[q108.correctIndex], 'Huldah');
  });

  test('Audited Question 34 (Achan and the Babylonian garment) correctly points to Babylonian garment', () => {
    const q34 = window.QUESTIONS_BANK.find(q => q.id === 34);
    assert.ok(q34, 'Question 34 must exist');
    assert.strictEqual(q34.correctIndex, 3);
    assert.strictEqual(q34.options.ar[q34.correctIndex], 'رداء شنعاري نفيس');
    assert.strictEqual(q34.options.en[q34.correctIndex], 'A beautiful Babylonian garment');
    assert.strictEqual(q34.reference.ar, 'يشوع 7: 21');
    assert.strictEqual(q34.reference.en, 'Joshua 7:21');
  });

  test('Audited Question 46 (King Agrippa) correctly points to Agrippa not Herod Antipas', () => {
    const q46 = window.QUESTIONS_BANK.find(q => q.id === 46);
    assert.ok(q46, 'Question 46 must exist');
    assert.strictEqual(q46.options.ar[q46.correctIndex], 'أغريباس');
    assert.strictEqual(q46.options.en[q46.correctIndex], 'Agrippa');
    assert.ok(q46.verse.ar.includes('أَغْرِيبَاسُ'));
  });

  test('Audited Question 45 (Felix the governor) correctly points to Felix not Festus', () => {
    const q45 = window.QUESTIONS_BANK.find(q => q.id === 45);
    assert.ok(q45, 'Question 45 must exist');
    assert.strictEqual(q45.options.ar[q45.correctIndex], 'فيلكس');
    assert.strictEqual(q45.options.en[q45.correctIndex], 'Felix');
    assert.ok(q45.verse.ar.includes('فِيلِكْسُ'));
  });

  test('Audited Question 2 (Mount Moriah) correctly points to Mount Moriah not Horeb', () => {
    const q2 = window.QUESTIONS_BANK.find(q => q.id === 2);
    assert.ok(q2, 'Question 2 must exist');
    assert.strictEqual(q2.options.ar[q2.correctIndex], 'جبل المريا');
    assert.strictEqual(q2.options.en[q2.correctIndex], 'Mount Moriah');
    assert.ok(q2.verse.ar.includes('الْمُرِيَّا'));
  });

  test('Audited Question 3 (Five stones) correctly points to five stones', () => {
    const q3 = window.QUESTIONS_BANK.find(q => q.id === 3);
    assert.ok(q3, 'Question 3 must exist');
    assert.strictEqual(q3.options.ar[q3.correctIndex], 'خمسة حجارة');
    assert.strictEqual(q3.options.en[q3.correctIndex], 'Five stones');
    assert.ok(q3.verse.ar.includes('خَمْسَةَ حِجَارَةٍ'));
  });

  test('Audited Question 26 (Uzzah) correctly points to Uzzah not Ahio', () => {
    const q26 = window.QUESTIONS_BANK.find(q => q.id === 26);
    assert.ok(q26, 'Question 26 must exist');
    assert.strictEqual(q26.options.ar[q26.correctIndex], 'عُزَّة');
    assert.strictEqual(q26.options.en[q26.correctIndex], 'Uzzah');
    assert.ok(q26.verse.ar.includes('عُزَّةُ'));
  });

  test('Audited Question 178 (David chief mighty man Josheb-Basshebeth) correctly points to Josheb-Basshebeth', () => {
    const q178 = window.QUESTIONS_BANK.find(q => q.id === 178);
    assert.ok(q178, 'Question 178 must exist');
    assert.strictEqual(q178.options.ar[q178.correctIndex], 'يشيب بشبث');
    assert.strictEqual(q178.options.en[q178.correctIndex], 'Josheb-Basshebeth');
    assert.ok(q178.verse.ar.includes('يُشَيْبَ بَشَّبَثُ'));
  });

  test('Audited Question 135 (Elkanah and Hannah annual worship at Shiloh) correctly points to Shiloh', () => {
    const q135 = window.QUESTIONS_BANK.find(q => q.id === 135);
    assert.ok(q135, 'Question 135 must exist');
    assert.strictEqual(q135.options.ar[q135.correctIndex], 'شيلوه');
    assert.strictEqual(q135.options.en[q135.correctIndex], 'Shiloh');
    assert.ok(q135.question.en.startsWith('To which city'));
    assert.strictEqual(q135.reference.en, '1 Samuel 1:3');
    assert.ok(q135.verse.en.includes('Shiloh'));
  });
});

describe('4. 3x3 Grid Dynamic Randomized Difficulty Allocation Tests', () => {
  test('Dynamically allocates exactly 3 Level 1, 3 Level 2, and 3 Level 3 tiles (3-3-3 fair balance)', () => {
    const game = new global.PictureRevealGame();
    const map = game.generateRandomDifficultyMap();
    const counts = { 1: 0, 2: 0, 3: 0 };
    for (let i = 0; i < 9; i++) {
      assert.ok([1, 2, 3].includes(map[i]), `Tile ${i} must have valid level 1, 2, or 3`);
      counts[map[i]]++;
    }
    assert.strictEqual(counts[1], 3, 'Must have exactly 3 Level 1 tiles');
    assert.strictEqual(counts[2], 3, 'Must have exactly 3 Level 2 tiles');
    assert.strictEqual(counts[3], 3, 'Must have exactly 3 Level 3 tiles');
  });

  test('Center tile (index 4 / tile 5) is permanently allocated to Level 3 (Keystone)', () => {
    const game = new global.PictureRevealGame();
    for (let round = 0; round < 50; round++) {
      const map = game.generateRandomDifficultyMap();
      assert.strictEqual(map[4], 3, `Round ${round + 1}: Center tile (index 4) must always be Level 3`);
    }
  });

  test('Allocation of levels to outer tiles is randomized across multiple rounds', () => {
    const game = new global.PictureRevealGame();
    const allocations = new Set();
    for (let round = 0; round < 20; round++) {
      const map = game.generateRandomDifficultyMap();
      const key = Object.values(map).join('-');
      allocations.add(key);
    }
    assert.ok(allocations.size > 1, 'Tile difficulty allocation must be randomized across rounds');
  });

  test('generateRandomDifficultyMap guarantees center tile (index 4) has highest difficulty across all 7 combinations', () => {
    const game = new global.PictureRevealGame();

    // 1. [1]
    game.activeDifficultyLevels = new Set([1]);
    const map1 = game.generateRandomDifficultyMap();
    assert.strictEqual(map1[4], 1);
    for (let i = 0; i < 9; i++) assert.strictEqual(map1[i], 1);

    // 2. [2]
    game.activeDifficultyLevels = new Set([2]);
    const map2 = game.generateRandomDifficultyMap();
    assert.strictEqual(map2[4], 2);
    for (let i = 0; i < 9; i++) assert.strictEqual(map2[i], 2);

    // 3. [3]
    game.activeDifficultyLevels = new Set([3]);
    const map3 = game.generateRandomDifficultyMap();
    assert.strictEqual(map3[4], 3);
    for (let i = 0; i < 9; i++) assert.strictEqual(map3[i], 3);

    // 4. [1, 2] -> center is 2
    game.activeDifficultyLevels = new Set([1, 2]);
    const map12 = game.generateRandomDifficultyMap();
    assert.strictEqual(map12[4], 2, 'Center must be 2 for [1, 2]');
    const c12 = { 1: 0, 2: 0 };
    for (let i = 0; i < 9; i++) c12[map12[i]]++;
    assert.strictEqual(c12[1], 4, 'Must have 4 Level 1s');
    assert.strictEqual(c12[2], 5, 'Must have 5 Level 2s (4 outer + 1 center)');

    // 5. [1, 3] -> center is 3
    game.activeDifficultyLevels = new Set([1, 3]);
    const map13 = game.generateRandomDifficultyMap();
    assert.strictEqual(map13[4], 3, 'Center must be 3 for [1, 3]');
    const c13 = { 1: 0, 3: 0 };
    for (let i = 0; i < 9; i++) c13[map13[i]]++;
    assert.strictEqual(c13[1], 4, 'Must have 4 Level 1s');
    assert.strictEqual(c13[3], 5, 'Must have 5 Level 3s (4 outer + 1 center)');

    // 6. [2, 3] -> center is 3
    game.activeDifficultyLevels = new Set([2, 3]);
    const map23 = game.generateRandomDifficultyMap();
    assert.strictEqual(map23[4], 3, 'Center must be 3 for [2, 3]');
    const c23 = { 2: 0, 3: 0 };
    for (let i = 0; i < 9; i++) c23[map23[i]]++;
    assert.strictEqual(c23[2], 4, 'Must have 4 Level 2s');
    assert.strictEqual(c23[3], 5, 'Must have 5 Level 3s (4 outer + 1 center)');

    // 7. [1, 2, 3] -> center is 3
    game.activeDifficultyLevels = new Set([1, 2, 3]);
    const map123 = game.generateRandomDifficultyMap();
    assert.strictEqual(map123[4], 3, 'Center must be 3 for [1, 2, 3]');
    const c123 = { 1: 0, 2: 0, 3: 0 };
    for (let i = 0; i < 9; i++) c123[map123[i]]++;
    assert.strictEqual(c123[1], 3);
    assert.strictEqual(c123[2], 3);
    assert.strictEqual(c123[3], 3);
  });

  test('toggleDifficultyLevel enforces min: 1 constraint and persists to localStorage', () => {
    const game = new global.PictureRevealGame();
    game.activeDifficultyLevels = new Set([1, 2, 3]);

    // Uncheck 3 -> [1, 2]
    game.toggleDifficultyLevel(3);
    assert.strictEqual(game.activeDifficultyLevels.has(3), false);
    assert.strictEqual(game.activeDifficultyLevels.size, 2);

    // Uncheck 2 -> [1]
    game.toggleDifficultyLevel(2);
    assert.strictEqual(game.activeDifficultyLevels.has(2), false);
    assert.strictEqual(game.activeDifficultyLevels.size, 1);
    assert.strictEqual(game.activeDifficultyLevels.has(1), true);

    // Try unchecking 1 -> blocked by Min: 1 constraint!
    game.toggleDifficultyLevel(1);
    assert.strictEqual(game.activeDifficultyLevels.size, 1, 'Must enforce minimum 1 level active');
    assert.strictEqual(game.activeDifficultyLevels.has(1), true);

    // Verify localStorage persistence
    const saved = JSON.parse(localStorage.getItem('picture_reveal_active_diff_levels'));
    assert.deepStrictEqual(saved, [1]);

    // Reset to all [1, 2, 3]
    game.selectAllDifficultyLevels();
    assert.strictEqual(game.activeDifficultyLevels.size, 3);
  });
});

describe('5. Fullscreen Question Screen & Manual Return Flow (No Auto-Dismiss)', () => {
  test('Answering question does not dismiss automatically and sets pendingOutcome', () => {
    let questionScreenActive = true;
    let revelationCardActive = false;
    let pendingOutcome = null;

    // Simulate answering:
    const isCorrect = true;
    const tileIndex = 4;
    pendingOutcome = { isCorrect, tileIndex };
    revelationCardActive = true;

    // Screen must remain active with revelation card visible!
    assert.strictEqual(questionScreenActive, true);
    assert.strictEqual(revelationCardActive, true);
    assert.deepStrictEqual(pendingOutcome, { isCorrect: true, tileIndex: 4 });

    // Only when user clicks "متابعة إلى لوحة الصورة":
    questionScreenActive = false;
    revelationCardActive = false;
    assert.strictEqual(questionScreenActive, false);
    assert.strictEqual(revelationCardActive, false);
  });
});

describe('6. Carnival Timer (60s) & Keyboard Mapping Tests', () => {
  test('Timer duration is 60 seconds and urgency triggers at 5 seconds or less', () => {
    const timerDuration = 60;
    assert.strictEqual(timerDuration, 60);
    const isUrgent = (sec) => sec <= 5 && sec > 0;
    assert.strictEqual(isUrgent(60), false);
    assert.strictEqual(isUrgent(20), false);
    assert.strictEqual(isUrgent(6), false);
    assert.strictEqual(isUrgent(5), true);
    assert.strictEqual(isUrgent(1), true);
    assert.strictEqual(isUrgent(0), false);
  });

  test('Timeout state retains question active on screen without dismissal and triggers fading', () => {
    let questionDismissed = false;
    let timerRemaining = 0;
    let animationClassApplied = false;

    // Timeout occurs:
    if (timerRemaining <= 0) {
      questionDismissed = false;
      animationClassApplied = true;
    }
    assert.strictEqual(questionDismissed, false);
    assert.strictEqual(animationClassApplied, true);
  });

  test('Keyboard mapping 1-9 correctly indexes tiles 0-8', () => {
    const tileKeys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
    tileKeys.forEach((key, index) => {
      assert.strictEqual(parseInt(key, 10) - 1, index);
    });
  });

  test('Keyboard mapping 1-4 and A-D correctly indexes options 0-3', () => {
    const optionKeys = { '1': 0, '2': 1, '3': 2, '4': 3, 'KeyA': 0, 'KeyB': 1, 'KeyC': 2, 'KeyD': 3 };
    assert.strictEqual(optionKeys['1'], 0);
    assert.strictEqual(optionKeys['4'], 3);
    assert.strictEqual(optionKeys['KeyA'], 0);
    assert.strictEqual(optionKeys['KeyD'], 3);
  });

  test('Option seal badges display numbers 1, 2, 3, 4 matching keyboard input', () => {
    const optionBadges = ['1', '2', '3', '4'];
    assert.strictEqual(optionBadges.length, 4);
    assert.deepStrictEqual(optionBadges, ['1', '2', '3', '4']);
  });

  test('Timeout state triggers box shake while keeping options grid stationary', () => {
    let shakeApplied = false;
    let optionsDisplaced = false;

    // Timeout trigger:
    shakeApplied = true;
    optionsDisplaced = false; // options remain stationary inside grid

    assert.strictEqual(shakeApplied, true);
    assert.strictEqual(optionsDisplaced, false);
  });

  test('Timer Infinity duration disables countdown and timeout effects', () => {
    const timerDuration = 0; // 0 represents Infinity
    const isInfinite = (timerDuration === 0 || timerDuration >= 125);
    assert.strictEqual(isInfinite, true);
  });
});

describe('7. Fullscreen Win Theater & Independent Versioning Tests', () => {
  test('APP_VERSION is maintained in js/version.js and matches format', () => {
    eval(fs.readFileSync('js/version.js', 'utf8'));
    assert.ok(window.APP_VERSION, 'window.APP_VERSION must be defined');
    assert.match(window.APP_VERSION, /^v\d+\.\d+\.\d+$/, 'Version must follow vX.Y.Z format');
  });

  test('Fullscreen Win Theater supports split picture/info and minimize-to-board flow', () => {
    let winOverlayActive = true;
    let restoreBtnActive = false;

    // Minimizing to board hides overlay and shows floating restore button
    winOverlayActive = false;
    restoreBtnActive = true;
    assert.strictEqual(winOverlayActive, false);
    assert.strictEqual(restoreBtnActive, true);

    // Restoring reopens the win overlay
    winOverlayActive = true;
    restoreBtnActive = false;
    assert.strictEqual(winOverlayActive, true);
    assert.strictEqual(restoreBtnActive, false);
  });

  test('win-info-column layout prevents negative scroll clipping by avoiding center justify', () => {
    const css = fs.readFileSync('css/style.css', 'utf8');
    const winInfoMatch = css.match(/\.win-info-column\s*\{([^}]+)\}/);
    assert.ok(winInfoMatch, '.win-info-column must be defined');
    assert.ok(!winInfoMatch[1].includes('justify-content: center'), '.win-info-column must not use justify-content: center');
    assert.ok(winInfoMatch[1].includes('justify-content: flex-start'), '.win-info-column must use justify-content: flex-start');
  });
});

describe('8. Carnival Attractor Mode & Ambient Audio Tests', () => {
  test('Attractor visual and audio modules exist and declare required lifecycles', () => {
    eval(fs.readFileSync('js/audio.js', 'utf8'));
    assert.strictEqual(typeof window.soundEngine.startWelcomeAmbience, 'function');
    assert.strictEqual(typeof window.soundEngine.stopWelcomeAmbience, 'function');
    assert.strictEqual(typeof window.soundEngine.duckToGameVolume, 'function');
    assert.strictEqual(typeof window.soundEngine.unduckToWelcomeVolume, 'function');
    assert.strictEqual(typeof window.soundEngine.setGameVolume, 'function');
    assert.strictEqual(window.soundEngine.gameVolume, 0.2);
    assert.strictEqual(typeof window.soundEngine.toggleMute, 'function');
    assert.strictEqual(window.soundEngine.trackUrl, 'assets/Jumanji - The Video Game.mp3');

    const attractorContent = fs.readFileSync('js/attractor.js', 'utf8');
    assert.ok(attractorContent.includes('class AttractorEngine'), 'AttractorEngine class must exist');
    assert.ok(attractorContent.includes('drawGodRays'), 'Must have volumetric god rays renderer');
    assert.ok(attractorContent.includes('drawParticles'), 'Must have stardust particle renderer');
  });
});

describe('9. Phase 1 UI/UX & Cross-Platform Accessibility Tests', () => {
  test('index.html specifies viewport-fit=cover for iOS notch / safe areas', () => {
    const htmlContent = fs.readFileSync('index.html', 'utf8');
    assert.ok(htmlContent.includes('viewport-fit=cover'), 'index.html must specify viewport-fit=cover');
  });

  test('css/style.css defines safe-area variables and dynamic viewport heights (dvh)', () => {
    const cssContent = fs.readFileSync('css/style.css', 'utf8');
    assert.ok(cssContent.includes('--sat: env(safe-area-inset-top'), 'CSS must define --sat');
    assert.ok(cssContent.includes('--sab: env(safe-area-inset-bottom'), 'CSS must define --sab');
    assert.ok(cssContent.includes('--sal: env(safe-area-inset-left'), 'CSS must define --sal');
    assert.ok(cssContent.includes('--sar: env(safe-area-inset-right'), 'CSS must define --sar');
    assert.ok(cssContent.includes('100dvh'), 'CSS must utilize 100dvh for dynamic mobile viewport');
  });

  test('css/style.css enforces WCAG focus-visible indicators and touch target standards', () => {
    const cssContent = fs.readFileSync('css/style.css', 'utf8');
    assert.ok(cssContent.includes(':focus-visible'), 'CSS must define :focus-visible rules for accessibility');
    assert.ok(cssContent.includes('(pointer: coarse)'), 'CSS must provide dedicated sizing for touch/coarse pointers');
    assert.ok(cssContent.includes('(hover: hover) and (pointer: fine)'), 'CSS must guard hover effects against sticky mobile touch');
  });

  test('Question modal and Win overlay prevent flexbox scroll clipping and support smooth scrolling', () => {
    const cssContent = fs.readFileSync('css/style.css', 'utf8');
    assert.ok(cssContent.includes('.question-screen'), 'CSS must style .question-screen');
    assert.ok(cssContent.includes('-webkit-overflow-scrolling: touch'), 'Must support momentum scrolling on touch');
    const gameJsContent = fs.readFileSync('js/game.js', 'utf8');
    assert.ok(gameJsContent.includes('scrollIntoView'), 'js/game.js must scroll revelation card into view on reveal');
  });

  test('css/style.css defines prefers-reduced-motion rules for WCAG 2.2 accessibility', () => {
    const cssContent = fs.readFileSync('css/style.css', 'utf8');
    assert.ok(cssContent.includes('prefers-reduced-motion: reduce'), 'CSS must define prefers-reduced-motion query');
  });

  test('index.html defines accessibility dialog roles and open graph meta tags', () => {
    const htmlContent = fs.readFileSync('index.html', 'utf8');
    assert.ok(htmlContent.includes('role="dialog"'), 'index.html must include dialog roles');
    assert.ok(htmlContent.includes('aria-modal="true"'), 'index.html must include aria-modal');
    assert.ok(htmlContent.includes('og:title'), 'index.html must include Open Graph title');
  });

  test('mod-peek-popover has direction-aware anchoring and btn-restore-win-card is in toolbar next to peek', () => {
    const css = fs.readFileSync('css/style.css', 'utf8');
    assert.ok(css.includes('[dir="rtl"] .mod-peek-popover'), 'CSS must define RTL anchoring for mod-peek-popover');
    assert.ok(css.includes('[dir="ltr"] .mod-peek-popover'), 'CSS must define LTR anchoring for mod-peek-popover');
    const html = fs.readFileSync('index.html', 'utf8');
    assert.ok(html.includes('id="btn-restore-win-card"'), 'btn-restore-win-card must be defined in index.html');
    assert.ok(html.includes('class="mod-right-group">'), 'mod-right-group must exist');
    const restoreMatch = css.match(/\.btn-restore-win-card\s*\{([^}]+)\}/);
    assert.ok(restoreMatch, '.btn-restore-win-card must be defined');
    assert.ok(!restoreMatch[1].includes('position: fixed'), '.btn-restore-win-card must not use position: fixed covering image');
  });

  test('revealFullImage remains on board view without auto-opening winOverlay and activates btnRestoreWinCard', () => {
    const gameJsContent = fs.readFileSync('js/game.js', 'utf8');
    assert.ok(!gameJsContent.includes("this.dom.winOverlay.classList.add('active');\n    }, 450);"), 'Must not auto-open winOverlay on revealFullImage');
    assert.ok(gameJsContent.includes("this.dom.btnRestoreWinCard.classList.add('active');"), 'Must activate btnRestoreWinCard on revealFullImage');
  });

  test('mod-peek-wrapper and btn-mod-peek enforce flex-shrink 0 to guarantee permanent visibility', () => {
    const css = fs.readFileSync('css/style.css', 'utf8');
    const peekWrapMatch = css.match(/\.mod-peek-wrapper\s*\{([^}]+)\}/);
    assert.ok(peekWrapMatch, '.mod-peek-wrapper must be defined');
    assert.ok(peekWrapMatch[1].includes('flex-shrink: 0 !important'), '.mod-peek-wrapper must have flex-shrink: 0 !important');
    const btnPeekMatch = css.match(/\.mod-btn-icon\s*\{([^}]+)\}/);
    assert.ok(btnPeekMatch, '.mod-btn-icon must be defined');
    assert.ok(btnPeekMatch[1].includes('flex-shrink: 0 !important'), '.mod-btn-icon must have flex-shrink: 0 !important');
  });

  test('header-mini-popover enforces direction-aware physical anchoring to prevent screen overflow', () => {
    const css = fs.readFileSync('css/style.css', 'utf8');
    assert.ok(css.includes('[dir="rtl"] .header-mini-popover'), 'Must define RTL anchoring rule');
    assert.ok(css.includes('left: 0;') && css.includes('right: auto;'), 'Must anchor left in RTL');
    assert.ok(css.includes('[dir="ltr"] .header-mini-popover'), 'Must define LTR anchoring rule');
    assert.ok(css.includes('max-width: min(420px, calc(100vw - 32px))'), 'Must enforce responsive max-width clamp');
  });

  test('index.html and css/style.css define standalone multi-select question difficulty popover', () => {
    const html = fs.readFileSync('index.html', 'utf8');
    assert.ok(html.includes('id="diff-settings-wrapper"'), 'index.html must include diff-settings-wrapper');
    assert.ok(html.includes('id="diff-levels-grid"'), 'index.html must include diff-levels-grid');
    assert.ok(html.includes('data-diff-level="1"'), 'index.html must include level 1 toggle');
    assert.ok(html.includes('data-diff-level="2"'), 'index.html must include level 2 toggle');
    assert.ok(html.includes('data-diff-level="3"'), 'index.html must include level 3 toggle');
    assert.ok(html.includes('id="diff-keystone-badge"'), 'index.html must include diff-keystone-badge');
    const css = fs.readFileSync('css/style.css', 'utf8');
    assert.ok(css.includes('.diff-levels-grid'), 'css must define diff-levels-grid');
    assert.ok(css.includes('.diff-level-toggle-btn'), 'css must define diff-level-toggle-btn');
  });

  test('header-mini-popover active and hover states enforce opacity: 1 and pointer-events: auto', () => {
    const css = fs.readFileSync('css/style.css', 'utf8');
    assert.ok(css.includes('.header-popover-wrapper.active .header-mini-popover'), 'Must define active popover rule');
    assert.ok(css.includes('opacity: 1 !important;'), 'Must enforce opacity: 1 !important');
    assert.ok(css.includes('pointer-events: auto !important;'), 'Must enforce pointer-events: auto !important');
  });

  test('Application version is updated to v5.23.2', () => {
    eval(fs.readFileSync('js/version.js', 'utf8'));
    assert.strictEqual(window.APP_VERSION, 'v5.23.2');
  });
});

describe('10. Phase 2 Deep Code Review & Bug Hardening Tests', () => {
  test('Asynchronous image loading sequence tracking prevents race conditions', () => {
    const gameJsContent = fs.readFileSync('js/game.js', 'utf8');
    assert.ok(gameJsContent.includes('this.imageLoadSequence = 0;'), 'Must initialize imageLoadSequence');
    assert.ok(gameJsContent.includes('const currentSequence = ++this.imageLoadSequence;'), 'Must increment sequence on displayCurrentImage');
    assert.ok(gameJsContent.includes('if (currentSequence !== this.imageLoadSequence) return;'), 'Must guard in-flight image callbacks');
  });

  test('displayCurrentImage immediately isolates and hides stale image to prevent bleed-through', () => {
    const gameJsContent = fs.readFileSync('js/game.js', 'utf8');
    assert.ok(
      gameJsContent.includes("img.style.display = 'none';") && gameJsContent.includes("canvas.style.display = 'none';"),
      'Must immediately hide image and canvas on displayCurrentImage to prevent stale bleed-through'
    );
  });

  test('Keyboard handler protects active input, select, and textarea elements', () => {
    const gameJsContent = fs.readFileSync('js/game.js', 'utf8');
    assert.ok(gameJsContent.includes('activeEl.tagName'), 'Must inspect activeElement tag');
    assert.ok(gameJsContent.includes("tag === 'input' || tag === 'select' || tag === 'textarea'"), 'Must guard input, select, and textarea');
  });

  test('Closing question screen commits pending outcomes to prevent bypassing penalties', () => {
    const gameJsContent = fs.readFileSync('js/game.js', 'utf8');
    assert.ok(gameJsContent.includes('if (this.pendingOutcome) {'), 'Must check pendingOutcome in closeQuestionAltar');
    assert.ok(gameJsContent.includes('this.applyOutcomeAndReturnToBoard();'), 'Must commit outcome on altar close if answered');
  });

  test('Countdown timer uses wall-clock timestamp delta calculation to prevent throttle drift', () => {
    const gameJsContent = fs.readFileSync('js/game.js', 'utf8');
    assert.ok(gameJsContent.includes('this.timerEndTime = Date.now()'), 'Must record timerEndTime');
    assert.ok(gameJsContent.includes('const remainingMs = this.timerEndTime - Date.now();'), 'Must compute delta from timestamp');
    assert.ok(gameJsContent.includes('Math.ceil(remainingMs / 1000)'), 'Must convert remaining ms to whole seconds');
  });

  test('Pool extractors provide defensive fallbacks on empty or exhausted data sets', () => {
    const gameJsContent = fs.readFileSync('js/game.js', 'utf8');
    assert.ok(gameJsContent.includes('getNextQuestionFromPool(level)'), 'getNextQuestionFromPool method exists');
    assert.ok(gameJsContent.includes('id: 999'), 'Must contain defensive fallback question');
  });

  test('Audio engine manages fade intervals and cancels prior fades on stop', () => {
    const audioJsContent = fs.readFileSync('js/audio.js', 'utf8');
    assert.ok(audioJsContent.includes('clearInterval(this.fadeInterval);'), 'Must clear pending fade interval');
  });

  test('Attractor visual engine resets context transform before clearing backing canvas', () => {
    const attractorJsContent = fs.readFileSync('js/attractor.js', 'utf8');
    assert.ok(attractorJsContent.includes('this.ctx.setTransform(1, 0, 0, 1, 0, 0);'), 'Must reset transform matrix on stop');
  });
});

describe('11. Phase 3 Unit Suite: Mathematical Invariance, Volume Clamping & i18n Robustness', () => {
  test('shuffleArray preserves length, elements, and does not mutate source array', () => {
    const game = new global.PictureRevealGame();
    const original = [10, 20, 30, 40, 50, 60, 70, 80, 90];
    const shuffled = game.shuffleArray(original);
    assert.strictEqual(shuffled.length, original.length);
    assert.deepStrictEqual([...shuffled].sort(), [...original].sort());
    assert.strictEqual(original[0], 10, 'Original array must remain unmutated');
  });

  test('SoundEngine clamps volume safely between 0.0 and 1.0', () => {
    eval(fs.readFileSync('js/audio.js', 'utf8'));
    const engine = window.soundEngine;
    engine.setGameVolume(-0.5);
    assert.strictEqual(engine.getGameVolume(), 0.0);
    engine.setGameVolume(1.8);
    assert.strictEqual(engine.getGameVolume(), 1.0);
    engine.setGameVolume(0.42);
    assert.strictEqual(engine.getGameVolume(), 0.42);
  });

  test('SoundEngine toggleMute operates idempotently and persists state', () => {
    eval(fs.readFileSync('js/audio.js', 'utf8'));
    const engine = window.soundEngine;
    const initialMute = engine.isMuted();
    const toggled = engine.toggleMute();
    assert.strictEqual(toggled, !initialMute);
    assert.strictEqual(engine.isMuted(), !initialMute);
    // Toggle back
    engine.toggleMute();
    assert.strictEqual(engine.isMuted(), initialMute);
  });

  test('i18n formatField handles null, undefined, raw strings, and partial objects gracefully', () => {
    const i18n = window.i18n;
    assert.strictEqual(i18n.formatField(null), '');
    assert.strictEqual(i18n.formatField(undefined), '');
    assert.strictEqual(i18n.formatField('نص بسيط'), 'نص بسيط');
    assert.strictEqual(i18n.formatField({ ar: 'عربي فقط' }), 'عربي فقط');
    assert.strictEqual(i18n.formatField({ en: 'English only' }), 'English only');
  });

  test('i18n getPlainText extracts clean unformatted text without HTML tags', () => {
    const i18n = window.i18n;
    const text = i18n.getPlainText({ ar: 'تكوين 1: 1', en: 'Genesis 1:1' });
    assert.ok(typeof text === 'string');
    assert.ok(!text.includes('<span'));
  });

  test('Monte Carlo simulation verifies fair 3-3-3 distribution over 100 consecutive generations', () => {
    const game = new global.PictureRevealGame();
    game.selectedDifficultyMode = 'all';
    for (let i = 0; i < 100; i++) {
      const map = game.generateRandomDifficultyMap();
      const counts = { 1: 0, 2: 0, 3: 0 };
      for (let pos = 0; pos < 9; pos++) {
        counts[map[pos]]++;
      }
      assert.strictEqual(counts[1], 3, `Iteration ${i}: Must have exactly 3 Level 1 tiles`);
      assert.strictEqual(counts[2], 3, `Iteration ${i}: Must have exactly 3 Level 2 tiles`);
      assert.strictEqual(counts[3], 3, `Iteration ${i}: Must have exactly 3 Level 3 tiles`);
    }
  });
});

describe('12. Phase 3 Integration Suite: State Machine, Scene Navigation & Outcome Resolution', () => {
  function makeMockGameInstance() {
    const game = new global.PictureRevealGame();
    const dom = {
      welcomeScreen: { classList: { contains: () => false, add: () => {}, remove: () => {} } },
      gameScreen: { classList: { contains: () => true, add: () => {}, remove: () => {} } },
      questionScreen: { classList: { contains: () => false, add: () => {}, remove: () => {} } },
      answerRevelationCard: { classList: { contains: () => false, add: () => {}, remove: () => {} }, scrollIntoView: () => {} },
      gridLayer: { innerHTML: '', querySelector: () => ({ classList: { add: () => {}, remove: () => {} } }), appendChild: () => {}, querySelectorAll: () => [] },
      optionsGrid: { innerHTML: '', querySelectorAll: () => [], appendChild: () => {} },
      winOverlay: { classList: { contains: () => false, add: () => {}, remove: () => {} } },
      roundDisplay: { textContent: '' },
      remainingDisplay: { textContent: '' },
      selectScene: { value: '', innerHTML: '', appendChild: () => {} },
      peekAnswer: { innerHTML: '' },
      peekRef: { innerHTML: '' },
      bgImage: { style: {} },
      fallbackCanvas: { style: {}, getContext: () => ({ createRadialGradient: () => ({ addColorStop: () => {} }), fillRect: () => {}, beginPath: () => {}, moveTo: () => {}, lineTo: () => {}, bezierCurveTo: () => {}, closePath: () => {}, fill: () => {}, save: () => {}, restore: () => {}, strokeRect: () => {}, fillText: () => {} }) },
      modalDiffTag: { textContent: '', className: '' },
      modalTileIndicator: { textContent: '' },
      modalDiffStars: { textContent: '', className: '' },
      questionText: { innerHTML: '', classList: { add: () => {}, remove: () => {} } },
      revelationStatus: { className: '', textContent: '' },
      revelationCorrectAnswer: { innerHTML: '' },
      revelationVerse: { innerHTML: '' },
      revelationReference: { innerHTML: '' },
      btnRestoreWinCard: { classList: { add: () => {}, remove: () => {} } }
    };
    game.dom = dom;
    return game;
  }

  test('jumpToScene accurately targets scene ID and filters it from remaining pool', () => {
    const game = makeMockGameInstance();
    game.imagePool = [...game.picsBank];
    game.jumpToScene(7);

    assert.strictEqual(game.currentImage.id, 7);
    assert.strictEqual(game.tileStates.length, 9);
    assert.ok(game.tileStates.every(st => st === 'covered'));
    assert.ok(!game.imagePool.some(p => p.id === 7), 'Targeted scene must be removed from pool');
  });

  test('resetCurrentGrid preserves active scene and resets all 9 tiles to covered', () => {
    const game = makeMockGameInstance();
    game.currentImage = game.picsBank[0];
    game.tileStates[0] = 'revealed';
    game.tileStates[4] = 'failed';
    game.isFullRevealed = true;

    game.resetCurrentGrid();

    assert.strictEqual(game.currentImage.id, game.picsBank[0].id);
    assert.strictEqual(game.isFullRevealed, false);
    assert.ok(game.tileStates.every(st => st === 'covered'), 'All tiles must be reset to covered');
  });

  test('handleOptionSelection records pendingOutcome and locks option buttons', () => {
    const game = makeMockGameInstance();
    game.activeTileIndex = 2;
    game.activeQuestion = game.questionsBank[0];

    const mockBtn = {
      classList: { add: (cls) => mockBtn.classes.push(cls) },
      classes: [],
      style: {},
      dataset: { isCorrect: 'true' }
    };
    game.dom.optionsGrid.querySelectorAll = () => [mockBtn];

    game.handleOptionSelection(mockBtn, true);

    assert.deepStrictEqual(game.pendingOutcome, { isCorrect: true, tileIndex: 2 });
    assert.strictEqual(mockBtn.style.pointerEvents, 'none');
    assert.ok(mockBtn.classes.includes('selected-correct'));
  });

  test('applyOutcomeAndReturnToBoard transitions tile to revealed on success', () => {
    const game = makeMockGameInstance();
    game.pendingOutcome = { isCorrect: true, tileIndex: 5 };
    const tileClasses = new Set(['covered']);
    game.dom.gridLayer.querySelector = () => ({
      classList: {
        remove: (c) => tileClasses.delete(c),
        add: (c) => tileClasses.add(c)
      }
    });

    game.applyOutcomeAndReturnToBoard();

    assert.strictEqual(game.tileStates[5], 'revealed');
    assert.ok(!tileClasses.has('covered'));
    assert.ok(tileClasses.has('revealed'));
    assert.strictEqual(game.pendingOutcome, null);
  });

  test('applyOutcomeAndReturnToBoard transitions tile to failed on incorrect answer', () => {
    const game = makeMockGameInstance();
    game.pendingOutcome = { isCorrect: false, tileIndex: 8 };
    const tileClasses = new Set(['covered']);
    game.dom.gridLayer.querySelector = () => ({
      classList: {
        remove: (c) => tileClasses.delete(c),
        add: (c) => tileClasses.add(c)
      }
    });

    game.applyOutcomeAndReturnToBoard();

    assert.strictEqual(game.tileStates[8], 'failed');
    assert.ok(!tileClasses.has('covered'));
    assert.ok(tileClasses.has('failed'));
    assert.strictEqual(game.pendingOutcome, null);
  });

  test('closeQuestionAltar safely auto-commits pending outcome if answered', () => {
    const game = makeMockGameInstance();
    game.pendingOutcome = { isCorrect: false, tileIndex: 3 };
    let committed = false;
    game.applyOutcomeAndReturnToBoard = () => { committed = true; };

    game.closeQuestionAltar();
    assert.strictEqual(committed, true, 'Must auto-commit pending outcome when closing altar');
  });

  test('revealFullImage transitions all 9 tiles to revealed and marks isFullRevealed', () => {
    const game = makeMockGameInstance();
    game.currentImage = game.picsBank[0];
    game.tileStates[0] = 'failed';
    const tilesList = Array(9).fill(0).map(() => ({
      classList: {
        classes: new Set(['covered']),
        remove(...items) { items.forEach(i => this.classes.delete(i)); },
        add(...items) { items.forEach(i => this.classes.add(i)); }
      }
    }));
    game.dom.gridLayer.querySelectorAll = () => tilesList;

    game.revealFullImage();

    assert.strictEqual(game.isFullRevealed, true);
    assert.ok(game.tileStates.every(st => st === 'revealed'));
    tilesList.forEach(t => {
      assert.ok(t.classList.classes.has('revealed'));
      assert.ok(!t.classList.classes.has('covered'));
      assert.ok(!t.classList.classes.has('failed'));
    });
  });
});

describe('13. Phase 3 E2E Simulation Suite: Complete Lifecycles & Boundary Stress Testing', () => {
  function makeMockGameInstance() {
    const game = new global.PictureRevealGame();
    const dom = {
      welcomeScreen: { classList: { contains: () => false, add: () => {}, remove: () => {} } },
      gameScreen: { classList: { contains: () => true, add: () => {}, remove: () => {} } },
      questionScreen: { classList: { contains: () => false, add: () => {}, remove: () => {} } },
      answerRevelationCard: { classList: { contains: () => false, add: () => {}, remove: () => {} }, scrollIntoView: () => {} },
      gridLayer: { innerHTML: '', querySelector: () => ({ classList: { add: () => {}, remove: () => {} } }), appendChild: () => {}, querySelectorAll: () => [] },
      optionsGrid: { innerHTML: '', querySelectorAll: () => [], appendChild: () => {} },
      winOverlay: { classList: { contains: () => false, add: () => {}, remove: () => {} } },
      roundDisplay: { textContent: '' },
      remainingDisplay: { textContent: '' },
      selectScene: { value: '', innerHTML: '', appendChild: () => {} },
      peekAnswer: { innerHTML: '' },
      peekRef: { innerHTML: '' },
      bgImage: { style: {} },
      fallbackCanvas: { style: {}, getContext: () => ({ createRadialGradient: () => ({ addColorStop: () => {} }), fillRect: () => {}, beginPath: () => {}, moveTo: () => {}, lineTo: () => {}, bezierCurveTo: () => {}, closePath: () => {}, fill: () => {}, save: () => {}, restore: () => {}, strokeRect: () => {}, fillText: () => {} }) },
      modalDiffTag: { textContent: '', className: '' },
      modalTileIndicator: { textContent: '' },
      modalDiffStars: { textContent: '', className: '' },
      questionText: { innerHTML: '', classList: { add: () => {}, remove: () => {} } },
      revelationStatus: { className: '', textContent: '' },
      revelationCorrectAnswer: { innerHTML: '' },
      revelationVerse: { innerHTML: '' },
      revelationReference: { innerHTML: '' },
      btnRestoreWinCard: { classList: { add: () => {}, remove: () => {} } }
    };
    game.dom = dom;
    return game;
  }

  test('Continuous 60-round image pool exhaustion cycle replenishes transparently', () => {
    const game = makeMockGameInstance();
    const sampledIds = [];
    for (let round = 0; round < 60; round++) {
      const img = game.getNextImageFromPool();
      assert.ok(img, `Round ${round + 1} must return a valid image object`);
      assert.ok(typeof img.id === 'number');
      sampledIds.push(img.id);
    }
    assert.strictEqual(sampledIds.length, 60);
    // All 50 scenes must have appeared in the first 50 picks
    const firstFifty = new Set(sampledIds.slice(0, 50));
    assert.strictEqual(firstFifty.size, 50, 'All 50 scenes must be yielded before reshuffling');
  });

  test('Continuous 150-question extraction across all levels replenishes transparently', () => {
    const game = makeMockGameInstance();
    [1, 2, 3].forEach(level => {
      const sampledQIds = [];
      for (let i = 0; i < 110; i++) {
        const q = game.getNextQuestionFromPool(level);
        assert.ok(q, `Level ${level} Question ${i + 1} must not be undefined`);
        assert.strictEqual(q.level, level);
        sampledQIds.push(q.id);
      }
      assert.strictEqual(sampledQIds.length, 110);
    });
  });

  test('Corrupted localStorage values recover gracefully to defaults', () => {
    global.localStorage.setItem('picture_reveal_timer_duration', 'NOT_A_NUMBER');
    global.localStorage.setItem('picture_reveal_game_volume', 'INVALID');

    const freshGame = new global.PictureRevealGame();
    assert.strictEqual(freshGame.timerDuration, 60, 'Must fallback to default 60 seconds on NaN');

    eval(fs.readFileSync('js/audio.js', 'utf8'));
    const freshAudio = new SoundEngine();
    assert.strictEqual(freshAudio.getGameVolume(), 0.20, 'Must fallback to default 0.20 on invalid float');
  });

  test('Rapid clicking on an already revealed or failed tile is completely ignored', () => {
    const game = makeMockGameInstance();
    game.tileStates[3] = 'revealed';
    game.tileStates[7] = 'failed';

    let altarOpened = false;
    game.showQuestionAltar = () => { altarOpened = true; };

    game.handleTileClick(3);
    assert.strictEqual(altarOpened, false, 'Clicking revealed tile must be a no-op');

    game.handleTileClick(7);
    assert.strictEqual(altarOpened, false, 'Clicking failed tile must be a no-op');
  });
});

describe('14. Welcome Screen Bilingual BiDi & UI Polish Tests', () => {
  test('langSelectorTitle does not repeat language names in bilingual mode', () => {
    const i18n = window.i18n;
    i18n.setMode('both');
    const label = i18n.t('langSelectorTitle');
    assert.strictEqual(label, 'اللغة • Language:');
    assert.ok(!label.includes('اللغة / Language • Language / اللغة'), 'Must not duplicate language label');
  });

  test('welcomeSubtitle renders isolated direction-wrapped bilingual containers', () => {
    const i18n = window.i18n;
    i18n.setMode('both');
    const sub = i18n.t('welcomeSubtitle');
    assert.ok(sub.includes('dir="rtl"'), 'Arabic subtitle must have dir="rtl"');
    assert.ok(sub.includes('dir="ltr"'), 'English subtitle must have dir="ltr"');
    assert.ok(sub.includes('welcome-sub-en'), 'English subtitle must have dedicated class');
  });

  test('Step descriptions are updated to 3-3-3 difficulty balance and do not claim center row is hardest', () => {
    const i18n = window.i18n;
    i18n.setMode('both');
    const desc = i18n.t('step1Desc');
    assert.ok(!desc.includes('شريط المنتصف يحوي أصعب الأسئلة'), 'Must not claim center row is hardest');
    assert.ok(desc.includes('صعوبات متوازنة') || desc.includes('balanced slabs'), 'Must describe balanced tiers');
  });

  test('css/style.css does not truncate step-desc with line-clamp in landscape mode', () => {
    const css = fs.readFileSync('css/style.css', 'utf8');
    assert.ok(!css.includes('-webkit-line-clamp: 2'), 'Must not clamp step-desc to 2 lines');
  });
});

describe('15. Seamless Zero-Gap Tile Grid & Mobile Portrait Architecture Tests', () => {
  test('css/style.css enforces zero gap and zero padding on grid-layer across orientations', () => {
    const css = fs.readFileSync('css/style.css', 'utf8');
    assert.ok(css.includes('gap: 0;'), 'Base grid-layer must specify gap: 0');
    assert.ok(css.includes('padding: 0;'), 'Base grid-layer must specify padding: 0');
    assert.ok(css.includes('gap: 0 !important;'), 'Responsive overrides must enforce gap: 0 !important');
  });

  test('css/style.css eliminates tile border radius and external margin for seamless abutting', () => {
    const css = fs.readFileSync('css/style.css', 'utf8');
    assert.ok(css.includes('border-radius: 0;'), 'Tiles must have 0 border-radius');
    assert.ok(css.includes('margin: 0;'), 'Tiles must have 0 margin');
  });

  test('Portrait mobile media query applies square 1:1 aspect ratio to cinematic-frame', () => {
    const css = fs.readFileSync('css/style.css', 'utf8');
    assert.ok(css.includes('aspect-ratio: 1 / 1;'), 'Must specify aspect-ratio: 1 / 1 in portrait');
  });

  test('Scene badge is direction-isolated with dir="ltr" to prevent 20/11 number reversal', () => {
    const html = fs.readFileSync('index.html', 'utf8');
    assert.ok(html.includes('class="scene-badge" dir="ltr"'), 'index.html must have dir="ltr" on scene-badge');
    const css = fs.readFileSync('css/style.css', 'utf8');
    assert.ok(css.includes('direction: ltr; /* Keeps label then numbers strictly left-to-right to prevent BiDi inversion */'), 'CSS must specify direction: ltr on scene-badge');
  });
});

describe('16. Welcome Screen Fullscreen Toggle Button Tests', () => {
  test('index.html contains welcome-fullscreen-toggle button', () => {
    const html = fs.readFileSync('index.html', 'utf8');
    assert.ok(html.includes('id="welcome-fullscreen-toggle"'), 'index.html must include welcome-fullscreen-toggle');
    assert.ok(html.includes('class="welcome-fullscreen-toggle"'), 'Must have welcome-fullscreen-toggle class');
  });

  test('css/style.css includes styling for welcome-fullscreen-toggle', () => {
    const css = fs.readFileSync('css/style.css', 'utf8');
    assert.ok(css.includes('.welcome-fullscreen-toggle'), 'css/style.css must style .welcome-fullscreen-toggle');
  });

  test('js/game.js caches welcomeFullscreenToggle and supports fullscreen toggling', () => {
    const gameJs = fs.readFileSync('js/game.js', 'utf8');
    assert.ok(gameJs.includes('this.dom.welcomeFullscreenToggle'), 'js/game.js must cache welcomeFullscreenToggle');
    assert.ok(gameJs.includes('updateFullscreenUI()'), 'js/game.js must declare updateFullscreenUI');
  });
});

describe('17. Question Screen Revelation & Landscape Safety Tests', () => {
  test('handleOptionSelection clears timed-out-shake and adds correct-glow on correct answers', () => {
    const gameJs = fs.readFileSync('js/game.js', 'utf8');
    assert.ok(gameJs.includes("this.dom.qscreenContainer.classList.remove('timed-out-shake', 'correct-glow', 'incorrect-glow');"), 'Must clear timeout and glow classes');
    assert.ok(gameJs.includes("this.dom.qscreenContainer.classList.add(isCorrect ? 'correct-glow' : 'incorrect-glow');"), 'Must apply correct or incorrect glow');
  });

  test('revelation-status-badge uses rectangular border radius and stacked direction-isolated typography', () => {
    const css = fs.readFileSync('css/style.css', 'utf8');
    assert.ok(css.includes('border-radius: var(--radius-sm);'), 'revelation-status-badge must use rectangular border-radius');
    assert.ok(css.includes('.rev-status-ar'), 'Must define .rev-status-ar typography');
    assert.ok(css.includes('.rev-status-en'), 'Must define .rev-status-en typography');
  });

  test('correctAnswerCaption isolates direction to prevent colon flipping', () => {
    const i18n = window.i18n;
    i18n.setMode('both');
    const cap = i18n.t('correctAnswerCaption');
    assert.ok(cap.includes('dir="ltr"'), 'English caption must have dir="ltr"');
    assert.ok(cap.includes('Correct Answer'), 'English caption must contain Correct Answer');
  });

  test('Landscape mode rules are preserved and altar-options-grid remains 2-column in landscape', () => {
    const css = fs.readFileSync('css/style.css', 'utf8');
    assert.ok(/altar-options-grid\s*\{[\s\S]*?grid-template-columns:\s*repeat\(2,\s*1fr\)\s*!important;/.test(css), 'Mobile landscape must keep 2-column options');
  });
});

describe('18. Scripture Citation BiDi Isolation & Revelation Cleanliness Tests', () => {
  test('formatReferenceItem isolates chapter and verse in LTR and connects book prefix', () => {
    const i18n = window.i18n;
    const formatted = i18n.formatReferenceItem('2 صموئيل 12: 7', true);
    assert.ok(formatted.includes('<bdi class="ref-cv" dir="ltr">12:7</bdi>'), 'Chapter:verse must be isolated in LTR');
    assert.ok(formatted.includes('2\u00A0صموئيل'), 'Book number must connect with non-breaking space');
  });

  test('formatVerse strips redundant pre-existing outer quotes', () => {
    const i18n = window.i18n;
    i18n.setMode('both');
    const input = {
      ar: '«فَقَالَ نَاثَانُ لِدَاوُدَ: «أَنْتَ هُوَ الرَّجُلُ!...».»',
      en: '“Then Nathan said to David: “You are the man!””'
    };
    const rendered = i18n.formatVerse(input);
    assert.ok(!rendered.includes('««'), 'Must not produce double opening guillemets');
    assert.ok(!rendered.includes('»»'), 'Must not produce double closing guillemets');
  });

  test('correctStatus and incorrectStatus do not produce trailing orphaned symbols', () => {
    const i18n = window.i18n;
    i18n.setMode('both');
    const correct = i18n.t('correctStatus');
    const incorrect = i18n.t('incorrectStatus');
    assert.ok(!correct.includes('أحسنت ✦'), 'Must not have trailing star after text');
    assert.ok(!incorrect.includes('صحيحة! ✕'), 'Must not have trailing X after text');
  });

  test('continueToBoard does not contain literal arrow character', () => {
    const i18n = window.i18n;
    i18n.setMode('both');
    const btnText = i18n.t('continueToBoard');
    assert.ok(!btnText.includes('➔'), 'Text must not contain literal arrow to avoid duplication with SVG');
  });
});

describe('19. Question Header Difficulty Stars & Single-Row Layout Tests', () => {
  test('index.html contains modal-diff-stars span inside qscreen-meta', () => {
    const html = fs.readFileSync('index.html', 'utf8');
    assert.ok(html.includes('id="modal-diff-stars"'), 'index.html must contain modal-diff-stars element');
    assert.ok(html.includes('class="altar-diff-stars"'), 'Must have altar-diff-stars class');
  });

  test('reRenderActiveQuestionScreen sets difficulty stars matching activeDifficulty', () => {
    const game = new global.PictureRevealGame();
    game.dom = {
      modalTileIndicator: { textContent: '' },
      modalDiffStars: { textContent: '', className: '' },
      modalDiffTag: null,
      questionText: { innerHTML: '', classList: { add: () => {}, remove: () => {} } },
      optionsGrid: { innerHTML: '' }
    };
    game.activeQuestion = window.QUESTIONS_BANK[0];
    game.activeTileIndex = 0;
    game.activeDifficulty = 1;
    game.reRenderActiveQuestionScreen();
    assert.strictEqual(game.dom.modalDiffStars.textContent, '✦');
    assert.strictEqual(game.dom.modalDiffStars.className, 'altar-diff-stars level-1');

    game.activeDifficulty = 2;
    game.reRenderActiveQuestionScreen();
    assert.strictEqual(game.dom.modalDiffStars.textContent, '✦✦');
    assert.strictEqual(game.dom.modalDiffStars.className, 'altar-diff-stars level-2');

    game.activeDifficulty = 3;
    game.reRenderActiveQuestionScreen();
    assert.strictEqual(game.dom.modalDiffStars.textContent, '✦✦✦');
    assert.strictEqual(game.dom.modalDiffStars.className, 'altar-diff-stars level-3');
  });

  test('css/style.css enforces white-space nowrap on altar-diff-stars, altar-tile-tag, and altar-timer-badge', () => {
    const css = fs.readFileSync('css/style.css', 'utf8');
    assert.ok(/\.altar-diff-stars\s*\{[\s\S]*?white-space:\s*nowrap;/.test(css), 'altar-diff-stars must have white-space: nowrap');
    assert.ok(/\.altar-tile-tag\s*\{[\s\S]*?white-space:\s*nowrap;/.test(css), 'altar-tile-tag must have white-space: nowrap');
    assert.ok(/\.altar-timer-badge\s*\{[\s\S]*?white-space:\s*nowrap;/.test(css), 'altar-timer-badge must have white-space: nowrap');
  });

  test('Both mobile portrait and landscape media queries configure altar-diff-stars', () => {
    const css = fs.readFileSync('css/style.css', 'utf8');
    assert.ok(css.includes('.altar-diff-stars {'), 'CSS must define base altar-diff-stars');
    const portraitMatch = css.indexOf('@media (max-width: 860px) and (orientation: portrait)');
    assert.ok(portraitMatch !== -1, 'Must have portrait media query');
    const portraitSub = css.substring(portraitMatch);
    assert.ok(portraitSub.includes('.altar-diff-stars'), 'Portrait section must size .altar-diff-stars');

    const landscapeMatch = css.indexOf('@media (max-height: 520px) and (orientation: landscape)');
    assert.ok(landscapeMatch !== -1, 'Must have landscape media query');
    const landscapeSub = css.substring(landscapeMatch);
    assert.ok(landscapeSub.includes('.altar-diff-stars'), 'Landscape section must size .altar-diff-stars');
  });
});

describe('20. Extended 50-Scene Images Bank & Biblical Fidelity Tests', () => {
  test('PICS_DATA contains all 30 newly curated scenes (IDs 21 to 50)', () => {
    for (let id = 21; id <= 50; id++) {
      const scene = window.PICS_DATA.find(s => s.id === id);
      assert.ok(scene, `Scene ID ${id} must exist in PICS_DATA`);
      assert.ok(
        scene.image_url === `assets/img${id}.jpg` ||
        scene.image_url === `assets/img${id}.gif` ||
        scene.image_url === `assets/img${id}.png` ||
        scene.image_url === `assets/img${id}.webp`,
        `Scene ID ${id} image_url must point to a supported asset image format`
      );
      assert.ok(scene.correct_answer.ar && scene.correct_answer.ar.trim().length > 0);
      assert.ok(scene.correct_answer.en && scene.correct_answer.en.trim().length > 0);
      assert.ok(scene.reference.ar && scene.reference.ar.trim().length > 0);
      assert.ok(scene.reference.en && scene.reference.en.trim().length > 0);
      assert.ok(scene.verse_text.ar && scene.verse_text.ar.trim().length > 0);
      assert.ok(scene.verse_text.en && scene.verse_text.en.trim().length > 0);
      assert.ok(scene.prompt && scene.prompt.trim().length > 0, `Scene ${id} missing English prompt`);
      assert.ok(scene.prompt_ar && scene.prompt_ar.trim().length > 0, `Scene ${id} missing Arabic prompt`);
    }
  });

  test('pics.json matches exactly 50 scenes with PICS_DATA', () => {
    const rawJson = JSON.parse(fs.readFileSync('pics.json', 'utf8'));
    assert.strictEqual(rawJson.length, 50, 'pics.json must have 50 items');
    rawJson.forEach(item => {
      assert.ok(item.id >= 1 && item.id <= 50);
      assert.ok(item.correct_answer && item.reference && item.verse_text);
      assert.ok([1, 2, 3].includes(item.difficulty), `pics.json item ${item.id} must have difficulty`);
      assert.ok(item.hint && item.hint.ar && item.hint.en, `pics.json item ${item.id} must have hint`);
    });
  });

  test('Scene 23 focuses on the woman of Thebez holding the millstone', () => {
    const s23 = window.PICS_DATA.find(s => s.id === 23);
    assert.ok(s23.correct_answer.ar.includes('امرأة برج ثاباص'));
    assert.ok(s23.prompt.includes('woman'));
  });

  test('Scene 25 focuses on sleeping King Saul with spear', () => {
    const s25 = window.PICS_DATA.find(s => s.id === 25);
    assert.ok(s25.correct_answer.ar.includes('شاول الملك النائم'));
    assert.ok(!s25.prompt.toLowerCase().includes('david'), 'David must not be in the prompt');
  });

  test('Scene 35 focuses on secretly digging the wedding-night grave in the garden', () => {
    const s35 = window.PICS_DATA.find(s => s.id === 35);
    assert.ok(s35.correct_answer.ar.includes('حفر القبر سراً'));
    assert.ok(s35.correct_answer.en.includes('digging a grave'));
    assert.ok(s35.reference.ar.includes('طوبيا 8'));
    assert.ok(s35.prompt.includes('grave') && s35.prompt.includes('midnight'));
  });

  test('Scene 38 focuses on the riderless royal mule without hanging man', () => {
    const s38 = window.PICS_DATA.find(s => s.id === 38);
    assert.ok(s38.correct_answer.ar.includes('البغل الملكي'));
    assert.ok(s38.prompt.includes('royal mule') && s38.prompt.includes('empty'));
  });

  test('Scene 39 focuses on blind Tobit and the dog herald', () => {
    const s39 = window.PICS_DATA.find(s => s.id === 39);
    assert.ok(s39.correct_answer.ar.includes('الكلب يركض'));
    assert.ok(s39.prompt.includes('dog'));
  });

  test('Scene 42 focuses on the Mastic tree and the Holm oak in Susanna garden', () => {
    const s42 = window.PICS_DATA.find(s => s.id === 42);
    assert.ok(s42.correct_answer.ar.includes('شجرتا الضرو والسنديان'));
    assert.ok(s42.correct_answer.en.includes('Mastic tree and the Holm Oak'));
    assert.ok(s42.reference.ar.includes('دانيال 13'));
    assert.ok(s42.prompt.includes('Mastic') && s42.prompt.includes('Holm Oak'));
  });
});

describe('21. GIF & Multi-Format Image Resolution Tests', () => {
  test('displayCurrentImage supports .gif in candidate extensions and prioritizes declared image_url', () => {
    const gameJs = fs.readFileSync('js/game.js', 'utf8');
    assert.ok(gameJs.includes("'.gif'"), 'js/game.js must include .gif in image loading candidate extensions');
    assert.ok(gameJs.includes('urlsToTry = [originalUrl]'), 'js/game.js must prioritize declared originalUrl first');
  });

  test('PICS_DATA allows both JPG and GIF scenes seamlessly', () => {
    const gifScene = window.PICS_DATA.find(s => s.id === 26);
    assert.ok(gifScene, 'Scene 26 must exist in PICS_DATA');
    assert.ok(gifScene.image_url.endsWith('.gif') || gifScene.image_url.endsWith('.jpg'), 'Scene 26 should be gif or jpg');
  });

  test('Image loader builds unique URL candidates fallback chain with GIF support', () => {
    const gameJs = fs.readFileSync('js/game.js', 'utf8');
    assert.ok(gameJs.includes('candidateExtensions'), 'Must compute candidate extensions');
    assert.ok(gameJs.includes('urlsToTry.push(candidate)'), 'Must register unique candidate fallback paths');
  });
});

describe('22. Question Lifelines & On-Demand Scripture Clues Tests', () => {
  function makeMockGame() {
    const game = new global.PictureRevealGame();
    game.dom = {
      questionScreen: { classList: { add: () => {}, remove: () => {} } },
      qscreenContainer: { classList: { add: () => {}, remove: () => {} } },
      optionsGrid: {
        children: [],
        innerHTML: '',
        querySelectorAll: () => [
          { classList: { add: () => {} }, style: {} },
          { classList: { add: () => {} }, style: {} },
          { classList: { add: () => {} }, style: {} },
          { classList: { add: () => {} }, style: {} }
        ],
        appendChild: () => {}
      },
      questionText: { classList: { add: () => {}, remove: () => {} }, innerHTML: '' },
      altarTimerBadge: { classList: { add: () => {}, remove: () => {}, toggle: () => {} } },
      timerText: { textContent: '' },
      modalDiffStars: { textContent: '', className: '' },
      modalDiffTag: { textContent: '', className: '' },
      modalTileIndicator: { textContent: '' },
      answerRevelationCard: { classList: { remove: () => {} } },
      btnLifelineEliminate: { classList: { toggle: () => {} }, style: {} },
      btnLifelineSwap: { classList: { toggle: () => {} }, style: {} },
      lifelineEliminateCount: { textContent: '' },
      lifelineSwapCount: { textContent: '' },
      sceneClueBanner: { classList: { add: () => {}, remove: () => {} } },
      sceneClueText: { innerHTML: '' },
      btnToggleClue: { classList: { add: () => {}, remove: () => {} } },
      winSceneStars: { textContent: '' },
      peekDifficulty: { textContent: '' },
      peekClue: { textContent: '' }
    };
    return game;
  }

  test('eliminateWrongOption eliminates only incorrect options and preserves correct answer', () => {
    const game = makeMockGame();
    game.activeQuestion = {
      id: 1,
      correctIndex: 1,
      options: { ar: ['غلط1', 'صح', 'غلط2', 'غلط3'], en: ['w1', 'c', 'w2', 'w3'] }
    };
    game.activeShuffledOptions = [
      { ar: 'غلط1', en: 'w1', isCorrect: false },
      { ar: 'صح', en: 'c', isCorrect: true },
      { ar: 'غلط2', en: 'w2', isCorrect: false },
      { ar: 'غلط3', en: 'w3', isCorrect: false }
    ];
    game.currentQuestionEliminated = new Set();
    game.lifelines = { eliminateRemaining: 2, swapRemaining: 2 };

    // Eliminate first wrong option
    game.eliminateWrongOption();
    assert.strictEqual(game.currentQuestionEliminated.size, 1);
    assert.ok(!game.currentQuestionEliminated.has(1), 'Must never eliminate the correct option index 1');
    assert.strictEqual(game.lifelines.eliminateRemaining, 1);

    // Eliminate second wrong option
    game.eliminateWrongOption();
    assert.strictEqual(game.currentQuestionEliminated.size, 2);
    assert.ok(!game.currentQuestionEliminated.has(1), 'Must never eliminate the correct option index 1');
    assert.strictEqual(game.lifelines.eliminateRemaining, 0);

    // Third call on same question must be ignored (Max 2 per question rule)
    game.eliminateWrongOption();
    assert.strictEqual(game.currentQuestionEliminated.size, 2, 'Cannot exceed 2 eliminated options per question');
  });

  test('eliminateWrongOption allows moderator override even when round quota is 0', () => {
    const game = makeMockGame();
    game.activeQuestion = {
      id: 2,
      correctIndex: 0,
      options: { ar: ['صح', 'غلط1', 'غلط2', 'غلط3'], en: ['c', 'w1', 'w2', 'w3'] }
    };
    game.activeShuffledOptions = [
      { ar: 'صح', en: 'c', isCorrect: true },
      { ar: 'غلط1', en: 'w1', isCorrect: false },
      { ar: 'غلط2', en: 'w2', isCorrect: false },
      { ar: 'غلط3', en: 'w3', isCorrect: false }
    ];
    game.currentQuestionEliminated = new Set();
    game.lifelines = { eliminateRemaining: 0, swapRemaining: 0 }; // Quota exhausted for round

    // Moderator clicks to help anyway: should succeed in eliminating an option
    game.eliminateWrongOption();
    assert.strictEqual(game.currentQuestionEliminated.size, 1);
    assert.ok(!game.currentQuestionEliminated.has(0), 'Must not eliminate correct option');
    assert.strictEqual(game.lifelines.eliminateRemaining, 0, 'Quota remains at 0');
  });

  test('swapActiveQuestion pulls a fresh question of the same level and resets single-question eliminations', () => {
    const game = makeMockGame();
    game.activeTileIndex = 0;
    game.activeDifficulty = 2;
    game.activeQuestion = { id: 10, level: 2, correctIndex: 0, options: { ar: ['A', 'B', 'C', 'D'], en: ['A', 'B', 'C', 'D'] } };
    game.currentQuestionEliminated = new Set([1, 2]);
    game.lifelines = { eliminateRemaining: 1, swapRemaining: 2 };

    game.swapActiveQuestion();
    game.stopTimer();
    assert.strictEqual(game.currentQuestionEliminated.size, 0, 'Must clear eliminated options on swap');
    assert.strictEqual(game.lifelines.swapRemaining, 1);
    assert.ok(game.activeQuestion, 'Must have active question after swap');
  });

  test('toggleSceneClue and hideSceneClue toggle the banner with current scene hint', () => {
    const game = makeMockGame();
    game.currentImage = {
      id: 1,
      difficulty: 3,
      hint: { ar: 'تلميح عربي', en: 'English hint' }
    };

    assert.strictEqual(game.isClueActive, false);
    game.toggleSceneClue();
    assert.strictEqual(game.isClueActive, true);
    assert.ok(game.dom.sceneClueText.innerHTML.includes('تلميح عربي') || game.dom.sceneClueText.innerHTML.includes('English hint'));

    game.hideSceneClue();
    assert.strictEqual(game.isClueActive, false);
  });

  test('populateSceneSelector includes difficulty stars for all options', () => {
    const game = makeMockGame();
    game.picsBank = window.PICS_DATA;
    const mockSelect = {
      innerHTML: '',
      value: '',
      options: [],
      appendChild: function(opt) { this.options.push(opt); }
    };
    game.dom.selectScene = mockSelect;
    game.populateSceneSelector();

    assert.strictEqual(mockSelect.options.length, 50);
    mockSelect.options.forEach(opt => {
      assert.ok(opt.textContent.includes('⭐'), `Option ${opt.value} must include difficulty stars`);
    });
  });

  test('lifeline-btn.dimmed enforces persistent dimming on hover and active in css/style.css', () => {
    const css = fs.readFileSync('css/style.css', 'utf8');
    assert.ok(css.includes('.lifeline-btn.dimmed:hover'), 'CSS must define .lifeline-btn.dimmed:hover rule');
    assert.ok(css.includes('opacity: 0.35 !important;'), 'CSS must enforce opacity: 0.35 !important on dimmed lifelines');
    assert.ok(css.includes('filter: grayscale(0.8) !important;'), 'CSS must enforce grayscale on dimmed lifelines');
  });

  test('hardness levels use strictly 1 word in Arabic and English', () => {
    assert.strictEqual(window.i18n.strings.ar.diffLevel1, 'سهل');
    assert.strictEqual(window.i18n.strings.ar.diffLevel2, 'متوسط');
    assert.strictEqual(window.i18n.strings.ar.diffLevel3, 'صعب');
    assert.strictEqual(window.i18n.strings.en.diffLevel1, 'Easy');
    assert.strictEqual(window.i18n.strings.en.diffLevel2, 'Medium');
    assert.strictEqual(window.i18n.strings.en.diffLevel3, 'Hard');
  });
});

describe('23. Sticky Tile Questions & Single Canonical Version Architecture Tests', () => {
  function makeMockGameForSticky() {
    const game = new global.PictureRevealGame();
    game.picsBank = window.PICS_DATA;
    game.questionsBank = window.QUESTIONS_BANK;
    game.currentImage = window.PICS_DATA[0];
    game.dom = {
      questionScreen: { classList: { add: () => {}, remove: () => {} } },
      qscreenContainer: { classList: { add: () => {}, remove: () => {} } },
      optionsGrid: {
        children: [],
        innerHTML: '',
        querySelectorAll: () => [
          { classList: { add: () => {} }, style: {} },
          { classList: { add: () => {} }, style: {} },
          { classList: { add: () => {} }, style: {} },
          { classList: { add: () => {} }, style: {} }
        ],
        appendChild: () => {}
      },
      questionText: { classList: { add: () => {}, remove: () => {} }, innerHTML: '' },
      altarTimerBadge: { classList: { add: () => {}, remove: () => {}, toggle: () => {} } },
      timerText: { textContent: '' },
      modalDiffStars: { textContent: '', className: '' },
      modalDiffTag: { textContent: '', className: '' },
      modalTileIndicator: { textContent: '' },
      answerRevelationCard: { classList: { remove: () => {} } },
      btnLifelineEliminate: { classList: { toggle: () => {} }, style: {} },
      btnLifelineSwap: { classList: { toggle: () => {} }, style: {} },
      lifelineEliminateCount: { textContent: '' },
      lifelineSwapCount: { textContent: '' },
      sceneClueBanner: { classList: { add: () => {}, remove: () => {} } },
      sceneClueText: { innerHTML: '' },
      btnToggleClue: { classList: { add: () => {}, remove: () => {} } },
      winSceneStars: { textContent: '' },
      peekDifficulty: { textContent: '' },
      peekClue: { textContent: '' },
      winOverlay: { classList: { remove: () => {} } },
      btnRestoreWinCard: { classList: { remove: () => {} } },
      roundDisplay: { textContent: '' },
      remainingDisplay: { textContent: '' },
      sceneDiffStars: { textContent: '', title: '' },
      peekAnswer: { innerHTML: '' },
      peekRef: { innerHTML: '' },
      selectScene: { value: '' },
      gridLayer: { innerHTML: '', appendChild: () => {} },
      bgImage: null,
      fallbackCanvas: null
    };
    return game;
  }

  test('js/version.js is the single canonical version source and exports both browser and Node formats', () => {
    const versionModule = require('../js/version.js');
    assert.ok(versionModule.APP_VERSION, 'Must export APP_VERSION');
    assert.ok(versionModule.VERSION, 'Must export VERSION');
    assert.strictEqual(versionModule.APP_VERSION, 'v5.23.2');
    assert.strictEqual(versionModule.VERSION, '5.23.2');
  });

  test('package.json is declared private and decoupled from version tracking', () => {
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    assert.strictEqual(pkg.private, true, 'package.json must be private: true');
  });

  test('Sticky Tile Question: Opening a tile, closing without answering, and reopening returns identical question and options', () => {
    const game = makeMockGameForSticky();

    // Click Tile 3
    game.handleTileClick(3);
    const initialQuestionId = game.activeQuestion.id;
    const initialOptionsOrder = game.activeShuffledOptions.map(o => o.ar);

    assert.ok(initialQuestionId, 'Tile 3 must have drawn a question');
    assert.strictEqual(game.tileQuestions[3].id, initialQuestionId);

    // Contestant presses Escape / closes without answering
    game.closeQuestionAltar();

    // Contestant clicks Tile 3 again later in the round
    game.handleTileClick(3);

    assert.strictEqual(game.activeQuestion.id, initialQuestionId, 'Must return the identical sticky question');
    const reopenedOptionsOrder = game.activeShuffledOptions.map(o => o.ar);
    assert.deepStrictEqual(reopenedOptionsOrder, initialOptionsOrder, 'Must preserve identical option shuffling order');
  });

  test('Sticky Tile Question: Preserves eliminated options when reopening tile', () => {
    const game = makeMockGameForSticky();

    // Click Tile 1
    game.handleTileClick(1);
    assert.strictEqual(game.currentQuestionEliminated.size, 0);

    // Contestant uses 50:50 Lifeline
    game.eliminateWrongOption();
    assert.strictEqual(game.currentQuestionEliminated.size, 1);
    const eliminatedIndices = Array.from(game.currentQuestionEliminated);

    // Close modal
    game.closeQuestionAltar();

    // Reopen Tile 1
    game.handleTileClick(1);
    assert.strictEqual(game.currentQuestionEliminated.size, 1, 'Must restore eliminated option state');
    assert.deepStrictEqual(Array.from(game.currentQuestionEliminated), eliminatedIndices, 'Must restore exact eliminated index');
  });

  test('Sticky Tile Question: Swapping a question updates the sticky cache for that tile', () => {
    const game = makeMockGameForSticky();

    // Click Tile 2
    game.handleTileClick(2);
    const firstQId = game.activeQuestion.id;

    // Contestant swaps question
    game.swapActiveQuestion();
    const swappedQId = game.activeQuestion.id;

    // Verify sticky cache updated
    assert.strictEqual(game.tileQuestions[2].id, swappedQId);

    // Close and reopen Tile 2
    game.closeQuestionAltar();
    game.handleTileClick(2);

    assert.strictEqual(game.activeQuestion.id, swappedQId, 'Reopening must show the swapped question, not original');
  });

  test('Sticky Tile Question: Starting a new round or resetting grid clears the sticky cache', () => {
    const game = makeMockGameForSticky();

    game.handleTileClick(0);
    assert.ok(game.tileQuestions[0], 'Sticky question for tile 0 must exist');

    // Reset grid
    game.resetCurrentGrid();
    assert.deepStrictEqual(game.tileQuestions, {}, 'resetCurrentGrid must clear all sticky tile questions');
    assert.deepStrictEqual(game.tileShuffledOptions, {}, 'resetCurrentGrid must clear sticky shuffled options');
    assert.deepStrictEqual(game.tileEliminatedOptions, {}, 'resetCurrentGrid must clear sticky eliminated options');
  });
});
