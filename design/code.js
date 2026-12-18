// RunGrow 캡스톤 MVP 10개 화면 디자인 생성기 (좌우 대칭 정렬 · GPS/불필요 요소 제거)

(async () => {
  try {
    // 1. 폰트 안전 로드 (Noto Sans KR 없으면 Inter로 자동 대체)
    let fontFamily = 'Noto Sans KR';
    const fontMap = { Regular: 'Regular', Medium: 'Medium', Bold: 'Bold', Black: 'Black' };
    try {
      await figma.loadFontAsync({ family: 'Noto Sans KR', style: 'Regular' });
      for (const st of ['Medium', 'Bold', 'Black']) {
        try { await figma.loadFontAsync({ family: 'Noto Sans KR', style: st }); }
        catch (_) { fontMap[st] = 'Regular'; }
      }
    } catch (_) {
      fontFamily = 'Inter';
      await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
      let hasBold = false;
      try { await figma.loadFontAsync({ family: 'Inter', style: 'Bold' }); hasBold = true; } catch (_) {}
      fontMap.Regular = fontMap.Medium = 'Regular';
      fontMap.Bold = fontMap.Black = hasBold ? 'Bold' : 'Regular';
    }

    const page = figma.currentPage;
    page.name = 'RunGrow · 캡스톤 MVP (10 Screens)';

    const hex = {
      ink: '#111D43', blue: '#3747FF', indigo: '#7C8BFF', muted: '#69738D',
      bg: '#EEF1F8', line: '#DFE4EF', soft: '#E4E8FF', pink: '#F38EAF',
      green: '#15816B', mint: '#DAF2E7', red: '#E5484D', white: '#FFFFFF',
      board: '#DFE6F2', dark2: '#233158',
    };

    const rgb = (h) => ({
      r: parseInt(h.slice(1, 3), 16) / 255,
      g: parseInt(h.slice(3, 5), 16) / 255,
      b: parseInt(h.slice(5, 7), 16) / 255,
    });
    const paint = (key) => ({ type: 'SOLID', color: rgb(hex[key]) });
    const fill = (n, key) => { n.fills = key ? [paint(key)] : []; };
    const radius = (n, r) => { n.cornerRadius = r; };

    // 2. 핵심 레이아웃 헬퍼
    function box(parent, name, w, h, bg) {
      const n = figma.createFrame();
      n.name = name;
      if (parent) parent.appendChild(n);
      n.resize(w, h);
      fill(n, bg);
      n.clipsContent = false;
      return n;
    }

    function al(parent, name, w, dir = 'VERTICAL', gap = 12, pad = 0, bg) {
      const n = figma.createFrame();
      n.name = name;
      n.layoutMode = dir;
      if (parent) parent.appendChild(n);
      n.resize(w, 10);
      n.primaryAxisSizingMode = dir === 'VERTICAL' ? 'AUTO' : 'FIXED';
      n.counterAxisSizingMode = dir === 'VERTICAL' ? 'FIXED' : 'AUTO';
      n.itemSpacing = gap;
      n.paddingTop = n.paddingBottom = n.paddingLeft = n.paddingRight = pad;
      fill(n, bg);
      n.clipsContent = false;
      return n;
    }

    function text(parent, value, size = 14, weight = 'Regular', color = 'ink', w) {
      const n = figma.createText();
      n.name = String(value).replace(/\n/g, ' ').slice(0, 36);
      n.fontName = { family: fontFamily, style: fontMap[weight] || 'Regular' };
      n.fontSize = size;
      n.lineHeight = { unit: 'PERCENT', value: size >= 40 ? 120 : 145 };
      n.letterSpacing = { unit: 'PERCENT', value: -1.5 };
      n.characters = String(value);
      n.fills = [paint(color)];
      if (parent) parent.appendChild(n);
      if (w) {
        n.textAutoResize = 'HEIGHT';
        n.resize(w, Math.max(n.height, size));
      } else {
        n.textAutoResize = 'WIDTH_AND_HEIGHT';
      }
      return n;
    }

    function spread(parent, name, w) {
      const n = al(parent, name, w, 'HORIZONTAL', 0);
      n.primaryAxisAlignItems = 'SPACE_BETWEEN';
      n.counterAxisAlignItems = 'CENTER';
      return n;
    }

    function card(parent, name, bg = 'white', pad = 20) {
      const n = al(parent, name, 342, 'VERTICAL', 12, pad, bg);
      radius(n, 24);
      return n;
    }

    function heading(parent, title, action) {
      const n = spread(parent, title, 342);
      text(n, title, 18, 'Bold');
      if (action) text(n, action, 11, 'Bold', 'blue');
      return n;
    }

    function button(parent, label, tone = 'blue', w = 342, h = 52) {
      const n = al(parent, 'Button / ' + label, w, 'HORIZONTAL', 0, 0, tone);
      n.resize(w, h);
      n.primaryAxisSizingMode = 'FIXED';
      n.counterAxisSizingMode = 'FIXED';
      n.primaryAxisAlignItems = 'CENTER';
      n.counterAxisAlignItems = 'CENTER';
      radius(n, 16);
      const txtColor = (tone === 'blue' || tone === 'ink' || tone === 'red' || tone === 'dark2') ? 'white' : 'ink';
      text(n, label, 14, 'Bold', txtColor);
      return n;
    }

    function metrics(parent, items, w = 302, dark = false) {
      const r = spread(parent, 'Metrics', w);
      for (const [value, label] of items) {
        const s = al(r, 'Stat', Math.floor(w / items.length) - 4, 'VERTICAL', 3);
        s.counterAxisAlignItems = 'CENTER';
        text(s, value, 21, 'Bold', dark ? 'white' : 'ink');
        text(s, label, 11, 'Regular', dark ? 'indigo' : 'muted');
      }
      return r;
    }

    function pills(parent, labels, selected = 0, w = 342) {
      const p = al(parent, 'Segmented', w, 'HORIZONTAL', 4, 4, 'line');
      radius(p, 16);
      const cell = (w - 8 - (labels.length - 1) * 4) / labels.length;
      labels.forEach((v, i) => {
        const c = al(p, 'Option / ' + v, cell, 'HORIZONTAL', 0, 8, i === selected ? 'white' : null);
        radius(c, 12);
        c.primaryAxisAlignItems = 'CENTER';
        text(c, v, 11, i === selected ? 'Bold' : 'Medium', i === selected ? 'ink' : 'muted');
      });
      return p;
    }

    function inputField(parent, label, value, placeholder = false, w = 302) {
      const wrap = al(parent, 'Field / ' + label, w, 'VERTICAL', 6);
      text(wrap, label, 11, 'Bold', 'muted');
      const field = al(wrap, 'Input', w, 'HORIZONTAL', 0, 12, 'bg');
      field.resize(w, 44);
      field.primaryAxisSizingMode = 'FIXED';
      field.counterAxisSizingMode = 'FIXED';
      field.counterAxisAlignItems = 'CENTER';
      radius(field, 12);
      text(field, value, 13, placeholder ? 'Regular' : 'Medium', placeholder ? 'muted' : 'ink');
      return wrap;
    }

    // 3. SVG 그래픽 (가변 너비 지도 · 축/라벨 페이스 그래프 · 아이콘)
    function svg(parent, name, content, w, h, vbW = w, vbH = h) {
      const n = figma.createNodeFromSvg(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${vbW} ${vbH}" preserveAspectRatio="none">${content}</svg>`
      );
      n.name = name;
      parent.appendChild(n);
      n.resize(w, h);
      return n;
    }

    const iconPaths = {
      home: '<path d="M3.5 11 12 4l8.5 7M6 9.5V20h12V9.5"/>',
      records: '<path d="M5 20V11M12 20V5M19 20v-6"/>',
      profile: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c.8-4 3.5-6 7-6s6.2 2 7 6"/>',
      check: '<path d="m5 12 4 4L19 6"/>',
    };

    function icon(parent, key, color = 'ink', size = 22) {
      const n = svg(
        parent,
        'Icon/' + key,
        `<g fill="none" stroke="${hex[color]}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${iconPaths[key]}</g>`,
        24, 24, 24, 24
      );
      n.resize(size, size);
      return n;
    }

    // 지도 경로 + '출발' / '도착' 라벨 (부모 너비에 맞춰 좌우 대칭 정렬)
    function routeMap(parent, w = 310, h = 156) {
      const wrap = box(parent, 'Course Route Map', w, h);
      radius(wrap, 18);
      wrap.clipsContent = true;

      svg(
        wrap,
        'Map SVG',
        `<rect width="302" height="156" rx="18" fill="#E6EEDF"/>
        <path d="M-20 102Q60 18 150 80T340 60" fill="none" stroke="#B5DCEB" stroke-width="58"/>
        <g fill="none" stroke="#FFFFFF" stroke-width="4">
          <path d="M0 28 302 146M20 164 215 0M0 136 302 18"/>
        </g>
        <path d="M30 112 C65 112, 82 56, 130 62 C178 68, 194 114, 238 102 C264 95, 276 62, 256 46"
              fill="none" stroke="#3747FF" stroke-width="5" stroke-linecap="round"/>
        <circle cx="30" cy="112" r="6" fill="#15816B" stroke="#FFFFFF" stroke-width="2.5"/>
        <circle cx="256" cy="46" r="6" fill="#E5484D" stroke="#FFFFFF" stroke-width="2.5"/>`,
        w, h, 302, 156
      );

      const sx = w / 302;
      const sy = h / 156;

      const startTag = al(wrap, 'Label / 출발', 10, 'HORIZONTAL', 0, 4, 'green');
      startTag.primaryAxisSizingMode = 'AUTO';
      startTag.paddingLeft = startTag.paddingRight = 8;
      radius(startTag, 10);
      text(startTag, '출발', 10, 'Bold', 'white');
      startTag.x = Math.round(42 * sx);
      startTag.y = Math.round(100 * sy);

      const endTag = al(wrap, 'Label / 도착', 10, 'HORIZONTAL', 0, 4, 'red');
      endTag.primaryAxisSizingMode = 'AUTO';
      endTag.paddingLeft = endTag.paddingRight = 8;
      radius(endTag, 10);
      text(endTag, '도착', 10, 'Bold', 'white');
      endTag.x = Math.round(206 * sx);
      endTag.y = Math.round(34 * sy);

      return wrap;
    }

    // 구간별 페이스 그래프 (너비 310px 기준 좌우 대칭)
    function paceChart(parent, w = 310) {
      const wrap = al(parent, 'Pace Chart Container', w, 'VERTICAL', 8);

      const topRow = spread(wrap, 'Chart Legend', w);
      text(topRow, '단위: 분/km (위로 갈수록 빠름)', 10, 'Medium', 'muted');
      const avgPill = al(topRow, 'Avg Legend', 10, 'HORIZONTAL', 4, 3, 'soft');
      avgPill.primaryAxisSizingMode = 'AUTO';
      avgPill.paddingLeft = avgPill.paddingRight = 8;
      radius(avgPill, 8);
      text(avgPill, '평균 5′31″', 10, 'Bold', 'blue');

      const body = al(wrap, 'Chart Body', w, 'HORIZONTAL', 6);
      body.counterAxisAlignItems = 'CENTER';

      const yAxis = al(body, 'Y Axis', 34, 'VERTICAL', 0);
      yAxis.resize(34, 110);
      yAxis.primaryAxisSizingMode = 'FIXED';
      yAxis.primaryAxisAlignItems = 'SPACE_BETWEEN';
      text(yAxis, "5′00″", 9, 'Medium', 'muted');
      text(yAxis, "5′30″", 9, 'Medium', 'muted');
      text(yAxis, "6′00″", 9, 'Medium', 'muted');

      const plotW = w - 40;
      const plotBox = box(body, 'Plot Area', plotW, 110);
      radius(plotBox, 12);
      plotBox.clipsContent = true;

      svg(
        plotBox,
        'Pace SVG',
        `<rect width="270" height="110" rx="12" fill="#F5F7FC"/>
        <g stroke="#DFE4EF" stroke-width="1" stroke-dasharray="3 3">
          <line x1="8" y1="18" x2="262" y2="18"/>
          <line x1="8" y1="55" x2="262" y2="55"/>
          <line x1="8" y1="92" x2="262" y2="92"/>
        </g>
        <line x1="8" y1="57" x2="262" y2="57" stroke="#F38EAF" stroke-width="1.5" stroke-dasharray="4 3"/>
        <path d="M16 74 C45 70, 62 63, 78 62 C108 58, 124 52, 140 51 C170 48, 186 46, 202 45 C226 43, 240 40, 254 39 L254 102 L16 102 Z"
              fill="#3747FF" fill-opacity="0.12"/>
        <path d="M16 74 C45 70, 62 63, 78 62 C108 58, 124 52, 140 51 C170 48, 186 46, 202 45 C226 43, 240 40, 254 39"
              fill="none" stroke="#3747FF" stroke-width="3" stroke-linecap="round"/>
        <circle cx="16" cy="74" r="3.5" fill="#3747FF"/>
        <circle cx="78" cy="62" r="3.5" fill="#3747FF"/>
        <circle cx="140" cy="51" r="3.5" fill="#3747FF"/>
        <circle cx="202" cy="45" r="3.5" fill="#3747FF"/>
        <circle cx="254" cy="39" r="4.5" fill="#F38EAF" stroke="#FFFFFF" stroke-width="1.5"/>`,
        plotW, 110, 270, 110
      );

      const bestTag = al(plotBox, 'Best Pace', 10, 'HORIZONTAL', 0, 3, 'ink');
      bestTag.primaryAxisSizingMode = 'AUTO';
      bestTag.paddingLeft = bestTag.paddingRight = 7;
      radius(bestTag, 8);
      text(bestTag, "최고 5′20″", 9, 'Bold', 'white');
      bestTag.x = plotW - 76;
      bestTag.y = 12;

      const xAxis = spread(wrap, 'X Axis', w);
      xAxis.paddingLeft = 42;
      xAxis.paddingRight = 6;
      for (const km of ['1km', '2km', '3km', '4km', '5km']) {
        text(xAxis, km, 9, 'Medium', 'muted');
      }

      return wrap;
    }

    // MVP 하단 탭바 (홈 · 기록 · 달리기 · 내 정보)
    function addNav(parent, active) {
      const n = al(parent, 'Navigation / ' + active, 390, 'HORIZONTAL', 0, 0, 'white');
      n.resize(390, 78);
      n.primaryAxisSizingMode = 'FIXED';
      n.counterAxisSizingMode = 'FIXED';
      n.paddingLeft = n.paddingRight = 24;
      n.counterAxisAlignItems = 'CENTER';
      n.primaryAxisAlignItems = 'SPACE_BETWEEN';
      for (const [key, label] of [['home', '홈'], ['records', '기록'], ['prep', '달리기'], ['profile', '내 정보']]) {
        const a = al(n, 'Tab/' + key, key === 'prep' ? 68 : 62, 'VERTICAL', 4);
        a.counterAxisAlignItems = 'CENTER';
        if (key === 'prep') {
          const round = al(a, 'Start', 60, 'VERTICAL', 0, 0, 'blue');
          round.resize(60, 60);
          round.primaryAxisSizingMode = 'FIXED';
          round.counterAxisSizingMode = 'FIXED';
          round.primaryAxisAlignItems = 'CENTER';
          round.counterAxisAlignItems = 'CENTER';
          radius(round, 32);
          text(round, '달리기', 12, 'Bold', 'white');
        } else {
          icon(a, key, active === key ? 'blue' : 'muted', 21);
          text(a, label, 10, active === key ? 'Bold' : 'Medium', active === key ? 'blue' : 'muted');
        }
      }
    }

    // 4. 보드 및 10개 화면 뼈대 생성 (5열 × 2행)
    const board = box(page, 'RunGrow / MVP Overview', 2360, 2320, 'board');
    board.x = 200;
    board.y = 100;
    radius(board, 32);

    const cover = al(board, 'Header', 2360, 'VERTICAL', 12, 52, 'ink');
    cover.resize(2360, 230);
    cover.primaryAxisSizingMode = 'FIXED';
    text(cover, 'RunGrow  /  CAPSTONE DESIGN MVP (iOS · Android)', 14, 'Bold', 'pink');
    text(cover, 'RunGrow.  정확한 러닝 기록과 코스 연동.', 40, 'Black', 'white');
    text(cover, 'React Native · 코스 연동 · 오프라인 자동 동기화 · Supabase + PostGIS · HealthKit/Health Connect     /     10 SCREENS', 15, 'Regular', 'white');

    const screens = {};
    const defs = [
      ['login', '01', '로그인', '이메일 · 간편 로그인 · 위치정보 동의'],
      ['home', '02', '홈', '이번 달 요약 · 세션 복구 · 빠른 시작'],
      ['prep', '03', '달리기 준비', '코스 연동 · 음성 안내 · 자동 일시정지'],
      ['course', '04', '코스 연동', '코스 경로 미리보기 · 저장 및 앱 연동'],
      ['live', '05', '달리는 중', '실시간 지표 · 경로 지도 · 일시정지/종료'],
      ['result', '06', '달리기 결과', '경로 지도 · 건강 앱 저장 · 위치 숨기기'],
      ['records', '07', '기록', '주간/월간 통계 · 러닝 히스토리'],
      ['detail', '08', '기록 상세', '경로 지도 · 페이스 그래프 · 1km 랩'],
      ['profile', '09', '내 정보', '프로필 · 건강 앱 연동 · 위치 숨기기 설정'],
      ['profileEdit', '10', '내 정보 수정', '닉네임 · 거리 단위 · 체중 설정'],
    ];

    for (let i = 0; i < defs.length; i++) {
      const [key, num, title, sub] = defs[i];
      const x = 64 + (i % 5) * 450;
      const y = 326 + Math.floor(i / 5) * 1014;
      const isDark = key === 'live';

      const label = al(board, 'Label ' + num, 390, 'HORIZONTAL', 12);
      label.x = x;
      label.y = y - 56;
      text(label, num, 21, 'Black', 'blue');
      const words = al(label, 'Desc', 330, 'VERTICAL', 0);
      text(words, title, 17, 'Bold');
      text(words, sub, 11, 'Regular', 'muted');

      const f = al(page, `${num} / ${title}`, 390, 'VERTICAL', 0, 0, isDark ? 'ink' : 'bg');
      f.resize(390, 844);
      f.primaryAxisSizingMode = 'FIXED';
      f.x = board.x + x;
      f.y = board.y + y;
      radius(f, 28);
      f.clipsContent = true;

      const status = spread(f, 'Status bar', 390);
      status.resize(390, 44);
      status.primaryAxisSizingMode = 'FIXED';
      status.counterAxisSizingMode = 'FIXED';
      status.paddingLeft = status.paddingRight = 24;
      text(status, '9:41', 12, 'Bold', isDark ? 'white' : 'ink');
      text(status, '▮▮▮  ◔  ▰', 11, 'Bold', isDark ? 'white' : 'ink');

      const hasNav = ['home', 'records', 'prep', 'profile'].includes(key);
      const vp = box(f, 'Viewport', 390, hasNav ? 722 : 800, isDark ? 'ink' : null);
      vp.clipsContent = true;

      const content = al(vp, 'Content', 390, 'VERTICAL', 18, 24);
      content.paddingTop = 12;
      content.paddingBottom = 32;

      screens[key] = content;
      if (hasNav) addNav(f, key);
    }

    // 01. 로그인
    const lg = screens.login;
    box(lg, 'Spacer', 1, 20);
    text(lg, 'RunGrow', 34, 'Black', 'blue');
    text(lg, '정확한 러닝 기록,\n오프라인에서도 끊김 없이.', 22, 'Bold');
    const loginCard = card(lg, 'Email Login', 'white', 20);
    inputField(loginCard, '이메일', 'runner@rungrow.app', true, 302);
    inputField(loginCard, '비밀번호', '••••••••', true, 302);
    button(loginCard, '이메일로 로그인', 'blue', 302, 50);

    const orWrap = al(lg, 'Or Divider', 342, 'HORIZONTAL', 0);
    orWrap.primaryAxisAlignItems = 'CENTER';
    text(orWrap, '또는 간편 로그인', 11, 'Medium', 'muted');

    button(lg, 'Google 계정으로 계속하기', 'white', 342, 50);
    button(lg, 'Apple 계정으로 계속하기', 'ink', 342, 50);

    const consent = card(lg, 'Location Consent', 'soft', 16);
    text(consent, '위치정보 수집·이용 안내', 11, 'Bold', 'blue');
    text(consent, '러닝 경로와 거리 측정을 위해 위치 권한을 사용하며, 모든 기록은 본인 계정으로만 안전하게 보호됩니다.', 11, 'Regular', 'muted', 310);

    // 02. 홈
    const h = screens.home;
    const greeting = al(h, 'Greeting', 342, 'VERTICAL', 4);
    text(greeting, '11월 2일 월요일', 11, 'Medium', 'muted');
    text(greeting, '오늘도 달려볼까요,\n지호님', 24, 'Bold');

    const recover = card(h, 'Session Recovery Banner', 'soft', 16);
    const recTop = spread(recover, 'Top', 310);
    text(recTop, '미완료 러닝 세션 발견', 13, 'Bold', 'blue');
    text(recTop, '이어하기 ›', 12, 'Bold', 'blue');
    text(recover, '저장되지 않은 2.4km 기록이 기기에 안전하게 보관되어 있어요.', 11, 'Regular', 'muted', 310);

    const hero = card(h, 'Monthly Summary', 'ink', 20);
    text(hero, '이번 달 누적 거리', 12, 'Medium', 'indigo');
    text(hero, '64.2 km', 48, 'Black', 'white');
    metrics(hero, [['27:42', '5km 최고 기록'], ['12회', '이번 달 러닝'], ["5′41″", '평균 페이스']], 302, true);
    button(hero, '지금 러닝 시작하기', 'white', 302, 50);

    heading(h, '최근 달리기', '전체 기록 ›');
    const recent = card(h, 'Recent Run', 'white', 16);
    const rRow = spread(recent, 'Row', 310);
    text(rRow, '반포 한강공원 5km', 14, 'Bold');
    text(rRow, '5.02 km', 14, 'Bold', 'blue');
    text(recent, '11.01 · 27:42 · 평균 5′31″ · 건강 앱 연동됨', 11, 'Regular', 'muted');

    // 03. 달리기 준비 (GPS 카드 제거)
    const p = screens.prep;
    heading(p, '달리기 준비', '닫기');

    heading(p, '연동된 코스', '코스 연동 ›');
    const courseCard = card(p, 'Linked Course', 'soft', 16);
    const cTop = spread(courseCard, 'Course Top', 310);
    text(cTop, '반포 한강공원 왕복 코스', 14, 'Bold', 'blue');
    text(cTop, '변경', 11, 'Bold', 'blue');
    text(courseCard, '6.0km · 오르막 +8m · 코스 연동 완료', 11, 'Regular', 'muted');

    const prepMap = card(p, 'Course Preview', 'white', 16);
    routeMap(prepMap, 310, 148);

    heading(p, '러닝 설정');
    const optCard = card(p, 'Options', 'white', 16);
    for (const [title, sub, on] of [
      ['1km마다 음성 안내', '거리와 구간 페이스를 음성으로 알려줘요', true],
      ['자동 일시정지', '잠시 멈추면 자동으로 기록이 일시정지돼요', true],
      ['코스 이탈 알림', '연동된 코스에서 벗어나면 음성으로 안내해요', true],
    ]) {
      const z = spread(optCard, title, 310);
      const info = al(z, 'Info', 236, 'VERTICAL', 2);
      text(info, title, 13, 'Bold');
      text(info, sub, 10, 'Regular', 'muted');
      text(z, on ? '● 켜짐' : '○ 꺼짐', 11, 'Bold', on ? 'blue' : 'muted');
    }
    button(p, '연동 코스로 러닝 시작');

    // 04. 코스 연동
    const cs = screens.course;
    heading(cs, '코스 연동', '뒤로');
    text(cs, '서울 서초구 · 코스 연동 지원', 11, 'Medium', 'blue');
    text(cs, '반포 한강공원\n왕복 코스', 26, 'Bold');
    text(cs, '평지  ·  강변  ·  초보 추천', 12, 'Bold', 'green');

    const cMap = card(cs, 'Course Map', 'white', 16);
    routeMap(cMap, 310, 160);
    text(cMap, '반포대교 → 잠수교 → 한강변 → 돌아오기', 10, 'Medium', 'muted', 310);
    metrics(cMap, [['6.0', '거리 km'], ['+8', '오르막 m'], ['38', '예상 분']], 310);

    heading(cs, '코스 연동 안내');
    const why = card(cs, 'Course Info', 'white', 16);
    for (const a of [
      '코스를 연동하면 러닝 중 지도에 경로가 자동으로 표시돼요.',
      '내 기기에 저장된 코스 파일도 바로 불러와 연동할 수 있어요.',
    ]) {
      const z = al(why, 'Reason', 310, 'HORIZONTAL', 10);
      icon(z, 'check', 'green', 18);
      text(z, a, 12, 'Regular', 'ink', 282);
    }
    button(cs, '코스 저장 · 앱에 연동하기');
    button(cs, '내 기기에서 코스 불러오기', 'soft');

    // 05. 달리는 중 (GPS 뱃지 제거 · 지도 너비 342px 대칭 정렬)
    const lv = screens.live;
    text(lv, '● 연동 코스 기록 중', 12, 'Bold', 'indigo');

    const timeBox = al(lv, 'Time Display', 342, 'VERTICAL', 2);
    text(timeBox, '이동 시간', 11, 'Medium', 'indigo');
    text(timeBox, '18:42', 64, 'Black', 'white');

    const lm = card(lv, 'Live Metrics', 'dark2', 18);
    metrics(lm, [['3.38', '거리 km'], ["5′28″", '현재 페이스'], ["5′32″", '평균 페이스']], 306, true);

    const lapBanner = card(lv, 'Last Lap', 'dark2', 16);
    const lapRow = spread(lapBanner, 'Lap', 310);
    text(lapRow, '최근 1km 랩 (3km 구간)', 12, 'Medium', 'white');
    text(lapRow, "5′24″", 16, 'Bold', 'pink');

    // 지도 너비를 342px로 맞춰 위아래 카드 및 버튼과 완벽한 좌우 대칭
    routeMap(lv, 342, 168);

    const ctrlRow = spread(lv, 'Controls', 342);
    button(ctrlRow, '일시정지', 'dark2', 165, 54);
    button(ctrlRow, '달리기 종료', 'red', 165, 54);

    // 06. 달리기 결과
    const su = screens.result;
    heading(su, '달리기 결과', '공유');
    text(su, '11월 2일 · 반포 한강공원 왕복 코스', 11, 'Regular', 'muted');

    const resHero = card(su, 'Result Summary', 'ink', 20);
    text(resHero, '5.02 km', 48, 'Black', 'white');
    metrics(resHero, [['27:42', '이동 시간'], ["5′31″", '평균 페이스'], ['342', '칼로리 kcal']], 302, true);

    const resMap = card(su, 'Result Map', 'white', 16);
    const mapHead = spread(resMap, 'Head', 310);
    text(mapHead, '이동 경로', 14, 'Bold');
    text(mapHead, '● 출발·도착 위치 숨기기', 11, 'Bold', 'blue');
    routeMap(resMap, 310, 152);

    const syncCard = card(su, 'Sync Status', 'white', 16);
    for (const [label, statusTxt, color] of [
      ['내 기록 자동 저장', '저장 완료', 'green'],
      ['Apple Health / Health Connect', '운동 기록 저장됨', 'green'],
    ]) {
      const z = spread(syncCard, label, 310);
      text(z, label, 12, 'Medium');
      text(z, statusTxt, 11, 'Bold', color);
    }
    button(su, '저장하고 홈으로');

    // 07. 기록
    const r = screens.records;
    text(r, '기록', 26, 'Bold');
    pills(r, ['주간', '월간'], 1);

    const keyStats = card(r, 'Monthly & 5km', 'white', 18);
    metrics(keyStats, [['64.2 km', '이번 달 거리'], ['27:42', '5km 최고 기록']], 306);

    const bars = al(r, 'Weekly bars', 342, 'HORIZONTAL', 0);
    bars.resize(342, 130);
    bars.primaryAxisSizingMode = 'FIXED';
    bars.counterAxisSizingMode = 'FIXED';
    bars.primaryAxisAlignItems = 'SPACE_BETWEEN';
    bars.counterAxisAlignItems = 'MAX';
    [['화', 4.1], ['수', 0], ['목', 5.0], ['금', 0], ['토', 3.1], ['일', 6.2], ['월', 0]].forEach(([day, val]) => {
      const c = al(bars, 'Bar/' + day, 38, 'VERTICAL', 6);
      c.counterAxisAlignItems = 'CENTER';
      text(c, val ? String(val) : ' ', 10, 'Bold', 'muted');
      const b = box(c, 'Bar', 28, Math.max(3, val * 14), val ? 'ink' : 'line');
      radius(b, 8);
      text(c, day, 10, 'Medium', 'muted');
    });

    heading(r, '러닝 히스토리', '전체 12건');
    for (const [title, sub, val, synced] of [
      ['11.02 반포 한강공원 5km', "27:42 · 평균 5′31″", '5.02 km', true],
      ['11.01 아침 러닝', "35:10 · 평균 5′40″", '6.20 km', true],
      ['10.29 저녁 러닝', "23:18 · 평균 5′41″", '4.10 km', false],
    ]) {
      const c = card(r, title, 'white', 16);
      const row = spread(c, 'Run', 310);
      const desc = al(row, 'Desc', 200, 'VERTICAL', 3);
      text(desc, title, 13, 'Bold');
      text(desc, sub, 10, 'Regular', 'muted');
      const right = al(row, 'Right', 90, 'VERTICAL', 4);
      right.counterAxisAlignItems = 'MAX';
      text(right, val, 14, 'Bold', 'blue');
      text(right, synced ? '저장됨' : '업로드 대기', 9, 'Bold', synced ? 'green' : 'muted');
    }

    // 08. 기록 상세
    const dt = screens.detail;
    heading(dt, '기록 상세', '뒤로');
    text(dt, '11월 2일 월요일 오전 7:15', 11, 'Regular', 'muted');

    const dtMap = card(dt, 'Detail Map', 'white', 16);
    routeMap(dtMap, 310, 140);
    metrics(dtMap, [['5.02', '거리 km'], ['27:42', '이동 시간'], ["5′31″", '평균 페이스']], 310);

    heading(dt, '구간별 페이스 그래프');
    const chartCard = card(dt, 'Pace Graph', 'white', 16);
    paceChart(chartCard, 310);

    heading(dt, '1km 구간 랩');
    const lapCard = card(dt, 'Laps', 'white', 16);
    for (const [km, pace, barW] of [
      ['1 km', "5′42″", 130],
      ['2 km', "5′35″", 142],
      ['3 km', "5′28″", 156],
      ['4 km', "5′24″", 164],
      ['5 km', "5′20″", 172],
    ]) {
      const z = spread(lapCard, 'Lap ' + km, 310);
      text(z, km, 12, 'Bold', 'ink', 44);
      const bar = box(z, 'Bar', barW, 8, 'blue');
      radius(bar, 4);
      text(z, pace, 12, 'Bold', 'muted');
    }
    button(dt, '기록 삭제', 'soft');

    // 09. 내 정보
    const me = screens.profile;
    heading(me, '내 정보', '내 정보 수정');
    const mp = card(me, 'Profile', 'white', 20);
    const id = spread(mp, 'Identity', 302);
    const avatar = al(id, 'Avatar', 58, 'VERTICAL', 0, 0, 'soft');
    avatar.resize(58, 58);
    avatar.primaryAxisSizingMode = 'FIXED';
    avatar.counterAxisSizingMode = 'FIXED';
    avatar.primaryAxisAlignItems = 'CENTER';
    avatar.counterAxisAlignItems = 'CENTER';
    radius(avatar, 30);
    text(avatar, '지', 24, 'Bold', 'blue');
    const identity = al(id, 'Labels', 228, 'VERTICAL', 3);
    text(identity, '지호', 20, 'Bold');
    text(identity, '단위: km · 체중: 70.0 kg', 11, 'Regular', 'muted');
    metrics(mp, [['64.2', '이번 달 km'], ['27:42', '5km 기록'], ['12', '달린 횟수']], 302);

    heading(me, '건강 앱 및 동기화');
    const extCard = card(me, 'External Sync', 'white', 16);
    for (const [label, value, color] of [
      ['Apple Health / Health Connect', '연동됨', 'green'],
      ['기록 동기화 상태', '최신 상태', 'muted'],
    ]) {
      const z = spread(extCard, label, 310);
      text(z, label, 12, 'Medium');
      text(z, value, 11, 'Bold', color);
    }

    heading(me, '프라이버시 및 계정');
    const privCard = card(me, 'Privacy', 'white', 16);

    const hideRow = spread(privCard, 'Hide Start/End', 310);
    const hideText = al(hideRow, 'Desc', 240, 'VERTICAL', 3);
    text(hideText, '출발·도착 위치 숨기기', 12, 'Bold');
    text(hideText, '기록 공유 시 집 주소 노출을 막기 위해 처음과 끝 200m를 가려요.', 10, 'Regular', 'muted', 240);
    text(hideRow, '● 켜짐', 11, 'Bold', 'blue');

    for (const [label, value] of [
      ['위치정보 수집·이용 동의 관리', '›'],
      ['로그아웃', '›'],
    ]) {
      const z = spread(privCard, label, 310);
      text(z, label, 12, 'Medium');
      text(z, value, 11, 'Bold', 'muted');
    }

    // 10. 내 정보 수정
    const pe = screens.profileEdit;
    heading(pe, '내 정보 수정', '취소');

    const basicCard = card(pe, 'Profile Fields', 'white', 20);
    text(basicCard, '기본 프로필', 14, 'Bold');
    inputField(basicCard, '닉네임', '지호', false, 302);
    text(basicCard, '거리 단위', 11, 'Bold', 'muted');
    pills(basicCard, ['km (킬로미터)', 'mi (마일)'], 0, 302);
    inputField(basicCard, '체중 (kg · 선택)', '70.0', false, 302);

    const prefCard = card(pe, 'Default Run Prefs', 'white', 20);
    text(prefCard, '기본 러닝 설정', 14, 'Bold');
    for (const [label, val] of [
      ['1km 음성 안내', '● 켜짐'],
      ['자동 일시정지', '● 켜짐'],
    ]) {
      const z = spread(prefCard, label, 302);
      text(z, label, 12, 'Medium');
      text(z, val, 11, 'Bold', 'blue');
    }
    button(pe, '변경사항 저장');

    figma.viewport.scrollAndZoomIntoView([board]);
    figma.closePlugin('RunGrow 캡스톤 MVP 10개 화면(대칭 정렬) 생성 완료!');
  } catch (err) {
    figma.closePlugin('오류 발생: ' + err.message);
  }
})();
