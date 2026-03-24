import {
  getSession,
  initDatabase,
  logout,
  getNotificationsForUser,
  markNotificationRead,
  login,
  registerUser,
  getAnalytics,
  checkEmailExists,
  resetPasswordByEmail
} from "./storage.js";

const PUBLIC_PAGES = ["index.html", "about.html", "services.html", "contact.html"];

function currentPage() {
  const parts = window.location.pathname.split("/");
  return parts[parts.length - 1] || "index.html";
}

function setActiveNavLink() {
  const page = currentPage();
  document.querySelectorAll("[data-nav]").forEach((link) => {
    if (link.getAttribute("href") === page) {
      link.classList.add("active");
    }
  });
}

function bindMobileNav() {
  const toggle = document.getElementById("mobileToggle");
  const links = document.getElementById("navLinks");
  if (!toggle || !links) {
    return;
  }

  toggle.addEventListener("click", () => {
    links.classList.toggle("open");
  });
}

function getDashboardPath(role) {
  if (role === "admin") {
    return "admin-dashboard.html";
  }
  if (role === "collector") {
    return "collector-dashboard.html";
  }
  return "user-dashboard.html";
}

function bindAuthButtons() {
  const session = getSession();
  const authArea = document.getElementById("authArea");
  if (!authArea) {
    return;
  }

  if (!session) {
    authArea.innerHTML = '<button class="btn btn-outline" id="openAuthModalBtn" type="button">Login / Register</button>';
    document.getElementById("openAuthModalBtn")?.addEventListener("click", () => {
      openAuthPopup();
    });
    return;
  }

  authArea.innerHTML = `
    <a class="btn btn-outline" href="${getDashboardPath(session.role)}">${session.role} dashboard</a>
    <button class="btn btn-danger" id="logoutBtn" type="button">Logout</button>
  `;

  const logoutBtn = document.getElementById("logoutBtn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      logout();
      window.location.href = "index.html";
    });
  }
}

function currentIsPublicPage() {
  return PUBLIC_PAGES.includes(currentPage());
}

function applyFeatureLock() {
  const session = getSession();
  const lockTargets = document.querySelectorAll(".requires-auth");
  if (!lockTargets.length) {
    return;
  }

  if (session) {
    lockTargets.forEach((node) => node.classList.remove("hidden"));
    document.getElementById("featureLockBanner")?.remove();
    return;
  }

  lockTargets.forEach((node) => node.classList.add("hidden"));

  const main = document.querySelector("main.page");
  if (!main || document.getElementById("featureLockBanner")) {
    return;
  }

  const banner = document.createElement("section");
  banner.id = "featureLockBanner";
  banner.className = "container";
  banner.style.marginTop = "14px";
  banner.innerHTML = `
    <div class="card auth-lock-card">
      <h2>Login Required To Access Full Features</h2>
      <p>Please login or register to view advanced workflow, service modules, and dashboard-level features.</p>
      <button class="btn btn-primary" id="lockBannerLoginBtn" type="button">Login / Register</button>
    </div>
  `;
  main.prepend(banner);
  document.getElementById("lockBannerLoginBtn")?.addEventListener("click", () => openAuthPopup());
}

