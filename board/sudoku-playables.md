# Kitty Sudoku (숫자 스도쿠, Playables) — 개발 세션 게시판
마지막 갱신: 2026-11-08 11:40 (KST)

## 🔁 이어받기
- **12-21 01:30Z(기획 세션, 읽기만 — 12-19 에 약속한 '이틀 뒤 확인')**: 12-19 이후 들어온 사람 **2명**(12-19 03:26~03:39Z 에 3번 접속, 판 시작 3회, 30초 넘게 한 건 1회; 12-20 은 집계에 없음 — 집계가 12-20 02:03Z 에 마지막으로 돌아 그 뒤 방문은 아직 안 잡혔을 수 있다). publishState `QUALIFICATION`, catalogAvailable `false`, contentCheck `PASSED` → **아직 심사로 넘어가지 않음**. 사용자가 스레드 글(https://soulfulfillable.github.io/test-mvp/sudoku-posts.html)을 올렸는지는 확인 못 함. 다음 수: 지인에게 링크를 직접 보내기 / 유료 20달러 홍보는 콘솔에서 사용자가 직접. 새 게시·캠페인·제출·결제는 하지 않았다.
- **12-19(기획 세션)**: itch.io 용 묶음 추가 — `docs/itch/sudoku.zip`(v1.3.0 그대로, mock 플랫폼이라 힌트·이어하기 광고 버튼 숨음), 표지·스크린샷 `docs/itch/sudoku/`, 안내 https://soulfulfillable.github.io/test-mvp/itch/ ("스도쿠만 추가로 맡길 때" 글). 검사 `playables/itch/check.js` 23/23. 공개 주소는 아직 없음(사용자가 다른 도우미에게 업로드를 맡기는 중).
- **12-19(기획 세션, 읽기만)**: 라이브 = **v1.3.0 '바로 판'**(아카이브 `cmx157ztw2mnrn50he9m5ycib`, 11-29 01:43Z 게시, contentCheck PASSED). 12-01 부터 유입 0명. 무료 부스트 0회(유료 20달러는 콘솔에서). 사용자 요청으로 스레드에 올릴 글 5개 페이지 만듦: https://soulfulfillable.github.io/test-mvp/sudoku-posts.html
- 마지막 저장: 2026-11-08 11:40 KST · 작업 브랜치 `claude/sudoku-playables`(main 에 ff 반영) · 경로 `playables/sudoku/`, 웹 `docs/sudoku-playables/`
- 승인: 사용자 "A"(11-08). 기획서 `plans/sudoku-playables.md`. 보고는 쉬운 영어.
- 방금 끝낸 것: **v1.2.1 — 고양이 실명 제거**(사용자 "실명 호랑이 쓰기 싫어"): 게임 문구·CREDITS·Playgama 폼에서 'Horangi' 0건, 그림은 그대로. 아카이브 1.2.1 PASSED. 그 전 v1.2.0 — 실수 판정을 '보이는 충돌'로(사용자 "이게 mistake 은 아니지 않나"). Pages 반영, zip 1.2.0 → Playgama 아카이브 **kitty-sudoku-1.2.0 id `cmw7smqj21h6bno0h76g865vx`** confirm 완료, **빌드 체크 PASSED(bridgeSdk FOUND 2.4.0)**. 사용자 "yes"(11-08) → publish_sandbox 1.2.0 호출(updateNote 포함), 같은 URL https://playgama.ai/play/latyisv2uxomkx — **PUBLISHED**(publication `cmw82tekn1r8qno0h4bmakfb3`). 샌드박스 = 1.2.0. 그 전 v1.1.0 — 첫 판부터 9×9 Easy(사용자 "이게 왜 전통스도쿠지" → A 선택). 레벨 사다리 300 = 9×9 만(Easy 1–100·Medium 101–200·Hard 201–300), 4×4·6×6 는 All levels 맨 위 "Small boards" 25판(잠금 없음, 아무 순서). 로봇 107/107(실제 탭 547). Pages 반영. Playgama 아카이브 1.1.0(`cmw773v8111ygno0hrrtz27rm`) PASSED. 그 전 v1.0.0: — 생성기(`sudoku-core.js`: 4×4/6×6/9×9, 유일해 + 싱글 기반 난이도 채점, 레벨 300, 데일리 6×6 KST 시드), 표준 UI(숫자패드+남은 개수·Notes·Undo·Erase·행/열/박스·같은 숫자 하이라이트·틀린 입력 빨강·실수 3회·타이머·일시정지), 데일리 랭킹 + 도전장 링크(`#c=초&n=이름&d=날짜`, 친구 기록이 HUD 칩·결과 목록에 표시), 호랑이 마스코트(맞으면 깡충·틀리면 투덜·일시정지 낮잠·완료 춤), Bridge 배관(storage·오디오·전면/보상형 광고)·반응형(세로/가로/1:1)·로봇 104/104(실제 탭 550회)·zip·Pages 복사. Playgama 드래프트 + 폼 + 아카이브 1.0.0 + 커버 3종 업로드.
- 진행 중이던 것: 없음. 아카이브 빌드 체크 PASSED(bridgeSdk FOUND 2.4.0).
- **다음 할 일**: ⓪ 사용자 yes 면 샌드박스를 1.3.0(`cmx157ztw2mnrn50he9m5ycib`)으로 publish(updateNote: 열자마자 판 시작) → 며칠 뒤 텔레메트리로 시작률 비교. ⓪-1 부스트 끝(목표 51%). 사용자 콘솔 샌드박스 카드 캡처 받아 남은 목표 확인 → A 무료 공유 더 / B 유료 $20 부스트(사용자 yes 필수) → 목표 도달 시 Submit for review 는 사용자가 콘솔에서. 샌드박스 1.2.1 publication `cmwa6030i1054og0h0g3d0f6d` 가 PUBLISHED 인지 get_publications 로 확인 → `get_sandbox_traffic` 로 run 상태 추적 → 끝나면 콘솔 샌드박스 카드 목표 확인 ① 샌드박스 목표(플레이 수·평균 시간, 콘솔 카드)와 QA 툴 인증(Codex) ③ 피드백은 지목된 것만 ④ Submit for review 는 사용자가 콘솔에서(도구 없음) → 피드백은 **지목된 것만** 고치기(PLAYBOOK 11-08 교훈: 묻지 않은 개선 금지) ② 사용자 yes 면 `publish_sandbox`(id `cmw6vm5iq0v3qno0hih97vhin`) → 공유 링크 → config 에 share url → 재업로드 ③ QA 툴은 Codex(아래 양식) ④ 예상 피드백 대비: 데일리 크기(6×6 vs 9×9) A/B, 이름(Kitty Sudoku 확정 여부)은 기획 파트너.
- 사용자 대기 중인 것: 11-13 부스트 종료 뒤 콘솔 샌드박스 카드 캡처. (11-10 "응" → 샌드박스 1.2.1 publish, publication `cmwa6030i1054og0h0g3d0f6d`.) (이전 항목 완료:) 공개 게시글 링크(Threads @treasurefieldstudio 등에 샌드박스 링크를 올린 글의 URL). 사용자 11-10 "해보자"(부스트 yes) — 그런데 무료 SHARE 부스트는 `start_sandbox_traffic(postUrls)` 에 **실제 공개 글 링크가 필요**(referral 보너스 없음). 링크 받으면 바로 시작. 모더레이션 제출은 샌드박스 목표 도달 전엔 불가(MODERATION_UNAVAILABLE).
- 이어받기 문장: `soulfulfillable/test-mvp 의 board/sudoku-playables.md "🔁 이어받기" 와 plans/sudoku-playables.md 를 읽고, "다음 할 일"부터 이어서 해줘. CLAUDE.md·DESIGN.md·PLAYBOOK.md 규칙대로. Playgama MCP 도구 있는지 먼저 확인.`

## 지금 상태 (3줄 이내)
- 미리보기 https://soulfulfillable.github.io/test-mvp/sudoku-playables/ (Bridge mock: 저장 됨·광고 없음). 게임 v1.0.0, 로봇 104/104, 콘솔 0, 외부 요청 0, zip 2.97MB(32파일).
- Playgama 드래프트 **Kitty Sudoku** `cmw6vm5iq0v3qno0hih97vhin` — 폼 저장, 아카이브 최신 `kitty-sudoku-1.1.0`(`cmw773v8111ygno0hrrtz27rm`, PASSED; 1.0.0 `cmw6ydlab0vjhmt0h90dtx61v` 도 남아 있음), 커버 3종 확정(square `cmw6zlmt00w5umt0hso9i3fft`, portrait `cmw74ff1110wjno0hupfk5jt2`, landscape `cmw74pcjj112rno0hgngjty39`). **샌드박스 게시함(11-08 "웅"): https://playgama.ai/play/latyisv2uxomkx** — **PUBLISHED**(publication `cmw77ujni12bino0h7nhcsbv9`, release `cmw77ujn812bfno0hv18yn1ui`, 아카이브 1.1.0).
- 결정: 레벨 사다리 = 9×9 만(v1.1.0, 사용자 A). 작은 판 4×4·6×6 = Small boards 25판. 데일리 = **6×6 Medium**(아직 유지 — 사용자가 9×9 원하면 `genDaily` 한 줄).

## Playgama
- 드래프트 **Kitty Sudoku** id `cmw6vm5iq0v3qno0hih97vhin` (engine js, 2026-11-08 생성). `saas.publicToken` 에 이 id. 폼 저장됨(category sudoku, EN, iOS/Android/Desktop, 세로+가로, leaderboards·social, description/howToPlay/story). 아카이브 `cmw6ydlab0vjhmt0h90dtx61v` confirm 완료 — **빌드 체크 PASSED, bridgeSdk FOUND 2.4.0 (javascript), unpack DONE**. 런치 단계: archive·bridge·covers DONE, form 은 NO_CERTIFICATION(QA 툴 인증 — Codex), **current = sandbox(사용자 yes 대기)**. 커버 3종 확정. **publish_sandbox 는 사용자 yes 뒤.**
- 이름 조사(11-08 WebSearch): "Kitty Sudoku" 등록 상표 없음. 가까운 것: 미국 등록 상표 **CAT' SUDOKU**(Reg. 6881895, Andrzej Citak, 28·35류, 2022), 앱 **Kittydoku**(TSP Technology, Android), **Catdoku**(iOS). 일본은 Nikoli 가 'Sudoku' 상표 보유(미국은 일반 명칭 취급). → 'Kitty Sudoku' 는 가칭으로 진행, 확정 전 기획 파트너 판단.

### Playgama 체크리스트 점검표 (get_game_checklist 2026-11-08, 번호별)
| 번호 | 항목 | 상태 | 근거 |
|---|---|---|---|
| 1.1.1–1.1.2 | Bridge SDK 최신 + Required steps 8개 | ✅ | SDK 2.4.0 동봉, config 동봉, `<head>` 첫 스크립트, initialize 뒤 로드, language 읽음, storage 1회 get/의미 있는 변화에만 set, isAudioEnabled/pause 이벤트, loading 숨긴 뒤 `game_ready` 1회(로봇), 전면 광고 타이밍은 Bridge, 미지원 숨김(힌트/이어하기는 `isRewardedSupported` 일 때만, 리더보드 `not_available` 이면 미호출) |
| 1.2.x | 외부 서비스·로그인·외부 자원 없음 | ✅ | 로봇 "external requests: 0", 로그인 없음. 도전장 링크(Pages URL)는 **mock 플랫폼(웹)에서만** 공유 문구에 들어감 — Playgama 안에서는 텍스트만(1.2.6) |
| 1.3.x | 300MB 이하, index.html 루트, 라틴 파일명 | ✅ | 2.97MB, 32파일 |
| 1.4.x | 모바일 전체 화면·키보드·방향·제스처·롱프레스 | ✅ | fixed 전체 화면, 이름 입력칸만 키보드, 세로+가로 선언, 탭만, user-select/callout 없음·contextmenu 차단 |
| 1.5.x | 데스크톱 키보드/마우스, Esc 미사용 | ✅ | 마우스 + 숫자/화살표/Backspace/N/Z/P/M, 로봇 "Esc does nothing" |
| 1.6.x | 모든 비율·1:1·겹침·스크롤 없음·팝업 닫기 | ✅ | 로봇 14개 크기 HUD/판/풋 겹침 0·화면 안·판 ≥ 55%·패드 키 ≥ 30×40px, 문서 스크롤 없음, 패널마다 닫는 버튼 |
| 1.7.x | 에러·멈춤 없음, 끝까지 플레이, 5개 브라우저 | ⚠️ 부분 | 콘솔/페이지 에러 0, 4×4·6×6·9×9 각 3판 + 데일리 실제 탭으로 클리어. **Safari·Firefox·Edge·Opera 실기기 미확인**(헤드리스 Chromium) — 사용자 폰 확인 필요 |
| 2.1.x | 전면 광고: Bridge 만, 논리적 멈춤, 실패해도 진행 | ✅ | `level_end`(다음/재시도/레벨 목록)·`round_end`(데일리 다시), 광고 중 소리·시계 정지(로봇) |
| 2.2.x | 보상형: 옵트인·거절 가능·보너스만·복구 1회·`rewarded` 에서만 | ✅ | 버튼에 AD 배지/"watch one ad", 힌트 = 판당 1칸, 이어하기 = 시도당 1회(실수 0, 틀린 숫자 제거), closed/failed 미지급(로봇), 두 번 no-fill 이면 숨김 |
| 2.3–2.5 | 배너·결제·실물 없음 | ✅ | 해당 없음 |
| 3.1.x | 진행·난이도 상승·온보딩 | ✅ | 300레벨 4×4→9×9 Easy→Hard, 데일리. 설명 화면 0 — 첫 4×4 + 한 줄 팁("Tap a cell, then tap a number.", 첫 숫자 뒤 사라짐) |
| 3.2.x | Bridge storage 만, 리로드 생존 | ✅ | localStorage 미사용, `progress`/`settings` 2키, 로봇 리로드 복원 통과. (판 중간 상태 저장은 없음 — 아쉬운 점) |
| 3.3.x | 음악+효과음, 파일 음원, 음소거, 플랫폼 음소거·일시정지, 숨김 시 무음 | ✅ | CC0 ogg+mp3 11효과음+BGM 2곡, 음소거 버튼(제목/HUD/일시정지), hidden 시 suspend(로봇) |
| 3.4.x | 영어 기본, 언어는 Bridge 에서 | ✅ | 영어만, `platform.language` 읽기만 |
| 3.5.1 | 게임 안 제목 = 폼 제목 | ✅ | `<title>`·타이틀 "Kitty Sudoku" = 폼 "Kitty Sudoku" |
| 4.1 | 금지 콘텐츠 | ✅ | 숫자 퍼즐 + 고양이 |
| 4.2.x | 저작권·카탈로그 복제 아님 | ⚠️ 주의 | 코드·SVG 자체 제작, 음원 CC0(`CREDITS.md`). 카테고리 자체가 sudoku 라 유사 게임 많음 → 폼에 차별점(짧은 판·데일리 도전장·마스코트) 명시 |
| 4.3.x | 생성형 AI 전용 아님, 이모지 없음 | ✅ | 이모지 0(로봇), 손그림 SVG 고양이·스트로크 아이콘, 시스템 글꼴 |
| 4.4 | 사용자 데이터 | ✅ | 이름 8자 로컬 저장뿐 |

### 🖱️ Codex 에게 (브라우저 작업) — Threads 공유 글 (사용자 11-10 "너가 스레드에 올려" — 클라우드 세션은 로그인 브라우저가 없음)
- URL: https://www.threads.com/ (계정 @treasurefieldstudio)
- 로그인 계정: 사용자의 Threads(개인) — 비밀번호는 적지 않음
- 할 것: 새 글 작성 → 아래 문구 그대로 붙여 넣기 → 게시 → **게시된 글의 링크**를 이 게시판 "다음 할 일" 줄과 사용자에게 전달.
  `Kitty Sudoku: a classic 9x9 sudoku with a cat cheering you on. Play free: https://playgama.ai/play/latyisv2uxomkx`
- 확인할 결과: 공개 글 URL 1개(이 링크로 Claude 세션이 `start_sandbox_traffic(postUrls)` 실행).

### 🖱️ Codex 에게 (브라우저 작업) — QA 툴 인증 (샌드박스 yes 와 무관하게 가능)
- URL: https://developer.playgama.com/qa-tool/cmw6ydlab0vjhmt0h90dtx61v
- 로그인 계정: Playgama 개발자 계정(Soulfulfill)
- 할 것: QA 툴 체크를 끝까지(모바일/데스크톱, 광고 상태, 저장 리로드). 결과 원문을 이 게시판 "QA 툴(날짜)" 줄로. 실패 항목 수정은 Claude 세션.
- 하지 않을 것: Submit for review, publish, 트래픽 캠페인, 결제.

## 다음 할 일 / 사용자에게 받을 것
- 사용자: ① "설명 없이 바로 됐나요?" ② 샌드박스 게시 yes/no.
- 아쉬운 점(숨기지 않음): ① 실기기 사파리 미확인 ② 판 중간 상태(진행 중인 숫자) 저장 없음 — 나가면 그 판은 처음부터(레벨 진행은 저장) ③ 랭킹은 기기 로컬 + 도전장 링크뿐, Bridge 리더보드 `levels` 는 config 선언·setScore 만 ④ 도전장 링크는 Pages 판에서만(Playgama 는 URL 을 못 바꿈) ⑤ BGM 2곡은 Mole Mash·Kitty Queens 와 같은 CC0 곡 ⑥ 데일리 6×6 은 내 결정(사용자가 9×9 를 원하면 한 줄 수정).

## 사용자 피드백 기록 (최신이 위, 원문 인용 + 어떻게 반영했나)
- 11-29 (Head 세션 경유) 텔레메트리 11-08~29: 들어온 283명 → 판 시작 83명(29%) → 끝낸 8명. 제목 화면에서 70% 이탈. 사용자 "응 해"(Head 가 전달) → **v1.3.0 바로 시작**: 로딩 끝나면 다음 안 푼 판(처음이면 1판)이 바로 뜸, 제목 화면은 메뉴(왼쪽 위 ☰ = 일시정지 패널)의 'Title screen' 으로만. 메뉴에 Today's puzzle·All levels 추가. 첫 터치까지 시계 0:00 정지(미리 열린 창 대비, 두더지 v2.0.0 과 같음). game_ready → level_started 순서, 첫 터치 전 소리 없음. 로봇 119/119(553 탭). Pages 반영·라이브 파일 = main 확인(Deploy #314 success). **아카이브 kitty-sudoku-1.3.0 id `cmx157ztw2mnrn50he9m5ycib` PASSED. 샌드박스는 아직 1.2.1 — publish_sandbox 는 사용자 yes 뒤(Head 가 물음).**
- 11-13 20:30 KST 최종 점검: 부스트 run **FINISHED**, goalProgress **0.51**(목표 약 절반), 예산 지출 11%(광고가 덜 나감). 런치 스텝 전부 DONE(current null). 심사 제출 **여전히 닫힘**(MODERATION_UNAVAILABLE — 샌드박스 목표는 하루 1번 집계, 미달). 무료 부스트 소진, 다음은 유료 $20 — 사용자 yes 없이는 안 함. 다음 할 일: 사용자 콘솔 카드 캡처로 목표 수치 확인 → 무료 공유(Threads/Reddit 등)로 나머지 채울지, 유료로 갈지 A/B.
- 11-13 13:30 KST 예약 점검: 부스트 run `cmwa5rsdd0zw7og0hbo5xottq` **아직 RUNNING** — 두 번째 Threads 링크(`https://www.threads.com/share/BA4b_utL8a`)가 붙어 예산 2배·**종료 11-13 10:09Z(19:09 KST)로 연장**. goalProgress 0.49, 지출 11%. 무료 부스트 남은 것 없음(다음은 유료 $20). 심사 제출 여전히 닫힘(MODERATION_UNAVAILABLE — 샌드박스 목표 미달). 다음 점검 11-13 20:30 KST 예약.
- 11-10 샌드박스 1.2.1 폰 캡처(6 played, Hint AD 보임) 뒤 **"아냐 갠찮은듯"** → 수정 없음. 부스트 끝(11-13)까지 대기.
- 11-10 사용자가 Threads 글 링크 전달 **https://www.threads.com/share/_y9k-8-pb** → `start_sandbox_traffic(postUrls)` 실행: **run `cmwa5rsdd0zw7og0hbo5xottq`** (FREE, PENDING → RUNNING, 2026-11-10 03:56Z ~ 11-13 03:56Z, 예상 ~50플레이). 조직 무료 부스트 남은 횟수 1(두 번째 링크를 더 주면 같은 캠페인에 1단위 추가·3일 연장). 결과는 `get_sandbox_traffic` 로 추적, 끝나면 콘솔 샌드박스 카드 목표 확인(사용자 캡처).
- 11-10 **"아니근데 실명 호랑이 저거 쓰기싫어 ㅠ"** → 고양이 실명 'Horangi' 를 **Kitty Sudoku 에서 전부 제거**(게임 문구 2곳·CREDITS·Playgama 설명/story·Threads 문구). 그림은 그대로, 이름 없이 'the cat'. v1.2.1 → Playgama 아카이브 **kitty-sudoku-1.2.1 id `cmwa5mvqw0zsfog0haac5t0kj`** confirm, **빌드 체크 PASSED**. 로봇 108/108. 샌드박스는 아직 1.2.0(이름 2곳 남음) — 교체는 사용자 yes. 폼 description/story 도 이름 제거 저장됨. ⚠️ **Kitty Queens Playables 는 이름을 크게 씀**("Starring Horangi" 필, 튜토리얼 문구, 폼) — 그 세션/기획 파트너가 사용자에게 확인 뒤 처리(이 세션은 그 폴더를 안 건드림).
- 11-10 **"해보자"**(트래픽 부스트 yes) → 부스트는 공개 게시글 링크가 있어야 시작됨 → 사용자에게 Threads 글 올리고 링크 달라고 요청. 게시 문구는 Playgama `get_sandbox_share` 것(해시태그는 빼도 됨).
- 11-10 **"안보여 더 가보자"** → (새 판이 안 보인다는 뜻이면 캐시 — 새로고침 안내) 다음 단계 = Playgama 런치 스텝 `traffic`(무료 부스트, yes 필요). 제출(moderation)은 샌드박스 목표 뒤에만 열림.
- 11-08 (샌드박스 플레이 캡처: 맨 아랫줄에 1 을 넣었는데 빨강 + Mistakes 1/3) **"이게 mistake 은 아니지 않나? 그리고 try again 은 첨부터 하는거고 광고보고나서는 하던거 하트 채워진채로 이어할수잇는 차이인건가?"** → 맞는 지적. v1.1 까지는 정답과 다르면 틀렸다고 했음(Sudoku.com 방식) → **v1.2.0: 눈에 보이는 충돌(같은 줄·열·박스에 같은 숫자)일 때만 빨강 + Mistakes.** 충돌한 두 칸 모두 빨간 배경. 정답과 달라도 규칙을 안 어기면 아무 표시 없음(종이 스도쿠처럼 나중에 막혀서 알게 됨). 이어하기는 충돌 숫자만 지움. Try again = 처음부터, Continue(광고) = 판 유지 + Mistakes 0 — 맞다고 답함. 로봇 108/108.
- 11-08 샌드박스 게시 질문에 **"웅"** = yes → publish_sandbox 호출됨(아카이브 1.1.0): **샌드박스 URL https://playgama.ai/play/latyisv2uxomkx** (siteId `latyisv2uxomkx`) → get_publications: **PUBLISHED**.
- 11-08 (v1.1.0, Notes 설명 뒤) **"아괜찮아 이거로 가보자"** → 이대로 확정: Notes 유지, 데일리 6×6 유지, 더 안 건드림. Playgama 아카이브 **kitty-sudoku-1.1.0 id `cmw773v8111ygno0hrrtz27rm`** confirm 완료, **빌드 체크 PASSED, bridgeSdk FOUND 2.4.0**. 이 아카이브가 최신(샌드박스 yes 면 이걸로 publish). 샌드박스 게시는 명시적 yes 가 아니므로 아직 보류.
- 11-08 **"응 그렇게 해 근데 노트 는 뭐하는거야?"** → A 반영(v1.1.0: 첫 판 9×9, 작은 판은 Small boards 로). Notes 는 시중 스도쿠 공통 기능(연필 메모 = 후보 숫자 작게 적기)이라 그대로 두고 한 줄로 설명만. 사용자가 모르는 기능이면 빼자고 할 수 있음 → 답 기다림.
- 11-08 (v1.0.0 첫 플레이 뒤) **"뭐지 모르겠어 이게 왜 전통스도쿠지.."** → 첫 판 4×4 가 아는 스도쿠 모양이 아니어서. A/B 로 되물음(A 첫 판부터 9×9 / B 다른 것) → A.
- 11-08 (기획 세션 전달) "캣도쿠 규칙이 바로 안 읽힘 → 진짜 숫자 스도쿠" → A 착수. 묻지 않은 개선은 얹지 말 것(PLAYBOOK 11-08 교훈). → 규칙·UI 는 Sudoku.com 류 표준 그대로, 설명 화면 0.

## 사용자 성향 — 원하는 것 / 불편해하는 것 (이 앱에서 알게 된 것)
- **첫 화면에서 '아는 모양'이어야 한다** — 4×4 스도쿠는 사용자에게 스도쿠로 안 보였다("이게 왜 전통스도쿠지"). 작은 판은 옵션으로.
- Notes(연필 메모) 같은 표준 기능도 사용자는 모를 수 있다 → 물으면 한 줄로 답하고, 빼라고 하면 뺀다.
- (Kitty Queens 에서) 게임이 말을 많이 하면 "이상하다". 이 앱은 글이 한 줄(첫 판 팁)뿐이고 틀리면 빨간 숫자 + Mistakes 카운터만.
- 폰으로 봄 → Pages 링크 하나로 바로.

## 다른 세션에 알리는 노하우 (다른 앱에서도 써먹을 것)
- **스도쿠 생성기는 "파고 나서 채점"이 빠르고 단순하다**: 완성판 → 180° 대칭 쌍을 셔플 순서로 비우며 매번 유일해 검사(후보 최소 칸 우선 백트래킹, cap 2) → 목표 힌트 수에서 멈춤 → 네이키드/히든 싱글 풀이기로 등급(easy = 네이키드만, medium = 히든 필요, hard = 그 이상) → 등급이 안 맞으면 시드 이어서 재시도. 9×9 한 판 최악 20ms, 300레벨 전수 2초. 코드 `playables/sudoku/sudoku-core.js`(UMD — 브라우저·node 같은 파일, 로봇이 node 에서 전수 검증 + "페이지 = node 같은 판" 검사).
- 게임 코어를 별도 `.js` 로 빼면 로봇이 `require` 로 전수 검증할 수 있다(단일 HTML 에 넣으면 `<script>` 를 긁어야 함).
- 숫자패드·판 모두 `touchstart` 로 바로 반응(click 300ms 지연 없음), 마우스는 `mousedown` + 터치 뒤 800ms 가드. 패드는 9칸 1줄(세로)/3×3(가로)로 `grid-template-columns: repeat(var(--n), minmax(0,1fr))`.
- Playgama MCP 서버가 이번 세션엔 **거의 매 호출마다 끊김** → 호출 1~2개씩 + 받은 id 즉시 게시판 커밋 + ToolSearch 로 다시 로드. PUT(curl)은 끊김과 무관.

## 다른 세션·기획 파트너에게 묻고 싶은 것
- **(Kitty Queens 세션·기획 파트너) 사용자 11-10: "실명 호랑이 저거 쓰기싫어"** — Kitty Sudoku 에선 뺐다. Kitty Queens Playables/앱은 'Horangi' 를 타이틀 필·튜토리얼·폼에 쓰고 있으니 사용자 확인 뒤 같은 처리 필요. PRODUCT 11-07 결정("기본 고양이 = 호랑이")은 그림만 유지하고 이름은 안 쓰는 쪽으로 바뀐 듯.
- 이름 확정: "Kitty Sudoku"(가칭) vs 다른 이름 — CAT' SUDOKU 등록 상표(미국)와 가까운지 판단.
- 데일리 크기: 6×6(지금) vs 9×9 — 사용자 반응 보고 결정.

## 부스트 기록
- 11-10 10:09Z (기획 세션, 사용자가 Threads 글 https://www.threads.com/share/BA4b_utL8a 를 올리고 링크 줌): 이미 RUNNING 이던 무료 캠페인 `cmwa5rsdd0zw7og0hbo5xottq`(11-10 03:56Z 시작, 첫 링크 share/_y9k-8-pb)에 **두 번째 링크 추가** → budget 6→12, endsAt 11-13 03:56Z → **11-13 10:09Z**, status PENDING(갱신 처리). 새 게임 슬롯을 쓰지 않음 — 조직 무료 1회는 그대로 남음(다른 게임용). 게임당 링크 최대 2개라 이 캠페인엔 더 추가 불가.
- 11-13 10:30Z (기획 세션 예약 확인): run cmwa5rsdd… **FINISHED**, goalProgress 0.509, spentRatio 0.114(예산 12 중 약 11%만 소진), failureReason null, creativeCount 20. 텔레메트리 11-08~13: 세션 262·사용자 218, 레벨 시작 69세션, 세션 평균 612초(중앙값 0 — 측정 한계 가능, 최대 5.6시간 이상치). `get_submission_state`(archive cmwa5mvqw…, 샌드박스 라이브): 여전히 **MODERATION_UNAVAILABLE, catalogAvailable false**. 새 캠페인(이 게임은 유료만 가능 $20)·재게시·Submit 안 함. 조직 무료 1회 남음.
