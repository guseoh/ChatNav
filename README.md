# ChatNav

ChatGPT에서 내가 보낸 질문을 검색하고 해당 위치로 이동하는 Chrome 확장 프로그램입니다.

## 설치와 사용

[Releases](https://github.com/guseoh/ChatNav/releases)에서 ChatNav 설치 ZIP을 내려받아 압축을 풉니다. Chrome의 chrome://extensions 에서 개발자 모드를 켜고 ‘압축해제된 확장 프로그램을 로드합니다’를 눌러 manifest.json이 있는 폴더를 선택하세요. 열려 있는 ChatGPT 탭을 새로고침하세요.

오른쪽 표시 위에 마우스를 올리면 질문 목록이 열립니다. 질문을 클릭하면 해당 위치로 이동합니다. 고정 후 왼쪽 경계를 드래그하면 너비를 바꿀 수 있습니다.

질문은 탭 메모리에서 처리하며 패널 너비와 고정 여부만 로컬에 저장합니다. 긴 대화의 일부 질문은 페이지에 다시 불러와야 합니다. 로그인된 ChatGPT의 UI 호환성은 검증 중입니다.

## 개발

Node.js 22 이상에서 node --test tests/*.test.js 로 테스트합니다. tests/demo.html은 예시 화면입니다. manifest.json 버전과 일치하는 v 태그를 푸시하면 GitHub Actions가 테스트 후 ZIP과 SHA-256을 게시합니다.