function openAuthPopup() {
  if (document.getElementById("authPopupOverlay")) {
    return;
  }

  const overlay = document.createElement("div");
  overlay.id = "authPopupOverlay";
  overlay.className = "auth-popup-overlay";
  overlay.innerHTML = `
    <div class="auth-popup-card auth-popup-premium">
      <button class="auth-popup-close" id="closeAuthPopup" type="button" aria-label="Close">x</button>
      <div class="popup-auth-grid">
        <div class="popup-auth-brand">
          <span class="badge">Secure Access</span>
          <h3>Waste Operations Portal</h3>
          <p>Login to access role-based dashboards, pickup tracking, payment workflow, and operational reports.</p>
          <div class="grid" style="margin-top: 10px;">
            <div class="card"><strong>User</strong><p>Requests, tracking, complaints, payments.</p></div>
            <div class="card"><strong>Collector</strong><p>Assigned routes and tracking updates.</p></div>
            <div class="card"><strong>Admin</strong><p>Approvals, analytics, and management.</p></div>
          </div>
        </div>

        <div class="popup-auth-forms">
          <div class="subnav" style="margin-bottom:10px;">
            <button class="subnav-btn active" id="popupTabLogin" type="button">Login</button>
            <button class="subnav-btn" id="popupTabRegister" type="button">Register</button>
          </div>

          <div id="popupLoginPane">
            <h3>Login</h3>
            <form id="popupLoginForm">
              <div class="field">
                <label for="popupLoginEmail">Email</label>
                <input id="popupLoginEmail" name="email" type="email" required />
              </div>
              <div class="field password-wrap">
                <label for="popupLoginPassword">Password</label>
                <input id="popupLoginPassword" name="password" type="password" required />
                <button class="password-toggle" type="button" data-toggle-target="popupLoginPassword">Show</button>
              </div>
              <div class="actions-row">
                <button class="btn btn-primary" type="submit">Login</button>
                <button class="btn btn-outline" id="popupForgotBtn" type="button">Forgot Password?</button>
              </div>
            </form>
          </div>

          <div id="popupRegisterPane" class="hidden">
            <h3>Register</h3>
            <form id="popupRegisterForm">
              <div class="field">
                <label for="popupRegName">Name</label>
                <input id="popupRegName" name="name" required />
              </div>
              <div class="field">
                <label for="popupRegEmail">Email</label>
                <input id="popupRegEmail" name="email" type="email" required />
              </div>
              <div class="field">
                <label for="popupRegPhone">Phone</label>
                <input id="popupRegPhone" name="phone" required />
              </div>
              <div class="field password-wrap">
                <label for="popupRegPassword">Password</label>
                <input id="popupRegPassword" name="password" type="password" required />
                <button class="password-toggle" type="button" data-toggle-target="popupRegPassword">Show</button>
              </div>
              <div class="field password-wrap">
                <label for="popupRegConfirmPassword">Confirm Password</label>
                <input id="popupRegConfirmPassword" name="confirmPassword" type="password" required />
                <button class="password-toggle" type="button" data-toggle-target="popupRegConfirmPassword">Show</button>
              </div>
              <button class="btn btn-primary" type="submit">Register</button>
            </form>
          </div>

          <div id="popupForgotPane" class="hidden">
            <h3>Reset Password</h3>
            <form id="popupForgotEmailForm">
              <div class="field">
                <label for="popupForgotEmail">Registered Email</label>
                <input id="popupForgotEmail" name="email" type="email" required />
              </div>
              <button class="btn btn-outline" type="submit">Verify Email</button>
            </form>

            <form id="popupResetPasswordForm" class="hidden" style="margin-top: 8px;">
              <div class="field password-wrap">
                <label for="popupNewPassword">Create New Password</label>
                <input id="popupNewPassword" name="newPassword" type="password" required />
                <button class="password-toggle" type="button" data-toggle-target="popupNewPassword">Show</button>
              </div>
              <div class="field password-wrap">
                <label for="popupConfirmNewPassword">Confirm Password</label>
                <input id="popupConfirmNewPassword" name="confirmPassword" type="password" required />
                <button class="password-toggle" type="button" data-toggle-target="popupConfirmNewPassword">Show</button>
              </div>
              <button class="btn btn-primary" type="submit">Update Password</button>
            </form>
          </div>

          <div id="popupAuthNotice" class="notice notice-success hidden" style="margin-top:10px;"></div>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  function notice(type, text) {
    const node = document.getElementById("popupAuthNotice");
    if (!node) {
      return;
    }
    node.className = `notice ${type === "error" ? "notice-error" : "notice-success"}`;
    node.textContent = text;
    node.classList.remove("hidden");
  }

  document.getElementById("closeAuthPopup")?.addEventListener("click", () => {
    overlay.remove();
  });

  const loginPane = document.getElementById("popupLoginPane");
  const registerPane = document.getElementById("popupRegisterPane");
  const forgotPane = document.getElementById("popupForgotPane");
  const tabLogin = document.getElementById("popupTabLogin");
  const tabRegister = document.getElementById("popupTabRegister");
  const popupForgotBtn = document.getElementById("popupForgotBtn");

  let forgotEmail = "";

  tabLogin?.addEventListener("click", () => {
    loginPane?.classList.remove("hidden");
    registerPane?.classList.add("hidden");
    forgotPane?.classList.add("hidden");
    tabLogin.classList.add("active");
    tabRegister?.classList.remove("active");
  });

  tabRegister?.addEventListener("click", () => {
    registerPane?.classList.remove("hidden");
    loginPane?.classList.add("hidden");
    forgotPane?.classList.add("hidden");
    tabRegister.classList.add("active");
    tabLogin?.classList.remove("active");
  });

  popupForgotBtn?.addEventListener("click", () => {
    forgotPane?.classList.remove("hidden");
    loginPane?.classList.add("hidden");
    registerPane?.classList.add("hidden");
    tabLogin?.classList.remove("active");
    tabRegister?.classList.remove("active");
  });

  overlay.querySelectorAll(".password-toggle").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.getAttribute("data-toggle-target");
      const input = targetId ? document.getElementById(targetId) : null;
      if (!input) {
        return;
      }
      input.type = input.type === "password" ? "text" : "password";
      btn.textContent = input.type === "password" ? "Show" : "Hide";
    });
  });

  document.getElementById("popupLoginForm")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(event.target);
    try {
      const user = await login({
        email: String(data.get("email") || ""),
        password: String(data.get("password") || "")
      });
      notice("success", "Successfully logged in.");
      setTimeout(() => {
        window.location.href = getDashboardPath(user.role);
      }, 700);
    } catch (error) {
      notice("error", error.message);
    }
  });

  document.getElementById("popupRegisterForm")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(event.target);
    const password = String(data.get("password") || "");
    const confirm = String(data.get("confirmPassword") || "");

    if (password.length < 8) {
      notice("error", "Password must have at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      notice("error", "Passwords do not match.");
      return;
    }

    try {
      await registerUser({
        name: String(data.get("name") || ""),
        email: String(data.get("email") || ""),
        phone: String(data.get("phone") || ""),
        address: "",
        role: "user",
        password
      });
      const user = await login({
        email: String(data.get("email") || ""),
        password
      });
      notice("success", "Successfully registered and logged in.");
      setTimeout(() => {
        window.location.href = getDashboardPath(user.role);
      }, 800);
    } catch (error) {
      notice("error", error.message);
    }
  });

  document.getElementById("popupForgotEmailForm")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(event.target);
    const email = String(data.get("email") || "").trim().toLowerCase();

    try {
      const exists = await checkEmailExists(email);
      if (!exists) {
        notice("error", "This email is not registered.");
        return;
      }
      forgotEmail = email;
      notice("success", "Email verified. Create new password.");
      document.getElementById("popupResetPasswordForm")?.classList.remove("hidden");
    } catch (error) {
      notice("error", error.message);
    }
  });

  document.getElementById("popupResetPasswordForm")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!forgotEmail) {
      notice("error", "Please verify your email first.");
      return;
    }
    const data = new FormData(event.target);
    const password = String(data.get("newPassword") || "");
    const confirm = String(data.get("confirmPassword") || "");

    if (password.length < 8) {
      notice("error", "Password must have at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      notice("error", "Passwords do not match.");
      return;
    }

    try {
      await resetPasswordByEmail(forgotEmail, password);
      notice("success", "Password updated successfully.");
      document.getElementById("popupResetPasswordForm")?.reset();
    } catch (error) {
      notice("error", error.message);
    }
  });
}

function initAiChatbot() {
  if (document.getElementById("aiChatbot")) {
    return;
  }

  const node = document.createElement("div");
  node.id = "aiChatbot";
  node.innerHTML = `
    <button class="chatbot-fab" id="chatbotFab" type="button" aria-label="Open AI chatbot">
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M4 5.5C4 4.12 5.12 3 6.5 3h11C18.88 3 20 4.12 20 5.5v7c0 1.38-1.12 2.5-2.5 2.5H11l-4.2 3.6c-.33.28-.8.05-.8-.39V15.2c-1.15-.23-2-.88-2-2.7v-7ZM7.5 8a1 1 0 1 0 0 2 1 1 0 0 0 0-2Zm4.5 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2Zm4.5 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z"></path>
      </svg>
    </button>
    <div class="chatbot-panel hidden" id="chatbotPanel">
      <div class="chatbot-head">Waste AI Assistant</div>
      <div class="chatbot-messages" id="chatbotMessages">
        <div class="bot-msg">Hello. Ask me about pickup, payment, or dashboard navigation.</div>
      </div>
      <form id="chatbotForm" class="chatbot-form">
        <input id="chatbotInput" placeholder="Type your question..." required />
        <button class="btn btn-primary" type="submit">Send</button>
      </form>
    </div>
  `;
  document.body.appendChild(node);

  const fab = document.getElementById("chatbotFab");
  const panel = document.getElementById("chatbotPanel");
  const form = document.getElementById("chatbotForm");
  const input = document.getElementById("chatbotInput");
  const messages = document.getElementById("chatbotMessages");

  fab?.addEventListener("click", () => {
    panel?.classList.toggle("hidden");
  });

  function botReply(text) {
    const value = text.toLowerCase();
    if (value.includes("pickup") || value.includes("request")) {
      return "Create a pickup request from your user dashboard, then complete payment for admin approval.";
    }
    if (value.includes("payment")) {
      return "Payment stays pending until admin approval. You can track it in History -> Payment History.";
    }
    if (value.includes("collector") || value.includes("route")) {
      return "Collectors can check assigned routes and update tracking status from the collector dashboard.";
    }
    if (value.includes("admin") || value.includes("analytics")) {
      return "Admin can manage users/collectors, approve payments, and view analytical graphs in Overview.";
    }
    return "I can help with login, pickup flow, payments, routes, tracking, and dashboard usage.";
  }

  form?.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!input || !messages) {
      return;
    }
    const q = input.value.trim();
    if (!q) {
      return;
    }
    messages.insertAdjacentHTML("beforeend", `<div class="user-msg">${q}</div>`);
    messages.insertAdjacentHTML("beforeend", `<div class="bot-msg">${botReply(q)}</div>`);
    input.value = "";
    messages.scrollTop = messages.scrollHeight;
  });
}

function animateBlocks() {
  const blocks = document.querySelectorAll(".card, .hero-card, .kpi, .stat");
  blocks.forEach((block, index) => {
    block.classList.add("enter-item");
    block.style.animationDelay = `${Math.min(index * 50, 500)}ms`;
  });
}

function bindTrackPickupCta() {
  document.querySelectorAll("[data-track-pickup]").forEach((link) => {
    link.addEventListener("click", (event) => {
      if (getSession()) {
        return;
      }
      event.preventDefault();
      openAuthPopup();
    });
  });
}

function renderHomeMetrics() {
  if (currentPage() !== "index.html") {
    return;
  }
  const completed = document.getElementById("homeCompletedCount");
  if (!completed) {
    return;
  }
  const analytics = getAnalytics();
  completed.textContent = String(analytics.completed || 0);
}

function renderNotifications() {
  const session = getSession();
  const wrapper = document.getElementById("notifications");
  if (!wrapper) {
    return;
  }

  if (!session) {
    wrapper.innerHTML = "";
    return;
  }

  const notices = getNotificationsForUser(session).slice(0, 5);
  if (!notices.length) {
    wrapper.innerHTML = '<div class="card"><h3>Notifications</h3><p>No alerts yet.</p></div>';
    return;
  }

  const items = notices
    .map(
      (notice) => `
      <tr>
        <td>${notice.title}</td>
        <td>${notice.message}</td>
        <td>${new Date(notice.createdAt).toLocaleString()}</td>
        <td>${
          notice.isRead
            ? "Read"
            : `<button class="btn btn-outline" data-read-id="${notice.id}" type="button">Mark read</button>`
        }</td>
      </tr>
    `
    )
    .join("");

  wrapper.innerHTML = `
    <div class="card">
      <h3>Recent Notifications</h3>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Title</th>
              <th>Message</th>
              <th>Time</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>${items}</tbody>
        </table>
      </div>
    </div>
  `;

  wrapper.querySelectorAll("[data-read-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      markNotificationRead(btn.getAttribute("data-read-id"));
      renderNotifications();
    });
  });
}

export function requireRole(roles) {
  const session = getSession();
  if (!session || !roles.includes(session.role)) {
    window.location.href = "auth.html";
    return null;
  }
  return session;
}

window.addEventListener("DOMContentLoaded", async () => {
  await initDatabase();
  setActiveNavLink();
  bindMobileNav();
  bindAuthButtons();
  renderNotifications();
  applyFeatureLock();
  if (!getSession() && currentIsPublicPage()) {
    openAuthPopup();
  }
  initAiChatbot();
  animateBlocks();
  renderHomeMetrics();
  bindTrackPickupCta();

  window.addEventListener("storage", () => {
    renderNotifications();
    applyFeatureLock();
    renderHomeMetrics();
  });
});
