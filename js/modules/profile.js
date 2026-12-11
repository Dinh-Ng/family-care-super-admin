import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { auth } from "../firebase-config.js";
import { escapeHtml, showToast } from "../utils.js";

export function renderProfile(container, user) {
  const currentUser = user || auth.currentUser;
  if (!currentUser) {
    container.innerHTML = `<div class="p-6 bg-white rounded-2xl border border-slate-200 text-sm text-slate-500">Không tìm thấy thông tin người dùng hiện tại.</div>`;
    return;
  }

  container.innerHTML = `
    <div class="max-w-3xl space-y-6">
      <!-- Thông tin cơ bản -->
      <div class="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <h3 class="text-base font-semibold text-slate-900 mb-4">Thông tin Super Admin</h3>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <div class="text-xs text-slate-500 mb-1">UID</div>
            <div class="font-mono text-xs text-slate-800 break-all">${escapeHtml(currentUser.uid)}</div>
          </div>
          <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <div class="text-xs text-slate-500 mb-1">Email</div>
            <div class="font-medium text-slate-800 break-all">${escapeHtml(currentUser.email || "—")}</div>
          </div>
        </div>
      </div>

      <!-- Cập nhật displayName -->
      <div class="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <h3 class="text-base font-semibold text-slate-900 mb-1">Cập nhật tên hiển thị</h3>
        <p class="text-xs text-slate-500 mb-4">Thay đổi <code class="px-1 bg-slate-100 rounded">displayName</code> trên Firebase Auth.</p>

        <form id="profile-name-form" class="space-y-4">
          <div>
            <label for="profile-display-name" class="block text-sm font-medium text-slate-700 mb-1">Tên hiển thị (Display Name)</label>
            <input
              id="profile-display-name"
              type="text"
              required
              value="${escapeHtml(currentUser.displayName || "")}"
              placeholder="Super Admin"
              class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
          <button id="profile-name-btn" type="submit" class="px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white text-sm font-medium transition">
            Lưu tên hiển thị
          </button>
        </form>
      </div>

      <!-- Đổi mật khẩu -->
      <div class="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <h3 class="text-base font-semibold text-slate-900 mb-1">Đổi mật khẩu</h3>
        <p class="text-xs text-slate-500 mb-4">Yêu cầu xác thực lại bằng mật khẩu hiện tại trước khi cập nhật mật khẩu mới.</p>

        <form id="profile-password-form" class="space-y-4">
          <div>
            <label for="current-password" class="block text-sm font-medium text-slate-700 mb-1">Mật khẩu hiện tại</label>
            <input
              id="current-password"
              type="password"
              required
              autocomplete="current-password"
              class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label for="new-password" class="block text-sm font-medium text-slate-700 mb-1">Mật khẩu mới</label>
              <input
                id="new-password"
                type="password"
                required
                minlength="6"
                autocomplete="new-password"
                class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
            <div>
              <label for="confirm-new-password" class="block text-sm font-medium text-slate-700 mb-1">Xác nhận mật khẩu mới</label>
              <input
                id="confirm-new-password"
                type="password"
                required
                minlength="6"
                autocomplete="new-password"
                class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
          </div>
          <button id="profile-password-btn" type="submit" class="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-medium transition">
            Đổi mật khẩu
          </button>
        </form>
      </div>
    </div>
  `;

  document.getElementById("profile-name-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const displayName = document.getElementById("profile-display-name")?.value.trim() || "";
    const btn = document.getElementById("profile-name-btn");

    if (!displayName) {
      showToast("Vui lòng nhập tên hiển thị.", "warning");
      return;
    }

    if (btn) {
      btn.disabled = true;
      btn.textContent = "Đang lưu...";
    }

    try {
      await updateProfile(currentUser, { displayName });
      showToast("Đã cập nhật tên hiển thị.", "success");
    } catch (error) {
      console.error("Lỗi cập nhật displayName:", error);
      showToast("Cập nhật thất bại: " + (error?.message || "Lỗi không xác định"), "error");
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = "Lưu tên hiển thị";
      }
    }
  });

  document.getElementById("profile-password-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const currentPw = document.getElementById("current-password")?.value || "";
    const newPw = document.getElementById("new-password")?.value || "";
    const confirmPw = document.getElementById("confirm-new-password")?.value || "";
    const btn = document.getElementById("profile-password-btn");

    if (!currentPw || !newPw) {
      showToast("Vui lòng nhập đầy đủ thông tin mật khẩu.", "warning");
      return;
    }
    if (newPw.length < 6) {
      showToast("Mật khẩu mới phải có ít nhất 6 ký tự.", "warning");
      return;
    }
    if (newPw !== confirmPw) {
      showToast("Xác nhận mật khẩu mới không khớp.", "warning");
      return;
    }
    if (!currentUser.email) {
      showToast("Tài khoản không có email để xác thực lại.", "error");
      return;
    }

    if (btn) {
      btn.disabled = true;
      btn.textContent = "Đang xử lý...";
    }

    try {
      const credential = EmailAuthProvider.credential(currentUser.email, currentPw);
      await reauthenticateWithCredential(currentUser, credential);
      await updatePassword(currentUser, newPw);
      document.getElementById("profile-password-form")?.reset();
      showToast("Đổi mật khẩu thành công.", "success");
    } catch (error) {
      console.error("Lỗi đổi mật khẩu:", error);
      const msg =
        error?.code === "auth/wrong-password" || error?.code === "auth/invalid-credential"
          ? "Mật khẩu hiện tại không chính xác."
          : error?.message || "Đổi mật khẩu thất bại.";
      showToast(msg, "error");
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = "Đổi mật khẩu";
      }
    }
  });
}
