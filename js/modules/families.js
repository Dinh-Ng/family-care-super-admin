import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  updateDoc,
  writeBatch
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { db } from "../firebase-config.js";
import { addReadCount, closeModal, escapeHtml, formatDate, openModal, showToast } from "../utils.js";

const ALL_SUBCOLLECTIONS = [
  "members",
  "medications",
  "medicationLogs",
  "meals",
  "healthMetrics",
  "journals"
];

let familiesCache = [];

function getFamilyName(family, fallback = "") {
  return family?.name || family?.familyName || fallback;
}

async function deleteSubcollectionDocs(familyId, subName) {
  const subRef = collection(db, "families", familyId, subName);
  const snap = await getDocs(subRef);
  addReadCount(snap.size || 1);

  if (snap.empty) return 0;

  const docs = snap.docs;
  const CHUNK_SIZE = 450;
  for (let i = 0; i < docs.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    docs.slice(i, i + CHUNK_SIZE).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
  return docs.length;
}

function openEditFamilyModal(family, onUpdated) {
  openModal(
    "Cập nhật hộ gia đình",
    `
      <form id="edit-family-form" class="space-y-4">
        <div>
          <label class="block text-sm font-medium text-slate-700 mb-1">Mã hộ (Family ID)</label>
          <input type="text" value="${escapeHtml(family.id)}" disabled class="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-100 text-slate-500 text-sm font-mono" />
        </div>
        <div>
          <label for="edit-family-name" class="block text-sm font-medium text-slate-700 mb-1">Tên hộ gia đình</label>
          <input id="edit-family-name" type="text" required value="${escapeHtml(getFamilyName(family))}" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
        </div>
        <div>
          <label for="edit-family-phone" class="block text-sm font-medium text-slate-700 mb-1">Số điện thoại khẩn cấp</label>
          <input id="edit-family-phone" type="text" value="${escapeHtml(family.emergencyPhone || "")}" placeholder="Ví dụ: 0912345678" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" id="cancel-edit-family" class="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50">Hủy</button>
          <button type="submit" id="save-edit-family" class="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium">Lưu thay đổi</button>
        </div>
      </form>
    `
  );

  document.getElementById("cancel-edit-family")?.addEventListener("click", closeModal);
  document.getElementById("edit-family-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = document.getElementById("edit-family-name")?.value.trim() || "";
    const emergencyPhone = document.getElementById("edit-family-phone")?.value.trim() || "";
    const saveBtn = document.getElementById("save-edit-family");

    if (!name) {
      showToast("Tên hộ gia đình không được để trống.", "warning");
      return;
    }

    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.textContent = "Đang lưu...";
    }

    try {
      await updateDoc(doc(db, "families", family.id), {
        name,
        emergencyPhone
      });
      family.name = name;
      family.emergencyPhone = emergencyPhone;
      closeModal();
      showToast("Đã cập nhật thông tin hộ gia đình.", "success");
      onUpdated();
    } catch (error) {
      console.error("Lỗi cập nhật hộ gia đình:", error);
      showToast("Cập nhật thất bại: " + (error?.message || "Lỗi không xác định"), "error");
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.textContent = "Lưu thay đổi";
      }
    }
  });
}

