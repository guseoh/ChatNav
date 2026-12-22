<p align="center">
  <img src="icon128.png" width="96" alt="ChatNav 아이콘">
</p>

<h1 align="center">ChatNav</h1>

<p align="center">
  <b>긴 ChatGPT 대화에서, 내가 했던 질문으로 바로 이동하세요.</b><br>
  대화 오른쪽에 질문 목차를 띄워 주는 Chrome 확장 프로그램
</p>

<p align="center">
  <a href="https://github.com/guseoh/ChatNav/releases/latest"><img src="https://img.shields.io/github/v/release/guseoh/ChatNav?label=release" alt="최신 릴리스"></a>
  <a href="https://github.com/guseoh/ChatNav/actions/workflows/release.yml"><img src="https://github.com/guseoh/ChatNav/actions/workflows/release.yml/badge.svg" alt="테스트"></a>
  <img src="https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4" alt="Manifest V3">
  <img src="https://img.shields.io/badge/permissions-storage%20only-2ea44f" alt="storage 권한만 사용">
</p>

<p align="center">
  <img src="docs/screenshot-panel.png" width="860" alt="대화 오른쪽에 고정된 ChatNav 질문 목차. 지금 보고 있는 6번째 질문이 강조되어 있다">
</p>

---

## 왜 ChatNav인가요?

ChatGPT로 공부하거나 코딩하다 보면 하나의 대화가 수십, 수백 개의 질문으로 길어집니다. 그런데 정작 "아까 그 질문"을 다시 보려면 긴 답변들 사이를 한참 스크롤해야 합니다. ChatGPT는 긴 대화를 화면에 다 그려 두지 않고 보이는 부분만 렌더링하기 때문에, 브라우저의 찾기(Ctrl+F)로도 지나간 질문이 잡히지 않는 경우가 많습니다.

ChatNav는 **내가 보낸 질문만 뽑아 목차로 보여 주고, 클릭 한 번으로 그 위치로 데려다 줍니다.** 책의 목차처럼 대화의 흐름을 한눈에 보고, 원하는 지점으로 곧바로 이동할 수 있습니다.

| 이런 분께 | ChatNav가 해 주는 일 |
| :--- | :--- |
| 하나의 대화에서 길게 학습하는 분 | 질문 목록으로 학습 흐름을 한눈에 정리 |
| 코드 리뷰·디버깅을 이어서 하는 분 | 이전에 물어본 에러나 코드 질문으로 즉시 복귀 |
| 긴 문서 작업·리서치를 하는 분 | 질문 검색으로 원하는 맥락을 바로 찾기 |

## 주요 기능

- **질문 목차 패널.** 화면 오른쪽의 얇은 막대(미니 레일)에 마우스를 올리면 내 질문 목록이 펼쳐집니다. 지금 보고 있는 질문은 강조 표시로 따라다닙니다.
- **클릭 한 번으로 이동.** 화면에서 사라진 오래된 질문도 위치를 찾아가 화면 상단에 맞춰 보여 줍니다. 아주 긴 답변이나 수만 픽셀 길이의 대화에서도 동작하도록 설계했습니다.
- **스크롤 없는 전체 목록.** 대화를 열면 ChatGPT가 이미 가진 대화 데이터에서 질문 전체를 바로 불러옵니다. 처음부터 끝까지 스크롤해서 질문을 모을 필요가 없습니다.
- **알아보기 쉬운 목록.** 질문 아래에 답변의 첫 제목을 함께 보여 줘 "다음 진행" 같은 질문도 구분됩니다. 마크다운 기호는 지우고, 글 없이 파일만 보낸 질문은 파일 이름으로 표시합니다.
- **질문 검색.** 키워드로 질문과 답변 제목을 걸러 내고 일치하는 부분을 강조합니다. `Enter`를 누르면 첫 번째 결과로 이동합니다.
- **이전 위치로 돌아가기.** 이동하기 전 위치를 최대 20개까지 기억해 두어 `↩` 버튼으로 되돌아갈 수 있습니다.
- **고정 모드.** 패널을 화면 오른쪽에 고정하면 대화 본문이 패널 너비만큼 비켜 줍니다. 왼쪽 경계를 드래그해 너비(240–440px)를 조절할 수 있습니다.
- **툴바 팝업.** 확장 프로그램 아이콘을 누르면 현재 대화의 질문 목록이 열리고, 질문을 누르면 그 위치로 이동합니다.
- **전체 탐색.** 질문 위치를 찾지 못했을 때 대화를 자동으로 훑으며 모든 질문의 위치를 다시 확인합니다. 본문에서 휠·터치·방향키로 스크롤하거나 `Esc`를 누르면 언제든 중단됩니다.

