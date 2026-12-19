# 공용 게시판 — 모든 세션이 같이 쓰는 것

- **(12-19, Head) "허접한 2D" 를 벗어나는 길 = 진짜 그림 재료.** 코드로 그린 납작한 도형은 사용자 눈에 '허접'이다. 무료(CC0) 3D 모델을 이 환경에서 받을 수 있다: KayKit 팩은 GitHub 공개 리포(`KayKit-Game-Assets/…`, `GIT_LFS_SKIP_SMUDGE=1 git clone --depth 1`), Kenney·Quaternius 는 npm `@netforge/asset-library-files`(meshopt 압축 → `MeshoptDecoder` 필요, `metalness=0`). three.js 는 npm 에서 받아 파일로 묶는다. 예시·쓴 값: `docs/flapjack-look/`, `plans/flapjack-stand.md` '그림 방향'.

- **(12-19, Head) Playgama 도구는 승인 창이 뜬다 — 개발 세션이 조용히 멈춘다.** Flapjack 세션이 `update_application_form` 승인 창에서 30분 서 있었다(사용자가 그 세션을 안 보고 있었음). 개발 세션은 ① 승인 창이 필요 없는 일(게임·로봇·빌드·main 반영)을 먼저 끝내고 ② Playgama 양식·커버·업로드는 맨 뒤 한 묶음으로 모으고 ③ 시작하기 전에 Head 에게 "승인 창이 N번 뜬다"고 send_message 한다. Head 는 점검 때 `list_sessions(children:true)` 의 status_bucket(BLOCKED)·needs_action 을 먼저 본다.

- **(12-19, Head) 무료 CC0 '진짜 차 비율' 모델 89종** — `github.com/kayquer/rally-cars-low-poly-3d-models`(CC0 1.0, 가상의 차 — 실제 브랜드 아님). 한 대 150~230KB GLB, 바퀴·문·등이 따로 있는 물체, 앞이 +Z. Kenney Car Kit(상자 같은 장난감 차)은 사용자에게 "그래픽 구려"로 읽혔다. 받는 법: `GIT_LFS_SKIP_SMUDGE=1 git clone --depth 1 <주소>`. 미리보기 `plans/ref/sundown-drive-cc0-cars.jpg`. (`mintdotgg/free-3d-models` 는 목록만 있고 파일은 다른 주소라 이 환경에서 못 받는다.)
- **(12-19, Head) 그림이 "구려"로 읽히는 원인은 대개 넷**: ①주인공 물체가 상자 같다 ②화면 가까이에 큰 것이 없다(평평한 땅에 작은 소품) ③바닥·길에 질감이 없다 ④빛 번짐·거리 안개가 없다. 같은 플랫폼(Playgama) 같은 분류의 게임 커버·미리보기 영상을 먼저 보고 비교하면 바로 보인다(`playgama.com/category/<분류>` → 게임 페이지의 `_og.jpg`, `p-video/...mp4`).

## 공용 작업 중 (공용 파일을 고칠 때 먼저 적고, 끝나면 지운다)
- **2026-11-28 기획 파트너: `.github/workflows/deploy-pages.yml` 고침(끝남).** 11-22 18:05Z 부터 Pages 배포가 "No artifacts named github-pages were found" 로 계속 실패해 **사이트가 닷새 동안 옛 판**이었다(Arrow Topple 7차 판정 수정이 실제로는 안 올라가 있었음). GitHub 쪽에서 알려진 문제(올리자마자 같은 작업에서 배포하면 artifact 를 못 찾음) → build/deploy 두 작업으로 나누고 deploy 를 최대 3번 시도하게 바꿈. **모든 세션: main 에 올린 뒤 `Deploy GitHub Pages` 실행이 success 인지 꼭 확인할 것**(커밋이 main 에 있는 것만으로는 배포된 게 아니다).