async function openFamilyDetailsModal(family) {
  openModal(
    `Chi tiết hộ: ${getFamilyName(family, family.id)}`,
    `
      <div class="space-y-4">
        <div class="grid grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs">
          <div><span class="text-slate-500">Family ID:</span> <span class="font-mono text-slate-800">${escapeHtml(family.id)}</span></div>
          <div><span class="text-slate-500">Mã mời:</span> <span class="font-mono font-semibold text-brand-700">${escapeHtml(family.inviteCode || "—")}</span></div>
          <div><span class="text-slate-500">SĐT khẩn cấp:</span> <span class="text-slate-800">${escapeHtml(family.emergencyPhone || "—")}</span></div>
          <div><span class="text-slate-500">Admin ID:</span> <span class="font-mono text-slate-800">${escapeHtml(family.adminId || "—")}</span></div>
        </div>
        <div id="family-sub-loading" class="py-8 flex flex-col items-center gap-2 text-sm text-slate-500">
          <div class="w-7 h-7 border-3 border-brand-600 border-t-transparent rounded-full animate-spin"></div>
          <span>Đang tải members, medications, meals...</span>
        </div>
        <div id="family-sub-content" class="hidden space-y-4"></div>
      </div>
    `,
    "max-w-2xl"
  );

  try {
    const [membersSnap, medsSnap, mealsSnap] = await Promise.all([
      getDocs(collection(db, "families", family.id, "members")),
      getDocs(collection(db, "families", family.id, "medications")),
      getDocs(collection(db, "families", family.id, "meals"))
    ]);

    addReadCount((membersSnap.size || 1) + (medsSnap.size || 1) + (mealsSnap.size || 1));

    const loadingEl = document.getElementById("family-sub-loading");
    const contentEl = document.getElementById("family-sub-content");
    loadingEl?.classList.add("hidden");
    contentEl?.classList.remove("hidden");

    const renderList = (title, docs, mapper) => `
      <div class="border border-slate-200 rounded-xl overflow-hidden">
        <div class="bg-slate-50 px-3.5 py-2 border-b border-slate-200 flex items-center justify-between">
          <span class="text-xs font-semibold text-slate-700 uppercase">${escapeHtml(title)}</span>
          <span class="text-xs font-medium text-slate-500">${docs.length} bản ghi</span>
        </div>
        ${
          docs.length === 0
            ? `<div class="p-3 text-xs text-slate-400 italic">Chưa có dữ liệu.</div>`
            : `<ul class="divide-y divide-slate-100 max-h-40 overflow-y-auto">${docs
                .map((d) => `<li class="px-3.5 py-2 text-xs text-slate-700">${mapper(d.data(), d.id)}</li>`)
                .join("")}</ul>`
        }
      </div>
    `;

    if (contentEl) {
      contentEl.innerHTML =
        renderList("Thành viên (members)", membersSnap.docs, (data, id) => {
          const name = data.name || data.fullName || id;
          const rel = data.relationship || data.role || "";
          return `<span class="font-medium">${escapeHtml(name)}</span> ${rel ? `<span class="text-slate-400">(${escapeHtml(rel)})</span>` : ""}`;
        }) +
        renderList("Đơn thuốc (medications)", medsSnap.docs, (data, id) => {
          const name = data.name || data.medicineName || id;
          const dosage = data.dosage || "";
          return `<span class="font-medium">${escapeHtml(name)}</span> ${dosage ? `<span class="text-slate-500">— ${escapeHtml(dosage)}</span>` : ""}`;
        }) +
        renderList("Bữa ăn (meals)", mealsSnap.docs, (data, id) => {
          const name = data.name || data.mealName || data.title || id;
          const time = data.createdAt || data.time || data.date;
          return `<span class="font-medium">${escapeHtml(name)}</span> <span class="text-slate-400 float-right">${escapeHtml(formatDate(time))}</span>`;
        });
    }
  } catch (error) {
    console.error("Lỗi tải subcollection hộ gia đình:", error);
    const loadingEl = document.getElementById("family-sub-loading");
    if (loadingEl) {
      loadingEl.innerHTML = `<span class="text-red-600">Lỗi tải dữ liệu chi tiết: ${escapeHtml(error?.message || "Không xác định")}</span>`;
    }
  }
}

function openDeleteFamilyModal(family, onDeleted) {
  openModal(
    "Xác nhận xóa hộ gia đình",
    `
      <div class="space-y-4">
        <div class="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
          <p class="font-semibold mb-1">Cảnh báo: Hành động này không thể hoàn tác!</p>
          <p>Hệ thống sẽ xóa toàn bộ dữ liệu con của hộ <strong>${escapeHtml(getFamilyName(family, family.id))}</strong> bao gồm:
            <span class="font-mono text-xs">members, medications, medicationLogs, meals, healthMetrics, journals</span>,
            mã mời <span class="font-mono text-xs">${escapeHtml(family.inviteCode || "(không có)")}</span> và document hộ gia đình.
          </p>
        </div>
        <div>
          <label for="confirm-delete-input" class="block text-xs font-medium text-slate-600 mb-1">
            Nhập chính xác <code class="px-1.5 py-0.5 bg-slate-100 rounded font-semibold text-slate-900">XOA</code> để xác nhận:
          </label>
          <input id="confirm-delete-input" type="text" placeholder="XOA" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-500" />
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" id="cancel-delete-family" class="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50">Hủy</button>
          <button type="button" id="confirm-delete-family" class="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-medium">Xóa vĩnh viễn</button>
        </div>
      </div>
    `
  );

  document.getElementById("cancel-delete-family")?.addEventListener("click", closeModal);
  document.getElementById("confirm-delete-family")?.addEventListener("click", async () => {
    const confirmText = document.getElementById("confirm-delete-input")?.value.trim();
    if (confirmText !== "XOA") {
      showToast("Vui lòng nhập chính xác chữ XOA để xác nhận.", "warning");
      return;
    }

    const btn = document.getElementById("confirm-delete-family");
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Đang xóa dữ liệu...";
    }

    try {
      for (const subName of ALL_SUBCOLLECTIONS) {
        await deleteSubcollectionDocs(family.id, subName);
      }

      if (family.inviteCode) {
        await deleteDoc(doc(db, "inviteCodes", String(family.inviteCode)));
      }

      await deleteDoc(doc(db, "families", family.id));

      familiesCache = familiesCache.filter((f) => f.id !== family.id);
      closeModal();
      showToast("Đã xóa hoàn toàn hộ gia đình và các dữ liệu liên quan.", "success");
      onDeleted();
    } catch (error) {
      console.error("Lỗi xóa hộ gia đình:", error);
      showToast("Xóa hộ gia đình thất bại: " + (error?.message || "Lỗi không xác định"), "error");
      if (btn) {
        btn.disabled = false;
        btn.textContent = "Xóa vĩnh viễn";
      }
    }
  });
}

