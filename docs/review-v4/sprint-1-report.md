# Plantory V4 / Evidence-Driven Sprint 1 검증 기록

정리일: 2026-11-22 (Asia/Seoul). 실제 실행한 검사와 이전 실행 증거를 구분한다. AI 결과는 인간 사용자 조사 결과가 아니다.

1~9절은 Sprint 1 종료 당시 기록이다. 이후 전문가 검토와 안전한 통합 결과는 10절에 이어 기록한다. 이전 미커밋/초점 미해결 상태를 최신 상태로 오해하지 않는다.

최신 재개 상태는 11절을 우선 확인한다. 1~10절의 미커밋·배포 예정 표현은 당시 기록이다.

## 1. 복구한 프로젝트 상태

| 대상 | 확인 상태 |
|---|---|
| 원격 main | `b119ebca4dba657cd27e34fc0870daa0cd8c16fb` — 마지막 읽기 전용 조회에서도 동일 |
| 원본 `../Plantory` | `fix/p3-keyboard-modals`, HEAD `b119ebc`, 미커밋 앱/입력/성장/멘트 파일 4개와 기존 outputs 보존 |
| 원본 `../Plantory-ai-ux` | `test/ai-ux-v3`, HEAD `1ba8861`, 기존 V3 수정·신규 파일 8개와 증거 보존 |
| 이번 후보 | `fix/integrated-safety-accessibility`, HEAD `b119ebc`. 원본 P3를 별도 작업 폴더에서 이어서 보완한 미커밋 후보 |

원본 P3 실행 HTML SHA-256: `63c6fefe5f2358899f9e15760cfd00ea327a7f98547ab4e45ff0c8dbf7c3f199` 유지.
후보 실행 HTML과 별도 재생성 HTML SHA-256: `c7530728a311906d8517b1c1f111b490e27cb7bdcc1a1b97ebbcec4a91c3d78d` 일치.

README/AGENTS/기술 검토 기록과 관련 소스·기존 테스트를 기준으로 이어갔다. 공부방 V1.7 원문은 찾지 못했으므로 읽었다고 간주하지 않는다. 영상은 사용자가 전달한 원칙만 적용했다. 신규 도구·패키지·유료 API 사용 없음.

### 영향 범위

`input/Plantory_3D_Integrated_v3.html`(모달/화면/이벤트) + `scripts/growth-v2.js`(저장 후 렌더링/포커스) + `scripts/reward-celebration.js`(보상 카드 포커스) → 기존 `scripts/integrate-plantory.py` → `app/Plantory_3D_Integrated_original_models.html`.

저장 함수·키·검증기·이전 규칙을 변경하지 않았다. 저장 성공/실패 후 화면 갱신에 따라 사라지는 포커스만 복구한다. 모델 파일과 `scripts/reward-messages.json`은 main 대비 변경 없음.

## 2. 확인된 결함과 근거

| 문제 | 재현·원인 | 수정 결과 | 중요도 |
|---|---|---|---|
| 도움말·설정에서 Tab이 배경으로 이탈 | main HTML의 기준 검사에서 help/settings=false. 기록 편집 외 모달에 공통 포커스 제한이 부족 | 활성 모달 외 배경 inert 처리, 기존 포커스 순환 함수 재사용 | 높음 |
| 중첩 창을 닫으면 복귀 대상이 잘못되거나 사라짐 | 단일 복귀 대상만 저장, 숨김/비활성 버튼으로 복귀 시도 | 창별 복귀 대상/열림 순서 관리, 사용할 수 없는 대상의 대체 위치 확인 | 높음 |
| 완료·보상 후 키보드 위치 유실 | 완료 체크박스를 렌더링으로 교체; 보상 카드 표시 후 포커스 전달 없음. 기존 V3 S005에서도 관찰 | 완료 상자 재탐색, 보상 확인 버튼으로 이동, 닫으면 완료 상자로 복귀 | 높음 |
| 도움말의 식물 종류 수 불일치 | 안내 3종, 실제 생성된 SPECIES 및 도감 6종 | 안내만 ‘여섯 종류’로 수정 | 낮음 |

기준 증거: `outputs/integrated-review/chrome/baseline.json`, `before-help.png`. 후보 증거: Chrome/Edge `accessibility-mobile.json`, `after-help.png` 및 신규 회귀 검사.
기준 검사에서 false인 항목은 기존 결함 재현 결과이며 후보의 현재 실패로 집계하지 않는다.

## 3. 구현 및 추가 자료

- 입력 HTML: `syncModalState`, `overlayOpen/overlayClose`, `focusSafely`, 기존 `trapEditorFocus` 적용 범위, `go`, 보상 버튼/ESC 연결. 모달 제목 또는 입력란으로 초기 포커스 이동, 닫을 때 연결·표시·활성 상태 검사. 날짜/시간 중첩 창과 미저장 경고 유지. 화분 키보드 회전의 포커스 테두리 추가. 보상은 비모달 영역으로 명시한다.
- `scripts/growth-v2.js`: `commitTasks`에서 렌더링 전 체크박스 ID를 기억해 실패/성공 후 복귀. 꽃 지급 계산, 성장 단계, 저장 snapshot/rollback 순서는 유지한다.
- `scripts/reward-celebration.js`: `focusTaskCheck`, `closeReward`, `showRewardCelebration`의 포커스 전달/복귀. 40쌍·Shuffle Bag 변경 없음.
- 실행 HTML: 위 소스로 재생성. 원본 작업 폴더의 미완료 파일은 덮어쓰지 않았다.
- 신규 검사: `tests/check-integrated-accessibility.cjs`, `tests/check-security-restart.cjs`, `tests/check-mobile-journey.cjs`.
- 별도 검토 자료: `storage-guidance-mockups.html`, `human-storage-protocol.md`, 빈 `observations.csv`. 제품에는 적용하지 않았다.

## 4. 실제 테스트 결과

### 결정론적 브라우저 검사

Windows 설치 Chrome `158.0.8127.36`, Edge `158.0.4370.33`을 기존 Playwright로 실행했다. 각각 다음 14종이 통과했다(28개 브라우저별 검사 실행). 실기기 모바일 통과를 뜻하지 않는다.

| 검사 | 확인 범위 | Chrome / Edge |
|---|---|---|
| check-storage-migration | v2 원본 보존·명시적 v3 이전·기존 v3·중단 복귀·추가 필드·구 writer 혼용 | 통과 / 통과 |
| check-storage | 오래된/동시 탭, 저장 실패, 충돌 차단, 손상 원문, 재조회·재시도 | 통과 / 통과 |
| check-backup | JSON 다운로드·복원·재실행 및 기록 비교 | 통과 / 통과 |
| check-growth | 목표 수별 성장·0개·완료 해제·단계 보존·저장 실패 rollback | 통과 / 통과 |
| check-reward-duplicates | 0개·같은 날 재완료·다중 탭·재실행 보상 중복 | 통과 / 통과 |
| check-celebration | 실제 보상 저장 41회, 첫 40회 중복 없음, 경계·이력·실패 | 통과 / 통과 |
| check-integrated | 원본 6종×4단계·미획득 비공개·획득 기록·미리보기 제거 유지 | 통과 / 통과 |
| check-editor-pickers | 등록·수정·삭제·날짜/시간·미저장 보호·모의 드래그·저장 실패 | 통과 / 통과 |
| check-plant-gesture | 화분 회전과 화면 전환 제스처 분리, 모의 터치 | 통과 / 통과 |
| check-revisit-ux | 획득 꽃·과거 날짜·삭제된 할 일·빈 기록 | 통과 / 통과 |
| check-reward-accessibility | reduced-motion 상태 보상과 키보드 정원 이동 | 통과 / 통과 |
| check-integrated-accessibility | 모달 Tab/Shift+Tab/ESC·중첩·복귀·키보드 보상·3D·모바일 저장 | 통과 / 통과 |
| check-security-restart | 합성 입력/복원 안전성·격리 프로필 브라우저 완전 재시작 보존 | 통과 / 통과 |
| check-mobile-journey | 5개 너비의 수정·색상·목표/약속·5화면·새로고침 | 통과 / 통과 |