<p align="center">
  <img src="docs/screenshot-search.png" width="720" alt="질문 검색창에 '격리'를 입력해 두 개의 질문만 걸러지고 일치하는 글자가 강조된 모습">
</p>

<sub>스크린샷은 실제 ChatNav 스크립트를 예시 대화 화면에 실행해 촬영했습니다.</sub>

## 개인정보와 권한

ChatNav는 **외부 서버로 아무것도 보내지 않습니다.** 질문 내용은 사용자의 브라우저 안에서만 처리됩니다.

- **요청하는 권한은 `storage` 하나뿐입니다.** 동작하는 사이트도 `https://chatgpt.com/*`으로 제한됩니다.
- **전체 질문 목록**은 사용자가 이미 로그인한 ChatGPT 페이지에서, ChatGPT 자신의 대화 데이터를 같은 사이트 안에서 읽어 옵니다. 제3자 서버를 거치지 않습니다.
- **질문 목록과 위치 정보**는 `chrome.storage.session`에 탭별로 임시 저장됩니다. 탭을 닫으면 지워지고, 브라우저를 종료해도 남지 않습니다. 탭 간에 공유되지 않으며 최근 대화 8개, 대화당 질문 1,000개까지만 보관합니다.
- **영구 저장되는 값**은 패널 너비와 고정 여부뿐입니다(`chrome.storage.local`).

## 설치

### 방법 1. 릴리스 ZIP으로 설치 (권장)

