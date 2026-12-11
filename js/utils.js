let sessionReadCount = 0;

/**
 * Cộng dồn số lượt đọc Firestore ước tính trong phiên và cập nhật badge trên Topbar.
 * @param {number} count
 */
export function addReadCount(count = 1) {
  const numeric = Number(count);
  if (!Number.isFinite(numeric) || numeric <= 0) return;
  sessionReadCount += numeric;
  const el = document.getElementById("session-read-count");
  if (el) {
    el.textContent = sessionReadCount.toLocaleString("vi-VN");
  }
}

export function getReadCount() {
  return sessionReadCount;
}

export function resetReadCount() {
  sessionReadCount = 0;
  const el = document.getElementById("session-read-count");
  if (el) {
    el.textContent = "0";
  }
}

/**
 * Chống XSS khi chèn chuỗi dữ liệu từ Firestore vào HTML template.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Định dạng Timestamp Firestore / Date / number / ISO string sang dd/MM/yyyy HH:mm.
 * @param {unknown} input
 * @returns {string}
 */
export function formatDate(input) {
  if (!input) return "—";
  let date = null;

  if (typeof input?.toDate === "function") {
    date = input.toDate();
  } else if (typeof input?.seconds === "number") {
    date = new Date(input.seconds * 1000);
  } else if (input instanceof Date) {
    date = input;
  } else if (typeof input === "number" || typeof input === "string") {
    const parsed = new Date(input);
    if (!Number.isNaN(parsed.getTime())) {
      date = parsed;
    }
  }

  if (!date || Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}

/**
 * Hiển thị thông báo toast nổi ở góc trên bên phải.
 * @param {string} message
 * @param {"success" | "error" | "info" | "warning"} type
 */
export function showToast(message, type = "info") {
  const container = document.getElementById("toast-container");
  if (!container) return;

  const styleMap = {
    success: "bg-emerald-600 text-white border-emerald-700",
    error: "bg-red-600 text-white border-red-700",
    warning: "bg-amber-500 text-white border-amber-600",
    info: "bg-slate-800 text-white border-slate-900"
  };

  const toast = document.createElement("div");
  toast.className = `pointer-events-auto px-4 py-3 rounded-xl shadow-lg border text-sm font-medium flex items-center justify-between gap-3 transition-all duration-200 ${styleMap[type] || styleMap.info}`;
  toast.innerHTML = `
    <span class="break-words">${escapeHtml(message)}</span>
    <button type="button" class="opacity-80 hover:opacity-100 text-xs font-bold shrink-0">✕</button>
  `;

  const closeBtn = toast.querySelector("button");
  const removeToast = () => {
    toast.classList.add("opacity-0", "translate-x-2");
    setTimeout(() => toast.remove(), 180);
  };
  closeBtn?.addEventListener("click", removeToast);

  container.appendChild(toast);
  setTimeout(removeToast, 3800);
}

/**
 * Mở modal dùng chung trên toàn hệ thống.
 * @param {string} title
 * @param {string} bodyHtml
 * @param {string} maxWidthClass
 */
export function openModal(title, bodyHtml, maxWidthClass = "max-w-lg") {
  const backdrop = document.getElementById("modal-backdrop");
  const panel = document.getElementById("modal-panel");
  const titleEl = document.getElementById("modal-title");
  const bodyEl = document.getElementById("modal-body");

  if (!backdrop || !panel || !titleEl || !bodyEl) return;

  panel.className = `bg-white rounded-2xl shadow-xl border border-slate-200 w-full ${maxWidthClass} max-h-[90vh] flex flex-col overflow-hidden`;
  titleEl.textContent = title;
  bodyEl.innerHTML = bodyHtml;
  backdrop.classList.remove("hidden");
}

export function closeModal() {
  const backdrop = document.getElementById("modal-backdrop");
  const bodyEl = document.getElementById("modal-body");
  if (backdrop) backdrop.classList.add("hidden");
  if (bodyEl) bodyEl.innerHTML = "";
}