Node `node --test tests/legacy/tests.mjs`: 6/6 통과. 구형 모델 단위 검사이며 앱 전체 검사로 간주하지 않는다.

증거: `outputs/integrated-review/regression/*.log`, Chrome/Edge의 `accessibility-mobile.json`, `mobile-journey.json` 및 화면 캡처. Chrome 접근성의 상세 결과는 JSON/실행 도구 기록에 있다. 반복된 전체 테스트가 아니라 이어지는 V4 작업에서 완료한 결과를 재사용했다. 초반 Chrome 저장 검사 일부는 마지막 포커스 보완 전에 실행됐고 저장 관련 코드에는 후속 변경이 없었다. 최종 포커스 보완은 관련 Chrome/Edge 접근성 검사와 후속 검사에서 검증했다.

모바일 자동화 너비: 320·375·390·430·510px, 높이 740px. 저장 버튼은 처음에 화면 아래 있지만 내부 스크롤로 닿고 실제 저장 가능. 가로 넘침 0. DAY에서 약속/할 일 라벨·완료 조작·수정 메모·개별 색상 보존. 320px 날짜 제목 줄바꿈 관찰, 기능 실패는 아님. 기존 앱 레이아웃을 임의로 변경하지 않았다.

생성 HTML 바이트 일치, 모델·멘트 JSON diff 없음. CRLF를 고려한 `git -c core.whitespace=cr-at-eol diff --check` 통과. 기본 diff 검사에서 생성 HTML CRLF가 공백 경고로 표시되어 해당 원인과 구분했다.

### 실제 AI 판단 세션

| 세션 | 결과 | 실제 행동 | 증거 폴더(../Plantory-ai-ux 기준) |
|---|---|---:|---|
| E-1795273998959 | 키보드 생성·완료·보상 확인·포커스 복귀 성공 | 14 | outputs/ai-ux/v4-stabilization/E-1795273998959 |
| D-1795274169464 | 사용량 제한 후 decision-timeout, 편집창까지 부분 실행 | 7 | outputs/ai-ux/v4-stabilization/D-1795274169464 |
| D-1795293960836 | 320px 생성·완료·보상·정원·홈 복귀·새로고침 보존 성공 | 9 | outputs/ai-ux/sprint1-mobile-retry/D-1795293960836 |

이번 V4/Sprint 재검증은 3시도, 정상 완료/과제 성공 2, 부분 중단 1, 총 실제 행동 30이다. 실패 기록은 덮어쓰지 않았다. 성공한 E와 D 모두 독립 evaluator에서 goal/UI/reload=true, 꽃 1개·멘트 이력 1일. 세션별 pageerror 0. 시작 빈 저장소 측정과 새 context가 세 세션 모두 확인되어 실제 사용자 프로필을 사용하지 않았다.

현재 Codex 대화 AI가 관찰마다 다음 행동을 선택했다. 같은 AI의 기억과 앱 지식이 있으므로 독립된 인간 3명 또는 무인 3모델로 표현하지 않는다. D는 모바일 화면 폭에서 마우스 클릭/휠로 조작한 AI 테스트이며 손가락 실기기 검사가 아니다. 별도 모의 터치 검사는 위 결정론적 검사에 있다.

이전 V3: 10시도/정상 종료9(성공8·과제중단1)/사용량중단1, 68행동 그대로 보존. 계획 `outputs/ai-ux/v3-pilot/plan-100.json` 존재. 계획 100을 완료 수로 세지 않았으며 30/100 확대 없음. 무인 모델 연결·정확한 토큰/금액 계측 없음. 이번 시도 경과 시간 합계 703,112ms에는 도구 대기·중단이 포함되어 인간 작업 시간으로 쓰지 않는다. 과제 성공 2/3은 소표본·인프라 중단 포함 결과여서 제품 성공률 추정에 사용하지 않는다.

## 5. 회귀 및 데이터·보안 평가

확인한 범위에서 기존 저장·이전·백업·성장·하루 1회 꽃·40종 멘트·3D·정원에 회귀 실패 없음. 가짜 데이터만 사용했고 실제 기록 삭제·초기화·이전 없음. 날짜 YYYY-MM-DD, 시간 HH:mm, v2/v3 키와 저장 구조 유지.

입력 제목/메모의 무해한 HTML 공격 문자열이 텍스트로 표시되고 실행되지 않음. 손상 JSON, 지원하지 않는 version, 중복 ID, 잘못된 색상, 15,001개 항목, 4MB 초과 파일이 거절되고 기존 raw 저장 문자열 유지. 정상 JSON은 다른 확장자라도 구조를 검증해 복원되며 파일 확장자만 신뢰하지 않는다. 브라우저 프로세스를 종료하고 같은 격리 프로필로 재시작한 기록도 원문 동일.

추적 파일 40개의 제한된 고확신 비밀 값 패턴 검사에서 발견 0. Git 전체 이력·모든 비밀 형식의 부재를 보장하지 않는다. 원본 로컬 프로필과 connection 토큰은 보고/업로드 대상에서 제외한다. 번들 Three.js revision 170/MIT 확인. 공식 보안 페이지에 게시 권고가 보이지 않는다는 사실은 취약점이 없다는 보증이 아니며 임의 업데이트하지 않았다. 앱 계정 서버가 없어 서버 로그인 공격 검사는 해당 없음.

