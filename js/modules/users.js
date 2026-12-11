import { sendPasswordResetEmail } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  collection,
  doc,
  getDocs,
  updateDoc
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { auth, db } from "../firebase-config.js";
import { addReadCount, closeModal, escapeHtml, formatDate, openModal, showToast } from "../utils.js";

let usersCache = [];

function openEditUserModal(userRecord, onUpdated) {
  openModal(
    "Cập nhật tài khoản",
    `
      <form id="edit-user-form" class="space-y-4">
        <div>
          <label class="block text-sm font-medium text-slate-700 mb-1">UID</label>
          <input type="text" value="${escapeHtml(userRecord.uid || userRecord.id)}" disabled class="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-100 text-slate-500 text-sm font-mono" />
        </div>
        <div>
          <label class="block text-sm font-medium text-slate-700 mb-1">Email</label>
          <input type="text" value="${escapeHtml(userRecord.email || "")}" disabled class="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-100 text-slate-500 text-sm" />
        </div>
        <div>
          <label for="edit-user-fullname" class="block text-sm font-medium text-slate-700 mb-1">Họ và tên</label>
          <input id="edit-user-fullname" type="text" required value="${escapeHtml(userRecord.fullName || "")}" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
        </div>
        <div>
          <label for="edit-user-role" class="block text-sm font-medium text-slate-700 mb-1">Vai trò (Role)</label>
          <select id="edit-user-role" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500">
            <option value="ADMIN" ${userRecord.role === "ADMIN" ? "selected" : ""}>ADMIN</option>
            <option value="MEMBER" ${userRecord.role !== "ADMIN" ? "selected" : ""}>MEMBER</option>
          </select>
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" id="cancel-edit-user" class="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50">Hủy</button>
          <button type="submit" id="save-edit-user" class="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium">Lưu thay đổi</button>
        </div>
      </form>
    `
  );

  document.getElementById("cancel-edit-user")?.addEventListener("click", closeModal);
  document.getElementById("edit-user-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fullName = document.getElementById("edit-user-fullname")?.value.trim() || "";
    const role = document.getElementById("edit-user-role")?.value || "MEMBER";
    const saveBtn = document.getElementById("save-edit-user");

    if (!fullName) {
      showToast("Họ và tên không được để trống.", "warning");
      return;
    }

    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.textContent = "Đang lưu...";
    }

    try {
      await updateDoc(doc(db, "users", userRecord.id), {
        fullName,
        role
      });
      userRecord.fullName = fullName;
      userRecord.role = role;
      closeModal();
      showToast("Đã cập nhật thông tin tài khoản.", "success");
      onUpdated();
    } catch (error) {
      console.error("Lỗi cập nhật tài khoản:", error);
      showToast("Cập nhật thất bại: " + (error?.message || "Lỗi không xác định"), "error");
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.textContent = "Lưu thay đổi";
      }
    }
  });
}

async function handleSendResetEmail(userRecord, btn) {
  if (!userRecord.email) {
    showToast("Tài khoản này không có email.", "warning");
    return;
  }

  const originalText = btn.textContent;
  btn.disabled = true;
  btn.textContent = "Đang gửi...";

  try {
    await sendPasswordResetEmail(auth, userRecord.email);
    showToast(`Đã gửi email đặt lại mật khẩu tới ${userRecord.email}`, "success");
  } catch (error) {
    console.error("Lỗi gửi email đổi mật khẩu:", error);
    showToast("Gửi email thất bại: " + (error?.message || "Lỗi không xác định"), "error");
  } finally {
    btn.disabled = false;
    btn.textContent = originalText;
  }
}

