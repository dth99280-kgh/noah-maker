# NOAH MAKER v0.9.37

노아를 3년(36개월·144주) 키우는 캐릭터 육성 시뮬레이션. 설치 없이 브라우저에서 바로 플레이하는 PWA.
외부 CDN·폰트·유료 API를 쓰지 않고, 모든 그림·소리는 로컬 파일과 Web Audio 합성으로만 동작한다.

## v0.9.37 변경점 (상세 없이 바로 가는 지도 「다가오는 일정」 줄 · 「지난 일정」 생일 줄에도 「마지막으로 본 일정」 복귀 표시)

- **복귀 표시를 상세 없는 줄까지 넓혔다 (`NM_UI.markMapReturnDirect` · `UI.mapReturn.direct` · `source: 'upcoming' | 'past'`)**: v0.9.35~36은 읽기 전용 상세(`#year-recap-detail`)를 거쳐 「관련 화면 보기」로 떠난 줄만 「마지막으로 본 일정」 막대(`#map-return`) · 줄 강조 · 스크롤 · 포커스 · 필터 스냅숏을 보여 줬다. 이번에는 **상세 없이 한 번에 지역 · 대회 · 축제 · 홈 화면으로 가는 줄** — 지도 「다가오는 일정」 줄(`data-upcoming-go`)과 지도 「지난 일정」의 **생일 줄**(`data-past-go`) — 에서 나갔다가 돌아와도 같은 표시를 쓴다. `app.js`의 지도 클릭 위임에서 두 줄을 이동(`goEventTarget`)하기 직전에 `UI.markMapReturnDirect(state, ub, dest, target)`를 부른다.
  - **기억하는 것**: 줄의 `data-upcoming-kind|id|week|go|target` 또는 `data-past-kind=birthday|id|week|year|go|target`을 읽어 `UI.mapReturn = { direct: true, source: 'upcoming' | 'past', year, kind, id, week, dest, target, snap, armed: true, restored: false }`를 남긴다. 스냅숏은 v0.9.35의 `UI.mapReturnSnap`(같은 필드 `pastOpen · pastYear · pastFilter · pastKind · recapOpen · recapPastOpen`)을 그대로 써서 떠나 있는 사이 화면 상태가 어긋나도 돌아올 때 되돌린다. **새 계산 함수 0 · 새 저장 필드 0 · `SAVE_VERSION 4` 유지**.
  - **찾는 곳**: `mapReturnRow`가 `#map-upcoming [data-upcoming-kind][data-upcoming-id][data-upcoming-week]` 또는 `#map-past-list [data-past-kind="birthday"][data-past-id][data-past-week]`을 찾는다. `mapReturnPos`는 「다가오는 일정」은 `#map-upcoming [data-upcoming-go]` 안에서, 「지난 일정」 생일은 `#map-past-list .past-row` 안에서 위치 「N번째 / 전체 M개」를 센다. 이름 · 종류 · 상태는 새 계산 없이 기존 `G.scheduleAll(state)`에서 같은 항목(종류 · id · 주차)을 찾아 읽는다(`UI.mapReturnDirectItem`): 예 `여름 음악회 · 1년차 · 축제 · 2주 뒤 · 1번째 / 전체 3개`, `아린 생일 · 3년차 · 생일 · 3번째 / 전체 15개`.
  - **줄 강조 CSS**: `.past-row[data-map-return="1"]` · `.year-recap-row--go[data-map-return="1"]`에 `.upcoming-row[data-map-return="1"]`를 더해 「다가오는 일정」 줄도 보라 테두리 · 바탕으로 강조한다.
- **상세가 없으므로 「상세 다시 보기」 힌트는 숨기고 이름 칸은 비활성 (`#map-return-detail` disabled · `.map-return__hint[hidden]`)**: 생일 줄과 「다가오는 일정」 줄은 열 상세 자체가 없다(보여 줄 참가 기록 · 등급 · 얻은 것 없음). `applyMapReturn`이 `mr.direct`일 때 ① 막대의 「상세 다시 보기 ›」 힌트(`.map-return__hint`)를 `hidden`, ② 이름 칸 버튼 `#map-return-detail`을 `disabled = true` · `data-map-return-detail` 제거 · `.is-static`으로 두고(잘못된 빈 상세가 열리지 않음), ③ `aria-label`을 「마지막으로 본 일정 · 아린 생일 · 3년차 · 생일 · 3번째 / 전체 15개」처럼 정보만으로 바꾼다. `reopenMapReturn`도 `mr.direct`면 `null`을 돌려준다. CSS `.map-return__body:disabled{cursor:default; opacity:1}` · `:disabled:active{background:transparent}`로 읽기 쉬운 글자는 유지한다. 상세 있는 줄로 돌아오면 `disabled = false` · `data-map-return-detail="1"` · 힌트 보임으로 v0.9.36 그대로 되살아난다.
  - 막대 attribute `data-map-return-direct`(`"1"` direct · `"0"` 상세 있음 · 빈 값 hidden). `clearMapReturn`이 `#map-upcoming [data-map-return="1"]` 강조도 지우고 이름 칸 · 힌트 상태를 되돌린다.
  - 정리 규칙은 v0.9.35와 같다: 막대 ✕ · 연차/종류/참가 여부 필터 · 접이 · 「3년 회고」 배지/접이 · 다른 일정 상세 열기 · 「관련 화면 보기」 길 아닌 다른 길로 지도 떠나기(`UI.show`, `armed`가 아닐 때). 「다가오는 일정」 줄이 떠나 있는 사이 목록에서 사라지면 `applyMapReturn`이 조용히 정리한다.
  - **app.js**: `mapReturnInfo()` 훅에 `direct` · `week`를 더했다. 기존 `mapReturnGo()` · `mapReturnReopen()` · `mapReturnClose()` 그대로.
- **도움말**: 「축제 · 대회」 절에 「상세 없이 바로 관련 화면으로 가는 「다가오는 일정」 줄이나 「지난 일정」의 생일 줄에서 나갔다가 돌아와도 같은 「마지막으로 본 일정」 막대 · 강조된 줄 · 스크롤 · 포커스가 나와요 — 이 줄들은 상세가 없어 막대의 「상세 다시 보기」 힌트는 숨고 이름 칸은 눌리지 않아요.」를, 「결말 · 2회차」 절에도 한 줄을 더했다(검색 `다가오는 일정」 줄이나` · `생일 줄도 돌아오면`).
- **밸런스 무변경**: 축제 · 대회 · 생일 날짜와 보상, 확률, 가격, 규칙, 저장 구조는 손대지 않았다. `SAVE_VERSION 4` 유지, 새 저장 필드 0, 새 게임 계산 함수 0, 새 이미지 생성 0회.
- **레퍼런스**: Baymard Institute — Return Users to the Same Place in the Product List · 4 Design Patterns That Violate “Back” Button UX Expectations, Nielsen Norman Group — 10 Usability Heuristics(#4 Consistency and Standards · #6 Recognition rather than Recall) · Consistency and Standards · Button States: Communicate Interaction · Why Disabled Buttons Hurt UX, Jakob Nielsen — Inactive GUI Controls: Show, Disable, or Hide?, WAI-ARIA APG — Button Pattern · Dialog (Modal) Pattern, MDN — aria-disabled, CSS-Tricks — Making Disabled Buttons More Inclusive, Material Design 3 — Buttons accessibility, WCAG 2.5.5 Target Size(44px) · 1.4.10 Reflow(320px), W3C KLReq — 글줄 시작 금칙(·), VA.gov Design System — Focus management를 짧게 조사해 `research/noah-maker-return-direct-refs.md`에 적었다.
- **테스트**: `tests/test_noah_v0937.py` 추가(정적 — 버전 0.9.37 · 캐시 `noah-maker-v0.9.37-1` · README · 마크업(`data-map-return-direct` · 이름 칸 · 힌트) · 코드 연결 · CSS · 도움말 · 레퍼런스, 단위 — `markMapReturnDirect` 가드(빈 값 · 생일 아닌 지난 줄 · 없는 일정 · 범위 밖 연차 · 범위 밖 주차) · 스냅숏 · `reopenMapReturn` direct null · 훅 · 상태 불변, 390×844 — 「다가오는 일정」 축제 줄(여름 음악회 → 달빛 호수 → 뒤로: 막대 · 강조 · 포커스 · 스냅숏 복원 · 힌트 숨김 · 이름 칸 비활성 · 빈 상세 0 · 「그 줄로 가기」 · ✕) · 「다가오는 일정」 생일 줄(카일 생일 → 모험의 길 → 뒤로) · 다른 길(지도 머리 ← 홈)로 떠나면 정리 · 「지난 일정」 생일 줄(3년차 아린 생일 → 왕궁 → 어긋난 상태 복원 · ✕ · 종류 필터로 정리) · 지난 노아 생일 줄 → 홈 → 지도 탭 복귀 · 상세 있는 줄(여름 음악회 · source map)은 direct 0 · 힌트 보임 · 1탭 재열기 그대로 · 새 저장 필드 0 · 콘솔 0, 390×844 · 320×568 — direct 막대 44px↑(비활성 이름 칸 포함) · 힌트 숨김 · 부제 위치 덩어리 nowrap · 320 두 줄 · 빈 점 윗줄 끝 · 넘침 0 · 끊김 0 · 스크린샷, 도움말 검색). `tests/test_noah_v0937.py`는 **51 / 51 통과**, 라이브 `tests/verify_live_v0937.py`는 **LIVE_TOTAL / LIVE_TOTAL 통과**. 기존 회귀 53파일(`test_noah.py` + 버전 테스트 52종, `test_noah_v03.py` ~ `test_noah_v0936.py`)은 낡은 버전 표기(`0.9.36` → `0.9.37`)와 v0.9.32 `seed_state`에 `NM_UI.mapReturn = null` 한 줄 · v0.9.3 에러 수집에서 헤드리스 오디오 장치 없는 환경의 AudioContext 알림 제외만 갱신해 **4,403 / 4,403 통과**했다.
- 버전 `0.9.37`, 캐시 `noah-maker-v0.9.37-1`. `SAVE_VERSION 4` 유지. `min-height:44px` 「그 줄로 가기」 · ✕(44×44) · 이름 칸(상세 없는 줄은 비활성 · 힌트 숨김) · 마지막으로 본 줄.
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844 · 320×568 에뮬레이션과 라이브 자동 조작만). 생일 줄 · 「다가오는 일정」 줄에는 보여 줄 기록이 없어 상세를 만들지 않았다(막대의 「상세 다시 보기」 힌트 숨김 · 이름 칸 비활성). 「마지막으로 본 일정」 표시는 화면 상태(`UI.mapReturn`)라 새로고침하면 사라진다.

## v0.9.36 변경점 (복귀 막대 「상세 다시 보기」 1탭 재열기 · 320px 부제 줄바꿈 다듬기)

- **막대 이름 칸이 「상세 다시 보기」 버튼 (`#map-return-detail` · `data-map-return-detail` · `NM_UI.reopenMapReturn`)**: v0.9.35의 「마지막으로 본 일정」 막대(`#map-return`)에서 이름 칸(`div.map-return__body`)을 **`<button class="map-return__body" id="map-return-detail" type="button" data-map-return-detail="1">`** 로 바꿔, 누르면 그 일정의 읽기 전용 상세(`#year-recap-detail`)를 **1탭으로 다시 연다**. 태그 줄에 밑줄 힌트 **「상세 다시 보기 ›」**(`.map-return__hint`)를 두었고, 버튼의 `aria-label`은 **「마지막으로 본 일정 상세 다시 보기 · 여름 음악회 · 2년차 · 축제 · 참가 완료 · 3번째 / 전체 4개」**처럼 이름 · 부제를 그대로 읽는다. **새 계산 함수 0 · 새 저장 필드 0** — v0.9.32의 `openPastDetail` · v0.9.33의 `openRecapDetail`(둘 다 공용 `openRecapDetailCore`)을 재사용한다.
  - **출처별 동작**: `UI.mapReturn.source`가 `recap`이면 `openRecapDetail`, `map`이면 `openPastDetail`(연차가 다르면 연차를 지정해 `openRecapDetailCore(state, y, kind, id, 'map')`). 상세 머리 태그 「지도 · 지난 일정 상세」 · 위치 「N번째 / 전체 M개」 · 「관련 화면 보기」 버튼 · 이전/다음 이동은 예전 그대로다.
  - **같은 일정이면 표시 유지**: `applyRecapDetailCore`의 정리 조건을 **다른 일정일 때만**(`!(UI.mapReturn.year === y && kind === kind && id === id)`)으로 한정해, 막대에서 같은 일정을 다시 열어도 막대 · 줄 강조(`data-map-return="1"` · `.is-return`) · `UI.mapReturn`이 그대로 남는다. 상세를 닫으면(`hideYearRecapDetail`) 그 줄로 `aria-expanded="false"` · 포커스가 돌아오고 막대는 남는다. 상세에서 「‹ 이전 / 다음 ›」으로 **다른 일정**으로 옮기면 예전 규칙대로 표시를 정리한다(「다른 일정 열기」 = 정리).
  - **가드**: 지도 밖 · `UI.mapReturn` 없음 · 상세가 이미 열려 있음 · 범위 밖 연차면 `reopenMapReturn`이 `null`을 돌려주고 아무것도 바꾸지 않는다.
- **320px 부제 줄바꿈 (`map-return__seg` · `map-return__pos` · `white-space:nowrap`)**: 320px에서 `2년차 · 축제 · 참가 완료 · 3번째 / 전체 4개`가 `전체` / `4개`로 갈리던 줄바꿈을 고쳤다. `applyMapReturn`이 부제를 **앞 묶음**(`<span class="map-return__seg">2년차 · 축제 · 참가 완료 ·</span>`)과 **위치 덩어리**(`<span class="map-return__pos">3번째 / 전체 4개</span>`) 두 덩어리로 그리고 둘 다 `white-space:nowrap; word-break:keep-all`을 준다. `textContent`는 예전 문자열 그대로다. 390px은 한 줄, 320px은 **`·`가 윗줄 끝에 남고 「3번째 / 전체 4개」가 통째로 다음 줄로** 내려온다(글줄 시작 금칙 — `·`가 줄 첫머리에 오지 않음 · W3C KLReq).
- **버튼 3개 44px↑ · 320px 한 줄 유지**: 막대는 이름 칸 버튼(`#map-return-detail` 220×46 @390 · 166×59 @320) · 「그 줄로 가기」(`#map-return-go` · 88×44 · 78×44) · ✕(`#map-return-close` · 44×44) 셋 모두 44px↑ · 화면 안이다. 이름 칸은 `min-height:44px` · `appearance:none` · `:focus-visible` 테두리 · `:active` 바탕으로 버튼 스타일을 맞췄고, 340px 미디어쿼리에서 힌트 글자 9.5px로 **태그 줄(`마지막으로 본 일정` + `상세 다시 보기 ›`)이 320px에서도 한 줄**에 들어간다(막대 높이 390 63px · 320 74px 그대로 · 넘침 0 · 글자 끊김 0).
- **app.js**: `#screen-map` 클릭 위임에 `[data-map-return-detail]` → `UI.reopenMapReturn(state)`를 더했다. 훅 `window.__noah.mapReturnReopen()`. `mapReturnInfo()` · `mapReturnGo()` · `mapReturnClose()` 그대로.
- **도움말**: 「축제 · 대회」 절에 「막대의 이름 칸 「상세 다시 보기」를 누르면 마지막으로 본 일정의 상세를 1탭으로 다시 열고, 닫으면 막대 · 강조된 줄 · 필터가 그대로 남아요.」를, 「결말 · 2회차」 절에도 「막대의 「상세 다시 보기」를 누르면 그 일정의 상세를 1탭으로 다시 열 수 있어요.」 한 줄을 더했다(검색 `상세 다시 보기`).
- **밸런스 무변경**: 축제 · 대회 · 생일 날짜와 보상, 확률, 가격, 규칙, 저장 구조는 손대지 않았다. `SAVE_VERSION 4` 유지, 새 저장 필드 0, 새 게임 계산 함수 0, 새 이미지 생성 0회.
- **레퍼런스**: Nielsen Norman Group — Flexibility and Efficiency of Use (Heuristic #7) · Accelerators Maximize Efficiency in User Interfaces, Baymard Institute — Provide “Quick Views” for Visually Driven Products, WAI-ARIA APG — Dialog (Modal) Pattern · Button Pattern, Material Design 3 — Buttons, WCAG 2.5.5 Target Size(44px) · 1.4.10 Reflow, W3C KLReq — 글줄 시작 금칙(중점류 cl7) · 어절 단위 줄 나눔 · 단어 분할 금지(숫자 + 숫자 뒤 기호), CSS Text 4 — `word-break: keep-all`, MDN — `white-space: nowrap`, VA.gov Design System — Focus management를 짧게 조사해 `research/noah-maker-return-reopen-refs.md`에 적었다.
- **테스트**: `tests/test_noah_v0936.py` 추가(정적 — 버전 0.9.36 · 캐시 `noah-maker-v0.9.36-1` · README · 마크업(`#map-return-detail` · `.map-return__tagrow` · `.map-return__hint` · `.map-return__seg`/`.map-return__pos`) · 코드 연결 · CSS · 도움말 · 레퍼런스, 단위 — `reopenMapReturn` 가드(null state · 표시 없음 · 지도 밖 · 범위 밖 연차 · 이미 열림) · 상태 불변 · 훅, 390×844 — 복귀 막대 이름 칸 버튼 · 1탭 재열기(여름 음악회 source map · 위치 · 관련 화면 버튼 · 막대 유지) · 닫기(막대 · 강조 유지 · 줄로 포커스 복귀) · 두 번째 재열기 → Esc 닫기 · 재열기 뒤 「다음 ›」 다른 일정으로 이동 → 표시 정리 · 「그 줄로 가기」 → 재열기 → 닫기 → ✕ 정리 · 「3년 회고」 접이 source recap 재열기 · 닫기 · 다른 일정 직접 열기 정리 · 새 저장 필드 0 · 콘솔 0, 390×844 · 320×568 — 버튼 3개 44px↑ · 힌트 한 줄 · 높이 ≤ 96 · 부제 두 덩어리 nowrap(320 두 줄 · pos 한 줄 · `·` 윗줄 끝) · 1탭 재열기 · 스크린샷, 도움말 검색). `tests/test_noah_v0936.py`는 **42 / 42 통과**, 라이브 `tests/verify_live_v0936.py`는 **25 / 25 통과**. 기존 회귀 52파일(`test_noah.py` + 버전 테스트 51종, `test_noah_v03.py` ~ `test_noah_v0935.py`)은 낡은 버전 표기(`0.9.35` → `0.9.36`)와 달라진 단언(v0.9.35 막대 버튼 수 2 → 3 · `applyRecapDetailCore` 정리 조건 문자열)만 갱신해 **4,361 / 4,361 통과**했다.
- 버전 `0.9.36`, 캐시 `noah-maker-v0.9.36-1`. `SAVE_VERSION 4` 유지. `min-height:44px` 이름 칸 「상세 다시 보기」 · 「그 줄로 가기」 · ✕(44×44) · 마지막으로 본 줄.
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844 · 320×568 에뮬레이션과 라이브 자동 조작만). 「마지막으로 본 일정」 표시는 화면 상태(`UI.mapReturn`)라 새로고침하면 사라진다. 막대에서 상세를 다시 열어도 「관련 화면 보기」 직후의 출처(`map` | `recap`)를 그대로 따르고, 출처 목록의 필터가 바뀌면 v0.9.35대로 표시가 정리된다. 상세 없이 곧바로 관련 화면으로 가는 지도 생일 줄 · 「다가오는 일정」 줄은 이번 범위 밖이라 돌아오면 예전처럼 맨 위에서 시작한다.

## v0.9.35 변경점 (「관련 화면 보기」 후 지도 복귀 — 마지막으로 본 일정 막대 · 줄 강조 · 그 위치로 스크롤 · 필터/펼침 스냅숏)

- **실측한 지난 동작(어디서 끊겼나)**: 지도 「지난 일정」 · 「3년 회고」 접이의 읽기 전용 상세(`#year-recap-detail`) 바닥 「관련 화면 보기」를 누르면 `UI.closeYearRecapDetailSilent()`가 상세를 닫으며 `UI.yearRecapDetail`을 `null`로 지우고 트리거의 `aria-expanded`도 끈다. 지역 화면 「뒤로」(`UI.show('map')` + `renderMap`) · 대회 정보 화면 「뒤로」(홈) → 지도 탭으로 돌아오면 — (a) 연차 · 종류 · 참가 여부 필터와 (b) 「3년 회고」 펼침 · 연차 접이는 화면 상태(`UI.pastYear` · `UI.pastKind` · `UI.pastFilter` · `UI.recapOpen` · `UI.recapPastOpen`)라 **이미 그대로 남았지만**, (c) 마지막으로 본 줄의 강조 · 표시는 사라지고 `UI.show`가 스크롤을 맨 위(0)로 돌려 **보던 줄이 화면 밖으로 밀리고 포커스도 `BODY`로 잃었다**(390×844 실측: 지난 일정 카드 top 65 → 162 · scrollTop 97 → 0 · 강조 0줄)). 이번 버전은 (c)를 잇고 (a) · (b)를 스냅숏으로 보장한다.
- **「관련 화면 보기」 누르는 순간 기억한다 (`NM_UI.markMapReturn` · `UI.mapReturn`)**: 상세의 `[data-past-detail-nav]` 클릭에서 `UI.markMapReturn(UI.yearRecapDetail, navDest, navTarget)`가 화면 상태 `UI.mapReturn`에 **출처(`map` | `recap`) · 연차 · 종류 · id · 목적지(dest · target)** 와 함께 그때의 화면 상태 스냅숏(`snap`: `pastOpen` · `pastYear` · `pastFilter` · `pastKind` · `recapOpen` · `recapPastOpen`)을 담는다. `recap` 출처는 그 연차 접이를 연 상태로(`recapOpen true` · `recapPastOpen[연차] true`) 스냅숏을 맞춘다. `armed: true`는 「관련 화면 보기로 지도를 떠난 길」이라는 표시다. **새 저장 필드 0** — 세이브에는 아무것도 쓰지 않는다.
- **지도로 돌아올 때 되돌린다 (`NM_UI.applyMapReturn` · `renderMap` 끝·`openRecapDetailCore` 정리)**: 지도 화면이 다시 그려질 때(지역 화면 뒤로 · 대회 정보 뒤로 → 홈 → 지도 탭 · `go('map')` · 지도 탭) `applyMapReturn(state)`가
  1. 지금 화면 상태가 스냅숏과 다르면 **그대로 되돌리고** `#map-past` · `#map-recap`을 다시 그린다(보통은 이미 같아 아무것도 바꾸지 않는다 · 떠나 있는 사이 상태가 어긋났어도 복원). 연차가 어긋나 줄을 못 찾으면 그 일정의 연차로 맞춰 다시 찾는다. 그래도 없으면 표시를 조용히 정리한다(자기 치유).
  2. 마지막으로 본 줄(`#map-past-list [data-past-detail-go][data-past-detail-id]` 또는 `#map-recap [data-recap-detail-go][data-recap-detail-id][data-recap-detail-year]`)에 `data-map-return="1"` · `.is-return`을 붙여 **보라 테두리 · 바탕으로 강조**하고 `aria-label` 앞에 `마지막으로 본 일정 · `을 붙인다(화면 읽기: 「마지막으로 본 일정 · 여름 음악회 · 축제 · 2년차 6월 2주 · A 등급 · 참가 완료 · 상세 보기」).
  3. **처음 돌아온 한 번만** `scrollIntoView({ block: 'center' })`로 그 줄을 화면 가운데에 오게 하고 `focus({ preventScroll: true })`로 포커스를 옮긴다.
  4. `#map-return-live`(`aria-live="polite"` · `aria-atomic="true"`)에 「지도로 돌아왔어요 · 마지막으로 본 일정 여름 음악회 · 3번째 / 전체 4개 · 참가 완료」를 적는다.
- **「마지막으로 본 일정」 막대 (`#map-return` · 머리 아래 고정 · `data-map-return-*`)**: 지도 화면 머리 바로 아래(스크롤 영역 밖 `flex:none`)에 `마지막으로 본 일정` 태그 · **일정 이름**(`#map-return-title`) · `2년차 · 축제 · 참가 완료 · 3번째 / 전체 4개`(v0.9.34의 쪽 표기 그대로 · 새 계산 함수 0 · `#map-return-sub`) · 44px↑ **「그 줄로 가기」**(`#map-return-go` · `data-map-return-go` → `UI.goMapReturn`: 그 줄로 다시 스크롤 · 포커스, live 「마지막으로 본 일정 여름 음악회 줄로 이동했어요」) · 44×44 **「✕」**(`#map-return-close` · `data-map-return-close` → `UI.clearMapReturn`)를 둔다. 막대 attribute는 `data-map-return-source|year|kind|id|restored`.
- **표시가 정리되는 곳**: 막대 ✕ · 연차 칩(`pickPastYear`) · 종류 필터(`pickPastKind`) · 참가 여부 필터(`pickPastFilter`) · 「3년 회고」 배지/버튼 이동(`goPastYear` · `goRecapBadge`) · 「지난 일정」 접이(`togglePast`) · 「3년 회고」 접이(`toggleRecap`) · 연차 접이(`toggleRecapPast`) · 다른 일정 상세 열기(`applyRecapDetailCore`) · 「관련 화면 보기」 길이 아닌 다른 길로 지도 떠나기(`UI.show`에서 `armed`가 아닐 때 — 지도 머리 뒤로 · 다른 탭 등). 지도 지점 선택처럼 `renderMap`이 한 번 더 돌아도 강조 · 막대는 유지하고 스크롤은 건드리지 않는다.
- **첫 진입은 예전 그대로**: 다른 화면에서 지도에 처음 들어올 때(「관련 화면 보기」를 쓴 적 없음)는 `UI.mapReturn`이 없어 막대 · 강조 · 스크롤 · 포커스 변화가 없다.
- **app.js**: `[data-past-detail-nav]` 클릭에서 `UI.markMapReturn(...)`을 부르고, `#screen-map` 클릭 위임에 `[data-map-return-go]` → `UI.goMapReturn(state)` · `[data-map-return-close]` → `UI.clearMapReturn()`을 더했다. 훅 `window.__noah.mapReturnInfo()` · `mapReturnGo()` · `mapReturnClose()`.
- **index.html · CSS**: `#map-return-live` · `#map-return`(hidden) · `#map-return-go` · `#map-return-close`를 `#screen-map` 머리와 `.page-scroll` 사이에 두었다. `.map-return`(flex:none · 한 줄 요약 + 두 버튼) · `.map-return__go`(min-height/min-width 44px · `:focus-visible` · `:active`) · `.map-return__close`(44×44) · `.map-return__live`(1px 클립 — `#year-recap-detail-live`와 같은 패턴) · `[data-map-return="1"]` 강조, 340px 미디어쿼리(여백 10px · 「그 줄로 가기」 10.5px · 부제 10px · `word-break:keep-all`).
- **도움말**: 「축제 · 대회」 절에 「관련 화면 보기」로 다녀와 돌아오면 연차 · 종류 · 참가 여부 필터 · 「3년 회고」 펼침이 그대로 이어지고 「마지막으로 본 일정」 막대(이름 · 연차 · 종류 · 참가 여부 · 「N번째 / 전체 M개」) · 강조 · 스크롤 · 포커스 · 「그 줄로 가기」 · ✕ · 필터 · 접이 · 다른 일정 열기로 정리된다는 줄을, 「결말 · 2회차」 절에도 한 줄 더했다(검색 `마지막으로 본 일정` · `그 줄로 가기`).
- **밸런스 무변경**: 축제 · 대회 · 생일 날짜와 보상, 확률, 가격, 규칙, 저장 구조는 손대지 않았다. `SAVE_VERSION 4` 유지, 새 저장 필드 0, 새 게임 계산 함수 0, 새 이미지 생성 0회.
- **레퍼런스**: Nielsen Norman Group — Designing Scroll Behavior: When to Save a User's Place · User Intent Affects Filter Design, Baymard Institute — Return Users to the Same Place in the Product List · 4 Design Patterns That Violate “Back” Button UX Expectations, Android Developers — Jetpack Navigation / back stack, WAI-ARIA APG — Dialog (Modal) Pattern · Disclosure Pattern · Button Pattern, VA.gov Design System — Focus management, WCAG 2.4.3 Focus Order · 2.5.5 Target Size(44px) · 1.4.10 Reflow, Material Design 3 — Cards / Buttons(48dp), Apple HIG · NZ Government touch target sizing, 320px 점검을 짧게 조사해 `research/noah-maker-return-flow-refs.md`에 적었다.
- **테스트**: `tests/test_noah_v0935.py` 추가(정적 — 버전 0.9.35 · 캐시 `noah-maker-v0.9.35-1` · README · 마크업(`#map-return` · `#map-return-go` · `#map-return-close` · `#map-return-live`) · 코드 연결 · CSS · 도움말 · 레퍼런스, 단위 — `markMapReturn` 가드 · 스냅숏 · `clearMapReturn` · 상태 불변 · 훅, 390×844 — 지도 지난 일정 「봄꽃 축제 → 이전 여름 음악회 → 관련 화면 보기 → 달빛 호수 → 뒤로」 복귀(막대 · 줄 강조 · 포커스 · 스크롤 · live · 필터 · 펼침 유지) · 「그 줄로 가기」 · 지도 지점 선택 뒤 유지 · ✕ 정리 · 대회 정보 → 홈 → 지도 탭 복귀 · 「3년 회고」 접이 source recap 복귀 · 다른 일정 상세 열기로 정리 · 떠난 사이 어긋난 화면 상태 스냅숏 복원 · 필터로 정리 · 다른 길로 떠난 뒤 정리 · 새 저장 필드 0 · 콘솔 0, 390×844 · 320×568 — 막대 · 44px↑ · 잘림 0 · 끊김 0 · 넘침 0 · 스크린샷, 도움말 검색). `tests/test_noah_v0935.py`는 **42 / 42 통과**, 라이브 `tests/verify_live_v0935.py`는 **24 / 24 통과**. 기존 회귀 51파일(`test_noah.py` + 버전 테스트 50종, `test_noah_v03.py` ~ `test_noah_v0934.py`)은 낡은 버전 표기(`0.9.34` → `0.9.35`)와 달라진 단언 두 곳(v0.9.33 접이 토글 클릭 `focus({preventScroll:true})` · v0.9.21 `seed_state`에 `NM_UI.mapReturn = null`)만 갱신해 **4,319 / 4,319 통과**했다.
- 버전 `0.9.35`, 캐시 `noah-maker-v0.9.35-1`. `SAVE_VERSION 4` 유지. `min-height:44px` 「그 줄로 가기」 · 44×44 ✕ · 마지막으로 본 줄.
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844 · 320×568 에뮬레이션과 라이브 자동 조작만). 「마지막으로 본 일정」 표시는 화면 상태(`UI.mapReturn`)라 새로고침하면 사라진다. 상세 없이 곧바로 관련 화면으로 가는 지도 생일 줄 · 「다가오는 일정」 줄은 이번 범위 밖이라 돌아오면 예전처럼 맨 위에서 시작한다. 「관련 화면 보기」 길이 아닌 다른 길(지도 머리 뒤로 · 다른 탭)로 지도를 떠났다 돌아오면 표시는 정리된다.

## v0.9.34 변경점 (지난 일정 상세의 「이전 / 다음 일정」 이동 · 위치 「N번째 / 전체 M개」 · aria-live)

- **지난 일정 상세에 「이전 / 다음 일정」 막대 (`#year-recap-detail-pager` · `data-year-recap-detail-step` · `NM_UI.moveRecapDetail`)**: v0.9.31 ~ 33에서 결말 연차 회고 시트 · 지도 「지난 일정」 · 「3년 회고」 접이가 같이 여는 읽기 전용 상세(`#year-recap-detail`) 머리 아래에 **「‹ 이전」 · 「N번째 / 전체 M개」 · 「다음 ›」** 막대를 두었다. 상세를 연 출처가 지금 보여 주는 목록의 **DOM 순서를 그대로 읽어**(새 계산 함수 0) 한 칸씩 옮긴다 — `ending`은 `#year-recap-sheet #year-recap-past-list [data-year-recap-detail-go]`, `map`은 `#map-past-list [data-past-detail-go]`, `recap`은 `#map-recap #recap-past-list-연차 [data-recap-detail-go]`. 현재 연차 · 종류 · 참가 여부 필터가 적용된 줄 중 **상세를 여는 축제 · 대회 줄만** 대상이고, 생일 줄은 상세가 없어 이동에서 빠진다.
  - **열기 공용 몸통 재사용**: v0.9.32의 `openRecapDetailCore`를 `applyRecapDetailCore(state, y, kind, id, source, moved, dir)`로 나눠 열기 · 이동이 같이 쓴다. 데이터(`yearRecapDetailData`) · HTML(`yearRecapDetailHtml`) · 머리 태그 · 바닥 「관련 화면 보기」 버튼은 그대로고, 이동하면 제목 · 부제 · 본문 · `data-year-recap-detail-*` · 관련 화면 버튼 · 트리거 `aria-expanded`가 새 일정에 맞게 바뀐다. 상세 본문 스크롤(`#year-recap-detail-body.scrollTop`)만 맨 위로 돌아가고, **출처 · 연차 · 필터 · 뒤 목록의 스크롤은 그대로**다.
  - **위치 · 읽기 이름**: 막대 가운데 `#year-recap-detail-pos`에 「2번째 / 전체 6개」를 보여 주고, 막대(`role="group"`)의 `aria-label`은 「지난 일정 이동 · 2번째 / 전체 6개」다. 이전 버튼 `aria-label`은 「이전 일정 · 1번째 / 전체 6개 · 겨울 마법 경연」, 다음 버튼은 「다음 일정 · 3번째 / 전체 6개 · 여름 음악회」 — 대상 줄의 위치와 이름을 읽는다. 이동 결과는 `#year-recap-detail-live`(`aria-live="polite"` · `aria-atomic="true"`)에 「2번째 / 전체 6개 · 봄꽃 축제 · 참가 완료」처럼 적어 화면 읽기가 따라 읽는다.
  - **경계 · 한 줄뿐일 때**: 첫 줄이면 「‹ 이전」이, 마지막 줄이면 「다음 ›」이 `disabled`(`aria-label` 「이전 일정 없음 · 1번째 / 전체 6개」 / 「다음 일정 없음 · 6번째 / 전체 6개」). 이동해 누른 버튼이 비활성이 되면 반대쪽 활성 버튼으로, 둘 다 비활성이면 ✕로 포커스를 옮긴다. 이동할 줄이 하나뿐이면(`total < 2`) 막대를 `hidden`으로 숨긴다.
  - **닫으면 「마지막으로 본 일정 줄」로**: 이동하면 이전 줄의 `aria-expanded` · 강조 테두리를 끄고 새 줄에만 켠다(`UI.yearRecapDetail`도 지금 보고 있는 줄로). 닫을 때(어두운 막 · ✕ · 바닥 「닫기」 · Esc — 상세 한 겹만)는 **마지막으로 본 일정 줄**(이동했다면 이동한 줄, 아니면 처음 누른 줄)로 `aria-expanded="false"` · 포커스가 돌아간다. 목록 · 필터 · 연차 · 스크롤은 다시 그리지 않아 그대로다.
  - **app.js**: `#year-recap-detail` 클릭 위임에 `[data-year-recap-detail-step]`(±1) → `UI.moveRecapDetail(state, dir)`를 더했다. 훅 `window.__noah.recapDetailStep(dir)`.
  - **CSS**: `.year-recap-detail__pager`(한 줄 flex) · `.year-recap-detail__step`(44px↑ · `min-width:64px` · `:disabled` 흐림 · `:focus-visible` · `:active`) · `.year-recap-detail__pos`(가운데 · `white-space:nowrap` · `word-break:keep-all`) · `.year-recap-detail__live`(화면 읽기 전용 1px 클립), 320px 미디어쿼리(버튼 56px · 위치 10.5px).
- **도움말**: 「축제 · 대회」 절에 상세 위쪽 「‹ 이전」 · 「다음 ›」 버튼(현재 필터 순서 · 생일 줄 제외 · 「N번째 / 전체 M개」 · 경계 비활성 · 한 줄뿐이면 막대 없음 · 이동해도 출처 · 연차 · 필터 · 목록 스크롤 그대로 · 닫으면 마지막으로 본 줄)을, 「결말 · 2회차」 절에도 한 줄 더했다(검색 `N번째 / 전체` · `이전 / 다음`).
- **밸런스 무변경**: 축제 · 대회 · 생일 날짜와 보상, 확률, 가격, 규칙, 저장 구조는 손대지 않았다. `SAVE_VERSION 4` 유지, 새 저장 필드 0, 새 게임 계산 함수 0, 새 이미지 생성 0회.
- **레퍼런스**: WAI-ARIA APG Button Pattern · Dialog (Modal) Pattern · Providing Accessible Names and Descriptions · Date Picker Dialog Example(`aria-live`), W3C WAI ARIA22 `role=status`(WCAG 4.1.3 Status Messages), U.S. Web Design System Pagination · NICE Design System Pagination(previous/next links), Nielsen Norman Group Pagination Preferences · Bottom Sheets, Material Design 3 Buttons(disabled · 48dp), WCAG 2.5.5 Target Size(44px) · Apple HIG · NZ Government touch target sizing, 320px 점검을 짧게 조사해 `research/noah-maker-detail-prevnext-refs.md`에 적었다.
- **테스트**: `tests/test_noah_v0934.py` 추가(정적 — 버전 0.9.34 · 캐시 `noah-maker-v0.9.34-1` · README · 마크업(`#year-recap-detail-pager` · `data-year-recap-detail-step` · `aria-live`) · 코드 연결 · CSS · 도움말 · 레퍼런스, 단위 — `recapDetailSeq` 출처별 순서 · 필터 · 생일 제외 · 경계 가드 · 상태 불변 · 훅, 390×844 — 「3년 회고」 접이 상세(6줄) 이전 · 다음 이동(제목 · 위치 · aria-label · aria-live · aria-expanded 이동 · 스크롤 유지) · 처음/끝 비활성 · 경계 넘김 무반응 · 닫기 포커스 마지막 본 줄 · 지도 「지난 일정」 필터(축제 · 참가 완료 4줄) 안 이동 · 결말 연차 회고 시트 상세 이동 · 한 줄뿐일 때 막대 숨김 · 새 저장 필드 0 · 콘솔 0, 390×844 · 320×568 — 막대 44px↑ · 한 줄 · 넘침 0 · 끊김 0 · 스크린샷, 도움말 검색). `tests/test_noah_v0934.py`는 **41 / 41 통과**, 라이브 `tests/verify_live_v0934.py`는 **32 / 32 통과**. 기존 회귀 49파일(`test_noah.py` + 버전 테스트 48종)은 낡은 버전 표기(`0.9.33` → `0.9.34`)와 버전 주석 단언 세 곳만 갱신해 **4,237 / 4,237 통과**했다.
- 버전 `0.9.34`, 캐시 `noah-maker-v0.9.34-1`. `SAVE_VERSION 4` 유지. `min-height:44px` 상세의 「‹ 이전」 · 「다음 ›」 버튼 · ✕(44×44) · 바닥 「닫기」 · 「관련 화면 보기」.
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844 · 320×568 에뮬레이션과 라이브 자동 조작만). 이동 순서는 상세를 연 출처 목록의 현재 필터 안에만 머문다 — 다른 연차 · 다른 필터의 일정으로는 건너뛰지 않고, 생일 줄은 상세가 없어 빠진다. 닫을 때 포커스는 처음 누른 줄이 아니라 마지막으로 본 줄로 돌아간다. 상세 본문 스크롤은 이동할 때마다 맨 위로 돌아간다. 이동 상태는 화면 상태(`UI.yearRecapDetail`)로만 두어 새로고침하면 닫힌다. 상세는 세이브에 남은 기록만 보여 준다.

## v0.9.33 변경점 (「3년 회고」 연차 카드의 「그 해 지난 일정 보기」 접이 → 같은 읽기 전용 상세 · 생일 제외)

- **「3년 회고」 연차 카드에 「그 해 지난 일정 보기」 접이 (`data-recap-past-toggle` · `UI.toggleRecapPast` · `UI.recapPastOpen`)**: 지도 화면 「3년 회고」의 1 · 2 · 3년차 카드마다 집계 배지 아래에 **44px↑ 접이 버튼**(`.recap-past-toggle`, `<button type="button" data-recap-past-toggle="2" data-recap-past-count="6" aria-expanded="false" aria-controls="recap-past-list-2" aria-label="2년차 그 해 지난 일정 보기 · 축제·대회 6개">그 해 지난 일정 보기 · 6개 <em>펼쳐 보기</em> ▾`)을 두었다. 기본은 접힘이고, 펼치면 `#recap-past-list-연차`(`data-recap-past-list`, `hidden` 해제)에 **그 해에 지난 축제 · 대회 줄만(생일 제외)** 최근 순으로 보인다 — 2년차 기준 6줄(겨울 마법 경연 · 전국 발명 대회 · 가을 요리 대회 · 여름 음악회 · 전국 연극제 · 봄꽃 축제). 계산은 기존 `NM_GAME.pastAll`을 그대로 읽고 그 안에서 축제 · 대회만 거른다(**새 계산 함수 0 · 새 저장 필드 0**). 연차 카드에 `data-recap-past-items="6"`(접이 줄 수)을 더하고, 기존 `data-recap-past-count`(생일 포함 지난 일정 수) · 참가 배지 · 「이 해 지난 일정 보기 · N개」 버튼은 그대로 두었다.
  - **줄은 v0.9.32의 읽기 전용 상세를 공용으로 연다 (`data-recap-detail-go` · `data-recap-detail-id` · `data-recap-detail-year` · `NM_UI.openRecapDetail`)**: 줄은 기존 `.year-recap-row.year-recap-row--go`(44px↑ · `›` · `:focus-visible`)를 재사용한 `<button>`이고, `aria-haspopup="dialog"` · `aria-controls="year-recap-detail"` · `aria-expanded="false"` · `aria-label="… · 상세 보기"`를 붙였다. 누르면 `openRecapDetailCore(state, year, kind, id, 'recap')`이 열려 머리 태그 `지도 · 지난 일정 상세`, 본문은 v0.9.31의 `yearRecapDetailData` · `yearRecapDetailHtml` 그대로(연차 · 주차 · 참가 여부 · 등급/순위 · 점수 · 미니게임 정확도 · 경쟁자 · 얻은 것), 바닥에는 「관련 화면 보기」 버튼(`#year-recap-detail-nav` → `goEventTarget`)이 보인다. 같은 봄꽃 축제(2년차 S)를 「지난 일정」 목록에서 열 때와 본문 HTML · 제목 · 얻은 것이 완전히 같다.
  - **연차 구분**: 같은 축제 id(`spring` · `autumn` …)가 1 · 2 · 3년차 목록에 모두 나오므로 줄에 `data-recap-detail-year`를 붙이고 트리거 검색을 연차까지 한정한다(`#map-recap [data-recap-detail-go][data-recap-detail-id][data-recap-detail-year]`). 닫으면 `hideYearRecapDetail`이 그 연차의 누른 줄로 `aria-expanded="false"` · 포커스 복귀를 한다.
  - **생일 제외**: v0.9.31과 같은 이유(생일은 보여 줄 기록이 없음)로 접이 목록에서 생일 줄을 뺐고(`data-recap-past-kind="birthday"` 0줄), 목록 끝에 `생일 줄은 빼고 축제·대회만 보여 줘요.` 안내 한 줄을 둔다. 그 해에 지난 일정이 있지만 축제 · 대회가 하나도 없으면(예: 1년차 1월 4주 — 생일만 지남) 접이 대신 `.recap-past-none`에 `이 해에는 지난 축제·대회가 없어요.`로 안내한다.
  - **열고 닫아도 목록 · 연차 · 필터 · 스크롤 그대로**: `NM_UI.toggleRecapPast(year)`는 화면 상태 `UI.recapPastOpen[연차]`만 바꾸고 `#map-recap` 카드를 다시 그리지 않아, 펼치거나 접어도 지도 스크롤 · 「지난 일정」의 연차 선택(`UI.pastYear`) · 종류(`UI.pastKind`)/참가 여부(`UI.pastFilter`) 필터 · 접힌 다른 연차 카드가 그대로다. 상세를 닫을 때도 펼친 목록과 스크롤이 그대로다. 연차가 다른 접이는 독립적으로 열고 닫히며, 펼침 선택은 화면 상태로만 두고 저장하지 않는다. 지도를 다시 열면(`renderMap`) `UI.recapPastOpen`에 따라 펼침이 다시 그려진다. 회고 카드를 접거나 접이를 접을 때 그 안에서 연 상세가 열려 있으면 `closeYearRecapDetailSilent()`로 정리한다.
  - **app.js**: 지도 클릭 위임에 `[data-recap-detail-go]` → `UI.openRecapDetail`, `[data-recap-past-toggle]` → `UI.toggleRecapPast`를 더했다. 훅 `window.__noah.recapDetailOpen(year, kind, id)` · `recapPastToggle(year)`.
  - **CSS**: `.recap-past-toggle`(44px↑ · `aria-expanded="true"` 화살표 회전 · `:focus-visible` · `:active`) · `.recap-past-list{margin-top:6px}` · `.recap-past-note` · `.recap-past-none`, 320px 미디어쿼리(글자 10.5px · 여백 8px).
- **(선택) 지난 일정 상세의 「이전 / 다음 일정」 이동 — 하지 않음**: 상세는 결말 연차 회고 시트 · 지도 「지난 일정」 목록(필터 적용) · 「3년 회고」 접이 세 출처의 목록을 읽는데, 어느 목록 순서를 따를지와 닫을 때의 포커스 · 스크롤 · 필터 보존 계약이 서로 얽혀 안전하게 넣기 어렵다고 판단해 보류했다(한계 참고).
- **도움말**: 「축제 · 대회」 절에 「그 해 지난 일정 보기 · 6개」 접이(생일 제외 · 카드 안에서 펼침 · 줄을 누르면 같은 상세 · 「관련 화면 보기」 · 닫으면 펼친 목록 · 연차 선택 · 필터 · 스크롤 그대로 · 기본 접힘 · 없는 해 안내)를, 「결말 · 2회차」 절에도 지도 「3년 회고」 연차 카드 접이 한 줄을 더했다(검색 `그 해 지난 일정 보기` · `이 해에는 지난 축제·대회가 없어요`).
- **밸런스 무변경**: 축제 · 대회 · 생일 날짜와 보상, 확률, 가격, 규칙, 저장 구조는 손대지 않았다. `SAVE_VERSION 4` 유지, 새 저장 필드 0, 새 게임 계산 함수 0, 새 이미지 생성 0회.
- **레퍼런스**: WAI-ARIA APG Disclosure Pattern · Disclosure 예제(FAQ) · Button Pattern · Dialog Pattern, Adrian Roselli Disclosure Widgets(포커스 유지 · DOM 순서), GOV.UK Details, Nielsen Norman Group Progressive Disclosure · Accordions on Mobile · Bottom Sheets, Material Design 3 Lists(expand & collapse · 48dp), WCAG 2.5.5 Target Size(44px) · Apple HIG · NZ Government touch target sizing, 320px 점검을 짧게 조사해 `research/noah-maker-recap-expand-refs.md`에 적었다.
- **테스트**: `tests/test_noah_v0933.py` 추가(정적 — 버전 0.9.33 · 캐시 `noah-maker-v0.9.33-1` · README · 마크업 · 코드 연결 · CSS · 도움말 · 레퍼런스, 단위 — `recapHtml` 연차별 토글 개수(4/6/5) · 2년차 6줄 순서 · 생일 0줄 · 다른 연차 같은 id 구분 · 펼침 상태 반영 · week 4(생일만 지남) 안내 · 가드 · 상태 불변 · 훅, 390×844 — 2년차 펼침(6줄 44px↑ · 속성) · 봄꽃 축제 상세(source recap · 관련 화면 버튼 · 포커스 ✕) · 바닥 닫기(펼침 · 6줄 · 스크롤 · 지난 일정 연차 · 필터 · 포커스 복귀) · 전국 연극제 상세 · Esc 한 겹 · 전국 발명 대회 → 「관련 화면 보기」 → 대회 정보 화면 · 지도 재진입 펼침 유지 · 접기(스크롤 · 연차 · 필터 유지) · 「지난 일정」에서 같은 상세 본문 HTML 일치 · 1년차 가을 요리 대회 상세(연차 구분) · Esc 복귀 · 새 저장 필드 0 · 콘솔 0, 390×844 · 320×568 — 펼침 레이아웃 · 44px↑ · 넘침 0 · 끊김 0 · 상세 화면 안 · 스크린샷, 도움말 검색). `tests/test_noah_v0933.py`는 **40 / 40 통과**, 라이브 `tests/verify_live_v0933.py`는 **34 / 34 통과**. 기존 회귀 49파일(`test_noah.py` + 버전 테스트 48종, `test_noah_v03.py` ~ `test_noah_v0932.py`)은 낡은 버전 표기(`0.9.32` → `0.9.33`)와 v0.9.32 정적 단언 한 곳(`if (mapLike && d.navGo)`)·버전 주석만 갱신해 **4,072 / 4,072 통과**했다.
- 버전 `0.9.33`, 캐시 `noah-maker-v0.9.33-1`. `SAVE_VERSION 4` 유지. `min-height:44px` 「3년 회고」 접이 버튼 · 접이 목록의 축제 · 대회 줄.
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844 · 320×568 에뮬레이션과 라이브 자동 조작만). 접이 목록은 생일 줄을 빼고 축제 · 대회만 보여 주며, 그 해에 축제 · 대회가 없으면 안내 문장만 보여 준다. 지난 일정 상세의 「이전 / 다음 일정」 이동은 이번 버전에서 하지 않았다. 상세는 세이브에 남은 기록만 보여 준다. 펼침 선택(`UI.recapPastOpen`)은 화면 상태라 새로고침하면 모두 접힌다.

노아를 3년(36개월·144주) 키우는 캐릭터 육성 시뮬레이션. 설치 없이 브라우저에서 바로 플레이하는 PWA.
외부 CDN·폰트·유료 API를 쓰지 않고, 모든 그림·소리는 로컬 파일과 Web Audio 합성으로만 동작한다.

## v0.9.32 변경점 (지도 「지난 일정」 축제 · 대회 줄 → 같은 읽기 전용 상세 · 관련 화면 보기 버튼)

- **지도 「지난 일정」 축제 · 대회 줄도 같은 읽기 전용 상세를 연다 (`data-past-detail-go` · `data-past-detail-id` · `NM_UI.openPastDetail`)**: v0.9.31에서 결말 화면의 연차 회고 시트 「지난 일정」 축제 · 대회 줄에 붙인 읽기 전용 상세(`#year-recap-detail`)를, 이번에는 **지도 화면의 「지난 일정」 목록**에서도 같은 줄 · 같은 상세로 연다. 지도 `NM_UI.pastHtml`의 축제 · 대회 줄은 지금처럼 44px↑ `<button class="upcoming-row past-row">`(보이는 글자 · 클래스 · `data-past-kind/id/week/year/go/target/done` 그대로)이고, `data-past-detail-go="festival|tournament"` · `data-past-detail-id="spring"` · `aria-haspopup="dialog"` · `aria-controls="year-recap-detail"` · `aria-expanded="false"` · `aria-label="… · 상세 보기"`를 더했다. **생일 줄은 v0.9.31과 같은 이유(보여 줄 기록이 마땅치 않음)로 상세 없이** `data-past-go`로 관련 화면으로 바로 간다 — 지도 생일 줄은 상세를 열지 않는다.
  - **열기 공용 몸통 (`NM_UI.openRecapDetailCore(state, year, kind, id, source)`)**: 결말은 `NM_UI.openYearRecapDetail(state, kind, id)`(source `ending`, 연차 회고 시트가 열려 있어야 함), 지도는 **`NM_UI.openPastDetail(state, kind, id)`**(source `map`, `UI.current === 'map'` · `#map-past-list` 펼침 · 고른 연차 `UI.pastYear` 또는 지금 연차)가 부른다. 데이터 · HTML은 v0.9.31의 `NM_UI.yearRecapDetailData` · `yearRecapDetailHtml`을 그대로 쓰므로 **새 계산 함수 0 · 새 저장 필드 0**, 지도든 결말이든 같은 내용(연차 · 주차 · 소개 · 참가 여부 · 등급/순위 · 점수 · 미니게임 정확도 · 경쟁자 · 얻은 것) · 같은 마크업이다.
  - **출처에 따라 달라지는 것 둘**: 지도에서 열면 머리 태그(`#year-recap-detail-tag`)가 **`지도 · 지난 일정 상세`**(결말은 `연차 회고 · 지난 일정 상세`)로 바뀌고, 바닥에 **「관련 화면 보기」 버튼(`#year-recap-detail-nav` · `.btn.btn--soft.btn--block` 46px↑ · `data-past-detail-nav`=go · `data-past-detail-nav-target`=target)**이 보인다. 글자는 기존 `pastAll`의 `goLabel` 그대로 — `마을 광장 화면 보기` · `꽃시장 화면 보기` · `전국 연극제 대회 정보 보기`. 누르면 상세를 조용히 닫고 그 일정의 지역 화면 · 대회 정보 화면으로 간다(v0.9.21부터 지난 줄이 하던 이동을 그대로 잇는다). 결말에서 연 상세에서는 이 버튼이 `hidden`이다. `#year-recap-detail`에 `data-year-recap-detail-source="map|ending"` 속성을 더했다.
  - **닫으면 목록 · 연차 · 필터 · 스크롤 그대로 · 포커스 복귀**: `NM_UI.hideYearRecapDetail()`은 `UI.yearRecapDetail.source`에 따라 결말 목록 또는 지도 목록(`#map-past-list [data-past-detail-go][data-past-detail-id]`)에서 누른 줄을 찾아 `aria-expanded="false"` · `focus({ preventScroll: true })`로 돌려준다. `#map-past`를 다시 그리지 않으므로 목록 줄 수 · 연차 선택(`UI.pastYear`) · 종류 필터(`UI.pastKind`) · 참가 여부 필터(`UI.pastFilter`) · 지도 스크롤이 그대로 남는다. 어두운 막 · ✕ · 바닥 「닫기」 · **Esc는 상세 한 겹만** 닫는다(지도에서는 상세가 맨 위 한 겹, 결말에서는 상세 → 연차 회고 시트 순서). 연차 칩 · 종류/참가 여부 필터 칩 · 「3년 회고」 배지 이동(`goPastYear`)처럼 `#map-past`를 다시 그리는 함수들은 그리기 전에 `UI.closeYearRecapDetailSilent()`로 열린 상세를 정리한다.
  - **「3년 회고」에서도**: 지도 「3년 회고」 연차 카드의 배지(축제 · 대회)나 「이 해 지난 일정 보기 · N개」 버튼으로 「지난 일정」을 연 뒤, 그 목록의 축제 · 대회 줄을 누르면 같은 상세가 열린다(배지 자체는 집계를 말하므로 v0.9.26 그대로 필터 이동만 한다).
  - **app.js**: 지도 클릭 위임에서 `[data-past-detail-go]`를 먼저 처리해 `UI.openPastDetail`을 부르고, 상세의 `[data-past-detail-nav]`는 조용히 닫은 뒤 예전 이동(`goEventTarget(go, target)` — 「다가오는 일정」 · 지도 생일 줄과 공용)을 실행한다. 훅 `window.__noah.pastDetailOpen(kind, id)`.
- **선택 범위(연차 회고 시트의 참가 배지를 눌러 해당 종류로 좁혀 보기)는 하지 않았다**: v0.9.28 · v0.9.30에서 배지를 읽기 전용(`div`, `cursor:default`)으로 둔 계약과 부딪히고(배지 문구가 참가 여부까지 말해 종류만 고르면 미참가 필터에서 0줄이 되는 식으로 어긋남), 시트 안 종류 · 참가 여부 필터 칩으로 이미 같은 일을 할 수 있어 보류했다.
- **도움말**: 「축제 · 대회」 절에 지도 「지난 일정」의 축제 · 대회 줄도 같은 상세 버튼 · 상세 바닥의 「관련 화면 보기」 · 지도 생일 줄은 바로 이동 · 닫으면 목록 · 연차 · 필터 · 스크롤 그대로 복귀를, 「결말 · 2회차」 절에도 한 줄 더했다(검색 `관련 화면 보기` · `지도 화면의 「지난 일정」`).
- **밸런스 무변경**: 축제 · 대회 · 생일 날짜와 보상, 확률, 가격, 규칙, 저장 구조는 손대지 않았다. `SAVE_VERSION 4` 유지, 새 저장 필드 0, 새 게임 계산 함수 0, 새 이미지 생성 0회.
- **레퍼런스**: 목록 줄의 주 동작(상세)과 보조 동작(화면 이동) 분할(Oracle Alta Mobile Master Detail · Split-List Item), 상세 패널 · 아코디언 대비와 열린 줄 표시 · 포커스 복귀(Nielsen Norman Group Bottom Sheets · Progressive Disclosure · Accidental Dismissal of Overlays · Envydesign Right-side detail panel), 다이얼로그 접근성(WAI-ARIA APG Dialog (Modal) Pattern · Button Pattern · Disclosure Pattern · MDN dialog role · Material Design 3 Dialogs · Bottom sheets), 44px 터치 · 320px 점검(WCAG 2.5.5 Target Size · Apple HIG Accessibility · NZ Government Touch target sizing)을 짧게 조사해 `research/noah-maker-map-detail-refs.md`에 적었다.
- **테스트**: `tests/test_noah_v0932.py` 추가(정적 — 버전 0.9.32 · 캐시 `noah-maker-v0.9.32-1` · README · 마크업 · 코드 연결 · 스타일 · 도움말 · 레퍼런스, 단위 — 상세 데이터의 이동 정보 · 지도 밖/닫힘 가드 · 생일 제외 · 상태 불변, 390×844 — 지도 「지난 일정」 16줄 중 축제·대회 6줄 상세 버튼 · 44px↑ · 봄꽃 축제 상세 · 바닥 닫기(목록 · 연차 · 필터 · 스크롤 · 포커스) · 축제+참가 완료 필터에서 겨울 마법 경연 상세 · ✕ 닫기 · 대회 1위 상세 · 「관련 화면 보기」로 대회 정보 화면 · 3년차 미참가 상세 · Esc 한 겹 · 생일 줄 바로 이동 · 「3년 회고」 배지 경유 상세 · 지도 상세 = 결말 상세 본문 일치 · 새 저장 필드 0 · 콘솔 0, 390×844 · 320×568 — 좌표 · 44px↑ · 넘침 0 · 끊김 0 · 스크린샷, 도움말 검색). `tests/test_noah_v0932.py`는 **40 / 40 통과**, 라이브 `tests/verify_live_v0932.py`는 **31 / 31 통과**. 기존 회귀 47종(`test_noah.py` ~ `test_noah_v0931.py`)은 낡은 버전 표기(`0.9.31` → `0.9.32`)와 v0.9.32에서 달라진 단언(v0921 지난 줄 `aria-label` · 「상세 → 관련 화면 보기 → 화면 이동」 흐름)만 갱신해 **4,153 / 4,153 통과**했다. 실행 중 공유 환경 스레드 · 프로세스 한도로 일부 파일이 일시적 `pthread_create: Resource temporarily unavailable` · Target crashed · 타임아웃을 보였으나 재시도에서 모두 통과했다(코드 실패 아님).
- 버전 `0.9.32`, 캐시 `noah-maker-v0.9.32-1`. `SAVE_VERSION 4` 유지. `min-height:44px` 지도 「지난 일정」 줄 · 상세의 ✕(44×44) · 바닥 「닫기」 · 「관련 화면 보기」(46px↑).
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844 · 320×568 에뮬레이션과 라이브 자동 조작만). 지도 「지난 일정」의 축제 · 대회 줄은 이제 누르면 상세가 먼저 열리고 예전의 화면 이동은 상세 바닥의 「관련 화면 보기」로 한 번 더 누른다(생일 줄은 예전 그대로 한 번에 이동). 상세는 저장된 기록만 보여 주므로 축제 당시의 미니게임 정확도 · 능력치 · 참가비 지불 내역은 볼 수 없다. 「3년 회고」 연차 카드에는 개별 축제 · 대회 줄이 없어(참가 배지만 있음) 상세는 배지 · 「이 해 지난 일정 보기」로 연 「지난 일정」 목록에서 연다. 상세 열림 상태는 화면 상태(`UI.yearRecapDetail`)로만 두어 새로고침하면 닫힌다. 연차 회고 시트의 참가 배지는 읽기 전용 그대로다.

## v0.9.31 변경점 (결말 「연차 회고」 시트 「지난 일정」 읽기 전용 상세 · 문구 일관성)

- **연차 회고 시트 「지난 일정」 축제 · 대회 줄 → 읽기 전용 상세 시트 (`#year-recap-detail` · `data-year-recap-detail-go` · `NM_UI.openYearRecapDetail`)**: 결말 화면 「연차 회고」 읽기 전용 시트(`#year-recap-sheet`)의 「지난 일정」 목록에서 **축제 · 대회 줄을 누르면** 시트를 떠나지 않고 그 일정의 상세가 시트 위에 겹쳐 열린다(`.sheet.year-recap-detail`, z-index 65). 줄은 `<button class="year-recap-row year-recap-row--go" type="button" data-year-recap-detail-go="festival|tournament" data-year-recap-detail-id="spring" data-year-recap-kind="festival" data-year-recap-id="spring" data-year-recap-week="58" data-year-recap-done="1" aria-haspopup="dialog" aria-controls="year-recap-detail" aria-expanded="false" aria-label="봄꽃 축제 · 축제 · 2년차 3월 2주 · S 등급 · 참가 완료 · 상세 보기">` 꼴이고 **44px 이상**(`min-height:44px`, 390px 측정 52px) · `:focus-visible` 링 · `:active` 눌림 · 오른쪽 `›`(CSS `::after`, 글자 내용 그대로)다. 기존 `.year-recap-row` 클래스 · `data-year-recap-kind` · `data-year-recap-id` · `data-year-recap-week` · `data-year-recap-done` · 글자 내용은 그대로 이어받는다. **생일 줄은 보여 줄 기록(참가 · 등급 · 얻은 것)이 마땅치 않아 `div` 그대로 두고 상세를 열지 않는다**(`yearRecapDetailData`가 `null`).
  - **상세 시트 구성**: `#year-recap-detail`은 `#year-recap-sheet` 바로 뒤 DOM의 `.sheet`다. 패널 `.year-recap-detail-panel`은 `role="dialog" aria-modal="true" aria-labelledby="year-recap-detail-title"`, 어두운 막(`.sheet__dim[data-year-recap-detail-close]`) · ✕(`.sheet__close[data-year-recap-detail-close]`, `aria-label="상세 닫기"`, 44×44) · 바닥 「닫기」 버튼으로 닫는다. 머리에는 태그 `연차 회고 · 지난 일정 상세` · 제목 `#year-recap-detail-title`(일정 이름, 예: `봄꽃 축제`) · 부제 `#year-recap-detail-sub`(예: `2년차 3월 2주 · 축제`). 본문 `#year-recap-detail-body`(`NM_UI.yearRecapDetailHtml`)는 ① 상태 줄(`#year-recap-detail-status`, `참가 완료 · S 등급` / `미참가`) ② 항목 `<dl>`(`data-year-recap-detail-row` — `연차` `2년차` · `주차` `10주차 (3월 2주)` · `축제|대회` 소개글 · `참가 여부` `참가 완료|미참가` · 축제 `등급` `S 등급` / 대회 `순위` `1위` · `점수` `95점` · `미니게임 정확도` `90%` · `경쟁자` `극단의 신성 · 벨 56점 · 왕궁 극단장 · 오르 70점`) ③ `얻은 것` 칩(`data-year-recap-detail-gain-item` — 축제 `소지금 +200 G` · `평판 +4` · `기념품 · 봄꽃 화관`(C · D 등급은 기념품 없음) / 대회 `상금 +65 G` · `평판 +3` · `트로피 · 황금 연극 트로피`(1위만)) ④ 안내 한 줄(`세이브에 남아 있는 기록만 읽어 보여 줘요.`)이다.
  - **세이브에 남은 기록만 · 읽기 전용**: 값은 `state.world.festival['해:id']`의 등급 한 글자와 `state.world.tournament[id]`의 순위 · 점수 · 정확도 · 경쟁자만 읽고, 얻은 것은 참가 때 실제로 지급한 규칙표(`f.ranks[등급]`, `t.prizes[순위-1]`, 1위 트로피)로 정해지는 값만 보여 준다. 축제 당시 미니게임 정확도나 능력치처럼 저장하지 않은 값은 적지 않는다. 미참가 줄은 등급 · 얻은 것 항목을 만들지 않고 `#year-recap-detail-miss`에 `이 해에는 이 축제에 참가하지 않아 등급과 얻은 것 기록이 없어요.`(대회는 `순위와 얻은 것 기록이 없어요.`) 한 줄만 둔다. 새 저장 필드 0 · `SAVE_VERSION 4` 유지 · 밸런스 무변경.
  - **닫기 · 복귀 · Esc**: `NM_UI.openYearRecapDetail(state, kind, id)`는 시트가 열려 있어야 하고(닫혀 있거나 생일 · 없는 일정 · 잘못된 입력이면 `null`), 누른 줄의 `aria-expanded`를 `true`로 바꾸고 상세 ✕로 포커스를 옮긴다. `NM_UI.hideYearRecapDetail()`은 **상세만** 숨기고 연차 회고 시트 · 목록 · 필터(`UI.yearRecapKind` · `UI.yearRecapFilter`) · 스크롤(`#year-recap-body.scrollTop`)을 새로 그리지 않아 그대로 보존하며, 누른 줄의 `aria-expanded`를 `false`로 되돌리고 그 줄로 `focus({ preventScroll: true })` 포커스를 돌려준다. 어두운 막 · ✕ · 바닥 「닫기」 · **Esc 모두 상세만** 닫고, Esc를 한 번 더 누르면 연차 회고 시트가 닫히고 결말 줄로 돌아간다(`UI.yearRecapDetailIsOpen()`을 `UI.yearRecapIsOpen()`보다 먼저 검사). `openYearRecap` · `hideYearRecap`은 열린 상세를 조용히 정리한다(`UI.closeYearRecapDetailSilent`). 상세 열기 · 닫기는 화면 상태(`UI.yearRecapDetail`)만 바꾼다.
  - **시트 상태 속성**: `#year-recap-detail`에 `data-year-recap-detail-year` · `data-year-recap-detail-kind` · `data-year-recap-detail-id` · `data-year-recap-detail-done`을 둔다. 훅 `window.__noah.yearRecapDetailOpen(kind, id)` · `yearRecapDetailClose()` · `yearRecapDetailIsOpen()`.
- **문구 일관성 점검 (지도 「3년 회고」 접이 카드 · 「지난 일정」 vs 연차 회고 시트)**: 같은 세이브(주차 4 · 10 · 20 · 58 · 86 · 145)로 ① 연차별 참가 배지(`축제 4/4 참가` · `S 1 · A 1 …` / `대회 2/2 참가` · `연극제 1위 …` / `노아 생일 축하 · 미축하 · 전`) ② 종류 · 참가 여부 필터 칩 문구와 개수 (`전체 16 · 축제 4 · 대회 2 · 생일 10`, `전체 16 · 참가 완료 6 · 미참가 0`) ③ 생일 안내 · 빠짐 안내 · 까닭별 빈 안내와 줄 수가 같은지 대조해 대부분 같음을 확인했고, 어긋난 두 곳을 다듬었다. ① 지도 「지난 일정」 카드의 빈 안내가 `그 해에는 지난 일정이 없어요.`인데 「3년 회고」 연차 카드 · 연차 회고 시트 · 도움말은 `이 해에는 지난 일정이 없어요.`여서 지도도 **`이 해에는 지난 일정이 없어요.`**로 통일했다(`NM_UI.pastHtml` · 도움말). ② 지도 「지난 일정」의 종류 빈 안내가 생일에 `생일가 없어요.`가 되던 조사 처리에 연차 회고 시트와 같은 `생일이` · `축제가` · `대회가` 규칙을 적용했다.
- **도움말**: 「축제 · 대회」 절의 연차 회고 시트 문단에 지난 일정 축제 · 대회 줄 버튼 → 시트 위 읽기 전용 상세(이름 · 연차 · 주차 · 참가 여부 · 등급/순위 · 얻은 것 · 미참가 안내 · 생일 줄 제외 · 닫으면 목록 · 스크롤 · 필터 그대로 복귀)를, 「결말·2회차」 절에도 한 줄 더했고 빈 안내 문장을 `이 해에는 지난 일정이 없어요.`로 고쳤고, 320px 도움말에서 `예: 대회 1)으로`가 `)`와 `으` 사이에서 끊기던 문장은 `예: 대회 1) 칩으로`로 다듬었다(검색 `지난 일정 상세` · `얻은 것` · `이 해에는 지난 일정이 없어요`).
- **밸런스 무변경**: 축제 · 대회 · 생일 날짜와 보상, 확률, 가격, 규칙, 저장 구조는 손대지 않았다. `SAVE_VERSION 4` 유지, 새 저장 필드 0, 새 게임 계산 함수 0, 새 이미지 생성 0회.
- **레퍼런스**: 모달 안 상세(겹친 바텀 시트 · 아코디언 대비 · progressive disclosure — NN/g Bottom Sheets · Accordions on Mobile · Progressive Disclosure), 상세 다이얼로그 접근성(`role="dialog"` · `aria-modal` · `aria-labelledby` · Esc · 포커스 복귀 — WAI-ARIA APG Dialog Modal Pattern · MDN dialog role · Material Design 3 Dialogs), 줄 버튼 `aria-expanded` · `aria-haspopup="dialog"` · `aria-controls` · `aria-label`(APG Disclosure · Button · Names and Descriptions · Adrian Roselli Disclosure Widgets), 닫을 때 목록 · 스크롤 · 필터 · 포커스 복귀(NN/g Modal & Nonmodal Dialogs · Accidental Dismissal of Overlays · MD3 Bottom sheets), 44px 터치 · 320px 한 줄(WCAG 2.5.5 Target Size · Apple HIG Accessibility · NZ Government Touch target sizing)을 짧게 조사해 `research/noah-maker-recap-detail-refs.md`에 적었다.
- **테스트**: `tests/test_noah_v0931.py` 추가(정적 — 버전 0.9.31 · 캐시 `noah-maker-v0.9.31-1` · README · 마크업 · 코드 연결 · 스타일(`.year-recap-row--go` 44px↑ · `.year-recap-detail` z-index · 320 미디어쿼리) · 도움말 · 레퍼런스, 단위 — `yearRecapDetailData`/`yearRecapDetailHtml` 축제 등급별(등급 · 등급별 보상 · C/D 기념품 없음) · 대회 순위별(점수 · 정확도 · 경쟁자 · 트로피) · 미참가 · 생일 · 없는 일정 null · 상태 불변 · 문구 일관성(지도 「지난 일정」 vs 시트 칩 · 줄 수 · 빈 안내 · 생일 조사), 390×844 — 시트 줄 6 버튼 · 10 div · 44px↑ · 상세 열기(축제) · 상세 닫기 → 스크롤 · 필터 유지 · 포커스 복귀 · 필터 상태에서 대회 · 미참가 상세 · 생일 줄 클릭 무반응 · Esc는 상세 → 시트 순서 · 막/✕ 닫기 · 새 저장 필드 0 · 콘솔 0, 390×844 · 320×568 — 상세 넘침 0 · 끊김 0 · 44px↑ 버튼 0 · 스크린샷, 도움말 검색). `tests/test_noah_v0931.py`는 **45 / 45 통과**, 라이브 `tests/verify_live_v0931.py`는 **29 / 29 통과**. 기존 회귀 47종(`test_noah.py` ~ `test_noah_v099.py`, 4,153건)은 낡은 버전 표기(`0.9.30` → `0.9.31`)와 v0.9.31에서 달라진 단언만 갱신해 **4,153 / 4,153 통과**했다(기존 v0.9.30 테스트의 지난 일정 줄 버튼 수 · v0.9.28~30의 `div` 단언 · v0.9.21~23의 `그 해에는` 문구 단언 · v0.9.27의 생일 조사 소스 단언). `test_noah_v052.py`의 BGM 합성 스케줄 수 단언 1건은 이미 알려진 헤드리스 오디오 타이밍 문제였는데 이번 실행에서는 101 / 101로 통과했다. 실행 중 공유 환경 스레드 · 프로세스 한도로 일부 파일이 일시적 Target crashed · AudioContext 오류를 보였으나 재시도에서 모두 통과했다.
- 버전 `0.9.31`, 캐시 `noah-maker-v0.9.31-1`. `SAVE_VERSION 4` 유지. `min-height:44px` 결말 연차별 요약 줄 · 연차 회고 시트 연차 · 종류 · 참가 여부 칩 · 「지난 일정」 축제 · 대회 줄 버튼.
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844 · 320×568 에뮬레이션과 라이브 자동 조작만). 상세는 저장된 기록만 보여 주므로 축제 당시의 미니게임 정확도나 능력치 · 참가비 지불 내역은 볼 수 없다(축제 기록은 등급 한 글자만 남는다). 대회 경쟁자 점수가 없는 예전 세이브에서는 경쟁자 항목을 생략한다. 생일 줄은 상세 대상에서 제외했다(축하 여부 외에 보여 줄 기록이 없다). 상세는 화면 상태(`UI.yearRecapDetail`)로만 두어 새로고침하면 닫히고, 열기 · 닫기는 저장을 바꾸지 않는다. 지금 연차의 「이번 주」 축제 · 대회는 참가 배지(이번 주 포함)에는 세지만 「지난 일정」 목록(`week < state.week`)에는 다음 주부터 들어오는 기존 차이는 그대로다.

## v0.9.30 변경점 (결말 「연차 회고」 시트 참가 여부 필터 — 전체 · 참가 완료 · 미참가)

- **연차 회고 시트 안 참가 여부 필터 칩 (`#year-recap-filters` · `.year-recap-filter` · `data-year-recap-filter-pick`)**: 결말 화면 「연차 회고」 읽기 전용 시트(`#year-recap-sheet`)의 종류별 필터 칩(`#year-recap-kinds`) 바로 아래에 지도 「지난 일정」과 같은 **참가 여부 필터 칩 3개** `전체 · 참가 완료 · 미참가`를 더했다. 칩은 `<button class="year-recap-filter" data-year-recap-filter-pick="all|done|missed" data-year-recap-filter-count="6" aria-pressed="true|false" aria-label="참가 완료 · 6개">참가 완료 6</button>` 꼴이고 묶음은 `role="group" aria-label="참가 여부 필터"`(id `year-recap-filters`)다. 각 칩은 **44px 이상**(`min-height:44px; min-width:44px`)이고 `is-on`(진한 보라 채움 · 흰 글자 · 테두리) · `aria-pressed` · 개수를 함께 보여 준다. 종류 칩의 선택 색도 지도 「지난 일정」의 `.past-kind`와 같은 청록으로 맞춰, 두 칩 줄을 색으로도 구분한다.
  - **계산은 지도와 같은 함수**: `NM_GAME.pastKindFilterList(state, y, kind, filter)`(종류와 참가 여부를 함께 적용한 줄) · `pastKindFilterCounts(state, y, kind)`(고른 종류 안에서의 참가 여부별 개수) · `pastFilterKey` · `pastKindKey`를 그대로 읽는다. 새 계산 함수 0 · 새 저장 필드 0. 선택은 화면 상태 `UI.yearRecapFilter`(기본 `'all'`)로만 두고 저장하지 않는다. 종류 칩을 바꾸면 참가 여부 칩의 개수도 고른 종류 안에서 다시 센다(예: 2년차 전체 → 전체 16 · 참가 완료 6 · 미참가 0, 2년차 축제 → 전체 4 · 참가 완료 4 · 미참가 0).
  - **생일 규칙**: 종류 `생일`을 고르면 지도 「지난 일정」과 같은 규칙으로 **참가 여부 필터 칩 줄을 숨기고** `#year-recap-kind-note`에 `생일 줄은 참가 기록이 없어 참가 여부 필터 없이 모두 보여 줘요.` 안내 한 줄을 둔다. 고른 참가 여부 값(`UI.yearRecapFilter`)은 지우지 않아 다른 종류로 돌아오면 그대로 적용된다. 생일 줄이 있는 다른 종류에서 `참가 완료` · `미참가`를 고르면 `#year-recap-filter-note`에 `생일 줄은 참가 기록이 없어 참가 완료·미참가 필터에서 빠져요.` 한 줄을 보여 준다.
  - **연차 전환 · 재열기 규칙**: 시트 위쪽 연차 칩(1 · 2 · 3년차)을 바꿔도 **고른 종류와 참가 여부를 그대로 유지**한다(예: 2년차 축제 · 참가 완료 → 3년차 칩 → 3년차 축제 · 참가 완료 2줄). **시트를 새로 열 때(`openYearRecap`)는 종류와 참가 여부를 둘 다 「전체」로 초기화**한다. 참가 여부 칩을 누르면 `NM_UI.pickYearRecapFilter(state, filter)`가 `#year-recap-body`만 다시 그리고 보던 스크롤 위치를 유지한 채 누른 칩으로 포커스를 옮긴다.
  - **원인별 빈 결과 안내**: 그 해에 지난 일정이 아예 없으면 `이 해에는 지난 일정이 없어요.`, 지난 일정은 있지만 고른 종류가 그 해에 없으면 v0.9.29 그대로 `#year-recap-kind-empty`에 `이 해에는 지난 대회가 없어요.`처럼 적는다. 참가 여부 때문에 0줄이면 `#year-recap-filter-empty`에 `참가 완료한 대회가 없어요. 「미참가」에서 볼 수 있어요.` · `지난 축제에 모두 참가했어요.` · `아직 지난 축제·대회가 없어요.`처럼 지도 「지난 일정」과 같은 까닭별 문장으로 적는다.
  - **시트 상태 속성**: `#year-recap-sheet`에 `data-year-recap-filter` · `data-year-recap-filter-rows`를 더했다(기존 `data-year-recap-year` · `data-year-recap-records` · `data-year-recap-past-count` · `data-year-recap-kind` · `data-year-recap-kind-rows` 유지). 훅 `window.__noah.yearRecapFilterPick(filter)`.
  - **참가 배지는 읽기 전용 유지**: 시트 안 「참가 배지」(축제 · 대회 · 노아 생일)는 v0.9.28의 읽기 전용 `div`(`.year-recap-badge`, `cursor:default`)를 그대로 두고 누를 수 있는 버튼으로 바꾸지 않았다. 배지 문구가 참가 여부(참가 완료 · 미참가)를 함께 말하는데 배지 탭이 종류만 골라 참가 여부 필터와 어긋나는 결과(예: 미참가 필터에서 「축제 4/4 참가」 배지를 눌러 0줄)를 만들 수 있고, 읽기 전용 회고 시트의 성격과 v0.9.28 동작을 지키는 쪽이 가장 깔끔하고 안전하기 때문이다. 필터는 바로 아래 종류 · 참가 여부 칩으로 바꾼다.
- **도움말**: 「축제·대회」 절의 연차 회고 시트 문단에 참가 여부 필터 칩(전체 · 참가 완료 · 미참가 · 개수) · 생일을 고르면 참가 여부 줄 대신 안내 · 연차 칩을 바꿔도 고른 참가 여부 유지 · 시트를 새로 열면 참가 여부도 「전체」 · 까닭별 빈 안내 · 배지는 읽기 전용이라는 점을 더했고, 「결말·2회차」 절에도 한 줄 더했다(검색 `참가 여부 필터` · `참가 완료` · `생일`).
- **밸런스 무변경**: 축제 · 대회 · 생일 날짜와 보상, 확률, 가격, 규칙, 저장 구조는 손대지 않았다. `SAVE_VERSION 4` 유지, 새 저장 필드 0, 새 계산 함수 0, 새 이미지 생성 0회.
- **레퍼런스**: 시트 안 참가 여부 필터 칩의 단일 선택 · `aria-pressed` · 44px↑(Material Design 3 Chips · Segmented buttons · React Aria Filter Chips Button Group · Curbcut Chip · OAIT Chip), 두 축(종류 · 참가 여부) 필터를 함께 쓰는 규칙과 생일 줄 안내(Cloudscape Collection select filter — Any 기본값 · AND 결합 · 결과 개수), 까닭별 빈 결과 안내(Cloudscape Empty states · Statecraft · NN/g User Intent Affects Filter Design), 연차 전환 유지 vs 시트를 새로 열 때 초기화(NN/g Mobile Faceted Search · Baymard Applied Filters · NN/g Modal & Nonmodal Dialogs)를 짧게 조사해 `research/noah-maker-sheet-status-filter-refs.md`에 적었다.
- **테스트**: `tests/test_noah_v0930.py` 추가(정적 — 버전 0.9.30 · 캐시 `noah-maker-v0.9.30-1` · README · 마크업 · 코드 연결 · 스타일(`.year-recap-filters` · `.year-recap-filter` 44px↑) · 도움말 · 레퍼런스, 단위 — `yearRecapHtml` 참가 여부 3종 × 종류 4종 조합 · 개수 · 생일 숨김/안내 · 까닭별 빈 안내 · 배지 읽기 전용 · 상태 불변 · 검증, 390×844 — 2년차 시트 기본(전체 16 · 참가 완료 6 · 미참가 0) · 참가 완료 6줄 · 미참가 빈 안내 · 종류+참가 여부 조합 · 생일 숨김·복귀 유지 · 연차 전환 유지(3년차 축제 참가 완료 2줄 → 미참가 2줄) · 스크롤 유지 · Esc/닫기 후 재열기 둘 다 전체 초기화 · 새 저장 필드 0 · 콘솔 0, 390×844 · 320×568 — 참가 여부 칩 3종 한 줄 · 44px↑ · 잘림 0 · 넘침 0 · 끊김 0 · 스크린샷, 도움말 검색). `tests/test_noah_v0930.py`는 **51 / 51 통과**, 라이브 `tests/verify_live_v0930.py`는 **32 / 32 통과**. 기존 회귀 테스트 45종(`test_noah.py` ~ `test_noah_v0929.py`, 4,102건)은 낡은 버전 표기(`0.9.29` → `0.9.30`)와 v0.9.30에서 달라진 v0929 단언 3곳(`rowsList` 계산 줄 · 지난 일정 절 버튼 수 4 → 7)만 갱신해 4,101건이 통과했고, `test_noah_v052.py`의 BGM 합성 스케줄 수 단언 1건은 v0.9.29에서도 확인된 헤드리스 오디오 타이밍 문제(`+5([68,73])`)로 같은 100/101이었다.
- 버전 `0.9.30`, 캐시 `noah-maker-v0.9.30-1`. `SAVE_VERSION 4` 유지. `min-height:44px` 결말 연차별 요약 줄 · 연차 회고 시트 연차 칩 · 종류 칩 · 참가 여부 칩.
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844 · 320×568 에뮬레이션과 라이브 자동 조작만). 시트 안 참가 여부 필터는 지도 「지난 일정」과 같은 규칙(생일 줄 제외 · 생일 종류에서는 줄 숨김)이고 줄 이동은 하지 않는다(읽기 전용). 참가 배지는 읽기 전용이라 눌러서 필터를 바꾸지 않는다. 연차 회고의 참가 여부 · 종류 선택은 화면 상태라 시트를 새로 열거나 새로고침하면 「전체」로 돌아간다.

## v0.9.29 변경점 (결말 「연차 회고」 시트 안 종류별 필터 — 전체 · 축제 · 대회 · 생일)

- **연차 회고 시트 안 종류별 필터 칩 (`#year-recap-kinds` · `.year-recap-kind` · `data-year-recap-kind-pick`)**: 결말 화면에서 여는 「연차 회고」 읽기 전용 시트(`#year-recap-sheet`)의 「지난 일정」 머리(`지난 일정 · N개`) 아래에 **종류별 필터 칩 4개** `전체 · 축제 · 대회 · 생일`을 더했다. 칩은 `<button class="year-recap-kind" data-year-recap-kind-pick="all|festival|tournament|birthday" data-year-recap-kind-count="4" aria-pressed="true|false" aria-label="축제 · 4개">축제 4</button>` 꼴이고 묶음은 `role="group" aria-label="종류 필터"`다. 각 칩은 **44px 이상**이고 `is-on`(진한 보라 채움 · 흰 글자 · 테두리) · `aria-pressed` · 개수를 함께 보여 준다.
  - **계산은 지도와 같은 함수**: v0.9.27의 `NM_GAME.pastKindCounts(state, y)`(칩 개수 = 그 해 지난 일정의 종류별 수) · `pastKindFilterList(state, y, kind, 'all')`(고른 종류의 줄) · `pastKindKey`를 그대로 읽는다. 새 계산 함수 0 · 새 저장 필드 0. 선택은 화면 상태 `UI.yearRecapKind`(기본 `'all'`)로만 두고 저장하지 않는다.
  - **연차 전환 · 재열기 규칙**: 시트 위쪽 연차 칩(1 · 2 · 3년차)을 바꿔도 **고른 종류를 그대로 유지**한다(예: 2년차 축제 → 1년차 칩 → 1년차 축제만). **시트를 새로 열 때(`openYearRecap`)는 「전체」로 초기화**한다. 종류 칩을 누르면 `NM_UI.pickYearRecapKind(state, kind)`가 `#year-recap-body`만 다시 그리고 보던 스크롤 위치를 유지한 채 누른 칩으로 포커스를 옮긴다. 연차 칩 전환은 기존처럼 해 머리부터(`body.scrollTop = 0`, `NM_UI.pickYearRecapYear`).
  - **원인별 빈 결과 안내**: 그 해에 지난 일정이 아예 없으면 기존 `이 해에는 지난 일정이 없어요.`, 지난 일정은 있지만 고른 종류가 그 해에 없으면 `#year-recap-kind-empty`에 `이 해에는 지난 대회가 없어요.`처럼 까닭에 맞게 적는다(한국어 조사 — 축제가 · 대회가 · 생일이). 칩 줄은 0건이어도 그대로 남아 「전체」로 돌아갈 수 있다. 제목의 개수(`지난 일정 · N개`)도 필터된 줄 수로 바뀐다.
  - **시트 상태 속성**: `#year-recap-sheet`에 `data-year-recap-kind` · `data-year-recap-kind-rows`를 더했다(기존 `data-year-recap-year` · `data-year-recap-records` · `data-year-recap-past-count` 유지). 훅 `window.__noah.yearRecapKindPick(kind)`.
  - 읽기 전용 성격은 그대로다 — 종류 칩은 보기 방법만 바꾸고 지난 일정 줄은 버튼이 아닌 `div`(`.year-recap-row`) · 배지는 `div`(`.year-recap-badge`)다.
- **도움말**: 「축제·대회」 절의 연차 회고 시트 문단에 종류별 필터 칩(전체 · 축제 · 대회 · 생일 · 개수) · 연차 칩을 바꿔도 고른 종류 유지 · 시트를 새로 열면 「전체」 · 까닭별 빈 안내(`이 해에는 지난 대회가 없어요.`)를 더했고, 「결말·2회차」 절에도 한 줄 더했다(검색 `연차 회고` · `종류별 필터` · `이 해에는 지난 대회가 없어요`).
- **밸런스 무변경**: 축제 · 대회 · 생일 날짜와 보상, 확률, 가격, 규칙, 저장 구조는 손대지 않았다. `SAVE_VERSION 4` 유지, 새 저장 필드 0, 새 계산 함수 0, 새 이미지 생성 0회.
- **레퍼런스**: 시트 안 필터 칩의 단일 선택 · 44px · `aria-pressed`(Material Design 3 Chips · eBay Playbook Filter Chip · Moodle Filter chips · FiltersUI · UI Bible Chip · The Hangline Bottom Sheet), 연차 전환 시 필터 유지 vs 모달을 새로 열 때 초기화(floow.design Filter UI Design for Mobile · TimelyCare Filters across tabs · Bugwise Tabs · Nielsen Norman Group Modal & Nonmodal Dialogs), 까닭별 빈 안내(Cloudscape Empty states · Statecraft), 한국어 조사 이/가(국립국어원 한국어교수학습샘터)를 짧게 조사해 `research/noah-maker-sheet-filter-refs.md`에 적었다.
- **테스트**: `tests/test_noah_v0929.py` 추가(정적 — 버전 0.9.29 · 캐시 `noah-maker-v0.9.29-1` · README · 마크업 · 코드 연결 · 스타일(`.year-recap-kinds` · `.year-recap-kind` 44px↑) · 도움말 · 레퍼런스, 단위 — `yearRecapHtml` 칩 4종(전체 16 · 축제 4 · 대회 2 · 생일 10) · 종류별 줄 4/2/10 · 1년차 대회 0줄 빈 안내 · 3년차 1줄 · `pastKindCounts`/`pastKindFilterList` 재사용 · 상태 불변 · 검증, 390×844 — 2년차 시트 열기(기본 전체 16줄) · 축제 4줄 · 대회 2줄 · 생일 10줄 · 연차 전환해도 종류 유지 · 1년차 대회 빈 안내 · 전체 복귀 · 스크롤 유지 · Esc/닫기 후 재열기 초기화 · 새 저장 필드 0 · 콘솔 0, 390×844 · 320×568 — 종류 칩 4종 한 줄 · 44px↑ · 잘림 0 · 넘침 0 · 끊김 0 · 스크린샷, 도움말 검색). `tests/test_noah_v0929.py`는 **43 / 43 통과**, 라이브 `tests/verify_live_v0929.py`는 **30 / 30 통과**. 기존 회귀 테스트 45종(`test_noah.py` ~ `test_noah_v0928.py`, 4,059건)은 낡은 버전 표기(`0.9.28` → `0.9.29`)와 v0.9.29에서 달라진 v0928 단언 1곳(`yearRecapHtml` 지난 일정 절에 종류 칩 `<button>`이 생겨 「지난 줄은 버튼 아님」 검사를 목록 부분으로 좁힘)만 갱신해 전부 통과했다. 다만 `test_noah_v052.py`의 BGM 합성 스케줄 수 단언 1건은 이 공유 환경에서 +5([68,73])로 나와 100/101이었고, 변경 전 v0.9.28 HEAD(`1e47779`) 워크트리에서도 똑같이 +5([68,73])로 재현돼 코드 변경과 무관한 헤드리스 오디오 타이밍 문제임을 확인했다(나머지 4,058건 통과 — 실행 중 공유 환경 스레드 · 프로세스 한도로 일부 파일이 일시적 Target crashed · pthread_create 실패 뒤 재시도에 통과, 코드 실패 아님).
- 버전 `0.9.29`, 캐시 `noah-maker-v0.9.29-1`. `SAVE_VERSION 4` 유지. `min-height:44px` 결말 연차별 요약 줄 · 연차 회고 시트 연차 칩 · 종류 칩.
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844 · 320×568 에뮬레이션과 라이브 자동 조작만). 시트 안 「지난 일정」 필터는 종류(전체 · 축제 · 대회 · 생일)만이고 지도 「지난 일정」의 참가 여부 필터(참가 완료 · 미참가) · 줄 이동은 하지 않는다(읽기 전용). 「이 해에는 지난 생일이 없어요.」 빈 안내는 현재 데이터에서 모든 해에 생일이 3개 이상 있어 실제로는 뜨지 않지만 조사 처리로 대비해 두었다. 연차 회고 선택(연차 · 종류)은 화면 상태라 새로고침하면 초기화되고, 시트를 새로 열면 종류는 「전체」로 돌아간다.

## v0.9.28 변경점 (결말 연차별 요약 → 연차 회고 읽기 전용 시트 · 320 종류 필터 칩 점검)

- **결말 화면 「연차별 요약」 1 · 2 · 3년차 줄을 44px↑ 버튼으로 → 연차 회고 읽기 전용 시트 (`#year-recap-sheet` · `data-ending-recap-go` · `NM_UI.openYearRecap`)**: 결말 화면 「이번 3년의 기록」 안 `#ending-recap-years-list`의 1 · 2 · 3년차 줄을 `<li class="ending-yrecap-item"><button class="ending-yrecap-row" type="button" data-ending-recap-go="1|2|3" aria-haspopup="dialog" aria-controls="year-recap-sheet" aria-label="N년차 회고 자세히 보기 · <한 줄 요약>">… <span class="ending-yrecap-row__chev" aria-hidden="true">›</span></button></li>`로 바꿨다. 리는 그대로 두고 안쪽이 버튼이라 기존 `.ending-yrecap-keep` 가운데점 묶음 · `textContent` · `data-ending-yrecap` · `data-ending-yrecap-records` · `data-ending-yrecap-empty`가 그대로 남는다. 버튼 높이는 `min-height:44px` · `:focus-visible` 링 · `:active` 눌림.
  - **지도 화면으로 보내지 않은 까닭(실측)**: 엔딩 직후 `state.week`은 145라 `go('map')`으로 지도를 열면 ① 하단 탭바가 다시 나타나고 ② 지도 뒤로가기(`data-go="main"`)가 끝난 세이브의 홈(`4년차 1월 1주` · `3년이 끝났어요. 결말을 확인해 보세요.`)으로 가며 ③ 결말 화면으로 돌아오는 길이 없다(홈 → 「결말 보기」 → 결말 선택 → 다시 졸업). `UI.show`가 스크롤을 맨 위로 되돌려 결말 화면의 스크롤(실측 754px)과 펼침 상태도 잃는다. 그래서 결말 화면을 그대로 둔 채(닫지 않고 · 탭바 숨김 유지 · 스크롤 유지) 그 위에 모달 바텀 시트를 띄운다.
  - **시트 구성**: `#year-recap-sheet`는 기존 후일담 편지 · 일기 시트와 같은 `.sheet` 패턴이다. `.sheet__panel.year-recap-panel`은 `role="dialog" aria-modal="true" aria-labelledby="year-recap-title"`, 어두운 막(`.sheet__dim[data-year-recap-close]`) · ✕(`.sheet__close[data-year-recap-close]`, `44×44`) · 바닥 「닫기」 버튼(`[data-year-recap-close]`)으로 닫는다(Esc도 닫힌다). 머리에는 태그 `결말 · 연차 회고` · 제목 `N년차 회고`(`#year-recap-title`) · 한 줄 요약(`#year-recap-sub` = `endingYearText(yr)`) · 1 · 2 · 3년차 전환 칩(`#year-recap-years` · `.year-recap-chip` · 44px↑ · `aria-pressed` · `data-year-recap-pick` — 열린 채로 해를 바꾸면 `NM_UI.pickYearRecapYear(state, y)`가 제목 · 요약 · 본문만 다시 채우고 누른 칩으로 포커스를 옮긴다).
  - **본문(`NM_UI.yearRecapHtml(state, year)` · `NM_UI.renderYearRecap(state, year)` · `#year-recap-body`)**: ① 참가 배지 — 지도 「3년 회고」와 같은 `threeYearRecap` · `recapYear` 값을 읽기 전용 `.recap-badge … .year-recap-badge`(div · `cursor:default`)로 그린다. 축제 등급 분포(`축제 4/4 참가` · `S 1 · A 2 · B 1`) · 대회 순위(`대회 2/2 참가` · `연극제 1위 · 발명 대회 2위`) · 노아 생일(`노아 생일 축하/미축하/전`). 기록이 없는 해는 `아직 기록이 없어요.` ② 지난 일정 — `pastAll(state, y)` 목록을 읽기 전용 `.year-recap-row`(div · `data-year-recap-kind` · `data-year-recap-id` · `data-year-recap-done`)로 최근 순 나열(축제 등급 · 대회 순위 · `참가 완료`/`미참가`/`축하 완료`, 없으면 `이 해에는 지난 일정이 없어요.`) ③ 각주 — 노아 생일 `unknown` 해는 `#year-recap-bday-note`로 배지를 빼고 적었다고 밝히며, `결말 화면에서 여는 읽기 전용 회고예요. 기록은 세이브에 남아 있는 것만 읽고, 지도 화면의 「3년 회고」에서도 같은 기록을 볼 수 있어요.`를 적는다.
  - **열기 · 닫기 · 포커스**: `NM_UI.openYearRecap(state, year)`는 연차(1~3)를 검증해 시트를 보이고 ✕로 포커스를 옮긴다(잘못된 연차 · state 없음 → `null`, 아무것도 바뀌지 않음). `NM_UI.yearRecapIsOpen()`는 시트가 열려 있는지 돌려준다. `NM_UI.hideYearRecap()`은 시트만 숨기고 마지막으로 본 연차 줄 버튼(`[data-ending-recap-go="N"]`)으로 `focus({ preventScroll: true })` 포커스를 돌려준다 — 결말 화면 스크롤 · 펼침 상태 · 연차별 요약은 그대로다. 고른 연차는 화면 상태 `UI.yearRecapYear`로만 두고 저장하지 않는다(새 저장 필드 0). 훅 `window.__noah.endingRecapGo(year)` · `yearRecapPick(year)` · `yearRecapClose()` · `yearRecapOpen()`.
  - 결말 「연차별 요약」 각주(`#ending-recap-years-note`)에 `줄을 누르면 그 해 회고를 더 자세히 볼 수 있어요.`를 덧붙였다.
- **320px 「지난 일정」 종류별 필터 칩 점검**: v0.9.27의 `.past-kinds` · `.past-kind` · `@media (max-width:340px)` 규칙으로 320×568에서 4칩이 `64×44` · 간격 5px · 한 줄(내용 폭 290px 안, 합 271px)에 들어가고 글자 잘림 0 · 넘침 0 · 44px 미만 0 · 콘솔 0이었다(145주차 3년차 `전체 15 · 축제 4 · 대회 1 · 생일 10`, 1년차 `전체 14 · 축제 4 · 대회 0 · 생일 10`). 390px에서는 `80×44` · 간격 6px. **CSS 보정은 필요 없어 규칙을 그대로 두고 테스트로 고정했다.**
- **도움말**: 「축제·대회」 절에 연차별 요약 줄 버튼 → 연차 회고 시트(읽기 전용 · 1 · 2 · 3년차 칩 · 닫기 · 누른 줄로 돌아오기 · 지도로 가지 않는 까닭)을 더했고, 「결말·2회차」 절에도 한 줄 더했다(검색 `연차 회고` · `읽기 전용` · `4년차 홈`).
- **밸런스 무변경**: 축제 · 대회 · 생일 날짜와 보상, 확률, 가격, 규칙, 저장 구조는 손대지 않았다. `SAVE_VERSION 4` 유지, 새 저장 필드 0, 새 계산 함수 0, 새 이미지 생성 0회.
- **레퍼런스**: 모달 vs 화면 이동(Nielsen Norman Group Modal & Nonmodal Dialogs), 시트(Bottom sheets — Apple HIG · Material Design 3), 모달 다이얼로그 접근성(WAI-ARIA APG Dialog Modal Pattern — `role="dialog"` · `aria-modal` · 열 때 포커스 · Escape · 닫을 때 부른 요소로 포커스 복귀), 포커스 순서 · 터치 목표(WCAG 2.4.3 · WCAG 2.5.8 · Apple 44pt), 좁은 화면 필터 칩 한 줄(Moodle Filter chips · eBay Playbook Filter Chip)을 짧게 조사해 `research/noah-maker-ending-recap-nav-refs.md`에 적었다.
- **테스트**: `tests/test_noah_v0928.py` 추가(정적 — 버전 0.9.28 · 캐시 `noah-maker-v0.9.28-1` · README · 마크업 · 코드 연결 · 스타일(`.ending-yrecap-row` 44px↑ · `.year-recap-chip` 44px↑ · `.year-recap-badge` · `.year-recap-row`) · 도움말 · 레퍼런스, 단위 — `endingYearRecapHtml` 버튼 3개(aria-haspopup/controls/label · › · textContent 보존) · `yearRecapHtml` 1·2·3년차 배지 · 지난 일정 · unknown 생일 각주 · 기록 없는 해 · 검증 · 상태 불변, 390×844 — 결말 연차별 요약 줄 44px↑ 버튼 · 2년차 줄 → 시트(제목 · 요약 · 칩 · 배지 3 · 지난 일정 16줄) · 결말 화면 그대로(탭바 숨김 · 스크롤 유지) · 3년차 칩 전환 · Esc/닫기/막/✕ 닫기와 3년차 줄 포커스 복귀 · 1년차 줄 다시 열기 · 접기/펴기 막힘 0 · 새 저장 필드 0 · 콘솔 0, 390×844 · 320×568 — 결말 줄 · 시트 칩 · 배지 · 닫기 44px↑ · 넘침 0 · 글자 중간 끊김 0 · 320 종류 필터 칩 4종 한 줄(3년차 15개 · 1년차 14개) 잘림 0 · 44px↑ · 스크린샷, 도움말 검색). `tests/test_noah_v0928.py`는 **41 / 41 통과**, 라이브 `tests/verify_live_v0928.py`는 **29 / 29 통과**. 기존 회귀 테스트 44종(`test_noah.py` ~ `test_noah_v0927.py`, 4,018건)은 낡은 버전 표기(`0.9.27` → `0.9.28`)와 v0.9.28에서 달라진 v0926 · v0927 단언(`endingYearRecapHtml`이 `li.ending-yrecap-item` + 안쪽 44px↑ `button.ending-yrecap-row`로 바뀐 것)만 갱신해 전부 통과했다(실행 중 공유 환경 스레드 · 프로세스 한도로 일부 파일이 일시적 Target crashed · BlockingIOError · AudioContext 오류 뒤 재시도에 통과 — 코드 실패 아님).
- 버전 `0.9.28`, 캐시 `noah-maker-v0.9.28-1`. `SAVE_VERSION 4` 유지. `min-height:44px` 결말 연차별 요약 줄 · 연차 회고 시트 연차 칩.
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844 · 320×568 에뮬레이션과 라이브 자동 조작만). 연차 회고 시트는 읽기 전용이라 지도 「지난 일정」의 필터 · 줄 이동(지역 · 대회 정보)은 하지 않는다. 노아 생일이 `unknown`인 앞선 해는 배지를 빼고 각주로만 알린다(v0.9.24 규칙 그대로). 시트를 열고 연차를 바꾼 선택은 화면 상태라 새로고침하면 초기화되고, 결말 화면의 「연차별 요약 보기」 접힘 상태도 화면 상태로만 둔다.

## v0.9.27 변경점 (지난 일정 종류별 필터 · 회고 배지 연동 · 320 결말 가운데점 줄바꿈)

- **「지난 일정」 종류별 필터 칩 (`#map-past-kinds` · `.past-kind`)**: 왕국 지도(`#screen-map`) 「지난 일정」 카드에서 연차 칩 · 한 줄 요약 아래 · 참가 여부 필터 위에 **종류별 필터 칩** `전체` · `축제` · `대회` · `생일`을 더했다. 칩은 `<button class="past-kind" data-past-pick-kind="all|festival|tournament|birthday" data-past-kind-count="7" aria-pressed="true|false" aria-label="전체 · 7개">전체 7</button>`로 각 **44px 이상**이고 묶음은 `role="group" aria-label="종류 필터"`다. 기존 참가 여부 필터(`#map-past-filters` · 전체 · 참가 완료 · 미참가)는 그대로 두고, 종류와 참가 여부를 **함께** 적용한다. 선택은 화면 상태 `UI.pastKind`(기본 `'all'`)로만 두고 저장하지 않는다(새 저장 필드 0). 칩을 누르면 `NM_UI.pickPastKind(state, kind)`가 `#map-past` 카드만 다시 그리고 새 종류 칩으로 포커스를 옮긴다.
  - **계산 (`NM_GAME.pastKindKey` · `pastKindCounts` · `pastKindFilterList` · `pastKindFilterCounts`)**: 기존 `pastAll(state, year)` 목록만 재사용한다. 종류 칩의 개수는 그 해 지난 일정의 종류별 수(참가 여부와 무관)이고, 참가 여부 칩의 개수는 고른 종류 안에서의 수다(예: 70주차 2년차 축제 → 전체 1 · 참가 완료 1 · 미참가 0). 종류가 `전체`면 기존 v0.9.23 동작과 결과가 같다.
  - **생일과 참가 여부의 공존**: 생일 줄은 참가 기록이 없으므로 종류 `생일`을 고르면 참가 여부 필터 칩 줄을 숨기고(`#map-past-filters` 없음) `생일 줄은 참가 기록이 없어 참가 여부 필터 없이 모두 보여 줘요.` 한 줄(`#map-past-kind-note`)을 둔다. 참가 여부 상태(`UI.pastFilter`)는 지우지 않아 다른 종류로 돌아오면 그대로 복원된다.
  - **원인별 빈 결과 안내**: ① 그 해에 지난 일정이 없으면 `그 해에는 지난 일정이 없어요.`(기존) ② 고른 종류가 그 해에 없으면 `이 해에는 지난 대회가 없어요.`처럼 종류별 문장 ③ 참가 여부 필터 때문에 0줄이면 종류 이름에 맞춰 `참가 완료한 축제가 없어요. 「미참가」에서 볼 수 있어요.` · `지난 축제에 모두 참가했어요.` · `지난 대회에 모두 참가했어요.` · `아직 지난 축제가 없어요.`처럼 까닭에 맞게 안내한다. 카드에는 `data-past-kind` · `data-past-kind-rows`가 붙고 기존 `data-past-filter` · `data-past-filter-rows`도 남는다.
- **「3년 회고」 연차 배지 → 종류 + 참가 여부 함께 연동 (`NM_UI.goRecapBadge` · `goPastYear` opts.kind)**: 축제 배지 → 그 연차 · 종류 `축제` · 참가 완료(참가 기록 없으면 미참가), 대회 배지 → 그 연차 · 종류 `대회` · 참가 완료(없으면 미참가), 노아 생일 배지 → 그 연차 · 종류 `생일` · 참가 여부 전체. 이제 1년차 축제 배지를 누르면 축제만, 2년차 대회 배지를 누르면 대회만 모아 보여 준다.
  - 기존 「이 해 지난 일정 보기 · N개 ›」 버튼(`goPastYear(state, year)` — opts 생략)은 종류 `전체` · 참가 여부 `전체` · 연차 칩 포커스 그대로다. `data-recap-badge-go` · `data-recap-badge-year` · `data-recap-badge-filter` 속성도 그대로라 v0.9.26 동작과 호환된다.
  - `goPastYear`는 세 번째 인자 `opts({ kind, filter, focusKind })`를 받고, `kind`를 생략하면 `전체`다. 대상 줄로 포커스 · 스크롤을 옮기는 규칙은 v0.9.26과 같고, 대상 줄이 없으면 참가 여부 칩 → 종류 칩 → 연차 칩 순으로 포커스를 옮긴다.
- **320px 결말 「연차별 요약 보기」 가운데점 줄바꿈 보정 (`endingYearTextHtml` · `.ending-yrecap-keep`)**: 결말 화면 연차별 한 줄 요약에서 가운데점(` · `)이 다음 줄 첫 글자로 떨어지지 않도록 점 앞 공백까지 `<span class="ending-yrecap-keep"> ·</span>`로 묶고(`white-space:nowrap`) 뒤 공백만 줄바꿈 자리로 남겼다. `endingYearText(yr)`의 평문과 화면 `textContent`는 그대로다.
- **도움말**: 「축제·대회」 절에 종류별 필터 칩(전체 · 축제 · 대회 · 생일 · 개수) · 생일을 고르면 참가 여부 필터 없이 생일만 보여 주는 점 · 종류와 참가 여부를 함께 쓰는 점 · 배지의 종류 연동 · 종류별 빈 안내를 더했다(검색 `종류별 필터` · `이 해에는 지난 대회가 없어요` · `생일을 고르면`).
- **밸런스 무변경**: 축제 · 대회 · 생일 날짜와 보상, 확률, 가격, 규칙, 저장 구조는 손대지 않았다. `SAVE_VERSION 4` 유지, 새 저장 필드 0, 새 이미지 생성 0회.
- **레퍼런스**: 두 축의 필터 칩(종류 칩 · 참가 여부 칩)과 개수 · `aria-pressed` · 44px(FiltersUI ChipGroup · eBay Playbook Filter Chip · UI Bible Chip · Moodle Design System Filter chips · UX Patterns Guide Filter chips), 필터 조합 0건의 까닭별 빈 안내(Cloudscape Empty states · OpenDesign Empty vs No-Results · Statecraft Empty States · Moodle Empty states), 요약 배지 → 필터 목록 드릴다운과 포커스(WAI-ARIA APG Button · Disclosure), 한국어 글줄 시작 금칙과 가운데점 묶음(W3C KLREQ 7.1.1 · W3C CSS Text Level 3 `white-space:nowrap` · Stack Overflow 중간점 줄바꿈)을 짧게 조사해 `research/noah-maker-past-kind-filter-refs.md`에 적었다.
- **테스트**: `tests/test_noah_v0927.py` 추가(정적 — 버전 0.9.27 · 캐시 `noah-maker-v0.9.27-1` · README · 마크업 · 스타일(`.past-kind` 44px↑ · `.past-kinds` · `.ending-yrecap-keep` nowrap) · 코드 연결 · 도움말 · 레퍼런스, 단위 — `pastKindKey` · `pastKindCounts` · `pastKindFilterList` 종류 4종 × 참가 여부 조합 · `pastKindFilterCounts` · `pastHtml` 종류 칩·생일 안내·원인별 빈 안내 · `goRecapBadge` 검증 · `endingYearTextHtml` textContent 보존, 390×844 — 종류 칩 4종(44px↑) · 축제/대회/생일/전체 전환 · 참가 여부 조합 · 생일 안내 · 1년차 대회 빈 안내 · 회고 배지 3종 → 종류+참가 여부 연동 · 기존 「이 해 지난 일정 보기」 전체 유지 · 훅 · 새 저장 필드 0, 390×844 · 320×568 — 넘침 0 · 글자 중간 끊김 0 · 44px · 결말 연차별 요약 가운데점 줄 첫 글자 0 · 스크린샷, 콘솔 오류 0, 도움말 검색). `tests/test_noah_v0927.py`는 **58 / 58 통과**, 라이브 `tests/verify_live_v0927.py`는 **31 / 31 통과**. 기존 회귀 테스트 43종(`test_noah.py` ~ `test_noah_v0926.py`, 3,960건)은 낡은 버전 표기(`0.9.26` → `0.9.27`)와 v0.9.27에서 달라진 v0926 단언 4곳(2년차 대회 배지 1줄만 · 1년차 생일 배지 생일 10줄 · 훅 filterRows 1 · `endingYearRecapHtml` 가운데점 keep span)만 갱신해 전부 통과했다(실행 중 공유 환경 스레드 · 프로세스 한도로 일부 파일이 일시적 Target crashed · AudioContext 오류 뒤 재시도에 통과 — 코드 실패 아님).
- 버전 `0.9.27`, 캐시 `noah-maker-v0.9.27-1`. `SAVE_VERSION 4` 유지. `min-height:44px` 종류 칩.
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844 · 320×568 에뮬레이션과 라이브 자동 조작만). 종류 · 연차 · 참가 여부 선택은 화면 상태라 새로고침하면 전체 · 지금 연차 · 접힘으로 돌아간다. 종류 `생일`은 참가 여부 필터를 적용하지 않으므로 참가 여부 칩 줄이 사라진다. 결말 연차별 요약의 가운데점 보정은 시각 표시만 바꾸며 저장 · 문장 내용은 그대로다.

## v0.9.26 변경점 (3년 회고 배지 → 지난 일정 필터 이동 · 결말 연차별 요약 접어 보기)

- **「3년 회고」 연차 배지 버튼 → 그 해 「지난 일정」의 해당 필터로 이동 (`data-recap-badge-go` · `NM_UI.goRecapBadge`)**: 왕국 지도(`#screen-map`) 「3년 회고」 연차 카드(`.recap-year`)의 축제 · 대회 · 노아 생일 배지(`.recap-badge`)를 **44px↑ `<button>`**으로 바꿨다(`<li class="recap-badge-item"><button type="button" class="recap-badge recap-badge--fest is-on" data-recap-badge="festival" data-recap-badge-done="2" data-recap-badge-total="4" data-recap-badge-go="festival" data-recap-badge-year="1" data-recap-badge-filter="done" aria-label="1년차 축제 2/4 참가 · 지난 일정에서 참가 완료만 보기">… ›</button></li>`). 누르면 `NM_UI.goRecapBadge(state, year, kind)`가 그 해 `recapYear(state, y)`의 참가 여부로 필터를 정해 — 참가한 축제·대회 배지(`is-on`)는 **참가 완료**(`done`), 참가 기록 없는 배지(`is-off`)는 **미참가**(`missed`), 노아 생일 배지는 **전체**(`all`) — `NM_UI.goPastYear(state, year, { filter, focusKind })`로 「지난 일정」 카드를 펼치고(`UI.pastOpen = true`) 그 연차 칩(`UI.pastYear` — 지금 연차면 비워 지금 연차)과 필터 칩(`UI.pastFilter`)을 고른 뒤 ① `#map-past`만 다시 그려 ② `#map-past-card.scrollIntoView({ block: 'start' })`로 카드를 화면 위로 맞추고 ③ 해당 줄(축제 · 대회는 첫 줄, 생일은 노아 생일 줄 우선, 없으면 생일 줄)로 `focus({ preventScroll: true })` · `scrollIntoView({ block: 'nearest' })`로 포커스와 시선을 옮긴다. 대상 줄이 없으면(필터 결과 0) 고른 필터 칩으로 포커스를 옮긴다. `#map-recap-card`는 다시 그리지 않으므로 「3년 회고」의 펼침 상태(`UI.recapOpen`)는 그대로다. 기존 「이 해 지난 일정 보기 · N개 ›」 버튼(v0.9.25)은 **전체 필터 유지** · 연차 칩 포커스 그대로다. 이동은 화면 상태만 바꾸고 저장하지 않는다(새 저장 필드 0). 그 해에 지난 일정이 없으면(`pastCount === 0`) 아무것도 바꾸지 않고 `이 해에는 지난 일정이 없어요.` 안내만 띄운다. 훅 `window.__noah.recapBadge(year, kind)`도 같은 함수를 부른다.
  - **배지 버튼 규칙**: 44px↑ · `:focus-visible` 링 · `:active` 눌림 · 오른쪽 `›`(`.recap-badge__go`). `aria-label`에 연차 · 수치 · 누르면 보일 필터까지 적었다(예: `2년차 대회 1/1 참가 · 지난 일정에서 참가 완료만 보기`, `1년차 노아 생일 축하 · 지난 일정에서 생일 보기`). `goRecapBadge`는 state가 없거나 연차가 1~3 밖이거나 kind가 셋 밖이면 `null`을 돌려주고 아무것도 바꾸지 않는다.
- **결말 화면 「연차별 요약 보기」 접어 보기 (`#ending-recap-toggle` · `#ending-recap-years` · `NM_UI.toggleEndingRecap`)**: 결말 화면 「이번 3년의 기록」 안 `#ending-recap`(3년 참가 요약) 아래에 **기본 접힘** 토글 `<button id="ending-recap-toggle" aria-expanded="false" aria-controls="ending-recap-years">`(`연차별 요약 보기 · 펼쳐 보기 ▾`, 44px↑)를 두었다. 누르면 `NM_UI.toggleEndingRecap(state)`가 `aria-expanded` · 본문 `hidden` · 문구(`펼쳐 보기` ↔ `접기`) · 화살표 회전을 바꾸고, 펼치면 `#ending-recap-years-list`에 1 · 2 · 3년차 각각의 **축제 · 대회 · 노아 생일 한 줄 요약**을 보여 준다. 값은 기존 `NM_GAME.recapYear(state, y)`(= `threeYearRecap(state).years`)만 재사용한다 — 예: `1년차 · 축제 2/4 참가 (A 1 · B 1) · 노아 생일 축하`, `2년차 · 축제 1/2 참가 (S 1) · 대회 1/1 참가 (연극제 1위) · 노아 생일 미축하`, 기록이 없는 해는 `아직 기록이 없어요.`. 줄마다 `data-ending-yrecap="1..3"` · `data-ending-yrecap-records` · `data-ending-yrecap-empty`가 붙고, 아래 각주(`#ending-recap-years-note`)에 `세이브에 남아 있는 기록으로 1 · 2 · 3년차를 각각 한 줄로 요약했어요.`(노아 생일 `unknown` 해가 있으면 `노아 생일은 마지막으로 축하한 해 하나만 기록돼서, 그보다 앞선 해는 생일을 빼고 적었어요.`)를 적는다. 펼침 상태 `UI.endingRecapOpen`은 화면 상태로만 두고 저장하지 않으며, 결말 화면에 들어올 때(`showEnding`)마다 `false`로 초기화한다. 훅 `window.__noah.endingRecapToggle(open?)`.
- **도움말**: 「축제·대회」 절에 배지 버튼(참가 완료 · 미참가 · 전체 필터 · 해당 줄 포커스/스크롤)과 결말 「연차별 요약 보기」 안내를 더했다(검색 `연차별 요약 보기` · `배지` · `미참가`).
- **밸런스 무변경**: 축제 · 대회 · 생일 날짜와 보상, 확률, 가격, 규칙, 저장 구조는 손대지 않았다. `SAVE_VERSION 4` 유지, 새 저장 필드 0, 새 이미지 생성 0회.
- **레퍼런스**: 요약 배지 → 필터된 목록 드릴다운과 도착 지점의 포커스·스크롤(Andy Lawson Dashboard drill-down · Grasp Designing Drill-Down Navigation · kubestellar/console #13825 · oneslash Arrival at a linked item · zhuoqidev Map + Filter Sidebar · Semaphor Click Interactions), 요약 아래 접힌 상세(Disclosure Pattern · Accordion Pattern · Disclosure Card · Disclosure FAQ · Stanford IT Accordion/Disclosure)를 짧게 조사해 `research/noah-maker-recap-badge-nav-refs.md`에 적었다.
- **테스트**: `tests/test_noah_v0926.py` 추가(정적 — 버전 0.9.26 · 캐시 `noah-maker-v0.9.26-1` · README · 마크업 · 스타일(`.recap-badge-item` · `.recap-badge` 44px↑ · `.recap-badge__go` · `.ending-recap-toggle` · `.ending-yrecap-row`) · 코드 연결 · 도움말 · 레퍼런스, 단위 — `recapHtml` 배지 버튼(태그 · data 속성 · aria-label · filter) · `goRecapBadge`(참가 완료/미참가/전체 · 없는 해 안내 · 잘못된 입력) · `endingYearText` / `endingYearRecapHtml` / `toggleEndingRecap` 기본 접힘, 390×844 — 회고 배지 44px↑ · 1년차 축제 배지 → 지난 일정 참가 완료 필터 · 축제 줄 포커스 · 스크롤 · 2년차 대회 배지 → 참가 완료 · 연극제 줄 포커스 · 1년차 노아 생일 배지 → 전체 필터 · 노아 생일 줄 포커스 · 1년차 「이 해 지난 일정 보기」는 전체 필터 유지 · 결말 「연차별 요약 보기」 기본 접힘 · 펼침 3줄 요약 · 다시 접힘 · 새로고침 초기화 · 새 저장 필드 0, 390×844 · 320×568 — 넘침 0 · 글자 중간 끊김 0 · 44px · 스크린샷, 콘솔 오류 0, 도움말 검색). 기존 회귀 테스트 42종(`test_noah.py` ~ `test_noah_v0925.py`, 3,905건)은 낡은 버전 표기(`0.9.25` → `0.9.26`)와 v0.9.26에서 바뀐 v0925 소스 단언 3곳(`goPastYear(state, year, opts)` · `UI.pastFilter = filter;` · `focusEl.focus(...)`)만 갱신해 전부 통과했다(실행 중 일시적 브라우저 실행 실패 2건은 재시도에서 통과 — 코드 실패 아님). `tests/test_noah_v0926.py`는 **55 / 55 통과**, 라이브 `tests/verify_live_v0926.py`는 **30 / 30 통과**.
- 버전 `0.9.26`, 캐시 `noah-maker-v0.9.26-1`. `SAVE_VERSION 4` 유지.
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844 · 320×568 에뮬레이션과 라이브 자동 조작만). 지금 연차의 이번 주 축제 · 대회는 배지(`recapYear` — 이번 주 포함)에는 참가로 셀 수 있지만 「지난 일정」 목록(`pastAll` — `week < state.week`)에는 다음 주부터 들어오므로, 이번 주에 참가한 직후 배지를 누르면 그 항목이 아직 목록에 없어 필터 칩으로 포커스가 간다(v0.9.23의 요약 분모와 목록 차이와 같은 원인). 배지 이동은 필터 칩 단위(참가 완료 · 미참가 · 전체)라 「참가 완료」 필터에는 그 해 참가한 축제와 대회가 함께 보인다(종류별 필터는 없다). 「연차별 요약 보기」 펼침 상태와 배지 이동의 펼침 · 연차 · 필터는 화면 상태라 새로고침하면 초기화된다.

## v0.9.25 변경점 (3년 회고 → 지난 일정 이동 · 결말 카드 참가 요약 한 줄)

- **「3년 회고」 연차 카드 → 그 해 「지난 일정」으로 이동 (`data-recap-go-past` · `NM_UI.goPastYear`)**: 왕국 지도(`#screen-map`) 「3년 회고」 카드의 1 · 2 · 3년차 카드(`.recap-year`)마다 그 해에 지난 일정이 있으면 **44px↑ 버튼** `이 해 지난 일정 보기 · 14개 ›`(`<button class="recap-year__go" data-recap-go-past="1" data-recap-go-count="14" aria-label="1년차 지난 일정 14개 보기">`)를 둔다. 버튼을 누르면 `NM_UI.goPastYear(state, year)`가 ① 「지난 일정」 카드를 펼치고(`UI.pastOpen = true` · `aria-expanded="true"` · `data-past-open="1"` · `.past-open-only` 블록과 목록을 함께 연다) ② 그 연차 칩을 고르고(`UI.pastYear` — 지금 연차면 비워 지금 연차를 따라간다) ③ 참가 여부 필터를 `전체`로 돌린 뒤(`UI.pastFilter = 'all'`, 필터로 목록이 비어 보이지 않게) ④ `#map-past` 카드만 다시 그려 `#map-past-card.scrollIntoView({ block: 'start' })`로 그 카드를 화면 위쪽에 맞추고 ⑤ 고른 연차 칩(`[data-past-pick-year="N"]`, `aria-pressed="true"`)에 `focus({ preventScroll: true })`로 포커스를 옮긴다. `#map-recap-card`는 다시 그리지 않으므로 「3년 회고」의 펼침 상태(`UI.recapOpen`)와 배지가 그대로 남는다. 이동은 화면 상태만 바꾸고 저장하지 않는다(새 저장 필드 0). 훅 `window.__noah.recapGo(year)`도 같은 함수를 부른다.
  - **지난 일정이 없는 연차**: `NM_GAME.recapYear(state, y)`가 새로 돌려주는 `pastCount`(그 해 `pastAll(state, y)` 길이 — 기존 계산 그대로, 저장 안 함)가 0이면 버튼을 그리지 않고 `이 해에는 지난 일정이 없어요.` 한 줄(`.recap-year__nopast`)을 둔다(5주차 이전 · 앞으로의 연차). 연차 카드에는 `data-recap-past-count="N"`이 붙는다.
  - **어긋난 입력은 무시**: `goPastYear`는 state가 없거나 연차가 1~3 밖이거나 그 해 지난 일정이 0이면 `null`을 돌려주고 아무것도 바꾸지 않는다. `scrollIntoView`는 스크롤 컨테이너(`.page-scroll`) 안에서 대상 카드를 맨 위로 맞추고, 새 문구는 모두 `word-break: keep-all` · 버튼은 44px↑ · `:focus-visible` 링을 둔다.
- **결말 카드 PNG(1080×1440)에 3년 참가 요약 한 줄 (`endingCardData().recap` · `boxes.recap`)**: 「이번 3년의 기록」 4줄(달성 칭호 · 가장 높은 능력치 · 가장 가까운 인연 · 유적 최고 층 — 내용·순서 그대로) 아래에 60px 높이의 연보라 띠(`bandTop = recTop + 222, bandH = 60`)를 더해 ① 작은 이름표 `3년 참가 요약` ② 참가 요약 한 줄 `축제 10/12 참가 · 대회 2/3 참가 · 노아 생일 1/3`(25px 900 · 결말 화면 「3년 참가 요약」의 `endingText`와 같은 값) ③ 등급 · 순위 줄 `축제 등급 S 3 · A 3 · B 3 · C 1 / 대회 1위 1 · 2위 1 / 노아 생일은 마지막 축하 해만 기록`(20px 700 · `endingSub`와 같은 값)을 그린다. 값은 지금 세이브(live)의 기존 기록(`world.festival` · `world.tournament` · `flags.birthdayNoahYear`)만 읽은 `NM_GAME.threeYearRecap(state)`에서 나오며, 4줄 기록 · 성장 칭호 유무와 상관없이 띠 위치가 같다. 긴 문장은 `cardFitSize`로 줄이고 그래도 넘치면 `cardEllipsis`로 말줄임한다. 신규 함수/필드 없음 — `endingCardData`가 `recap: { text, sub, records, gradeText, rankText }`를 덧붙이고 `drawEndingCard`가 `boxes.recap`(`label · text · sub · lineSize · subSize · source`)을 돌려준다.
  - **도감의 옛 기록(archive)은 지어내지 않는다**: 도감에서 다시 여는 카드는 참가 기록이 저장돼 있지 않아 `recap`이 `null`이고, 띠에는 `기록 없음`과 `이 기록에는 참가 요약이 저장되지 않았어요.`를 적는다(`source: 'none'`). 0으로 채우지 않는다. 기록이 하나도 없는 live 카드는 `축제 0/12 참가 · 대회 0/3 참가 · 노아 생일 0/3`과 `축제·대회 참가 기록이 없어요.`를 그린다.
  - **레이아웃 조정(1080×1440 유지)**: 기록 상자 `recH = 288`(234 → 288, 4줄 간격 42px 유지 · 머리 여백 58→48), 성장 능력치 줄 간격 44→40px(`sRowH = 40` · `statsH = 34 + 4 * 40 + 2`), 제목 아래 여백 12→10 · 등급 배지 위 20→12 · 칭호 배지 위 14→8 · 기록 상자 위 22→12. 그 결과 칭호 배지가 있으면 `record` y 780 · `recap` 1002~1062 · `stats` 1084~1280, 없으면 `record` y 718 · `recap` 940~1000 · `stats` 1070~1266으로 모든 블록이 캔버스 안에서 겹치지 않는다(제목 74px · 일러스트 · 4줄 값·크기 그대로).
- **도움말**: 「축제·대회」 절에 「이 해 지난 일정 보기」 버튼(펼침 · 연차 선택 · 스크롤·포커스 · 필터 전체 복귀 · 없는 해 안내)과 결말 카드 PNG 참가 요약 줄 · 도감 카드의 「기록 없음」 안내를 더했다(검색 `이 해 지난 일정 보기` · `기록 없음` · `결말 카드`).
- **밸런스 무변경**: 축제 · 대회 · 생일 날짜와 보상, 확률, 가격, 규칙, 저장 구조는 손대지 않았다. `SAVE_VERSION 4` 유지, 새 저장 필드 0, 새 이미지 생성 0회.
- **레퍼런스**: 펼침 뒤 스크롤 · 포커스와 `aria-expanded`/`aria-controls`(W3C WAI-ARIA APG Accordion · accordion.md 접근성 계약 · APG Disclosure Card), 요약 → 상세 드릴다운(UXmatters Progressive Disclosure · Accor Summary), 공유 카드의 한 줄 지표와 0/없는 값을 지어내지 않기(Sitka Share Card · datafa.st OG card · UXS-017 Shareable Cards 1080×1440)를 짧게 조사해 `research/noah-maker-recap-link-refs.md`에 적었다.
- **테스트**: `tests/test_noah_v0925.py` 추가(정적 — 버전 0.9.25 · 캐시 `noah-maker-v0.9.25-1` · README · 마크업 · 스타일(`.recap-year__go` 44px · `.recap-year__nopast`) · 코드 연결 · 도움말 · 레퍼런스, 단위 — `recapYear.pastCount`(70주차 1·2년차 > 0 · 3년차 0 · 145주차 14/16/15 · 5주차) · `recapHtml` 이동 버튼/안내 · `goPastYear` 검증, 390×844 — 회고 펼침 버튼(44px↑) · 1년차 버튼 → 지난 일정 펼침 · 1년차 선택 · 필터 전체 초기화 · 스크롤·칩 포커스 · 2년차(지금 연차) 버튼 → `UI.pastYear` null · `__noah.recapGo` · 145주차 3년차 버튼 · 새로고침 초기화 · 새 저장 필드 0, 결말 카드 PNG — `cardData().recap` · `boxes.recap` · 4줄 유지 · 블록 겹침 0 · 띠 안 글자 픽셀(번짐 0) · 70주차/기록 없음/archive 「기록 없음」, 390×844 · 320×568 — 넘침 0 · 글자 중간 끊김 0 · 44px · 스크린샷, 콘솔 오류 0, 도움말 검색). 기존 회귀 테스트 35종(`test_noah.py` ~ `test_noah_v0918.py`, 3,411건)과 `test_noah_v0919.py`(77건) · `test_noah_v0920.py`(56건) · `test_noah_v0921.py`(74건) · `test_noah_v0922.py`(73건) · `test_noah_v0923.py`(85건) · `test_noah_v0924.py`(73건)는 버전 표기와 v0.9.25에서 달라진 단언(`test_noah_v096.py`의 결말 카드 기록 상자 y 738→718)을 갱신해 전부 통과했다. `tests/test_noah_v0925.py`는 **56 / 56 통과**, 라이브 `tests/verify_live_v0925.py`는 **32 / 32 통과**.
- 버전 `0.9.25`, 캐시 `noah-maker-v0.9.25-1`. `SAVE_VERSION 4` 유지.
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844 · 320×568 에뮬레이션과 라이브 자동 조작만). 결말 카드의 참가 요약은 지금 세이브(live)의 기존 기록만 읽으므로, 도감에서 다시 여는 카드(archive)에는 참가 요약이 저장돼 있지 않아 「기록 없음」으로 표시된다(새 저장 필드 0 유지). 「3년 회고」에서 이동하면 참가 여부 필터는 「전체」로 돌아가고, 펼침·연차 선택·필터는 화면 상태라 새로고침하면 초기화된다.

## v0.9.24 변경점 (3년 회고 · 연차별 참가 배지 요약)

- **3년 회고 카드 (`#map-recap` · `#map-recap-card` · `#recap-toggle`)**: 왕국 지도(`#screen-map`) 「지난 일정」 카드 뒤에 **기본이 접힌** 「3년 회고」 카드를 두었다. 머리(접힌 상태)에 3년 전체 참가 요약 `축제 3/12 · 대회 1/3 · 생일 1/3`을 보여 주고, 기록이 하나도 없으면 `아직 기록이 없어요.`라고 적는다. 토글은 「지난 일정」과 같은 `.past-toggle` 패턴(`<button id="recap-toggle">`, 48px↑, `data-recap-toggle="1"`, `aria-expanded` · `aria-controls="map-recap-body"`)이고, 누르면 `NM_UI.toggleRecap()`이 `aria-expanded` · 본문 `hidden` · `data-recap-open` · `.is-open`(화살표 회전) · 문구(`펼쳐 보기` ↔ `접기`)를 바꾼다. 펼침 상태 `UI.recapOpen`은 화면 상태로만 두고 저장하지 않는다. 「지난 일정」과 따로 둔 이유: 연차 · 필터 칩을 바꿀 때 `#map-past`만 다시 그려도 회고 카드의 펼침 상태가 그대로 남고, 「지난 일정」 카드가 숨는 1~3주차에도 회고는 보인다.
  - **연차별 참가 배지 (`NM_GAME.threeYearRecap(state)` · `recapYear(state, y)`)**: 1 · 2 · 3년차 카드(`.recap-year`)마다 기존 기록만 세어 배지 3종을 보여 준다. ① 축제 `축제 n/4 참가` + 등급 분포(있는 등급만 S→D: `S 1 · A 1`) ② 대회 `대회 n/M 참가` + 대회별 순위(`연극제 1위 · 발명 대회 2위` — 1년차는 대회가 없어 배지 없음) ③ 노아 생일 `노아 생일 축하` / `노아 생일 미축하` / `노아 생일 전`. 참가 0인 배지는 회색(`.is-off`), 얻은 배지는 색(`.is-on`). 기록(축제·대회 참가 0 · 생일 축하 0)이 하나도 없는 연차 카드는 `아직 기록이 없어요.` 한 줄만 둔다.
  - **지금 연차는 「지금까지」 기준**: `y === curYear && week <= 144`인 해는 `state.week` 이하에 열린 축제 · 대회만 분모에 넣는다(v0.9.23 `pastYearSummary`와 같은 기준 · 이번 주 포함 · 지난 연차와 145주차 이후는 그 해 전체). 그 해 카드 머리에 `지금까지` 태그(`.recap-year__tag`)가 붙는다. 3년 전체 요약의 분모는 달력 기준(축제 12 · 대회 3 · 생일 3)이다.
  - **노아 생일은 마지막 축하 해만 남는다 — 모르는 해는 지어내지 않는다**: `flags.birthdayNoahYear`는 마지막으로 축하한 해 하나만 저장하므로, 그 해는 `done`(축하), 그 뒤의 해는 (축하했다면 flag가 그 해로 덮어썼을 것이므로) 생일 주가 지났으면 `missed`(미축하) · 생일 주 전이면 `before`(생일 전), 그보다 앞선 해는 알 수 없어 `unknown`으로 두고 **생일 배지를 그리지 않는다**. 대신 그런 해가 있으면 `#map-recap-bnote` 한 줄로 `노아 생일 축하는 마지막으로 축하한 해 하나만 기억해서, 그보다 앞선 해는 생일 배지를 보여 주지 않아요.`라고 밝힌다. `노아 생일 n/3`의 n은 기록으로 확인된 축하 해 수다.
  - 카드에는 `data-recap-open` · `data-recap-week` · `data-recap-cur-year` · `data-recap-records` · `data-recap-fest-done/total` · `data-recap-tour-done/total` · `data-recap-bday-done`이 붙고, 연차 카드에는 `data-recap-year` · `data-recap-sofar` · `data-recap-future` · `data-recap-empty` · `data-recap-records` · `data-recap-fest-done/total` · `data-recap-tour-done/total` · `data-recap-bday`가 붙는다.
- **결말 화면 「이번 3년의 기록」에 3년 참가 요약 (`#ending-recap`)**: `#ending-record` 안의 목록 4줄(`#ending-record-list`)과 결말 카드 PNG(4줄)는 그대로 두고, 그 아래에 `3년 참가 요약` 줄(`#ending-recap-line` — 예: `축제 10/12 참가 · 대회 2/3 참가 · 노아 생일 1/3`)과 등급 · 순위 줄(`#ending-recap-sub` — 예: `축제 등급 S 3 · A 3 · B 3 · C 1 / 대회 1위 1 · 2위 1`)을 더했다. `unknown`인 해가 있으면 `노아 생일은 마지막 축하 해만 기록`을 덧붙이고, 참가 기록이 없으면 `축제·대회 참가 기록이 없어요.`라고 안내한다.
- **도움말**: 「축제·대회」 절에 「3년 회고」 안내(연차별 배지 · 지금까지 기준 · 아직 기록이 없어요 · 노아 생일은 마지막 축하 해만 · 결말 화면 3년 참가 요약)를 더했다(검색 `3년 회고` · `생일`).
- **밸런스 무변경**: 축제 · 대회 · 생일 날짜와 보상, 확률, 가격, 규칙, 저장 구조는 손대지 않았다. `SAVE_VERSION 4` 유지, 새 저장 필드 0, 새 이미지 생성 0회.
- **레퍼런스**: 연말 결산 · 회고의 핵심 지표와 기준 기간 표시(Trophy Wrapped 가이드 · 60fps.design Recap patterns · Xbox Year in Review · VALORANT Flashback · Duolingo Year in Review), 얻은 배지 / 못 얻은 배지 / 기록 없는 해의 안내(TaskMate Badges·Recap Card의 `No records yet` · Coreola Empty states · Wonderblok Achievements · shadcn.io Badge tracker · FleekDash Achievements), 모르는 기록을 0으로 채우지 않기(Student Radar의 `Unknown is not zero` · genedu ReportCardPrint · Muin Report cards), 해마다 돌아오는 생일 · 축제 달력(Fire Emblem: Three Houses Calendar)을 짧게 조사해 `research/noah-maker-3year-recap-refs.md`에 적었다.
- **테스트**: `tests/test_noah_v0924.py` 추가(정적 — 버전 0.9.24 · 캐시 `noah-maker-v0.9.24-1` · README · 마크업 · 스타일(`.recap-card` · `.recap-year` · `.recap-badge` · `.is-on` · `.is-off` · `.recap-year__tag` · `.recap-year__empty` · `.recap-bnote` · `.ending-recap`) · 코드 연결 · 도움말 · 레퍼런스, 단위 — `threeYearRecap` · `recapYear` 1·5·10·13·20·49·58·61·62·70·86·94·109·144·145주차(지금 연차 「지금까지」 분모 · 지난 연차 전체 · 3년 요약 · 등급 분포 · 순위 · 생일 done/missed/before/unknown · 기록 없는 해 empty · 상태 불변), `UI.recapHtml` 접힘/펼침 · 배지 · 빈 연차 · 각주 · `endingText`/`endingSub`, 390×844 — 접힘 머리 요약 · 펼침 3년차 배지 · 70주차 2년차 · 145주차 결말 화면 「이번 3년의 기록」 참가 요약(목록 4줄 유지) · 기록 없는 해 · 화면 이동 유지 · 새로고침 초기화 · 새 저장 필드 0, 390×844 · 320×568 — 넘침 0 · 글자 중간 끊김 0 · 44px · 스크린샷, 콘솔 오류 0, 도움말 검색). 기존 회귀 테스트 35종(`test_noah.py` ~ `test_noah_v0918.py`, 3,411건)과 `test_noah_v0919.py`(77건) · `test_noah_v0920.py`(56건) · `test_noah_v0921.py`(74건) · `test_noah_v0922.py`(73건) · `test_noah_v0923.py`(85건)는 버전 표기와 v0.9.24에서 달라진 단언을 갱신해 전부 통과했다. `tests/test_noah_v0924.py`는 **73 / 73 통과**, 라이브 `tests/verify_live_v0924.py`는 **30 / 30 통과**.
- 버전 `0.9.24`, 캐시 `noah-maker-v0.9.24-1`. `SAVE_VERSION 4` 유지.
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844 · 320×568 에뮬레이션과 라이브 자동 조작만). 노아 생일 축하는 `flags.birthdayNoahYear`에 마지막으로 축하한 해 하나만 남아, 그보다 앞선 해에 축하했는지는 알 수 없어 생일 배지를 빼고 각주로만 알린다(`노아 생일 n/3`은 기록으로 확인된 해 수). 결말 카드 PNG(1080×1440)에는 3년 참가 요약이 들어가지 않고 결말 화면 「이번 3년의 기록」에만 보인다. 3년 회고의 펼침 상태는 화면 상태라 새로고침하면 접힌 상태로 돌아간다.

## v0.9.23 변경점 (지난 일정 참가 여부 필터 · 지금까지 연 참가 요약)

- **지금 연차의 참가 요약을 「지금까지 열린 일정」 기준으로 (`pastYearSummary`)**: 왕국 지도(`#screen-map`) 「지난 일정」 카드의 한 줄 요약이 이제 지금 연차에서는 **이미 열린 축제·대회**만 분모로 센다. `state.week` 이하 주차(이번 주까지 포함해 이미 시작된 주)의 축제·대회가 대상이고, 글 앞에 `지금까지 연 `이 붙는다 — 예: 70주차 2년차(봄꽃 참가 완료, 이번 주 여름 음악회, 연극제 참가 완료)면 `지금까지 연 축제 1/2 참가 · 대회 1/1 참가`. 아직 안 열린 일정은 분모에서 빠지고, 열린 일정에 대한 기록만 참가 수로 센다. **지난 연차는 48주가 모두 지났으므로 그대로 연간 전체 기준**이며(`축제 2/4 참가` · 글 앞에 `지금까지 연` 없음) 3년이 끝난 뒤(week > 144)도 연간 전체다. 요약 요소에는 `data-past-summary-scope="sofar|full"`이 붙고, 지금 연차에 아직 열린 축제·대회가 없으면(예: 9주차 이전 · 2년차 57주차 이전) `지금까지 연 축제·대회가 없어요.`를 한 줄로 둔다. 새 저장 필드 0.
  - **이번 주 포함 · 목록과의 차이**: 요약은 「다가오는 일정」의 「이번 주」와 같은 주까지를 이미 열린 일정으로 센다(이번 주 축제·대회도 분모에 들어간다). 「지난 일정」 목록은 v0.9.21부터 그 주가 지나야(`week < state.week`) 들어오므로, 진행 중인 주에는 요약의 분모가 목록 줄 수보다 클 수 있다(아직 참가하지 않은 이번 주 일정은 `0/1`처럼 남는다). 주가 지나면 목록에 들어오며 결과가 맞춰진다.
- **「지난 일정」 참가 여부 필터 칩 (`#map-past-filters` · `.past-filter`)**: 펼친 「지난 일정」 카드에서 요약 아래 · 목록 위에 **필터 칩** `전체` · `참가 완료` · `미참가`를 더했다. 칩은 `<button class="past-filter" data-past-pick-filter="all|done|missed" data-past-filter-count="7" aria-pressed="true|false" aria-label="전체 · 7개">전체 7</button>`로 각 **44px 이상**이고 묶음은 `role="group" aria-label="참가 여부 필터"`다. 칩 글자에는 고른 연차의 해당 개수가 붙고(전체 = 그 해 지난 일정 수 · 참가 완료 = 참가한 축제·대회 수 · 미참가 = 참가하지 않은 축제·대회 수), 선택은 화면 상태 `UI.pastFilter`(기본 `'all'`)로만 두고 저장하지 않는다. 칩을 누르면 `NM_UI.pickPastFilter(state, key)`가 `#map-past` 카드만 다시 그리고 새 칩으로 포커스를 옮긴다. 필터는 연차 칩과 함께 동작해 연차를 바꿔도 고른 필터가 유지되고, 칩 개수·목록·빈 안내가 그 연차 기준으로 함께 바뀐다. 카드를 접으면 필터 칩 줄 · 필터 안내 · 요약 · 목록이 함께 `hidden`이다(`.past-open-only`).
  - **필터 대상과 생일 안내 한 줄**: 필터는 축제·대회 줄에만 적용한다(`NM_GAME.pastFilterStatus` — 기록이 있으면 `done`, 기록 없는 축제·대회는 `missed`). **생일 줄(마을 사람 생일 · 노아 생일)은 참가 기록이 없어 참가 완료·미참가 필터에서 빠지고 `전체`에만 나온다.** 축하한 노아 생일도 축하 기록이지 참가 기록이 아니므로 두 필터에 넣지 않는다. 필터를 고른 뒤 그 해에 생일 줄이 있으면 필터 칩 아래에 `생일 줄은 참가 기록이 없어 참가 완료·미참가 필터에서 빠져요.`를 한 줄로 안내한다(`#map-past-filter-note`).
  - **필터 결과가 0일 때의 원인별 안내**: ① 고른 연차에 지난 일정 자체가 없으면 기존 `그 해에는 지난 일정이 없어요.`(필터 칩 줄은 나타내지 않는다) ② `참가 완료` 결과가 없으면 미참가 축제·대회가 있을 때 `참가 완료한 축제·대회가 없어요. 「미참가」에서 볼 수 있어요.`, 아직 열린 축제·대회가 없을 때 `아직 지난 축제·대회가 없어요.` ③ `미참가` 결과가 없으면 지난 축제·대회에 모두 참가했을 때 `지난 축제·대회에 모두 참가했어요.`, 아직 열린 축제·대회가 없을 때 `아직 지난 축제·대회가 없어요.` — 현재 연차에 지난 축제·대회가 아직 없으면(예: 5주차 · 57주차) 요약 자리에 `지금까지 연 축제·대회가 없어요.`를 둔다. 카드에는 `data-past-filter` · `data-past-filter-rows`(필터 적용 뒤 줄 수) · 기존 `data-past-count`(연차 전체 수)가 붙는다.
- **도움말**: 「축제·대회」 절의 「지난 일정」 안내를 「지금까지 연」 참가 요약(이번 주까지 포함 · 지난 연차는 전체 기준) · 참가 여부 필터 칩(전체 · 참가 완료 · 미참가 · 생일 줄은 빠짐) · 필터 결과 0의 원인별 안내로 넓혔다(검색 `참가 여부` · `지금까지 연` · `필터`).
- **밸런스 무변경**: 축제 · 대회 · 생일 날짜와 보상, 확률, 가격, 규칙, 저장 구조는 손대지 않았다. `SAVE_VERSION 4` 유지, 새 저장 필드 0, 새 이미지 생성 0회.
- **레퍼런스**: 필터 칩 · 개수 배지 · `aria-pressed`와 빈 결과 안내 사례(Material Design 3 Filter chips와 접근성 지침 · WAI-ARIA APG Button 패턴 · MDN `aria-pressed` · FiltersUI ChipGroup · UI Stacks Filter chips · React Aria Toggle Group, ESO Journal Quest Log의 Completed/Not Completed 필터와 `X/Y`, EmberForge 퀘스트 로그의 지속되는 필터, Statecraft · Cloudscape · NN/g · AlphaAgent의 원인별 빈 결과 안내)를 짧게 조사해 `research/noah-maker-past-filter-refs.md`에 적었다.
- **테스트**: `tests/test_noah_v0923.py` 추가(정적 — 버전 0.9.23 · 캐시 `noah-maker-v0.9.23-1` · README · 마크업 · 스타일(`.past-filters` · `.past-filter` 44px · `.is-on` · `.past-filter-note` · `.past-summary--none`) · 코드 연결 · 도움말 · 레퍼런스, 단위 — `pastYearSummary` 지금 연차 「지금까지 연」 부분 집계(9 · 10 · 20 · 22 · 47 · 49 · 57 · 58 · 62 · 70 · 86 · 94 · 144주차, 열린 일정만 분모와 기록) · 지난 연차·145주차 전체 집계 · `pastFilterKey` · `pastFilterStatus` · `pastFilterList` · `pastFilterCounts`, `pastHtml` 필터 칩 `aria-pressed` · 개수 · 생일 빠짐 안내 · 원인별 빈 안내 · `data-past-filter`, 390×844 — 70주차 접힘/펼침 · 전체 7칸(44px+) · 참가 완료 2줄 · 미참가 빈 결과(모두 참가) · 1년차 전환(전체 14 / 참가 완료 2 / 미참가 4) · 5주차 아직 없음 안내 · 49주차 빈 연차 → 1년차, 화면 이동 유지 · 새로고침 초기화 · 새 저장 필드 0, 390×844 · 320×568 — 넘침 0 · 글자 중간 끊김 0 · 44px · 스크린샷, 콘솔 오류 0, 도움말 검색). 기존 회귀 테스트 35종(`test_noah.py` ~ `test_noah_v0918.py`, 3,411건)과 `test_noah_v0919.py`(77건) · `test_noah_v0920.py`(56건) · `test_noah_v0921.py`(74건) · `test_noah_v0922.py`(73건)는 버전 표기와 v0.9.23에서 달라진 단언(지금 연차의 「지금까지 연」 요약 문구 · 새 목록 안내 문구 · 필터 칩 DOM · 도움말)을 갱신해 전부 통과했다. `tests/test_noah_v0923.py`는 **85 / 85 통과**, 라이브 `tests/verify_live_v0923.py`는 **37 / 37 통과**.
- 버전 `0.9.23`, 캐시 `noah-maker-v0.9.23-1`. `SAVE_VERSION 4` 유지.
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844 · 320×568 에뮬레이션과 라이브 자동 조작만). 지금 연차 요약은 이번 주 일정(아직 참가 전이어도)을 분모에 넣지만 「지난 일정」 목록은 그 주가 지나야 보여 주므로 진행 중인 주에는 요약의 분모와 목록 줄 수가 다를 수 있다. 필터 선택 · 연차 선택 · 펼침 상태는 화면 상태라 화면을 옮겼다 돌아와도 유지되지만 새로고침하면 전체 · 지금 연차 · 접힘으로 돌아간다. 생일 줄은 두 필터에서 빠지므로 생일만 보려면 `전체`를 골라야 한다. 3년 동안 지난 일정이 하나도 없는 1~3주차에는 「지난 일정」 카드가 나타나지 않는다.

## v0.9.22 변경점 (지난 일정 연차 전환 칩 · 연차 참가 요약)

- **「지난 일정」 연차 전환 칩 (`#map-past-years` · `.past-year`)**: 왕국 지도(`#screen-map`)의 「지난 일정」 카드 안, 토글 아래에 **연차 칩**(`1년차 14` ~ `현재 연차 N`, 최대 3개)을 더했다. 칩은 `<button class="past-year" data-past-pick-year="1" data-past-pick-count="14" aria-pressed="true|false" aria-label="1년차 · 지난 14개">`로 각 **44px 이상**이고, 묶음은 `role="group" aria-label="연차 선택"`이다. 칩 글자에는 그 연차의 지난 일정 개수를 함께 적는다. **기본 선택은 지금 연차**이며(카드를 접었을 때 머리 `N년차 · 지난 N개`도 지금 연차 그대로), 3년차가 끝난 뒤(week > 144)에는 1 · 2 · 3년차를 모두 골라 볼 수 있다. 고른 연차는 화면 상태 `UI.pastYear`로만 두고 저장하지 않는다(현재 연차를 고르면 비워 지금 연차를 따라간다). 카드를 접으면 칩 줄 · 요약 · 목록 · 안내가 함께 `hidden`이다(`.past-open-only` + 목록).
  - 계산은 `NM_GAME.pastAll(state, year)` · `pastEvents(state, year, limit)` — 연차 인자 `year`(1~3)의 시작 주차 `(year-1)×48+1`부터 48주 안에서 `state.week`보다 앞선 주차만 최근 순(주차 내림차순 → 같은 주면 `축제 → 대회 → 생일` → 데이터 순)으로 돌려준다. `year`를 생략하면 지금 연차(v0.9.21과 같은 결과)라 기존 호출이 그대로 동작한다. `year`가 범위 밖이면 1~3년차로 맞춘다.
  - **고르면 카드만 다시 그린다**: 연차 칩을 누르면 `#screen-map` 클릭 위임이 `NM_UI.pickPastYear(state, year)`를 불러 `#map-past`만 다시 그리고, 머리(`N년차 · 지난 N개`) · 칩의 `aria-pressed` · 요약 · 목록을 고른 연차로 맞춘 뒤 새 칩으로 포커스를 옮긴다. 연차 사이 이동은 기존 `data-past-go` · `data-past-target` 그대로이며, 고른 연차의 지난 일정이 없으면 목록 자리에 `li.past-empty` **「그 해에는 지난 일정이 없어요.」**를 안내한다(예: 49주차의 2년차 · 97주차의 3년차). 3년 동안 지난 일정이 하나도 없는 1~3주차에만 섹션 자체를 숨긴다 — 49 · 97주차처럼 연차가 막 바뀐 주에도 카드가 나타나 이전 연차 칩(1년차 14개 등)을 바로 고를 수 있다(v0.9.21에서는 49 · 97주차에 섹션을 숨겼다).
  - **참가 현황 한 줄 요약 (`#map-past-summary` · `.past-summary`)**: 고른 연차에 지난 일정이 있으면 `NM_GAME.pastYearSummary(state, year)`가 기존 기록만으로 `축제 1/4 참가 · 대회 1/2 참가`처럼 한 줄을 만들어 목록 위에 보여 준다. 축제는 그 해에 열리는 4종(`world.festival['해:id']`), 대회는 그 해에 열리는 전국 대회 수(1년차 0 · 2년차 2 · 3년차 1, `world.tournament[id]`)가 분모이고, 대회가 없는 1년차는 `축제 N/4 참가`만 적는다. 아직 안 열린 일정은 참가 0으로 세며, 그 해 지난 일정이 없으면 요약은 숨긴다. 새 저장 필드 0.
  - **완료 · 미참가 표시는 그대로**: 고른 연차의 지난 줄은 v0.9.21과 같은 규칙으로 기존 `.upcoming-row past-row` · `data-past-go` · `aria-label`을 쓰고, 참가한 축제 · 대회는 「참가 완료」 + 등급/순위, 기록이 없으면 「미참가」, 축하한 노아 생일은 「축하 완료」, 마을 사람 생일은 표시 없음이다. 줄을 누르면 관련 화면(축제는 열리는 지역, 대회는 대회 정보, 생일은 그 사람 지역, 노아 생일은 홈)으로 간다.
- **도움말**: 「축제·대회」 절의 「지난 일정」 안내를 연차 칩(1년차 ~ 현재 연차, 예: `1년차 14`) · 참가 현황 한 줄 요약(`축제 1/4 참가 · 대회 0/1 참가`) · 빈 연차 안내(「그 해에는 지난 일정이 없어요.」) · 3년이 끝난 뒤 세 연차 선택으로 넓혔고(검색 `지난 일정` · `연차` · `참가 현황`), 「지난 일정이 하나도 없으면(1~3주차) 섹션이 나타나지 않는다」는 안내는 그대로 두었다.
- **밸런스 무변경**: 축제 · 대회 · 생일 날짜와 보상, 확률, 가격, 규칙, 저장 구조는 손대지 않았다. `SAVE_VERSION 4` 유지, 새 저장 필드 0, 새 이미지 생성 0회.
- **레퍼런스**: 게임 기록·달력에서 해(연차)를 골라 과거를 보는 사례(Animal Crossing New Horizons 아일랜드 신문의 월·연 단위 과거 호, The Sims 4 Simmoire 일기의 시즌·연도 이동과 Today 버튼, Godot Calendar Time 템플릿의 월 탭·연도 전환과 「오늘로 가기」, Persona 5 Royal 달력의 4월~3월 넘기기, Farmer's Notebook의 연도별 묶음), 개수 배지가 붙은 전환 칩과 접근성(affectUI · Warp Design System · Punji UI RangeSelector — 2~6개 칩 · 배지 개수는 접근 이름에 포함 · `aria-pressed`), 연차 참가 요약(Steam Replay · Goodreads Reading Challenge의 `N / M` 연간 요약)을 짧게 조사해 `research/noah-maker-past-year-refs.md`에 적었다.
- **테스트**: `tests/test_noah_v0922.py` 추가(정적 — 버전 0.9.22 · 캐시 `noah-maker-v0.9.22-1` · README · 마크업 · 스타일(`.past-years` · `.past-year` 44px · `.is-on` · `.past-summary` · `.past-empty` · `keep-all`) · 코드 연결 · 도움말 · 레퍼런스, 단위 — `pastAll(state, year)` · `pastEvents(state, year, limit)` 1·20·47·49·62·70·145주차 연차별 개수 · 기본 현재 연차 · 범위 밖 보정 · `pastYearSummary` 축제 4종/대회 해별 수 · 일부 참가/없음 · 상태 불변, `pastHtml` 칩 `aria-pressed` · 머리 · 요약 · 빈 연차 안내 · 1~3주차 숨김, 390×844 — 70주차 2년차 기본 · 1년차 칩 선택(머리 · 요약 · 목록 · 포커스) · 49주차 빈 2년차 → 1년차 전환 · 145주차 3개 칩 · 화면 이동 유지 · 새로고침 초기화 · 새 저장 필드 0, 390×844 · 320×568 — 넘침 0 · 글자 중간 끊김 0 · 44px · 스크린샷, 콘솔 오류 0, 도움말 검색). 기존 회귀 테스트 35종(`test_noah.py` ~ `test_noah_v0918.py`, 3,411건)과 `test_noah_v0919.py`(77건) · `test_noah_v0920.py`(56건) · `test_noah_v0921.py`(74건)는 버전 표기와 v0.9.22에서 달라진 단언(49 · 97주차 카드 표시 · 새 문구 · 연차 칩 DOM)을 갱신해 전부 통과했다. `tests/test_noah_v0922.py`는 **73 / 73 통과**, 라이브 `tests/verify_live_v0922.py`는 **30 / 30 통과**.
- 버전 `0.9.22`, 캐시 `noah-maker-v0.9.22-1`. `SAVE_VERSION 4` 유지.
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844 · 320×568 에뮬레이션과 라이브 자동 조작만). 연차 참가 요약의 분모는 그 해에 열리는 축제 4종 · 전국 대회 전체라 아직 안 열린 일정도 0으로 센다(예: 20주차의 `축제 1/4 참가`). 고른 연차와 펼침 상태는 화면 상태라 화면을 옮겼다 돌아와도 유지되지만 새로고침하면 지금 연차 · 접힘으로 돌아간다. 마을 사람 생일은 여전히 완료 · 미참가 표시가 없다. 3년 동안 지난 일정이 하나도 없는 1~3주차에는 「지난 일정」 카드가 나타나지 않는다.

## v0.9.21 변경점 (지난 일정 접어 보기 · 이번 주 축제 바로가기)

- **「지난 일정」 접어 보기 (`#map-past` · `#map-past-card` · `#past-toggle`)**: 왕국 지도(`#screen-map`)의 「다가오는 일정」 카드 바로 아래에 **기본이 접힌** 「지난 일정」 섹션을 두었다. 이번 해(현재 연차)에서 이미 지나간 주차의 축제 · 전국 대회 · 마을 사람 생일 · 노아 생일을 **최근 것부터** 보여 준다(예: 20주차 = 루카 생일 19주 → 노아 생일 13주 → 봄꽃 축제 10주 → 하루 9주 → 세라 6주 → 리아 3주). 토글은 `<button id="past-toggle" class="past-toggle">`(44px 이상, `min-height: 48px`, `aria-expanded` · `aria-controls="map-past-list"`)이고, 누르면 `NM_UI.togglePast()`가 `aria-expanded` · 목록 `hidden` · `data-past-open` · `.is-open`(화살표 회전) · 문구(`펼쳐 보기` ↔ `접기`)를 바꾼다. 펼침 상태 `UI.pastOpen`은 화면 상태로만 두고 저장하지 않는다. **지난 일정이 없으면(1주차 · 49주차 · 97주차처럼 연차가 막 바뀐 주) 섹션 자체를 그리지 않는다**(`NM_UI.pastHtml`가 빈 문자열).
  - 계산은 `NM_GAME.pastAll(state)` · `pastEvents(state, limit)` — `scheduleAll(state)`가 만든 3년(1~144주)의 축제 · 전국 대회 · 생일 중 이번 해 시작 주차 `(연차-1)×48+1` 이상, `state.week` 미만, 144주 이하인 것만 골라 최근 순(주차 내림차순 → 같은 주면 `축제 → 대회 → 생일` → 데이터 순, 기존 정렬 규칙 재사용)으로 돌려준다. 이번 주 일정은 「다가오는 일정」에 남으므로 지난 일정에 넣지 않는다. `state.week`가 144를 넘으면 3년차의 지난 일정을 그대로 보여 준다.
  - **참가 기록 표시(새 저장 필드 0)**: 기존 기록만 읽는다 — 축제는 `world.festival[해:id]`가 있으면 `.is-done` + 「참가 완료」 칩과 `· S 등급`(예: `1년차 3월 2주 · A 등급`), 전국 대회는 `world.tournament[id]`가 있으면 「참가 완료」 + `· 1위`, 노아 생일은 `flags.birthdayNoahYear`가 그 해와 같으면 「축하 완료」. 기록이 없는 축제 · 대회는 회색 「미참가」 칩(`.upcoming-when.is-missed`)으로 구분하고, **기록이 없는 마을 사람 생일은 표시 없이** 이름 · 날짜 · 직업만 둔다(추측으로 완료를 지어내지 않는다).
  - 줄은 기존 `.upcoming-row` 스타일을 재사용한 `<button class="upcoming-row past-row">`(48px+, `aria-label`에 이름 · 종류 · 날짜 · 결과 · 이동 안내)이고, 누르면 `data-past-go` · `data-past-target`으로 관련 화면(축제는 열리는 지역, 대회는 대회 정보, 생일은 그 사람 지역, 노아 생일은 홈)으로 간다 — `#screen-map` 클릭 위임이 `data-upcoming-go`와 같은 규칙으로 연다.
- **이번 주 축제 줄 → 축제 화면 바로가기**: 「다가오는 일정」의 축제 줄은 이제 **이번 주에 열리는 축제일 때** `#screen-festival` 축제 모드(`go: 'festival'`, `target: f.id`, 안내 문구 `봄꽃 축제 화면 보기`)로 바로 가서 「축제 참가하기 · N G」를 한 번에 누를 수 있다(`UI.tourMode = false; UI.fest = target; go('festival')`). 이번 주가 아닌 축제 줄은 기존처럼 열리는 지역 화면(`festivalRegionId` — 마을 광장 · 달빛 호수 · 꽃시장 · 마법학교)으로 가고, 이번 주에 이미 참가한 축제 줄도 축제 화면으로 가서 「이번 해 축제는 이미 참가했어요 (등급)」 비활성 버튼을 보여 준다. `scheduleAll`이 축제 줄마다 `thisWeek`(현재 주차와 같은지)를 붙인다.
- **도움말**: 「축제·대회」 절의 「다가오는 일정」 안내에 이번 주 축제는 축제 화면으로 바로 간다는 점과, 그 아래 「지난 일정」을 펼치면 보이는 내용(참가 완료 · 미참가 · 축하 완료, 마을 사람 생일은 표시 없음, 지난 일정이 없으면 섹션이 나타나지 않음)을 더했다(검색 `지난 일정` · `미참가` · `이번 주 축제`).
- **밸런스 무변경**: 축제 · 대회 · 생일 날짜와 보상, 확률, 가격, 규칙, 저장 구조는 손대지 않았다. `SAVE_VERSION 4` 유지, 새 저장 필드 0, 새 이미지 생성 0회.
- **레퍼런스**: 게임 달력에서 지난 일정을 되돌아보고 접어 두는 사례(The Sims 4 달력의 필터와 긴 목록 문제, HelloStardew API의 `includePast` 기본 꺼짐 · `isPast`, Animal Crossing New Horizons 아일랜드 신문의 과거 기록과 과거 호, Stardew Anniversary on Calendar 모드의 「지난 달은 못 본다」, Persona 5 달력과 기록 건의, Stardew Quest Journal 모드의 Completed 탭 분리, HoyoCalendar의 완료 표시 · 숨김 필터, Stardew 달력의 지난 날 회색 처리)와 진행 중인 축제로 바로 가는 사례(The Sims 4 City Living 축제 알림의 'Travel to Festival', WoW Holiday Herald)를 짧게 조사해 `research/noah-maker-past-schedule-refs.md`에 적었다.
- **테스트**: `tests/test_noah_v0921.py` 추가(정적 — 버전 0.9.21 · 캐시 `noah-maker-v0.9.21-1` · README · 마크업 · 스타일(`.past-card` · `.past-toggle` 48px · `.is-missed` · `keep-all`) · 코드 연결 · 도움말 · 레퍼런스, 단위 — `pastAll` 1·20·47·48·49·62·70·97·144·145주차 · 최근 순 · 연차 경계 · 완료 판별(축제 등급 · 대회 순위 · 노아 생일 · NPC 생일 없음) · `upcomingAll` 이번 주 축제 `go='festival'`과 다른 주 지역 유지 · `pastHtml` 접힘 기본/펼침/빈 상태, 390×844 — 지난 일정 접힘 · 펼침 · 지난 줄 이동(지역 · 홈 · 대회) · 이번 주 축제 줄 → 축제 화면 · 참가 완료 축제 · 20·22주차 구분 · 1·49주차 섹션 숨김 · 새 저장 필드 0, 390×844 · 320×568 — 넘침 0 · 글자 중간 끊김 0 · 44px · 스크린샷, 콘솔 오류 0, 도움말 검색). 기존 회귀 테스트 35종(`test_noah.py` ~ `test_noah_v0918.py`, 3,411건)과 `test_noah_v0919.py`(77건) · `test_noah_v0920.py`(56건)은 버전 표기와 v0.9.21에서 달라진 단언(이번 주 축제 줄 → 축제 화면)을 갱신해 전부 통과했다(실행 중 공유 환경 스레드·프로세스 한도로 일부 파일이 `Target crashed`·`pthread_create` 뒤 재시도에서 통과 — 코드 실패 아님). `tests/test_noah_v0921.py`는 **73 / 73 통과**, 라이브 `tests/verify_live_v0921.py`는 **35 / 35 통과**.
- 버전 `0.9.21`, 캐시 `noah-maker-v0.9.21-1`. `SAVE_VERSION 4` 유지.
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844 · 320×568 에뮬레이션과 라이브 자동 조작만). 「지난 일정」은 지금 연차의 지난 일정만 보여 주고 이전 연차로 넘기는 기능은 없다. 펼침 상태는 화면을 옮겼다 돌아와도 유지되지만 새로고침하면 접힌 상태로 돌아간다(화면 상태). 마을 사람 생일은 완료 · 미참가 표시가 없다. 이번 주 축제 줄은 축제 화면을 여는 것까지이며 참가는 「축제 참가하기」를 눌러야 한다.

## v0.9.20 변경점 (다가오는 일정 이동 · 참가 완료 표시 · 노아 생일)


- **「다가오는 일정」 줄 → 관련 화면으로 이동**: 지도(`#screen-map`) 상단 카드의 각 줄을 `<button class="upcoming-row">`(44px 이상, `min-height: 48px`)로 바꿔 누르면 기존 화면으로 이동한다. 축제 줄은 그 축제가 열리는 지역 화면(`#screen-region` — 봄꽃 축제=마을 광장 · 여름 음악회=달빛 호수 · 가을 요리 대회=꽃시장 · 겨울 마법 경연=마법학교, `NM_GAME.festivalRegionId`), 전국 대회 줄은 그 대회의 정보 화면(`#screen-festival` 대회 모드), 마을 사람 생일 줄은 그 사람이 사는 지역 화면, 노아 생일 줄은 홈(`#screen-main`)으로 간다. 새 화면·새 저장 필드 없이 기존 `openRegion` · `go('festival')` · `go('main')` 전환을 그대로 재사용한다(`data-upcoming-go` · `data-upcoming-target`, `#screen-map` 클릭 위임).
  - 줄마다 오른쪽에 `›` 표시를 두고 `aria-label`에 `이름 · 종류 · 날짜 · 시점 · 이동 안내`(예: `여름 음악회 · 축제 · 1년차 6월 2주 · 2주 뒤 · 달빛 호수 화면 보기`)를 붙였다. `:active` 눌림과 `:focus-visible` 테두리로 누를 수 있음을 보여 주고, 카드 아래 안내도 `줄을 누르면 관련 화면으로 가요. 축제와 생일은 해마다 같은 주에 돌아와요.`로 바꿨다.
- **이미 참가한 같은 주 축제·대회 표시**: 새 저장 필드 없이 기존 기록으로 판별해 줄 오른쪽 칩과 날짜 아래에 보여 준다 — 축제는 `world.festival[해:id]`(등급)가 있으면 `참가 완료` + `· S 등급`, 전국 대회는 `world.tournament[id]`(순위)가 있으면 `참가 완료` + `· 1위`, 노아 생일은 `flags.birthdayNoahYear`가 그 해와 같으면 `축하 완료`. 완료된 줄은 `.upcoming-row.is-done`(연한 회색 바탕 · 이름 흐리게 · 초록빛 완료 칩)으로 표시하고, 다음 주차가 되면 기존처럼 목록에서 빠진다. **마을 사람 생일은 state에 참가 기록이 없어(영구 앨범 `birthday:<id>`만 남음) 완료 표시를 하지 않는다.**
- **노아 생일(4월 1주) 포함**: v0.9.19에서 뺐던 노아 생일을 「다가오는 일정」에 넣었다 — 이름 `노아 생일`, `생일` 배지, `N년차 4월 1주`(1년차 13주 · 2년차 61주 · 3년차 109주), 줄을 누르면 홈으로 이동해 생일 주에는 바로 홈의 「오늘은 노아의 생일」 카드로 이어진다. 홈 생일 카드·축하 연출은 그대로 한 곳(홈)에서만 하고, 지도 카드는 알림과 이동만 담당해 중복을 최소화했다. 정렬 규칙(주차 오름차순 → 같은 주면 `축제 → 대회 → 생일 → 데이터 순`)은 그대로이며, 4월 1주는 다른 축제·생일과 겹치지 않는다.
- **도움말**: 「축제·대회」 절의 「다가오는 일정」 안내를 줄 이동 · 참가 완료/축하 완료 · 노아 생일 포함으로 넓혔다(검색 `다가오는 일정` · `참가 완료` · `축하 완료`).
- **밸런스 무변경**: 축제·대회·생일 날짜와 보상, 확률, 가격, 규칙, 저장 구조는 손대지 않았다. `SAVE_VERSION 4` 유지, 새 저장 필드 0, 새 이미지 생성 0회.
- **레퍼런스**: 게임 달력·일정 UI에서 "일정을 누르면 관련 화면으로 이동", "완료 표시", "반복 일정"을 다루는 사례(HoyoCalendar의 완료 표시·숨김 필터·활동 링크, RimCalendar의 아이콘 클릭 → 퀘스트 창 이동, World of Warcraft Holiday Herald의 지금 진행 중인 이벤트 클릭 → 해당 창 열기·지도 핀, Stardew Valley 인터랙티브 달력의 날짜 클릭 → 상세·생일 → 주민 선물 가이드 이동, The Sims 4 City Living 축제 알림의 'Travel to Festival' 버튼, Story of Seasons: Pioneers of Olive Town의 해마다 돌아오는 축제 달력)를 짧게 조사해 `research/noah-maker-upcoming-jump-refs.md`에 적었다.
- **테스트**: `tests/test_noah_v0920.py` 추가(정적 — 버전 0.9.20 · 캐시 `noah-maker-v0.9.20-1` · README · 마크업 · 스타일(`.upcoming-row` 버튼 48px · `.is-done` · `.upcoming-chev` · `keep-all`) · 코드 연결 · 도움말 · 레퍼런스, 단위 — `festivalRegionId` 4종 · `upcomingAll`의 이동 대상(`go`/`target`/`goLabel`) · 노아 생일 13·61·109주차 포함 · 같은 주 참가 완료 판별 · HTML `aria-label`/`data-upcoming-go`, 390×844 — 축제 줄 → 지역 화면(달빛 호수) · 대회 줄 → 대회 정보 화면 · 생일 줄 → 지역 화면 · 노아 생일 줄 → 홈, 같은 주 참가 완료 축제·대회 표시와 등급/순위, 390×844 · 320×568 — 넘침 0 · 글자 중간 끊김 0 · 44px · 스크린샷, 콘솔 오류 0, 도움말). 기존 회귀 테스트 35종(`test_noah.py` ~ `test_noah_v0918.py`, 3,411건)과 `test_noah_v0919.py`(77건)의 버전 표기와 v0.9.20에서 낡은 단언(노아 생일 포함·줄 HTML)을 갱신해 전부 통과했다(실행 중 공유 환경 스레드 한도로 v052가 `Target crashed` 뒤 재시도에서 통과 — 코드 실패 아님). `tests/test_noah_v0920.py`는 **56 / 56 통과**, 라이브 `tests/verify_live_v0920.py`는 **32 / 32 통과**.
- 버전 `0.9.20`, 캐시 `noah-maker-v0.9.20-1`. `SAVE_VERSION 4` 유지.
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844 · 320×568 에뮬레이션과 라이브 자동 조작만). 마을 사람 생일은 완료 표시가 없다(앨범만 남고 state 기록 없음). 이미 참가한 축제·대회도 같은 주에는 「참가 완료」로 목록에 남는다(다음 주에 빠짐). 줄 이동은 화면을 여는 것까지이며 참가를 자동으로 진행하지는 않는다.

## v0.9.19 변경점 (지도 다가오는 일정 · 지도·지역·유적 390/320 디테일)

- **지도 「다가오는 일정」 카드 (`#map-upcoming` · `.upcoming-card`)**: 왕국 지도(`#screen-map`) 맨 위(지도판 위)에 작은 카드를 두어, 지금 주차에서 가장 가까운 **축제 · 전국 대회 · NPC 생일**을 최대 3개까지 보여 준다. `NM_GAME.upcomingAll(state)` · `upcomingEvents(state, limit)`가 기존 `NM_DATA`의 `FESTIVALS` · `TOURNAMENTS` · `NPCS.birthday`만 읽어 계산한다(새 저장 필드 0 · `SAVE_VERSION 4` 유지).
  - 각 줄은 종류 배지(`축제` 초록빛 보라 · `대회` 파랑 · `생일` 주황) + 이름(생일은 `리아 생일`) + `N년차 M월 K주`(생일은 직업도) + 오른쪽 D-주수 칩(`이번 주`는 진한 보라 강조, 아니면 `N주 뒤`). 머리에는 `가까운 N개`, 아래에는 `축제와 생일은 해마다 같은 주에 돌아와요.` 안내.
  - 계산 규칙: 축제는 `(해-1)×48 + f.week`(매년 같은 주 4종), 생일은 `(해-1)×48 + (month-1)×4 + week`(매년 같은 달·주 9명), 전국 대회는 절대 주차 `t.week`(62 · 86 · 114, 3년 중 한 번). **지금 `state.week`보다 앞선 주는 모두 제외**하고, 이번 주에 열리는 일정은 `이번 주`로 남긴다. 3년 범위(1~144주) 밖 발생은 넣지 않으며, `week > 144`면 `3년이 끝났어요. 다가오는 일정이 없어요.`(배지 `3년 끝`), 144주처럼 남은 일정이 없으면 `3년의 마지막 주예요. 남은 축제·대회·생일 일정이 없어요.`를 보여 준다.
  - 정렬은 주차 오름차순 → 같은 주면 `축제 → 대회 → 생일` → 데이터 순(안정 정렬). `limit` 기본 3. 화면 상태·저장 구조를 바꾸지 않고 `state.week`만으로 매번 다시 계산한다(`NM_UI.upcomingHtml`, `__noah.upcoming(limit)` 훅, `renderMap`에서 갱신).
- **지도·지역·유적 390/320 디테일·44px 터치 점검**: 390×844 · 320×568에서 지도(지점 9 · 탭 5 · 상세 버튼 · 축제 배너), 지역(만난 사람 카드 · 선물 목록 · 생일 주 카드 · 유적 입구 카드), 유적(입구 · 1층 탐험 선택지)을 모두 점검해 가로 넘침 0 · 글자 중간 끊김 0 · 주요 버튼 44px 미만 0을 확인했다(새로 보정이 필요한 버튼은 없었다). 유적 탐험 중 나가기 버튼 문구를 화면 이름과 맞춰 `던전에서 나가기` → `유적에서 나가기`로 고쳤다. 새 문구는 모두 `word-break: keep-all`, 배지·D-주수 칩은 `white-space: nowrap`이다.
- **도움말**: 「축제·대회」 절에 「다가오는 일정」 카드 설명(가까운 3개 · `이번 주` · `N주 뒤` · 지난 일정 제외 · 3년 끝 안내)을 더했다(검색 `다가오는 일정` · `N주 뒤`).
- **밸런스 무변경**: 축제·대회·생일 날짜와 보상, 확률, 가격, 규칙, 저장 구조는 손대지 않았다. `SAVE_VERSION 4` 유지, 새 저장 필드 0, 새 이미지 생성 0회.
- **레퍼런스**: 게임 달력·업커밍 위젯 사례(Stardew Valley Calendar의 축제·생일·다가오는 결혼식, Fields of Mistria Calendar의 생일·축제와 "미리 선물 준비" 목적, The Sims 4 Calendar의 지난 날 비어 있음·축제 반복 주기, Miracal의 `in 3 days`·가까운 3개 위젯, Poni의 상대 시간 라벨, Home Assistant Calendar & Tasks Card의 보이는 개수 제한)를 짧게 조사해 `research/noah-maker-upcoming-schedule-refs.md`에 적었다.
- **테스트**: `tests/test_noah_v0919.py` 추가(정적 — 버전 0.9.19 · 캐시 `noah-maker-v0.9.19-1` · README · 마크업(`#map-upcoming` 위치 · `유적에서 나가기`) · 스타일(`.upcoming-card` · `.upcoming-row` · `keep-all`) · 코드 연결 · 도움말 · 레퍼런스 노트, 단위 — `upcomingEvents`/`upcomingAll` 1·10·20·47·62·86·114·143·144·145주차 계산 · 지난 일정 제외 · 1~144주 전체 정렬/범위 · 같은 주 동점(축제→대회→생일, 데이터 순) · limit · `upcomingHtml` 10·47·144·145주차와 null, 390×844 — 지도 다가오는 일정 3줄 · 「이번 주」 강조 · 생일 주 일치 · 3년 끝 안내 · 새 저장 필드 0 · 새로고침 유지, 지도 지점 선택 · 지역 만난 사람·선물 목록·생일 주 · 유적 입구·탐험·나가기, 390×844 · 320×568 — 지도·지역·유적 넘침 0 · 글자 중간 끊김 0 · 44px · 스크린샷, 콘솔 오류 0, 도움말). 기존 회귀 테스트 35종(`test_noah.py` ~ `test_noah_v0918.py`, 3,411건)은 버전 표기를 0.9.19에 맞춰 갱신해 전부 통과했다(실행 중 공유 환경 스레드·프로세스 한도로 `Target crashed`·타임아웃이 간헐적으로 나 재시도에서 통과 — 코드 실패 아님, v052의 BGM 음 수 검사는 한 번 타이밍 미달 후 재시도 통과). `tests/test_noah_v0919.py`는 **77 / 77 통과**.
- 버전 `0.9.19`, 캐시 `noah-maker-v0.9.19-1`. `SAVE_VERSION 4` 유지.
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844 · 320×568 에뮬레이션과 라이브 자동 조작만). 「다가오는 일정」은 주차(`state.week`)만 보고 계산하므로 같은 주에 이미 참가한 축제·대회도 `이번 주`로 남아 있고, 노아의 생일(4월 1주)은 이 카드에 넣지 않았다(홈의 생일 카드가 따로 담당). 다음 일정 줄을 눌러 그 화면으로 바로 가는 동작은 없다.

## v0.9.18 변경점 (꿈 보드 가까운 순 정렬 · 부족 능력치 · 업적 달성 임박)

- **꿈 보드 결말 목록 정렬 칩 (`#dream-sorts` · `.dream-sort`)**: 「꿈 보드」(`#screen-dream`)의 「결말 15종 · 지금 달성률」 목록 위에 정렬 칩 3개를 두었다 — `가까운 순`(`data-dream-sort="near"`, 기본) · `기본 순`(`default`) · `달성한 결말 먼저 N`(`met`, N = 지금 조건을 채운 결말 수). `role="tablist"` · `role="tab"` · `aria-selected`를 붙이고 각 칩은 44px 높이다.
  - `가까운 순`: 기존처럼 달성률 내림차순. `기본 순`: 엔딩 도감 번호 순(v0.9.16 도감과 같은 순서 — 정규 결말 13종 다음 숨김 결말 2종, 평범한 삶 제외 14줄). `달성한 결말 먼저`: 조건을 채운 결말을 먼저 도감 번호 순으로, 그 뒤 미달성 결말은 가까운 순으로 보여 준다.
  - 정렬은 `NM_UI.dreamSortRows`가 목록만 다시 줄 세우고(`G.dreamBoard` 계산은 그대로), 고른 값은 화면 상태 `UI.dreamSort`로만 둔다(새 저장 필드 0, 세이브·밸런스 무관). TOP 3 카드는 정렬과 무관하게 늘 가까운 순 3장이고, 화면을 다시 열어도 고른 정렬을 유지한다.
  - 스포일러 규칙은 그대로 — 미달성 숨김 결말은 지금처럼 제목 뒤에 ` · 숨김`을 붙여 보여 준다.
- **후보 카드 부족 능력치 칩 (`.dream-gaps` · `.dream-gap-chip`)**: 결말 목록 14줄 · TOP 3 카드 · 「내가 꽂아 둔 꿈」 상자마다 막대 아래에 **가장 부족한 능력치 1~2개**를 `지능 +7 필요` · `창의력 +6 필요`처럼 짧게 붙였다(`NM_UI.dreamGapChips`, 기존 `gaps`(달성률이 가장 낮은 조건부터) 재사용). 조건이 3개 이상이면 `외 N개`, 조건을 다 채운 결말은 초록 칩 `조건 충족!`을 보여 준다. 기존의 `가장 부족한 핵심 — …` 줄 · 올리는 방법 힌트 · 「일정 → / 지도 → / 교감 →」 바로가기 버튼은 그대로 남겼다.
- **업적 달성 임박 안내 (`.ach-near` · `#ach-near`)**: 업적 화면(`#screen-achievements`) 필터 칩 아래에 「🔥 달성 임박」 상자를 두었다. 아직 달성하지 않았고 진행도가 0보다 큰 업적(`!done && raw > 0`)을 달성률 내림차순으로 골라 상위 3개를 이름 · 진행도(`22 / 30 회 · 73%`) · 작은 막대와 함께 보여 주고, `진행 중 N개 · 가까운 순`으로 개수를 적는다(`NM_UI.achNearList` · `achNearHtml`). 검색어가 있거나 필터(달성 · 미달성)가 걸리면 상자는 숨긴다. 진행 중인 업적이 없으면 빈 안내(첫 일정을 실행하면 …), 모두 달성했으면 축하 문구를 보여 준다.
- **44px 터치 영역 · 390/320 디테일**: 업적 필터 칩(`.ach-filter`)을 36px→44px(320px 포함), 작은 화면의 업적 검색칸을 42px→44px, 검색 `✕` 지우기 버튼 32px→36px, 칭호 버튼(`.ach-card__title-btn` · `.ach-title-now button`) 28px→36px로 넓혔다. 새 꿈 보드 정렬 칩도 44px이다. 업적 빈 상태 문구의 맞춤법을 바로잡았다(`첫걸음을 내디뎌 보세요!`). 새 문구·칩은 모두 `word-break: keep-all` · `white-space: nowrap`으로 390×844 · 320×568에서 넘침 0 · 글자 중간 끊김 0을 확인했다. 엔딩 도감(`#screen-collection`)도 두 너비에서 넘침 0 · 끊김 0으로 점검만 했다(변경 없음).
- **도움말**: 「결말·2회차」의 꿈 보드 줄에 정렬 칩(`가까운 순 · 기본 순 · 달성한 결말 먼저`)과 `감성 +12 필요` 안내를, 「기록·저장·백업」의 업적 줄에 `달성 임박` 안내를 더했다(검색 `가까운 순` · `달성 임박`).
- **밸런스 무변경**: 결말 조건 · 업적 기준값 · 확률 · 가격 · 규칙 · 저장 구조는 손대지 않았다. `SAVE_VERSION 4` 유지, 새 저장 필드 0(정렬은 화면 상태에만), 새 이미지 생성 0회.
- **레퍼런스**: 엔딩 · 업적을 "가까운 것부터" 보여 주는 사례(Princess Maker 2·3·5 엔딩 가이드의 조건 · 우선순위, Steam Achievement Tracker의 Almost there/In progress, Sea of Thieves Progress Tracker의 Almost There 목록, Achievement Tracker(Obenseuer)의 50% · 90% almost there 알림, KestrelUI의 Almost there 업적, Questly의 Almost there 칸)를 짧게 조사해 `research/noah-maker-dream-sort-ach-near-refs.md`에 적었다.
- **테스트**: `tests/test_noah_v0918.py` 추가(정적 — 버전 0.9.18 · 캐시 `noah-maker-v0.9.18-1` · README · 스타일(`.dream-sort` · `.dream-gap-chip` · `.ach-near` · 44px · `keep-all`) · 코드 연결 · 도움말 · 레퍼런스 노트, 단위 — `dreamSortRows` 3종 정렬 · 원본 불변 · 도감 번호 순, `dreamGapChips` 형식 · `외 N개` · `조건 충족!` · 소수, `achNearList`/`achNearHtml` 상위 3 · 빈 안내, 390×844 — 꿈 보드 정렬 칩 · 가까운 순 · 기본 순 · 달성한 결말 먼저 · 꽂기 · 바로가기 · 스포일러 규칙 유지, 업적 달성 임박 · 검색/필터 연동 · 44px · 빈 상태 문구, 390×844 · 320×568 — 꿈 보드 · 업적 · 도감 넘침 0 · 글자 중간 끊김 0 · 스크린샷, 콘솔 오류 0, 도움말). 기존 회귀 테스트 34종(`test_noah.py` ~ `test_noah_v0917.py`, 3,328건)은 버전 표기를 0.9.18에 맞춰 갱신해 전부 통과했다(실행 중 환경 스레드 한도로 v052·v072가 일시 오류/크래시 뒤 재시도에서 통과 — 코드 실패 아님, v052의 BGM 음 수 검사는 한 번 타이밍으로 미달 후 재시도 통과). `tests/test_noah_v0918.py`는 **83 / 83 통과**.
- 버전 `0.9.18`, 캐시 `noah-maker-v0.9.18-1`. `SAVE_VERSION 4` 유지.
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844 · 320×568 에뮬레이션과 라이브 자동 조작만). 꿈 보드 정렬은 화면 상태라 새로고침하면 `가까운 순`으로 돌아간다(화면을 옮겼다 돌아올 때는 유지). 「달성 임박」은 지금 진행도(`value / target`)만으로 고르고, 앞으로 오를 가능성이나 남은 주 수는 따지지 않는다.

## v0.9.17 변경점 (노아의 일기 검색 · 기분 필터 · 기분 요약)

- **일기 검색 (`#diary-pick` · `#diary-search` · `#diary-search-clear` · `#diary-result`)**: 「노아의 일기」 시트(`#diary-sheet`)의 머리(`.diary-head`) 아래·목록(`#diary-sheet-body`) 위에 검색 막대 `#diary-pick`을 두었다. 입력칸은 44px 높이 · `maxlength="30"` · `inputmode="search"` · `role="search"` · placeholder `일기 문장·활동·주차 검색` · `aria-label="노아의 일기 검색"`, `✕` 지우기 버튼 `#diary-search-clear`(`data-diary-search-clear`)가 붙는다. 검색 입력칸은 다시 그리는 `#diary-sheet-body` 밖의 정적 마크업이라 입력 중 목록만 다시 그려도 한글 조합(IME)과 포커스가 끊기지 않는다(v0.9.10 업적 검색 · v0.9.15 꾸미기·상점·가방 검색 · v0.9.16 도감 검색과 같은 방식). 검색 규칙은 `NM_UI.pickQueryText` · `pickQueryClean` · `pickMatch`를 그대로 쓴다 — 앞뒤·연속 공백 무시, 대소문자 무시, 띄어쓰기 뺀 비교, **1자부터 즉시**.
  - **검색 대상 (`NM_UI.diarySearchFields`)**: 일기 **문장 전체**(`text`) · 활동 이름(`tag`, 예: `교육 · 학문 공부` · `외출 · 마을 광장`) · 활동 종류(`DIARY_KIND_LABEL`: 교육 · 알바 · 휴식 · 외출 · 축제 · 전국 대회 · 유적 탐험) · `N년차` · 계절(봄·여름·가을·겨울) · 날짜(`3월 2주` = `G.dateLabel(week)`) · `N주차`(전체 주차 번호) · 기분 라벨/이모지(`행복한` · `😊` · `기분 행복한`) · 축제·대회 등급(`S 등급`). 일기 카드에 보이는 기록 그대로만 찾는다.
- **기분 필터 칩 (`#diary-mood-filters`)**: 연차·계절 필터에 더해 **실제 `state.diary`가 쓰는 기분만** 골라 칩으로 보여 준다. 칩은 `전체 N` + 기분마다 `이모지 라벨 N`(예: `😊 뿌듯한 6`, `data-diary-mood="all|happy|..."`)이고, 편수 많은 순 → 자료(`DIARY.moods`) 순으로 늘어선다. 기분 키가 없는 옛 기록은 이모지로 맞춰 보고 없으면 `차분한(calm)`으로 센다(`NM_UI.diaryEntryMoodKey`). 칩 줄은 가로 스크롤 한 줄이라 320px에서도 머리를 길게 차지하지 않으며, 일기가 0편이면 숨긴다. 선택했던 기분이 더는 없으면 「전체」로 돌아간다. 칩 개수는 검색·연차·계절·기분 필터와 무관한 **전체 일기 기준**이다.
- **결과 개수 (`#diary-result`)**: `전체 6편` · `1년차 · 봄 · 뿌듯한 필터 1편` · `「공부」 검색 결과 2편` · `「공부」 검색 결과 1편 · 1년차 필터`처럼 나온다. `aria-live="polite"`. 부제 `#diary-sheet-sub`는 기존 규칙 그대로 — 필터·검색이 없으면 `지금까지 N편`, 걸려 있으면 `M편 보기 중 · 전체 N편`(v0.9.4의 연차·계절 필터 문구 유지).
- **기분 요약 (`.diary-summary` · `#diary-summary`)**: 일기가 1편 이상이면 목록 맨 위에 요약 카드를 보여 준다 — `📔 전체 N편` · `가장 많은 기분 😊 뿌듯한 N편 P%` · 기분 분포 막대(기분별 색 `DIARY_MOOD_COLOR`, `data-mood` · `data-count` · `data-pct`) · 머리에 적은 가장 많은 기분을 뺀 **나머지 기분 최대 3개**의 범례(다른 기분이 없으면 범례 숨김). 계산은 `NM_UI.diarySummary`(전체 일기 기준 — 검색·필터와 무관하게 늘 같은 요약)이고, 비율은 `Math.round(편수 / 전체 × 100)`, 동률은 자료 순서로 정한다. 요약을 위해 저장 구조를 바꾸지 않고 이미 있는 `moodKey` · `mood`만 센다.
- **빈 상태 세 가지**: ① 일기가 아직 없음 — `data-diary-empty="none"`, 기존 문구 `첫 주 일정을 보내면 노아의 일기가 쌓여요.` ② 필터만 걸려 0편 — `data-diary-empty="filter"`, 기존 문구 `이 조건에 맞는 일기가 아직 없어요.` + `연차 · 계절 · 기분 필터를 바꿔 보세요.` ③ 검색 0편 — `data-diary-empty="search"`, `「q」 검색 결과가 없어요. 다른 낱말로 찾아보거나 검색어를 지워 보세요.` + 필터가 걸려 있으면 `지금은 「1년차 · 봄」 필터가 걸려 있어요.`와 검색만 맞는 일기가 있으면 `필터를 풀면 N편이 보여요.`까지 덧붙인다.
- **입력칸 동작 · 닫고 다시 열 때 초기화**: `✕`는 검색어를 지우고 입력칸에 포커스를 돌려주며, `Esc`는 검색어만 지우고(검색어가 비어 있으면 기존처럼 시트를 닫음), `Enter`는 입력칸을 닫는다(blur). 일기장을 **닫을 때(`hideDiary`)와 열 때(`openDiary`) `UI.resetDiaryPick`으로 검색어 · 기분 · 연차 · 계절 필터를 모두 초기화**한다 — 다시 열면 언제나 전체 일기부터 보여 새 일기가 예전 필터에 가려지지 않는다. 같은 시트를 쓰는 동안에는 검색어·필터를 유지한다.
- **도움말**: 「기록·저장·백업」의 `노아의 일기` 줄을 일기 검색 · 기분 필터 · 기분 요약 · 닫을 때 초기화 안내로 넓혔다(검색 `노아의 일기` · `기분`).
- **밸런스 무변경**: 일기 생성 규칙(문장 고르기 · 기분 판정 · 144편 상한) · 게임 규칙 · 결말 조건 · 확률 · 가격 · 저장 구조는 손대지 않았다. `SAVE_VERSION 4` 유지, 새 저장 필드 0(검색어·기분 필터는 화면 상태에만), 새 이미지 생성 0회.
- **레퍼런스**: 일기·저널 앱의 검색·기분 필터·기분 통계 사례(Daylio의 Mood Count 편수·비율과 「기분은 적게 시작」 조언 · FolioDay의 실시간 검색+기분 필터 칩+기분 분포 막대 · Lamplight의 검색창+기분 칩 · Moodhaven Journal의 전문 검색+기분·날짜 필터 · Graphophone의 목록 위 결과 수 · Inkwell Journal의 필터 칩과 빈 상태 계획 · Questman의 일기 본문까지 찾는 검색+최신순 피드 · Kynseed Journal의 분류 필터 탭 · Stardew Valley Quest Journal의 검색 바)를 짧게 조사해 `research/noah-maker-diary-search-mood-refs.md`에 적었다.
- **테스트**: `tests/test_noah_v0917.py` 추가(정적 — 버전 0.9.17 · 캐시 `noah-maker-v0.9.17-1` · README · 마크업(`#diary-pick` · `#diary-search` · `#diary-search-clear` · `#diary-mood-filters` · `#diary-result`) · 스타일(`.pick-bar--diary` · `.diary-mood-chip` · `.diary-summary` · 44px · `keep-all`) · 코드 연결 · 도움말 · 레퍼런스 노트, 검색 필드 단위 — 문장·태그·종류·연차·계절·날짜·주차·기분·등급, 기분 요약 계산 — 전체 편수 · 최다 기분 · 비율 반올림 · 동률 자료 순 · 상위 3 · 이모지 추론 · 빈 기록 0, 기분 칩 — 쓰는 기분만 · 편수 순 · 개수 · 0편 숨김, 390×844 — 첫 진입 · 요약 카드 · 실시간 검색 · IME 유지 · 문장/활동/주차/기분/날짜 검색 · 연차·계절·기분 조합 · 결과 수 · 검색 0/필터 0/일기 없음 빈 상태와 힌트 · ✕ · Esc · Enter · 닫고 다시 열기 초기화 · 기존 최신순·필터·부제 유지, 320×568 — 넘침 0 · 글자 중간 끊김 0 · 패널 화면 안 · 스크린샷, 콘솔 오류 0). 기존 회귀 테스트 33종(`test_noah.py` ~ `test_noah_v0916.py`, 3,223건)은 버전 표기를 0.9.17에 맞춰 갱신해 전부 통과했다(실행 중 환경 스레드 한도로 v04·v092가 `Target crashed` 뒤 재시도에서 통과 — 코드 실패 아님). `tests/test_noah_v0917.py`는 **105 / 105 통과**.
- 버전 `0.9.17`, 캐시 `noah-maker-v0.9.17-1`. `SAVE_VERSION 4` 유지.
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844·320×568 에뮬레이션과 라이브 자동 조작만). 검색은 지금 열어 본 일기(최근 144편 상한) 안에서만 찾는다. 초성 검색(ㅇㅅ 등)과 오타 보정은 없다. 기분 요약은 전체 기간 편수 기준의 단순 빈도라 주차·계절별 추이 그래프는 없다. 비율은 반올림이라 합이 100%가 아닐 수 있고, 동률일 때는 자료 순서의 기분이 「가장 많은 기분」으로 보인다. 기분 칩 개수는 전체 일기 기준이라 연차·계절 필터를 걸어도 칩의 숫자는 줄지 않는다(줄어든 결과는 `#diary-result`와 부제에 적힌다). 일기장을 닫으면 검색어·필터가 초기화된다.

## v0.9.16 변경점 (도감 검색 · 달성 필터 · 엔딩 번호)

- **도감 검색·달성 필터**: 「엔딩 도감 · 추억 앨범 · 인연 수첩」 화면(`#screen-collection`)의 탭 `#coll-seg` 아래에 검색 입력칸 `#coll-search`(44px 높이, `✕` 지우기 `#coll-search-clear`, `maxlength="30"`, `role="search"`)과 필터 칩 `#coll-filters`(`data-coll-filter="all|done|todo"`), 결과 개수 `#coll-result`, 빈 상태 `.pick-empty`(`#coll-empty`)를 두었다. 검색 입력칸은 다시 그리는 목록 `#coll-body` 밖의 정적 마크업이라 입력 중 목록만 다시 그려도 한글 조합(IME)과 포커스가 끊기지 않는다(v0.9.10 업적 검색 · v0.9.15 꾸미기·상점·가방 검색과 같은 방식). 검색 규칙은 v0.9.15의 `pickQueryText` · `pickQueryClean` · `pickMatch`를 그대로 쓴다 — 앞뒤·연속 공백 무시, 대소문자 무시, 띄어쓰기 뺀 비교, **1자부터 즉시**.
- **엔딩 도감 탭 — 스포일러 0 검색**: 필터 칩은 「전체 · 달성 · 미달성」에 각각 개수가 붙는다. 검색 대상은 `NM_UI.codexSearchFields`가 정한다 — **달성한 결말**은 제목 · 영문 부제 · 조건 힌트 · 경로 · 설명 · 후일담 제목/소식 · 등급 · 번호로 찾히고, **미달성 결말**은 카드에 보이는 `미해금` · `???` · `달성 힌트 보기`와 **번호**로만 찾힌다(`['미해금', '???', '달성 힌트 보기', '번호 N 번']`). 미달성 결말의 제목 · 조건 · 경로 · 설명 · 후일담은 검색해도 걸리지 않고, 화면에 보이는 글자와 `aria-label`에도 나오지 않는다(기존처럼 힌트는 「달성 힌트 보기」를 눌러야 펼쳐진다). 달성한 뒤에는 제목으로 검색된다.
  - **도감 번호 (`.codex-card__no`)**: 도감 카드마다 표시 순서 번호(`1번`~`15번`, 숨김 결말 2종은 뒤의 14·15번)를 왼쪽 위 작은 알약으로 붙였다. 번호만 입력하면(`3번` · `3`) 부분 일치가 아니라 그 번호 한 장만 정확히 걸린다(13번이 3번에 딸려 오지 않음). 잠긴 카드의 `aria-label`도 제목 대신 번호(`미해금 결말 3번 상세 보기` · `3번 달성 힌트 보기`)로 바꿔 스포일러를 막았다.
- **인연 수첩 탭 — 만남/미만남 필터**: 같은 칩 자리를 「전체 · 만남 · 미만남」 라벨(개수 전체 9 · 만남 N · 미만남 9−N)로 바꿔 끼운다. `NM_UI.bondSearchFields` — 만난 사람은 이름 · 직업 · 지역 · 생일 · 좋아하는 선물(열렸을 때만) · 방문 횟수 · 상태로 찾히고, 아직 만나지 못한 사람은 카드에 보이는 `???` · `아직 만나지 못한 사람` · 지역 · 방문 횟수 · `아직 만나지 못함`으로만 찾힌다(이름 · 직업 · 생일은 검색에도 안 나옴). 겸사겸사 **게임 없이 타이틀 → 엔딩 도감 · 추억 앨범에서 인연 수첩 탭을 열면 나던 오류(`state` null)** 를 고쳐, 게임 전에는 만난 사람 0명(미만남 9명)으로 안전하게 보인다.
- **추억 앨범 탭 — 검색만**: 모은 기억만 담기므로 달성/미달성 필터가 의미가 없어 필터 칩은 숨기고(`#coll-filters[hidden]`) 검색만 둔다. 검색 대상은 `NM_UI.albumSearchFields` — 제목 · 내용 · 이름 · 종류(`ALBUM_KIND_LABEL`: 축제 · 전국 대회 · 사람 · 생일 · 졸업 · 졸업 편지 · 첫 외출 · 유적 · 기억) · 주차 · 날짜. 결과는 `전체 N장` · `「q」 검색 결과 N장`.
- **탭별 검색칸 안내 · 탭 전환 초기화**: placeholder · `aria-label`이 탭에 맞게 바뀐다 — 엔딩 도감 `엔딩 제목·키워드 검색`, 추억 앨범 `기억 제목·내용 검색`, 인연 수첩 `이름·지역·생일 검색`. 탭을 바꾸면 검색어와 필터를 「전체」로 초기화한다(`UI.resetCollPick` · `UI.syncCollPickChrome`). 같은 탭을 다시 누를 때는 초기화하지 않고, 화면에 새로 들어올 때(`UI.show`)도 초기화한다. `✕`는 검색어를 지우고 입력칸에 포커스를 돌려주며, `Esc`는 검색어만 지우고, `Enter`는 입력칸을 닫는다(blur).
- **결과 수 · 빈 상태 문구**: 결과 수는 `#coll-result`에 `전체 15종` · `「공주」 검색 결과 1종` · `「공주」 검색 결과 0종 · 달성 필터`(앨범은 `장`, 인연 수첩은 `명`)처럼 나오고, 칩 개수와 상단 요약(`결말 N / 15`)은 검색·필터와 무관하게 전체 기준을 유지한다. 검색 0건이면 `「q」 검색 결과가 없어요. 다른 낱말로 찾아보거나 다른 탭도 검색해 보세요.`(앨범은 `검색어를 지워 보세요.`), 필터가 걸려 있으면 `지금은 「미달성」 필터가 걸려 있어요.`와 함께 검색만 맞는 항목이 있으면 `「전체」로 바꾸면 N종이 보여요.`를 덧붙인다. 검색어 없이 필터만 걸린 0건은 단계별 안내 — `아직 달성한 결말이 없어요. 3년을 마치고 결말을 보면 여기에 모여요.`, `미달성 결말이 없어요 — 결말 15종을 모두 모았어요!`, `아직 만난 사람이 없어요. 지도에서 지역으로 외출하면 그곳 사람을 만나요.`, `미만남 사람이 없어요 — 마을 사람 9명을 모두 만났어요!`. 앨범이 비었을 때의 기존 `아직 남긴 기억이 없어요` 안내는 그대로다.
- **도움말**: 「기록·저장·백업」의 「기록 모아 보기」에 `도감 검색 · 가방 소지품 검색` 한 줄을 추가했다(검색 `도감 검색` · `검색`).
- **밸런스 무변경**: 게임 규칙 · 결말 조건 · 확률 · 가격 · 저장 구조는 손대지 않았다. `SAVE_VERSION 4` 유지, 새 저장 필드 0(검색어·필터는 화면 상태에만). 새 이미지 생성 0회.
- **레퍼런스**: 게임 도감·컬렉션의 번호·검색·달성 필터·스포일러 보호 사례(Marvelous UI Field Guide의 번호 그리드와 "미발견 항목은 번호로만 부르고 이름을 노출하지 않는다" 규칙 · Creature Compendium의 번호 유지 · VikingCodex의 "숨은 이름 없이 발견된 것·단서만 검색"과 "필터가 완성도 총계를 줄이지 않는다" · Fields of Mistria Tracker의 "검색 결과도 발견 규칙으로 거른다" · Phaser Collection Log · Fortnite Sprite Tracker의 "빈 Missing 화면이 완성을 축하" · Trading Tiny Terrors의 Collection Number · Ren'Py Encyclopaedia/CGMZ Encyclopedia의 잠금 자리표시자)를 짧게 조사해 `research/noah-maker-codex-search-filter-refs.md`에 적었다.
- **테스트**: `tests/test_noah_v0916.py` 추가(정적 — 버전 0.9.16 · 캐시 `noah-maker-v0.9.16-1` · README · 마크업(`#coll-search` · `#coll-search-clear` · `#coll-filters` · `#coll-result`) · 스타일(`.pick-bar--coll` · `.pick-filters[hidden]` · `.codex-card__no` · 44px · `keep-all`) · 코드 연결 · 도움말 · 레퍼런스 노트, 검색 필드 단위 — 미달성 결말은 스포일러 필드 0 · 달성 결말 키워드 · 미만남 사람 이름/직업/생일 숨김 · 앨범 종류, 엔딩 도감 — 15장 · 번호 1~15번 · 칩 개수 · 실시간 검색 · IME 유지 · 키워드 검색 · 숨김 결말 제목/조건 0종 · 「미해금 · ???」 · 정확 번호 검색(「3번」·「13」·「14번」) · 보이는 글자/aria-label 스포일러 0 · 달성/미달성/조합/0건 빈 상태와 힌트 · ✕ · Esc · Enter · 같은 탭 유지 · 힌트 토글·상세 시트 유지 · 달성 0/미달성 0 빈 상태 · 모두 달성 시 제목 열림, 추억 앨범 — 필터 칩 숨김 · 검색 · 종류·내용·띄어쓰기 무시 · 0건 · 빈 앨범, 인연 수첩 — 만남/미만남 라벨·개수 · 검색 · 좋아하는 선물 · 미만남 이름 0명 · 지역 검색 · 미만남 스포일러 0 · 조합 · 0명/9명 빈 상태 · 재진입 초기화, 타이틀(게임 없음) null 안전, 도움말, 390×844 · 320×568 넘침 0 · 글자 중간 끊김 0 · 콘솔 오류 0 · 스크린샷). 기존 회귀 테스트 32종(`test_noah.py` ~ `test_noah_v0915.py`, 3,113건)은 버전 표기를 0.9.16에 맞춰 갱신해 전부 통과했다(실행 중 환경 일시 오류 `Target crashed`가 몇 번 나 v052는 재시도에서 통과 — 코드 실패 아님). `tests/test_noah_v0916.py`는 **110 / 110 통과**.
- 버전 `0.9.16`, 캐시 `noah-maker-v0.9.16-1`. `SAVE_VERSION 4` 유지.
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844·320×568 에뮬레이션과 라이브 자동 조작만). 검색은 지금 보고 있는 탭 안에서만 찾는다(다른 탭의 항목은 빈 상태에서 「다른 탭도 검색해 보세요」로 안내). 초성 검색(ㅇㅅ 등)과 오타 보정은 없다. 미달성 결말은 번호(`3번`)로만 위치를 찾을 수 있고 제목으로는 찾을 수 없다(달성하면 열림). 인연 수첩의 미만남 사람은 카드에 보이는 지역 이름으로만 찾힌다. 미달성 결말의 접힌 힌트 문장(`.codex-card__hint[hidden]`)은 기존 v0.8.1 방식대로 DOM에 `hidden`으로 남아 있다(화면·검색에는 드러나지 않음).

## v0.9.15 변경점 (꾸미기·상점·가방 검색 · 보유/구매 가능 필터)

- **꾸미기 검색·보유 필터**: 꾸미기 화면(의상·액세서리·방 가구 3탭)의 탭 아래에 검색 입력칸 `#dress-search`(placeholder `옷·액세서리·가구 검색`, 44px 높이, `✕` 지우기 `#dress-search-clear`)과 필터 칩 「전체 · 보유 · 미보유」(`#dress-filters`, `data-dress-filter`)를 두었다. 결과 개수는 `#dress-result`(`전체 7개` · `「교복」 검색 결과 1개` · `「교복」 검색 결과 0개 · 보유 필터`), 0건이면 `.pick-empty` 안내(`#dress-empty`). 칩에는 탭 전체의 항목 수(전체 · 보유 · 미보유)가 붙는다. 기존 프리셋 카드·미리보기·잠금 표시·입기/착용/놓기 동작은 그대로다.
- **상점 검색·필터**: 상점 화면의 각 탭(소모품·약 · 선물 · 꾸미기 · 옷장)에 검색 입력칸 `#shop-search`(`상품 이름·설명 검색`)와 필터 칩 「전체 · 구매 가능 · 보유」(`#shop-filters`, `data-shop-filter`), 결과 개수 `#shop-result`, 빈 상태 `#shop-empty`를 더했다. 「구매 가능」은 아직 안 가졌고 지금 소지금으로 살 수 있는 것(가격 ≤ 소지금), 「보유」는 가방에 있거나 이미 산 것. 구매 동작·가격·잠금 규칙은 그대로이며, 구매 뒤에도 검색어·필터를 유지한 채 목록·칩 개수·결과 수가 갱신된다.
- **가방 소지품 검색**: 가방 화면 「소지품」 칸 위에도 검색 입력칸 `#bag-search`(`가방 소지품 검색`)과 분류 필터 칩 「전체 · 쓰는 물건 · 선물 · 방 꾸미기」(`#bag-filters`, `data-bag-filter`), 결과 개수 `#bag-result`, 빈 상태 `#bag-empty`를 두었다. 대상은 소지품 칸에 보이는 쓰는 물건(간식·약) · 선물 · 방 꾸미기이며, 옷 · 액세서리는 아래 「옷장 · 방」 요약과 꾸미기 화면이 그대로다. 소지품 종 수 `#bag-item-count`는 실제로 소지품 칸에 보이는 종 수로 맞춰 옷 · 액세서리가 섞여 세어지지 않게 했다.
- **검색 규칙 (`NM_UI.pickQueryText` · `pickQueryClean` · `pickMatch` · `pickItemFields`)**: 앞뒤·연속 공백을 무시하고 소문자로 비교하며, 띄어쓰기를 뺀 비교도 함께 한다(`작은화분`으로 `작은 화분` 찾기). **1자부터 즉시** 입력할 때마다 결과가 갱신된다. 이름 · 설명뿐 아니라 효과 이름(능력치 이름, 피로 · 스트레스, 병 치료 · 병 이름)까지 검색 대상이라 `지능` · `행복` · `감기` 같은 단어로도 찾힌다. 최대 30자.
- **한글 조합(IME) 유지**: 검색 입력칸은 다시 그리는 목록(`#dress-list` · `#shop-list` · `#bag-items`) 밖의 정적 마크업에 두어, 입력 중 목록만 다시 그려도 입력칸의 포커스와 한글 조합이 끊기지 않는다(v0.9.10 업적 검색과 같은 방식). `Esc`는 검색어만 지우고, `Enter`는 입력칸을 닫는다(blur). `✕`는 검색어를 지우고 입력칸에 포커스를 돌려준다.
- **탭 전환·화면 재진입 때 검색어·필터 초기화**: 탭마다 항목과 필터의 의미가 달라 다른 탭에서 빈 목록에 갇히지 않도록, 탭을 바꾸면 검색어와 필터를 「전체」로 초기화한다(`UI.resetDressPick` · `resetShopPick` · `resetBagPick`). 화면에 새로 들어올 때(`UI.show`)도 초기화하며, 같은 탭을 다시 누를 때는 초기화하지 않는다.
- **빈 상태 문구**: 검색 0건이면 `「검색어」 검색 결과가 없어요. 다른 낱말로 찾아보거나 다른 탭도 검색해 보세요.`(가방은 `검색어를 지워 보세요.`), 필터가 걸려 있으면 `지금은 「보유」 필터가 걸려 있어요.`와 함께 검색만 맞는 항목이 있으면 `「전체」로 바꾸면 N개가 보여요.`까지 알려 준다. 검색어 없이 필터만 걸린 0건은 탭별 안내(예: `지금 소지금으로 살 수 있는 선물이 없어요. 아르바이트로 소지금을 모아 보세요.`, `미보유 옷이 없어요 — 옷을 모두 모았어요!`)를 보여 준다.
- **도움말**: 「돈 · 컨디션 · 병원」 끝 줄에 꾸미기·상점·가방 검색·필터 안내 한 줄 추가(검색 `검색` · `필터`).
- **밸런스 무변경**: 게임 규칙 · 가격 · 확률 · 잠금 규칙 · 저장 구조는 손대지 않았다. `SAVE_VERSION 4` 유지, 새 저장 필드 0(검색어·필터는 화면 상태에만). 새 이미지 생성 0회.
- **레퍼런스**: 게임 인벤토리·상점의 검색·필터 UI 사례(인벤토리 UI 패턴 정리 — 필터가 정렬보다 찾기 빠름 · 상점 「미보유만 보기」와 모두 보유 빈 상태 · Diablo IV 보관함 키워드 검색+속성 필터 · 동물의 숲 Nook Shopping 메타데이터 실시간 검색·「이미 보유」 라벨 · 시뮬레이션 게임 정보 구조 연구의 「연상 낱말로 찾기」)를 짧게 조사해 `research/noah-maker-shop-search-filter-refs.md`에 적었다.
- **테스트**: `tests/test_noah_v0915.py` 추가(정적 — 버전 0.9.15 · 캐시 `noah-maker-v0.9.15-1` · README · 마크업(`#dress-search` · `#shop-search` · `#bag-search` · `#...-filters` · `#...-result`) · 스타일(`.pick-bar` · `.pick-search` · `.pick-filter` · `.pick-empty` · `keep-all` · 44px) · 코드 연결, 검색 규칙 단위 — 공백 정리 · 대소문자 무시 · 띄어쓰기 무시 · 1자 검색 · 이름/설명/효과 이름, 꾸미기 — 탭별 기본 개수·칩 개수·결과 수 · 검색 정확도 · 보유/미보유 필터 · 조합 · 0건 빈 상태와 힌트 · ✕ 지우기 · Esc · 보유/미보유 칩 · 입기/놓기 동작 유지 · 방 가구 배치 틀 유지, 상점 — 탭별 개수 · 검색 · 구매 가능/보유 필터(소지금 부족 시 구매 가능에서 빠짐) · 구매 동작·가격 그대로 · 구매 뒤 목록·칩 갱신, 가방 — 소지품 검색·분류 필터 · 사용/놓기 동작 유지, IME 유지(입력칸 밖 목록 · DOM 노드 유지 · 포커스), 탭 전환·화면 재진입 초기화, 도움말, 390×844 · 320×568 넘침 0 · 글자 중간 끊김 0 · 콘솔 오류 0 · 스크린샷). 기존 회귀 테스트 31종(`test_noah.py` ~ `test_noah_v0914.py`)은 버전 표기를 0.9.15에 맞춰 갱신해 전부 통과했다. `tests/test_noah_v0915.py`는 **121 / 121 통과**.
- 버전 `0.9.15`, 캐시 `noah-maker-v0.9.15-1`. `SAVE_VERSION 4` 유지.
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844·320×568 에뮬레이션과 라이브 자동 조작만). 검색은 지금 보고 있는 탭 안에서만 찾는다(다른 탭의 항목은 나오지 않아 빈 상태에서 「다른 탭도 검색해 보세요」로 안내한다). 초성 검색(ㅇㅅ 등)과 오타 보정은 없다. 가방 검색은 소지품 칸(쓰는 물건·선물·방 꾸미기)만 대상으로 하고, 옷·액세서리는 꾸미기 화면에서 찾는다.

## v0.9.14 변경점 (✨ 추천 일정 — 빈 칸에 지금 상태에 맞는 일정 채우기)

- **「✨ 추천 일정」 버튼 두 곳**: ① 일정 화면 위 「🗓 한 달 계획」 바로가기 옆(`.sched-links` · `#btn-sched-rec` · `.sched-rec-link`) ② 「한 달 계획」 시트 아래 「비우기」 옆(`#btn-plan-rec` · `.plan-rec-btn`). 누르면 한 달 계획(1~4주 칸)의 **빈 칸에만** 지금 상태에 맞는 활동을 채운다. 기존에 고른 칸은 그대로 두고, 자동으로 실행하지 않는다(주차·능력치·소지금 변화 0).
- **빈 칸 없음·3년 끝 안내**: 빈 칸이 없으면 `빈 칸이 없어요 — 4주가 이미 다 채워져 있어요`(남은 주차가 4주보다 적으면 그 주 수) 토스트만 띄우고 계획을 건드리지 않는다. 3년이 끝났으면 `3년이 끝나 더 채울 칸이 없어요.`
- **추천 규칙 (`NM_GAME.recommendPlan(state, existing)`)** — 무작위 없음: 같은 상태·같은 기존 칸이면 언제나 같은 추천이 나온다. 한 칸 고를 때마다 그 주의 예상(성공률 가중 기대값 · 생활비 · 질병 경과)으로 상태를 굴려 다음 칸은 그 결과를 보고 고른다. 우선순위: ① 질병 — 병원(50 G)을 낼 수 있으면 `병원 가기`, 아니면 `푹 쉬기`(아플 때 힘쓰는 일·아프지 않을 때 병원은 거름) ② 피로 80+ → `푹 쉬기` / 스트레스 80+ → `푹 쉬기` ③ 축제·대회 주 — 그 주의 축제(`fest_*`)·전국 대회(`tour_*`) 일정(이미 참가했거나 조건·소지금이 모자라면 다음 규칙으로) ④ 소지금 적음 — 이번 달 안에 낼 생활비가 모자라거나 40 G 미만이면, 기대 급여(성공률 가중 · 실패해도 45%)가 가장 큰 알바 ⑤ 행복도 45 미만 → `나들이`(20 G), 못 가면 `푹 쉬기` ⑥ 가장 낮은 성장 능력치 8종 중 하나 → 그 능력치를 가장 많이 올리는 교육(잠겼거나 돈이 모자란 교육은 건너뛰고 다음 낮은 능력치) ⑦ 교육을 하나도 못 고르면 알바 → 휴식. 잠긴 활동(해금 조건·년차·평판) · 소지금이 모자란 활동은 data의 실제 규칙(`NM_GAME.checkAction` · `unlockInfo`)으로 판정해 고르지 않는다.
- **채운 뒤 안내**: 토스트 `추천 일정 3칸을 채웠어요 · 마음대로 바꿔도 돼요`(칸 수에 맞춰). 시트의 칸 아래에 추천 이유 한 줄(`#plan-rec-reason` · `.plan-rec-reason`)이 뜬다 — 예: `감성이 낮아 음악 레슨 1칸, 창의력이 낮아 미술 교실 1칸, 사교성이 낮아 요리 교실 2칸`. 채운 칸은 자유롭게 바꾸거나 「비우기」로 되돌릴 수 있다(칸을 바꾸거나 비우면 이유 줄은 사라짐). 일정 화면 위 버튼은 채운 뒤 바로 한 달 계획 시트를 열어 보여 준다. 시트를 열어 둔 채로도 토스트가 보이게 `.toast` z-index를 80으로 올렸다(기존 50, 시트 60).
- **도움말**: 「처음 한눈에」의 한 주 흐름에 추천 일정 안내 한 줄 추가(검색 `추천`).
- **밸런스 무변경**: 게임 규칙 · 성공률 · 성장 공식 · 보상 · 저장 구조는 손대지 않았다. `SAVE_VERSION 4` 유지, 새 저장 필드 0(추천 이유는 화면 상태에만). 새 이미지 생성 0회.
- **레퍼런스**: 육성 시뮬의 일정표 사례(프린세스 메이커 2의 월 3칸 일정표 — 수업료·급여·피로·스트레스·병, Stat-Raising Schedules 정리)를 짧게 확인해 `research/noah-maker-recommend-schedule-refs.md`에 적었다. 컨디션(질병 · 피로 · 스트레스)을 먼저, 돈과 낮은 능력치를 그다음에 두는 우선순위에 반영했다.
- **테스트**: `tests/test_noah_v0914.py` 추가(정적 — 버전 0.9.14 · 캐시 `noah-maker-v0.9.14-1` · README · 마크업(`#btn-sched-rec` · `#btn-plan-rec` · `#plan-rec-reason`) · 스타일(`.sched-links` · `.sched-rec-link` · `.plan-rec-reason` · `.plan-foot` 줄바꿈 · `keep-all`) · `recommendPlan`/`planRecommend`/`planRecommendNow` 연결, 추천 규칙 — 기본 상태 4칸 결정적 · 같은 상태 두 번 동일 · 피로 100/85 휴식 · 스트레스 90 휴식 · 소지금 20 알바(생활비 65) · 질병 병원/소지금 부족 시 휴식 · 축제 주 `fest_spring` · 축제 참가 완료 뒤 미추천 · 계획 3주차 축제 주 · 대회 주 조건 미달 시 미추천/조건 충족 시 `tour_play` · 행복도 30 나들이 · 행복도 낮고 소지금 15 휴식 · 잠긴 교육(무용·검술 등) 대신 열린 교육 · 돈 모자란 교육 미추천 · 잠긴 활동·소지금 부족 활동 0 · 기존 칸 보존(빈 칸 일부만) · 빈 칸 없음 `full` · 3년 끝 `empty` · 143주차 2칸만, UI 흐름 — 일정 화면 위 버튼 → 시트 열림 · 4칸 채움 · 토스트 정확 문구 · 추천 이유 줄 · 기존에 고른 칸 보존 · 자동 실행 없음(주차·능력치·소지금 불변) · 새로고침 유지 · 한 달 계획 개수 (4/4) · 빈 칸 없음 토스트 · 비우기 → 이유 줄 사라짐 → 시트 footer 「✨ 추천 일정」으로 다시 채움 · 채운 뒤 수동으로 바꾸기 · 도움말 「처음 한눈에」 추천 한 줄, 390×844·320×568 넘침 0 · 글자 중간 끊김 0 · 목표 크기 · 콘솔 오류 0 · 스크린샷). 기존 회귀 테스트 30종은 버전 표기를 0.9.14에 맞춰 갱신해 전부 통과했다.
- 버전 `0.9.14`, 캐시 `noah-maker-v0.9.14-1`. `SAVE_VERSION 4` 유지.
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844·320×568 에뮬레이션과 라이브 자동 조작만). 추천은 결정적 규칙이고 꿈 보드에 꽂아 둔 결말을 따로 노리지 않는다(가장 낮은 성장 능력치를 채울 뿐). 주말 랜덤 이벤트는 확률로 열려 미리 알 수 없어 예측하지 않는다 — 4주 한 번에 실행은 주말 이야기가 열린 주에서 기존 규칙대로 멈춘다. 축제·대회 주에 추천한 `fest_*`·`tour_*` 칸은 한 번에 실행하면 그 주에서 멈추고, 축제·대회 화면에서 참가하면 그 주차가 지나가며 칸이 함께 넘어간다. 추천 이유는 화면을 새로 고치면 사라진다(계획 자체는 저장됨). 잠긴 해금은 그 주까지의 예상 능력치로 판정하므로, 앞 칸 성공 여부에 따라 실제 실행 때와 다를 수 있다.

## v0.9.13 변경점 (NPC 생일 주 · 노아 생일 축하)

- **NPC 생일 주 데이터 (`NM_DATA.NPCS[].birthday`)**: 마을 사람 9명에게 해마다 같은 달·주의 생일을 정했다 — 리아 1월 3주 · 세라 2월 2주 · 하루 3월 1주 · 루카 5월 3주 · 카일 6월 3주 · 하람 7월 4주 · 미르 9월 1주 · 아린 10월 3주 · 해나 12월 3주. 9개월에 걸쳐 고르게 퍼져 있고 축제(3·6·9·12월 2주) · 전국 대회(2년차 4월 2주 · 2년차 10월 2주 · 3년차 5월 2주) 주와 겹치지 않는다. 생일 주는 1·2·3년차에 같은 달·주로 반복된다(`NM_GAME.isNpcBirthdayWeek` · `npcBirthdayInfo` · `npcBirthday`). 사람마다 생일 인사 3줄(`birthdayGreet`, 성격에 맞춘 전용 문장) · 생일 주 대화 반응(`birthdayTalk`) · 생일 주 선물 반응(`birthdayGift`)이 있다.
- **생일 표시**: 인연 수첩(「인연 수첩」 탭)의 만난 사람 카드에 「생일: N월 N주」(`.bond-card__bday`)가, 지역 화면 NPC 카드에 「생일: N월 N주」(`.npc-bday-date`)가 보인다. 아직 만나지 못한 사람은 인연 수첩에서 지금처럼 `???`이고(기존 규칙), 지역 화면에는 생일만 적힌다.
- **생일 주 배지 · 인사**: 생일 주에 그 지역 화면의 NPC 카드(만난 사람)에는 이름 옆에 「🎂 생일 주」 배지(`.npc-bday-badge`)와 「🎂 생일 축하 인사」 블록(전용 3줄, `.npc-bday-greet`)이 뜨고 카드 테두리가 따뜻한 색으로 바뀐다. 인연 수첩의 그 카드에도 「🎂 생일 주」 배지가 붙는다. 아직 만나지 못한 사람에게는 배지·인사가 뜨지 않는다.
- **생일 축하 동작**: 생일 주에 그 사람과 **이야기하거나 선물하면** 평소 대신 생일 전용 반응 한 줄(`birthdayTalk` · `birthdayGift`)이 나오고, 추억 앨범에 「생일 축하 · {이름}」 카드(`id: birthday:{npcId}`, kind `birthday`, NPC 초상)가 한 장 남는다(`Archive.addAlbum`의 id 중복 방지 — 몇 년이 지나도 1장). **호감도 · 능력치 · 소지금 수치 보너스는 없다** — 대화 +1.8·행복 +1, 선물 +9/+4/+1.5 같은 평소 공식을 그대로 쓴다.
- **노아의 생일 (`NM_DATA.NOAH_BIRTHDAY`, 4월 1주 = 13주차 · 61 · 109)**: 매년 4월 1주가 되면 홈에 「오늘은 노아의 생일」 카드(`#home-birthday`, `.bday-card`)가 뜬다. 「생일 축하하기」(`#btn-birthday-celebrate`)를 누르면 그 해 한 번만 축하할 수 있고(다시 누르면 이미 축하했다고 안내), 카드가 완료 상태로 바뀌며 대사 3줄 + 한 줄(`.bday-card__lines`) · 하트 연출(`UI.petFx('heart')`) · 추억 앨범 「생일 축하 · 노아」 카드(`id: birthday:noah`, 그림 `assets/card/scene_cheer.jpg`)가 남는다. 수치 보상은 없다. 축하 여부는 `flags.birthdayNoahYear`에 그 해 연차로 저장돼 새로고침 후에도 유지되고, 다음 해 같은 주에 다시 열린다(앨범 카드는 1장).
- **도움말**: 「외출·인연」 항목에 생일 주 안내 한 줄을 더했다(검색 `생일`).
- **밸런스 무변경**: 게임 규칙 · 성장 공식 · 보상 · 저장 구조는 손대지 않았다. `SAVE_VERSION 4` 유지, 새 저장 필드는 `flags.birthdayNoahYear` 하나뿐(없던 세이브는 그대로 동작). 새 이미지 생성 0회, 기존 NPC 초상과 `assets/card/scene_cheer.jpg`만 재사용한다.
- **레퍼런스**: 육성 시뮬 · 커뮤니티 게임의 생일 이벤트 사례(스타듀 밸리 생일 ×8 선물, 동물의 숲 주민 생일 파티 · 플레이어 생일, 하베스트문/스토리 오브 시즌즈 생일 5배 선물, 프린세스 메이커 2 생일 케이크 · 아버지 생일, 토키메키 메모리얼 생일 선물 3택, 원신 생일 편지)를 짧게 조사해 `research/noah-maker-birthday-event-refs.md`에 정리했다. 대부분의 게임이 생일 선물에 큰 수치 보너스를 주지만, 이번 판은 사용자 요청대로 밸런스를 건드리지 않고 배지 · 전용 대사 · 앨범 카드만 남기는 방향으로 줄여 반영했다.
- **테스트**: `tests/test_noah_v0913.py` 추가(정적 — 버전 0.9.13 · 캐시 `noah-maker-v0.9.13-1` · README · 마크업(`#home-birthday` · `#btn-birthday-celebrate`) · 스타일(`.npc-bday-badge` · `.npc-bday-greet` · `.bday-card` · `keep-all`) · 데이터(9명 생일 · 월 고르게 · 3줄 인사 · 전용 반응 · `NOAH_BIRTHDAY`), 생일 주 판정(1·2·3년차 반복 · 앞뒤 주 · 축제·대회 주 비충돌), 인연 수첩 · 지역 화면 생일 표시와 미만남 규칙, 생일 주 배지 · 인사 · 대화/선물 전용 반응 · 앨범 「생일 축하」 카드 · 중복 0, 수치 보너스 없음(같은 조건 비생일 주와 호감도 · 행복 · 소지금 변화 동일), 노아 생일 카드 표시 · 「생일 축하하기」 1회 · 대사/연출 · 앨범 카드 1장 · 새로고침 유지 · 다음 해 같은 주 재등장, 도움말 생일 안내, 390×844·320×568 넘침 0 · 글자 중간 끊김 0 · 콘솔 오류 0 · 스크린샷). 기존 회귀 테스트 28종은 버전 표기를 0.9.13에 맞춰 갱신해 전부 통과했다.
- 버전 `0.9.13`, 캐시 `noah-maker-v0.9.13-1`. `SAVE_VERSION 4` 유지.
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844·320×568 에뮬레이션과 라이브 자동 조작만). 생일은 달·주(4주 달력) 단위라 날짜(일) 단위 생일은 없고, NPC 생일 인사는 3년 모두 같은 3줄이다. 생일 주에는 평소 대화 대사(`talk`) 대신 생일 전용 반응이 나오므로 그 주의 일반 대사 한 줄은 건너뛴다. 생일 카드는 이 브라우저의 localStorage(영구 보관 앨범)에만 남는다.

## v0.9.12 변경점 (노아 메이커 도움말 · 마지막 전체 백업 기록)

- **「노아 메이커 도움말」 화면 (`#screen-help`, `data-screen="help"`)**: 앱 안에 도움말 화면을 새로 만들었다. 홈의 「📖 도움말」 버튼(`#btn-home-help`, `.home-ach-btn` 크기 50px+)과 설정의 「도움말」 카드(`#btn-settings-help`)로 한 번에 열리고, 화면 왼쪽 위 뒤로가기(`data-go="back"`, 44×44)나 **ESC**로 열기 전 화면(홈 또는 설정)으로 돌아온다. 다른 모달이나 시트가 열려 있으면 ESC는 그것을 먼저 닫고, 도움말 검색칸에 글자가 있으면 첫 ESC는 검색어만 지운다.
  - **머리 · 검색 · 분류 칩**: 머리 「노아 메이커 도움말」 아래 검색창(`#help-search`, 최대 30자, placeholder `궁금한 것 검색 (예: 축제, 선물, 백업)`, ✕ 지우기 `#help-search-clear`)이 있고, 그 아래 분류 칩 `전체 · 기본 · 육성 · 외출 · 모험 · 결말 · 기록`(`#help-cats`, `role="tablist"`, 칩 높이 44px, 320에서는 가로 스크롤)이 있다. 검색은 **제목 + 본문 전체**의 부분일치(소문자 · 연속 공백 정리 · 띄어쓰기 무시)로, 입력할 때마다 실시간으로 해당 항목만 남기고 모든 일치 항목을 펼쳐 보여 준다. 검색어가 있으면 분류 칩 아래에 `「q」 검색 결과 N개 · 분류`(`#help-meta`)를 보여 주고, 0건이면 `찾는 내용이 없어요.` + `「q」 검색 결과가 없어요. 다른 낱말로 찾아보거나 검색어를 지워 보세요.` 빈 안내(`#help-empty`)를 띄운다. 검색창은 `#help-body` 밖에 두어 다시 그리는 동안에도 한글(IME) 조합과 포커스가 끊기지 않는다.
  - **아코디언 10개 (`#help-body .help-item`)**: `처음 한눈에` · `능력치 알기` · `노아와 교감` · `교육·알바` · `돈 · 컨디션 · 병원` · `외출·인연` · `축제·대회` · `유적 탐험` · `결말·2회차` · `기록·저장·백업`. 각 항목은 머리 전체가 버튼(`button.help-item__head`, `min-height` 56px, `aria-expanded` · `aria-controls`, 아이콘 · 제목 · 분류 배지 · 꺾쇠)이고 본문 패널은 `role="region" aria-labelledby`이다. 기본은 첫 항목(`basics`)만 펼쳐져 있고, 분류 칩을 고르면 그 분류의 항목을 펼친 채로 보여 준다. 여러 항목을 동시에 펼칠 수 있고, 항목을 누르면 열리고 닫히며 토글 뒤에도 머리 버튼으로 포커스가 돌아온다. 분류 · 검색어를 바꾸면 펼침 상태가 기본 규칙으로 다시 잡힌다.
  - **내용은 data.js에서 만든다**: 숫자와 이름을 문장에 박아 두지 않고 `NM_DATA`(`STATS` · `EDU` · `JOB` · `REST` · `ITEMS` · `ILLNESS` · `REGIONS` · `NPCS` · `FESTIVALS` · `TOURNAMENTS` · `DUNGEON` · `ENDING_LIST` · `ACHIEVEMENTS` · `BALANCE`)와 `NM_GAME`(`PLUS_BONUS` · `regionCost`)에서 계산해 렌더한다 — 능력치 12종(성장 8종은 결말 조건 · 열림 조건 · 올리기 · 쓰임, 컨디션 4종은 결말 조건과 올리는 법, 그 밖에 평판), 교육 9종 · 아르바이트 10종(수업료/급여 · 능력치 · 피로 · 스트레스 · 기본 성공률 · 열림 조건), 휴식 · 나들이 · 병원, 생활비 65/80/95 G, 질병 4종과 발병 확률, 상점 소모품 6종, 지역 9곳(가격 · 열림 조건 · 만나는 사람 9명), 축제 4종(주차 · 심사 · 등급별 상금·평판 · 기념품 · 미니게임 방법), 전국 대회 3종(주차 · 능력치 · 참가 조건 · 경쟁자 · 상금 · 트로피 · 미니게임), 유적 5층(입장료 · 기운 공식 · 층별 적 · 전투 행동 3가지 · 보스 보상), 일반 결말 13종(조건 힌트)과 숨김 2종 안내 · 2회차 계승 보너스(+100 G · 능력치 +3 · 평판 +2, 1주차 이어진 인연 +100 G · 평판 +1), 자동 저장 · 슬롯 3개(이름 12자) · 전체 백업 · 도감/앨범/업적 34종/일기/성장 그래프 · 초기화. 숨김 결말 2종의 이름과 조건은 도움말에 적지 않아 스포일러를 막았다.
  - **접근성 · 줄바꿈**: 본문은 모두 `word-break: keep-all` 문장으로, 390×844·320×568에서 글자 단위 중간 끊김 0 · 가로 넘침 0을 테스트로 확인했다. 항목 머리 · 분류 칩 · 뒤로가기는 44px 이상 터치 영역이다.
- **설정 → 저장 「마지막 전체 백업」 기록 (`#backup-last`)**: 「전체 백업 내보내기」(`#btn-full-backup`)를 누르면 같은 내용을 한 번만 만들어 파일로 내보내고(`NM_STORE.downloadFullBackup(state, text)`), 내보낸 시각 · UTF-8 바이트 크기 · 파일명을 `noah-maker.backup.last` 키에 남긴다(`NM_STORE.recordFullBackup` · `lastFullBackup` · `clearLastFullBackup`, `LAST_BACKUP_KEY`). 설정의 전체 백업 칸에 `마지막 전체 백업 · 2026.12.21 05:12 · 24 KB`처럼 한 줄(`.backup-last`)이 보이고, 내보내기 직후 바로 바뀐다. 아직 내보낸 적이 없으면 줄을 숨긴다. 새로고침해도 남고, 「도감·앨범까지 전부 초기화」를 하면 지워진다. 도움말 「기록·저장·백업」에도 이 기기의 마지막 전체 백업 줄이 함께 보인다.
- **도감 · 앨범에서 전체 백업 안내 한 줄**: 엔딩 도감 · 추억 앨범 · 인연 수첩 하단에 `.coll-backup-note`(『도감과 앨범은 이 브라우저에만 남아요. 기기를 바꾸기 전에는 설정 → 저장 → 「전체 백업 내보내기」로 한 파일에 담아 두세요.』) 한 줄을 붙였다.
- **밸런스 무변경**: 게임 규칙 · 성장 공식 · 보상 · 저장 구조는 손대지 않았다. `SAVE_VERSION 4` 유지, 새 이미지 생성 0회, 새 저장 키는 `noah-maker.backup.last` 하나뿐이다. 도움말은 문구 · UI만 더한다.
- **레퍼런스**: 게임 도움말 · FAQ · 아코디언 UI 사례(NN/G Help & Documentation, Searchable Accordion, Visa Design System Accordion, UI Patterns FAQ, MU* Help Systems, 프린세스 메이커 매뉴얼의 능력치 설명 방식)를 짧게 조사해 검색 · 분류 칩 · 다중 아코디언 · 0건 안내 · 데이터 기반 서술에 반영했다(작업 워크스페이스 `research/noah-maker-help-guide-refs.md`).
- **테스트**: `tests/test_noah_v0912.py` 추가(정적 — 버전 0.9.12 · 캐시 `noah-maker-v0.9.12-1` · README · 마크업(`#screen-help` · `#btn-home-help` · `#btn-settings-help` · `#help-search` · `#help-cats` · `#backup-last` · `coll-backup-note`) · 스타일(`.help-item` · `.help-cat` · `.help-row` · `.help-stat` · `.backup-last` · `.coll-backup-note`, `keep-all`) · `NM_UI.renderHelp`/`setHelpQuery`/`setHelpCat`/`toggleHelp`/`renderBackupLast`, 홈·설정 진입과 뒤로가기·ESC 닫기, 아코디언 열기/닫기/다중 열기 · `aria-expanded`, 검색(제목 · 본문 · 띄어쓰기 무시 · 실시간 · 결과 수 · 0건 안내 · ✕/ESC 지우기 · Enter 닫기), 분류 칩 7개(각 분류의 항목만 · 칩 상태 · 활성), 도움말 내용과 `NM_DATA` 일치(능력치 12종 이름 · 성장 8종 결말/열림/올리기/쓰임 · 컨디션 4종 · 교육 9종·알바 10종 이름/비용/급여 · 지역 9곳/사람 9명 · 축제 4종 · 대회 3종 · 유적 5층/행동 3가지 · 일반 결말 13종 조건 · 숨김 결말 이름 비노출 · 업적 34종 · 생존 수치 65/80/95 G · 전체 백업 안내), 마지막 전체 백업 내보내기 → 줄 표시 · 날짜/크기/키 · 새로고침 유지 · 두 번째 내보내기 갱신 · 초기화 시 삭제, 도감/앨범/인연 수첩 안내 한 줄, 390×844·320×568 넘침 0 · 글자 중간 끊김 0 · 터치 44px+ · 콘솔 오류 0 · 스크린샷). 기존 회귀 테스트 28종은 버전 표기를 0.9.12에 맞춰 갱신해 전부 통과했다.
- 버전 `0.9.12`, 캐시 `noah-maker-v0.9.12-1`. `SAVE_VERSION 4` 유지.
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844·320×568 에뮬레이션과 라이브 자동 조작만). 도움말 검색은 업적 검색처럼 단순 부분 문자열 비교라 초성 검색 · 오타 보정 · 띄어쓰기 다른 여러 낱말의 AND 검색은 없다. 브라우저 방문 기록의 뒤로가기(하드웨어 뒤로가기)와 도움말 화면은 연결돼 있지 않아 화면의 뒤로가기 버튼 · ESC로 닫는다. 숨김이 아닌 결말 조건과 마을 사람 이름은 도움말에 미리 보여 주고, 숨김 결말 2종의 이름 · 조건 · 장소는 스포일러를 막기 위해 도움말에서 뺐다(꿈 보드·도감 힌트에서 확인). 「마지막 전체 백업」 기록은 이 기기에서 마지막으로 **내보낸** 파일의 시각 · 크기일 뿐 파일 자체를 보관하지 않는다.

## v0.9.11 변경점 (전체 기록 백업 · 저장 슬롯 이름)

- **전체 기록 백업 (`#btn-full-backup` · `#btn-full-restore` · `#backup-modal`)**: 설정 → 저장 카드 안에 「전체 백업」 칸(`.backup-block`)을 두었다. 「전체 백업 내보내기」는 진행 세이브만 담던 `exportJson`과 달리 **진행 세이브 + 영구 기록 전부**를 한 JSON 파일(`noah-maker-backup-YYYYMMDD.json`)에 담는다 — 영구 보관(발견 엔딩·업적·칭호·추억 앨범·클리어 횟수, `noah_maker_archive_v1`), 노아의 일기·성장 기록·꿈 보드(`flags.dreamPin`)·인연 수첩(`world.giftCount`·`met`)·꾸미기 프리셋(코디·방)·계획 프리셋(글로벌 보관함), 세이브 슬롯 3개(내용·저장 시각·붙인 이름), 설정(배경음악·효과음·진동). 파일 맨 앞에는 `format: "noah-maker-full-backup"` · `backupVersion: 1` · `gameVersion` · `saveVersion` · `exportedAt`을 두어(`BACKUP_FORMAT`·`BACKUP_VERSION`) 다른 게임 파일·손상 파일·더 새로운 버전의 백업을 가린다. 내보내기는 `NM_STORE.buildFullBackup(state)` · `exportFullJson(state)` · `downloadFullBackup(state)` · `hasAnyRecord(backup)`(내보낼 기록이 하나도 없으면 토스트로 안내하고 파일을 만들지 않음).
  - **가져오기**: 「전체 백업 가져오기」(`#file-full-restore`)는 ① 새 전체 백업 ② 예전 진행 전용 JSON(`#btn-export`로 만든 파일) 둘 다 받는다. 같은 파일을 「JSON 가져오기」(`#file-import`)로 골라도 새 전체 백업이면 확인 모달을 거친다(예전 진행 전용 JSON은 종전처럼 바로 복원하고 `저장을 가져왔어요.` 토스트). 파일을 고르면 바로 적용하지 않고 **확인 모달**(`#backup-modal`, `role="alertdialog"`)에 파일 정보(게임 버전·저장 시각·파일 크기)와 담긴 기록의 개수(진행 세이브 이름·주차·꿈 보드·인연 수첩, 발견 엔딩·클리어, 추억 앨범, 업적·칭호, 일기, 성장 기록, 꾸미기 프리셋, 계획 프리셋, 슬롯 3개와 붙인 이름, 설정)를 보여 주고 「취소」/「복원」을 묻는다. 「취소」·바깥(딤)·ESC는 아무것도 바꾸지 않는다.
  - **결과 요약**: 「복원」을 누르면 같은 모달이 **결과 요약**으로 바뀌어 복원된 실제 기록의 개수를 다시 보여 준다(제목 `전체 백업을 복원했어요` · 태그 `복원 완료` · 버튼 `확인`). 손상된 슬롯 항목이나 알 수 없는 도감 항목은 건너뛰고 `손상된 슬롯 N개 · 알 수 없는 도감 항목 M개는 건너뛰었어요.`처럼 몇 개를 걸렀는지 적는다. 320 너비처럼 내용이 화면보다 길면 모달 패널(`#backup-modal .modal__panel`) 안에서 스크롤된다.
  - **즉시 반영**: 복원 뒤 `state`·자동 저장·영구 보관·글로벌 프리셋·슬롯 3개(`.at`·`.name` 포함)·설정을 한 번에 다시 쓰고, `syncAch()`·`UI.planSync()`·`refreshTitle()`·`UI.renderSettings()`를 바로 불러 설정 화면의 슬롯 카드·도감 통계(`#settings-coll`)·타이틀 이어하기 버튼이 새로고침 없이 바뀐다. 진행 세이브가 없는 백업이면 진행 중이던 자동 저장을 지우고 타이틀에서 이어하기가 꺼진다.
  - **검증 규칙**: 깨진 JSON(`JSON 형식이 아니에요.`), 다른 게임 데이터나 배열(`NOAH MAKER 저장 파일이 아니에요.`), 형식 표시가 다른 파일(`NOAH MAKER 전체 백업 파일이 아니에요.`), 백업 형식 번호가 없거나 손상된 항목(`백업 파일이 손상됐어요.` / `백업 안의 진행 세이브가 손상됐어요.` 등), 더 새로운 백업 버전(`이 백업은 더 새로운 버전(vN)에서 만들어졌어요…`), 복원할 기록이 없는 껍데기 파일(`백업에 복원할 기록이 없어요.`)은 모두 토스트로 이유를 알리고 **아무 키도 바꾸지 않는다**. 구버전 진행 세이브가 들어 있는 백업은 `migrate()`로 올려 복원하고, 손상된 슬롯 하나는 건너뛰고 나머지를 살린다(`NM_STORE.parseImport(text)` → `{ ok, kind: 'full' | 'progress', … }`, `NM_STORE.applyFullBackup(parsed)`). 파일 구조·들여쓰기(2칸)·검증 문구는 기존 `exportJson`/`importJson` 관례를 따랐다.
- **저장 슬롯 이름 (`#slot-rename-modal`)**: 설정 → 저장 슬롯 카드 3개에 이름(최대 12자 · `NM_STORE.SLOT_NAME_MAX`)을 붙이고 바꿀 수 있다. 카드의 이름·날짜 줄 오른쪽에 작은 **「✎ 이름」** 버튼(`.slot-card__rename`, `data-slot-rename="1~3"`)이 생기고(빈 슬롯에는 없음), 누르면 이름 모달(`role="dialog"`, `#slot-rename-input` maxlength 12)이 뜬다 — v0.9.10 프리셋 이름 변경 모달(`#preset-rename-modal`)과 같은 결이다. **빈 이름·공백만 있는 이름은 `이름을 입력해 주세요.`로 거부**하고, 제어문자는 지우고 앞뒤 공백을 다듬어 12자로 자른다. 지금과 같은 이름이면 `이름이 그대로예요.`, 새 이름이면 `슬롯 1에 「졸업 직전」 이름을 붙였어요` / `슬롯 1 이름을 「옛 이름」 → 「새 이름」 바꿨어요` 토스트와 함께 카드가 즉시 바뀌고, 붙인 이름이 있으면 카드에 크게 보이며 진행 세이브의 노아 이름은 작은 배지(`.slot-card__charname`)로 함께 남는다. 이름을 비워 원래 이름으로 되돌리는 「이름 지우기 · 원래 이름으로 보기」 버튼(`#slot-rename-clear`, 이름이 있을 때만)도 두었고, 불러오기·덮어쓰기 확인 모달의 슬롯 요약에도 붙인 이름이 보인다.
  - **저장 위치**: 슬롯 내용(`noah-maker.save.slotN`)·시각(`.at`)과 나란히 별도 키 `noah-maker.save.slotN.name`에 둬서 새로고침·덮어쓰기·전체 백업에도 이름이 유지되고, 슬롯을 삭제·초기화하면 함께 지워진다. 이름이 없으면(null) 카드에는 기존처럼 진행 세이브의 노아 이름이 보인다. 게임/저장 API는 `NM_STORE.renameSlot(i, name)` · `clearSlotName(i)` · `slotName(i)` · `slotInfo(i).slotName`, 결과는 `{ ok, changed, slot, slotName, oldName, charName, empty, missing, reason }`.
- **밸런스 무변경**: 칭찬·자신감 조건·보상·성장 공식은 v0.9.9 검증 그대로 손대지 않았다. `SAVE_VERSION 4` 유지, 저장 구조는 `.name` 키와 전체 백업 파일만 새로 더해 기존 세이브·슬롯·프리셋·도감과 그대로 호환된다. 새 이미지 생성 0회.
- **테스트**: `tests/test_noah_v0911.py` 추가(정적 — 버전·캐시 `noah-maker-v0.9.11-1`·README·마크업(`#btn-full-backup`·`#btn-full-restore`·`#file-full-restore`·`#backup-modal`·`#slot-rename-modal`)·스타일·`BACKUP_FORMAT`/`exportFullJson`/`parseImport`/`renameSlot` 연결, 전체 백업 내보내기 파일 구조·`format`/`backupVersion`/`gameVersion`/`saveVersion`/`exportedAt`·진행·도감·앨범·업적·칭호·일기·성장 기록·프리셋·슬롯(이름·시각)·설정 포함·진행 없는 백업·빈 기록 안내, 전체 백업 왕복(전체 초기화 뒤 가져오기 → 확인 모달 → 결과 요약 → 도감·앨범·일기·성장 기록·업적·칭호·꿈 보드·인연 수첩·프리셋·슬롯·설정 복원 · 화면·통계 즉시 반영 · 새로고침 유지), 예전 진행 전용 JSON 호환(새 가져오기·예전 `#file-import` 모두), 깨진 파일·다른 게임 데이터·형식 다른 파일·새 백업 버전·손상 진행·껍데기 백업 거부(아무 키도 안 바뀜), 구버전 진행 마이그레이션·손상 슬롯 건너뛰기, 슬롯 이름 짓기·변경·빈 이름/공백 거부·12자 자르기·제어문자 정리·그대로 저장·취소/바깥/ESC/Enter·이름 지우기·삭제 시 이름 키 제거·새로고침 유지·덮어쓰기 유지·백업 포함, 390×844·320×568 넘침 0·버튼/모달 화면 안·콘솔 오류 0). 기존 회귀 테스트 26종은 버전 표기를 0.9.11에 맞춰 갱신해 전부 통과했다.
- 버전 `0.9.11`, 캐시 `noah-maker-v0.9.11-1`. `SAVE_VERSION 4` 유지.
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844·320×568 에뮬레이션과 라이브 자동 조작만). 전체 백업은 이 기기에 있던 기록을 통째로 덮어쓰는 복원만 있고(선택 병합 없음), 파일에 체크섬·암호화는 없다. 「전체 백업 내보내기」는 설정 화면의 「전체 백업」 칸에 있으며, 예전 진행 전용 JSON으로 가져오면 도감·앨범·슬롯·설정은 바뀌지 않는다. 참고한 레퍼런스는 `research/noah-maker-backup-slot-name-refs.md`에 짧게 정리했다.

## v0.9.10 변경점 (프리셋 이름 변경 · 업적 검색 · 한글 줄바꿈 정리)

- **꾸미기 프리셋 이름 변경 (코디 · 방)**: 꾸미기 화면의 프리셋 카드(`.preset-card`) 오른쪽에 「적용」「삭제」 아래로 작은 **「✎ 이름」** 버튼(`.preset-card__rename`, `data-outfit-preset-rename` · `data-room-preset-rename`)을 붙였다. 누르면 이름 변경 모달(`#preset-rename-modal`, `role="dialog"`)이 뜨고, 지금 이름이 적힌 입력칸(`#preset-rename-input`, 최대 12자)과 요약(옷 + 액세서리 / 가구 이름)이 보인다. 「이름 저장」(`#preset-rename-ok`)이나 Enter로 저장하면 **즉시** 카드 이름·`title`·토스트(`「옛 이름」 → 「새 이름」 이름을 바꿨어요`)가 바뀌고 진행 세이브에 저장돼 새로고침·슬롯·JSON 백업에도 그대로 남는다. 「취소」·바깥(딤)·ESC로 닫히며, 열릴 때 입력칸에 포커스가 가고 전체가 선택되며, 닫히면 원래 누른 「이름」 버튼으로 돌아간다.
  - **이름 규칙(저장과 다름)**: 빈 이름(`   ` 포함)은 `이름을 입력해 주세요.`로 거부한다(자동 이름을 붙이지 않음). 제어문자는 지우고 앞뒤 공백을 다듬어 12자로 자른다. **다른 프리셋과 이름이 겹치면** `「이름」 이름의 코디/방 프리셋이 이미 있어요. 다른 이름을 써 주세요.`라고 안내하고 **덮어쓰지 않고 거부**한다(새로 저장할 때의 같은 이름 덮어쓰기와 다른 규칙). 규칙에 걸리면 모달을 닫지 않고 입력칸에 `aria-invalid="true"`·오류 문구(`#preset-rename-error`, `role="alert"`)를 보여 주며, 입력을 다시 시작하면 오류를 지운다. 지금과 같은 이름이면 아무것도 바꾸지 않고 `이름이 그대로예요.` 토스트만 띄운다. 게임 쪽 함수는 `G.renameOutfitPreset(state, index, name)` · `G.renameRoomPreset(state, index, name)`이며 결과로 `{ ok, changed, oldName, preset, duplicate, empty, missing, reason }`를 돌려준다.
  - **320·390 배치**: 카드 오른쪽을 `.preset-card__side`(세로 묶음)로 감싸 「적용」「삭제」 한 줄 아래에 「✎ 이름」이 같은 폭으로 놓인다. 기존 카드의 썸네일·이름 칸 폭과 「적용」「삭제」 버튼 크기(높이 36)는 그대로라 320에서도 버튼이 겹치거나 줄바꿈되지 않는다.
- **업적 화면 검색창 (`#ach-search`)**: 업적 화면(`#screen-achievements`) 머리 아래에 검색창을 두었다(🔍 · 입력칸 · ✕ 지우기 `#ach-search-clear`, placeholder `업적 이름 · 설명 · 칭호 검색`). 입력할 때마다 **실시간**으로 업적 **이름 · 설명 · 칭호 이름**을 찾아 카드·분류를 걸러 낸다. 검색어는 소문자로 바꾸고 앞뒤·연속 공백을 하나로 정리하며, 띄어쓰기를 뺀 형태로도 비교해 `한달`으로 `한 달 한 번에`를 찾을 수 있다. 기존 **전체·달성·미달성 필터 칩과 함께** 동작한다(둘 다 적용). 검색 중에는 필터 칩 아래에 `「q」 검색 결과 N개 · 달성 필터` 같은 결과 수(`#ach-search-meta`)를 보여 주고, 결과가 0개면 `「q」 검색 결과가 없어요. 다른 낱말로 찾아보거나 검색어를 지워 보세요.`(필터가 걸려 있으면 그 안내도 덧붙임) 빈 안내를 보여 준다. ✕ 버튼·입력칸의 ESC로 검색어를 지우고, Enter는 모바일 키보드를 닫는다. 검색창은 `#ach-body` **밖에** 두어 결과를 다시 그리는 동안에도 입력칸 포커스와 한글(IME) 조합이 끊기지 않는다. 화면을 벗어났다 다시 들어와도 검색어·필터가 유지되며, 진입 시 입력칸에 현재 검색어를 맞춘다.
- **한글 줄바꿈(`word-break: keep-all`) 전수 점검**: v0.9.9 라이브 스크린샷에서 졸업 선택 화면 부제가 `노아 / 의 마지막 장을`, 도감 하단 2회차 안내가 `펼칩니 / 다.`처럼 조사·어미가 줄 앞뒤로 찢어지는 것을 고쳤다. 기본 `body`에 `word-break: keep-all; overflow-wrap: break-word`를 두어 앱의 모든 한글 문장이 **낱말 단위**로 줄바꿈되게 했고, 안내·빈 상태 문구 클래스에도 명시적으로 `word-break: keep-all`을 적었다 — `.event-text`(졸업 선택 부제: 이제 `하나를 골라 / 노아의 마지막 장을 정해 주세요.`처럼 낱말 단위로만 줄바꿈), `.coll-note`(도감 하단 2회차 안내), `.event-note`, `.coll-empty`, `.dream-lead`, `.hint`, `.endsel-card__path`, `.map-detail__desc`, `.region-desc`, `.npc-line`, `.ach-card__desc`, `.ach-cat__sub`, `.ach-foot-note`, `.ach-empty` 등. 꿈 보드 안내의 `「꽂아 두기」로`는 `「꽂아 두기」 버튼으로`로, 유적 안내의 `심층(4~5층)`은 `심층 (4~5층)`으로, 결말 경로 문구의 `수업(…`·`훈련(…`과 붙여 쓴 가운뎃점(`미술·요리로`)은 띄어 써서 괄호·가운뎃점에서도 낱말이 찢어지지 않게 다듬었다. 21개 화면(홈·일정·능력치·가방·교감·상점·지도·꾸미기 3탭·도감 3탭·꿈 보드·업적·설정·새 게임·졸업 선택·지역·축제·유적)을 390×844·320×568에서 **글자 단위로** 재어 중간에서 끊기는 한글 낱말이 0건임을 확인했다(수정 전에는 같은 점검에서 320 기준 100건 넘게 찢어졌다).
- **밸런스 무변경**: v0.9.9에서 15종 45/45 도달을 확인했으므로 칭찬·자신감 조건·보상·성장 공식은 손대지 않았다. 이번 판은 순수 UX·디테일 마감이며, `SAVE_VERSION 4`·저장 구조 그대로(프리셋 이름은 기존 `outfitPresets[].name`·`roomPresets[].name` 필드만 바뀐다).
- **테스트**: `tests/test_noah_v0910.py` 추가(정적 — 버전·캐시·README·마크업(`#preset-rename-modal`·`#ach-search`·`#ach-search-clear`)·스타일·게임/UI/앱 연결·`word-break:keep-all`, 코디·방 프리셋 이름 변경 모달 열기·빈 이름/공백 거부·12자 자르기·제어문자 제거·같은 이름 충돌 거부(덮어쓰지 않음)·그대로 저장·즉시 반영·토스트·취소/바깥/ESC/Enter 닫기·새로고침 유지, 업적 검색 실시간(이름·설명·칭호)·대소문자·공백 정리·띄어쓰기 무시·필터 조합·결과 수·0건 안내·✕ 지우기·ESC 지우기·입력 포커스/조합 유지, 졸업 선택 부제·도감 2회차 안내 `keep-all` 계산값과 실제 글자 단위 줄바꿈 0건, 390×844·320×568 넘침 0·카드/모달/검색창 화면 안·콘솔 오류 0). 기존 회귀 테스트 25종은 버전 표기를 0.9.10에 맞춰 갱신해 전부 통과했다.
- 버전 `0.9.10`, 캐시 `noah-maker-v0.9.10-1`. `SAVE_VERSION 4` 유지.
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844·320×568 에뮬레이션과 라이브 자동 조작만). 업적 검색은 단순 부분 문자열 비교라 초성 검색(`ㅂㅈㄹ`)·오타 보정은 없다. 프리셋 이름은 12자로 잘리고 카드에서 긴 이름은 말줄임(전체 이름은 `title`과 이름 변경 모달에서 보임)이며, 이름은 진행 세이브에만 있어 새 게임·2회차에서는 비워진다. 전역 `keep-all` 때문에 아주 긴 영문/주소는 단어 중간에서 줄바꿈될 수 있다(`overflow-wrap:break-word`로 넘침은 막음).

## v0.9.9 변경점 (엔딩 15종 자동 도달 검증 · 밸런스 점검)

- **엔딩 15종 자동 도달 검증**: 그동안 자동 시뮬레이션으로는 5종(화가·마법사·음악가·공주·학자)만 확인됐고 나머지 10종은 사람이 직접 해 봐야 했다. 이번에 `tests/sim_noah_v099.py` 하네스를 만들어 **결말 15종 각각에 "그 결말을 노리는 플레이" 전략 15종**을 두고, 새 게임(`createState`)부터 144주를 실제 엔진 경로(`executeTurn`·`executeOuting`·`participateFestival`·`participateTournament`·`careTalk/Praise/Counsel`·`npcTalk/Gift/StageChoose`·`buyItem/useItem`)로만 돌려 시드 3개(11·22·33) × 15종 = **45회 모두 그 결말에 도달**하는 것을 확인했다. 능력치를 직접 넣는 훅(`patchStats` 등)은 쓰지 않았고, 매주 대화·칭찬 자동 교감은 기존 `G.simulate`의 `autoCare`와 같은 규칙(대화·칭찬 주 1회, 상담은 친밀도 30 이상·스트레스 40 이상, 아프면 약·병원 대신 가진 약 사용)이다. 축제·대회 미니게임 정확도는 0.85~0.9로 가정했다.
- **15종 도달 표** (시드 3개 범위 · 조건을 모두 채운 첫 주차 · 45회 모두 졸업 선택 화면의 `chooseEnding` 성공 · 자동 판정 일치):

| 결말 | 조건 | 노린 플레이 (주요 선택) | 조건 충족 주차 | 자동 판정 |
| --- | --- | --- | --- | --- |
| 별의 수호자 (숨김) | 한 사람 호감도 70 · 친밀도 55 · 지능 30 · 감성 30 | 광장 외출 6~7번 + 다녀온 뒤 2주 안 대화 12~14번 + 편지 선물 4~5번 + NPC 단계 이야기 · 학문 30주 · 음악 21~25주 | 63~72주 | 3/3 |
| 세계의 방랑자 (숨김) | 외출 20번 · 체력 55 · 자신감 55 · 축제 3회 | 체육으로 체력 30을 열고 모험의 길 외출 22번(체력·자신감) + 체육·검술 + 1년차 축제 3회(봄·여름·가을) | 72~87주 | 3/3 |
| 아이돌 | 매력 65 · 사교성 55 · 평판 12 | 꽃집·카페 알바로 평판 12 → 무용(매력)과 나들이(사교성·매력·스트레스 -15)를 부족한 쪽에 배분 | 101~103주 | 3/3 |
| 공주 | 매력 55 · 친밀도 45 · 행복도 52 · 평판 8 | 꽃집 알바로 평판 9·매력 → 체육으로 체력 20을 열고 무용으로 매력 58 → 남은 주는 휴식(행복도) | 55~60주 | 3/3 |
| 음악가 | 감성 52 · 창의력 45 | 음악 레슨·미술 교실을 감성·창의력 차 8 안쪽으로 번갈아, 부족한 돈은 카페 알바 | 97~118주 | 3/3 |
| 마법사 | 지능 52 · 창의력 30 | 학문으로 지능 30 → 마법 수업(지능·창의력), 부족한 돈은 카페 알바 | 87~96주 | 3/3 |
| 학자 | 지능 52 · 도덕성 32 | 학문 공부(지능·도덕성), 돈이 부족하면 도서관 정리 알바 | 38~43주 | 3/3 |
| 기사 | 체력 52 · 자신감 70 | 체육으로 체력 30 → 검술 훈련 + 매주 칭찬(자신감) | 50~52주 | 3/3 |
| 화가 | 창의력 42 · 감성 42 | 미술 교실로 창의력 44 → 음악 레슨으로 감성 44 | 80~88주 | 3/3 |
| 요리사 | 창의력 45 · 사교성 45 · 체력 36 | 요리 교실로 창의력·사교성·체력 → 모자라면 체육, 돈이 부족하면 도서관 알바(체력을 더 올리지 않으려고 카페 대신) | 87~104주 | 3/3 |
| 왕실 외교관 | 사교성 62 · 도덕성 43 · 평판 14 | 음악 3주(감성 15) → 카페 알바·예절 수업 → 2년차부터 왕궁 보조 + 축제 6~8회 참가(평판) | 92~101주 | 3/3 |
| 대상인 | 사교성 60 · 평판 10 | 카페 알바 반복(사교성 +1.6 · 성공 시 평판 +1 · 112 G) | 61~68주 | 3/3 |
| 치유사 | 도덕성 50 · 친밀도 50 | 음악 3주(감성 15) → 예절 수업 30주, 돈이 부족하면 카페 알바(친밀도는 매주 교감) | 64~78주 | 3/3 |
| 플로리스트 | 감성 45 · 매력 45 | 꽃집 알바(매력·감성·90 G) 위주, 감성이 6 이상 뒤처지면 음악 레슨 | 58~60주 | 3/3 |
| 평범하지만 행복한 삶 | 없음(언제나) | 아무 훈련 없이 매주 휴식만 | 1주(언제나) | 3/3 |

- **밸런스 점검 결과 — 조건 수치·보상·성장 공식은 바꾸지 않았다.** 15종 모두 전용 전략으로 144주 안(가장 늦은 음악가 118주)에 도달했고 막힌 결말이 없어서, 조건 숫자를 손대지 않았다. `tests/balance.py`의 25회도 다시 돌려 보니 게임 코드를 바꾸지 않았으니 결과는 v0.9.8과 같았고, README 「밸런스 요약」 표가 예전 버전의 오래된 값(예: 알바형 2,239 G → 실측 4,730 G)을 담고 있던 것을 이번에 실측값으로 갱신했다.
  - 숨김 1 「별의 수호자」는 선물 없이(외출 12번 + 대화 24번 + 단계 이야기)도 78~84주에 도달했다. "NPC 호감도 90이라 어렵다"던 예전 README 설명은 사실과 달랐고(현재 조건은 70), README를 바로잡았다.
  - 숨김 2 「세계의 방랑자」는 돈이 가장 빠듯한 경로(외출 22번 약 990 G · 축제 3번 · 검술)로도 72~87주에 도달했다. 시드 11은 3년 끝 소지금이 1 G까지 내려가 아슬아슬했다.
  - 가장 늦게 조건을 채우는 결말은 「음악가」(97~118주), 「요리사」(87~104주), 「아이돌」(101~103주)이다. 그래도 144주까지 24주 이상 여유가 있다.
  - **제안(이번 버전에서는 바꾸지 않음)**: ① 매주 칭찬만 해도 자신감이 144주에 90을 넘어서(훈련 없이도) 「기사」의 자신감 70 조건이 거의 공짜에 가깝다. 체력을 올리는 루트(예: 요리 교실+식당 도우미)는 자신감이 높으면 자동 판정에서 「기사」에 먼저 잡히기도 한다(졸업 선택 화면에서 요리사를 직접 고를 수는 있다). 자신감 조건이나 칭찬의 자신감 상승을 낮추는 것을 다음에 검토할 수 있다. ② 축제에 매번 참가하면(정확도 0.9 가정) 상금·평판이 커서 「왕실 외교관」은 소지금 1,700~3,200 G · 평판 18~19까지 쌓인다(평판 14 조건이 축제만으로도 채워짐). ③ 시드에 따라 질병이 0~15회까지 벌어져 도달 주차가 10~20주 흔들린다.
- **하네스 사용법**: `python3 tests/sim_noah_v099.py`(15종 × 시드 3개 표), `python3 tests/sim_noah_v099.py --one knight --seed 11 --verbose`(한 전략의 매주 기록). `tests/test_noah_v099.py`가 이 하네스를 불러와 45회 도달 · 졸업 선택 화면에서 실제로 고르기 · 도감 기록까지 확인한다.
- **레퍼런스 메모**: 프린세스 메이커 시리즈(2·3·예언의 아이들)는 여러 엔딩 조건이 겹칠 때 **우선순위**로 결말이 정해지고, 고양이 프린세스·5월의 신부처럼 조건 수치보다 이벤트·운·자금이 난도를 가르는 숨김/특수 결말이 있다. 육성 시뮬레이션 설계 글(Ludo Atlas)은 한 주 예산이 원하는 일의 60~70%만 들어가는 폭이 건강하고, 막힘은 확률보다 자원(기분·체력·돈)으로 두며, 엔딩 판정표는 사람이 읽을 수 있는 규칙표로 두라고 권한다. DramaFork의 숨김 결말 글은 단서→가설→행동→확인 피드백의 단서 사슬을 남기라고 한다. 대조 결과 노아 메이커는 조건이 표 하나로 읽히고, 숨김 2종도 꿈 보드 힌트·경로가 있으며, 자원(피로·스트레스·돈)이 막힘으로 작동하고, 조건 충족이 144주 중 가장 늦어도 118주(26주 이상 여유) 안에 들어온다(작업 워크스페이스 `research/noah-maker-ending-balance-refs.md`).
- **테스트**: `tests/test_noah_v099.py` 추가(정적 — 버전·캐시·README·조건 수치 유지, 시뮬레이션 45회 모두 목표 엔딩 도달 · `chooseEnding` 성공 · `judgeEnding` 일치 · 120주 이하 여유, 숨김1 선물 없는 경로, 숨김2 외출·축제 조건, 외교관 평판 14, 평범 자동 판정, 144주 시뮬레이션 상태로 졸업 선택 화면에서 별의 수호자 고르기 → 결말 화면·도감 기록·앨범 카드(390×844·320×568 넘침 0), 아이돌·외교관·평범 선택, 콘솔 오류 0). 기존 회귀 테스트 25종은 버전 표기를 0.9.9에 맞춰 갱신해 전부 통과했다.
- 버전 `0.9.9`, 캐시 `noah-maker-v0.9.9-1`. `SAVE_VERSION 4` 유지(게임 로직·저장 구조 변경 없음).
- 한계: 자동 검증은 매주 자동 교감을 하는 봇 전략 기준이고, 마을 이야기·주말 이벤트(UI에서 굴리는 것)와 축제·대회 미니게임(정확도 0.85~0.9 가정)은 시뮬레이션에 넣지 않았다. 실제 사람의 플레이는 주말 이벤트 보너스로 더 빠를 수도, 미니게임 실수로 더 느릴 수도 있다. 조건 수치를 바꾸지 않았으므로 기존 세이브·도감과 완전히 호환된다.

## v0.9.8 변경점 (꾸미기 프리셋 — 내 코디·내 방 가구 각 최대 3개)

- **내 코디 프리셋 (최대 3개)**: 꾸미기 화면의 **의상·액세서리 탭** 바로 위에 「내 코디 프리셋」 카드(`#outfit-presets`)를 두었다. 위쪽에 이름 입력칸(`#outfit-preset-name`, 최대 12자, 빈 이름이면 `내 코디 1`·`내 코디 2`… 자동)과 「코디 저장」 버튼(`#btn-outfit-preset-save`)이 있고, 지금 입은 옷 + 액세서리 조합이 이름과 함께 보관된다(같은 이름이면 덮어쓰기, 3개를 넘기면 안내하고 거절). 보관한 프리셋은 카드(`.preset-card[data-outfit-preset]`)로 쌓이며 **옷 초상 위에 액세서리를 합성한 작은 미리보기**(기존 `accOverlay` 재사용, 옷·액세서리 이름 요약, 지금 입고 있는 조합이면 `지금 입고 있음` 배지)를 보여 준다. 카드의 「적용」을 한 번 누르면 기존 장착과 같은 규칙으로 **즉시 반영**(저장·미리보기·홈 초상 갱신, 토스트)되고, 「삭제」는 확인 모달을 거친다.
- **내 방 프리셋 (최대 3개)**: **방 가구 탭** 바로 위에 「내 방 프리셋」 카드(`#room-presets`)를 두었다. 지금 놓인 방 가구 4칸 배치가 이름과 함께 보관된다(이름 규칙은 코디와 같고, 빈 이름이면 `내 방 1`·`내 방 2`…). 미리보기는 홈 방 배경(`assets/room/bedroom.jpg`) 위에 놓인 가구 소품을 작게 얹은 **작은 방 썸네일**이고, 요약 줄에는 가구 이름이 나온다(지금 놓고 있는 배치면 `지금 놓고 있음` 배지). 「적용」은 한 번에 그 4칸 배치로 바꾸고(가구 4칸 제한·매주 효과 규칙 그대로, 달성 판정도 함께), 「삭제」는 확인 모달을 거친다. 가구가 하나도 없으면 저장 버튼이 비활성되고 `가구를 하나 이상 놓으면 지금 방 배치를 프리셋으로 저장할 수 있어요.`라고 안내한다.
- **미보유 아이템 방어**: 백업 복원·다른 세이브에서 온 프리셋에 아직 없는 옷·액세서리·가구가 섞여 있으면 **보유 중인 것만 적용**하고 토스트로 `아직 없는 파티 드레스 · 별빛 티아라는 빼고 입었어요`처럼 알린다. 코디에서 옷이 아직 없으면 지금 입은 옷을 그대로 두고, 액세서리만 없으면 액세서리를 빼고 입는다. 방 프리셋의 가구가 하나도 없으면 지금 방을 그대로 두고 `아직 가지고 있지 않은 가구라 방을 바꾸지 않았어요.`라고 안내한다.
- **삭제 확인 모달 (`#dress-modal`)**: 슬롯 모달과 같은 `role="alertdialog"` 패널을 따로 두었다. 태그(`코디 프리셋`·`방 프리셋`) · 제목 `「이름」 삭제` · 프리셋 요약 · `이 프리셋만 지워요. 지금 입은 옷과 액세서리는 그대로 남아요.`(방은 `지금 놓인 방 가구는 그대로 남아요.`) 안내 · 경고색 「삭제」 버튼. 취소·바깥(딤)·ESC로 닫히고, 열릴 때 「취소」에 포커스가 가며 닫히면 원래 누른 버튼으로 돌아온다. ESC는 꾸미기 삭제 모달 → 슬롯 모달 → 결말 카드 → 일기 → 후일담 → 도감 상세 순으로 먼저 열린 것을 닫는다.
- **저장·마이그레이션·백업**: 프리셋은 진행 세이브의 `state.outfitPresets`(`{ name, outfit, acc, at }`) · `state.roomPresets`(`{ name, furniture, at }`)에 담긴다. `SAVE_VERSION 4` 유지. `store.js`의 `migrate`가 v0.9.7 이전 세이브에 빈 배열을 채우고, 모르는 옷·액세서리·가구, 빈 이름·중복 이름, 3개 초과, 빈 방, 4칸 초과 배치를 걸러 낸다. JSON 내보내기·가져오기와 세이브 슬롯 저장·불러오기에 함께 담기며, 새 게임·2회차(`createState`·`createPlusState`)에서는 빈 배열로 시작한다(계획 프리셋처럼 브라우저에 따로 보관하지 않는다 — 프리셋도 진행 세이브의 일부다).
- **레퍼런스 메모**: Fortnite Locker 재설계(이름 붙인 프리셋 타일, 저장·덮어쓰기 모두 이름을 붙여 복사본이 쌓이지 않게 함, 한눈에 읽히는 저장 타일), Wardrowbe Outfit Studio·Roblox Catalog Avatar·Infinity Nikki Wardrobe(보관 개수 상한·이름·원탭 착용·삭제·빈 룩 저장 불가·카드 미리보기와 구성 요약)를 짧게 조사해 반영했다(작업 워크스페이스 `research/noah-maker-dress-preset-refs.md`).
- **테스트**: `tests/test_noah_v098.py` 추가(정적 — 버전·캐시·README·마크업(`#dress-presets`·`#dress-modal`)·스타일·Store/UI/앱 연결, 코디 프리셋 저장·빈 이름 자동 `내 코디 N`·이름 12자·같은 이름 덮어쓰기·최대 3개 제한·원탭 적용 즉시 반영과 저장 유지·삭제 확인 모달(취소·바깥·ESC·확인)·썸네일과 지금 입고 있음 배지, 방 프리셋 저장·빈 방 저장 불가·적용·삭제·지금 놓고 있음 배지·4칸 제한 유지, 미보유 옷/액세서리/가구 방어와 토스트 안내, 구버전 세이브 마이그레이션·손상 프리셋 정리·JSON 내보내기/가져오기 왕복·슬롯 저장/불러오기 왕복·새 게임/2회차 초기화, 390×844·320×568 넘침 0·카드/버튼 화면 안·긴 이름 말줄임·콘솔 오류 0). 기존 회귀 테스트 24종은 버전 표기를 0.9.8에 맞춰 갱신해 전부 통과했다.
- 버전 `0.9.8`, 캐시 `noah-maker-v0.9.8-1`. `SAVE_VERSION 4` 유지(새 필드는 마이그레이션 기본값으로 안전 호환).
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844·320×568 에뮬레이션과 라이브 자동 조작만). 프리셋은 진행 세이브에만 있어 새 게임·2회차·전체 초기화를 하면 비워진다(다른 기기로 옮기려면 JSON 내보내기/가져오기). 프리셋 이름 변경은 따로 없다(지우고 다시 저장). 코디 썸네일은 지금 표정 초상(기본 원피스) 또는 전용 옷 초상을 그대로 쓰고, 방 썸네일은 홈 방 배경 한 장에 놓인 가구 소품만 작게 얹은 미리보기다.

## v0.9.7 변경점 (세이브 슬롯 3개 — 수동 저장·불러오기·삭제·요약)

- **저장 슬롯 3개 (설정 → 저장)**: 설정의 「저장」 카드에 슬롯 카드 3장(`#slot-list`의 `.slot-card`)을 두었다. 카드마다 위쪽에 `슬롯 1`·`슬롯 2`·`슬롯 3` 배지와 저장 시각(`2026.12.21 01:13`, `YYYY.MM.DD HH:MM` — 기기 시간대 기준)이 있고, 비어 있으면 점선 카드에 「비어 있음」·「아직 저장한 기록이 없어요.」, 채워져 있으면 **저장 요약**을 보여 준다 — ① 노아 이름 ② 연차·주차(`1년차 · 10월 1주`, 2회차 이상은 `2회차 · 3년차 · 12월 4주`, 3년을 마친 슬롯은 `3년차 · 12월 4주 · 졸업`) ③ 성장 능력치 상위 3개(값 내림차순, 소수 반올림: `감성 61 · 지능 54 · 자신감 51`) ④ 소지금(`1234 G`) ⑤ 표시 중인 칭호가 있을 때만 `칭호 · 🎓 부지런한 학생` ⑥ 저장 시각(시각 기록이 없으면 `저장 시각 없음`). 아래에 「저장」「불러오기」「삭제」 버튼 3개가 가로로 놓이고, 빈 슬롯의 「불러오기」「삭제」는 비활성이다. 슬롯 이름은 따로 두지 않고 요약으로 구분한다.
- **저장 동작**: 빈 슬롯의 「저장」은 확인 없이 바로 저장하고(`슬롯 N에 저장했어요.`), 이미 기록이 있는 슬롯이면 확인 모달(`#slot-modal`, 「슬롯 N 덮어쓰기」)이 기존 슬롯 요약과 지금 진행 요약을 나란히 보여 주고 「덮어쓰기」를 누를 때만 바꾼다. 저장에 실패하면(브라우저 저장 공간 부족 등) 이전 슬롯을 그대로 두고 토스트로 알린다.
- **불러오기 동작**: 채워진 슬롯의 「불러오기」는 확인 모달(「슬롯 N 불러오기」)을 띄운다. 불러올 슬롯 요약과 지금 진행 요약을 보여 주고, 지금 진행 중인 기록은 불러온 기록으로 바뀌니 남겨 두고 싶으면 먼저 다른 슬롯에 저장하라고 안내한다(진행 중인 게임이 없으면 「이 슬롯의 기록으로 바로 이어서 시작해요.」). 「불러오기」를 확인한 뒤에만 지금 진행을 바꾸고, 불러온 기록을 자동 저장에 바로 적어 새로고침해도 이어지게 한다. 취소하거나 슬롯을 읽지 못하면 지금 진행은 그대로 남는다.
- **삭제 동작**: 채워진 슬롯의 「삭제」는 경고색 버튼의 확인 모달(「슬롯 N 삭제」)을 거쳐 그 슬롯만 비운다. 「이 슬롯의 저장만 지워요. 엔딩 도감·추억 앨범은 그대로 남아요.」라고 안내한다.
- **모달(`#slot-modal`)**: 앱 화면 위에 뜨는 `role="alertdialog"` 패널. 취소·바깥(딤)·ESC로 닫히며, 열릴 때 「취소」에 포커스가 가고 닫히면 원래 누른 버튼으로 돌아온다. ESC는 슬롯 모달 → 결말 카드 → 일기 → 후일담 → 도감 상세 순으로 먼저 열린 것을 닫는다. 타이틀 → 설정처럼 진행 중인 게임이 없을 때는 「저장」 버튼이 비활성되고 그 아래 `#slot-note` 안내가 붙지만, 채워진 슬롯의 「불러오기」는 바로 게임을 시작할 수 있다.
- **저장 키·이관·손상 처리**: 슬롯 1은 기존 키 `noah-maker.save.slot1`(+ `noah-maker.save.slot1.at`)을 그대로 이어받아 v0.9.6 이전의 수동 슬롯 저장이 손실 없이 그대로 보인다. 슬롯 2·3은 `noah-maker.save.slot2`·`noah-maker.save.slot3`(+ `.at`, `{at: epoch ms}`)이고, 진행 자동 저장(`noah-maker.save.auto`)과 별도 키다. 저장 시 기존처럼 `.at` 키에 시각을 남기며, `.at`이 없거나 깨진 슬롯은 `저장 시각 없음`으로 표시한다. 깨진 JSON·`stats`가 없는 객체·문자열 등 읽어도 마이그레이션되지 않는 슬롯은 `store.js`의 `slotInfo`/`loadSlot`이 null로 돌려 **빈 슬롯으로 안전하게 취급**한다(콘솔 오류 없이 경고만 남김). `Store`에 `SLOT_COUNT 3` · `slotKey(i)` · `slotInfos()` · `slotSize(i)` · `clearSlots()`를 추가하고, `saveSlot(state, i)`·`loadSlot(i)`·`slotInfo(i)`·`clearSlot(i)`가 0부터 세는 슬롯 번호(생략 시 슬롯 1)를 받도록 넓혔다. 「처음부터 다시 시작」·「도감·앨범까지 전부 초기화」는 자동 저장과 슬롯 3개를 모두 비운다(`clearSlots`).
- **용량 실측**: 1주차 세이브 1,171자(약 1.2KB) · 41주차 23,809자(약 23.8KB) · 3년 끝(일기 144편·성장 기록 144개·history 144주 체움) 83,430자(약 83.4KB). 3개를 꽉 채워도 약 250KB(0.24MB)에 자동 저장 83KB를 더해 약 0.32MB로 브라우저 localStorage 한도(보통 5MB)의 6~7% 수준이라 3개로도 문제없다.
- **영구 기록(도감·앨범·업적)과의 관계**: 기존 수동 슬롯 정책 그대로다. 슬롯에는 진행 세이브(`state`)만 담고, 엔딩 도감·추억 앨범·영구 업적/칭호(`noah_maker_archive_v1`)는 슬롯과 별개로 브라우저에 남는다. 슬롯 저장·불러오기·삭제와 「처음부터 다시 시작」은 도감·앨범을 건드리지 않고, 「도감·앨범까지 전부 초기화」만 영구 기록과 글로벌 프리셋까지 지운다. 슬롯 요약의 칭호는 그 슬롯 세이브의 `achievements.title`(당시 표시 중인 칭호)을 읽는다.
- **레퍼런스 메모**: 세이브 슬롯 UI 사례(AnnoMotion 「Designing Save Slots Players Trust」의 상태·마지막 저장 시각·요약·덮어쓰기 확인·실패 시 이전 슬롯 유지, Bruno Delorence·Monogatari Save Screen의 날짜+장소 요약·불러오기/덮어쓰기/삭제 확인 흐름)를 짧게 조사해 반영했다(작업 워크스페이스 `research/noah-maker-save-slot-refs.md`).
- **테스트**: `tests/test_noah_v097.py` 추가(정적 — 버전·캐시·README·마크업·스타일, 슬롯 3개 저장·덮어쓰기 모달·취소·삭제 모달·빈 슬롯 비활성·요약 값(이름·연차·주차·상위 능력치 3개·소지금·칭호·저장 시각)과 시각 형식·오래된 시각·긴 이름·2회차, 기존 1슬롯 이관(손실 0), 손상된 슬롯 JSON·없는 `.at`, 3개 다 찬 상태, 타이틀→설정(진행 없음), 불러오기 확인 후 화면·자동 저장 갱신·새로고침 유지·취소/실패 시 진행 보존, 쓰기 실패 시 이전 슬롯 유지, 도감·앨범 유지와 전체 초기화, 슬롯 용량 실측, 390×844·320×568 넘침 0·버튼 화면 안·콘솔 오류 0). 기존 회귀 테스트는 버전 표기와 v0.9.7에서 바뀐 수동 슬롯 UI(test_noah.py 5c)에 맞춰 갱신했다.
- 버전 `0.9.7`, 캐시 `noah-maker-v0.9.7-1`. `SAVE_VERSION 4` 유지(세이브 구조 변경 없음, 슬롯은 별도 키로만 추가).
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844·320×568 에뮬레이션과 라이브 자동 조작만). 슬롯은 이 브라우저의 localStorage에만 있어 다른 기기·브라우저·시크릿 창과 공유되지 않고, 브라우저의 사이트 데이터를 지우면 슬롯도 함께 사라진다(기기 이전·백업은 JSON 내보내기/가져오기). 슬롯 이름 변경은 없다(요약으로 구분). 슬롯은 저장한 순간의 스냅샷이라 게임을 더 진행해도 자동으로 갱신되지 않으며, 다시 「저장」으로 덮어써야 한다. 불러오기로 지금 진행이 바뀌면 이전 진행은 자동 저장에서 사라지고 되돌릴 수 없다(모달에서 다른 슬롯에 먼저 저장하라고 안내).

## v0.9.6 변경점 (결말 카드 1080×1440 PNG 저장·공유)

- **결말 화면 「📤 결말 카드 저장」**: 3년이 끝난 결말 화면(`#screen-ending`)의 「이번 3년의 기록」 아래에 버튼(`#btn-ending-card`)을 넣었다. 누르면 아래에서 미리보기 시트(`#card-sheet`)가 올라오고, 1080×1440 PNG **결말 카드**를 캔버스로 한 장 그려 화면 폭에 맞게 축소해 보여 준다. 시트 아래 「⬇ PNG 저장」(`#btn-card-save`)은 `a[download]`로 `noah-maker-ending-{id}-{YYYYMMDD}.png`를 내려받고, 「공유하기」(`#btn-card-share`)는 `navigator.canShare({ files: [File] })`가 실제로 파일 공유를 지원하는 기기에서만 보이고 아닐 때는 버튼을 숨기고 「PNG 저장」 안내를 띄운다. ✕ · 바깥 · 「닫기」 · ESC로 닫힌다.
- **카드 내용(위에서 아래로)**: 앱 이름 배지 `NOAH MAKER`와 달성 날짜(`달성 2026.12.21`) → 결말 전용 일러스트(`assets/ending/{id}.jpg`, 640×640)를 원형 액자에 → 결말 이름(긴 이름은 74px에서 46px까지 자동으로 줄여 한 줄에 맞춤) → 영문 부제(`Noah, the Musician`) → 3년 평가 등급 배지(`3년 평가 · A 등급`, S~D 색 구분·흰 글씨 4.5:1 이상) → 성장 칭호(`✦ 성장 칭호 · 빛나는 재능`, 표시 중인 칭호가 있을 때만) → 「이번 3년의 기록」 4줄(달성 칭호·가장 높은 능력치·가장 가까운 인연·유적 최고 층 — 결말 화면과 같은 값, 값이 없으면 `아직 칭호 없음`·`아직 인연 없음`·`아직 탐험 전`) → 성장 능력치 8종 막대(2열 × 4행, 능력치별 색은 v0.9.5 성장 그래프와 같은 8색) → 서명 `— 노아가` → `NOAH MAKER · 노아의 3년` · `dth99280-kgh.github.io/noah-maker` 푸터. 밝은 카드 한 장(크림→연보라 그라디언트)으로 고정해 **다크 모드에서도 같은 색**으로 나온다.
- **도감 「엔딩 상세」에서도 같은 카드**: 달성한 결말 상세 시트(`showCodexDetail`) 맨 아래에 「🖼 결말 카드 만들기」 버튼(`[data-codex-card]`)을 붙였다. 누르면 결말 화면과 같은 미리보기 시트가 열린다(카드 시트를 닫으면 보던 도감 상세로 돌아오고, ESC는 카드 시트부터 닫는다). 아직 달성하지 않은 결말에는 버튼을 넣지 않아 스포일러가 새지 않는다. 도감 카드는 영구 보관에 남은 `stats`·`grade`·`at`에서 결말 일러스트·성장 능력치 막대·등급·달성 날짜·가장 높은 능력치를 다시 만들고, 칭호는 지금 표시 중인 칭호를 쓴다.
- **도감 기록 스냅샷(`recordEnding` 4번째 인자)**: 졸업할 때 `Archive.recordEnding(state, id, grade, record)`에 「이번 3년의 기록」 스냅샷(`title`·`bestNpc`·`dungeon`)도 함께 남긴다(`archive.endings[id].record`). `store.js`의 `cleanEndingRecord`가 길이·숫자·층(0~5)을 다듬고, 이 필드가 없던 v0.9.5 이전 도감 기록은 그대로 읽으며 카드에서 그 줄만 `기록 없음`으로 솔직하게 보여 준다. `ARCHIVE_VERSION 1`·`SAVE_VERSION 4` 유지.
- **캔버스 그리기 견고성**: 외부 라이브러리 없이 순수 `<canvas>` 2D로 그리고, 글씨는 `Noto Sans KR`·`Noto Sans CJK KR`·`Apple SD Gothic Neo`·`Malgun Gothic`·`Pretendard` 순으로 지정한다. 제목은 `measureText`로 줄 크기를 자동 조정하고, 부제·값은 폭을 넘으면 `…` 말줄임, 줄 간격과 박스 좌표는 모두 직접 계산해 글자 잘림·겹침을 막는다. 모든 블록(헤더·액자·제목·부제·등급·칭호·기록·능력치·푸터)의 경계 상자를 `boxes`로 돌려줘 테스트가 겹침과 캔버스 밖 이탈을 검사한다. `toBlob`이 null·예외를 내면 `toDataURL('image/png')` 결과로 폴백해 Blob을 만든다. 결말 일러스트가 없거나 불러오지 못하면(NOAH 배지 플레이스홀더) 카드의 나머지는 그대로 완성된다.
- **레퍼런스 메모**: 프린세스 메이커 for Kakao의 「엔딩 카드(직업 일러스트 + S~D 등급)를 카카오스토리·카카오톡으로 공유」와 2024년 리제너레이션의 「엔딩 앨범」, 웹 게임 결과 카드의 공통 패턴(고정 크기 캔버스 → 화면엔 축소 미리보기 → PNG 저장 + `navigator.canShare`일 때만 공유)을 짧게 조사해 구성에 반영했다(작업 워크스페이스 `research/noah-maker-ending-card-refs.md`).
- 테스트: `tests/test_noah_v096.py` 추가(정적 — 버전·캐시·README·마크업·스타일, 카드 값 — 졸업 직후 live·도감 archive·값이 없을 때·여러 결말 문구 차이, 도감 스냅샷 저장·정리·이전 기록 호환, 캔버스 1080×1440·픽셀 검사(배경 밝음·일러스트 픽셀 존재·능력치 막대 색)·박스 겹침 0, 긴 결말 이름·긴 칭호·글자 잘림, 미리보기·저장(download 파일명)·닫기(✕·바깥·닫기·ESC), 공유 버튼 숨김/노출(`navigator.canShare` 스텁)·공유 호출·취소 처리, `toBlob` 실패 → `toDataURL` 폴백·일러스트 누락 플레이스홀더, 미달성 도감 버튼 없음, 390×844·320×568 넘침 0·미리보기 화면 안·콘솔 오류 0). 기존 회귀 테스트는 버전 표기만 0.9.6에 맞춰 갱신했다.
- 버전 `0.9.6`, 캐시 `noah-maker-v0.9.6-1`. `SAVE_VERSION 4` 유지.
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844·320×568 에뮬레이션과 라이브 자동 조작만). 「공유하기」는 기기·브라우저가 `navigator.canShare({ files })`를 지원할 때만 보이고(지원하지 않으면 저장만 안내), 「PNG 저장」은 브라우저 기본 내려받기에 의존한다(안드로이드 인앱 브라우저에 따라 앱 저장소 대신 다운로드 폴더로 갈 수 있다). 카드는 캔버스 한 장이라 폰트가 크게 다른 기기에서는 글자 모양이 조금 달라질 수 있다. 도감의 v0.9.5 이전 기록에는 「이번 3년의 기록」 스냅샷이 없어 가장 가까운 인연·유적 최고 층이 `기록 없음`으로 나오고, 칭호는 졸업 때가 아니라 지금 표시 중인 칭호를 쓴다. 파일명은 영문(`noah-maker-ending-{id}-{YYYYMMDD}.png`)이다.

## v0.9.5 변경점 (노아의 성장 그래프 · 주간 변화 리포트)

- **주차별 성장 능력치 기록(`state.statHistory`)**: 한 주가 끝날 때(`executeTurn` 끝, 4주 한 번에 실행하는 `runPlan` 포함) 그 주차의 **연차·계절·주차**와 **성장 능력치 8종**(지능·체력·감성·창의력·매력·도덕성·사교성·자신감) 스냅샷을 `{ week, year, season, stats }` 형태로 `state.statHistory`에 남긴다. 최대 **144개**(3년 144주)까지 쌓이고 넘으면 가장 오래된 기록부터 정리한다. 세이브(`SAVE_VERSION 4` 유지)에 함께 담기고 JSON 내보내기·가져오기에도 그대로 왕복한다. 새 게임·2회차(`createState`·`createPlusState`)에서는 빈 배열로 시작한다.
- **구버전 세이브 마이그레이션**: `statHistory`가 없던 v0.9.4 이전 세이브는 마지막으로 마친 주차(`현재 주차 - 1`)의 현재 능력치를 점 **1개**로 남겨, 이어하기 직후에도 기록이 완전히 비어 보이지 않는다(1주차 세이브는 빈 배열). 손상된 항목(3년 밖 주차·숫자 아닌 능력치·빠진 능력치)은 `store.js`의 `cleanStatHistory`가 걸러 내고, 연차·계절은 주차에서 다시 계산하며, 능력치는 0~100(소수 1자리)으로 맞춘다. 같은 주차가 겹치면 나중 것만 남기고 최근 144개만 보관한다.
- **능력치 화면 「성장 그래프」 섹션**: 「성장 능력치」 목록 아래에 SVG 선 그래프 카드(`#growth-graph`)를 넣었다.
  - **능력치 칩(전체 + 8종)**: `전체 · 지능 · 체력 · 감성 · 창의력 · 매력 · 도덕성 · 사교성 · 자신감` 칩으로 고른다. 고른 칩은 그 능력치의 색으로 채워지고, 칩마다 같은 색 점이 붙는다.
  - **기간 토글 `최근 12주` / `전체`**: 기본은 `최근 12주`(마지막 12개 기록), `전체`는 3년 144주까지 모두 본다. 카드 오른쪽 위에 `지금까지 N주 기록`을 함께 보여 준다.
  - **전체 보기**: 성장 능력치 8종을 서로 다른 색의 선으로 한 그래프에 그리고(0~100 세로축), 아래 범례에 능력치 이름·색 점·현재 값을 2줄 4칸으로 보여 준다. 범례 항목을 누르면 그 능력치의 개별 그래프로 바로 넘어간다. 작은 화면에서도 읽히도록 2열 범례·11px 눈금을 쓴다.
  - **개별 보기**: 한 능력치의 선과 아래쪽 면 채움(그라디언트), 눈금에 맞춘 세로축(최소·최대에 맞춰 10 단위로 자동 조정), `최소 · 최대 · 현재` 세 칸, `최근 4주 +3` 같은 최근 변화량(4주 전 기록과 비교, 기록이 4주보다 짧으면 `최근 N주`), 마지막 점 강조(흰 테두리 점 + 은은한 후광)와 마지막 점 옆 현재 값 표시.
  - **축·라벨**: 가로축에는 주차 라벨(`N주차`, 최대 4개 — 기록이 4개 이하면 모두), 세로축에는 눈금 숫자와 옅은 격자선, 그래프 아래에는 `1년차 봄 2주차 → 1년차 여름 13주차` 같은 기간과 `전체 13주 중 최근 12주` 안내를 적는다.
  - **빈 안내**: 기록이 1개 이하이면 칩·기간 토글을 숨기고 「몇 주만 더 지나면 성장 그래프가 그려져요.」와 `첫 주 일정을 보내면 첫 점이 찍혀요.` / `지금 1주 기록 · 다음 주가 지나면 곡선이 이어져요.` 안내를 보여 준다.
  - **색**: 기존 보라·파스텔 팔레트와 어울리는 8색(지능 `#5b67d8` · 체력 `#c93f3a` · 감성 `#c04a84` · 창의력 `#85740f` · 매력 `#8e4fc9` · 도덕성 `#237d5d` · 사교성 `#24749f` · 자신감 `#b2551c`)으로, 밝은 카드 위 대비가 4.5:1 안팎이고 서로 색이 겹치지 않게 골랐다.
- **홈 「지난주」 카드 성장 한 줄**: 지난주 결과 줄 아래에 `가장 많이 오른 능력치: 매력 +3`처럼 그 주에 가장 많이 오른 성장 능력치 한 줄을 붙였다. 지난주 기록(`history`의 마지막 주 델타)에서 성장 능력치 8종의 상승만 골라 가장 큰 값을 쓴다. 오른 능력치가 없거나 기록이 없으면 줄을 생략하고, 글이 길면 줄바꿈되어 카드 레이아웃을 해치지 않는다.
- **레퍼런스 메모**: 프린세스 메이커 2 매뉴얼은 능력치 화면을 숫자와 「그래프 표시」로 함께 보여 주고, 국내 습관형 육성 앱(라이프심·Daily XP Todo 등)은 「기간 선택(최근 N주~전체) + 능력치별 그래프」·「큰 현재 값 + 지난 기간 대비 변화」·「능력치 색 구분」을 공통으로 쓴다. 그래서 기간 기본값을 `최근 12주`로 두고, 개별 보기 머리에 현재 값과 최근 4주 변화를 먼저 놓고, 범례에 능력치별 색 점과 현재 값을 붙였다. 서버 집계·레이더 차트·색 사용자 지정은 범위 밖이라 넣지 않았다(공개 자료 조사 메모는 작업 워크스페이스 `research/`에 따로 정리).
- 테스트: `tests/test_noah_v095.py` 추가(정적 — 버전·캐시·README·마크업·색 8종·대비, 1주 실행 스냅샷 필드·연차/계절, 4주 한 번에 실행 스냅샷, 144개 제한과 오래된 기록 정리, v0.9.4 구세이브 1점 마이그레이션·1주차 빈 배열·손상 값 정리·JSON 왕복·새 게임/2회차 초기화, 성장 그래프 칩·기간 토글·전체 보기 8선과 범례·개별 보기 선/면/최소·최대·현재/4주 변화량·범례 클릭 이동·빈 상태 0개/1개·기록 12개 경계, 홈 지난주 성장 한 줄과 생략, 390×844·320×568 넘침 0·콘솔 오류 0). 기존 회귀 테스트는 버전 표기만 0.9.5에 맞춰 갱신했다.
- 버전 `0.9.5`, 캐시 `noah-maker-v0.9.5-1`. `SAVE_VERSION 4` 유지(새 필드 `statHistory`는 기본값과 마이그레이션으로 안전 호환).
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844·320×568 에뮬레이션과 라이브 자동 조작만). 기록은 한 주가 끝날 때(`executeTurn`)만 남으므로 교감(칭찬·선물)·유적 탐험·축제처럼 주중에 바뀐 값은 별도 점이 되지 않는다(대신 마지막 점의 값은 지금 능력치를 따라가게 해 「현재」 값과 어긋나지 않는다). 구버전 세이브에서 이관한 기록은 1점뿐이라 다음 주를 보내야 선이 그려진다. `전체` 보기의 세로축은 0~100 고정이라 성장 초기에는 선들이 아래쪽에 몰려 보인다(개별 보기는 최소·최대에 맞춰 확대됨).

## v0.9.4 변경점 (노아의 한 줄 일기 · 성장 기록장 · 연차·계절 필터)

- **「노아의 일기」 자동 기록(`state.diary`)**: 한 주를 실행할 때(`executeTurn`, 4주 한 번에 실행 포함) 그 주의 활동·성공/실패·컨디션(피로·스트레스·행복)·계절에 맞는 **1인칭 한 줄 일기**와 기분 이모지를 자동으로 한 편씩 남긴다. 다루는 활동은 **교육 9종 · 아르바이트 10종 · 휴식/나들이/병원 · 지역 외출(9개 지역 이름과 만난 사람까지) · 축제 4종(등급 S~D) · 전국 대회 3종(1~3위) · 유적 탐험(3층 정복·심층 정복·패배·후퇴)**이다. 피로 100으로 자동 휴식이 된 주는 「녹초가 된 😴」 일기로 따로 남는다. 일기는 세이브(`state.diary`, 최근 최대 144편)에 처음부터 주차별로 쌓이고, 진행 중에 조회할 수 있다.
- **문장 풀과 다양성**: 문장은 `[계절 도입부(봄·여름·가을·겨울 각 4종)] + [활동 본문(활동 22종 × 성공/실패/자동휴식)] + [컨디션 꼬리(피곤 5·긴장 5·행복 5)]` 조합으로 만들고, 데이터에 문장 **229줄**을 따로 써 두었다(중복 0). 같은 활동을 다시 해도 써 본 횟수만큼 문장을 돌려 쓰고, 직전 24편과 똑같은 문장이 나오면 한 칸 더 돌려 다른 문장을 고른다. 성공/실패·피로 높음/행복 높음·계절에 따라 도입부·본문·꼬리가 달라진다. 문장 고르기는 `rng`를 쓰지 않아 밸런스 시뮬레이션의 난수 순서를 바꾸지 않는다.
- **일기장 시트 UI**: 홈의 **「📔 노아의 일기」** 버튼(기록 개수 `N편` 표시)이나 `__noah.diaryOpen()`으로 일기장 시트(`#diary-sheet`)를 연다. 위쪽에 연차 필터 칩(`전체 · 1년차 · 2년차 · 3년차`)과 계절 필터 칩(`전체 · 봄 · 여름 · 가을 · 겨울`)이 있고 둘을 같이 걸 수 있으며, 아래에는 **최신순**으로 `1년차 · 봄 · 1월 1주`(연차 배지·계절·주차 라벨), 기분 이모지, 활동 태그(예: `교육 · 학문 공부`), 한 줄 일기가 카드로 쌓인다. 기록이 없을 때는 「첫 주 일정을 보내면 노아의 일기가 쌓여요.」, 필터 결과만 비면 「이 조건에 맞는 일기가 아직 없어요.」 안내를 보여 준다. ✕·닫기·바깥·ESC로 닫힌다.
- **저장·마이그레이션**: `SAVE_VERSION 4` 유지. `store.js`의 `migrate`가 v0.9.3 이전 세이브의 없는 `diary`를 빈 배열(`[]`)로 채우고, 모르는 `kind`·3년 밖 주차·빈 문장은 걸러 내며 최근 144편만 남긴다. JSON 내보내기(`exportJson`)·가져오기(`parseImport`)에 `diary`가 그대로 담겨 복원되고, 새 게임·2회차(`createState`·`createPlusState`)에서는 빈 일기로 시작한다.
- 테스트: `tests/test_noah_v094.py` 추가(정적 — 버전·캐시·README·DIARY 문장 풀 229줄 중복 0·모든 활동 문장 존재, 1주 실행·4주 한 번에 실행 일기 생성과 필드, 같은 활동 반복 문장 중복 0, 성공/실패·피로 높음/행복 높음·계절 차이, 외출 지역·축제 등급·대회 순위·유적 정복/심층 정복/패배 일기, 홈 버튼 개수·일기장 열기/닫기·빈 안내·최신순·연차/계절 필터, v0.9.3 구세이브 마이그레이션·손상 값 정리·144편 제한, JSON 왕복, 새 게임 초기화, 390×844·320×568 넘침 0·콘솔 오류 0). 기존 회귀 테스트는 버전 표기만 0.9.4에 맞춰 갱신했다.
- 버전 `0.9.4`, 캐시 `noah-maker-v0.9.4-1`. `SAVE_VERSION 4` 유지.
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844·320×568 에뮬레이션과 라이브 자동 조작만). 일기는 주간 일정(`executeTurn` 경유 활동)·지역 외출·축제·대회·유적 탐험만 담고, 마을 이야기 선택·주말 랜덤 이벤트·교감(대화·선물·쓰다듬기)·상점 쇼핑은 일기에 쓰지 않는다. 일기는 진행 세이브에만 쌓이고 도감·앨범처럼 영구 보관되지는 않으므로 새 게임을 시작하면 비워진다. 최근 144편만 남겨 144주를 넘는 플레이(유적 탐험을 같은 주에 따로 남긴 경우 등)에서는 가장 오래된 일기부터 밀려난다.

## v0.9.3 변경점 (엔딩 15종 1년 뒤 후일담 편지 · 도감 상세 후일담 탭 · 이번 3년의 기록)

- **엔딩 15종 1년 뒤 후일담 편지**: 결말 15종 각각에 노아가 1년 뒤 보내는 후일담 편지(`ENDING_LIST[].epilogue`)를 넣었다. 편지마다 고유한 **제목**, **한 줄 근황**(예: 「지금은 호숫가의 작은 관측소에서 밤마다 별자리를 기록하며 지내요.」), **4~6문장 본문**이 들어 있으며 결말의 직업·성격·이미지에 맞게 하나하나 따로 썼다(복붙·공용 문구 없음). 달성한 엔딩의 결말 화면(`screen-ending`)에 「✉ 1년 뒤 편지 열어보기 →」 버튼(`#btn-ending-epilogue`)이 생겨, 누르면 아래에서 올라오는 후일담 편지 시트(`#epilogue-sheet`)에서 제목·근황·편지 본문을 읽을 수 있다(✕·닫기·바깥·ESC로 닫힘).
- **도감 「엔딩 상세」의 「1년 뒤 편지」 탭**: 달성한 엔딩 카드를 눌러 여는 상세 시트에 `졸업 편지 · 1년 뒤 편지` 두 탭(`.codex-tabs`)을 넣었다. 기본은 기존처럼 졸업 편지·결말 설명·달성 조건이 보이고, 「1년 뒤 편지」 탭을 누르면 후일담 편지(제목·근황·본문·서명)를 언제든 다시 읽을 수 있다. 아직 달성하지 않은 엔딩은 탭 없이 기존 잠김 힌트만 보여 주고, 후일담 제목·근황·본문은 DOM에도 싣지 않아 스포일러가 새지 않는다.
- **「이번 3년의 기록」 요약 카드**: 결말 화면에 이번 회차의 핵심 기록 4줄을 한눈에 보여 주는 작은 요약 카드(`#ending-record`)를 붙였다 — **달성 칭호**(표시 중인 칭호, 없으면 「아직 칭호 없음」) · **가장 높은 능력치**(성장 능력치 8종 중 최댓값) · **가장 가까운 인연**(가장 호감도가 높은 사람과 호감도) · **유적 최고 층**(유적 심층 최고 도달 층과 층 이름, 없으면 「아직 탐험 전」). 모두 세이브에 이미 있는 값만 읽으며 새 능력치·보상을 주지 않는다.
- **저장·마이그레이션**: `SAVE_VERSION 4` 유지, 저장 형식·세이브 필드 변경 없음. 후일담 편지는 정적 데이터(`js/data.js`)라 예전 세이브·2회차·도감에도 그대로 적용된다.
- 테스트: `tests/test_noah_v093.py` 추가(15종 후일담 데이터 — 제목·근황·4~6문장·15종 모두 고유·문장/10자 구간 중복 0·졸업 편지와 중복 0·결말별 소재, 결말 화면의 「1년 뒤 편지 열어보기」 버튼과 후일담 시트 열기/닫기, 15종 전부 열어 내용 일치, 「이번 3년의 기록」 4줄 값과 값이 없을 때의 안내, 도감 상세의 졸업 편지/1년 뒤 편지 탭 전환, 미달성 엔딩 스포일러 차단, 390×844·320×568 넘침 0·콘솔 오류 0). 기존 회귀 테스트는 버전 표기만 0.9.3에 맞춰 갱신했다.
- 버전 `0.9.3`, 캐시 `noah-maker-v0.9.3-1`. `SAVE_VERSION 4` 유지.
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844·320×568 에뮬레이션과 라이브 자동 조작만). 후일담 편지는 결말 15종마다 하나씩이라 「평범하지만 행복한 삶」의 세 가지 variant(지능·예술·사교)에 따른 다른 후일담은 없다. 「이번 3년의 기록」은 표시 중인 칭호만 보여 주며, 칭호를 해제해 두었으면 「아직 칭호 없음」으로 나온다.

## v0.9.2 변경점 (일정 화면 한 달 계획 바로가기 · 프리셋 글로벌 보관 · 빈 칸 보존 · 업적 필터)

- **일정 화면 상단 「한 달 계획」 바로가기**: 일정 화면 헤더 바로 아래에 「🗓 한 달 계획 →」 버튼(`#btn-sched-plan`)을 넣어, 일정 카드를 고르지 않아도 한 달 계획 시트를 바로 열 수 있다. 계획에 채워 둔 칸이 있으면 `한 달 계획 (2/4)`처럼 채운 칸 수를 괄호로 보여 주고(비어 있으면 괄호 없음), 시트에서 칸을 넣거나 불러오거나 빼면 개수가 바로 바뀐다. 기존 「이번 주 예상」 바 안의 「한 달 계획 →」 버튼은 그대로 남는다.
- **프리셋 글로벌 보관(`noah_maker_plan_presets_v1`)**: 계획 프리셋 3개를 진행 세이브(`state.monthPresets`)와 별도로 localStorage의 `noah_maker_plan_presets_v1` 키에 함께 보관한다. 새 게임·2회차(`btn-start`, `__noah.newPlus`), 「이어하기」, 슬롯 불러오기 어느 쪽으로 시작해도 프리셋이 그대로 채워진다. 프리셋을 저장·덮어쓰기·삭제하면 두 곳에 같이 적힌다.
- **기존 세이브 자동 이관·JSON 백업/복원**: v0.9.1 세이브에 프리셋이 있는데 글로벌 키가 비어 있으면 이어하기·슬롯 불러오기 때 글로벌 키로 자동 이관한다(유실 방지). JSON 내보내기에는 `monthPresets`가 함께 담기고, JSON 가져오기(`btn-import`)에서는 파일의 프리셋을 글로벌 보관함으로 올려 복원한다. 설정의 「도감·앨범까지 모두 초기화」는 글로벌 프리셋도 함께 지운다(일반 「진행 기록 지우기」는 프리셋을 남긴다).
- **빈 칸 보존 — 불러오기 주차 유지**: 프리셋·지난 계획을 불러올 때 잠긴 일정(잠긴 교육·알바, 아플 때만 가는 병원, 3년이 끝나는 주차)을 더 이상 앞으로 당기지 않고 **원래 주차 자리만 비워 둔다** (`actions`에 `null`). 예: `['study','sword','magic','rest']` → `['study', null, null, 'rest']` — 2·3주차 칸은 점선 「＋ 채우기 · 비워 둠」으로 보이고, 그 칸을 눌러 다른 일정으로 채우거나 「＋ 4주 계획」을 누르면 가장 앞의 빈 칸부터 채워진다. 시트 안 `#plan-notice`에는 「2주차 「검술」은(는) 잠겨 있어 비웠어요 — 체력 30이(가) 필요해요」, 「비워 둔 칸을 눌러 다른 일정으로 채울 수 있어요.」처럼 안내한다.
- **빈 칸이 있는 계획의 예상·실행**: 4주 예상(`previewPlan`)은 빈 칸의 주차를 건너뛰지 않고 그 자리를 비운 채 뒤 주차(생활비·축제/대회 주간 등)를 계산하며, 「N주차가 비어 있어요 — 그 칸을 채우면 이어서 실행할 수 있어요.」 경고를 붙인다. 「4주 한 번에 실행하기」는 빈 칸까지 앞 주차들을 실행한 뒤 그 칸에서 안전하게 멈추고(`stopped: 'empty'`), 요약 화면에 「N주차 칸이 비어 있어 여기서 멈췄어요」와 남은 계획을 보여 준다. 칸을 채워 이어서 실행하면 처음 계획한 주차 자리 그대로 끝난다. 칸 수 표시(시트 아래 `N / 4주`, 실행 버튼 `· N주`, 상단 바로가기 `(N/4)`)는 모두 실제로 채워진 칸만 센다.
- **업적 화면 필터**: 업적 화면 요약 카드 아래에 `전체 · 달성 · 미달성` 필터 칩(`#ach-filters`)을 넣었다. 각 칩에 개수가 붙고, 고른 필터에 맞는 업적만 분류별로 보여 주며 비는 분류는 숨긴다. 필터 결과가 없으면 「아직 달성한 업적이 없어요…」 / 「미달성 업적이 없어요 — 모든 업적을 달성했어요! 🏅」 안내를 보여 준다.
- **저장·마이그레이션**: `SAVE_VERSION 4` 유지. `store.js`·`game.js`의 계획 정리 함수가 잠긴 칸 `null`을 자리째 보존하고 맨 끝의 빈 칸만 덜어 낸다. v0.9.2 이전 세이브는 그대로 마이그레이션되고, 글로벌 프리셋 키가 없던 브라우저는 첫 이어하기에서 자동 이관된다.
- 테스트: `tests/test_noah_v092.py` 추가(상단 바로가기 버튼 위치·개수 배지·시트 열기, 글로벌 프리셋 저장·새 게임/2회차 유지·자동 이관·삭제 동기화·JSON 왕복, 빈 칸 보존 불러오기·잠긴 칸 안내·빈 칸 채우기·빈 칸 예상 경고·빈 칸 안전 정지와 이어서 실행, 모두 잠긴 프리셋·3년 끝 주차, 업적 필터 칩과 결과, 390×844/320×568 넘침 0·콘솔 오류 0). 기존 회귀 테스트는 버전 표기와 v0.9.2에서 바뀐 동작(새 게임 프리셋 유지, 잠긴 칸 빈 자리 보존)에 맞춰 갱신했다.
- 버전 `0.9.2`, 캐시 `noah-maker-v0.9.2-1`. `SAVE_VERSION 4` 유지(새 필드는 `null` 빈 칸과 `noah_maker_plan_presets_v1` 키로 안전 호환).
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844·320×568 에뮬레이션과 라이브 자동 조작만). 프리셋은 브라우저(localStorage) 단위 보관이라 기기를 바꾸면 JSON 내보내기·가져오기로 옮겨야 한다. 빈 칸이 있는 계획은 그 칸에서 멈추므로, 끝까지 한 번에 실행하려면 빈 칸을 먼저 채워야 한다.

## v0.9.1 변경점 (한 달 계획 저장 · 계획 프리셋 3개 · 지난 계획 불러오기)

- **한 달 계획 저장(세이브)**: 일정 화면 「한 달 계획」 시트에서 짜 둔 1~4주 칸을 세이브(`state.monthPlan = { week, actions }`)에 저장한다. 시트를 닫거나 앱을 다시 열어 「이어하기」해도 그대로 남고, 한 주를 실행해 주차가 지나가면 지난 주차 칸은 자동으로 덜어 내 다음 주차부터 이어진다. 4주를 다 실행하면 비워진다.
- **계획 프리셋(최대 3개)**: 시트 아래 「계획 보관함」에서 프리셋 이름을 적고 「계획 저장」을 누르면 지금 4주 계획이 프리셋으로 보관된다(이름 12자, 빈 이름이면 `계획 N` 자동, 같은 이름이면 덮어쓰기). 각 프리셋의 「불러오기」로 지금 계획 칸에 불러오고 「삭제」로 지운다. 3개를 넘겨 저장하면 안내하고 거절한다.
- **잠금·비용 조건 안내**: 프리셋·지난 계획을 불러올 때 지금 조건과 맞지 않는 칸(잠긴 교육·알바, 아플 때만 가는 병원, 아파서 못 하는 일정, 3년이 끝나는 주차)은 빼고, 시트 안 `#plan-notice`에 「2주차 「검술」은(는) 지금 조건과 맞지 않아 뺐어요 — 자신감 20이(가) 필요해요」처럼 이유를 적는다. 소지금이 부족한 칸은 그대로 두고, v0.8.2 규칙대로 4주 한 번에 실행할 때 그 주차에서 안전하게 멈춘다. 미리보기(성공률·합계·경고)와 안전 정지·요약 화면은 v0.8.2 그대로다.
- **지난 계획 불러오기**: 마지막으로 4주 한 번에 실행한 계획을 `state.lastMonthPlan`에 기억해 두고, 시트 아래 「지난 계획 · 1년차 1월」 줄의 「불러오기」로 이번 주차부터 다시 불러온다. 한 달 실행이 중간에 멈춰 남은 계획을 이어서 실행한 경우에는 처음 기록한 4주 계획을 그대로 둔다.
- **저장·마이그레이션**: `SAVE_VERSION 4` 유지. `store.js`의 `migrate`가 `monthPlan`·`monthPresets`·`lastMonthPlan`이 없는 v0.9.0 이전 세이브에 안전한 기본값을 채우고, 모르는 일정·외출·빈 이름·중복 이름·3개 초과·3년 밖 주차·이상한 값은 정리한다.
- 테스트: `tests/test_noah_v091.py` 추가(계획 저장·시트 닫기/새로고침 뒤 복원·주차가 지나면 지난 칸 덜어 내기, 프리셋 저장·덮어쓰기·불러오기·삭제·최대 3개 제한, 잠김·병원·소지금 부족 조건에서의 불러오기 안내와 실행 안전 정지, 지난 계획 기록·불러오기, 구버전 세이브 마이그레이션과 잘못된 데이터 방어, 저장·복원 뒤에도 4주 일괄 실행 결과가 직접 실행과 같은지, 390×844/320×568 넘침 0·콘솔 오류 0). 기존 테스트의 버전 표기 검사만 0.9.1에 맞춰 갱신했다.
- 버전 `0.9.1`, 캐시 `noah-maker-v0.9.1-1`. `SAVE_VERSION 4` 유지(새 필드는 기본값과 마이그레이션으로 안전 호환).
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844·320×568 에뮬레이션과 라이브 자동 조작만). 프리셋은 진행 세이브에 함께 저장되어 새 게임(2회차)을 시작하면 비워진다(같은 세이브의 이어하기·슬롯 저장/불러오기·JSON 내보내기에는 함께 담긴다). 지난 계획은 4주 한 번에 실행한 계획만 기억한다(1주씩 따로 실행한 주는 기록하지 않는다).

## v0.9.0 변경점 (업적·도전과제 34종 · 칭호 · 영구 기록)

- **업적·도전과제 34종**: 게임 곳곳의 기존 행동에 데이터(`NM_DATA.ACHIEVEMENTS`)로 연결된 업적을 5개 분류로 넣었다 — **일정·생활 7종**(첫 일정·한 달 4주 일괄 실행·첫 교육/교육 30회·첫 아르바이트/20회·첫 월말 결산), **성장·교감 9종**(능력치 30/60/80 도달·성장 능력치 8종 모두 30·쓰다듬기·첫 대화·칭찬 10회·첫 상담·선물 5회), **인연·모험 6종**(만난 사람 3명/9명·유적 입장·3층 정복·심층 4층 도달·5층 고대 수호자 격파), **축제·대회 4종**(축제 첫 참가·S등급·전국 대회 입상·우승), **엔딩·수집 8종**(첫 졸업·결말 5종/15종·숨겨진 결말·2회차 시작·방 가구 4칸 배치·설정 BGM 미리 듣기·추억 앨범 10장). 모두 현재 코드로 실제 달성 가능한 동작에만 연결했고, 달성하지 못한 업적은 진행도(예: `3 / 30 회`)와 막대로 보여 준다.
- **업적 화면**: 홈의 「🏅 업적 · 도전과제」 버튼(달성 수 `n / 34` 표시)으로 들어간다. 위쪽 요약 카드에 전체 달성 수·달성률·분류별 달성 수와 지금 표시 중인 칭호를, 아래에는 분류별 카드(아이콘·이름·설명·진행 막대·달성/도전 중 배지·달성 시기)를 보여 준다.
- **보상은 칭호 표시만**: 골드·능력치·아이템을 주지 않아 밸런스를 건드리지 않는다. 14개 업적이 각각 칭호를 열어 주고(예: 부지런한 학생·성실한 일꾼·빛나는 재능·반짝이는 별·팔방미녀·마을의 인기인·유적 탐험가·별빛 탐험가·졸업생·노아의 전설·이어진 인연·무대의 별·전국 대회 챔피언·방 꾸미기 달인), 첫 칭호는 자동으로 달리고 업적 화면에서 다른 칭호로 바꾸거나 해제할 수 있다. 표시 중인 칭호는 홈 화면의 「칭호」 배지에 나타난다.
- **달성 순간 연출**: 새 업적을 달성하면 화면 위쪽에 아이콘·「업적 달성!」·이름·설명이 담긴 달성 배너(`#ach-toast`)가 튀어나오며, 짧은 축하 음과 진동이 함께 난다. 한 번에 여러 개가 열리면 차례로 보여 주고 `외 N개`를 붙인다.
- **저장·영구 보관·2회차**: 달성 기록과 표시 중인 칭호는 진행 세이브(`state.achievements`)와 영구 보관(`noah_maker_archive_v1`의 `achievements`·`title`)에 함께 남아, 새 게임·2회차 계승·세이브 삭제 뒤에도 유지된다(도감·앨범과 같은 규칙, 「도감·앨범까지 전부 초기화」 때만 함께 지워진다). 같은 업적은 한 번만 기록·지급되며 다시 판정해도 달성 시각·칭호·보관 수가 변하지 않는다.
- **예전 세이브 마이그레이션**: `SAVE_VERSION 4` 유지는 그대로이고, `store.js`의 `migrate`가 `achievements`·`counters`·`world.dungeon.maxFloor`를 안전하게 채운다. v0.8.3 이전 세이브에 없던 값은 0으로 두고, 있던 기록(history·flags.jobsDone·week·flags.talkedWeek/petWeek·world.met/outings/dungeon·equipped.furniture·도감 endings/album)에서 누적 카운터와 최고 도달 층을 복원한다. 불러오는 순간 `syncAchievements`가 이미 쌓인 기록을 조용히 소급 달성(`retro: true`)으로 영구 보관에 올린다. 모르는 업적 id·잘못된 칭호·이상한 카운터 값은 0/정상 값으로 정리한다.
- **레퍼런스 메모**: 프린세스 메이커 2(Steam) 도전과제는 생애 이벤트·능력치 문턱·대회 입상→우승·엔딩처럼 플레이 동선을 자연스럽게 훑는 사다리형(첫 단계 → 상위 문턱)이 중심이고, 프린세스 메이커 모바일은 목표 안내·단계적 대회 도전·앨범 수집을 강조한다. 그래서 이번 업적도 「첫 경험 → 누적 문턱 → 컬렉션 완성」 사다리와 진행도 막대·힌트(설명 한 줄)로 구성하고, 보상은 경제에 영향을 주지 않는 칭호로 제한했다.
- 테스트: `tests/test_noah_v090.py` 추가(업적 34종 데이터·카테고리·칭호, 새 게임 초기값, 홈/업적 화면 UI, 각 업적 트리거와 진행도 경계값, 달성 토스트·연출, 골드·능력치 불변, 칭호 표시/해제와 홈 배지, 중복 판정 방지, v0.8.3 예전 세이브 소급 달성·카운터 복원·잘못된 값 정리, 새 게임·2회차 영구 유지와 전체 초기화, 390×844/320×568 넘침 0·콘솔 오류 0). 기존 테스트의 버전 표기 검사만 0.9.0에 맞춰 갱신했다.
- 버전 `0.9.0`, 캐시 `noah-maker-v0.9.0-1`. `SAVE_VERSION 4` 유지(새 필드는 기본값과 마이그레이션으로 안전 호환).
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844·320×568 에뮬레이션과 라이브 자동 조작만). 달성 축하 소리도 WebAudio 호출만 검증했고 실제로 들어 보지는 못했다. 업적 화면은 34종을 한 목록으로 보여 주며 검색·필터는 없다. 예전 세이브의 교감 누적 횟수(대화·칭찬·상담·선물·쓰다듬기·BGM)는 과거 기록이 없어 일주일 플래그에서 최대 1회만 복원한다.

## v0.8.3 변경점 (가장 가까운 엔딩 TOP 3 · 방 가구 배치와 터치 반응)

- **꿈 보드 「가장 가까운 엔딩 TOP 3」**: 꿈 보드 위쪽에 지금 능력치·평판·인연·외출·축제 조건으로 계산한 결말 15종(평범한 삶 제외)의 달성률을 내림차순으로 정렬해 **1·2·3위 카드**로 보여 준다. 미달성 결말도 그대로 들어오고, 카드마다 달성률 막대와 「가장 부족한 핵심 — 매력 45까지 15 · 감성 45까지 7」처럼 달성률이 가장 낮은 조건 두 개를 한 줄로 적는다. 가장 부족한 조건에는 기존 「일정·지도·교감 →」 바로가기 버튼이 붙어 그 화면으로 바로 갈 수 있고, 조건이 2개보다 많으면 「외 N개 조건이 더 있어요」로 알려 준다. 조건을 다 채운 결말은 100%로 1위에 올라온다.
- **꿈 보드에 결말 꽂아 두기**: TOP 3 카드의 「이 결말 꽂아 두기」나 결말 14줄의 「꽂기」를 누르면 그 결말이 꿈 보드 위 「내가 꽂아 둔 꿈」 상자에 남고(다시 누르면 빼기), 홈 화면의 꿈 보드 버튼이 「꽂은 꿈 · 결말 이름 N%」로 바뀌어 진행도를 계속 볼 수 있다. 꽂아 둔 결말은 졸업할 때 결말 선택 화면에서 맨 위에 「꽂아 둔 꿈」 표시와 함께 놓인다. 값은 `flags.dreamPin` 하나로 저장하며, 없거나 모르는 결말이면 불러올 때 조용히 비운다(기존 세이브 호환).
- **홈 방 가구 배치**: 방(홈 히어로) 오른쪽 아래에 놓인 가구를 **소품 카드**로 깔아 보여 준다. 기존 `assets/props/{id}.jpg` 일러스트를 36px 라운드 카드로 얹고, 기분·계절 배지와 겹치지 않게 아래쪽에 4칸까지 나란히 놓는다(320px에서는 30px). 가구가 하나도 없으면 「＋ 방 꾸미기」 카드가 대신 서고, 누르면 꾸미기 방 가구 탭으로 간다. 꾸미기 화면에는 **「노아의 방 배치」 4칸**을 새로 두어 놓인 가구 썸네일을 한눈에 보고, 칸의 ✕를 눌러 바로 뺄 수 있다. 가구는 4칸까지 놓을 수 있고(5번째는 거절), 놓은 가구만 매주 효과가 붙는 기존 규칙 그대로다.
- **가구 터치 반응**: 홈 방에 놓인 가구를 누르면 가구별로 다른 노아의 짧은 대사(8종 × 3줄, 누를 때마다 다음 줄)가 말풍선에 뜨고, 누른 가구가 살짝 튀며 ✦ 반짝임과 가구마다 다른 음(도·미·솔…)이 난다. 진동은 설정을 따른다. **능력치·소지금·피로·스트레스에는 아무 영향이 없는 연출 전용**이다.
- 테스트: `tests/test_noah_v083.py` 추가(TOP 3 계산·정렬·공식 대조·가장 부족한 핵심·100% 1위, 화면의 순위/막대/바로가기, 꽂아 두기/빼기/새로고침 유지/홈·결말 선택 연동, 방 가구 배치·4칸 제한·홈 소품 카드 위치와 겹침 0, 가구 8종 터치 대사·반짝임·밸런스 무영향, dreamPin 없는 세이브·잘못된 값 마이그레이션, 390×844/320×568 넘침 0, 콘솔 오류 0).
- 버전 `0.8.3`, 캐시 `noah-maker-v0.8.3-1`. 세이브 형식(`SAVE_VERSION 4`)은 그대로이고 `flags.dreamPin`은 불러올 때 기본값(null)으로 채운다.
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844·320×568 에뮬레이션과 라이브 자동 조작만). TOP 3와 달성률은 조건 충족 비율의 평균이라 실제 플레이 체감과 조금 다를 수 있고, 가구 터치 대사는 연출이라 매번 같은 3줄을 돌려 쓴다.

## v0.8.2 변경점 (한 달 계획 · 4주 한 번에 실행)

- **한 달 계획 · 한 번에 실행 시트**: 일정 화면의 「한 달 계획 →」(전 「4주 예상 →」) 시트를 확장했다. 1~4주 슬롯을 각각 눌러 그 주에 할 일을 고르거나(교육 / 아르바이트 / 휴식·외출 탭에서 칸을 채운다. 잠긴 일정은 조건을 채우면 열리고, 병원은 아플 때만 고를 수 있다), 일정 화면에서 카드를 고른 뒤 「＋ 4주 계획」으로 차례로 담거나, 「이 일정으로 4주 채우기」로 한 번에 채운다. 칸의 ✕로 빼고, 비우기로 통째로 지운다. 주별 예상·4주 합계·생활비·자동 휴식·병원비·병 위험 경고는 그대로이고, 대회·축제 주간에는 「한 번에 실행하면 이 주에서 멈춰요」 경고가 미리 붙는다.
- **4주 한 번에 실행하기**: 시트 아래 「4주 한 번에 실행하기」를 누르면 1~4주를 한 주씩 실제 `executeTurn`으로 연속 실행한다. 성공률·감쇠·피로/스트레스·행복 회귀·달말 생활비(부족 시 스트레스 +15·행복 -10)·피로 100 자동 휴식·스트레스 100 병원비·질병·주간 랜덤 이벤트까지 1주 실행과 100% 같은 규칙을 탄다. 진행 중 선택이 필요한 순간 — **마을 선택 이벤트 · 주말 랜덤 이벤트 · 전국 대회 주간 · 축제 주간 · 졸업/엔딩 · 소지금 부족·잠김·아플 때 못 하는 일정** — 에는 그 주차에서 안전하게 멈추고 남은 계획을 시트에 그대로 남긴다. 선택지 없는 일반 주간은 4주 끝까지 진행한다.
- **한 달 실행 결과 요약 화면**: 실행이 끝나면(또는 멈추면) 주차별 성공/아쉬움/자동 휴식/완료와 능력치·소지금 변화, 발생한 일(랜덤 이벤트·병원·질병·생활비 결산·이야기)을 차례로 보여 주고, 총 소지금 변화·생활비·남은 소지금·능력치 합계·실행 뒤 상태를 한눈에 정리한다. 멈춘 주차와 이유, 남은 계획 주 수도 함께 안내하며, 「마을 이야기 보기」·「이번 달 결산 보기」·「졸업 화면으로」·「남은 계획 보기 · N주」·「홈으로」로 이어진다. 멈춘 뒤 남은 계획은 다시 시트를 열어 이어서 실행할 수 있다.
- **기존 1주 흐름 유지**: 일정 카드를 고르고 「실행하기」를 누르는 1주 실행·결과 화면·주말 카드·결산·엔딩 흐름은 그대로다.
- 테스트: `tests/test_noah_v082.py` 추가(1~4주 슬롯 고르기·탭·잠김 비활성·4주 채우기, 4주 한 번에 실행 후 주차/능력치/골드/피로/생활비가 실제 `executeTurn`과 일치, 중간 마을 이벤트·주말 이벤트·대회/축제 주간·소지금 부족·졸업에서 안전 정지와 남은 계획 유지, 결과 요약 화면·이어가기 버튼, 기존 1주 실행 호환, 390×844/320×568 넘침 0, 콘솔 오류 0).
- 버전 `0.8.2`, 캐시 `noah-maker-v0.8.2-1`. 세이브 형식(`SAVE_VERSION 4`)과 저장 필드는 그대로다.
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844·320×568 에뮬레이션과 라이브 자동 조작만). 한 달 계획은 화면을 닫으면 비워지고(세이브에 저장하지 않음), 실행 중 마을·주말 이야기처럼 선택이 필요한 순간에는 일부러 멈추므로 한 번에 4주가 다 돌지 않을 수 있다.

## v0.8.1 변경점 (새 아르바이트 2종 · 주말 랜덤 이벤트 6종 · 미달성 엔딩 힌트 토글)

- **새 아르바이트 2종**: 중후반 선택을 넓히는 알바를 두 개 넣었다. **약초원 조수**(감성 26 · 창의력 20, 보수 118 G, 창의력·감성·도덕성)는 창의력과 도덕성을 함께 올리는 첫 알바이고, **등대지기 조수**(감성 30 · 자신감 30 · 2년차, 보수 150 G, 감성·자신감·체력)는 무용·검술처럼 감성·자신감을 키운 플레이가 후반에 돈으로 이어지게 한다. 카드 그림은 새로 그리지 않고 기존 배경(`assets/world/forest.jpg`·`beacon.jpg`)을 쓰며, 해금 조건·성공률·피로/스트레스·보수·능력치 감쇠는 기존 알바 공식을 그대로 탄다. 일정 화면·「이번 주 예상」 바·4주 계획 시트에 자동으로 함께 계산된다.
- **주말 랜덤 이벤트 6종**: 일정을 마치고 주말로 넘어갈 때(그 주에 마을 선택 이벤트가 없었던 주) 30% 확률로 주말 이야기가 **홈 화면 카드**로 열린다. **문 앞의 길고양이 · 주말 장터 · 비 오는 날의 우산 · 별이 잘 보이는 밤 · 이웃이 나눠 준 빵 · 멀리 켜진 등대 불** 여섯 가지이고, 각각 선택지 2개에 행복·스트레스·피로·능력치·소지금이 소소하게(±1~6, 골드 -5~-12) 붙는다. 카드에서 하나를 고르면 결과 한 줄과 효과 태그가 카드에 남고 「확인」으로 닫는다. 최근 4종은 다시 나오지 않고, 고르지 않은 카드가 있으면 새 주말 이야기는 열리지 않는다. 그림은 새로 그리지 않고 기존 배경·카드 일러스트를 쓴다. 한 주의 결과 화면·다음 주 흐름은 그대로이고, 카드는 홈에서 천천히 고르면 된다.
- **미달성 엔딩 「달성 힌트 보기」 토글**: 결말 도감에서 아직 해금하지 못한 카드는 제목이 `???`이고 힌트도 접혀 있다. 카드의 **「달성 힌트 보기」**를 누르면 스포일러 없는 한 줄 힌트(예: 「체력과 자신감을 끝까지 밀어붙여 보세요.」)와 올리는 방향 한 줄이 펼쳐지고, 다시 누르면 접힌다. 숫자 조건(예: 체력 52 · 자신감 70)은 카드를 눌러 여는 상세 시트에서 본다.
- **2회차 안내**: 도감 아래에 「2회차 안내」 카드를 넣었다. 남은 결말 수, 힌트 펼치는 법, 결말은 한 번에 하나만 고를 수 있다는 점, 엔딩을 본 뒤 새 게임에서 「계승 보너스」를 고르면 2회차가 열린다는 점(소지금 +100 G · 성장 능력치 +3 · 평판 +2), 숨겨진 결말 2종은 조건을 다 채우면 졸업할 때 고를 수 있다는 점을 적었다. 미달성 결말 상세 시트에도 같은 안내가 한 줄 붙는다.
- 테스트: `tests/test_noah_v081.py` 추가(새 알바 2종 해금·카드·이번 주 예상·4주 계획 연동, 주말 이벤트 6종 데이터/선택지 2개·확률·최근 4종 반복 방지·결과 화면을 가리지 않는 홈 카드 흐름·선택 효과와 상태 반영·카드 저장/불러오기, 미달성 힌트 토글 열기/닫기·카드 클릭과 분리·해금 카드에는 토글 없음, 2회차 안내 문구, 390×844/320×568 넘침 0, 콘솔 오류 0).
- 버전 `0.8.1`, 캐시 `noah-maker-v0.8.1-1`. 세이브 형식(`SAVE_VERSION 4`)은 그대로이고 `world.weekend`(최근 주말 이벤트 4개)·`flags.weekendDone`은 불러올 때 기본값으로 채운다.
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844·320×568 에뮬레이션과 라이브 자동 조작만). 주말 이벤트는 확률이라 한 판에서 여섯 종을 다 보지 못할 수 있다.

## v0.8.0 변경점 (일정 예상 미리보기 · 유적 심층 4~5층 · 홈 쓰다듬기 반응)

- **일정 편성 「이번 주 예상」 바**: 일정 화면에서 카드를 고르면 아래에 예상 바가 바로 뜬다. 성공률과 함께 오르는(내리는) 능력치·골드, 그리고 「→ 피로 28 (+16) · 스트레스 13 (+8) · 소지금 220 G」처럼 이번 주가 끝난 뒤의 상태를 한 줄로 보여 준다. 실제 `executeTurn`과 같은 공식(감쇠·성공률·피로/스트레스·행복 회귀·병원비)으로 계산하되 세이브는 건드리지 않는다.
- **4주 계획 예상 시트**: 「4주 예상 →」을 누르면 이번 달 4주를 미리 계산하는 시트가 열린다. 카드를 고른 뒤 「＋ 4주 계획」으로 칸을 쌓으면(최대 4칸, 같은 일정으로 채우기·비우기 가능), 주별 성공률·능력치·골드·피로와 4주 합계, 달말 생활비(65 G~), 자동 휴식·스트레스 100 병원비·생활비 부족·병 발병 확률까지 경고로 보여 준다. 오른쪽 위 ✕나 칸의 ✕로 지울 수 있다. 계획은 계산만 하고 실행되지 않는다.
- **과로 위험 경고**: 이번 주 예상에서 피로 80/90/100, 스트레스 80/95/100, 성공률 60% 미만, 생활비 부족, 병 발병 확률을 등급별(위험/주의/안내)로 표시한다.
- **유적 심층 4~5층**: 「잊혀진 지하 유적」 3층(봉인된 제단)을 한 번 정복하면 그다음 탐험부터 제단 뒤에 **심층으로 내려가는 계단**이 열린다(보스를 이긴 뒤 「심층으로 내려간다 / 오늘은 돌아 나간다」 선택). 4층 「숨겨진 보물고」는 **빛나는 상자**(함정 30%)·**봉인된 문양 읽기**(지능 40, 희귀 전리품 「고대의 인장」 55%)·물러나기 중 고르고, 「고대의 제단」은 **지혜를 바친다**(지능 38)·**용기를 바친다**(체력 36)·아무것도 바치지 않기로 능력치를 크게 올린다. 5층 「고대 수호자의 홀」의 **고대 수호자**(기운 96·공격 12, 3턴마다 별빛 창 1.5배)를 이기면 심층 정복 — 보상 110~140 G · 평판 +2 · 체력 +3 · 자신감 +2 · 지능 +1.5 · 행복 +10 · 기념품 「별의 파편」. 3층 정복 기록과 심층 정복 기록은 따로 세고, **심층 첫 정복은 추억 앨범에 「심층 정복 · 숨겨진 보물고와 고대 수호자」 카드로 남는다**. 심층 적 3종(상자 미믹·돌 파수꾼·고대 수호자)은 새 그림 없이 기존 SVG 방식으로 그렸다.
- **홈 쓰다듬기·속마음 반응**: 홈 초상을 쓰다듬으면 계절(봄·여름·가을·겨울) × 컨디션(행복·평온·피곤·슬픔)에 맞춘 대사 48종 중 하나가 나오고, 2회차 이상은 가끔 지난 삶을 기억하는 대사(6종)가 섞인다. 하트·반짝이·잠결 연출이 초상 위로 떠오르며, 연속 터치는 0.7초 쿨타임으로 한 번씩만 반응한다. **이번 주 첫 쓰다듬기에만** 행복 +1 · 친밀도 +0.3 · 스트레스 -1의 소소한 보너스가 붙는다(둘째부터는 대사·연출만, 밸런스 영향 없음). 속마음 카드의 「한 줄 더 ▾」를 누르면 계절 × 컨디션별 속마음 한 줄(16종)을 더 들을 수 있고 2회차에는 한 줄이 덧붙는다.
- 테스트: `tests/test_noah_v080.py` 추가(예상 미리보기 수치·경고·4주 계획 합계/생활비/자동 휴식·시트 열기/담기/지우기/채우기·던전 심층 잠금과 개방·계단 선택·보물고/제단 선택지·심층 보스 보상과 앨범 카드·쓰다듬기 주 1회 보너스/쿨타임/연출·속마음 한 줄·390×844/320×568 넘침 0·콘솔 오류 0).
- 버전 `0.8.0`, 캐시 `noah-maker-v0.8.0-1`. 세이브 형식(`SAVE_VERSION 4`)은 그대로이고 `world.dungeon`의 새 필드(`deepClears`·`deepBest`·`deepFirstWeek`·`run.deep`·`run.deepPlan`)는 불러올 때 기본값으로 채운다.
- **심층 난이도 실측**: 3층 정복 뒤 심층을 안전 위주(피로 32 이하일 때 견디기)로 자동 플레이해 20회씩 재 보면 — 체력 55·지능 55·자신감 50은 심층 정복 4/20(20%), 체력 70·지능 60·자신감 60은 19/20(95%), 체력 45·지능 45·자신감 45는 0/20(3층 골렘에서도 자주 막힘)이다. 심층은 2년차 이후 능력치를 올린 뒤 도전하는 선택 콘텐츠로 잡았다.
- 한계: 안드로이드 크롬 실기기 확인은 아직이다(데스크톱 Chromium 390×844·320×568 에뮬레이션과 라이브 자동 조작만). 예상 미리보기는 랜덤 이벤트·성공/실패의 실제 결과가 아니라 기대값이라 실제 플레이와 조금 달라질 수 있다.

## v0.7.3 변경점 (2회차 전용 보너스·이벤트 · 9명 인연 수첩 · 유적 보상 요약)

- **2회차(NG+) 전용 보너스**: 회차를 `loopCount`로 세고, 계승으로 시작하면 2회차부터다(도감 클리어 수 + 1, 최소 2). 2회차 이상 1주차가 시작될 때 「이어진 인연」 축하 알림과 함께 소지금 +100 G · 평판 +1을 한 번만 준다(`flags.loopBonus`로 중복 방지). 홈 상단 날짜 옆에 `N회차` 배지를 항상 보여 주고, 1주차에는 홈 위에 「이어진 인연」 카드가 뜬다(보너스 내역 포함). 계승 선택지에는 몇 회차로 시작하는지와 1주차 보너스가 함께 적힌다.
- **2회차 전용 랜덤 이벤트 3종**: 2회차 이상에서만 추첨되는 「지난날의 메모장」·「익숙한 마을의 환대」·「숨겨진 재능의 싹」을 추가했다. 1회차 이벤트 풀에서는 완전히 빠지고, 최근 이벤트 기억·지역 우선 규칙은 그대로 따른다.
- **인연 수첩 (9명 한눈에)**: 도감 화면에 세 번째 탭 「인연 수첩」을 넣었다. 리아·세라·하루·루카·미르·아린·카일·해나·하람 9명의 현재 호감도 숫자, 30/60/90 단계 진행 바(도달한 단계는 진하게, 이야기를 본 단계는 초록색), 만날 수 있는 지역과 방문 횟수, 다음 단계, 지금 이야기할 수 있는지를 한 화면에서 본다. 좋아하는 선물은 그 사람을 만나고 한 번이라도 대화·선물했거나 단계 이야기를 본 뒤에 열리고, 그전에는 `???`다. 교감 화면의 「인연 수첩 · 만난 사람 9명 한눈에」 버튼으로도 바로 간다.
- **유적 보상 요약**: 「잊혀진 지하 유적」을 마치면 결과 위에 보상 요약 카드가 뜬다. 획득 골드 · 입장료를 뺀 순수익 · 정복 기록을 세 칸으로 보여 주고, 이번 탐험에서 오른(내린) 스탯을 태그로 나열한다. 첫 정복이면 「첫 정복」배지와 축하 문구, 그 뒤에는 「N번째 정복」으로 표시한다. 보상 요약은 `run.statGain`·`run.goldNet`·`run.firstClear`로 세이브에도 남는다.
- 테스트: `tests/test_noah_v073.py` 추가(정적 버전·1회차 잠금·2회차 보너스 중복 방지·배지/알림·전용 이벤트 3종 추첨과 선택 효과·인연 수첩 9명/미해금 ???/단계 바/선물 힌트·교감 화면 연결·유적 보상 요약 3칸과 첫 정복/N번째 정복·320×568 넘침 0·콘솔 오류 0).
- 버전 `0.7.3`, 캐시 `noah-maker-v0.7.3-1`. 세이브 형식(`SAVE_VERSION 4`)은 그대로이고, 새 필드(`loopCount`·`world.giftCount`·`flags.loopBonus`)는 불러올 때 기본값으로 채운다. 이미 진행 중인 계승 세이브에는 1주차 보너스를 소급하지 않는다.
- 한계: 안드로이드 크롬 실기기에서 아직 확인하지 못했다(데스크톱 Chromium 390×844·320×568 에뮬레이션과 라이브 자동 조작만).

## v0.7.2 변경점 (결말 도감 상세 · 꿈 보드 바로가기 · 배경음악 미리 듣기)

- **결말 도감 상세 다시 보기**: 도감 카드를 누르면 화면 아래에서 상세 시트가 올라온다. 그 결말의 전용 일러스트(`assets/ending/{id}.jpg`)를 200px 높이로 크게 보여 주고, 결말 설명·달성 조건(수치와 올리는 경로)·졸업 편지(결말군별 3문단, 「나를 키워 준 사람에게」 ~ 「— 노아가」)를 다시 읽을 수 있다. 달성 날짜·3년 평가 등급·달성 횟수도 함께 보여 준다. 미해금 카드를 누르면 일러스트와 편지 대신 `???`와 조건 힌트만 보여 준다(숨겨진 결말의 그림이 새지 않게).
- **꿈 보드 → 실행 안내와 바로가기**: 부족한 조건마다 `지능 52까지 7`처럼 숫자만 보여 주던 자리에, 올리는 방법 한 줄(예: `학문 공부 (지능·도덕성)`, `예절 수업·학문·도서관 알바`, `지역 외출 뒤 대화·선물`, `축제·대회 참가`)과 「일정 →」「지도 →」「교감 →」버튼을 붙였다. 버튼을 누르면 그 화면으로 바로 가고, 일정은 그 능력치를 올리는 탭(교육/아르바이트/휴식·외출)이 미리 열린다. 결말 15종 목록은 결말마다 부족한 조건 2개까지, 가까운 3종 카드는 모든 부족 조건을 보여 준다.
- **설정 배경음악 미리 듣기**: 설정의 소리 카드에 WebAudio 7곡(봄의 방 · 여름의 마당 · 가을의 창가 · 겨울의 등불 · 마을 산책 · 축제의 밤 · 졸업의 노래) 목록을 넣었다. 곡을 누르면 그 자리에서 재생되고, 같은 곡을 다시 누르거나 「미리 듣기 정지」를 누르면 멈추고 보던 장면의 곡으로 돌아간다. 배경음악 슬라이더와 그대로 연동되며(음량 0이면 안내 문구), 설정 화면을 떠나면 자동으로 원래 곡으로 돌아간다.
- **타이틀 정적 버전 표기**: `index.html`에 0.6.1로 남아 있던 정적 라벨(메타 설명·타이틀 하단·설정 하단)을 0.7.2로 맞췄다.
- 테스트: `tests/test_noah_v072.py` 추가(도감 15장 상세 시트·일러스트 640×640·설명/조건/편지·미해금 힌트·꿈 보드 힌트와 바로가기·일정 탭 연결·BGM 7곡 목록·재생 중 상태·음량 연동·정지 복귀·정적 버전 표기·390×844/320×568 넘침 0·콘솔 오류 0). 기존 10종 테스트의 버전 표기 검사를 0.7.2에 맞춰 갱신.
- 버전 `0.7.2`, 캐시 `noah-maker-v0.7.2-1`. 세이브 형식(SAVE_VERSION 4)과 게임 규칙·엔딩 조건은 그대로다.
- 한계: 소리는 실제로 들어 보지 못했다(합성 호출 수·AudioContext running 상태만 확인). 안드로이드 크롬 실기기 확인도 아직이다.

## v0.7.1 변경점 (액세서리 6종 · 방 가구 8종 전용 일러스트 14장)

- **전용 일러스트 14장**: 그동안 꾸미기(옷장) 화면의 액세서리·방 가구 카드와 상점 카드는 작은 단색 선 아이콘(방 가구는 집 모양 하나로 똑같았고, 액세서리와 의상은 기본 소모품 아이콘으로 보였다)만 보여 줬다. 이제 모든 아이템에 자기만의 파스텔 수채화 일러스트가 있다.
  - 액세서리 6종: 베레모 · 새틴 리본 · 고양이 귀 · 꽃 화관 · 음악 헤드폰 · 별빛 티아라
  - 방 가구 8종: 폭신 러그 · 스탠드 조명 · 작은 화분 · 작은 책장 · 햇살 커튼 · 화장대 · 작은 피아노 · 넓은 책상
  - `images` CLI로 14장을 만들고 512×512 JPEG(장당 47~75 KB, 합 약 770 KB)로 줄여 `assets/props/{id}.jpg`에 넣었다. 기존 아트와 같은 크림빛 배경·라벤더/핑크 파스텔 수채화 톤이다.
- **연결**: 꾸미기 화면의 액세서리 탭·방 가구 탭 카드가 의상 카드처럼 썸네일을 꽉 채우는 `<img>`로 바뀌었고, 상점의 꾸미기(방 가구)·옷장(의상·액세서리) 카드도 58px(≤360px에서는 50px) 일러스트 썸네일로 바뀌었다. 가방 화면의 ‘지금 차림’ 액세서리·방 가구 썸네일도 같은 일러스트를 쓴다.
- **홈 화면 유지**: 노아 초상 위 액세서리 합성(`ACC_ART`, `ROBE_ACC`)과 방 가구 배지(`.hero__prop`), 홈 액세서리 배지는 기존 그대로다.
- 테스트: `tests/test_noah_v071.py` 추가(14장 파일·512×512·용량, 꾸미기 액세서리 6·방 가구 8 카드 `<img>`와 naturalWidth 512, 상점 꾸미기·옷장 카드 `<img>`, 가방 차림 썸네일, 기존 초상 합성 유지, 캐시 목록, 390×844·320×568 넘침 0·콘솔 오류 0).
- 버전 `0.7.1`, 캐시 `noah-maker-v0.7.1-1`. 세이브 형식(SAVE_VERSION 4)과 게임 규칙은 그대로다.

## v0.7.0 변경점 (모험의 길 미니 던전 · 마법사 로브 모자 액세서리 보정)

### 1. 모험의 길 · 잊혀진 지하 유적 (3층 미니 던전)

- **입구**: 「모험의 길」 지역 화면에 유적 카드가 생겼다. 입장료 15 G · 피로 +12 · 스트레스 +4, **한 주에 한 번**. 3층 구성은 탐험마다 조금씩 달라진다(전투→보물→보스 / 전투→함정→보스 / 보물→전투→보스 / 전투→전투→보스).
- **노아의 기운(체력)**: `58 + 체력 × 0.62`(최대 120). 층을 넘을 때마다 8까지 회복하고, 0이 되면 유적에서 쫓겨난다(피로 +10·스트레스 +8).
- **바로 보이는 결과**: 버튼을 누르면 방금 일어난 일 2줄이 사건 설명 아래에 색으로 표시되고(피해·골드·획득), 아래쪽 기록에는 최근 6줄이 남는다.
- **전투(선택형 턴제)**: 「힘껏 벤다」(체력 · 명중 84% · 큰 피해) · 「견디며 반격」(자신감 · 명중 94% · 받는 피해 45%) · 「주문을 건다」(지능 · 명중 70% · 가장 큰 피해, 실패하면 1.35배로 맞는다). 명중률은 능력치에 따라 35~97%로 움직이고, 적 hp·공격력은 층마다 오른다. 3층 보스 「수호 골렘」은 3턴마다 돌조각을 쏟아 내 1.5배 피해를 준다.
- **보물상자**: 바로 열기(35% 함정) · 천천히 살펴보기(지능 판정) · 지나치기. **함정**: 뛰어넘기(체력) · 벽의 표시 읽기(지능) · 돌아가기(안전, 피로 +4). 판정 성공 확률은 화면에 `체력 66 · 성공 88%`처럼 미리 보인다.
- **보상**: 층을 깰 때마다 12~26 G, 보스를 이기면 60~80 G · 평판 +1 · 체력·자신감 +1.5 · 행복도 +8 · 기념품 「유적의 달 조각」. 첫 정복은 추억 앨범에 기록된다. 패배해도 그때까지 주운 골드는 남는다.
- **저장**: 탐험 상태가 `world.dungeon.run`에 남아 앱을 닫았다 열어도 이어서 할 수 있고, 한 주에 한 번 규칙은 `world.dungeon.week`로 센다(SAVE_VERSION 4 유지, migrate에서 기본값 보충).
- **새 그림 2장**: `assets/world/ruin_hall.jpg`(무너진 회랑)와 `ruin_altar.jpg`(봉인된 제단, 800×450). 층에 따라 배경이 바뀐다. 그 외에는 기존 배경과 SVG(적 5종 아이콘)로 처리했다.

### 2. 마법사 로브 — 큰 모자 위 액세서리 보정

- 마법사 로브 초상은 챙 넓은 뾰족모자를 쓰고 있어, 머리 기준 배치로는 베레모·리본·고양이 귀·화관·헤드셋·티아라가 **모자와 겹치거나 얼굴을 가렸다**. 로브 초상일 때만 쓰는 전용 배치 `ROBE_ACC`(프레임 % 기준 left/top/box/rot)를 만들어 액세서리를 **모자 위에 얹었다** — 베레모는 챙 왼쪽 경사, 리본은 챙 앞, 고양이 귀는 모자 꼭대기, 화관은 챙 둘레, 헤드셋은 모자 위로 밴드를 걸고 귀 옆에 컵, 티아라는 챙 앞. 다른 옷·표정 초상의 배치는 그대로다.

- 테스트: `tests/test_noah_v07.py` 추가(던전 데이터·전투/보물/함정 판정·보상·주간 제한·이어하기·저장 복원·로브 액세서리 6종 배치·390×844/320×568 넘침 0).
- 버전 `0.7.0`, 캐시 `noah-maker-v0.7.0-1`. 세이브 형식(SAVE_VERSION 4)과 기존 게임 규칙은 그대로다.

## v0.6.2 변경점 (결말 15종 전용 일러스트)

- **결말 15종 전용 일러스트**: 그동안 결말 화면·도감·결말 선택 카드에는 다른 화면에서 쓰던 그림(지역 배경·의상 초상·표정 초상)을 그대로 재사용했다. 이제 정규 13종 + 숨김 2종 각각에 그 결말만을 위한 일러스트가 있다 — 별의 수호자(별을 세는 밤의 부두) · 세계의 방랑자(갈림길의 여행자) · 아이돌(무대 조명과 응원봉) · 공주(왕궁 홀의 드레스) · 음악가(햇살 드는 피아노 방) · 마법사(마법진과 별 지팡이) · 학자(도서관의 책) · 기사(성문 앞의 검) · 화가(이젤과 팔레트) · 요리사(따뜻한 빵 부엌) · 왕실 외교관(한복 차림의 협상 탁자) · 대상인(시장 좌판) · 치유사(병상 곁의 차 한 잔) · 플로리스트(꽃가게의 꽃다발) · 평범하지만 행복한 삶(아침 창가의 고양이와 머그잔). `images` CLI로 15장을 만들고 640×640 JPEG(장당 87~128 KB, 합 1.6 MB)로 줄여 `assets/ending/{id}.jpg`에 넣었다. 노아의 긴 갈색 웨이브 머리·보라 눈과 파스텔 톤은 기존 아트와 맞췄다.
- **연결**: 결말 데이터에 `art` 필드를 더하고, 결말 화면(`#ending-body`)·결말 도감 카드·결말 선택 카드·졸업 추억 앨범 카드가 `art || body`를 쓴다. 기존 `body` 값은 남겨 두어 되돌리기 쉽고 저장 데이터와도 충돌하지 않는다.
- **결말 화면 연출**: 일러스트를 46vw/190px에서 56vw/232px로 키우고, 흰 사진 프레임·은은한 보랏빛 글로우·0.7초 페이드 인을 붙였다. 결말 화면 배경(`.ending-bg`)도 그 결말의 일러스트를 흐리게 깔아 결말마다 분위기가 달라진다(`prefers-reduced-motion`에서는 애니메이션 없음).
- 테스트: `tests/test_noah_v062.py` 추가(15장 파일·640×640·`art` 연결·도감/결말 화면/앨범 이미지 경로·캐시 목록·390×844·320×568 넘침 0·콘솔 오류 0).
- 버전 `0.6.2`, 캐시 `noah-maker-v0.6.2-1`. 세이브 형식(SAVE_VERSION 4)과 게임 규칙은 그대로다.

## v0.6.1 변경점 (초상 액세서리와 홈 꾸미기 버튼 손질)

- **홈 꾸미기 버튼의 두 줄 표시**: `파티 드레스 · …`처럼 한 줄로 잘려 안 보이던 의상·액세서리 이름을 의상과 액세서리 두 줄로 나눠 말줄임 없이 보여 준다. 390·320 모두 가로 넘침과 말줄임이 없다(버튼 높이만 내용에 맞게 늘어난다).
- **헤드셋 겹침 해소**: 표정 초상 8장에는 원화에 보라색 헤드폰이 그려져 있어 헤드셋 SVG가 겹쳐 보였다. 헤드셋을 원화 헤드폰과 같은 라벤더 색으로 다시 그리고, 얼굴 클로즈업에서는 원화 헤드폰을 덮는 크기(프레임 폭 96%)로 얹어 하나의 헤드폰처럼 보이게 했다. 옷 초상에서는 머리 폭에 맞춰 밴드가 정수리에 오도록 위치를 고쳤다(이전에는 머리 위로 떠 있었다).
- **클로즈업 모자 잘림 해소**: 얼굴 클로즈업 초상은 정수리가 프레임 위로 잘려 있어 베레모·고양이 귀·티아라의 윗부분이 잘렸다. 클로즈업용 배치를 `ACC_FACE`(프레임 % 기준 `box`·`top`)로 분리해 여섯 액세서리가 모두 프레임 안에 들어오게 줄이고 내렸다. 잠자는 자세처럼 정수리가 내려온 초상은 `PORTRAIT_ANCHOR`의 정수리 값만큼 같이 내린다. 베레모 SVG는 작은 크기에서도 형태가 읽히도록 진한 색과 챙·장식으로 다시 그렸다.
- 고양이 귀 SVG의 문자열 연결 실수(`'…' + + '…'`)로 안쪽 귀가 빠지고 `NaN`이 섞이던 것을 바로잡았다.
- 버전 `0.6.1`, 캐시 `noah-maker-v0.6.1-1`. 세이브 형식(SAVE_VERSION 4)과 게임 규칙은 그대로다.

## v0.6.0 변경점 (새 지역 2곳 · 새 NPC 2명 · 전국 대회 3종)

- **새 지역 2곳** — 「등대 마을」(파도와 등대가 잠든 포구, 감성 26 열림, 외출 35 G)과 「별빛 언덕」(밤하늘을 읽는 천문대, 지능 34·감성 30 열림, 외출 40 G). 전용 배경 일러스트 `assets/world/beacon.jpg`·`hill.jpg`(800×450)를 새로 그렸고, 왕국 지도 핀은 390×844·320×568 모두에서 기존 7개와 겹치지 않는다. 지역마다 능력치·기분 보너스와 전용 랜덤 이벤트 3종씩(총 6종, 랜덤 이벤트 30종)이 붙는다.
- **새 NPC 2명** — 등대지기 **해나**(`npc_haena.jpg`)와 별빛 천문대 지기 **하람**(`npc_haram.jpg`). 좋아하는 선물·싫어하는 선물, 대화 5줄, 호감도 30·60·90 3단계 이야기(선택지 2개씩)를 갖췄고, v0.5.0의 「그 지역에 다녀온 뒤 2주 안에만 대화·선물」 규칙을 그대로 따른다. 인연 후기 후보·문구도 9명으로 늘었다.
- **전국 대회 3종** — 축제와 별개로 2·3년차에 한 번씩 열린다: **전국 연극제**(2년차 4월 2주 · 감성·매력 · 35/35) · **전국 발명 대회**(2년차 10월 2주 · 지능·창의력 · 40/35) · **전국 무용 대회**(3년차 5월 2주 · 매력·체력 · 40/35). 참가비 20 G, 일정 1칸을 쓰며, 축제 미니게임 엔진 3종(타이밍·룬 기억·리듬)을 그대로 재사용한다. 점수 = 관련 능력치 평균 60% + 미니게임 40%, 경쟁자 2명과 비교해 1~3위를 가린다. 1위는 상금 60~65 G·평판 +3·전용 황금 트로피(가방 기념품)와 노아 대사·추억 앨범 기록, 2위는 30~35 G·평판 +1, 3위는 15 G. 세 대회 1위 상금 합계 190 G로 과하지 않게 잡았다.
- **일정 화면의 「이번 주 대회」 배너** — 대회 주간이면 홈과 일정 화면 맨 위에 「이번 주 대회」 배너가 뜨고, 누르면 대회 화면으로 간다. 대회 결과는 `world.tournament`에 남아 저장·불러오기에서 유지된다(SAVE_VERSION 4 유지, migrate에서 기본값 보충). 꿈 보드·엔딩 15종 조건은 건드리지 않았다.
- 테스트: `tests/test_noah_v06.py` 추가(지역 2·NPC 2·대회 3·마이그레이션·지도 핀 겹침 0·대회 UI 흐름). 기존 6종 테스트는 9곳·9명·버전 0.6.0에 맞춰 갱신.
- 버전 `0.6.0`, 캐시 `noah-maker-v0.6.0-1`. 새 그림은 images CLI로 4장(지역 배경 2·NPC 초상 2)만 만들고 나머지는 기존 에셋·CSS·WebAudio를 재사용했다.

## 실행

정적 파일이므로 아무 웹서버로 열면 된다.

```bash
cd /workspace/noah-maker
python3 -m http.server 8080
# 브라우저에서 http://localhost:8080
```

> `file://`로 직접 열면 Service Worker(오프라인)만 동작하지 않고 나머지는 정상 실행된다.
> 폰에서 쓰려면 홈 화면에 추가(설치)하면 세로 화면 앱처럼 열린다.

## v0.5.2 변경점 (액세서리 합성 · 계절·장면 음악과 연출)

- **액세서리를 노아 초상 위에 직접 입힌다**: v0.4.1까지 액세서리는 초상 옆 26px 배지로만 보였다. 이제 꾸미기에서 장착한 6종(베레모·새틴 리본·고양이 귀·꽃 화관·헤드셋·티아라)이 홈 초상과 꾸미기 미리보기의 **머리 위에 SVG로 합성**된다. 초상 그림 14장(표정 8·의상 6)의 머리 중심·정수리·머리 폭을 각각 재서 `js/ui.js`의 `PORTRAIT_ANCHOR`에 두었고, 표정·의상이 바뀌어도 같은 머리 위치에 얹힌다. 얼굴 클로즈업 초상은 정수리가 프레임에 잘려 있어 `fb`(아랫선 %)로 따로 맞췄다. 포인터 이벤트는 없고, 초상 프레임 밖으로 나가지 않게 레이어에서 잘린다. 기존 26px 배지는 그대로 남겨 어느 액세서리인지 한눈에 보이게 했다.
- **계절 BGM 4종 + 장면 BGM 3종**: 전부 Web Audio로 코드에서 합성한다(새 오디오 파일 없음). 홈은 계절마다 곡이 바뀌고(봄의 방·여름의 마당·가을의 창가·겨울의 등불), 지도·지역은 `마을 산책`, 축제는 `축제의 밤`, 엔딩은 `졸업의 노래`가 흐른다. 곡마다 8마디(화음 8개) 루프에 5음계 선율·화음 진행·아르페지오 패턴·템포·저역 통과 필터가 다르고, 장면이 바뀔 때 0.32초 페이드아웃 → 0.45초 페이드인으로 이어진다. 설정 소리 카드에 `지금 배경음악` 표시를 붙였다. 볼륨 슬라이더(배경음악·효과음)는 기존 것을 그대로 쓴다.
- **계절 입자 연출**: 홈 히어로 안에서만 봄 꽃잎·여름 반딧불·가을 나뭇잎·겨울 눈이 흐른다(14개 입자, transform/opacity만 사용). `prefers-reduced-motion`에서는 입자·화면 페이드·액세서리 페이드가 모두 꺼진다.
- **장면 전환**: 화면이 바뀔 때 0.22초 페이드, 축제 진입은 주황·분홍 오버레이, 엔딩 진입은 크림·보라 오버레이가 한 번 번졌다 사라진다.
- 세이브 형식(SAVE_VERSION 4)은 그대로. 버전 `0.5.2`, 캐시 `noah-maker-v0.5.2-1`.

## v0.5.1 변경점 (레퍼런스에서 가져온 재미 요소 4가지)

- **꿈 보드**: 홈의 `꿈 보드`·능력치 화면의 버튼에서 연다. 결말 15종의 조건 달성률(%)을 막대로 보여 주고, 가까운 3종은 `아이돌 82% · 평판 12까지 3`처럼 **부족한 항목을 한 줄로** 알려 준다. 조건·경로 데이터는 결말 도감과 같은 것을 쓴다.
- **노아의 제안과 설득**: 1·2·3년차 중간(26·74·122주)에 노아가 스스로 일정을 제안한다(음악 레슨·예절 수업·요리 교실). 홈 카드에서 `수락`하면 그 주에 그 일정이 실행되고 친밀도 +1.5·행복 +2·스트레스 -3, `설득하기`하면 주를 쓰지 않고 자신감 +1·친밀도 +0.3·스트레스 +2와 짧은 대사가 남는다. 조건이 잠긴 활동이면 자동으로 대체 활동을 제안한다.
- **졸업 편지**: 엔딩 화면에 노아가 보호자에게 쓰는 편지(5군데 — 무대·배움·지킴·길 위·우리 집, 각 3문장)가 붙는다. 졸업할 때 추억 앨범에도 `졸업 편지`로 남아 다시 볼 수 있다.
- **인연 후기**: 엔딩 화면 끝에 가장 호감도가 높은 NPC 1명의 이름·호감도·후기(7명 각각 문구)가 붙고, 앨범에 `마지막까지 곁에 있던 사람`으로 남는다.
- 세이브 형식(SAVE_VERSION 4)은 그대로. `flags.proposals`·`world.visitWeek`는 migrate에서 보충한다. 버전 `0.5.1`, 캐시 `noah-maker-v0.5.1-1`.

## v0.5.0 변경점 (밸런스·디테일 손질)

- **설명 펼치기**: 꾸미기(옷·액세서리·가구)와 상점 카드에서 두 줄로 잘리던 설명에 `더보기` 버튼을 붙였다. 잘린 카드에만 나타나고 눌러서 `접기`로 되돌린다. 390에서 의상 4/7, 320에서 여러 장이 이제 전부 읽힌다.
- **320 지도 핀 겹침 0**: 좁은 화면(지도 폭 336px 미만)에서만 마을 광장·달빛 호수·속삭임 숲·왕궁 핀을 세로로 살짝 벌려 라벨 겹침을 없앴다. 390 배치는 그대로다.
- **엔딩 조건 손질**: 치유사 도덕성 55→50, 음악가 감성 56→52, 아이돌 매력 70→65·평판 10→12, 기사 체력 42→46·자신감 60→64, 공주 평판 6→8, 대상인 평판 8→10, 왕실 외교관 평판 12→14. 목표 도달 주 수 편차가 30~119주에서 줄었다.
- **조건 경로 안내**: 결말 도감·결말 선택 화면의 잠긴 카드에 `→ 예절 수업(감성 15 열림) → 도덕성`처럼 실제로 밟는 경로 한 줄을 붙였다.
- **평판 재분배**: 알바 성공 +1은 그대로 두되 **알바로 쌓을 수 있는 평판은 12까지**. 그 위는 축제·무대에서만 오른다(능력치 화면에 `평판 12 (알바 한도 · 축제에서 더)` 표시). 75회 시뮬 전부 30/30이던 현상이 사라지고 결말별 평판 요구가 의미를 갖는다.
- **알바 보수·피로 조정**: 알바 8종 보수 약 +25%(카페 90→112 · 꽃집 72→90 · 도서관 68→85 · 식당 105→131 · 의상점 88→110 · 농장 82→102 · 마법상점 130→162 · 왕궁 160→200 G), 피로 -2. 3년 생활비 2,880 G를 버는 데 드는 알바 주 수가 줄고 교육·외출·축제에 쓸 주가 늘었다.
- **NPC 관계를 지역 외출과 연결**: 그 지역에 다녀온 뒤 **2주 안에만** 이야기·선물이 된다(지역 화면에 남은 주 표시). 다시 다녀올 때 호감도도 +2.0으로 더 오른다. 한 번 만나면 매주 공짜로 대화하던 경로가 없어졌다.
- **테스트 취약점 수정**: `test_noah_v03.py`의 외출 비용 검사가 랜덤 이벤트 금액(동전·세일)을 결과의 이벤트 값에서 읽어 보정하도록 고쳐 1회 실패(flaky)를 없앴다.

## v0.4.1 변경점 (홈 배지 겹침 수정)

- 홈 화면 히어로 오른쪽 위의 **기분 배지(`평온해요`/`아주 행복해요`)와 방 가구 소품 배지 4개가 겹치던 문제**를 고쳤다. 가구 배지 줄을 기분 배지 바로 아래(`top: 44px; right: 12px`)로 내려 390×844·320×568 모두에서 겹침이 0이다.
- 기능·아트 변경 없음. 버전 `0.4.1`, Service Worker 캐시 `noah-maker-v0.4.1-1`.

## v0.4 변경점 (꾸미기 · 엔딩 15종 · 도감 · 추억 앨범 · 2회차)

### 1. 꾸미기 — 입은 옷이 홈 화면에 바로 보인다

- **의상 7벌**: 기본 원피스(처음부터) · 교복 150 G · 파티 드레스 180 G · 고운 한복 200 G · 마법사 로브 220 G · 모험가 망토 240 G · 무대 의상 280 G.
  기본 원피스는 기존 표정 초상 8종을 그대로 쓰고, 나머지 6벌은 전용 초상(`assets/outfit/wear_*.jpg`, 384×384, 26~30 KB)으로 그렸다.
- **액세서리 6종**: 베레모 50 · 새틴 리본 60 · 고양이 귀 70 · 꽃 화관 80 · 음악 헤드폰 90 · 별빛 티아라 150 G. 하나만 착용한다.
- **방 가구**: 기존 꾸미기 8종을 **4칸 슬롯**에 골라 놓는다(같은 물건은 1개).
- **홈 화면 즉시 반영** — 옷을 갈아입히면 초상이 그 옷으로 바뀌고(3.5초 호흡·눈 깜빡임·반짝이 연출 유지), 액세서리는 초상 오른쪽 아래 배지로, 가구는 방 위쪽 소품 배지 4개로 뜬다. 노아·말풍선을 가리지 않는다.
- **꾸미기 화면** — 홈 「꾸미기」 · 가방 「바꾸기」 · 상점 「옷장」 탭에서 들어간다. 의상/액세서리/방 가구 3탭, 지금 차림 미리보기와 매주 효과 표시. 사지 않은 것은 가격과 함께 잠금 표시.
- 장착한 옷·액세서리와 방에 놓은 가구만 **매주 효과**가 붙는다(예: 파티 드레스 매주 매력 +0.3).

### 2. 엔딩 15종 + 직접 선택

정규 13종 + 숨겨진 2종. 3년차 12월 4주(144주) 졸업 때 **조건을 채운 결말이 카드로 나열되고, 플레이어가 하나를 골라** 마지막 장을 정한다. 「평범하지만 행복한 삶」은 언제나 고를 수 있다.

| # | 결말 | 조건 | 구분 |
| --- | --- | --- | --- |
| 1 | 별의 수호자 | 한 사람과 호감도 90 · 친밀도 65 · 지능 40 · 감성 40 | 숨김 |
| 2 | 세계의 방랑자 | 지역 외출 20번 · 체력 55 · 자신감 55 · 축제 3회 | 숨김 |
| 3 | 아이돌 | 매력 70 · 사교성 55 · 평판 10 | 정규 |
| 4 | 공주 | 매력 55 · 친밀도 45 · 행복도 52 · 평판 6 | 정규 |
| 5 | 음악가 | 감성 56 · 창의력 45 | 정규 |
| 6 | 마법사 | 지능 52 · 창의력 30 | 정규 |
| 7 | 학자 | 지능 52 · 도덕성 32 | 정규 |
| 8 | 기사 | 체력 42 · 자신감 60 | 정규 |
| 9 | 화가 | 창의력 42 · 감성 42 | 정규 |
| 10 | 요리사 | 창의력 45 · 사교성 45 · 체력 36 | 정규 |
| 11 | 왕실 외교관 | 사교성 62 · 도덕성 45 · 평판 12 | 정규 |
| 12 | 대상인 | 사교성 60 · 평판 8 | 정규 |
| 13 | 치유사 | 도덕성 55 · 친밀도 50 | 정규 |
| 14 | 플로리스트 | 감성 45 · 매력 45 | 정규 |
| 15 | 평범하지만 행복한 삶 | 언제나 | 정규 |

> ※ 위 표의 조건 수치는 v0.4 당시 값이다. 이후 밸런스 손질로 바뀐 현재 수치(예: 별의 수호자 한 사람 호감도 70·친밀도 55·지능 30·감성 30, 기사 체력 52·자신감 70, 아이돌 매력 65·사교성 55·평판 12)는 `js/data.js`의 `ENDING_LIST`와 위 v0.9.9 절의 「15종 도달 표」를 따른다.

### 3. 엔딩 도감 · 추억 앨범 · 2회차 계승 (영구 보관)

- **영구 보관 키 `noah_maker_archive_v1`** — 새 게임·초기화를 해도 도감·앨범·클리어 횟수는 남는다. 설정의 「도감·앨범까지 전부 초기화」로만 지워진다.
- **엔딩 도감** — 15종 그리드. 해금 전에는 실루엣과 달성 힌트, 해금 뒤에는 달성 날짜·등급·달성 횟수. 숨겨진 결말은 따로 표시.
- **추억 앨범** — 축제 S/A 입상 · NPC 호감도 90 이야기 · 첫 외출 · 졸업 엔딩이 카드로 자동 기록된다.
- **2회차 계승(New Game+)** — 결말을 하나라도 해금하면 새 게임 화면에 「계승 보너스」가 뜬다. 소지금 +100 G(350 G 시작) · 성장 능력치 8종 +3 · 평판 +2.
- 타이틀 · 설정 · 홈(「엔딩 도감」 버튼) 어디서든 도감/앨범으로 들어간다.

### 4. 저장 형식 4 · 마이그레이션

- `SAVE_VERSION = 4`. v1·v2·v3 세이브와 JSON 가져오기를 그대로 읽고, `equipped: {outfit, acc, furniture: []}` · `album` · `plus` 기본값을 채운다. 예전 세이브가 이미 사 둔 방 꾸미기는 빈 슬롯에 자동으로 놓인다.
- 테스트: `tests/test_noah_v04.py` 추가. 기존 3개 테스트는 0.4.0 리터럴과 새 졸업 흐름(결말 선택)에 맞춰 갱신.

## v0.3.1 변경점 (아트·연출·축제 미니게임)

- **새 일러스트 14장** — 지역 배경 7곳(`assets/world/plaza·market·forest·lake·school·palace·path.jpg`, 800×450)과 NPC 초상 7명(`npc_ria·npc_sera·npc_haru·npc_luka·npc_mir·npc_arin·npc_kail.jpg`, 384×384)을 따뜻한 파스텔 판타지 2D 애니메이션풍으로 새로 그려 교체했다. (기존 `world.jpg` 크롭 → 전용 일러스트)
- **홈 살아 움직이는 연출** — 노아 초상 3.5초 호흡(scale/translateY), 주기적 눈 깜빡임 오버레이, 반짝이 파티클, 말풍선 7초 주기 팝, 기분(happy/neutral/sad/tired)·친밀도(low/mid/high)·계절에 따라 달라지는 배경 분위기(오라·파티클 색·베일). `prefers-reduced-motion`에서는 모션이 꺼진다.
- **축제 4종 미니게임이 각각 다르다** — 봄: 꽃잎 타이밍 3회(회를 거듭할수록 구간이 좁아짐) / 여름: 도·미·솔 3레인으로 내려오는 음표 7개 리듬 터치(Web Audio 음계 재생) / 가을: 불을 눌러 중불 구간을 유지한 뒤 썰기→볶기→플레이팅 타이밍 손질 / 겨울: 순서대로 빛나는 룬 4개를 기억해 그대로 누르기.
- 모든 미니게임은 0~100점 → 기존 `participateFestival(state, festId, accuracy)` 판정(능력치 60% + 미니게임 40%) → S~D 등급·보상·기념품으로 연결된다.
- 테스트: `tests/test_noah_v031.py` 추가(일러스트·홈 연출·미니게임 4종 실제 플레이·버전/캐시).

## v0.3에서 실제로 되는 것

| 영역 | 내용 |
| --- | --- |
| 타이틀 | 로고, 새 게임 / 이어하기 / 설정, 파스텔 톤 |
| 새 게임 | 이름 입력(기본 `노아`, 최대 8자), 3년 시작 |
| 메인 | 방 배경, 표정이 바뀌는 초상화(호흡·눈 깜빡임·반짝이·기분별 분위기 연출), 년/월/주, 소지금, 피로·스트레스·행복 게이지, 능력치 요약, 이번 달 진행, 병명 표시 |
| 일정 | 1주=1턴. **교육 9종**(학문·음악·미술·무용·요리·예절·마법·검술·체육), **아르바이트 10종**(카페·꽃집·도서관·식당·의상점·농장·마법 상점·왕궁 보조·약초원·등대지기), 휴식·외출·병원 |
| 해금 | 능력치·평판·년차 조건을 채우면 카드가 열린다. 잠긴 카드는 필요한 조건을 카드에 그대로 보여 준다 |
| 결과 | 성공/실패, 능력치 증감, 소지금, 피로·스트레스, 랜덤 이벤트 10종, 병 발생/완치 안내, 월 진행 |
| 월간 결산 | 4주마다 생활비(65 G, 해마다 +15) 차감, 성장 요약, S~D 등급과 평가 |
| 능력치 | 12종(지능·체력·감성·창의력·매력·도덕성·사교성·자신감·행복도·친밀도·피로도·스트레스) 막대·수치 + 평판·병력·꾸미기 수 표시 |
| 경제 | 교육비·생활비·알바 수입, **상점 아이템 32종**(기념품 4종 제외), 돈이 모자라면 선택 불가 안내 |
| 상점 | 소모품·약 6종 / 선물 5종 / 꾸미기 8종 / **옷장(의상 7·액세서리 6)**. 소모품은 가방에서 사용, 선물은 교감에서 사용, 꾸미기·의상·액세서리는 입거나 놓으면 매주 효과 |
| 꾸미기 | **의상을 갈아입히면 홈 초상이 바뀐다.** 액세서리 1개 착용, 방 가구 4칸 배치 → 홈 화면 소품 배지 |
| 건강 | 피로 80↑ 성공률 저하, 100이면 다음 주 자동 휴식, 스트레스 100이면 병원비(60 G). **질병 4종**(감기·몸살·위염·탈진)과 병원·약·휴식 치료 |
| 교감 | **대화·칭찬·상담·선물** 4종. 대화·칭찬·상담은 각각 주 1회, 선물은 가방 아이템 사용. 기분·친밀도에 따라 대사가 달라진다 |
| 지도·외출 | **지역 7곳**(마을 광장·꽃시장·속삭임 숲·달빛 호수·마법학교·왕궁·모험의 길). 지역마다 해금 조건(능력치·평판)과 외출 효과가 다르고, 외출은 그 주의 휴식·외출 칸 1칸을 쓴다 |
| 사람 | 지역마다 NPC 1명씩 **7명**(리아·세라·하루·루카·미르·아린·카일). 대화 5종(주 1회), 선물 반응(좋아함·보통·싫어함), **호감도 30·60·90 3단계 이야기**와 선택지 |
| 랜덤 이벤트 | 턴마다 34% 확률로 **33종**의 선택지 이벤트(2~3개 선택). 결과가 능력치·소지금·스트레스·호감도에 반영되고, 최근 8개는 다시 나오지 않는다. 지역 전용 이벤트 7종 포함. **주말 이벤트 6종**은 마을 이벤트가 없던 주에 30% 확률로 홈 카드로 열린다 |
| 축제 | **4종**(봄꽃 축제 3월 2주 · 여름 음악회 6월 2주 · 가을 요리 대회 9월 2주 · 겨울 마법 경연 12월 2주). 각각 다른 미니게임(꽃잎 타이밍 · 음표 리듬 터치 · 불 조절 요리 · 룬 기억) + 능력치 판정으로 S~D 등급, 보상은 소지금·평판·기념품. 불참해도 진행에 지장 없음 |
| 속마음 | 노아가 부모(플레이어)를 어떻게 보는지 1~2줄. 기분·친밀도·최근 활동에 따라 매주 달라진다 |
| 엔딩 | 졸업 때 조건을 채운 **엔딩 15종**(정규 13 + 숨김 2) 중 직접 선택 → 전용 카드·능력치 요약 |
| 도감·앨범 | 엔딩 도감 15종(실루엣·힌트·달성일·등급) + 추억 앨범(축제 입상·NPC 90 이야기·첫 외출·졸업). 새 게임을 해도 유지 |
| 저장 | 매주 자동 저장(localStorage), 수동 슬롯 3개(요약·저장·불러오기·삭제), JSON 내보내기/가져오기, **저장 형식 4**(v1·v2·v3 세이브 자동 마이그레이션), **2회차 계승** |
| 설정 | BGM·효과음 볼륨, 진동, 데이터 초기화(도감 유지 / 전부 초기화 두 가지) |
| 사운드 | Web Audio 합성 BGM 1곡(잔잔한 루프) + 효과음 5종 + 축제 음계(도·미·솔·룬·히트/미스) |
| 오프라인 | Service Worker 캐시로 비행기 모드에서도 재실행 |

### 교육 9종

| 교육 | 비용 | 오르는 능력치 | 피로/스트레스 | 성공률 | 해금 |
| --- | --- | --- | --- | --- | --- |
| 학문 공부 | 30 G | 지능 2.6 · 도덕성 0.7 | +16 / +8 | 93% | 처음부터 |
| 음악 레슨 | 35 G | 감성 2.4 · 매력 1.0 | +14 / +6 | 90% | 처음부터 |
| 미술 교실 | 35 G | 창의력 2.4 · 감성 0.9 | +15 / +7 | 90% | 처음부터 |
| 체육 활동 | 25 G | 체력 2.6 · 자신감 1.1 | +18 / -4 | 94% | 처음부터 |
| 무용 교실 | 40 G | 매력 2.2 · 체력 0.9 · 감성 0.6 | +17 / +7 | 88% | 체력 20 |
| 요리 교실 | 32 G | 창의력 1.3 · 사교성 1.0 · 체력 0.7 | +15 / +6 | 91% | 처음부터 |
| 예절 수업 | 38 G | 도덕성 1.8 · 매력 1.2 · 자신감 0.5 | +10 / +8 | 92% | 감성 15 |
| 마법 수업 | 55 G | 지능 2.0 · 창의력 1.6 · 감성 0.6 | +20 / +12 | 78% | 지능 30 |
| 검술 훈련 | 45 G | 체력 2.2 · 자신감 1.4 | +20 / +9 | 82% | 체력 30 |

### 아르바이트 8종

| 아르바이트 | 보수 | 오르는 능력치 | 피로/스트레스 | 성공률 | 해금 |
| --- | --- | --- | --- | --- | --- |
| 카페 알바 | 90 G | 사교성 1.6 · 체력 0.7 | +18 / +9 | 90% | 처음부터 |
| 꽃집 알바 | 72 G | 매력 1.5 · 감성 0.8 | +16 / +6 | 92% | 처음부터 |
| 도서관 정리 | 68 G | 지능 1.4 · 도덕성 0.6 | +12 / +5 | 93% | 지능 25 |
| 식당 도우미 | 105 G | 체력 1.2 · 사교성 1.0 | +24 / +12 | 85% | 체력 25 |
| 의상점 점원 | 88 G | 매력 1.4 · 사교성 0.9 | +16 / +7 | 89% | 매력 30 |
| 농장 일손 | 82 G | 체력 1.8 · 도덕성 0.5 | +26 / +8 | 88% | 체력 35 |
| 마법 상점 | 130 G | 지능 1.2 · 감성 1.0 · 창의력 0.6 | +18 / +10 | 80% | 지능 40 · 감성 30 |
| 왕궁 보조 | 160 G | 사교성 1.2 · 도덕성 1.0 · 자신감 0.8 | +20 / +14 | 76% | 도덕성 40 · 사교성 35 · 평판 10 · 2년차 |

- 알바에 성공할 때마다 **평판 +1**(최대 30). 평판은 왕궁 보조 해금과 능력치 화면에 쓰인다.
- 실패하면 보수는 45%만 들어온다. 성공률은 피로·스트레스·병·자신감·행복도에 따라 달라진다.

### 상점 아이템 (기념품 4종 제외 32종)

| 분류 | 아이템 | 가격 | 효과 |
| --- | --- | --- | --- |
| 소모품 | 도시락 / 홍차 / 비타민 / 마음의 약 | 25 / 20 / 35 / 60 G | 행복·피로·스트레스 회복 |
| 약 | 감기약 / 만능 약 | 40 / 85 G | 감기 치료 / 모든 병 치료 |
| 선물 | 편지지·꽃다발·머리핀·음악 앨범·별빛 목걸이 | 30~120 G | 친밀도 +4~14, 행복·매력·감성 |
| 꾸미기 | 러그·조명·화분·책장·커튼·화장대·피아노·책상 | 65~300 G | 매주 행복/스트레스/피로/능력치 소량 |
| 의상 | 기본 원피스·교복·파티 드레스·고운 한복·마법사 로브·모험가 망토·무대 의상 | 0~280 G | 홈 초상이 바뀜 + 장착 중 매주 능력치 소량 |
| 액세서리 | 베레모·새틴 리본·고양이 귀·꽃 화관·음악 헤드폰·별빛 티아라 | 50~150 G | 초상 배지 + 착용 중 매주 효과 |

- 방 가구는 4칸 슬롯에 놓은 것만 **매주** 효과가 붙는다(같은 아이템은 1개).
- 의상·액세서리·가구는 한 번 사면 보유하고, 꾸미기 화면에서 언제든 바꾼다.
- 선물은 가방에서 바로 쓰지 못하고 교감 > 선물하기(또는 지역 NPC 선물)에서 건넨다.

### 질병 4종

| 병 | 걸리는 조건 | 지속 | 효과 |
| --- | --- | --- | --- |
| 감기 | 피로 80↑ 또는 스트레스 65↑에서 확률 | 2주 | 성공률 -12%, 매주 피로 +2·행복 -2 |
| 몸살 | 피로 80↑ 중심 | 2주 | 성공률 -18%, 힘쓰는 일(체육·무용·검술·식당·농장) 불가 |
| 위염 | 스트레스 80↑ 중심 | 2주 | 성공률 -15%, 매주 피로 +2·행복 -3 |
| 탈진 | 스트레스 95 이상(확정) 또는 심한 피로 | 3주 | 성공률 -30%, 힘쓰는 일 불가, 매주 행복 -5 |

- 피로·스트레스가 높을수록 발병 확률이 오른다(90↑ 22~30%, 80↑ 12~16%, 70/65↑ 5~6%).
- 치료: 병원 가기(50 G, 그 자리에서 완치) · 감기약/만능 약 · 휴식(회복 1주 단축) · 시간이 지나면 자연 회복.
- 스트레스 100의 응급 병원비(60 G) 규칙은 v0.1 그대로 남아 있다.

### 교감 4종

| 행동 | 제한 | 효과 |
| --- | --- | --- |
| 대화하기 | 주 1회, 무료 | 친밀도 +0.7~1.2, 행복 +1 |
| 칭찬하기 | 주 1회, 무료 | 자신감 +2, 행복 +2, 친밀도 +0.3 (많이 지쳤을 땐 다른 대사) |
| 고민 상담 | 주 1회, 친밀도 30 | 스트레스 -18, 행복 +3, 친밀도 +0.6 |
| 선물하기 | 아이템 소모 | 아이템별 친밀도·행복·능력치 |

- 대사는 기분(행복/보통/지침/슬픔) × 친밀도(낮음/중간/높음)에 따라 달라지고, 칭찬·상담·선물은 전용 대사 22줄을 쓴다.

## v0.4에서 아직 안 되는 것 (다음 단계)

- 의상·액세서리를 **초상 위에 겹쳐 그리는 방식**이 아니라, 옷마다 미리 그린 초상으로 갈아 끼우는 방식이다. 그래서 액세서리는 초상에 직접 얹히지 않고 오른쪽 아래 배지로만 보인다.
- 방 배치를 직접 드래그하는 편집(위치·회전), 가구별 홈 레이어 합성 → 이후.
- ~~장소별 BGM~~(v0.5.2) · ~~엔딩 전용 일러스트~~(v0.6.2) · 컷신은 아직.
- ~~세이브 슬롯 여러 개~~(v0.9.7 슬롯 3개), 클라우드 저장, ~~도감 공유 이미지~~(v0.9.6 결말 카드) → 이후.

## 폴더 구조

```
noah-maker/
├─ index.html
├─ manifest.webmanifest      PWA 설정
├─ sw.js                     오프라인 캐시 (noah-maker-v0.9.16-1)
├─ css/style.css
├─ js/
│  ├─ data.js                밸런스·능력치·교육 9·알바 8·아이템 32+기념품 4+트로피 3·의상 7·액세서리 6·질병 4·교감 대사·지역 9·NPC 9·이벤트 33·축제 4·전국 대회 3·엔딩 15·유적 5층
│  ├─ game.js                턴·해금·성공률·상점·질병·교감·결산·꾸미기·엔딩 15 판정/선택·외출·NPC 호감도·랜덤 이벤트·축제 판정 (DOM 비의존)
│  ├─ store.js               저장/불러오기·v4 마이그레이션·JSON·영구 보관(도감/앨범)
│  ├─ audio.js               Web Audio 합성 (계절 4 + 장면 3 BGM·효과음, 전부 코드 합성)
│  ├─ ui.js                  화면 렌더링 (일정·상점·교감·가방·질병·지도·지역·이벤트·축제·꾸미기·도감·결말 선택)
│  └─ app.js                 이벤트 연결·화면 흐름·디버그 훅
├─ assets/                   첨부 이미지에서 잘라 만든 게임 아트
│  ├─ face/                   표정 8종
│  ├─ card/                   교육·알바·휴식 카드 그림
│  ├─ char/                   타이틀 초상, 전신
│  ├─ room/                   방 4계절 + 기본 방
│  ├─ outfit/                 lineup·accessories·furniture 판 + wear_*.jpg 6벌 (384×384)
│  ├─ map/                    왕국 지도
│  ├─ world/                  지역 배경 9 · NPC 초상 9 (v0.3.1 14장 + v0.6 4장) + 유적 2장 (v0.7.0)
│  ├─ ending/                 결말 15종 전용 일러스트 (640×640, v0.6.2)
│  ├─ props/                  액세서리 6 · 방 가구 8 전용 일러스트 (512×512, v0.7.1)
│  └─ ui/                     앱 아이콘
└─ tests/
   ├─ test_noah.py            실제 플레이 흐름 테스트
   ├─ test_noah_v03.py        v0.3 세계 확장 테스트
   ├─ test_noah_v031.py       v0.3.1 아트·홈 연출·축제 미니게임 4종 테스트
   ├─ test_noah_v04.py        v0.4 꾸미기·엔딩 15종·도감/앨범·2회차 테스트
   ├─ test_noah_v06.py        v0.6 새 지역·NPC·전국 대회 테스트
   ├─ test_noah_v062.py       v0.6.2 결말 15종 전용 일러스트 테스트
   ├─ test_noah_v07.py        v0.7.0 미니 던전 · 로브 모자 액세서리 테스트
   ├─ test_noah_v071.py       v0.7.1 액세서리·방 가구 전용 일러스트 14장 테스트
   ├─ test_noah_v072.py       v0.7.2 도감 상세·꿈 보드 바로가기·BGM 미리 듣기 테스트
   ├─ test_noah_v073.py       v0.7.3 2회차·인연 수첩·유적 보상 요약 테스트
   ├─ test_noah_v080.py       v0.8.0 일정 예상·유적 심층·홈 쓰다듬기 테스트
   ├─ test_noah_v093.py       v0.9.3 엔딩 15종 후일담 편지·도감 상세 탭·이번 3년의 기록 테스트
   ├─ test_noah_v094.py       v0.9.4 노아의 한 줄 일기·성장 기록장·연차/계절 필터 테스트
   ├─ test_noah_v095.py       v0.9.5 성장 그래프·주간 변화 리포트 테스트
   ├─ test_noah_v096.py       v0.9.6 결말 카드 1080×1440 PNG 저장·공유 테스트
   ├─ test_noah_v097.py       v0.9.7 세이브 슬롯 3개(요약·저장·불러오기·삭제) 테스트
   ├─ test_noah_v098.py       v0.9.8 꾸미기 프리셋(내 코디·내 방 가구) 테스트
   ├─ test_noah_v0912.py      v0.9.12 노아 메이커 도움말·마지막 전체 백업 기록 테스트
   ├─ test_noah_v0913.py      v0.9.13 NPC 생일 주·노아 생일 축하 테스트
   ├─ test_noah_v0914.py      v0.9.14 ✨ 추천 일정 테스트
   ├─ test_noah_v0915.py      v0.9.15 꾸미기·상점·가방 검색·필터 테스트
   ├─ test_noah_v0916.py      v0.9.16 도감 검색·달성 필터·엔딩 번호 테스트
   ├─ test_noah_v0921.py      v0.9.21 지난 일정 접어 보기·이번 주 축제 바로가기 테스트
   ├─ test_noah_v0922.py      v0.9.22 지난 일정 연차 전환 칩·연차 참가 요약 테스트
   ├─ test_noah_v0923.py      v0.9.23 지난 일정 참가 여부 필터·지금까지 연 참가 요약 테스트
   ├─ test_noah_v0924.py      v0.9.24 3년 회고·연차별 참가 배지 요약 테스트
   ├─ test_noah_v0925.py      v0.9.25 3년 회고→지난 일정 이동·결말 카드 참가 요약 테스트
   ├─ test_noah_v0926.py      v0.9.26 3년 회고 배지 이동·결말 연차별 요약 테스트
   ├─ test_noah_v0927.py      v0.9.27 지난 일정 종류별 필터·배지 연동·320 결말 줄바꿈 테스트
   ├─ test_noah_v099.py       v0.9.9 엔딩 15종 자동 도달 검증·밸런스 점검 테스트
   ├─ sim_noah_v099.py        v0.9.9 엔딩 15종 자동 도달 하네스(전략 15 × 시드 3)
   ├─ balance.py              36개월 밸런스 시뮬레이션(전략 5 × 시드 5)
   ├─ tour.py                 화면별 스크린샷
   ├─ make_screenshots.py     배포용 스크린샷(v0.1 + v0.2)
   └─ smoke.py                로드·콘솔 오류 확인
```

## 테스트

```bash
export PLAYWRIGHT_BROWSERS_PATH=/workspace/.pw-browsers
export LD_LIBRARY_PATH=/workspace/.libs/usr/lib/x86_64-linux-gnu

python3 tests/test_noah.py     # 실제 플레이 흐름
python3 tests/test_noah_v03.py # v0.3 세계 확장
python3 tests/test_noah_v031.py# v0.3.1 아트·연출·미니게임
python3 tests/test_noah_v04.py # v0.4 꾸미기·엔딩 15종·도감/앨범·2회차
python3 tests/test_noah_v062.py# v0.6.2 결말 15종 일러스트
python3 tests/test_noah_v07.py # v0.7.0 미니 던전 · 로브 액세서리
python3 tests/test_noah_v071.py# v0.7.1 액세서리·방 가구 일러스트
python3 tests/test_noah_v072.py# v0.7.2 도감 상세·꿈 보드·BGM 미리 듣기
python3 tests/test_noah_v073.py# v0.7.3 2회차·인연 수첩·유적 보상 요약
python3 tests/test_noah_v080.py# v0.8.0 일정 예상·유적 심층·홈 쓰다듬기
python3 tests/test_noah_v093.py# v0.9.3 엔딩 15종 후일담 편지·도감 상세 탭·이번 3년의 기록
python3 tests/test_noah_v094.py# v0.9.4 노아의 한 줄 일기·성장 기록장·연차/계절 필터
python3 tests/test_noah_v095.py# v0.9.5 성장 그래프·주간 변화 리포트
python3 tests/test_noah_v096.py# v0.9.6 결말 카드 1080×1440 PNG 저장·공유
python3 tests/test_noah_v097.py# v0.9.7 세이브 슬롯 3개 — 수동 저장·불러오기·삭제·요약
python3 tests/test_noah_v098.py# v0.9.8 꾸미기 프리셋 — 내 코디 · 내 방 가구
python3 tests/test_noah_v099.py# v0.9.9 엔딩 15종 자동 도달 검증 · 밸런스 점검
python3 tests/test_noah_v0910.py# v0.9.10 프리셋 이름 변경 · 업적 검색 · 한글 줄바꿈 정리
python3 tests/test_noah_v0911.py# v0.9.11 전체 기록 백업 · 저장 슬롯 이름
python3 tests/test_noah_v0912.py# v0.9.12 노아 메이커 도움말 · 마지막 전체 백업 기록
python3 tests/test_noah_v0913.py# v0.9.13 NPC 생일 주 · 노아 생일 축하
python3 tests/test_noah_v0914.py# v0.9.14 ✨ 추천 일정 — 빈 칸 채우기
python3 tests/test_noah_v0915.py# v0.9.15 꾸미기·상점·가방 검색 · 보유/구매 가능 필터
python3 tests/test_noah_v0916.py# v0.9.16 도감 검색 · 달성 필터 · 엔딩 번호
python3 tests/test_noah_v0917.py# v0.9.17 노아의 일기 검색 · 기분 필터 · 기분 요약
python3 tests/test_noah_v0918.py# v0.9.18 꿈 보드 가까운 순 정렬 · 부족 능력치 · 업적 달성 임박
python3 tests/test_noah_v0919.py# v0.9.19 지도 다가오는 일정 · 지도/지역/유적 390·320 디테일
python3 tests/test_noah_v0920.py# v0.9.20 다가오는 일정 이동 · 참가 완료 · 노아 생일
python3 tests/test_noah_v0921.py# v0.9.21 지난 일정 접어 보기 · 이번 주 축제 바로가기
python3 tests/test_noah_v0922.py# v0.9.22 지난 일정 연차 전환 칩 · 연차 참가 요약
python3 tests/test_noah_v0923.py# v0.9.23 지난 일정 참가 여부 필터 · 지금까지 연 참가 요약
python3 tests/test_noah_v0924.py# v0.9.24 3년 회고 · 연차별 참가 배지 요약
python3 tests/test_noah_v0925.py# v0.9.25 3년 회고 → 지난 일정 이동 · 결말 카드 참가 요약
python3 tests/test_noah_v0926.py# v0.9.26 3년 회고 배지 이동 · 결말 연차별 요약
python3 tests/test_noah_v0927.py# v0.9.27 지난 일정 종류별 필터 · 배지 연동 · 320 결말 줄바꿈
python3 tests/sim_noah_v099.py # 엔딩 15종 × 시드 3개 자동 도달 표
python3 tests/balance.py       # 36개월 × 전략 5종 × 시드 5개
python3 tests/make_screenshots.py
```

테스트는 파이썬 표준 `http.server`를 직접 띄우고 Chromium(Playwright)으로 실제 화면을 조작한다.
시간을 줄이는 구간은 `window.__noah.fastForward()`·`runStrategy()`를 쓰지만, 내부는 모두 실제 턴 로직
(`NM_GAME.executeTurn`)을 그대로 통과한다.

## 밸런스 요약 (36개월, 전략 5종 × 시드 5개 = 25회)

| 전략 | 엔딩 | 소지금 평균 | 주요 능력치 평균 | 병 |
| --- | --- | --- | --- | --- |
| 학습형 | 마법사 3 · 학자 2 | 91 G | 지능 76 · 사교 66 · 자신감 94 | 5.4회 |
| 알바형 | 공주 5/5 | 4,730 G | 매력 55 · 사교 77 · 자신감 93 | 7.8회 |
| 균형형 | 화가 5/5 | 52 G | 감성 49 · 창의 48 · 자신감 98 | 2.4회 |
| 음악형 | 음악가 5/5 | 39 G | 감성 65 · 창의 57 · 자신감 97 | 4.6회 |
| 마법형 | 마법사 5/5 | 75 G | 지능 60 · 사교 67 · 자신감 96 | 4.8회 |

(v0.9.9에서 `tests/balance.py`를 다시 돌려 갱신한 값이다. v0.9.8 문서의 예전 수치는 이후 추가된 알바·이벤트·상점을 반영하지 못한 오래된 값이었다. 학습형은 지능 30 이후 마법 수업으로 넘어가 마법사·학자가 3:2로 갈린다.)

- 전체 엔딩 분포: artist 5 · mage 8 · musician 5 · princess 5 · scholar 2 (25회 중 5종 — 5가지 전략이 저마다 다른 결말에 닿았다). 나머지 10종(기사·요리사·대상인·치유사·플로리스트·아이돌·왕실 외교관·평범한 삶·숨김 2종)은 이 5가지 자동 전략이 건드리지 않는 경로(지역 외출·NPC 교류·축제 참가·검술/체육 집중 등)다. v0.9.9에서 이 10종까지 포함한 **15종 자동 도달 검증**(아래)을 마쳤다.
- 소지금: 최소 0 G · 중앙 84 G · 최대 5,101 G (최댓값은 알바형 — 아래 한계 참고)
- 교감: 모든 전략이 매주 대화·칭찬을 해 친밀도 93~100까지 오른다. 상담은 친밀도 30 이후, 선물은 여유가 있는 알바형만 25회 사용(알바형은 병도 7.8회로 잦지만 약 48회·완치 8회로 바로 낫는다).

### 엔딩 15종 자동 도달 검증 (v0.9.9 · 전략 15종 × 시드 3개 = 45회)

- 15종 모두 그 결말을 노리는 전략으로 144주 안에 도달했다(조건 충족 주차: 학자 38~43 · 기사 50~52 · 공주 55~60 · 플로리스트 58~60 · 대상인 61~68 · 별의 수호자 63~72 · 치유사 64~78 · 세계의 방랑자 72~87 · 화가 80~88 · 마법사 87~96 · 요리사 87~104 · 왕실 외교관 92~101 · 아이돌 101~103 · 음악가 97~118 · 평범 1주(언제나)). 45회 모두 자동 판정(`judgeEnding`)도 목표 엔딩과 같았고, 졸업 선택 화면에서 `chooseEnding(목표)`도 성공했다.
- 상세 표·전략·막힌 지점은 위 v0.9.9 절과 `tests/sim_noah_v099.py` 참고. **조건 수치는 v0.9.8과 같다.**

## 알려진 한계

- **엔딩 15종 모두 자동 시뮬레이션으로 도달을 확인했다(v0.9.9).** 전략 15종 × 시드 3개 = 45회가 실제 엔진 경로(`executeTurn`·외출·축제·교감·NPC 대화/선물)로 144주를 돌아 15종 모두에 도달했고, 조건을 다 채운 주차는 1주(평범, 언제나)~118주(음악가)였다. 다만 이 검증은 봇 전략 기준이며 마을·주말 이벤트와 미니게임 정확도(0.85~0.9)를 가정한 값이라, 사람이 목표 없이 플레이할 때의 체감 난도와는 다를 수 있다. 가장 늦게 채워지는 결말은 음악가·요리사·아이돌 순이다.
- **매주 칭찬만 해도 자신감이 144주에 90을 넘긴다.** 그래서 「기사」의 자신감 70 조건은 훈련 없이도 거의 채워지고, 체력을 올리다 52를 넘기면(예: 요리 교실+식당 도우미) 자동 판정이 「기사」로 먼저 잡힐 수 있다(졸업 선택 화면에서 원하는 결말을 직접 고를 수는 있다). 자신감 조건·칭찬 효과 조정은 v0.9.9에서 제안만 남겼다.
- 꾸미기 효과(옷·액세서리 매주 +0.15~0.3)는 밸런스 계산에 거의 영향이 없게 작게 잡았다. 옷을 모아 입는 재미 위주이고, 능력치를 크게 올려 주지는 않는다.
- **액세서리는 초상에 직접 그려지지 않는다.** 초상 오른쪽 아래 배지로만 표시한다(옷을 겹쳐 입히는 합성은 다음 단계).
- **알바만 반복하는 플레이**는 교육비를 쓰지 않아 소지금이 크게 남는다(v0.9.9 `balance.py` 실측 알바형 평균 4,730 G · 최대 5,101 G, 예전 문서의 2,200 G는 오래된 값). 상점·교감·질병·방 꾸미기로 나가는 돈은 있지만, 교육을 아예 안 하면 저축이 쌓이는 것은 남은 밸런스 과제다.
- 친밀도는 매주 교감을 하면 3년 안에 100에 가까워진다. 후반 교감의 체감 이득은 선물·상담 위주로 줄어든다.
- 네이티브 APK가 아니라 홈 화면에 추가하는 PWA다. 실기기(안드로이드 크롬) 검증은 아직 하지 않았고, 데스크톱 Chromium 390×844·320×568 에뮬레이션으로만 확인했다.
- 아트는 첨부 이미지 크롭과 재사용이라 교육·알바 17종에 그림이 일부 겹친다(예: 요리 교실과 식당, 학문과 예절). 엔딩 카드 그림도 기존 아트 재사용이다(의상 6벌만 새로 그렸다).
- 도감·앨범·업적·칭호 등 영구 기록은 기본적으로 이 브라우저의 localStorage에 남는다. v0.9.11의 「전체 백업 내보내기」(`noah-maker-backup-YYYYMMDD.json`)로 진행 세이브와 영구 기록·슬롯·설정을 함께 파일로 옮길 수 있고, 반대로 예전 진행 전용 JSON은 진행과 계획 프리셋만 옮긴다. 백업 파일에는 체크섬이나 암호화가 없다.
- 수동 저장 슬롯 3개(설정 → 저장)도 이 브라우저의 localStorage에만 남는다. 기기·브라우저를 바꾸거나 사이트 데이터를 지우면 슬롯도 사라지므로, 다른 기기로 옮길 때는 「전체 백업 내보내기/가져오기」를 쓴다. 슬롯은 요약(이름·연차/주차·상위 능력치 3개·소지금·칭호·저장 시각)에 더해 「✎ 이름」으로 최대 12자 이름을 붙일 수 있다.
