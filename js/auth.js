import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  doc,
  getDoc
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { auth, db } from "./firebase-config.js";
import { addReadCount, showToast } from "./utils.js";

function mapAuthErrorMessage(error) {
  const code = error?.code || "";
  switch (code) {
    case "auth/invalid-email":
      return "Định dạng email không hợp lệ.";
    case "auth/user-disabled":
      return "Tài khoản này đã bị vô hiệu hóa.";
    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/invalid-credential":
      return "Email hoặc mật khẩu không chính xác.";
    case "auth/too-many-requests":
      return "Quá nhiều lần thử thất bại. Vui lòng thử lại sau.";
    case "auth/network-request-failed":
      return "Lỗi kết nối mạng. Vui lòng kiểm tra Internet.";
    default:
      return error?.message || "Đăng nhập thất bại. Vui lòng thử lại.";
  }
}

/**
 * Khởi tạo listener xác thực Super Admin và gắn sự kiện form đăng nhập.
 * @param {{
 *   onAuthenticated: (user: import("https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js").User) => void,
 *   onUnauthenticated: (errorMessage?: string) => void
 * }} callbacks
 */
export function initAuth({ onAuthenticated, onUnauthenticated }) {
  const loginForm = document.getElementById("login-form");
  const emailInput = document.getElementById("login-email");
  const passwordInput = document.getElementById("login-password");
  const errorBox = document.getElementById("login-error");
  const submitBtn = document.getElementById("login-submit-btn");

  const setLoginError = (msg) => {
    if (!errorBox) return;
    if (!msg) {
      errorBox.textContent = "";
      errorBox.classList.add("hidden");
    } else {
      errorBox.textContent = msg;
      errorBox.classList.remove("hidden");
    }
  };

  loginForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = emailInput?.value.trim() || "";
    const password = passwordInput?.value || "";

    if (!email || !password) {
      setLoginError("Vui lòng nhập đầy đủ email và mật khẩu.");
      return;
    }

    setLoginError("");
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = `
        <span class="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
        <span>Đang đăng nhập...</span>
      `;
    }

    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (error) {
      setLoginError(mapAuthErrorMessage(error));
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = `<span>Đăng nhập</span>`;
      }
    }
  });

  onAuthStateChanged(auth, async (user) => {
    if (!user) {
      onUnauthenticated();
      return;
    }

    try {
      const superAdminRef = doc(db, "superAdmins", user.uid);
      const superAdminSnap = await getDoc(superAdminRef);
      addReadCount(1);

      if (!superAdminSnap.exists()) {
        const deniedMsg = "Tài khoản không có quyền Super Admin";
        setLoginError(deniedMsg);
        showToast(deniedMsg, "error");
        await signOut(auth);
        onUnauthenticated(deniedMsg);
        return;
      }

      setLoginError("");
      onAuthenticated(user);
    } catch (error) {
      console.error("Lỗi kiểm tra quyền Super Admin:", error);
      const msg = "Không thể xác minh quyền Super Admin. Kiểm tra cấu hình Firebase hoặc Firestore Rules.";
      setLoginError(msg);
      showToast(msg, "error");
      await signOut(auth);
      onUnauthenticated(msg);
    }
  });
}

export async function logout() {
  try {
    await signOut(auth);
    showToast("Đã đăng xuất.", "info");
  } catch (error) {
    console.error("Lỗi đăng xuất:", error);
    showToast("Đăng xuất thất bại.", "error");
  }
}
