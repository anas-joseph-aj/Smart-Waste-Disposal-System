import {
  getAssignedRequests,
  updateRequestStatus,
  getUserById,
  updateUserProfile,
  changeUserPassword
} from "./storage.js";
import { requireRole } from "./app.js";

function statusClass(status) {
  const value = status.toLowerCase().replace(/\s+/g, "-");
  return `status-pill status-${value}`;
}

function showNotice(type, message) {
  const node = document.getElementById("collectorNotice");
  if (!node) {
    return;
  }
  node.className = `notice ${type === "error" ? "notice-error" : "notice-success"}`;
  node.textContent = message;
  node.classList.remove("hidden");
}

function showProfileNotice(type, message) {
  const node = document.getElementById("collectorProfileNotice");
  if (!node) {
    return;
  }
  node.className = `notice ${type === "error" ? "notice-error" : "notice-success"}`;
  node.textContent = message;
  node.classList.remove("hidden");
}

function showPasswordNotice(type, message) {
  const node = document.getElementById("collectorPasswordNotice");
  if (!node) {
    return;
  }
  node.className = `notice ${type === "error" ? "notice-error" : "notice-success"}`;
  node.textContent = message;
  node.classList.remove("hidden");
}

function toDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function setupSections() {
  const sectionIds = [
    "collectorRoutesSection",
    "collectorTrackingSection",
    "collectorNotificationsSection",
    "collectorProfileSection"
  ];
  const buttons = document.querySelectorAll("#collectorSubnav .subnav-btn");

  function activate(sectionId) {
    sectionIds.forEach((id) => {
      const section = document.getElementById(id);
      if (!section) {
        return;
      }
      section.classList.toggle("hidden", id !== sectionId);
    });

    buttons.forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-section") === sectionId);
    });
  }

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => activate(String(btn.getAttribute("data-section") || "collectorRoutesSection")));
  });

  activate("collectorRoutesSection");
}

function renderRoutes(collector) {
  const tbody = document.getElementById("collectorRouteRows");
  if (!tbody) {
    return;
  }

  const requests = getAssignedRequests(collector.id);
  if (!requests.length) {
    tbody.innerHTML = '<tr><td colspan="5">No assigned routes yet.</td></tr>';
    return;
  }

  tbody.innerHTML = requests
    .map(
      (request) => `
      <tr>
        <td>${request.id}</td>
        <td>${request.wasteType}</td>
        <td>${new Date(request.dateTime).toLocaleString()}</td>
        <td>${request.address}</td>
        <td><span class="${statusClass(request.status)}">${request.status}</span></td>
      </tr>
    `
    )
    .join("");
}

function renderAssigned(collector) {
  const tbody = document.getElementById("collectorRows");
  if (!tbody) {
    return;
  }

  const requests = getAssignedRequests(collector.id);
  if (!requests.length) {
    tbody.innerHTML = '<tr><td colspan="8">No assigned tasks yet.</td></tr>';
    return;
  }

  tbody.innerHTML = requests
    .map(
      (request) => `
      <tr>
        <td>${request.id}</td>
        <td>${request.wasteType}</td>
        <td>${new Date(request.dateTime).toLocaleString()}</td>
        <td>${request.address}</td>
        <td><span class="${statusClass(request.status)}">${request.status}</span></td>
        <td>
          <select data-status-id="${request.id}">
            <option value="Pending" ${request.status === "Pending" ? "selected" : ""}>Pending</option>
            <option value="In Progress" ${request.status === "In Progress" ? "selected" : ""}>In Progress</option>
            <option value="Completed" ${request.status === "Completed" ? "selected" : ""}>Completed</option>
          </select>
        </td>
        <td><input data-proof-id="${request.id}" type="file" accept="image/*" /></td>
        <td><button class="btn btn-primary" type="button" data-save-id="${request.id}">Save</button></td>
      </tr>
    `
    )
    .join("");

  tbody.querySelectorAll("[data-save-id]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const requestId = btn.getAttribute("data-save-id");
      const statusSelect = tbody.querySelector(`[data-status-id="${requestId}"]`);
      const proofInput = tbody.querySelector(`[data-proof-id="${requestId}"]`);
      const status = statusSelect ? statusSelect.value : "Pending";

      try {
        let proof = "";
        if (proofInput && proofInput.files && proofInput.files[0]) {
          proof = await toDataUrl(proofInput.files[0]);
        }
        updateRequestStatus(requestId, status, collector.id, proof);
        showNotice("success", `Request ${requestId} updated to ${status}.`);
        renderAssigned(collector);
      } catch (error) {
        showNotice("error", error.message);
      }
    });
  });
}

window.addEventListener("DOMContentLoaded", () => {
  const collector = requireRole(["collector"]);
  if (!collector) {
    return;
  }

  setupSections();

  const welcome = document.getElementById("collectorWelcome");
  if (welcome) {
    welcome.textContent = `Collector panel for ${collector.name}`;
  }

  const profileForm = document.getElementById("collectorProfileForm");
  const passwordForm = document.getElementById("collectorPasswordForm");

  function loadProfile() {
    const user = getUserById(collector.id);
    if (!user) {
      return;
    }

    const nameInput = document.getElementById("collectorNameInput");
    const phoneInput = document.getElementById("collectorPhoneInput");
    const emailInput = document.getElementById("collectorEmailInput");
    const preview = document.getElementById("collectorProfilePreview");

    if (nameInput) {
      nameInput.value = user.name || "";
    }
    if (phoneInput) {
      phoneInput.value = user.phone || "";
    }
    if (emailInput) {
      emailInput.value = user.email || "";
    }
    if (preview) {
      if (user.profileImage) {
        preview.src = user.profileImage;
        preview.classList.remove("hidden");
      } else {
        preview.classList.add("hidden");
        preview.removeAttribute("src");
      }
    }
  }

  if (profileForm) {
    profileForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const data = new FormData(profileForm);

      try {
        const imageFile = data.get("collectorProfileImage");
        let profileImage = "";
        if (imageFile instanceof File && imageFile.size) {
          profileImage = await toDataUrl(imageFile);
        }

        updateUserProfile(collector.id, {
          name: String(data.get("collectorNameInput") || ""),
          phone: String(data.get("collectorPhoneInput") || ""),
          email: String(data.get("collectorEmailInput") || ""),
          address: getUserById(collector.id)?.address || "",
          profileImage
        });

        const updated = getUserById(collector.id);
        if (welcome && updated) {
          welcome.textContent = `Collector panel for ${updated.name}`;
        }

        loadProfile();
        showProfileNotice("success", "Profile updated successfully.");
      } catch (error) {
        showProfileNotice("error", error.message);
      }
    });
  }

  if (passwordForm) {
    passwordForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const data = new FormData(passwordForm);
      const currentPassword = String(data.get("collectorCurrentPassword") || "");
      const newPassword = String(data.get("collectorNewPassword") || "");
      const confirmPassword = String(data.get("collectorConfirmPassword") || "");

      if (newPassword.length < 8) {
        showPasswordNotice("error", "New password must have at least 8 characters.");
        return;
      }

      if (newPassword !== confirmPassword) {
        showPasswordNotice("error", "New password and confirm password do not match.");
        return;
      }

      try {
        await changeUserPassword(collector.id, currentPassword, newPassword);
        showPasswordNotice("success", "Password changed successfully.");
        passwordForm.reset();
      } catch (error) {
        showPasswordNotice("error", error.message);
      }
    });
  }

  loadProfile();
  renderRoutes(collector);
  renderAssigned(collector);

  setInterval(() => {
    renderRoutes(collector);
    renderAssigned(collector);
  }, 5000);
});