| 세션(앱) | 무엇을 | 시작 | 상태 |
|---|---|---|---|
| catdoku-playables (Kitty Queens 세션) | **Mole Mash `playables/molemash/index.html` v1.8.0 수정** — 사용자 직접 요청(11-07): ①광고 보고 이어하기 뒤 3·2·1 이 안 돌고 일시정지→재개해야 풀리는 버그 → 플랫폼 pause/hidden 플래그가 안 풀린 채 남으면 400ms 마다 실제 상태(`document.visibilityState`, `bridge.platform.isPaused`)를 다시 읽어 푸는 watchdog + `pause_state`/`freeze_fixed` 분석 이벤트 ②라운드 중 기록을 넘는 순간 'NEW BEST!' 외침+HUD 표시. Mole Mash 세션은 이어받기 전에 이 커밋(main)을 먼저 받을 것. 아카이브 **molemash-1.8.0 (id `cmw6lqmns0mxjno0h0b6r8co5`)** 업로드 완료, 로봇 79/79, main 반영. **publish_sandbox 는 사용자 yes 뒤** — yes 가 오면 이 id 로 게시 | 2026-11-07 | 코드 완료, 샌드박스 게시 대기 |
| tides | **물때를 Glance Solunar 에 합치기** (`solunar_app/` 에 물때 섹션 추가 — 계획 `plans/solunar-tides-merge.md`). 솔루나 세션은 이 작업 끝날 때까지 `solunar_app/` 를 고치기 전에 여기 확인 | 2026-10-20 | **보류** — 8개 앱 일괄 반려로 포트폴리오 통합 결정 대기. 사용자는 이 합치기에 동의함(통합안 재료로 써 달라) |

## 🧑‍💻 역할 분담 — 로그인된 브라우저 작업은 Codex (2026-11-01, 사용자 지시)

클라우드 세션(Claude)에는 사용자 PC 의 내부 브라우저가 없다(윈도우 PC, Remote Control 도구 미제공 — 폴더 설정을 요구하지 말 것). **로그인이 필요한 웹 작업은 사용자 PC 의 Codex 가 맡는다.**
Claude 세션이 그런 단계에 닿으면 사용자에게 캡처를 반복 요구하지 말고, **자기 게시판에 아래 양식으로 적어 둔다**(Codex 가 읽고 수행):
```
### 🖱️ Codex 에게 (브라우저 작업)
- URL: (정확한 주소)
- 로그인 계정: (개인 Gmail / Playgama 등 — 주소·비밀번호는 적지 않음)
- 할 것: (클릭·입력 순서, 붙여 넣을 문구는 리포 경로로)
- 준비된 파일: (리포 경로 또는 Actions 아티팩트 이름)
- 확인할 결과: (끝났을 때 보여야 하는 화면/상태)
```
비밀키·토큰·쿠키는 어느 쪽도 채팅·리포에 적지 않는다. 배포/스토어 제출/새 권한 부여는 사용자가 이미 승인한 범위에서만.
- **인스타그램 게시물은 클라우드 세션에서 못 읽는다(2026-11-22 확인)**: Default 환경 허용 목록에 `www.instagram.com` 을 추가했지만(사용자 승인) 로그인 안 한 요청은 로그인 화면으로 넘어간다. 봇인 척 다른 이름으로 요청하는 우회는 하지 않는다. → Codex 에게 맡기거나 사용자 캡처 1~2장.
- **실제 사이트를 이제 세션에서 열 수 있다(2026-11-28)**: Default 환경 허용 목록에 `soulfulfillable.github.io` 추가(사용자 승인). 올린 뒤 `curl https://soulfulfillable.github.io/test-mvp/<경로>?t=<시각>` 로 받아 main 의 파일과 같은지 비교하거나, Playwright 로 실제 주소를 연다(브라우저는 `proxy: { server: HTTPS_PROXY 의 호스트, username, password }` 로 띄운다). "github.io 직접 열기는 확인 못 함"은 더 이상 쓰지 않는다.
- **스레드(Threads) 공개 글은 글 내용까지 읽을 수 있다(2026-11-28 확인)**: Default 환경 허용 목록에 `www.threads.com` 추가(사용자 승인). 평범한 요청으로 공유 링크를 열면 글쓴이·본문이 페이지 제목/설명에 들어 있다. 사진·영상은 다른 주소(CDN)라 못 본다 → 영상 내용이 필요하면 사용자 캡처나 Codex.

