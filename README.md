# TIL Blog

`til-md/` 폴더의 `.md` 파일을 그대로 보여주는 읽기 전용 블로그입니다.

## 폴더 구조
```
til-md/          ← TIL 글 (.md)
public/          ← CSS
server.js        ← 서버
railway.json     ← Railway 배포 설정
```

## 글 추가
1. `til-md/` 안에 `YYMMDD_TIL.md` 형식으로 파일 추가 (예: `til-md/261203_TIL.md`)
2. GitHub에 push → Railway가 자동 재배포

- 제목: 본문에 `# 제목`이 있으면 그걸 쓰고, 없으면 파일명 날짜로 `2026.12.03 TIL`
- 목록 미리보기: `### 오늘 배운 것` 아래 항목들

## 로컬 실행
```
npm install
npm run dev
```
→ http://localhost:3000

## Railway 배포
1. 이 폴더를 GitHub 저장소로 push
2. Railway → New Project → Deploy from GitHub repo → 저장소 선택
3. Settings → Networking → Generate Domain

`npm start`와 `PORT` 환경변수를 자동으로 사용하므로 추가 설정은 필요 없습니다.
선택 환경변수: `SITE_TITLE` (블로그 제목)