export async function renderFamilies(container) {
  container.innerHTML = `
    <div class="space-y-4">
      <!-- Toolbar -->
      <div class="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="relative flex-1 max-w-md">
          <input
            id="family-search-input"
            type="text"
            placeholder="Tìm theo tên hộ gia đình hoặc mã mời..."
            class="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
          <svg class="w-4 h-4 text-slate-400 absolute left-3 top-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
        <div class="flex items-center gap-2">
          <span id="family-count-badge" class="text-xs font-medium text-slate-500">0 hộ</span>
          <button id="family-refresh-btn" type="button" class="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-medium transition">
            Tải lại
          </button>
        </div>
      </div>

      <!-- Table -->
      <div class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                <th class="px-4 py-3">Tên hộ gia đình</th>
                <th class="px-4 py-3">Mã mời</th>
                <th class="px-4 py-3">SĐT khẩn cấp</th>
                <th class="px-4 py-3">Admin ID</th>
                <th class="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody id="families-tbody" class="divide-y divide-slate-100 text-sm">
              <tr>
                <td colspan="5" class="px-4 py-10 text-center text-slate-400">Đang tải danh sách hộ gia đình...</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  const searchInput = document.getElementById("family-search-input");
  const tbody = document.getElementById("families-tbody");
  const countBadge = document.getElementById("family-count-badge");
  const refreshBtn = document.getElementById("family-refresh-btn");

  const renderRows = () => {
    const keyword = (searchInput?.value || "").trim().toLowerCase();
    const filtered = familiesCache.filter((f) => {
      if (!keyword) return true;
      const name = String(getFamilyName(f)).toLowerCase();
      const code = String(f.inviteCode || "").toLowerCase();
      return name.includes(keyword) || code.includes(keyword);
    });

    if (countBadge) {
      countBadge.textContent = `${filtered.length} hộ`;
    }

    if (!tbody) return;
    if (filtered.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="5" class="px-4 py-10 text-center text-slate-400">Không tìm thấy hộ gia đình nào.</td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = filtered
      .map(
        (f) => `
        <tr class="hover:bg-slate-50/70 transition">
          <td class="px-4 py-3">
            <div class="font-medium text-slate-900">${escapeHtml(getFamilyName(f, "Chưa đặt tên"))}</div>
            <div class="text-xs text-slate-400 font-mono">${escapeHtml(f.id)}</div>
          </td>
          <td class="px-4 py-3">
            <span class="px-2.5 py-1 rounded-lg bg-blue-50 text-brand-700 font-mono text-xs font-semibold">${escapeHtml(f.inviteCode || "—")}</span>
          </td>
          <td class="px-4 py-3 text-slate-600">${escapeHtml(f.emergencyPhone || "—")}</td>
          <td class="px-4 py-3 text-xs font-mono text-slate-500">${escapeHtml(f.adminId || "—")}</td>
          <td class="px-4 py-3 text-right">
            <div class="inline-flex items-center gap-1.5">
              <button data-action="detail" data-id="${escapeHtml(f.id)}" class="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-medium">Chi tiết</button>
              <button data-action="edit" data-id="${escapeHtml(f.id)}" class="px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-brand-700 text-xs font-medium">Sửa</button>
              <button data-action="delete" data-id="${escapeHtml(f.id)}" class="px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-medium">Xóa hộ</button>
            </div>
          </td>
        </tr>
      `
      )
      .join("");
  };

  const loadFamilies = async () => {
    if (refreshBtn) {
      refreshBtn.disabled = true;
      refreshBtn.textContent = "Đang tải...";
    }
    if (tbody) {
      tbody.innerHTML = `<tr><td colspan="5" class="px-4 py-10 text-center text-slate-400">Đang tải danh sách hộ gia đình...</td></tr>`;
    }

    try {
      const snap = await getDocs(collection(db, "families"));
      addReadCount(snap.size || 1);
      familiesCache = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      renderRows();
    } catch (error) {
      console.error("Lỗi tải danh sách hộ gia đình:", error);
      showToast("Không thể tải danh sách hộ gia đình.", "error");
      if (tbody) {
        tbody.innerHTML = `<tr><td colspan="5" class="px-4 py-8 text-center text-red-600">Lỗi tải dữ liệu: ${escapeHtml(error?.message || "")}</td></tr>`;
      }
    } finally {
      if (refreshBtn) {
        refreshBtn.disabled = false;
        refreshBtn.textContent = "Tải lại";
      }
    }
  };

  tbody?.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const action = btn.dataset.action;
    const id = btn.dataset.id;
    const family = familiesCache.find((f) => f.id === id);
    if (!family) return;

    if (action === "detail") {
      openFamilyDetailsModal(family);
    } else if (action === "edit") {
      openEditFamilyModal(family, renderRows);
    } else if (action === "delete") {
      openDeleteFamilyModal(family, renderRows);
    }
  });

  searchInput?.addEventListener("input", renderRows);
  refreshBtn?.addEventListener("click", loadFamilies);

  await loadFamilies();
}
