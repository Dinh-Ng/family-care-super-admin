import { initAuth, logout } from "./auth.js";
import { closeModal, resetReadCount } from "./utils.js";
import { renderAnalytics } from "./modules/analytics.js";
import { renderFamilies } from "./modules/families.js";
import { renderUsers } from "./modules/users.js";
import { renderProfile } from "./modules/profile.js";

const TAB_CONFIG = {
  analytics: {
    title: "Thống kê lưu lượng",
    render: (container) => renderAnalytics(container)
  },
  families: {
    title: "Quản lý hộ gia đình",
    render: (container) => renderFamilies(container)
  },
  users: {
    title: "Quản lý tài khoản",
    render: (container) => renderUsers(container)
  },
  profile: {
    title: "Tài khoản cá nhân",
    render: (container, user) => renderProfile(container, user)
  }
};

let currentUser = null;
let activeTab = "analytics";

const authLoadingView = document.getElementById("auth-loading-view");
const loginView = document.getElementById("login-view");
const adminView = document.getElementById("admin-view");
const mainContent = document.getElementById("main-content");
const pageTitle = document.getElementById("page-title");
const topbarEmail = document.getElementById("topbar-email");
const logoutBtn = document.getElementById("logout-btn");

const sidebar = document.getElementById("sidebar");
const sidebarOverlay = document.getElementById("sidebar-overlay");
const mobileMenuBtn = document.getElementById("mobile-menu-btn");

function toggleMobileSidebar(open) {
  if (!sidebar || !sidebarOverlay) return;
  if (open) {
    sidebar.classList.remove("-translate-x-full");
    sidebarOverlay.classList.remove("hidden");
  } else {
    sidebar.classList.add("-translate-x-full");
    sidebarOverlay.classList.add("hidden");
  }
}

function updateNavStyles(tabKey) {
  document.querySelectorAll(".nav-tab").forEach((btn) => {
    const isActive = btn.dataset.tab === tabKey;
    btn.className = isActive
      ? "nav-tab w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition text-left bg-brand-600 text-white shadow-sm"
      : "nav-tab w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition text-left text-slate-300 hover:bg-slate-800 hover:text-white";
  });
}

function switchTab(tabKey) {
  if (!TAB_CONFIG[tabKey] || !mainContent) return;
  activeTab = tabKey;
  updateNavStyles(tabKey);

  if (pageTitle) {
    pageTitle.textContent = TAB_CONFIG[tabKey].title;
  }

  toggleMobileSidebar(false);
  TAB_CONFIG[tabKey].render(mainContent, currentUser);
}

function showLoginState() {
  currentUser = null;
  authLoadingView?.classList.add("hidden");
  adminView?.classList.add("hidden");
  loginView?.classList.remove("hidden");
  if (mainContent) mainContent.innerHTML = "";
  resetReadCount();
}

function showAdminState(user) {
  currentUser = user;
  authLoadingView?.classList.add("hidden");
  loginView?.classList.add("hidden");
  adminView?.classList.remove("hidden");

  if (topbarEmail) {
    topbarEmail.textContent = user.email || user.uid;
  }

  switchTab(activeTab);
}

function bindGlobalEvents() {
  document.querySelectorAll(".nav-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tab = btn.dataset.tab;
      if (tab) switchTab(tab);
    });
  });

  logoutBtn?.addEventListener("click", () => {
    logout();
  });

  mobileMenuBtn?.addEventListener("click", () => toggleMobileSidebar(true));
  sidebarOverlay?.addEventListener("click", () => toggleMobileSidebar(false));

  const modalBackdrop = document.getElementById("modal-backdrop");
  const modalCloseBtn = document.getElementById("modal-close-btn");

  modalCloseBtn?.addEventListener("click", closeModal);
  modalBackdrop?.addEventListener("click", (e) => {
    if (e.target === modalBackdrop) closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModal();
  });
}

bindGlobalEvents();
initAuth({
  onAuthenticated: showAdminState,
  onUnauthenticated: showLoginState
});
