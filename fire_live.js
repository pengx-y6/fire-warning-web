const previousRender = render;

let edgeDashboard = null;
let edgeLatest = null;
let edgeLoading = false;
let currentFrameUrl = null;
let frameDecodeInFlight = false;
let streamController = null;
let streamActive = false;
let nextStreamRetryAt = 0;

// Keep the same image element when dashboard data refreshes, so video does not
// flash or restart every five seconds.
const cameraImage = document.createElement("img");
cameraImage.id = "fire-current-frame";
cameraImage.alt = "CAM-01 实时带框画面";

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

  paintLiveView(true);
};

function paintLiveView(updateEvents) {
  if (!edgeDashboard || !edgeLatest) {
    if (updateEvents) renderEventResults();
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
    let title = feedBox.querySelector("strong");
    if (cameraImage.parentElement !== feedBox) {
      feedBox.replaceChildren();
      title = document.createElement("strong");
      feedBox.appendChild(title);
      if (cam.online) feedBox.appendChild(cameraImage);
    } else if (!cam.online) {
      cameraImage.remove();
    }
    title.textContent =
      `CAM-01｜${cam.online ? "在线" : "离线"}｜${cam.state}`;
    if (cam.online) syncCameraStream();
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

  if (updateEvents) renderEventResults();
}

async function refreshEdgeData() {
  if (edgeLoading) return;
  edgeLoading = true;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  let eventsChanged = false;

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

    eventsChanged = JSON.stringify(events) !== JSON.stringify(eventState.rows);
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
    if (page === "fire" && edgeDashboard && edgeLatest &&
        cameraImage.isConnected) {
      paintLiveView(eventsChanged);
    } else {
      render();
    }
    syncCameraStream();
  }
}

function showStreamFrame(jpeg) {
  if (frameDecodeInFlight) return;
  frameDecodeInFlight = true;

  const url = URL.createObjectURL(new Blob([jpeg], { type: "image/jpeg" }));
  const preloaded = new Image();
  preloaded.src = url;
  preloaded.decode().then(() => {
    if (!cameraImage.isConnected) return;
    const oldUrl = currentFrameUrl;
    cameraImage.src = url;
    currentFrameUrl = url;
    if (oldUrl) URL.revokeObjectURL(oldUrl);
  }).catch(error => {
    console.warn("CAM-01 画面解码失败", error);
  }).finally(() => {
    if (currentFrameUrl !== url) URL.revokeObjectURL(url);
    frameDecodeInFlight = false;
  });
}

function markerAt(bytes, from, secondByte) {
  for (let i = from; i < bytes.length - 1; i++) {
    if (bytes[i] === 0xff && bytes[i + 1] === secondByte) return i;
  }
  return -1;
}

function takeFrames(bytes) {
  while (true) {
    const start = markerAt(bytes, 0, 0xd8);
    if (start < 0) return bytes.slice(-1);
    const end = markerAt(bytes, start + 2, 0xd9);
    if (end < 0) return bytes.slice(start);
    showStreamFrame(bytes.slice(start, end + 2));
    bytes = bytes.slice(end + 2);
  }
}

async function runCameraStream() {
  streamActive = true;
  const controller = new AbortController();
  streamController = controller;

  try {
    const response = await fetch(
      `${FIRE_API_BASE}/api/fire/stream/CAM-01`,
      {
        cache: "no-store",
        signal: controller.signal,
        headers: { "ngrok-skip-browser-warning": "1" }
      }
    );
    if (!response.ok || !response.body) {
      throw new Error(`画面流接口：${response.status}`);
    }

    const reader = response.body.getReader();
    let pending = new Uint8Array(0);
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      const combined = new Uint8Array(pending.length + value.length);
      combined.set(pending);
      combined.set(value, pending.length);
      pending = takeFrames(combined);
      if (pending.length > 2_000_000) pending = new Uint8Array(0);
    }
  } catch (error) {
    if (!controller.signal.aborted) {
      console.warn("CAM-01 画面流中断，将自动重连", error);
    }
  } finally {
    streamController = null;
    streamActive = false;
    nextStreamRetryAt = Date.now() + 2000;
  }
}

function syncCameraStream() {
  const shouldRun = page === "fire" &&
    document.visibilityState === "visible" &&
    edgeLatest?.cameras?.["CAM-01"]?.online &&
    cameraImage.isConnected;

  if (!shouldRun) {
    streamController?.abort();
  } else if (!streamActive && Date.now() >= nextStreamRetryAt) {
    runCameraStream();
  }
}

refreshEdgeData();
setInterval(refreshEdgeData, 5000);
setInterval(syncCameraStream, 1000);
document.addEventListener("visibilitychange", syncCameraStream);
