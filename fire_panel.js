const offlineStyle = document.createElement("style");
offlineStyle.textContent = `
  .offline-box {
    padding: 28px;
    border: 1px dashed #cbd5e1;
    border-radius: 12px;
    background: #f8fafc;
    color: #475569;
    line-height: 1.9;
  }
  .offline-box strong {
    display: block;
    color: #10243e;
    font-size: 18px;
    margin-bottom: 8px;
  }
  .offline-full {
    grid-column: 1 / -1;
  }
`;
document.head.appendChild(offlineStyle);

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
    cards[2].querySelector(".sub").textContent = "暂无告警时延数据";
  }
  if (cards[3]) {
    cards[3].querySelector(".sub").textContent = "传感器尚未接入";
  }

  const layout = document.querySelector("#content .detail-layout");
  if (!layout) return;

  layout.innerHTML = `
    <section class="card">
      <h2>实时监测画面</h2>
      <div class="offline-box">
        <strong>CAM-01｜画面暂不可用</strong>
        现场识别服务未连接。服务上线后在这里显示实时画面、
        火焰／烟雾识别框与摄像头状态。
      </div>
      <div class="offline-box" style="margin-top:14px">
        <strong>CAM-02｜待部署</strong>
        第二台外设摄像头接入后显示其监测画面。
      </div>
    </section>

    <section class="card">
      <h2>当前检测详情</h2>
      <div class="offline-box">
        <strong>暂无实时采集数据</strong>
        识别类别、置信度、持续时间及模型推理时延将在
        现场识别服务在线后显示。<br>
        温度、烟雾等传感器尚未接入。
      </div>
    </section>

    <section class="card offline-full">
      <h2>风险事件与现场截图</h2>
      <div class="offline-box">
        <strong>当前无法读取事件</strong>
        现场服务接通后，这里展示告警时间、区域、等级、
        火／烟识别结果及对应截图。
      </div>
    </section>
  `;

  $("status").textContent = "● 现场识别服务离线";
  $("message").textContent =
    "网页可以正常访问；现场识别服务尚未连接，实时画面与采集数据暂不可用。";
  $("source").textContent = "现场数据未连接";
  $("updated").textContent = "采集时间：—";
};

// 公开静态版暂不展示手动接口配置或演示数据。
$("configure").style.display = "none";
$("refresh").style.display = "none";
$("demo").style.display = "none";

render();