1. [최신 릴리스](https://github.com/guseoh/ChatNav/releases/latest)에서 `ChatNav-<버전>.zip`을 내려받아 압축을 풉니다. 같은 페이지의 `.sha256` 파일로 무결성을 확인할 수 있습니다.
2. Chrome 주소창에 `chrome://extensions`를 입력하고 오른쪽 위의 **개발자 모드**를 켭니다.
3. **압축해제된 확장 프로그램을 로드합니다**를 눌러 `manifest.json`이 있는 폴더를 선택합니다.
4. 열려 있는 ChatGPT 탭을 새로고침합니다.

새 버전으로 업데이트할 때는 같은 폴더의 파일을 새 ZIP 내용으로 바꾼 뒤, `chrome://extensions`에서 ChatNav를 새로고침하고 ChatGPT 탭도 새로고침하세요.

### 방법 2. Git으로 설치하고 최신 상태 유지 (Windows)

릴리스보다 앞선 최신 `main`을 쓰고 싶다면 Git으로 복제해 두고 업데이트할 수 있습니다. [Git for Windows](https://git-scm.com/download/win)가 필요합니다.

```powershell
git clone https://github.com/guseoh/ChatNav.git "$HOME\ChatNav"
```

```powershell
explorer.exe "$HOME\ChatNav"
```

`chrome://extensions`에서 기존 ZIP 설치본이 있다면 사용 중지하고, 복제한 `ChatNav` 폴더를 위와 같은 방법으로 로드하세요. 이후에는 폴더 안의 `update.cmd`를 더블클릭하면 최신 버전을 받아 옵니다. 업데이트 후 확장 프로그램과 ChatGPT 탭을 새로고침하세요.

## 사용법

| 동작 | 방법 |
| :--- | :--- |
| 질문 목록 열기 | 화면 오른쪽의 미니 레일에 마우스 올리기 |
| 질문으로 이동 | 목록에서 질문 클릭 (미니 레일의 막대도 클릭 가능) |
| 질문 검색 | 패널 상단 검색창에 입력, `Enter`로 첫 결과 이동 |
| 이전 위치로 | 패널의 `↩` 버튼 |
| 이전·다음 질문 | 패널 푸터의 ∧ ∨ 버튼 |
| 패널 고정 / 해제 | `고정` 버튼, 고정 후 왼쪽 경계를 드래그해 너비 조절 |
| 패널 닫기 | `✕` 버튼 또는 `Esc` (검색어가 있으면 먼저 검색어를 지움) |
| 위치 다시 확인 | `전체 탐색` 버튼, 스크롤하거나 `Esc`를 누르면 중단 |

## 동작 원리

ChatGPT는 긴 대화에서 화면 밖의 메시지를 지우고 스크롤할 때 다시 그리는 **가상화(virtualization)** 방식을 씁니다. 그래서 "지금 화면에 없는 질문"으로 이동하는 일이 생각보다 까다롭습니다. ChatNav는 이 문제를 다음과 같이 풉니다.

1. **목록은 데이터에서, 위치는 화면에서.** 질문 목록과 순서는 대화 데이터에서 가져와 정본으로 삼고, 실제 위치는 화면에 그려진 질문에서 측정해 기억합니다.
2. **하나의 질문, 하나의 ID.** 같은 질문이 메시지 ID나 대화 블록 키 등 여러 이름으로 나타나도 하나로 묶어 중복과 순서 어긋남을 막습니다.
3. **추정 → 탐색 → 정렬.** 저장된 위치가 있으면 먼저 그곳으로 이동하고, 대화 높이가 크게 바뀌었으면 그 값을 버립니다. 이후 목록상의 비율로 대략적인 위치를 추정하고, 화면의 대화 블록 번호를 읽어 방향을 잡은 뒤 질문이 나타날 때까지 단계적으로 다가갑니다.
4. **안착 검증.** 도착한 뒤에도 레이아웃이 흔들리면 여러 번 다시 맞추고, 질문이 잠시 사라지면 한 번 다시 찾습니다. 끝내 확인하지 못하면 원래 위치로 되돌리고 안내 문구를 띄웁니다.

## 알려진 제한

- ChatGPT는 공식 확장 API를 제공하지 않습니다. 화면 구조가 바뀌면 일부 기능이 동작하지 않을 수 있으며, 그때는 업데이트로 대응합니다.
- 질문 위치를 찾지 못했다는 안내가 나오면 **전체 탐색**으로 위치를 갱신해 주세요.
- 현재 Chrome(및 Chromium 기반 브라우저)의 `chatgpt.com`만 지원합니다.

## 프로젝트 구조

| 파일 | 역할 |
| :--- | :--- |
| `manifest.json` | 확장 프로그램 설정 (Manifest V3, `storage` 권한) |
| `adapter.js` | 화면과 대화 데이터에서 질문 추출, 질문 목록과 ID 관리 (`QuestionIndex`) |
| `travel.js` | 스크롤 컨테이너 탐지, 질문 위치 탐색과 안착, 현재 위치 추적 |
| `panel.js` | 페이지 안 패널 UI(Shadow DOM), 이벤트 처리, 캐시 동기화 |
| `popup.html` · `popup.js` | 툴바 아이콘 팝업 (질문 목록과 이동) |
| `worker.js` | 서비스 워커, 탭별 세션 캐시 저장·정리 |
| `update.cmd` | Windows용 Git 업데이트 스크립트 |
| `tests/` | Node 단위 테스트와 실제 Chrome 회귀 테스트 |

## 개발

빌드 단계 없이 소스 파일이 그대로 확장 프로그램이 됩니다. 저장소 폴더를 `chrome://extensions`에 로드해 바로 확인할 수 있습니다.

테스트는 Node.js 22 이상에서 실행합니다.

```powershell
node --test tests/*.test.js
```

`tests/chrome.test.js`는 실제 Chrome을 헤드리스로 띄워 패널 클릭과 이동 결과를 검사합니다. Chrome이 기본 경로(`/usr/bin/google-chrome`)에 없으면 건너뛰며, Windows에서는 `CHROME_BIN`으로 경로를 지정해 실행할 수 있습니다.

```powershell
$env:CHROME_BIN = 'C:\Program Files\Google\Chrome\Application\chrome.exe'; node --test tests/chrome.test.js
```

### 릴리스

1. `manifest.json`의 `version`을 올리고 `RELEASE.md`에 이번 릴리스 노트를 작성합니다.
2. `main`에 커밋한 뒤 버전과 같은 `v` 태그(예: `v0.4.0`)를 푸시합니다.
3. GitHub Actions가 테스트를 통과하면 ZIP과 SHA-256 파일을 첨부한 릴리스를 자동으로 게시합니다. 릴리스 본문은 `RELEASE.md` 내용이 사용됩니다.

## 변경 이력

버전별 변경 사항은 [Releases](https://github.com/guseoh/ChatNav/releases)에서 확인할 수 있습니다.

---

<sub>ChatNav는 개인이 만든 비공식 도구이며 OpenAI와 관련이 없습니다. ChatGPT는 OpenAI의 상표입니다.</sub>
