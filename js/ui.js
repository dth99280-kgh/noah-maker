/* =========================================================
   NOAH MAKER — 화면 렌더링 (v0.2)
   ========================================================= */
(function (global) {
  'use strict';

  var D = global.NM_DATA;
  var G = global.NM_GAME;
  var B = D.BALANCE;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function statName(k) {
    for (var i = 0; i < D.STATS.length; i++) if (D.STATS[i].key === k) return D.STATS[i].name;
    return k;
  }
  function pct(v) { return Math.round(v * 100); }
  function n1(v) { return Math.round(v * 10) / 10; }

  /* v0.9.7 — 저장 슬롯 3개: 저장 시각 YYYY.MM.DD HH:MM · 연차·주차 표기 */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function formatSlotTime(at) {
    var n = Number(at);
    if (!n || !isFinite(n)) return '';
    var d = new Date(n);
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '.' + pad2(d.getMonth() + 1) + '.' + pad2(d.getDate()) +
      ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function slotDateLabel(week, loop) {
    var w = Math.min(144, Math.max(1, parseInt(week, 10) || 1));
    var d = G.dateOf(w);
    return (loop >= 2 ? loop + '회차 · ' : '') + d.year + '년차 · ' + d.month + '월 ' + d.weekOfMonth + '주';
  }
  function slotDateText(info) {
    if (!info) return '';
    return slotDateLabel(info.week, info.loop) + (info.ending ? ' · 졸업' : '');
  }

  /* v0.7.2 — 꿈 보드: 부족한 조건마다 올리는 방법 한 줄과 바로가기 화면 */
  var NEED_GUIDE = {
    intel:      { hint: '학문 공부 (지능·도덕성)', jump: 'schedule', kind: 'edu', label: '일정' },
    stamina:    { hint: '체육 활동·검술 훈련', jump: 'schedule', kind: 'edu', label: '일정' },
    sense:      { hint: '음악 레슨·미술 교실', jump: 'schedule', kind: 'edu', label: '일정' },
    creativity: { hint: '미술 교실·요리 교실', jump: 'schedule', kind: 'edu', label: '일정' },
    charm:      { hint: '무용 교실·꽃집 알바', jump: 'schedule', kind: 'edu', label: '일정' },
    morality:   { hint: '예절 수업·학문·도서관 알바', jump: 'schedule', kind: 'edu', label: '일정' },
    social:     { hint: '카페 알바·나들이', jump: 'schedule', kind: 'job', label: '일정' },
    confidence: { hint: '검술 훈련·체육 활동', jump: 'schedule', kind: 'edu', label: '일정' },
    happiness:  { hint: '푹 쉬기·나들이·선물', jump: 'schedule', kind: 'rest', label: '일정' },
    affection:  { hint: '교감 대화·선물', jump: 'care', label: '교감' },
    rep:        { hint: '알바(12까지)·축제·대회', jump: 'map', label: '지도' },
    npcMax:     { hint: '지역 외출 뒤 대화·선물', jump: 'map', label: '지도' },
    outings:    { hint: '지도에서 지역 외출', jump: 'map', label: '지도' },
    festivals:  { hint: '축제·대회 참가', jump: 'map', label: '지도' }
  };

  var ICONS = {
    food: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3v8a2 2 0 0 0 4 0V3M8 11v10M16 3c-1.6 1.2-2 3-2 5s.4 3.8 2 5v8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
    medicine: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="8" width="17" height="8" rx="4" transform="rotate(-45 12 12)" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M9 9l6 6" stroke="currentColor" stroke-width="1.7"/></svg>',
    gift: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h16v11H4V9ZM12 9v11M3 5.5h18V9H3V5.5Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M12 5.5C10 5.5 8 4.8 8 3.4 8 2.4 9 2 9.8 2.4c1 .5 2.2 2 2.2 3.1Zm0 0c2 0 4-.7 4-2.1 0-1-1-1.4-1.8-1-1 .5-2.2 2-2.2 3.1Z" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
    room: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1v-8Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>'
  };

  function itemIcon(kind) {
    return '<span class="item-icon item-icon--' + kind + '">' + (ICONS[kind] || ICONS.food) + '</span>';
  }

  /* ---------- v0.4 소품 아이콘 (액세서리 · 가구) ---------- */
  var PROP_ICONS = {
    acc_beret: '<path d="M3.5 14.5c0-4.4 3.8-7.5 8.5-7.5s8.5 3.1 8.5 7.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M3 14.5h18" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M12 6.5V4.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="12" cy="4" r="1" fill="currentColor"/>',
    acc_ribbon: '<path d="M12 12 5 7v10l7-5Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 12l7-5v10l-7-5Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="12" cy="12" r="1.9" fill="currentColor"/>',
    acc_cat: '<path d="M5 20c0-4.4 3.1-7.5 7-7.5s7 3.1 7 7.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M5.5 13 4 5l5 3M18.5 13 20 5l-5 3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
    acc_flower: '<circle cx="12" cy="7.5" r="2.6" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="7.5" cy="11" r="2.6" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="16.5" cy="11" r="2.6" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="9.5" cy="16.5" r="2.6" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="14.5" cy="16.5" r="2.6" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/>',
    acc_headset: '<path d="M4.5 15v-3a7.5 7.5 0 0 1 15 0v3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><rect x="2.8" y="13.5" width="4.4" height="7" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="16.8" y="13.5" width="4.4" height="7" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.6"/>',
    acc_tiara: '<path d="M3.5 17 5 8l3.5 4L12 6l3.5 6L19 8l1.5 9Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><circle cx="12" cy="4.5" r="1.2" fill="currentColor"/>',
    rug: '<ellipse cx="12" cy="14" rx="9" ry="5" fill="none" stroke="currentColor" stroke-width="1.5"/><ellipse cx="12" cy="14" rx="5.5" ry="2.7" fill="none" stroke="currentColor" stroke-width="1.3"/>',
    lamp: '<path d="M7 11h10l-2-6H9l-2 6Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M12 11v8M8.5 20h7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
    plant: '<path d="M7.5 13h9l-1.2 7H8.7L7.5 13Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M12 13V6M12 9c-2.6 0-4.4-1.6-4.6-4 2.6-.2 4.2 1.4 4.6 4Zm0-1c2.4-.2 4-1.7 4.2-4C13.8 3.8 12.3 5.2 12 8Z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>',
    bookshelf: '<rect x="5" y="4" width="14" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5 9.5h14M5 15h14" stroke="currentColor" stroke-width="1.4"/><path d="M8 6.5v2.5M11 6.5v2.5M15 12v2.5M9 17v2.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>',
    curtain: '<path d="M4 4h16" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M6 4c0 6 .8 11 0 16M18 4c0 6-.8 11 0 16M6 4c3 2 3.4 14 0 16M18 4c-3 2-3.4 14 0 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>',
    vanity: '<ellipse cx="12" cy="8" rx="4.6" ry="4.2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5.5 13h13l-1.2 7H6.7L5.5 13Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M12 3v1.2" stroke="currentColor" stroke-width="1.4"/>',
    piano: '<rect x="3.5" y="7" width="17" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M3.5 13h17" stroke="currentColor" stroke-width="1.4"/><path d="M7 13v5M10 13v5M14 13v5M17 13v5" stroke="currentColor" stroke-width="2.2"/>',
    desk: '<path d="M4 9h16v3H4V9Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M6 12v7M18 12v7M6 16h12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M9 6.5h6v2.5H9z" fill="none" stroke="currentColor" stroke-width="1.3"/>',
    outfit: '<path d="M9 3.5 4.5 6.5 6.5 11l2-1v10h7V10l2 1 2-4.5L15 3.5 12 5 9 3.5Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>'
  };
  function propIcon(id) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (PROP_ICONS[id] || PROP_ICONS.rug) + '</svg>';
  }

  /* v0.7.1 — 액세서리 6종 · 방 가구 8종 전용 일러스트 (assets/props/{id}.jpg, 512×512) */
  var PROP_IMG_IDS = {
    acc_beret: 1, acc_ribbon: 1, acc_cat: 1, acc_flower: 1, acc_headset: 1, acc_tiara: 1,
    rug: 1, lamp: 1, plant: 1, bookshelf: 1, curtain: 1, vanity: 1, piano: 1, desk: 1
  };
  function propArtSrc(id) { return PROP_IMG_IDS[id] ? 'assets/props/' + id + '.jpg' : ''; }
  function propImg(id, cls, alt) {
    if (!PROP_IMG_IDS[id]) return propIcon(id);
    return '<img class="prop-art' + (cls ? ' ' + cls : '') + '" src="assets/props/' + id + '.jpg" alt="' +
      esc(alt || '') + '" decoding="async">';
  }

  /* =========================================================
     v0.5.2 — 액세서리를 노아 초상 위에 직접 합성
     초상 그림(384px대)의 머리 위치를 그림별로 재서,
     같은 좌표계(초상 프레임 %)에 SVG를 얹는다.
     ========================================================= */
  var ACC_ART = {
    acc_beret: '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<defs><linearGradient id="nmBeret" x1="0" y1="0" x2=".35" y2="1">' +
      '<stop offset="0" stop-color="#ffc6da"/><stop offset=".5" stop-color="#e7809f"/><stop offset="1" stop-color="#b4516f"/>' +
      '</linearGradient>' +
      '<linearGradient id="nmBeretBrim" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#f0a3bd"/><stop offset="1" stop-color="#a8486a"/></linearGradient></defs>' +
      '<ellipse cx="50" cy="76" rx="44" ry="8" fill="#a9556f" opacity=".22"/>' +
      '<path d="M10 67C10 49 28 37 50 37s40 12 40 30c0 3-18 5-40 5s-40-2-40-5Z" fill="url(#nmBeret)"/>' +
      '<path d="M11 66c4-13 19-22 39-22 8 0 15 1.4 21 3.8" fill="none" stroke="#fff3f8" stroke-width="4" stroke-linecap="round" opacity=".55"/>' +
      '<ellipse cx="50" cy="70" rx="43" ry="9" fill="url(#nmBeretBrim)"/>' +
      '<ellipse cx="50" cy="70" rx="43" ry="9" fill="none" stroke="#fff0f6" stroke-width="1.6" stroke-opacity=".7"/>' +
      '<ellipse cx="50" cy="73" rx="40" ry="5.4" fill="#8f4560" opacity=".22"/>' +
      '<path d="M50 38c0-6 2-10 6-11" stroke="#cf7894" stroke-width="3.4" fill="none" stroke-linecap="round"/>' +
      '<circle cx="58" cy="24" r="4.2" fill="#e79ab3"/></svg>',
    acc_ribbon: '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<defs><linearGradient id="nmRibbon" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="#e2b6f8"/><stop offset=".45" stop-color="#a763d8"/><stop offset="1" stop-color="#7a3fae"/>' +
      '</linearGradient></defs>' +
      '<path d="M50 50 16 30c-9 13-9 27 0 40z" fill="url(#nmRibbon)"/>' +
      '<path d="M50 50 84 30c9 13 9 27 0 40z" fill="url(#nmRibbon)"/>' +
      '<path d="M44 58 26 88l14-5 5 9 10-27z" fill="#8b4bc0"/>' +
      '<path d="M56 58 74 88l-14-5-5 9-10-27z" fill="#9d59cf"/>' +
      '<path d="M26 36c4 4 6 9 5 15" stroke="#f6e2ff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".55"/>' +
      '<path d="M74 36c-4 4-6 9-5 15" stroke="#f6e2ff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".4"/>' +
      '<circle cx="50" cy="50" r="10.5" fill="url(#nmRibbon)"/>' +
      '<circle cx="46.5" cy="46.5" r="3.4" fill="#f3dcff" opacity=".65"/></svg>',
    acc_cat: '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<defs><linearGradient id="nmCat" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#8b7398"/><stop offset="1" stop-color="#5b4766"/></linearGradient></defs>' +
      '<path d="M14 82C14 62 30 50 50 50s36 12 36 32" fill="none" stroke="url(#nmCat)" stroke-width="9" stroke-linecap="round"/>' +
      '<path d="M14 82C14 62 30 50 50 50s36 12 36 32" fill="none" stroke="#f7dcea" stroke-width="1.8" stroke-linecap="round" opacity=".55"/>' +
      '<path d="M13 44 12 12c0-3 3-4 5-2l24 20z" fill="url(#nmCat)" stroke="url(#nmCat)" stroke-width="5" stroke-linejoin="round"/>' +
      '<path d="M87 44 88 12c0-3-3-4-5-2L59 30z" fill="url(#nmCat)" stroke="url(#nmCat)" stroke-width="5" stroke-linejoin="round"/>' +
      '<path d="M21 40 21 22 38 34z" fill="#f5b3c8"/>' +
      '<path d="M79 40 79 22 62 34z" fill="#f5b3c8"/>' +
      '<path d="M20 20c-2-2 0-5 3-4" stroke="#8d7399" stroke-width="2" fill="none" stroke-linecap="round"/>' +
      '<path d="M80 20c2-2 0-5-3-4" stroke="#8d7399" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
    acc_flower: '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<path d="M4 84C10 56 26 34 50 34s40 22 46 50" fill="none" stroke="#7aa86e" stroke-width="6" stroke-linecap="round" opacity=".85"/>' +
      '<g fill="#8dbd7d">' +
      '<ellipse cx="18" cy="70" rx="9" ry="5" transform="rotate(-38 18 70)"/>' +
      '<ellipse cx="82" cy="70" rx="9" ry="5" transform="rotate(38 82 70)"/>' +
      '<ellipse cx="50" cy="40" rx="8" ry="4.4" transform="rotate(-6 50 40)"/></g>' +
      '<g>' +
      '<g fill="#f6aec4"><circle cx="12" cy="64" r="7"/><circle cx="22" cy="56" r="7"/><circle cx="16" cy="74" r="7"/><circle cx="6" cy="72" r="6"/><circle cx="24" cy="70" r="6"/></g>' +
      '<circle cx="15" cy="66" r="4.2" fill="#fdf0b8"/>' +
      '<g fill="#f8d0e0"><circle cx="34" cy="44" r="7.6"/><circle cx="45" cy="38" r="7.6"/><circle cx="38" cy="54" r="7"/><circle cx="30" cy="53" r="6.4"/><circle cx="46" cy="51" r="6"/></g>' +
      '<circle cx="38" cy="47" r="4.4" fill="#fdf0b8"/>' +
      '<g fill="#e7c6f6"><circle cx="56" cy="46" r="7.4"/><circle cx="67" cy="41" r="7.4"/><circle cx="60" cy="55" r="6.6"/><circle cx="50" cy="54" r="6"/><circle cx="71" cy="52" r="6"/></g>' +
      '<circle cx="60" cy="49" r="4.2" fill="#fdf0b8"/>' +
      '<g fill="#f6aec4"><circle cx="84" cy="62" r="7"/><circle cx="93" cy="72" r="6.4"/><circle cx="76" cy="72" r="6.4"/><circle cx="86" cy="76" r="6"/><circle cx="78" cy="60" r="6"/></g>' +
      '<circle cx="84" cy="69" r="4.2" fill="#fdf0b8"/>' +
      '</g></svg>',
    acc_headset: '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<defs><linearGradient id="nmHs" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#efe2fd"/><stop offset=".55" stop-color="#cbb0ea"/><stop offset="1" stop-color="#a985cf"/></linearGradient>' +
      '<linearGradient id="nmHsPad" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#f8dde8"/><stop offset="1" stop-color="#e0b0c6"/></linearGradient></defs>' +
      '<path d="M12 74C12 44 28 26 50 26s38 18 38 48" fill="none" stroke="url(#nmHs)" stroke-width="11" stroke-linecap="round"/>' +
      '<path d="M12 74C12 44 28 26 50 26s38 18 38 48" fill="none" stroke="#a985cf" stroke-width="2.2" stroke-linecap="round" opacity=".45"/>' +
      '<path d="M19 60c2-17 14-26 30-27" fill="none" stroke="#fdfaff" stroke-width="3.2" stroke-linecap="round" opacity=".6"/>' +
      '<rect x="3" y="56" width="21" height="33" rx="10.5" fill="url(#nmHs)" stroke="#a985cf" stroke-width="2.2"/>' +
      '<rect x="76" y="56" width="21" height="33" rx="10.5" fill="url(#nmHs)" stroke="#a985cf" stroke-width="2.2"/>' +
      '<ellipse cx="13.5" cy="72" rx="6.6" ry="8.8" fill="url(#nmHsPad)" stroke="#d0a0b8" stroke-width="1.5"/>' +
      '<ellipse cx="86.5" cy="72" rx="6.6" ry="8.8" fill="url(#nmHsPad)" stroke="#d0a0b8" stroke-width="1.5"/>' +
      '<path d="M50 27v-6" stroke="#a985cf" stroke-width="3" stroke-linecap="round"/>' +
      '<circle cx="50" cy="19" r="3" fill="#dcc6f3"/></svg>',
    acc_tiara: '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<defs><linearGradient id="nmTiara" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#ffe9a8"/><stop offset=".5" stop-color="#e6b74e"/><stop offset="1" stop-color="#bd8a2c"/>' +
      '</linearGradient></defs>' +
      '<path d="M8 80 18 52l16 12L50 42l16 22 16-12 10 28Z" fill="url(#nmTiara)" stroke="#b78427" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M6 80h88" stroke="#f7d98f" stroke-width="7" stroke-linecap="round"/>' +
      '<path d="M6 80h88" stroke="#c89335" stroke-width="1.6" stroke-linecap="round" opacity=".6"/>' +
      '<circle cx="50" cy="48" r="5.4" fill="#bfe0ff" stroke="#8fb8dd" stroke-width="1.2"/>' +
      '<circle cx="25" cy="62" r="3.4" fill="#ffd3e6"/>' +
      '<circle cx="75" cy="62" r="3.4" fill="#ffd3e6"/>' +
      '<circle cx="50" cy="45" r="1.8" fill="#fff" opacity=".8"/></svg>'
  };

  /* v0.7.0 — 던전 적 아이콘 (외부 이미지 없이 SVG) */
  var DG_ICON = {
    slime: '<svg viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="nmSl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfeee0"/><stop offset="1" stop-color="#8fd0b6"/></linearGradient></defs>' +
      '<path d="M12 78c0-24 14-46 38-46s38 22 38 46c0 8-7 12-16 12H28c-9 0-16-4-16-12Z" fill="url(#nmSl)" stroke="#63a98d" stroke-width="2.5"/>' +
      '<circle cx="39" cy="58" r="4.6" fill="#2f5b4c"/><circle cx="62" cy="58" r="4.6" fill="#2f5b4c"/>' +
      '<path d="M42 72c5 4 11 4 16 0" stroke="#2f5b4c" stroke-width="3" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="34" cy="44" rx="8" ry="5" fill="#fff" opacity=".55"/></svg>',
    bat: '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<path d="M50 44C40 30 24 24 8 30c8 4 10 12 12 20 6-6 14-4 18 2 4-4 8-6 12-8Z" fill="#b7a8d9" stroke="#7f6ea8" stroke-width="2.5"/>' +
      '<path d="M50 44c10-14 26-20 42-14-8 4-10 12-12 20-6-6-14-4-18 2-4-4-8-6-12-8Z" fill="#b7a8d9" stroke="#7f6ea8" stroke-width="2.5"/>' +
      '<ellipse cx="50" cy="52" rx="13" ry="16" fill="#8d7bb8" stroke="#5f4f88" stroke-width="2.5"/>' +
      '<path d="M42 34l-4-12 12 8M58 34l4-12-12 8" fill="#8d7bb8" stroke="#5f4f88" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<circle cx="45" cy="48" r="2.6" fill="#fff"/><circle cx="55" cy="48" r="2.6" fill="#fff"/></svg>',
    beetle: '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<ellipse cx="50" cy="58" rx="30" ry="26" fill="#9aa7c9" stroke="#5f6d93" stroke-width="2.5"/>' +
      '<path d="M50 32v52" stroke="#5f6d93" stroke-width="3"/>' +
      '<path d="M22 46c-8-6-10-16-4-22 2 8 6 10 12 12M78 46c8-6 10-16 4-22-2 8-6 10-12 12" fill="none" stroke="#5f6d93" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M50 32c-6-10-16-14-24-10 6 4 10 8 12 14M50 32c6-10 16-14 24-10-6 4-10 8-12 14" fill="#c8d2ea" stroke="#5f6d93" stroke-width="2"/>' +
      '<circle cx="34" cy="40" r="2.6" fill="#3d4a6b"/><circle cx="66" cy="40" r="2.6" fill="#3d4a6b"/></svg>',
    ghoul: '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<path d="M50 12c20 0 32 14 32 34v28c0 8-6 12-12 8-5-3-8 1-10 6-3 6-14 6-17 0-2-5-5-9-10-6-6 4-15 0-15-8V46c0-20 12-34 32-34Z" fill="#cfe6f7" opacity=".92" stroke="#8db6d4" stroke-width="2.5"/>' +
      '<ellipse cx="40" cy="46" rx="5" ry="7" fill="#4a6a86"/><ellipse cx="60" cy="46" rx="5" ry="7" fill="#4a6a86"/>' +
      '<path d="M44 68c4 4 8 4 12 0" stroke="#4a6a86" stroke-width="3" fill="none" stroke-linecap="round"/></svg>',
    golem: '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<path d="M26 88V44c0-12 10-22 24-22s24 10 24 22v44Z" fill="#b0a6c4" stroke="#6d6285" stroke-width="2.5"/>' +
      '<path d="M30 30l10-14 10 8 10-8 10 14" fill="#cfc7de" stroke="#6d6285" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<rect x="36" y="44" width="28" height="10" rx="4" fill="#594f70"/>' +
      '<circle cx="43" cy="49" r="2.8" fill="#8fe7ff"/><circle cx="57" cy="49" r="2.8" fill="#8fe7ff"/>' +
      '<path d="M36 66h28M40 74h20" stroke="#6d6285" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M18 40l8 26M82 40l-8 26" stroke="#8d829f" stroke-width="7" stroke-linecap="round"/></svg>',
    /* v0.8.0 — 심층 적 3종 */
    mimic: '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<rect x="16" y="38" width="68" height="44" rx="8" fill="#d8b98a" stroke="#8b6b47" stroke-width="2.5"/>' +
      '<path d="M16 46c0-12 6-18 14-18h40c8 0 14 6 14 18Z" fill="#e8cfa6" stroke="#8b6b47" stroke-width="2.5"/>' +
      '<path d="M30 46h40" stroke="#a8865e" stroke-width="3" stroke-linecap="round"/>' +
      '<circle cx="38" cy="62" r="5" fill="#4b3320"/><circle cx="62" cy="62" r="5" fill="#4b3320"/>' +
      '<path d="M36 72c4-4 8-4 12 0 4-4 8-4 14 0" stroke="#fff" stroke-width="3.4" fill="none" stroke-linecap="round"/>' +
      '<path d="M50 28l0-10M42 22l8-4 8 4" stroke="#c9a06a" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>',
    sentinel: '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<path d="M34 88V48c0-12 7-20 16-20s16 8 16 20v40Z" fill="#c3c8dd" stroke="#6f7591" stroke-width="2.5"/>' +
      '<rect x="38" y="18" width="24" height="18" rx="6" fill="#dde1f0" stroke="#6f7591" stroke-width="2.5"/>' +
      '<circle cx="45" cy="27" r="3" fill="#f2b45a"/><circle cx="55" cy="27" r="3" fill="#f2b45a"/>' +
      '<path d="M40 48h20M44 60h12" stroke="#6f7591" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M22 46l10 22M78 46l-10 22" stroke="#a9aec4" stroke-width="7" stroke-linecap="round"/>' +
      '<path d="M34 16l4-8 6 6 6-6 6 6 4-6 4 8" fill="none" stroke="#6f7591" stroke-width="2" stroke-linejoin="round"/></svg>',
    warden: '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<path d="M50 6l8 10 12-4-2 12 10 8-10 6v42c0 6-4 10-9 10H41c-5 0-9-4-9-10V38l-10-6 10-8-2-12 12 4Z" fill="#8e7fb8" stroke="#544680" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<path d="M38 40h24v10H38z" fill="#352b52"/>' +
      '<circle cx="44" cy="45" r="3" fill="#ffe28a"/><circle cx="56" cy="45" r="3" fill="#ffe28a"/>' +
      '<path d="M44 62h12M42 70h16" stroke="#4a3d70" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M22 38l-8 30M78 38l8 30" stroke="#a99bd6" stroke-width="6" stroke-linecap="round"/>' +
      '<circle cx="50" cy="82" r="5" fill="#ffe28a" stroke="#b99a45" stroke-width="2"/></svg>'
  };

  /* 초상 그림별 머리 위치 [가로 중심 %, 정수리 %, 머리 폭 %] — 384px 원본에서 잰 값 */
  var PORTRAIT_ANCHOR = {
    'assets/face/curious.jpg': [52, 4, 56],
    'assets/face/joy.jpg': [50, 2, 56],
    'assets/face/laugh.jpg': [51, 3, 57],
    'assets/face/resolve.jpg': [52, 5, 55],
    'assets/face/sad.jpg': [50, 4, 56],
    'assets/face/shy.jpg': [48, 3, 56],
    'assets/face/sleep.jpg': [44, 13, 56],
    'assets/face/surprise.jpg': [51, 3, 56],
    'assets/outfit/wear_cape.jpg': [50, 13, 27],
    'assets/outfit/wear_dress.jpg': [50, 13, 27],
    'assets/outfit/wear_hanbok.jpg': [49, 11, 24],
    'assets/outfit/wear_robe.jpg': [48, 25, 28],
    'assets/outfit/wear_school.jpg': [46, 15, 22],
    'assets/outfit/wear_stage.jpg': [50, 11, 32]
  };
  var ANCHOR_FACE = [51, 3, 56];
  var ANCHOR_WEAR = [50, 13, 27];

  /* 액세서리별 배치 — 옷 초상(wear): w=머리 폭 대비 크기, dx·dy=머리 폭 단위 오프셋, rot=기울기
     얼굴 클로즈업(face)은 정수리가 프레임에 잘려 위 여백이 없어 프레임 %(box=폭, top=위)로 직접 놓는다 */
  var ACC_PLACE = {
    acc_beret: { w: 1.12, dx: -0.01, dy: 0.22, rot: -7 },
    acc_ribbon: { w: 0.55, dx: 0.42, dy: 0.30, rot: -8 },
    acc_cat: { w: 1.02, dx: 0, dy: 0.10, rot: 0 },
    acc_flower: { w: 1.06, dx: 0, dy: 0.20, rot: 0 },
    acc_headset: { w: 1.04, dx: 0, dy: 0.67, rot: 0 },
    acc_tiara: { w: 0.62, dx: 0, dy: 0.20, rot: 0 }
  };
  /* 얼굴 클로즈업 배치: box=SVG 폭(프레임 %), top=위쪽 %, dx=머리 폭 단위 가로 오프셋 */
  var ACC_FACE = {
    acc_beret: { box: 34, top: -3, dx: -0.05, rot: -12 },
    acc_ribbon: { box: 30, top: -1, dx: 0.36, rot: -8 },
    acc_cat: { box: 44, top: 1, dx: 0, rot: 0 },
    acc_flower: { box: 50, top: -11, dx: 0, rot: 0 },
    acc_headset: { box: 96, top: -10, dx: 0, rot: 0 },
    acc_tiara: { box: 34, top: 3, dx: 0, rot: 0 }
  };

  /* v0.7.0 — 마법사 로브는 챙 넓은 뾰족모자를 쓰고 있어, 머리 기준 배치로는 액세서리가 모자와 겹친다.
     로브 초상에서는 액세서리를 '모자 위에' 얹는 전용 배치(프레임 % · left/top/box)를 쓴다. */
  var ROBE_PORTRAIT = 'assets/outfit/wear_robe.jpg';
  var ROBE_ACC = {
    acc_beret: { box: 26, left: 36, top: 8.5, rot: -19 },
    acc_ribbon: { box: 15, left: 47, top: 13.5, rot: -14 },
    acc_cat: { box: 34, left: 62, top: 0, rot: 0 },
    acc_flower: { box: 34, left: 39, top: 15, rot: -13 },
    acc_headset: { box: 62, left: 51, top: 2, rot: 0 },
    acc_tiara: { box: 20, left: 34, top: 16.5, rot: -8 }
  };

  function isWearPortrait(src) { return String(src || '').indexOf('/outfit/') >= 0; }

  function accOverlay(accId, portraitSrc) {
    var art = ACC_ART[accId];
    if (!art) return '';
    var p = ACC_PLACE[accId] || { w: 1.2, dx: 0, dy: 0.1, rot: 0 };
    /* 로브 + 뾰족모자: 전용 배치 */
    var robe = ROBE_ACC[accId];
    if (portraitSrc === ROBE_PORTRAIT && robe) {
      return '<span class="portrait__acc-art" data-acc="' + accId + '" data-acc-mode="hat"' +
        ' style="left:' + robe.left.toFixed(2) + '%;top:' + robe.top.toFixed(2) + '%;width:' + robe.box.toFixed(2) + '%;"' +
        '><span class="portrait__acc-art__box" style="transform:rotate(' + robe.rot + 'deg)">' + art + '</span></span>';
    }
    var a = PORTRAIT_ANCHOR[portraitSrc] || (isWearPortrait(portraitSrc) ? ANCHOR_WEAR : ANCHOR_FACE);
    var headW = a[2];
    var wear = isWearPortrait(portraitSrc);
    var box, left, top, rot;
    if (wear) {
      box = p.w * headW;                        // SVG 한 변 = 초상 폭 대비 %
      left = a[0] + p.dx * headW;
      top = a[1] + p.dy * headW - 0.9 * box;    // 그림 아랫변(0.9)이 머리 기준선에 오도록
      rot = p.rot;
    } else {
      var f = ACC_FACE[accId] || { box: 46, top: 2, dx: 0, rot: 0 };
      box = f.box;
      left = a[0] + f.dx * headW;
      /* 잠자는 자세처럼 정수리가 프레임 아래로 내려온 초상은 액세서리도 같이 내린다 */
      top = f.top + (a[1] - 3) * 0.75;
      rot = f.rot;
    }
    var mode = wear ? 'wear' : 'face';
    return '<span class="portrait__acc-art" data-acc="' + accId + '" data-acc-mode="' + mode + '"' +
      ' style="left:' + left.toFixed(2) + '%;top:' + top.toFixed(2) + '%;width:' + box.toFixed(2) + '%;"' +
      '><span class="portrait__acc-art__box" style="transform:rotate(' + rot + 'deg)">' + art + '</span></span>';
  }

  function effectTags(it) {
    var tags = [];
    Object.keys(it.gains || {}).forEach(function (k) {
      var v = it.gains[k];
      if (!v) return;
      var good = (k === 'fatigue' || k === 'stress') ? v < 0 : v > 0;
      tags.push('<span class="tag ' + (good ? 'up' : 'down') + '">' + statName(k) + ' ' + (v > 0 ? '+' : '') + n1(v) + '</span>');
    });
    if (it.fatigue) tags.push('<span class="tag ' + (it.fatigue < 0 ? 'up' : 'down') + '">피로 ' + (it.fatigue > 0 ? '+' : '') + it.fatigue + '</span>');
    if (it.stress) tags.push('<span class="tag ' + (it.stress < 0 ? 'up' : 'down') + '">스트레스 ' + (it.stress > 0 ? '+' : '') + it.stress + '</span>');
    if (it.cure) {
      var name = it.cure === 'all' ? '병 치료' : (D.ILLNESS[it.cure[0]] ? D.ILLNESS[it.cure[0]].name + ' 치료' : '병 치료');
      tags.push('<span class="tag up">' + name + '</span>');
    }
    if (it.passive) {
      Object.keys(it.passive).forEach(function (k) {
        var v = it.passive[k];
        var good = (k === 'fatigue' || k === 'stress') ? v < 0 : v > 0;
        tags.push('<span class="tag ' + (good ? 'up' : 'down') + '">주간 ' + statName(k) + ' ' + (v > 0 ? '+' : '') + n1(v) + '</span>');
      });
    }
    return tags.join('');
  }

  /* v0.9.1 — 한 달 계획 저장 · 프리셋 */
  function persistPlan(state) {
    if (!state || !G.setMonthPlan) return;
    var mp = G.setMonthPlan(state, UI.plan || []);
    UI.plan = (mp && mp.actions) ? mp.actions.slice() : [];
    UI.updateSchedPlanBtn(state);
  }
  /* v0.9.2 — 칸 자리 유지: 비워 둔 칸(null)은 세지 않고 실제로 채워진 칸만 센다 */
  function planFilled(actions) {
    var n = 0;
    (actions || []).forEach(function (id) {
      if (id && D.ACTION_MAP[id] && !D.ACTION_MAP[id].travel) n++;
    });
    return n;
  }
  function lastPlanName(state) {
    var lp = state && state.lastMonthPlan;
    if (!lp || typeof lp.week !== 'number') return '';
    var d = G.dateOf(lp.week);
    return d.year + '년차 ' + d.month + '월';
  }
  function planSummaryText(actions) {
    return (actions || []).map(function (id) {
      var a = id ? D.ACTION_MAP[id] : null;
      return a ? (a.short || a.name) : '빈 칸';
    }).join(' → ');
  }

  /* =========================================================
     v0.9.5 — 성장 그래프 (주차별 성장 능력치 기록)
     state.statHistory의 점(주차·값)을 SVG 선 그래프로 그린다.
     전체 보기는 8종을 색으로 나눠 그리고 범례를, 개별 보기는 선+면 채움과
     최소·최대·현재 값·최근 N주 변화량을 보여 준다.
     ========================================================= */
  var GG = { w: 360, h: 200, l: 30, r: 14, t: 16, b: 26 };

  function graphDeltaText(v) {
    var r = Math.round(v * 10) / 10;
    if (r === 0) return '0';
    return (r > 0 ? '+' : '') + r;
  }
  function graphValText(v) { return String(Math.round(v * 10) / 10); }
  function graphDomain(min, max) {
    var lo = Math.floor((min - 2) / 10) * 10;
    var hi = Math.ceil((max + 2) / 10) * 10;
    if (lo < 0) lo = 0;
    if (hi > 100) hi = 100;
    if (hi - lo < 10) {
      hi = Math.min(100, lo + 10);
      lo = Math.max(0, hi - 10);
    }
    return [lo, hi];
  }
  function graphYTicks(lo, hi) {
    var span = hi - lo;
    var n = 2;
    if (span % 3 === 0 && span >= 30) n = 3;
    if (span % 4 === 0 && span >= 20) n = 4;
    var out = [];
    for (var i = 0; i <= n; i++) out.push(Math.round(lo + span * i / n));
    return out;
  }
  function graphXTicks(n, maxTicks) {
    if (n <= 0) return [];
    var out = [];
    if (n <= maxTicks) {
      for (var k = 0; k < n; k++) out.push(k);
      return out;
    }
    for (var i = 0; i < maxTicks; i++) {
      var idx = Math.round((n - 1) * i / (maxTicks - 1));
      if (out.indexOf(idx) < 0) out.push(idx);
    }
    return out;
  }
  function graphX(i, n) {
    var pw = GG.w - GG.l - GG.r;
    if (n <= 1) return GG.l + pw / 2;
    return GG.l + pw * i / (n - 1);
  }
  function graphY(v, lo, hi) {
    var ph = GG.h - GG.t - GG.b;
    var t = (v - lo) / ((hi - lo) || 1);
    t = Math.max(0, Math.min(1, t));
    return GG.t + ph * (1 - t);
  }
  function graphWhen(p) { return p.year + '년차 ' + p.season + ' ' + p.week + '주차'; }
  function graphAxesSvg(lo, hi, points, tickIdx) {
    var baseY = GG.t + (GG.h - GG.t - GG.b);
    var s = '';
    graphYTicks(lo, hi).forEach(function (tv) {
      var y = graphY(tv, lo, hi);
      s += '<line class="gg-grid" x1="' + GG.l + '" y1="' + y.toFixed(1) + '" x2="' + (GG.w - GG.r) + '" y2="' + y.toFixed(1) + '"/>';
      s += '<text class="gg-ylabel" x="' + (GG.l - 6) + '" y="' + (y + 3.6).toFixed(1) + '" text-anchor="end">' + tv + '</text>';
    });
    s += '<line class="gg-axis" x1="' + GG.l + '" y1="' + baseY + '" x2="' + (GG.w - GG.r) + '" y2="' + baseY + '"/>';
    var n = points.length;
    tickIdx.forEach(function (i) {
      var x = graphX(i, n);
      var anchor = 'middle', tx = x;
      if (i === 0) { anchor = 'start'; tx = x - 2; }
      else if (i === n - 1) { anchor = 'end'; tx = x + 2; }
      s += '<line class="gg-xtick" x1="' + x.toFixed(1) + '" y1="' + baseY + '" x2="' + x.toFixed(1) + '" y2="' + (baseY + 4) + '"/>';
      s += '<text class="gg-xlabel" x="' + tx.toFixed(1) + '" y="' + (baseY + 16) + '" text-anchor="' + anchor + '">' + points[i].week + '주차</text>';
    });
    return s;
  }
  function graphSingleSvg(series) {
    var pts = series.points, n = pts.length;
    var dom = graphDomain(series.min, series.max);
    var lo = dom[0], hi = dom[1];
    var color = series.color;
    var baseY = GG.t + (GG.h - GG.t - GG.b);
    var xy = pts.map(function (p, i) { return [graphX(i, n), graphY(p.value, lo, hi)]; });
    var line = xy.map(function (c, i) { return (i ? 'L' : 'M') + c[0].toFixed(1) + ' ' + c[1].toFixed(1); }).join(' ');
    var area = line + ' L' + xy[n - 1][0].toFixed(1) + ' ' + baseY + ' L' + xy[0][0].toFixed(1) + ' ' + baseY + ' Z';
    var s = '<svg class="gg-svg" viewBox="0 0 ' + GG.w + ' ' + GG.h + '" role="img" aria-label="' + esc(series.name) + ' 주차별 성장 그래프">';
    s += '<defs><linearGradient id="gg-fill-' + series.key + '" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="' + color + '" stop-opacity=".26"/>' +
      '<stop offset="1" stop-color="' + color + '" stop-opacity=".02"/></linearGradient></defs>';
    s += graphAxesSvg(lo, hi, pts, graphXTicks(n, 4));
    s += '<path class="gg-area" d="' + area + '" fill="url(#gg-fill-' + series.key + ')"/>';
    s += '<path class="gg-line" d="' + line + '" fill="none" stroke="' + color + '" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>';
    if (n <= 24) {
      for (var i = 0; i < n - 1; i++) {
        s += '<circle class="gg-dot" cx="' + xy[i][0].toFixed(1) + '" cy="' + xy[i][1].toFixed(1) + '" r="2.4" fill="' + color + '"/>';
      }
    }
    var lx = xy[n - 1][0], ly = xy[n - 1][1];
    var val = graphValText(pts[n - 1].value);
    var labelY = ly < GG.t + 18 ? ly + 19 : ly - 9;
    s += '<circle cx="' + lx.toFixed(1) + '" cy="' + ly.toFixed(1) + '" r="8.5" fill="' + color + '" opacity=".16"/>';
    s += '<circle class="gg-last" cx="' + lx.toFixed(1) + '" cy="' + ly.toFixed(1) + '" r="4.4" fill="' + color + '" stroke="#fff" stroke-width="2"/>';
    s += '<text class="gg-callout" x="' + (lx - 4).toFixed(1) + '" y="' + labelY.toFixed(1) + '" text-anchor="end" fill="' + color + '">' + val + '</text>';
    s += '</svg>';
    return s;
  }
  function graphAllSvg(state, period) {
    var keys = G.growthStatKeys();
    var series = keys.map(function (k) { return G.statSeries(state, k, { period: period }); });
    var ref = series[0] || { points: [] };
    var n = ref.points.length;
    var s = '<svg class="gg-svg" viewBox="0 0 ' + GG.w + ' ' + GG.h + '" role="img" aria-label="성장 능력치 8종 주차별 그래프">';
    s += graphAxesSvg(0, 100, ref.points, graphXTicks(n, 4));
    series.forEach(function (sr) {
      var m = sr.points.length;
      if (!m) return;
      var d = sr.points.map(function (p, i) {
        return (i ? 'L' : 'M') + graphX(i, m).toFixed(1) + ' ' + graphY(p.value, 0, 100).toFixed(1);
      }).join(' ');
      s += '<path class="gg-line" data-graph-key="' + sr.key + '" d="' + d + '" fill="none" stroke="' + sr.color + '" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>';
    });
    series.forEach(function (sr) {
      var m = sr.points.length;
      if (!m) return;
      var last = sr.points[m - 1];
      s += '<circle class="gg-last" data-graph-key="' + sr.key + '" cx="' + graphX(m - 1, m).toFixed(1) + '" cy="' + graphY(last.value, 0, 100).toFixed(1) + '" r="3.6" fill="' + sr.color + '" stroke="#fff" stroke-width="1.6"/>';
    });
    s += '</svg>';
    return { svg: s, series: series };
  }
  function graphChipsHtml(active) {
    var colors = (D.STAT_GRAPH && D.STAT_GRAPH.colors) || {};
    var growth = D.STATS.filter(function (s) { return s.group === 'growth'; });
    var html = '<button class="graph-chip' + (active === 'all' ? ' is-active' : '') + '" type="button" role="tab" aria-selected="' +
      (active === 'all' ? 'true' : 'false') + '" data-graph-stat="all">전체</button>';
    growth.forEach(function (s) {
      var on = active === s.key;
      var c = colors[s.key] || '#7452cf';
      html += '<button class="graph-chip' + (on ? ' is-active' : '') + '" type="button" role="tab" aria-selected="' + (on ? 'true' : 'false') + '"' +
        ' data-graph-stat="' + s.key + '"' + (on ? ' style="background:' + c + ';border-color:' + c + '"' : '') + '>' +
        '<i class="graph-dot" style="background:' + (on ? '#ffffff' : c) + '" aria-hidden="true"></i>' + esc(s.name) + '</button>';
    });
    return html;
  }
  function graphRangeHtml(series) {
    if (!series || !series.points || !series.points.length) return '';
    var pts = series.points;
    var txt = graphWhen(pts[0]);
    if (pts.length > 1) txt += ' → ' + graphWhen(pts[pts.length - 1]);
    if (series.period === 'recent' && series.total > pts.length) {
      txt += ' · 전체 ' + series.total + '주 중 최근 ' + pts.length + '주';
    }
    return '<p class="graph-range">' + esc(txt) + '</p>';
  }
  function graphLegendHtml(series) {
    return '<div class="graph-legend" id="graph-legend">' + series.map(function (sr) {
      return '<button class="graph-legend__item" type="button" data-graph-stat="' + sr.key + '" aria-label="' + esc(sr.name) + ' 그래프만 보기">' +
        '<i class="graph-dot" style="background:' + sr.color + '" aria-hidden="true"></i>' +
        '<span>' + esc(sr.name) + '</span><b>' + graphValText(sr.latest) + '</b></button>';
    }).join('') + '</div>';
  }
  function graphEmptyHtml(total) {
    return '<div class="graph-empty" data-graph-empty="' + (total ? 'one' : 'none') + '">' +
      '<span aria-hidden="true">📈</span>' +
      '<p>몇 주만 더 지나면 성장 그래프가 그려져요.</p>' +
      '<em>' + (total ? '지금 1주 기록 · 다음 주가 지나면 곡선이 이어져요.' : '첫 주 일정을 보내면 첫 점이 찍혀요.') + '</em></div>';
  }
  function graphSingleHtml(sr) {
    var deltaCls = sr.delta === null ? '' : (sr.delta > 0 ? 'is-up' : sr.delta < 0 ? 'is-down' : 'is-flat');
    var deltaTxt = sr.delta === null ? '' : (sr.delta === 0 ? '변화 없음' : graphDeltaText(sr.delta));
    return '<div class="graph-head">' +
        '<span class="graph-head__name"><i class="graph-dot" style="background:' + sr.color + '" aria-hidden="true"></i>' + esc(sr.name) + '</span>' +
        (sr.delta === null ? '' : '<span class="graph-head__delta ' + deltaCls + '">' + esc(sr.deltaLabel) + ' <b>' + deltaTxt + '</b></span>') +
      '</div>' +
      '<div class="graph-figures">' +
        '<div class="graph-figure"><span>최소</span><b>' + graphValText(sr.min) + '</b></div>' +
        '<div class="graph-figure"><span>최대</span><b>' + graphValText(sr.max) + '</b></div>' +
        '<div class="graph-figure graph-figure--now"><span>현재</span><b>' + graphValText(sr.latest) + '</b></div>' +
      '</div>' +
      graphSingleSvg(sr) +
      graphRangeHtml(sr);
  }

  /* =========================================================
     v0.9.6 — 결말 카드(1080×1440 PNG)
     밝은 카드 한 장 · 다크 모드에서도 같은 색 · 외부 라이브러리 없이 캔버스로 직접 그린다.
     ========================================================= */
  var CARD_W = 1080, CARD_H = 1440, CARD_PAD = 72, CARD_INNER = CARD_W - CARD_PAD * 2;
  var CARD_FONT = "'Noto Sans KR','Noto Sans CJK KR','Apple SD Gothic Neo','Malgun Gothic','Pretendard',system-ui,sans-serif";
  /* 3년 평가 배지 색 — 흰 글씨와 4.5:1 이상 */
  var CARD_GRADE = {
    S: { fill: '#96660f', text: '#ffffff' },
    A: { fill: '#7452cf', text: '#ffffff' },
    B: { fill: '#24749f', text: '#ffffff' },
    C: { fill: '#237d5d', text: '#ffffff' },
    D: { fill: '#6f6590', text: '#ffffff' }
  };

  function cardRoundRect(ctx, x, y, w, h, r) {
    var rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }
  /* 폰트가 달라도 폭이 넘치지 않게 한 줄 글씨를 들어갈 때까지 줄인다 */
  function cardFitSize(ctx, text, maxW, weight, start, min) {
    var s = start;
    ctx.font = weight + ' ' + s + 'px ' + CARD_FONT;
    while (s > min && ctx.measureText(text).width > maxW) {
      s = Math.max(min, s - 2);
      ctx.font = weight + ' ' + s + 'px ' + CARD_FONT;
    }
    return s;
  }
  function cardEllipsis(ctx, text, maxW) {
    var str = String(text == null ? '' : text);
    if (ctx.measureText(str).width <= maxW) return str;
    var out = str;
    while (out.length > 1 && ctx.measureText(out + '…').width > maxW) out = out.slice(0, -1);
    return out.replace(/\s+$/, '') + '…';
  }
  function cardLoadImage(src) {
    return new Promise(function (resolve) {
      if (!src || typeof Image === 'undefined') { resolve(null); return; }
      var img = new Image();
      var done = false;
      function finish(v) { if (!done) { done = true; resolve(v); } }
      img.onload = function () { finish(img); };
      img.onerror = function () { finish(null); };
      img.src = src;
      setTimeout(function () { finish(null); }, 5000);
    });
  }
  /* 1:1 원형 크리에 그림이 꼭 차도록(cover) 그린다 */
  function cardDrawCover(ctx, img, cx, cy, size) {
    var iw = img.naturalWidth || img.width || size;
    var ih = img.naturalHeight || img.height || size;
    var sc = Math.max(size / iw, size / ih);
    var dw = iw * sc, dh = ih * sc;
    ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
  }
  function cardPad2(n) { return (n < 10 ? '0' : '') + n; }
  function formatCardDate(ms) {
    var d = new Date(ms || Date.now());
    if (isNaN(d.getTime())) d = new Date();
    return d.getFullYear() + '.' + cardPad2(d.getMonth() + 1) + '.' + cardPad2(d.getDate());
  }
  function cardDateKey(ms) {
    var d = new Date(ms || Date.now());
    if (isNaN(d.getTime())) d = new Date();
    return '' + d.getFullYear() + cardPad2(d.getMonth() + 1) + cardPad2(d.getDate());
  }
  function cardFileName(data) {
    return 'noah-maker-ending-' + data.id + '-' + cardDateKey(data.at) + '.png';
  }
  function cardArchive() {
    var S = global.NM_STORE;
    if (S && S.archive && S.archive.load) {
      try { return S.archive.load(); } catch (e) {}
    }
    return { endings: {}, title: null };
  }

  /* 결말 카드에 들어가는 값 — 졸업 직후(live)는 지금 세이브에서, 도감(archive)은 영구 보관에서 읽는다 */
  function endingCardData(endingId, state) {
    var e = D.ENDINGS[endingId];
    if (!e) return null;
    var arch = cardArchive();
    var rec = (arch.endings && arch.endings[e.id]) || null;
    var live = !!(state && state.ending === e.id && state.stats);
    var statsSrc = live ? state.stats : (rec && rec.stats ? rec.stats : null);
    if (!statsSrc) return null;
    var grade = live ? G.gradeOf(state) : ((rec && rec.grade) || null);
    var at = live ? (state.endingAt || (rec && rec.at) || Date.now()) : ((rec && rec.at) || Date.now());
    var name = (live && state.name) || (rec && rec.name) || '노아';

    var growth = D.STATS.filter(function (st) { return st.group === 'growth'; });
    var colors = (D.STAT_GRAPH && D.STAT_GRAPH.colors) || {};
    var stats = growth.map(function (st) {
      var raw = statsSrc[st.key];
      var v = (typeof raw === 'number' && isFinite(raw)) ? Math.round(Math.max(0, Math.min(100, raw)) * 10) / 10 : 0;
      return { key: st.key, name: st.name, value: v, color: colors[st.key] || '#8f6ce8' };
    });
    var topStat = null;
    stats.forEach(function (st) {
      if (!topStat || st.value > topStat.value) topStat = { key: st.key, name: st.name, value: st.value };
    });

    var titleBadge = null, bestNpc = null, dungeon = null;
    if (live) {
      var r = G.graduationRecord(state);
      if (r) {
        titleBadge = r.title ? { name: r.title.name, icon: r.title.icon } : null;
        bestNpc = r.bestNpc ? { name: r.bestNpc.name, job: r.bestNpc.job, aff: r.bestNpc.aff } : null;
        dungeon = r.dungeon ? { floor: r.dungeon.floor, name: r.dungeon.name } : null;
        if (r.topStat) topStat = { key: r.topStat.key, name: r.topStat.name, value: r.topStat.value };
      }
    } else {
      /* 도감 카드 — 지금 표시 중인 칭호를 먼저 쓰고, 없으면 졸업 때 남긴 스냅샷 */
      var td = (arch.title && D.ACH_MAP) ? D.ACH_MAP[arch.title] : null;
      if (td && td.title) titleBadge = { name: td.title, icon: td.icon || '★' };
      var snap = rec && rec.record ? rec.record : null;
      if (snap) {
        if (snap.title && !titleBadge) titleBadge = { name: snap.title.name, icon: snap.title.icon || '★' };
        if (snap.bestNpc) bestNpc = { name: snap.bestNpc.name, job: snap.bestNpc.job, aff: snap.bestNpc.aff };
        if (snap.dungeon) dungeon = { floor: snap.dungeon.floor, name: snap.dungeon.name };
      }
    }

    var hasDungeon = !!(dungeon && dungeon.floor > 0);
    /* 도감의 옛 기록에는 스냅샷이 없어 "그때 기록을 남기지 않음"을 정직하게 보여 준다 */
    var noSnap = !live && !(rec && rec.record);
    var rows = [
      { key: 'title', label: '달성 칭호', value: titleBadge ? (titleBadge.icon + ' ' + titleBadge.name) : '아직 칭호 없음', empty: !titleBadge },
      { key: 'topStat', label: '가장 높은 능력치', value: topStat ? (topStat.name + ' ' + Math.round(topStat.value)) : '기록 없음', empty: !topStat },
      { key: 'bestNpc', label: '가장 가까운 인연', value: bestNpc ? (bestNpc.name + ' · 호감도 ' + bestNpc.aff) : (noSnap ? '기록 없음' : '아직 인연 없음'), empty: !bestNpc },
      { key: 'dungeon', label: '유적 최고 층', value: hasDungeon ? (dungeon.floor + '층 · ' + (dungeon.name || '')) : (noSnap ? '기록 없음' : '아직 탐험 전'), empty: !hasDungeon }
    ];

    /* v0.9.25 — 결말 카드의 3년 참가 요약 한 줄. 지금 세이브(live)의 기존 기록(world.festival · world.tournament ·
       flags.birthdayNoahYear)만 읽는다. 도감의 옛 기록(archive)에는 참가 기록이 저장돼 있지 않아 null로 두고
       카드에는 「기록 없음」으로 정직하게 적는다(0으로 채우지 않는다). 새 저장 필드 0. */
    var recap = null;
    if (live) {
      var rc = G.threeYearRecap(state);
      if (rc) recap = { text: rc.endingText, sub: rc.endingSub, records: rc.records, gradeText: rc.gradeText, rankText: rc.rankText };
    }

    return {
      id: e.id, title: e.title, sub: e.sub || '', rank: e.rank || 'regular',
      art: e.art || e.body || '', name: name, grade: grade || null,
      at: at, dateLabel: formatCardDate(at), dateKey: cardDateKey(at),
      stats: stats, topStat: topStat, titleBadge: titleBadge,
      record: { title: titleBadge, topStat: topStat, bestNpc: bestNpc, dungeon: hasDungeon ? dungeon : null },
      rows: rows, recap: recap,
      sign: (D.GRAD_LETTER && D.GRAD_LETTER.sign) || '— 노아가',
      source: live ? 'live' : 'archive'
    };
  }

  /* 캔버스에 카드를 그린다 — 모든 글씨는 직접 위치를 계산해 잘림·겹침을 막는다 */
  function drawEndingCard(canvas, data, artImg) {
    canvas.width = CARD_W; canvas.height = CARD_H;
    var ctx = canvas.getContext('2d');
    var W = CARD_W, H = CARD_H, PAD = CARD_PAD, INNER = CARD_INNER, cx = W / 2;
    var boxes = {};
    ctx.clearRect(0, 0, W, H);
    ctx.textBaseline = 'middle';

    /* 배경 — 다크 모드에서도 같은 밝은 카드 */
    var bg = ctx.createLinearGradient(0, 0, 280, H);
    bg.addColorStop(0, '#fffdf8');
    bg.addColorStop(0.52, '#fbf6ff');
    bg.addColorStop(1, '#f0e6ff');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = 'rgba(226,212,255,0.60)';
    ctx.beginPath(); ctx.arc(1012, 40, 250, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,215,230,0.50)';
    ctx.beginPath(); ctx.arc(20, 1440, 235, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(247,212,136,0.22)';
    ctx.beginPath(); ctx.arc(1000, 1250, 92, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = 'rgba(116,82,207,0.22)';
    ctx.lineWidth = 3;
    cardRoundRect(ctx, 26, 26, W - 52, H - 52, 48);
    ctx.stroke();

    /* 상단 — 앱 이름 배지 · 달성 날짜 */
    var brand = ctx.createLinearGradient(PAD, 64, PAD + 274, 120);
    brand.addColorStop(0, '#a98bf7'); brand.addColorStop(1, '#7452cf');
    ctx.fillStyle = brand;
    cardRoundRect(ctx, PAD, 64, 274, 56, 28); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = '900 27px ' + CARD_FONT;
    ctx.fillText('NOAH MAKER', PAD + 137, 93);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#8f86a8';
    ctx.font = '700 25px ' + CARD_FONT;
    ctx.fillText('달성 ' + data.dateLabel, W - PAD, 93);
    boxes.header = { x: PAD, y: 64, w: INNER, h: 56 };

    /* 결말 전용 일러스트 — 원형 */
    var artCx = cx, artCy = 310, artR = 160;
    ctx.save();
    ctx.shadowColor = 'rgba(88,60,140,0.26)'; ctx.shadowBlur = 44; ctx.shadowOffsetY = 16;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(artCx, artCy, 176, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.beginPath(); ctx.arc(artCx, artCy, artR, 0, Math.PI * 2); ctx.clip();
    if (artImg) {
      ctx.fillStyle = '#efe6ff';
      ctx.fillRect(artCx - artR, artCy - artR, artR * 2, artR * 2);
      cardDrawCover(ctx, artImg, artCx, artCy, artR * 2);
    } else {
      var ph = ctx.createLinearGradient(artCx - artR, artCy - artR, artCx + artR, artCy + artR);
      ph.addColorStop(0, '#efe6ff'); ph.addColorStop(1, '#ffd7e6');
      ctx.fillStyle = ph; ctx.fillRect(artCx - artR, artCy - artR, artR * 2, artR * 2);
      ctx.fillStyle = 'rgba(116,82,207,0.6)';
      ctx.font = '900 58px ' + CARD_FONT;
      ctx.textAlign = 'center';
      ctx.fillText('NOAH', artCx, artCy + 2);
    }
    ctx.restore();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(artCx, artCy, 165, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(143,108,232,0.30)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(artCx, artCy, 180, 0, Math.PI * 2); ctx.stroke();
    boxes.art = { x: artCx - 180, y: artCy - 180, w: 360, h: 360 };

    /* 결말 이름 — 폰트가 달라도 한 줄에 들어가게 크기를 줄이고, 그래도 넘치면 말줄임 */
    var y = 530;
    var titleSize = cardFitSize(ctx, data.title, INNER, '900', 74, 46);
    var titleText = ctx.measureText(data.title).width <= INNER ? data.title : cardEllipsis(ctx, data.title, INNER);
    ctx.fillStyle = '#40365c';
    ctx.textAlign = 'center';
    ctx.fillText(titleText, cx, y + titleSize / 2 + 2);
    boxes.title = { x: PAD, y: y, w: INNER, h: titleSize, size: titleSize, text: titleText };
    y += titleSize;

    /* 영문 부제 */
    y += 10;
    ctx.fillStyle = '#8f86a8';
    ctx.font = '700 25px ' + CARD_FONT;
    ctx.textAlign = 'center';
    ctx.fillText(cardEllipsis(ctx, data.sub, INNER), cx, y + 14);
    boxes.sub = { x: PAD, y: y, w: INNER, h: 28 };
    y += 28;

    /* 3년 평가 등급 배지 */
    y += 12;
    var grade = data.grade || '-';
    var gc = CARD_GRADE[grade] || CARD_GRADE.D;
    var gradeTxt = '3년 평가 · ' + grade + ' 등급';
    ctx.font = '800 25px ' + CARD_FONT;
    var gW = Math.max(240, Math.ceil(ctx.measureText(gradeTxt).width) + 64);
    var gX = cx - gW / 2, gH = 52;
    ctx.fillStyle = gc.fill;
    cardRoundRect(ctx, gX, y, gW, gH, 26); ctx.fill();
    ctx.fillStyle = gc.text;
    ctx.fillText(gradeTxt, cx, y + gH / 2 + 1);
    boxes.grade = { x: gX, y: y, w: gW, h: gH };
    y += gH;

    /* 성장 칭호 — 있을 때만 */
    if (data.titleBadge) {
      y += 8;
      var badgeTxt = '✦ 성장 칭호 · ' + data.titleBadge.name;
      var bSize = cardFitSize(ctx, badgeTxt, INNER - 64, '800', 27, 18);
      var bShown = ctx.measureText(badgeTxt).width <= INNER - 64 ? badgeTxt : cardEllipsis(ctx, badgeTxt, INNER - 64);
      var bW = Math.min(INNER, Math.max(260, Math.ceil(ctx.measureText(bShown).width) + 64));
      var bX = cx - bW / 2, bH = 54;
      ctx.fillStyle = 'rgba(255,255,255,0.94)';
      cardRoundRect(ctx, bX, y, bW, bH, 27); ctx.fill();
      ctx.strokeStyle = '#cdb6fb'; ctx.lineWidth = 2.5;
      cardRoundRect(ctx, bX, y, bW, bH, 27); ctx.stroke();
      ctx.fillStyle = '#40365c';
      ctx.fillText(bShown, cx, y + bH / 2 + 1);
      boxes.badge = { x: bX, y: y, w: bW, h: bH, size: bSize, text: bShown };
      y += bH;
    }

    /* 이번 3년의 기록 — 4줄은 그대로 두고, 아래에 3년 참가 요약 띠(한 줄 + 등급·순위 줄)를 더한다 */
    y += 12;
    var recTop = y, recH = 288;
    ctx.fillStyle = 'rgba(255,255,255,0.90)';
    cardRoundRect(ctx, PAD, recTop, INNER, recH, 34); ctx.fill();
    ctx.strokeStyle = '#e2d4ff'; ctx.lineWidth = 2.5;
    cardRoundRect(ctx, PAD, recTop, INNER, recH, 34); ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#7452cf';
    ctx.font = '900 26px ' + CARD_FONT;
    ctx.fillText('이번 3년의 기록', PAD + 32, recTop + 31);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#a79dc0';
    ctx.font = '700 22px ' + CARD_FONT;
    ctx.fillText(cardEllipsis(ctx, data.name + '의 3년', 240), W - PAD - 32, recTop + 32);

    var rowTop = recTop + 48, rowH = 42;
    data.rows.forEach(function (r, i) {
      var mid = rowTop + i * rowH + rowH / 2;
      if (i > 0) {
        ctx.strokeStyle = 'rgba(116,82,207,0.10)'; ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(PAD + 32, rowTop + i * rowH);
        ctx.lineTo(W - PAD - 32, rowTop + i * rowH);
        ctx.stroke();
      }
      ctx.textAlign = 'left';
      ctx.fillStyle = '#8f86a8';
      ctx.font = '700 23px ' + CARD_FONT;
      ctx.fillText(r.label, PAD + 32, mid + 1);
      var lw = ctx.measureText(r.label).width;
      ctx.textAlign = 'right';
      ctx.fillStyle = r.empty ? '#a79dc0' : '#40365c';
      ctx.font = '800 24px ' + CARD_FONT;
      ctx.fillText(cardEllipsis(ctx, r.value, INNER - 64 - lw - 28), W - PAD - 32, mid + 1);
    });
    boxes.record = { x: PAD, y: recTop, w: INNER, h: recH };

    /* v0.9.25 — 3년 참가 요약 띠: 작은 이름표 + 참가 요약 한 줄(「축제 10/12 참가 · 대회 2/3 참가 · 노아 생일 1/3」)
       + 등급 · 순위 줄. live는 지금 세이브의 기록, archive(기록 없음)는 참가 요약이 저장돼 있지 않다고 적는다. */
    var bandX = PAD + 22, bandW = INNER - 44, bandTop = recTop + 222, bandH = 60;
    ctx.fillStyle = 'rgba(169,139,247,0.10)';
    cardRoundRect(ctx, bandX, bandTop, bandW, bandH, 18); ctx.fill();
    ctx.strokeStyle = 'rgba(124,88,220,0.16)'; ctx.lineWidth = 1.5;
    cardRoundRect(ctx, bandX, bandTop, bandW, bandH, 18); ctx.stroke();
    ctx.textAlign = 'left';
    ctx.font = '900 17px ' + CARD_FONT;
    var pillTxt = '3년 참가 요약';
    var pillW = Math.ceil(ctx.measureText(pillTxt).width) + 22, pillH = 27, pillY = bandTop + 4;
    ctx.fillStyle = 'rgba(124,88,220,0.14)';
    cardRoundRect(ctx, bandX + 12, pillY, pillW, pillH, 13); ctx.fill();
    ctx.fillStyle = '#6a48c4';
    ctx.fillText(pillTxt, bandX + 12 + 11, pillY + pillH / 2 + 1);
    var line1X = bandX + 12 + pillW + 10;
    var line1MaxW = bandX + bandW - 12 - line1X;
    var recapLine, recapSub, recapEmpty;
    if (data.recap) {
      recapLine = data.recap.text || '';
      recapSub = data.recap.sub || '';
      recapEmpty = false;
    } else {
      recapLine = '기록 없음';
      recapSub = '이 기록에는 참가 요약이 저장되지 않았어요.';
      recapEmpty = true;
    }
    ctx.fillStyle = recapEmpty ? '#a79dc0' : '#40365c';
    var l1Size = cardFitSize(ctx, recapLine, line1MaxW, recapEmpty ? '800' : '900', 25, 16);
    var l1Shown = ctx.measureText(recapLine).width <= line1MaxW ? recapLine : cardEllipsis(ctx, recapLine, line1MaxW);
    ctx.fillText(l1Shown, line1X, bandTop + 16 + 1);
    ctx.fillStyle = '#8f86a8';
    var l2MaxW = bandW - 24;
    var l2Size = cardFitSize(ctx, recapSub, l2MaxW, '700', 20, 14);
    var l2Shown = ctx.measureText(recapSub).width <= l2MaxW ? recapSub : cardEllipsis(ctx, recapSub, l2MaxW);
    ctx.fillText(l2Shown, bandX + 12, bandTop + 41 + 1);
    boxes.recap = { x: bandX, y: bandTop, w: bandW, h: bandH, label: pillTxt, text: l1Shown, sub: l2Shown,
      lineSize: l1Size, subSize: l2Size, source: data.recap ? 'live' : 'none' };
    y = recTop + recH;

    /* 성장 능력치 8종 막대 (2열 × 4행) */
    var statsH = 34 + 4 * 40 + 2;
    var statsTop = 1266 - statsH;
    if (statsTop < y + 16) statsTop = y + 16;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#7452cf';
    ctx.font = '900 26px ' + CARD_FONT;
    ctx.fillText('성장 능력치', PAD, statsTop + 14);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#8f86a8';
    ctx.font = '700 21px ' + CARD_FONT;
    ctx.fillText('8종 · 100점 만점', W - PAD, statsTop + 15);

    var colGap = 32, colW = (INNER - colGap) / 2, rowY0 = statsTop + 34, sRowH = 40;
    data.stats.forEach(function (st, i) {
      var col = i % 2, row = Math.floor(i / 2);
      var x = PAD + col * (colW + colGap);
      var mid = rowY0 + row * sRowH + sRowH / 2 - 2;
      var labelW = 86, valW = 54;
      var barX = x + labelW + 4, barW = colW - labelW - valW - 8;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#6b5f88';
      ctx.font = '800 23px ' + CARD_FONT;
      ctx.fillText(st.name, x, mid);
      var barH = 16, barY = mid - barH / 2;
      ctx.fillStyle = 'rgba(64,54,92,0.10)';
      cardRoundRect(ctx, barX, barY, barW, barH, 8); ctx.fill();
      var ratio = Math.max(0, Math.min(1, st.value / 100));
      if (ratio > 0) {
        ctx.fillStyle = st.color;
        cardRoundRect(ctx, barX, barY, Math.max(barH, Math.round(barW * ratio)), barH, 8); ctx.fill();
      }
      ctx.textAlign = 'right';
      ctx.fillStyle = '#40365c';
      ctx.font = '800 23px ' + CARD_FONT;
      ctx.fillText(String(Math.round(st.value)), x + colW, mid);
    });
    boxes.stats = { x: PAD, y: statsTop, w: INNER, h: statsH };

    /* 서명 · 푸터 */
    ctx.strokeStyle = 'rgba(116,82,207,0.18)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(PAD, 1290); ctx.lineTo(W - PAD, 1290); ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#6b5f88';
    ctx.font = '800 30px ' + CARD_FONT;
    ctx.fillText(data.sign, cx, 1336);
    ctx.font = '700 20px ' + CARD_FONT;
    ctx.fillStyle = '#a79dc0';
    ctx.textAlign = 'left';
    ctx.fillText('NOAH MAKER · 노아의 3년', PAD, 1380);
    ctx.textAlign = 'right';
    ctx.fillText('dth99280-kgh.github.io/noah-maker', W - PAD, 1380);
    boxes.footer = { x: PAD, y: 1290, w: INNER, h: 100 };
    return boxes;
  }

  function cardBlobFromDataUrl(dataUrl) {
    try {
      var parts = String(dataUrl).split(',');
      var bin = atob(parts[1]);
      var arr = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      return new Blob([arr], { type: 'image/png' });
    } catch (e) { return null; }
  }

  /* 카드 한 장을 그려 PNG(dataUrl + Blob)로 만든다. toBlob이 실패하면 toDataURL로 폴백. */
  function renderEndingCard(data) {
    return cardLoadImage(data.art).then(function (img) {
      var canvas = document.createElement('canvas');
      var boxes = drawEndingCard(canvas, data, img);
      var dataUrl = '';
      try { dataUrl = canvas.toDataURL('image/png'); } catch (e) { dataUrl = ''; }
      return new Promise(function (resolve) {
        function finish(blob, fallback) {
          if (!blob && dataUrl) blob = cardBlobFromDataUrl(dataUrl);
          resolve({
            canvas: canvas, dataUrl: dataUrl, blob: blob || null, fallback: !!fallback,
            width: CARD_W, height: CARD_H, boxes: boxes, artLoaded: !!img
          });
        }
        if (canvas.toBlob) {
          try {
            canvas.toBlob(function (blob) {
              if (blob) finish(blob, false);
              else finish(null, true);
            }, 'image/png');
          } catch (e) { finish(null, true); }
        } else finish(null, true);
      });
    });
  }

  /* 기기 공유 시트가 파일 공유를 지원하는지 (지원할 때만 공유 버튼 노출) */
  function canSystemShare() {
    try {
      var nav = global.navigator;
      if (!nav || typeof nav.share !== 'function' || typeof nav.canShare !== 'function' || typeof global.File !== 'function') return false;
      var f = new global.File([new Blob(['1'], { type: 'image/png' })], 'a.png', { type: 'image/png' });
      return !!nav.canShare({ files: [f] });
    } catch (e) { return false; }
  }

  /* =========================================================
     v0.9.12 — 노아 메이커 도움말
     문장·수치는 js/data.js의 실제 값에서 만들어 규칙과 어긋나지 않게 한다.
     ========================================================= */
  var HELP_CAT_LABEL = { all: '전체', basic: '기본', grow: '육성', outing: '외출', adventure: '모험', ending: '결말', record: '기록' };
  var HELP_CATS = ['all', 'basic', 'grow', 'outing', 'adventure', 'ending', 'record'];

  function helpReqText(req) {
    if (!req) return '';
    var parts = [];
    if (req.stats) Object.keys(req.stats).forEach(function (k) { parts.push(statName(k) + ' ' + req.stats[k]); });
    if (req.reputation) parts.push('평판 ' + req.reputation);
    if (req.year) parts.push(req.year + '년차');
    return parts.join(' · ');
  }
  function helpNum(v) { return String(Math.round(Number(v) * 10) / 10); }
  function helpSigned(v) { var n = Math.round(Number(v) * 10) / 10; return (n > 0 ? '+' : '') + n; }
  function helpGainBits(gains, skip) {
    var bits = [];
    Object.keys(gains || {}).forEach(function (k) {
      var v = gains[k];
      if (!v) return;
      if (skip && skip.indexOf(k) >= 0) return;
      var nm = k === 'reputation' ? '평판' : statName(k);
      bits.push(nm + ' ' + helpSigned(v));
    });
    return bits.join(' · ');
  }
  function helpBytes(n) {
    var v = Number(n);
    if (!v || v < 0 || !isFinite(v)) return '';
    if (v < 1024) return Math.round(v) + ' B';
    if (v < 1024 * 1024) return Math.round(v / 1024) + ' KB';
    return (Math.round(v / 1024 / 10.24) / 100) + ' MB';
  }
  function helpActionLine(a, kind) {
    var bits = [];
    if (a.travel) return '<li class="help-row"><b>' + esc(a.name) + '</b><span>지도에서 갈 지역을 골라요 — <span class="nb">「외출·인연」</span>을 봐요</span></li>';
    if (kind === 'edu' && a.cost) bits.push('수업료 ' + a.cost + ' G');
    else if (kind === 'job' && a.pay) bits.push('급여 ' + a.pay + ' G');
    else if (a.cost) bits.push(a.cost + ' G');
    var g = helpGainBits(a.gains);
    if (g) bits.push(g);
    if (a.fatigue) bits.push('피로 ' + helpSigned(a.fatigue));
    if (a.stress) bits.push('스트레스 ' + helpSigned(a.stress));
    if (a.baseRate != null && a.baseRate < 1) bits.push('기본 성공률 ' + pct(a.baseRate) + '%');
    var req = helpReqText(a.req);
    return '<li class="help-row"><b>' + esc(a.name) + '</b><span>' + esc(bits.join(' · ')) + '</span>' +
      (req ? '<em class="help-req">열림 · ' + esc(req) + '</em>' : '') + '</li>';
  }
  function helpStatListHtml() {
    var growth = D.STATS.filter(function (s) { return s.group === 'growth'; });
    var cond = D.STATS.filter(function (s) { return s.group === 'cond'; });
    var out = '<div class="help-sub">성장 능력치 ' + growth.length + '종</div><ul class="help-stat-list">';
    out += growth.map(function (st) {
      var key = st.key;
      var ends = [];
      (D.ENDING_LIST || []).forEach(function (e) {
        if (e.rank === 'hidden' || !e.need || !e.need[key]) return;
        ends.push({ t: e.title, n: e.need[key] });
      });
      ends.sort(function (a, b) { return b.n - a.n; });
      var unlocks = [];
      D.EDU.concat(D.JOB).forEach(function (a) { if (a.req && a.req.stats && a.req.stats[key]) unlocks.push({ t: a.name, n: a.req.stats[key] }); });
      (D.REGIONS || []).forEach(function (r) { if (r.req && r.req.stats && r.req.stats[key]) unlocks.push({ t: r.name, n: r.req.stats[key] }); });
      (D.TOURNAMENTS || []).forEach(function (t) { if (t.req && t.req.stats && t.req.stats[key]) unlocks.push({ t: t.name, n: t.req.stats[key] }); });
      unlocks.sort(function (a, b) { return a.n - b.n; });
      var raises = [];
      D.EDU.concat(D.JOB, D.REST).forEach(function (a) { if (a.gains && a.gains[key] > 0) raises.push({ t: a.name, n: a.gains[key] }); });
      (D.ITEMS || []).forEach(function (it) { if (it.cat === 'decor' && it.passive && it.passive[key] > 0) raises.push({ t: it.name + ' 매주', n: it.passive[key] }); });
      if (key === 'confidence') raises.push({ t: '칭찬 매주 1번', n: 2 });
      raises.sort(function (a, b) { return b.n - a.n; });
      raises = raises.slice(0, 5);
      var uses = [];
      (D.FESTIVALS || []).forEach(function (f) { if (f.stat === key) uses.push(f.name); });
      (D.TOURNAMENTS || []).forEach(function (t) { if ((t.stats || []).indexOf(key) >= 0) uses.push(t.name); });
      (D.DUNGEON && D.DUNGEON.acts || []).forEach(function (a) { if (a.stat === key) uses.push('유적 「' + a.name + '」'); });
      var html = '<li class="help-stat" data-help-stat="' + key + '">' +
        '<div class="help-stat__top"><b>' + esc(st.name) + '</b><em>' + esc(st.note || '') + '</em></div>';
      if (ends.length) html += '<p><b>결말 조건</b>' + esc(ends.map(function (x) { return x.t + ' ' + x.n; }).join(' · ')) + '</p>';
      if (unlocks.length) html += '<p><b>열기</b>' + esc(unlocks.map(function (x) { return x.t + ' ' + x.n; }).join(' · ')) + '</p>';
      if (raises.length) html += '<p><b>올리기</b>' + esc(raises.map(function (x) { return x.t + ' ' + helpSigned(x.n); }).join(' · ')) + '</p>';
      if (uses.length) html += '<p><b>쓰임</b>' + esc(uses.join(' · ')) + '</p>';
      return html + '</li>';
    }).join('');
    out += '</ul>';
    out += '<div class="help-sub">컨디션 ' + cond.length + '종</div><ul class="help-stat-list">';
    var condHow = {
      happiness: '푹 쉬기 +3 · 나들이 +6 · 대화 +1 · 칭찬 +2 · 상담 +3 · 선물 · 쓰다듬기 +1. 매주 스트레스가 낮고 친밀도가 높을수록 조금씩 함께 올라요.',
      affection: '대화 · 칭찬 · 선물 · 나들이 +2 · 쓰다듬기 +0.3으로 올라요. 상담은 친밀도 ' + B.careCounselAffection + ' 이상부터 할 수 있어요.',
      fatigue: '40 · 60 · 80 이상이면 성공률이 ' + pct(B.fatiguePenalty.low) + '% · ' + pct(B.fatiguePenalty.mid) + '% · ' + pct(B.fatiguePenalty.high) + '% 떨어져요. 100이면 다음 주는 자동으로 푹 쉬어요. 푹 쉬기 -40 · 비타민 -14 · 병원 -10 · 햇살 커튼은 매주 -1이에요.',
      stress: '60 · 80 이상이면 성공률이 ' + pct(B.stressPenalty.mid) + '% · ' + pct(B.stressPenalty.high) + '% 떨어져요. 95 이상이면 다음 주에 탈진이 확정되고, 100을 넘기면 병원비 ' + B.woundCost + ' G가 나가요. 푹 쉬기 -28 · 상담 -18 · 나들이 -15 · 마음의 약 -25.'
    };
    out += cond.map(function (st) {
      var key = st.key;
      var ends = [];
      (D.ENDING_LIST || []).forEach(function (e) {
        if (e.rank === 'hidden' || !e.need || !e.need[key]) return;
        ends.push({ t: e.title, n: e.need[key] });
      });
      ends.sort(function (a, b) { return b.n - a.n; });
      var html = '<li class="help-stat" data-help-stat="' + key + '">' +
        '<div class="help-stat__top"><b>' + esc(st.name) + '</b><em>' + esc(st.note || '') + '</em></div>';
      if (ends.length) html += '<p><b>결말 조건</b>' + esc(ends.map(function (x) { return x.t + ' ' + x.n; }).join(' · ')) + '</p>';
      if (condHow[key]) html += '<p><b>어떻게</b>' + esc(condHow[key]) + '</p>';
      return html + '</li>';
    }).join('');
    out += '</ul>';
    var repEnds = [];
    (D.ENDING_LIST || []).forEach(function (e) { if (e.rank !== 'hidden' && e.need && e.need.rep) repEnds.push(e.title + ' ' + e.need.rep); });
    var repUnlocks = [];
    D.EDU.concat(D.JOB).forEach(function (a) { if (a.req && a.req.reputation) repUnlocks.push(a.name + ' ' + a.req.reputation); });
    (D.REGIONS || []).forEach(function (r) { if (r.req && r.req.reputation) repUnlocks.push(r.name + ' ' + r.req.reputation); });
    repUnlocks.sort(function (a, b) { return parseInt(a.split(' ').pop(), 10) - parseInt(b.split(' ').pop(), 10); });
    out += '<div class="help-block"><h4>그 밖에 — 평판</h4>' +
      '<p>평판은 최대 ' + B.reputationMax + '까지예요. 아르바이트에 성공하면 +1씩 오르지만 평판이 ' + B.jobRepMax + '를 넘으면 알바로는 더 오르지 않아요. 축제 · 대회 · 일부 이벤트 · 2회차 계승으로 더 올릴 수 있어요.</p>' +
      (repEnds.length ? '<p><b>결말 조건</b>' + esc(repEnds.join(' · ')) + '</p>' : '') +
      (repUnlocks.length ? '<p><b>열기</b>' + esc(repUnlocks.join(' · ')) + '</p>' : '') + '</div>';
    return out;
  }

  var UI = {
    current: null,
    prevStack: [],
    selKind: 'edu',
    selAction: null,
    plan: [],
    planSlot: null,
    planPickKind: 'edu',
    planNotice: null,
    planRec: null,
    planPresetName: '',
    outfitPresetName: '',
    roomPresetName: '',
    achFilter: 'all',
    achQuery: '',
    /* v0.9.18 — 꿈 보드 결말 목록 정렬 (화면 상태만, 세이브·밸런스 무관) */
    dreamSort: 'near',
    graphStat: 'all',
    graphPeriod: 'recent',
    shopTab: 'consume',
    /* v0.9.15 — 꾸미기·상점·가방 검색·필터 (화면 상태만, 세이브·밸런스 무관) */
    dressQuery: '', dressFilter: 'all',
    shopQuery: '', shopFilter: 'all',
    bagQuery: '', bagFilter: 'all',
    /* v0.9.16 — 도감(엔딩 도감·추억 앨범·인연 수첩) 검색·필터 (화면 상태만, 세이브·밸런스 무관) */
    collQuery: '', collFilter: 'all',
    giftOpen: false,
    lastLine: null,
    lastCareLine: null,

    show: function (name, opts) {
      opts = opts || {};
      /* v0.9.35 — 「관련 화면 보기」로 떠난 길(armed)이 아닌 다른 길로 지도를 떠나면 「마지막으로 본 일정」 표시를 조용히 정리한다 */
      if (UI.current === 'map' && name !== 'map' && UI.mapReturn && !UI.mapReturn.armed && UI.clearMapReturn) UI.clearMapReturn(true);
      var psh = document.getElementById('plan-sheet');
      if (psh && !psh.hidden) psh.hidden = true;
      var sm = document.getElementById('slot-modal');
      if (sm && !sm.hidden && UI.closeSlotModal) UI.closeSlotModal();
      if (!opts.noPush && UI.current && UI.current !== name) UI.prevStack.push(UI.current);
      if (opts.noPush) UI.prevStack = [];
      UI.current = name;
      $all('[data-screen]').forEach(function (s) { s.hidden = s.getAttribute('data-screen') !== name; });
      var withTabs = ['main', 'stats', 'bag', 'map'];
      var tabbar = document.querySelector('.tabbar');
      if (tabbar) tabbar.hidden = withTabs.indexOf(name) < 0;
      $all('.tab').forEach(function (t) {
        t.classList.toggle('is-active', t.getAttribute('data-tab') === name);
      });
      if (name === 'achievements' && UI.syncAchSearchInput) UI.syncAchSearchInput();
      /* v0.9.15 — 화면에 들어올 때 검색어·필터를 초기화하고 입력칸을 맞춘다 */
      if (name === 'dress' && UI.resetDressPick) UI.resetDressPick();
      if (name === 'shop' && UI.resetShopPick) UI.resetShopPick();
      if (name === 'bag' && UI.resetBagPick) UI.resetBagPick();
      if (name === 'collection' && UI.resetCollPick) UI.resetCollPick();
      var el = $('[data-screen="' + name + '"]');
      if (el) el.scrollTop = 0;
      var sc = el && el.querySelector('.page-scroll, .home-scroll, .ending-scroll');
      if (sc) sc.scrollTop = 0;
    },

    back: function () {
      var p = UI.prevStack.pop() || 'main';
      UI.show(p, { noPush: true });
    },

    /* ---------------- HOME ---------------- */
    renderHome: function (state) {
      var d = G.dateOf(state.week);
      $('#home-year').textContent = d.year + '년차';
      $('#home-date').textContent = d.month + '월 ' + d.weekOfMonth + '주';
      $('#home-gold').textContent = state.gold;
      /* v0.7.3 — 2회차 이상이면 홈 상단에 N회차 배지 */
      var loopEl = document.getElementById('home-loop');
      if (loopEl) {
        var loopOn = G.isLoopRun(state);
        loopEl.hidden = !loopOn;
        loopEl.textContent = loopOn ? G.loopLabel(state) : '';
        loopEl.setAttribute('data-loop', loopOn ? G.loopOf(state) : '1');
      }
      var noticeEl = document.getElementById('home-loop-notice');
      if (noticeEl) {
        var showNotice = G.isLoopRun(state) && state.week === 1 && !!(state.flags && state.flags.loopBonus);
        noticeEl.hidden = !showNotice;
        if (showNotice) {
          var b = D.BALANCE.loopBonus || { gold: 100, reputation: 1 };
          document.getElementById('home-loop-title').textContent = G.loopLabel(state) + ' · 이어진 인연 보너스';
          document.getElementById('home-loop-text').textContent =
            '지난 3년의 기억이 남아 있어요. 소지금 +' + b.gold + ' G · 평판 +' + b.reputation + ' 지급';
        }
      }
      $('#home-season').textContent = d.season;
      $('#home-status').textContent = G.statusLabel(state);
      $('#home-status').classList.toggle('is-sick', !!state.illness);
      var faceSrc = G.faceFor(state);
      var wearSrc = G.outfitPortrait(state);
      var portraitSrc = wearSrc || faceSrc;
      var faceEl = $('#home-face');
      faceEl.src = portraitSrc;
      faceEl.setAttribute('data-wear', wearSrc ? '1' : '0');
      var portBtn = document.getElementById('btn-portrait');
      if (portBtn) portBtn.classList.toggle('portrait--wear', !!wearSrc);
      if (!UI.lastLine) UI.lastLine = G.pickLine(state);
      $('#home-line').textContent = UI.lastLine;

      /* v0.3.1 — 노아가 살아 움직이는 홈 연출 (기분·친밀도·계절 분위기) */
      var mood = G.moodOf(state);
      var bond = G.affectionTier(state);
      var heroEl = document.getElementById('home-hero');
      if (heroEl) {
        heroEl.setAttribute('data-mood', mood);
        heroEl.setAttribute('data-bond', bond);
        heroEl.setAttribute('data-season', d.season);
      }
      var weatherEl = document.getElementById('home-weather');
      if (weatherEl) weatherEl.setAttribute('data-season', d.season);
      var mainEl = document.getElementById('screen-main');
      if (mainEl) {
        mainEl.setAttribute('data-mood', mood);
        mainEl.setAttribute('data-bond', bond);
      }
      var lids = document.getElementById('home-lids');
      if (lids) lids.classList.toggle('is-off', /sleep/.test(faceSrc));
      var bubbleEl = document.getElementById('home-bubble');
      if (bubbleEl) bubbleEl.setAttribute('data-mood', mood);

      var s = state.stats;
      UI.setGauge('fatigue', s.fatigue);
      UI.setGauge('stress', s.stress);
      UI.setGauge('happy', s.happiness);

      var keys = ['intel', 'sense', 'charm', 'stamina'];
      $('#home-chips').innerHTML = keys.map(function (k) {
        return '<div class="chip"><span>' + statName(k) + '</span><b>' + Math.round(s[k]) + '</b></div>';
      }).join('') +
        '<button class="chip chip--link" data-go="stats">능력치 12종 전체 보기 →</button>';

      /* v0.4 — 방에 놓은 가구와 입고 있는 액세서리
         v0.8.3 — 홈 방에 놓인 가구를 작은 소품 카드로 깔고, 누르면 노아가 반응한다 */
      var dress = G.dressSummary(state);
      var decEl = document.getElementById('home-decor');
      if (decEl) {
        if (dress.furniture.length) {
          decEl.classList.remove('is-empty');
          decEl.innerHTML = dress.furniture.map(function (it) {
            return '<button class="hero__prop" type="button" data-prop="' + it.id + '" data-furn-tap="' + it.id + '"'
              + ' aria-label="' + esc(it.name) + ' 톡톡 · 노아의 반응 보기" title="' + esc(it.name) + '">'
              + propImg(it.id, 'hero__prop-art', it.name)
              + '<i class="hero__prop-fx" aria-hidden="true">✦</i></button>';
          }).join('');
        } else {
          decEl.classList.add('is-empty');
          decEl.innerHTML = '<button class="hero__decor-add" type="button" data-go-decor="1">＋ 방 꾸미기</button>';
        }
      }
      var accEl = document.getElementById('home-acc');
      if (accEl) {
        if (dress.acc) {
          accEl.hidden = false;
          accEl.setAttribute('data-acc', dress.acc.id);
          accEl.setAttribute('title', dress.acc.name);
          accEl.innerHTML = propIcon(dress.acc.id);
        } else {
          accEl.hidden = true;
          accEl.removeAttribute('data-acc');
          accEl.innerHTML = '';
        }
      }
      /* v0.5.2 — 액세서리를 초상 위에 직접 얹는다 */
      var artEl = document.getElementById('home-acc-art');
      if (artEl) {
        artEl.innerHTML = dress.acc ? accOverlay(dress.acc.id, portraitSrc) : '';
        artEl.setAttribute('data-acc', dress.acc ? dress.acc.id : '');
      }
      var dsEl = document.getElementById('home-dress-state');
      if (dsEl) dsEl.innerHTML = esc(dress.outfit.name) + (dress.acc ? '<i>' + esc(dress.acc.name) + '</i>' : '');
      var csEl = document.getElementById('home-coll-state');
      if (csEl) {
        var sum = UI.archiveSummary();
        csEl.textContent = sum.endings + ' / ' + sum.total + (sum.clears ? ' · ' + sum.clears + '회 클리어' : '');
      }
      /* v0.9.0 — 업적 달성 수 · 표시 중인 칭호 */
      var achSum = G.achievementSummary(state);
      var achEl = document.getElementById('home-ach-state');
      if (achEl) achEl.textContent = achSum.done + ' / ' + achSum.total;
      /* v0.9.4 — 노아의 일기 편수 */
      var diaryEl = document.getElementById('home-diary-state');
      if (diaryEl) {
        var diaryCount = Array.isArray(state.diary) ? state.diary.length : 0;
        diaryEl.textContent = diaryCount + '편';
      }
      var titleBox = document.getElementById('home-title');
      if (titleBox) {
        if (achSum.title && achSum.titleName) {
          titleBox.hidden = false;
          titleBox.setAttribute('data-title', achSum.title);
          var tIcon = document.getElementById('home-title-icon');
          if (tIcon) tIcon.textContent = achSum.titleIcon || '🏅';
          var tTxt = document.getElementById('home-title-text');
          if (tTxt) tTxt.textContent = achSum.titleName;
        } else {
          titleBox.hidden = true;
          titleBox.removeAttribute('data-title');
        }
      }

      /* v0.5.1 — 노아의 제안 · 꿈 보드 상태 */
      var propEl = document.getElementById('home-proposal');
      if (propEl) {
        var prop = G.proposalFor(state);
        UI.prop = prop;
        propEl.hidden = !prop;
        if (prop) {
          document.getElementById('home-proposal-title').textContent = prop.title;
          document.getElementById('home-proposal-line').textContent = prop.line +
            (prop.cost ? ' (' + prop.action.name + ' · ' + prop.cost + ' G)' : (prop.pay ? ' (' + prop.action.name + ' · +' + prop.pay + ' G)' : ' (' + prop.action.name + ')'));
          document.getElementById('btn-proposal-yes').disabled = prop.cost > state.gold;
        }
      }
      /* v0.8.1 — 주말 랜덤 이벤트 카드 */
      UI.renderWeekend(state);
      /* v0.9.13 — 노아 생일 카드 */
      UI.renderBirthday(state);
      var dreamState = document.getElementById('home-dream-state');
      if (dreamState) {
        var board = G.dreamBoard(state);
        var lead = board.pin || board.top;
        dreamState.textContent = lead ? lead.title + ' ' + lead.pct + '%' : '—';
        var dreamBtn = document.getElementById('btn-home-dream');
        if (dreamBtn) {
          var dreamLbl = dreamBtn.querySelector('span');
          if (dreamLbl) dreamLbl.textContent = board.pin ? '꽂은 꿈' : '꿈 보드';
          if (board.pin) dreamBtn.setAttribute('data-pin', '1');
          else dreamBtn.removeAttribute('data-pin');
        }
        if (lead) dreamState.setAttribute('title', (board.pin ? '꽂아 둔 꿈 · ' : '가장 가까운 결말 · ') + lead.title + ' ' + lead.pct + '%');
      }

      var cost = B.livingCost + B.livingStep * (d.year - 1);
      $('#month-title').textContent = d.year + '년차 ' + d.month + '월';
      $('#month-week').textContent = '4주 중 ' + d.weekOfMonth + '주';
      var dots = '';
      for (var i = 1; i <= 4; i++) dots += '<i class="' + (i <= d.weekOfMonth ? 'on' : '') + '"></i>';
      $('#month-dots').innerHTML = dots;
      $('#month-foot').textContent = '이번 달 생활비 ' + cost + ' G · 평가까지 ' + (5 - d.weekOfMonth) + '주';

      if (state.week > 144) {
        $('#btn-plan').textContent = '결말 보기';
      } else {
        $('#btn-plan').textContent = '이번 주 일정 짜기';
      }

      var talkBtn = $('#btn-talk');
      var cs = G.careStatus(state);
      var careBits = [];
      careBits.push(cs.talk ? '대화 가능' : '대화 완료');
      careBits.push(cs.praise ? '칭찬 가능' : '칭찬 완료');
      if (cs.talk || cs.praise || cs.counsel) $('#talk-state').textContent = careBits[0];
      else $('#talk-state').textContent = '이번 주 완료';
      talkBtn.disabled = false;

      var lastEl = document.getElementById('home-last');
      if (lastEl) {
        var h = state.history && state.history.length ? state.history[state.history.length - 1] : null;
        if (h) {
          var act = D.ACTION_MAP[h.action];
          lastEl.hidden = false;
          lastEl.querySelector('.last-card__label').textContent = '지난주';
          document.getElementById('last-action').textContent = act ? act.name : h.action;
          var parts = [];
          if (h.forced) parts.push('자동 휴식');
          else if (act && act.baseRate < 1) parts.push(h.success ? '성공' : '아쉬움');
          else parts.push('완료');
          var dl = h.deltas || {};
          var order = ['intel', 'stamina', 'sense', 'creativity', 'charm', 'morality', 'social', 'confidence', 'happiness', 'affection'];
          var picked = order.filter(function (k) { return dl[k]; })
            .sort(function (a, b) { return Math.abs(dl[b]) - Math.abs(dl[a]); })
            .slice(0, 2);
          if (!picked.length && dl.fatigue) picked = ['fatigue'];
          picked.forEach(function (k) {
            var v = Math.round(dl[k] * 10) / 10;
            parts.push(statName(k) + ' ' + (v > 0 ? '+' : '') + v);
          });
          if (h.gold) parts.push('소지금 ' + (h.gold > 0 ? '+' : '') + h.gold + ' G');
          document.getElementById('last-result').textContent = parts.join(' · ');
          /* v0.9.5 — 지난주에 가장 많이 오른 성장 능력치 한 줄 (오른 것이 없으면 생략) */
          var growthEl = document.getElementById('last-growth');
          if (growthEl) {
            var topGrowth = G.lastWeekTopGrowth(state);
            if (topGrowth) {
              growthEl.hidden = false;
              growthEl.textContent = '가장 많이 오른 능력치: ' + topGrowth.name + ' ' + graphDeltaText(topGrowth.delta);
            } else {
              growthEl.hidden = true;
              growthEl.textContent = '';
            }
          }
        } else {
          lastEl.hidden = false;
          lastEl.querySelector('.last-card__label').textContent = 'TIP';
          document.getElementById('last-action').textContent = '아직 일정을 정하지 않았어요';
          document.getElementById('last-result').textContent = '카페 알바로 돈을 벌고, 학문·요리로 능력을 올려 보세요.';
          var growthTip = document.getElementById('last-growth');
          if (growthTip) { growthTip.hidden = true; growthTip.textContent = ''; }
        }
      }

      var note = '';
      if (state.illness) {
        var ill = D.ILLNESS[state.illness.id];
        note = (ill ? ill.name : '병') + ' 앓는 중이에요 (' + state.illness.weeks + '주 남음). 휴식·병원·약으로 낫게 해 주세요.';
      } else if (state.week > 144) note = '3년이 끝났어요. 결말을 확인해 보세요.';
      else if (s.fatigue >= 100) note = '피로가 100이에요. 다음 일정은 자동으로 휴식이 됩니다.';
      else if (s.fatigue >= 90 || s.stress >= 90) note = '지금 상태면 다음 주에 병이 올 수 있어요. 꼭 쉬어 주세요.';
      else if (s.fatigue >= 80) note = '피로가 높아요. 쉬어 주지 않으면 성공률이 크게 떨어져요.';
      else if (s.stress >= 80) note = '스트레스가 위험해요. 상담이나 휴식이 필요해요.';
      else if (state.gold < cost) note = '생활비(' + cost + ' G)보다 소지금이 적어요. 알바로 돈을 벌어 두세요.';
      $('#home-note').textContent = note;

      /* v0.3 — 노아의 속마음 (주마다 바뀐다) */
      if (!UI.heart || UI.heart.week !== state.week) {
        UI.heart = { week: state.week, h: G.heartLine(state) };
      }
      var heart = UI.heart.h;
      var hl = document.getElementById('home-heart-line');
      if (hl) {
        hl.textContent = '“' + heart.line + '”';
        var he = document.getElementById('home-heart-extra');
        if (he) he.textContent = heart.extra || '';
      }

      /* v0.6 — 이번 주 전국 대회 배너 */
      var htb = document.getElementById('home-tour');
      if (htb) {
        var tourDue = G.tournamentDue(state);
        if (tourDue && state.week <= 48 * B.totalYears) {
          var tst = G.tournamentStatus(state, tourDue);
          htb.hidden = false;
          htb.disabled = !!tst.done;
          htb.classList.toggle('is-done', !!tst.done);
          document.getElementById('home-tour-name').textContent = tourDue.name;
          document.getElementById('home-tour-sub').textContent = tst.done
            ? '참가 완료 · ' + tst.result.rank + '위'
            : (tst.unlocked ? tourDue.sub + ' · 참가하기 →' : tst.need + ' 필요 · 조건 보기 →');
        } else {
          htb.hidden = true;
        }
      }

      /* v0.3 — 이번 주 축제 배너 */
      var fb = document.getElementById('home-fest');
      if (fb) {
        var due = G.festivalDue(state);
        if (due) {
          var fs = G.festivalStatus(state, due);
          fb.hidden = false;
          fb.disabled = !!fs.done;
          fb.classList.toggle('is-done', !!fs.done);
          document.getElementById('home-fest-name').textContent = due.name;
          document.getElementById('home-fest-sub').textContent = fs.done
            ? '이번 해 참가 완료 · ' + fs.rank + ' 등급'
            : due.sub + ' · 참가하기 →';
        } else {
          fb.hidden = true;
        }
      }
    },

    setGauge: function (kind, v) {
      var bar = $('#g-' + kind);
      var val = $('#g-' + kind + '-val');
      if (bar) bar.style.width = Math.max(0, Math.min(100, v)) + '%';
      if (val) val.textContent = Math.round(v);
    },

    touchLine: function (state, line) {
      UI.lastLine = line || G.pickLine(state);
      $('#home-line').textContent = UI.lastLine;
      var b = $('#home-bubble');
      b.classList.remove('is-pop');
      void b.offsetWidth;
      b.classList.add('is-pop');
    },

    /* v0.8.0 — 쓰다듬기 연출 (하트·반짝이·잠결) */
    petFx: function (kind) {
      var el = document.getElementById('home-hearts');
      var port = document.getElementById('btn-portrait');
      if (el) {
        el.setAttribute('data-fx', kind || 'heart');
        el.classList.remove('is-on');
        void el.offsetWidth;
        el.classList.add('is-on');
      }
      if (port) {
        port.classList.remove('is-pet');
        void port.offsetWidth;
        port.classList.add('is-pet');
      }
      return !!(el && port);
    },

    /* v0.8.3 — 방 가구 톡톡: 가구별 노아의 짧은 반응 (연출만, 밸런스 영향 없음) */
    furnIdx: {},
    furnTapped: function (id) {
      var r = (D.FURN_REACT || {})[id];
      if (!r || !r.lines || !r.lines.length) return null;
      var i = UI.furnIdx[id] || 0;
      UI.furnIdx[id] = (i + 1) % r.lines.length;
      var out = { id: id, name: r.name || id, line: r.lines[i], sfx: r.sfx || 'do', index: i };
      UI.lastFurn = out;
      return out;
    },
    furnFx: function (id) {
      var el = document.querySelector('#home-decor [data-furn-tap="' + id + '"]');
      UI.lastFurnFx = id;
      if (!el) return false;
      el.classList.remove('is-tap');
      void el.offsetWidth;
      el.classList.add('is-tap');
      return true;
    },

    /* ---------------- WEEKEND (v0.8.1) ----------------
       일정을 마치고 주말로 넘어갈 때 확률로 열린 이야기 카드.
       홈에서 선택지 2개 중 하나를 고르면 결과와 효과 태그가 카드에 남고, 「확인」으로 닫는다.
    ------------------------------------------------------------ */
    weekendEv: function (id) {
      var ev = null;
      (D.WEEKEND_EVENTS || []).forEach(function (e) { if (e.id === id) ev = e; });
      return ev;
    },

    renderWeekend: function (state) {
      var card = document.getElementById('home-weekend');
      if (!card || !state) return null;
      var res = G.weekendResultOf(state);
      var ev = res ? this.weekendEv(res.id) : G.pendingWeekend(state);
      if (!res && !ev) { card.hidden = true; return null; }
      card.hidden = false;
      var tag = card.querySelector('.weekend-card__tag');
      var img = document.getElementById('home-weekend-img');
      var imgBox = card.querySelector('.weekend-card__img');
      var title = document.getElementById('home-weekend-title');
      var text = document.getElementById('home-weekend-text');
      var chBox = document.getElementById('home-weekend-choices');
      var ocBox = document.getElementById('home-weekend-outcome');
      var result = document.getElementById('home-weekend-result');
      var tags = document.getElementById('home-weekend-tags');
      var src = (ev && ev.img) ? ev.img : (res && res.img) || '';
      if (imgBox) imgBox.hidden = !src;
      if (img && src) { img.src = src; img.setAttribute('alt', (ev && ev.title) || (res && res.title) || '주말 풍경'); }
      if (res) {
        card.classList.add('is-done');
        if (tag) tag.textContent = '주말의 마을 · 돌아보기';
        if (title) title.textContent = res.title || '주말 이야기';
        if (text) { text.textContent = (ev && ev.text) || ''; text.hidden = !(ev && ev.text); }
        if (chBox) { chBox.hidden = true; chBox.innerHTML = ''; }
        if (ocBox) ocBox.hidden = false;
        if (result) { result.hidden = false; result.textContent = res.text || ''; }
        if (tags) tags.innerHTML = (res.tags || []).map(function (t) {
          return '<span class="tag ' + (t.good ? 'up' : 'down') + '">' + esc(t.text) + '</span>';
        }).join('');
      } else {
        card.classList.remove('is-done');
        if (tag) tag.textContent = '주말의 마을';
        if (title) title.textContent = ev.title;
        if (text) { text.textContent = ev.text; text.hidden = false; }
        if (chBox) {
          chBox.hidden = false;
          chBox.innerHTML = ev.choices.map(function (c, i) {
            return '<button class="weekend-choice" type="button" data-weekend-choice="' + i + '">' +
              '<span>' + esc(c.label) + '</span><i>›</i></button>';
          }).join('');
        }
        if (ocBox) ocBox.hidden = true;
        if (result) result.hidden = true;
        if (tags) tags.innerHTML = '';
      }
      return { id: (ev && ev.id) || (res && res.id), done: !!res };
    },

    /* ---------------- v0.9.13 — 노아 생일 카드 (홈) ---------------- */
    renderBirthday: function (state) {
      var card = document.getElementById('home-birthday');
      if (!card || !state) return null;
      var info = G.noahBirthday(state);
      if (!info || !info.isNow) {
        card.hidden = true;
        card.classList.remove('is-done', 'is-party');
        card.removeAttribute('data-year');
        return null;
      }
      card.hidden = false;
      card.setAttribute('data-year', String(info.year));
      card.setAttribute('data-done', info.done ? '1' : '0');
      card.classList.toggle('is-done', info.done);
      card.classList.toggle('is-party', info.done);
      var tag = document.getElementById('home-birthday-tag');
      var title = document.getElementById('home-birthday-title');
      var sub = document.getElementById('home-birthday-sub');
      var lines = document.getElementById('home-birthday-lines');
      var btn = document.getElementById('btn-birthday-celebrate');
      if (tag) tag.textContent = '🎂 노아의 생일 · ' + info.year + '년차';
      if (info.done) {
        if (title) title.textContent = info.doneTitle;
        if (sub) sub.textContent = info.doneLine;
        if (lines) {
          lines.hidden = false;
          lines.innerHTML = info.lines.map(function (l) { return '<p>' + esc(l) + '</p>'; }).join('');
        }
        if (btn) { btn.hidden = false; btn.disabled = true; btn.textContent = info.doneButton; }
      } else {
        if (title) title.textContent = info.title;
        if (sub) sub.textContent = info.sub;
        if (lines) { lines.hidden = true; lines.innerHTML = ''; }
        if (btn) { btn.hidden = false; btn.disabled = false; btn.textContent = info.button; }
      }
      return { isNow: true, done: info.done, year: info.year };
    },

    /* ---------------- SCHEDULE ---------------- */
    renderSchedule: function (state) {
      var d = G.dateOf(state.week);
      $('#sched-date').textContent = d.month + '월 ' + d.weekOfMonth + '주';
      $('#sched-gold').textContent = state.gold;
      $all('#sched-seg .seg__btn').forEach(function (b) {
        b.classList.toggle('is-active', b.getAttribute('data-kind') === UI.selKind);
      });
      var list = UI.selKind === 'edu' ? D.EDU : UI.selKind === 'job' ? D.JOB : D.REST;
      var html = list.map(function (a) {
        var u = G.unlockInfo(state, a);
        var chk = G.checkAction(state, a.id);
        var lockedReq = !u.ok;
        var sickBlock = !!(state.illness && a.heavy);
        var poor = a.cost > state.gold;
        var rate = lockedReq ? 0 : G.rateFor(state, a);
        var gains = Object.keys(a.gains).map(function (k) {
          var v = a.gains[k];
          return '<span class="tag ' + (v > 0 ? 'up' : 'down') + '">' + statName(k) + ' ' + (v > 0 ? '+' : '') + n1(v) + '</span>';
        }).join('');
        var body = '';
        if (a.fatigue) body += '<span class="tag ' + (a.fatigue > 0 ? 'down' : 'up') + '">피로 ' + (a.fatigue > 0 ? '+' : '') + a.fatigue + '</span>';
        if (a.stress) body += '<span class="tag ' + (a.stress > 0 ? 'down' : 'up') + '">스트레스 ' + (a.stress > 0 ? '+' : '') + a.stress + '</span>';
        if (a.cureAll) body += '<span class="tag up">병 치료</span>';
        var costTxt = a.pay ? '+' + a.pay + ' G' : (a.cost ? '-' + a.cost + ' G' : '무료');
        var costCls = a.pay ? 'cost--free' : (a.cost ? 'cost--pay' : 'cost--free');
        var rateTxt = lockedReq ? '잠김' : (rate >= 1 ? '성공 확정' : '성공률 ' + pct(rate) + '%');
        var lockTag = '';
        if (lockedReq) lockTag = '<span class="tag lock">' + esc(u.text) + ' 필요</span>';
        else if (sickBlock) lockTag = '<span class="tag down">아플 때는 못 해요</span>';
        else if (poor) lockTag = '<span class="tag down">소지금 부족</span>';
        var disabled = lockedReq || sickBlock || (poor && !a.cureAll);
        return '<button class="act-card' + (UI.selAction === a.id ? ' is-sel' : '') + (disabled ? ' is-locked' : '') + '"' +
          ' data-action="' + a.id + '" data-locked="' + (lockedReq ? '1' : '0') + '">' +
          '<img class="act-card__img" src="' + a.icon + '" alt="">' +
          '<span class="act-card__body">' +
            '<span class="act-card__top"><span class="act-card__name">' + a.name + '</span>' +
              '<span class="act-card__cost ' + costCls + '">' + costTxt + '</span></span>' +
            '<span class="act-card__desc">' + a.desc + '</span>' +
            '<span class="act-card__meta">' + gains + body +
              '<span class="tag rate">' + rateTxt + '</span>' + lockTag +
            '</span>' +
          '</span></button>';
      }).join('');
      /* v0.6 — 이번 주 전국 대회 배너 (일정 화면 맨 위) */
      var tourBanner = '';
      var dueTour = state.week <= 48 * B.totalYears ? G.tournamentDue(state) : null;
      if (dueTour) {
        var tsT = G.tournamentStatus(state, dueTour);
        tourBanner = '<button class="fest-banner fest-banner--tour tour-banner" id="sched-tour" type="button" data-tour-go="' + dueTour.id + '"' +
          (tsT.done ? ' disabled' : '') + '>' +
          '<span class="fest-banner__tag">이번 주 대회</span>' +
          '<span class="fest-banner__body"><b>' + esc(dueTour.name) + '</b><em>' +
          (tsT.done ? '참가 완료 · ' + tsT.result.rank + '위' :
            (tsT.unlocked ? '참가비 ' + tsT.cost + ' G · ' + esc(dueTour.sub) + ' →' : esc(tsT.need) + ' 필요 · 조건 보기 →')) +
          '</em></span></button>';
      }
      $('#sched-list').innerHTML = tourBanner + html;

      var sel = UI.selAction ? D.ACTION_MAP[UI.selAction] : null;
      var info = $('#sched-info');
      var btn = $('#btn-exec');
      if (sel) {
        var sChk = G.checkAction(state, sel.id);
        if (!sChk.ok) {
          info.innerHTML = '<b>' + esc(sel.name) + '</b> · ' + esc(sChk.reason);
          btn.disabled = true;
        } else if (sel.kind === 'job') {
          info.innerHTML = '<b>' + esc(sel.name) + '</b> · 약 ' + Math.round(sel.pay * 0.45) + '~' + sel.pay + ' G를 벌어요';
          btn.disabled = false;
        } else if (sel.cost) {
          info.innerHTML = '<b>' + esc(sel.name) + '</b> · ' + sel.cost + ' G를 쓰고 진행해요';
          btn.disabled = false;
        } else {
          info.innerHTML = '<b>' + esc(sel.name) + '</b> · 진행해요';
          btn.disabled = false;
        }
        btn.textContent = '실행하기';
      } else {
        info.textContent = '카드를 골라 주세요';
        btn.disabled = true;
        btn.textContent = '실행하기';
      }
      if (state.stats.fatigue >= 100) {
        info.innerHTML = '<b>피로 100</b> · 이번 주는 자동으로 휴식합니다';
      }
      UI.updateSchedPlanBtn(state);
      UI.renderSchedPreview(state, sel);
    },

    /* v0.9.2 — 일정 화면 상단 「한 달 계획」 바로가기 버튼 (채운 칸 개수 표시) */
    updateSchedPlanBtn: function (state) {
      var btn = document.getElementById('btn-sched-plan');
      if (!btn) return null;
      var acts = (UI.plan && UI.plan.length) ? UI.plan
        : ((state && state.monthPlan && Array.isArray(state.monthPlan.actions)) ? state.monthPlan.actions : []);
      var n = planFilled(acts);
      var max = (D.BALANCE && D.BALANCE.weeksPerMonth) || 4;
      var cnt = document.getElementById('sched-plan-count');
      if (cnt) cnt.textContent = n > 0 ? '(' + n + '/' + max + ')' : '';
      btn.classList.toggle('has-plan', n > 0);
      btn.setAttribute('aria-label', '한 달 계획 열기' + (n > 0 ? ' — ' + n + ' / ' + max + '주 채워 둠' : ' — 아직 비어 있음'));
      return n;
    },

    /* v0.8.0 — 골랐을 때 바로 보이는 「이번 주 예상」 바 */
    renderSchedPreview: function (state, sel) {
      var box = document.getElementById('sched-prev');
      var addBtn = document.getElementById('btn-plan-add');
      if (!box) return null;
      if (!sel || !G.checkAction(state, sel.id).ok) {
        box.hidden = true;
        if (addBtn) addBtn.hidden = true;
        return null;
      }
      var pv = G.previewAction(state, sel.id);
      if (!pv || !pv.ok) { box.hidden = true; if (addBtn) addBtn.hidden = true; return null; }
      box.hidden = false;
      if (addBtn) {
        addBtn.hidden = false;
        addBtn.disabled = (UI.plan || []).length >= D.BALANCE.weeksPerMonth;
        addBtn.textContent = '＋ 4주 계획';
      }
      var rateEl = document.getElementById('sched-prev-rate');
      if (rateEl) rateEl.textContent = pv.forced ? '자동 휴식' : (pv.rate >= 1 ? '성공 확정' : '성공 ' + Math.round(pv.rate * 100) + '%');
      var chips = [];
      D.STATS.forEach(function (s) {
        var v = pv.stats[s.key];
        if (!v) return;
        if (s.key === 'fatigue' || s.key === 'stress') return;   // 아래 「→」줄에 변화량과 함께 보여 줌
        chips.push('<span class="tag ' + (v > 0 ? 'up' : 'down') + '">' + esc(s.name) + ' ' + (v > 0 ? '+' : '') + n1(v) + '</span>');
      });
      if (pv.gold.expect) chips.push('<span class="tag ' + (pv.gold.expect > 0 ? 'up' : 'down') + '">' + (pv.gold.expect > 0 ? '+' : '') + pv.gold.expect + ' G</span>');
      if (!chips.length) chips.push('<span class="tag">변화 없음</span>');
      var chipsEl = document.getElementById('sched-prev-chips');
      if (chipsEl) chipsEl.innerHTML = chips.join('');
      var afterEl = document.getElementById('sched-prev-after');
      if (afterEl) {
        var fv = pv.stats.fatigue, sv = pv.stats.stress;
        afterEl.innerHTML = '→ 피로 <b>' + pv.after.fatigue + '</b>' + (fv ? ' (' + (fv > 0 ? '+' : '') + n1(fv) + ')' : '') +
          ' · 스트레스 <b>' + pv.after.stress + '</b>' + (sv ? ' (' + (sv > 0 ? '+' : '') + n1(sv) + ')' : '') +
          ' · 소지금 <b>' + pv.after.gold + ' G</b>';
      }
      var warnEl = document.getElementById('sched-prev-warn');
      if (warnEl) {
        var worst = null;
        pv.warnings.forEach(function (w) { if (!worst || (worst.level !== 'danger' && w.level === 'danger')) worst = w; });
        warnEl.hidden = !worst;
        if (worst) {
          warnEl.setAttribute('data-level', worst.level);
          warnEl.textContent = (worst.level === 'danger' ? '⚠ ' : '· ') + worst.text;
        }
      }
      return pv;
    },

    /* v0.8.0 — 4주 계획 예상 시트 · v0.8.2 한 달 계획 · 한 번에 실행 */
    planOpen: function (state) {
      var sh = document.getElementById('plan-sheet');
      if (!sh) return null;
      var run = null;
      sh.hidden = false;
      /* v0.9.1 — 세이브에 담아 둔 한 달 계획을 불러온다 (주차가 지났으면 지난 주차는 덜어 낸 채로) */
      UI.plan = (state && G.syncMonthPlan) ? G.syncMonthPlan(state).actions.slice() : (UI.plan ? UI.plan.slice() : []);
      UI.planSlot = null;
      UI.planNotice = null;
      UI.planPresetName = '';
      UI.updateSchedPlanBtn(state);
      run = UI.renderPlanSheet(state);
      return run;
    },
    /* v0.9.1 — 세이브의 한 달 계획을 UI.plan으로 다시 읽는다 (한 주를 실행해 주차가 바뀌었을 때) */
    planSync: function (state) {
      UI.planRec = null;
      if (!state || !G.syncMonthPlan) { UI.plan = []; UI.updateSchedPlanBtn(state); return UI.plan.slice(); }
      UI.plan = G.syncMonthPlan(state).actions.slice();
      UI.updateSchedPlanBtn(state);
      return UI.plan.slice();
    },
    planClose: function () {
      var sh = document.getElementById('plan-sheet');
      if (sh) sh.hidden = true;
      UI.planSlot = null;
      return true;
    },
    planIsOpen: function () {
      var sh = document.getElementById('plan-sheet');
      return !!(sh && !sh.hidden);
    },
    /* v0.8.2 — 1~4주 칸을 눌러 그 주의 일정을 직접 고친다 */
    planSlotOpen: function (state, idx) {
      if (!UI.plan) UI.plan = [];
      var slot = (typeof idx === 'number' && idx >= 0) ? idx : 0;
      if (slot >= D.BALANCE.weeksPerMonth) slot = D.BALANCE.weeksPerMonth - 1;
      UI.planSlot = slot;
      var cur = UI.plan[slot];
      if (cur && D.ACTION_MAP[cur] && D.ACTION_MAP[cur].kind) UI.planPickKind = D.ACTION_MAP[cur].kind;
      if (UI.planIsOpen()) UI.renderPlanSheet(state);
      return slot;
    },
    planSlotClose: function (state) {
      UI.planSlot = null;
      if (UI.planIsOpen()) UI.renderPlanSheet(state);
      return null;
    },
    planKind: function (state, kind) {
      if (kind !== 'edu' && kind !== 'job' && kind !== 'rest') return null;
      UI.planPickKind = kind;
      if (UI.planIsOpen()) UI.renderPlanSheet(state);
      return kind;
    },
    planSet: function (state, idx, id) {
      if (!UI.plan) UI.plan = [];
      var a = D.ACTION_MAP[id];
      if (!a || a.travel) return { ok: false, reason: '이 일정은 한 달 계획에 넣을 수 없어요. 외출은 지도에서 해요.' };
      var slot = (typeof idx === 'number' && idx >= 0) ? idx : UI.plan.length;
      if (slot >= D.BALANCE.weeksPerMonth) slot = D.BALANCE.weeksPerMonth - 1;
      if (state.week + slot > 48 * D.BALANCE.totalYears) return { ok: false, reason: '3년이 끝나 이 주에는 넣을 수 없어요.' };
      var replaced = slot < UI.plan.length && !!UI.plan[slot];
      while (UI.plan.length < slot) UI.plan.push(null);
      UI.plan[slot] = id;
      UI.planSlot = null;
      UI.planRec = null;
      persistPlan(state);
      if (UI.planIsOpen()) UI.renderPlanSheet(state);
      return { ok: true, slot: slot, replaced: replaced, plan: UI.plan.slice(), pv: G.previewPlan(state, UI.plan) };
    },
    planAdd: function (state, id) {
      if (!UI.plan) UI.plan = [];
      var aid = id || UI.selAction;
      if (!aid || !D.ACTION_MAP[aid]) return { ok: false, reason: '먼저 일정 카드를 골라 주세요.' };
      /* v0.9.2 — 중간에 비워 둔 칸이 있으면 그 칸부터 채운다 */
      var hole = -1;
      for (var hi = 0; hi < UI.plan.length && hi < D.BALANCE.weeksPerMonth; hi++) {
        if (!UI.plan[hi]) { hole = hi; break; }
      }
      if (hole >= 0) {
        if (state.week + hole > 48 * D.BALANCE.totalYears) return { ok: false, reason: '3년이 끝나 이 주에는 넣을 수 없어요.' };
        UI.plan[hole] = aid;
      } else {
        if ((UI.plan || []).length >= D.BALANCE.weeksPerMonth) return { ok: false, reason: '4주가 모두 채워졌어요.' };
        if (state.week + UI.plan.length > 48 * D.BALANCE.totalYears) return { ok: false, reason: '3년이 끝나 더 넣을 수 없어요.' };
        UI.plan.push(aid);
      }
      UI.planSlot = null;
      persistPlan(state);
      if (UI.planIsOpen()) UI.renderPlanSheet(state);
      return { ok: true, plan: UI.plan.slice(), pv: G.previewPlan(state, UI.plan) };
    },
    planRemove: function (state, idx) {
      if (!UI.plan) return null;
      UI.plan.splice(idx, 1);
      UI.planSlot = null;
      UI.planRec = null;
      persistPlan(state);
      if (UI.planIsOpen()) UI.renderPlanSheet(state);
      return UI.plan.slice();
    },
    planFill: function (state) {
      if (!UI.plan) UI.plan = [];
      var last = null;
      for (var li = UI.plan.length - 1; li >= 0; li--) {
        if (UI.plan[li] && D.ACTION_MAP[UI.plan[li]]) { last = UI.plan[li]; break; }
      }
      if (!last) last = UI.selAction;
      if (!last || !D.ACTION_MAP[last]) return null;
      for (var fi = 0; fi < D.BALANCE.weeksPerMonth; fi++) {
        if (state.week + fi > 48 * D.BALANCE.totalYears) break;
        if (fi < UI.plan.length) {
          if (!UI.plan[fi]) UI.plan[fi] = last;    // 비워 둔 칸도 채운다
        } else {
          UI.plan.push(last);
        }
      }
      UI.planSlot = null;
      UI.planRec = null;
      persistPlan(state);
      UI.renderPlanSheet(state);
      return UI.plan.slice();
    },
    planClear: function (state) {
      UI.plan = [];
      UI.planSlot = null;
      UI.planNotice = null;
      UI.planRec = null;
      persistPlan(state);
      if (UI.planIsOpen()) UI.renderPlanSheet(state);
      return [];
    },
    /* v0.9.14 — ✨ 추천 일정: 빈 칸(또는 비워 둔 칸)만 지금 상태에 맞게 채운다.
       기존에 고른 칸은 그대로 두고, 자동으로 실행하지는 않는다. */
    planRecommend: function (state) {
      if (!state) return { ok: false, reason: '아직 노아가 없어요.' };
      if (!UI.plan) UI.plan = [];
      if (G.syncMonthPlan) UI.plan = G.syncMonthPlan(state).actions.slice();
      var res = G.recommendPlan(state, UI.plan);
      if (!res || !res.ok) return res || { ok: false, reason: '추천하지 못했어요.' };
      if (res.empty) {
        UI.planRec = null;
        return res;
      }
      if (!res.addedCount) {
        return res;    // 빈 칸 없음 — 토스트로 안내
      }
      UI.plan = res.plan.slice();
      UI.planSlot = null;
      UI.planNotice = null;
      UI.planRec = { line: res.reasonLine, added: res.added.slice(), week: state.week };
      persistPlan(state);
      if (UI.planIsOpen()) UI.renderPlanSheet(state);
      return res;
    },
    renderPlanSheet: function (state) {
      var body = document.getElementById('plan-body');
      var foot = document.getElementById('plan-foot');
      if (!body) return null;
      if (!UI.plan) UI.plan = [];
      var pv = G.previewPlan(state, UI.plan);
      var filled = planFilled(UI.plan);
      var slots = '';
      for (var i = 0; i < D.BALANCE.weeksPerMonth; i++) {
        var w = pv.weeks[i];
        var wk = state.week + i;
        var dl = G.dateLabel(wk);
        var hole = i < UI.plan.length && !UI.plan[i];
        if (wk > 48 * D.BALANCE.totalYears) {
          slots += '<div class="plan-slot is-off"><span class="plan-slot__no">' + (i + 1) + '주</span>' +
              '<b>3년 끝</b><em>—</em></div>';
        } else if (w) {
          slots += '<div class="plan-slot is-on' + (UI.planSlot === i ? ' is-edit' : '') + '" role="button" tabindex="0" data-plan-slot="' + i + '">' +
              '<span class="plan-slot__no">' + (i + 1) + '주</span>' +
              '<b>' + esc(w.short) + '</b>' +
              '<em>' + esc(dl) + (w.forced ? ' · 자동 휴식' : '') + '</em>' +
              '<button class="plan-slot__x" type="button" data-plan-remove="' + i + '" aria-label="' + (i + 1) + '주 계획 빼기">✕</button></div>';
        } else {
          slots += '<button class="plan-slot is-empty' + (hole ? ' is-hole' : '') + (UI.planSlot === i ? ' is-edit' : '') + '" type="button" data-plan-slot="' + i + '"' +
              (hole ? ' data-hole="1" aria-label="' + (i + 1) + '주차 비어 있음 — 눌러서 채우기"' : '') + '>' +
              '<span class="plan-slot__no">' + (i + 1) + '주</span>' +
              '<b>' + (hole ? '＋ 채우기' : '＋ 넣기') + '</b><em>' + esc(dl) + (hole ? ' · 비움' : '') + '</em></button>';
        }
      }
      /* v0.8.2 — 고른 칸에 넣을 일정 고르기 */
      var picker = '';
      if (UI.planSlot != null) {
        var target = Math.min(UI.planSlot, D.BALANCE.weeksPerMonth - 1);
        var cur = UI.plan[target] || null;
        var kind = UI.planPickKind || (cur && D.ACTION_MAP[cur] ? D.ACTION_MAP[cur].kind : 'edu');
        if (kind !== 'edu' && kind !== 'job' && kind !== 'rest') kind = 'edu';
        var list = kind === 'edu' ? D.EDU : kind === 'job' ? D.JOB : D.REST.filter(function (a) { return !a.travel; });
        var picks = list.map(function (a) {
          var u = G.unlockInfo(state, a);
          var dis = !u.ok || (a.cureAll && !state.illness);
          var costTxt = a.pay ? '+' + a.pay + ' G' : (a.cost ? a.cost + ' G' : '무료');
          return '<button class="plan-pick' + (cur === a.id ? ' is-sel' : '') + '" type="button" data-plan-pick="' + a.id + '"' + (dis ? ' disabled' : '') + '>' +
            '<b>' + esc(a.short || a.name) + '</b><em>' + costTxt + '</em></button>';
        }).join('');
        picker = '<div class="plan-picker">' +
          '<div class="plan-picker__head"><b>' + (target + 1) + '주차에 넣을 일정</b>' +
            '<button class="plan-picker__close" type="button" data-plan-pick-close>닫기</button></div>' +
          '<div class="plan-picker__tabs">' +
            [['edu', '교육'], ['job', '아르바이트'], ['rest', '휴식·외출']].map(function (k) {
              return '<button class="plan-picker__tab' + (kind === k[0] ? ' is-active' : '') + '" type="button" data-plan-kind="' + k[0] + '">' + k[1] + '</button>';
            }).join('') +
          '</div>' +
          '<div class="plan-pick-grid">' + picks + '</div>' +
          '<p class="plan-picker__hint">잠긴 일정은 조건을 채우면 열려요. 지역 외출·축제·대회는 지도에서 해요.</p>' +
        '</div>';
      }
      var rows = pv.weeks.filter(function (w) { return !!w; }).map(function (w) {
        var bits = [];
        D.STATS.forEach(function (s) {
          var v = w.stats[s.key];
          if (!v) return;
          var good = (s.key === 'fatigue' || s.key === 'stress') ? v < 0 : v > 0;
          bits.push('<span class="tag ' + (good ? 'up' : 'down') + '">' + esc(s.name) + ' ' + (v > 0 ? '+' : '') + n1(v) + '</span>');
        });
        if (w.gold) bits.push('<span class="tag ' + (w.gold > 0 ? 'up' : 'down') + '">' + (w.gold > 0 ? '+' : '') + w.gold + ' G</span>');
        if (w.monthCost) bits.push('<span class="tag down">생활비 -' + w.monthCost + '</span>');
        return '<div class="plan-row">' +
          '<div class="plan-row__head"><b>' + w.index + '주 · ' + esc(w.short) + '</b>' +
            '<em>' + (w.rate >= 1 ? '성공 확정' : '성공 ' + Math.round(w.rate * 100) + '%') + ' · 피로 ' + w.after.fatigue + '</em></div>' +
          '<div class="event-tags">' + (bits.join('') || '<span class="tag">변화 없음</span>') + '</div>' +
          (w.note ? '<p class="plan-row__warn">' + esc(w.note) + '</p>' : '') +
          '</div>';
      }).join('');
      var sum = [];
      if (pv.totals && pv.totals.stats) {
        D.STATS.forEach(function (s) {
          var v = pv.totals.stats[s.key];
          if (!v) return;
          var good = (s.key === 'fatigue' || s.key === 'stress') ? v < 0 : v > 0;
          sum.push('<span class="tag ' + (good ? 'up' : 'down') + '">' + esc(s.name) + ' ' + (v > 0 ? '+' : '') + n1(v) + '</span>');
        });
      }
      var goldSum = pv.totals ? pv.totals.gold : 0;
      if (goldSum) sum.push('<span class="tag ' + (goldSum > 0 ? 'up' : 'down') + '">소지금 ' + (goldSum > 0 ? '+' : '') + goldSum + ' G</span>');
      var warnHtml = (pv.warnings || []).map(function (w) {
        return '<p class="plan-warn is-' + (w.level || 'warn') + '">' + (w.level === 'danger' ? '⚠ ' : '· ') + esc(w.text) + '</p>';
      }).join('');
      /* v0.9.1 — 계획 보관함 (프리셋 최대 3개 · 지난 계획 불러오기 · 안내) */
      var presets = (state && Array.isArray(state.monthPresets)) ? state.monthPresets : [];
      var presetRows = presets.map(function (p, i) {
        return '<div class="plan-preset">' +
          '<div class="plan-preset__info"><b>' + esc(p.name) + '</b><em>' + esc(planSummaryText(p.actions)) + '</em></div>' +
          '<div class="plan-preset__acts">' +
            '<button class="btn btn--soft btn--sm" type="button" data-preset-load="' + i + '">불러오기</button>' +
            '<button class="plan-preset__del" type="button" data-preset-del="' + i + '" aria-label="' + esc(p.name) + ' 프리셋 삭제">삭제</button>' +
          '</div></div>';
      }).join('');
      var lp = state && state.lastMonthPlan;
      var lastRow = (lp && Array.isArray(lp.actions) && lp.actions.length)
        ? '<div class="plan-last" id="plan-last">' +
            '<div class="plan-preset__info"><b>지난 계획 · ' + esc(lastPlanName(state)) + '</b><em>' + esc(planSummaryText(lp.actions)) + '</em></div>' +
            '<button class="btn btn--soft btn--sm" type="button" id="btn-plan-load-last">불러오기</button>' +
          '</div>'
        : '';
      var noticeHtml = (UI.planNotice && UI.planNotice.lines && UI.planNotice.lines.length)
        ? '<div class="plan-notice is-' + esc(UI.planNotice.kind || 'ok') + '" id="plan-notice">' +
            UI.planNotice.lines.map(function (l) { return '<p>' + esc(l) + '</p>'; }).join('') +
          '</div>'
        : '';
      var storeHtml = '<div class="plan-store" id="plan-store">' +
        '<div class="plan-store__head"><b>계획 보관함</b><em>프리셋 ' + presets.length + ' / ' + G.MONTH_PRESET_MAX + '</em></div>' +
        '<div class="plan-preset-save">' +
          '<input class="plan-preset-name" id="plan-preset-name" type="text" maxlength="' + G.MONTH_PRESET_NAME_MAX + '" placeholder="프리셋 이름 (예: 공부 몰빵)" value="' + esc(UI.planPresetName || '') + '" aria-label="프리셋 이름">' +
          '<button class="btn btn--soft btn--sm" type="button" id="btn-plan-preset-save"' + (filled ? '' : ' disabled') + '>계획 저장</button>' +
        '</div>' +
        '<p class="plan-store__hint">지금 계획을 이름 붙여 보관해요. 최대 ' + G.MONTH_PRESET_MAX + '개 · 같은 이름이면 덮어써요.</p>' +
        (presetRows ? '<div class="plan-presets">' + presetRows + '</div>' : '<p class="plan-store__empty">저장한 프리셋이 아직 없어요.</p>') +
        lastRow +
        noticeHtml +
        '<p class="plan-store__note">한 달 계획은 세이브에 저장되어 시트를 닫거나 앱을 다시 열어도 남아 있어요. 프리셋 ' + G.MONTH_PRESET_MAX + '개는 브라우저에 따로 보관되어 새 게임을 시작해도 남아 있어요.</p>' +
      '</div>';
      /* v0.9.14 — ✨ 추천 일정으로 채운 뒤의 추천 이유 한 줄 */
      var recHtml = '';
      if (UI.planRec && UI.planRec.line && filled) {
        recHtml = '<div class="plan-rec-reason" id="plan-rec-reason">' +
          '<b>✨ 추천 이유</b><span>' + esc(UI.planRec.line) + '</span></div>';
      }
      body.innerHTML =
        '<div class="plan-slots">' + slots + '</div>' +
        recHtml +
        picker +
        (pv.empty || !pv.weeks.length
          ? '<p class="hint">1~4주 칸을 눌러 그 주에 할 일을 고르거나, 일정 화면에서 카드를 고르고 「＋ 4주 계획」을 누르면 칸이 차례로 쌓여요. 4주를 채우면 달말 생활비까지 계산해요.</p>'
          : '<div class="card plan-sum">' +
              '<div class="plan-sum__head"><b>4주 합계 예상</b><em>4주 뒤 피로 ' + pv.after.fatigue + ' · 스트레스 ' + pv.after.stress + ' · 소지금 ' + pv.after.gold + ' G</em></div>' +
              '<div class="event-tags">' + (sum.join('') || '<span class="tag">변화 없음</span>') + '</div>' +
            '</div>' +
            '<div class="plan-rows">' + rows + '</div>' +
            (warnHtml ? '<div class="plan-warns">' + warnHtml + '</div>' : '')) +
        '<p class="hint">예상은 지금 능력치·피로로 계산한 값이에요. 「4주 한 번에 실행하기」를 누르면 실제 턴 규칙으로 1~4주를 차례로 실행하고, 마을·주말 이야기나 대회·축제 주간, 졸업, 실행할 수 없는 주가 나오면 그 주에서 안전하게 멈춰요.</p>' +
        storeHtml;
      if (foot) {
        foot.innerHTML = '<span class="plan-foot__slots">' + filled + ' / ' + D.BALANCE.weeksPerMonth + '주</span>' +
          '<button class="btn btn--soft btn--sm" type="button" id="btn-plan-fill"' + ((filled || UI.selAction) ? '' : ' disabled') + '>이 일정으로 4주 채우기</button>' +
          '<button class="btn btn--soft btn--sm plan-rec-btn" type="button" id="btn-plan-rec" aria-label="빈 칸에 추천 일정 채우기">✨ 추천 일정</button>' +
          '<button class="btn btn--soft btn--sm" type="button" id="btn-plan-clear"' + (UI.plan.length ? '' : ' disabled') + '>비우기</button>';
      }
      var runBtn = document.getElementById('btn-plan-run');
      if (runBtn) {
        runBtn.disabled = !filled;
        runBtn.textContent = filled ? ('4주 한 번에 실행하기 · ' + filled + '주') : '4주 한 번에 실행하기';
      }
      UI.updateSchedPlanBtn(state);
      return pv;
    },

    /* v0.9.1 — 계획 프리셋 저장·불러오기·삭제, 지난 계획 불러오기 */
    planSavePreset: function (state, name) {
      if (!state) return { ok: false, reason: '게임이 없어요.' };
      var nm = (typeof name === 'string' ? name : '').trim().slice(0, G.MONTH_PRESET_NAME_MAX);
      if (!nm) {
        var list = Array.isArray(state.monthPresets) ? state.monthPresets : [];
        var n = list.length + 1;
        while (list.some(function (p) { return p && p.name === '계획 ' + n; })) n++;
        nm = '계획 ' + n;
      }
      var r = G.saveMonthPreset(state, nm, UI.plan || []);
      if (r.ok) {
        UI.planPresetName = '';
        UI.planNotice = { kind: 'ok', lines: [r.replaced
          ? '「' + r.preset.name + '」 프리셋을 지금 계획으로 바꿔 저장했어요.'
          : '「' + r.preset.name + '」 프리셋으로 저장했어요 · ' + (UI.plan || []).length + ' / ' + D.BALANCE.weeksPerMonth + '주'] };
      } else {
        UI.planNotice = { kind: 'warn', lines: [r.reason || '저장하지 못했어요.'] };
      }
      if (UI.planIsOpen()) UI.renderPlanSheet(state);
      return r;
    },
    planLoadPreset: function (state, index) {
      if (!state) return { ok: false, reason: '게임이 없어요.' };
      var presets = Array.isArray(state.monthPresets) ? state.monthPresets : [];
      var i = parseInt(index, 10);
      var p = (isFinite(i) && i >= 0 && i < presets.length) ? presets[i] : null;
      if (!p) return { ok: false, reason: '그런 프리셋이 없어요.' };
      return UI._planApplyTemplate(state, p.actions, '「' + p.name + '」 프리셋');
    },
    planLoadLast: function (state) {
      if (!state) return { ok: false, reason: '게임이 없어요.' };
      var lp = state.lastMonthPlan;
      if (!lp || !Array.isArray(lp.actions) || !lp.actions.length) return { ok: false, reason: '불러올 지난 계획이 없어요.' };
      return UI._planApplyTemplate(state, lp.actions, '지난 계획(' + lastPlanName(state) + ')');
    },
    _planApplyTemplate: function (state, actions, label) {
      var r = G.applyMonthTemplate(state, actions);
      if (r.ok) {
        UI.plan = r.actions.slice();
        UI.planSlot = null;
        UI.planRec = null;
        persistPlan(state);
        var filled = planFilled(UI.plan);
        var lines = [];
        if (filled) lines.push(label + ' 불러왔어요 · ' + filled + ' / ' + D.BALANCE.weeksPerMonth + '주');
        else lines.push(label + ' 불러왔지만 지금 조건에 맞는 칸이 없어 비워 두었어요.');
        /* v0.9.2 — 잠긴 칸은 앞으로 당기지 않고 그 주차 자리만 비워 둔다 */
        r.locked.forEach(function (x) { lines.push(x.slot + '주차 「' + x.name + '」은(는) 잠겨 있어 비웠어요 — ' + x.reason); });
        r.dropped.forEach(function (x) { lines.push(x.slot + '주차 「' + x.name + '」은(는) 비웠어요 — ' + x.reason); });
        if ((r.locked.length || r.dropped.length) && filled) lines.push('비워 둔 칸을 눌러 다른 일정으로 채울 수 있어요.');
        if (r.shortGold) lines.push('소지금이 부족한 칸은 그대로 두었어요 — 실행할 때 그 주에서 안전하게 멈춰요.');
        UI.planNotice = { kind: (r.locked.length || r.dropped.length) ? 'warn' : 'ok', lines: lines };
      } else {
        UI.planNotice = { kind: 'warn', lines: [r.reason || '불러오지 못했어요.'] };
      }
      if (UI.planIsOpen()) UI.renderPlanSheet(state);
      return r;
    },
    planDeletePreset: function (state, index) {
      if (!state) return { ok: false, reason: '게임이 없어요.' };
      var r = G.deleteMonthPreset(state, index);
      if (r.ok) UI.planNotice = { kind: 'ok', lines: ['「' + r.removed.name + '」 프리셋을 지웠어요.'] };
      else UI.planNotice = { kind: 'warn', lines: [r.reason || '지우지 못했어요.'] };
      if (UI.planIsOpen()) UI.renderPlanSheet(state);
      return r;
    },

    /* v0.8.2 — 한 달(4주) 실행 결과 요약 */
    renderMonthRun: function (out, state) {
      var body = document.getElementById('monthrun-body');
      if (!body || !out) return null;
      var ran = out.ran || [];
      var first = ran[0], last = ran[ran.length - 1];
      var kicker = document.getElementById('monthrun-kicker');
      var title = document.getElementById('monthrun-title');
      if (kicker) {
        kicker.textContent = '한 달 실행 결과' + (first ? ' · ' + G.dateLabel(first.week) + (last && last.week !== first.week ? '~' + G.dateLabel(last.week) : '') : '');
      }
      var stopSlot = out.stopped ? (out.stopIndex + 1) : 0;
      if (title) {
        if (!out.stopped) title.textContent = ran.length + '주를 한 번에 실행했어요';
        else if (!ran.length) title.textContent = '실행 전에 멈췄어요';
        else title.textContent = stopSlot + '주차에서 멈췄어요';
      }
      var remain = (out.remaining || []).length;
      var html = '<p class="monthrun-sub">' + esc(ran.length + '주 실행' + (remain ? ' · 남은 계획 ' + remain + '주는 그대로 있어요' : (!out.stopped ? ' · 계획을 모두 마쳤어요' : ''))) + '</p>';
      if (ran.length) {
        var sumTags = [];
        D.STATS.forEach(function (s) {
          var v = out.totals.stats[s.key];
          if (!v) return;
          var good = (s.key === 'fatigue' || s.key === 'stress') ? v < 0 : v > 0;
          sumTags.push('<span class="tag ' + (good ? 'up' : 'down') + '">' + esc(s.name) + ' ' + (v > 0 ? '+' : '') + n1(v) + '</span>');
        });
        var gd = out.totals.gold;
        html += '<div class="monthrun-sum card" id="monthrun-sum">' +
          '<div class="monthrun-sum__grid">' +
            '<div><span>총 소지금 변화</span><b class="' + (gd < 0 ? 'down' : (gd > 0 ? 'up' : '')) + '">' + (gd > 0 ? '+' : '') + gd + ' G</b></div>' +
            '<div><span>생활비</span><b class="' + (out.totals.monthCost ? 'down' : '') + '">' + (out.totals.monthCost ? '-' + out.totals.monthCost + ' G' : '—') + '</b></div>' +
            '<div><span>남은 소지금</span><b>' + out.after.gold + ' G</b></div>' +
          '</div>' +
          '<div class="event-tags">' + (sumTags.join('') || '<span class="tag">능력치 변화 없음</span>') + '</div>' +
          '<p class="monthrun-sum__after">→ ' + esc(out.after.label) + ' 시작 전 상태 · 피로 ' + out.after.fatigue + ' · 스트레스 ' + out.after.stress + ' · 행복 ' + out.after.happiness + '</p>' +
        '</div>';
        html += '<div class="monthrun-weeks">' + ran.map(function (e) {
          var status, cls;
          if (e.forced) { status = '자동 휴식'; cls = 'is-neutral'; }
          else if (e.ending) { status = '졸업'; cls = 'is-ok'; }
          else if (e.rate >= 1) { status = '완료'; cls = 'is-ok'; }
          else if (e.success) { status = '성공'; cls = 'is-ok'; }
          else { status = '아쉬움'; cls = 'is-fail'; }
          var bits = [];
          D.STATS.forEach(function (s) {
            var v = e.deltas[s.key];
            if (!v) return;
            var good = (s.key === 'fatigue' || s.key === 'stress') ? v < 0 : v > 0;
            bits.push('<span class="tag ' + (good ? 'up' : 'down') + '">' + esc(s.name) + ' ' + (v > 0 ? '+' : '') + n1(v) + '</span>');
          });
          if (e.goldDelta) bits.push('<span class="tag ' + (e.goldDelta > 0 ? 'up' : 'down') + '">' + (e.goldDelta > 0 ? '+' : '') + e.goldDelta + ' G</span>');
          if (e.monthCost) bits.push('<span class="tag down">생활비 -' + e.monthCost + '</span>');
          var notes = (e.notes || []).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('');
          return '<div class="monthrun-row" data-week="' + e.index + '">' +
            '<div class="monthrun-row__head"><b>' + e.index + '주차 · ' + esc(e.actionName) + '</b>' +
              '<em class="monthrun-row__state ' + cls + '">' + status + '</em></div>' +
            '<div class="monthrun-row__meta">' + esc(e.label) + (e.rate < 1 ? ' · 성공률 ' + Math.round(e.rate * 100) + '%' : '') + '</div>' +
            '<div class="event-tags">' + (bits.join('') || '<span class="tag">변화 없음</span>') + '</div>' +
            (notes ? '<ul class="monthrun-row__notes">' + notes + '</ul>' : '') +
          '</div>';
        }).join('') + '</div>';
      }
      var stopMsg = '';
      if (out.stopped) {
        if (out.stopped === 'event') stopMsg = (out.stopIndex + 1) + '주차에서 ' + out.stopText + ' — 「마을 이야기 보기」로 골라 이어요.';
        else if (out.stopped === 'weekend') stopMsg = (out.stopIndex + 1) + '주차에 ' + out.stopText + ' — 홈 화면 카드에서 골라요.';
        else if (out.stopped === 'ending') stopMsg = '3년이 끝나 졸업할 때가 됐어요 — 「졸업 화면으로」로 결말을 골라요.';
        else if (out.stopped === 'finished') stopMsg = '3년이 이미 끝나 실행할 수 없어요.';
        else if (out.stopped === 'tournament' || out.stopped === 'festival') stopMsg = (out.stopIndex + 1) + '주차는 ' + out.stopText + ' — 참가 여부를 정한 뒤 이어서 실행하세요.';
        else if (out.stopped === 'empty') stopMsg = (out.stopIndex + 1) + '주차 칸이 비어 있어 여기서 멈췄어요 — 그 칸을 채운 뒤 「남은 계획 보기」로 이어서 실행하세요.';
        else stopMsg = (out.stopIndex + 1) + '주차 ' + ((D.ACTION_MAP[(out.remaining || [])[0]] || {}).name || '일정') + '을(를) 실행할 수 없어 여기서 멈췄어요 · ' + out.stopReason;
      }
      if (out.stopped) html += '<div class="monthrun-stop" id="monthrun-stop"><b>여기서 멈췄어요</b><p>' + esc(stopMsg) + '</p></div>';
      body.innerHTML = html;
      return out;
    },

    /* ---------------- RESULT ---------------- */
    renderResult: function (res, state) {
      var a = res.action;
      var reg = res.region || null;
      var fes = res.festival || null;
      $('#result-face').src = G.faceForEvent(a.kind, res.success);
      $('#result-kicker').textContent = reg
        ? G.dateLabel(res.week) + ' · 외출 · ' + reg.name
        : G.dateLabel(res.week) + ' · ' + (D.KIND_LABEL[a.kind] || '일정');
      $('#result-title').textContent = reg ? reg.name + ' 다녀오기'
        : (fes ? fes.f.name : a.name + (res.forced ? ' (자동 휴식)' : ''));
      var v = $('#result-verdict');
      if (reg) { v.textContent = '다녀왔어요'; v.classList.remove('is-fail'); }
      else if (fes) { v.textContent = fes.rank + ' 등급 · ' + fes.score + '점'; v.classList.toggle('is-fail', fes.rank === 'D' || fes.rank === 'C'); }
      else if (res.forced) { v.textContent = '피로가 가득해 쉬었어요'; v.classList.remove('is-fail'); }
      else if (a.baseRate >= 1) { v.textContent = '잘 쉬었어요'; v.classList.remove('is-fail'); }
      else if (res.success) { v.textContent = '성공!'; v.classList.remove('is-fail'); }
      else { v.textContent = '아쉬워요…'; v.classList.add('is-fail'); }

      var rows = [];
      if (res.goldDelta) {
        rows.push({ name: '소지금', v: res.goldDelta, suffix: ' G', neutral: true });
      }
      Object.keys(res.deltas).map(function (k) { return { name: statName(k), v: res.deltas[k], key: k }; })
        .sort(function (x, y) { return Math.abs(y.v) - Math.abs(x.v); })
        .forEach(function (r) { rows.push(r); });

      $('#result-deltas').innerHTML = rows.map(function (r) {
        var txt = (r.v > 0 ? '+' : '') + (Math.round(r.v * 10) / 10) + (r.suffix || '');
        var bad;
        if (r.neutral) bad = r.v < 0;
        else if (r.key === 'fatigue' || r.key === 'stress') bad = r.v > 0;
        else bad = r.v < 0;
        var cls = r.neutral ? 'neutral' : (bad ? 'down' : 'up');
        return '<div class="delta"><span>' + r.name + '</span><b class="' + cls + '">' + txt + '</b></div>';
      }).join('');

      function rg(kind, v) {
        var bar = $('#r-' + kind), val = $('#r-' + kind + '-val');
        if (bar) bar.style.width = Math.max(0, Math.min(100, v)) + '%';
        if (val) val.textContent = Math.round(v);
      }
      rg('fatigue', state.stats.fatigue);
      rg('stress', state.stats.stress);
      rg('happy', state.stats.happiness);

      var evBox = $('#result-event');
      var evText = '';
      if (res.hospital) {
        evText = '스트레스가 100이 되어 병원에 다녀왔어요. 병원비 ' + res.hospital.cost + ' G' + (res.hospital.short ? ' (가진 돈 전부)' : '') + '가 나갔어요.';
      } else if (res.event) {
        evText = res.event.text;
      }
      if (res.illness) {
        evText += (evText ? ' ' : '') + res.illness.name + '에 걸렸어요. ' + res.illness.desc + ' (' + res.illness.weeks + '주)';
      }
      if (res.cured) {
        evText += (evText ? ' ' : '') + res.cured + '이(가) 나았어요.';
      }
      if (evText) { evBox.hidden = false; $('#result-event-text').textContent = evText; }
      else { evBox.hidden = true; }

      var line = '';
      if (reg) line = (res.meet && res.meet.line) ? res.meet.line : '노아가 “바람이 좋았어요.”라고 말했어요.';
      else if (fes) line = fes.rank === 'S' ? '노아가 손을 들어 사람들에게 인사했어요.' :
        fes.rank === 'A' ? '노아가 “해냈어요!” 하고 뛰어왔어요.' :
        fes.rank === 'B' ? '노아가 조금 아쉬운 얼굴로 웃었어요.' : '노아가 “다음엔 더 잘할 거예요.”라고 말했어요.';
      else if (res.illness) line = '노아가 “으슬으슬해요…” 하며 이불을 끌어당겼어요.';
      else if (res.cured) line = '노아가 “다 나았어요!” 하고 웃었어요.';
      else if (res.forced) line = '피로가 100이라 이번 주는 자동으로 쉬었어요.';
      else if (a.kind === 'job') line = res.success ? '노아가 “일 끝났다!” 하며 웃었어요.' : '노아가 조금 지친 표정이에요. 다음엔 잘할 거예요.';
      else if (a.kind === 'rest') line = '노아가 “푹 쉬었어요.”라고 말했어요.';
      else line = res.success ? '노아가 한 뼘 자란 것 같아요.' : '오늘은 손에 잘 안 잡혔나 봐요.';
      if (state.stats.fatigue >= 100) line += ' 피로가 100이라 다음 주는 자동으로 쉬게 됩니다.';
      $('#result-line').textContent = line;

      var d2 = G.dateOf(res.week);
      var dots2 = '';
      for (var j = 1; j <= 4; j++) dots2 += '<i class="' + (j <= d2.weekOfMonth ? 'on' : '') + '"></i>';
      var rd = $('#result-dots');
      if (rd) rd.innerHTML = dots2;
      var rp = $('#result-progress-text');
      if (rp) {
        rp.textContent = res.month
          ? d2.month + '월이 끝났어요 · 결산을 확인하세요'
          : '이번 달 ' + d2.weekOfMonth + '/4주 · 평가까지 ' + (4 - d2.weekOfMonth) + '주';
      }

      var btn = $('#btn-next-week');
      btn.textContent = res.month ? '이번 달 결산 보기' : '다음 주로';
    },

    /* ---------------- SETTLE ---------------- */
    renderSettle: function (m, state) {
      $('#settle-kicker').textContent = m.year + '년차 ' + m.month + '월 결산';
      $('#settle-grade').textContent = m.grade;
      $('#settle-gold-before').textContent = m.before + ' G';
      $('#settle-cost').textContent = '-' + m.cost + ' G';
      $('#settle-gold-after').textContent = m.after + ' G';
      var gl = m.growth.length
        ? m.growth.map(function (g) {
            return '<li><span>' + g.name + '</span><b>+' + g.delta + '</b></li>';
          }).join('')
        : '<li><em>이번 달엔 오른 능력치가 거의 없어요.</em></li>';
      $('#settle-growth').innerHTML = gl;
      var c = m.comment;
      if (m.short) c = '생활비를 내지 못했어요. 소지금이 0이 되고 스트레스가 올랐습니다. ' + c;
      $('#settle-comment').textContent = c;
      $('#btn-settle-next').textContent = state.week > 48 * B.totalYears ? '3년의 결말 보기' : '다음 달로';
    },

    /* ---------------- STATS ---------------- */
    renderStats: function (state) {
      $('#stats-name').textContent = state.name;
      var d = G.dateOf(state.week);
      $('#stats-sub').textContent = d.year + '년차 ' + d.month + '월 ' + d.weekOfMonth + '주 · 3년 중 ' + Math.min(36, (d.year - 1) * 12 + d.month) + '개월';
      $('#stats-face').src = G.faceFor(state);
      var repNow = state.flags.reputation || 0;
      $('#stats-meta').textContent = '평판 ' + repNow + (repNow >= B.jobRepMax ? ' (알바 한도 · 축제에서 더)' : '') +
        ' · 앓은 병 ' + (state.flags.illnesses || 0) + '번 · 방 꾸미기 ' + G.decorItems(state).length + '개 · 만난 사람 ' + G.worldSummary(state).met + '/' + D.REGIONS.length;

      var illBox = $('#stats-illness');
      if (illBox) {
        if (state.illness) {
          var ill = D.ILLNESS[state.illness.id] || {};
          illBox.hidden = false;
          illBox.classList.add('is-on');
          $('#stats-illness-title').textContent = (ill.name || '병') + ' · ' + state.illness.weeks + '주 남음';
          $('#stats-illness-text').textContent = (ill.desc || '') + ' 휴식은 회복을 앞당기고, 병원이나 약은 바로 낫게 해요.';
        } else {
          illBox.hidden = false;
          illBox.classList.remove('is-on');
          $('#stats-illness-title').textContent = '건강해요';
          $('#stats-illness-text').textContent = '피로·스트레스가 95를 넘으면 다음 주에 병이 와요.';
        }
      }

      function row(s) {
        var v = state.stats[s.key];
        var cls = s.key === 'fatigue' ? ' stat-row--cond' : s.key === 'stress' ? ' stat-row--stress' : s.key === 'happiness' ? ' stat-row--happy' : s.group === 'cond' ? ' stat-row--cond' : '';
        return '<li class="stat-row' + cls + '"><div class="stat-row__top"><span class="stat-row__name">' + s.name + '</span>' +
          '<span class="stat-row__val">' + Math.round(v) + ' / 100</span></div>' +
          '<div class="stat-row__bar"><i style="width:' + Math.max(0, Math.min(100, v)) + '%"></i></div>' +
          '<p class="stat-row__note">' + s.note + '</p></li>';
      }
      $('#stats-growth').innerHTML = D.STATS.filter(function (s) { return s.group === 'growth'; }).map(row).join('');
      $('#stats-condition').innerHTML = D.STATS.filter(function (s) { return s.group === 'cond'; }).map(row).join('');
      UI.renderGrowthGraph(state);
    },

    /* ---------------- GROWTH GRAPH (v0.9.5) ---------------- */
    renderGrowthGraph: function (state) {
      var card = document.getElementById('growth-graph');
      if (!card || !state) return;
      var growthKeys = G.growthStatKeys();
      if (UI.graphStat !== 'all' && growthKeys.indexOf(UI.graphStat) < 0) UI.graphStat = 'all';
      if (UI.graphPeriod !== 'all') UI.graphPeriod = 'recent';
      var total = G.statHistoryOf(state).length;
      var toolbar = document.getElementById('graph-toolbar');
      var chips = document.getElementById('graph-stat-chips');
      var countEl = document.getElementById('graph-count');
      var body = document.getElementById('growth-graph-body');
      if (countEl) countEl.textContent = '지금까지 ' + total + '주 기록';
      $all('#graph-period [data-graph-period]').forEach(function (b) {
        var on = b.getAttribute('data-graph-period') === UI.graphPeriod;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      var thin = total <= 1;
      if (toolbar) toolbar.hidden = thin;
      if (chips) {
        chips.hidden = thin;
        chips.innerHTML = thin ? '' : graphChipsHtml(UI.graphStat);
      }
      if (!body) return;
      if (thin) {
        body.innerHTML = graphEmptyHtml(total);
        return;
      }
      if (UI.graphStat === 'all') {
        var all = graphAllSvg(state, UI.graphPeriod);
        body.innerHTML = all.svg + graphRangeHtml(all.series[0]) + graphLegendHtml(all.series);
      } else {
        var sr = G.statSeries(state, UI.graphStat, { period: UI.graphPeriod });
        body.innerHTML = graphSingleHtml(sr);
      }
    },
    setGraphStat: function (key, state) {
      var keys = G.growthStatKeys();
      UI.graphStat = (key === 'all' || keys.indexOf(key) >= 0) ? key : 'all';
      UI.renderGrowthGraph(state);
      return UI.graphStat;
    },
    setGraphPeriod: function (period, state) {
      UI.graphPeriod = period === 'all' ? 'all' : 'recent';
      UI.renderGrowthGraph(state);
      return UI.graphPeriod;
    },

    /* ---------------- CARE ---------------- */
    renderCare: function (state) {
      $('#care-gold').textContent = state.gold;
      $('#care-face').src = G.faceFor(state);
      if (!UI.lastCareLine) UI.lastCareLine = G.pickLine(state);
      $('#care-line').textContent = UI.lastCareLine;
      $('#care-meta').innerHTML = '친밀도 <b>' + Math.round(state.stats.affection) + '</b> · 스트레스 <b>' + Math.round(state.stats.stress) +
        '</b> · 행복 <b>' + Math.round(state.stats.happiness) + '</b>';

      var cs = G.careStatus(state);
      var giftCount = G.giftList(state).length;
      var map = [
        { key: 'talk', name: '대화하기', sub: '주 1회 · 무료', disabled: !cs.talk, stateText: cs.talk ? '가능' : '완료', desc: '오늘 있었던 일을 이야기해요.' },
        { key: 'praise', name: '칭찬하기', sub: '주 1회 · 무료', disabled: !cs.praise, stateText: cs.praise ? '가능' : '완료', desc: '잘한 점을 콕 집어 말해 줘요.' },
        { key: 'counsel', name: '고민 상담', sub: '친밀도 30 필요', disabled: cs.counselLocked || !cs.counsel, stateText: cs.counselLocked ? '잠김' : (cs.counsel ? '가능' : '완료'), desc: '마음속 고민을 들어 줘요. 스트레스 -18.' },
        { key: 'gift', name: '선물하기', sub: giftCount ? '선물 ' + giftCount + '종' : '가방에 선물 없음', disabled: false, stateText: giftCount ? giftCount + '개' : '없음', desc: '가방 속 선물을 건네요.' }
      ];
      $('#care-actions').innerHTML = map.map(function (c) {
        return '<button class="care-btn' + (c.disabled ? ' is-off' : '') + '" data-care="' + c.key + '" id="care-' + c.key + '"' +
          (c.disabled ? ' disabled' : '') + '>' +
          '<span class="care-btn__name">' + c.name + '</span>' +
          '<span class="care-btn__desc">' + c.desc + '</span>' +
          '<span class="care-btn__foot"><span class="care-btn__sub">' + c.sub + '</span>' +
          '<span class="care-btn__state">' + c.stateText + '</span></span>' +
          '</button>';
      }).join('');

      var box = $('#care-gift-box');
      if (box) {
        box.hidden = !UI.giftOpen;
        if (UI.giftOpen) {
          var gifts = G.giftList(state);
          $('#care-gift-list').innerHTML = gifts.length ? gifts.map(function (g) {
            var it = D.ITEM_MAP[g.id];
            return '<button class="gift-row" data-gift="' + g.id + '">' +
              itemIcon('gift') +
              '<span class="gift-row__body"><b>' + esc(it.name) + ' <em>×' + g.count + '</em></b>' +
              '<span>' + esc(it.desc) + '</span></span>' +
              '<span class="gift-row__go">건네기</span></button>';
          }).join('') : '<p class="hint">선물할 아이템이 없어요. 상점에서 살 수 있어요.</p>';
          $('#btn-care-shop').hidden = false;
        }
      }
    },

    /* =========================================================
       v0.9.15 — 꾸미기 · 상점 · 가방 검색 · 필터
       · 입력칸은 각 목록 밖(정적 마크업)에 있어 다시 그려도 한글 조합·포커스가 유지된다
       · 검색어는 앞뒤·연속 공백을 무시하고 소문자로 비교, 띄어쓰기 뺀 비교도 함께
       ========================================================= */
    /* 검색어 표시용: 앞뒤·연속 공백 정리 · 30자 (한글 조합 중에도 안전) */
    pickQueryText: function (q) {
      return String(q == null ? '' : q).replace(/\s+/g, ' ').trim().slice(0, 30);
    },
    /* 비교용: 표시용을 소문자로 */
    pickQueryClean: function (q) {
      return UI.pickQueryText(q).toLowerCase();
    },
    /* 필드 중 하나라도 검색어를 포함하면 참 · 띄어쓰기를 뺀 비교도 함께 (1자부터 즉시) */
    pickMatch: function (fields, q) {
      var nq = UI.pickQueryClean(q);
      if (!nq) return true;
      var sq = nq.replace(/ /g, '');
      for (var i = 0; i < fields.length; i++) {
        var a = UI.pickQueryClean(fields[i] || '');
        if (!a) continue;
        if (a.indexOf(nq) >= 0) return true;
        if (sq && a.replace(/ /g, '').indexOf(sq) >= 0) return true;
      }
      return false;
    },
    /* 아이템 이름·설명 + 효과 능력치 이름까지 검색 대상으로 */
    pickItemFields: function (it) {
      if (!it) return [];
      var f = [it.name || '', it.desc || ''];
      Object.keys(it.gains || {}).forEach(function (k) { if (it.gains[k]) f.push(statName(k)); });
      Object.keys(it.passive || {}).forEach(function (k) { if (it.passive[k]) f.push(statName(k)); });
      if (it.fatigue) f.push('피로');
      if (it.stress) f.push('스트레스');
      if (it.cure) {
        f.push('병 치료');
        if (it.cure === 'all') f.push('만능');
        else if (Array.isArray(it.cure)) {
          it.cure.forEach(function (id) {
            if (D.ILLNESS && D.ILLNESS[id] && D.ILLNESS[id].name) f.push(D.ILLNESS[id].name);
          });
        }
      }
      return f;
    },
    /* 필터 칩 활성 표시·개수 갱신 (칩 DOM은 정적 마크업 — 다시 그리지 않아 포커스가 유지된다) */
    syncPickFilter: function (rootId, attr, active, counts) {
      $all('#' + rootId + ' [' + attr + ']').forEach(function (b) {
        var v = b.getAttribute(attr);
        var on = v === active;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
        var n = b.querySelector('b');
        if (n && counts && typeof counts[v] === 'number') n.textContent = String(counts[v]);
      });
    },
    syncDressSearchInput: function () {
      var input = document.getElementById('dress-search');
      var clear = document.getElementById('dress-search-clear');
      if (input && input.value !== (UI.dressQuery || '')) input.value = UI.dressQuery || '';
      if (clear) clear.hidden = !UI.pickQueryClean(UI.dressQuery || '');
    },
    syncShopSearchInput: function () {
      var input = document.getElementById('shop-search');
      var clear = document.getElementById('shop-search-clear');
      if (input && input.value !== (UI.shopQuery || '')) input.value = UI.shopQuery || '';
      if (clear) clear.hidden = !UI.pickQueryClean(UI.shopQuery || '');
    },
    syncBagSearchInput: function () {
      var input = document.getElementById('bag-search');
      var clear = document.getElementById('bag-search-clear');
      if (input && input.value !== (UI.bagQuery || '')) input.value = UI.bagQuery || '';
      if (clear) clear.hidden = !UI.pickQueryClean(UI.bagQuery || '');
    },
    resetDressPick: function () { UI.dressQuery = ''; UI.dressFilter = 'all'; UI.syncDressSearchInput(); },
    resetShopPick: function () { UI.shopQuery = ''; UI.shopFilter = 'all'; UI.syncShopSearchInput(); },
    resetBagPick: function () { UI.bagQuery = ''; UI.bagFilter = 'all'; UI.syncBagSearchInput(); },

    /* =========================================================
       v0.9.16 — 도감(엔딩 도감 · 추억 앨범 · 인연 수첩) 검색 · 달성 필터
       · 입력칸은 #coll-body 밖(정적 마크업)에 있어 다시 그려도 한글 조합·포커스가 유지된다
       · 미달성 결말/미만남 사람은 카드에 보이는 글자(미해금 · ??? · 번호 등)로만 찾힌다 (스포일러 0)
       ========================================================= */
    COLL_PICK_CHROME: {
      codex: { placeholder: '엔딩 제목·키워드 검색', aria: '엔딩 도감 검색', filters: true,
               labels: { all: '전체', done: '달성', todo: '미달성' } },
      album: { placeholder: '기억 제목·내용 검색', aria: '추억 앨범 검색', filters: false,
               labels: { all: '전체', done: '달성', todo: '미달성' } },
      bonds: { placeholder: '이름·지역·생일 검색', aria: '인연 수첩 검색', filters: true,
               labels: { all: '전체', done: '만남', todo: '미만남' } }
    },
    ALBUM_KIND_LABEL: {
      festival: '축제', tournament: '전국 대회', npc: '사람', birthday: '생일', ending: '졸업',
      letter: '졸업 편지', outing: '첫 외출', dungeon: '유적', moment: '기억'
    },
    syncCollSearchInput: function () {
      var input = document.getElementById('coll-search');
      var clear = document.getElementById('coll-search-clear');
      if (input && input.value !== (UI.collQuery || '')) input.value = UI.collQuery || '';
      if (clear) clear.hidden = !UI.pickQueryClean(UI.collQuery || '');
    },
    resetCollPick: function () { UI.collQuery = ''; UI.collFilter = 'all'; UI.syncCollSearchInput(); },
    /* 탭마다 검색칸 placeholder · 필터 칩 라벨(달성/미달성 ↔ 만남/미만남) · 칩 숨김(앨범)을 맞춘다 */
    syncCollPickChrome: function () {
      var tab = (UI.collTab === 'album' || UI.collTab === 'bonds') ? UI.collTab : 'codex';
      var meta = UI.COLL_PICK_CHROME[tab];
      var input = document.getElementById('coll-search');
      if (input) {
        if (input.placeholder !== meta.placeholder) input.placeholder = meta.placeholder;
        input.setAttribute('aria-label', meta.aria);
      }
      var filters = document.getElementById('coll-filters');
      if (filters) {
        filters.hidden = !meta.filters;
        $all('#coll-filters [data-coll-filter]').forEach(function (b) {
          var lab = b.querySelector('.pick-filter__label');
          var v = b.getAttribute('data-coll-filter');
          if (lab && meta.labels[v]) lab.textContent = meta.labels[v];
        });
      }
      var clear = document.getElementById('coll-search-clear');
      if (clear) clear.hidden = !UI.pickQueryClean(UI.collQuery || '');
    },
    /* 미달성 결말은 스포일러 0 — 카드에 보이는 「미해금 · ??? · 달성 힌트 보기」와 표시 번호만 검색 대상 */
    codexSearchFields: function (en) {
      var e = en.e;
      var noField = '번호 ' + en.no + ' 번';
      if (en.locked) return ['미해금', '???', '달성 힌트 보기', noField];
      var f = [e.title || '', e.sub || '', e.hint || '', e.path || '', e.desc || '', noField, '달성'];
      if (e.rank === 'hidden') f.push('숨김');
      if (e.epilogue) { f.push(e.epilogue.title || '', e.epilogue.news || ''); }
      if (en.rec && en.rec.grade) f.push(en.rec.grade + ' 등급');
      return f;
    },
    albumSearchFields: function (c) {
      var f = [c.title || '', c.text || '', c.name || '', UI.ALBUM_KIND_LABEL[c.kind] || ''];
      if (c.week) f.push(G.dateLabel(c.week));
      if (c.at) f.push(new Date(c.at).toLocaleDateString('ko-KR'));
      return f;
    },
    /* 미만남 사람은 카드에 보이는 ??? · 지역 · 방문 횟수 · 상태만 검색 대상 (이름·직업·생일·선물 숨김 유지) */
    bondSearchFields: function (r) {
      var f = ['호감도'];
      if (!r.met) {
        f.push('???', '아직 만나지 못한 사람', r.regionName || '', '방문 ' + r.visits + '회', '아직 만나지 못함');
        return f;
      }
      f.push(r.name || '', r.job || '', r.regionName || '', '방문 ' + r.visits + '회');
      if (r.birthday) f.push('생일 ' + (r.birthday.label || ''), r.birthday.label || '');
      if (r.giftKnown) f.push('좋아하는 선물', (r.likes || []).join(' '));
      else f.push('??? · 대화나 선물로 알아내요');
      f.push(r.reachable ? '지금 이야기할 수 있어요' : '외출한 뒤에 이야기해요');
      if (r.birthday && r.birthday.isNow) f.push('생일 주');
      return f;
    },

    /* ---------------- SHOP ---------------- */
    SHOP_PICK_META: {
      consume: { buyable: '지금 소지금으로 살 수 있는 소모품·약이 없어요. 아르바이트로 소지금을 모아 보세요.',
                 owned: '아직 보유한 소모품·약이 없어요. 상점에서 사면 가방에 들어와요.' },
      gift: { buyable: '지금 소지금으로 살 수 있는 선물이 없어요. 아르바이트로 소지금을 모아 보세요.',
              owned: '아직 보유한 선물이 없어요. 상점에서 사서 교감 화면에서 건네요.' },
      decor: { buyable: '지금 소지금으로 살 수 있는 꾸미기 아이템이 없어요. 아르바이트로 소지금을 모아 보세요.',
               owned: '아직 보유한 꾸미기 아이템이 없어요. 사면 꾸미기 화면에서 방에 놓을 수 있어요.' },
      wear: { buyable: '지금 소지금으로 살 수 있는 옷·액세서리가 없어요. 아르바이트로 소지금을 모아 보세요.',
              owned: '아직 보유한 옷·액세서리가 없어요. 사면 꾸미기 화면에서 바로 입어 볼 수 있어요.' }
    },
    renderShop: function (state) {
      $('#shop-gold').textContent = state.gold;
      $('#shop-seg').innerHTML = D.SHOP_TABS.map(function (t) {
        return '<button class="seg__btn' + (UI.shopTab === t.key ? ' is-active' : '') + '" data-shop-tab="' + t.key + '" role="tab">' + t.label + '</button>';
      }).join('');
      var tab = D.SHOP_TABS.filter(function (t) { return t.key === UI.shopTab; })[0] || D.SHOP_TABS[0];
      var q = UI.pickQueryClean(UI.shopQuery || '');
      var qd = UI.pickQueryText(UI.shopQuery || '');
      var shopClear = document.getElementById('shop-search-clear');
      if (shopClear) shopClear.hidden = !q;
      var filter = (UI.shopFilter === 'buyable' || UI.shopFilter === 'owned') ? UI.shopFilter : 'all';
      var filterLabels = { all: '전체', buyable: '구매 가능', owned: '보유' };
      var entries = D.ITEMS.filter(function (it) {
        return tab.cats.indexOf(it.cat) >= 0 && !it.souvenir && !it.owned0;
      }).map(function (it) {
        var owned = state.inventory[it.id] || 0;
        var oneoff = it.cat === 'decor' || it.cat === 'outfit' || it.cat === 'acc';
        var soldOut = oneoff && owned > 0;
        var poor = it.price > state.gold;
        return { it: it, owned: owned, oneoff: oneoff, soldOut: soldOut, poor: poor, canBuy: !soldOut && !poor };
      });
      var total = entries.length;
      var ownedN = entries.filter(function (e) { return e.owned > 0; }).length;
      var buyableN = entries.filter(function (e) { return e.canBuy; }).length;
      UI.syncPickFilter('shop-filters', 'data-shop-filter', filter, { all: total, buyable: buyableN, owned: ownedN });
      var matched = entries.filter(function (e) { return UI.pickMatch(UI.pickItemFields(e.it), q); });
      var visible = matched.filter(function (e) {
        return filter === 'all' || (filter === 'buyable' ? e.canBuy : e.owned > 0);
      });
      var resEl = document.getElementById('shop-result');
      if (resEl) {
        resEl.textContent = q
          ? '「' + qd + '」 검색 결과 ' + visible.length + '개' + (filter !== 'all' ? ' · ' + filterLabels[filter] + ' 필터' : '')
          : (filter === 'all' ? '전체 ' + total + '개' : filterLabels[filter] + ' ' + visible.length + '개');
      }
      var html = visible.map(function (e) {
        var it = e.it, owned = e.owned, oneoff = e.oneoff, soldOut = e.soldOut, poor = e.poor;
        var propLike = oneoff;
        var iconHtml;
        if (it.cat === 'decor' || it.cat === 'acc') {
          iconHtml = '<span class="item-icon item-icon--prop">' + propImg(it.id, '', it.name) + '</span>';
        } else if (it.cat === 'outfit') {
          iconHtml = '<span class="item-icon item-icon--prop"><img class="prop-art" src="' +
            (it.wear || G.faceFor(state)) + '" alt="' + esc(it.name) + '" decoding="async"></span>';
        } else {
          iconHtml = itemIcon(it.icon);
        }
        var btn;
        if (soldOut) {
          var eq = G.equippedOf(state);
          var label = (it.cat === 'outfit' && eq.outfit === it.id) ? '입고 있음'
            : (it.cat === 'acc' && eq.acc === it.id) ? '착용 중'
            : (it.cat === 'decor' && eq.furniture.indexOf(it.id) >= 0) ? '방에 있음' : '보유 중';
          btn = '<span class="shop-item__owned">' + label + '</span>';
        } else {
          btn = '<button class="btn btn--soft btn--sm shop-item__buy" data-buy="' + it.id + '"' + (poor ? ' disabled' : '') + '>사기</button>';
        }
        return '<div class="shop-item' + (propLike ? ' shop-item--prop' : '') + '" data-item="' + it.id + '">' +
          iconHtml +
          '<div class="shop-item__body">' +
            '<div class="shop-item__top"><b>' + esc(it.name) + (owned && !oneoff ? ' <em>×' + owned + '</em>' : '') + '</b>' +
              '<span class="shop-item__price"><i class="coin"></i>' + it.price + '</span></div>' +
            '<p class="shop-item__desc">' + esc(it.desc) + '</p>' +
            '<button class="shop-item__more" type="button" data-desc-toggle aria-expanded="false">더보기</button>' +
            '<div class="shop-item__meta">' + effectTags(it) + '</div>' +
          '</div>' +
          btn +
        '</div>';
      }).join('');
      if (!visible.length) {
        var meta = UI.SHOP_PICK_META[tab.key] || UI.SHOP_PICK_META.consume;
        var msg;
        if (q) {
          msg = '「' + esc(qd) + '」 검색 결과가 없어요. 다른 낱말로 찾아보거나 다른 탭도 검색해 보세요.';
          if (filter !== 'all') {
            msg += ' 지금은 「' + filterLabels[filter] + '」 필터가 걸려 있어요.';
            if (matched.length > 0) msg += ' 「전체」로 바꾸면 ' + matched.length + '개가 보여요.';
          }
        } else {
          msg = filter === 'buyable' ? meta.buyable : (filter === 'owned' ? meta.owned : '');
        }
        html = '<p class="pick-empty" id="shop-empty">' + msg + '</p>';
      }
      $('#shop-list').innerHTML = html;
      UI.syncMore($('#shop-list'));
    },

    /* ---------------- BAG ---------------- */
    BAG_PICK_META: {
      use: '쓸 수 있는 물건이 없어요. 상점에서 간식·약을 사면 여기에 모여요.',
      gift: '가방에 선물이 없어요. 상점 「선물」 탭에서 살 수 있어요.',
      decor: '가방에 방 가구가 없어요. 상점 「꾸미기」 탭에서 살 수 있어요.'
    },
    renderBag: function (state) {
      $('#bag-gold').textContent = state.gold;
      var dd = G.dateOf(state.week);
      var cost = B.livingCost + B.livingStep * (dd.year - 1);
      $('#bag-living').textContent = (dd.weekOfMonth === 1 ? '이번 달' : '다음 달') + ' 생활비 ' + cost + ' G가 자동으로 나가요.';

      var ids = Object.keys(state.inventory || {}).filter(function (id) { return state.inventory[id] > 0 && D.ITEM_MAP[id]; });
      var consumables = ids.filter(function (id) { var c = D.ITEM_MAP[id].cat; return c === 'food' || c === 'medicine'; });
      var gifts = ids.filter(function (id) { return D.ITEM_MAP[id].cat === 'gift'; });
      var decors = ids.filter(function (id) { return D.ITEM_MAP[id].cat === 'decor'; });
      /* v0.9.15 — 소지품 검색·분류 필터 (소지품 칸에 보이는 쓰는 물건·선물·방 가구만 대상) */
      var q = UI.pickQueryClean(UI.bagQuery || '');
      var qd = UI.pickQueryText(UI.bagQuery || '');
      var bagClear = document.getElementById('bag-search-clear');
      if (bagClear) bagClear.hidden = !q;
      var filter = ['use', 'gift', 'decor'].indexOf(UI.bagFilter) >= 0 ? UI.bagFilter : 'all';
      var filterLabels = { all: '전체', use: '쓰는 물건', gift: '선물', decor: '방 꾸미기' };
      var bagIds = consumables.concat(gifts, decors);
      function bagKey(id) {
        var c = D.ITEM_MAP[id].cat;
        return (c === 'food' || c === 'medicine') ? 'use' : c;
      }
      UI.syncPickFilter('bag-filters', 'data-bag-filter', filter,
        { all: bagIds.length, use: consumables.length, gift: gifts.length, decor: decors.length });
      var matched = bagIds.filter(function (id) { return UI.pickMatch(UI.pickItemFields(D.ITEM_MAP[id]), q); });
      var visible = matched.filter(function (id) { return filter === 'all' || bagKey(id) === filter; });
      var vis = {};
      visible.forEach(function (id) { vis[id] = true; });
      var resEl = document.getElementById('bag-result');
      if (resEl) {
        resEl.textContent = q
          ? '「' + qd + '」 검색 결과 ' + visible.length + '종' + (filter !== 'all' ? ' · ' + filterLabels[filter] + ' 필터' : '')
          : (filter === 'all' ? '전체 ' + bagIds.length + '종' : filterLabels[filter] + ' ' + visible.length + '종');
      }

      /* v0.4 — 지금 차림 */
      var wearBox = document.getElementById('bag-wear');
      if (wearBox) {
        var sum = G.dressSummary(state);
        var portrait = sum.portrait || G.faceFor(state);
        var placedIds = sum.furniture.map(function (it) { return it.id; });
        wearBox.innerHTML =
          '<div class="wear-line">' +
            '<span class="wear-line__thumb"><img src="' + portrait + '" alt=""></span>' +
            '<span class="wear-line__body"><b>의상 · ' + esc(sum.outfit.name) + '</b>' +
              '<span>' + (sum.outfit.wear ? '전용 초상으로 보여요' : '표정이 그대로 보여요') + '</span></span>' +
            '<button class="mini-btn" data-go="dress">바꾸기</button>' +
          '</div>' +
          '<div class="wear-line">' +
            '<span class="wear-line__thumb">' + (sum.acc ? propImg(sum.acc.id, '', sum.acc.name) : propIcon('acc_ribbon')) + '</span>' +
            '<span class="wear-line__body"><b>액세서리 · ' + esc(sum.acc ? sum.acc.name : '없음') + '</b>' +
              '<span>' + (sum.acc ? '홈 화면 초상에 함께 보여요' : '옷장에서 골라 볼 수 있어요') + '</span></span>' +
            '<button class="mini-btn" data-go="dress">바꾸기</button>' +
          '</div>' +
          '<div class="wear-line">' +
            '<span class="wear-line__thumb">' + (placedIds.length ? propImg(placedIds[0], '', sum.furniture[0].name) : propIcon('rug')) + '</span>' +
            '<span class="wear-line__body"><b>방 가구 · ' + sum.furniture.length + ' / ' + sum.slots + '</b>' +
              '<span>' + (sum.furniture.length ? esc(sum.furniture.map(function (it) { return it.name; }).join(' · ')) : '놓은 가구가 없어요') + '</span></span>' +
            '<button class="mini-btn" data-go="dress">놓기</button>' +
          '</div>';
      }

      function bagRow(id, actionHtml) {
        var it = D.ITEM_MAP[id];
        return '<div class="bag-item">' + itemIcon(it.icon) +
          '<div class="bag-item__body"><b>' + esc(it.name) + ' <em>×' + state.inventory[id] + '</em></b>' +
          '<span>' + esc(it.desc) + '</span></div>' + (actionHtml || '') + '</div>';
      }

      var html = '';
      if (!bagIds.length && !q && filter === 'all') {
        html = '<div class="empty-box">아직 소지품이 없어요.<br><span>상점에서 간식·약·선물·꾸미기 아이템을 살 수 있어요.</span></div>';
      } else if (!visible.length) {
        var msg;
        if (q) {
          msg = '「' + esc(qd) + '」 검색 결과가 없어요. 다른 낱말로 찾아보거나 검색어를 지워 보세요.';
          if (filter !== 'all') {
            msg += ' 지금은 「' + filterLabels[filter] + '」 필터가 걸려 있어요.';
            if (matched.length > 0) msg += ' 「전체」로 바꾸면 ' + matched.length + '종이 보여요.';
          } else if (bagIds.length) {
            msg += ' 다른 분류도 골라 보세요.';
          }
        } else {
          msg = UI.BAG_PICK_META[filter] || '';
        }
        html = '<p class="pick-empty" id="bag-empty">' + msg + '</p>';
      } else {
        var vc = consumables.filter(function (id) { return vis[id]; });
        var vg = gifts.filter(function (id) { return vis[id]; });
        var vd = decors.filter(function (id) { return vis[id]; });
        if (vc.length) {
          html += '<h3 class="section-title">쓰는 물건</h3>' + vc.map(function (id) {
            return bagRow(id, '<button class="btn btn--soft btn--sm" data-use="' + id + '">사용</button>');
          }).join('');
        }
        if (vg.length) {
          html += '<h3 class="section-title">선물 <em>교감에서 사용</em></h3>' + vg.map(function (id) {
            return bagRow(id, '<button class="btn btn--soft btn--sm" data-gift-go="' + id + '">교감</button>');
          }).join('');
        }
        if (vd.length) {
          html += '<h3 class="section-title">방 꾸미기 <em>매주 효과</em></h3>' + vd.map(function (id) {
            var placed = G.equippedOf(state).furniture.indexOf(id) >= 0;
            return bagRow(id, placed
              ? '<button class="btn btn--soft btn--sm" data-place="' + id + '">빼기</button>'
              : '<button class="btn btn--soft btn--sm" data-place="' + id + '">놓기</button>');
          }).join('');
        }
      }
      $('#bag-items').innerHTML = html;
      $('#bag-item-count').textContent = bagIds.length + '종';

      var rooms = [['spring', '봄'], ['summer', '여름'], ['autumn', '가을'], ['winter', '겨울']];
      $('#bag-rooms').innerHTML = rooms.map(function (r) {
        return '<figure><img src="assets/room/' + r[0] + '.jpg" alt="' + r[1] + ' 방"><figcaption>' + r[1] + '의 방</figcaption></figure>';
      }).join('');
    },

    /* ---------------- DRESS-UP (v0.4) ---------------- */
    dressTab: 'outfit',
    collTab: 'codex',

    archiveSummary: function () {
      var S = global.NM_STORE;
      return (S && S.archive) ? S.archive.summary() : { endings: 0, total: (D.ENDING_LIST || []).length, clears: 0, album: 0, hidden: 0 };
    },

    passiveTags: function (it) {
      var out = [];
      Object.keys((it && it.passive) || {}).forEach(function (k) {
        var v = it.passive[k];
        var good = (k === 'fatigue' || k === 'stress') ? v < 0 : v > 0;
        out.push('<span class="tag ' + (good ? 'up' : 'down') + '">매주 ' + statName(k) + ' ' + (v > 0 ? '+' : '') + n1(v) + '</span>');
      });
      return out.join('');
    },

    /* 설명이 잘린 카드에 '더보기'를 붙인다 */
    syncMore: function (root) {
      $all('.dress-card, .shop-item', root).forEach(function (card) {
        var d = card.querySelector('.dress-card__desc, .shop-item__desc');
        if (!d) return;
        if (card.classList.contains('is-open')) { card.classList.add('has-more'); return; }
        card.classList.toggle('has-more', d.scrollHeight > d.clientHeight + 2);
      });
    },

    /* =========================================================
       v0.9.8 — 꾸미기 프리셋 (내 코디 · 내 방 가구 각 최대 3개)
       카드 원탭 적용 · 삭제(확인 모달) · 썸네일은 기존 초상/방 렌더를 재사용
       ========================================================= */
    outfitPresetThumb: function (state, p) {
      var o = D.OUTFIT_MAP[p.outfit];
      var src = (o && o.wear) ? o.wear : G.faceFor(state);
      return '<img src="' + src + '" alt="" decoding="async">' + (p.acc ? accOverlay(p.acc, src) : '');
    },
    roomPresetThumb: function (p) {
      var props = (p.furniture || []).slice(0, D.FURNITURE_SLOTS).map(function (id) {
        var it = D.ITEM_MAP[id];
        return it ? '<span class="preset-room__prop">' + propImg(id, '', it.name) + '</span>' : '';
      }).join('');
      return '<img class="preset-room__bg" src="assets/room/bedroom.jpg" alt="" decoding="async">' +
        '<span class="preset-room__props" aria-hidden="true">' + props + '</span>';
    },
    renderDressPresets: function (state, sum) {
      var box = document.getElementById('dress-presets');
      if (!box || !state) return;
      var isRoom = (UI.dressTab !== 'outfit' && UI.dressTab !== 'acc');
      var maxO = G.OUTFIT_PRESET_MAX || 3;
      var maxR = G.ROOM_PRESET_MAX || 3;
      var html = '';
      if (!isRoom) {
        var op = Array.isArray(state.outfitPresets) ? state.outfitPresets : [];
        var curAcc = sum && sum.acc ? sum.acc.id : null;
        var curOutfit = sum && sum.outfit ? sum.outfit.id : null;
        var oCards = op.map(function (p, i) {
          var o = D.OUTFIT_MAP[p.outfit];
          var a = p.acc ? D.ACC_MAP[p.acc] : null;
          var on = (p.outfit === curOutfit) && ((p.acc || null) === curAcc);
          var summary = (o ? o.name : '알 수 없는 옷') + (a ? ' + ' + a.name : '');
          return '<div class="preset-card' + (on ? ' is-on' : '') + '" data-outfit-preset="' + i + '">' +
            '<span class="preset-card__thumb preset-card__thumb--outfit">' + UI.outfitPresetThumb(state, p) + '</span>' +
            '<div class="preset-card__info">' +
              '<b title="' + esc(p.name) + '">' + esc(p.name) + '</b>' +
              '<em title="' + esc(summary) + '">' + esc(summary) + '</em>' +
              (on ? '<i class="preset-card__now">지금 입고 있음</i>' : '') +
            '</div>' +
            '<div class="preset-card__side">' +
              '<div class="preset-card__acts">' +
                '<button class="btn btn--soft btn--sm preset-card__apply" type="button" data-outfit-preset-apply="' + i + '" aria-label="' + esc(p.name) + ' 코디 입기">적용</button>' +
                '<button class="preset-card__del" type="button" data-outfit-preset-del="' + i + '" aria-label="' + esc(p.name) + ' 코디 프리셋 삭제">삭제</button>' +
              '</div>' +
              '<button class="preset-card__rename" type="button" data-outfit-preset-rename="' + i + '" aria-label="' + esc(p.name) + ' 코디 프리셋 이름 바꾸기">✎ 이름</button>' +
            '</div>' +
          '</div>';
        }).join('');
        html = '<section class="preset-block" id="outfit-presets" data-preset-kind="outfit" aria-label="내 코디 프리셋">' +
          '<div class="preset-block__head"><b>내 코디 프리셋</b><em>' + op.length + ' / ' + maxO + '</em></div>' +
          '<div class="preset-save">' +
            '<input class="preset-name" id="outfit-preset-name" type="text" maxlength="' + (G.OUTFIT_PRESET_NAME_MAX || 12) + '" placeholder="코디 이름 (예: 나들이룩)" value="' + esc(UI.outfitPresetName || '') + '" aria-label="코디 프리셋 이름">' +
            '<button class="btn btn--soft btn--sm" type="button" id="btn-outfit-preset-save">코디 저장</button>' +
          '</div>' +
          '<p class="preset-block__hint">지금 입은 옷·액세서리 조합을 이름 붙여 보관해요. 최대 ' + maxO + '개 · 같은 이름이면 덮어써요.</p>' +
          (oCards ? '<div class="preset-cards">' + oCards + '</div>' : '<p class="preset-empty">저장한 코디가 아직 없어요.</p>') +
          '<p class="preset-block__note">코디·방 프리셋은 진행 세이브에 함께 저장돼요. 이어하기, 세이브 슬롯, JSON 백업에 담기고, 새 게임을 시작하면 비워져요.</p>' +
        '</section>';
      } else {
        var rp = Array.isArray(state.roomPresets) ? state.roomPresets : [];
        var placed = (sum && sum.furniture ? sum.furniture : []).map(function (it) { return it.id; });
        var rCards = rp.map(function (p, i) {
          var names = (p.furniture || []).map(function (id) { var it = D.ITEM_MAP[id]; return it ? it.name : ''; }).filter(Boolean);
          var on = placed.length === p.furniture.length && placed.every(function (id, k) { return id === p.furniture[k]; });
          var summary = names.join(' · ');
          return '<div class="preset-card' + (on ? ' is-on' : '') + '" data-room-preset="' + i + '">' +
            '<span class="preset-card__thumb preset-card__thumb--room">' + UI.roomPresetThumb(p) + '</span>' +
            '<div class="preset-card__info">' +
              '<b title="' + esc(p.name) + '">' + esc(p.name) + '</b>' +
              '<em title="' + esc(summary) + '">' + esc(summary) + '</em>' +
              (on ? '<i class="preset-card__now">지금 놓고 있음</i>' : '') +
            '</div>' +
            '<div class="preset-card__side">' +
              '<div class="preset-card__acts">' +
                '<button class="btn btn--soft btn--sm preset-card__apply" type="button" data-room-preset-apply="' + i + '" aria-label="' + esc(p.name) + ' 방 배치 놓기">적용</button>' +
                '<button class="preset-card__del" type="button" data-room-preset-del="' + i + '" aria-label="' + esc(p.name) + ' 방 프리셋 삭제">삭제</button>' +
              '</div>' +
              '<button class="preset-card__rename" type="button" data-room-preset-rename="' + i + '" aria-label="' + esc(p.name) + ' 방 프리셋 이름 바꾸기">✎ 이름</button>' +
            '</div>' +
          '</div>';
        }).join('');
        var roomHint = placed.length
          ? '지금 놓은 가구 배치를 이름 붙여 보관해요. 최대 ' + maxR + '개 · 같은 이름이면 덮어써요.'
          : '가구를 하나 이상 놓으면 지금 방 배치를 프리셋으로 저장할 수 있어요.';
        html = '<section class="preset-block" id="room-presets" data-preset-kind="room" aria-label="내 방 프리셋">' +
          '<div class="preset-block__head"><b>내 방 프리셋</b><em>' + rp.length + ' / ' + maxR + '</em></div>' +
          '<div class="preset-save">' +
            '<input class="preset-name" id="room-preset-name" type="text" maxlength="' + (G.ROOM_PRESET_NAME_MAX || 12) + '" placeholder="방 이름 (예: 아늑한 방)" value="' + esc(UI.roomPresetName || '') + '" aria-label="방 프리셋 이름">' +
            '<button class="btn btn--soft btn--sm" type="button" id="btn-room-preset-save"' + (placed.length ? '' : ' disabled') + '>방 저장</button>' +
          '</div>' +
          '<p class="preset-block__hint">' + roomHint + '</p>' +
          (rCards ? '<div class="preset-cards">' + rCards + '</div>' : '<p class="preset-empty">저장한 방 프리셋이 아직 없어요.</p>') +
          '<p class="preset-block__note">방 가구는 4칸까지 놓을 수 있어요. 프리셋은 진행 세이브에 함께 저장되고, 새 게임을 시작하면 비워져요.</p>' +
        '</section>';
      }
      box.innerHTML = html;
    },
    dressModal: null,
    openPresetDeleteModal: function (kind, index, preset) {
      var el = document.getElementById('dress-modal');
      if (!el || !preset) return null;
      var isRoom = kind === 'room';
      UI.dressModal = {
        kind: isRoom ? 'room' : 'outfit', index: index,
        confirmLabel: '삭제', danger: true,
        returnFocus: (typeof document !== 'undefined' && document.activeElement) || null
      };
      var tag = document.getElementById('dress-modal-tag');
      var title = document.getElementById('dress-modal-title');
      var body = document.getElementById('dress-modal-body');
      var okD = document.getElementById('dress-modal-ok');
      var cancel = document.getElementById('dress-modal-cancel');
      var summary = '', text = '';
      if (isRoom) {
        var names = (preset.furniture || []).map(function (id) { var it = D.ITEM_MAP[id]; return it ? it.name : ''; }).filter(Boolean);
        summary = '<div class="modal__summary"><b>' + esc(preset.name) + '</b><span>' + esc('가구 ' + names.length + '개 · ' + names.join(' · ')) + '</span></div>';
        text = '<p class="modal__text">이 방 프리셋만 지워요. 지금 놓인 방 가구는 그대로 남아요.</p>';
      } else {
        var o = D.OUTFIT_MAP[preset.outfit];
        var a = preset.acc ? D.ACC_MAP[preset.acc] : null;
        summary = '<div class="modal__summary"><b>' + esc(preset.name) + '</b><span>' + esc((o ? o.name : '알 수 없는 옷') + (a ? ' + ' + a.name : '')) + '</span></div>';
        text = '<p class="modal__text">이 코디 프리셋만 지워요. 지금 입은 옷과 액세서리는 그대로 남아요.</p>';
      }
      if (tag) tag.textContent = isRoom ? '방 프리셋' : '코디 프리셋';
      if (title) title.textContent = '「' + preset.name + '」 삭제';
      if (body) body.innerHTML = summary + text;
      if (okD) { okD.textContent = '삭제'; okD.className = 'btn btn--danger'; }
      el.hidden = false;
      el.setAttribute('data-kind', isRoom ? 'room' : 'outfit');
      el.setAttribute('data-index', String(index));
      if (cancel && cancel.focus) { try { cancel.focus({ preventScroll: true }); } catch (err) {} }
      return UI.dressModalInfo();
    },
    closeDressModal: function () {
      var el = document.getElementById('dress-modal');
      var m = UI.dressModal;
      if (!el || el.hidden) { UI.dressModal = null; return false; }
      el.hidden = true;
      el.removeAttribute('data-kind');
      el.removeAttribute('data-index');
      UI.dressModal = null;
      if (m && m.returnFocus && document.contains(m.returnFocus) && m.returnFocus.focus) {
        try { m.returnFocus.focus({ preventScroll: true }); } catch (err) {}
      }
      return true;
    },
    dressModalOpen: function () {
      var el = document.getElementById('dress-modal');
      return !!(el && !el.hidden);
    },
    dressModalInfo: function () {
      var el = document.getElementById('dress-modal');
      if (!el || el.hidden || !UI.dressModal) return null;
      return {
        kind: UI.dressModal.kind,
        index: UI.dressModal.index,
        tag: document.getElementById('dress-modal-tag').textContent,
        title: document.getElementById('dress-modal-title').textContent,
        text: document.getElementById('dress-modal-body').textContent,
        confirmLabel: document.getElementById('dress-modal-ok').textContent,
        danger: document.getElementById('dress-modal-ok').classList.contains('btn--danger'),
        summary: document.querySelector('#dress-modal-body .modal__summary') ? document.querySelector('#dress-modal-body .modal__summary').textContent : ''
      };
    },

    /* v0.9.10 — 꾸미기 프리셋 이름 변경 모달 (#preset-rename-modal) */
    presetRenameModal: null,
    openPresetRenameModal: function (kind, index, preset) {
      var el = document.getElementById('preset-rename-modal');
      if (!el || !preset) return null;
      var isRoom = kind === 'room';
      var input = document.getElementById('preset-rename-input');
      var tag = document.getElementById('preset-rename-tag');
      var title = document.getElementById('preset-rename-title');
      var summary = document.getElementById('preset-rename-summary');
      UI.presetRenameModal = {
        kind: isRoom ? 'room' : 'outfit', index: index,
        returnFocus: (typeof document !== 'undefined' && document.activeElement) || null
      };
      var sub = '';
      if (isRoom) {
        var names = (preset.furniture || []).map(function (id) { var it = D.ITEM_MAP[id]; return it ? it.name : ''; }).filter(Boolean);
        sub = '가구 ' + names.length + '개 · ' + names.join(' · ');
      } else {
        var o = D.OUTFIT_MAP[preset.outfit];
        var a = preset.acc ? D.ACC_MAP[preset.acc] : null;
        sub = (o ? o.name : '알 수 없는 옷') + (a ? ' + ' + a.name : '');
      }
      if (tag) tag.textContent = isRoom ? '방 프리셋' : '코디 프리셋';
      if (title) title.textContent = '「' + preset.name + '」 이름 바꾸기';
      if (summary) summary.innerHTML = '<b>' + esc(preset.name) + '</b><span>' + esc(sub) + '</span>';
      if (input) {
        input.value = preset.name;
        input.setAttribute('maxlength', String(isRoom ? (G.ROOM_PRESET_NAME_MAX || 12) : (G.OUTFIT_PRESET_NAME_MAX || 12)));
      }
      UI.setPresetRenameError('');
      el.hidden = false;
      el.setAttribute('data-kind', isRoom ? 'room' : 'outfit');
      el.setAttribute('data-index', String(index));
      if (input && input.focus) {
        try { input.focus({ preventScroll: true }); input.select(); } catch (err) {}
      }
      return UI.presetRenameModalInfo();
    },
    closePresetRenameModal: function () {
      var el = document.getElementById('preset-rename-modal');
      var m = UI.presetRenameModal;
      if (!el || el.hidden) { UI.presetRenameModal = null; return false; }
      el.hidden = true;
      el.removeAttribute('data-kind');
      el.removeAttribute('data-index');
      UI.presetRenameModal = null;
      UI.setPresetRenameError('');
      if (m && m.returnFocus && document.contains(m.returnFocus) && m.returnFocus.focus) {
        try { m.returnFocus.focus({ preventScroll: true }); } catch (err) {}
      }
      return true;
    },
    presetRenameModalOpen: function () {
      var el = document.getElementById('preset-rename-modal');
      return !!(el && !el.hidden);
    },
    setPresetRenameError: function (msg) {
      var e = document.getElementById('preset-rename-error');
      var input = document.getElementById('preset-rename-input');
      if (e) { e.textContent = msg || ''; e.hidden = !msg; }
      if (input) {
        if (msg) input.setAttribute('aria-invalid', 'true');
        else input.removeAttribute('aria-invalid');
      }
      return msg || '';
    },
    presetRenameModalInfo: function () {
      var el = document.getElementById('preset-rename-modal');
      if (!el || el.hidden || !UI.presetRenameModal) return null;
      var input = document.getElementById('preset-rename-input');
      var err = document.getElementById('preset-rename-error');
      var sum = document.querySelector('#preset-rename-summary');
      return {
        kind: UI.presetRenameModal.kind,
        index: UI.presetRenameModal.index,
        tag: document.getElementById('preset-rename-tag').textContent,
        title: document.getElementById('preset-rename-title').textContent,
        summary: sum ? sum.textContent : '',
        inputValue: input ? input.value : '',
        maxLength: input ? parseInt(input.getAttribute('maxlength'), 10) : 0,
        error: (err && !err.hidden) ? err.textContent : '',
        okLabel: document.getElementById('preset-rename-ok').textContent
      };
    },

    DRESS_PICK_META: {
      outfit: { owned: '아직 보유한 옷이 없어요. 상점 옷장에서 살 수 있어요.',
                unowned: '미보유 옷이 없어요 — 옷을 모두 모았어요!' },
      acc: { owned: '아직 보유한 액세서리가 없어요. 상점 옷장에서 살 수 있어요.',
             unowned: '미보유 액세서리가 없어요 — 액세서리를 모두 모았어요!' },
      furniture: { owned: '아직 보유한 방 가구가 없어요. 상점 「꾸미기」 탭에서 살 수 있어요.',
                   unowned: '미보유 방 가구가 없어요 — 방 가구를 모두 모았어요!' }
    },
    /* v0.9.15 — 목록만 다시 그린다 (미리보기·프리셋은 그대로 두고 검색·필터 결과만 갱신) */
    renderDressList: function (state, sumArg) {
      var list = document.getElementById('dress-list');
      var note = document.getElementById('dress-note');
      if (!list || !state) return;
      var sum = sumArg || G.dressSummary(state);
      var tab = UI.dressTab === 'outfit' ? 'outfit' : (UI.dressTab === 'acc' ? 'acc' : 'furniture');
      var q = UI.pickQueryClean(UI.dressQuery || '');
      var qd = UI.pickQueryText(UI.dressQuery || '');
      var dressClear = document.getElementById('dress-search-clear');
      if (dressClear) dressClear.hidden = !q;
      var filter = (UI.dressFilter === 'owned' || UI.dressFilter === 'unowned') ? UI.dressFilter : 'all';
      var filterLabels = { all: '전체', owned: '보유', unowned: '미보유' };
      var entries = [];
      if (tab === 'outfit') {
        entries = D.OUTFITS.map(function (o) { return { it: o, owned: G.ownsOutfit(state, o.id) }; });
      } else if (tab === 'acc') {
        entries = D.ACCESSORIES.map(function (a) { return { it: a, owned: (state.inventory[a.id] || 0) > 0 }; });
      } else {
        entries = D.ITEMS.filter(function (it) { return it.cat === 'decor'; }).map(function (it) {
          return { it: it, owned: (state.inventory[it.id] || 0) > 0 };
        });
      }
      var total = entries.length;
      var ownedN = entries.filter(function (e) { return e.owned; }).length;
      UI.syncPickFilter('dress-filters', 'data-dress-filter', filter,
        { all: total, owned: ownedN, unowned: total - ownedN });
      var matched = entries.filter(function (e) { return UI.pickMatch(UI.pickItemFields(e.it), q); });
      var visible = matched.filter(function (e) {
        return filter === 'all' || (filter === 'owned' ? e.owned : !e.owned);
      });
      var resEl = document.getElementById('dress-result');
      if (resEl) {
        resEl.textContent = q
          ? '「' + qd + '」 검색 결과 ' + visible.length + '개' + (filter !== 'all' ? ' · ' + filterLabels[filter] + ' 필터' : '')
          : (filter === 'all' ? '전체 ' + total + '개' : filterLabels[filter] + ' ' + visible.length + '개');
      }

      var html = '';
      if (tab === 'outfit') {
        html = visible.map(function (e) {
          var o = e.it, owned = e.owned;
          var on = sum.outfit.id === o.id;
          var thumb = o.wear
            ? '<img src="' + o.wear + '" alt="' + esc(o.name) + '">'
            : '<img src="' + G.faceFor(state) + '" alt="' + esc(o.name) + '">';
          var foot = on
            ? '<span class="dress-card__state">입고 있음</span>'
            : owned
              ? '<button class="mini-btn" data-equip-outfit="' + o.id + '">입기</button>'
              : '<span class="dress-card__state is-off">' + (o.price ? o.price + ' G · 상점' : '기본') + '</span>';
          return '<div class="dress-card' + (on ? ' is-on' : '') + (owned ? '' : ' is-locked') + '" data-outfit="' + o.id + '">' +
            '<div class="dress-card__thumb">' + thumb + '</div>' +
            '<div class="dress-card__name">' + esc(o.name) + '</div>' +
            '<div class="dress-card__desc">' + esc(o.desc) + '</div>' +
            '<button class="dress-card__more" type="button" data-desc-toggle aria-expanded="false">더보기</button>' +
            '<div class="dress-card__foot">' + foot + '</div>' +
            '</div>';
        }).join('');
        if (note) note.textContent = '옷을 바꾸면 홈 화면 노아의 초상이 그 옷으로 바뀌어요. 잠긴 옷은 상점 옷장에서 살 수 있어요.';
      } else if (tab === 'acc') {
        html = visible.map(function (e) {
          var a = e.it, owned = e.owned;
          var on = sum.acc && sum.acc.id === a.id;
          var foot;
          if (on) foot = '<span class="dress-card__state">착용 중</span><button class="mini-btn" data-equip-acc="">빼기</button>';
          else if (owned) foot = '<button class="mini-btn" data-equip-acc="' + a.id + '">착용</button>';
          else foot = '<span class="dress-card__state is-off">' + a.price + ' G · 상점</span>';
          return '<div class="dress-card' + (on ? ' is-on' : '') + (owned ? '' : ' is-locked') + '" data-acc="' + a.id + '">' +
            '<div class="dress-card__thumb dress-card__thumb--prop">' + propImg(a.id, '', a.name) + '</div>' +
            '<div class="dress-card__name">' + esc(a.name) + '</div>' +
            '<div class="dress-card__desc">' + esc(a.desc) + '</div>' +
            '<button class="dress-card__more" type="button" data-desc-toggle aria-expanded="false">더보기</button>' +
            '<div class="dress-card__foot">' + foot + '</div>' +
            '</div>';
        }).join('');
        if (note) note.textContent = '액세서리는 하나만 착용해요. 홈 화면 초상 옆에 작게 표시되고, 매주 효과가 붙어요.';
      } else {
        var placedIds = sum.furniture.map(function (it) { return it.id; });
        var slotsHtml = '';
        for (var si = 0; si < sum.slots; si++) {
          var pid = placedIds[si];
          if (pid && D.ITEM_MAP[pid]) {
            slotsHtml += '<button class="furn-slot is-on" type="button" data-place="' + pid + '"'
              + ' aria-label="' + esc(D.ITEM_MAP[pid].name) + ' 방에서 빼기" title="' + esc(D.ITEM_MAP[pid].name) + ' · 빼기">'
              + propImg(pid, 'furn-slot__art', D.ITEM_MAP[pid].name)
              + '<i class="furn-slot__x" aria-hidden="true">✕</i></button>';
          } else {
            slotsHtml += '<span class="furn-slot is-empty"><i>빈 자리</i></span>';
          }
        }
        html = '<div class="furn-stage" style="grid-column:1/-1">' +
          '<div class="furn-stage__head"><b>노아의 방 배치</b><em>' + placedIds.length + ' / ' + sum.slots + ' 놓임 · 홈 화면 방에 보여요</em></div>' +
          '<div class="furn-stage__slots">' + slotsHtml + '</div>' +
          '<p class="furn-stage__hint">놓인 가구를 누르면 방에서 빠져요. 홈 화면 가구를 톡톡 누르면 노아가 반응해요.</p>' +
          '</div>' +
          visible.map(function (e) {
            var it = e.it, owned = e.owned;
            var on = placedIds.indexOf(it.id) >= 0;
            var foot;
            if (!owned) foot = '<span class="dress-card__state is-off">' + it.price + ' G · 상점</span>';
            else if (on) foot = '<span class="dress-card__state">방에 있음</span><button class="mini-btn" data-place="' + it.id + '">빼기</button>';
            else foot = '<button class="mini-btn" data-place="' + it.id + '">놓기</button>';
            return '<div class="dress-card dress-card--furn' + (on ? ' is-on' : '') + (owned ? '' : ' is-locked') + '" data-furn="' + it.id + '">' +
              '<div class="dress-card__thumb dress-card__thumb--prop">' + propImg(it.id, '', it.name) + '</div>' +
              '<div class="dress-card__name">' + esc(it.name) + '</div>' +
              '<div class="dress-card__desc">' + esc(it.desc) + '</div>' +
              '<button class="dress-card__more" type="button" data-desc-toggle aria-expanded="false">더보기</button>' +
              '<div class="dress-card__foot">' + foot + '</div>' +
              '</div>';
          }).join('');
        if (note) note.textContent = '방 가구는 ' + sum.slots + '개까지 같이 놓을 수 있어요. 놓은 가구만 매주 효과가 붙고 홈 화면 방에 보여요. 가구를 누르면 노아가 한마디 해요.';
      }
      if (!visible.length) {
        var pmeta = UI.DRESS_PICK_META[tab] || UI.DRESS_PICK_META.outfit;
        var msg;
        if (q) {
          msg = '「' + esc(qd) + '」 검색 결과가 없어요. 다른 낱말로 찾아보거나 다른 탭도 검색해 보세요.';
          if (filter !== 'all') {
            msg += ' 지금은 「' + filterLabels[filter] + '」 필터가 걸려 있어요.';
            if (matched.length > 0) msg += ' 「전체」로 바꾸면 ' + matched.length + '개가 보여요.';
          }
        } else {
          msg = filter === 'owned' ? pmeta.owned : (filter === 'unowned' ? pmeta.unowned : '');
        }
        html += '<p class="pick-empty" id="dress-empty">' + msg + '</p>';
      }
      list.innerHTML = html;
      UI.syncMore(list);
    },

    renderDress: function (state) {
      var goldEl = document.getElementById('dress-gold');
      if (goldEl) goldEl.textContent = state.gold;
      var sub = document.getElementById('dress-sub');
      if (sub) sub.textContent = '옷 · 액세서리 · 방 가구';
      $all('#dress-seg .seg__btn').forEach(function (b) {
        b.classList.toggle('is-active', b.getAttribute('data-dress-tab') === UI.dressTab);
      });
      var sum = G.dressSummary(state);
      var preview = document.getElementById('dress-preview');
      if (preview) {
        var prevSrc = sum.portrait || G.faceFor(state);
        preview.innerHTML =
          '<div class="dress-preview__img"><img src="' + prevSrc + '" alt="지금 차림">' +
            (sum.acc ? accOverlay(sum.acc.id, prevSrc) : '') +
          '</div>' +
          '<div class="dress-preview__body"><h3>' + esc(sum.outfit.name) + (sum.acc ? ' + ' + esc(sum.acc.name) : '') + '</h3>' +
            '<p>방 가구 ' + sum.furniture.length + ' / ' + sum.slots + ' · 홈 화면에 바로 보여요</p>' +
            '<div class="dress-preview__tags">' + (UI.passiveTags(sum.outfit) + UI.passiveTags(sum.acc) || '<span class="tag">추가 효과 없음</span>') + '</div>' +
          '</div>';
      }
      UI.renderDressPresets(state, sum);
      UI.renderDressList(state, sum);
    },

    /* ---------------- COLLECTION (v0.4 → v0.9.16 검색·필터) ---------------- */
    renderCollection: function (state, tab) {
      if (tab) {
        if (tab !== UI.collTab) UI.resetCollPick();
        UI.collTab = tab;
      }
      $all('#coll-seg .seg__btn').forEach(function (b) {
        b.classList.toggle('is-active', b.getAttribute('data-coll-tab') === UI.collTab);
      });
      var subEl = document.getElementById('coll-sub');
      var titleEl = document.getElementById('coll-title');
      if (subEl) {
        subEl.textContent = UI.collTab === 'bonds' ? '만난 사람 9명의 인연'
          : UI.collTab === 'album' ? '남긴 기억과 추억' : '결말 15종과 남긴 추억';
      }
      if (titleEl) {
        titleEl.textContent = UI.collTab === 'bonds' ? '인연 수첩'
          : UI.collTab === 'album' ? '추억 앨범' : '엔딩 도감';
      }
      /* v0.9.16 — 탭에 맞는 검색칸 placeholder·필터 칩 라벨·칩 숨김 */
      UI.syncCollPickChrome();
      var S = global.NM_STORE;
      var arch = (S && S.archive) ? S.archive.load() : { endings: {}, album: [], clears: 0 };
      var sum = UI.archiveSummary();
      var body = document.getElementById('coll-body');
      if (!body) return;
      if (UI.collTab === 'bonds') { UI.renderBonds(state); return; }
      if (UI.collTab === 'codex') UI.renderCodexList(arch, sum);
      else if (UI.collTab === 'album') UI.renderAlbumList(arch, sum);
    },

    /* v0.9.16 — 엔딩 도감 목록 (검색 · 전체/달성/미달성 필터). 미달성 결말은 스포일러 0 */
    renderCodexList: function (arch, sum) {
      var body = document.getElementById('coll-body');
      if (!body) return;
      var q = UI.pickQueryClean(UI.collQuery || '');
      var qd = UI.pickQueryText(UI.collQuery || '');
      var filter = (UI.collFilter === 'done' || UI.collFilter === 'todo') ? UI.collFilter : 'all';
      var filterLabels = { all: '전체', done: '달성', todo: '미달성' };
      var ordered = D.ENDING_LIST.slice().sort(function (a, b) {
        if (a.rank === b.rank) return 0;
        return a.rank === 'hidden' ? 1 : -1;
      });
      var entries = ordered.map(function (e, idx) {
        var rec = arch.endings[e.id];
        return { e: e, rec: rec, locked: !rec, no: idx + 1 };
      });
      var total = entries.length;
      var doneN = entries.filter(function (en) { return !en.locked; }).length;
      UI.syncPickFilter('coll-filters', 'data-coll-filter', filter, { all: total, done: doneN, todo: total - doneN });
      var numQ = /^(\d{1,2})\s*번?$/.exec(qd);
      var numNo = numQ ? parseInt(numQ[1], 10) : 0;
      var matched = entries.filter(function (en) {
        /* 「3번」·「3」 같은 번호 질의는 정확한 번호만 걸리게 (13번이 3번에 딸려 오지 않는다) */
        if (numQ) return en.no === numNo;
        return UI.pickMatch(UI.codexSearchFields(en), q);
      });
      var visible = matched.filter(function (en) {
        return filter === 'all' || (filter === 'done' ? !en.locked : en.locked);
      });
      var resEl = document.getElementById('coll-result');
      if (resEl) {
        resEl.textContent = q
          ? '「' + qd + '」 검색 결과 ' + visible.length + '종' + (filter !== 'all' ? ' · ' + filterLabels[filter] + ' 필터' : '')
          : (filter === 'all' ? '전체 ' + total + '종' : filterLabels[filter] + ' ' + visible.length + '종');
      }
      var html = '<div class="coll-head"><b>결말 ' + sum.endings + ' / ' + sum.total + '</b>' +
        '<p>숨겨진 결말 ' + sum.hidden + ' / 2 · 클리어 ' + sum.clears + '회 · 모은 기억 ' + sum.album + '장</p></div>';
      if (visible.length) {
        html += '<div class="codex-grid">' + visible.map(function (en) { return UI.codexCardHtml(en); }).join('') + '</div>';
      } else {
        var msg;
        if (q) {
          msg = '「' + esc(qd) + '」 검색 결과가 없어요. 다른 낱말로 찾아보거나 다른 탭도 검색해 보세요.';
          if (filter !== 'all') {
            msg += ' 지금은 「' + filterLabels[filter] + '」 필터가 걸려 있어요.';
            if (matched.length > 0) msg += ' 「전체」로 바꾸면 ' + matched.length + '종이 보여요.';
          }
        } else {
          msg = filter === 'done'
            ? '아직 달성한 결말이 없어요. 3년을 마치고 결말을 보면 여기에 모여요.'
            : '미달성 결말이 없어요 — 결말 ' + total + '종을 모두 모았어요!';
        }
        html += '<p class="pick-empty" id="coll-empty">' + msg + '</p>';
      }
      body.innerHTML = html + UI.codexNote(sum) + UI.collBackupNote() + '<div class="spacer"></div>';
    },

    /* v0.9.16 — 도감 카드 한 장. 표시 순서 번호(.codex-card__no)를 붙이고, 미달성 결말은 제목·힌트를 숨긴다 */
    codexCardHtml: function (en) {
      var e = en.e, rec = en.rec, locked = en.locked;
      var no = en.no + '번';
      /* v0.6.2 — 결말 전용 일러스트 */
      function eArt(x) { return x.art || x.body; }
      var when = rec && rec.at ? new Date(rec.at).toLocaleDateString('ko-KR') : '';
      var badge = locked ? '<span class="codex-card__badge is-locked">미해금</span>'
        : (e.rank === 'hidden' ? '<span class="codex-card__badge is-hidden">숨김</span>' : '<span class="codex-card__badge">달성</span>');
      var img = locked ? '<span>?</span>' : '<img src="' + eArt(e) + '" alt="' + esc(e.title) + ' 일러스트">';
      var sub = locked ? '' : (when + (rec.grade ? ' · ' + rec.grade + ' 등급' : '') + (rec.count > 1 ? ' · ' + rec.count + '회' : ''));
      /* v0.8.1 — 미달성 결말은 힌트를 접어 두고 「달성 힌트 보기」로 펼친다 */
      var hintLine = locked
        ? '<span class="codex-card__hint" hidden>힌트 · ' + esc(e.teaser || e.hint || '') + '</span>'
        : '<span>' + esc(sub) + '</span>';
      var how = (e.path ? '<em class="codex-card__path"' + (locked ? ' hidden' : '') + '>' + esc(e.path) + '</em>' : '');
      var hintBtn = locked
        ? '<span class="codex-hint-btn" role="button" tabindex="0" data-hint-toggle="' + e.id + '" aria-expanded="false"' +
          ' aria-label="' + esc(no + ' 달성 힌트 보기') + '">달성 힌트 보기</span>'
        : '';
      return '<button type="button" class="codex-card' + (locked ? ' is-locked' : '') + '" data-ending="' + e.id + '"' +
        ' aria-label="' + esc((locked ? '미해금 결말 ' + no : e.title) + ' 상세 보기') + '">' +
        '<span class="codex-card__no" aria-hidden="true">' + no + '</span>' +
        badge +
        '<div class="codex-card__img">' + img + '</div>' +
        '<div class="codex-card__body"><b>' + (locked ? '???' : esc(e.title)) + '</b>' + hintLine + how + hintBtn + '</div>' +
        '</button>';
    },

    /* v0.9.16 — 추억 앨범 목록. 모은 기억만 담기므로 달성/미달성 필터는 두지 않고 검색만 둔다 */
    renderAlbumList: function (arch, sum) {
      var body = document.getElementById('coll-body');
      if (!body) return;
      var q = UI.pickQueryClean(UI.collQuery || '');
      var qd = UI.pickQueryText(UI.collQuery || '');
      var albums = arch.album.slice().reverse();
      var total = albums.length;
      var visible = albums.filter(function (c) { return UI.pickMatch(UI.albumSearchFields(c), q); });
      var resEl = document.getElementById('coll-result');
      if (resEl) resEl.textContent = q ? '「' + qd + '」 검색 결과 ' + visible.length + '장' : '전체 ' + total + '장';
      var html = '<div class="coll-head"><b>결말 ' + sum.endings + ' / ' + sum.total + '</b>' +
        '<p>숨겨진 결말 ' + sum.hidden + ' / 2 · 클리어 ' + sum.clears + '회 · 모은 기억 ' + sum.album + '장</p></div>';
      if (!total && !q) {
        html += '<p class="coll-empty">아직 남긴 기억이 없어요.<br>축제 입상 · 첫 외출 · 사람과의 이야기 · 졸업이 여기에 쌓여요.</p>';
      } else if (!visible.length) {
        html += '<p class="pick-empty" id="coll-empty">「' + esc(qd) + '」 검색 결과가 없어요. 다른 낱말로 찾아보거나 검색어를 지워 보세요.</p>';
      } else {
        html += '<div class="album-grid">' + visible.map(function (c) {
          var when = c.at ? new Date(c.at).toLocaleDateString('ko-KR') : '';
          return '<div class="album-card" data-album="' + esc(c.id) + '">' +
            '<div class="album-card__img">' + (c.img ? '<img src="' + c.img + '" alt="">' : '✦') + '</div>' +
            '<div class="album-card__body"><b>' + esc(c.title) + '</b><p>' + esc(c.text) + '</p>' +
              '<em>' + esc(c.name) + (c.week ? ' · ' + G.dateLabel(c.week) : '') + (when ? ' · ' + when : '') + '</em></div>' +
            '</div>';
        }).join('') + '</div>';
      }
      body.innerHTML = html + UI.collBackupNote() + '<div class="spacer"></div>';
    },

    /* v0.8.1 — 도감 하단 2회차 안내 + 미달성 힌트 토글 */
    codexNote: function (sum) {
      var left = (sum && typeof sum.total === 'number') ? (sum.total - sum.endings) : 0;
      return '<p class="coll-note"><b>2회차 안내</b> — 힌트는 카드의 <span class="nb">「달성 힌트 보기」를</span> 눌러 펼칩니다. 결말은 한 번에 하나만 고를 수 있어요. ' +
        (left > 0 ? '남은 ' + left + '종은 ' : '다른 결말은 ') +
        '엔딩을 본 뒤 새 게임에서 <span class="nb">「계승 보너스」를</span> 고르면 열리는 <b>2회차</b>에서 다른 선택으로 다시 걸어 보세요. ' +
        '2회차는 소지금 +100 G · 성장 능력치 +3 · 평판 +2로 시작합니다. 숨겨진 결말 2종은 조건을 모두 채우면 졸업할 때 고를 수 있어요.</p>';
    },

    toggleCodexHint: function (id, on) {
      var card = document.querySelector('#coll-body .codex-card[data-ending="' + id + '"]');
      if (!card) return null;
      var hint = card.querySelector('.codex-card__hint');
      var path = card.querySelector('.codex-card__path');
      var btn = card.querySelector('[data-hint-toggle]');
      if (!hint) return null;
      var show = (typeof on === 'boolean') ? on : !!hint.hidden;
      hint.hidden = !show;
      if (path) path.hidden = !show;
      if (btn) {
        btn.textContent = show ? '힌트 닫기' : '달성 힌트 보기';
        btn.setAttribute('aria-expanded', show ? 'true' : 'false');
      }
      return { ok: true, id: id, open: show };
    },

    /* ---------------- BOND BOOK (v0.7.3 → v0.9.16 검색·필터) ---------------- */
    /* 9명 NPC의 호감도 · 30/60/90 단계 · 지역 · 좋아하는 선물 힌트를 한눈에 */
    renderBonds: function (state) {
      var body = document.getElementById('coll-body');
      if (!body) return;
      var q = UI.pickQueryClean(UI.collQuery || '');
      var qd = UI.pickQueryText(UI.collQuery || '');
      var filter = (UI.collFilter === 'done' || UI.collFilter === 'todo') ? UI.collFilter : 'all';
      var filterLabels = { all: '전체', done: '만남', todo: '미만남' };
      var book;
      if (state) {
        book = G.bondBook(state);
      } else {
        /* v0.9.16 — 타이틀(게임 없음)에서 인연 수첩을 열어도 오류 없이: 아직 만난 사람 0명 */
        var stagesNull = [30, 60, 90];
        var rowsNull = Object.keys(D.NPCS).map(function (id) {
          var npc = D.NPCS[id];
          var rg = D.REGION_MAP[npc.region] || { id: npc.region, name: '' };
          return {
            id: id, name: npc.name, job: npc.job, tag: npc.tag, img: npc.img,
            region: rg.id, regionName: rg.name, met: false, aff: 0, tier: null, next: stagesNull[0],
            stages: stagesNull.map(function (at) { return { at: at, done: false, seen: false }; }),
            stageSeen: 0, talked: false, gifted: false, gifts: 0, giftKnown: false, likeIds: [], likes: [],
            birthday: null, visits: 0, reachable: false
          };
        });
        var clearedNull = {};
        stagesNull.forEach(function (at) { clearedNull[at] = 0; });
        book = { rows: rowsNull, npcTotal: rowsNull.length, met: 0, known: 0, cleared: clearedNull, best: null, stages: stagesNull };
      }
      var stages = book.stages;
      var total = book.rows.length;
      var metN = book.rows.filter(function (r) { return r.met; }).length;
      UI.syncPickFilter('coll-filters', 'data-coll-filter', filter, { all: total, done: metN, todo: total - metN });
      var matched = book.rows.filter(function (r) { return UI.pickMatch(UI.bondSearchFields(r), q); });
      var visible = matched.filter(function (r) { return filter === 'all' || (filter === 'done' ? r.met : !r.met); });
      var resEl = document.getElementById('coll-result');
      if (resEl) {
        resEl.textContent = q
          ? '「' + qd + '」 검색 결과 ' + visible.length + '명' + (filter !== 'all' ? ' · ' + filterLabels[filter] + ' 필터' : '')
          : (filter === 'all' ? '전체 ' + total + '명' : filterLabels[filter] + ' ' + visible.length + '명');
      }
      var head = '<div class="coll-head"><b>인연 수첩 · ' + book.met + ' / ' + book.npcTotal + '명 만남</b>' +
        '<p>30 · 60 · 90 단계 ' + stages.map(function (at) { return book.cleared[at] + '명'; }).join(' · ') + '</p></div>';

      var guide = '<div class="bond-guide">' +
        '<p><b>만남</b> 지도에서 지역으로 외출하면 그곳 사람을 만나요. 만난 뒤 ' + B.npcVisitWeeks + '주 안에 대화·선물을 할 수 있어요.</p>' +
        '<p><b>선물 힌트</b> 한 번이라도 대화하거나 선물한 사람은 좋아하는 것이 열려요.</p>' +
        '</div>';

      var cards = visible.map(function (r) {
        var fill = Math.max(0, Math.min(100, r.aff));
        var marks = r.stages.map(function (s) {
          return '<i class="bond-mark' + (s.done ? ' is-on' : '') + (s.seen && !s.done ? ' is-seen' : '') +
            '" style="left:' + s.at + '%" data-at="' + s.at + '"></i>';
        }).join('');
        var stageTags = r.stages.map(function (s) {
          return '<span class="bond-stage' + (s.done ? ' is-on' : '') + (s.seen && !s.done ? ' is-seen' : '') +
            '" data-at="' + s.at + '">' + s.at + '</span>';
        }).join('');
        var likeLine = r.giftKnown
          ? r.likes.map(function (n) { return '<span class="tag up">' + esc(n) + '</span>'; }).join('')
          : '<span class="tag lock">??? · 대화나 선물로 알아내요</span>';
        var reach = r.reachable ? '<em class="bond-card__reach is-on">지금 이야기할 수 있어요</em>'
          : '<em class="bond-card__reach">' + (r.met ? '외출한 뒤에 이야기해요' : '아직 만나지 못함') + '</em>';
        /* v0.9.13 — 만난 사람은 생일(「생일: N월 N주」)을 보고, 생일 주에는 배지를 붙인다 */
        var bdayLine = (r.met && r.birthday) ? '<p class="bond-card__bday">생일: ' + esc(r.birthday.label) +
          (r.birthday.isNow ? ' <span class="bond-bday-badge">🎂 생일 주</span>' : '') + '</p>' : '';
        return '<div class="bond-card' + (r.met ? '' : ' is-unmet') + (r.met && r.birthday && r.birthday.isNow ? ' is-bday' : '') + '" data-bond="' + r.id + '" data-met="' + (r.met ? 1 : 0) + '">' +
          '<div class="bond-card__top">' +
            '<span class="bond-card__who">' +
              '<b>' + (r.met ? esc(r.name) : '???') + '</b>' +
              '<em>' + (r.met ? esc(r.job) : '아직 만나지 못한 사람') + '</em>' +
            '</span>' +
            '<span class="bond-card__aff"><b>' + (r.met ? Math.round(r.aff) : '—') + '</b><em>호감도</em></span>' +
          '</div>' +
          '<div class="bond-bars">' +
            '<div class="bond-rail"><b style="width:' + fill + '%"></b>' + marks + '</div>' +
            '<div class="bond-stages">' + stageTags + '</div>' +
          '</div>' +
          '<p class="bond-card__where">' + esc(r.regionName) + ' · 방문 ' + r.visits + '회' +
            (r.met ? ' · 다음 단계 ' + (r.next ? r.next : '모두 열림') : '') + '</p>' +
          bdayLine +
          '<div class="event-tags">' + likeLine + '</div>' +
          reach +
          '</div>';
      }).join('');

      var html = head + guide;
      if (visible.length) {
        html += '<div class="bond-grid">' + cards + '</div>';
      } else {
        var msg;
        if (q) {
          msg = '「' + esc(qd) + '」 검색 결과가 없어요. 다른 낱말로 찾아보거나 다른 탭도 검색해 보세요.';
          if (filter !== 'all') {
            msg += ' 지금은 「' + filterLabels[filter] + '」 필터가 걸려 있어요.';
            if (matched.length > 0) msg += ' 「전체」로 바꾸면 ' + matched.length + '명이 보여요.';
          }
        } else {
          msg = filter === 'done'
            ? '아직 만난 사람이 없어요. 지도에서 지역으로 외출하면 그곳 사람을 만나요.'
            : '미만남 사람이 없어요 — 마을 사람 ' + total + '명을 모두 만났어요!';
        }
        html += '<p class="pick-empty" id="coll-empty">' + msg + '</p>';
      }
      body.innerHTML = html + UI.collBackupNote() + '<div class="spacer"></div>';
    },

    /* ---------------- CODEX DETAIL SHEET (v0.7.2 → v0.9.3) ---------------- */
    codexTab: 'grad',
    showCodexDetail: function (id, tab) {
      var e = D.ENDINGS[id];
      var sheet = document.getElementById('codex-sheet');
      if (!e || !sheet) return { ok: false, reason: '결말을 찾을 수 없어요.' };
      var S = global.NM_STORE;
      var arch = (S && S.archive) ? S.archive.load() : { endings: {} };
      var rec = arch.endings[id] || null;
      var locked = !rec;
      UI.codexTab = 'grad';
      if (locked) tab = null;
      var when = rec && rec.at ? new Date(rec.at).toLocaleDateString('ko-KR') : '';

      var hero = document.getElementById('codex-sheet-hero');
      var art = document.getElementById('codex-sheet-art');
      var badge = document.getElementById('codex-sheet-badge');
      var title = document.getElementById('codex-sheet-title');
      var sub = document.getElementById('codex-sheet-sub');
      var body = document.getElementById('codex-sheet-body');

      hero.classList.toggle('is-locked', locked);
      if (art) {
        if (locked) { art.removeAttribute('src'); art.hidden = true; art.setAttribute('alt', ''); }
        else { art.hidden = false; art.src = e.art || e.body; art.setAttribute('alt', e.title + ' 일러스트'); }
      }
      badge.className = 'sheet__badge' + (locked ? ' is-locked' : (e.rank === 'hidden' ? ' is-hidden' : ''));
      badge.textContent = locked ? '미해금 · 힌트'
        : (e.rank === 'hidden' ? '숨겨진 결말 달성' : '달성') + (when ? ' · ' + when : '');
      title.textContent = locked ? '???' : e.title;
      sub.textContent = locked ? '아직 해금하지 못한 결말이에요 · 조건 힌트만 보여요' : (e.sub || '');

      var meta = '';
      if (!locked) {
        var bits = [];
        if (rec.grade) bits.push('3년 평가 ' + rec.grade + ' 등급');
        if (rec.count > 1) bits.push(rec.count + '회 달성');
        if (when) bits.push(when + ' 기록');
        meta = bits.join(' · ');
      }

      if (locked) {
        body.innerHTML =
          '<p class="sheet__desc">3년을 마치고 이 결말에 닿으면 여기서 일러스트와 졸업 편지를 다시 읽을 수 있어요.</p>' +
          '<div class="sheet__sec"><h3>달성 조건 힌트</h3>' +
            (e.teaser ? '<p class="sheet__desc sheet__teaser">' + esc(e.teaser) + '</p>' : '') +
            '<p class="sheet__need">' + esc(e.hint || '') + '</p>' +
            (e.rank === 'hidden' ? '<p class="sheet__path">숨겨진 결말이에요. 조건을 다 채우면 졸업할 때 고를 수 있어요.</p>' : '') +
          '</div>' +
          '<p class="sheet__meta">2회차 안내 — 엔딩을 본 뒤 새 게임에서 「계승 보너스」를 고르면 2회차가 열려요. 지난 삶의 기억으로 소지금 +100 G · 성장 능력치 +3 · 평판 +2를 받고 시작합니다.</p>' +
          '<div class="spacer"></div>';
      } else {
        var letter = G.graduationLetter(null, id);
        var ep = G.epilogueOf(id);
        var activeTab = (tab === 'epilogue' && ep) ? 'epilogue' : 'grad';
        UI.codexTab = activeTab;
        body.innerHTML =
          '<div class="codex-tabs" role="tablist" aria-label="결말 상세 보기">' +
            '<button class="codex-tab' + (activeTab === 'grad' ? ' is-active' : '') + '" type="button" role="tab" data-codex-tab="grad" aria-selected="' + (activeTab === 'grad') + '">졸업 편지</button>' +
            '<button class="codex-tab' + (activeTab === 'epilogue' ? ' is-active' : '') + '" type="button" role="tab" data-codex-tab="epilogue" aria-selected="' + (activeTab === 'epilogue') + '">1년 뒤 편지</button>' +
          '</div>' +
          '<div class="codex-pane" data-codex-pane="grad" role="tabpanel"' + (activeTab === 'grad' ? '' : ' hidden') + '>' +
            '<p class="sheet__desc">' + esc(e.desc) + '</p>' +
            '<div class="sheet__sec"><h3>달성 조건</h3>' +
              '<p class="sheet__need">' + esc(e.hint || '') + '</p>' +
              (e.path ? '<p class="sheet__path">' + esc(e.path) + '</p>' : '') +
            '</div>' +
            '<article class="sheet__letter"><h3>졸업 편지 · ' + esc(letter.name) + '</h3>' +
              '<p class="sheet__letter-open">' + esc(letter.open) + '</p>' +
              '<div class="sheet__letter-body">' + letter.body.map(function (line) { return '<p>' + esc(line) + '</p>'; }).join('') + '</div>' +
              '<p class="sheet__letter-sign">' + esc(letter.sign) + '</p>' +
            '</article>' +
            (meta ? '<p class="sheet__meta">' + esc(meta) + '</p>' : '') +
          '</div>' +
          (ep ? '<div class="codex-pane" data-codex-pane="epilogue" role="tabpanel"' + (activeTab === 'epilogue' ? '' : ' hidden') + '>' +
            '<article class="epilogue-card"><h3>1년 뒤 편지 · ' + esc(ep.title) + '</h3>' +
              '<p class="epilogue-card__news">“' + esc(ep.news) + '”</p>' +
              '<div class="epilogue-card__body">' + ep.body.map(function (line) { return '<p>' + esc(line) + '</p>'; }).join('') + '</div>' +
              '<p class="epilogue-card__sign">' + esc(ep.sign) + '</p>' +
            '</article>' +
            '<p class="sheet__meta">' + esc(e.title) + '의 1년 뒤 소식이에요. 졸업 편지 탭에서 그날의 편지도 다시 읽을 수 있어요.</p>' +
          '</div>' : '') +
          /* v0.9.6 — 달성한 결말만 결말 카드(1080×1440 PNG)를 만들 수 있다 */
          '<button class="btn btn--primary btn--block codex-card-btn" type="button" data-codex-card="' + esc(e.id) + '">🖼 결말 카드 만들기</button>' +
          '<p class="codex-card-hint">결말 일러스트와 이번 3년의 기록을 1080×1440 PNG 카드로 저장하거나 공유해요.</p>' +
          '<div class="spacer"></div>';
      }

      sheet.hidden = false;
      var sc = document.getElementById('codex-sheet-body');
      if (sc) sc.scrollTop = 0;
      var closeBtn = sheet.querySelector('.sheet__close');
      if (closeBtn && closeBtn.focus) { try { closeBtn.focus({ preventScroll: true }); } catch (err) {} }
      return { ok: true, id: id, locked: locked, title: locked ? null : e.title,
        art: locked ? null : (e.art || e.body), date: when,
        tab: locked ? null : UI.codexTab, hasEpilogue: !locked && !!e.epilogue,
        hasCard: !locked };
    },

    /* v0.9.3 — 결말 상세 시트의 「졸업 편지 / 1년 뒤 편지」 탭 전환 (미해금 결말에는 탭이 없다) */
    setCodexTab: function (tab) {
      var sheet = document.getElementById('codex-sheet');
      if (!sheet || sheet.hidden) return { ok: false, reason: '상세 시트가 열려 있지 않아요.' };
      var body = document.getElementById('codex-sheet-body');
      if (!body) return { ok: false, reason: '상세 시트를 찾을 수 없어요.' };
      var tabs = $all('[data-codex-tab]', body);
      if (!tabs.length) return { ok: false, reason: '이 결말에는 탭이 없어요.' };
      var want = tab === 'epilogue' ? 'epilogue' : 'grad';
      var pane = $('[data-codex-pane="' + want + '"]', body);
      if (!pane) want = 'grad';
      tabs.forEach(function (t) {
        var on = t.getAttribute('data-codex-tab') === want;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      $all('[data-codex-pane]', body).forEach(function (p) {
        p.hidden = p.getAttribute('data-codex-pane') !== want;
      });
      UI.codexTab = want;
      var sc = document.getElementById('codex-sheet-body');
      if (sc) sc.scrollTop = 0;
      return { ok: true, tab: want };
    },

    hideCodexDetail: function () {
      var sheet = document.getElementById('codex-sheet');
      if (!sheet || sheet.hidden) return false;
      sheet.hidden = true;
      return true;
    },

    codexOpen: function () {
      var sheet = document.getElementById('codex-sheet');
      return !!(sheet && !sheet.hidden);
    },

    /* ---------------- ENDING SELECT (v0.4) ---------------- */
    renderEndingSelect: function (state) {
      var box = document.getElementById('endsel-list');
      if (!box) return;
      var cands = G.endingCandidates(state);
      var pinId = (state.flags && state.flags.dreamPin) || null;
      var okList = cands.filter(function (c) { return c.ok; });
      if (pinId) okList.sort(function (a, b) { return (b.id === pinId ? 1 : 0) - (a.id === pinId ? 1 : 0); });
      cands = okList.concat(cands.filter(function (c) { return !c.ok; }));
      box.innerHTML = cands.map(function (c) {
        var e = D.ENDINGS[c.id];
        var thumb = c.ok ? '<img src="' + (e.art || e.body) + '" alt="">' : '<span>?</span>';
        var title = c.ok ? c.title : (c.rank === 'hidden' ? '숨겨진 결말' : '???');
        var sub = c.ok ? (e.desc.slice(0, 34) + '…') : ('조건 · ' + c.hint);
        var how = (!c.ok && c.path) ? '<span class="endsel-card__path">→ ' + esc(c.path) + '</span>' : '';
        return '<button class="endsel-card' + (c.ok ? ' is-hit' : ' is-locked') + '" data-pick-ending="' + c.id + '"' +
          (c.ok ? '' : ' disabled') + '>' +
          '<span class="endsel-card__thumb">' + thumb + '</span>' +
          '<span class="endsel-card__body"><b>' + esc(title) + (c.rank === 'hidden' && c.ok ? ' · 숨김' : '') + '</b>' +
            (pinId === c.id ? '<span class="endsel-pin">꽂아 둔 꿈</span>' : '') +
            '<span>' + esc(sub) + '</span>' + how + '</span>' +
          '<span class="endsel-card__go">' + (c.ok ? '고르기' : '잠김') + '</span>' +
          '</button>';
      }).join('');
    },

    /* ---------------- MAP (v0.3) ---------------- */
    mapSel: 'plaza',
    region: null,
    heart: null,
    fest: null,
    tourMode: false,
    tourId: null,
    /* v0.9.21 — 지도 「지난 일정」 펼침 상태(기본 접힘 · 화면 상태로만 두고 저장하지 않는다)
       v0.9.22 — 고른 연차(1~현재 연차, null이면 지금 연차를 따라간다)도 화면 상태로만 둔다
       v0.9.23 — 고른 참가 여부 필터('all' | 'done' | 'missed', 기본 'all')도 화면 상태로만 둔다
       v0.9.27 — 고른 종류 필터('all' | 'festival' | 'tournament' | 'birthday', 기본 'all')도 화면 상태로만 둔다
       v0.9.24 — 「3년 회고」 펼침 상태(기본 접힘 · 화면 상태로만 두고 저장하지 않는다)
       v0.9.33 — 「3년 회고」 연차 카드의 「그 해 지난 일정 보기」 접이 상태(연차별 · 기본 접힘 · 화면 상태로만 두고 저장하지 않는다) */
    pastOpen: false,
    pastYear: null,
    pastFilter: 'all',
    pastKind: 'all',
    recapOpen: false,
    recapPastOpen: {},
    /* v0.9.35 — 「관련 화면 보기」로 지도를 떠났다가 돌아왔을 때 이어 갈 「마지막으로 본 일정」
       (화면 상태로만 두고 저장하지 않는다 · { year, kind, id, source, dest, target, snap, armed, restored }) */
    mapReturn: null,

    bonusTags: function (obj, sign) {
      var out = [];
      Object.keys(obj || {}).forEach(function (k) {
        var v = obj[k];
        if (!v) return;
        var good = (k === 'fatigue' || k === 'stress') ? v < 0 : v > 0;
        var nm = k === 'reputation' ? '평판' : statName(k);
        out.push('<span class="tag ' + (good ? 'up' : 'down') + '">' + nm + ' ' + (v > 0 ? '+' : '') + n1(v) + (sign || '') + '</span>');
      });
      return out.join('');
    },

    effectTags: function (eff) {
      var out = [];
      if (!eff) return '';
      if (eff.gold) out.push('<span class="tag ' + (eff.gold > 0 ? 'up' : 'down') + '">소지금 ' + (eff.gold > 0 ? '+' : '') + eff.gold + ' G</span>');
      if (eff.reputation) out.push('<span class="tag up">평판 +' + eff.reputation + '</span>');
      if (eff.aff) out.push('<span class="tag up">호감도 ' + (eff.aff > 0 ? '+' : '') + n1(eff.aff) + '</span>');
      Object.keys(eff.stats || {}).forEach(function (k) {
        var v = eff.stats[k];
        if (!v) return;
        var good = (k === 'fatigue' || k === 'stress') ? v < 0 : v > 0;
        out.push('<span class="tag ' + (good ? 'up' : 'down') + '">' + statName(k) + ' ' + (v > 0 ? '+' : '') + n1(v) + '</span>');
      });
      return out.join('');
    },

    /* v0.9.19 — 지도 상단 「다가오는 일정」 카드 (축제 · 전국 대회 · NPC 생일, 가까운 3개)
       v0.9.20 — 각 줄을 44px 이상 버튼으로 바꿔 누르면 관련 화면으로 이동,
       이미 참가한 축제·대회(참가 완료 · 등급/순위)와 축하한 노아 생일(축하 완료)을 표시, 노아 생일(4월 1주) 포함 */
    upcomingHtml: function (state) {
      var week = state ? (parseInt(state.week, 10) || 1) : 1;
      var total = 48 * B.totalYears;
      var list = G.upcomingEvents(state, 3);
      var ended = week > total;
      var em = list.length ? '가까운 ' + list.length + '개' : (ended ? '3년 끝' : '남은 일정 없음');
      var head = '<div class="upcoming-head"><h3 class="card__title">다가오는 일정</h3><em>' + em + '</em></div>';
      if (!list.length) {
        var msg = ended ? '3년이 끝났어요. 다가오는 일정이 없어요.'
          : (week >= total ? '3년의 마지막 주예요. 남은 축제·대회·생일 일정이 없어요.'
            : '남은 축제·대회·생일 일정이 없어요.');
        return '<div class="card upcoming-card is-empty" id="map-upcoming" data-upcoming-count="0" data-upcoming-state="' +
          (ended ? 'ended' : 'none') + '" data-upcoming-week="' + week + '">' + head +
          '<p class="upcoming-empty">' + msg + '</p></div>';
      }
      var rows = list.map(function (it) {
        var when = it.diff === 0 ? '이번 주' : it.diff + '주 뒤';
        var whenCls = 'upcoming-when' + (it.diff === 0 ? ' is-now' : '');
        if (it.done) {
          when = it.doneLabel || '참가 완료';
          whenCls = 'upcoming-when is-done';
        }
        var sub = it.dateText + (it.kind === 'birthday' && it.sub ? ' · ' + it.sub : '');
        if (it.kind === 'festival' && it.done && it.rank) sub += ' · ' + it.rank + ' 등급';
        if (it.kind === 'tournament' && it.done && it.rank) sub += ' · ' + it.rank + '위';
        var name = it.kind === 'birthday' ? it.name + ' 생일' : it.name;
        var go = it.go || '';
        var target = it.target || '';
        var aria = name + ' · ' + it.kindLabel + ' · ' + sub + ' · ' + when + (it.goLabel ? ' · ' + it.goLabel : '');
        return '<li class="upcoming-item">' +
          '<button class="upcoming-row' + (it.done ? ' is-done' : '') + '" type="button" ' +
            'data-upcoming-kind="' + it.kind + '" data-upcoming-id="' + esc(it.id) + '" ' +
            'data-upcoming-week="' + it.week + '" data-upcoming-diff="' + it.diff + '" ' +
            'data-upcoming-go="' + esc(go) + '" data-upcoming-target="' + esc(target) + '" ' +
            'data-upcoming-done="' + (it.done ? '1' : '0') + '" ' +
            'aria-label="' + esc(aria) + '">' +
          '<span class="upcoming-badge upcoming-badge--' + it.kind + '">' + it.kindLabel + '</span>' +
          '<span class="upcoming-main"><b>' + esc(name) + '</b><em>' + esc(sub) + '</em></span>' +
          '<span class="' + whenCls + '">' + esc(when) + '</span>' +
          '<span class="upcoming-chev" aria-hidden="true">›</span></button></li>';
      }).join('');
      return '<div class="card upcoming-card" id="map-upcoming" data-upcoming-count="' + list.length +
        '" data-upcoming-state="ok" data-upcoming-week="' + week + '">' + head +
        '<ul class="upcoming-list" aria-label="다가오는 일정 목록">' + rows + '</ul>' +
        '<p class="upcoming-note">줄을 누르면 관련 화면으로 가요. 축제와 생일은 해마다 같은 주에 돌아와요.</p></div>';
    },

    /* v0.9.21 — 지도 「지난 일정」 접어 보기 카드.
       v0.9.22 — 카드 안에 연차 칩(1년차 ~ 현재 연차, 각 44px · aria-pressed · 「1년차 6」처럼 개수)을 두어
       연차를 골라 그 해의 지난 일정을 볼 수 있다. 기본 선택은 현재 연차(UI.pastYear가 없을 때).
       선택 연차의 참가 현황(축제 N/4 · 대회 N/M)을 한 줄로 요약하고, 그 해에 지난 일정이 없으면
       「이 해에는 지난 일정이 없어요.」를 안내한다(v0.9.31 — 「3년 회고」 · 연차 회고 시트와 같은 표현으로 맞춤). 3년 동안 지난 일정이 하나도 없으면(1~3주차) 섹션을 숨긴다.
       참가 기록이 있으면 「참가 완료」·등급/순위(노아 생일은 「축하 완료」), 기록 없는 축제·대회는 「미참가」,
       기록이 없는 마을 사람 생일은 표시 없이 둔다. 선택 연차는 화면 상태(UI.pastYear)로만 두고 저장하지 않는다.
       v0.9.23 — 지금 연차의 요약은 「지금까지 열린 일정」 기준(이번 주까지 포함 · 글 앞에 「지금까지 연 」)이고,
       지난 연차는 그 해 전체 기준이다. 요약 아래 · 목록 위에 참가 여부 필터 칩(전체 · 참가 완료 · 미참가, 각 44px ·
       aria-pressed · 개수)을 두어 참가 완료한 축제·대회만 또는 미참가만 모아 볼 수 있다. 필터는 축제·대회에만 적용하고
       생일 줄은 「전체」에만 나온다(한 줄 안내). 선택은 화면 상태(UI.pastFilter)로만 두고 저장하지 않는다.
       필터 결과가 0이면 원인별로 안내한다(참가 완료 없음 · 모두 참가 · 아직 지난 축제·대회 없음).
       v0.9.27 — 참가 여부 필터 위에 종류별 필터 칩(전체 · 축제 · 대회 · 생일, 각 44px · aria-pressed · 개수)을 더한다.
       종류와 참가 여부를 함께 적용하고, 종류가 생일이면 참가 여부 필터 칩 줄 대신 안내 한 줄을 둔다(생일은 참가 기록이 없음).
       원인별 빈 안내에 종류별 문구(이 해에는 지난 대회가 없어요 등)를 더한다.
       v0.9.32 — 축제 · 대회 줄은 data-past-detail-go · data-past-detail-id · aria-haspopup=dialog ·
       aria-controls=year-recap-detail · aria-expanded로 읽기 전용 상세(#year-recap-detail · UI.openPastDetail)를 연다.
       생일 줄은 상세 없이 data-past-go로 관련 화면으로 간다. */
    pastHtml: function (state) {
      var week = state ? (parseInt(state.week, 10) || 1) : 1;
      var total = 48 * B.totalYears;
      var curYear = G.dateOf(Math.min(week, total)).year;
      var selYear = parseInt(UI.pastYear, 10);
      if (!isFinite(selYear) || selYear < 1 || selYear > curYear) selYear = curYear;
      var counts = {}, anyPast = false, chipHtml = '';
      for (var yy = 1; yy <= curYear; yy++) {
        var cnt = G.pastAll(state, yy).length;
        counts[yy] = cnt;
        if (cnt > 0) anyPast = true;
      }
      if (!anyPast) return '';
      var open = !!UI.pastOpen;
      var filter = G.pastFilterKey(UI.pastFilter);
      var kind = G.pastKindKey(UI.pastKind);
      if (kind === 'birthday') filter = 'all';
      var list = G.pastAll(state, selYear);
      var kcounts = G.pastKindCounts(state, selYear);
      var fcounts = G.pastFilterCounts(state, selYear);
      if (kind !== 'all') fcounts = G.pastKindFilterCounts(state, selYear, kind);
      var rowsList = filter === 'all' ? list : G.pastFilterList(state, selYear, filter);
      if (kind !== 'all') rowsList = G.pastKindFilterList(state, selYear, kind, filter);
      for (var cy = 1; cy <= curYear; cy++) {
        var on = cy === selYear;
        chipHtml += '<button class="past-year' + (on ? ' is-on' : '') + '" type="button" ' +
          'data-past-pick-year="' + cy + '" data-past-pick-count="' + counts[cy] + '" ' +
          'aria-pressed="' + (on ? 'true' : 'false') + '" ' +
          'aria-label="' + cy + '년차 · 지난 ' + counts[cy] + '개">' +
          cy + '년차 ' + counts[cy] + '</button>';
      }
      var sum = list.length ? G.pastYearSummary(state, selYear) : null;
      var summaryHtml = '';
      if (sum && sum.text) {
        summaryHtml = '<p class="past-summary past-open-only" id="map-past-summary" ' +
          'data-past-summary="' + esc(sum.text) + '" data-past-summary-scope="' + sum.scope + '" ' +
          'data-past-fest-done="' + sum.festival.done + '" data-past-fest-total="' + sum.festival.total + '" ' +
          'data-past-tour-done="' + sum.tournament.done + '" data-past-tour-total="' + sum.tournament.total + '"' +
          (open ? '' : ' hidden') + '>' + esc(sum.text) + '</p>';
      } else if (sum && !sum.text) {
        summaryHtml = '<p class="past-summary past-summary--none past-open-only" id="map-past-summary-none" ' +
          'data-past-summary-scope="' + sum.scope + '"' + (open ? '' : ' hidden') + '>지금까지 연 축제·대회가 없어요.</p>';
      }
      var kindHtml = '';
      if (list.length) {
        var kdefs = [['all', '전체'], ['festival', '축제'], ['tournament', '대회'], ['birthday', '생일']];
        var kchips = '';
        kdefs.forEach(function (kd) {
          var kk = kd[0], kon = kk === kind, kn = kcounts[kk];
          kchips += '<button class="past-kind' + (kon ? ' is-on' : '') + '" type="button" ' +
            'data-past-pick-kind="' + kk + '" data-past-kind-count="' + kn + '" ' +
            'aria-pressed="' + (kon ? 'true' : 'false') + '" ' +
            'aria-label="' + kd[1] + ' · ' + kn + '개">' + kd[1] + ' ' + kn + '</button>';
        });
        kindHtml = '<div class="past-kinds past-open-only" id="map-past-kinds" role="group" aria-label="종류 필터"' +
          (open ? '' : ' hidden') + '>' + kchips + '</div>';
      }
      var filterHtml = '';
      if (list.length && kind !== 'birthday') {
        var fdefs = [['all', '전체'], ['done', '참가 완료'], ['missed', '미참가']];
        var fchips = '';
        fdefs.forEach(function (fd) {
          var fk = fd[0], fon = fk === filter, fn = fcounts[fk];
          fchips += '<button class="past-filter' + (fon ? ' is-on' : '') + '" type="button" ' +
            'data-past-pick-filter="' + fk + '" data-past-filter-count="' + fn + '" ' +
            'aria-pressed="' + (fon ? 'true' : 'false') + '" ' +
            'aria-label="' + fd[1] + ' · ' + fn + '개">' + fd[1] + ' ' + fn + '</button>';
        });
        filterHtml = '<div class="past-filters past-open-only" id="map-past-filters" role="group" aria-label="참가 여부 필터"' +
          (open ? '' : ' hidden') + '>' + fchips + '</div>';
      }
      var filterNoteHtml = '';
      if (list.length && kind === 'birthday') {
        filterNoteHtml = '<p class="past-filter-note past-open-only" id="map-past-kind-note"' +
          (open ? '' : ' hidden') + '>생일 줄은 참가 기록이 없어 참가 여부 필터 없이 모두 보여 줘요.</p>';
      } else if (list.length && filter !== 'all' && fcounts.birthday > 0) {
        filterNoteHtml = '<p class="past-filter-note past-open-only" id="map-past-filter-note"' +
          (open ? '' : ' hidden') + '>생일 줄은 참가 기록이 없어 참가 완료·미참가 필터에서 빠져요.</p>';
      }
      var rows = rowsList.map(function (it) {
        var sub = it.dateText + (it.kind === 'birthday' && it.sub ? ' · ' + it.sub : '');
        if (it.kind === 'festival' && it.done && it.rank) sub += ' · ' + it.rank + ' 등급';
        if (it.kind === 'tournament' && it.done && it.rank) sub += ' · ' + it.rank + '위';
        var name = it.kind === 'birthday' ? it.name + ' 생일' : it.name;
        var when = '', whenCls = '';
        if (it.done) {
          when = it.doneLabel || '참가 완료';
          whenCls = 'upcoming-when is-done';
        } else if (it.kind !== 'birthday') {
          when = '미참가';
          whenCls = 'upcoming-when is-missed';
        }
        var go = it.go || '';
        var target = it.target || '';
        /* v0.9.32 — 축제 · 대회 줄은 44px↑ 버튼 그대로 누르면 v0.9.31의 읽기 전용 상세(#year-recap-detail ·
           UI.openPastDetail)를 연다. 생일 줄은 v0.9.31과 같은 이유(보여 줄 기록이 마땅치 않음)로 상세 없이
           지금처럼 관련 화면(data-past-go)으로 간다. 관련 화면 이동은 상세 바닥의 「관련 화면 보기」 버튼이 잇는다. */
        var detailRow = it.kind === 'festival' || it.kind === 'tournament';
        var aria = detailRow
          ? name + ' · ' + it.kindLabel + ' · ' + sub + (when ? ' · ' + when : '') + ' · 상세 보기'
          : name + ' · ' + it.kindLabel + ' · ' + sub + (when ? ' · ' + when : '') + (it.goLabel ? ' · ' + it.goLabel : '');
        return '<li class="upcoming-item past-item">' +
          '<button class="upcoming-row past-row' + (it.done ? ' is-done' : '') + '" type="button" ' +
            'data-past-kind="' + it.kind + '" data-past-id="' + esc(it.id) + '" ' +
            'data-past-week="' + it.week + '" data-past-year="' + it.year + '" ' +
            'data-past-go="' + esc(go) + '" data-past-target="' + esc(target) + '" ' +
            'data-past-done="' + (it.done ? '1' : '0') + '" ' +
            (detailRow ? 'data-past-detail-go="' + it.kind + '" data-past-detail-id="' + esc(it.id) + '" ' +
              'aria-haspopup="dialog" aria-controls="year-recap-detail" aria-expanded="false" ' : '') +
            'aria-label="' + esc(aria) + '">' +
          '<span class="upcoming-badge upcoming-badge--' + it.kind + '">' + it.kindLabel + '</span>' +
          '<span class="upcoming-main"><b>' + esc(name) + '</b><em>' + esc(sub) + '</em></span>' +
          (when ? '<span class="' + whenCls + '">' + esc(when) + '</span>' : '') +
          '<span class="upcoming-chev" aria-hidden="true">›</span></button></li>';
      }).join('');
      var listHtml;
      if (list.length && rowsList.length) {
        listHtml = '<ul class="upcoming-list past-list" id="map-past-list" aria-label="지난 일정 목록"' + (open ? '' : ' hidden') + '>' + rows + '</ul>';
      } else {
        var emptyMsg;
        var kindName = kind === 'festival' ? '축제' : kind === 'tournament' ? '대회' : kind === 'birthday' ? '생일' : '축제·대회';
        if (!list.length) {
          /* v0.9.31 — 「3년 회고」 연차 카드 · 연차 회고 시트와 같은 「이 해에는」 표현으로 맞춘다 */
          emptyMsg = '이 해에는 지난 일정이 없어요.';
        } else if (kind !== 'all' && kcounts[kind] === 0) {
          /* v0.9.31 — 연차 회고 시트와 같은 조사(생일이 · 축제가 · 대회가) */
          emptyMsg = '이 해에는 지난 ' + kindName + (kind === 'birthday' ? '이' : '가') + ' 없어요.';
        } else if (filter === 'done') {
          if (kind === 'all') {
            emptyMsg = fcounts.missed > 0
              ? '참가 완료한 축제·대회가 없어요. 「미참가」에서 볼 수 있어요.'
              : '아직 지난 축제·대회가 없어요.';
          } else {
            emptyMsg = fcounts.missed > 0
              ? '참가 완료한 ' + kindName + '가 없어요. 「미참가」에서 볼 수 있어요.'
              : '아직 지난 ' + kindName + '가 없어요.';
          }
        } else if (kind === 'all') {
          emptyMsg = (fcounts.done + fcounts.missed === 0)
            ? '아직 지난 축제·대회가 없어요.'
            : '지난 축제·대회에 모두 참가했어요.';
        } else {
          emptyMsg = (fcounts.done + fcounts.missed === 0)
            ? '아직 지난 ' + kindName + '가 없어요.'
            : '지난 ' + kindName + '에 모두 참가했어요.';
        }
        listHtml = '<ul class="upcoming-list past-list past-list--empty" id="map-past-list" aria-label="지난 일정 목록"' + (open ? '' : ' hidden') + '>' +
          '<li class="past-empty">' + emptyMsg + '</li></ul>';
      }
      return '<section class="card past-card' + (open ? ' is-open' : '') + '" id="map-past-card" ' +
          'data-past-count="' + list.length + '" data-past-year="' + selYear + '" data-past-cur-year="' + curYear + '" ' +
          'data-past-week="' + week + '" data-past-open="' + (open ? '1' : '0') + '" ' +
          'data-past-filter="' + filter + '" data-past-filter-rows="' + rowsList.length + '" ' +
          'data-past-kind="' + kind + '" data-past-kind-rows="' + rowsList.length + '" aria-label="지난 일정">' +
        '<button class="past-toggle" id="past-toggle" type="button" data-past-toggle="1" ' +
          'aria-expanded="' + (open ? 'true' : 'false') + '" aria-controls="map-past-list">' +
          '<span class="past-toggle__label"><span class="past-toggle__title">지난 일정</span>' +
          '<em class="past-toggle__sub">' + selYear + '년차 · 지난 ' + list.length + '개</em></span>' +
          '<span class="past-toggle__more">' + (open ? '접기' : '펼쳐 보기') + '</span>' +
          '<span class="past-toggle__chev" aria-hidden="true">▾</span></button>' +
        '<div class="past-years past-open-only" id="map-past-years" role="group" aria-label="연차 선택"' + (open ? '' : ' hidden') + '>' + chipHtml + '</div>' +
        summaryHtml + kindHtml + filterHtml + filterNoteHtml + listHtml +
        '<p class="upcoming-note past-note past-open-only"' + (open ? '' : ' hidden') + '>연차와 참가 여부로 골라 그 해에 이미 지나간 일정을 볼 수 있어요. 참가한 축제·대회는 등급·순위와 함께 남아요. 이제 종류(축제 · 대회 · 생일)로도 골라 볼 수 있어요.</p></section>';
    },

    /* v0.9.21 — 「지난 일정」 펼치기/접기: 화면의 카드만 바꿔 스크롤·포커스를 유지한다
       v0.9.22 — 연차 칩 줄·요약 줄(.past-open-only)도 함께 여닫는다
       v0.9.23 — 필터 칩 줄·필터 안내·요약 없음 안내(.past-open-only)도 함께 여닫는다 */
    togglePast: function () {
      UI.clearMapReturn(true); /* v0.9.35 — 접이를 바꾸면 「마지막으로 본 일정」 표시는 정리한다 */
      UI.pastOpen = !UI.pastOpen;
      var card = document.getElementById('map-past-card');
      if (!card) return UI.pastOpen;
      var btn = document.getElementById('past-toggle');
      var list = document.getElementById('map-past-list');
      var more = card.querySelector('.past-toggle__more');
      if (btn) btn.setAttribute('aria-expanded', UI.pastOpen ? 'true' : 'false');
      var blocks = card.querySelectorAll('.past-open-only');
      for (var i = 0; i < blocks.length; i++) blocks[i].hidden = !UI.pastOpen;
      if (list) list.hidden = !UI.pastOpen;
      if (more) more.textContent = UI.pastOpen ? '접기' : '펼쳐 보기';
      card.classList.toggle('is-open', UI.pastOpen);
      card.setAttribute('data-past-open', UI.pastOpen ? '1' : '0');
      if (UI.pastOpen && list && list.scrollIntoView) { try { list.scrollIntoView({ block: 'nearest' }); } catch (e) {} }
      return UI.pastOpen;
    },

    /* v0.9.22 — 「지난 일정」 연차 칩 선택: 화면 상태 UI.pastYear만 바꾸고 #map-past 카드만 다시 그린다(저장 안 함).
       고른 연차가 현재 연차면 UI.pastYear를 비워 지금 연차를 따라가게 한다. 포커스는 새 칩으로 옮긴다. */
    pickPastYear: function (state, year) {
      if (!state) return null;
      var week = parseInt(state.week, 10) || 1;
      var total = 48 * B.totalYears;
      var curYear = G.dateOf(Math.min(week, total)).year;
      var y = parseInt(year, 10);
      if (!isFinite(y)) return null;
      if (y < 1) y = 1;
      if (y > curYear) y = curYear;
      UI.pastYear = (y === curYear) ? null : y;
      UI.clearMapReturn(true); /* v0.9.35 — 연차를 바꾸면 「마지막으로 본 일정」 표시는 정리한다 */
      UI.closeYearRecapDetailSilent(); /* v0.9.33 — 지도 목록을 다시 그리기 전에 열린 상세를 조용히 닫는다 */
      var box = document.getElementById('map-past');
      if (box) {
        box.innerHTML = UI.pastHtml(state);
        var chip = box.querySelector('[data-past-pick-year="' + y + '"]');
        if (chip && chip.focus) { try { chip.focus({ preventScroll: true }); } catch (e) {} }
      }
      return y;
    },

    /* v0.9.23 — 「지난 일정」 참가 여부 필터 칩 선택: 화면 상태 UI.pastFilter만 바꾸고 #map-past 카드만 다시 그린다(저장 안 함).
       연차 선택(UI.pastYear)은 그대로 두고 고른 필터 칩으로 포커스를 옮긴다. 잘못된 값은 'all'로 맞춘다. */
    pickPastFilter: function (state, filter) {
      if (!state) return null;
      var k = G.pastFilterKey(filter);
      UI.pastFilter = k;
      UI.clearMapReturn(true); /* v0.9.35 — 참가 여부 필터를 바꾸면 「마지막으로 본 일정」 표시는 정리한다 */
      UI.closeYearRecapDetailSilent(); /* v0.9.33 — 지도 목록을 다시 그리기 전에 열린 상세를 조용히 닫는다 */
      var box = document.getElementById('map-past');
      if (box) {
        box.innerHTML = UI.pastHtml(state);
        var chip = box.querySelector('[data-past-pick-filter="' + k + '"]');
        if (chip && chip.focus) { try { chip.focus({ preventScroll: true }); } catch (e) {} }
      }
      return k;
    },

    /* v0.9.27 — 「지난 일정」 종류별 필터 칩 선택: 화면 상태 UI.pastKind만 바꾸고 #map-past 카드만 다시 그린다(저장 안 함).
       연차 · 참가 여부 선택은 그대로 두고 고른 종류 칩으로 포커스를 옮긴다. 잘못된 값은 'all'로 맞춘다. */
    pickPastKind: function (state, kind) {
      if (!state) return null;
      var k = G.pastKindKey(kind);
      UI.pastKind = k;
      UI.clearMapReturn(true); /* v0.9.35 — 종류 필터를 바꾸면 「마지막으로 본 일정」 표시는 정리한다 */
      UI.closeYearRecapDetailSilent(); /* v0.9.33 — 지도 목록을 다시 그리기 전에 열린 상세를 조용히 닫는다 */
      var box = document.getElementById('map-past');
      if (box) {
        box.innerHTML = UI.pastHtml(state);
        var chip = box.querySelector('[data-past-pick-kind="' + k + '"]');
        if (chip && chip.focus) { try { chip.focus({ preventScroll: true }); } catch (e) {} }
      }
      return k;
    },

    /* v0.9.25 — 「3년 회고」 연차 카드의 「이 해 지난 일정 보기」 이동: 「지난 일정」 카드를 펼치고(UI.pastOpen)
       그 연차 칩을 고른 뒤(UI.pastYear · 현재 연차는 비워 지금 연차), 참가 여부 필터는 전체로 돌린다.
       #map-past만 다시 그리고 그 카드로 스크롤한 뒤 고른 연차 칩으로 포커스를 옮긴다. 저장 안 함.
       v0.9.26 — 세 번째 인자 opts({filter, focusKind})를 받아 배지 버튼 이동도 맡는다:
       filter('all' | 'done' | 'missed')로 참가 여부 필터를 고르고, focusKind('festival' | 'tournament' | 'birthday')가
       있으면 그 종류의 첫 줄(생일은 노아 생일 줄 우선)로 포커스 · 스크롤을 옮긴다. 없으면 예전처럼 연차 칩으로 포커스.
       opts를 생략하면 기존 동작 그대로(전체 필터 · 연차 칩 포커스).
       v0.9.27 — opts.kind('all' | 'festival' | 'tournament' | 'birthday', 기본 'all')로 종류 필터도 함께 고른다.
       옵션을 생략한 기존 「이 해 지난 일정 보기」는 종류 전체 · 참가 여부 전체 그대로다. */
    goPastYear: function (state, year, opts) {
      if (!state) return null;
      var week = parseInt(state.week, 10) || 1;
      var total = 48 * B.totalYears;
      var curYear = G.dateOf(Math.min(week, total)).year;
      var y = parseInt(year, 10);
      if (!isFinite(y) || y < 1 || y > B.totalYears) return null;
      var cnt = G.pastAll(state, y).length;
      if (!cnt) return null;
      var filter = 'all', focusKind = null, kind = 'all';
      if (typeof opts === 'string') filter = G.pastFilterKey(opts);
      else if (opts && typeof opts === 'object') {
        filter = G.pastFilterKey(opts.filter);
        if (opts.kind) kind = G.pastKindKey(opts.kind);
        if (opts.focusKind) focusKind = String(opts.focusKind);
      }
      UI.pastOpen = true;
      UI.pastYear = (y === curYear) ? null : y;
      UI.pastFilter = filter;
      UI.pastKind = kind;
      UI.clearMapReturn(true); /* v0.9.35 — 다른 연차 · 필터로 옮기면 「마지막으로 본 일정」 표시는 정리한다 */
      UI.closeYearRecapDetailSilent(); /* v0.9.33 — 지도 목록을 다시 그리기 전에 열린 상세를 조용히 닫는다 */
      var box = document.getElementById('map-past');
      if (!box) return null;
      box.innerHTML = UI.pastHtml(state);
      var card = document.getElementById('map-past-card');
      if (card && card.scrollIntoView) { try { card.scrollIntoView({ block: 'start' }); } catch (e) {} }
      var chip = box.querySelector('[data-past-pick-year="' + y + '"]');
      var target = null;
      if (focusKind === 'festival' || focusKind === 'tournament') {
        target = box.querySelector('#map-past-list [data-past-kind="' + focusKind + '"]') || null;
      } else if (focusKind === 'birthday') {
        target = box.querySelector('#map-past-list [data-past-kind="birthday"][data-past-id="noah"]') ||
          box.querySelector('#map-past-list [data-past-kind="birthday"]') || null;
      }
      var filterChip = box.querySelector('[data-past-pick-filter="' + filter + '"]');
      var kindChip = box.querySelector('[data-past-pick-kind="' + kind + '"]');
      var focusEl = target || (focusKind ? (filterChip || kindChip || chip) : chip);
      if (focusEl && focusEl.focus) { try { focusEl.focus({ preventScroll: true }); } catch (e) {} }
      if (target && target.scrollIntoView) { try { target.scrollIntoView({ block: 'nearest' }); } catch (e) {} }
      return {
        year: y, curYear: curYear, pastYear: UI.pastYear, count: cnt, filter: filter, kind: kind, focusKind: focusKind,
        filterRows: box.querySelectorAll('#map-past-list .past-item').length,
        chipFocused: !!(chip && document.activeElement === chip),
        filterChipFocused: !!(filterChip && document.activeElement === filterChip),
        kindFilter: kind,
        kindChipFocused: !!(kindChip && document.activeElement === kindChip),
        rowFocused: !!(target && document.activeElement === target)
      };
    },

    /* v0.9.26 — 「3년 회고」 연차 카드의 참가 배지(축제 · 대회 · 노아 생일) 버튼 이동.
       배지의 참가 여부로 갈 필터를 정한다 — 참가한 배지(is-on)는 「참가 완료」, 참가 기록 없는 배지(is-off)는
       「미참가」, 노아 생일 배지는 「전체」. 그 해에 지난 일정이 없으면 아무것도 바꾸지 않고
       {ok:false, reason:'이 해에는 지난 일정이 없어요.'}를 돌려준다. 화면 상태만 바꾸고 저장 안 함. */
    goRecapBadge: function (state, year, kind) {
      if (!state) return null;
      var y = parseInt(year, 10);
      if (!isFinite(y) || y < 1 || y > B.totalYears) return null;
      if (kind !== 'festival' && kind !== 'tournament' && kind !== 'birthday') return null;
      var yr = G.recapYear(state, y);
      if (!yr) return null;
      if (!(yr.pastCount > 0)) return { ok: false, reason: '이 해에는 지난 일정이 없어요.', year: y, kind: kind };
      var filter, focusKind, kindFilter;
      if (kind === 'birthday') { filter = 'all'; kindFilter = 'birthday'; focusKind = 'birthday'; }
      else {
        var done = kind === 'festival' ? yr.festival.done : yr.tournament.done;
        filter = done > 0 ? 'done' : 'missed';
        kindFilter = kind;
        focusKind = kind;
      }
      var res = UI.goPastYear(state, y, { kind: kindFilter, filter: filter, focusKind: focusKind });
      if (!res) return null;
      res.ok = true;
      res.kind = kind;
      return res;
    },

    /* v0.9.24 — 지도 「3년 회고」 접어 보기 카드.
       「지난 일정」 카드 뒤(#map-recap)에 따로 두어, 연차·필터를 바꿀 때 #map-past만 다시 그려도
       회고 카드의 펼침 상태가 그대로 남는다. 기본은 접힘(UI.recapOpen)이고 버튼·머리는 「지난 일정」의
       .past-toggle 패턴(44px↑ · aria-expanded · aria-controls)을 그대로 쓴다.
       접힌 채로도 머리에 3년 참가 요약(축제 n/12 · 대회 n/3 · 생일 n/3)을 보여 주고, 펼치면
       1·2·3년차 카드에 배지(축제 참가 n/4 · 등급 분포, 대회 참가 · 순위, 노아 생일)를 보여 준다.
       지금 연차는 「지금까지」 태그와 열린 일정 분모(pastYearSummary와 같은 기준),
       기록이 하나도 없는 연차는 「아직 기록이 없어요.」. 노아 생일은 마지막 축하 해만 남는 기록이라
       그보다 앞선 해는 배지를 빼고 각주로 알린다. 계산은 전부 NM_GAME.threeYearRecap(state)가 한다.
       v0.9.25 — 연차 카드마다 그 해에 지난 일정이 있으면(pastCount > 0) 44px↑ 버튼 「이 해 지난 일정 보기 · N개 ›」
       (data-recap-go-past · UI.goPastYear)를, 없으면 「이 해에는 지난 일정이 없어요.」 안내를 둔다.
       v0.9.26 — 축제 · 대회 · 노아 생일 배지(recap-badge)를 44px↑ <button>으로 바꿔(data-recap-badge-go ·
       data-recap-badge-year · data-recap-badge-filter), 누르면 그 해의 「지난 일정」으로 이동한다 —
       참가한 축제 · 대회 배지(is-on)는 「참가 완료」 필터, 참가 기록 없는 배지(is-off)는 「미참가」 필터,
       노아 생일 배지는 「전체」 필터로 가서 해당 줄(축제 · 대회 · 노아 생일)로 포커스 · 스크롤을 옮긴다.
       기존 「이 해 지난 일정 보기 · N개 ›」 버튼은 「전체」 필터로 간다. */
    recapHtml: function (state) {
      if (!state) return '';
      var r = G.threeYearRecap(state);
      if (!r) return '';
      var open = !!UI.recapOpen;
      var rows = r.years.map(function (yr) {
        var tag = yr.sofar ? '<span class="recap-year__tag">지금까지</span>' : '';
        var pastCount = yr.pastCount || 0;
        var go = pastCount > 0
          ? '<button class="recap-year__go" type="button" data-recap-go-past="' + yr.year + '" data-recap-go-count="' + pastCount + '" ' +
            'aria-label="' + yr.year + '년차 지난 일정 ' + pastCount + '개 보기">이 해 지난 일정 보기 · ' + pastCount + '개 ' +
            '<span class="recap-year__go-chev" aria-hidden="true">›</span></button>'
          : '<p class="recap-year__nopast">이 해에는 지난 일정이 없어요.</p>';
        /* v0.9.33 — 집계 배지 아래에 그 해 지난 축제 · 대회 줄(생일 제외) 접어 보기.
           기본은 접힘(UI.recapPastOpen[연차] · 화면 상태로만 두고 저장하지 않는다). 계산은 기존 G.pastAll만 읽는다(새 계산 함수 0).
           줄은 44px↑ 버튼(.year-recap-row--go 재사용 · data-recap-detail-go/id/year · aria 3종)으로 v0.9.32의
           읽기 전용 상세(#year-recap-detail · UI.openRecapDetail · source 'recap')를 연다. 생일 줄은 상세가 없어 뺀다. */
        var ftList = pastCount > 0 ? G.pastAll(state, yr.year).filter(function (it) {
          return it.kind === 'festival' || it.kind === 'tournament';
        }) : [];
        var ftCount = ftList.length;
        var subOpen = !!UI.recapPastOpen[yr.year];
        var sub = '';
        if (ftCount > 0) {
          var subRows = ftList.map(function (it) {
            var ssub = it.dateText;
            if (it.kind === 'festival' && it.done && it.rank) ssub += ' · ' + it.rank + ' 등급';
            if (it.kind === 'tournament' && it.done && it.rank) ssub += ' · ' + it.rank + '위';
            var swhen = '', swhenCls = '';
            if (it.done) { swhen = it.doneLabel || '참가 완료'; swhenCls = 'upcoming-when is-done'; }
            else { swhen = '미참가'; swhenCls = 'upcoming-when is-missed'; }
            var saria = it.name + ' · ' + it.kindLabel + ' · ' + ssub + ' · ' + swhen + ' · 상세 보기';
            return '<li class="year-recap-item recap-past-item"><button class="year-recap-row year-recap-row--go recap-past-row' +
              (it.done ? ' is-done' : '') + '" type="button" ' +
              'data-recap-detail-go="' + it.kind + '" data-recap-detail-id="' + esc(it.id) + '" data-recap-detail-year="' + yr.year + '" ' +
              'data-recap-past-kind="' + it.kind + '" data-recap-past-id="' + esc(it.id) + '" ' +
              'data-recap-past-week="' + it.week + '" data-recap-past-done="' + (it.done ? '1' : '0') + '" ' +
              'aria-haspopup="dialog" aria-controls="year-recap-detail" aria-expanded="false" ' +
              'aria-label="' + esc(saria) + '">' +
              '<span class="upcoming-badge upcoming-badge--' + it.kind + '">' + it.kindLabel + '</span>' +
              '<span class="upcoming-main"><b>' + esc(it.name) + '</b><em>' + esc(ssub) + '</em></span>' +
              '<span class="' + swhenCls + '">' + esc(swhen) + '</span></button></li>';
          }).join('');
          sub = '<button class="recap-past-toggle" type="button" data-recap-past-toggle="' + yr.year + '" ' +
            'data-recap-past-count="' + ftCount + '" aria-expanded="' + (subOpen ? 'true' : 'false') + '" ' +
            'aria-controls="recap-past-list-' + yr.year + '" ' +
            'aria-label="' + yr.year + '년차 그 해 지난 일정 보기 · 축제·대회 ' + ftCount + '개">' +
            '<span class="recap-past-toggle__label">그 해 지난 일정 보기 · ' + ftCount + '개</span>' +
            '<span class="recap-past-toggle__more">' + (subOpen ? '접기' : '펼쳐 보기') + '</span>' +
            '<span class="recap-past-toggle__chev" aria-hidden="true">▾</span></button>' +
            '<ul class="year-recap-list recap-past-list" id="recap-past-list-' + yr.year + '" ' +
            'data-recap-past-list="' + yr.year + '" aria-label="' + yr.year + '년차 그 해 지난 축제·대회"' +
            (subOpen ? '' : ' hidden') + '>' + subRows +
            '<li class="recap-past-note">생일 줄은 빼고 축제·대회만 보여 줘요.</li></ul>';
        } else if (pastCount > 0) {
          sub = '<p class="recap-past-none">이 해에는 지난 축제·대회가 없어요.</p>';
        }
        var body;
        if (yr.empty) {
          body = '<p class="recap-year__empty">아직 기록이 없어요.</p>';
        } else {
          var badges = '';
          if (yr.festival.total > 0) {
            var fOn = yr.festival.done > 0;
            badges += '<li class="recap-badge-item"><button type="button" class="recap-badge recap-badge--fest' + (fOn ? ' is-on' : ' is-off') + '" ' +
              'data-recap-badge="festival" data-recap-badge-done="' + yr.festival.done + '" data-recap-badge-total="' + yr.festival.total + '" ' +
              'data-recap-badge-go="festival" data-recap-badge-year="' + yr.year + '" data-recap-badge-filter="' + (fOn ? 'done' : 'missed') + '" ' +
              'aria-label="' + yr.year + '년차 축제 ' + yr.festival.done + '/' + yr.festival.total + ' 참가 · 지난 일정에서 ' + (fOn ? '참가 완료' : '미참가') + '만 보기">' +
              '<span class="recap-badge__icon" aria-hidden="true">🎪</span>' +
              '<span class="recap-badge__body"><b>축제 ' + yr.festival.done + '/' + yr.festival.total + ' 참가</b>' +
              '<em>' + esc(fOn ? yr.festival.gradeText : '참가 기록 없음') + '</em></span>' +
              '<span class="recap-badge__go" aria-hidden="true">›</span></button></li>';
          }
          if (yr.tournament.total > 0) {
            var tOn = yr.tournament.done > 0;
            badges += '<li class="recap-badge-item"><button type="button" class="recap-badge recap-badge--tour' + (tOn ? ' is-on' : ' is-off') + '" ' +
              'data-recap-badge="tournament" data-recap-badge-done="' + yr.tournament.done + '" data-recap-badge-total="' + yr.tournament.total + '" ' +
              'data-recap-badge-go="tournament" data-recap-badge-year="' + yr.year + '" data-recap-badge-filter="' + (tOn ? 'done' : 'missed') + '" ' +
              'aria-label="' + yr.year + '년차 대회 ' + yr.tournament.done + '/' + yr.tournament.total + ' 참가 · 지난 일정에서 ' + (tOn ? '참가 완료' : '미참가') + '만 보기">' +
              '<span class="recap-badge__icon" aria-hidden="true">🏆</span>' +
              '<span class="recap-badge__body"><b>대회 ' + yr.tournament.done + '/' + yr.tournament.total + ' 참가</b>' +
              '<em>' + esc(tOn ? yr.tournament.rankText : '참가 기록 없음') + '</em></span>' +
              '<span class="recap-badge__go" aria-hidden="true">›</span></button></li>';
          }
          if (yr.birthday.state !== 'unknown') {
            var bmain = '노아 생일 전';
            if (yr.birthday.state === 'done') bmain = '노아 생일 축하';
            else if (yr.birthday.state === 'missed') bmain = '노아 생일 미축하';
            badges += '<li class="recap-badge-item"><button type="button" class="recap-badge recap-badge--bday' + (yr.birthday.done ? ' is-on' : ' is-off') + '" ' +
              'data-recap-badge="birthday" data-recap-badge-go="birthday" data-recap-badge-year="' + yr.year + '" data-recap-badge-filter="all" ' +
              'aria-label="' + yr.year + '년차 ' + bmain + ' · 지난 일정에서 생일 보기">' +
              '<span class="recap-badge__icon" aria-hidden="true">🎂</span>' +
              '<span class="recap-badge__body"><b>' + bmain + '</b><em>4월 1주 생일</em></span>' +
              '<span class="recap-badge__go" aria-hidden="true">›</span></button></li>';
          }
          body = '<ul class="recap-badges" aria-label="' + yr.year + '년차 참가 배지">' + badges + '</ul>';
        }
        return '<li class="recap-year' + (yr.sofar ? ' is-now' : '') + (yr.empty ? ' is-empty' : '') + '" ' +
          'data-recap-year="' + yr.year + '" data-recap-sofar="' + (yr.sofar ? '1' : '0') + '" ' +
          'data-recap-future="' + (yr.future ? '1' : '0') + '" data-recap-empty="' + (yr.empty ? '1' : '0') + '" ' +
          'data-recap-records="' + yr.records + '" data-recap-fest-done="' + yr.festival.done + '" ' +
          'data-recap-fest-total="' + yr.festival.total + '" data-recap-tour-done="' + yr.tournament.done + '" ' +
          'data-recap-tour-total="' + yr.tournament.total + '" data-recap-bday="' + yr.birthday.state + '" ' +
          'data-recap-past-count="' + pastCount + '" data-recap-past-items="' + ftCount + '">' +
          '<div class="recap-year__head"><b class="recap-year__name">' + yr.year + '년차</b>' + tag + '</div>' + body + sub + go + '</li>';
      }).join('');
      var bnote = r.bdayUnknown
        ? '<p class="recap-bnote" id="map-recap-bnote">노아 생일 축하는 마지막으로 축하한 해 하나만 기억해서, 그보다 앞선 해는 생일 배지를 보여 주지 않아요.</p>'
        : '';
      return '<section class="card recap-card' + (open ? ' is-open' : '') + '" id="map-recap-card" ' +
          'data-recap-open="' + (open ? '1' : '0') + '" data-recap-week="' + r.week + '" data-recap-cur-year="' + r.curYear + '" ' +
          'data-recap-records="' + r.records + '" data-recap-fest-done="' + r.totals.festival.done + '" ' +
          'data-recap-fest-total="' + r.totals.festival.total + '" data-recap-tour-done="' + r.totals.tournament.done + '" ' +
          'data-recap-tour-total="' + r.totals.tournament.total + '" data-recap-bday-done="' + r.totals.birthday.done + '" ' +
          'aria-label="3년 회고">' +
        '<button class="past-toggle recap-toggle" id="recap-toggle" type="button" data-recap-toggle="1" ' +
          'aria-expanded="' + (open ? 'true' : 'false') + '" aria-controls="map-recap-body">' +
          '<span class="past-toggle__label"><span class="past-toggle__title">3년 회고</span>' +
          '<em class="past-toggle__sub">' + esc(r.headText) + '</em></span>' +
          '<span class="past-toggle__more">' + (open ? '접기' : '펼쳐 보기') + '</span>' +
          '<span class="past-toggle__chev" aria-hidden="true">▾</span></button>' +
        '<div class="recap-body" id="map-recap-body"' + (open ? '' : ' hidden') + '>' +
          '<ol class="recap-years" aria-label="연차별 참가 배지">' + rows + '</ol>' + bnote +
          '<p class="upcoming-note recap-note">연차마다 축제 등급 · 대회 순위 · 노아 생일 배지를 모아 보여 줘요. 기록은 세이브에 남아 있는 것만 읽고, 지금 연차는 지금까지 열린 일정 기준이에요.</p>' +
        '</div></section>';
    },

    /* v0.9.24 — 「3년 회고」 접기/펼치기: 화면 상태 UI.recapOpen만 바꾸고 #map-recap-card 안을 여닫는다(저장 안 함)
       v0.9.33 — 회고 카드를 접으면 그 안에서 연 'recap' 상세가 열려 있을 때 조용히 정리한다 */
    toggleRecap: function () {
      UI.clearMapReturn(true); /* v0.9.35 — 회고 카드 접이를 바꾸면 「마지막으로 본 일정」 표시는 정리한다 */
      UI.recapOpen = !UI.recapOpen;
      if (!UI.recapOpen && UI.yearRecapDetail && UI.yearRecapDetail.source === 'recap') UI.closeYearRecapDetailSilent();
      var card = document.getElementById('map-recap-card');
      if (!card) return UI.recapOpen;
      var btn = document.getElementById('recap-toggle');
      var body = document.getElementById('map-recap-body');
      var more = card.querySelector('.recap-toggle .past-toggle__more');
      if (btn) btn.setAttribute('aria-expanded', UI.recapOpen ? 'true' : 'false');
      if (body) body.hidden = !UI.recapOpen;
      if (more) more.textContent = UI.recapOpen ? '접기' : '펼쳐 보기';
      card.classList.toggle('is-open', UI.recapOpen);
      card.setAttribute('data-recap-open', UI.recapOpen ? '1' : '0');
      return UI.recapOpen;
    },

    /* v0.9.33 — 「3년 회고」 연차 카드의 「그 해 지난 일정 보기」 접기/펼치기: 화면 상태 UI.recapPastOpen[연차]만 바꾸고
       #map-recap 카드 안 그 연차 목록(#recap-past-list-연차)만 여닫는다(카드를 다시 그리지 않아 지도 스크롤 ·
       「지난 일정」의 연차 선택(UI.pastYear) · 종류/참가 여부 필터 · 접힌 회고 카드가 그대로 남는다 · 저장 안 함).
       접을 때 그 목록에서 연 상세가 열려 있으면 조용히 정리한다. */
    toggleRecapPast: function (year) {
      var y = parseInt(year, 10);
      if (!isFinite(y) || y < 1 || y > B.totalYears) return null;
      var list = document.getElementById('recap-past-list-' + y);
      var btn = document.querySelector('#map-recap [data-recap-past-toggle="' + y + '"]');
      if (!list || !btn) return null;
      UI.clearMapReturn(true); /* v0.9.35 — 회고 접이를 바꾸면 「마지막으로 본 일정」 표시는 정리한다 */
      var open = !UI.recapPastOpen[y];
      UI.recapPastOpen[y] = open;
      if (!open && UI.yearRecapDetail && UI.yearRecapDetail.source === 'recap' && UI.yearRecapDetail.year === y) UI.closeYearRecapDetailSilent();
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      var more = btn.querySelector('.recap-past-toggle__more');
      if (more) more.textContent = open ? '접기' : '펼쳐 보기';
      list.hidden = !open;
      return open;
    },

    /* ---------------- v0.9.35 — 「관련 화면 보기」 후 지도 복귀 (마지막으로 본 일정) ----------------
       상세 바닥의 「관련 화면 보기」(data-past-detail-nav)를 누르는 순간 불러, 보고 있던 지도 화면 상태
       (「지난 일정」 연차 · 종류 · 참가 여부 필터 · 펼침, 「3년 회고」 펼침 · 연차 접이)를 스냅숏으로 남긴다.
       지역 · 대회 화면에 갔다가 뒤로(data-go=back) · 지도 탭 · go('map')으로 지도에 다시 들어오면(renderMap) applyMapReturn이
       1) 스냅숏과 다른 화면 상태를 그대로 되돌리고(어긋남 방지 · 보통은 이미 같아 아무것도 안 바꾼다)
       2) 마지막으로 본 줄을 data-map-return="1" · .is-return으로 강조하고
       3) 머리 아래 #map-return 막대(마지막으로 본 일정 · 이름 · 연차 · 종류 · 참가 여부 · N번째 / 전체 M개)를 띄우며
       4) 처음 돌아온 한 번만 그 줄로 스크롤 · 포커스하고 #map-return-live(aria-live=polite)로 알린다.
       화면 상태(UI.mapReturn)로만 두고 저장하지 않는다. 새 계산 함수 0 — v0.9.34의 yearRecapDetailData · 같은 위치 표기를 읽는다. */
    /* v0.9.37 — 스냅숏(화면 상태) 만들기를 markMapReturn · markMapReturnDirect가 함께 쓴다. v0.9.35와 같은 필드 · 저장 안 함 */
    mapReturnSnap: function (opts) {
      opts = opts || {};
      var rp = {};
      Object.keys(UI.recapPastOpen || {}).forEach(function (k) { if (UI.recapPastOpen[k]) rp[k] = true; });
      if (opts.recapYear) rp[opts.recapYear] = true;
      return {
        pastOpen: opts.pastOpen ? true : !!UI.pastOpen,
        pastYear: (UI.pastYear == null) ? null : UI.pastYear,
        pastFilter: G.pastFilterKey(UI.pastFilter),
        pastKind: G.pastKindKey(UI.pastKind),
        recapOpen: opts.recapOpen ? true : !!UI.recapOpen,
        recapPastOpen: rp
      };
    },
    markMapReturn: function (cur, dest, target) {
      if (!cur || (cur.source !== 'map' && cur.source !== 'recap')) { UI.mapReturn = null; return null; }
      var y = parseInt(cur.year, 10);
      if (!isFinite(y) || y < 1 || y > B.totalYears) { UI.mapReturn = null; return null; }
      UI.mapReturn = {
        year: y, kind: cur.kind, id: cur.id, source: cur.source,
        dest: dest || '', target: target || '',
        snap: UI.mapReturnSnap({ pastOpen: cur.source === 'map', recapOpen: cur.source === 'recap', recapYear: cur.source === 'recap' ? y : 0 }),
        armed: true, restored: false
      };
      return UI.mapReturn;
    },
    /* v0.9.37 — 상세 없이 바로 지역 · 대회 · 축제 · 홈 화면으로 가는 지도 「다가오는 일정」 줄과 「지난 일정」 생일 줄도
       「마지막으로 본 일정」 복귀 표시를 남긴다. 줄의 data 속성(종류 · id · 주차 · 연차)을 읽어 UI.mapReturn에
       direct: true · source: 'upcoming' | 'past'로 담고, 스냅숏은 v0.9.35와 같은 화면 상태를 그대로 찍는다.
       상세가 없으므로 reopenMapReturn은 null을 돌려주고, 막대의 「상세 다시 보기」 힌트 · 이름 칸은 숨김 · 비활성(disabled)으로 둔다.
       잘못된 입력 · 없는 일정이면 null. 새 저장 필드 0. */
    markMapReturnDirect: function (state, el, dest, target) {
      if (!state || !el || !el.getAttribute) { UI.mapReturn = null; return null; }
      var source, kind, id, week, y;
      if (el.getAttribute('data-upcoming-go') != null) {
        source = 'upcoming';
        kind = el.getAttribute('data-upcoming-kind');
        id = el.getAttribute('data-upcoming-id');
        week = parseInt(el.getAttribute('data-upcoming-week'), 10);
      } else if (el.getAttribute('data-past-go') != null) {
        kind = el.getAttribute('data-past-kind');
        if (kind !== 'birthday') { UI.mapReturn = null; return null; }
        source = 'past';
        id = el.getAttribute('data-past-id');
        week = parseInt(el.getAttribute('data-past-week'), 10);
        y = parseInt(el.getAttribute('data-past-year'), 10);
      } else { UI.mapReturn = null; return null; }
      if (!kind || !id || !isFinite(week) || week < 1 || week > 48 * B.totalYears) { UI.mapReturn = null; return null; }
      if (source === 'past') {
        if (!isFinite(y) || y < 1 || y > B.totalYears) { UI.mapReturn = null; return null; }
      } else {
        y = G.dateOf(week).year;
        if (!isFinite(y) || y < 1 || y > B.totalYears) { UI.mapReturn = null; return null; }
      }
      if (!UI.mapReturnDirectItem(state, { kind: kind, id: id, week: week })) { UI.mapReturn = null; return null; }
      UI.mapReturn = {
        direct: true, source: source, year: y, kind: kind, id: id, week: week,
        dest: dest || '', target: target || '',
        snap: UI.mapReturnSnap({}),
        armed: true, restored: false
      };
      return UI.mapReturn;
    },
    /* v0.9.37 — 상세 없는 줄의 표시 정보를 기존 G.scheduleAll(state)에서 같은 항목(종류 · id · 주차)으로 찾는다(새 계산 함수 0) */
    mapReturnDirectItem: function (state, mr) {
      if (!state || !mr) return null;
      var all = G.scheduleAll(state);
      for (var i = 0; i < all.length; i++) {
        var it = all[i];
        if (it.kind === mr.kind && it.id === mr.id && it.week === mr.week) return it;
      }
      return null;
    },
    mapReturnRow: function () {
      var mr = UI.mapReturn;
      if (!mr) return null;
      if (mr.source === 'upcoming') {
        return document.querySelector('#map-upcoming [data-upcoming-kind="' + mr.kind + '"][data-upcoming-id="' + mr.id + '"][data-upcoming-week="' + mr.week + '"]');
      }
      if (mr.source === 'past') {
        return document.querySelector('#map-past-list [data-past-kind="' + mr.kind + '"][data-past-id="' + mr.id + '"][data-past-week="' + mr.week + '"]');
      }
      if (mr.source === 'recap') {
        return document.querySelector('#map-recap [data-recap-detail-go="' + mr.kind + '"][data-recap-detail-id="' + mr.id + '"][data-recap-detail-year="' + mr.year + '"]');
      }
      return document.querySelector('#map-past-list [data-past-detail-go="' + mr.kind + '"][data-past-detail-id="' + mr.id + '"]');
    },
    mapReturnPos: function () {
      var mr = UI.mapReturn;
      if (!mr) return { index: 0, total: 0 };
      var row = UI.mapReturnRow();
      if (!row) return { index: 0, total: 0 };
      var els = document.querySelectorAll(
        mr.source === 'upcoming' ? '#map-upcoming [data-upcoming-go]'
          : mr.source === 'past' ? '#map-past-list .past-row'
          : mr.source === 'recap' ? '#recap-past-list-' + mr.year + ' [data-recap-detail-go]'
          : '#map-past-list [data-past-detail-go]');
      var idx = -1;
      for (var i = 0; i < els.length; i++) if (els[i] === row) { idx = i; break; }
      return { index: idx < 0 ? 0 : idx + 1, total: els.length };
    },
    applyMapReturn: function (state) {
      var mr = UI.mapReturn;
      var box = document.getElementById('map-return');
      var live = document.getElementById('map-return-live');
      if (!mr) { if (box) box.hidden = true; return null; }
      if (!state || UI.current !== 'map') return null;
      var snap = mr.snap || {};
      var dirty = false;
      if (!!snap.pastOpen !== !!UI.pastOpen) { UI.pastOpen = !!snap.pastOpen; dirty = true; }
      var wantPY = (snap.pastYear == null) ? null : parseInt(snap.pastYear, 10);
      if (!isFinite(wantPY)) wantPY = null;
      if ((UI.pastYear == null ? null : UI.pastYear) !== wantPY) { UI.pastYear = wantPY; dirty = true; }
      var wantF = G.pastFilterKey(snap.pastFilter), wantK = G.pastKindKey(snap.pastKind);
      if (UI.pastFilter !== wantF) { UI.pastFilter = wantF; dirty = true; }
      if (UI.pastKind !== wantK) { UI.pastKind = wantK; dirty = true; }
      if (!!snap.recapOpen !== !!UI.recapOpen) { UI.recapOpen = !!snap.recapOpen; dirty = true; }
      var curRP = UI.recapPastOpen || {}, wantRP = snap.recapPastOpen || {};
      var rk = {};
      Object.keys(curRP).forEach(function (k) { rk[k] = 1; });
      Object.keys(wantRP).forEach(function (k) { rk[k] = 1; });
      Object.keys(rk).forEach(function (k) {
        if (!!curRP[k] !== !!wantRP[k]) {
          if (!UI.recapPastOpen) UI.recapPastOpen = {};
          UI.recapPastOpen[k] = !!wantRP[k];
          dirty = true;
        }
      });
      if (dirty) {
        var pb = document.getElementById('map-past');
        if (pb) pb.innerHTML = UI.pastHtml(state);
        var rb = document.getElementById('map-recap');
        if (rb) rb.innerHTML = UI.recapHtml(state);
      }
      var row = UI.mapReturnRow();
      if (!row && (mr.source === 'map' || mr.source === 'past')) {
        /* 연차가 어긋났으면 그 해로 맞춰 다시 그린다 */
        var wk = parseInt(state.week, 10) || 1;
        var ty = 48 * B.totalYears;
        var curYear = G.dateOf(Math.min(wk, ty)).year;
        var wantSel = (mr.year === curYear) ? null : mr.year;
        if ((UI.pastYear == null ? null : UI.pastYear) !== wantSel) {
          UI.pastYear = wantSel;
          var pb2 = document.getElementById('map-past');
          if (pb2) pb2.innerHTML = UI.pastHtml(state);
          row = UI.mapReturnRow();
        }
      }
      if (!row) {
        UI.clearMapReturn(true);
        return { ok: false, reason: 'row-missing', source: mr.source, year: mr.year, kind: mr.kind, id: mr.id };
      }
      var d = mr.direct ? null : UI.yearRecapDetailData(state, mr.year, mr.kind, mr.id);
      var dit = mr.direct ? UI.mapReturnDirectItem(state, mr) : null;
      if (mr.direct && !dit) {
        UI.clearMapReturn(true);
        return { ok: false, reason: 'item-missing', source: mr.source, year: mr.year, kind: mr.kind, id: mr.id };
      }
      var pos = UI.mapReturnPos();
      var posText = pos.total >= 2 ? (pos.index + '번째 / 전체 ' + pos.total + '개') : '';
      var status = '', name = '', kindLabel = '';
      if (mr.direct) {
        /* v0.9.37 — 상세가 없는 줄: 줄에 보이는 이름 · 종류 · 때/완료 표기를 그대로 읽는다 */
        name = dit.kind === 'birthday' ? dit.name + ' 생일' : dit.name;
        kindLabel = dit.kindLabel || '';
        if (mr.source === 'upcoming') status = dit.done ? (dit.doneLabel || '참가 완료') : (dit.diff === 0 ? '이번 주' : dit.diff + '주 뒤');
        else status = dit.done ? (dit.doneLabel || '') : '';
      } else {
        status = d ? (d.done ? '참가 완료' : '미참가') : '';
        name = d ? d.name : '';
        kindLabel = d ? d.kindLabel : '';
      }
      row.setAttribute('data-map-return', '1');
      row.classList.add('is-return');
      var al = row.getAttribute('aria-label') || '';
      if (al.indexOf('마지막으로 본 일정 · ') !== 0) row.setAttribute('aria-label', '마지막으로 본 일정 · ' + al);
      var titleEl = document.getElementById('map-return-title');
      var subEl = document.getElementById('map-return-sub');
      var subBase = mr.year + '년차' + (kindLabel ? ' · ' + kindLabel : '') + (status ? ' · ' + status : '');
      var subText = subBase + (posText ? ' · ' + posText : '');
      if (titleEl) titleEl.textContent = name;
      if (subEl) {
        /* v0.9.36 — 앞 묶음(연차 · 종류 · 참가 여부 ·)과 위치 「N번째 / 전체 M개」를 nowrap 한 덩어리씩으로 두어 320px에서 「전체」와 「4개」 사이가 끊기지 않고,
           줄이 바뀔 때도 빈 점이 줄 첫머리에 오지 않게 한다(글줄 시작 금지 · W3C KLReq). textContent는 예전과 같다. */
        if (posText) subEl.innerHTML = '<span class="map-return__seg">' + esc(subBase) + ' ·</span> <span class="map-return__pos">' + esc(posText) + '</span>';
        else subEl.textContent = subBase;
      }
      var detailBtn = document.getElementById('map-return-detail');
      var hintEl = box ? box.querySelector('.map-return__hint') : null;
      if (detailBtn) {
        /* v0.9.37 — 상세가 없는 줄(다가오는 일정 · 지난 일정 생일)은 「상세 다시 보기」 힌트를 숨기고 이름 칸을 비활성(disabled)으로 두어 잘못된 빈 상세가 열리지 않게 한다 */
        if (mr.direct) {
          detailBtn.disabled = true;
          detailBtn.removeAttribute('data-map-return-detail');
          detailBtn.classList.add('is-static');
          detailBtn.setAttribute('aria-label', '마지막으로 본 일정 · ' + name + (subText ? ' · ' + subText : ''));
        } else {
          detailBtn.disabled = false;
          detailBtn.setAttribute('data-map-return-detail', '1');
          detailBtn.classList.remove('is-static');
          detailBtn.setAttribute('aria-label', '마지막으로 본 일정 상세 다시 보기 · ' + name + (subText ? ' · ' + subText : ''));
        }
      }
      if (hintEl) hintEl.hidden = !!mr.direct;
      if (box) {
        box.hidden = false;
        box.setAttribute('data-map-return-source', mr.source);
        box.setAttribute('data-map-return-year', String(mr.year));
        box.setAttribute('data-map-return-kind', mr.kind);
        box.setAttribute('data-map-return-id', mr.id);
        box.setAttribute('data-map-return-direct', mr.direct ? '1' : '0');
        box.setAttribute('data-map-return-restored', mr.restored ? '1' : '0');
      }
      var liveText = '';
      if (!mr.restored) {
        liveText = '지도로 돌아왔어요 · 마지막으로 본 일정 ' + name + (posText ? ' · ' + posText : '') + (status ? ' · ' + status : '');
        try { row.scrollIntoView({ block: 'center' }); } catch (e) {}
        try { row.focus({ preventScroll: true }); } catch (e) {}
        mr.restored = true;
        if (box) box.setAttribute('data-map-return-restored', '1');
      }
      if (live) live.textContent = liveText;
      mr.armed = false;
      return {
        ok: true, direct: !!mr.direct, source: mr.source, year: mr.year, kind: mr.kind, id: mr.id, name: name, status: status,
        index: pos.index, total: pos.total, posText: posText, sub: subText, liveText: liveText,
        barHidden: box ? box.hidden : null, rowFocused: document.activeElement === row,
        rowMarked: row.getAttribute('data-map-return') === '1'
      };
    },
    goMapReturn: function (state) {
      var mr = UI.mapReturn;
      if (!mr) return null;
      var row = UI.mapReturnRow();
      if (!row) return null;
      try { row.scrollIntoView({ block: 'center' }); } catch (e) {}
      try { row.focus({ preventScroll: true }); } catch (e) {}
      var titleEl = document.getElementById('map-return-title');
      var name = titleEl ? titleEl.textContent : '';
      var live = document.getElementById('map-return-live');
      var liveText = '마지막으로 본 일정 ' + name + ' 줄로 이동했어요';
      if (live) live.textContent = liveText;
      return { ok: true, name: name, liveText: liveText, rowFocused: document.activeElement === row };
    },
    /* v0.9.36 — 「마지막으로 본 일정」 막대의 이름 칸(「상세 다시 보기」)을 누르면 그 일정의 읽기 전용 상세(#year-recap-detail)를
       1탭으로 다시 연다. v0.9.32의 openPastDetail · v0.9.33의 openRecapDetail(둘 다 공용 openRecapDetailCore)을 그대로 재사용하고
       새 계산 함수 0 · 새 저장 필드 0. 같은 일정을 다시 여는 것이라 applyRecapDetailCore의 「다른 일정이면 표시 정리」에 걸리지 않아
       막대 · 줄 강조는 상세 뒤에 그대로 남고, 닫으면 hideYearRecapDetail이 그 줄로 포커스를 돌려준다.
       지도 밖 · 표시 없음 · 상세가 이미 열려 있음 · 범위 밖 연차면 null을 돌려주고 아무것도 바꾸지 않는다. */
    reopenMapReturn: function (state) {
      var mr = UI.mapReturn;
      if (!state || !mr) return null;
      if (mr.direct) return null; /* v0.9.37 — 상세가 없는 줄(다가오는 일정 · 지난 일정 생일)은 다시 열 상세가 없다 */
      if (UI.current !== 'map') return null;
      if (UI.yearRecapDetailIsOpen()) return null;
      var y = parseInt(mr.year, 10);
      if (!isFinite(y) || y < 1 || y > B.totalYears) return null;
      if (mr.source === 'recap') return UI.openRecapDetail(state, y, mr.kind, mr.id);
      var selYear = parseInt(UI.pastYear, 10);
      if (!isFinite(selYear) || selYear < 1) selYear = y;
      if (selYear !== y) return UI.openRecapDetailCore(state, y, mr.kind, mr.id, 'map');
      return UI.openPastDetail(state, mr.kind, mr.id);
    },
    clearMapReturn: function (silent) {
      var had = !!UI.mapReturn;
      UI.mapReturn = null;
      var box = document.getElementById('map-return');
      if (box) {
        box.hidden = true;
        box.setAttribute('data-map-return-source', '');
        box.setAttribute('data-map-return-year', '');
        box.setAttribute('data-map-return-kind', '');
        box.setAttribute('data-map-return-id', '');
        box.setAttribute('data-map-return-direct', '');
        box.setAttribute('data-map-return-restored', '0');
      }
      var live = document.getElementById('map-return-live');
      if (live && live.textContent) live.textContent = '';
      var detailBtn = document.getElementById('map-return-detail');
      if (detailBtn) {
        detailBtn.disabled = false;
        detailBtn.setAttribute('data-map-return-detail', '1');
        detailBtn.classList.remove('is-static');
      }
      var hintEl = box ? box.querySelector('.map-return__hint') : null;
      if (hintEl) hintEl.hidden = false;
      var rows = document.querySelectorAll('#map-upcoming [data-map-return="1"], #map-past-list [data-map-return="1"], #map-recap [data-map-return="1"]');
      for (var i = 0; i < rows.length; i++) {
        rows[i].removeAttribute('data-map-return');
        rows[i].classList.remove('is-return');
        var al = rows[i].getAttribute('aria-label') || '';
        if (al.indexOf('마지막으로 본 일정 · ') === 0) rows[i].setAttribute('aria-label', al.slice('마지막으로 본 일정 · '.length));
      }
      return had;
    },

    renderMap: function (state) {
      var upBox = document.getElementById('map-upcoming');
      if (upBox) upBox.outerHTML = UI.upcomingHtml(state);
      var pastBox = document.getElementById('map-past');
      if (pastBox) pastBox.innerHTML = UI.pastHtml(state);
      var recapBox = document.getElementById('map-recap');
      if (recapBox) recapBox.innerHTML = UI.recapHtml(state);
      var mg = document.getElementById('map-gold');
      if (mg) mg.textContent = state.gold;
      var spots = D.REGIONS.map(function (r) {
        var st = G.regionStatus(state, r);
        var cls = 'map-spot' + (st.unlocked ? '' : ' is-locked') + (UI.mapSel === r.id ? ' is-sel' : '');
        return '<button class="' + cls + '" data-region="' + r.id + '" style="left:' + r.at.x + '%;top:' + r.at.y + '%" aria-label="' + esc(r.name) + '">' +
          '<span class="map-spot__pin">' + (st.unlocked ? '<i></i>' : '잠') + '</span>' +
          '<span class="map-spot__label">' + esc(r.name) + '</span></button>';
      }).join('');
      var box = document.getElementById('map-spots');
      if (box) {
        // 좁은 화면(지도 폭 336px 미만)에서만 위쪽 핀 2개를 살짝 올려 라벨 겹침을 없앤다 (390은 그대로)
        box.classList.toggle('is-tight', box.clientWidth > 0 && box.clientWidth < 336);
        box.innerHTML = spots;
      }

      var sel = D.REGION_MAP[UI.mapSel] || D.REGIONS[0];
      var st = G.regionStatus(state, sel);
      var html = '<div class="map-detail__top"><b>' + esc(sel.name) + '</b>' +
        '<span class="tag ' + (st.unlocked ? 'up' : 'lock') + '">' + (st.unlocked ? '열림' : '잠김') + '</span></div>' +
        '<p class="map-detail__desc">' + esc(sel.desc) + '</p>' +
        '<div class="region-tags">' + UI.bonusTags(sel.bonus) +
          '<span class="tag">외출 ' + st.cost + ' G</span>' +
          (st.unlocked ? '' : '<span class="tag lock">' + esc(st.need) + ' 필요</span>') +
        '</div>' +
        (st.npc ? '<p class="map-detail__npc">사는 사람 · <b>' + esc(st.npc.name) + '</b> (' + esc(st.npc.job) + ')' +
          (st.met ? ' · 이미 만났어요' : ' · 아직 만나지 못했어요') + '</p>' : '') +
        '<button class="btn btn--soft btn--block map-detail__go" data-region-go="' + sel.id + '">' +
          (st.unlocked ? '이 지역 들어가기' : '조건 보기') + '</button>';
      var due = G.festivalDue(state);
      if (due) {
        var fs = G.festivalStatus(state, due);
        html += '<button class="fest-banner fest-banner--map" data-fest-go="' + due.id + '"' + (fs.done ? ' disabled' : '') + '>' +
          '<span class="fest-banner__tag">이번 주 축제</span>' +
          '<span class="fest-banner__body"><b>' + esc(due.name) + '</b><em>' +
          (fs.done ? '참가 완료 · ' + fs.rank + ' 등급' : due.sub + ' · 참가하기 →') + '</em></span></button>';
      }
      var dbox = document.getElementById('map-detail');
      if (dbox) dbox.innerHTML = html;
      /* v0.9.35 — 「관련 화면 보기」로 지도를 떠났다가 돌아오면 「마지막으로 본 일정」 막대 · 줄 강조 · 그 위치로 스크롤 · 포커스 */
      UI.applyMapReturn(state);
    },

    renderRegion: function (state, regionId) {
      var r = D.REGION_MAP[regionId];
      if (!r) return;
      UI.region = r.id;
      var st = G.regionStatus(state, r);
      document.getElementById('region-title').textContent = r.name;
      document.getElementById('region-sub').textContent = r.sub;
      document.getElementById('region-img').src = r.img;
      var lock = document.getElementById('region-lock');
      lock.textContent = st.unlocked ? '열림' : '잠김';
      lock.classList.toggle('is-locked', !st.unlocked);
      document.getElementById('region-desc').textContent = r.desc;
      document.getElementById('region-tags').innerHTML = UI.bonusTags(r.bonus) +
        '<span class="tag">외출 ' + st.cost + ' G</span>' +
        (st.unlocked ? '' : '<span class="tag lock">' + esc(st.need) + ' 필요</span>');

      var npc = st.npc;
      var npcBox = document.getElementById('region-npc');
      if (npc) {
        var ns = G.npcStatus(state, npc.id);
        var near = ns.visitLeft > 0;
        var likes = (ns.liked || []).map(function (id) { return D.ITEM_MAP[id] ? D.ITEM_MAP[id].name : id; }).join(' · ');
        var line = UI.npcLine && UI.npcLine[npc.id] ? UI.npcLine[npc.id] : (ns.met ? npc.talk[0] : '아직 만나지 못했어요. 이 지역으로 외출하면 만날 수 있어요.');
        /* v0.9.13 — 생일(「생일: N월 N주」) · 생일 주에는 만난 사람에게만 배지와 생일 인사 */
        var bd = G.npcBirthday(state, npc.id);
        var bdOn = !!(bd && bd.isNow && ns.met);
        var greetHtml = bdOn ? '<div class="npc-bday-greet">' +
            '<b class="npc-bday-greet__tag">🎂 생일 축하 인사</b>' +
            (bd.greeting || []).map(function (g) { return '<p>' + esc(g) + '</p>'; }).join('') +
          '</div>' : '';
        var html = '<div class="card card--npc' + (bdOn ? ' is-bday' : '') + '" data-bday="' + (bd && bd.isNow ? 1 : 0) + '">' +
          '<div class="npc-top">' +
            '<img class="npc-face" src="' + npc.img + '" alt="' + esc(npc.name) + '">' +
            '<div class="npc-who">' +
              '<b>' + esc(npc.name) + (bdOn ? ' <em class="npc-bday-badge">🎂 생일 주</em>' : '') + '</b>' +
              '<span>' + esc(npc.job) + ' · ' + esc(npc.tag) + '</span>' +
              (bd ? '<em class="npc-bday-date">생일: ' + esc(bd.label) + '</em>' : '') +
              '<div class="npc-aff"><i style="width:' + Math.max(0, Math.min(100, ns.aff)) + '%"></i></div>' +
              '<em class="npc-aff__num">호감도 ' + ns.aff + ' / 100' +
                (ns.next ? ' · 다음 이야기 ' + ns.next : ' · 이야기 다 열림') + '</em>' +
            '</div>' +
          '</div>' +
          greetHtml +
          '<p class="npc-line">' + esc(line) + '</p>' +
          '<div class="npc-actions">' +
            '<button class="btn btn--soft" id="npc-talk"' + (!ns.met || ns.talked || !near ? ' disabled' : '') + '>' +
              (ns.talked ? '이번 주 대화 완료' : (near ? '이야기 걸기' : '다녀오면 대화')) + '</button>' +
            '<button class="btn btn--soft" id="npc-gift"' + (!ns.met || !near ? ' disabled' : '') + '>선물 주기</button>' +
          '</div>' +
          (ns.met ? '<p class="hint">좋아하는 선물 · ' + esc(likes) + '</p>' : '') +
          (ns.met && near ? '<p class="hint npc-visit">이 지역에 다녀와서 ' + ns.visitLeft + '주 안이에요 · 이번에 이야기·선물할 수 있어요</p>' : '') +
          (ns.met && !near ? '<p class="hint npc-visit is-off">이 지역에 다녀와야 이야기·선물할 수 있어요 · 지난 방문은 ' + B.npcVisitWeeks + '주까지만 이어져요</p>' : '') +
          (ns.met && ns.stage ? '<button class="btn btn--primary btn--block npc-stage-btn" id="npc-stage">호감도 ' + ns.stage + ' · 새 이야기 보기</button>' : '') +
          '</div>';
        npcBox.innerHTML = html;
      } else {
        npcBox.innerHTML = '<div class="card"><p class="hint">이 지역에는 아직 만날 사람이 없어요.</p></div>';
      }

      var giftBox = document.getElementById('region-gift-box');
      if (giftBox) {
        giftBox.hidden = !UI.giftOpen;
        if (UI.giftOpen && npc) {
          var gifts = G.giftList(state);
          giftBox.className = 'card card--gift';
          giftBox.innerHTML = '<h3 class="card__title">' + esc(npc.name) + '에게 줄 선물</h3>' +
            (gifts.length ? gifts.map(function (g) {
              var it = D.ITEM_MAP[g.id];
              return '<button class="gift-row" data-npcgift="' + g.id + '">' + itemIcon('gift') +
                '<span class="gift-row__body"><b>' + esc(it.name) + ' <em>×' + g.count + '</em></b>' +
                '<span>' + esc(it.desc) + '</span></span>' +
                '<span class="gift-row__go">건네기</span></button>';
            }).join('') : '<p class="hint">선물할 아이템이 없어요. 상점에서 살 수 있어요.</p>') +
            '<button class="btn btn--soft btn--block" id="btn-region-shop" style="margin-top:11px">상점 가기</button>';
        }
      }

      /* v0.7.0 — 모험의 길에만 미니 던전 입구 카드 */
      var dgBox = document.getElementById('region-dungeon');
      if (dgBox) dgBox.innerHTML = (r.id === D.DUNGEON.region) ? UI.dungeonCard(state) : '';

      var foot = document.getElementById('region-foot');
      var btn = document.getElementById('btn-outing-region');
      if (!st.unlocked) {
        foot.textContent = st.need + '이(가) 필요해요';
        btn.disabled = true;
        btn.textContent = '아직 갈 수 없어요';
      } else if (state.gold < st.cost) {
        foot.textContent = '외출 비용 ' + st.cost + ' G가 모자라요';
        btn.disabled = true;
        btn.textContent = '소지금 부족';
      } else if (state.week > 48 * B.totalYears) {
        foot.textContent = '3년이 끝났어요';
        btn.disabled = true;
        btn.textContent = '외출할 수 없어요';
      } else {
        foot.textContent = '이번 주 일정 1칸을 써서 다녀와요 · ' + st.cost + ' G';
        btn.disabled = false;
        btn.textContent = '이 지역으로 외출하기';
      }
    },

    /* ---------------- DUNGEON (v0.7.0) ---------------- */
    dgIcon: function (id, cls) {
      return '<span class="dg-ico ' + (cls || '') + '">' + (DG_ICON[id] || DG_ICON.slime) + '</span>';
    },

    dungeonCard: function (state) {
      var dg = D.DUNGEON;
      var st = G.dungeonStatus(state);
      var status = st.run && !st.run.done ? '이어서 탐험 중 (' + st.run.floor + '층)'
        : st.weekDone ? '이번 주에 다녀왔어요'
          : '지금 들어갈 수 있어요';
      return '<div class="card card--dungeon">' +
        '<div class="dg-card__top">' + UI.dgIcon('golem', 'dg-ico--sm') +
          '<div class="dg-card__who"><b>' + esc(dg.name) + '</b><em>3층 + 심층 2층 · 선택형 턴제 탐험</em></div>' +
        '</div>' +
        '<p class="hint">' + esc(dg.desc) + '</p>' +
        '<div class="event-tags">' +
          '<span class="tag">입장 ' + dg.entry.gold + ' G</span>' +
          '<span class="tag down">피로 +' + dg.entry.fatigue + '</span>' +
          '<span class="tag up">보상 ' + dg.boss.gold[0] + '~' + dg.boss.gold[1] + ' G · 기념품</span>' +
          (st.deepUnlocked ? '<span class="tag up">심층 보상 ' + dg.deepBoss.gold[0] + '~' + dg.deepBoss.gold[1] + ' G</span>' : '') +
        '</div>' +
        '<p class="hint">기록 · 클리어 ' + st.clears + '회 · 최고 ' + (st.best || 0) + '층' +
          (st.deepClears ? ' · 심층 정복 ' + st.deepClears + '회' : '') + ' · ' + status + '</p>' +
        '<p class="hint">' + (st.deepUnlocked ? '심층이 열려 있어요 — 제단을 넘은 뒤 4~5층으로 내려갈 수 있어요.' : '3층을 한 번 정복하면 제단 뒤로 심층 (4~5층)이 열려요.') + '</p>' +
        '<button class="btn btn--soft btn--block" data-dg-open="1">' +
          (st.weekDone ? '유적 보기' : (st.run && !st.run.done ? '이어서 탐험하기' : '유적에 들어가기')) + '</button>' +
        '</div>';
    },

    renderDungeon: function (state) {
      var dg = D.DUNGEON;
      var st = G.dungeonStatus(state);
      var run = st.run;
      var live = !!(run && !run.done);
      var floorNo = run ? run.floor : 1;
      document.getElementById('dg-name').textContent = dg.name;
      document.getElementById('dg-sub').textContent = dg.sub;
      var hero = document.getElementById('dg-img');
      var onAltar = (run && !run.done && (floorNo === 3 || floorNo === 5)) ||
        (run && run.done && (run.result === 'clear' || run.result === 'deepclear'));
      hero.src = onAltar ? dg.altar : dg.hall;
      hero.alt = dg.name + (onAltar ? ' 제단' : ' 회랑');
      document.getElementById('dg-floor-badge').textContent = !run ? '입구'
        : (run.done
          ? (run.result === 'deepclear' ? '심층 정복' : (run.result === 'clear' ? '정복' : '귀환'))
          : (floorNo >= 4 ? dg.deep.label + ' ' + floorNo + '층' : floorNo + '층'));

      var max = run ? run.maxHp : G.dungeonHpMax(state);
      var hp = run ? run.hp : max;
      var pct = max ? Math.max(0, Math.min(100, Math.round((hp / max) * 100))) : 0;
      document.getElementById('dg-hp-num').textContent = hp + ' / ' + max;
      var bar = document.getElementById('dg-hp-bar');
      bar.style.width = pct + '%';
      bar.classList.toggle('is-low', pct <= 34);

      document.getElementById('dg-steps').innerHTML = dg.floors.slice(0, 3).map(function (f, i) {
        var cls = 'dg-step';
        if (run && run.done && (run.result === 'clear' || run.result === 'deepclear')) cls += ' is-done';
        else if (i + 1 < floorNo) cls += ' is-done';
        else if (i + 1 === floorNo) cls += (live ? ' is-now' : (run && run.done ? ' is-last' : ' is-now'));
        return '<span class="' + cls + '"><b>' + f.n + '</b><em>' + esc(f.short || f.name) + '</em></span>';
      }).join('');
      /* v0.8.0 — 심층(4~5층) 줄: 3층 정복 전에는 잠김 */
      var deepEl = document.getElementById('dg-steps-deep');
      if (deepEl) {
        var deepOn = st.deepUnlocked || !!(run && run.deep);
        var deepTag = !deepOn ? '심층 잠김'
          : (run && run.done && run.result === 'deepclear' ? '심층 정복'
            : '심층' + (st.deepClears ? ' ' + st.deepClears + '회' : ''));
        deepEl.innerHTML = '<span class="dg-deep__tag' + (deepOn ? ' is-on' : '') + '">' + esc(deepTag) + '</span>' +
          dg.floors.slice(3).map(function (f) {
            var cls = 'dg-step' + (deepOn ? '' : ' is-locked');
            if (!deepOn) { cls = 'dg-step is-locked'; }
            else if (run && run.done && run.result === 'deepclear') cls += ' is-done';
            else if (run && floorNo > f.n) cls += ' is-done';
            else if (run && floorNo === f.n && !run.done) cls += ' is-now';
            else if (run && floorNo === f.n && run.done) cls += ' is-last';
            return '<span class="' + cls + '"><b>' + f.n + '</b><em>' + esc(f.short || f.name) + '</em></span>';
          }).join('');
      }

      var scene = document.getElementById('dg-scene');

      /* 아직 들어가지 않음 — 안내 */
      if (!run) {
        scene.innerHTML = '<div class="card dg-scene">' +
          '<p class="dg-scene__floor">이정표 아래 · 돌계단</p>' +
          '<h3 class="dg-scene__title">세 층을 지나 제단까지, 그 아래 심층까지</h3>' +
          '<p class="dg-scene__line">' + esc(dg.desc) + '</p>' +
          '<ul class="dg-rules">' +
            '<li>1층은 <b>전투</b>나 <b>보물상자</b>, 2층은 <b>함정</b>이나 전투가 나와요.</li>' +
            '<li>전투에서는 <b>힘껏 벤다 · 견디며 반격 · 주문을 건다</b> 중 하나를 골라요. 잘 맞히면 크게, 실패하면 크게 다쳐요.</li>' +
            '<li>체력·자신감·지능이 높을수록 유리해요. 노아의 기운이 0이 되면 귀환해요.</li>' +
            '<li>3층의 <b>수호 골렘</b>을 이기면 ' + dg.boss.gold[0] + '~' + dg.boss.gold[1] + ' G와 기념품 「' +
              esc(D.ITEM_MAP[dg.boss.gift].name) + '」을 얻어요. 한 주에 한 번.</li>' +
            '<li>3층을 한 번이라도 정복하면 제단 뒤로 <b>심층 (4~5층)</b>이 열려요 — 숨겨진 보물고와 고대 수호자의 홀.</li>' +
          '</ul>' +
          '<p class="dg-deep-note">' + (st.deepUnlocked
            ? '심층이 열려 있어요 · 보상 ' + dg.deepBoss.gold[0] + '~' + dg.deepBoss.gold[1] + ' G · 기념품 「' + esc(D.ITEM_MAP[dg.deepBoss.gift].name) + '」'
            : '심층은 아직 잠겨 있어요 · 3층 정복 ' + st.deepNeed + '회 뒤에 열려요') + '</p>' +
          '<div class="event-tags"><span class="tag">입장 ' + dg.entry.gold + ' G</span>' +
            '<span class="tag down">피로 +' + dg.entry.fatigue + '</span>' +
            '<span class="tag down">스트레스 +' + dg.entry.stress + '</span></div>' +
          (st.weekDone ? '<p class="hint">이번 주에는 이미 다녀왔어요. 다음 주에 다시 올 수 있어요.</p>' : '') +
          (st.runs ? '<p class="hint">지난 기록 · 클리어 ' + st.clears + '회 · 최고 ' + (st.best || 0) + '층</p>' : '') +
          '</div>';
        document.getElementById('dg-log').hidden = true;
        document.getElementById('dg-result').hidden = true;
        var sum0 = document.getElementById('dg-summary');
        if (sum0) { sum0.hidden = true; sum0.innerHTML = ''; }
        var foot0 = document.getElementById('dg-foot');
        var main0 = document.getElementById('btn-dg-main');
        var leave0 = document.getElementById('btn-dg-leave');
        leave0.hidden = true;
        main0.hidden = false;
        if (!st.unlocked) {
          foot0.textContent = st.need + '이(가) 필요해요';
          main0.disabled = true; main0.textContent = '아직 갈 수 없어요';
        } else if (st.weekDone) {
          foot0.textContent = '이번 주 유적은 끝났어요 · 다음 주에 다시';
          main0.disabled = true; main0.textContent = '이번 주 완료';
        } else if (state.gold < dg.entry.gold) {
          foot0.textContent = '입장료 ' + dg.entry.gold + ' G가 모자라요';
          main0.disabled = true; main0.textContent = '소지금 부족';
        } else {
          foot0.textContent = '입장 ' + dg.entry.gold + ' G · 피로 +' + dg.entry.fatigue + ' · 한 주에 한 번';
          main0.disabled = false; main0.textContent = '유적에 들어가기';
        }
        return;
      }

      /* 진행 중 — 사건 카드 */
      if (live) {
        var enc = run.enc || {};
        var html = '<div class="card dg-scene">' +
          '<p class="dg-scene__floor">' + (floorNo >= 4 ? '심층 ' : '') + floorNo + '층 · ' + esc(enc.name || G.dungeonFloor(floorNo).name) + '</p>';
        if (enc.kind === 'gate') {
          html += '<div class="dg-gate"><span class="dg-gate__tag">심층의 문</span>' +
            '<p class="dg-gate__line">' + esc(enc.line || '') + '</p>' +
            '<p class="dg-gate__hint">내려가면 4층 보물고 → 5층 고대 수호자 · 기운 ' + run.hp + ' / ' + run.maxHp +
              ' · 피로가 높으면 돌아가는 편이 안전해요.</p></div>';
        }
        if (enc.enemy) {
          html += '<div class="dg-enemy">' + UI.dgIcon(enc.enemy.icon, enc.enemy.boss ? 'dg-ico--boss' : '') +
            '<div class="dg-enemy__who"><b>' + esc(enc.enemy.name) + (enc.enemy.boss ? ' <em>보스</em>' : '') + '</b>' +
              '<div class="dg-enemy__bar"><i style="width:' + Math.round(enc.enemy.hp / enc.enemy.maxHp * 100) + '%"></i></div>' +
              '<span>' + enc.enemy.hp + ' / ' + enc.enemy.maxHp + ' · 턴 ' + (run.turn || 1) + '</span></div></div>';
        }
        if (enc.kind !== 'gate') html += '<p class="dg-scene__line">' + esc(enc.line || '') + '</p>';
        /* 방금 일어난 일 2줄 — 버튼을 누른 뒤 바로 보이게 */
        var flash = (run.log || []).filter(function (l) { return l.kind !== 'stage' && l.kind !== 'sys'; }).slice(-2);
        if (flash.length && enc.kind !== 'gate') {
          html += '<div class="dg-flash">' + flash.map(function (l) {
            return '<p class="dg-log__line is-' + esc(l.kind) + '">' + esc(l.text) + '</p>';
          }).join('') + '</div>';
        }
        var acts = [];
        if (enc.kind === 'battle' || enc.kind === 'boss') acts = D.DUNGEON.acts;
        else if (enc.kind === 'treasure') acts = D.DUNGEON.treasure.acts;
        else if (enc.kind === 'vault') acts = D.DUNGEON.vault.acts;
        else if (enc.kind === 'altar') acts = D.DUNGEON.altarEvent.acts;
        else if (enc.kind === 'gate') acts = D.DUNGEON.gate.acts;
        else acts = D.DUNGEON.trap.acts;
        html += '<div class="dg-acts">' + acts.map(function (a, i) {
          var sub = '';
          if (a.stat) {
            var sv = Math.round(state.stats[a.stat] || 0);
            var hc = Math.max(0.35, Math.min(0.97, a.hit + (sv - 35) / 400));
            sub = statName(a.stat) + ' ' + sv + ' · 명중 ' + Math.round(hc * 100) + '%';
          } else if (a.check) {
            var sv2 = Math.round(state.stats[a.check] || 0);
            var pc = Math.round(Math.max(0.25, Math.min(0.92, 0.5 + (sv2 - a.dc) / 100)) * 100);
            sub = a.risk + ' · ' + statName(a.check) + ' ' + sv2 + ' · 성공 ' + pc + '%';
          } else {
            sub = a.risk || '';
          }
          return '<button class="dg-act" data-dg-act="' + a.id + '"' + (enc.kind === 'gate' && a.id === 'descend' ? ' data-deep="1"' : '') + '>' +
            '<b>' + (i + 1) + '. ' + esc(a.name) + '</b><span>' + esc(a.desc || sub) + '</span>' +
            (a.desc ? '<em>' + esc(sub) + '</em>' : '') + '</button>';
        }).join('') + '</div></div>';
        scene.innerHTML = html;

        var logEl = document.getElementById('dg-log');
        var recent = (run.log || []).slice(-6);
        logEl.hidden = false;
        logEl.innerHTML = recent.map(function (l) {
          return '<p class="dg-log__line is-' + esc(l.kind) + '">' + esc(l.text) + '</p>';
        }).join('');

        document.getElementById('dg-result').hidden = true;
        var sumLive = document.getElementById('dg-summary');
        if (sumLive) { sumLive.hidden = true; sumLive.innerHTML = ''; }
        document.getElementById('dg-foot').textContent = '기운 ' + hp + ' / ' + max + ' · ' + floorNo + '층 · 주운 골드 ' + (run.gold || 0) + ' G';
        var main1 = document.getElementById('btn-dg-main');
        var leave1 = document.getElementById('btn-dg-leave');
        main1.hidden = true;
        leave1.hidden = false;
        leave1.disabled = false;
        leave1.textContent = '유적에서 나가기';
        return;
      }

      /* 끝난 탐험 — 보상 요약 카드(v0.7.3) + 결과 */
      scene.innerHTML = '';
      document.getElementById('dg-log').hidden = true;
      UI.renderDungeonSummary(state, run, st);
      var resultEl = document.getElementById('dg-result');
      resultEl.hidden = false;
      var deepDone = run.result === 'deepclear';
      var title = deepDone ? '고대 수호자까지 넘었다'
        : run.result === 'clear' ? '봉인된 제단을 넘었다'
          : run.result === 'defeat' ? '무릎을 꿇고 돌아왔다' : '중간에 돌아 나왔다';
      var tone = (run.result === 'clear' || deepDone) ? 'is-clear' : (run.result === 'defeat' ? 'is-lose' : '');
      var drops = (run.drops || []).map(function (id) { return D.ITEM_MAP[id] ? D.ITEM_MAP[id].name : id; });
      resultEl.className = 'card card--comment dg-result ' + tone;
      resultEl.innerHTML = '<p class="comment-label">탐험 결과</p>' +
        '<p class="comment-text">' + esc(title) + '</p>' +
        '<div class="event-tags">' +
          '<span class="tag ' + ((run.gold || 0) > 0 ? 'up' : '') + '">주운 골드 ' + (run.gold || 0) + ' G</span>' +
          '<span class="tag">도달 ' + (deepDone || run.result === 'clear' ? (deepDone ? 5 : 3) : Math.max(1, run.floor)) + '층</span>' +
          (drops.length ? '<span class="tag up">' + esc(drops.join(' · ')) + '</span>' : '') +
          (run.result === 'defeat' ? '<span class="tag down">피로 +10 · 스트레스 +8</span>' : '') +
        '</div>' +
        '<p class="hint">' + (deepDone
          ? '심층 첫 정복이면 추억 앨범에 따로 남아요. 다음에는 더 깊은 길이 나올지도 몰라요.'
          : (run.result === 'clear'
            ? '다음 주에 다시 들어가면 제단 뒤로 심층 (4~5층)이 열려 있을 거예요. 기록은 결말 도감·추억 앨범에도 남아요.'
            : '노아가 무사히 돌아왔어요. 다음에는 조금 더 준비해서 들어가요.')) + '</p>';
      document.getElementById('dg-foot').textContent = '클리어 ' + st.clears + '회' +
        (st.deepClears ? ' · 심층 ' + st.deepClears + '회' : '') + ' · 최고 ' + (st.best || 0) + '층';
      var main2 = document.getElementById('btn-dg-main');
      var leave2 = document.getElementById('btn-dg-leave');
      main2.hidden = true;
      leave2.hidden = false;
      leave2.disabled = false;
      leave2.textContent = '모험의 길로 돌아가기';
    },

    /* v0.7.3 — 유적 보상 요약: 획득 골드 · 스탯 · 첫 정복 여부 */
    renderDungeonSummary: function (state, run, st) {
      var box = document.getElementById('dg-summary');
      if (!box || !run) return null;
      var deep = run.result === 'deepclear';
      var clear = run.result === 'clear' || deep;
      var gains = [];
      D.STATS.forEach(function (s) {
        var v = run.statGain ? run.statGain[s.key] : 0;
        if (v && Math.abs(v) >= 0.1) gains.push({ name: s.name, v: v });
      });
      var clearsN = typeof run.clearsAfter === 'number' ? run.clearsAfter : st.clears;
      var deepN = typeof run.deepClearsAfter === 'number' ? run.deepClearsAfter : (st.deepClears || 0);
      var gold = run.gold || 0;
      var net = typeof run.goldNet === 'number' ? run.goldNet : gold - (run.entryGold || 0);
      var badge = deep ? (run.deepFirst ? '심층 첫 정복' : '심층 ' + deepN + '번째 정복')
        : clear ? (run.firstClear ? '첫 정복' : clearsN + '번째 정복')
          : (run.result === 'defeat' ? '귀환' : '중간 귀환');
      box.hidden = false;
      box.className = 'dg-summary' + (deep ? ' is-deep' : '') + (clear ? ' is-clear' : ' is-return');
      box.innerHTML =
        '<div class="card dg-summary__card">' +
          '<div class="dg-summary__head">' +
            '<span class="dg-summary__badge">' + esc(badge) + '</span>' +
            '<b>' + esc(D.DUNGEON.name) + '</b>' +
            '<em>' + (deep ? '5층 · 고대 수호자의 홀' : clear ? '3층 · 봉인된 제단' : '도달 ' + Math.max(1, run.floor) + '층') + '</em>' +
          '</div>' +
          '<div class="dg-summary__stats">' +
            '<div><span>획득 골드</span><b class="is-gold">' + (gold ? '+' + gold + ' G' : '0 G') + '</b></div>' +
            '<div><span>입장료 제외</span><b' + (net < 0 ? ' class="is-minus"' : '') + '>' + (net > 0 ? '+' : '') + net + ' G</b></div>' +
            '<div><span>' + (deep ? '심층 정복 기록' : '정복 기록') + '</span><b>' + (deep ? deepN + '회' : (clear ? clearsN + '회' : (st.clears || 0) + '회')) + '</b></div>' +
          '</div>' +
          '<p class="dg-summary__label">이번 탐험 스탯</p>' +
          '<div class="event-tags">' + (gains.length ? gains.map(function (g) {
            var good = (g.name === '피로' || g.name === '스트레스') ? g.v < 0 : g.v > 0;
            return '<span class="tag ' + (good ? 'up' : 'down') + '">' + esc(g.name) + ' ' + (g.v > 0 ? '+' : '') + n1(g.v) + '</span>';
          }).join('') : '<span class="tag">능력치 변화 없음</span>') + '</div>' +
          (clear ? '<p class="dg-summary__foot">' + (deep
            ? (run.deepFirst ? '처음으로 심층까지 정복했어요. 추억 앨범에 새 기록이 남았어요.' : '심층을 또 넘었어요. 수호자의 홀이 조금씩 익숙해져요.')
            : (run.firstClear ? '처음으로 유적을 정복했어요. 결말 도감·추억 앨범에 남았어요.' : '또 한 번 제단을 넘었어요. 기록이 하나 더 쌓였어요.')) + '</p>' : '') +
        '</div>';
      return { clear: clear, deep: deep, firstClear: !!run.firstClear, deepFirst: !!run.deepFirst, gold: gold, net: net, gains: gains };
    },

    /* ---------------- EVENT (v0.3) ---------------- */
    eventKind: 'event',

    renderEvent: function (ev, kind, npc) {
      UI.eventKind = kind || 'event';
      var face = document.getElementById('event-face');
      if (face) {
        if (npc && npc.img) { face.src = npc.img; face.hidden = false; }
        else { face.hidden = true; }
      }
      document.getElementById('event-kicker').textContent = kind === 'npc' ? ((npc && npc.name) || '') + '의 이야기' : '마을에서 생긴 일';
      document.getElementById('event-title').textContent = ev.title;
      document.getElementById('event-text').textContent = ev.text;
      document.getElementById('event-choices').innerHTML = ev.choices.map(function (c, i) {
        return '<button class="event-choice" data-choice="' + i + '"><span>' + esc(c.label) + '</span><i>›</i></button>';
      }).join('');
      document.getElementById('event-choices').hidden = false;
      document.getElementById('event-outcome').hidden = true;
      document.getElementById('btn-event-next').hidden = true;
      var en = document.getElementById('event-note');
      if (en) en.hidden = false;
    },

    renderEventOutcome: function (r) {
      document.getElementById('event-choices').hidden = true;
      var box = document.getElementById('event-outcome');
      box.hidden = false;
      document.getElementById('event-outcome-text').textContent = r.result || '';
      document.getElementById('event-tags').innerHTML = UI.effectTags(r.effects);
      document.getElementById('btn-event-next').hidden = false;
      document.getElementById('btn-event-next').textContent = r.finalLabel || '계속';
      var en = document.getElementById('event-note');
      if (en) en.hidden = true;
    },

    /* ---------------- FESTIVAL (v0.3) ---------------- */
    renderFestival: function (state, festId) {
      var f = null;
      D.FESTIVALS.forEach(function (x) { if (x.id === festId) f = x; });
      var dueNow = G.festivalDue(state);
      // 이번 주에 열리는 축제가 있으면 그 축제를 보여 준다
      if (dueNow && (!f || f.id !== dueNow.id)) f = dueNow;
      if (!f) f = dueNow || D.FESTIVALS[0];
      UI.fest = f.id;
      var st = G.festivalStatus(state, f);
      document.getElementById('fest-title').textContent = f.name;
      document.getElementById('fest-sub').textContent = f.sub;
      document.getElementById('fest-img').src = f.img;
      document.getElementById('fest-season').textContent = f.season;
      document.getElementById('fest-desc').textContent = f.desc;
      document.getElementById('fest-judge').textContent = statName(f.stat);
      var rewards = [];
      Object.keys(f.ranks).forEach(function (k) {
        rewards.push(k + ' ' + f.ranks[k].gold + ' G·평판+' + f.ranks[k].rep);
      });
      document.getElementById('fest-info').innerHTML = '판정 능력치 <b>' + statName(f.stat) + ' ' + Math.round(state.stats[f.stat]) + '</b> · ' +
        '참가비 ' + st.cost + ' G · 일정 1칸<br>보상 ' + rewards.join(' / ') + ' · 기념품 ' + (D.ITEM_MAP[f.souvenir] ? D.ITEM_MAP[f.souvenir].name : '') +
        '<br>미니게임 <b>' + esc(f.mgName || '축제 미니게임') + '</b>';
      var mgt = document.getElementById('mg-title');
      if (mgt) mgt.textContent = f.mgName || '축제 미니게임';
      var mgh = document.getElementById('mg-how');
      if (mgh) mgh.textContent = f.mgHow || '';
      document.getElementById('fest-game').hidden = true;
      document.getElementById('fest-result').hidden = true;
      var btn = document.getElementById('btn-fest-start');
      if (st.done) {
        btn.textContent = '이번 해 축제는 이미 참가했어요 (' + st.rank + ' 등급)';
        btn.disabled = true;
      } else if (!st.active) {
        var due = G.festivalDue(state);
        btn.textContent = due ? '이번 주는 ' + due.name + ' 주간이에요' : '아직 축제 주간이 아니에요';
        btn.disabled = true;
      } else if (state.gold < st.cost) {
        btn.textContent = '참가비 ' + st.cost + ' G가 부족해요';
        btn.disabled = true;
      } else {
        btn.textContent = '축제 참가하기 · ' + st.cost + ' G';
        btn.disabled = false;
      }
    },

    renderFestResult: function (state, res) {
      var fe = res.festival;
      document.getElementById('fest-game').hidden = true;
      document.getElementById('fest-result').hidden = false;
      document.getElementById('fest-rank-text').textContent =
        fe.rank + ' 등급 · ' + fe.score + '점 (' + fe.statName + ' ' + fe.statValue + ' / ' + (fe.mgName || '미니게임') + ' ' + fe.accuracy + '%) · ' +
        (fe.rank === 'S' ? '심사위원들이 모두 일어났어요.' : fe.rank === 'A' ? '사람들이 노아의 이름을 외쳤어요.' :
         fe.rank === 'B' ? '박수가 오래 이어졌어요.' : fe.rank === 'C' ? '조금 아쉬웠지만 즐거웠어요.' : '다음엔 더 잘할 수 있어요.');
      var tags = [];
      if (fe.gains.gold) tags.push('<span class="tag up">소지금 +' + fe.gains.gold + ' G</span>');
      if (fe.gains.reputation) tags.push('<span class="tag up">평판 +' + fe.gains.reputation + '</span>');
      if (fe.item) tags.push('<span class="tag up">기념품 · ' + esc(fe.item.name) + '</span>');
      var cur = (state.week - 1) % 48 + 1;
      var next = null;
      D.FESTIVALS.forEach(function (x) { if (x.week > cur && (!next || x.week < next.week)) next = x; });
      if (!next) next = D.FESTIVALS[0];
      var nm = Math.floor((next.week - 1) / 4) + 1;
      var nw = ((next.week - 1) % 4) + 1;
      document.getElementById('fest-rewards').innerHTML = tags.join('') +
        '<p class="hint">축제는 해마다 같은 주에 열려요. 다음 축제는 ' + next.name + ' · ' + nm + '월 ' + nw + '주예요.</p>';
      var btn = document.getElementById('btn-fest-start');
      btn.disabled = false;
      btn.textContent = '다음 주로';
    },

    /* ---------------- TOURNAMENT (v0.6) ----------------
       축제와 같은 화면(#screen-festival)과 미니게임 엔진을 재사용한다.
    ------------------------------------------------------- */
    renderTournament: function (state, tourId) {
      var t = G.tournamentById(tourId) || G.tournamentDue(state) || D.TOURNAMENTS[0];
      UI.tourId = t.id;
      var st = G.tournamentStatus(state, t);
      document.getElementById('fest-title').textContent = t.name;
      document.getElementById('fest-sub').textContent = t.sub;
      document.getElementById('fest-img').src = t.img;
      document.getElementById('fest-season').textContent = '전국';
      document.getElementById('fest-desc').textContent = t.desc;
      document.getElementById('fest-judge').textContent = t.stats.map(statName).join(' · ');
      var rewards = t.prizes.map(function (p, i) {
        return (i + 1) + '위 ' + p.gold + ' G' + (p.rep ? '·평판+' + p.rep : '');
      }).join(' / ');
      var reqTxt = (t.req && t.req.stats)
        ? Object.keys(t.req.stats).map(function (k) { return statName(k) + ' ' + t.req.stats[k]; }).join(' · ')
        : '없음';
      var rivalTxt = (t.rivals || []).map(function (r) { return esc(r.name); }).join(', ');
      document.getElementById('fest-info').innerHTML =
        '판정 능력치 <b>' + t.stats.map(function (k) { return statName(k) + ' ' + Math.round(state.stats[k]); }).join(' · ') + '</b> · ' +
        '참가비 ' + st.cost + ' G · 일정 1칸<br>참가 조건 <b>' + esc(reqTxt) + '</b>' +
        (st.unlocked ? '' : ' <span class="tag lock">미달</span>') +
        '<br>보상 ' + rewards + ' · 트로피 ' + (D.ITEM_MAP[t.trophy] ? esc(D.ITEM_MAP[t.trophy].name) : '') +
        '<br>경쟁자 ' + rivalTxt +
        '<br>미니게임 <b>' + esc(t.mgName || '대회 미니게임') + '</b>';
      var mgt = document.getElementById('mg-title');
      if (mgt) mgt.textContent = t.mgName || '대회 미니게임';
      var mgh = document.getElementById('mg-how');
      if (mgh) mgh.textContent = t.mgHow || '';
      document.getElementById('fest-game').hidden = true;
      document.getElementById('fest-result').hidden = true;
      var btn = document.getElementById('btn-fest-start');
      if (st.done) {
        btn.textContent = '참가 완료 · ' + st.result.rank + '위 (' + st.result.score + '점)';
        btn.disabled = true;
      } else if (!st.active) {
        btn.textContent = '지금은 이 대회 주간이 아니에요';
        btn.disabled = true;
      } else if (!st.unlocked) {
        btn.textContent = '참가 조건 미달 · ' + st.need + ' 필요';
        btn.disabled = true;
      } else if (state.gold < st.cost) {
        btn.textContent = '참가비 ' + st.cost + ' G가 부족해요';
        btn.disabled = true;
      } else {
        btn.textContent = '대회 참가하기 · ' + st.cost + ' G';
        btn.disabled = false;
      }
    },

    renderTourResult: function (state, res) {
      var te = res.tournament;
      document.getElementById('fest-game').hidden = true;
      document.getElementById('fest-result').hidden = false;
      var statTxt = te.statNames.map(function (n, i) { return n + ' ' + te.statValues[i]; }).join(' · ');
      var comment = te.rank === 1 ? '전국 1위! 박수가 오래 이어졌어요.'
        : te.rank === 2 ? '전국 2위! 아주 값진 성적이에요.' : '전국 3위! 다음 무대가 기대돼요.';
      var rivalTxt = (te.rivals || []).map(function (r) { return r.name + ' ' + r.score + '점'; }).join(' · ');
      document.getElementById('fest-rank-text').textContent =
        te.rank + '위 · ' + te.score + '점 (' + statTxt + ' / ' + (te.mgName || '미니게임') + ' ' + te.accuracy + '%) · ' +
        comment + (rivalTxt ? ' · 경쟁자 ' + rivalTxt : '');
      var tags = [];
      if (te.gains.gold) tags.push('<span class="tag up">상금 +' + te.gains.gold + ' G</span>');
      if (te.gains.reputation) tags.push('<span class="tag up">평판 +' + te.gains.reputation + '</span>');
      if (te.item) tags.push('<span class="tag up">트로피 · ' + esc(te.item.name) + '</span>');
      if (te.winLine) tags.push('<p class="hint">' + esc(te.winLine) + '</p>');
      document.getElementById('fest-rewards').innerHTML = tags.join('') +
        '<p class="hint">전국 대회는 3년 중 한 번씩 열려요.</p>';
      var btn = document.getElementById('btn-fest-start');
      btn.disabled = false;
      btn.textContent = '다음 주로';
    },

    /* ---------------- SETTINGS ---------------- */
    init: function () {
      var f = document.getElementById('fact-living');
      if (f) f.textContent = '매달 ' + B.livingCost + ' G (해마다 +' + B.livingStep + ')';
    },
    renderSettings: function (state, settings) {
      $('#vol-bgm').value = settings.bgm;
      $('#vol-sfx').value = settings.sfx;
      $('#vol-bgm-val').textContent = settings.bgm;
      $('#vol-sfx-val').textContent = settings.sfx;
      $('#opt-vibrate').checked = !!settings.vibrate;
      UI.renderSlots(state);
      UI.renderBackupLast();
      $('#settings-version').textContent = global.NM_STORE.GAME_VERSION;
      $('#save-version').textContent = global.NM_STORE.SAVE_VERSION;
      /* v0.5.2 — 지금 흐르는 배경음악 / v0.7.2 — 미리 듣기 */
      var bgmNow = document.getElementById('bgm-now');
      var au = global.NM_AUDIO;
      if (bgmNow) {
        var season = state ? G.dateOf(state.week).season : '봄';
        if (au && au.previewKey && au.THEMES && au.THEMES[au.previewKey]) {
          bgmNow.textContent = '지금 미리 듣는 곡: ' + au.THEMES[au.previewKey].name +
            ' · 정지하면 원래 배경음악으로 돌아가요';
        } else {
          bgmNow.textContent = (au && au.themeLabel ? '지금 배경음악: ' + au.themeLabel() : '지금 배경음악: 봄의 방') +
            ' · 홈은 ' + season + ' 곡으로 바뀌어요';
        }
      }
      UI.renderBgmPreview(settings);
      var collEl = document.getElementById('settings-coll');
      if (collEl) {
        var sum = UI.archiveSummary();
        collEl.textContent = '결말 ' + sum.endings + ' / ' + sum.total + ' · 모은 기억 ' + sum.album + '장 · 클리어 ' + sum.clears + '회';
      }
    },

    /* ---------------- 저장 슬롯 3개 (v0.9.7) ---------------- */
    renderSlots: function (state) {
      var wrap = document.getElementById('slot-list');
      if (!wrap || !global.NM_STORE || !global.NM_STORE.slotInfo) return;
      var hasState = !!state;
      var n = global.NM_STORE.SLOT_COUNT || 3;
      var html = '';
      for (var i = 0; i < n; i++) {
        var info = global.NM_STORE.slotInfo(i);
        var no = i + 1;
        var head = '<div class="slot-card__head">' +
            '<span class="slot-card__no">슬롯 ' + no + '</span>' +
            (info
              ? '<span class="slot-card__at">' + esc(formatSlotTime(info.at) || '저장 시각 없음') + '</span>'
              : '<span class="slot-card__state">비어 있음</span>') +
          '</div>';
        var saveDisabled = hasState ? '' : ' disabled';
        if (!info) {
          html += '<section class="slot-card is-empty" data-slot="' + no + '" data-empty="true" aria-label="슬롯 ' + no + ' · 비어 있음">' +
            head +
            '<p class="slot-card__empty">아직 저장한 기록이 없어요.</p>' +
            '<div class="slot-card__acts">' +
              '<button class="slot-btn slot-btn--save" type="button" data-slot-save="' + no + '"' + saveDisabled + '>저장</button>' +
              '<button class="slot-btn" type="button" data-slot-load="' + no + '" disabled>불러오기</button>' +
              '<button class="slot-btn slot-btn--del" type="button" data-slot-delete="' + no + '" disabled>삭제</button>' +
            '</div>' +
          '</section>';
          continue;
        }
        var statsHtml = (info.topStats || []).map(function (s) {
          return '<span class="slot-stat"><em>' + esc(s.name) + '</em><b>' + Math.round(s.value) + '</b></span>';
        }).join('<i class="slot-dot" aria-hidden="true">·</i>');
        var titleHtml = info.title
          ? '<span class="slot-card__title">칭호 · ' + esc((info.title.icon || '') + ' ' + info.title.name) + '</span>'
          : '';
        /* v0.9.11 — 슬롯 이름(최대 12자). 이름을 붙이지 않으면 진행 세이브의 노아 이름을 그대로 보여 준다 */
        var custom = info.slotName || null;
        var slotMain = '<div class="slot-card__main">' +
          '<div class="slot-card__titlewrap">' +
            '<b class="slot-card__name"' + (custom ? ' title="' + esc(custom) + '"' : '') + '>' + esc(custom || info.name) + '</b>' +
            (custom ? '<span class="slot-card__charname" title="진행 세이브의 이름">' + esc(info.name) + '</span>' : '') +
            '<span class="slot-card__date">' + esc(slotDateText(info)) + '</span>' +
          '</div>' +
          '<button class="slot-card__rename" type="button" data-slot-rename="' + no + '" aria-label="슬롯 ' + no + ' 이름 ' + (custom ? '바꾸기' : '붙이기') + '">✎ 이름</button>' +
        '</div>';
        html += '<section class="slot-card" data-slot="' + no + '" data-empty="false" aria-label="슬롯 ' + no + ' · 저장됨">' +
          head + slotMain +
          '<div class="slot-card__stats" aria-label="성장 능력치 상위 3개">' + statsHtml + '</div>' +
          '<div class="slot-card__meta">' +
            '<span class="slot-card__gold"><i class="coin" aria-hidden="true"></i><b>' + info.gold + '</b> G</span>' +
            titleHtml +
          '</div>' +
          '<div class="slot-card__acts">' +
            '<button class="slot-btn slot-btn--save" type="button" data-slot-save="' + no + '"' + saveDisabled + '>저장</button>' +
            '<button class="slot-btn" type="button" data-slot-load="' + no + '">불러오기</button>' +
            '<button class="slot-btn slot-btn--del" type="button" data-slot-delete="' + no + '">삭제</button>' +
          '</div>' +
        '</section>';
      }
      wrap.innerHTML = html;
      var note = document.getElementById('slot-note');
      if (note) note.hidden = hasState;
    },
    slotModal: null,
    slotSummaryHtml: function (info) {
      if (!info) return '';
      var timeTxt = formatSlotTime(info.at);
      var custom = info.slotName || null;
      return '<div class="modal__summary" data-modal-summary="' + info.index + '">' +
        '<b>' + esc(custom || info.name) + '</b>' +
        '<span>' + esc((custom ? info.name + ' · ' : '') + slotDateText(info)) + '</span>' +
        '<span>' + esc(timeTxt ? timeTxt + ' 저장' : '저장 시각 없음') + '</span>' +
        '</div>';
    },
    openSlotConfirm: function (kind, info, current) {
      var no = info ? info.index : 0;
      var sum = UI.slotSummaryHtml(info);
      var nowHtml = current
        ? '<p class="modal__now">지금 진행 · ' + esc(current.name) + ' · ' + esc(slotDateText(current)) + '</p>'
        : '';
      var title = '', text = '', label = '확인', danger = false;
      if (kind === 'save') {
        title = '슬롯 ' + no + ' 덮어쓰기';
        text = '<p class="modal__text">이 슬롯에 있던 기록을 지금 진행으로 덮어써요. 되돌릴 수 없어요.</p>' + nowHtml;
        label = '덮어쓰기';
      } else if (kind === 'load') {
        title = '슬롯 ' + no + ' 불러오기';
        text = current
          ? '<p class="modal__text">지금 진행 중인 기록은 불러온 기록으로 바뀌어요. 남겨 두고 싶으면 먼저 다른 슬롯에 저장해 주세요.</p>' + nowHtml
          : '<p class="modal__text">이 슬롯의 기록으로 바로 이어서 시작해요.</p>';
        label = '불러오기';
      } else {
        title = '슬롯 ' + no + ' 삭제';
        text = '<p class="modal__text">이 슬롯의 저장만 지워요. 엔딩 도감·추억 앨범은 그대로 남아요.</p>';
        label = '삭제';
        danger = true;
      }
      return UI.openSlotModal({
        kind: kind, slot: no - 1, tag: '저장 슬롯 ' + no, title: title,
        html: sum + text, confirmLabel: label, danger: danger
      });
    },
    openSlotModal: function (opts) {
      var el = document.getElementById('slot-modal');
      if (!el || !opts) return null;
      UI.slotModal = {
        kind: opts.kind, slot: opts.slot, confirmLabel: opts.confirmLabel || '확인',
        returnFocus: (typeof document !== 'undefined' && document.activeElement) || null
      };
      var tag = document.getElementById('slot-modal-tag');
      var title = document.getElementById('slot-modal-title');
      var body = document.getElementById('slot-modal-body');
      var ok = document.getElementById('slot-modal-ok');
      var cancel = document.getElementById('slot-modal-cancel');
      if (tag) tag.textContent = opts.tag || '저장 슬롯';
      if (title) title.textContent = opts.title || '';
      if (body) body.innerHTML = opts.html || '';
      if (ok) {
        ok.textContent = UI.slotModal.confirmLabel;
        ok.className = 'btn ' + (opts.danger ? 'btn--danger' : 'btn--primary');
      }
      el.hidden = false;
      el.setAttribute('data-kind', opts.kind || '');
      el.setAttribute('data-slot', String((opts.slot || 0) + 1));
      if (cancel && cancel.focus) { try { cancel.focus({ preventScroll: true }); } catch (err) {} }
      return UI.slotModalInfo();
    },
    closeSlotModal: function () {
      var el = document.getElementById('slot-modal');
      var m = UI.slotModal;
      if (!el || el.hidden) { UI.slotModal = null; return false; }
      el.hidden = true;
      el.removeAttribute('data-kind');
      el.removeAttribute('data-slot');
      UI.slotModal = null;
      if (m && m.returnFocus && document.contains(m.returnFocus) && m.returnFocus.focus) {
        try { m.returnFocus.focus({ preventScroll: true }); } catch (err) {}
      }
      return true;
    },
    slotModalOpen: function () {
      var el = document.getElementById('slot-modal');
      return !!(el && !el.hidden);
    },
    slotModalInfo: function () {
      var el = document.getElementById('slot-modal');
      if (!el || el.hidden || !UI.slotModal) return null;
      return {
        kind: UI.slotModal.kind,
        slot: UI.slotModal.slot + 1,
        tag: document.getElementById('slot-modal-tag').textContent,
        title: document.getElementById('slot-modal-title').textContent,
        text: document.getElementById('slot-modal-body').textContent,
        confirmLabel: document.getElementById('slot-modal-ok').textContent,
        danger: document.getElementById('slot-modal-ok').classList.contains('btn--danger'),
        summary: document.querySelector('#slot-modal-body .modal__summary') ? document.querySelector('#slot-modal-body .modal__summary').textContent : ''
      };
    },

    /* v0.9.11 — 저장 슬롯 이름 모달 (#slot-rename-modal) — v0.9.10 프리셋 이름 변경 모달과 같은 결 */
    slotRename: null,
    openSlotRenameModal: function (slotNo, info) {
      var el = document.getElementById('slot-rename-modal');
      if (!el || !info) return null;
      var custom = info.slotName || null;
      var input = document.getElementById('slot-rename-input');
      var tag = document.getElementById('slot-rename-tag');
      var title = document.getElementById('slot-rename-title');
      var summary = document.getElementById('slot-rename-summary');
      var desc = document.getElementById('slot-rename-desc');
      var clearBtn = document.getElementById('slot-rename-clear');
      UI.slotRename = {
        slot: info.index,
        returnFocus: (typeof document !== 'undefined' && document.activeElement) || null
      };
      var timeTxt = formatSlotTime(info.at);
      if (tag) tag.textContent = '저장 슬롯 ' + info.index;
      if (title) title.textContent = custom ? ('「' + custom + '」 이름 바꾸기') : ('슬롯 ' + info.index + ' 이름 붙이기');
      if (summary) {
        summary.innerHTML = '<b>' + esc(custom || info.name) + '</b>' +
          '<span>' + esc((custom ? info.name + ' · ' : '') + slotDateText(info)) + '</span>' +
          '<span>' + esc(timeTxt ? timeTxt + ' 저장' : '저장 시각 없음') + '</span>';
      }
      if (input) {
        var max = (global.NM_STORE && global.NM_STORE.SLOT_NAME_MAX) || 12;
        input.value = custom || '';
        input.setAttribute('maxlength', String(max));
        input.placeholder = '슬롯 이름 (최대 ' + max + '자)';
      }
      if (desc) desc.textContent = '빈 이름은 저장할 수 없어요. ' + ((global.NM_STORE && global.NM_STORE.SLOT_NAME_MAX) || 12) +
        '자까지 정리하고, 이름을 지우면 원래 이름(' + info.name + ')으로 돌아가요.';
      if (clearBtn) clearBtn.hidden = !custom;
      UI.setSlotRenameError('');
      el.hidden = false;
      el.setAttribute('data-slot', String(info.index));
      if (input && input.focus) {
        try { input.focus({ preventScroll: true }); input.select(); } catch (err) {}
      }
      return UI.slotRenameModalInfo();
    },
    closeSlotRenameModal: function () {
      var el = document.getElementById('slot-rename-modal');
      var m = UI.slotRename;
      if (!el || el.hidden) { UI.slotRename = null; return false; }
      el.hidden = true;
      el.removeAttribute('data-slot');
      UI.slotRename = null;
      UI.setSlotRenameError('');
      if (m && m.returnFocus && document.contains(m.returnFocus) && m.returnFocus.focus) {
        try { m.returnFocus.focus({ preventScroll: true }); } catch (err) {}
      }
      return true;
    },
    slotRenameModalOpen: function () {
      var el = document.getElementById('slot-rename-modal');
      return !!(el && !el.hidden);
    },
    setSlotRenameError: function (msg) {
      var e = document.getElementById('slot-rename-error');
      var input = document.getElementById('slot-rename-input');
      if (e) { e.textContent = msg || ''; e.hidden = !msg; }
      if (input) {
        if (msg) input.setAttribute('aria-invalid', 'true');
        else input.removeAttribute('aria-invalid');
      }
      return msg || '';
    },
    slotRenameModalInfo: function () {
      var el = document.getElementById('slot-rename-modal');
      if (!el || el.hidden || !UI.slotRename) return null;
      var input = document.getElementById('slot-rename-input');
      var err = document.getElementById('slot-rename-error');
      var sum = document.getElementById('slot-rename-summary');
      var clearBtn = document.getElementById('slot-rename-clear');
      return {
        slot: UI.slotRename.slot,
        tag: document.getElementById('slot-rename-tag').textContent,
        title: document.getElementById('slot-rename-title').textContent,
        summary: sum ? sum.textContent : '',
        inputValue: input ? input.value : '',
        maxLength: input ? parseInt(input.getAttribute('maxlength'), 10) : 0,
        error: (err && !err.hidden) ? err.textContent : '',
        okLabel: document.getElementById('slot-rename-ok').textContent,
        clearVisible: !!(clearBtn && !clearBtn.hidden),
        clearLabel: clearBtn ? clearBtn.textContent : ''
      };
    },

    /* v0.9.11 — 전체 기록 백업 모달 (#backup-modal) — 확인 → 결과 요약 */
    backupModal: null,
    openBackupModal: function (opts) {
      var el = document.getElementById('backup-modal');
      if (!el || !opts) return null;
      var isResult = opts.mode === 'result';
      UI.backupModal = {
        mode: isResult ? 'result' : 'confirm',
        kind: opts.kind || 'full',
        returnFocus: (typeof document !== 'undefined' && document.activeElement) || null
      };
      var tag = document.getElementById('backup-modal-tag');
      var title = document.getElementById('backup-modal-title');
      var body = document.getElementById('backup-modal-body');
      var desc = document.getElementById('backup-modal-desc');
      var acts = document.getElementById('backup-modal-acts');
      var resActs = document.getElementById('backup-modal-result-acts');
      var ok = document.getElementById('backup-modal-ok');
      var cancel = document.getElementById('backup-modal-cancel');
      if (tag) tag.textContent = opts.tag || (isResult ? '복원 완료' : '전체 백업');
      if (title) title.textContent = opts.title || '';
      if (body) body.innerHTML = opts.html || '';
      if (desc) { desc.textContent = opts.desc || ''; desc.hidden = !opts.desc; }
      if (acts) acts.hidden = isResult;
      if (resActs) resActs.hidden = !isResult;
      if (ok) {
        ok.textContent = opts.confirmLabel || '복원';
        ok.className = 'btn ' + (opts.danger ? 'btn--danger' : 'btn--primary');
      }
      el.hidden = false;
      el.setAttribute('data-mode', UI.backupModal.mode);
      el.setAttribute('data-kind', UI.backupModal.kind);
      var focusEl = isResult ? document.getElementById('backup-modal-close') : cancel;
      if (focusEl && focusEl.focus) { try { focusEl.focus({ preventScroll: true }); } catch (err) {} }
      var panel = el.querySelector('.modal__panel');
      if (panel) panel.scrollTop = 0;
      return UI.backupModalInfo();
    },
    closeBackupModal: function () {
      var el = document.getElementById('backup-modal');
      var m = UI.backupModal;
      if (!el || el.hidden) { UI.backupModal = null; return false; }
      el.hidden = true;
      el.removeAttribute('data-mode');
      el.removeAttribute('data-kind');
      UI.backupModal = null;
      if (m && m.mode === 'confirm' && m.returnFocus && document.contains(m.returnFocus) && m.returnFocus.focus) {
        try { m.returnFocus.focus({ preventScroll: true }); } catch (err) {}
      }
      return true;
    },
    backupModalOpen: function () {
      var el = document.getElementById('backup-modal');
      return !!(el && !el.hidden);
    },
    backupModalInfo: function () {
      var el = document.getElementById('backup-modal');
      if (!el || el.hidden || !UI.backupModal) return null;
      var body = document.getElementById('backup-modal-body');
      var panel = el.querySelector('.modal__panel');
      var ok = document.getElementById('backup-modal-ok');
      var cancel = document.getElementById('backup-modal-cancel');
      var close = document.getElementById('backup-modal-close');
      var visBtns = [];
      [ok, cancel, close].forEach(function (b) {
        if (!b) return;
        var wrap = b.closest('.modal__acts');
        if (wrap && wrap.hidden) return;
        visBtns.push({ id: b.id, text: b.textContent.trim(), hidden: b.hidden });
      });
      return {
        mode: UI.backupModal.mode,
        kind: UI.backupModal.kind,
        tag: document.getElementById('backup-modal-tag').textContent,
        title: document.getElementById('backup-modal-title').textContent,
        body: body ? body.textContent : '',
        desc: document.getElementById('backup-modal-desc').textContent,
        okLabel: ok ? ok.textContent : '',
        buttons: visBtns.map(function (b) { return b.text; }),
        rows: body ? Array.prototype.map.call(body.querySelectorAll('.backup-list li'), function (li) {
          var em = li.querySelector('em'), b = li.querySelector('b'), sp = li.querySelector('span');
          return { k: em ? em.textContent : '', v: b ? b.textContent : '', sub: sp ? sp.textContent : '' };
        }) : []
      };
    },
    /* 백업 요약 목록 HTML — 확인 모달·결과 요약 공용 (모든 값은 esc로 감싼다) */
    backupRowsHtml: function (model) {
      if (!model) return '';
      var rows = [];
      function row(label, value, sub) {
        rows.push('<li><em>' + esc(label) + '</em><b>' + esc(value) + '</b>' +
          (sub ? '<span>' + esc(sub) + '</span>' : '') + '</li>');
      }
      if (model.progress) {
        var subParts = [model.progress.date];
        if (model.progress.loop >= 2) subParts.unshift(model.progress.loop + '회차');
        if (model.dreamPin) subParts.push('꿈 보드 「' + model.dreamPin + '」');
        if (model.bonds) subParts.push('인연 수첩 ' + model.bonds.met + ' / ' + model.bonds.total + '명');
        row('진행 세이브', model.progress.name + ' · ' + model.progress.week + '주차', subParts.join(' · '));
      } else {
        row('진행 세이브', '없음', '이 백업에는 진행 중인 게임이 없어요.');
      }
      if (!model.progressOnly) {
        row('엔딩 도감', '발견 ' + model.endings + ' / ' + model.endingsTotal + '종 · 클리어 ' + model.clears + '회');
        row('추억 앨범', model.album + '장');
        row('업적', model.achievements + ' / ' + model.achievementsTotal + '개',
          model.title ? ('표시 칭호 · ' + (model.title.icon ? model.title.icon + ' ' : '') + model.title.name) : '표시 중인 칭호 없음');
        if (model.progress) {
          row('노아의 일기', model.diary + '편');
          row('성장 기록', model.growth + '주');
          row('꾸미기 프리셋', '코디 ' + model.outfitPresets + '개 · 방 ' + model.roomPresets + '개');
        }
        row('계획 프리셋', model.planPresets + '개');
        var slotSub = model.slots.map(function (s) {
          return '슬롯 ' + s.no + (s.custom ? ' 「' + s.custom + '」 (' + s.charName + ', ' + s.week + '주차)' : ' (' + s.charName + ', ' + s.week + '주차)');
        }).join(' / ');
        rows.push('<li><em>세이브 슬롯</em><b>' + esc(model.slots.length ? model.slots.length + '개' : '없음') + '</b>' +
          (slotSub ? '<span>' + esc(slotSub) + '</span>' : '') + '</li>');
        if (model.settings) {
          row('설정', '배경음악 ' + model.settings.bgm + ' · 효과음 ' + model.settings.sfx +
            (model.settings.vibrate ? ' · 진동 켬' : ' · 진동 끔'));
        }
      }
      return '<ul class="backup-list">' + rows.join('') + '</ul>';
    },
    /* 확인·결과 모달 본문 조립 */
    backupBodyHtml: function (opts) {
      opts = opts || {};
      var parts = [];
      if (opts.fileTitle) {
        parts.push('<div class="backup-file"><b>' + esc(opts.fileTitle) + '</b>' +
          (opts.fileSub ? '<span>' + esc(opts.fileSub) + '</span>' : '') + '</div>');
      }
      if (opts.lead) parts.push('<p class="backup-result-lead">' + esc(opts.lead) + '</p>');
      parts.push(UI.backupRowsHtml(opts.model));
      (opts.notes || []).forEach(function (n) {
        parts.push('<p class="' + (n.cls || 'backup-warn') + '">' + esc(n.text) + '</p>');
      });
      return parts.join('');
    },

    /* v0.7.2 — WebAudio 7곡 미리 듣기 목록 */
    renderBgmPreview: function (settings) {
      var listEl = document.getElementById('bgm-preview-list');
      var stopBtn = document.getElementById('btn-bgm-stop');
      var stateEl = document.getElementById('bgm-preview-state');
      var au = global.NM_AUDIO;
      if (!listEl || !au || !au.THEMES) return;
      var ORDER = ['spring', 'summer', 'autumn', 'winter', 'trip', 'festival', 'ending'];
      var USE = {
        spring: '홈 · 봄', summer: '홈 · 여름', autumn: '홈 · 가을', winter: '홈 · 겨울',
        trip: '지도 · 지역 외출', festival: '축제 · 대회', ending: '졸업'
      };
      listEl.innerHTML = ORDER.map(function (k) {
        var t = au.THEMES[k];
        if (!t) return '';
        var on = au.previewKey === k;
        return '<button class="bgm-row' + (on ? ' is-on' : '') + '" type="button" data-bgm-preview="' + k + '"' +
          ' aria-label="' + esc(t.name + ' 미리 듣기') + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
          '<span class="bgm-row__play" aria-hidden="true">' + (on ? '■' : '▶') + '</span>' +
          '<span class="bgm-row__body"><b>' + esc(t.name) + '</b><em>' + esc(USE[k] || '') + '</em></span>' +
          (on ? '<span class="bgm-row__on">재생 중</span>' : '') +
          '</button>';
      }).join('');
      if (stopBtn) stopBtn.disabled = !au.previewKey;
      if (stateEl) stateEl.textContent = au.previewKey ? '재생 중 · 1곡' : '7곡';
      var hint = document.getElementById('bgm-preview-hint');
      if (hint) hint.hidden = !(settings && settings.bgm === 0);
    },

    /* ---------------- ENDING ---------------- */
    /* v0.9.26 — 결말 화면 「이번 3년의 기록」의 「연차별 요약 보기」 접어 보기.
       기본 접힘(UI.endingRecapOpen = false) · 화면 상태로만 두고 저장하지 않는다(새 저장 필드 0).
       펼치면 1 · 2 · 3년차 각각의 축제 · 대회 · 노아 생일 한 줄 요약을 NM_GAME.recapYear(state, y) 값만으로 만든다
       (threeYearRecap(state).years가 이미 recapYear(state, y) 결과다). */
    endingRecapOpen: false,
    endingYearText: function (yr) {
      if (!yr) return '';
      if (yr.empty) return '아직 기록이 없어요.';
      var parts = [];
      if (yr.festival.total > 0) {
        parts.push('축제 ' + yr.festival.done + '/' + yr.festival.total + ' 참가' +
          (yr.festival.done > 0 && yr.festival.gradeText ? ' (' + yr.festival.gradeText + ')' : ''));
      }
      if (yr.tournament.total > 0) {
        parts.push('대회 ' + yr.tournament.done + '/' + yr.tournament.total + ' 참가' +
          (yr.tournament.done > 0 && yr.tournament.rankText ? ' (' + yr.tournament.rankText + ')' : ''));
      }
      if (yr.birthday.state === 'done') parts.push('노아 생일 축하');
      else if (yr.birthday.state === 'missed') parts.push('노아 생일 미축하');
      else if (yr.birthday.state === 'before') parts.push('노아 생일 전');
      return parts.length ? parts.join(' · ') : '아직 기록이 없어요.';
    },
    /* v0.9.27 — 한 줄 요약의 가운데점(` · `)이 다음 줄 첫 글자로 떨어지지 않게
       점 앞 공백까지 한 덩어리(.ending-yrecap-keep, white-space:nowrap)로 묶는다. textContent는 그대로다. */
    endingYearTextHtml: function (text) {
      return esc(String(text == null ? '' : text)).split(' · ').join('<span class="ending-yrecap-keep"> ·</span> ');
    },
    /* v0.9.28 — 결말 「연차별 요약」 1·2·3년차 줄을 44px↑ <button>으로 만들어(ending-yrecap-item > button.ending-yrecap-row),
       누르면 결말 화면을 닫지 않고 그 해 회고 읽기 전용 시트(#year-recap-sheet · UI.openYearRecap)를 연다.
       버튼에는 data-ending-recap-go="연차" · aria-haspopup="dialog" · aria-controls="year-recap-sheet" ·
       aria-label="N년차 회고 자세히 보기 · 한 줄 요약"이 붙고 오른쪽에 ›(.ending-yrecap-row__chev)를 둔다.
       li의 data-ending-yrecap · data-ending-yrecap-records · data-ending-yrecap-empty와 안쪽 textContent는 그대로다. */
    endingYearRecapHtml: function (state) {
      var r = state ? G.threeYearRecap(state) : null;
      if (!r) return '';
      return r.years.map(function (yr) {
        var cls = 'ending-yrecap-row' + (yr.sofar ? ' is-now' : '') + (yr.empty ? ' is-empty' : '');
        var text = UI.endingYearText(yr);
        return '<li class="ending-yrecap-item" data-ending-yrecap="' + yr.year + '" ' +
          'data-ending-yrecap-records="' + yr.records + '" data-ending-yrecap-empty="' + (yr.empty ? '1' : '0') + '">' +
          '<button class="' + cls + '" type="button" data-ending-recap-go="' + yr.year + '" ' +
            'data-ending-recap-records="' + yr.records + '" aria-haspopup="dialog" aria-controls="year-recap-sheet" ' +
            'aria-label="' + esc(yr.year + '년차 회고 자세히 보기 · ' + text) + '">' +
          '<b class="ending-yrecap-row__year">' + yr.year + '년차</b>' +
          '<span class="ending-yrecap-row__text">' + UI.endingYearTextHtml(text) + '</span>' +
          '<span class="ending-yrecap-row__chev" aria-hidden="true">›</span></button></li>';
      }).join('');
    },
    renderEndingYearRecap: function (state) {
      var list = document.getElementById('ending-recap-years-list');
      var r = state ? G.threeYearRecap(state) : null;
      if (list) list.innerHTML = UI.endingYearRecapHtml(state);
      var note = document.getElementById('ending-recap-years-note');
      if (note) {
        note.textContent = r && r.bdayUnknown
          ? '노아 생일은 마지막으로 축하한 해 하나만 기록돼서, 그보다 앞선 해는 생일을 빼고 적었어요. 줄을 누르면 그 해 회고를 더 자세히 볼 수 있어요.'
          : '세이브에 남아 있는 기록으로 1 · 2 · 3년차를 한 줄씩 요약했어요. 줄을 누르면 그 해 회고를 더 자세히 볼 수 있어요.';
      }
      return list ? list.children.length : 0;
    },
    /* 토글 버튼의 aria-expanded · 본문 hidden · 문구(펼쳐 보기 ↔ 접기)를 UI.endingRecapOpen에 맞춘다 */
    syncEndingRecap: function () {
      var open = !!UI.endingRecapOpen;
      var btn = document.getElementById('ending-recap-toggle');
      var box = document.getElementById('ending-recap-years');
      var more = document.getElementById('ending-recap-toggle-more');
      if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (box) box.hidden = !open;
      if (more) more.textContent = open ? '접기' : '펼쳐 보기';
      return open;
    },
    toggleEndingRecap: function (state) {
      UI.endingRecapOpen = !UI.endingRecapOpen;
      if (state) UI.renderEndingYearRecap(state);
      UI.syncEndingRecap();
      return UI.endingRecapOpen;
    },
    renderEnding: function (ending, state) {
      var e = D.ENDINGS[ending.id] || D.ENDINGS.ordinary;
      $('#ending-title').textContent = e.title;
      $('#ending-sub').textContent = e.sub;
      var desc = e.desc;
      if (e.variant) {
        var st = state.stats;
        var arts = st.sense + st.creativity;
        if (e.id === 'ordinary') {
          if (st.intel >= arts && st.intel >= st.social) desc = e.variant.intel;
          else if (arts >= st.social) desc = e.variant.arts;
          else desc = e.variant.social;
        }
      }
      $('#ending-desc').textContent = desc;
      /* v0.5.1 — 졸업 편지 · 가장 가까운 사람의 후기 */
      var letter = G.graduationLetter(state, e.id);
      var lEl = document.getElementById('ending-letter');
      if (lEl) {
        lEl.hidden = false;
        document.getElementById('ending-letter-open').textContent = letter.open;
        document.getElementById('ending-letter-body').innerHTML = letter.body.map(function (t) {
          return '<p>' + esc(t) + '</p>';
        }).join('');
        document.getElementById('ending-letter-sign').textContent = letter.sign;
        lEl.setAttribute('data-group', letter.key);
      }
      var npcBoxEl = document.getElementById('ending-npc');
      if (npcBoxEl) {
        var bestNpc = G.bestNpc(state);
        npcBoxEl.hidden = !bestNpc;
        if (bestNpc) {
          document.getElementById('ending-npc-face').src = bestNpc.npc.img;
          document.getElementById('ending-npc-name').textContent = bestNpc.npc.name + ' · ' + bestNpc.npc.job;
          document.getElementById('ending-npc-aff').textContent = '호감도 ' + bestNpc.aff;
          document.getElementById('ending-npc-line').textContent = bestNpc.line;
        }
      }
      /* v0.9.3 — 1년 뒤 후일담 편지 열기 버튼 · 이번 3년의 기록 요약 */
      var epBtn = document.getElementById('btn-ending-epilogue');
      if (epBtn) {
        epBtn.hidden = !e.epilogue;
        epBtn.setAttribute('data-ending-id', e.id);
        epBtn.textContent = '✉ 1년 뒤 편지 열어보기 →';
      }
      /* v0.9.6 — 결말 카드 저장 버튼(결말 id를 담아 둔다) */
      var endingCardBtn = document.getElementById('btn-ending-card');
      if (endingCardBtn) {
        endingCardBtn.hidden = false;
        endingCardBtn.setAttribute('data-ending-id', e.id);
      }
      UI.endingEpId = e.id;
      var recEl = document.getElementById('ending-record');
      var recList = document.getElementById('ending-record-list');
      var rec = G.graduationRecord(state);
      if (recEl && recList && rec) {
        recEl.hidden = false;
        var recRows = [
          ['title', '달성 칭호', rec.title ? (rec.title.icon + ' ' + rec.title.name) : '아직 칭호 없음'],
          ['topStat', '가장 높은 능력치', rec.topStat ? (rec.topStat.name + ' ' + Math.round(rec.topStat.value)) : '기록 없음'],
          ['bestNpc', '가장 가까운 인연', rec.bestNpc ? (rec.bestNpc.name + ' · 호감도 ' + rec.bestNpc.aff) : '아직 인연 없음'],
          ['dungeon', '유적 최고 층', rec.dungeon && rec.dungeon.floor > 0 ? (rec.dungeon.floor + '층 · ' + rec.dungeon.name) : '아직 탐험 전']
        ];
        recList.innerHTML = recRows.map(function (r) {
          return '<li data-record="' + r[0] + '"><span>' + r[1] + '</span><b>' + esc(r[2]) + '</b></li>';
        }).join('');
      } else if (recEl) {
        recEl.hidden = true;
      }
      /* v0.9.24 — 「이번 3년의 기록」에 3년 참가 요약(축제 등급 분포 · 대회 순위 · 노아 생일 축하)을 더한다.
         목록(#ending-record-list)과 결말 카드 PNG의 4줄은 그대로 두고, 그 아래 요약 줄만 따로 채운다. */
      var recapEl = document.getElementById('ending-recap');
      if (recapEl) {
        var rcap = G.threeYearRecap(state);
        if (rcap) {
          recapEl.hidden = false;
          recapEl.setAttribute('data-recap-fest-done', rcap.totals.festival.done);
          recapEl.setAttribute('data-recap-fest-total', rcap.totals.festival.total);
          recapEl.setAttribute('data-recap-tour-done', rcap.totals.tournament.done);
          recapEl.setAttribute('data-recap-tour-total', rcap.totals.tournament.total);
          recapEl.setAttribute('data-recap-bday-done', rcap.totals.birthday.done);
          recapEl.setAttribute('data-recap-records', rcap.records);
          var recapLine = document.getElementById('ending-recap-line');
          if (recapLine) recapLine.textContent = rcap.endingText;
          var recapSub = document.getElementById('ending-recap-sub');
          if (recapSub) recapSub.textContent = rcap.endingSub;
        } else {
          recapEl.hidden = true;
        }
      }
      /* v0.9.26 — 「3년 참가 요약」 아래의 「연차별 요약 보기」 토글(기본 접힘)과 1·2·3년차 한 줄 요약 목록 */
      var yToggle = document.getElementById('ending-recap-toggle');
      if (yToggle) {
        if (rcap) {
          yToggle.hidden = false;
          UI.renderEndingYearRecap(state);
          UI.syncEndingRecap();
        } else {
          yToggle.hidden = true;
          var yBox = document.getElementById('ending-recap-years');
          if (yBox) yBox.hidden = true;
        }
      }
      var eArt = e.art || e.body;
      $('#ending-body').src = eArt;
      $('#ending-body').alt = e.title + ' — 노아의 결말 일러스트';
      /* v0.6.2 — 결말 일러스트를 배경으로 깔아 결말마다 분위기를 바꾼다 */
      var bgEl = document.querySelector('#screen-ending .ending-bg');
      if (bgEl) bgEl.style.backgroundImage = 'url("' + eArt + '")';
      var rows = [
        ['지능', state.stats.intel], ['체력', state.stats.stamina], ['감성', state.stats.sense], ['창의력', state.stats.creativity],
        ['매력', state.stats.charm], ['사교성', state.stats.social], ['친밀도', state.stats.affection], ['행복도', state.stats.happiness]
      ];
      $('#ending-stats').innerHTML = rows.map(function (r) {
        return '<li><span>' + r[0] + '</span><b>' + Math.round(r[1]) + '</b></li>';
      }).join('') + '<li><span>3년 평가</span><b>' + (ending.grade || '-') + ' 등급</b></li>';
      var noteEl = document.getElementById('ending-note');
      if (noteEl) {
        var sum = UI.archiveSummary();
        noteEl.textContent = '결말 도감 ' + sum.endings + ' / ' + sum.total + ' · 다른 선택은 다른 결말을 만듭니다';
      }
    },

    /* ---------------- 연차 회고 읽기 전용 SHEET (v0.9.28) ----------------
       결말 화면 「연차별 요약」 1·2·3년차 줄(data-ending-recap-go)에서 연다.
       왜 지도 화면으로 보내지 않나: 엔딩 직후 state.week은 145라 지도로 가면 ① 탭바가 잠긴 채 열리고
       ② 지도 뒤로가기(data-go="main")가 끝난 세이브의 홈(4년차 1월 1주)으로 가며 ③ 결말 화면으로 돌아오는
       길이 없어(홈 → 결말 보기 → 결말 선택 → 다시 졸업) 흐름이 끊긴다(실측). 그래서 결말 화면을 그대로 둔 채
       그 위에 시트를 띄워 그 해의 참가 배지와 지난 일정을 읽기 전용으로 보여 준다.
       값은 지도 「3년 회고」 · 「지난 일정」과 같은 기존 계산(threeYearRecap · pastAll)만 읽고 저장하지 않는다.
       고른 연차는 화면 상태 UI.yearRecapYear로만 둔다(새 저장 필드 0). 닫으면 누른 줄(마지막으로 본 연차 줄)로
       포커스를 돌려주고 결말 화면의 스크롤 · 펼침 상태는 건드리지 않는다.
       v0.9.29 — 「지난 일정」 머리 아래에 종류별 필터 칩(전체 · 축제 · 대회 · 생일, 44px↑ · aria-pressed · 개수)을 둔다.
       계산은 지도 「지난 일정」의 G.pastKindCounts · G.pastKindFilterList를 그대로 읽는다. 고른 종류는 화면 상태
       UI.yearRecapKind로만 두고 저장하지 않는다(새 저장 필드 0). 연차 칩을 바꿔도 고른 종류는 유지하고, 시트를
       새로 열 때(openYearRecap) 「전체」로 초기화한다. 종류 때문에 0줄이면 까닭별 빈 안내(이 해에는 지난 대회가 없어요 등)를 적는다.
       v0.9.30 — 종류 칩 아래에 지도 「지난 일정」과 같은 참가 여부 필터 칩(전체 · 참가 완료 · 미참가, 44px↑ · aria-pressed · 개수)을
       둔다. 계산은 G.pastKindFilterList(state, y, kind, filter) · G.pastKindFilterCounts(state, y, kind)를 그대로 읽는다.
       고른 참가 여부는 화면 상태 UI.yearRecapFilter로만 두고 저장하지 않는다(새 저장 필드 0). 종류 생일을 고르면
       지도 규칙대로 참가 여부 칩 줄을 숨기고 안내 한 줄(#year-recap-kind-note)을 둔다(UI.yearRecapFilter 값은 지우지 않아
       다른 종류로 돌아오면 그대로 적용된다). 연차 칩을 바꿔도 종류 · 참가 여부를 유지하고, 시트를 새로 열 때 둘 다
       「전체」로 초기화한다. 참가 여부 때문에 0줄이면 까닭별 빈 안내(#year-recap-filter-empty)를 적는다.
       시트 안 참가 배지(.year-recap-badge)는 v0.9.28의 읽기 전용(div)을 유지한다.
       v0.9.31 — 「지난 일정」 축제 · 대회 줄을 44px↑ <button>(.year-recap-row--go · data-year-recap-detail-go ·
       data-year-recap-detail-id · aria-haspopup="dialog" · aria-controls="year-recap-detail" · aria-expanded)으로 바꿔,
       시트를 떠나지 않고 그 일정의 읽기 전용 상세 시트(#year-recap-detail · UI.openYearRecapDetail)를 연다.
       상세는 기존 기록(state.world.festival['해:id'] 등급 · state.world.tournament[id] 순위/점수/정확도/경쟁자)과
       D.FESTIVALS · D.TOURNAMENTS · D.ITEM_MAP만 읽는다(새 저장 필드 0 · 상태 불변). 닫으면 상세만 닫고 목록 · 필터 ·
       스크롤을 그대로 둔 채 누른 줄로 포커스를 돌려준다. 생일 줄은 보여 줄 기록이 마땅치 않아 div로 남기고 상세를 열지 않는다. */
    yearRecapYear: null,
    yearRecapKind: 'all',
    yearRecapFilter: 'all',
    yearRecapHtml: function (state, year) {
      var r = state ? G.threeYearRecap(state) : null;
      if (!r) return '';
      var y = parseInt(year, 10);
      if (!isFinite(y) || y < 1 || y > B.totalYears) return '';
      var yr = null;
      for (var i = 0; i < r.years.length; i++) if (r.years[i].year === y) yr = r.years[i];
      if (!yr) return '';
      var badges = '';
      if (yr.empty) {
        badges = '<p class="year-recap-empty">아직 기록이 없어요.</p>';
      } else {
        if (yr.festival.total > 0) {
          var fOn = yr.festival.done > 0;
          badges += '<li class="recap-badge-item"><div class="recap-badge recap-badge--fest' + (fOn ? ' is-on' : ' is-off') + ' year-recap-badge" ' +
            'data-year-recap-badge="festival" data-year-recap-badge-done="' + yr.festival.done + '" data-year-recap-badge-total="' + yr.festival.total + '">' +
            '<span class="recap-badge__icon" aria-hidden="true">🎪</span>' +
            '<span class="recap-badge__body"><b>축제 ' + yr.festival.done + '/' + yr.festival.total + ' 참가</b>' +
            '<em>' + esc(fOn ? yr.festival.gradeText : '참가 기록 없음') + '</em></span></div></li>';
        }
        if (yr.tournament.total > 0) {
          var tOn = yr.tournament.done > 0;
          badges += '<li class="recap-badge-item"><div class="recap-badge recap-badge--tour' + (tOn ? ' is-on' : ' is-off') + ' year-recap-badge" ' +
            'data-year-recap-badge="tournament" data-year-recap-badge-done="' + yr.tournament.done + '" data-year-recap-badge-total="' + yr.tournament.total + '">' +
            '<span class="recap-badge__icon" aria-hidden="true">🏆</span>' +
            '<span class="recap-badge__body"><b>대회 ' + yr.tournament.done + '/' + yr.tournament.total + ' 참가</b>' +
            '<em>' + esc(tOn ? yr.tournament.rankText : '참가 기록 없음') + '</em></span></div></li>';
        }
        if (yr.birthday.state !== 'unknown') {
          var bmain = '노아 생일 전';
          if (yr.birthday.state === 'done') bmain = '노아 생일 축하';
          else if (yr.birthday.state === 'missed') bmain = '노아 생일 미축하';
          badges += '<li class="recap-badge-item"><div class="recap-badge recap-badge--bday' + (yr.birthday.done ? ' is-on' : ' is-off') + ' year-recap-badge" ' +
            'data-year-recap-badge="birthday" data-year-recap-badge-state="' + yr.birthday.state + '">' +
            '<span class="recap-badge__icon" aria-hidden="true">🎂</span>' +
            '<span class="recap-badge__body"><b>' + bmain + '</b><em>4월 1주 생일</em></span></div></li>';
        }
        badges = '<ul class="recap-badges year-recap-badges" aria-label="' + y + '년차 참가 배지">' + badges + '</ul>';
      }
      var list = G.pastAll(state, y);
      var kind = G.pastKindKey(UI.yearRecapKind);
      var filter = G.pastFilterKey(UI.yearRecapFilter);
      if (kind === 'birthday') filter = 'all';
      var kcounts = G.pastKindCounts(state, y);
      var fcounts = G.pastKindFilterCounts(state, y, kind);
      var rowsList = G.pastKindFilterList(state, y, kind, filter);
      var kindHtml = '';
      if (list.length) {
        var kdefs = [['all', '전체'], ['festival', '축제'], ['tournament', '대회'], ['birthday', '생일']];
        var kchips = '';
        kdefs.forEach(function (kd) {
          var kk = kd[0], kon = kk === kind, kn = kcounts[kk];
          kchips += '<button class="year-recap-kind' + (kon ? ' is-on' : '') + '" type="button" ' +
            'data-year-recap-kind-pick="' + kk + '" data-year-recap-kind-count="' + kn + '" ' +
            'aria-pressed="' + (kon ? 'true' : 'false') + '" ' +
            'aria-label="' + kd[1] + ' · ' + kn + '개">' + kd[1] + ' ' + kn + '</button>';
        });
        kindHtml = '<div class="year-recap-kinds" id="year-recap-kinds" role="group" aria-label="종류 필터">' + kchips + '</div>';
      }
      var filterHtml = '';
      if (list.length && kind !== 'birthday') {
        var fdefs = [['all', '전체'], ['done', '참가 완료'], ['missed', '미참가']];
        var fchips = '';
        fdefs.forEach(function (fd) {
          var fk = fd[0], fon = fk === filter, fn = fcounts[fk];
          fchips += '<button class="year-recap-filter' + (fon ? ' is-on' : '') + '" type="button" ' +
            'data-year-recap-filter-pick="' + fk + '" data-year-recap-filter-count="' + fn + '" ' +
            'aria-pressed="' + (fon ? 'true' : 'false') + '" ' +
            'aria-label="' + fd[1] + ' · ' + fn + '개">' + fd[1] + ' ' + fn + '</button>';
        });
        filterHtml = '<div class="year-recap-filters" id="year-recap-filters" role="group" aria-label="참가 여부 필터">' + fchips + '</div>';
      }
      var filterNoteHtml = '';
      if (list.length && kind === 'birthday') {
        filterNoteHtml = '<p class="year-recap-filter-note" id="year-recap-kind-note">생일 줄은 참가 기록이 없어 참가 여부 필터 없이 모두 보여 줘요.</p>';
      } else if (list.length && filter !== 'all' && fcounts.birthday > 0) {
        filterNoteHtml = '<p class="year-recap-filter-note" id="year-recap-filter-note">생일 줄은 참가 기록이 없어 참가 완료·미참가 필터에서 빠져요.</p>';
      }
      var rows = rowsList.map(function (it) {
        var sub = it.dateText + (it.kind === 'birthday' && it.sub ? ' · ' + it.sub : '');
        if (it.kind === 'festival' && it.done && it.rank) sub += ' · ' + it.rank + ' 등급';
        if (it.kind === 'tournament' && it.done && it.rank) sub += ' · ' + it.rank + '위';
        var name = it.kind === 'birthday' ? it.name + ' 생일' : it.name;
        var when = '', whenCls = '';
        if (it.done) {
          when = it.doneLabel || '참가 완료';
          whenCls = 'upcoming-when is-done';
        } else if (it.kind !== 'birthday') {
          when = '미참가';
          whenCls = 'upcoming-when is-missed';
        }
        var inner = '<span class="upcoming-badge upcoming-badge--' + it.kind + '">' + it.kindLabel + '</span>' +
          '<span class="upcoming-main"><b>' + esc(name) + '</b><em>' + esc(sub) + '</em></span>' +
          (when ? '<span class="' + whenCls + '">' + esc(when) + '</span>' : '');
        /* v0.9.31 — 축제 · 대회 줄은 44px↑ <button>으로 만들어 시트를 떠나지 않고 읽기 전용 상세(#year-recap-detail ·
           data-year-recap-detail-go)를 연다. 생일 줄은 보여 줄 기록(참가 · 등급 · 얻은 것)이 마땅치 않아 지금처럼
           div로 두고 상세를 열지 않는다. 버튼은 기존 .year-recap-row 클래스 · data 속성 · 글자를 그대로 잇는다. */
        if (it.kind === 'festival' || it.kind === 'tournament') {
          var dAria = name + ' · ' + it.kindLabel + ' · ' + sub + (when ? ' · ' + when : '') + ' · 상세 보기';
          return '<li class="year-recap-item"><button class="year-recap-row year-recap-row--go' + (it.done ? ' is-done' : '') + '" type="button" ' +
            'data-year-recap-detail-go="' + it.kind + '" data-year-recap-detail-id="' + esc(it.id) + '" ' +
            'data-year-recap-kind="' + it.kind + '" data-year-recap-id="' + esc(it.id) + '" ' +
            'data-year-recap-week="' + it.week + '" data-year-recap-done="' + (it.done ? '1' : '0') + '" ' +
            'aria-haspopup="dialog" aria-controls="year-recap-detail" aria-expanded="false" ' +
            'aria-label="' + esc(dAria) + '">' + inner + '</button></li>';
        }
        return '<li class="year-recap-item"><div class="year-recap-row' + (it.done ? ' is-done' : '') + '" ' +
          'data-year-recap-kind="' + it.kind + '" data-year-recap-id="' + esc(it.id) + '" ' +
          'data-year-recap-week="' + it.week + '" data-year-recap-done="' + (it.done ? '1' : '0') + '">' +
          inner + '</div></li>';
      }).join('');
      var kindName = kind === 'festival' ? '축제' : kind === 'tournament' ? '대회' : kind === 'birthday' ? '생일' : '';
      var listHtml;
      if (rowsList.length) {
        listHtml = '<ul class="year-recap-list" id="year-recap-past-list" aria-label="' + y + '년차 지난 일정">' + rows + '</ul>';
      } else if (!list.length) {
        listHtml = '<p class="year-recap-empty">이 해에는 지난 일정이 없어요.</p>';
      } else if (kind !== 'all' && kcounts[kind] === 0) {
        listHtml = '<p class="year-recap-empty" id="year-recap-kind-empty">이 해에는 지난 ' + kindName + (kind === 'birthday' ? '이' : '가') + ' 없어요.</p>';
      } else if (filter === 'done') {
        var doneMsg;
        if (kind === 'all') {
          doneMsg = fcounts.missed > 0
            ? '참가 완료한 축제·대회가 없어요. 「미참가」에서 볼 수 있어요.'
            : '아직 지난 축제·대회가 없어요.';
        } else {
          doneMsg = fcounts.missed > 0
            ? '참가 완료한 ' + kindName + '가 없어요. 「미참가」에서 볼 수 있어요.'
            : '아직 지난 ' + kindName + '가 없어요.';
        }
        listHtml = '<p class="year-recap-empty" id="year-recap-filter-empty">' + doneMsg + '</p>';
      } else if (filter === 'missed') {
        var missedMsg;
        if (kind === 'all') {
          missedMsg = (fcounts.done + fcounts.missed === 0)
            ? '아직 지난 축제·대회가 없어요.'
            : '지난 축제·대회에 모두 참가했어요.';
        } else {
          missedMsg = (fcounts.done + fcounts.missed === 0)
            ? '아직 지난 ' + kindName + '가 없어요.'
            : '지난 ' + kindName + '에 모두 참가했어요.';
        }
        listHtml = '<p class="year-recap-empty" id="year-recap-filter-empty">' + missedMsg + '</p>';
      } else {
        listHtml = '<p class="year-recap-empty">이 해에는 지난 일정이 없어요.</p>';
      }
      var notes = '';
      if (yr.birthday.state === 'unknown') {
        notes += '<p class="year-recap-note" id="year-recap-bday-note">노아 생일은 마지막으로 축하한 해 하나만 기록돼서, 그보다 앞선 해는 생일을 빼고 적었어요.</p>';
      }
      notes += '<p class="year-recap-note">결말 화면에서 여는 읽기 전용 회고예요. 기록은 세이브에 남아 있는 것만 읽고, 지도 화면의 「3년 회고」에서도 같은 기록을 볼 수 있어요.</p>';
      return '<div class="year-recap-sec" data-year-recap-sec="badges">' +
          '<h3 class="year-recap-sec__title">참가 배지<em>' + (yr.sofar ? '지금까지' : y + '년차') + '</em></h3>' + badges + '</div>' +
        '<div class="year-recap-sec" data-year-recap-sec="past">' +
          '<h3 class="year-recap-sec__title">지난 일정<em>' + rowsList.length + '개</em></h3>' + kindHtml + filterHtml + filterNoteHtml + listHtml + '</div>' + notes;
    },
    /* 시트 안(제목 · 한 줄 요약 · 연차 칩 · 본문)을 고른 연차로 채운다. 성공하면 recapYear 값을 돌려준다 */
    renderYearRecap: function (state, year) {
      var r = state ? G.threeYearRecap(state) : null;
      if (!r) return null;
      var y = parseInt(year, 10);
      if (!isFinite(y) || y < 1 || y > B.totalYears) return null;
      var yr = null;
      for (var i = 0; i < r.years.length; i++) if (r.years[i].year === y) yr = r.years[i];
      if (!yr) return null;
      var sheet = document.getElementById('year-recap-sheet');
      if (!sheet) return null;
      var title = document.getElementById('year-recap-title');
      if (title) title.textContent = y + '년차 회고';
      var sub = document.getElementById('year-recap-sub');
      if (sub) sub.textContent = UI.endingYearText(yr);
      var chips = '';
      for (var cy = 1; cy <= B.totalYears; cy++) {
        var on = cy === y;
        chips += '<button class="year-recap-chip' + (on ? ' is-on' : '') + '" type="button" ' +
          'data-year-recap-pick="' + cy + '" aria-pressed="' + (on ? 'true' : 'false') + '" ' +
          'aria-label="' + cy + '년차 회고 보기">' + cy + '년차</button>';
      }
      var chipBox = document.getElementById('year-recap-years');
      if (chipBox) chipBox.innerHTML = chips;
      var body = document.getElementById('year-recap-body');
      var kind = G.pastKindKey(UI.yearRecapKind);
      var filter = G.pastFilterKey(UI.yearRecapFilter);
      if (kind === 'birthday') filter = 'all';
      if (body) { body.innerHTML = UI.yearRecapHtml(state, y); body.scrollTop = 0; }
      sheet.setAttribute('data-year-recap-year', String(y));
      sheet.setAttribute('data-year-recap-records', String(yr.records));
      sheet.setAttribute('data-year-recap-past-count', String(yr.pastCount || 0));
      sheet.setAttribute('data-year-recap-kind', kind);
      sheet.setAttribute('data-year-recap-kind-rows', String(body ? body.querySelectorAll('#year-recap-past-list .year-recap-row').length : 0));
      sheet.setAttribute('data-year-recap-filter', filter);
      sheet.setAttribute('data-year-recap-filter-rows', String(body ? body.querySelectorAll('#year-recap-past-list .year-recap-row').length : 0));
      return yr;
    },
    /* 결말 「연차별 요약」 줄에서 연차 회고 시트 열기: 시트를 보이고 닫기 버튼으로 포커스를 옮긴다.
       state가 없거나 연차가 1~3 밖이면 null을 돌려주고 아무것도 바꾸지 않는다 */
    openYearRecap: function (state, year) {
      if (!state) return null;
      var y = parseInt(year, 10);
      if (!isFinite(y) || y < 1 || y > B.totalYears) return null;
      var sheet = document.getElementById('year-recap-sheet');
      if (!sheet) return null;
      UI.yearRecapKind = 'all';   /* v0.9.29 — 시트를 새로 열 때는 종류 필터 「전체」로 초기화 */
      UI.yearRecapFilter = 'all'; /* v0.9.30 — 참가 여부 필터도 「전체」로 초기화 */
      UI.closeYearRecapDetailSilent(); /* v0.9.31 — 상세가 열린 채 다시 열면 상세도 닫는다 */
      var yr = UI.renderYearRecap(state, y);
      if (!yr) return null;
      UI.yearRecapYear = y;
      sheet.hidden = false;
      var closeBtn = sheet.querySelector('.sheet__close');
      if (closeBtn && closeBtn.focus) { try { closeBtn.focus({ preventScroll: true }); } catch (e) {} }
      return {
        ok: true, year: y, title: y + '년차 회고', summary: UI.endingYearText(yr),
        records: yr.records, pastCount: yr.pastCount || 0, empty: !!yr.empty,
        badgeCount: sheet.querySelectorAll('#year-recap-body .year-recap-badge').length,
        rowCount: sheet.querySelectorAll('#year-recap-body .year-recap-row').length,
        kind: UI.yearRecapKind,
        kindChipCount: sheet.querySelectorAll('#year-recap-kinds .year-recap-kind').length,
        kindRows: sheet.querySelectorAll('#year-recap-past-list .year-recap-row').length,
        filter: UI.yearRecapFilter,
        filterChipCount: sheet.querySelectorAll('#year-recap-filters .year-recap-filter').length,
        filterRows: sheet.querySelectorAll('#year-recap-past-list .year-recap-row').length,
        closeFocused: !!(closeBtn && document.activeElement === closeBtn),
        endingCurrent: UI.current === 'ending', open: UI.yearRecapIsOpen()
      };
    },
    /* 시트가 열린 채 다른 연차 칩을 누를 때: 본문만 다시 채우고 누른 칩으로 포커스를 옮긴다 */
    pickYearRecapYear: function (state, year) {
      if (!state) return null;
      var y = parseInt(year, 10);
      if (!isFinite(y) || y < 1 || y > B.totalYears) return null;
      var yr = UI.renderYearRecap(state, y);
      if (!yr) return null;
      UI.yearRecapYear = y;
      var chip = document.querySelector('#year-recap-years [data-year-recap-pick="' + y + '"]');
      if (chip && chip.focus) { try { chip.focus({ preventScroll: true }); } catch (e) {} }
      var sheet = document.getElementById('year-recap-sheet');
      return {
        ok: true, year: y, title: y + '년차 회고', summary: UI.endingYearText(yr),
        records: yr.records, pastCount: yr.pastCount || 0, empty: !!yr.empty,
        badgeCount: sheet ? sheet.querySelectorAll('#year-recap-body .year-recap-badge').length : 0,
        rowCount: sheet ? sheet.querySelectorAll('#year-recap-body .year-recap-row').length : 0,
        kind: UI.yearRecapKind,
        kindRows: sheet ? sheet.querySelectorAll('#year-recap-past-list .year-recap-row').length : 0,
        filter: UI.yearRecapFilter,
        filterRows: sheet ? sheet.querySelectorAll('#year-recap-past-list .year-recap-row').length : 0,
        chipFocused: !!(chip && document.activeElement === chip), open: UI.yearRecapIsOpen()
      };
    },
    /* v0.9.29 — 연차 회고 시트 안 종류별 필터 칩 선택: 화면 상태 UI.yearRecapKind만 바꾸고
       #year-recap-body만 다시 그린다(저장 안 함). 보던 스크롤 위치는 그대로 두고 누른 종류 칩으로 포커스를 옮긴다.
       시트가 닫혀 있거나 연차가 없으면 null. 잘못된 종류 값은 'all'로 맞춘다. */
    pickYearRecapKind: function (state, kind) {
      if (!state) return null;
      var y = parseInt(UI.yearRecapYear, 10);
      if (!isFinite(y) || y < 1 || y > B.totalYears) return null;
      var sheet = document.getElementById('year-recap-sheet');
      var body = document.getElementById('year-recap-body');
      if (!sheet || !body || sheet.hidden) return null;
      var k = G.pastKindKey(kind);
      UI.yearRecapKind = k;
      var st = body.scrollTop;
      body.innerHTML = UI.yearRecapHtml(state, y);
      body.scrollTop = st;
      var rows = body.querySelectorAll('#year-recap-past-list .year-recap-row').length;
      sheet.setAttribute('data-year-recap-kind', k);
      sheet.setAttribute('data-year-recap-kind-rows', String(rows));
      var fEff = G.pastFilterKey(UI.yearRecapFilter);
      if (k === 'birthday') fEff = 'all';
      sheet.setAttribute('data-year-recap-filter', fEff);
      sheet.setAttribute('data-year-recap-filter-rows', String(rows));
      var chip = document.querySelector('#year-recap-kinds [data-year-recap-kind-pick="' + k + '"]');
      if (chip && chip.focus) { try { chip.focus({ preventScroll: true }); } catch (e) {} }
      var emptyEl = body.querySelector('#year-recap-kind-empty') || body.querySelector('#year-recap-filter-empty');
      return {
        ok: true, year: y, kind: k, rows: rows,
        filter: UI.yearRecapFilter,
        emptyText: emptyEl ? emptyEl.textContent : '',
        kindChipFocused: !!(chip && document.activeElement === chip), open: UI.yearRecapIsOpen()
      };
    },
    /* v0.9.30 — 연차 회고 시트 안 참가 여부 필터 칩 선택: 화면 상태 UI.yearRecapFilter만 바꾸고
       #year-recap-body만 다시 그린다(저장 안 함). 보던 스크롤 위치는 그대로 두고 누른 필터 칩으로 포커스를 옮긴다.
       시트가 닫혀 있거나 연차가 없으면 null. 잘못된 값은 'all'로 맞춘다. */
    pickYearRecapFilter: function (state, filter) {
      if (!state) return null;
      var y = parseInt(UI.yearRecapYear, 10);
      if (!isFinite(y) || y < 1 || y > B.totalYears) return null;
      var sheet = document.getElementById('year-recap-sheet');
      var body = document.getElementById('year-recap-body');
      if (!sheet || !body || sheet.hidden) return null;
      var f = G.pastFilterKey(filter);
      UI.yearRecapFilter = f;
      var st = body.scrollTop;
      body.innerHTML = UI.yearRecapHtml(state, y);
      body.scrollTop = st;
      var rows = body.querySelectorAll('#year-recap-past-list .year-recap-row').length;
      var kind = G.pastKindKey(UI.yearRecapKind);
      var fEff = kind === 'birthday' ? 'all' : f;
      sheet.setAttribute('data-year-recap-kind', kind);
      sheet.setAttribute('data-year-recap-kind-rows', String(rows));
      sheet.setAttribute('data-year-recap-filter', fEff);
      sheet.setAttribute('data-year-recap-filter-rows', String(rows));
      var chip = document.querySelector('#year-recap-filters [data-year-recap-filter-pick="' + f + '"]');
      if (chip && chip.focus) { try { chip.focus({ preventScroll: true }); } catch (e) {} }
      var emptyEl = body.querySelector('#year-recap-filter-empty') || body.querySelector('#year-recap-kind-empty');
      return {
        ok: true, year: y, filter: f, kind: kind, rows: rows,
        emptyText: emptyEl ? emptyEl.textContent : '',
        filterChipFocused: !!(chip && document.activeElement === chip), open: UI.yearRecapIsOpen()
      };
    },
    /* v0.9.31 — 「지난 일정」 축제 · 대회 줄의 읽기 전용 상세 데이터.
       state.world.festival['해:id'](등급) · state.world.tournament[id](순위 · 점수 · 정확도 · 경쟁자)와
       D.FESTIVALS · D.TOURNAMENTS · D.ITEM_MAP만 읽는다. 새 저장 필드 0 · 상태를 바꾸지 않는다.
       축제 등급별 보상(f.ranks[등급], 기념품은 C · D를 뺀 등급)과 대회 상금 · 평판(t.prizes[순위-1]) · 트로피(1위)는
       참가 때 실제로 지급한 규칙 그대로다. 생일 줄 · 없는 일정 · 잘못된 입력은 null을 돌려준다. */
    yearRecapDetailData: function (state, year, kind, id) {
      if (!state) return null;
      if (kind !== 'festival' && kind !== 'tournament') return null;
      var y = parseInt(year, 10);
      if (!isFinite(y) || y < 1 || y > B.totalYears) return null;
      var list = G.pastAll(state, y);
      var it = null;
      for (var i = 0; i < list.length; i++) {
        if (list[i].kind === kind && list[i].id === id) { it = list[i]; break; }
      }
      if (!it) return null;
      var wobj = state.world || {};
      var weekInYear = ((it.week - 1) % 48) + 1;
      var monthText = it.dateText.replace(/^\d+년차\s*/, '');
      var d = {
        kind: kind, id: id, name: it.name, kindLabel: it.kindLabel, sub: it.sub || '',
        year: y, week: it.week, weekInYear: weekInYear, dateText: it.dateText,
        done: !!it.done, gains: [], rows: [], rank: null,
        /* v0.9.32 — 지도에서 연 상세 바닥의 「관련 화면 보기」 버튼이 쓸 기존 이동 정보(pastAll의 go · target · goLabel) */
        navGo: it.go || '', navTarget: it.target || '', navLabel: it.goLabel || ''
      };
      d.rows.push({ key: 'year', label: '연차', value: y + '년차' });
      d.rows.push({ key: 'week', label: '주차', value: weekInYear + '주차 (' + monthText + ')' });
      if (kind === 'festival') {
        var f = null;
        D.FESTIVALS.forEach(function (x) { if (x.id === id) f = x; });
        if (!f) return null;
        d.type = 'festival';
        d.info = f.sub + (f.season ? ' · ' + f.season : '');
        var rec = (wobj.festival || {})[y + ':' + id] || null;
        if (rec) {
          d.done = true;
          d.rank = rec;
          var rw = (f.ranks && f.ranks[rec]) ? f.ranks[rec] : null;
          if (rw) {
            if (rw.gold) d.gains.push({ key: 'gold', text: '소지금 +' + rw.gold + ' G' });
            if (rw.rep) d.gains.push({ key: 'reputation', text: '평판 +' + rw.rep });
          }
          if (rec !== 'C' && rec !== 'D' && f.souvenir && D.ITEM_MAP[f.souvenir]) {
            d.gains.push({ key: 'item', text: '기념품 · ' + D.ITEM_MAP[f.souvenir].name });
          }
        }
        d.rows.push({ key: 'info', label: '축제', value: d.info });
        d.rows.push({ key: 'done', label: '참가 여부', value: d.done ? '참가 완료' : '미참가' });
        if (d.done) d.rows.push({ key: 'grade', label: '등급', value: d.rank + ' 등급' });
      } else {
        var t = null;
        D.TOURNAMENTS.forEach(function (x) { if (x.id === id) t = x; });
        if (!t) return null;
        d.type = 'tournament';
        d.info = t.sub || '';
        var trec = (wobj.tournament || {})[id] || null;
        if (trec) {
          d.done = true;
          var rk = parseInt(trec.rank, 10);
          d.rank = isFinite(rk) ? rk : null;
          if (typeof trec.score === 'number') d.score = trec.score;
          if (typeof trec.accuracy === 'number') d.accuracy = trec.accuracy;
          if (trec.rivals && trec.rivals.length) {
            d.rivals = trec.rivals.map(function (r) { return { name: r.name, score: r.score }; });
          }
          if (d.rank != null && d.rank >= 1) {
            var pz = (t.prizes && t.prizes[d.rank - 1]) || null;
            if (pz) {
              if (pz.gold) d.gains.push({ key: 'gold', text: '상금 +' + pz.gold + ' G' });
              if (pz.rep) d.gains.push({ key: 'reputation', text: '평판 +' + pz.rep });
            }
            if (d.rank === 1 && t.trophy && D.ITEM_MAP[t.trophy]) {
              d.gains.push({ key: 'item', text: '트로피 · ' + D.ITEM_MAP[t.trophy].name });
            }
          }
        }
        d.rows.push({ key: 'info', label: '대회', value: d.info });
        d.rows.push({ key: 'done', label: '참가 여부', value: d.done ? '참가 완료' : '미참가' });
        if (d.done) {
          if (d.rank != null) d.rows.push({ key: 'rank', label: '순위', value: d.rank + '위' });
          if (d.score != null) d.rows.push({ key: 'score', label: '점수', value: d.score + '점' });
          if (d.accuracy != null) d.rows.push({ key: 'accuracy', label: '미니게임 정확도', value: d.accuracy + '%' });
          if (d.rivals && d.rivals.length) {
            d.rows.push({ key: 'rivals', label: '경쟁자', value: d.rivals.map(function (r) { return r.name + ' ' + r.score + '점'; }).join(' · ') });
          }
        }
      }
      return d;
    },
    /* 상세 본문 HTML: 상태 줄(참가 완료 · A 등급 / 미참가) + 기록 항목(연차 · 주차 · 정보 · 참가 여부 · 등급/순위 …) + 얻은 것.
       미참가는 까닭 한 줄(#year-recap-detail-miss)만 두고 등급 · 얻은 것 항목을 만들지 않는다. */
    yearRecapDetailHtml: function (state, year, kind, id) {
      var d = UI.yearRecapDetailData(state, year, kind, id);
      if (!d) return '';
      var statusTxt = d.done
        ? '참가 완료' + (d.type === 'festival' && d.rank ? ' · ' + d.rank + ' 등급' : '') + (d.type === 'tournament' && d.rank != null ? ' · ' + d.rank + '위' : '')
        : '미참가';
      var rowsHtml = d.rows.map(function (r) {
        return '<div class="year-recap-detail__row" data-year-recap-detail-row="' + r.key + '">' +
          '<dt>' + esc(r.label) + '</dt><dd>' + esc(r.value) + '</dd></div>';
      }).join('');
      var extraHtml;
      if (d.done) {
        var gainsInner = d.gains.length
          ? '<span class="year-recap-detail__gains">' + d.gains.map(function (g) {
              return '<span class="tag up" data-year-recap-detail-gain-item="' + g.key + '">' + esc(g.text) + '</span>';
            }).join('') + '</span>'
          : '기록 없음';
        extraHtml = '<div class="year-recap-detail__row year-recap-detail__gain" data-year-recap-detail-row="gains">' +
          '<dt>얻은 것</dt><dd>' + gainsInner + '</dd></div>';
      } else {
        extraHtml = '<p class="year-recap-detail__miss" id="year-recap-detail-miss">' +
          (d.type === 'festival'
            ? '이 해에는 이 축제에 참가하지 않아 등급과 얻은 것 기록이 없어요.'
            : '이 해에는 이 대회에 참가하지 않아 순위와 얻은 것 기록이 없어요.') + '</p>';
      }
      return '<div class="year-recap-detail__status' + (d.done ? ' is-done' : ' is-missed') + '" id="year-recap-detail-status" ' +
          'data-year-recap-detail-status="' + (d.done ? 'done' : 'missed') + '">' +
          '<span class="upcoming-badge upcoming-badge--' + d.kind + '">' + d.kindLabel + '</span>' +
          '<b>' + esc(statusTxt) + '</b></div>' +
        '<dl class="year-recap-detail__rows">' + rowsHtml + extraHtml + '</dl>' +
        '<p class="year-recap-note">세이브에 남아 있는 기록만 읽어 보여 줘요. 참가 · 등급 · 순위와 얻은 것은 그때 남은 기록 그대로예요.</p>';
    },
    yearRecapDetail: null,
    /* v0.9.34 — 상세의 「이전 / 다음 일정」 이동.
       이동 순서는 상세를 연 출처가 지금 보여 주는 목록의 DOM 순서를 그대로 읽는다(새 계산 함수 0 · 새 저장 필드 0):
         ending = #year-recap-sheet #year-recap-past-list 의 축제 · 대회 줄 (현재 연차 · 종류 · 참가 여부 필터 적용 결과)
         map    = #map-past-list [data-past-detail-go] (현재 연차 · 종류 · 참가 여부 필터 적용 결과)
         recap  = #map-recap #recap-past-list-연차 [data-recap-detail-go] (그 연차의 축제 · 대회 줄)
       생일 줄은 상세가 없어(div · data-…-detail-go 없음) 이동 대상에서 빠진다 — 목록에서 보이는 줄 중 상세를 여는 줄만.
       이동해도 출처 · 연차 · 필터 · 뒤 목록의 스크롤은 그대로이고 상세 본문 스크롤만 맨 위로 돌아간다.
       닫으면 마지막으로 본 일정 줄(이동했다면 이동한 줄, 아니면 누른 줄)로 포커스가 돌아간다.
       위치는 「N번째 / 전체 M개」로 보여 주고 이전 · 다음 버튼의 aria-label에도 담는다. 처음 · 끝에서는 비활성(disabled),
       이동할 줄이 하나뿐이면 막대를 숨긴다. 이동 결과는 #year-recap-detail-live(aria-live=polite)로 알린다. */
    recapDetailTriggers: function (source, year) {
      if (source === 'map') return document.querySelectorAll('#map-past-list [data-past-detail-go]');
      if (source === 'recap') {
        var list = document.getElementById('recap-past-list-' + year);
        return list ? list.querySelectorAll('[data-recap-detail-go]') : [];
      }
      var sheet = document.getElementById('year-recap-sheet');
      return sheet ? sheet.querySelectorAll('#year-recap-past-list [data-year-recap-detail-go]') : [];
    },
    recapDetailSeq: function (source, year, kind, id) {
      var els = UI.recapDetailTriggers(source, year);
      var list = [];
      for (var i = 0; i < els.length; i++) {
        var el = els[i];
        var k = source === 'map' ? el.getAttribute('data-past-detail-go')
          : source === 'recap' ? el.getAttribute('data-recap-detail-go') : el.getAttribute('data-year-recap-detail-go');
        var it = source === 'map' ? el.getAttribute('data-past-detail-id')
          : source === 'recap' ? el.getAttribute('data-recap-detail-id') : el.getAttribute('data-year-recap-detail-id');
        list.push({ kind: k, id: it, el: el });
      }
      var idx = -1;
      for (var j = 0; j < list.length; j++) if (list[j].kind === kind && list[j].id === id) { idx = j; break; }
      return { list: list, idx: idx, total: list.length };
    },
    syncRecapDetailPager: function (state, source, year, kind, id) {
      var seq = UI.recapDetailSeq(source, year, kind, id);
      var pager = document.getElementById('year-recap-detail-pager');
      var prev = document.getElementById('year-recap-detail-prev');
      var next = document.getElementById('year-recap-detail-next');
      var pos = document.getElementById('year-recap-detail-pos');
      var idx = seq.idx, total = seq.total;
      if (!pager || !prev || !next || !pos) return seq;
      if (idx < 0 || total < 2) {
        pager.hidden = true;
        pager.setAttribute('data-year-recap-detail-total', String(total));
        pager.setAttribute('data-year-recap-detail-index', '0');
        prev.disabled = true; next.disabled = true;
        pos.textContent = '';
        prev.setAttribute('aria-label', '이전 일정 없음');
        next.setAttribute('aria-label', '다음 일정 없음');
        return seq;
      }
      pager.hidden = false;
      pager.setAttribute('data-year-recap-detail-total', String(total));
      pager.setAttribute('data-year-recap-detail-index', String(idx + 1));
      pager.setAttribute('aria-label', '지난 일정 이동 · ' + (idx + 1) + '번째 / 전체 ' + total + '개');
      pos.textContent = (idx + 1) + '번째 / 전체 ' + total + '개';
      var tp = seq.list[idx - 1] ? UI.yearRecapDetailData(state, year, seq.list[idx - 1].kind, seq.list[idx - 1].id) : null;
      var tn = seq.list[idx + 1] ? UI.yearRecapDetailData(state, year, seq.list[idx + 1].kind, seq.list[idx + 1].id) : null;
      if (idx > 0) {
        prev.disabled = false;
        prev.setAttribute('aria-label', '이전 일정 · ' + idx + '번째 / 전체 ' + total + '개' + (tp ? ' · ' + tp.name : ''));
      } else {
        prev.disabled = true;
        prev.setAttribute('aria-label', '이전 일정 없음 · 1번째 / 전체 ' + total + '개');
      }
      if (idx < total - 1) {
        next.disabled = false;
        next.setAttribute('aria-label', '다음 일정 · ' + (idx + 2) + '번째 / 전체 ' + total + '개' + (tn ? ' · ' + tn.name : ''));
      } else {
        next.disabled = true;
        next.setAttribute('aria-label', '다음 일정 없음 · ' + total + '번째 / 전체 ' + total + '개');
      }
      return seq;
    },
    /* v0.9.32 — 상세 열기 공용 몸통: 결말 연차 회고 시트(openYearRecapDetail · source 'ending')와
       지도 「지난 일정」(openPastDetail · source 'map')이 같이 쓴다. v0.9.31의 데이터 · 마크업을 그대로 읽는다.
       누른 줄의 aria-expanded를 true로 바꾸고 상세 닫기 버튼으로 포커스를 옮긴다.
       지도에서 연 경우에만 머리 태그를 「지도 · 지난 일정 상세」로 바꾸고 바닥에 관련 화면 이동 버튼
       (#year-recap-detail-nav · data-past-detail-nav = go, data-past-detail-nav-target = target)을 보인다.
       v0.9.33 — 지도 「3년 회고」 연차 카드의 「그 해 지난 일정 보기」 목록에서 연 경우(source 'recap')도
       지도와 같은 태그 · 관련 화면 버튼을 쓰고, 누른 줄은 그 연차(#map-recap [data-recap-detail-year])로 찾는다.
       v0.9.34 — 실제로 채우는 일은 applyRecapDetailCore가 맡고, 열기 · 이동(moveRecapDetail)이 같이 쓴다. */
    openRecapDetailCore: function (state, year, kind, id, source) {
      if (!state) return null;
      var detail = document.getElementById('year-recap-detail');
      if (!detail) return null;
      var y = parseInt(year, 10);
      if (!isFinite(y) || y < 1 || y > B.totalYears) return null;
      return UI.applyRecapDetailCore(state, y, kind, id, source, false, 0);
    },
    applyRecapDetailCore: function (state, y, kind, id, source, moved, dir) {
      var detail = document.getElementById('year-recap-detail');
      if (!detail) return null;
      var d = UI.yearRecapDetailData(state, y, kind, id);
      if (!d) return null;
      if (UI.mapReturn && !(UI.mapReturn.year === y && UI.mapReturn.kind === kind && UI.mapReturn.id === id)) UI.clearMapReturn(true); /* v0.9.35 — 다른 일정 상세를 여는 순간 지난 「마지막으로 본 일정」 표시는 정리한다 (v0.9.36 — 막대에서 같은 일정을 다시 열면 유지) */
      var prev = document.querySelectorAll('#year-recap-sheet #year-recap-past-list [data-year-recap-detail-go][aria-expanded="true"], #map-past-list [data-past-detail-go][aria-expanded="true"], #map-recap [data-recap-detail-go][aria-expanded="true"]');
      for (var i = 0; i < prev.length; i++) prev[i].setAttribute('aria-expanded', 'false');
      UI.yearRecapDetail = { year: y, kind: kind, id: id, source: source };
      var mapLike = (source === 'map' || source === 'recap');
      var tag = document.getElementById('year-recap-detail-tag');
      if (tag) tag.textContent = (source === 'map' || source === 'recap') ? '지도 · 지난 일정 상세' : '연차 회고 · 지난 일정 상세';
      var title = document.getElementById('year-recap-detail-title');
      if (title) title.textContent = d.name;
      var sub = document.getElementById('year-recap-detail-sub');
      if (sub) sub.textContent = d.dateText + ' · ' + d.kindLabel;
      var body = document.getElementById('year-recap-detail-body');
      if (body) { body.innerHTML = UI.yearRecapDetailHtml(state, y, kind, id); body.scrollTop = 0; }
      detail.setAttribute('data-year-recap-detail-year', String(y));
      detail.setAttribute('data-year-recap-detail-kind', kind);
      detail.setAttribute('data-year-recap-detail-id', id);
      detail.setAttribute('data-year-recap-detail-done', d.done ? '1' : '0');
      detail.setAttribute('data-year-recap-detail-source', source);
      var nav = document.getElementById('year-recap-detail-nav');
      if (nav) {
        if (mapLike && d.navGo) {
          nav.hidden = false;
          nav.setAttribute('data-past-detail-nav', d.navGo);
          nav.setAttribute('data-past-detail-nav-target', d.navTarget || '');
          nav.textContent = d.navLabel || '관련 화면 보기';
        } else {
          nav.hidden = true;
          nav.setAttribute('data-past-detail-nav', '');
          nav.setAttribute('data-past-detail-nav-target', '');
          nav.textContent = '관련 화면 보기';
        }
      }
      var trig = null;
      if (source === 'map') {
        trig = document.querySelector('#map-past-list [data-past-detail-go="' + kind + '"][data-past-detail-id="' + id + '"]');
      } else if (source === 'recap') {
        trig = document.querySelector('#map-recap [data-recap-detail-go="' + kind + '"][data-recap-detail-id="' + id + '"][data-recap-detail-year="' + y + '"]');
      } else {
        var sheet = document.getElementById('year-recap-sheet');
        trig = sheet ? sheet.querySelector('#year-recap-past-list [data-year-recap-detail-go="' + kind + '"][data-year-recap-detail-id="' + id + '"]') : null;
      }
      if (trig) trig.setAttribute('aria-expanded', 'true');
      detail.hidden = false;
      var seq = UI.syncRecapDetailPager(state, source, y, kind, id);
      var pager = document.getElementById('year-recap-detail-pager');
      var prevBtn = document.getElementById('year-recap-detail-prev');
      var nextBtn = document.getElementById('year-recap-detail-next');
      var live = document.getElementById('year-recap-detail-live');
      var idx = seq.idx, total = seq.total;
      var posText = (idx >= 0 && total >= 2) ? ((idx + 1) + '번째 / 전체 ' + total + '개') : '';
      var liveText = '';
      if (moved) {
        liveText = (idx >= 0 ? (idx + 1) + '번째 / 전체 ' + total + '개' : '') + ' · ' + d.name + ' · ' + (d.done ? '참가 완료' : '미참가');
        if (live) live.textContent = liveText;
      } else if (live) {
        live.textContent = '';
      }
      var closeBtn = detail.querySelector('.sheet__close');
      var focusEl = closeBtn;
      if (moved) {
        var pressed = (dir < 0) ? prevBtn : nextBtn;
        var other = (dir < 0) ? nextBtn : prevBtn;
        if (pressed && !pressed.disabled) focusEl = pressed;
        else if (other && !other.disabled) focusEl = other;
        else focusEl = closeBtn;
      }
      if (focusEl && focusEl.focus) { try { focusEl.focus({ preventScroll: true }); } catch (e) {} }
      return {
        ok: true, year: y, kind: kind, id: id, done: d.done, source: source,
        title: d.name, sub: d.dateText + ' · ' + d.kindLabel,
        status: d.done ? 'done' : 'missed',
        rowKeys: d.rows.map(function (r) { return r.key; }),
        gains: d.gains.map(function (g) { return g.text; }),
        navLabel: (mapLike && d.navGo) ? (d.navLabel || '') : '',
        navGo: (mapLike && d.navGo) ? d.navGo : '',
        navTarget: (mapLike && d.navGo) ? (d.navTarget || '') : '',
        open: UI.yearRecapDetailIsOpen(),
        triggerExpanded: !!(trig && trig.getAttribute('aria-expanded') === 'true'),
        closeFocused: !!(closeBtn && document.activeElement === closeBtn),
        yearRecapOpen: UI.yearRecapIsOpen(),
        index: (idx >= 0 && total >= 2) ? idx + 1 : 0, total: total,
        posText: posText, liveText: liveText,
        pagerHidden: pager ? pager.hidden : null,
        pagerAria: pager ? (pager.getAttribute('aria-label') || '') : '',
        prevDisabled: prevBtn ? prevBtn.disabled : null,
        nextDisabled: nextBtn ? nextBtn.disabled : null,
        prevAria: prevBtn ? (prevBtn.getAttribute('aria-label') || '') : '',
        nextAria: nextBtn ? (nextBtn.getAttribute('aria-label') || '') : '',
        focusId: document.activeElement ? (document.activeElement.id || '') : ''
      };
    },
    /* v0.9.34 — 상세에서 이전(-1) / 다음(1) 일정으로 이동. 지금 출처 목록의 순서 안에서 한 칸만 옮긴다.
       경계(처음의 이전 · 끝의 다음) · 상세가 닫혀 있음 · 잘못된 입력이면 null을 돌려주고 아무것도 바꾸지 않는다. */
    moveRecapDetail: function (state, dir) {
      if (!state) return null;
      if (!UI.yearRecapDetailIsOpen()) return null;
      var cur = UI.yearRecapDetail;
      if (!cur) return null;
      var step = (parseInt(dir, 10) < 0) ? -1 : 1;
      var seq = UI.recapDetailSeq(cur.source, cur.year, cur.kind, cur.id);
      if (seq.idx < 0) return null;
      var ni = seq.idx + step;
      if (ni < 0 || ni >= seq.total) return null;
      var t = seq.list[ni];
      return UI.applyRecapDetailCore(state, cur.year, t.kind, t.id, cur.source, true, step);
    },
    /* 「지난 일정」 축제 · 대회 줄에서 상세 열기: 연차 회고 시트는 그대로 둔 채 그 위에 #year-recap-detail을 띄운다.
       누른 줄의 aria-expanded를 true로 바꾸고 상세 닫기 버튼으로 포커스를 옮긴다. 시트가 닫혀 있거나 상세를 만들 수 없으면 null. */
    openYearRecapDetail: function (state, kind, id) {
      if (!state) return null;
      var sheet = document.getElementById('year-recap-sheet');
      if (!sheet || sheet.hidden) return null;
      var y = parseInt(UI.yearRecapYear, 10);
      if (!isFinite(y) || y < 1 || y > B.totalYears) return null;
      return UI.openRecapDetailCore(state, y, kind, id, 'ending');
    },
    /* v0.9.32 — 지도 「지난 일정」 목록의 축제 · 대회 줄에서 상세 열기: 같은 #year-recap-detail · 같은 데이터/HTML을 쓴다.
       지도 화면에서 목록이 펼쳐져 있을 때만 열고 고른 연차(UI.pastYear, 없으면 지금 연차)의 기록을 읽는다.
       닫으면 목록 · 연차 · 종류/참가 여부 필터 · 스크롤을 그대로 두고 누른 줄로 포커스를 돌려준다. */
    openPastDetail: function (state, kind, id) {
      if (!state) return null;
      if (UI.current !== 'map') return null;
      var list = document.getElementById('map-past-list');
      if (!list || list.hidden) return null;
      var week = parseInt(state.week, 10) || 1;
      var total = 48 * B.totalYears;
      var curYear = G.dateOf(Math.min(week, total)).year;
      var selYear = parseInt(UI.pastYear, 10);
      if (!isFinite(selYear) || selYear < 1 || selYear > curYear) selYear = curYear;
      return UI.openRecapDetailCore(state, selYear, kind, id, 'map');
    },
    /* v0.9.33 — 지도 「3년 회고」 연차 카드의 「그 해 지난 일정 보기」 펼침 목록에서 상세 열기: v0.9.32의
       같은 공용 몸통(openRecapDetailCore · source 'recap')을 그대로 쓴다. 지도 화면 · 회고 카드 펼침 ·
       그 연차 접이 펼침일 때만 열고 누른 연차(year)의 기록만 읽는다. 닫으면 펼친 목록 · 스크롤 그대로. */
    openRecapDetail: function (state, year, kind, id) {
      if (!state) return null;
      if (UI.current !== 'map') return null;
      if (!UI.recapOpen) return null;
      var y = parseInt(year, 10);
      if (!isFinite(y) || y < 1 || y > B.totalYears) return null;
      var list = document.getElementById('recap-past-list-' + y);
      if (!list || list.hidden) return null;
      return UI.openRecapDetailCore(state, y, kind, id, 'recap');
    },
    yearRecapDetailIsOpen: function () {
      var detail = document.getElementById('year-recap-detail');
      return !!(detail && !detail.hidden);
    },
    /* 상세만 닫고 연차 회고 시트 · 지도 목록 · 필터 · 스크롤은 그대로 둔다.
       v0.9.34 — 포커스는 마지막으로 본 일정 줄(이동했다면 이동한 줄, 아니면 누른 줄) 버튼으로 돌려준다. */
    hideYearRecapDetail: function () {
      var detail = document.getElementById('year-recap-detail');
      if (!detail || detail.hidden) return false;
      detail.hidden = true;
      var cur = UI.yearRecapDetail;
      UI.yearRecapDetail = null;
      var nav = document.getElementById('year-recap-detail-nav');
      if (nav) nav.hidden = true;
      var live = document.getElementById('year-recap-detail-live');
      if (live) live.textContent = '';
      if (cur) {
        var trig = null;
        if (cur.source === 'map') {
          trig = document.querySelector('#map-past-list [data-past-detail-go="' + cur.kind + '"][data-past-detail-id="' + cur.id + '"]');
        } else if (cur.source === 'recap') {
          trig = document.querySelector('#map-recap [data-recap-detail-go="' + cur.kind + '"][data-recap-detail-id="' + cur.id + '"][data-recap-detail-year="' + cur.year + '"]');
        } else {
          var sheet = document.getElementById('year-recap-sheet');
          trig = sheet ? sheet.querySelector('#year-recap-past-list [data-year-recap-detail-go="' + cur.kind + '"][data-year-recap-detail-id="' + cur.id + '"]') : null;
        }
        if (trig) {
          trig.setAttribute('aria-expanded', 'false');
          if (trig.focus) { try { trig.focus({ preventScroll: true }); } catch (e) {} }
        }
      }
      return true;
    },
    /* 연차 회고 시트를 닫거나 다시 열 때 · 지도 목록을 다시 그릴 때 상세를 조용히 정리한다(포커스는 옮기지 않는다) */
    closeYearRecapDetailSilent: function () {
      var detail = document.getElementById('year-recap-detail');
      if (detail && !detail.hidden) detail.hidden = true;
      var nav = document.getElementById('year-recap-detail-nav');
      if (nav) nav.hidden = true;
      var live = document.getElementById('year-recap-detail-live');
      if (live) live.textContent = '';
      var sheet = document.getElementById('year-recap-sheet');
      if (sheet) {
        var prev = sheet.querySelectorAll('#year-recap-past-list [data-year-recap-detail-go][aria-expanded="true"]');
        for (var i = 0; i < prev.length; i++) prev[i].setAttribute('aria-expanded', 'false');
      }
      var mapPrev = document.querySelectorAll('#map-past-list [data-past-detail-go][aria-expanded="true"]');
      for (var j = 0; j < mapPrev.length; j++) mapPrev[j].setAttribute('aria-expanded', 'false');
      var recapPrev = document.querySelectorAll('#map-recap [data-recap-detail-go][aria-expanded="true"]');
      for (var k = 0; k < recapPrev.length; k++) recapPrev[k].setAttribute('aria-expanded', 'false');
      UI.yearRecapDetail = null;
      return true;
    },
    yearRecapIsOpen: function () {
      var sheet = document.getElementById('year-recap-sheet');
      return !!(sheet && !sheet.hidden);
    },
    /* 닫기: 시트만 숨기고 결말 화면은 그대로 둔다. 포커스는 마지막으로 본 연차 줄 버튼으로 돌려준다 */
    hideYearRecap: function () {
      var sheet = document.getElementById('year-recap-sheet');
      if (!sheet || sheet.hidden) return false;
      UI.closeYearRecapDetailSilent();
      sheet.hidden = true;
      var y = UI.yearRecapYear;
      var row = y ? document.querySelector('#ending-recap-years-list [data-ending-recap-go="' + y + '"]') : null;
      if (row && row.focus) { try { row.focus({ preventScroll: true }); } catch (e) {} }
      return true;
    },

    /* ---------------- 1년 뒤 후일담 편지 SHEET (v0.9.3) ---------------- */
    endingEpId: null,
    showEpilogue: function (id) {
      var ep = G.epilogueOf(id);
      var sheet = document.getElementById('epilogue-sheet');
      if (!ep || !sheet) return { ok: false, reason: '후일담 편지를 찾을 수 없어요.' };
      document.getElementById('epilogue-sheet-title').textContent = ep.title;
      document.getElementById('epilogue-sheet-news').textContent = ep.news;
      document.getElementById('epilogue-sheet-ending').textContent = ep.endingTitle;
      document.getElementById('epilogue-sheet-body').innerHTML =
        '<article class="epilogue-letter" data-epilogue="' + esc(ep.id) + '">' +
          '<p class="epilogue-letter__open">' + esc(ep.open) + '</p>' +
          '<p class="epilogue-letter__news">“' + esc(ep.news) + '”</p>' +
          '<div class="epilogue-letter__body">' + ep.body.map(function (line) {
            return '<p>' + esc(line) + '</p>';
          }).join('') + '</div>' +
          '<p class="epilogue-letter__sign">' + esc(ep.sign) + '</p>' +
        '</article>';
      sheet.hidden = false;
      sheet.setAttribute('data-ending', ep.id);
      UI.endingEpId = ep.id;
      var sc = document.getElementById('epilogue-sheet-body');
      if (sc) sc.scrollTop = 0;
      var closeBtn = sheet.querySelector('.sheet__close');
      if (closeBtn && closeBtn.focus) { try { closeBtn.focus({ preventScroll: true }); } catch (err) {} }
      return { ok: true, id: ep.id, title: ep.title, news: ep.news, body: ep.body.slice(), sign: ep.sign };
    },

    hideEpilogue: function () {
      var sheet = document.getElementById('epilogue-sheet');
      if (!sheet || sheet.hidden) return false;
      sheet.hidden = true;
      return true;
    },

    epilogueOpen: function () {
      var sheet = document.getElementById('epilogue-sheet');
      return !!(sheet && !sheet.hidden);
    },

    /* ---------------- 결말 카드 SHEET (v0.9.6) ---------------- */
    endingCardData: endingCardData,
    renderEndingCard: renderEndingCard,
    canSystemShare: canSystemShare,
    cardState: null,
    _cardSeq: 0,
    cardOpen: function () {
      var sheet = document.getElementById('card-sheet');
      return !!(sheet && !sheet.hidden);
    },
    cardInfo: function () {
      var c = UI.cardState;
      if (!c || !c.info) return null;
      return {
        id: c.id, title: c.data.title, width: c.info.width, height: c.info.height,
        dataUrlPrefix: String(c.info.dataUrl || '').slice(0, 22),
        dataUrlLength: String(c.info.dataUrl || '').length,
        hasBlob: !!c.info.blob, blobBytes: c.info.blob ? c.info.blob.size : 0,
        fallback: !!c.info.fallback, artLoaded: !!c.info.artLoaded,
        filename: cardFileName(c.data), shareSupported: !!c.shareSupported,
        boxes: c.info.boxes
      };
    },
    openCardSheet: function (endingId, state) {
      var data = endingCardData(endingId, state);
      var sheet = document.getElementById('card-sheet');
      if (!sheet) return Promise.resolve({ ok: false, reason: '카드 시트를 찾을 수 없어요.' });
      if (!data) return Promise.resolve({ ok: false, reason: '아직 달성하지 않은 결말은 카드를 만들 수 없어요.' });
      var seq = ++UI._cardSeq;
      UI.cardState = { id: data.id, data: data, info: null, shareSupported: canSystemShare(), lastDownload: null };

      document.getElementById('card-sheet-ending').textContent = data.title + ' · ' + data.name;
      var imgEl = document.getElementById('card-preview-img');
      var loadEl = document.getElementById('card-preview-loading');
      var noteEl = document.getElementById('card-share-note');
      var saveBtn = document.getElementById('btn-card-save');
      var shareBtn = document.getElementById('btn-card-share');
      imgEl.hidden = true; imgEl.removeAttribute('src');
      if (loadEl) { loadEl.hidden = false; loadEl.textContent = '카드를 그리는 중…'; }
      saveBtn.disabled = true;
      shareBtn.hidden = !UI.cardState.shareSupported;
      shareBtn.disabled = true;
      if (noteEl) {
        noteEl.hidden = UI.cardState.shareSupported;
        noteEl.textContent = UI.cardState.shareSupported ? '' : '이 브라우저는 공유 시트를 지원하지 않아요. 「PNG 저장」으로 이미지를 받아 보내 보세요.';
      }

      sheet.hidden = false;
      sheet.setAttribute('data-ending', data.id);
      var sc = document.getElementById('card-sheet-body');
      if (sc) sc.scrollTop = 0;
      var closeBtn = sheet.querySelector('.sheet__close');
      if (closeBtn && closeBtn.focus) { try { closeBtn.focus({ preventScroll: true }); } catch (err) {} }

      return renderEndingCard(data).then(function (info) {
        if (UI._cardSeq !== seq || !UI.cardState || UI.cardState.id !== data.id) return { ok: false, stale: true };
        UI.cardState.info = info;
        if (info.dataUrl) {
          imgEl.onload = function () { if (loadEl) loadEl.hidden = true; };
          imgEl.src = info.dataUrl;
          imgEl.alt = data.title + ' 결말 카드 미리보기';
          imgEl.hidden = false;
        } else if (loadEl) {
          loadEl.textContent = '미리보기를 만들지 못했어요. 「PNG 저장」을 다시 눌러 주세요.';
        }
        saveBtn.disabled = !info.dataUrl;
        shareBtn.disabled = !info.blob;
        return {
          ok: true, id: data.id, width: info.width, height: info.height,
          dataUrl: info.dataUrl, hasBlob: !!info.blob, shareSupported: !!UI.cardState.shareSupported
        };
      }, function (err) {
        if (UI._cardSeq !== seq) return { ok: false, stale: true };
        if (loadEl) { loadEl.hidden = false; loadEl.textContent = '카드를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.'; }
        return { ok: false, reason: String((err && err.message) || err) };
      });
    },
    hideCardSheet: function () {
      var sheet = document.getElementById('card-sheet');
      if (!sheet || sheet.hidden) return false;
      sheet.hidden = true;
      return true;
    },
    saveCardPng: function () {
      var c = UI.cardState;
      if (!c || !c.info || !c.info.dataUrl) return { ok: false, reason: '저장할 카드가 없어요.' };
      var name = cardFileName(c.data);
      var href = c.info.dataUrl;
      var revoke = false;
      if (!href && c.info.blob && global.URL && global.URL.createObjectURL) {
        href = global.URL.createObjectURL(c.info.blob); revoke = true;
      }
      if (!href) return { ok: false, reason: '저장할 카드가 없어요.' };
      try {
        var a = document.createElement('a');
        a.href = href; a.download = name; a.rel = 'noopener';
        document.body.appendChild(a); a.click();
        setTimeout(function () {
          if (a.parentNode) a.parentNode.removeChild(a);
          if (revoke && global.URL) global.URL.revokeObjectURL(href);
        }, 1200);
      } catch (e) { return { ok: false, reason: '이 브라우저에서는 내려받기를 열 수 없어요.' }; }
      c.lastDownload = name;
      return { ok: true, filename: name, bytes: c.info.blob ? c.info.blob.size : 0 };
    },
    shareCard: function () {
      var c = UI.cardState;
      if (!c || !c.info) return Promise.resolve({ ok: false, reason: '공유할 카드가 없어요.' });
      var nav = global.navigator;
      if (!nav || typeof nav.share !== 'function' || !canSystemShare()) {
        return Promise.resolve({ ok: false, reason: '이 브라우저에서는 공유를 지원하지 않아요.' });
      }
      var blob = c.info.blob;
      if (!blob) return Promise.resolve({ ok: false, reason: '공유할 이미지를 만들지 못했어요.' });
      try {
        var file = new global.File([blob], cardFileName(c.data), { type: 'image/png' });
        return Promise.resolve(nav.share({ files: [file], title: 'NOAH MAKER — ' + c.data.title })).then(function () {
          return { ok: true, shared: true };
        }, function (err) {
          if (err && err.name === 'AbortError') return { ok: false, aborted: true };
          return { ok: false, reason: '공유 창을 열지 못했어요. 「PNG 저장」을 이용해 주세요.' };
        });
      } catch (e) { return Promise.resolve({ ok: false, reason: '공유할 이미지를 만들지 못했어요.' }); }
    },

    /* ---------------- 노아의 일기 SHEET (v0.9.4 → v0.9.17) ----------------
       v0.9.17 — 검색 · 기분 필터 · 기분 요약
       · 검색 입력칸은 다시 그리는 #diary-sheet-body 밖(정적 마크업)에 있어 한글 조합과 포커스가 유지된다
       · 기분 칩은 실제 state.diary가 쓰는 기분만 골라 만든다 (쓰는 기분·편수가 바뀔 때만 다시 그림)
       · 기분 요약은 전체 일기 기준 — 검색·필터와 무관하게 늘 같은 요약을 보여 준다 */
    diaryYear: 'all',
    diarySeason: 'all',
    diaryMood: 'all',
    diaryQuery: '',
    _diaryMoodSig: '',
    DIARY_KIND_LABEL: {
      edu: '교육', job: '알바', rest: '휴식', outing: '외출',
      festival: '축제', tournament: '전국 대회', dungeon: '유적 탐험'
    },
    DIARY_MOOD_COLOR: {
      happy: '#f58ab0', proud: '#f6b26b', excited: '#f2c94c', calm: '#8fc7e8', relief: '#9ed9b0',
      brave: '#e58a4e', tired: '#b8a6d9', tense: '#d98a8a', down: '#a8b0c2', sleepy: '#c9b8a8'
    },
    diaryMoodDef: function (key) {
      var m = D.DIARY && D.DIARY.moods && D.DIARY.moods[key];
      return m ? { key: key, emoji: m.emoji, label: m.label } : null;
    },
    diaryEntryMoodKey: function (e) {
      var moods = (D.DIARY && D.DIARY.moods) || {};
      if (e && typeof e.moodKey === 'string' && moods[e.moodKey]) return e.moodKey;
      if (e && typeof e.mood === 'string' && e.mood) {
        var keys = Object.keys(moods);
        for (var i = 0; i < keys.length; i++) if (moods[keys[i]].emoji === e.mood) return keys[i];
      }
      return 'calm';
    },
    /* 검색 대상: 일기 문장 · 활동 이름(태그) · 활동 종류 · 연차 · 계절 · 날짜(월 주) · 주차 · 기분(이모지·라벨) */
    diarySearchFields: function (e) {
      if (!e) return [];
      var mk = UI.diaryEntryMoodKey(e);
      var def = UI.diaryMoodDef(mk) || { emoji: '🙂', label: '차분한' };
      var f = [e.text || '', e.tag || '', UI.DIARY_KIND_LABEL[e.kind] || '',
               (e.year || '') + '년차', e.season || '', (e.week ? G.dateLabel(e.week) : ''),
               (e.week ? e.week + '주차' : ''), def.label, def.emoji, '기분 ' + def.label];
      if (e.rank) f.push(e.rank + ' 등급');
      return f;
    },
    /* 실제 state.diary가 쓰는 기분만 — 편수 많은 순 → 자료(moods) 순 */
    diaryMoodCounts: function (state) {
      var list = (state && Array.isArray(state.diary)) ? state.diary : [];
      var order = Object.keys((D.DIARY && D.DIARY.moods) || {});
      var counts = {}, used = [], total = 0;
      list.forEach(function (e) {
        if (!e || typeof e.text !== 'string' || !e.text.trim()) return;
        var k = UI.diaryEntryMoodKey(e);
        if (!counts[k]) { counts[k] = 0; used.push(k); }
        counts[k]++; total++;
      });
      used.sort(function (a, b) {
        if (counts[b] !== counts[a]) return counts[b] - counts[a];
        return order.indexOf(a) - order.indexOf(b);
      });
      return { total: total, counts: counts, used: used };
    },
    /* 기분 요약 — 전체 N편 · 가장 많은 기분(이모지·라벨·편수·비율) · 상위 3기분 · 전체 분포 */
    diarySummary: function (state) {
      var mc = UI.diaryMoodCounts(state);
      var rows = mc.used.map(function (k) {
        var def = UI.diaryMoodDef(k) || { emoji: '🙂', label: '차분한' };
        var n = mc.counts[k];
        return { key: k, emoji: def.emoji, label: def.label, color: UI.DIARY_MOOD_COLOR[k] || '#f6b26b',
                 count: n, pct: mc.total ? Math.round(n / mc.total * 100) : 0 };
      });
      return { total: mc.total, top: rows.length ? rows[0] : null, rows: rows,
               top3: rows.slice(0, 3), counts: mc.counts, used: mc.used };
    },
    syncDiarySearchInput: function () {
      var input = document.getElementById('diary-search');
      var clear = document.getElementById('diary-search-clear');
      if (input && input.value !== (UI.diaryQuery || '')) input.value = UI.diaryQuery || '';
      if (clear) clear.hidden = !UI.pickQueryClean(UI.diaryQuery || '');
    },
    /* 일기장을 닫거나 열 때 검색어 · 기분 · 연차 · 계절 필터를 모두 초기화한다 */
    resetDiaryPick: function () {
      UI.diaryQuery = ''; UI.diaryMood = 'all'; UI.diaryYear = 'all'; UI.diarySeason = 'all';
      UI._diaryMoodSig = null;
      UI.syncDiarySearchInput();
    },
    syncDiaryMoodChips: function (state) {
      var box = document.getElementById('diary-mood-filters');
      if (!box) return;
      var mc = UI.diaryMoodCounts(state);
      var sig = mc.total + '|' + mc.used.join(',') + '|' + mc.used.map(function (k) { return mc.counts[k]; }).join(',');
      if (UI._diaryMoodSig !== sig) {
        UI._diaryMoodSig = sig;
        if (mc.total === 0) {
          box.innerHTML = '';
        } else {
          var html = '<button class="diary-chip diary-mood-chip" type="button" role="tab" data-diary-mood="all">전체 <b>' + mc.total + '</b></button>';
          html += mc.used.map(function (k) {
            var def = UI.diaryMoodDef(k) || { emoji: '🙂', label: '차분한' };
            return '<button class="diary-chip diary-mood-chip" type="button" role="tab" data-diary-mood="' + esc(k) + '" ' +
                   'title="기분 · ' + esc(def.label) + '" aria-label="' + esc(def.label) + '">' +
                   '<span class="diary-mood-chip__emoji" aria-hidden="true">' + esc(def.emoji) + '</span> ' +
                   '<span class="diary-mood-chip__label">' + esc(def.label) + '</span> <b>' + mc.counts[k] + '</b></button>';
          }).join('');
          box.innerHTML = html;
        }
      }
      if (UI.diaryMood !== 'all' && !mc.counts[UI.diaryMood]) UI.diaryMood = 'all';
      box.hidden = mc.total === 0;
      $all('#diary-mood-filters [data-diary-mood]').forEach(function (b) {
        var on = b.getAttribute('data-diary-mood') === UI.diaryMood;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
    },
    diaryFiltered: function (state) {
      var list = (state && Array.isArray(state.diary)) ? state.diary : [];
      var yr = UI.diaryYear, se = UI.diarySeason, mo = UI.diaryMood;
      var q = UI.pickQueryClean(UI.diaryQuery || '');
      return list.filter(function (e) {
        if (!e || typeof e.text !== 'string' || !e.text.trim()) return false;
        if (yr !== 'all' && String(e.year) !== String(yr)) return false;
        if (se !== 'all' && e.season !== se) return false;
        if (mo !== 'all' && UI.diaryEntryMoodKey(e) !== mo) return false;
        if (q && !UI.pickMatch(UI.diarySearchFields(e), q)) return false;
        return true;
      });
    },
    diarySummaryHtml: function (sum) {
      if (!sum || !sum.total || !sum.top) return '';
      var top = sum.top;
      var bar = sum.rows.map(function (r) {
        return '<i data-mood="' + esc(r.key) + '" data-count="' + r.count + '" data-pct="' + r.pct + '" style="flex:' + r.count + ' 1 0;background:' + r.color + '" title="' +
          esc(r.label) + ' ' + r.count + '편"></i>';
      }).join('');
      /* 가장 많은 기분은 머리에 따로 적으니 범례에는 나머지 기분(최대 3)을 보여 준다 */
      var others = sum.rows.slice(1, 4);
      var legend = others.length ? '<div class="diary-summary__legend">' + others.map(function (r) {
        return '<span data-mood="' + esc(r.key) + '" data-count="' + r.count + '" data-pct="' + r.pct + '">' +
          '<span aria-hidden="true">' + esc(r.emoji) + '</span> ' + esc(r.label) + ' <b>' + r.count + '편</b> <em>' + r.pct + '%</em></span>';
      }).join('') + '</div>' : '';
      var aria = '기분 분포: ' + sum.rows.map(function (r) { return r.label + ' ' + r.count + '편 ' + r.pct + '%'; }).join(', ');
      return '<section class="diary-summary" id="diary-summary" aria-label="기분 요약" data-diary-total="' + sum.total + '" ' +
        'data-top-mood="' + esc(top.key) + '" data-top-count="' + top.count + '" data-top-pct="' + top.pct + '">' +
        '<div class="diary-summary__head">' +
          '<span class="diary-summary__total">📔 전체 <b>' + sum.total + '</b>편</span>' +
          '<span class="diary-summary__lead">가장 많은 기분 <b><span aria-hidden="true">' + esc(top.emoji) + '</span> ' + esc(top.label) + '</b> ' +
            top.count + '편 <em>' + top.pct + '%</em></span>' +
        '</div>' +
        '<div class="diary-summary__bar" role="img" aria-label="' + esc(aria) + '">' + bar + '</div>' +
        legend +
      '</section>';
    },
    renderDiary: function (state, opts) {
      opts = opts || {};
      var sheet = document.getElementById('diary-sheet');
      if (!sheet) return;
      var list = (state && Array.isArray(state.diary)) ? state.diary : [];
      var qd = UI.pickQueryText(UI.diaryQuery || '');
      var q = UI.pickQueryClean(UI.diaryQuery || '');
      var shown = UI.diaryFiltered(state);
      $all('#diary-year-filters [data-diary-year]').forEach(function (b) {
        var on = b.getAttribute('data-diary-year') === UI.diaryYear;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      $all('#diary-season-filters [data-diary-season]').forEach(function (b) {
        var on = b.getAttribute('data-diary-season') === UI.diarySeason;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      UI.syncDiaryMoodChips(state);
      UI.syncDiarySearchInput();
      var filterLabels = [];
      if (UI.diaryYear !== 'all') filterLabels.push(UI.diaryYear + '년차');
      if (UI.diarySeason !== 'all') filterLabels.push(UI.diarySeason);
      if (UI.diaryMood !== 'all') {
        var mdef = UI.diaryMoodDef(UI.diaryMood);
        filterLabels.push(mdef ? mdef.label : '기분');
      }
      var filtered = filterLabels.length > 0 || !!q;
      var sub = document.getElementById('diary-sheet-sub');
      if (sub) {
        sub.textContent = filtered
          ? shown.length + '편 보기 중 · 전체 ' + list.length + '편'
          : '지금까지 ' + list.length + '편';
      }
      var res = document.getElementById('diary-result');
      if (res) {
        if (q) {
          res.textContent = '「' + qd + '」 검색 결과 ' + shown.length + '편' +
            (filterLabels.length ? ' · ' + filterLabels.join(' · ') + ' 필터' : '');
        } else if (filterLabels.length) {
          res.textContent = filterLabels.join(' · ') + ' 필터 ' + shown.length + '편';
        } else {
          res.textContent = '전체 ' + list.length + '편';
        }
      }
      var body = document.getElementById('diary-sheet-body');
      if (!body) return;
      var sum = UI.diarySummary(state);
      var summaryHtml = UI.diarySummaryHtml(sum);
      if (!list.length) {
        body.innerHTML = '<div class="diary-empty" data-diary-empty="none">' +
          '<span aria-hidden="true">📔</span>' +
          '<p>첫 주 일정을 보내면 노아의 일기가 쌓여요.</p></div>';
        return;
      }
      if (!shown.length) {
        var emptyMsg;
        if (q) {
          emptyMsg = '「' + esc(qd) + '」 검색 결과가 없어요. 다른 낱말로 찾아보거나 검색어를 지워 보세요.';
          if (filterLabels.length) {
            emptyMsg += ' 지금은 「' + esc(filterLabels.join(' · ')) + '」 필터가 걸려 있어요.';
            var relaxed = list.filter(function (e) { return e && typeof e.text === 'string' && e.text.trim() && UI.pickMatch(UI.diarySearchFields(e), q); }).length;
            if (relaxed > 0) emptyMsg += ' 필터를 풀면 ' + relaxed + '편이 보여요.';
          }
        } else {
          emptyMsg = '이 조건에 맞는 일기가 아직 없어요. 연차 · 계절 · 기분 필터를 바꿔 보세요.';
        }
        body.innerHTML = summaryHtml + '<div class="diary-empty" data-diary-empty="' + (q ? 'search' : 'filter') + '">' +
          '<span aria-hidden="true">' + (q ? '🔍' : '🍃') + '</span>' +
          '<p>' + emptyMsg + '</p></div>';
        if (opts.resetScroll !== false) body.scrollTop = 0;
        return;
      }
      var rows = shown.slice().reverse();
      body.innerHTML = summaryHtml + rows.map(function (e, i) {
        var date = G.dateLabel(e.week);
        var moodLabel = G.diaryMoodLabel ? G.diaryMoodLabel(UI.diaryEntryMoodKey(e)) : '차분한';
        return '<article class="diary-item" data-diary-index="' + i + '" data-week="' + e.week + '" data-year="' + e.year + '" data-season="' + esc(e.season) + '" data-kind="' + esc(e.kind) + '" data-mood="' + esc(e.moodKey) + '">' +
          '<div class="diary-item__head">' +
            '<span class="diary-item__when"><i class="diary-item__year">' + e.year + '년차</i>' + esc(e.season) + ' · ' + esc(date) + '</span>' +
            '<span class="diary-item__mood" title="기분 · ' + esc(moodLabel) + '" aria-label="기분: ' + esc(moodLabel) + '">' + esc(e.mood || '🙂') + '</span>' +
          '</div>' +
          '<div class="diary-item__meta"><span class="diary-item__tag">' + esc(e.tag) + '</span></div>' +
          '<p class="diary-item__text">' + esc(e.text) + '</p>' +
        '</article>';
      }).join('');
      if (opts.resetScroll !== false) body.scrollTop = 0;
    },
    openDiary: function (state) {
      var sheet = document.getElementById('diary-sheet');
      if (!sheet) return { ok: false, reason: '일기장을 찾을 수 없어요.' };
      /* v0.9.17 — 열 때는 언제나 검색어·필터가 초기화된 전체 일기부터 */
      UI.resetDiaryPick();
      UI.renderDiary(state);
      sheet.hidden = false;
      sheet.setAttribute('data-open', '1');
      var sc = document.getElementById('diary-sheet-body');
      if (sc) sc.scrollTop = 0;
      var closeBtn = sheet.querySelector('.sheet__close');
      if (closeBtn && closeBtn.focus) { try { closeBtn.focus({ preventScroll: true }); } catch (err) {} }
      var list = (state && Array.isArray(state.diary)) ? state.diary : [];
      return { ok: true, total: list.length, shown: UI.diaryFiltered(state).length };
    },
    hideDiary: function () {
      var sheet = document.getElementById('diary-sheet');
      if (!sheet || sheet.hidden) return false;
      sheet.hidden = true;
      sheet.removeAttribute('data-open');
      /* v0.9.17 — 닫을 때 검색어 · 기분 · 연차 · 계절 필터를 초기화해 다시 열면 전체 일기부터 */
      UI.resetDiaryPick();
      return true;
    },
    diaryIsOpen: function () {
      var sheet = document.getElementById('diary-sheet');
      return !!(sheet && !sheet.hidden);
    },
    setDiaryFilter: function (kind, value, state) {
      if (kind === 'year') {
        var y = String(value);
        UI.diaryYear = (y === '1' || y === '2' || y === '3') ? y : 'all';
      } else if (kind === 'season') {
        UI.diarySeason = (value === '봄' || value === '여름' || value === '가을' || value === '겨울') ? value : 'all';
      } else if (kind === 'mood') {
        UI.diaryMood = (typeof value === 'string' && value) ? value : 'all';
      }
      UI.renderDiary(state);
      return { year: UI.diaryYear, season: UI.diarySeason, mood: UI.diaryMood, shown: UI.diaryFiltered(state).length };
    },

    /* ---------------- DREAM BOARD (v0.5.1 → v0.9.18 정렬 칩·부족 능력치) ----------------
       가장 가까운 엔딩 TOP 3(미달성 포함) · 가장 부족한 핵심 스탯 · 꽂아 둔 꿈 */
    renderDream: function (state) {
      var board = G.dreamBoard(state);
      var lead = document.getElementById('dream-lead');
      if (lead) {
        if (board.pin) lead.textContent = '「' + board.pin.title + '」을(를) 꿈 보드에 꽂아 두었어요 · 지금 ' + board.pin.pct + '%. 아래에서 가장 가까운 결말도 함께 봐요.';
        else if (board.top) lead.textContent = '지금 조건으로 가장 가까운 결말 TOP 3와 결말 15종의 달성률을 한눈에 봐요. 마음에 드는 결말은 「꽂아 두기」 버튼으로 보드에 꽂아 둘 수 있어요.';
        else lead.textContent = '아직 걸어 본 주가 적어요. 한 주씩 쌓이면 여기에 결말이 가까워집니다.';
      }
      /* 내가 꽂아 둔 꿈 */
      var pinBox = document.getElementById('dream-pin');
      if (pinBox) {
        if (board.pin) {
          var p = board.pin;
          pinBox.innerHTML = '<div class="dream-pin-card' + (p.met ? ' is-met' : '') + '">' +
            '<div class="dream-pin-card__top"><span class="dream-pin-card__tag">내가 꽂아 둔 꿈</span>' +
              '<b>' + esc(p.title) + '</b><em>' + p.pct + '%</em>' +
              '<button class="dream-pin-mini is-on" type="button" data-dream-pin="' + p.id + '" aria-label="꽂아 둔 꿈 빼기">빼기</button></div>' +
            '<div class="dream-bar dream-bar--thin"><i style="width:' + Math.max(2, p.pct) + '%"></i></div>' +
            UI.dreamGapChips(p) +
            (p.met
              ? '<p class="dream-card__miss">조건을 다 채웠어요! 졸업할 때 이 결말을 고를 수 있어요.</p>'
              : '<p class="dream-key">가장 부족한 핵심 — <b>' + esc(p.keyLine) + '</b></p>') +
            '</div>';
        } else {
          pinBox.innerHTML = '<div class="dream-pin-empty"><b>마음에 드는 결말을 꽂아 둬요</b>' +
            '<span>아래 TOP 3나 결말 목록의 「꽂기」를 누르면, 홈 화면 꿈 보드 버튼에 그 꿈의 진행도가 계속 보여요.</span></div>';
        }
      }
      var topBox = document.getElementById('dream-top');
      if (topBox) {
        topBox.innerHTML = '<h3 class="section-title dream-h3">가장 가까운 엔딩 TOP 3 <em>지금 조건 기준 · 미달성 포함</em></h3>' +
          (board.top3.length ? board.top3.map(function (r) { return UI.dreamTopCard(r, board.pinId); }).join('')
            : '<p class="hint">아직 눈에 보이는 꿈이 없어요. 몇 주 더 지내면 가까운 결말이 보입니다.</p>');
      }
      var list = document.getElementById('dream-list');
      if (list) {
        var sort = UI.dreamSortNow();
        var rows = UI.dreamSortRows(board.list, sort);
        list.innerHTML = '<h3 class="section-title">결말 15종 · 지금 달성률</h3>' +
          UI.dreamSortChips(board.list, sort) +
          rows.map(function (r) {
            var pinned = r.id === board.pinId;
            return '<div class="dream-row' + (r.met ? ' is-met' : '') + (r.top3 ? ' is-top3' : '') + '" data-ending="' + r.id + '" data-met="' + (r.met ? '1' : '0') + '" data-pct="' + r.pct + '">' +
              '<div class="dream-row__head">' +
                '<span class="dream-row__name">' + esc(r.title) + (r.rank === 'hidden' ? ' · 숨김' : '') + '</span>' +
                '<span class="dream-row__tools">' +
                  '<button class="dream-pin-mini' + (pinned ? ' is-on' : '') + '" type="button" data-dream-pin="' + r.id + '"'
                    + ' aria-label="' + esc(r.title + (pinned ? ' 꽂아 둔 꿈 빼기' : ' 꽂아 두기')) + '">' + (pinned ? '꽂힘' : '꽂기') + '</button>' +
                  '<span class="dream-row__pct">' + r.pct + '%</span>' +
                '</span>' +
              '</div>' +
              '<div class="dream-bar dream-bar--thin"><i style="width:' + Math.max(2, r.pct) + '%"></i></div>' +
              UI.dreamGapChips(r) +
              (r.met
                ? ''
                : '<div class="dream-needs">' + r.missing.map(function (m) { return UI.needRow(m); }).join('') + '</div>') +
              '</div>';
          }).join('');
        var note = document.getElementById('dream-note');
        if (note) {
          note.textContent = '막대는 조건 달성률이에요. 가장 부족한 핵심 스탯을 먼저 올리면 가장 빨리 가까워져요. ' +
            '15종 중 ' + board.list.filter(function (r) { return r.met; }).length +
            '종이 지금 골라도 되는 결말이고, 「평범하지만 행복한 삶」은 언제나 고를 수 있어요.';
        }
      }
    },

    /* v0.8.3 — TOP 3 카드: 순위·달성률 막대·가장 부족한 핵심 스탯·꽂기 (v0.9.18 — 짧은 부족 능력치 칩) */
    dreamTopCard: function (r, pinId) {
      var pinned = r.id === pinId;
      var med = ['1', '2', '3'][r.pos - 1] || String(r.pos);
      return '<div class="dream-card dream-card--top" data-top3="' + r.pos + '" data-ending="' + r.id + '"' + (r.met ? ' data-met="1"' : '') + '>' +
        '<div class="dream-card__top"><span class="dream-rank" data-rank="' + r.pos + '">' + med + '</span>' +
          '<b>' + esc(r.title) + '</b><em>' + r.pct + '%</em></div>' +
        '<div class="dream-bar"><i style="width:' + Math.max(2, r.pct) + '%"></i></div>' +
        UI.dreamGapChips(r) +
        (r.met
          ? '<p class="dream-card__miss">조건을 다 채웠어요! 졸업할 때 고를 수 있어요.</p>'
          : '<p class="dream-key">가장 부족한 핵심 — <b>' + esc(r.keyLine) + '</b></p>' +
            '<div class="dream-needs">' + r.gaps.slice(0, 1).map(function (m) { return UI.needRow(m); }).join('') + '</div>' +
            (r.gaps.length > 1 ? '<p class="dream-need__more">외 ' + (r.gaps.length - 1) + '개 조건이 더 있어요</p>' : '')) +
        '<div class="dream-pin-row"><button class="dream-pin-btn' + (pinned ? ' is-on' : '') + '" type="button" data-dream-pin="' + r.id + '">'
          + (pinned ? '꽂혀 있음 · 빼기' : '이 결말 꽂아 두기') + '</button></div>' +
        '</div>';
    },

    /* v0.9.18 — 꿈 보드 결말 목록 정렬 (가까운 순 · 기본 순 · 달성한 결말 먼저). 화면 상태만 바꾼다 */
    dreamSortNow: function () {
      return (UI.dreamSort === 'default' || UI.dreamSort === 'met') ? UI.dreamSort : 'near';
    },
    dreamSortRows: function (rows, sort) {
      var list = (rows || []).slice();
      /* 도감 번호 순 — 정규 결말 13종 → 숨김 결말 2종 (v0.9.16 도감과 같은 순서) */
      var order = {};
      (D.ENDING_LIST || []).slice().sort(function (a, b) {
        if (a.rank === b.rank) return 0;
        return a.rank === 'hidden' ? 1 : -1;
      }).forEach(function (e, i) { order[e.id] = i; });
      var ordOf = function (r) { return order[r.id] == null ? 999 : order[r.id]; };
      if (sort === 'default') {
        list.sort(function (a, b) { return ordOf(a) - ordOf(b); });
      } else if (sort === 'met') {
        /* 달성한 결말 먼저(도감 번호 순) · 미달성은 가까운 순(달성률 내림차순) */
        list.sort(function (a, b) {
          if (a.met !== b.met) return a.met ? -1 : 1;
          if (a.met) return ordOf(a) - ordOf(b);
          return b.pct - a.pct;
        });
      } else {
        list.sort(function (a, b) { return b.pct - a.pct; });
      }
      return list;
    },
    dreamSortChips: function (rows, sort) {
      var cur = (sort === 'default' || sort === 'met') ? sort : 'near';
      var metN = (rows || []).filter(function (r) { return r.met; }).length;
      var defs = [['near', '가까운 순'], ['default', '기본 순'], ['met', '달성한 결말 먼저']];
      return '<div class="dream-sorts" id="dream-sorts" role="tablist" aria-label="결말 정렬" data-dream-sort-active="' + cur + '">' +
        defs.map(function (d) {
          var on = cur === d[0];
          return '<button class="dream-sort' + (on ? ' is-active' : '') + '" type="button" role="tab" aria-selected="' + (on ? 'true' : 'false') + '" data-dream-sort="' + d[0] + '">' +
            esc(d[1]) + (d[0] === 'met' ? ' <b>' + metN + '</b>' : '') + '</button>';
        }).join('') + '</div>';
    },
    /* v0.9.18 — 후보 카드의 짧은 부족 능력치 안내 — 가장 부족한 1~2개(예: 감성 +12 필요) · 다 채웠으면 조건 충족! */
    dreamGapChips: function (r) {
      if (r.met) {
        return '<div class="dream-gaps" data-gap-ok="1"><span class="dream-gap-chip is-ok">조건 충족!</span></div>';
      }
      var all = r.missing || [];
      var gaps = (r.gaps && r.gaps.length ? r.gaps : all.slice().sort(function (a, b) { return a.ratio - b.ratio; })).slice(0, 2);
      var more = all.length - gaps.length;
      return '<div class="dream-gaps" data-gap-count="' + all.length + '">' +
        gaps.map(function (m) {
          return '<span class="dream-gap-chip" data-gap-key="' + m.key + '">' + esc(m.label + ' +' + n1(m.left) + ' 필요') + '</span>';
        }).join('') +
        (more > 0 ? '<span class="dream-gap-chip is-more">외 ' + more + '개</span>' : '') +
        '</div>';
    },


    /* v0.7.2 — 부족한 조건 한 줄: 조건·올리는 방법·바로가기 버튼 */
    needGuide: function (key) {
      return NEED_GUIDE[key] || { hint: '', jump: 'schedule', kind: 'edu', label: '일정' };
    },

    needRow: function (m) {
      var g = UI.needGuide(m.key);
      return '<div class="dream-need" data-need="' + m.key + '">' +
        '<span class="dream-need__stat">' + esc(m.label + ' ' + m.need + '까지 ' + m.left) + '</span>' +
        (g.hint ? '<span class="dream-need__hint">' + esc(g.hint) + '</span>' : '') +
        '<button class="dream-jump" type="button" data-dream-jump="' + g.jump + '"' +
          (g.kind ? ' data-jump-kind="' + g.kind + '"' : '') +
          ' aria-label="' + esc(m.label + ' 올리러 ' + g.label + ' 화면으로') + '">' + esc(g.label) + ' →</button>' +
        '</div>';
    },

    dreamMissText: function (r) {
      var parts = r.missing.slice(0, 2).map(function (m) {
        return m.label + ' ' + m.need + '까지 ' + m.left;
      });
      if (r.missing.length > 2) parts.push('외 ' + (r.missing.length - 2) + '개');
      return parts.join(' · ');
    },

    /* ---------------- ACHIEVEMENTS (v0.9.0 → v0.9.10 검색) ---------------- */
    /* 검색어 정리: 소문자 · 앞뒤 공백 · 연속 공백 하나로 (한글 조합 중에도 안전) */
    achQueryClean: function (q) {
      return String(q == null ? '' : q).toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 30);
    },
    achMatch: function (r, q) {
      var nq = UI.achQueryClean(q);
      if (!nq) return true;
      var sq = nq.replace(/ /g, '');
      var fields = [r.name, r.desc, r.title || ''];
      for (var i = 0; i < fields.length; i++) {
        var a = UI.achQueryClean(fields[i]);
        if (a.indexOf(nq) >= 0) return true;
        if (sq && a.replace(/ /g, '').indexOf(sq) >= 0) return true;
      }
      return false;
    },
    syncAchSearchInput: function () {
      var input = document.getElementById('ach-search');
      var clear = document.getElementById('ach-search-clear');
      if (input && input.value !== (UI.achQuery || '')) input.value = UI.achQuery || '';
      if (clear) clear.hidden = !UI.achQueryClean(UI.achQuery || '');
    },
    renderAchievements: function (state) {
      var body = document.getElementById('ach-body');
      if (!body || !state) return;
      var sum = G.achievementSummary(state);
      var list = G.achievementList(state);
      var filter = UI.achFilter || 'all';
      if (filter !== 'all' && filter !== 'done' && filter !== 'todo') filter = 'all';
      var q = UI.achQueryClean(UI.achQuery || '');
      var clearBtn = document.getElementById('ach-search-clear');
      if (clearBtn) clearBtn.hidden = !q;
      var doneN = list.filter(function (r) { return r.done; }).length;
      var todoN = list.length - doneN;
      var visible = list.filter(function (r) {
        var okF = filter === 'all' || (filter === 'done' ? r.done : !r.done);
        return okF && UI.achMatch(r, q);
      });
      var html = '<div class="ach-summary">' +
        '<div class="ach-summary__top"><b>업적 ' + sum.done + ' / ' + sum.total + '</b><em>' + sum.pct + '%</em></div>' +
        '<div class="ach-summary__bar"><i style="width:' + Math.max(2, sum.pct) + '%"></i></div>' +
        '<div class="ach-summary__cats">' + sum.cats.map(function (c) {
          return '<span class="ach-cat-pill" data-ach-cat="' + c.id + '">' + esc(c.name) + ' <b>' + c.done + ' / ' + c.total + '</b></span>';
        }).join('') + '</div>' +
        (sum.title && sum.titleName
          ? '<div class="ach-title-now"><span>지금 칭호</span><b>' + esc((sum.titleIcon || '🏅') + ' ' + sum.titleName) + '</b>' +
            '<button type="button" data-ach-title-clear="1">칭호 해제</button></div>'
          : '<div class="ach-title-now"><span>칭호</span><p>업적을 달성하면 홈 화면에 달 칭호가 열려요.</p></div>') +
        '</div>';
      /* v0.9.2 — 업적 화면 간단한 필터 (전체·달성·미달성) */
      html += '<div class="ach-filters" id="ach-filters" role="tablist" aria-label="업적 필터">' +
        [['all', '전체', list.length], ['done', '달성', doneN], ['todo', '미달성', todoN]].map(function (f) {
          var on = filter === f[0];
          return '<button class="ach-filter' + (on ? ' is-active' : '') + '" type="button" role="tab" aria-selected="' + (on ? 'true' : 'false') + '" data-ach-filter="' + f[0] + '">' +
            f[1] + ' <b>' + f[2] + '</b></button>';
        }).join('') + '</div>';
      if (q) {
        html += '<p class="ach-search-meta" id="ach-search-meta">「' + esc(q) + '」 검색 결과 ' + visible.length + '개' +
          (filter === 'done' ? ' · 달성 필터' : (filter === 'todo' ? ' · 미달성 필터' : '')) + '</p>';
      }
      /* v0.9.18 — 달성 임박(진행 중) 안내: 검색·필터 없이 전체를 볼 때만, 진행 중 업적 중 가까운 3개 */
      if (!q && filter === 'all') {
        html += UI.achNearHtml(UI.achNearList(list), doneN === list.length);
      }
      (D.ACH_CATS || []).forEach(function (c) {
        var allRows = list.filter(function (r) { return r.cat === c.id; });
        var rows = visible.filter(function (r) { return r.cat === c.id; });
        if (!rows.length) return;                 // 필터 때문에 비는 분류는 숨긴다
        var done = allRows.filter(function (r) { return r.done; }).length;
        html += '<div class="ach-cat" data-ach-cat="' + c.id + '">' +
          '<div class="ach-cat__head"><b>' + esc(c.name) + '</b><em>' + done + ' / ' + allRows.length + '</em></div>' +
          '<p class="ach-cat__sub">' + esc(c.sub) + '</p>' +
          rows.map(function (r) { return UI.achCard(r); }).join('') + '</div>';
      });
      if (!visible.length) {
        var emptyMsg;
        if (q) {
          emptyMsg = '「' + esc(q) + '」 검색 결과가 없어요. 다른 낱말로 찾아보거나 검색어를 지워 보세요.';
          if (filter !== 'all') emptyMsg += ' 지금은 「' + (filter === 'done' ? '달성' : '미달성') + '」 필터가 걸려 있어요.';
        } else {
          emptyMsg = filter === 'done'
            ? '아직 달성한 업적이 없어요. 첫걸음을 내디뎌 보세요!'
            : '미달성 업적이 없어요 — 모든 업적을 달성했어요! 🏅';
        }
        html += '<p class="ach-empty" id="ach-empty">' + emptyMsg + '</p>';
      }
      html += '<p class="ach-foot-note">업적과 칭호는 도감·앨범처럼 새 게임·2회차에도 남아요. 보상은 칭호 표시뿐이라 골드·능력치는 바뀌지 않아요.</p>';
      body.innerHTML = html + '<div class="spacer"></div>';
    },

    /* v0.9.18 — 달성 임박(진행 중): 아직 달성하지 않았고 진행도가 0보다 큰 업적을 가까운 순(달성률 내림차순)으로 */
    achNearList: function (list) {
      return (list || []).filter(function (r) { return !r.done && r.raw > 0; })
        .sort(function (a, b) { return b.pct - a.pct; });
    },
    achNearHtml: function (inProgress, allDone) {
      if (!inProgress.length) {
        return '<div class="ach-near ach-near--empty" id="ach-near" data-near-count="0">' +
          '<b>🔥 달성 임박</b>' +
          '<p>' + (allDone
            ? '모든 업적을 달성했어요! 🏅'
            : '아직 진행 중인 업적이 없어요. 첫 일정을 실행하면 가장 가까운 업적이 여기에 보여요.') + '</p></div>';
      }
      var rows = inProgress.slice(0, 3);
      return '<div class="ach-near" id="ach-near" data-near-count="' + inProgress.length + '">' +
        '<div class="ach-near__head"><b>🔥 달성 임박</b><em>진행 중 ' + inProgress.length + '개 · 가까운 순</em></div>' +
        rows.map(function (r) {
          var prog = r.value + ' / ' + r.target + (r.unit ? ' ' + r.unit : '');
          return '<div class="ach-near__row" data-ach-near="' + r.id + '" data-near-pct="' + r.pct + '">' +
            '<span class="ach-near__icon" aria-hidden="true">' + r.icon + '</span>' +
            '<div class="ach-near__body">' +
              '<div class="ach-near__line"><b>' + esc(r.name) + '</b><span>' + esc(prog) + ' · ' + r.pct + '%</span></div>' +
              '<div class="ach-near__bar"><i style="width:' + Math.max(4, Math.min(100, r.pct)) + '%"></i></div>' +
            '</div></div>';
        }).join('') +
        '<p class="ach-near__note">가장 가까운 업적부터 차례로 채워 보세요.</p>' +
        '</div>';
    },

    achCard: function (r) {
      var prog = r.value + ' / ' + r.target + (r.unit ? ' ' + r.unit : '');
      var when = r.done && r.week ? G.dateLabel(r.week) + (r.retro ? ' · 소급 기록' : '') : '';
      return '<div class="ach-card' + (r.done ? ' is-done' : '') + '" data-ach="' + r.id + '">' +
        '<span class="ach-card__icon" aria-hidden="true">' + r.icon + '</span>' +
        '<div class="ach-card__body">' +
          '<div class="ach-card__top"><b>' + esc(r.name) + '</b>' +
            '<span class="ach-card__badge">' + (r.done ? '달성' : '도전 중') + '</span>' +
            (r.title ? '<span class="ach-card__title-tag">칭호 · ' + esc(r.title) + '</span>' : '') + '</div>' +
          '<p class="ach-card__desc">' + esc(r.desc) + '</p>' +
          '<div class="ach-card__bar"><i style="width:' + Math.max(r.done ? 100 : 2, Math.min(100, r.pct)) + '%"></i></div>' +
          '<div class="ach-card__foot">' +
            '<span class="ach-card__progress">' + (r.done ? '달성 완료' : esc(prog)) + '</span>' +
            (when ? '<span class="ach-card__when">' + esc(when) + '</span>' : '') +
            (r.done && r.title
              ? '<button class="ach-card__title-btn' + (r.equippedTitle ? ' is-on' : '') + '" type="button" data-ach-title="' + r.id + '"'
                + ' aria-pressed="' + (r.equippedTitle ? 'true' : 'false') + '">' + (r.equippedTitle ? '표시 중' : '칭호로 표시') + '</button>'
              : '') +
          '</div>' +
        '</div></div>';
    },

    /* 업적 달성 순간 연출 — 한 번에 여러 개가 열리면 차례로 보여 준다 */
    _achQueue: [],
    _achTimer: null,
    achToast: function (list) {
      if (!list || !list.length) return;
      UI._achQueue = (UI._achQueue || []).concat(list);
      if (!UI._achTimer) UI.achNextToast();
    },
    achNextToast: function () {
      var box = document.getElementById('ach-toast');
      if (!box) { UI._achQueue = []; UI._achTimer = null; return; }
      var q = UI._achQueue || [];
      if (!q.length) {
        UI._achTimer = null;
        box.hidden = true;
        box.removeAttribute('data-ach');
        return;
      }
      var item = q.shift();
      document.getElementById('ach-toast-icon').textContent = item.icon || '🏅';
      document.getElementById('ach-toast-name').textContent = item.name || '';
      document.getElementById('ach-toast-desc').textContent = item.desc || '';
      var cnt = document.getElementById('ach-toast-count');
      if (cnt) cnt.textContent = q.length ? ' · 외 ' + q.length + '개' : '';
      box.hidden = false;
      box.setAttribute('data-ach', item.id || '');
      box.classList.remove('is-pop');
      void box.offsetWidth;
      box.classList.add('is-pop');
      if (UI._achTimer) clearTimeout(UI._achTimer);
      UI._achTimer = setTimeout(function () { UI.achNextToast(); }, 2300);
    },

    /* ================= v0.9.12 — 도움말 화면 ================= */
    helpQuery: '',
    helpCat: 'all',
    helpOpenMap: {},
    helpReturn: 'main',
    helpQueryClean: function (q) {
      return String(q == null ? '' : q).toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 30);
    },
    helpSectionList: function () {
      return UI.helpSections ? UI.helpSections() : [];
    },
    helpSections: function () {
      var yrs = B.totalYears, months = B.monthsPerYear, wpm = B.weeksPerMonth;
      var totalWeeks = yrs * months * wpm;
      var eduCosts = D.EDU.map(function (a) { return a.cost; });
      var eduMin = Math.min.apply(null, eduCosts), eduMax = Math.max.apply(null, eduCosts);
      var rates = D.EDU.concat(D.JOB).map(function (a) { return a.baseRate; });
      var rateMin = Math.min.apply(null, rates), rateMax = Math.max.apply(null, rates);
      var rateMinA = D.EDU.concat(D.JOB).filter(function (a) { return a.baseRate === rateMin; })[0];
      var rateMaxA = D.EDU.concat(D.JOB).filter(function (a) { return a.baseRate === rateMax; })[0];
      var festWeeks = D.FESTIVALS.map(function (f) { return f.week; }).join(' · ');
      var tourWeeks = D.TOURNAMENTS.map(function (t) { return t.week; }).join(' · ');
      var hiddenN = (D.ENDING_LIST || []).filter(function (e) { return e.rank === 'hidden'; }).length;
      var regularN = (D.ENDING_LIST || []).length - hiddenN;
      var heavyNames = [];
      Object.keys(D.ACTION_MAP).forEach(function (id) { var a = D.ACTION_MAP[id]; if (a && a.heavy) heavyNames.push(a.name); });
      var heavyTxt = heavyNames.join(' · ');
      var S = global.NM_STORE;

      var list = [];

      /* ---------- 1. 처음 한눈에 ---------- */
      list.push({
        id: 'basics', cat: 'basic', icon: '🧭', title: '처음 한눈에',
        html: '<p class="help-lead">노아를 ' + yrs + '년, ' + (yrs * months) + '개월 · ' + totalWeeks + '주 동안 키우는 게임이에요. 한 주에 일정 하나를 골라 보내고, ' + wpm + '주가 지나면 한 달이 끝나요.</p>' +
          '<div class="help-block"><h4>3년 흐름</h4><ul class="help-list">' +
            '<li>1년차 봄 1월 1주에 시작해 3년차 겨울 12월 4주까지, 모두 ' + totalWeeks + '주예요. ' + totalWeeks + '주를 보내면 졸업하고 결말을 골라요.</li>' +
            '<li>축제 ' + D.FESTIVALS.length + '종이 매년 봄 · 여름 · 가을 · 겨울에 한 번씩 열려요 — ' + festWeeks + '주. 전국 대회 ' + D.TOURNAMENTS.length + '종은 ' + tourWeeks + '주에 한 번씩 열려요.</li>' +
            '<li>졸업한 기록은 엔딩 도감 ' + D.ENDING_LIST.length + '종에 남고, 다음 3년은 「계승 보너스」로 2회차를 이어서 시작할 수 있어요.</li>' +
          '</ul></div>' +
          '<div class="help-block"><h4>한 주 흐름</h4><ol class="help-steps">' +
            '<li>홈에서 「이번 주 일정 짜기」를 눌러 교육 · 아르바이트 · 휴식 중 하나를 골라요.</li>' +
            '<li>「실행하기」를 누르면 그 주가 지나가고 결과가 나와요. 성공률만큼 성공하고, 실패해도 <span class="nb">능력치 상승폭의 35%는</span> 올라요.</li>' +
            '<li>' + wpm + '주마다 월말 결산에서 생활비가 빠지고 그달 성장 평가가 S~D 등급으로 나와요.</li>' +
            '<li>「한 달 계획」을 누르면 ' + wpm + '주를 미리 짜고 한 번에 실행할 수 있어요. 축제 · 대회 · 이벤트가 있는 주에는 거기서 멈춰요.</li>' +
            '<li>무엇을 고를지 막막하면 일정 화면 위나 <span class="nb">「한 달 계획」의</span> <span class="nb"><b>「✨ 추천 일정」</b>을</span> 눌러 보세요. 지금 피로 · 스트레스 · 소지금 · 질병 · 낮은 능력치를 보고 <b>빈 칸에만</b> 활동을 채워 주고, 기존에 고른 칸은 건드리지 않아요. 채운 뒤에는 마음대로 바꾸거나 <span class="nb">「비우기」로</span> 되돌릴 수 있고, 저절로 실행되지는 않아요.</li>' +
          '</ol></div>' +
          '<div class="help-block"><h4>돈</h4><ul class="help-list">' +
            '<li>시작 소지금은 ' + B.startGold + ' G예요. 생활비는 매달 ' + B.livingCost + ' G이고, 해마다 ' + B.livingStep + ' G씩 올라요 — 2년차 ' + (B.livingCost + B.livingStep) + ' G · 3년차 ' + (B.livingCost + B.livingStep * 2) + ' G.</li>' +
            '<li>돈은 아르바이트 · 축제 상금 · 대회 상금 · 유적 보물로 벌어요. 달 말에 생활비를 못 내면 스트레스 +15 · 행복도 -10이에요.</li>' +
            '<li>교육은 ' + eduMin + '~' + eduMax + ' G가 들고, 실패해도 수업료는 돌려받지 못해요. 아르바이트는 실패해도 급여의 45%는 받아요.</li>' +
          '</ul></div>' +
          '<div class="help-block"><h4>성공률</h4><ul class="help-list">' +
            '<li>교육 · 아르바이트마다 기본 성공률이 달라요 — ' + esc(rateMinA.name) + ' ' + pct(rateMin) + '% ~ ' + esc(rateMaxA.name) + ' ' + pct(rateMax) + '%.</li>' +
            '<li>피로 40 · 60 · 80 이상이면 성공률이 ' + pct(B.fatiguePenalty.low) + '% · ' + pct(B.fatiguePenalty.mid) + '% · ' + pct(B.fatiguePenalty.high) + '% 떨어지고, 스트레스 60 · 80 이상이면 ' + pct(B.stressPenalty.mid) + '% · ' + pct(B.stressPenalty.high) + '% 떨어져요.</li>' +
            '<li>병에 걸리면 그만큼 더 떨어져요. 자신감과 행복도가 높으면 최대 10%까지 다시 올라가요. 최대 ' + pct(B.maxRate) + '%, 최소 ' + pct(B.minRate) + '%예요.</li>' +
          '</ul></div>' +
          '<div class="help-block"><h4>이런 일도 있어요</h4><ul class="help-list">' +
            '<li>가끔 랜덤 이벤트로 마을 이야기가 열리고, 주말에는 선택지가 있는 「주말의 마을」 카드가 뜰 수 있어요.</li>' +
            '<li>노아가 「이 제안을 어때요?」 하고 물어보면 수락하거나 설득할 수 있어요.</li>' +
            '<li>아플 때 일정을 실행하면 병이 1주씩 깊어지거나 나아요. 푹 쉬기 같은 휴식 주에는 병이 1주 더 빨리 나아요.</li>' +
          '</ul></div>'
      });

      /* ---------- 2. 능력치 알기 ---------- */
      list.push({
        id: 'stats', cat: 'grow', icon: '📊', title: '능력치 알기',
        html: '<p class="help-lead">성장 능력치 ' + D.STATS.filter(function (s) { return s.group === 'growth'; }).length + '종은 결말 조건과 활동 열림에 쓰여요. 나머지 ' + D.STATS.filter(function (s) { return s.group === 'cond'; }).length + '종인 행복도 · 친밀도 · 피로도 · 스트레스는 컨디션이에요.</p>' +
          '<p class="help-note-line">능력치는 0~100이고, 값이 높을수록 같은 활동으로 오르는 폭이 줄어요. 숨김 결말 ' + hiddenN + '종의 조건은 꿈 보드와 도감의 「달성 힌트 보기」에서 확인해요.</p>' +
          helpStatListHtml()
      });

      /* ---------- 3. 노아와 교감 ---------- */
      var pet = B.petBonus || {};
      list.push({
        id: 'care', cat: 'grow', icon: '💗', title: '노아와 교감',
        html: '<p class="help-lead">홈의 「교감하기」에서 노아와 마음을 나눠요. 대화 · 칭찬 · 상담은 각각 한 주에 한 번씩, 선물은 가방에 있으면 횟수 제한 없이 줄 수 있어요.</p>' +
          '<ul class="help-list">' +
            '<li><b>대화</b> 친밀도가 조금 오르고 행복도 +1. 친밀도가 높을수록 덜 올라요.</li>' +
            '<li><b>칭찬</b> 자신감 +2 · 행복도 +2 · 친밀도가 조금 올라요. 피로나 스트레스가 80 이상으로 지쳐 있을 때는 대신 스트레스 -1 · 친밀도 +0.4로 노아를 달래요.</li>' +
            '<li><b>상담</b> 친밀도 ' + B.careCounselAffection + ' 이상부터 할 수 있고, 스트레스 -18 · 행복도 +3 · 친밀도 +0.6.</li>' +
            '<li><b>선물</b> 상점의 「선물」 탭에서 사서 건네요. 편지지 세트는 친밀도 +4 · 행복도 +2, 별빛 목걸이는 친밀도 +14 · 행복도 +6 · 매력 +2처럼 선물마다 효과가 달라요. 축제 · 대회 · 유적에서 받은 기념품도 선물로 줄 수 있어요.</li>' +
            '<li><b>쓰다듬기</b> 홈에서 노아를 톡톡 누르면 그 주 첫 한 번은 행복도 +' + helpNum(pet.happiness || 0) + ' · 친밀도 +' + helpNum(pet.affection || 0) + ' · 스트레스 ' + helpSigned(pet.stress || 0) + '이 와요. 나머지는 반응만 해요.</li>' +
          '</ul>' +
          '<div class="help-block"><h4>어디에 쓰이나요</h4><p>친밀도는 「공주 · 치유사」 같은 결말 조건에 쓰이고, 매주 행복도가 따라가는 기준이 돼요. 행복도와 자신감은 성공률도 조금 올려 줘요. 대화 · 칭찬 · 상담 횟수는 일정을 실행해 다음 주가 되면 다시 생겨요.</p></div>'
      });

      /* ---------- 4. 교육 · 알바 ---------- */
      list.push({
        id: 'actions', cat: 'grow', icon: '🎒', title: '교육·알바',
        html: '<p class="help-lead">일정 화면의 교육 · 아르바이트 · 휴식 · 외출 탭에서 그 주에 할 일 하나를 골라요. 기본 성공률은 활동마다 다르고, 피로 · 스트레스 · 병에 따라 내려가요.</p>' +
          '<div class="help-sub">교육 ' + D.EDU.length + '종 <em>돈이 들고 능력치를 올려요</em></div><ul class="help-rows">' + D.EDU.map(function (a) { return helpActionLine(a, 'edu'); }).join('') + '</ul>' +
          '<div class="help-sub">아르바이트 ' + D.JOB.length + '종 <em>돈을 벌고 평판도 쌓여요</em></div><ul class="help-rows">' + D.JOB.map(function (a) { return helpActionLine(a, 'job'); }).join('') + '</ul>' +
          '<p class="help-note-line">아르바이트에 성공하면 평판 +1이에요. 알바로는 최대 ' + B.jobRepMax + '까지 올라요. 능력치 요구가 있는 활동은 조건을 채우면 자동으로 열려요.</p>' +
          '<div class="help-sub">휴식 · 나들이 · 병원 <em>컨디션을 돌려요</em></div><ul class="help-rows">' + D.REST.map(function (a) { return helpActionLine(a, 'rest'); }).join('') + '</ul>' +
          '<p class="help-note-line">「지역 외출」은 지도에서 지역을 고르는 일정이에요 — <span class="nb">「외출·인연」</span>을 봐요. 방 가구는 최대 ' + (D.FURNITURE_SLOTS || 4) + '칸까지 놓을 수 있고, 액세서리 · 의상과 함께 매주 작은 효과를 줘요. 효과는 상점 설명에 적혀 있어요.</p>'
      });

      /* ---------- 5. 돈 · 컨디션 · 병원 ---------- */
      var consumables = (D.ITEMS || []).filter(function (it) { return it.cat === 'food' || it.cat === 'medicine'; });
      var consumHtml = consumables.map(function (it) {
        var bits = [it.price + ' G'];
        if (it.fatigue) bits.push('피로 ' + helpSigned(it.fatigue));
        if (it.stress) bits.push('스트레스 ' + helpSigned(it.stress));
        var g = helpGainBits(it.gains);
        if (g) bits.push(g);
        if (it.cure === 'all') bits.push('모든 병 완치');
        else if (Array.isArray(it.cure)) bits.push(it.cure.map(function (id) { return (D.ILLNESS[id] || {}).name || id; }).join(' · ') + ' 완치');
        return '<li class="help-row"><b>' + esc(it.name) + '</b><span>' + esc(bits.join(' · ')) + '</span></li>';
      }).join('');
      var illHtml = Object.keys(D.ILLNESS || {}).map(function (id) {
        var il = D.ILLNESS[id];
        var bits = [il.weeks + '주', '성공률 -' + pct(il.ratePenalty) + '%'];
        if (il.heavyBlock) bits.push('힘쓰는 일 불가');
        if (il.fatiguePerWeek) bits.push('매주 피로 +' + il.fatiguePerWeek);
        if (il.happinessPerWeek) bits.push('매주 행복도 ' + il.happinessPerWeek);
        return '<li class="help-row"><b>' + esc(il.name) + '</b><span>' + esc(bits.join(' · ')) + '</span></li>';
      }).join('');
      var ilf = B.illness.fatigue.slice().sort(function (a, b) { return a.at - b.at; }).map(function (t) { return t.at + ' 이상 ' + pct(t.chance) + '%'; }).join(' · ');
      var ils = B.illness.stress.slice().sort(function (a, b) { return a.at - b.at; }).map(function (t) { return t.at + ' 이상 ' + pct(t.chance) + '%'; }).join(' · ');
      list.push({
        id: 'health', cat: 'grow', icon: '💊', title: '돈 · 컨디션 · 병원',
        html: '<p class="help-lead">생활비는 달 말, ' + wpm + '주마다 자동으로 나가요. 내지 못하면 스트레스 +15 · 행복도 -10이 뒤따라요.</p>' +
          '<ul class="help-list">' +
            '<li><b>생활비</b> 1년차 매달 ' + B.livingCost + ' G에서 해마다 ' + B.livingStep + ' G씩 올라 2년차 ' + (B.livingCost + B.livingStep) + ' G · 3년차 ' + (B.livingCost + B.livingStep * 2) + ' G가 돼요.</li>' +
            '<li><b>스트레스 100</b> 스트레스가 100 이상인 채로 일정을 실행하면 병원비 ' + B.woundCost + ' G가 나가고, 가진 돈이 모자라면 있는 만큼만 나가요. 스트레스가 ' + B.woundedStress + '로 떨어지며 피로 -20 · 행복도 -8이 돼요.</li>' +
            '<li><b>병원 가기</b> 아플 때만 고를 수 있고, ' + B.hospitalCost + ' G로 모든 병이 바로 나아요 — 피로 -10 · 스트레스 -10 · 행복도 +2.</li>' +
            '<li><b>힘쓰는 일</b> 아픈 동안에는 ' + esc(heavyTxt) + ' 같은 힘쓰는 일을 할 수 없어요.</li>' +
          '</ul>' +
          '<div class="help-block"><h4>병에 걸릴 수 있어요</h4>' +
            '<p>피로가 ' + ilf + ' 확률로, 스트레스가 ' + ils + ' 확률로 병에 걸려요(둘 다 높으면 더 높은 쪽). 스트레스 ' + B.illness.guaranteedStress + ' 이상이면 다음 주에 탈진이 확정돼요.</p>' +
            '<ul class="help-rows">' + illHtml + '</ul>' +
          '</div>' +
          '<div class="help-sub">상점 소모품 · 약 ' + consumables.length + '종</div><ul class="help-rows">' + consumHtml + '</ul>' +
          '<p class="help-note-line">가방에서 바로 쓸 수 있어요. 상점의 「꾸미기」 탭에는 매주 작은 효과를 주는 방 가구와 의상 · 액세서리가 있어요. 꾸미기 · 상점 · 가방 목록 위 검색창에 이름 · 설명 · 효과를 치면 1자부터 바로 걸러 주고, 필터 칩으로 보유 · 미보유 · 구매 가능만 골라 볼 수 있어요.</p>'
      });

      /* ---------- 6. 외출 · 인연 ---------- */
      var outingAct = D.ACTION_MAP.outing;
      var regionRows = D.REGIONS.map(function (r) {
        var npc = r.npc && D.NPCS[r.npc] ? D.NPCS[r.npc] : null;
        var req = helpReqText(r.req);
        var bits = [G.regionCost(r) + ' G', req ? '열림 · ' + req : '조건 없음'];
        if (npc) bits.push(npc.name + ' · ' + npc.job);
        return '<li class="help-row help-row--col"><b>' + esc(r.name) + ' <em>' + esc(r.sub || '') + '</em></b><span>' + esc(bits.join(' · ')) + '</span></li>';
      }).join('');
      var outBits = ['기본 ' + outingAct.cost + ' G + 지역 값'];
      var outGain = helpGainBits(outingAct.gains);
      if (outGain) outBits.push(outGain);
      if (outingAct.fatigue) outBits.push('피로 ' + helpSigned(outingAct.fatigue));
      if (outingAct.stress) outBits.push('스트레스 ' + helpSigned(outingAct.stress));
      list.push({
        id: 'outing', cat: 'outing', icon: '🗺️', title: '외출·인연',
        html: '<p class="help-lead">지도 탭에서 지역을 고르면 그 주는 지역 외출이 돼요. 지역마다 가는 값과 열림 조건이 다르고, 그곳에서 만나는 사람이 한 명씩 있어요.</p>' +
          '<ul class="help-rows">' + regionRows + '</ul>' +
          '<div class="help-block"><h4>외출하면</h4><ul class="help-list">' +
            '<li>' + esc(outBits.join(' · ')) + '</li>' +
            '<li>처음 간 지역에서는 그곳 사람을 만나요. 호감도 +4예요. 다시 가면 호감도 +2.5.</li>' +
          '</ul></div>' +
          '<div class="help-block"><h4>사람과 인연 쌓기</h4><ul class="help-list">' +
            '<li>지역에 다녀온 다음 주부터 ' + B.npcVisitWeeks + '주 동안만 그 사람과 이야기와 선물을 할 수 있어요. 이야기는 주 1회, 호감도 +1.8 · 행복도 +1이에요.</li>' +
            '<li>선물은 좋아하는 것 +9 · 보통 +4 · 싫어하는 것 +1.5예요. 호감도가 높을수록 조금씩 적게 올라요.</li>' +
            '<li>호감도가 ' + (B.affStages || []).join(' · ') + '에 닿으면 그 사람만의 이야기가 하나씩 열려요. 호감도는 최대 ' + B.affMax + '.</li>' +
            '<li>인연 수첩은 교감 화면의 「인연 수첩」 버튼이나 도감 · 앨범의 「인연 수첩」 탭에서 봐요. 한 번이라도 대화하거나 선물한 사람은 좋아하는 선물이 열려요.</li>' +
            '<li><b>생일 주</b> 마을 사람 9명은 해마다 <span class="nb">같은 달·주</span>에 생일이 있어요 — 인연 수첩과 지역 화면에 <span class="nb">「생일: N월 N주」로</span> 보여요. 생일 주에 만난 사람 카드에는 「🎂 생일 주」 배지와 생일 인사가 뜨고, 그 사람과 이야기하거나 선물을 주면 생일 전용 반응과 함께 추억 앨범에 「생일 축하」 카드가 한 장 남아요. 노아의 생일(' + (D.NOAH_BIRTHDAY ? D.NOAH_BIRTHDAY.month + '월 ' + D.NOAH_BIRTHDAY.week + '주' : '4월 1주') + ')에는 홈에 「오늘은 노아의 생일」 카드가 떠요. 생일 이벤트는 호감도·능력치·소지금을 더 주지 않아요.</li>' +
          '</ul></div>'
      });

      /* ---------- 7. 축제 · 대회 ---------- */
      var festRows = D.FESTIVALS.map(function (f) {
        var stat = statName(f.stat);
        var ranks = ['S', 'A', 'B', 'C', 'D'].map(function (k) {
          var r = f.ranks[k]; if (!r) return '';
          return k + ' ' + r.gold + ' G' + (r.rep ? ' · 평판 ' + r.rep : '');
        }).filter(Boolean).join(' / ');
        return '<li class="help-row help-row--col" data-help-fest="' + f.id + '">' +
          '<b>' + esc(f.name) + ' <em>' + esc(f.season + ' ' + f.week + '주 · ' + stat + ' · ' + f.cost + ' G') + '</em></b>' +
          '<span>' + esc('점수 = ' + stat + ' 60% + 미니게임 40% · 86↑ S · 70↑ A · 55↑ B · 40↑ C · 그 아래 D') + '</span>' +
          '<span>' + esc('보상 · ' + ranks + (f.souvenir && D.ITEM_MAP[f.souvenir] ? ' · S~B 등급은 선물로 줄 수 있는 기념품 ' + D.ITEM_MAP[f.souvenir].name : '')) + '</span>' +
          '<span>' + esc('미니게임 · ' + (f.mgName || '축제 미니게임') + ' — ' + (f.mgHow || '')) + '</span>' +
        '</li>';
      }).join('');
      var tourRows = D.TOURNAMENTS.map(function (t) {
        var statTxt = (t.stats || []).map(statName).join(' · ');
        var req = helpReqText(t.req);
        var rivals = (t.rivals || []).map(function (r) { return r.name + ' ' + r.base + '점'; }).join(', ');
        var prizes = (t.prizes || []).map(function (p, i) {
          return (i + 1) + '위 ' + p.gold + ' G' + (p.rep ? ' · 평판 ' + p.rep : '') + (p.item && D.ITEM_MAP[p.item] ? ' · ' + D.ITEM_MAP[p.item].name : '');
        }).join(' / ');
        return '<li class="help-row help-row--col" data-help-tour="' + t.id + '">' +
          '<b>' + esc(t.name) + ' <em>' + esc(t.week + '주 · ' + statTxt + ' · ' + t.cost + ' G') + '</em></b>' +
          '<span>' + esc('참가 조건 · ' + (req || '없음') + ' · 경쟁자 ' + rivals) + '</span>' +
          '<span>' + esc('점수 = 두 능력치 평균 60% + 미니게임 40% · ' + prizes) + '</span>' +
          '<span>' + esc('미니게임 · ' + (t.mgName || '대회 미니게임') + ' — ' + (t.mgHow || '')) + '</span>' +
        '</li>';
      }).join('');
      list.push({
        id: 'events', cat: 'outing', icon: '🎪', title: '축제·대회',
        html: '<p class="help-lead">축제와 전국 대회는 정해진 주에만 열려요. 그 주가 되면 홈에 배너가 뜨고, 일정 1칸을 써서 참가해요.</p>' +
          '<p class="help-note-line">지도 화면 맨 위의 <b>「다가오는 일정」</b> 카드는 지금 주차에서 가장 가까운 축제 · 전국 대회 · 마을 사람 생일을 3개까지 보여 줘요 — 이번 주면 「이번 주」, 아니면 「N주 뒤」로 적히고, 이미 지난 일정은 빠져요. 노아의 생일도 해마다 4월 1주에 돌아와요. 줄을 누르면 관련 화면으로 가요 — 이번 주 축제는 축제 화면(바로 「축제 참가하기」), 다른 주 축제는 열리는 지역, 대회는 대회 정보, 생일은 그 사람의 지역, 노아 생일은 홈. 같은 주에 이미 참가한 축제와 대회는 「참가 완료」 표시와 등급 · 순위가 붙고, 축하한 노아 생일은 「축하 완료」 표시가 붙어요. 그 아래 <b>「지난 일정」</b>을 펼치면 연차 칩(1년차 ~ 현재 연차, 예: 1년차 14)으로 연차를 골라 그 해에 이미 지나간 축제 · 대회 · 생일을 최근 것부터 보여 줘요. 고른 연차가 지금 연차면 참가 현황을 「지금까지 연 축제 1/2 참가 · 대회 1/1 참가」처럼 지금까지 열린 (이번 주까지 포함) 축제 · 대회 기준으로 한 줄로 요약하고, 지난 연차는 그 해 전체 기준 (「축제 2/4 참가」)으로 요약해요. 목록 위의 참가 여부 필터 칩 (전체 · 참가 완료 · 미참가, 예: 참가 완료 2)으로 참가 완료한 축제 · 대회만 또는 미참가만 모아 볼 수 있어요 — 생일 줄은 참가 기록이 없어 참가 완료 · 미참가 필터에서 빠져요. 참가한 축제와 대회는 「참가 완료」와 등급 · 순위, 참가하지 않았으면 「미참가」, 축하한 노아 생일은 「축하 완료」가 붙어요(마을 사람 생일은 표시가 없어요). 고른 연차에 지난 일정이 없으면 「이 해에는 지난 일정이 없어요.」라고 안내하고, 필터 결과가 없으면 「참가 완료한 축제·대회가 없어요.」 · 「지난 축제·대회에 모두 참가했어요.」 · 「아직 지난 축제·대회가 없어요.」처럼 까닭에 맞게 안내해요. 3년 동안 지난 일정이 하나도 없으면(1~3주차) 「지난 일정」 섹션은 나타나지 않아요. 그 아래 <b>「3년 회고」</b>를 펼치면 1 · 2 · 3년차 카드에 참가 배지가 모여요 — 축제는 「축제 2/4 참가」 · 등급 분포(예: S 1 · A 1), 대회는 「대회 1/2 참가」 · 대회별 순위(예: 연극제 1위), 노아 생일은 축하 · 미축하 · 생일 전 배지로 보여 주고, 지금 연차는 「지금까지」 태그와 함께 지금까지 열린 일정만 분모로 세요. 참가 기록이 하나도 없는 연차는 「아직 기록이 없어요.」라고 안내해요. 노아 생일 축하는 마지막으로 축하한 해 하나만 세이브에 남아서, 그보다 앞선 해는 생일 배지를 보여 주지 않아요. 3년이 끝나면 결말 화면의 「이번 3년의 기록」에도 3년 참가 요약(축제 · 대회 · 노아 생일)이 한 줄 더해져요. 「3년 회고」의 연차 카드마다 있는 「이 해 지난 일정 보기 · 14개」 버튼을 누르면 「지난 일정」 카드가 펼쳐지고 그 연차 칩이 선택된 채로 그 카드로 스크롤 · 포커스가 옮겨져요(참가 여부 필터는 「전체」로 돌아가요). 그 해에 지난 일정이 없으면 버튼 대신 「이 해에는 지난 일정이 없어요.」라고 안내해요. 그 아래 <b>「그 해 지난 일정 보기 · 6개」</b> 접이 버튼을 누르면 그 해에 지난 축제 · 대회 줄 (생일 제외)이 연차 카드 안에서 펼쳐지고, 줄을 누르면 「지난 일정」 목록과 같은 읽기 전용 상세가 열려요 — 상세 바닥의 「관련 화면 보기」로 그 일정의 지역 화면이나 대회 정보 화면으로 가고, 닫으면 펼친 목록 · 연차 선택 · 필터 · 스크롤 그대로 누른 줄로 돌아와요. 기본은 접혀 있고, 지난 축제 · 대회가 없는 해는 「이 해에는 지난 축제·대회가 없어요.」라고 안내해요. 결말 카드를 PNG로 저장하면 「이번 3년의 기록」 아래에 3년 참가 요약 한 줄과 등급 · 순위 줄도 함께 들어가요 — 도감에서 다시 여는 기록 카드는 참가 요약이 저장돼 있지 않아 「기록 없음」으로 적혀요. 3년이 끝나면 1 · 2 · 3년차를 모두 골라 볼 수 있고, 다가오는 일정이 없다고 안내해요. <b>「3년 회고」 연차 카드의 축제 · 대회 · 노아 생일 배지는 누를 수 있는 버튼</b>이에요 — 참가한 축제 · 대회 배지를 누르면 「지난 일정」 카드가 펼쳐지고 그 연차 · 참가 완료 필터로 그 해에 참가한 축제 · 대회만 모아 보여 주며, 참가 기록이 없는 배지를 누르면 미참가 필터로 보여 줘요. 노아 생일 배지를 누르면 전체 필터로 그 해 노아 생일 줄로 옮겨 가고, 고른 배지에 해당하는 줄로 포커스 · 스크롤이 옮겨져요. 결말 화면 「이번 3년의 기록」 안 3년 참가 요약 아래에는 <b>「연차별 요약 보기」</b> 버튼이 있어요 — 누르면 1 · 2 · 3년차 각각의 축제 · 대회 · 노아 생일 한 줄 요약을 펼쳐 볼 수 있고, 기본은 접혀 있어요. 그 아래 1 · 2 · 3년차 줄은 누를 수 있는 버튼이에요 — 누르면 결말 화면을 닫지 않고 그 해의 참가 배지와 지난 일정을 모은 읽기 전용 「연차 회고」 시트가 열려요. 시트 위쪽의 1 · 2 · 3년차 칩으로 해를 바꿔 볼 수 있고, 「지난 일정」 머리 아래의 종류별 필터 칩(전체 · 축제 · 대회 · 생일, 예: 대회 2)으로 그 해에 지난 축제만 · 대회만 · 생일만 모아 볼 수 있어요 — 칩에는 그 해의 해당 개수가 붙고, 연차 칩으로 해를 바꿔도 고른 종류는 그대로 남으며 그 해에 그 종류가 없으면 「이 해에는 지난 대회가 없어요.」처럼 까닭에 맞게 안내해요. 시트를 새로 열면 종류는 「전체」로 돌아가요. 그 아래 참가 여부 필터 칩 (전체 · 참가 완료 · 미참가, 예: 참가 완료 6)으로 참가 완료한 축제 · 대회만 또는 미참가만 모아 볼 수 있어요 — 생일을 고르면 참가 기록이 없어 참가 여부 필터 줄 대신 안내를 보여 주고, 연차 칩으로 해를 바꿔도 고른 참가 여부는 그대로 남으며 시트를 새로 열면 참가 여부도 전체로 돌아가요. 참가 여부 때문에 0줄이면 참가 완료한 축제가 없어요, 미참가에서 볼 수 있어요, 지난 축제에 모두 참가했어요, 아직 지난 축제나 대회가 없어요 같은 안내를 까닭에 맞게 보여 줘요. 시트 안의 참가 배지는 읽기 전용이라 눌러도 필터가 바뀌지 않아요. 「지난 일정」의 축제 · 대회 줄은 지난 일정 상세 버튼이에요 — 누르면 시트를 떠나지 않고 그 일정의 읽기 전용 상세가 시트 위에 열려 축제 · 대회 이름, 연차 · 주차, 참가 여부, 등급 · 순위, 얻은 것(소지금 · 평판 · 기념품 · 트로피)을 세이브에 남은 기록만으로 보여 줘요. 미참가 줄은 미참가 안내만 보여 주고, 생일 줄은 상세 없이 목록에만 있어요. 상세의 닫기 · ✕ · 바깥 막이나 Esc를 누르면 상세만 닫히고 보던 목록 · 스크롤 · 필터 그대로 누른 줄로 돌아와요. 지도 화면의 「지난 일정」 목록에 있는 축제 · 대회 줄도 같은 상세 버튼이에요 — 누르면 지도를 떠나지 않고 같은 읽기 전용 상세가 열리고, 상세 바닥의 「관련 화면 보기」를 누르면 그 일정의 지역 화면이나 대회 정보 화면으로 가요. 지도의 생일 줄은 상세 없이 예전처럼 관련 화면으로 바로 가요. 상세의 닫기 · ✕ · 바깥 막이나 Esc를 누르면 상세만 닫히고 보던 목록 · 연차 · 종류와 참가 여부 필터 · 스크롤 그대로 누른 줄로 돌아와요. 상세 위쪽의 「‹ 이전」 · 「다음 ›」 버튼으로 지금 목록(연차 · 종류 · 참가 여부 필터를 적용한 순서) 안의 이전 · 다음 일정으로 옮겨 볼 수 있어요 — 상세 막대에 「N번째 / 전체 M개」로 위치를 보여 주고, 버튼의 읽기 이름에도 위치와 일정 이름이 들어 있어요. 생일 줄은 상세가 없어 이동에서 빠지고, 처음 일정에서는 「이전」 · 마지막 일정에서는 「다음」이 꺼지며, 이동할 일정이 하나뿐이면 막대가 보이지 않아요. 이동해도 출처 · 연차 · 필터 · 목록 스크롤은 그대로이고, 닫으면 마지막으로 본 일정 줄로 돌아와요. 지도에서 「관련 화면 보기」로 지역 화면이나 대회 정보 화면에 갔다가 뒤로 · 지도 탭으로 돌아오면, 보고 있던 연차 · 종류 · 참가 여부 필터와 「3년 회고」 펼침이 그대로 이어지고, 지도 머리 아래의 「마지막으로 본 일정」 막대에 마지막으로 본 일정 이름 · 연차 · 종류 · 참가 여부 · 위치 「N번째 / 전체 M개」가 보여요. 그 줄은 강조된 채로 그 위치로 스크롤 · 포커스가 옮겨지고, 「그 줄로 가기」 버튼을 누르면 다시 그 줄로 가요. 막대의 이름 칸 「상세 다시 보기」를 누르면 마지막으로 본 일정의 상세를 1탭으로 다시 열고, 닫으면 막대 · 강조된 줄 · 필터가 그대로 남아요. 상세 없이 바로 관련 화면으로 가는 「다가오는 일정」 줄이나 「지난 일정」의 생일 줄에서 나갔다가 돌아와도 같은 「마지막으로 본 일정」 막대 · 강조된 줄 · 스크롤 · 포커스가 나와요 — 이 줄들은 상세가 없어 막대의 「상세 다시 보기」 힌트는 숨고 이름 칸은 눌리지 않아요. 막대의 ✕ · 연차 · 종류나 참가 여부 필터 · 접이 · 다른 일정 열기를 하면 표시가 사라져요. 닫기 · ✕ · 바깥을 누르거나 Esc를 누르면 시트가 닫히며 누른 줄로 돌아와요. 3년이 끝난 직후에는 지도 화면으로 가지 않아요 — 끝난 세이브에서 지도로 가면 탭바가 열린 채 4년차 홈으로 이어져 결말 화면으로 돌아오지 못하기 때문이에요. 목록 위의 종류별 필터 칩 (전체 · 축제 · 대회 · 생일, 예: 대회 1) 칩으로 그 해에 지난 축제만 · 대회만 · 생일만 모아 볼 수 있어요 — 종류 칩에는 그 해의 해당 개수가 붙고, 생일을 고르면 참가 기록이 없어 참가 여부 필터 없이 생일 줄을 모두 보여 줘요. 종류를 고른 채로 참가 여부 필터를 함께 쓸 수 있고, 고른 종류와 참가 여부에 지난 일정이 없으면 「이 해에는 지난 대회가 없어요.」 같은 안내가 까닭에 맞게 나와요. 「3년 회고」의 축제 · 대회 · 노아 생일 배지는 종류별 필터와 함께 골라져 축제 배지는 그 해의 축제만, 대회 배지는 그 해의 대회만, 노아 생일 배지는 생일만 모아 보여 줘요.</p>' +
          '<div class="help-sub">축제 ' + D.FESTIVALS.length + '종 <em>매년 한 번씩</em></div><ul class="help-rows">' + festRows + '</ul>' +
          '<p class="help-note-line">축제는 그해에 한 번만 나갈 수 있어요. 점수가 높을수록 상금과 평판이 커지고, S~B 등급은 선물로 줄 수 있는 기념품도 받아요.</p>' +
          '<div class="help-sub">전국 대회 ' + D.TOURNAMENTS.length + '종 <em>3년 중 한 번씩</em></div><ul class="help-rows">' + tourRows + '</ul>' +
          '<p class="help-note-line">대회는 기본 점수 ±3 안에서 오가는 경쟁자 2명보다 점수가 높은 순서로 1~3위가 정해져요. 1위만 트로피를 받아요.</p>'
      });

      /* ---------- 8. 유적 탐험 ---------- */
      var dg = D.DUNGEON;
      var floorRows = (dg.floors || []).map(function (f) {
        var enemies = (f.enemies || []).map(function (id) { return (dg.enemies[id] || {}).name || id; }).join(' · ');
        return '<li class="help-row"><b>' + f.n + '층 ' + esc(f.name) + '</b><span>' + esc((f.sub || '') + ' · ' + enemies) + '</span></li>';
      }).join('');
      var actRows = (dg.acts || []).map(function (a) {
        return '<li class="help-row help-row--col"><b>' + esc(a.name) + ' <em>' + esc(statName(a.stat) + ' · 명중 ' + pct(a.hit) + '%') + '</em></b><span>' + esc(a.desc || '') + '</span></li>';
      }).join('');
      var pathReq = helpReqText((D.REGION_MAP[D.DUNGEON.region] || {}).req);
      var boss = dg.boss, deepBoss = dg.deepBoss;
      list.push({
        id: 'dungeon', cat: 'adventure', icon: '🗝️', title: '유적 탐험',
        html: '<p class="help-lead">지도 → 모험의 길에서 만나는 <span class="nb">「' + esc(dg.name) + '」이에요</span>. 모험의 길은 ' + esc(pathReq) + '에 열려요. 세 층을 정복하면 심층 두 층이 열려요.</p>' +
          '<div class="help-block"><h4>들어가기</h4><ul class="help-list">' +
            '<li>입장료 ' + dg.entry.gold + ' G · 피로 +' + dg.entry.fatigue + ' · 스트레스 +' + dg.entry.stress + '. 한 주에 한 번, 피로 96 이상이면 들어갈 수 없어요.</li>' +
            '<li>기운 최대치 = ' + dg.hpBase + ' + 체력 × ' + dg.hpPerStamina + ' (최대 ' + dg.hpMax + '). 층을 내려가며 회복도 해요.</li>' +
            '<li>층마다 전투 · 보물상자 · 함정 · 제단 이벤트가 번갈아 나와요. 고르는 대로 보상과 피해가 달라져요.</li>' +
          '</ul></div>' +
          '<div class="help-sub">층 구성 ' + dg.floors.length + '층 <em>기본 3층 + 심층 2층</em></div><ul class="help-rows">' + floorRows + '</ul>' +
          '<div class="help-sub">전투 행동 ' + dg.acts.length + '가지</div><ul class="help-rows">' + actRows + '</ul>' +
          '<div class="help-block"><h4>보상</h4><ul class="help-list">' +
            '<li>3층 보스 · ' + boss.gold[0] + '~' + boss.gold[1] + ' G · 평판 +' + boss.rep + (boss.gift && D.ITEM_MAP[boss.gift] ? ' · ' + D.ITEM_MAP[boss.gift].name + ' (선물)' : '') + '</li>' +
            '<li>5층 고대 수호자 · ' + deepBoss.gold[0] + '~' + deepBoss.gold[1] + ' G · 평판 +' + deepBoss.rep + (deepBoss.gift && D.ITEM_MAP[deepBoss.gift] ? ' · ' + D.ITEM_MAP[deepBoss.gift].name + ' (선물)' : '') + '</li>' +
            '<li>3층을 한 번 정복하면 제단 뒤의 계단이 열려, 4층 숨겨진 보물고와 5층 고대 수호자의 홀로 내려갈 수 있어요.</li>' +
          '</ul></div>'
      });

      /* ---------- 9. 결말 · 2회차 ---------- */
      var regularRows = (D.ENDING_LIST || []).filter(function (e) { return e.rank !== 'hidden'; }).map(function (e) {
        return '<li class="help-row help-row--col"><b>' + esc(e.title) + '</b><span>' + esc(e.hint || '') + '</span></li>';
      }).join('');
      var pb = global.NM_GAME && global.NM_GAME.PLUS_BONUS ? global.NM_GAME.PLUS_BONUS : { gold: 100, stats: 3, reputation: 2 };
      var lb = B.loopBonus || { gold: 100, reputation: 1 };
      list.push({
        id: 'endings', cat: 'ending', icon: '🏆', title: '결말·2회차',
        html: '<p class="help-lead">' + totalWeeks + '주, 3년을 보내면 졸업해요. 조건을 채운 결말이 열리고, 그중 하나를 골라 노아의 마지막 장을 정해요.</p>' +
          '<ul class="help-list">' +
            '<li>결말은 모두 ' + D.ENDING_LIST.length + '종이에요 — 일반 ' + regularN + '종 + 숨김 ' + hiddenN + '종. 「평범하지만 행복한 삶」은 조건이 없어서 언제나 고를 수 있어요.</li>' +
            '<li>조건을 아직 못 채운 결말은 졸업 화면에서 잠겨 있고 조건과 가는 길만 보여요. 조건을 하나도 못 채웠다면 고를 수 있는 건 「평범하지만 행복한 삶」뿐이에요.</li>' +
            '<li>홈의 꿈 보드에서 결말별 조건 달성률과 부족한 점을 미리 보고 꽂아 둘 수 있어요. 결말 목록은 가까운 순 · 기본 순 · 달성한 결말 먼저 칩으로 골라 보고, 카드마다 가장 부족한 능력치를 「감성 +12 필요」 같은 짧은 칩으로 알려 줘요. 숨김 결말은 꿈 보드와 도감의 「달성 힌트 보기」 버튼에서 단서를 봐요.</li>' +
            '<li>졸업한 결말은 엔딩 도감에 남아요. 결말 화면에서 1년 뒤 후일담 편지 · 이번 3년의 기록을 볼 수 있고, 1080×1440 PNG 결말 카드로 저장할 수도 있어요. 「이번 3년의 기록」 안 「연차별 요약 보기」를 펼치면 나오는 1 · 2 · 3년차 줄을 누르면 그 해의 참가 배지와 지난 일정을 담은 읽기 전용 「연차 회고」 시트가 열려요. 시트 안 「지난 일정」에서는 종류별 필터 칩(전체 · 축제 · 대회 · 생일)으로 축제만 · 대회만 · 생일만 모아 볼 수 있어요. 참가 여부 필터 칩 (전체 · 참가 완료 · 미참가)도 골라서 참가한 것만 또는 미참가만 모아 볼 수 있고, 생일을 고르면 참가 여부 필터 대신 안내가 보여요. 시트 「지난 일정」의 축제 · 대회 줄을 누르면 그 일정의 상세(연차 · 주차, 참가 여부, 등급 · 순위, 얻은 것)가 시트 위에 열리고, 닫으면 보던 목록 · 필터로 돌아와요. 지도 화면 「지난 일정」의 축제 · 대회 줄도 같은 상세를 열고, 바닥의 「관련 화면 보기」로 지역 · 대회 정보 화면으로 갈 수 있어요. 지도 「3년 회고」 연차 카드의 「그 해 지난 일정 보기」를 펼쳐 축제 · 대회 줄을 누르면 같은 상세가 열려요. 상세 위쪽의 「‹ 이전」 · 「다음 ›」 버튼으로 그 목록 안의 이전 · 다음 일정으로 옮겨 볼 수 있고, 위치는 「N번째 / 전체 M개」로 보여 줘요. 지도에서 「관련 화면 보기」로 다녀와 돌아오면 「마지막으로 본 일정」 막대와 강조된 줄로 돌아온 자리를 알려 주고, 연차 · 필터 · 「3년 회고」 펼침은 그대로예요. 막대의 「상세 다시 보기」를 누르면 그 일정의 상세를 1탭으로 다시 열 수 있어요. 상세 없이 바로 가는 「다가오는 일정」 줄 · 「지난 일정」 생일 줄도 돌아오면 같은 막대로 알려 주고, 상세가 없어 「상세 다시 보기」 힌트는 숨겨요.</li>' +
          '</ul>' +
          '<div class="help-sub">일반 결말 ' + regularN + '종 <em>조건을 채우면 열려요</em></div><ul class="help-rows">' + regularRows + '</ul>' +
          '<div class="help-block"><h4>2회차 — 계승 보너스</h4><ul class="help-list">' +
            '<li>결말을 하나라도 본 뒤 새 게임에서 「계승 보너스 받기」를 고르면 2회차로 시작해요.</li>' +
            '<li>2회차 시작 보너스 · 소지금 +' + pb.gold + ' G · 성장 능력치 8종 +' + pb.stats + ' · 평판 +' + pb.reputation + '</li>' +
            '<li>1주차에 「이어진 인연」 보너스로 소지금 +' + lb.gold + ' G · 평판 +' + lb.reputation + '을 더 받아요.</li>' +
            '<li>도감 · 앨범 · 업적 · 칭호는 회차가 바뀌어도 그대로 남아요.</li>' +
          '</ul></div>'
      });

      /* ---------- 10. 기록 · 저장 · 백업 ---------- */
      var lastB = (S && S.lastFullBackup) ? S.lastFullBackup() : null;
      var lastLine = lastB
        ? '이 기기의 마지막 전체 백업 · ' + formatSlotTime(lastB.at) + (lastB.size ? ' · ' + helpBytes(lastB.size) : '')
        : '이 기기에서는 아직 전체 백업을 내보내지 않았어요.';
      var achN = (D.ACHIEVEMENTS || []).length;
      list.push({
        id: 'records', cat: 'record', icon: '💾', title: '기록·저장·백업',
        html: '<p class="help-lead">모든 기록은 이 브라우저의 localStorage에 저장돼요. 다른 기기나 시크릿 창과 저절로 공유되지는 않아요.</p>' +
          '<div class="help-block"><h4>자동 저장</h4><p>일정을 실행할 때마다 자동으로 저장돼요. 타이틀의 「이어하기」로 이어서 시작해요.</p></div>' +
          '<div class="help-block"><h4>저장 슬롯 ' + (S ? S.SLOT_COUNT : 3) + '개 <em>설정 → 저장</em></h4><ul class="help-list">' +
            '<li>「저장」으로 지금 진행을 슬롯에 담아 두고, 이미 기록이 있으면 덮어쓰기 확인을 해요. 「불러오기」로 그 시점부터 다시 시작해요.</li>' +
            '<li>「✎ 이름」으로 슬롯에 이름을 붙여 둘 수 있어요. 최대 ' + (S ? S.SLOT_NAME_MAX : 12) + '자예요.</li>' +
            '<li>슬롯에는 진행 세이브만 담겨요. 엔딩 도감 · 추억 앨범 · 업적 · 칭호는 슬롯과 따로 보관돼요.</li>' +
          '</ul></div>' +
          '<div class="help-block"><h4>전체 백업 <em>기기를 바꿀 때</em></h4><ul class="help-list">' +
            '<li>설정 → 저장 → 「전체 백업 내보내기」는 진행 세이브 + 엔딩 도감 · 추억 앨범 · 노아의 일기 · 성장 기록 · 업적 · 칭호 · 프리셋 · 슬롯 ' + (S ? S.SLOT_COUNT : 3) + '개의 이름과 시각 · 설정을 <span class="nb">noah-maker-backup-YYYYMMDD.json</span> 한 파일에 담아요.</li>' +
            '<li>「전체 백업 가져오기」는 파일을 확인한 뒤 지금 기록을 통째로 덮어써요. 되돌릴 수 없어요. 예전 진행 전용 JSON도 그대로 가져올 수 있어요.</li>' +
            '<li>마지막으로 내보낸 날짜와 크기는 설정 → 저장의 「마지막 전체 백업」 줄에 남아요.</li>' +
            '<li>백업 파일에는 암호화나 체크섬이 없어요. 다른 사람에게 보내지 말고 내 기기 · 내 계정에만 보관해 주세요.</li>' +
            '<li class="help-last-backup" id="help-last-backup">' + esc(lastLine) + '</li>' +
          '</ul></div>' +
          '<div class="help-block"><h4>기록 모아 보기</h4><ul class="help-list">' +
            '<li><b>엔딩 도감 · 추억 앨범 · 인연 수첩</b> — 홈의 「엔딩 도감」 또는 설정에서. 결말 ' + D.ENDING_LIST.length + '종 · 남긴 기억 · 마을 사람 ' + Object.keys(D.NPCS || {}).length + '명의 인연.</li>' +
            '<li><b>도감 검색 · 가방 소지품 검색</b> — 엔딩 도감 · 추억 앨범 · 인연 수첩 위 검색창에 결말 제목 · 키워드, 기억 내용, 사람 이름 · 지역을 치면 1자부터 바로 걸러 주고, 「전체 · 달성 · 미달성」 필터로 모은 결말만 골라 볼 수 있어요. 미달성 결말은 번호와 「달성 힌트 보기」만 찾히고 제목 · 조건은 검색에도 드러나지 않아요. 가방 소지품은 가방 화면 「소지품」 위 검색창에서 찾아요.</li>' +
            '<li><b>업적 · 칭호</b> — ' + achN + '종. 업적 화면 맨 위의 달성 임박 상자에서 진행 중인 업적 중 가까운 것을 먼저 보여 줘요. 달성하면 칭호를 달아 홈에 보여 줄 수 있어요. 보상은 칭호뿐이라 능력치 · 소지금은 그대로예요.</li>' +
            '<li><b>노아의 일기</b> — 홈의 「노아의 일기」에서 연차 · 계절 · 기분 필터로 그 주의 한 줄을 봐요. 위 검색창에 일기 문장 · 활동 이름 · 주차를 치면 1자부터 바로 걸러 주고, 일기장 맨 위 기분 요약에서 전체 편수와 가장 많았던 기분 · 비율을 볼 수 있어요. 일기장을 닫으면 검색어와 필터는 초기화돼요.</li>' +
            '<li><b>성장 그래프</b> — 능력치 화면의 성장 그래프에서 최근 12주 · 전체 추이를 봐요.</li>' +
          '</ul></div>' +
          '<div class="help-block"><h4>초기화</h4><ul class="help-list">' +
            '<li>「처음부터 다시 시작」은 자동 저장과 슬롯 ' + (S ? S.SLOT_COUNT : 3) + '개를 지워요. 도감 · 앨범 · 업적 · 칭호는 남아요.</li>' +
            '<li>「도감 · 앨범까지 전부 초기화」는 영구 기록과 보관한 계획 프리셋까지 지워요. 되돌릴 수 없어요.</li>' +
          '</ul></div>'
      });

      /* 검색용 순수 텍스트 — 화면에 그릴 HTML에서 태그를 걷어 낸다 */
      var tmp = document.createElement('div');
      list.forEach(function (s) {
        tmp.innerHTML = s.html;
        s.text = (tmp.textContent || '').replace(/\s+/g, ' ').trim();
        s.catLabel = HELP_CAT_LABEL[s.cat] || s.cat;
      });
      return list;
    },
    helpMatch: function (s, q) {
      if (!q) return true;
      var hay = (s.title + ' ' + s.text).toLowerCase().replace(/\s+/g, ' ');
      if (hay.indexOf(q) >= 0) return true;
      var sq = q.replace(/ /g, '');
      return !!sq && hay.replace(/ /g, '').indexOf(sq) >= 0;
    },
    helpIsOpen: function (id, q, cat) {
      if (UI.helpOpenMap && typeof UI.helpOpenMap[id] === 'boolean') return UI.helpOpenMap[id];
      if (q) return true;            /* 검색 결과는 펼쳐서 보여 준다 */
      if (cat && cat !== 'all') return true;
      return id === 'basics';
    },
    helpScrollTop: function () {
      var b = document.getElementById('help-body');
      if (b) b.scrollTop = 0;
    },
    setHelpQuery: function (q, syncInput) {
      UI.helpQuery = String(q == null ? '' : q).slice(0, 30);
      UI.helpOpenMap = {};
      UI.renderHelp();
      UI.helpScrollTop();
      if (syncInput && UI.syncHelpControls) UI.syncHelpControls();
      return UI.helpQuery;
    },
    setHelpCat: function (cat) {
      if (HELP_CATS.indexOf(cat) < 0) cat = 'all';
      UI.helpCat = cat;
      UI.helpOpenMap = {};
      UI.renderHelp();
      UI.helpScrollTop();
      return UI.helpCat;
    },
    toggleHelp: function (id) {
      var list = UI.helpSections();
      var sec = list.filter(function (s) { return s.id === id; })[0];
      if (!sec) return null;
      var q = UI.helpQueryClean(UI.helpQuery || '');
      var cur = UI.helpIsOpen(id, q, UI.helpCat || 'all');
      UI.helpOpenMap = UI.helpOpenMap || {};
      UI.helpOpenMap[id] = !cur;
      UI.renderHelp();
      var btn = document.getElementById('help-head-' + id);
      if (btn && btn.focus) { try { btn.focus({ preventScroll: true }); } catch (e) {} }
      return { id: id, open: !cur };
    },
    syncHelpControls: function () {
      var input = document.getElementById('help-search');
      if (input && input.value !== (UI.helpQuery || '')) input.value = UI.helpQuery || '';
      var clear = document.getElementById('help-search-clear');
      if (clear) clear.hidden = !UI.helpQueryClean(UI.helpQuery || '');
      $all('#help-cats .help-cat').forEach(function (b) {
        var on = (b.getAttribute('data-help-cat') || 'all') === (UI.helpCat || 'all');
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
    },
    renderHelp: function () {
      var body = document.getElementById('help-body');
      if (!body) return;
      var q = UI.helpQueryClean(UI.helpQuery || '');
      var cat = UI.helpCat || 'all';
      if (HELP_CATS.indexOf(cat) < 0) cat = 'all';
      var sections = UI.helpSections();
      var visible = sections.filter(function (s) {
        return (cat === 'all' || s.cat === cat) && UI.helpMatch(s, q);
      });
      UI.syncHelpControls();
      var html = '';
      if (q) {
        html += '<p class="help-meta" id="help-meta">「' + esc(q) + '」 검색 결과 ' + visible.length + '개' +
          (cat !== 'all' ? ' · ' + esc(HELP_CAT_LABEL[cat]) + ' 분류' : '') + '</p>';
      }
      visible.forEach(function (s) {
        var open = UI.helpIsOpen(s.id, q, cat);
        html += '<section class="help-item' + (open ? ' is-open' : '') + '" data-help-section="' + s.id + '" data-help-cat="' + s.cat + '">' +
          '<h3 class="help-item__h"><button class="help-item__head" type="button" id="help-head-' + s.id + '" data-help-toggle="' + s.id + '"' +
            ' aria-expanded="' + (open ? 'true' : 'false') + '" aria-controls="help-panel-' + s.id + '">' +
            '<span class="help-item__icon" aria-hidden="true">' + s.icon + '</span>' +
            '<span class="help-item__title">' + esc(s.title) + '</span>' +
            '<span class="help-item__cat">' + esc(s.catLabel) + '</span>' +
            '<i class="help-item__chev" aria-hidden="true">▾</i>' +
          '</button></h3>' +
          '<div class="help-item__panel" id="help-panel-' + s.id + '" role="region" aria-labelledby="help-head-' + s.id + '"' + (open ? '' : ' hidden') + '>' + s.html + '</div>' +
        '</section>';
      });
      if (!visible.length) {
        html += '<div class="help-empty" id="help-empty"><b>찾는 내용이 없어요.</b>' +
          '<p>「' + esc(q) + '」 검색 결과가 없어요. 다른 낱말로 찾아보거나 검색어를 지워 보세요.</p>' +
          (cat !== 'all' ? '<p>지금은 「' + esc(HELP_CAT_LABEL[cat]) + '」 분류만 보고 있어요.</p>' : '') + '</div>';
      }
      html += '<p class="help-foot-note">도움말 숫자는 지금 버전(v<span id="help-game-version">' + esc(global.NM_STORE ? global.NM_STORE.GAME_VERSION : '') + '</span>) 기준이에요.</p>';
      body.innerHTML = html + '<div class="spacer"></div>';
    },
    helpState: function () {
      var q = UI.helpQueryClean(UI.helpQuery || '');
      var cat = UI.helpCat || 'all';
      var shown = $all('#help-body .help-item').map(function (el) {
        var id = el.getAttribute('data-help-section');
        return { id: id, cat: el.getAttribute('data-help-cat'), open: el.classList.contains('is-open'),
          expanded: (el.querySelector('.help-item__head') || {}).getAttribute ? el.querySelector('.help-item__head').getAttribute('aria-expanded') : null };
      });
      return { query: UI.helpQuery || '', q: q, cat: cat, open: UI.helpOpenMap || {}, visible: shown, meta: (document.getElementById('help-meta') || {}).textContent || '' };
    },
    /* v0.9.12 — 설정 → 저장: 마지막 전체 백업 기록 한 줄 */
    renderBackupLast: function () {
      var el = document.getElementById('backup-last');
      if (!el) return;
      var St = global.NM_STORE;
      var rec = (St && St.lastFullBackup) ? St.lastFullBackup() : null;
      if (!rec) {
        el.hidden = true;
        el.textContent = '';
        el.removeAttribute('data-at');
        el.removeAttribute('data-size');
        return;
      }
      el.textContent = '마지막 전체 백업 · ' + formatSlotTime(rec.at) + (rec.size ? ' · ' + helpBytes(rec.size) : '');
      el.setAttribute('data-at', String(rec.at));
      el.setAttribute('data-size', String(rec.size || 0));
      el.hidden = false;
    },
    collBackupNote: function () {
      return '<p class="coll-backup-note" id="coll-backup-note">도감과 앨범은 이 브라우저에만 남아요. 기기를 바꾸기 전에는 설정 → 저장 → <b>「전체 백업 내보내기」</b>로 한 파일에 담아 두세요.</p>';
    },

    /* ---------------- helpers ---------------- */
    toast: function (msg, ms) {
      var t = $('#toast');
      t.textContent = msg;
      t.hidden = false;
      clearTimeout(UI._toastTimer);
      UI._toastTimer = setTimeout(function () { t.hidden = true; }, ms || 2000);
    },
    vibrate: function (pattern) {
      if (!UI.settings || !UI.settings.vibrate) return;
      if (global.navigator && global.navigator.vibrate) {
        try { global.navigator.vibrate(pattern || 12); } catch (e) {}
      }
    },
    settings: null
  };

  global.NM_UI = UI;
  UI.accOverlay = accOverlay;
  UI.PORTRAIT_ANCHOR = PORTRAIT_ANCHOR;
})(window);