참고한 기준: [W3C 모달 포커스 지침](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/), [Three.js 보안 공지](https://github.com/mrdoob/three.js/security), [Three.js 버전 변경 안내](https://github.com/mrdoob/three.js/wiki/Migration-Guide). 접근성 일부 동작 검사이며 WCAG 전체 적합성 인증이 아니다.

## 6. 남은 문제·미실시

- **Alt+Tab 창:** 읽기 전용 프로세스 확인에서 Plantory 제목의 Chrome/Edge 창 0, bridge·테스트 프로필에 해당하는 프로세스 0. 이번 bridge shutdown 성공. 다른 프로세스 종료/프로필 삭제 없음. 이전 잔류 창은 재현되지 않아 원인 미확정. bridge는 timeout 시 context만 닫고 shutdown까지 서버/browser를 유지하는 구조여서 잔류 가능성을 검토했으나, 이것이 당시 보이는 창의 원인이라는 증거는 없다. 재발 시 창 제목·시각·해당 PID/부모 PID와 테스트 종료 로그를 연결해서 조사한다.
- 실제 iPhone Safari·Android Chrome, 화면 키보드·Safe Area·스크린리더·OS 강제 종료·실제 디스크 용량 고갈은 미실시. 모의 화면/예외 주입으로 대체 통과하지 않는다.
- 첫 자동 도움말은 열기 버튼 없이 시작하므로 닫은 직후 복귀할 버튼이 없고 제어 요소에 초점이 잡히지 않는 관찰이 있었다. 수동으로 연 모달의 원래 버튼 복귀는 통과했다. 첫 화면 초점 정책은 사용성 검토 대상으로 남긴다.
- 사이트 데이터 전체 삭제, 같은 origin의 악성 코드, 장치 분실, 구 앱의 v2 원본 자체 편집까지 현재 보호 로직이 막지는 못한다. 별도 백업 필요. 큰 정상 백업의 성능 스트레스·전체 Git 이력 보안 감사 미실시.
- 사람의 이해도·초기 목적 인지 시간·다음 날 자발 재방문·UX 개선 효과는 아직 검증하지 않았다.

## 7. 다음 UX 개선 제안 — 최대 3개, 앱 미적용

| 우선 | 관찰 / 영향 | 가장 작은 제안 | 난도·위험 | 검증 / 승인 상태 |
|---|---|---|---|---|
| 1. 첫 목표 등록·완료 | AI D는 등록 후 내부 스크롤로 저장 성공. 작은 화면에서 저장 버튼이 처음 보이지 않음. 초보가 못 찾는다는 것은 가설 | 기존 화면 A와 기존 도움말/빈 상태 안내 한 문장만 다듬은 목업 B 비교. 먼저 첫 초점 위치·+추가 발견·저장 발견을 관찰. 스크롤 필요만으로 고정 버튼/레이아웃 재설계하지 않음 | 문구 낮음, 초점 정책 낮음~보통. 성장·데이터 영향 없음 | ‘설명 없이 오늘 할 일을 하나 만들고 끝내세요.’ 발견시간·도움 요청·성공/포기 기록. **제안, 구현 미승인** |
| 2. 모바일 DAY | 320px 날짜 제목 줄바꿈, 두 종류 카드와 완료 체크는 동작. 많은 일정 탐색 부담은 미검증 | 가짜 할 일/약속 6개로 현행 화면 먼저 검증. 혼동이 재현될 때만 기존 날짜 줄바꿈 또는 라벨 문구의 작은 조정안 제작 | 낮음~보통, 달력/반응형 회귀 위험. 저장 변화 없음 | ‘오늘 약속 시간 찾기→특정 할 일만 완료→메모 수정’. 320/375/390/430px, 실제 폰에서 오조작·재탐색 기록. **보류, 구현 미승인** |
| 3. 성장·보상 이해 | 이번 D의 완료→꽃1→정원1 흐름 성공. 기존 3종 안내 불일치는 수정됨. 획득 조건/기록 의미의 인간 이해는 미확인 | 현행 안내 A와 보상·정원 안내 한 문장 B를 비교. ‘할 일 없는 날 보상 없음/약속과 구분/하루1회’를 설명할 수 있는지 먼저 확인 | 낮음, 과도한 설명/혼동 위험. 보상·성장 알고리즘 변경 없음 | ‘왜 꽃을 받았는지 설명→정원에서 오늘 기록 확인→다음 날 합성 화면에서 할 일 시작’. 반복 보상 기대·재방문 이유 관찰. **제안, 구현 미승인** |

실제 성인 5명 모집 시 합성 데이터와 동의 절차를 사용한다. 성공/도움성공/실패/포기, 최초 완료까지 시간, 오조작, 이유를 기록하고 AI 결과와 별도 집계한다. 인위적 다음 날 화면 검사는 자발적 다음 날 재방문율이 아니다. 저장 안내 A/B의 별도 과제·순서 교차·관찰표는 `human-storage-protocol.md`에 준비했으며 참여자는 0명이다. 목업의 320/1280px 가로 넘침 없음과 표시를 검사했으나 효과 검증은 아니다.

## 8. 승인 및 반영 상태

이번 후보와 문서는 로컬 미커밋 상태다. 원본 P3/V3 작업, 증거, main은 보존했고 GitHub 업로드·병합·Pages 배포를 실행하지 않았다. 실제 개발 사이트는 여전히 main 상태이므로 이번 수정이 사이트에 반영됐다고 안내하지 않는다.

새 UX 문구/초기 초점 정책/레이아웃 반영, 실제 사람 조사에서의 모집·녹화·자료 보관 조건, 새 모델/API·설치·데이터 처리 변화는 별도 결정 대상이다. 문서 목업은 검토 자료이며 실행 앱에 포함시키지 않는다. 기존 저장·성장·보상·모델 변경 제안은 없음.

## 9. 다음 권장 작업

우선 이번 로컬 접근성 후보와 남은 첫 자동 도움말 초점 정책을 검토한다. 새로운 100세션 확대보다 위 세 과제를 실제 휴대폰/키보드와 사람에게 확인하는 것이 현재 증거의 빈틈을 줄인다. 새로운 실패가 없으면 완료된 회귀 검사를 수를 늘리기 위해 반복하지 않는다. 새 결함이 발생하면 관련 최소 검사와 영향받는 핵심 회귀만 재실행한다.

## 10. 후속 전문가 검토 및 안전한 통합 — 2026-11-22

### VERIFIED — 최소 보완

- 최신 원격 main `b119ebc` 및 AGENTS의 개발용 자동 병합·배포 권한을 재확인했다. 원본 P3/V3 작업 폴더를 수정하지 않고 현재 후보를 이어갔다.
- 첫 자동 도움말의 Escape 닫기에서 activeElement.id가 빈 문자열인 결함을 새 검사로 재현했다. 이전 열기 요소가 body라서 실제로 초점을 받을 수 없는데 `focusSafely`가 성공으로 간주했다. body/html은 대상에서 제외하고 실제 focus 성공을 확인한 뒤 기존 대체 후보인 등록 버튼으로 이동한다. Escape와 ‘시작하기’ Enter 두 경로로 등록까지 검증한다.
- 첫 보완 후 중첩 모달 Shift+Tab 검사에서 실패가 발생했다. `overlayOpen`의 지연 focus가 사용자의 다음 키 이동과 경쟁했다. 이미 표시·inert 처리가 완료된 모달의 제목/입력으로 즉시 focus하도록 바꿨다. 실패 로그는 `outputs/expert-audit/logs/`에 보존한다. 검사를 느슨하게 바꾸지 않았다.
- 기존 P3/V4의 모달/완료/보상 초점 수정과 3종→6종 안내 정정을 함께 통합하는 범위다. 저장 키·이전·백업 검증기·성장 계산·꽃 확률·Shuffle Bag·모델은 변경하지 않는다.
- 변경한 생성 입력과 재생성 실행 HTML의 SHA-256은 `91bfd4afab47386e621d651416dc284a07925e717edfc14e2e9f5ce801572cfa`로 동일하다.

### 전문가 관점의 판단

| 관점 | 확인 사항 / 판단 | 처리 |
|---|---|---|
| 유지보수 | 입력 HTML의 기본 핸들러 일부를 growth-v2.py가 문자열/정규식으로 교체한다. 입력 파일만 읽으면 실행 로직을 오해할 수 있다 | 생성→실행 파일 일치 및 실제 앱 회귀가 필수. 이번에 구조를 재작성하지 않음 |
| 기능 의존성 | commitTasks→persist/rollback→render→성장/보상/초점. 저장 이후 동작만 초점을 추가해야 한다 | snapshot·지급 로직 그대로 유지, 성공/실패 경로 재검사 |
| UI 중복 | 모달별 별도 trap 대신 기존 trapEditorFocus를 공유, 모달별 복귀 대상과 스택 사용 | 중복 처리 확대 없이 보완. 날짜/시간 native dialog 동작 유지 |
| 모바일 | 320~510px 저장 버튼은 내부 스크롤로 접근 가능. 320px DAY 날짜가 줄바꿈됨 | 기능 차단/가로 넘침은 재현되지 않음. 정상 스크롤을 결함으로 규정하지 않음 |
| 터치 영역 | 이전 320px 관찰에서 기본색 checkbox 자체는 18×18px, 연결된 전체 label이 조작 대상 | 작은 사각형 수치만으로 WCAG 실패라고 단정하지 않음. 실기기 오조작 검증 보류 |
| 텍스트/시각 | 계절/카드색/폰트/간격 보존, 기존 P2 대비 결과 재사용. canvas 초점 테두리만 추가 | 전체 CSS 교체 없음. 모든 색·장애 사용자 환경 인증 아님 |
| 제품 이해 | 목표→완료→꽃→정원 동작 성공. 6종·하루1회·약속 제외 설명이 구현과 일치 | 10초 이해/다음 날 재방문은 사람에게 확인할 가설 |
| 저장 이해 | ‘현재 기기’보다 ‘현재 브라우저의 이 사이트’가 정확. 도움말의 동기화 미지원은 명시됨 | 설명 A/B는 문서 목업에만 보존, 앱 미적용 |
| 보안/호환성 | textContent 기반 입력 표시, 파일 구조 검증, v3 보호와 번들 3D 유지 | 기능 검사 범위에서 통과 여부를 판정하며 완전한 보안/플랫폼 인증으로 확대하지 않음 |

### 테스트와 통합 절차

이전 14종×2 브라우저·Node6 결과와 실제 JSON/로그를 확인했다. 최종 focus 코드 변경 및 병합 전 확인을 위해 기존 14종에 `check-initial-help-focus.cjs`를 추가해 Chrome/Edge 각각 15종과 Node6을 실행한다. 최종 결과 로그는 `outputs/expert-audit/verified/`에 보존한다. 이미 끝난 AI 세션을 반복하거나 30/100으로 확대하지 않는다.

실행 완료: 최종 HTML에서 Chrome 15/15, Edge 15/15, Node 6/6 통과. 현재 필수 검사 실패 0. 앞선 재현 실패/중간 실패 로그는 그대로 보존한다. 저장·백업·이전·성장·중복 보상·멘트·원본 3D 회귀 통과. 전체 출력을 반복하는 대신 관련 보완과 병합 전 확인을 위한 실행이었다.

`check-deployed-smoke.cjs`는 명시적으로 지정한 기존 Pages URL에 새 격리 context로 접근한다. 앱 응답을 가로채지 않고 HTTP 원문 SHA를 로컬 검증본과 비교하며, 키보드 생성/보상/복귀, 오래된 탭 저장 거절·입력 보존, 새로고침, 하루1회 꽃·멘트, 5너비·화면, 도감·canvas, JSON 백업, 손상 원문 다운로드를 확인한다. 배포 전에는 실제 배포 검사 통과라고 보고하지 않는다.

배포 반영 대상은 검증한 소스/생성본/테스트와 이 검토 문서다. outputs의 연결 토큰·프로필·raw 기록·화면 캡처는 커밋하지 않는다. 문서 목업은 앱에 연결되지 않는다. 원본 미커밋 P3와 V3 자산은 별도 그대로 남긴다. 강제 푸시 없이 별도 브랜치 커밋→검사→허용된 main 병합→기존 Pages 배포 확인 순서로 진행하며, 실패가 남으면 중단한다. 실제 커밋/배포 상태는 실행 결과와 별도로 확인해야 한다.

### DEFERRED — 플랫폼·창 잔류

기존 브라우저 finally/close 및 bridge shutdown을 검토했다. timeout 후 재사용 서버가 shutdown까지 유지되는 것은 당시 Alt+Tab 창 원인의 증명이 아니다. 재현 없이 프로세스 강제 종료나 프로필 삭제, Windows 재시작을 하지 않는다. 실제 iPhone/Android·스크린리더는 미실시이며 현재 안정화 통합의 인간 조사 선행 조건으로 삼지 않는다.

실기기 짧은 확인표(별도 가짜 기록):
1. Safari/Chrome에서 도움말 닫기→새 목표→날짜/분 휠→저장. 화면 키보드·안전 영역·하단 저장 접근 확인.
2. 320~510px 상당 화면에서 DAY 날짜/앞뒤 이동·목표/약속 구분·메모 편집·색상 유지 확인.
3. 목표 완료→꽃1·멘트1→정원→새로고침. 완료 해제/재완료에서 재지급 없음 확인.
4. 두 테스트 탭의 오래된 저장 거절·입력 보존과 JSON 내보내기/별도 테스트 환경 복원 확인. 실제 기록은 지우지 않음.
5. 외부 키보드/VoiceOver 또는 TalkBack으로 모달·중첩 창·보상 조작과 초점 복귀 확인.

### PROPOSED / EXCLUDED — 다음 세 가지

7절의 세 과제를 유지한다. (1) 첫 목표 안내 한 문장, (2) 좁은 DAY 날짜 가독성, (3) 보상 조건과 브라우저 저장·백업 이해. 각각 문구/최소 CSS 수준의 낮은~보통 난도, 추가 네트워크·렌더링 비용 예상 없음(실측 아님), 저장 구조 영향 없음이며 적용 후 관련 화면·키보드·데이터 회귀를 확인한다. 날짜 줄바꿈은 관찰 사실이고 이해/이탈 문제는 가설이다. 실제 과제 성공·도움 요청·오조작을 보고 필요한 변경만 승인받는다.

새 UX/레이아웃 적용 및 실제 사람 조사 동의·보관 조건은 별도 결정 사항이다. 신규 라이브러리·클라우드·게임 규칙·모델·30/100 AI 세션·정식 출시는 EXCLUDED. 이미 승인된 접근성 오류 보완의 개발용 배포에 새 승인을 요구하지 않는다.

## 11. 최종 통합 재개 기록 — 2026-11-22

- 중단 직전 완료: 수정 커밋 `b8d08504af5d08666aa9d607edd81e21bca6b3d9`와 별도 브랜치 push. PR 생성은 사용량 제한으로 실행되지 않았다. 재개 시 clean 후보와 원격 동일 SHA, 기존 Chrome/Edge PASS 로그 30개·Node6·HTML SHA를 확인해 전체 검사를 반복하지 않았다.
- 재개 후 완료: [PR #6](https://github.com/kimyeounmu2000-glitch/Plantory/pull/6) 생성, [GitHub 검사](https://github.com/kimyeounmu2000-glitch/Plantory/actions/runs/44987607265) 성공, 승인된 merge 방식으로 main `19594c25b8fed0212224b7bfc0f74d223b5b644e` 반영. 후보와 main 파일 diff 없음. 로컬 main fast-forward fetch 완료, 원본 dirty P3/V3 작업 폴더 보존. 강제 push 없음.
- 앱 변경: 자동 Help 종료 후 등록 버튼 복귀, 모달 초기 focus 경쟁 제거, 기존 V4 모달·중첩·보상 focus와 식물 6종 안내 보완. 저장 구조·키·이전·성장·보상·40쌍·원본 모델 변경 없음.
- 실제 병합 파일 15개: `.gitignore`; `app/Plantory_3D_Integrated_original_models.html`; `input/Plantory_3D_Integrated_v3.html`; `scripts/growth-v2.js`; `scripts/reward-celebration.js`; `docs/tech-review.md`; `docs/review-v4/human-storage-protocol.md`; `docs/review-v4/observations.csv`; `docs/review-v4/sprint-1-report.md`; `docs/review-v4/storage-guidance-mockups.html`; `tests/check-deployed-smoke.cjs`; `tests/check-initial-help-focus.cjs`; `tests/check-integrated-accessibility.cjs`; `tests/check-mobile-journey.cjs`; `tests/check-security-restart.cjs`.
- 배포 상태 VERIFIED: [Pages 실행 44987693409](https://github.com/kimyeounmu2000-glitch/Plantory/actions/runs/44987693409) success, 배포 커밋 `19594c25b8fed0212224b7bfc0f74d223b5b644e`. [개발 사이트](https://kimyeounmu2000-glitch.github.io/Plantory/app/Plantory_3D_Integrated_original_models.html).
- 배포 후 VERIFIED: `check-deployed-smoke.cjs`를 Chrome 158.0.8127.36 / Edge 158.0.4370.33에서 각각 실행해 통과했다. 앱 응답 대체 없이 실제 HTTP 본문의 SHA `91bfd4afab47386e621d651416dc284a07925e717edfc14e2e9f5ce801572cfa` 일치. 초기 Help→키보드 등록→꽃/멘트→초점 복귀, 같은 날 재완료 중복 없음, 오래된 탭 저장 거절·입력 유지, 재실행 raw 동일, 5너비·화면·도감6종·3D canvas, JSON 백업, 손상 원문 txt 바이트 보존 확인. 새 격리 context와 가짜 데이터만 사용했다.
- 증거: `outputs/expert-audit/deployed/chrome.log`, `edge.log`, `completion.json`. 전체 기존 회귀와 AI 세션은 반복하지 않았다. 브라우저 스크립트 finally/close 완료 및 정상 종료 확인. 기존 Alt+Tab 원인 조사로 확대하지 않았다.
- 정확한 다음 미완료 작업: 안정화 통합·배포는 완료. 별도 실기기 Safari/Android·스크린리더 체크리스트 검증이 남아 있다. 다음 UX는 기존 3개 제안 중 첫 목표 발견/완료 과제를 우선 검토하되 승인 없이 문구·레이아웃 변경 또는 실제 사람 모집을 시작하지 않는다.
- 남은 제한: iPhone Safari/Android 실기기·스크린리더·실제 사람 조사 미실시. Alt+Tab 문제는 새 재현 없이 재조사하지 않음. 이 재개 기록만 로컬 문서에 갱신하며 불필요한 문서 전용 재배포를 만들지 않는다.

## 12. Sprint 2 — 맥락 색인 및 실제 화면 검토 (2026-11-22)

- 기준 main: 19594c25b8fed0212224b7bfc0f74d223b5b644e. 작업 브랜치 docs/sprint2-context-review. 기존 11절 미커밋 완료 기록을 보존해 이어갔다.
- LOW-RISK IMPROVEMENT 적용: README에 작은 작업 색인, AGENTS에 점진적 자료 조회/단계 기록 규칙 추가. 기록 중복 없이 본 절로 이어간다. 토큰 절감량은 미측정.
- 앱/생성본/모델/데이터/보상 변경 없음. 기존 Chrome15·Edge15·Node6과 실제 배포 검사 증거 재사용. 신규 전체 회귀·AI 세션·패키지 설치 없음.
- 실제 실행: 새 격리 Chrome context 3개(320/510/1280×840), 실제 Pages HOME/DAY/MONTH 9화면 관찰/캡처. 각 응답 SHA 91bfd4afab47386e621d651416dc284a07925e717edfc14e2e9f5ce801572cfa 일치. pageerror 0, 가로 넘침 없음(측정 scrollWidth-innerWidth=-15는 스크롤바 여유이며 넘침 아님). finally browser.close 정상 종료. 증거 outputs/sprint2/audit.json 및 너비-화면.png. 결정론적 화면 점검이며 자율 AI 세션으로 세지 않는다.

### 관찰과 우선순위 — 세 개만 유지

| 우선 | 관찰 / 분류 | 최소 제안·영향 | 난도·위험·검증 |
|---|---|---|---|
| 1 HOME | 실제 화면에서 화분이 먼저 크게 보이고 할 일 추가는 아래에 있다. 고정 +가 +추가 일부와 겹치는 위치를 캡처함. 첫 행동 혼란은 가설 | PROPOSED PRODUCT CHANGE: 기존 빈 상태 안내 한 문장 비교 또는 겹침을 피하는 최소 위치안. 모델/카드 전체 재배치 제외 | 낮음~보통. 위치 변경은 다른 화면 겹침/키보드 회귀 위험. 320~1280px, 여러 스크롤 위치에서 버튼 hit-test 및 첫 등록 발견 과제 확인 후 승인 필요 |
| 2 DAY | 320px 날짜의 ‘일요일’ 마지막 글자가 다음 줄로 감. 앞/뒤 버튼은 보임. 기존 합성 목표/약속 편집·색상 검사는 통과 | PROPOSED PRODUCT CHANGE: 날짜와 이동 버튼 사이 공간/줄바꿈의 국소 수정안. 날짜 탐색 자체 오류로 단정하지 않음 | 낮음. 긴 날짜·확대 글꼴·계절·다국어 가능성 점검, 기존 시간/달력/저장 유지. 시각 변경 승인 필요 |
| 3 MONTH 및 기록 이해 | 7열 날짜와 월 이동 표시, 320px에서 고정 +가 이번 달 요약 일부 위에 놓임. 날짜 선택→DAY 안내는 있음. 빈 기록만 신규 관찰 | PROPOSED PRODUCT CHANGE: 공통 고정 버튼 겹침 방지안을 HOME과 함께 비교. 보상/저장 설명은 기존 목업을 재사용 | 보통. 스크롤·안전 영역·날짜 선택 hit-test, 기록 있는/없는 달·완료/미완료 구분 확인. 새로운 월 화면 설계 금지 |

새 VERIFIED DEFECT(기능 실패)는 이번 제한된 점검에서 확정하지 않았다. 겹침은 시각 관찰 사실이며 클릭 차단 여부는 미검증이다. 정상 세로 스크롤은 결함이 아니다. HOME·DAY·MONTH의 공통 둥근 카드/버튼과 타이포 역할은 유지되어 있고 데스크톱 중앙 좁은 앱 폭은 기존 의도적 구성으로 취급한다. 대비는 기존 P2 결과를 재사용했으며 이번에 전체 색 조합을 재측정하지 않았다. 정원/도감과 완료→꽃→기록은 앞선 실제 배포 통과 근거를 재사용한다. 인간의 이해·감정 만족·재방문·독창성은 검증되지 않았다.

### 성능·구조

- 이번 3회 탐색의 DOMContentLoaded는 약 837/281/277ms. JS heap 표본은 약 12.8~13.9MB. 단일 데스크톱 Chrome 실행이며 캐시/네트워크 차이가 있고 모바일 성능이나 개선 전후 비교가 아니다. 누수/성능 개선을 결론 내리지 않는다. FPS·GPU·배터리·긴 작업·실제 모바일 지연은 미측정.
- 기존 render()가 테마와 5개 화면을 함께 갱신하고, 생성기가 기본 핸들러 일부를 치환하는 의존성은 확인돼 있다. 낭비 비용이 측정되지 않아 화면별 렌더링 분리/구조 리팩터링은 DEFERRED. 모션/reduced-motion 기존 검사 재사용, 애니메이션 전 프레임 시각 품질은 미검증.

### 실기기 확인과 정확한 다음 작업

실제 기기/스크린리더는 미실시. 10절의 체크리스트를 재사용한다: 별도 가짜 기록으로 사이트 열기→3화면 이동→등록/수정/날짜·시간→완료·꽃·정원→스크롤/가독성→새로고침→내보내기·별도 환경 복원. 실제 데이터 삭제나 사람 모집을 하지 않는다.

다음 미완료 작업은 고정 +와 화면 요소의 겹침을 여러 스크롤 위치에서 hit-test로 좁혀 확인하고, 세 제안 중 적용할 최소 UI안을 사용자와 결정하는 것이다. 승인 전 앱 수정 없음. 문서만 로컬 수정 상태이며 새 커밋·병합·배포는 하지 않았다. 현재 개발 사이트는 검증된 19594c2 그대로다. 이전 완료 기록/원본 P3/V3/증거는 유지했다.

## 13. Sprint 3 Batch A 진행 체크포인트

- 기준 main 19594c2 재확인. 문서 3개는 기존 승인/보안/보존 규칙을 약화하지 않는 색인·기록 추가임을 확인하고 ddb0893으로 분리 커밋. 현재 fix/sprint3-layout. 원본 P3/V3 보존.
- VERIFIED DEFECT: 320/375/390/430/510/1280×840의 HOME 맨 위에서 고정 +와 +추가 교차 영역 elementFromPoint가 fab를 반환한다. +추가 일부 클릭 가림 확인. 중간/끝에서는 해당 가림 없음. MONTH 버튼 가림은 이 표본에서 없었으나 요약 텍스트 가림은 별도 미완료. 근거 outputs/sprint3/before.json 및 layout-check.cjs.
- AUTHORIZED MINIMAL CORRECTION: 입력 HTML의 day-top에 flex-wrap, 제목의 단어 단위 줄바꿈과 최소 너비 제한, 360px 이하 제목 전체 행 배치 적용. 320px 제목 높이 62.5→31.25px, 전체 날짜 유지. 6너비와 제목48px 확대에서 가로 넘침 없음. after.json 보존. 실행 HTML 재생성 완료.
- 미커밋 앱 변경: input/Plantory_3D_Integrated_v3.html, app/Plantory_3D_Integrated_original_models.html. CSS만 수정, 데이터/모델/규칙 변경 없음. 날짜 선택·키보드·회귀 전체 검사는 아직 미실시. 성능 개선 주장은 없음.
- 정확한 다음 작업: 고정 +의 공통 위치/공간 최소 해결책 구현 후 여러 높이·스크롤 위치에서 HOME 추가·MONTH 요약/달력 접근성 재검증. 기존 layout-check를 정식 회귀 검사로 정리. 이어서 Batch B의 날짜/시간·초점 및 Batch C 핵심 회귀, 생성본 일치, 허용된 병합·배포. 현재 필수 검사가 끝나지 않아 앱 커밋·main 병합·배포 안 함. 실제 폰/스크린리더 미실시. 새로운 승인 요청 없이 기존 승인 범위로 이어갈 수 있다.

## 14. Sprint 3 자율 계속 — 공통 배치 후보

- 현재 fix/sprint3-layout, HEAD ddb0893, 기준 main 19594c2. 문서 커밋과 앱 변경 분리, 기존 P3/V3 보존.
- IMPLEMENTED: 기존 DAY 수정 유지. 공통 shell 스크롤 영역을 하단 80px+safe-area 위로 제한하고 기존 고정 fab를 하단12px+safe-area에 둔다. 단순 y좌표 이동은 다른 스크롤 위치에서 다시 가리므로 선택하지 않았다. 버튼/모델/카드/화면 순서/동작은 유지. go()의 화면 전환에서 shell.scrollTop=0도 처리한다. 대가로 본문 가시 높이가 버튼 공간만큼 줄어들며 실제 폰 가상 키보드 검증은 남는다.
- VERIFIED: tests/check-shared-layout.cjs에서 6너비×3화면×5스크롤 위치의 본문/버튼 영역 분리 및 버튼 hit-test, HOME 추가와 fab 실제 tap 통과. DAY 320 한줄 유지·48px 확대 넘침 없음. MONTH 요약도 본문 영역 안에서 스크롤되므로 fab와 영역이 분리된다.
- 진행 중: Chrome 17종 전부 통과. Edge shared-layout 통과 후 도구 연결 변경으로 실행 세션43708이 사라짐. 활성 테스트 프로세스 없음과 빈 다음 로그 확인 후 나머지만 세션2134에서 재개. 로그 outputs/sprint3/regression. Node는 최종 단계에서 실행 예정. 완료를 추정하지 말고 로그/세션 결과 확인.
- 소스 변경은 입력 CSS와 go의 scrollTop, 생성 HTML. 모델은 850ms 성장 애니메이션 후 추가 프레임을 예약하지 않고 dispose에서 frame/observer/listener/resource 정리함을 재확인. 성능 문제/개선 주장은 없음; 실제 heap/GPU 비교는 미실시.
- 다음 작업: 실행 중 검사 결과 수집→실패 원인 보완→짧은 높이와 실제 후보 시각 검증→전체 diff/생성본 확인→승인 범위 커밋/PR/병합/Pages→실제 배포 검사. 현재 앱 미커밋·미배포. 실기기/스크린리더/새 UX 제안은 별도이며 신규 기능·데이터 변경 없음.

- 추가 VERIFIED: 높이568px에서도 6너비·3화면·5스크롤 위치 분리, 요약 값 가시성, 이전/다음 날짜 Enter/Space, 두 등록 버튼 tap 통과(outputs/sprint3/short-height.log). 실제 폰 검증 아님. Chrome 계절4×색상7×화면5 대비 검사, 날짜/시간 저장·재시도·모의 터치와 정원/도감/40멘트 검사는 통과. 보안/외부 전송 로직 변경 없음. 생성/실행 SHA AC4DF6BB85074B0091621A41DC512575EA77FF3A9E55E4F151B515D58525C817 동일.

- Batch A/B/C 최종 VERIFIED: Chrome17/17·Edge17/17·Node6/6 통과. 로그 outputs/sprint3/regression, 짧은 높이 추가검사 short-height.log. 발생한 실행 연결 중단은 미완료 Edge부터 재개했으며 제품 테스트 실패는 없음. 날짜/시간·키보드·계절4×색상7×화면5 대비·CRUD·v3/손상/백업/추가필드·성장·중복보상·41회멘트·원본6종·정원 회귀 포함. 기존 시각 요소/데이터 보존. 형식검사 CRLF 허용 diff-check 통과.
- Batch D 시작: 최종 후보 소스/생성본 SHA AC4DF6BB85074B0091621A41DC512575EA77FF3A9E55E4F151B515D58525C817 동일. 앱/input와 tests/check-shared-layout.cjs, 이 기록만 앱 수정 커밋에 포함한다. ddb0893 문서 커밋은 별도 유지. 비밀·개인 데이터·outputs는 제외. 다음은 push/PR CI/병합/실제 Pages 해시 및 shared-layout+deployed-smoke 검사다.
- DEFERRED: 실기기 Safari/Android·스크린리더·가상 키보드/safe-area 실측, GPU/전체 메모리·FPS·성능 전후 측정. CSS/스크롤 수정으로 새 3D 루프·할당·이벤트 등록 없음. 리소스 문제가 측정되지 않아 성능 리팩터링 제외. 별도 AI/인간 세션 확대 없음. 향후 제안 최대3: 첫 목표 문구 이해, 좁은 화면 기록 탐색, 보상/브라우저 백업 이해. 신규 UX는 승인 후 진행하며 현재 승인된 결함 수정 외 적용 없음.

- Batch D 체크포인트: 문서 ddb0893·앱207671c 커밋/push 완료, PR #7 CI45033903784 성공 후 merge 완료. main 4b739078b5764355473abc7fe9afa5635ddd1e9e. 후보와 main tree 동일. Pages45033966696 진행 중. 다음: 배포 성공 확인→실제 URL의 shared-layout(Chrome/Edge·568/840) 및 deployed-smoke(Chrome/Edge). 아직 배포 검증 통과로 보고하지 않음. 완료 기록은 로컬 문서에 남기며 문서 전용 재배포는 만들지 않는다.

- Batch D 최종 VERIFIED: PR #7 병합 main 4b739078b5764355473abc7fe9afa5635ddd1e9e, Pages 실행45033966696 success. 실제 배포 HTML SHA ac4df6bb85074b0091621a41dc512575ea77ff3a9e55e4f151b515d58525c817 동일. Chrome/Edge deployed-smoke 각각 PASS, 실제 URL shared-layout 각각568/840 높이 PASS(6너비·3화면·5위치, 날짜 키보드·월요약·등록 tap). 증거 outputs/sprint3/deployed/{chrome,edge}-smoke.log 및 *-layout-*.log. 테스트 정상 종료·cleanup.json 기록. 원본 P3/V3 dirty 작업 보존, main 모델/멘트 JSON diff 없음.
- 최종 변경 파일6: AGENTS.md, README.md, docs/review-v4/sprint-1-report.md, input/Plantory_3D_Integrated_v3.html, app/Plantory_3D_Integrated_original_models.html, tests/check-shared-layout.cjs. 문서 ddb0893 / 앱207671c 분리. 배포 뒤 완료 기록만 로컬 문서에 미커밋으로 추가하여 불필요한 재배포 없음.
- 완료: 승인된 Batch A 공통 가림/날짜 보완, B 입력/대비/접근성, C 기능·저장·보안 회귀 및 제한된 리소스 코드 검토, D 통합/실제 배포 검사. 최종 테스트 실패0. 실행도구 세션 단절은 미완료 Edge부터 복구했으며 제품 실패로 집계하지 않음. AI 세션/새 패키지/사람 모집 없음.
- 정확한 다음 작업: 현행 실기기 체크리스트로 iPhone Safari/Android의 가상키보드·safe-area·스크롤/터치 확인(미실시), 이어 첫 목표 이해와 보상/백업 설명의 향후 UX 제안 검토. 새 문구·상호작용·디자인 확대는 승인 필요. 지금 추가 승인 대기 때문에 중단된 필수 수정은 없음. 성능 개선률·토큰 절감량·정식 출시 준비 완료를 주장하지 않는다.

## 15. Sprint 4 복구 — 2026-11-23

- 기준 main/HEAD 4b739078b5764355473abc7fe9afa5635ddd1e9e, 브랜치 maintenance/sprint4. 원격 main 재확인 동일. 아직 커밋/푸시/병합/배포 없음.
- 재현 A: 잠금 대기 중 연속 submit으로 2개 생성. B: 대기 중 A 취소→B 열기 후 A가 B 미저장 초안을 저장(outputs/sprint4/rapid-before.json, pending-cancel.json). 추가 재현: 대기 삭제 A가 새 편집창 B의 ID를 삭제(delete-race-before.log). 모두 격리된 가짜 기록.
- 후보 FIXED: 요청별 고정 generation/id/snapshot, 동일 세션·내용 검증 후 기존 동기 저장 실행. 중복 submit 차단, 요청 소유자만 버튼 pending 해제. 취소 확인 즉시 요청 무효화(닫힘 애니메이션 완료 전). 새로운 편집창 저장 가능, 오래된 완료가 새 초점/초안/버튼 상태를 변경하지 않음. 삭제도 generation/id 검사. 키/스키마/이전/보상/모델 코드 변경 없음.
- 변경: input/Plantory_3D_Integrated_v3.html, 재생성 app/Plantory_3D_Integrated_original_models.html, 신규 tests/check-save-submission.cjs, 이 기록. 원본 P3/V3 작업 보존.
- 현재 최종 후보 Chrome 경쟁검사 통과. tests/check-save-submission.cjs는 R1/2/3/4/5/6/8 및 편집중 내용 변경·애니메이션 취소·지연 삭제를 확인. R7은 기존 저장/백업/이전 검사로 별도 실행. 테스트 전용 완료 barrier만 local HTML에 주입하며 제품 코드에 포함하지 않음.
- 이전 중간 검사는 후보 변경 때문에 최종 판정에 사용하지 않음. 실행 세션98127/3105/45991은 보완을 위해 중단(제품 실패 아님). 테스트 자체 storageQueue 접근 오류는 test-only barrier로 수정. 이전 실패 증거 보존. 45회 이동/15취소 DOM838 canvas1 안정 결과는 반복하지 않음; 누수 없음 또는 성능 개선 주장 없음.
- 진행 중 세션39697: 최종 Chrome/Edge 각10종, Node6. 로그 outputs/sprint4/final. 다음: 실제 종료 결과 확인→diff/재생성/보존 검사→검증된 파일만 커밋/PR/CI/승인된 개발 배포→실제 URL 해시·저장 경쟁·회귀 확인. 실패 시 병합 중단. 실제 폰/스크린리더 미실시.
- 테스트 barrier 후속 개선: 앱 원문 주입을 제거하고 navigator.locks.request의 실제 Promise 완료만 관찰한다. 배포 URL에서는 응답 바이트를 로컬 실행본과 비교하며 동일 경쟁 검사를 실행할 수 있다. Chrome native-race 및 Edge 경쟁 검사 통과. 최종 앱 SHA BBB8DECC403DC4D14B7C8B35C80BB4183C21FF27F5BF11B58A01222B47313BC6.
- 최종 VERIFIED: 세션39697 종료0, Chrome10/10·Edge10/10·Node6/6. R1–R8 통과(기존 R7 저장/이전/백업 별도 포함), 지연 삭제/닫힘 애니메이션 취소 통과. 모델6종×성장4단계·보상 중복·키보드·날짜/시간·공통배치 회귀 통과. scripts/models/40멘트 원본 diff 없음, 원본 P3 앱 SHA 및 V3 dirty 목록 유지. 실패 재현은 보완 전 증거이며 최종 회귀 실패0. 실기기/스크린리더 미실시. 다음은 커밋/PR CI/병합/Pages/배포 검사.

- 배포 완료: [PR #8](https://github.com/kimyeounmu2000-glitch/Plantory/pull/8)은 2026-11-23 20:59 KST에 main `ec369b589894b68afd56cdd9ad7342676352d439`로 병합했다. [PR CI](https://github.com/kimyeounmu2000-glitch/Plantory/actions/runs/45169855324)와 [Pages 빌드·배포](https://github.com/kimyeounmu2000-glitch/Plantory/actions/runs/45170025172)가 성공했다.
- 배포 당시 HTTP HTML, 기준 커밋의 HTML, 독립 재생성 HTML의 SHA-256이 모두 `bbb8decc403dc4d14b7c8b35c80bb4183c21ff27f5bf11b58a01222b47313bc6`였다. 당시 Chrome·Edge 배포 스모크와 저장 경쟁 검사는 총 4회 통과했다. 독립 재검증 시점에는 Pages DNS 조회 오류로 현재 라이브 응답과 스모크를 확인하지 못했다.
- PR CI 보강: 설치된 Chrome과 Node 내장 CDP 연결로 저장 잠금 중 중복 제출을 차단하고, 취소된 제출이 새 미저장 초안과 기존 기록에 영향을 주지 않는지 확인한다. 저장된 기록의 ID와 내용을 새로고침 후 비교한다. 대기 중인 삭제 경쟁은 기존 `check-save-submission.cjs`의 범위로 남는다.
- 보류: `check-growth.cjs`가 파일 URL 문자열을 조합할 때 경로의 `#`를 조각 식별자로 해석하는 문제가 있다. 향후 CI 편입 전에 `pathToFileURL()`로 보완하고 특수문자 경로에서 다시 확인한다.

### PR #9 독립 검토 후속

- 호스팅 CI 범위: `tests/check-*.cjs` 25개 중 `check-revisit-ux.cjs`와 `check-save-races.cjs` 2개가 실행되며 나머지 23개는 호스팅 CI 밖에 있다. 이 집계에서 `tests/legacy/tests.mjs`는 제외했다. 대기 중인 삭제 경쟁은 기존 `tests/check-save-submission.cjs`를 수동으로 실행할 때만 검사한다.
- 저장 완료 관찰: 위 Playwright 검사에서 제거한 앱 원문 계측과 별도로, 새 CDP 검사는 격리된 루프백 HTTP 응답 사본에 읽기 전용 `storageQueue` 관찰 함수를 추가한다. 네이티브 Web Locks의 요청만 보면 아직 앱의 Promise 대기열에 있고 브라우저 잠금에 도달하지 않은 작업을 놓칠 수 있다. 전체 대기열이 완료된 후 결과를 단언하며, 앱의 저장 동작이나 커밋 HTML은 바꾸지 않는다.
- 런타임 고정 보류: PR #8의 호스팅 러너 이미지 기본값은 Node `22.23.5`, Python `3.12.10`이며, PR #9의 이전 성공 실행은 두 버전을 직접 출력했다. 별도 승인 시 Node `22.23.5`를 `actions/setup-node@48b55a011bda9f5d6aeb4c2d9c7362e8dae4041e`로 고정하는 안을 검토한다. 캐시를 끄더라도 사전 설치 버전이 없으면 다운로드가 발생할 수 있다. Python은 사전 설치된 `3.12.10`의 경로와 버전을 확인하는 방법을 우선 검토한다. 새 설정 액션, 런타임 설치 또는 다운로드는 별도 승인 사항이다.
- Chrome 시작 실패 후속 조사: 로컬 Chrome과 PR #9의 [이전 호스팅 첫 시도](https://github.com/kimyeounmu2000-glitch/Plantory/actions/runs/47155057874/attempts/1)에서 재방문 검사의 브라우저 시작 단계가 실패했다. 같은 SHA의 [호스팅 재실행](https://github.com/kimyeounmu2000-glitch/Plantory/actions/runs/47155057874/attempts/2)은 통과했다. 재발하면 실행 파일의 종료 상태와 DevTools 포트 파일 생성 여부를 조사한다. 새 단계의 외부 제한 2분은 내부 54초 중단 및 60초 강제 종료와 정리 시간을 위한 여유이며, Chrome 시작 문제의 해결은 별도 과제다.

### Chrome 시작 진단 후속

- 관찰 이력 3건: 로컬 Chrome이 DevTools 포트 생성 전에 Crashpad 초기화 오류로 종료됐다. 호스팅에서는 [실행 47155057874 첫 시도](https://github.com/kimyeounmu2000-glitch/Plantory/actions/runs/47155057874/attempts/1)와 [실행 47158690597 첫 시도](https://github.com/kimyeounmu2000-glitch/Plantory/actions/runs/47158690597/attempts/1)의 재방문 단계에서 간헐적으로 브라우저 시작에 실패했다. 기존 호스팅 로그에는 Chrome의 실제 종료 상태와 stderr가 없어 로컬과 같은 Crashpad 기전인지는 확인되지 않았다.
- 후속 로컬 격리 진단에서 Chrome 158은 두 시작 방식을 번갈아 실행한 총 14회 모두 `DevToolsActivePort` 생성 전 179–466ms에 종료했다. 종료 코드는 `4294930433`(signed `-36863`, hex `0xFFFF7001`)이며 Crashpad 초기화 실패와 named-pipe 트랜잭션 실패가 관측됐다. Edge 158은 비교 실행 4회 모두 포트를 생성했다. Chrome과 Edge의 검증 결과는 서로 대체할 수 없다.
- 재방문 검사는 기존 시작 인자와 10초 제한을 유지하며 실행 실패, 포트 생성 전 종료, 프로세스 생존 상태의 시간 초과, 디버깅 연결 실패를 구분한다. 실패 메시지에는 경과 시간, 존재하는 종료 코드, 사전 정의된 stderr 표지만 남긴다. 진단 개선의 범위는 실패 유형 식별까지다.

| 후속 항목 | 상태 | 근거 | 다음 조치 |
| --- | --- | --- | --- |
| F-1 · 프로필 정리 실패 시 원래 회귀 오류 보존 | 해결 · 격리 검증 완료 | 동일한 픽스처에서 수정 전에는 정리 오류가 원래 회귀 단언을 가렸고, 수정 후에는 정리 경고와 원래 단언이 모두 출력됐다. 본문 성공 후 정리 실패도 경고와 종료 코드 1을 남겼다. 시작 실패에는 기존 진단 뒤에 경고가 붙는 동작을 보존했다. 세 경우 모두 종료 코드 1을 확인했다. | 회귀 오류와 프로필 정리 오류가 함께 발생하면 두 메시지를 보존한다. 하위 프로세스 잔류 위험은 아래 별도 항목으로 추적한다. |
| F-2 · 전체 Chrome 시작에 공유 10초 제한 적용 | 코드 확인 · 누적 지연 검증 대기 | 포트 파일 대기와 HTTP 준비 확인은 동일한 10초 `AbortSignal`을 사용한다. WebSocket 연결도 이 신호를 이어받는다. 포트 미생성 타임아웃과 개별 연결 실패는 검증했다. [문서 PR 호스팅 실행](https://github.com/kimyeounmu2000-glitch/Plantory/actions/runs/47171675696)에서는 10.084초까지 포트와 브라우저 종료가 관측되지 않아 타임아웃으로 종료했다. 이후 포트가 생성됐을지와 세 단계 누적 지연 동작은 미확인이다. | 다음 호스팅 조사에서는 10초에 실패를 확정한 뒤 제한된 진단 구간에서 늦은 포트 생성 또는 브라우저 종료를 관찰한다. 늦은 포트가 생겨도 실패 판정과 종료 코드를 유지한다. 이 관찰은 PR #11에서 구현하지 않으며, 세 단계 누적 지연 픽스처는 해당 조사 이후로 미룬다. |
| 브라우저 정리 · Chromium/Crashpad 하위 프로세스 | 잔여 위험 | 기존 격리 검증에서 픽스처 자식 종료와 임시 프로필 제거를 확인했다. CDP 종료 요청과 필요한 경우 Windows 프로세스 트리 종료를 시도하지만, 루트 프로세스가 먼저 종료된 뒤 남는 Chromium/Crashpad 하위 프로세스까지 확인한 증거는 없다. | 격리 검증에서 테스트가 시작한 프로세스의 PID와 하위 프로세스만 추적하고, 조기 종료와 정리 실패 뒤 잔류 여부를 확인한다. |
| 로컬 Chrome · Crashpad 초기화 실패 | 근본 원인 미확인 | 위 로컬 진단에서는 Crashpad 초기화 및 named-pipe 오류와 포트 생성 전 종료를 확인했다. 최초 원인과 호스팅 실패의 관련성은 확인되지 않았다. | 재현 시 격리 실행의 정제된 stderr, 종료 상태와 포트 생성 여부를 대조하고, 호스팅 기록은 별도로 판정한다. |
| Windows 계정·세션 격리 | 관계 미확인 | 격리 환경에서 로컬 Chrome 실패가 반복됐다. 계정과 실행 세션 조건을 통제해 비교한 증거는 없다. | 아래 개인 계정 비교 결과가 확보되면 계정과 세션 조건을 구분해 해석한다. |
| 라이브 Pages HTML 해시 | 사용자 확인 대기 | 위 배포 기록의 해시는 배포 당시 응답에 대한 것이다. 최근 독립 시도에서는 DNS 조회가 실패해 현재 HTTP 응답을 확인하지 못했다. | 사용자가 라이브 HTTP 본문의 SHA-256을 해당 배포 커밋의 생성본과 비교하고 결과를 이 기록에 남긴다. |
| 개인 Windows 계정의 Chrome 시작 비교 | 사용자 확인 대기 | 개인 계정에서의 비교는 미실시다. 격리 환경의 Edge 시작 성공은 Chrome 비교 결과로 사용할 수 없다. | 사용자가 같은 Chrome 버전과 시작 인자, 별도 임시 프로필로 시작을 비교하고 포트 생성 시간 또는 종료 상태를 기록한다. |