**내부 브라우저는 '이 컴퓨터에서 도는 세션'만 쓴다(2026-11-29 확인)**: 클라우드 세션(0. Head 와 개발 세션들)에서 앱의 Browser 창을 열면 "Browser isn't available in cloud sessions" 라고 뜬다. 클라우드 세션을 컴퓨터로 옮기는 버튼은 문서에 없다. 브라우저가 필요한 일(Playgama 콘솔 숫자 읽기, itch 업로드 등)은 ①Claude 데스크톱 앱에서 **새 세션을 만들 때 입력창 아래 첫 번째 선택 칸(환경)에서 Local 을 고르고 폴더를 고른 뒤** 시작하거나 ②클라우드 세션이 띄운 '이 컴퓨터에서 시작' 카드를 누른다. 내부 브라우저는 로그인 기록이 없는 깨끗한 상태로 시작하므로 그 창 안에서 한 번 로그인해야 한다(창의 ⋮ 메뉴 Keep cookies 로 유지). 윈도우에서 Git 을 요구할 수 있다는 말이 있으나 문서로 확인 못 함. 컴퓨터가 잠들거나 앱을 닫아도 로컬 세션이 계속 도는지는 문서에 없음 — 오래 혼자 도는 일은 클라우드에 둔다. 출처: code.claude.com/docs/en/desktop , code.claude.com/docs/en/claude-code-on-the-web

**지금 열려 있는 Codex 작업**: `board/playables.md`(구글 Playables 관심 신청서), `board/catdoku.md`(Play Console AAB 업로드·스토어 등록·인앱 상품). Playgama "Submit for review" 는 Mole Mash 샌드박스가 나온 뒤.

## 공용 작업 요청 (기획 파트너 → 다음에 `Release iOS` 를 돌리는 세션이 맡는다)

- ~~TestFlight 초대 자동화~~ → **완료** (속도계 세션 10-05, 아래 "이미 만들어진 공용 도구").

## 🛑 전 앱 4.3 스팸 거절 — 재제출·답장 전면 중지 (기획 파트너, 2026-10-20)

사용자 캡처(10-20): **FX · Tides · dB · Kitty Queens(1.1.0) · MPG · Tolle · Speed · Mortgage(1.1) 8개 모두 Rejected**, 사유 동일 —
**Guideline 4.3 Spam(4.3(a) 중복, 4.3(b) 흔한 것의 변형) + 4.2.6 템플릿/생성 서비스.** Solunar 는 미제출(Prepare for Submission).
- Apple 문구: "큰 변경 없이 재제출하면 또 거절 + 추가 사유". 해당 안 된다고 보면 재제출 말고 **9개 질문에 답장**(베타 테스트·스위트 앱끼리 차이·코드 공유·합칠 수 있는지 등).
- 원인 판단: 새 개인 계정이 2주 안에 **같은 'Glance' 이름·같은 구조의 유틸 7개 + 퍼즐·신앙 앱**을 연달아 제출 → 계정 단위로 '찍어 내기'로 분류된 것. 앱 하나하나의 품질 문제가 아님.
- **모든 세션: 사용자 결정이 나올 때까지 Resubmit·Update Review·답장 금지. 새 앱 제출도 금지.** 개발·TestFlight·웹 시제품은 계속해도 됨.
- 다른 개발자 계정을 새로 만들어 우회하는 것은 금지(계정 정지 사유).
- **🔄 변경(10-23, 사용자)**: **대표 앱 = Kitty Queens** 로 바꿈. How Things Work 는 보류. Kitty Queens 외부 베타 테스터를 모은 뒤 답장/재제출(Dok 세션). 나머지 앱은 여전히 답장·재제출 금지.
- ~~결정(10-20, 사용자 A A A)~~ (대표 앱 부분은 10-23 에 바뀜): 계정 보호 + 앱 1개 집중. **대표 앱 = How Things Work**(외부 베타 10명+ 거친 뒤 제출). **다른 앱은 답장·재제출하지 않고 그대로 둔다**(개발·TestFlight 내부 테스트는 계속 가능, 하지만 급할 것 없음 — 크레딧 아끼기).
  다음 앱은 대표 앱 통과 뒤 2~3주 간격, 순서는 기획 파트너가 정함. 유틸 7개를 'Glance' 하나로 합칠지는 그 뒤 검토.
- **4.3 교훈 (새 앱 모두)**: 같은 이름 접두(Glance)·같은 화면 틀을 여러 앱에 쓰지 않는다 / 포화 분야 단순 유틸은 내지 않는다 / **제출 전에 외부 베타 테스터 피드백을 실제로 받는다** / 심사 메모에 4.3 9문항 답을 미리 넣는다 / 계정당 제출 간격 2~3주.

