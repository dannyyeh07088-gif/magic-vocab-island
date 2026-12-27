/**
 * 魔法單字記憶島 - 主程式邏輯（SRS 遺忘曲線引擎、語音、繪本圖卡、家長專區、PWA 註冊）
 */
(function () {
  "use strict";

  var STORAGE_KEY = "magic_vocab_island_yle_v8";
  var LEGACY_KEYS = [
    "magic_vocab_island_yle_v7",
    "magic_vocab_island_yle_v6",
    "magic_vocab_island_yle_v5",
    "magic_vocab_island_yle_v4",
    "magic_vocab_island_yle_v3",
    "magic_vocab_island_yle_v2"
  ];
  var DAY_MS = 24 * 60 * 60 * 1000;
  var TWEMOJI = "https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/";

  var DATA = window.MAGIC_ISLAND_DATA || {};
  var CATEGORIES = DATA.CATEGORIES || [];
  var RAW_WORDS = DATA.RAW_WORDS || [];

  var COLOR_MAP = {
    col_black: "#1E293B", col_blue: "#3B82F6", col_brown: "#92400E",
    col_green: "#22C55E", col_grey: "#94A3B8", col_gray: "#94A3B8",
    col_orange: "#F97316", col_pink: "#EC4899", col_purple: "#9333EA",
    col_red: "#EF4444", col_white: "#FFFFFF", col_yellow: "#FACC15"
  };

  var state = {
    words: [],
    queue: [], // array of { id: string, isFiller: boolean }
    roundTotal: 0,
    roundDone: 0,
    sessionLapsedIds: {},
    selectedCategory: "all",
    mode: "en-to-pic", // or "pic-to-en"
    preferPhoto: false,
    sessionCap: 20,
    antiSpamMs: 1200,
    lv5KeyboardMode: true,
    isFlipped: false,
    ratingLocked: false,
    ratingUnlockTimer: null,
    lv2Data: null,
    lv3Data: null,
    spelling: null,
    mathAnswer: 0,
    parentFilter: "all"
  };

  function esc(s) {
    return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function autoSyl(word) {
    var clean = String(word || "").trim();
    if (clean.length <= 4) return clean;
    return clean.split(/\s+/).map(function (p) {
      var m = p.match(/[^aeiouy]*[aeiouy]+(?:[^aeiouy](?=[^aeiouy]))?/gi);
      return m && m.length > 1 ? m.join("-") : p;
    }).join(" ");
  }

  function createDefaultWords() {
    var now = Date.now();
    return RAW_WORDS.map(function (r, idx) {
      return {
        id: "w_" + idx,
        week: r[0],
        en: r[1],
        zh: r[2],
        syllables: r[3] || autoSyl(r[1]),
        exEn: r[4],
        exZh: r[5],
        art: r[6] || "2b50",
        box: 0,
        lv5PassCount: 0,
        lapseCount: 0,
        nextReview: now + idx * 5
      };
    });
  }

  function mergeWithDefaults(savedWords) {
    var defaults = createDefaultWords();
    var savedMap = {};
    savedWords.forEach(function (w) {
      var cat = w.week === "12/11 (單複數/食物)" ? "12/11 單複數" : w.week === "12/16 (Phonics)" ? "12/16 Phonics" : w.week;
      var key = String(cat || "") + "::" + String(w.en || "").toLowerCase();
      savedMap[key] = w;
    });

    var result = [];
    var usedKeys = {};
    defaults.forEach(function (d) {
      var key = d.week + "::" + d.en.toLowerCase();
      usedKeys[key] = true;
      var old = savedMap[key];
      if (old) {
        result.push({
          id: old.id || d.id,
          week: d.week,
          en: d.en,
          zh: d.zh,
          syllables: d.syllables,
          exEn: d.exEn,
          exZh: d.exZh,
          art: d.art,
          box: typeof old.box === "number" ? Math.max(0, Math.min(5, old.box)) : 0,
          lv5PassCount: typeof old.lv5PassCount === "number" ? old.lv5PassCount : (old.box >= 5 ? 1 : 0),
          lapseCount: typeof old.lapseCount === "number" ? old.lapseCount : 0,
          nextReview: typeof old.nextReview === "number" ? old.nextReview : d.nextReview
        });
      } else {
        result.push(d);
      }
    });

  var LEGACY_ART_OVERRIDES = {
    "desk": { from: "1f5a5", to: "./assets/words/desk.jpg" },
    "children": { from: "1f467-200d-1f466", to: "./assets/words/children.jpg" },
    "bean": { from: "1fadb", to: "./assets/words/bean.jpg" },
    "skirt": { from: "1fa73", to: "./assets/words/skirt.jpg" },
    "hall": { from: "1f6b6", to: "./assets/words/hall.jpg" },
    "mat": { from: "1f9f6", to: "./assets/words/mat.jpg" },
    "young": { from: "1f436", to: "./assets/words/young.jpg" },
    "kick": { from: "1f9bf", to: "./assets/words/kick.jpg" },
    "table": { from: "1f37d", to: "./assets/words/table.jpg" },
    "bookcase": { from: "1f4da", to: "./assets/words/bookcase.jpg" },
    "floor": { from: "1f9f9", to: "./assets/words/floor.jpg" },
    "cupboard": { from: "1f5c4", to: "./assets/words/cupboard.jpg" },
    "eraser": { from: "1f9fd", to: "./assets/words/eraser.svg" },
    "rubber": { from: "1f9fd", to: "./assets/words/eraser.svg" },
    "pea": { from: "1f331", to: "./assets/words/pea.svg" },
    "lime": { from: "1f34b", to: "./assets/words/lime.svg" },
    "tail": { from: "1f415", to: "./assets/words/tail.svg" },
    "flat": { from: "1f3ec", to: "./assets/words/apartment.svg" },
    "apartment": { from: "1f3e2", to: "./assets/words/apartment.svg" },
    "head": { from: "1f5e3", to: "./assets/words/head.svg" },
    "open": { from: "1f381", to: "./assets/words/open.svg" },
    "armchair": { from: "1fa91", to: "./assets/words/armchair.svg" },
    "board": { from: "1f4cb", to: "./assets/words/board.svg" },
    "lamp": { from: "1f4a1", to: "./assets/words/lamp.svg" },
    "fruit": { from: "1f353", to: "./assets/words/fruit.svg" },
    "room": { from: "1f6aa", to: "./assets/words/room.svg" },
    "living room": { from: "1f6cb", to: "./assets/words/living_room.svg" },
    "bedroom": { from: "1f6cc", to: "./assets/words/bedroom.svg" },
    "dining room": { from: "1f37d", to: "./assets/words/dining_room.svg" },
    "clothes": { from: "1f455", to: "./assets/words/clothes.svg" },
    "line": { from: "1f4cf", to: "./assets/words/line.svg" },
    "shirt": { from: "1f454", to: "./assets/words/shirt.svg" },
    "jelly": { from: "1f36e", to: "./assets/words/jelly.svg" },
    "sausage": { from: "1f32d", to: "./assets/words/sausage.svg" },
    "pull": { from: "1faa2", to: "./assets/words/pull.svg" },
    "go": { from: "1f3c3", to: "./assets/words/go.svg" },
    "lunch": { from: "1f96a", to: "./assets/words/lunch.svg" },
    "zoo": { from: "1f981", to: "./assets/words/zoo.svg" },
    "play": { from: "1f3aa", to: "./assets/words/play.svg" },
    "picture": { from: "1f3a8", to: "./assets/words/picture.svg" },
    "hit": { from: "1f3be", to: "./assets/words/hit.svg" },
    "catch": { from: "1f93e", to: "./assets/words/catch.svg" },
    "doll": { from: "1fa86", to: "./assets/words/doll.svg" },
    "face": { from: "1f60a", to: "./assets/words/face.svg" },
    "garden": { from: "1f3e1", to: "./assets/words/garden.svg" },
    "cousin": { from: "1f9d1", to: "./assets/words/cousin.svg" },
    "sit down": { from: "1fa91", to: "./assets/words/sit_down.svg" },
    "close": { from: "1f6aa", to: "./assets/words/close.svg" }
  };

  // Keep any custom user-added words
    savedWords.forEach(function (w) {
      var cat = w.week === "12/11 (單複數/食物)" ? "12/11 單複數" : w.week === "12/16 (Phonics)" ? "12/16 Phonics" : w.week;
      var key = String(cat || "") + "::" + String(w.en || "").toLowerCase();
      if (!usedKeys[key] && w.en && w.zh) {
        var customArt = w.art || w.artType || "2b50";
        var enLower = String(w.en).trim().toLowerCase();
        var ov = LEGACY_ART_OVERRIDES[enLower];
        if (ov && customArt === ov.from) {
          customArt = ov.to;
        }
        result.push({
          id: w.id || "cust_" + Math.random().toString(36).slice(2, 8),
          week: cat || "12/7",
          en: w.en,
          zh: w.zh,
          syllables: w.syllables || autoSyl(w.en),
          exEn: w.exEn || ("I can say \"" + w.en + "\"."),
          exZh: w.exZh || ("我會唸「" + w.en + "（" + w.zh + "）」。"),
          art: customArt,
          box: typeof w.box === "number" ? Math.max(0, Math.min(5, w.box)) : 0,
          lv5PassCount: typeof w.lv5PassCount === "number" ? w.lv5PassCount : 0,
          lapseCount: typeof w.lapseCount === "number" ? w.lapseCount : 0,
          nextReview: typeof w.nextReview === "number" ? w.nextReview : Date.now()
        });
      }
    });
    return result;
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        version: 8,
        savedAt: Date.now(),
        selectedCategory: state.selectedCategory,
        mode: state.mode,
        preferPhoto: state.preferPhoto,
        sessionCap: state.sessionCap,
        antiSpamMs: state.antiSpamMs,
        lv5KeyboardMode: state.lv5KeyboardMode,
        words: state.words
      }));
    } catch (e) {}
  }

  function loadState() {
    var raw = null;
    try {
      raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        for (var i = 0; i < LEGACY_KEYS.length; i++) {
          raw = localStorage.getItem(LEGACY_KEYS[i]);
          if (raw) break;
        }
      }
    } catch (e) {}
    if (raw) {
      try {
        var p = JSON.parse(raw);
        if (p && Array.isArray(p.words) && p.words.length > 0) {
          state.words = mergeWithDefaults(p.words);
          state.selectedCategory = p.selectedCategory || "all";
          state.mode = p.mode === "pic-to-en" ? "pic-to-en" : "en-to-pic";
          state.preferPhoto = Boolean(p.preferPhoto);
          state.sessionCap = typeof p.sessionCap === "number" ? p.sessionCap : 20;
          state.antiSpamMs = typeof p.antiSpamMs === "number" ? p.antiSpamMs : 1200;
          state.lv5KeyboardMode = typeof p.lv5KeyboardMode === "boolean" ? p.lv5KeyboardMode : true;
          saveState();
          return;
        }
      } catch (e) {}
    }
    state.words = createDefaultWords();
    saveState();
  }

  // ============================================================
  // AUDIO ENGINE (Web Speech API + Web Audio Chimes)
  // ============================================================
  var cachedVoice = null;
  var audioCtx = null;

  function getAudioCtx() {
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  }

  function playTone(type) {
    try {
      var ctx = getAudioCtx();
      if (!ctx) return;
      var now = ctx.currentTime;
      var freqs =
        type === "fanfare" ? [523.25, 659.25, 783.99, 1046.5] :
        type === "success" ? [587.33, 880] :
        type === "wrong" ? [260, 210] :
        type === "pop" ? [660] : [440];
      freqs.forEach(function (f, i) {
        var osc = ctx.createOscillator();
        var g = ctx.createGain();
        osc.type = type === "wrong" ? "triangle" : "sine";
        osc.frequency.setValueAtTime(f, now + i * 0.085);
        g.gain.setValueAtTime(0.001, now + i * 0.085);
        g.gain.exponentialRampToValueAtTime(0.14, now + i * 0.085 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.085 + 0.18);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now + i * 0.085);
        osc.stop(now + i * 0.085 + 0.2);
      });
    } catch (e) {}
  }

  function speak(text, rate) {
    var clean = String(text || "").trim();
    if (!clean || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(clean);
      u.lang = "en-US";
      u.rate = rate || 0.9;
      u.pitch = 1.05;
      if (!cachedVoice) {
        var vs = window.speechSynthesis.getVoices() || [];
        var ens = vs.filter(function (v) { return /^en(-|_)/i.test(v.lang || ""); });
        cachedVoice = ens.find(function (v) { return /Samantha|Daniel|Google US|Alex/i.test(v.name); }) || ens[0] || null;
      }
      if (cachedVoice) u.voice = cachedVoice;
      window.speechSynthesis.speak(u);
    } catch (e) {}
  }

  // ============================================================
  // ILLUSTRATION ENGINE (1-to-1 Twemoji + Custom SVGs)
  // ============================================================
  function buildNumSvg(num) {
    var cols = num <= 5 ? num : 5;
    var rows = Math.ceil(num / cols);
    var sx = 44, sy = rows <= 2 ? 44 : rows === 3 ? 34 : 28;
    var ox = 130 - ((cols - 1) * sx) / 2;
    var oy = 85 - ((rows - 1) * sy) / 2;
    var pal = ["#F59E0B", "#3B82F6", "#10B981", "#EC4899", "#8B5CF6"];
    var items = [];
    for (var i = 0; i < num; i++) {
      var r = Math.floor(i / cols), c = i % cols;
      var cx = ox + c * sx, cy = oy + r * sy;
      items.push("<circle cx=\"" + cx + "\" cy=\"" + cy + "\" r=\"12\" fill=\"" + pal[r % pal.length] + "\" stroke=\"#FFF\" stroke-width=\"2\"/><text x=\"" + cx + "\" y=\"" + (cy + 4) + "\" text-anchor=\"middle\" font-size=\"11\" font-weight=\"900\" fill=\"#FFF\">★</text>");
    }
    return "<svg viewBox=\"0 0 260 170\" class=\"w-full h-full\" xmlns=\"http://www.w3.org/2000/svg\"><rect width=\"260\" height=\"170\" fill=\"#EFF6FF\"/>" + items.join("") + "</svg>";
  }

  function buildColorSvg(hex) {
    var stroke = hex === "#FFFFFF" ? "#94A3B8" : "#FFFFFF";
    return "<svg viewBox=\"0 0 260 170\" class=\"w-full h-full\" xmlns=\"http://www.w3.org/2000/svg\">" +
      "<rect width=\"260\" height=\"170\" fill=\"#F8FAFC\"/>" +
      "<path d=\"M130 22 C175 22 208 55 202 95 C196 135 160 148 122 145 C82 142 54 116 58 78 C62 42 90 22 130 22 Z\" fill=\"" + hex + "\" stroke=\"" + stroke + "\" stroke-width=\"5\"/>" +
      "<circle cx=\"176\" cy=\"42\" r=\"11\" fill=\"" + hex + "\" stroke=\"" + stroke + "\" stroke-width=\"3\"/>" +
      "<circle cx=\"74\" cy=\"132\" r=\"9\" fill=\"" + hex + "\" stroke=\"" + stroke + "\" stroke-width=\"3\"/>" +
    "</svg>";
  }

  function buildPrepSvg(prep) {
    var bx = 102, by = 78, bw = 56, bh = 48;
    var rx = 130, ry = 96, behind = false, inside = false, box2 = "";
    if (prep === "prep_in") { rx = 130; ry = 76; inside = true; }
    else if (prep === "prep_on") { rx = 130; ry = 56; }
    else if (prep === "prep_under") { bx = 94; by = 36; bw = 72; bh = 40; rx = 130; ry = 118; }
    else if (prep === "prep_behind") { bx = 106; by = 84; bw = 62; bh = 52; rx = 102; ry = 68; behind = true; }
    else if (prep === "prep_front") { bx = 106; by = 56; bw = 62; bh = 52; rx = 122; ry = 114; }
    else if (prep === "prep_next") { bx = 86; by = 78; bw = 52; bh = 48; rx = 176; ry = 104; }
    else if (prep === "prep_between") {
      bx = 52; by = 78; bw = 46; bh = 46; rx = 130; ry = 104;
      box2 = "<rect x=\"162\" y=\"78\" width=\"46\" height=\"46\" rx=\"8\" fill=\"#F59E0B\" stroke=\"#92400E\" stroke-width=\"3\"/>";
    }
    var bunny = "<g transform=\"translate(" + rx + "," + ry + ")\">" +
      "<ellipse cx=\"-8\" cy=\"-22\" rx=\"5\" ry=\"13\" fill=\"#FFF\" stroke=\"#475569\" stroke-width=\"2.5\"/>" +
      "<ellipse cx=\"8\" cy=\"-22\" rx=\"5\" ry=\"13\" fill=\"#FFF\" stroke=\"#475569\" stroke-width=\"2.5\"/>" +
      "<circle cx=\"0\" cy=\"-4\" r=\"15\" fill=\"#FFF\" stroke=\"#475569\" stroke-width=\"2.5\"/>" +
      "<circle cx=\"-5\" cy=\"-6\" r=\"2\" fill=\"#1E293B\"/><circle cx=\"5\" cy=\"-6\" r=\"2\" fill=\"#1E293B\"/>" +
      "<circle cx=\"0\" cy=\"-1\" r=\"2.5\" fill=\"#F472B6\"/></g>";
    var box = "<rect x=\"" + bx + "\" y=\"" + by + "\" width=\"" + bw + "\" height=\"" + bh + "\" rx=\"8\" fill=\"#F59E0B\" stroke=\"#92400E\" stroke-width=\"3\"/>";
    var layers = (behind || inside) ? (bunny + box + box2) : (box + box2 + bunny);
    return "<svg viewBox=\"0 0 260 170\" class=\"w-full h-full\" xmlns=\"http://www.w3.org/2000/svg\"><rect width=\"260\" height=\"170\" fill=\"#E0F2FE\"/><rect y=\"124\" width=\"260\" height=\"46\" fill=\"#86EFAC\"/>" + layers + "</svg>";
  }

  function createArtNode(wordObj, small) {
    var el = document.createElement("div");
    el.className = small ? "storybook-stage-sm" : "storybook-stage";
    var art = String(wordObj.art || "2b50");

    if (art.indexOf("num_") === 0) {
      el.innerHTML = buildNumSvg(parseInt(art.slice(4), 10) || 1);
      return el;
    }
    if (art.indexOf("col_") === 0) {
      el.innerHTML = buildColorSvg(COLOR_MAP[art] || "#9333EA");
      return el;
    }
    if (art.indexOf("prep_") === 0) {
      el.innerHTML = buildPrepSvg(art);
      return el;
    }

    if (/\.(png|jpe?g|webp|gif|svg)$/i.test(art) || art.indexOf("assets/") === 0 || art.indexOf("./") === 0 || art.indexOf("http") === 0 || art.indexOf("data:") === 0) {
      var customImg = document.createElement("img");
      customImg.className = "custom-word-img";
      customImg.src = art;
      customImg.alt = wordObj.en;
      customImg.onerror = function () {
        customImg.onerror = null;
        customImg.className = small ? "twemoji-sm" : "twemoji-hero";
        customImg.src = TWEMOJI + "2b50.svg";
      };
      el.appendChild(customImg);
      return el;
    }

    var bgs = [
      "linear-gradient(165deg,#FEF9C3,#FDE68A)",
      "linear-gradient(165deg,#E0F2FE,#BAE6FD)",
      "linear-gradient(165deg,#DCFCE7,#BBF7D0)",
      "linear-gradient(165deg,#FCE7F3,#FBCFE8)",
      "linear-gradient(165deg,#EDE9FE,#DDD6FE)"
    ];
    var h = 0;
    for (var i = 0; i < wordObj.en.length; i++) h = (h * 31 + wordObj.en.charCodeAt(i)) % 97;
    el.style.background = bgs[h % bgs.length];

    if (art.indexOf("one_") === 0 || art.indexOf("two_") === 0) {
      var isTwo = art.indexOf("two_") === 0;
      var hex = art.slice(4);
      var wrap = document.createElement("div");
      wrap.style.cssText = "display:flex;align-items:center;justify-content:center;gap:10px;z-index:2;";
      for (var c = 0; c < (isTwo ? 2 : 1); c++) {
        var pi = document.createElement("img");
        pi.src = TWEMOJI + hex + ".svg";
        pi.alt = wordObj.en;
        pi.style.cssText = small ? "width:48px;height:48px;" : "width:82px;height:82px;";
        wrap.appendChild(pi);
      }
      var badge = document.createElement("span");
      badge.textContent = isTwo ? "×2" : "×1";
      badge.style.cssText = "position:absolute;bottom:8px;right:10px;background:#FFF;color:#0F172A;font-weight:900;font-size:13px;padding:2px 8px;border-radius:999px;border:2px solid #F59E0B;";
      el.appendChild(wrap);
      el.appendChild(badge);
      return el;
    }

    var img = document.createElement("img");
    img.className = small ? "twemoji-sm" : "twemoji-hero";
    img.src = TWEMOJI + art + ".svg";
    img.alt = wordObj.en;
    img.onerror = function () { img.onerror = null; img.src = TWEMOJI + "2b50.svg"; };
    el.appendChild(img);
    return el;
  }

  function loadBackPicture(wordObj) {
    var slot = document.getElementById("back-picture-slot");
    var badge = document.getElementById("pic-source-badge");
    var btn = document.getElementById("btn-toggle-photo");
    if (!slot) return;
    slot.innerHTML = "";
    slot.appendChild(createArtNode(wordObj, false));
    if (!state.preferPhoto) {
      if (badge) badge.textContent = "🎨 專屬繪本插畫";
      if (btn) btn.textContent = "📷 切換真實照片";
      return;
    }
    if (badge) badge.textContent = "📷 搜尋照片中...";
    if (btn) btn.textContent = "🎨 切換可愛繪本";
    var url = "https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=" +
      encodeURIComponent("filetype:bitmap " + wordObj.en) +
      "&gsrnamespace=6&gsrlimit=1&prop=imageinfo&iiprop=url&iiurlwidth=400&format=json&origin=*";
    fetch(url).then(function (r) { return r.json(); }).then(function (d) {
      var pages = d && d.query && d.query.pages;
      if (!pages || !state.preferPhoto) return;
      var k = Object.keys(pages)[0];
      var info = k && pages[k].imageinfo && pages[k].imageinfo[0];
      var src = info && (info.thumburl || info.url);
      if (!src) { if (badge) badge.textContent = "🎨 已顯示繪本插畫"; return; }
      var pImg = document.createElement("img");
      pImg.className = "illustration-photo";
      pImg.src = src;
      pImg.onload = function () {
        if (badge) badge.textContent = "📷 真實照片";
        slot.innerHTML = "";
        slot.appendChild(pImg);
      };
    }).catch(function () { if (badge) badge.textContent = "🎨 已顯示繪本插畫"; });
  }

  // ============================================================
  // QUEUE BUILDER (Daily Session Cap + Priority + Filler Guard)
  // ============================================================
  function getCategoryPool(catId) {
    if (catId === "all") return state.words;
    if (catId === "__leech__") return state.words.filter(function (w) { return (w.lapseCount || 0) >= 3; });
    return state.words.filter(function (w) { return w.week === catId; });
  }

  function getAllDueInCurrentCategory() {
    var now = Date.now();
    return getCategoryPool(state.selectedCategory).filter(function (w) {
      return w.box === 0 || (w.nextReview || 0) <= now;
    });
  }

  function sortDueByPriority(list) {
    // Priority: overdue Lv.1 & Lv.2 first, then Lv.0, then Lv.3+
    function rank(box) {
      if (box === 1) return 1;
      if (box === 2) return 2;
      if (box === 0) return 3;
      return 4 + box;
    }
    return list.slice().sort(function (a, b) {
      var ra = rank(a.box), rb = rank(b.box);
      if (ra !== rb) return ra - rb;
      return (a.nextReview || 0) - (b.nextReview || 0);
    });
  }

  function buildRoundQueue(capOverride, includeAhead) {
    var pool = getCategoryPool(state.selectedCategory);
    var list = includeAhead ? pool.slice() : getAllDueInCurrentCategory();
    list = sortDueByPriority(list);
    var cap = capOverride || state.sessionCap || 20;
    var sliced = list.slice(0, cap);

    state.queue = sliced.map(function (w) { return { id: w.id, isFiller: false }; });
    state.roundTotal = state.queue.length;
    state.roundDone = 0;
    state.sessionLapsedIds = {};
    state.isFlipped = false;
    state.lv2Data = null;
    state.lv3Data = null;
    state.spelling = null;
  }

  function getCurrentQueueItem() {
    while (state.queue.length > 0) {
      var item = state.queue[0];
      var w = state.words.find(function (x) { return x.id === item.id; });
      if (w) return { item: item, word: w };
      state.queue.shift();
    }
    return null;
  }

  // Same-Round False Memory Guard: Re-queue >= 3 cards later, inject 1-2 fillers if needed
  function requeueWithSpacing(wordId) {
    state.sessionLapsedIds[wordId] = true;
    // Remove current head
    state.queue.shift();
    // If fewer than 3 remaining cards, inject 1-2 familiar/other filler cards
    var neededFillers = Math.max(0, 2 - state.queue.length);
    if (neededFillers > 0) {
      var candidates = state.words.filter(function (w) {
        return w.id !== wordId && !state.queue.some(function (q) { return q.id === w.id; });
      });
      // Prefer mastered/higher box cards as confidence-building fillers
      candidates.sort(function (a, b) { return b.box - a.box; });
      for (var i = 0; i < Math.min(neededFillers, candidates.length); i++) {
        state.queue.push({ id: candidates[i].id, isFiller: true });
      }
    }
    var insertIdx = Math.min(state.queue.length, 3);
    state.queue.splice(insertIdx, 0, { id: wordId, isFiller: false });
  }

  // Soft Lapse Algorithm (No harsh reset to Lv.0 from high boxes!)
  function applySoftLapse(wordObj) {
    wordObj.lapseCount = (wordObj.lapseCount || 0) + 1;
    var oldBox = wordObj.box;
    var now = Date.now();
    if (oldBox <= 1) {
      wordObj.box = 0;
      wordObj.nextReview = now;
    } else if (oldBox === 2 || oldBox === 3) {
      wordObj.box = 1;
      wordObj.nextReview = now + 1 * DAY_MS;
    } else if (oldBox === 4) {
      wordObj.box = 2;
      wordObj.nextReview = now + 2 * DAY_MS;
    } else {
      wordObj.box = 3;
      wordObj.lv5PassCount = 0;
      wordObj.nextReview = now + 4 * DAY_MS;
    }
    var leechNote = wordObj.lapseCount === 3 ? "（已標記為 🔥 魔王字）" : "";
    showToast("💪 沒關係！軟降級至 Lv." + wordObj.box + "，隔幾題再練一次" + leechNote);
  }

  function showToast(msg) {
    var b = document.getElementById("toast-banner");
    var t = document.getElementById("toast-banner-text");
    if (t) t.textContent = msg;
    if (b) b.classList.remove("hidden");
  }

  // ============================================================
  // RENDERING: CATEGORY BAR & STAGES
  // ============================================================
  function renderCategoryBar() {
    var bar = document.getElementById("category-bar");
    var sum = document.getElementById("selected-week-summary");
    if (!bar) return;
    var now = Date.now();

    bar.innerHTML = CATEGORIES.map(function (cat) {
      var pool = getCategoryPool(cat.id);
      var badgeNum = cat.id === "__leech__"
        ? pool.length
        : pool.filter(function (w) { return w.box === 0 || (w.nextReview || 0) <= now; }).length;
      var active = state.selectedCategory === cat.id;
      var cls = active
        ? "jelly-btn shrink-0 bg-sky-600 text-white font-black text-xs px-3 py-2 rounded-2xl border-b-4 border-sky-800 shadow flex items-center gap-1.5"
        : cat.id === "__leech__"
        ? "jelly-btn shrink-0 bg-rose-50 hover:bg-rose-100 text-rose-800 font-extrabold text-xs px-3 py-2 rounded-2xl border border-rose-200 flex items-center gap-1.5"
        : "jelly-btn shrink-0 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs px-3 py-2 rounded-2xl border border-slate-200 flex items-center gap-1.5";
      var pillCls = active
        ? "bg-white text-sky-700 text-[11px] font-black px-1.5 py-0.5 rounded-full"
        : badgeNum > 0
        ? "bg-amber-200 text-amber-900 text-[11px] font-black px-1.5 py-0.5 rounded-full"
        : "bg-emerald-100 text-emerald-800 text-[11px] font-black px-1.5 py-0.5 rounded-full";
      return "<button type=\"button\" data-action=\"selectCat\" data-cat=\"" + esc(cat.id) + "\" class=\"" + cls + "\"><span>" + cat.icon + "</span><span>" + esc(cat.label) + "</span><span class=\"" + pillCls + "\">" + badgeNum + "</span></button>";
    }).join("");

    var curCat = CATEGORIES.find(function (c) { return c.id === state.selectedCategory; });
    var curPool = getCategoryPool(state.selectedCategory);
    if (sum) sum.textContent = (curCat ? curCat.label : "全部單字") + " (" + curPool.length + " 字)";
  }

  function hideAllStages() {
    ["stage-front", "stage-back", "stage-lv2-listen", "stage-lv3-cloze", "stage-spelling", "stage-complete"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.classList.add("hidden");
    });
  }

  function renderStage() {
    hideAllStages();
    var progEl = document.getElementById("round-progress-text");
    var dueEl = document.getElementById("total-due-text");
    var boxBadge = document.getElementById("current-box-badge");
    var modeBtn = document.getElementById("btn-toggle-mode");

    if (modeBtn) modeBtn.textContent = state.mode === "en-to-pic" ? "👀 看英文想圖片" : "🖼️ 看圖片想英文";

    var totalDue = getAllDueInCurrentCategory().length;
    if (dueEl) dueEl.textContent = "總待複習：" + totalDue + " 字";
    if (progEl) progEl.textContent = "本輪進度：" + state.roundDone + " / " + Math.max(state.roundTotal, state.roundDone) + " 題";

    var cur = getCurrentQueueItem();
    if (!cur) {
      if (boxBadge) boxBadge.textContent = "本輪完成";
      var comp = document.getElementById("stage-complete");
      var extra10 = document.getElementById("btn-extra-10");
      var desc = document.getElementById("complete-desc");
      if (extra10) {
        if (totalDue > 0) {
          extra10.classList.remove("hidden");
          if (desc) desc.textContent = "太棒了！本輪目標達成，目前還有 " + totalDue + " 個待複習單字，想繼續挑戰嗎？";
        } else {
          extra10.classList.add("hidden");
          if (desc) desc.textContent = "本區所有待複習單字都完成了！休息一下，明天再來冒險吧！";
        }
      }
      if (comp) comp.classList.remove("hidden");
      return;
    }

    var w = cur.word;
    var isFiller = cur.item.isFiller;

    // Determine which stage to show:
    // Filler cards always use simple flip card
    if (!isFiller && w.box === 2) {
      if (boxBadge) boxBadge.textContent = "🎧 Lv.2 聽音選圖";
      renderLv2Stage(w);
      return;
    }
    if (!isFiller && w.box === 3) {
      if (boxBadge) boxBadge.textContent = "🧩 Lv.3 發音挖空";
      renderLv3ClozeStage(w);
      return;
    }
    if (!isFiller && (w.box === 4 || (w.box === 5 && (w.lv5PassCount || 0) === 1))) {
      if (boxBadge) boxBadge.textContent = w.box === 4 ? "👑 Lv.4 拼字畢業考" : "👑 Lv.5 黃金複試";
      renderSpellingStage(w);
      return;
    }

    if (boxBadge) {
      boxBadge.textContent = isFiller ? "✨ 暖身插播卡" : (w.box >= 5 ? "👑 Lv.5 永久精通" : "記憶箱 Lv." + w.box);
    }
    renderFlipCard(w, isFiller);
  }

  // ============================================================
  // FLIP CARD (Lv.0, Lv.1, Lv.5 Maintenance, Filler) + Anti-Spam Lock
  // ============================================================
  function renderFlipCard(w, isFiller) {
    var front = document.getElementById("stage-front");
    var back = document.getElementById("stage-back");
    var isLeech = (w.lapseCount || 0) >= 3;

    if (!state.isFlipped) {
      front.classList.remove("hidden");
      document.getElementById("front-cat-tag").textContent = w.week;
      var sp = document.getElementById("front-special-badge");
      if (isFiller) {
        sp.textContent = "✨ 暖身插播卡";
        sp.className = "bg-sky-100 text-sky-800 px-2.5 py-1 rounded-full text-xs font-black";
        sp.classList.remove("hidden");
      } else if (isLeech) {
        sp.textContent = "🔥 魔王字";
        sp.className = "bg-rose-100 text-rose-700 border border-rose-300 px-2.5 py-1 rounded-full text-xs font-black";
        sp.classList.remove("hidden");
      } else {
        sp.classList.add("hidden");
      }

      var mainText = document.getElementById("front-main-text");
      var picPrev = document.getElementById("front-picture-preview");
      var sylWrap = document.getElementById("front-syllable-wrap");
      var promptLabel = document.getElementById("front-prompt-label");

      if (state.mode === "en-to-pic") {
        promptLabel.textContent = "請唸出這個英文單字，並想一想它的樣子：";
        mainText.textContent = w.en;
        mainText.classList.remove("hidden");
        picPrev.classList.add("hidden");
        document.getElementById("front-syllable-text").textContent = w.syllables || autoSyl(w.en);
        sylWrap.classList.remove("hidden");
      } else {
        promptLabel.textContent = "看這張可愛圖片，想一想英文怎麼唸：";
        mainText.classList.add("hidden");
        sylWrap.classList.add("hidden");
        picPrev.innerHTML = "";
        picPrev.appendChild(createArtNode(w, false));
        picPrev.classList.remove("hidden");
      }
      return;
    }

    // Back of card
    back.classList.remove("hidden");
    loadBackPicture(w);
    document.getElementById("back-word-en").textContent = w.en;
    document.getElementById("back-word-zh").textContent = w.zh;
    document.getElementById("back-cat-pill").textContent = w.week;
    document.getElementById("back-syllable-text").textContent = w.syllables || autoSyl(w.en);
    document.getElementById("back-example-en").textContent = w.exEn;
    document.getElementById("back-example-zh").textContent = w.exZh;

    var bSp = document.getElementById("back-special-badge");
    if (isFiller) {
      bSp.textContent = "✨ 暖身插播卡";
      bSp.className = "bg-sky-100 text-sky-800 text-[11px] font-black px-2 py-0.5 rounded-full";
      bSp.classList.remove("hidden");
    } else if (isLeech) {
      bSp.textContent = "🔥 魔王字";
      bSp.className = "bg-rose-100 text-rose-700 text-[11px] font-black px-2 py-0.5 rounded-full";
      bSp.classList.remove("hidden");
    } else {
      bSp.classList.add("hidden");
    }

    var fillerWrap = document.getElementById("filler-next-wrap");
    var grid = document.getElementById("rating-btn-grid");
    var capHint = document.getElementById("same-round-cap-hint");
    var easySub = document.getElementById("easy-sub-label");

    if (isFiller) {
      fillerWrap.classList.remove("hidden");
      grid.classList.add("hidden");
      capHint.classList.add("hidden");
      document.getElementById("rating-lock-bar-wrap").classList.add("hidden");
      document.getElementById("rating-lock-header").textContent = "✨ 暖身卡不影響記憶箱進度喔！";
      return;
    }

    fillerWrap.classList.add("hidden");
    grid.classList.remove("hidden");
    var wasLapsedThisRound = Boolean(state.sessionLapsedIds[w.id]);
    if (wasLapsedThisRound) {
      capHint.classList.remove("hidden");
      easySub.textContent = "穩固 Lv.1 (明天)";
    } else {
      capHint.classList.add("hidden");
      var nextBox = Math.min(5, w.box + 1);
      easySub.textContent = nextBox === 2 ? "2 天後(聽音選圖)" : nextBox >= 5 ? "30 天後複習" : "1 天後複習";
    }
  }

  function triggerAntiSpamLock() {
    clearTimeout(state.ratingUnlockTimer);
    var btns = document.querySelectorAll("#rating-btn-grid .rating-btn");
    var barWrap = document.getElementById("rating-lock-bar-wrap");
    var bar = document.getElementById("rating-lock-bar");
    var header = document.getElementById("rating-lock-header");

    if (!state.antiSpamMs || state.antiSpamMs <= 0) {
      state.ratingLocked = false;
      btns.forEach(function (b) { b.disabled = false; b.classList.remove("opacity-50"); });
      if (barWrap) barWrap.classList.add("hidden");
      if (header) header.textContent = "👇 請點選你的記憶程度，自動進入下一題：";
      return;
    }

    state.ratingLocked = true;
    btns.forEach(function (b) { b.disabled = true; b.classList.add("opacity-50"); });
    if (header) header.textContent = "🔊 先聽發音確認喔...";
    if (barWrap && bar) {
      barWrap.classList.remove("hidden");
      bar.classList.remove("lock-bar-anim");
      void bar.offsetWidth;
      bar.classList.add("lock-bar-anim");
    }
    state.ratingUnlockTimer = setTimeout(function () {
      state.ratingLocked = false;
      btns.forEach(function (b) { b.disabled = false; b.classList.remove("opacity-50"); });
      if (barWrap) barWrap.classList.add("hidden");
      if (header) header.textContent = "👇 請點選你的記憶程度，自動進入下一題：";
    }, state.antiSpamMs);
  }

  function handleRateFlipCard(rating) {
    if (state.ratingLocked) return;
    var cur = getCurrentQueueItem();
    if (!cur) return;
    var w = cur.word;
    var now = Date.now();

    if (rating === "forgot") {
      playTone("wrong");
      applySoftLapse(w);
      requeueWithSpacing(w.id);
    } else {
      playTone("pop");
      var wasLapsed = Boolean(state.sessionLapsedIds[w.id]);
      if (wasLapsed) {
        // Same-Round False Memory Guard: cap at Lv.1
        w.box = 1;
        w.nextReview = now + 1 * DAY_MS;
      } else if (rating === "hard") {
        w.box = Math.max(1, Math.min(w.box, 1));
        w.nextReview = now + 1 * DAY_MS;
      } else {
        // Easy
        if (w.box === 0) { w.box = 1; w.nextReview = now + 1 * DAY_MS; }
        else if (w.box === 1) { w.box = 2; w.nextReview = now + 2 * DAY_MS; }
        else { w.box = 5; w.nextReview = now + 30 * DAY_MS; }
      }
      state.queue.shift();
      state.roundDone++;
    }

    state.isFlipped = false;
    saveState();
    renderAll();
  }

  // ============================================================
  // STAGE 3: Lv.2 -> Lv.3 LISTEN & PICK PICTURE (3 Choices)
  // ============================================================
  function renderLv2Stage(w) {
    var stage = document.getElementById("stage-lv2-listen");
    stage.classList.remove("hidden");
    document.getElementById("lv2-cat-badge").textContent = w.week;
    var lb = document.getElementById("lv2-leech-badge");
    if (lb) lb.classList.toggle("hidden", (w.lapseCount || 0) < 3);

    var isNew = !state.lv2Data || state.lv2Data.wordId !== w.id;
    if (isNew) {
      var distractors = state.words.filter(function (x) {
        return x.id !== w.id && x.zh !== w.zh && x.art !== w.art;
      });
      // Shuffle and pick 2
      for (var i = distractors.length - 1; i > 0; i--) {
        var r = Math.floor(Math.random() * (i + 1));
        var tmp = distractors[i]; distractors[i] = distractors[r]; distractors[r] = tmp;
      }
      var opts = [w, distractors[0], distractors[1]].filter(Boolean);
      for (var j = opts.length - 1; j > 0; j--) {
        var k = Math.floor(Math.random() * (j + 1));
        var t2 = opts[j]; opts[j] = opts[k]; opts[k] = t2;
      }
      state.lv2Data = { wordId: w.id, options: opts, answered: false };
      document.getElementById("lv2-result-banner").classList.add("hidden");
      speak(w.en, 0.9);
    }

    var skipWrap = document.getElementById("lv2-skip-wrap");
    if (skipWrap) skipWrap.classList.toggle("hidden", state.lv2Data.answered);

    var grid = document.getElementById("lv2-options-grid");
    grid.innerHTML = "";
    state.lv2Data.options.forEach(function (opt) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("data-action", "lv2Pick");
      btn.setAttribute("data-opt-id", opt.id);
      btn.className = "jelly-btn bg-white hover:bg-sky-50 border-3 border-2 border-slate-200 hover:border-sky-400 rounded-2xl p-2 shadow-md flex flex-col items-center gap-1";
      if (state.lv2Data.answered) {
        btn.disabled = true;
        if (opt.id === w.id) btn.className = "jelly-btn bg-emerald-50 border-4 border-emerald-500 rounded-2xl p-2 shadow-md flex flex-col items-center gap-1";
        else if (opt.id === state.lv2Data.pickedId) btn.className = "jelly-btn bg-rose-50 border-4 border-rose-400 rounded-2xl p-2 opacity-75 flex flex-col items-center gap-1";
        else btn.className += " opacity-50";
      }
      btn.appendChild(createArtNode(opt, true));
      grid.appendChild(btn);
    });
  }

  function handleLv2Pick(optId) {
    var cur = getCurrentQueueItem();
    if (!cur || !state.lv2Data || state.lv2Data.answered) return;
    var w = cur.word;
    state.lv2Data.answered = true;
    state.lv2Data.pickedId = optId;
    var correct = optId === w.id;
    var banner = document.getElementById("lv2-result-banner");

    if (correct) {
      playTone("success");
      var wasLapsed = Boolean(state.sessionLapsedIds[w.id]);
      if (wasLapsed) {
        w.box = 1;
        w.nextReview = Date.now() + 1 * DAY_MS;
      } else {
        w.box = 3;
        w.nextReview = Date.now() + 4 * DAY_MS;
      }
      saveState();
      renderLv2Stage(w);
      banner.className = "w-full max-w-xl rounded-2xl p-4 text-center bg-emerald-50 border-2 border-emerald-400 text-emerald-950 space-y-2";
      banner.innerHTML =
        "<div class=\"text-base sm:text-lg font-black text-emerald-700\">🎉 答對了！" + (wasLapsed ? "（本輪曾忘過，先穩固 Lv.1）" : "晉升 Lv.3（4 天後發音挖空關）") + "</div>" +
        "<div class=\"text-lg font-black text-indigo-800\">" + esc(w.en) + " <span class=\"text-sm text-amber-700\">[" + esc(w.syllables) + "]</span> — " + esc(w.zh) + "</div>" +
        "<div class=\"text-xs font-bold text-slate-600\">" + esc(w.exEn) + "（" + esc(w.exZh) + "）</div>" +
        "<button type=\"button\" data-action=\"lv2Next\" data-passed=\"1\" class=\"jelly-btn bg-emerald-500 text-white font-black px-6 py-2.5 rounded-2xl border-b-4 border-emerald-700 text-sm sm:text-base shadow\">➡️ 進入下一題</button>";
      banner.classList.remove("hidden");
    } else {
      playTone("wrong");
      applySoftLapse(w);
      saveState();
      renderLv2Stage(w);
      speak(w.en, 0.85);
      banner.className = "w-full max-w-xl rounded-2xl p-4 text-center bg-rose-50 border-2 border-rose-300 text-rose-900 space-y-2";
      banner.innerHTML =
        "<div class=\"text-base font-black text-rose-700\">差一點點！正確答案是綠色框框這張喔：</div>" +
        "<div class=\"text-lg font-black text-indigo-800\">" + esc(w.en) + " — " + esc(w.zh) + "</div>" +
        "<button type=\"button\" data-action=\"lv2Next\" data-passed=\"0\" class=\"jelly-btn bg-rose-500 text-white font-black px-6 py-2.5 rounded-2xl border-b-4 border-rose-700 text-sm shadow\">💪 記住了，隔幾題再挑戰</button>";
      banner.classList.remove("hidden");
    }
  }

  function handleLv2Forgot() {
    var cur = getCurrentQueueItem();
    if (!cur || !state.lv2Data || state.lv2Data.answered) return;
    var w = cur.word;
    state.lv2Data.answered = true;
    state.lv2Data.pickedId = null;
    state.lv2Data.forgot = true;
    var banner = document.getElementById("lv2-result-banner");

    playTone("wrong");
    applySoftLapse(w);
    saveState();
    renderLv2Stage(w);
    speak(w.en, 0.85);
    banner.className = "w-full max-w-xl rounded-2xl p-4 text-center bg-rose-50 border-2 border-rose-300 text-rose-900 space-y-2";
    banner.innerHTML =
      "<div class=\"text-base font-black text-rose-700\">😵 沒關係！忘記了就先看一下答案，綠色框框這張才是喔：</div>" +
      "<div class=\"text-lg font-black text-indigo-800\">" + esc(w.en) + " <span class=\"text-sm text-amber-700\">[" + esc(w.syllables) + "]</span> — " + esc(w.zh) + "</div>" +
      "<div class=\"text-xs font-bold text-slate-600\">" + esc(w.exEn) + "（" + esc(w.exZh) + "）</div>" +
      "<button type=\"button\" data-action=\"lv2Next\" data-passed=\"0\" class=\"jelly-btn bg-rose-500 text-white font-black px-6 py-2.5 rounded-2xl border-b-4 border-rose-700 text-sm shadow\">💪 記住了，隔幾題再挑戰</button>";
    banner.classList.remove("hidden");
  }

  function handleLv2Next(passed) {
    var cur = getCurrentQueueItem();
    if (cur) {
      if (passed) { state.queue.shift(); state.roundDone++; }
      else { requeueWithSpacing(cur.word.id); }
    }
    state.lv2Data = null;
    renderAll();
  }

  // ============================================================
  // STAGE 4: Lv.3 -> Lv.4 PHONICS CLOZE GATE
  // ============================================================
  var PHONICS_GROUPS = [
    ["ir", "ur", "er", "ar", "or"],
    ["sh", "ch", "th", "wh", "ph"],
    ["ea", "ee", "oo", "ai", "ay", "ou", "ow"],
    ["oes", "es", "os", "s"],
    ["ing", "ed", "er", "ly"],
    ["ck", "ke", "ch", "nk"]
  ];

  function buildClozeData(wordObj) {
    var en = wordObj.en;
    var patterns = ["oes", "ies", "ing", "tion", "ir", "ur", "er", "ar", "or", "sh", "ch", "th", "ea", "ee", "oo", "ai", "ay", "ou", "ow", "ck", "ph", "es"];
    var matchIdx = -1, matchStr = "";

    for (var i = 0; i < patterns.length; i++) {
      var pat = patterns[i];
      var pos = en.toLowerCase().indexOf(pat);
      if (pos !== -1 && (pat !== "es" || pos === en.length - 2)) {
        matchIdx = pos;
        matchStr = en.slice(pos, pos + pat.length);
        break;
      }
    }

    if (matchIdx === -1) {
      // Fallback: pick 2-letter alphabetic chunk (avoiding numbers/spaces)
      var m = en.match(/[a-zA-Z]{2}/);
      if (m) {
        matchIdx = en.indexOf(m[0]);
        matchStr = m[0];
      } else {
        matchIdx = 0;
        matchStr = en.slice(0, 1);
      }
    }

    var lowerMatch = matchStr.toLowerCase();
    var group = PHONICS_GROUPS.find(function (g) { return g.indexOf(lowerMatch) !== -1; });
    var distractors = [];
    if (group) {
      distractors = group.filter(function (x) { return x !== lowerMatch; });
    }
    var fallbackPool = ["ar", "er", "ir", "ur", "ea", "ee", "oo", "sh", "ch", "an", "en", "in", "on", "un"];
    for (var k = 0; k < fallbackPool.length && distractors.length < 3; k++) {
      if (fallbackPool[k] !== lowerMatch && distractors.indexOf(fallbackPool[k]) === -1) {
        distractors.push(fallbackPool[k]);
      }
    }
    var choices = [matchStr].concat(distractors.slice(0, 3));
    for (var c = choices.length - 1; c > 0; c--) {
      var r = Math.floor(Math.random() * (c + 1));
      var t = choices[c]; choices[c] = choices[r]; choices[r] = t;
    }

    return {
      wordId: wordObj.id,
      prefix: en.slice(0, matchIdx),
      target: matchStr,
      suffix: en.slice(matchIdx + matchStr.length),
      choices: choices,
      maxAttempts: 2,
      wrongCount: 0,
      wrongChoices: [],
      solved: false,
      failed: false
    };
  }

  function renderLv3ClozeStage(w) {
    var stage = document.getElementById("stage-lv3-cloze");
    stage.classList.remove("hidden");
    document.getElementById("lv3-cat-badge").textContent = w.week;
    document.getElementById("lv3-zh-text").textContent = w.zh;
    var lb = document.getElementById("lv3-leech-badge");
    if (lb) lb.classList.toggle("hidden", (w.lapseCount || 0) < 3);

    var isNew = !state.lv3Data || state.lv3Data.wordId !== w.id;
    if (isNew) {
      state.lv3Data = buildClozeData(w);
      var picSlot = document.getElementById("lv3-picture-slot");
      picSlot.innerHTML = "";
      var artNode = createArtNode(w, false);
      artNode.style.maxWidth = "200px";
      artNode.style.height = "140px";
      picSlot.appendChild(artNode);
      document.getElementById("lv3-result-banner").classList.add("hidden");
      document.getElementById("lv3-skip-wrap").classList.remove("hidden");
      speak(w.en, 0.9);
    }

    var d = state.lv3Data;
    var locked = d.solved || d.failed;
    var skipWrap = document.getElementById("lv3-skip-wrap");
    if (skipWrap) skipWrap.classList.toggle("hidden", locked);

    var heartsBar = document.getElementById("lv3-hearts-bar");
    if (heartsBar) {
      var left = Math.max(0, d.maxAttempts - d.wrongCount);
      var hearts = "";
      for (var h = 0; h < d.maxAttempts; h++) {
        hearts += h < left ? "❤️" : "💔";
      }
      heartsBar.textContent = d.failed
        ? hearts + " 機會已用完，請記住正確單字"
        : hearts + " 剩餘 " + left + " / " + d.maxAttempts + " 次機會";
    }

    var disp = document.getElementById("lv3-word-display");
    if (d.solved || d.failed) {
      disp.innerHTML = esc(d.prefix) + "<span class=\"inline-block bg-emerald-100 text-emerald-700 border-2 border-emerald-500 rounded-xl px-2.5 py-0.5 mx-0.5\">" + esc(d.target) + "</span>" + esc(d.suffix);
    } else {
      disp.innerHTML = esc(d.prefix) + "<span class=\"inline-block bg-purple-100 text-purple-700 border-2 border-dashed border-purple-400 rounded-xl px-3 py-0.5 mx-1\">___</span>" + esc(d.suffix);
    }

    var grid = document.getElementById("lv3-choices-grid");
    grid.innerHTML = d.choices.map(function (ch) {
      var isTarget = ch.toLowerCase() === d.target.toLowerCase();
      var isWrongPicked = d.wrongChoices.indexOf(ch) !== -1;
      var cls = "jelly-btn bg-white hover:bg-purple-50 border-2 border-purple-300 text-purple-900 font-black text-xl py-3.5 rounded-2xl border-b-4 border-purple-400 shadow";
      var disabled = false;
      if (locked) {
        disabled = true;
        if (isTarget) {
          cls = "jelly-btn bg-emerald-50 border-4 border-emerald-500 text-emerald-800 font-black text-xl py-3.5 rounded-2xl shadow";
        } else if (isWrongPicked) {
          cls = "jelly-btn bg-rose-50 border-2 border-rose-300 text-rose-400 font-black text-xl py-3.5 rounded-2xl opacity-65";
        } else {
          cls = "jelly-btn bg-slate-100 border-2 border-slate-200 text-slate-400 font-black text-xl py-3.5 rounded-2xl opacity-50";
        }
      } else if (isWrongPicked) {
        disabled = true;
        cls = "jelly-btn bg-rose-50 border-2 border-rose-300 text-rose-400 font-black text-xl py-3.5 rounded-2xl opacity-65 line-through";
      }
      return "<button type=\"button\" data-action=\"lv3Pick\" data-chunk=\"" + esc(ch) + "\" " + (disabled ? "disabled" : "") +
        " class=\"" + cls + "\">" + esc(ch) + "</button>";
    }).join("");
  }

  function handleLv3Pick(chunk) {
    var cur = getCurrentQueueItem();
    if (!cur || !state.lv3Data || state.lv3Data.solved || state.lv3Data.failed) return;
    var w = cur.word;
    var d = state.lv3Data;
    var banner = document.getElementById("lv3-result-banner");

    if (d.wrongChoices.indexOf(chunk) !== -1) return;

    if (chunk.toLowerCase() === d.target.toLowerCase()) {
      d.solved = true;
      playTone("success");
      var wasLapsed = Boolean(state.sessionLapsedIds[w.id]);
      if (wasLapsed) {
        w.box = 1;
        w.nextReview = Date.now() + 1 * DAY_MS;
      } else {
        w.box = 4;
        w.nextReview = Date.now() + 7 * DAY_MS;
      }
      saveState();
      renderLv3ClozeStage(w);
      banner.className = "w-full max-w-xl rounded-2xl p-4 text-center bg-emerald-50 border-2 border-emerald-400 text-emerald-950 space-y-2";
      banner.innerHTML =
        "<div class=\"text-base sm:text-lg font-black text-emerald-700\">🎉 發音挖空過關！" + (wasLapsed ? "（先穩固 Lv.1）" : "晉升 Lv.4（7 天後終極拼字考）") + "</div>" +
        "<div class=\"text-xs font-bold text-slate-600\">音節：" + esc(w.syllables) + " ｜ " + esc(w.exEn) + "</div>" +
        "<button type=\"button\" data-action=\"lv3Next\" class=\"jelly-btn bg-emerald-500 text-white font-black px-6 py-2.5 rounded-2xl border-b-4 border-emerald-700 text-sm sm:text-base shadow\">➡️ 進入下一題</button>";
      banner.classList.remove("hidden");
    } else {
      playTone("wrong");
      d.wrongCount++;
      d.wrongChoices.push(chunk);
      var disp = document.getElementById("lv3-word-display");
      disp.classList.remove("shake-wrong");
      void disp.offsetWidth;
      disp.classList.add("shake-wrong");

      if (d.wrongCount < d.maxAttempts) {
        renderLv3ClozeStage(w);
        banner.className = "w-full max-w-xl rounded-2xl p-3 text-center bg-amber-100 border-2 border-amber-300 text-amber-900 text-xs sm:text-sm font-black";
        banner.textContent = "差一點點！再聽一次發音，想想看哪個字母組合才對喔！（剩餘 " + (d.maxAttempts - d.wrongCount) + " 次機會）";
        banner.classList.remove("hidden");
        speak(w.en, 0.72);
      } else {
        d.failed = true;
        applySoftLapse(w);
        saveState();
        renderLv3ClozeStage(w);
        speak(w.en, 0.75);
        banner.className = "w-full max-w-xl rounded-3xl p-4 text-center bg-rose-50 border-2 border-rose-300 text-rose-950 space-y-2 shadow-md";
        banner.innerHTML =
          "<div class=\"text-base sm:text-lg font-black text-rose-700\">💔 錯第二次囉！已軟退回 Lv." + w.box + "，先記住正確的單字：</div>" +
          "<div class=\"text-lg sm:text-xl font-black text-indigo-800\">" + esc(w.en) + " <span class=\"text-sm text-amber-700\">[" + esc(w.syllables) + "]</span> — " + esc(w.zh) + "</div>" +
          "<div class=\"text-xs font-bold text-slate-600\">" + esc(w.exEn) + "（" + esc(w.exZh) + "）</div>" +
          "<button type=\"button\" data-action=\"lv3FailNext\" class=\"jelly-btn bg-rose-500 hover:bg-rose-600 text-white font-black text-sm sm:text-base px-6 py-2.5 rounded-2xl border-b-4 border-rose-700 shadow\">💪 記住了！隔幾題再練一次</button>";
        banner.classList.remove("hidden");
      }
    }
  }

  // ============================================================
  // STAGE 5: Lv.4 -> Lv.5 & Lv.5 Golden Retest (Anti-Guess Engine)
  // ============================================================
  var TILE_PAL = [
    "bg-amber-300 border-amber-500 text-amber-950",
    "bg-sky-300 border-sky-500 text-sky-950",
    "bg-emerald-300 border-emerald-500 text-emerald-950",
    "bg-pink-300 border-pink-500 text-pink-950",
    "bg-purple-300 border-purple-500 text-purple-950"
  ];

  var CONFUSABLE_LETTERS = {
    a: ["e", "u", "o"], e: ["a", "i"], i: ["e", "y", "a"], o: ["u", "a"], u: ["o", "a"],
    b: ["d", "p"], d: ["b", "t"], p: ["b", "t"], c: ["k", "s"], k: ["c", "g"],
    g: ["j", "k"], j: ["g", "y"], m: ["n"], n: ["m"], f: ["v", "p"],
    v: ["w", "f"], w: ["v", "r"], l: ["r"], r: ["l", "w"], s: ["c", "z"],
    z: ["s"], t: ["d", "p"], h: ["w", "n"], q: ["k", "c"], x: ["s", "z"], y: ["i", "e"]
  };

  var QWERTY_ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];

  function shuffleArray(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var r = Math.floor(Math.random() * (i + 1));
      var tmp = arr[i]; arr[i] = arr[r]; arr[r] = tmp;
    }
    return arr;
  }

  function buildSpellingData(w) {
    var isGolden = w.box === 5 && (w.lv5PassCount || 0) === 1;
    var keyboardMode = Boolean(isGolden && state.lv5KeyboardMode);
    var target = String(w.en || "").trim();
    var slots = [], req = [];
    for (var i = 0; i < target.length; i++) {
      var ch = target.charAt(i);
      if (/[a-zA-Z]/.test(ch)) {
        slots.push({ idx: i, exp: ch, fixed: false, tileId: null, typedChar: null });
        req.push(ch);
      } else {
        slots.push({ idx: i, exp: ch, fixed: true, tileId: null, typedChar: null });
      }
    }

    var tiles = [];
    if (!keyboardMode) {
      var dCount = req.length <= 4 ? 4 : req.length <= 7 ? 5 : 6;
      var used = {};
      req.forEach(function (c) { used[c.toLowerCase()] = true; });

      var confusablePool = [];
      req.forEach(function (c) {
        var list = CONFUSABLE_LETTERS[c.toLowerCase()] || [];
        list.forEach(function (cand) {
          if (!used[cand] && confusablePool.indexOf(cand) === -1) confusablePool.push(cand);
        });
      });
      shuffleArray(confusablePool);

      var dist = confusablePool.slice(0, dCount);
      dist.forEach(function (c) { used[c] = true; });

      var fallbackAlpha = "etaoinshrdlcumwfgypbvkjxqz";
      for (var k = 0; k < fallbackAlpha.length && dist.length < dCount; k++) {
        var fc = fallbackAlpha.charAt(k);
        if (!used[fc]) { used[fc] = true; dist.push(fc); }
      }

      var all = shuffleArray(req.concat(dist));
      tiles = all.map(function (ch, idx) {
        return { id: "t_" + idx, ch: ch, used: false, cls: TILE_PAL[idx % TILE_PAL.length] };
      });
    }

    return {
      wordId: w.id,
      word: w,
      isGolden: isGolden,
      keyboardMode: keyboardMode,
      slots: slots,
      tiles: tiles,
      maxAttempts: 3,
      attemptsLeft: 3,
      hintUsed: false,
      solved: false,
      failed: false
    };
  }

  function renderSpellingStage(w) {
    var stage = document.getElementById("stage-spelling");
    stage.classList.remove("hidden");
    var isGolden = w.box === 5 && (w.lv5PassCount || 0) === 1;
    document.getElementById("spell-title-badge").textContent = isGolden
      ? "👑 Lv.5 黃金畢業拼字複試（通過→30天永久精通）"
      : "👑 Lv.4 升 Lv.5 終極拼字畢業考（通過→14天後複試）";
    document.getElementById("spell-cat-badge").textContent = w.week;
    document.getElementById("spell-zh-text").textContent = w.zh;
    var lb = document.getElementById("spell-leech-badge");
    if (lb) lb.classList.toggle("hidden", (w.lapseCount || 0) < 3);

    var isNew = !state.spelling || state.spelling.wordId !== w.id;
    if (isNew) {
      state.spelling = buildSpellingData(w);
      var picSlot = document.getElementById("spell-picture-slot");
      picSlot.innerHTML = "";
      var art = createArtNode(w, false);
      art.style.maxWidth = "200px";
      art.style.height = "140px";
      picSlot.appendChild(art);
      document.getElementById("spell-result-banner").classList.add("hidden");
      document.getElementById("spell-demote-wrap").classList.remove("hidden");
      speak(w.en, 0.9);
    }

    var subEl = document.getElementById("spell-prompt-subtitle");
    var capEl = document.getElementById("spell-slots-caption");
    var clearBtn = document.getElementById("spell-btn-clear");
    if (state.spelling.keyboardMode) {
      if (subEl) subEl.textContent = "⌨️ 黃金複試盲打關卡：請聽發音並看中文，用鍵盤拼出完整單字！";
      if (capEl) capEl.textContent = "點擊已填入的字母格可清除，拼好後請按「✨ 送出檢查」（支援實體鍵盤輸入）";
      if (clearBtn) clearBtn.textContent = "🧹 全部清空";
    } else {
      if (subEl) subEl.textContent = "請聽發音並看中文，點選字母積木拼出單字（含相似音干擾字）：";
      if (capEl) capEl.textContent = "點擊已填入的字母格可退回，拼好後請按「✨ 送出檢查」";
      if (clearBtn) clearBtn.textContent = "🔄 全部重排";
    }

    renderSpellingBoard();
  }

  function getSlotDisplayChar(s, sl) {
    if (s.keyboardMode) return sl.typedChar;
    var tile = sl.tileId ? s.tiles.find(function (t) { return t.id === sl.tileId; }) : null;
    return tile ? tile.ch : null;
  }

  function renderSpellingBoard() {
    var s = state.spelling;
    if (!s) return;

    var heartsBar = document.getElementById("spell-hearts-bar");
    if (heartsBar) {
      var hearts = "";
      for (var h = 0; h < s.maxAttempts; h++) {
        hearts += h < s.attemptsLeft ? "❤️" : "💔";
      }
      heartsBar.textContent = s.failed
        ? hearts + " 機會已用完，請看正確拼法"
        : hearts + " 剩餘 " + s.attemptsLeft + " / " + s.maxAttempts + " 次機會";
    }

    var hintBox = document.getElementById("spell-hint-syllable-box");
    if (hintBox) {
      if (s.hintUsed || s.solved || s.failed) {
        var w = s.word;
        hintBox.textContent = "💡 音節線索：" + (w.syllables || autoSyl(w.en));
        hintBox.classList.remove("hidden");
      } else {
        hintBox.classList.add("hidden");
      }
    }

    var locked = s.solved || s.failed;
    var hintBtn = document.getElementById("spell-btn-hint");
    if (hintBtn) {
      hintBtn.disabled = locked || s.hintUsed;
      hintBtn.textContent = s.hintUsed ? "💡 已用提示 (0/1)" : "💡 提示一字 (1/1)";
      hintBtn.classList.toggle("opacity-45", locked || s.hintUsed);
    }

    var controlsPanel = document.getElementById("spell-controls-panel");
    if (controlsPanel) {
      controlsPanel.classList.toggle("hidden", locked);
    }

    document.getElementById("spell-slots-container").innerHTML = s.slots.map(function (sl, i) {
      if (sl.fixed) {
        return "<span class=\"px-1 text-xl font-black text-slate-600\">" + (sl.exp === " " ? "&nbsp;&nbsp;" : esc(sl.exp)) + "</span>";
      }
      if (s.failed) {
        return "<div class=\"letter-slot bg-emerald-50 border-2 border-emerald-500 text-emerald-800\">" + esc(sl.exp) + "</div>";
      }
      var ch = getSlotDisplayChar(s, sl);
      if (ch) {
        var st = s.solved
          ? "bg-emerald-100 border-2 border-emerald-500 text-emerald-900"
          : "bg-indigo-100 border-2 border-indigo-500 text-indigo-900";
        return "<button type=\"button\" data-action=\"spellRemove\" data-idx=\"" + i + "\" " + (locked ? "disabled" : "") + " class=\"letter-slot jelly-btn " + st + "\">" + esc(ch) + "</button>";
      }
      return "<div class=\"letter-slot bg-slate-100 border-2 border-dashed border-slate-400 text-slate-300\">_</div>";
    }).join("");

    var tilesContainer = document.getElementById("spell-tiles-container");
    if (s.keyboardMode) {
      tilesContainer.className = "flex flex-col items-center gap-1.5 w-full";
      tilesContainer.innerHTML = QWERTY_ROWS.map(function (row) {
        return "<div class=\"kbd-row\">" + row.split("").map(function (ch) {
          return "<button type=\"button\" data-action=\"spellKeyPick\" data-ch=\"" + ch + "\" " + (locked ? "disabled" : "") + " class=\"kbd-key jelly-btn uppercase\">" + ch + "</button>";
        }).join("") + "</div>";
      }).join("");
    } else {
      tilesContainer.className = "flex flex-wrap items-center justify-center gap-2";
      tilesContainer.innerHTML = s.tiles.map(function (t) {
        if (t.used || locked) {
          return "<button type=\"button\" disabled class=\"letter-tile border-2 border-slate-200 bg-slate-200 text-slate-400 opacity-35\">" + esc(t.ch) + "</button>";
        }
        return "<button type=\"button\" data-action=\"spellPick\" data-tid=\"" + esc(t.id) + "\" class=\"letter-tile jelly-btn border-2 " + t.cls + "\">" + esc(t.ch) + "</button>";
      }).join("");
    }
  }

  function handleSpellVerify() {
    var s = state.spelling;
    var cur = getCurrentQueueItem();
    if (!s || !cur || s.solved || s.failed) return;
    var w = cur.word;
    var banner = document.getElementById("spell-result-banner");

    var hasEmpty = s.slots.some(function (sl) {
      return !sl.fixed && !getSlotDisplayChar(s, sl);
    });
    if (hasEmpty) {
      banner.className = "w-full max-w-xl rounded-2xl p-3 text-center bg-amber-100 border-2 border-amber-300 text-amber-900 text-xs font-black";
      banner.textContent = "還有空格還沒填完喔！";
      banner.classList.remove("hidden");
      return;
    }

    var wrongCount = 0;
    s.slots.forEach(function (sl) {
      if (sl.fixed) return;
      var ch = getSlotDisplayChar(s, sl);
      if (!ch || ch.toLowerCase() !== sl.exp.toLowerCase()) wrongCount++;
    });

    if (wrongCount > 0) {
      playTone("wrong");
      s.attemptsLeft = Math.max(0, s.attemptsLeft - 1);
      var box = document.getElementById("spell-slots-box");
      box.classList.remove("shake-wrong"); void box.offsetWidth; box.classList.add("shake-wrong");

      if (s.attemptsLeft > 0) {
        renderSpellingBoard();
        speak(w.en, 0.78);
        banner.className = "w-full max-w-xl rounded-2xl p-3 text-center bg-rose-50 border-2 border-rose-300 text-rose-800 text-xs sm:text-sm font-black";
        banner.textContent = "有 " + wrongCount + " 個字母位置不對！請再聽一次發音檢查整串拼字（剩餘 " + s.attemptsLeft + " 次機會）";
        banner.classList.remove("hidden");
        return;
      }

      // 3 attempts exhausted: reveal answer + soft lapse
      s.failed = true;
      applySoftLapse(w);
      saveState();
      renderSpellingBoard();
      document.getElementById("spell-demote-wrap").classList.add("hidden");
      speak(w.en, 0.75);
      banner.className = "w-full max-w-xl rounded-3xl p-4 text-center bg-rose-50 border-2 border-rose-300 text-rose-950 space-y-2 shadow-md";
      banner.innerHTML =
        "<div class=\"text-base sm:text-lg font-black text-rose-700\">💔 3 次機會用完囉！先記住正確拼法，等一下再練一次：</div>" +
        "<div class=\"text-lg sm:text-xl font-black text-indigo-800\">" + esc(w.en) + " <span class=\"text-sm text-amber-700\">[" + esc(w.syllables) + "]</span> — " + esc(w.zh) + "</div>" +
        "<div class=\"text-xs font-bold text-slate-600\">" + esc(w.exEn) + "（" + esc(w.exZh) + "）</div>" +
        "<button type=\"button\" data-action=\"spellFailNext\" class=\"jelly-btn bg-rose-500 hover:bg-rose-600 text-white font-black text-sm sm:text-base px-6 py-2.5 rounded-2xl border-b-4 border-rose-700 shadow\">💪 記住了！隔幾題再練一次</button>";
      banner.classList.remove("hidden");
      return;
    }

    s.solved = true;
    var wasLapsed = Boolean(state.sessionLapsedIds[w.id]);
    var usedRetryOrHint = s.hintUsed || s.attemptsLeft < s.maxAttempts;
    playTone(usedRetryOrHint ? "success" : "fanfare");

    var msg = "";
    if (wasLapsed) {
      w.box = 1;
      w.nextReview = Date.now() + 1 * DAY_MS;
      msg = "🎉 拼對了！（本輪剛忘過，先穩固 Lv.1 明天驗收）";
    } else if (usedRetryOrHint) {
      var reason = s.hintUsed && s.attemptsLeft < s.maxAttempts ? "使用提示且有修正過" : s.hintUsed ? "使用過提示" : "修正試錯才拼對";
      if (s.isGolden) {
        w.box = 5;
        w.lv5PassCount = 1;
        w.nextReview = Date.now() + 3 * DAY_MS;
        msg = "🌟 拼對了！因為本題有" + reason + "，3 天後再來一次無提示複試喔！";
      } else {
        w.box = 4;
        w.nextReview = Date.now() + 2 * DAY_MS;
        msg = "🌟 拼對了！因為本題有" + reason + "，2 天後再一次一次拼對就升 Lv.5！";
      }
    } else if (s.isGolden) {
      w.lv5PassCount = 2;
      w.nextReview = Date.now() + 30 * DAY_MS;
      msg = "👑 一次完美通過！黃金盲打複試成功，晉升 30 天永久精通！";
    } else {
      w.box = 5;
      w.lv5PassCount = 1;
      w.nextReview = Date.now() + 14 * DAY_MS;
      msg = "🎉 一次拼對！完美晉升 Lv.5（14 天後全鍵盤黃金複試）";
    }
    saveState();
    renderSpellingBoard();
    document.getElementById("spell-demote-wrap").classList.add("hidden");
    banner.className = "w-full max-w-xl rounded-3xl p-4 text-center bg-emerald-50 border-2 border-emerald-400 text-emerald-950 space-y-2 shadow-lg";
    banner.innerHTML =
      "<div class=\"text-base sm:text-lg font-black text-emerald-700\">" + msg + "</div>" +
      "<div class=\"text-base font-black text-indigo-800\">" + esc(w.en) + " [" + esc(w.syllables) + "] — " + esc(w.zh) + "</div>" +
      "<button type=\"button\" data-action=\"spellNext\" class=\"jelly-btn bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-black text-base px-7 py-3 rounded-2xl border-b-4 border-emerald-800 shadow\">🏆 領取皇冠，下一題 ➔</button>";
    banner.classList.remove("hidden");
  }

  // ============================================================
  // BACKUP / RESTORE & PARENT DASHBOARD
  // ============================================================
  function handleQuickSave() {
    saveState();
    var data = JSON.stringify({ app: "MagicVocabIsland", version: 8, exportedAt: new Date().toISOString(), sessionCap: state.sessionCap, antiSpamMs: state.antiSpamMs, words: state.words }, null, 2);
    try {
      var blob = new Blob([data], { type: "application/json" });
      var url = URL.createObjectURL(blob);
      var d = new Date();
      var stamp = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
      var a = document.createElement("a");
      a.href = url; a.download = "magic_island_backup_" + stamp + ".json";
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    } catch (e) {}

    // Compact base64 save code to clipboard
    try {
      var slim = state.words.map(function (w) { return [w.id, w.week, w.en, w.zh, w.box, w.nextReview, w.lapseCount || 0, w.lv5PassCount || 0]; });
      var code = "MISLAND2:" + btoa(unescape(encodeURIComponent(JSON.stringify({ v: 8, s: slim }))));
      var ta = document.createElement("textarea");
      ta.value = code; ta.style.cssText = "position:fixed;opacity:0;";
      document.body.appendChild(ta); ta.select(); document.execCommand("copy"); document.body.removeChild(ta);
    } catch (e) {}

    var lv5 = state.words.filter(function (w) { return w.box >= 5; }).length;
    showToast("✅ 已下載備份檔並複製存檔碼！（👑 Lv.5 已精通 " + lv5 + " 字）");
  }

  function restoreParsed(parsed) {
    if (parsed && Array.isArray(parsed.words)) {
      state.words = mergeWithDefaults(parsed.words);
    } else if (parsed && Array.isArray(parsed.s)) {
      var rec = parsed.s.map(function (r) {
        return { id: r[0], week: r[1], en: r[2], zh: r[3], box: r[4], nextReview: r[5], lapseCount: r[6] || 0, lv5PassCount: r[7] || 0 };
      });
      state.words = mergeWithDefaults(rec);
    } else {
      throw new Error("bad format");
    }
    saveState();
    buildRoundQueue();
    renderAll();
  }

  function renderParentDashboard() {
    var now = Date.now();
    var c0 = 0, c12 = 0, c3 = 0, c4 = 0, c5 = 0, cLeech = 0;
    state.words.forEach(function (w) {
      if (w.box === 0) c0++;
      else if (w.box <= 2) c12++;
      else if (w.box === 3) c3++;
      else if (w.box === 4) c4++;
      else c5++;
      if ((w.lapseCount || 0) >= 3) cLeech++;
    });

    document.getElementById("parent-stats").innerHTML =
      "<span class=\"bg-slate-100 text-slate-800 px-2.5 py-1 rounded-full\">總計 " + state.words.length + " 字</span>" +
      "<span class=\"bg-amber-100 text-amber-800 px-2.5 py-1 rounded-full\">Lv.0 新字 " + c0 + "</span>" +
      "<span class=\"bg-sky-100 text-sky-800 px-2.5 py-1 rounded-full\">Lv.1–2 認讀/聽辨 " + c12 + "</span>" +
      "<span class=\"bg-purple-100 text-purple-800 px-2.5 py-1 rounded-full\">Lv.3 挖空 " + c3 + "</span>" +
      "<span class=\"bg-orange-100 text-orange-800 px-2.5 py-1 rounded-full\">Lv.4 拼字 " + c4 + "</span>" +
      "<span class=\"bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-full\">👑 Lv.5 精通 " + c5 + "</span>" +
      "<span class=\"bg-rose-100 text-rose-700 px-2.5 py-1 rounded-full\">🔥 魔王字 " + cLeech + "</span>";

    document.getElementById("setting-session-cap").value = String(state.sessionCap);
    document.getElementById("setting-antispam").value = String(state.antiSpamMs);
    var lv5Sel = document.getElementById("setting-lv5-keyboard");
    if (lv5Sel) lv5Sel.value = state.lv5KeyboardMode ? "1" : "0";

    var addCat = document.getElementById("add-cat");
    if (addCat && addCat.options.length === 0) {
      addCat.innerHTML = CATEGORIES.filter(function (c) { return c.id !== "all" && c.id !== "__leech__"; })
        .map(function (c) { return "<option value=\"" + esc(c.id) + "\">" + esc(c.label) + "</option>"; }).join("");
    }

    var kw = (document.getElementById("parent-search").value || "").trim().toLowerCase();
    var list = state.words.filter(function (w) {
      if (state.parentFilter === "leech" && (w.lapseCount || 0) < 3) return false;
      if (state.parentFilter === "due" && w.box !== 0 && (w.nextReview || 0) > now) return false;
      if (state.parentFilter === "0-1" && w.box > 1) return false;
      if (state.parentFilter === "2-3" && (w.box < 2 || w.box > 3)) return false;
      if (state.parentFilter === "4-5" && w.box < 4) return false;
      if (!kw) return true;
      return w.en.toLowerCase().indexOf(kw) !== -1 || w.zh.indexOf(kw) !== -1 || w.week.toLowerCase().indexOf(kw) !== -1;
    });

    document.getElementById("parent-tbody").innerHTML = list.map(function (w) {
      var leechTag = (w.lapseCount || 0) >= 3 ? " <span class=\"text-rose-600\">🔥" + w.lapseCount + "</span>" : (w.lapseCount ? " <span class=\"text-slate-400\">錯" + w.lapseCount + "</span>" : "");
      var lvLabel = w.box >= 5 ? ("👑 Lv.5(" + ((w.lv5PassCount || 0) >= 2 ? "30天" : "14天") + ")") : ("Lv." + w.box);
      var nextStr = w.box === 0 || (w.nextReview || 0) <= now ? "<span class=\"text-amber-600\">今天到期</span>" : new Date(w.nextReview).toLocaleDateString("zh-TW", { month: "numeric", day: "numeric" });
      return "<tr class=\"hover:bg-slate-50\">" +
        "<td class=\"py-2 px-2.5\"><div class=\"font-black text-slate-900\">" + esc(w.en) + " <span class=\"text-slate-500 font-bold\">" + esc(w.zh) + "</span></div><div class=\"text-[10px] text-slate-400\">" + esc(w.week) + "</div></td>" +
        "<td class=\"py-2 px-2 whitespace-nowrap\">" + lvLabel + leechTag + "</td>" +
        "<td class=\"py-2 px-2 whitespace-nowrap\">" + nextStr + "</td>" +
        "<td class=\"py-2 px-2.5 text-right whitespace-nowrap space-x-1\">" +
          "<button type=\"button\" data-action=\"jumpTest\" data-id=\"" + esc(w.id) + "\" data-lv=\"0\" class=\"jelly-btn bg-amber-100 text-amber-900 px-1.5 py-1 rounded-lg font-black\">重練</button>" +
          "<button type=\"button\" data-action=\"jumpTest\" data-id=\"" + esc(w.id) + "\" data-lv=\"2\" class=\"jelly-btn bg-sky-100 text-sky-900 px-1.5 py-1 rounded-lg font-black\">🎧 測Lv.2</button>" +
          "<button type=\"button\" data-action=\"jumpTest\" data-id=\"" + esc(w.id) + "\" data-lv=\"3\" class=\"jelly-btn bg-purple-100 text-purple-900 px-1.5 py-1 rounded-lg font-black\">🧩 測Lv.3</button>" +
          "<button type=\"button\" data-action=\"jumpTest\" data-id=\"" + esc(w.id) + "\" data-lv=\"4\" class=\"jelly-btn bg-emerald-100 text-emerald-900 px-1.5 py-1 rounded-lg font-black\">👑 測Lv.4</button>" +
          "<button type=\"button\" data-action=\"jumpTest\" data-id=\"" + esc(w.id) + "\" data-lv=\"5\" class=\"jelly-btn bg-amber-100 text-amber-900 px-1.5 py-1 rounded-lg font-black\">🏆 測Lv.5</button>" +
        "</td></tr>";
    }).join("");
  }

  function renderAll() {
    renderCategoryBar();
    renderStage();
  }

  // ============================================================
  // GLOBAL EVENT DELEGATION ([data-action])
  // ============================================================
  var ACTIONS = {
    quickSave: handleQuickSave,
    closeToast: function () { document.getElementById("toast-banner").classList.add("hidden"); },
    openQuickRestore: function () {
      document.getElementById("restore-feedback").classList.add("hidden");
      document.getElementById("input-restore-code").value = "";
      document.getElementById("modal-restore").classList.remove("hidden");
    },
    closeQuickRestore: function () { document.getElementById("modal-restore").classList.add("hidden"); },
    applyRestoreCode: function () {
      var raw = (document.getElementById("input-restore-code").value || "").trim();
      var fb = document.getElementById("restore-feedback");
      try {
        var jsonStr = raw.indexOf("MISLAND2:") === 0 ? decodeURIComponent(escape(atob(raw.slice(9)))) :
          raw.indexOf("MISLAND1:") === 0 ? decodeURIComponent(escape(atob(raw.slice(9)))) : raw;
        restoreParsed(JSON.parse(jsonStr));
        document.getElementById("modal-restore").classList.add("hidden");
        showToast("✅ 已成功還原學習進度！");
      } catch (e) {
        fb.textContent = "存檔碼格式錯誤，請確認有完整複製。";
        fb.classList.remove("hidden");
      }
    },
    openMathGate: function () {
      var a = Math.floor(Math.random() * 6) + 4;
      var b = Math.floor(Math.random() * 6) + 4;
      state.mathAnswer = a * b;
      document.getElementById("math-q-text").textContent = a + " × " + b + " = ?";
      document.getElementById("math-input").value = "";
      document.getElementById("math-err").classList.add("hidden");
      document.getElementById("modal-math").classList.remove("hidden");
    },
    closeMathGate: function () { document.getElementById("modal-math").classList.add("hidden"); },
    verifyMath: function () {
      if (parseInt(document.getElementById("math-input").value, 10) === state.mathAnswer) {
        document.getElementById("modal-math").classList.add("hidden");
        renderParentDashboard();
        document.getElementById("modal-parent").classList.remove("hidden");
      } else {
        document.getElementById("math-err").classList.remove("hidden");
      }
    },
    closeParent: function () {
      document.getElementById("modal-parent").classList.add("hidden");
      buildRoundQueue();
      renderAll();
    },
    selectCat: function (el) {
      state.selectedCategory = el.getAttribute("data-cat") || "all";
      saveState();
      buildRoundQueue();
      renderAll();
    },
    toggleMode: function () {
      state.mode = state.mode === "en-to-pic" ? "pic-to-en" : "en-to-pic";
      state.isFlipped = false;
      saveState();
      renderStage();
    },
    speakWordNormal: function () { var c = getCurrentQueueItem(); if (c) speak(c.word.en, 0.9); },
    speakWordSlow: function () { var c = getCurrentQueueItem(); if (c) speak(c.word.en, 0.6); },
    speakSentenceNormal: function () { var c = getCurrentQueueItem(); if (c) speak(c.word.exEn, 0.9); },
    speakSentenceSlow: function () { var c = getCurrentQueueItem(); if (c) speak(c.word.exEn, 0.6); },
    flipCard: function () {
      var c = getCurrentQueueItem();
      if (!c) return;
      state.isFlipped = true;
      renderStage();
      speak(c.word.en, 0.9);
      if (!c.item.isFiller) triggerAntiSpamLock();
    },
    toggleArtStyle: function () {
      state.preferPhoto = !state.preferPhoto;
      saveState();
      var c = getCurrentQueueItem();
      if (c && state.isFlipped) loadBackPicture(c.word);
    },
    rateCard: function (el) { handleRateFlipCard(el.getAttribute("data-rating")); },
    finishFillerCard: function () {
      state.queue.shift();
      state.isFlipped = false;
      renderAll();
    },
    lv2Pick: function (el) { handleLv2Pick(el.getAttribute("data-opt-id")); },
    lv2Forgot: handleLv2Forgot,
    lv2Next: function (el) { handleLv2Next(el.getAttribute("data-passed") === "1"); },
    lv3Pick: function (el) { handleLv3Pick(el.getAttribute("data-chunk")); },
    lv3Next: function () {
      state.queue.shift();
      state.roundDone++;
      state.lv3Data = null;
      renderAll();
    },
    lv3FailNext: function () {
      var c = getCurrentQueueItem();
      if (c) requeueWithSpacing(c.word.id);
      state.lv3Data = null;
      saveState();
      renderAll();
    },
    lv3SoftFail: function () {
      var c = getCurrentQueueItem();
      if (!c) return;
      playTone("wrong");
      applySoftLapse(c.word);
      requeueWithSpacing(c.word.id);
      state.lv3Data = null;
      saveState();
      renderAll();
    },
    spellPick: function (el) {
      var s = state.spelling;
      if (!s || s.solved || s.failed || s.keyboardMode) return;
      var t = s.tiles.find(function (x) { return x.id === el.getAttribute("data-tid") && !x.used; });
      var sl = s.slots.find(function (x) { return !x.fixed && !x.tileId; });
      if (!t || !sl) return;
      t.used = true; sl.tileId = t.id;
      playTone("pop");
      renderSpellingBoard();
    },
    spellKeyPick: function (el) {
      var s = state.spelling;
      if (!s || s.solved || s.failed || !s.keyboardMode) return;
      var ch = el.getAttribute("data-ch");
      var sl = s.slots.find(function (x) { return !x.fixed && !x.typedChar; });
      if (!ch || !sl) return;
      sl.typedChar = /[A-Z]/.test(sl.exp) ? ch.toUpperCase() : ch.toLowerCase();
      playTone("pop");
      renderSpellingBoard();
    },
    spellRemove: function (el) {
      var s = state.spelling;
      if (!s || s.solved || s.failed) return;
      var sl = s.slots[parseInt(el.getAttribute("data-idx"), 10)];
      if (!sl || sl.fixed) return;
      if (s.keyboardMode) {
        if (!sl.typedChar) return;
        sl.typedChar = null;
      } else {
        if (!sl.tileId) return;
        var t = s.tiles.find(function (x) { return x.id === sl.tileId; });
        if (t) t.used = false;
        sl.tileId = null;
      }
      renderSpellingBoard();
    },
    spellBackspace: function () {
      var s = state.spelling;
      if (!s || s.solved || s.failed) return;
      for (var i = s.slots.length - 1; i >= 0; i--) {
        if (s.slots[i].fixed) continue;
        if (s.keyboardMode && s.slots[i].typedChar) {
          s.slots[i].typedChar = null;
          renderSpellingBoard();
          return;
        }
        if (!s.keyboardMode && s.slots[i].tileId) {
          var t = s.tiles.find(function (x) { return x.id === s.slots[i].tileId; });
          if (t) t.used = false;
          s.slots[i].tileId = null;
          renderSpellingBoard();
          return;
        }
      }
    },
    spellClear: function () {
      var s = state.spelling;
      if (!s || s.solved || s.failed) return;
      s.slots.forEach(function (sl) { if (!sl.fixed) { sl.tileId = null; sl.typedChar = null; } });
      s.tiles.forEach(function (t) { t.used = false; });
      document.getElementById("spell-result-banner").classList.add("hidden");
      renderSpellingBoard();
    },
    spellHint: function () {
      var s = state.spelling;
      if (!s || s.solved || s.failed || s.hintUsed) return;
      var targetSlot = s.slots.find(function (sl) {
        if (sl.fixed) return false;
        var curCh = getSlotDisplayChar(s, sl);
        return !curCh || curCh.toLowerCase() !== sl.exp.toLowerCase();
      });
      if (!targetSlot) return;

      s.hintUsed = true;
      if (s.keyboardMode) {
        targetSlot.typedChar = targetSlot.exp;
        playTone("pop");
        renderSpellingBoard();
        return;
      }

      if (targetSlot.tileId) {
        var oldT = s.tiles.find(function (x) { return x.id === targetSlot.tileId; });
        if (oldT) oldT.used = false;
        targetSlot.tileId = null;
      }
      var match = s.tiles.find(function (t) { return !t.used && t.ch.toLowerCase() === targetSlot.exp.toLowerCase(); });
      if (!match) {
        var donorSlot = s.slots.find(function (sl) {
          if (sl.fixed || sl === targetSlot || !sl.tileId) return false;
          var dt = s.tiles.find(function (x) { return x.id === sl.tileId; });
          return dt && dt.ch.toLowerCase() === targetSlot.exp.toLowerCase() && dt.ch.toLowerCase() !== sl.exp.toLowerCase();
        });
        if (donorSlot) {
          match = s.tiles.find(function (x) { return x.id === donorSlot.tileId; });
          donorSlot.tileId = null;
          if (match) match.used = false;
        }
      }
      if (match) {
        match.used = true;
        targetSlot.tileId = match.id;
      }
      playTone("pop");
      renderSpellingBoard();
    },
    spellVerify: handleSpellVerify,
    spellNext: function () {
      state.queue.shift();
      state.roundDone++;
      state.spelling = null;
      renderAll();
    },
    spellFailNext: function () {
      var c = getCurrentQueueItem();
      if (c) requeueWithSpacing(c.word.id);
      state.spelling = null;
      saveState();
      renderAll();
    },
    spellSoftFail: function () {
      var c = getCurrentQueueItem();
      if (!c) return;
      playTone("wrong");
      applySoftLapse(c.word);
      requeueWithSpacing(c.word.id);
      state.spelling = null;
      saveState();
      renderAll();
    },
    addTenMore: function () { buildRoundQueue(10, false); renderAll(); },
    practiceAhead: function () { buildRoundQueue(state.sessionCap, true); renderAll(); },
    parentFilter: function (el) {
      state.parentFilter = el.getAttribute("data-filter") || "all";
      document.querySelectorAll(".pfilter-btn").forEach(function (b) {
        var active = b.getAttribute("data-filter") === state.parentFilter;
        b.className = active
          ? "pfilter-btn jelly-btn bg-indigo-600 text-white px-2.5 py-1.5 rounded-xl text-xs font-black"
          : "pfilter-btn jelly-btn bg-slate-100 text-slate-700 px-2.5 py-1.5 rounded-xl text-xs font-black";
      });
      renderParentDashboard();
    },
    jumpTest: function (el) {
      var id = el.getAttribute("data-id");
      var lv = parseInt(el.getAttribute("data-lv"), 10);
      var w = state.words.find(function (x) { return x.id === id; });
      if (!w) return;
      w.box = lv;
      w.nextReview = Date.now();
      if (lv === 0) { w.lapseCount = 0; w.lv5PassCount = 0; }
      else if (lv === 5) { w.lv5PassCount = 1; }
      saveState();
      document.getElementById("modal-parent").classList.add("hidden");
      state.queue = [{ id: w.id, isFiller: false }].concat(state.queue.filter(function (q) { return q.id !== w.id; }));
      state.roundTotal = Math.max(state.roundTotal, state.queue.length);
      state.isFlipped = false; state.lv2Data = null; state.lv3Data = null; state.spelling = null;
      renderAll();
    },
    addCustomWord: function () {
      var en = (document.getElementById("add-en").value || "").trim();
      var zh = (document.getElementById("add-zh").value || "").trim();
      var syl = (document.getElementById("add-syl").value || "").trim() || autoSyl(en);
      var cat = document.getElementById("add-cat").value || "12/7";
      var fb = document.getElementById("add-feedback");
      if (!en || !zh) { fb.textContent = "請填寫英文與中文！"; return; }
      state.words.unshift({
        id: "cust_" + Date.now(), week: cat, en: en, zh: zh, syllables: syl,
        exEn: "I can say \"" + en + "\".", exZh: "我會唸「" + en + "（" + zh + "）」。",
        art: "2b50", box: 0, lv5PassCount: 0, lapseCount: 0, nextReview: Date.now()
      });
      saveState();
      document.getElementById("add-en").value = "";
      document.getElementById("add-zh").value = "";
      document.getElementById("add-syl").value = "";
      fb.textContent = "已新增「" + en + "」！";
      renderParentDashboard();
    }
  };

  document.addEventListener("click", function (e) {
    var btn = e.target && e.target.closest ? e.target.closest("[data-action]") : null;
    if (!btn || btn.disabled) return;
    var act = btn.getAttribute("data-action");
    if (ACTIONS[act]) {
      e.preventDefault();
      ACTIONS[act](btn);
    }
  });

  document.getElementById("input-restore-file").addEventListener("change", function (e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function (ev) {
      try {
        restoreParsed(JSON.parse(String(ev.target.result || "")));
        document.getElementById("modal-restore").classList.add("hidden");
        showToast("✅ 已成功從備份檔還原學習進度！");
      } catch (err) {
        var fb = document.getElementById("restore-feedback");
        fb.textContent = "備份檔格式不正確！";
        fb.classList.remove("hidden");
      }
      e.target.value = "";
    };
    reader.readAsText(file);
  });

  document.getElementById("setting-session-cap").addEventListener("change", function (e) {
    state.sessionCap = parseInt(e.target.value, 10) || 20;
    saveState();
  });

  document.getElementById("setting-antispam").addEventListener("change", function (e) {
    state.antiSpamMs = parseInt(e.target.value, 10) || 0;
    saveState();
  });

  var lv5KbEl = document.getElementById("setting-lv5-keyboard");
  if (lv5KbEl) {
    lv5KbEl.addEventListener("change", function (e) {
      state.lv5KeyboardMode = e.target.value !== "0";
      state.spelling = null;
      saveState();
    });
  }

  document.addEventListener("keydown", function (e) {
    var stage = document.getElementById("stage-spelling");
    if (!stage || stage.classList.contains("hidden")) return;
    if (!document.getElementById("modal-restore").classList.contains("hidden") ||
        !document.getElementById("modal-math").classList.contains("hidden") ||
        !document.getElementById("modal-parent").classList.contains("hidden")) return;
    var tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : "";
    if (tag === "input" || tag === "textarea" || tag === "select") return;
    var s = state.spelling;
    if (!s || s.solved || s.failed) return;

    if (e.key === "Backspace") {
      e.preventDefault();
      ACTIONS.spellBackspace();
    } else if (e.key === "Enter") {
      e.preventDefault();
      ACTIONS.spellVerify();
    } else if (/^[a-zA-Z]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      var lower = e.key.toLowerCase();
      if (s.keyboardMode) {
        var sl = s.slots.find(function (x) { return !x.fixed && !x.typedChar; });
        if (sl) {
          sl.typedChar = /[A-Z]/.test(sl.exp) ? lower.toUpperCase() : lower;
          playTone("pop");
          renderSpellingBoard();
        }
      } else {
        var t = s.tiles.find(function (x) { return !x.used && x.ch.toLowerCase() === lower; });
        var slTile = s.slots.find(function (x) { return !x.fixed && !x.tileId; });
        if (t && slTile) {
          t.used = true; slTile.tileId = t.id;
          playTone("pop");
          renderSpellingBoard();
        }
      }
    }
  });

  document.getElementById("parent-search").addEventListener("input", renderParentDashboard);
  document.getElementById("math-input").addEventListener("keydown", function (e) {
    if (e.key === "Enter") ACTIONS.verifyMath();
  });

  // PWA Service Worker registration (http/https only)
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("./sw.js").catch(function () {});
    });
  }

  loadState();
  buildRoundQueue();
  renderAll();
})();
