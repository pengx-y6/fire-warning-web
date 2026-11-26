const previousRender = render;

let edgeDashboard = null;
let edgeLatest = null;
let edgeLoading = false;

const liveStyle = document.createElement("style");
liveStyle.textContent = `
  #fire-current-frame {
    display: block;
    width: 100%;
    max-height: 420px;
    object-fit: contain;
    background: #111827;
    margin-top: 10px;
  }
  .live-details { white-space: pre-line; }
`;
document.head.appendChild(liveStyle);

render = function () {
  const savedDate = document.getElementById("event-date")?.value || "";
  const savedKeyword =
    document.getElementById("event-keyword")?.value || "";

  previousRender();
  if (page !== "fire") return;

  document.getElementById("event-date").value = savedDate;
  document.getElementById("event-keyword").value = savedKeyword;

  if (!edgeDashboard || !edgeLatest) {
    renderEventResults();
    return;
  }

  const cards = document.querySelectorAll("#content .kpis .card");
  const fireData = edgeDashboard.fire || {};
  const latency = fireData.alarmLatencyMs;

  if (cards[0]) {
    cards[0].querySelector(".metric").textContent =
      fireData.state || "—";
    cards[0].querySelector(".sub").textContent = "当前现场状态";
  }

  if (cards[1]) {
    cards[1].querySelector(".sub").textContent =
      "近期每帧平均推理时间";
  }

  if (cards[2]) {
    cards[2].querySelector(".metric").innerHTML =
      `${latency == null ? "—" :
        Number(latency).toLocaleString("zh-CN")}<small>ms</small>`;
    cards[2].querySelector(".sub").textContent =
      "最近一次本地网页告警显示时延";
  }

  const cam = edgeLatest.cameras?.["CAM-01"];
  const feedBox = document.querySelector(
    "#content .detail-layout .card .fire-placeholder"
  );

  if (feedBox && cam) {
    feedBox.replaceChildren();

    const title = document.createElement("strong");
    title.textContent =
      `CAM-01｜${cam.online ? "在线" : "离线"}｜${cam.state}`;
    feedBox.appendChild(title);

    if (cam.online) {
      const img = document.createElement("img");
      img.id = "fire-current-frame";
      img.alt = "CAM-01 实时带框画面";
      img.src =
        `${FIRE_API_BASE}/api/fire/frame/CAM-01?t=${Date.now()}`;
      feedBox.appendChild(img);
    }
  }

  const detailBox = document.querySelector(
    "#content .detail-layout .card:nth-child(2) .fire-placeholder"
  );

  if (detailBox && cam) {
    const detections = cam.detections?.map(item =>
      `${item.class === "fire" ? "火焰" : "烟雾"} ` +
      `${(item.confidence * 100).toFixed(1)}%`
    ).join("、") || "当前未检出火／烟";

    detailBox.classList.add("live-details");
    detailBox.textContent =
      `模型：${edgeLatest.model}\n` +
      `摄像头：${cam.state}\n` +
      `识别结果：${detections}\n` +
      `火焰持续：${cam.durations?.fire ?? 0} 秒\n` +
      `烟雾持续：${cam.durations?.smoke ?? 0} 秒\n` +
      `传感器：尚未接入`;
  }

  $("status").textContent =
    cam?.online ? "● 现场识别服务在线" : "● 摄像头异常";
  $("message").textContent =
    "正在展示电脑本地 AI Edge 处理后的识别结果。";
  $("source").textContent = "现场数据已连接";
  $("updated").textContent =
    "采集时间：" +
    new Date(edgeDashboard.collectedAt).toLocaleString("zh-CN");

  renderEventResults();
};

async function refreshEdgeData() {
  if (edgeLoading) return;
  edgeLoading = true;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const paths = [
      "/api/edge/dashboard",
      "/api/fire/latest",
      "/api/fire/events"
    ];

    const responses = await Promise.all(paths.map(path =>
      fetch(FIRE_API_BASE + path, {
        cache: "no-store",
        signal: controller.signal,
        headers: { "ngrok-skip-browser-warning": "1" }
      })
    ));

    if (responses.some(response => !response.ok)) {
      throw new Error("现场接口不可用");
    }

    const [dashboard, latest, events] =
      await Promise.all(responses.map(response => response.json()));

    if (!Array.isArray(events)) {
      throw new Error("事件数据格式错误");
    }

    edgeDashboard = dashboard;
    edgeLatest = latest;
    eventState.rows = events;
    eventState.connected = true;
    data = dashboard;
    mode = "live";
  } catch {
    edgeDashboard = null;
    edgeLatest = null;
    eventState.rows = [];
    eventState.connected = false;
    data = null;
    mode = "empty";
  } finally {
    clearTimeout(timeout);
    edgeLoading = false;
    render();
  }
}

function refreshCameraFrame() {
  if (page !== "fire" ||
      document.visibilityState !== "visible" ||
      !edgeLatest?.cameras?.["CAM-01"]?.online) return;

  const img = document.getElementById("fire-current-frame");
  if (img) {
    img.src =
      `${FIRE_API_BASE}/api/fire/frame/CAM-01?t=${Date.now()}`;
  }
}

refreshEdgeData();
setInterval(refreshEdgeData, 5000);
setInterval(refreshCameraFrame, 2000);