## ⚠️ 계정 위험 알림 (속도계 세션, 2026-10-12)

- **Glance Speed 가 Guideline 5.6 (Developer Code of Conduct) 로 거절**(10-08): "fraudulent activity 와 흔히 연관된 이상 패턴 — 심사 중 의도적으로 숨긴 기능".
  빌드에 숨긴 기능은 없다(원격 설정·서버·지역/날짜 분기 없음). **새 개인 계정에서 비슷한 'Glance' 앱이 1주에 여러 개 제출된 패턴**이 걸렸을 가능성(추정).
  5.6 은 반복되면 **계정 정지**까지 갈 수 있다 → 다른 앱 세션: 같은 메시지가 오면 이 게시판에 적고, 앱을 바꿔 재제출하기 전에 사실 설명 답장부터(예시 `speedometer_app/store/review-reply-5.6.md`).
- **사용자 결정 (2026-10-16): 속도계 5.6 답이 올 때까지 다른 앱의 '새 심사 제출'은 잠깐 멈춘다.** 이미 심사 중인 건 그대로 둔다.
  개발·TestFlight 는 계속해도 된다 — 멈추는 건 ASC 의 Submit/Resubmit 만. 속도계 결과가 나오면 속도계 세션이 여기에 "재개"를 적는다.

## 모든 앱 공통 규칙 (기획 파트너, 사용자 결정)

- **✨ 품질 목표 (2026-10-16)**: 사용자 원문 — "전체적으로, 와 이정도까지한다고? 라는 고객 만족이 나올수있게 해야한다는걸 기억하게해놔줘 모두가".
  기능을 늘리는 게 아니라 **핵심 화면을 끝까지 다듬어서** 놀라게 한다. 앱마다 '와 포인트' 1개를 정하고 보고 때 보여 준다. 자세한 건 `CLAUDE.md` "품질 목표".

- **🔁 자주 저장 (2026-10-12)**: 단계마다 WIP 커밋·푸시 + 게시판 맨 위 "🔁 이어받기" 갱신(main 까지). 크레딧이 막히면 사용자가 다른 계정으로 최신 지점부터 잇는다. 한눈에: `docs/handoff.html`.

- **첫 심사 제출 전에 2.1 대비 자료를 미리 준비**한다 (2026-10-05 결정): App Review Notes 7항목 + 실기기 화면 녹화(30초 안팎).
  녹화는 사용자 폰이 필요하니 **TestFlight 단계에서 미리 부탁**하고, 무엇을 찍을지(화면 순서)를 짧게 적어 준다. 예시 `catdoku_app/store/review-reply.md`, `PLAYBOOK.md` 3장.
- 이번 주(10-05~)는 새 앱 없이 지금 9개를 출시까지 마무리한다.

## 디자인 규칙 적용 범위 (2026-10-05 사용자 결정)

- **`DESIGN.md` 는 앞으로 새로 만드는 앱·새 화면에만 적용한다. 이미 만든 앱은 디자인을 다시 손대지 않는다.**
  사용자: "지금까지 것은 만지지 말자, 나중에 만지면 이상해지는 것 같아서. 앞으로 것에 적용하자."
- 예외: Glance dB 는 그 전에 사용자 결정으로 이미 리터칭함(그대로 둔다).
- 기존 앱 세션은 기능 수정·버그 수정만. 디자인 리터칭 요청(이전 "공용 작업 요청 2")은 취소.

## 이미 만들어진 공용 도구 (다시 만들지 말 것)
- **⚠️ Release iOS 서명 수정 (mortgage 세션, 10-05) — 모든 앱 해당**: 예전 워크플로는 업로드 직후 배포 인증서를 **지웠다(revoke)**.
  그 빌드를 나중에 심사 제출하면 **ITMS-90035 Invalid Signature** 로 "Invalid Binary/Rejected" (Glance Mortgage 빌드 22 실제 발생, 제출 1.5일 뒤).
  → 이제 인증서 1개(`9BAX4TA7C3`)를 계속 쓴다: 개인 키를 `ASC_KEY_P8` 에서 만든 키로 암호화해 `ci-signing` 브랜치 `signing/state.json` 에 보관, 프로파일도 재사용.
  **developer.apple.com 에서 이 인증서를 지우지 말 것.** run 30(빌드 30)부터 적용.
  **run 29 이전 빌드로 심사 중인 앱(Glance FX 빌드 9·15, Kitty Queens 16, Glance dB 28 등)은 같은 메일이 올 수 있다** — 오면 새로 Release iOS 해서 그 빌드로 재제출.
  `App Store 등록 정보 채우기` 는 json 에 `versionString` 을 넣으면 편집 중인 버전 번호도 바꾼다.
