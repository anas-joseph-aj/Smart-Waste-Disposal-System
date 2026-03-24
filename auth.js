import { initDatabase, login, registerUser, getSession, resetPasswordByEmail, checkEmailExists } from "./storage.js";

function showMessage(type, text) {
  const target = document.getElementById("authNotice");
  if (!target) {
    return;
  }

  target.className = `notice ${type === "error" ? "notice-error" : "notice-success"}`;
  target.textContent = text;
  target.classList.remove("hidden");
}

function dashboardFor(role) {
  if (role === "admin") {
    return "admin-dashboard.html";
  }
  if (role === "collector") {
    return "collector-dashboard.html";
  }
  return "user-dashboard.html";
}

window.addEventListener("DOMContentLoaded", async () => {
  await initDatabase();

  const session = getSession();
  if (session) {
    window.location.href = dashboardFor(session.role);
    return;
  }

  const loginForm = document.getElementById("loginForm");
  const registerForm = document.getElementById("registerForm");
  const showForgotPassword = document.getElementById("showForgotPassword");
  const forgotPasswordPanel = document.getElementById("forgotPasswordPanel");
  const forgotEmailForm = document.getElementById("forgotEmailForm");
  const resetPasswordForm = document.getElementById("resetPasswordForm");

  let resetEmail = "";

  document.querySelectorAll(".password-toggle").forEach((btn) => {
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

  if (loginForm) {
    loginForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const formData = new FormData(loginForm);

      try {
        const user = await login({
          email: String(formData.get("email") || ""),
          password: String(formData.get("password") || "")
        });
        showMessage("success", "Successfully logged in. Redirecting...");
        setTimeout(() => {
          window.location.href = dashboardFor(user.role);
        }, 600);
      } catch (error) {
        showMessage("error", error.message);
      }
    });
  }

  if (registerForm) {
    registerForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const formData = new FormData(registerForm);
      const password = String(formData.get("password") || "");
      const confirmPassword = String(formData.get("confirmPassword") || "");

      if (password.length < 8) {
        showMessage("error", "Password must have at least 8 characters.");
        return;
      }

      if (password !== confirmPassword) {
        showMessage("error", "Passwords do not match.");
        return;
      }

      try {
        await registerUser({
          name: String(formData.get("name") || ""),
          email: String(formData.get("regEmail") || ""),
          phone: String(formData.get("phone") || ""),
          address: "",
          role: String(formData.get("role") || "user"),
          password
        });
        showMessage("success", "Successfully registered. Please login.");
        registerForm.reset();
      } catch (error) {
        showMessage("error", error.message);
      }
    });
  }

  if (showForgotPassword && forgotPasswordPanel) {
    showForgotPassword.addEventListener("click", () => {
      forgotPasswordPanel.classList.remove("hidden");
    });
  }

  if (forgotEmailForm && resetPasswordForm) {
    forgotEmailForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const data = new FormData(forgotEmailForm);
      const email = String(data.get("forgotEmail") || "").trim().toLowerCase();

      try {
        const exists = await checkEmailExists(email);
        if (!exists) {
          showMessage("error", "This email is not registered.");
          return;
        }
        resetEmail = email;
        showMessage("success", "Email verified. Create your new password.");
        resetPasswordForm.classList.remove("hidden");
      } catch (error) {
        showMessage("error", error.message);
      }
    });

    resetPasswordForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!resetEmail) {
        showMessage("error", "Please verify your email first.");
        return;
      }

      const data = new FormData(resetPasswordForm);
      const newPassword = String(data.get("resetNewPassword") || "");
      const confirmPassword = String(data.get("resetConfirmPassword") || "");

      if (newPassword.length < 8) {
        showMessage("error", "Password must have at least 8 characters.");
        return;
      }

      if (newPassword !== confirmPassword) {
        showMessage("error", "Passwords do not match.");
        return;
      }

      try {
        await resetPasswordByEmail(resetEmail, newPassword);
        showMessage("success", "Password updated successfully. Please login with your new password.");
        resetPasswordForm.reset();
      } catch (error) {
        showMessage("error", error.message);
      }
    });
  }
});
