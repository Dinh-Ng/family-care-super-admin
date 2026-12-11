import {
  collection,
  collectionGroup,
  getCountFromServer
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { db, firebaseConfig } from "../firebase-config.js";
import { addReadCount, escapeHtml, showToast } from "../utils.js";

let distributionChart = null;

const METRICS_DEF = [
  { key: "families", label: "Hộ gia đình", type: "collection", color: "#2563eb" },
  { key: "users", label: "Tài khoản", type: "collection", color: "#0ea5e9" },
  { key: "inviteCodes", label: "Mã mời", type: "collection", color: "#8b5cf6" },
  { key: "members", label: "Thành viên", type: "collectionGroup", color: "#10b981" },
  { key: "medications", label: "Đơn thuốc", type: "collectionGroup", color: "#f59e0b" },
  { key: "medicationLogs", label: "Lịch sử uống thuốc", type: "collectionGroup", color: "#ef4444" },
  { key: "meals", label: "Bữa ăn", type: "collectionGroup", color: "#ec4899" },
  { key: "healthMetrics", label: "Chỉ số sức khỏe", type: "collectionGroup", color: "#14b8a6" },
  { key: "journals", label: "Nhật ký", type: "collectionGroup", color: "#6366f1" }
];

async function fetchCounts() {
  const results = await Promise.all(
    METRICS_DEF.map(async (item) => {
      const ref =
        item.type === "collection"
          ? collection(db, item.key)
          : collectionGroup(db, item.key);
      const snapshot = await getCountFromServer(ref);
      addReadCount(1);
      return {
        ...item,
        count: snapshot.data().count
      };
    })
  );
  return results;
}

function renderChart(canvas, stats) {
  if (!canvas || typeof window.Chart === "undefined") return;

  if (distributionChart) {
    distributionChart.destroy();
    distributionChart = null;
  }

  distributionChart = new window.Chart(canvas.getContext("2d"), {
    type: "bar",
    data: {
      labels: stats.map((s) => s.label),
      datasets: [
        {
          label: "Số lượng bản ghi",
          data: stats.map((s) => s.count),
          backgroundColor: stats.map((s) => s.color),
          borderRadius: 8,
          maxBarThickness: 44
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => ` ${Number(ctx.parsed.y || 0).toLocaleString("vi-VN")} bản ghi`
          }
        }
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: {
            precision: 0
          },
          grid: {
            color: "#f1f5f9"
          }
        },
        x: {
          grid: {
            display: false
          }
        }
      }
    }
  });
}

export async function renderAnalytics(container) {
  const projectId = firebaseConfig.projectId || "TODO_PROJECT_ID";
  const usageUrl = `https://console.firebase.google.com/project/${encodeURIComponent(projectId)}/usage`;

  container.innerHTML = `
    <div class="space-y-6">
      <!-- Header Actions -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <h3 class="text-base font-semibold text-slate-900">Tổng quan lưu lượng dữ liệu Firestore</h3>
          <p class="text-xs text-slate-500 mt-0.5">Sử dụng <code class="px-1.5 py-0.5 bg-slate-100 rounded text-slate-700">getCountFromServer()</code> để tiết kiệm tối đa lượt đọc gói Spark.</p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button id="analytics-refresh-btn" type="button" class="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-medium transition">
            Làm mới số liệu
          </button>
          <a href="${escapeHtml(usageUrl)}" target="_blank" rel="noopener noreferrer" class="px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium transition inline-flex items-center gap-1.5">
            <span>Mở Firebase Usage</span>
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
            </svg>
          </a>
        </div>
      </div>

      <!-- Cards Container -->
      <div id="analytics-cards" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        ${Array.from({ length: 9 })
          .map(
            () => `
          <div class="bg-white p-5 rounded-2xl border border-slate-200 animate-pulse">
            <div class="h-3 w-24 bg-slate-200 rounded mb-3"></div>
            <div class="h-7 w-16 bg-slate-200 rounded"></div>
          </div>
        `
          )
          .join("")}
      </div>

      <!-- Chart Card -->
      <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div class="flex items-center justify-between mb-4">
          <h4 class="text-sm font-semibold text-slate-900">Phân bổ số lượng bản ghi theo Collection / Subcollection</h4>
          <span class="text-xs text-slate-400">Chart.js</span>
        </div>
        <div class="h-80 relative">
          <canvas id="analytics-bar-chart"></canvas>
        </div>
      </div>
    </div>
  `;

  const loadData = async () => {
    const cardsEl = document.getElementById("analytics-cards");
    const refreshBtn = document.getElementById("analytics-refresh-btn");
    const canvasEl = document.getElementById("analytics-bar-chart");

    if (refreshBtn) {
      refreshBtn.disabled = true;
      refreshBtn.textContent = "Đang tải...";
    }

    try {
      const stats = await fetchCounts();

      if (cardsEl) {
        cardsEl.innerHTML = stats
          .map(
            (item) => `
          <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-slate-300 transition">
            <div class="flex items-center justify-between">
              <span class="text-xs font-medium text-slate-500 uppercase tracking-wide">${escapeHtml(item.label)}</span>
              <span class="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-mono">${escapeHtml(item.key)}</span>
            </div>
            <div class="mt-2 flex items-baseline gap-2">
              <span class="text-2xl font-bold text-slate-900">${item.count.toLocaleString("vi-VN")}</span>
              <span class="text-xs text-slate-400">bản ghi</span>
            </div>
          </div>
        `
          )
          .join("");
      }

      renderChart(canvasEl, stats);
    } catch (error) {
      console.error("Lỗi tải thống kê:", error);
      showToast("Không thể tải thống kê Firestore. Kiểm tra quyền hoặc cấu hình.", "error");
      if (cardsEl) {
        cardsEl.innerHTML = `
          <div class="col-span-full bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl text-sm">
            Lỗi tải dữ liệu thống kê: ${escapeHtml(error?.message || "Không xác định")}
          </div>
        `;
      }
    } finally {
      if (refreshBtn) {
        refreshBtn.disabled = false;
        refreshBtn.textContent = "Làm mới số liệu";
      }
    }
  };

  document.getElementById("analytics-refresh-btn")?.addEventListener("click", loadData);
  await loadData();
}