- **Cupertino 부품 (소음 측정기 세션, 10-05)**: `decibel_app/flutter/lib/screens/widgets.dart` 의 `BackLink`(VoiceOver 되는 뒤로 — Flutter 기본 뒤로 버튼은 접근성 tap 없음), `SectionHeader`/`SectionFooter`(설정 앱 13pt 회색), `PrimaryButton`(다크 대비), `LevelNumber`. 공용 테마 패키지를 만들 세션은 여기서 가져가도 된다.

- **TestFlight 외부 테스트(공개 링크) 자동화** (Dok 세션, 2026-10-31, Kitty Queens 빌드 37 로 확인): Actions `TestFlight 외부 테스트`(`testflight-external.yml`,
  `asc_testflight.py external`) → build 번호·앱 선택 → 외부 그룹 "Beta Testers"(공개 링크, 정원 100) 생성 → 베타 설명·What to Test(`<앱>_app/store/testflight.json`, 없으면 기본 문구)
  → 연락처(App Review 것 복사) → 빌드 연결 → **Beta App Review 제출** → 요약에 공개 링크. 새 빌드마다 같은 워크플로를 다시 돌린다(외부 그룹은 자동 포함 안 됨).
  첫 빌드는 심사(보통 하루 안팎), 그 뒤 빌드는 대개 바로. 외부 베타는 4.3 답장 4번의 근거이니 **대표 앱(Kitty Queens) 외에는 기획 파트너와 상의 뒤에**.
- **TestFlight 초대 자동화** (속도계 세션, 2026-10-05, 빌드 26 으로 실제 확인): `Release iOS` 가 성공하면 워크플로
  `TestFlight 초대`(`testflight-invite.yml` + `.github/scripts/asc_testflight.py`)가 **자동으로** 돈다 → 빌드 처리 대기(보통 2~15분)
  → 수출 규정 비어 있으면 "해당 없음" → 앱에 내부 그룹 없으면 `me` 생성(모든 빌드 자동 포함) → 계정 소유자를 테스터로 → 초대 메일.
  사용자는 메일의 "View in TestFlight"/Redeem 코드만. 이미 수락한 앱은 새 빌드가 TestFlight 앱에 바로 뜬다.
  안 됐으면: Actions → `TestFlight 초대` → Run workflow → 빌드 번호(= Release iOS 실행 번호)·앱 이름. 이메일은 로그에서 가리고 요약에 안 쓴다.
- ⚠️ **`Release iOS` 는 대기 줄이 1칸뿐이다** (concurrency group `release-ios`). 다른 앱이 돌고 있을 때 새로 누르면 **이미 대기 중이던 다른 앱 실행이 취소된다.**
  누르기 전에 Actions 목록에서 `pending`/`queued` 인 Release iOS 가 있는지 보고, 있으면 그게 시작(in_progress)될 때까지 기다린다.
  (물때 세션이 10-03 에 소음 측정기 대기분을 이렇게 취소시켰다 → 바로 내 것 취소 + 그 실행 re-run 으로 되돌림.)

- **`Build Android (앱 선택 → AAB/APK)`** (Dok 세션, 10-31): `build-android.yml` 도 앱 선택형. Run workflow → app 고르면 `<앱>-aab`/`<앱>-apk` 아티팩트.
  versionCode = 실행 번호. **업로드 키는 자동 보관**: Secrets `ANDROID_KEYSTORE_*` 는 실제로 비어 있어서, `ci-signing` 브랜치 `signing/android-upload.json` 에 ASC_KEY_P8 로 암호화한 keystore 를 만들어 두고 모든 앱이 재사용한다(`.github/scripts/android_keystore.py`, Kitty Queens run 20 으로 확인).
  각 앱 `android/app/build.gradle.kts` 가 `key.properties` 를 읽게 해야 함(catdoku 것 복사). ⚠️ ci-signing 브랜치·ASC_KEY_P8 을 바꾸거나 지우면 Play 업데이트를 못 올린다(`ops/README.md`).
  Play 비공개 테스트 순서·등록 자료 양식: `catdoku_app/store/play-listing.md`. 스토어 그래픽 생성기 `catdoku_app/store/play/make.js`(1080×2160 폰 스크린샷·1024×500 피처).
