(() => {
  // ====== ELEMENTS ======
  const input = document.getElementById('dbm-input');
  const btnCalc = document.getElementById('btn-calc');
  const btnClear = document.getElementById('btn-clear');
  const btnCopy = document.getElementById('btn-copy');
  const errors = document.getElementById('parse-errors');
  const elTotalDbm = document.getElementById('total-dbm');
  const elTotalMw = document.getElementById('total-mw');
  const elCount = document.getElementById('count');
  const elValid = document.getElementById('valid-count');
  const elInvalid = document.getElementById('invalid-count');
  const tbody = document.getElementById('details-body');
  const toast = document.getElementById('toast');
  const themeToggle = document.getElementById('theme-toggle');
  const dbmDigitsEl = document.getElementById('dbm-digits');
  const mwDigitsEl = document.getElementById('mw-digits');

  // ====== THEME (explicit) ======
  const THEME_KEY = 'dbm-theme'; // 'auto' | 'light' | 'dark'
  let currentTheme = localStorage.getItem(THEME_KEY) || 'auto';
  const mediaLight = window.matchMedia('(prefers-color-scheme: light)');

  // Follow system changes only when in "auto"
  if (mediaLight.addEventListener) {
    mediaLight.addEventListener('change', () => {
      if (currentTheme === 'auto') applyTheme('auto');
    });
  } else if (mediaLight.addListener) {
    // Safari <14 fallback
    mediaLight.addListener(() => {
      if (currentTheme === 'auto') applyTheme('auto');
    });
  }

  applyTheme(currentTheme);

  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      // Cycle: auto -> dark -> light -> auto
      currentTheme = currentTheme === 'auto' ? 'dark' : currentTheme === 'dark' ? 'light' : 'auto';
      localStorage.setItem(THEME_KEY, currentTheme);
      applyTheme(currentTheme);
      showToast(`Theme: ${currentTheme}`);
    });
  }

  function applyTheme(mode) {
    const root = document.documentElement; // <html>
    const effective = mode === 'auto' ? (mediaLight.matches ? 'light' : 'dark') : mode;
    root.setAttribute('data-theme', effective); // ALWAYS set explicit value
    updateThemeColorMeta(effective);
  }

  function updateThemeColorMeta(effective) {
    const color = effective === 'light' ? '#ffffff' : '#0e1117';
    let meta = document.querySelector('meta[name="theme-color"]:not([media])');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'theme-color');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', color);
  }

  // ====== HELPERS ======
  const toFixedSafe = (num, digits = 3) => (isFinite(num) ? (+num).toFixed(digits) : '—');

  // Normalize Arabic/Persian digits to ASCII and unify separators
  function normalizeDigitsAndSeparators(text) {
    const dMap = {
      '۰':'0','۱':'1','۲':'2','۳':'3','۴':'4','۵':'5','۶':'6','۷':'7','۸':'8','۹':'9', // Persian
      '٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9'  // Arabic
    };
    text = text.replace(/[۰-۹٠-٩]/g, ch => dMap[ch] || ch);
    // Replace semicolons and newlines with commas; collapse spaces
    text = text.replace(/[\n;]/g, ',').replace(/\s+/g, ' ');
    return text;
  }

  function parseDbmList(text) {
    text = normalizeDigitsAndSeparators(text);
    if (!text.includes(',')) {
      text = text.trim().replace(/\s+/g, ','); // allow space-separated
    }
    const rawTokens = text
      .split(',')
      .map(t => t.trim())
      .filter(t => t.length > 0);

    const values = [];
    const invalid = [];

    for (let i = 0; i < rawTokens.length; i++) {
      const token = rawTokens[i];
      if (/^[+-]?\d+(\.\d+)?$/.test(token)) {
        values.push(parseFloat(token));
      } else {
        invalid.push({ index: i + 1, token });
      }
    }
    return { values, invalid, totalCount: rawTokens.length };
  }

  const dbmToMilliwatt = dbm => Math.pow(10, dbm / 10);
  const milliwattToDbm = mw => 10 * Math.log10(mw);

  function calculate(valuesDbm) {
    const mwValues = valuesDbm.map(dbmToMilliwatt);
    const sumMw = mwValues.reduce((a, b) => a + b, 0);
    const totalDbm = sumMw > 0 ? milliwattToDbm(sumMw) : -Infinity;
    return { mwValues, sumMw, totalDbm };
  }

  function clampInt(n, min, max, fallback) {
    return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
  }

  // ====== RENDER ======
  function render(values, invalid) {
    const dbmDigits = clampInt(+dbmDigitsEl.value, 0, 6, 3);
    const mwDigits  = clampInt(+mwDigitsEl.value,  0, 9, 6);

    // Errors
    if (invalid.length) {
      const msg = invalid.slice(0, 6)
        .map(x => `Item ${x.index} (“${x.token}”) is invalid`)
        .join('\n') + (invalid.length > 6 ? `\n…plus ${invalid.length - 6} more` : '');
      errors.textContent = msg;
    } else {
      errors.textContent = '';
    }

    elCount.textContent = (values.length + invalid.length).toString();
    elValid.textContent = values.length.toString();
    elInvalid.textContent = invalid.length.toString();

    if (values.length === 0) {
      elTotalDbm.textContent = '—';
      elTotalMw.textContent = '—';
      tbody.innerHTML = '';
      return;
    }

    const { mwValues, sumMw, totalDbm } = calculate(values);
    elTotalDbm.textContent = toFixedSafe(totalDbm, dbmDigits);
    elTotalMw.textContent  = toFixedSafe(sumMw, mwDigits);

    const rows = [];
    for (let i = 0; i < values.length; i++) {
      const dbm = values[i];
      const mw = mwValues[i];
      const share = sumMw > 0 ? (mw / sumMw) * 100 : 0;
      rows.push(`
        <tr>
          <td>${i + 1}</td>
          <td>${toFixedSafe(dbm, dbmDigits)} dBm</td>
          <td>${toFixedSafe(mw, mwDigits)} mW</td>
          <td>${toFixedSafe(share, 2)}%</td>
        </tr>
      `);
    }
    tbody.innerHTML = rows.join('');
  }

  function runCalc() {
    const { values, invalid } = parseDbmList(input.value);
    render(values, invalid);
    // Persist last input and precision
    localStorage.setItem('dbm-input', input.value);
    localStorage.setItem('dbm-digits', dbmDigitsEl.value);
    localStorage.setItem('mw-digits', mwDigitsEl.value);
  }

  // ====== COPY SHAREABLE LINK ======
  if (btnCopy) {
    btnCopy.addEventListener('click', async () => {
      const params = new URLSearchParams();
      const normalized = normalizeDigitsAndSeparators(input.value).trim();
      if (normalized) params.set('dbm', normalized);
      const url = `${location.origin}${location.pathname}?${params.toString()}`;
      try {
        await navigator.clipboard.writeText(url);
        showToast('Link copied to clipboard');
      } catch {
        showToast('Copy failed — select and copy manually');
      }
    });
  }

  // ====== EVENTS ======
  btnCalc?.addEventListener('click', runCalc);
  btnClear?.addEventListener('click', () => {
    input.value = '';
    render([], []);
    input.focus();
    localStorage.removeItem('dbm-input');
  });

  // Example chips
  document.querySelectorAll('.chip[data-example]').forEach(chip => {
    chip.addEventListener('click', () => {
      input.value = chip.getAttribute('data-example');
      runCalc();
    });
  });

  // Debounced typing
  let t;
  input.addEventListener('input', () => {
    clearTimeout(t);
    t = setTimeout(runCalc, 160);
  });

  // Shortcuts
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') runCalc();
    if (e.key === 'Escape') btnClear?.click();
  });

  // ====== INIT ======
  (function init() {
    const urlParams = new URLSearchParams(location.search);
    const q = urlParams.get('dbm');
    const saved = localStorage.getItem('dbm-input');

    const savedDbmDigits = localStorage.getItem('dbm-digits');
    const savedMwDigits  = localStorage.getItem('mw-digits');
    if (savedDbmDigits) dbmDigitsEl.value = savedDbmDigits;
    if (savedMwDigits)  mwDigitsEl.value  = savedMwDigits;

    if (q) {
      input.value = q;
    } else if (saved) {
      input.value = saved;
    }
    render([], []); // initial
    if (input.value.trim()) runCalc();
  })();

  // ====== TOAST ======
  let toastTimer;
  function showToast(msg) {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 1800);
  }
})();
