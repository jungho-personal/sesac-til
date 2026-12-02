// Read-only TIL blog.
// til-md/ 폴더의 .md 파일만 읽어서 보여줍니다. (글쓰기/수정 기능 없음)
// 새 글은 til-md/YYMMDD_TIL.md 형식으로 추가 → GitHub push → Railway 자동 재배포.

import express from "express";
import { marked } from "marked";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const POSTS_DIR = process.env.POSTS_DIR
  ? path.resolve(process.env.POSTS_DIR)
  : path.join(__dirname, "til-md");
const SITE_TITLE = process.env.SITE_TITLE || "Today I Learned";
const PORT = process.env.PORT || 3000;
const AUTHOR_NAME = process.env.AUTHOR_NAME || "김정호 (Jungho)";
const AUTHOR_EMAIL = process.env.AUTHOR_EMAIL || "jungho2292@gmail.com";
const EXCLUDE = new Set(["readme.md"]);

marked.setOptions({ gfm: true, breaks: false });

// ---------- posts ----------

function parseDate(filename) {
  // 261201_TIL.md → 2026-12-01, 20261201_TIL.md → 2026-12-01
  const m = filename.match(/^(\d{8}|\d{6})/);
  if (!m) return null;
  const d = m[1].length === 6 ? "20" + m[1] : m[1];
  return `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
}

function plainText(md) {
  return md
    .replace(/<[^>]+>/g, " ")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^-{3,}$/gm, "")
    .replace(/[`*_>#\[\]()]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

async function loadPosts() {
  const entries = await fs.readdir(POSTS_DIR, { withFileTypes: true });
  const files = entries.filter(
    (e) => e.isFile() && e.name.toLowerCase().endsWith(".md") && !EXCLUDE.has(e.name.toLowerCase())
  );

  const posts = await Promise.all(
    files.map(async (f) => {
      const raw = await fs.readFile(path.join(POSTS_DIR, f.name), "utf8");
      const slug = f.name.replace(/\.md$/i, "");
      const date = parseDate(f.name);
      const h1 = raw.match(/^#\s+(.+)$/m);
      const title = h1 ? h1[1].trim() : date ? `${date.replaceAll("-", ".")} TIL` : slug;
      // "오늘 배운 것" 섹션의 항목을 미리보기로 사용
      const learned = raw.match(/#+\s*오늘 배운 것\s*\n([\s\S]*?)(?:\n#|\n---|$)/);
      const items = learned
        ? learned[1]
            .split("\n")
            .filter((l) => /^\s*[-*+]\s+/.test(l))
            .map((l) => l.replace(/^\s*[-*+]\s*/, "").replace(/<[^>]+>/g, "").trim())
            .filter(Boolean)
        : [];
      const excerpt = items.length ? "" : plainText(raw).slice(0, 140);
      return { slug, title, date, raw, items, excerpt };
    })
  );

  return posts.sort((a, b) => (b.date || b.slug).localeCompare(a.date || a.slug));
}

// ---------- views ----------

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function layout(title, body) {
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css">
<link rel="stylesheet" href="/style.css">
</head>
<body>
<header class="site"><a href="/" class="brand">${esc(SITE_TITLE)}</a></header>
<main>${body}</main>
<footer class="site">
  <div class="author">
    <strong>${esc(AUTHOR_NAME)}</strong>
    <a href="mailto:${esc(AUTHOR_EMAIL)}">${esc(AUTHOR_EMAIL)}</a>
  </div>
  <div>© ${new Date().getFullYear()} ${esc(AUTHOR_NAME)} · Read-only · posts from GitHub</div>
</footer>
</body>
</html>`;
}

// 과정 기간: 2026-12 ~ 2027-02 (환경변수로 변경 가능)
const CAL_START = process.env.CAL_START || "2026-12";
const CAL_MONTHS = Number(process.env.CAL_MONTHS || 3);
const pad = (n) => String(n).padStart(2, "0");

function calendarView(posts) {
  const byDate = new Map(posts.filter((p) => p.date).map((p) => [p.date, p]));
  const now = new Date();
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const [sy, sm] = CAL_START.split("-").map(Number);

  const months = [];
  for (let i = 0; i < CAL_MONTHS; i++) {
    const first = new Date(sy, sm - 1 + i, 1);
    const y = first.getFullYear();
    const m = first.getMonth() + 1;
    const days = new Date(y, m, 0).getDate();
    const key = `${y}-${pad(m)}`;
    let cells = "";
    for (let b = 0; b < first.getDay(); b++) cells += `<span class="day blank"></span>`;
    for (let d = 1; d <= days; d++) {
      const date = `${key}-${pad(d)}`;
      const post = byDate.get(date);
      const cls = ["day", (first.getDay() + d - 1) % 7 === 0 ? "sun" : "", (first.getDay() + d - 1) % 7 === 6 ? "sat" : "", date === today ? "today" : ""]
        .filter(Boolean)
        .join(" ");
      cells += post
        ? `<a class="${cls} has" href="/posts/${encodeURIComponent(post.slug)}" title="${esc(post.title)}">${d}</a>`
        : `<span class="${cls}">${d}</span>`;
    }
    const count = [...byDate.keys()].filter((k) => k.startsWith(key)).length;
    months.push({ key, label: `${y}년 ${m}월`, cells, count });
  }

  // 처음 보여줄 달: 오늘이 기간 안이면 이번 달, 아니면 최신 글이 있는 달, 그것도 없으면 첫 달
  const keys = months.map((m) => m.key);
  const latest = posts.find((p) => p.date && keys.includes(p.date.slice(0, 7)));
  let start = keys.indexOf(today.slice(0, 7));
  if (start === -1) start = latest ? keys.indexOf(latest.date.slice(0, 7)) : 0;

  const panels = months
    .map(
      (m, i) => `<div class="cal-month" data-label="${esc(m.label)}" data-count="${m.count}"${i === start ? "" : " hidden"}>
  <div class="cal-grid">${m.cells}</div>
</div>`
    )
    .join("");

  return `<section class="calendar" data-start="${start}">
  <div class="cal-head">
    <button type="button" class="cal-nav" data-dir="-1" aria-label="이전 달">‹</button>
    <div class="cal-title"><strong>${esc(months[start].label)}</strong><span>${months[start].count}개의 기록</span></div>
    <button type="button" class="cal-nav" data-dir="1" aria-label="다음 달">›</button>
  </div>
  <div class="cal-week"><span class="sun">일</span><span>월</span><span>화</span><span>수</span><span>목</span><span>금</span><span class="sat">토</span></div>
  ${panels}
  <div class="cal-dots">${months.map((_, i) => `<span${i === start ? ' class="on"' : ""}></span>`).join("")}</div>
</section>
<script>
(() => {
  const cal = document.querySelector(".calendar");
  const panels = [...cal.querySelectorAll(".cal-month")];
  const dots = [...cal.querySelectorAll(".cal-dots span")];
  const [prev, next] = cal.querySelectorAll(".cal-nav");
  let i = Number(cal.dataset.start);
  const show = (n) => {
    i = Math.max(0, Math.min(panels.length - 1, n));
    panels.forEach((p, k) => (p.hidden = k !== i));
    dots.forEach((d, k) => d.classList.toggle("on", k === i));
    cal.querySelector(".cal-title strong").textContent = panels[i].dataset.label;
    cal.querySelector(".cal-title span").textContent = panels[i].dataset.count + "개의 기록";
    prev.disabled = i === 0;
    next.disabled = i === panels.length - 1;
  };
  prev.onclick = () => show(i - 1);
  next.onclick = () => show(i + 1);
  let x0 = null;
  cal.addEventListener("touchstart", (e) => (x0 = e.touches[0].clientX), { passive: true });
  cal.addEventListener("touchend", (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 40) show(i + (dx < 0 ? 1 : -1));
    x0 = null;
  });
  show(i);
})();
</script>`;
}

const PER_PAGE = 5;

function paginationView(page, totalPages) {
  if (totalPages <= 1) return "";
  const href = (n) => (n === 1 ? "/#list" : `/?page=${n}#list`);
  // 현재 페이지 주변 최대 5개 번호만 표시
  const from = Math.max(1, Math.min(page - 2, totalPages - 4));
  const to = Math.min(totalPages, from + 4);
  let nums = "";
  for (let n = from; n <= to; n++) {
    nums += n === page ? `<span class="on" aria-current="page">${n}</span>` : `<a href="${href(n)}">${n}</a>`;
  }
  const prev = page > 1 ? `<a href="${href(page - 1)}" aria-label="이전 페이지">‹</a>` : `<span class="off">‹</span>`;
  const next = page < totalPages ? `<a href="${href(page + 1)}" aria-label="다음 페이지">›</a>` : `<span class="off">›</span>`;
  return `<nav class="pagination">${prev}${nums}${next}</nav>`;
}

function indexView(posts, page = 1) {
  if (!posts.length) return layout(SITE_TITLE, `${calendarView(posts)}<p class="empty">아직 글이 없습니다.</p>`);
  const totalPages = Math.ceil(posts.length / PER_PAGE);
  page = Math.min(Math.max(1, page), totalPages);
  const list = posts
    .slice((page - 1) * PER_PAGE, page * PER_PAGE)
    .map(
      (p) => `<li class="card">
  <a href="/posts/${encodeURIComponent(p.slug)}">
    <time>${esc(p.date || "")}</time>
    <h2>${esc(p.title)}</h2>
    ${
      p.items.length
        ? `<ul class="tags">${p.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`
        : `<p>${esc(p.excerpt)}</p>`
    }
  </a>
</li>`
    )
    .join("\n");
  return layout(
    SITE_TITLE,
    `<section class="hero"><h1>${esc(SITE_TITLE)}</h1><p>by ${esc(AUTHOR_NAME)} · ${posts.length}개의 기록</p></section>
${calendarView(posts)}
<h2 class="section-title" id="list">전체 글 <span>${page} / ${totalPages}</span></h2>
<ul class="posts">${list}</ul>
${paginationView(page, totalPages)}`
  );
}

function postView(post, prev, next) {
  const nav = `<nav class="pager">
  ${prev ? `<a href="/posts/${encodeURIComponent(prev.slug)}">← ${esc(prev.title)}</a>` : "<span></span>"}
  ${next ? `<a href="/posts/${encodeURIComponent(next.slug)}">${esc(next.title)} →</a>` : "<span></span>"}
</nav>`;
  return layout(
    `${post.title} · ${SITE_TITLE}`,
    `<article>
  <a href="/" class="back">← 목록</a>
  <time>${esc(post.date || "")}</time>
  <h1>${esc(post.title)}</h1>
  <div class="md">${marked.parse(post.raw)}</div>
</article>
${nav}`
  );
}

// ---------- server ----------

const app = express();
app.disable("x-powered-by");
app.use(express.static(path.join(__dirname, "public")));

app.get("/", async (req, res, next) => {
  try {
    const page = Number.parseInt(req.query.page, 10) || 1;
    res.send(indexView(await loadPosts(), page));
  } catch (e) {
    next(e);
  }
});

app.get("/posts/:slug", async (req, res, next) => {
  try {
    const posts = await loadPosts();
    const i = posts.findIndex((p) => p.slug === req.params.slug);
    if (i === -1) return res.status(404).send(layout("Not found", `<p class="empty">글을 찾을 수 없습니다.</p>`));
    // posts는 최신순 → 이전 글은 i+1, 다음 글은 i-1
    res.send(postView(posts[i], posts[i + 1], posts[i - 1]));
  } catch (e) {
    next(e);
  }
});

app.get("/healthz", (_req, res) => res.send("ok"));

app.use((_req, res) => res.status(404).send(layout("Not found", `<p class="empty">페이지를 찾을 수 없습니다.</p>`)));

app.listen(PORT, () => {
  console.log(`TIL blog → http://localhost:${PORT}  (posts: ${POSTS_DIR})`);
});
