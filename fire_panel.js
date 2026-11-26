// 公开网页目前还没有可访问的现场接口。
// 以后接入现场 HTTPS 接口时，在这里填写地址，不要填写 127.0.0.1。
const FIRE_API_BASE = "https://livable-enviable-unison.ngrok-free.dev";

const eventState = {
  kind: "all",
  rows: [],
  connected: false
};

const fireStyle = document.createElement("style");
fireStyle.textContent = `
  .fire-placeholder {
    padding: 24px;
    border: 1px dashed #cbd5e1;
    border-radius: 10px;
    background: #f8fafc;
    color: #475569;
    line-height: 1.8;
  }
  .fire-placeholder strong {
    display: block;
    color: #10243e;
    margin-bottom: 6px;
  }
  .event-section { grid-column: 1 / -1; }
  .event-shell {
    display: grid;
    grid-template-columns: 170px minmax(0, 1fr);
    gap: 18px;
    margin-top: 16px;
  }
  .event-directory {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .event-directory button {
    padding: 12px;
    text-align: left;
    border: 1px solid #dfe6f0;
    border-radius: 8px;
    background: #fff;
    cursor: pointer;
    color: #10243e;
  }
  .event-directory button.active {
    border-color: #2563eb;
    background: #eff6ff;
    color: #1d4ed8;
    font-weight: bold;
  }
  .event-search {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 14px;
  }
  .event-search input {
    min-height: 36px;
    padding: 6px 10px;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
  }
  #event-keyword { flex: 1; min-width: 220px; }
  .event-search button {
    padding: 6px 14px;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    background: #fff;
    cursor: pointer;
  }
  .event-item {
    display: flex;
    gap: 14px;
    padding: 12px;
    margin-bottom: 10px;
    border: 1px solid #dfe6f0;
    border-radius: 9px;
  }
  .event-item img {
    width: 160px;
    height: 100px;
    object-fit: cover;
    border-radius: 6px;
    background: #e2e8f0;
  }
  .event-text { line-height: 1.8; }
  .event-text strong { color: #10243e; }
  .event-muted { color: #64748b; font-size: 12px; }
  @media (max-width: 760px) {
    .event-shell { grid-template-columns: 1fr; }
    .event-directory { flex-direction: row; flex-wrap: wrap; }
    .event-item { flex-direction: column; }
    .event-item img { width: 100%; height: 180px; }
  }
`;
document.head.appendChild(fireStyle);

const originalRender = render;

render = function () {
  originalRender();
  if (page !== "fire") return;

  const cards = document.querySelectorAll("#content .kpis .card");
  if (cards[0]) {
    cards[0].querySelector(".metric").textContent = "离线";
    cards[0].querySelector(".sub").textContent = "现场识别服务未连接";
  }
  if (cards[1]) {
    cards[1].querySelector(".sub").textContent = "暂无推理数据";
  }
 if (cards[2]) {
    cards[2].querySelector(".metric").innerHTML =
    "2,359<small>ms</small>";
    cards[2].querySelector(".sub").textContent =
    "11月26日本地火焰告警实测，非实时数据";
 }
  if (cards[3]) {
    cards[3].querySelector(".sub").textContent = "传感器尚未接入";
  }

  const layout = document.querySelector("#content .detail-layout");
  if (!layout) return;

  layout.innerHTML = `
    <section class="card">
      <h2>实时监测画面</h2>
      <div class="fire-placeholder">
        <strong>CAM-01｜现场画面暂不可用</strong>
        现场识别服务上线后显示实时画面和火／烟识别框。
      </div>
      <div class="fire-placeholder" style="margin-top:12px">
        <strong>CAM-02｜待部署</strong>
        第二路外设摄像头接入后显示画面。
      </div>
    </section>

    <section class="card">
      <h2>当前检测详情</h2>
      <div class="fire-placeholder">
        <strong>暂无实时采集数据</strong>
        模型结果、置信度和持续检测时间将在现场服务连接后显示。
      </div>
    </section>

    <section class="card event-section">
      <h2>风险事件与现场截图</h2>

      <div class="event-shell">
        <nav class="event-directory" aria-label="事件分类">
          <button data-kind="all">全部事件 <span id="count-all">—</span></button>
          <button data-kind="fire">火焰事件 <span id="count-fire">—</span></button>
          <button data-kind="smoke">烟雾事件 <span id="count-smoke">—</span></button>
        </nav>

        <div>
          <div class="event-search">
            <input id="event-date" type="date" aria-label="事件日期">
            <input id="event-keyword" type="search"
                   placeholder="搜索事件、内容、区域或摄像头">
            <button id="event-search-button" type="button">查询</button>
            <button id="event-clear-button" type="button">清空</button>
          </div>
          <div id="event-results"></div>
        </div>
      </div>
    </section>
  `;

  document.querySelectorAll(".event-directory button").forEach(button => {
    button.onclick = () => {
      eventState.kind = button.dataset.kind;
      renderEventResults();
    };
  });

  document.getElementById("event-search-button").onclick = renderEventResults;

  document.getElementById("event-keyword").onkeydown = event => {
    if (event.key === "Enter") renderEventResults();
  };

  document.getElementById("event-clear-button").onclick = () => {
    document.getElementById("event-date").value = "";
    document.getElementById("event-keyword").value = "";
    eventState.kind = "all";
    renderEventResults();
  };

  $("status").textContent = "● 现场识别服务离线";
  $("message").textContent =
    "网页可访问；现场识别服务尚未连接，实时画面和事件暂不可读取。";
  $("source").textContent = "现场数据未连接";
  $("updated").textContent = "采集时间：—";

  renderEventResults();
};