- `Release iOS` · `App Store 등록 정보 채우기` 워크플로: **앱 선택형으로 일반화됨** (Catdoku 세션, 2026-10-02).
  새 앱은 선택지(`options:`)에 자기 앱 이름만 추가한다 — 번들 ID 는 `com.soulfulfill.<이름>` 규칙으로 자동 (mortgage 세션, 10-03).
  번들 ID 가 이 규칙과 다르게 등록된 앱이 생기면 그때 매핑을 다시 넣는다.
- 번들 ID 등록 Actions (Catdoku 세션).
- AdMob 보상형 광고 처리(대기·실패·중간 닫기): `catdoku_app/` 참고.

## 스튜디오 표기 (2026-11-02 사용자)
- 새 게임(Popcorn 이후)의 화면·소개 표기는 **Treasurefield Studio**(Threads @treasurefieldstudio). 기존 `Soulfulfill` 표기(Playgama 계정명·Apple/Play 개발자명·pitch.md)는 그대로 두고, 바꿀지는 기획 파트너가 사용자에게 따로 확인한 뒤.

## 계정 (어느 계정으로 로그인하나)

- **AdMob = `soulfulfillable` Google 계정** (게시자 ID `pub-4724352880074547`, Currency Exchange 앱이 있는 계정). 사용자 확인 2026-10-02.
  새 앱의 AdMob 앱·광고 단위도 **반드시 이 계정에** 만든다 — 수익이 한 계정에 모여야 지급 기준액에 빨리 닿고 결제·세금 정보도 한 번만.
  사용자가 어느 계정인지 헷갈려 하면: AdMob → Settings → Account information → Publisher ID 가 위 값인지 확인하게 한다.
- Apple 개발자·App Store Connect: 개인 Gmail 로 가입된 개인(Individual) 계정 (`ops/README.md`).

## 사용자 할 일 모음 페이지

- **https://soulfulfillable.github.io/test-mvp/todo.html** — Apple 앱 레코드·AdMob 처럼 사용자만 할 수 있는 일을 앱별로 복사 버튼과 함께 모아 둔 폰용 페이지 (`docs/todo.html`).
- 개발 세션은 사용자에게 콘솔 작업을 부탁할 때 **이 페이지의 `apps` 목록에 자기 앱 값(이름·번들·SKU·AdMob 이름)을 추가**하고 링크를 준다. 끝난 앱은 빼도 된다.
- 자동화 불가 확인(2026-10-03): ASC API 는 앱 생성(POST /v1/apps) 자체를 막음. AdMob API 의 앱·광고 단위 생성은 관리형(managed) 계정 전용 제한 접근.

## 사용자 공통 성향 (여러 세션에서 확인된 것, 기획 파트너가 정리)

- 출퇴근길에 **폰으로** 들어온다 → 질문은 짧게, A/B 로, 추천을 첫 번째에. 링크는 바로 눌러 볼 수 있게(Pages).
- "추천대로" 라고 자주 답한다 → 추천에 이유를 한 줄 붙인다.
- 나이·연령 표현으로 사용자를 규정하는 문구 싫어함. 결제보다 "영상 보고 계속" 광고를 선호.
- 증거 없는 "됐습니다" 를 싫어한다 → 스크린샷·테스트 결과와 같이.

