# ChatNav

ChatGPT에서 내가 보낸 질문을 검색하고 해당 위치로 이동하는 Chrome 확장 프로그램입니다.

## 설치와 사용

[Releases](https://github.com/guseoh/ChatNav/releases)에서 ChatNav 설치 ZIP을 내려받아 압축을 풉니다. Chrome의 chrome://extensions 에서 개발자 모드를 켜고 ‘압축해제된 확장 프로그램을 로드합니다’를 눌러 manifest.json이 있는 폴더를 선택하세요. 열려 있는 ChatGPT 탭을 새로고침하세요.

오른쪽 표시 위에 마우스를 올리면 질문 목록이 열립니다. 질문을 클릭하면 해당 위치로 이동합니다. 고정 후 왼쪽 경계를 드래그하면 너비를 바꿀 수 있습니다.

질문은 탭 메모리에서 처리하며 패널 너비와 고정 여부만 로컬에 저장합니다. 긴 대화의 일부 질문은 페이지에 다시 불러와야 합니다. 로그인된 ChatGPT의 UI 호환성은 검증 중입니다.

## 개발

Node.js 22 이상에서 node --test tests/*.test.js 로 테스트합니다. tests/demo.html은 예시 화면입니다. manifest.json 버전과 일치하는 v 태그를 푸시하면 GitHub Actions가 테스트 후 ZIP과 SHA-256을 게시합니다.

## v0.2.0

툴바의 말풍선 아이콘으로 현재 대화의 질문을 자동 탐색합니다. 탐색 중 본문이 움직일 수 있습니다. 본문에서 마우스 휠을 돌리면 중단합니다. 기존 설치 폴더의 파일을 교체한 후 확장 프로그램과 ChatGPT 탭을 새로고침하세요.

## Windows에서 Git으로 업데이트

PowerShell에서 최초 한 번만 실행합니다. Git for Windows가 필요합니다.

~~~powershell
git clone https://github.com/guseoh/ChatNav.git "$HOME\ChatNav"
explorer.exe "$HOME\ChatNav"
~~~

Chrome의 chrome://extensions 에서 기존 ZIP 설치본을 사용 중지하고 개발자 모드에서 복제한 ChatNav 폴더를 등록하세요. 이후 해당 폴더의 update.cmd를 더블클릭하거나 폴더 안에서 git pull --ff-only origin main 을 실행하세요. Chrome에서 확장 프로그램을 다시 로드한 후 ChatGPT 탭도 새로고침하세요. 이 방식은 최신 main을 가져오며 정식 릴리스보다 앞설 수 있습니다.