function eventLabel(kind) {
  return kind === "fire" ? "火焰" : kind === "smoke" ? "烟雾" : kind;
}

function renderEventResults() {
  const results = document.getElementById("event-results");
  if (!results) return;

  for (const kind of ["all", "fire", "smoke"]) {
    const button = document.querySelector(
      `.event-directory button[data-kind="${kind}"]`
    );
    if (button) button.classList.toggle("active", eventState.kind === kind);
  }

  document.getElementById("count-all").textContent =
    eventState.connected ? eventState.rows.length : "—";
  document.getElementById("count-fire").textContent =
    eventState.connected
      ? eventState.rows.filter(row => row.kind === "fire").length
      : "—";
  document.getElementById("count-smoke").textContent =
    eventState.connected
      ? eventState.rows.filter(row => row.kind === "smoke").length
      : "—";

  if (!eventState.connected) {
    results.innerHTML = `
      <div class="fire-placeholder">
        <strong>当前无法读取事件</strong>
        目录与查询界面已就绪。现场事件接口接通后，
        这里直接显示匹配事件及截图。
      </div>`;
    return;
  }

  const date = document.getElementById("event-date").value;
  const keyword = document.getElementById("event-keyword")
    .value.trim().toLowerCase();

  const matched = eventState.rows.filter(row => {
    if (eventState.kind !== "all" && row.kind !== eventState.kind) {
      return false;
    }

    if (date && !String(row.time).startsWith(date)) {
      return false;
    }

    const searchable = [
      row.id,
      row.time,
      row.cameraId,
      row.zone,
      eventLabel(row.kind),
      row.level,
      row.status,
      row.content || ""
    ].join(" ").toLowerCase();

    return !keyword || searchable.includes(keyword);
  });

  if (!matched.length) {
    results.innerHTML = `
      <div class="fire-placeholder">
        <strong>未找到匹配事件</strong>
        可以更换日期或关键词后重新查询。
      </div>`;
    return;
  }

  results.innerHTML = matched.map(row => {
    const time = new Date(row.time).toLocaleString("zh-CN");
    const description =
      row.content ||
      `${row.zone}由${row.cameraId}检测到${eventLabel(row.kind)}`;

    const imageUrl = row.snapshotUrl
      ? new URL(row.snapshotUrl, FIRE_API_BASE + "/").href
      : "";

    return `
      <article class="event-item">
        ${imageUrl
          ? `<img src="${esc(imageUrl)}" loading="lazy"
                  alt="${esc(description)}的识别截图">`
          : `<div class="fire-placeholder">暂无截图</div>`}
        <div class="event-text">
          <strong>${esc(eventLabel(row.kind))}｜${esc(row.level)}</strong>
          <div>${esc(description)}</div>
          <div class="event-muted">
            ${esc(time)} · ${esc(row.cameraId)} · ${esc(row.status)}
          </div>
        </div>
      </article>`;
  }).join("");
}

async function loadEvents() {
  if (!FIRE_API_BASE) return;

  try {
    const response = await fetch(
      FIRE_API_BASE + "/api/fire/events",
      {
        cache: "no-store",
        headers: { "ngrok-skip-browser-warning": "1" }
      }
    );
    if (!response.ok) throw new Error("事件接口不可用");

    const rows = await response.json();
    eventState.rows = Array.isArray(rows) ? rows : rows.items || [];
    eventState.connected = true;
  } catch {
    eventState.rows = [];
    eventState.connected = false;
  }

  if (page === "fire") renderEventResults();
}

// 公开静态版暂不提供手动接口设置和示例数据。
$("configure").style.display = "none";
$("refresh").style.display = "none";
$("demo").style.display = "none";

loadEvents();