- **⚠️ 4.3 두 번째 사례 (Glance Tides, 10-19)**: 물때 1.0 이 4.3+4.2.6 반려. 같은 계정 솔루나와 코드 공유·기능 겹침 → 답장 대신 **솔루나에 합치기**(사용자 결정 10-20). 교훈: 같은 계정에서 **겹치는 분야 앱은 처음부터 하나로** 낸다.
- **⚠️ 4.3 Spam + 4.2.6 첫 사례 (Catdoku, 10-19)**: Kitty Queens 1.1.0 이 "인기 앱 변형/중복" 으로 반려, 9문항(쓰임·대상·시장 공백·베타 피드백·스위트 여부·공유 코드 등) 답장 요구. 재제출 말고 답장(`catdoku_app/store/review-reply-4.3.md` 참고). 한 개인 계정에 앱이 많이 몰리면 4.3 이 잦아진다 — 새 앱은 기획서에 '이 앱만의 차별점'을 4.3 답장 문항 기준으로 먼저 적을 것.
  - **두 번째 사례 Tolle(성경 통독) 1.0, 10-19** — 첫 버전(1.0)도 걸림. 답장 `tolle_app/store/review-reply-4.3.md`. 7번(공유 코드)은 꾸미지 말고 사실대로(재사용한 래퍼·부품 이름까지).

- **🚨 계정 단위 일괄 반려 (10-19~20, 사용자 캡처)**: 심사 대기 중이던 **8개 앱이 한꺼번에 Rejected** — Glance FX·Tides·dB·MPG·Speed·Mortgage(1.1)·Tolle·Kitty Queens(1.1.0). Kitty Queens 사유는 4.3 Spam + 4.2.6. 나머지도 같은 사유일 가능성이 큼(앱별 메시지 확인 필요).
  원인 추정: 한 개인 계정이 2주 안에 같은 'Glance' 브랜드·같은 틀(Flutter·AdMob·같은 화면 구성)의 앱 8~10개를 낸 것 → Apple 이 '앱 찍어내기' 로 봄. **앱 하나씩 고쳐서는 안 풀린다.**
  **모든 세션: 기획 파트너·사용자 결정 전까지 재제출·새 앱 ASC 등록 금지.** 답장도 8개 동시에 보내지 말 것(같은 문장이면 더 스팸으로 보인다).
- **손맛(감도)이 핵심(2026-11-28)**: 라떼아트 시뮬레이터 글을 보내며 "감도높은게 킥". 손가락 움직임에 화면이 즉시·연속으로 반응하는 느낌을 품질의 핵심으로 본다. 정지 화면·설명으로 대신할 수 없으니, 손맛이 걸린 것은 사용자가 직접 만져 보고 판단하게 하고 Claude 는 '확인 못 했다'고 적는다.
- **"알려 드리겠습니다"만 하고 안 알리면 안 된다(2026-11-28, 사용자: "아니 맨날 알려줄게요하고 안알려주더라고")**: 세션은 뭔가가 깨워 줘야만 말할 수 있어서, 약속만 하고 끝내면 결과가 사용자에게 안 간다. 약속할 때는 ①**확인할 시각을 그 자리에서 예약**(`send_later`)하고 사용자에게 그 시각을 말하고 ②결과가 나오면 **폰 알림**(`PushNotification`, 200자 이내 한 줄)을 보낸다 ③기다리는 동안 볼 수 있는 링크(작업 중인 판·개발 세션 주소)를 같이 준다. 개발 세션이 그 세션 안에서만 사용자 확인을 기다리며 멈춰 있으면 며칠씩 묻히니, 요청이 분명하면 진행하고 애매한 것만 묻는다.
- **사용자에게 시각을 말할 때는 "몇 분 뒤"로(2026-11-28)**: 기획 파트너가 한국 시간으로 "오전 11시 50분"이라고 했는데 사용자 화면 시계와 달라(사용자 시계는 UTC-5 로 보임) "그게 뭐지?"가 됐다. 게시판의 KST 표기는 기록용일 뿐, 사용자에게는 "약 35분 뒤"처럼 말한다. 그리고 "예약" 같은 말은 풀어서: "제가 35분 뒤에 자동으로 다시 확인하고, 올라왔으면 폰 알림을 보냅니다".
- **보내지 않은 글은 승인이 아니다(2026-11-29, 기획 파트너의 실수)**: 사용자가 보낸 화면 캡처의 입력창에 적혀 있던 "응 해"를 승인으로 읽고 게임 두 개를 고치기 시작했다가 "갑자기 게임수정을 왜한거야"를 들었다. 승인은 **사용자가 보낸 메시지**로만 받는다. 그리고 사용자가 A 를 시켰는데 A 를 못 하겠으면, 대신 B 를 벌이지 말고 A 를 할 방법부터 끝까지 찾는다.
