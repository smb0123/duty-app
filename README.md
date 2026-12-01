# 근무 일정 시나리오 (React + Vite + Turso + GitHub Pages)

비밀번호를 입력해야 데이터를 볼 수 있고, 데이터는 비밀번호로 암호화되어 Turso에 저장됩니다.

## 환경변수
- `VITE_TURSO_URL` = `https://DB이름-계정.turso.io` (대시보드의 libsql:// 주소에서 앞부분만 https:// 로 변경)
- `VITE_TURSO_TOKEN` = Turso 대시보드에서 만든 **full-access 토큰**

테이블(`kv`)은 처음 접속할 때 자동으로 만들어집니다.

## 로컬 실행
```
npm install
cp .env.example .env.local    # 값 채우기 (Windows PowerShell: Copy-Item .env.example .env.local)
npm run dev
```

## GitHub Pages 배포
1. 저장소에 이 폴더 내용을 올립니다 (기본 브랜치 main, .github 폴더 포함).
2. Settings → Secrets and variables → Actions → **Variables** 에 `VITE_TURSO_URL`, `VITE_TURSO_TOKEN` 추가.
3. Settings → Pages → Source 를 **GitHub Actions** 로 변경.
4. main 에 push 하면 자동 배포됩니다.

## 비밀번호 사용법
- 배포 후 **관리자가 가장 먼저 접속**해서 비밀번호(8자 이상)를 설정합니다. 처음 접속한 사람이 설정하게 되므로 팀원에게 주소를 알리기 전에 먼저 하세요.
- 이후 접속자는 비밀번호를 입력해야 들어올 수 있습니다. 팀원에게 비밀번호를 알려주세요.
- "🔑 비밀번호 변경"은 현재 비밀번호를 아는 사람이면 할 수 있습니다. 변경하면 다른 사람은 새 비밀번호로 다시 들어와야 합니다.
- **비밀번호를 잊으면 데이터를 복구할 수 없습니다.** 엑셀 내보내기로 주기적으로 백업하세요.
- 이전 버전(암호화 없음)에 저장된 데이터가 있으면, 비밀번호를 처음 설정할 때 자동으로 암호화되어 유지됩니다.

## 보안 한계
- 서버가 없는 구조라 DB 토큰이 사이트 코드에 포함됩니다. 그래서 비밀번호를 모르는 사람은 내용을 읽을 수 없지만(암호문만 보임), 토큰을 꺼내 쓰면 데이터를 지우거나 덮어쓸 수는 있습니다. 이런 경우 백업을 불러와 다시 입력하고, 토큰을 재발급해 변수만 바꿔 재배포하세요.
- 암호문은 누구나 내려받아 비밀번호를 대입해 볼 수 있으므로, 쉬운 비밀번호는 위험합니다. 길고 추측하기 어려운 비밀번호를 쓰세요.