export async function renderUsers(container) {
  container.innerHTML = `
    <div class="space-y-4">
      <!-- Toolbar -->
      <div class="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div class="flex flex-col sm:flex-row gap-3 flex-1">
          <div class="relative flex-1 max-w-md">
            <input
              id="user-search-input"
              type="text"
              placeholder="Tìm theo họ tên hoặc email..."
              class="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
            <svg class="w-4 h-4 text-slate-400 absolute left-3 top-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          <select id="user-role-filter" class="px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500">
            <option value="ALL">Tất cả vai trò (ALL)</option>
            <option value="ADMIN">ADMIN</option>
            <option value="MEMBER">MEMBER</option>
          </select>
        </div>
        <div class="flex items-center gap-2">
          <span id="user-count-badge" class="text-xs font-medium text-slate-500">0 tài khoản</span>
          <button id="user-refresh-btn" type="button" class="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-medium transition">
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
                <th class="px-4 py-3">Họ tên & Email</th>
                <th class="px-4 py-3">Vai trò</th>
                <th class="px-4 py-3">Family ID</th>
                <th class="px-4 py-3">Ngày tạo</th>
                <th class="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody id="users-tbody" class="divide-y divide-slate-100 text-sm">
              <tr>
                <td colspan="5" class="px-4 py-10 text-center text-slate-400">Đang tải danh sách tài khoản...</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  const searchInput = document.getElementById("user-search-input");
  const roleFilter = document.getElementById("user-role-filter");
  const tbody = document.getElementById("users-tbody");
  const countBadge = document.getElementById("user-count-badge");
  const refreshBtn = document.getElementById("user-refresh-btn");

  const renderRows = () => {
    const keyword = (searchInput?.value || "").trim().toLowerCase();
    const roleValue = roleFilter?.value || "ALL";

    const filtered = usersCache.filter((u) => {
      if (roleValue !== "ALL" && u.role !== roleValue) return false;
      if (!keyword) return true;
      const name = String(u.fullName || "").toLowerCase();
      const email = String(u.email || "").toLowerCase();
      return name.includes(keyword) || email.includes(keyword);
    });

    if (countBadge) {
      countBadge.textContent = `${filtered.length} tài khoản`;
    }

    if (!tbody) return;
    if (filtered.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="5" class="px-4 py-10 text-center text-slate-400">Không tìm thấy tài khoản nào.</td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = filtered
      .map((u) => {
        const isAdmin = u.role === "ADMIN";
        const roleBadge = isAdmin
          ? `<span class="px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">ADMIN</span>`
          : `<span class="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">MEMBER</span>`;

        return `
          <tr class="hover:bg-slate-50/70 transition">
            <td class="px-4 py-3">
              <div class="font-medium text-slate-900">${escapeHtml(u.fullName || "Chưa cập nhật")}</div>
              <div class="text-xs text-slate-500">${escapeHtml(u.email || "—")}</div>
            </td>
            <td class="px-4 py-3">${roleBadge}</td>
            <td class="px-4 py-3 text-xs font-mono text-slate-500">${escapeHtml(u.familyId || "—")}</td>
            <td class="px-4 py-3 text-xs text-slate-500">${escapeHtml(formatDate(u.createdAt))}</td>
            <td class="px-4 py-3 text-right">
              <div class="inline-flex items-center gap-1.5">
                <button data-action="edit" data-id="${escapeHtml(u.id)}" class="px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-brand-700 text-xs font-medium">Sửa</button>
                <button data-action="reset-pw" data-id="${escapeHtml(u.id)}" class="px-2.5 py-1.5 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-medium">Gửi email đổi mật khẩu</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");
  };

  const loadUsers = async () => {
    if (refreshBtn) {
      refreshBtn.disabled = true;
      refreshBtn.textContent = "Đang tải...";
    }
    if (tbody) {
      tbody.innerHTML = `<tr><td colspan="5" class="px-4 py-10 text-center text-slate-400">Đang tải danh sách tài khoản...</td></tr>`;
    }

    try {
      const snap = await getDocs(collection(db, "users"));
      addReadCount(snap.size || 1);
      usersCache = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      renderRows();
    } catch (error) {
      console.error("Lỗi tải danh sách tài khoản:", error);
      showToast("Không thể tải danh sách tài khoản.", "error");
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
    const userRecord = usersCache.find((u) => u.id === id);
    if (!userRecord) return;

    if (action === "edit") {
      openEditUserModal(userRecord, renderRows);
    } else if (action === "reset-pw") {
      handleSendResetEmail(userRecord, btn);
    }
  });

  searchInput?.addEventListener("input", renderRows);
  roleFilter?.addEventListener("change", renderRows);
  refreshBtn?.addEventListener("click", loadUsers);

  await loadUsers();
}
