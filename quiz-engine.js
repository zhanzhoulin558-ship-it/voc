window.LEVEL_META = {"1": {"title": "Level 1 基礎字彙", "range": "Unit 01–25", "desc": "核心基礎單字（1–1000）", "color": "#1B365D", "badge": "bg-blue-900"}, "2": {"title": "Level 2 進階基礎", "range": "Unit 26–50", "desc": "基礎延伸單字（1001–2000）", "color": "#1E40AF", "badge": "bg-blue-700"}, "3": {"title": "Level 3 核心字彙", "range": "Unit 01–24", "desc": "高中核心單字（2001–3000）", "color": "#0F766E", "badge": "bg-teal-700"}, "4": {"title": "Level 4 高頻字彙", "range": "Unit 01–24", "desc": "學測高頻單字（3001–4000）", "color": "#047857", "badge": "bg-emerald-700"}, "5": {"title": "Level 5 進階字彙", "range": "Unit 01–25", "desc": "學測指考進階（4001–5000）", "color": "#B45309", "badge": "bg-amber-700"}, "6": {"title": "Level 6 高階字彙", "range": "Unit 01–25", "desc": "高階閱讀寫作（5001–6000）", "color": "#9B2C2C", "badge": "bg-rose-800"}};

(function () {
  const STORAGE_KEY = 'vocab_quiz_progress_v1';

  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : { stats: {}, mistakes: {} };
    } catch (e) {
      return { stats: {}, mistakes: {} };
    }
  }

  function saveProgress(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {}
  }

  function speakWord(text) {
    try {
      if (!('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US';
      u.rate = 0.92;
      window.speechSynthesis.speak(u);
    } catch (e) {}
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function maskWordInSentence(sentence, word) {
    if (!sentence || !word) return '';
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp('\\b' + escaped + '[a-zA-Z]*\\b', 'gi');
    const masked = sentence.replace(re, '______');
    return masked === sentence ? sentence + ' (______)' : masked;
  }

  function createQuizController(rootEl, levelsData, options) {
    const isSingleLevelPage = Boolean(options && options.fixedLevel);
    let currentLevel = options && options.fixedLevel ? options.fixedLevel : 1;
    let progress = loadProgress();
    let state = {
      view: isSingleLevelPage ? 'setup' : 'portal', // 'portal' | 'setup' | 'quiz' | 'result'
      unitFilter: 'ALL',
      mode: 'mixed', // 'en2zh' | 'zh2en' | 'cloze' | 'spell' | 'mixed'
      count: 20,
      onlyMistakes: false,
      questions: [],
      qIndex: 0,
      score: 0,
      streak: 0,
      maxStreak: 0,
      answered: false,
      selectedOpt: null,
      spellInput: '',
      sessionMistakes: [],
      sessionResults: []
    };

    function getLevelPool(lvl) {
      const units = levelsData[lvl] || [];
      const flat = [];
      units.forEach((u) => {
        u.items.forEach((item) => {
          flat.push(Object.assign({ unit: u.u }, item));
        });
      });
      return flat;
    }

    function getMistakeList(lvl) {
      const m = progress.mistakes[String(lvl)] || {};
      return Object.keys(m);
    }

    function recordAnswer(lvl, item, isCorrect) {
      const key = String(lvl);
      if (!progress.stats[key]) progress.stats[key] = { answered: 0, correct: 0 };
      progress.stats[key].answered += 1;
      if (isCorrect) progress.stats[key].correct += 1;
      if (!progress.mistakes[key]) progress.mistakes[key] = {};
      if (isCorrect) {
        delete progress.mistakes[key][item.w];
      } else {
        progress.mistakes[key][item.w] = { u: item.unit, d: item.d, i: item.i };
      }
      saveProgress(progress);
    }

    function buildQuestion(item, allPool, mode) {
      let qType = mode;
      if (qType === 'mixed') {
        const types = item.en ? ['en2zh', 'zh2en', 'cloze'] : ['en2zh', 'zh2en'];
        qType = types[Math.floor(Math.random() * types.length)];
      }
      if (qType === 'cloze' && !item.en) qType = 'zh2en';

      const distractors = shuffle(allPool.filter((x) => x.w !== item.w)).slice(0, 3);
      if (qType === 'en2zh') {
        const opts = shuffle([
          { label: item.d, correct: true },
          ...distractors.map((d) => ({ label: d.d, correct: false }))
        ]);
        return { qType, item, prompt: item.w, sub: item.i, opts };
      }
      if (qType === 'zh2en') {
        const opts = shuffle([
          { label: item.w, sub: item.i, correct: true },
          ...distractors.map((d) => ({ label: d.w, sub: d.i, correct: false }))
        ]);
        return { qType, item, prompt: item.d, sub: item.unit, opts };
      }
      if (qType === 'cloze') {
        const opts = shuffle([
          { label: item.w, sub: item.i, correct: true },
          ...distractors.map((d) => ({ label: d.w, sub: d.i, correct: false }))
        ]);
        return {
          qType,
          item,
          prompt: maskWordInSentence(item.en, item.w),
          sub: item.zh,
          opts
        };
      }
      // spell
      return {
        qType: 'spell',
        item,
        prompt: item.d,
        sub: item.en ? maskWordInSentence(item.en, item.w) : '',
        hint: item.w[0] + ' _ '.repeat(Math.max(0, item.w.length - 1)).trim() + ' (' + item.w.length + ' 字母)'
      };
    }

    function startQuiz() {
      const allPool = getLevelPool(currentLevel);
      let pool = allPool;
      if (state.unitFilter !== 'ALL') {
        pool = allPool.filter((x) => x.unit === state.unitFilter);
      }
      if (state.onlyMistakes) {
        const mSet = new Set(getMistakeList(currentLevel));
        pool = allPool.filter((x) => mSet.has(x.w));
      }
      if (pool.length === 0) return;

      const selected = shuffle(pool).slice(0, Math.min(state.count, pool.length));
      state.questions = selected.map((item) => buildQuestion(item, allPool, state.mode));
      state.qIndex = 0;
      state.score = 0;
      state.streak = 0;
      state.maxStreak = 0;
      state.answered = false;
      state.selectedOpt = null;
      state.spellInput = '';
      state.sessionMistakes = [];
      state.sessionResults = [];
      state.view = 'quiz';
      render();
    }

    function submitMcq(idx) {
      if (state.answered) return;
      const q = state.questions[state.qIndex];
      const chosen = q.opts[idx];
      const isCorrect = Boolean(chosen && chosen.correct);
      state.answered = true;
      state.selectedOpt = idx;
      if (isCorrect) {
        state.score += 1;
        state.streak += 1;
        state.maxStreak = Math.max(state.maxStreak, state.streak);
      } else {
        state.streak = 0;
        state.sessionMistakes.push(q.item);
      }
      state.sessionResults.push({ item: q.item, correct: isCorrect });
      recordAnswer(currentLevel, q.item, isCorrect);
      render();
    }

    function submitSpell() {
      if (state.answered) return;
      const q = state.questions[state.qIndex];
      const ans = (state.spellInput || '').trim().toLowerCase();
      const target = q.item.w.toLowerCase();
      const isCorrect = ans === target;
      state.answered = true;
      if (isCorrect) {
        state.score += 1;
        state.streak += 1;
        state.maxStreak = Math.max(state.maxStreak, state.streak);
      } else {
        state.streak = 0;
        state.sessionMistakes.push(q.item);
      }
      state.sessionResults.push({ item: q.item, correct: isCorrect });
      recordAnswer(currentLevel, q.item, isCorrect);
      render();
    }

    function nextQuestion() {
      if (state.qIndex + 1 >= state.questions.length) {
        state.view = 'result';
      } else {
        state.qIndex += 1;
        state.answered = false;
        state.selectedOpt = null;
        state.spellInput = '';
      }
      render();
    }

    function renderPortal() {
      const meta = window.LEVEL_META;
      let totalWords = 0;
      let totalAns = 0;
      let totalCor = 0;
      for (let i = 1; i <= 6; i++) {
        totalWords += getLevelPool(i).length;
        const st = progress.stats[String(i)];
        if (st) {
          totalAns += st.answered;
          totalCor += st.correct;
        }
      }
      const acc = totalAns > 0 ? Math.round((totalCor / totalAns) * 100) : 0;

      const cards = [1, 2, 3, 4, 5, 6].map((lvl) => {
        const m = meta[lvl];
        const count = getLevelPool(lvl).length;
        const uCount = (levelsData[lvl] || []).length;
        const st = progress.stats[String(lvl)] || { answered: 0, correct: 0 };
        const lvlAcc = st.answered > 0 ? Math.round((st.correct / st.answered) * 100) + '%' : '尚未測驗';
        const mCount = getMistakeList(lvl).length;
        return `
          <div class="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition p-5 flex flex-col justify-between">
            <div>
              <div class="flex items-center justify-between mb-3">
                <span class="px-3 py-1 rounded-full text-xs font-bold text-white" style="background:${m.color}">${m.title}</span>
                <span class="text-xs text-slate-500 font-medium">${m.range}</span>
              </div>
              <p class="text-sm text-slate-600 mb-3">${m.desc}</p>
              <div class="grid grid-cols-3 gap-2 text-center bg-slate-50 rounded-xl p-2.5 text-xs mb-4">
                <div><div class="font-bold text-slate-800 text-sm">${count}</div><div class="text-slate-500">主單字</div></div>
                <div><div class="font-bold text-slate-800 text-sm">${lvlAcc}</div><div class="text-slate-500">正確率</div></div>
                <div><div class="font-bold ${mCount > 0 ? 'text-rose-600' : 'text-slate-800'} text-sm">${mCount}</div><div class="text-slate-500">待複習</div></div>
              </div>
            </div>
            <button data-action="open-level" data-level="${lvl}" class="w-full py-2.5 px-4 rounded-xl font-semibold text-white text-sm transition hover:opacity-90" style="background:${m.color}">
              進入 Level ${lvl} 練習（${uCount} 單元）
            </button>
          </div>
        `;
      }).join('');

      return `
        <div class="max-w-5xl mx-auto px-4 py-8">
          <div class="bg-gradient-to-r from-slate-900 to-blue-900 text-white rounded-3xl p-6 sm:p-8 mb-8 shadow-lg">
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <div class="inline-block px-3 py-1 bg-white/15 rounded-full text-xs font-semibold mb-2">1–6000 單字書・全級別互動測驗系統</div>
                <h1 class="text-2xl sm:text-3xl font-bold tracking-tight">高中英文 6000 單字練習題庫</h1>
                <p class="text-blue-100 text-sm mt-1">完整收錄 Level 1–6 共 ${totalWords.toLocaleString()} 個核心單字，支援英翻中、中翻英、例句克漏字、拼字測驗與錯題本。</p>
              </div>
              <div class="bg-white/10 rounded-2xl p-4 text-center min-w-[140px]">
                <div class="text-2xl font-bold">${totalAns > 0 ? acc + '%' : '--'}</div>
                <div class="text-xs text-blue-200 mt-0.5">累積正確率 (${totalAns} 題)</div>
              </div>
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">${cards}</div>
        </div>
      `;
    }

    function renderSetup() {
      const meta = window.LEVEL_META[currentLevel];
      const units = levelsData[currentLevel] || [];
      const totalPool = getLevelPool(currentLevel).length;
      const mCount = getMistakeList(currentLevel).length;

      const unitOptions = [`<option value="ALL">全部單元（${units.length} 單元，共 ${totalPool} 字）</option>`]
        .concat(units.map((u) => `<option value="${escapeHtml(u.u)}" ${state.unitFilter === u.u ? 'selected' : ''}>${escapeHtml(u.u)}（${u.items.length} 字）</option>`))
        .join('');

      const modes = [
        { id: 'mixed', name: '綜合混合', desc: '英翻中＋中翻英＋克漏字' },
        { id: 'en2zh', name: '英翻中', desc: '看單字與音標選中文' },
        { id: 'zh2en', name: '中翻英', desc: '看中文釋義選英文單字' },
        { id: 'cloze', name: '例句克漏字', desc: '從雙語例句語境選填' },
        { id: 'spell', name: '拼字填空', desc: '依據釋義與首字母拼寫' }
      ];

      return `
        <div class="max-w-3xl mx-auto px-4 py-8">
          <div class="flex items-center justify-between mb-6">
            ${isSingleLevelPage
              ? `<a href="index.html" class="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900">← 返回總覽首頁</a>`
              : `<button data-action="go-portal" class="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900">← 返回級別總覽</button>`
            }
            <span class="px-3 py-1 rounded-full text-xs font-bold text-white" style="background:${meta.color}">${meta.title}</span>
          </div>

          <div class="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8">
            <h2 class="text-2xl font-bold text-slate-900 mb-1">${meta.title} 練習設定</h2>
            <p class="text-sm text-slate-500 mb-6">${meta.desc}・${meta.range}・共 ${totalPool} 個主單字</p>

            <div class="space-y-6">
              <div>
                <label class="block text-sm font-semibold text-slate-700 mb-2">選擇練習單元</label>
                <select id="unit-select" class="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
                  ${unitOptions}
                </select>
              </div>

              <div>
                <label class="block text-sm font-semibold text-slate-700 mb-2">測驗題型</label>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  ${modes.map((m) => `
                    <button data-action="set-mode" data-mode="${m.id}" class="text-left p-3 rounded-xl border text-sm transition ${state.mode === m.id ? 'border-blue-600 bg-blue-50 ring-1 ring-blue-600' : 'border-slate-200 hover:bg-slate-50'}">
                      <div class="font-semibold text-slate-900">${m.name}</div>
                      <div class="text-xs text-slate-500 mt-0.5">${m.desc}</div>
                    </button>
                  `).join('')}
                </div>
              </div>

              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
                <div>
                  <label class="block text-sm font-semibold text-slate-700 mb-2">每次題數</label>
                  <div class="flex gap-2">
                    ${[10, 20, 30, 50].map((n) => `
                      <button data-action="set-count" data-count="${n}" class="px-4 py-2 rounded-xl text-sm font-semibold border transition ${state.count === n ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'}">${n} 題</button>
                    `).join('')}
                  </div>
                </div>

                <div class="flex items-center gap-2.5 bg-rose-50 border border-rose-200 rounded-xl px-4 py-3">
                  <input type="checkbox" id="mistakes-toggle" ${state.onlyMistakes ? 'checked' : ''} ${mCount === 0 ? 'disabled' : ''} class="h-4 w-4 accent-rose-600">
                  <label for="mistakes-toggle" class="text-sm font-medium text-rose-900 cursor-pointer">只練錯題本（${mCount} 字）</label>
                </div>
              </div>

              <div class="pt-2 flex flex-col sm:flex-row gap-3">
                <button data-action="start-quiz" class="flex-1 py-3.5 px-6 rounded-xl font-bold text-white text-base shadow-sm transition hover:opacity-90" style="background:${meta.color}">
                  開始練習
                </button>
                ${mCount > 0 ? `<button data-action="clear-mistakes" class="py-3.5 px-4 rounded-xl font-medium text-sm text-slate-600 border border-slate-300 hover:bg-slate-50">清除本級別錯題</button>` : ''}
              </div>
            </div>
          </div>
        </div>
      `;
    }

    function renderQuiz() {
      const q = state.questions[state.qIndex];
      const meta = window.LEVEL_META[currentLevel];
      const pct = Math.round(((state.qIndex + (state.answered ? 1 : 0)) / state.questions.length) * 100);
      const typeLabel = { en2zh: '英翻中', zh2en: '中翻英', cloze: '例句克漏字', spell: '拼字測驗' }[q.qType];

      let bodyHtml = '';
      if (q.qType === 'spell') {
        const isCorrect = state.answered && (state.spellInput || '').trim().toLowerCase() === q.item.w.toLowerCase();
        bodyHtml = `
          <div class="mb-5">
            <div class="text-xs font-medium text-slate-500 mb-2">提示：${escapeHtml(q.hint)}</div>
            <div class="flex gap-2">
              <input id="spell-input" type="text" value="${escapeHtml(state.spellInput)}" ${state.answered ? 'disabled' : ''} placeholder="輸入英文單字..." autocomplete="off" autocapitalize="none" class="flex-1 rounded-xl border border-slate-300 px-4 py-3 text-base font-medium focus:outline-none focus:ring-2 focus:ring-blue-500">
              ${!state.answered ? `<button data-action="submit-spell" class="px-6 py-3 rounded-xl font-bold text-white text-sm" style="background:${meta.color}">送出</button>` : ''}
            </div>
            ${state.answered ? `
              <div class="mt-3 p-3 rounded-xl text-sm font-semibold ${isCorrect ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'}">
                ${isCorrect ? '✓ 拼寫正確！' : '✕ 正確答案：' + escapeHtml(q.item.w) + ' ' + escapeHtml(q.item.i)}
              </div>
            ` : ''}
          </div>
        `;
      } else {
        bodyHtml = `
          <div class="space-y-2.5 mb-5">
            ${q.opts.map((opt, idx) => {
              let cls = 'border-slate-200 bg-white text-slate-800';
              if (state.answered) {
                if (opt.correct) cls = 'border-emerald-500 bg-emerald-50 text-emerald-900 ring-1 ring-emerald-500';
                else if (idx === state.selectedOpt) cls = 'border-rose-500 bg-rose-50 text-rose-900 ring-1 ring-rose-500';
                else cls = 'border-slate-200 bg-slate-50 text-slate-400';
              }
              return `
                <button data-action="pick-opt" data-idx="${idx}" ${state.answered ? 'disabled' : ''} class="option-btn w-full text-left p-3.5 rounded-xl border flex items-center justify-between gap-3 ${cls}">
                  <div class="flex items-center gap-3">
                    <span class="w-7 h-7 rounded-lg bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center shrink-0">${idx + 1}</span>
                    <div>
                      <div class="font-semibold text-sm sm:text-base">${escapeHtml(opt.label)}</div>
                      ${opt.sub && (state.answered || q.qType !== 'zh2en') ? `<div class="text-xs text-slate-500">${escapeHtml(opt.sub)}</div>` : ''}
                    </div>
                  </div>
                  ${state.answered && opt.correct ? '<span class="text-emerald-600 font-bold text-sm">✓</span>' : ''}
                  ${state.answered && !opt.correct && idx === state.selectedOpt ? '<span class="text-rose-600 font-bold text-sm">✕</span>' : ''}
                </button>
              `;
            }).join('')}
          </div>
        `;
      }

      const detailCard = state.answered ? `
        <div class="bg-slate-50 border border-slate-200 rounded-2xl p-4 mb-5 text-sm space-y-1.5">
          <div class="flex items-center justify-between">
            <div>
              <span class="font-bold text-slate-900 text-base">${escapeHtml(q.item.w)}</span>
              <span class="text-slate-500 ml-2">${escapeHtml(q.item.i)}</span>
              <span class="ml-2 text-xs px-2 py-0.5 rounded bg-slate-200 text-slate-700">${escapeHtml(q.item.unit)}</span>
            </div>
            <button data-action="speak" data-word="${escapeHtml(q.item.w)}" class="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-xs font-medium hover:bg-slate-100">🔊 發音</button>
          </div>
          <div class="text-slate-800 font-medium">${escapeHtml(q.item.d)}</div>
          ${q.item.en ? `<div class="pt-1 text-slate-700"><span class="text-amber-700 font-bold">►</span> ${escapeHtml(q.item.en)}<div class="text-slate-500 text-xs mt-0.5">${escapeHtml(q.item.zh)}</div></div>` : ''}
          ${q.item.r ? `<div class="pt-1 text-xs text-slate-600 border-t border-slate-200 mt-2">延伸：${escapeHtml(q.item.r)}</div>` : ''}
        </div>
        <button data-action="next-q" class="w-full py-3.5 rounded-xl font-bold text-white text-sm transition hover:opacity-90" style="background:${meta.color}">
          ${state.qIndex + 1 >= state.questions.length ? '查看測驗結果 →' : '下一題 (Enter) →'}
        </button>
      ` : '';

      return `
        <div class="max-w-2xl mx-auto px-4 py-6 sm:py-8">
          <div class="flex items-center justify-between mb-3 text-sm">
            <button data-action="back-setup" class="text-slate-500 hover:text-slate-900 font-medium">✕ 結束測驗</button>
            <div class="flex items-center gap-3 font-semibold text-slate-700">
              <span>第 ${state.qIndex + 1} / ${state.questions.length} 題</span>
              <span class="text-amber-600">🔥 連勝 ${state.streak}</span>
            </div>
          </div>
          <div class="w-full h-2 bg-slate-200 rounded-full overflow-hidden mb-6">
            <div class="h-full transition-all duration-300" style="width:${pct}%; background:${meta.color}"></div>
          </div>

          <div class="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8">
            <div class="flex items-center justify-between mb-4">
              <span class="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 text-slate-700">${typeLabel}</span>
              ${q.qType === 'en2zh' ? `<button data-action="speak" data-word="${escapeHtml(q.item.w)}" class="px-3 py-1 rounded-lg border border-slate-200 text-xs font-medium hover:bg-slate-50">🔊 朗讀單字</button>` : ''}
            </div>

            <div class="mb-6">
              <div class="${q.qType === 'en2zh' ? 'text-2xl sm:text-3xl font-bold text-slate-900' : 'text-lg sm:text-xl font-semibold text-slate-900 leading-relaxed'}">${escapeHtml(q.prompt)}</div>
              ${q.sub ? `<div class="text-sm text-slate-500 mt-1.5">${escapeHtml(q.sub)}</div>` : ''}
            </div>

            ${bodyHtml}
            ${detailCard}
          </div>
        </div>
      `;
    }

    function renderResult() {
      const meta = window.LEVEL_META[currentLevel];
      const total = state.questions.length;
      const pct = total > 0 ? Math.round((state.score / total) * 100) : 0;

      return `
        <div class="max-w-2xl mx-auto px-4 py-8">
          <div class="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 text-center">
            <div class="inline-block px-3 py-1 rounded-full text-xs font-bold text-white mb-3" style="background:${meta.color}">${meta.title} 測驗完成</div>
            <div class="text-4xl sm:text-5xl font-bold text-slate-900 mb-2">${pct}%</div>
            <p class="text-sm text-slate-600 mb-6">答對 ${state.score} / ${total} 題・最高連勝 ${state.maxStreak} 題</p>

            <div class="flex flex-col sm:flex-row gap-3 mb-6">
              <button data-action="start-quiz" class="flex-1 py-3 rounded-xl font-bold text-white text-sm" style="background:${meta.color}">再測一輪</button>
              <button data-action="back-setup" class="flex-1 py-3 rounded-xl font-semibold text-slate-700 border border-slate-300 text-sm hover:bg-slate-50">更改單元／題型</button>
            </div>

            ${state.sessionMistakes.length > 0 ? `
              <div class="text-left border-t border-slate-200 pt-5">
                <h3 class="text-sm font-bold text-rose-700 mb-3">本次錯題清單（${state.sessionMistakes.length} 字，已加入錯題本）</h3>
                <div class="space-y-2 max-h-80 overflow-y-auto pr-1">
                  ${state.sessionMistakes.map((m) => `
                    <div class="p-3 rounded-xl bg-rose-50/70 border border-rose-100 text-sm flex items-start justify-between gap-2">
                      <div>
                        <span class="font-bold text-slate-900">${escapeHtml(m.w)}</span>
                        <span class="text-slate-500 text-xs ml-1.5">${escapeHtml(m.i)}</span>
                        <div class="text-slate-700 text-xs mt-0.5">${escapeHtml(m.d)}</div>
                      </div>
                      <button data-action="speak" data-word="${escapeHtml(m.w)}" class="px-2 py-1 rounded bg-white border border-slate-200 text-xs shrink-0">🔊</button>
                    </div>
                  `).join('')}
                </div>
              </div>
            ` : '<div class="text-emerald-700 font-semibold text-sm bg-emerald-50 rounded-xl p-3">太棒了！本輪全部答對，沒有錯題。</div>'}
          </div>
        </div>
      `;
    }

    function render() {
      if (state.view === 'portal') rootEl.innerHTML = renderPortal();
      else if (state.view === 'setup') rootEl.innerHTML = renderSetup();
      else if (state.view === 'quiz') rootEl.innerHTML = renderQuiz();
      else rootEl.innerHTML = renderResult();

      const unitSel = rootEl.querySelector('#unit-select');
      if (unitSel) {
        unitSel.addEventListener('change', (e) => { state.unitFilter = e.target.value; });
      }
      const mToggle = rootEl.querySelector('#mistakes-toggle');
      if (mToggle) {
        mToggle.addEventListener('change', (e) => { state.onlyMistakes = e.target.checked; });
      }
      const spInput = rootEl.querySelector('#spell-input');
      if (spInput) {
        spInput.addEventListener('input', (e) => { state.spellInput = e.target.value; });
        spInput.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            if (!state.answered) submitSpell();
            else nextQuestion();
          }
        });
        if (!state.answered) spInput.focus();
      }
    }

    rootEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const act = btn.getAttribute('data-action');
      if (act === 'open-level') {
        currentLevel = parseInt(btn.getAttribute('data-level'), 10);
        state.unitFilter = 'ALL';
        state.onlyMistakes = false;
        state.view = 'setup';
        render();
      } else if (act === 'go-portal') {
        state.view = 'portal';
        render();
      } else if (act === 'set-mode') {
        state.mode = btn.getAttribute('data-mode');
        render();
      } else if (act === 'set-count') {
        state.count = parseInt(btn.getAttribute('data-count'), 10);
        render();
      } else if (act === 'start-quiz') {
        startQuiz();
      } else if (act === 'clear-mistakes') {
        delete progress.mistakes[String(currentLevel)];
        saveProgress(progress);
        state.onlyMistakes = false;
        render();
      } else if (act === 'pick-opt') {
        submitMcq(parseInt(btn.getAttribute('data-idx'), 10));
      } else if (act === 'submit-spell') {
        submitSpell();
      } else if (act === 'next-q') {
        nextQuestion();
      } else if (act === 'back-setup') {
        state.view = 'setup';
        render();
      } else if (act === 'speak') {
        speakWord(btn.getAttribute('data-word'));
      }
    });

    document.addEventListener('keydown', (e) => {
      if (state.view !== 'quiz') return;
      const q = state.questions[state.qIndex];
      if (!q || q.qType === 'spell') return;
      if (!state.answered && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = parseInt(e.key, 10) - 1;
        if (q.opts && idx < q.opts.length) submitMcq(idx);
      } else if (state.answered && e.key === 'Enter') {
        e.preventDefault();
        nextQuestion();
      }
    });

    render();
  }

  window.VocabQuiz = { createQuizController };
})();
