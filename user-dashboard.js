import {
  createPickupRequest,
  getPickupRequestsByUser,
  getWasteCategories,
  addFeedback,
  addComplaint,
  getComplaintsByUser,
  getPickupFee,
  getPaymentHistoryByUser,
  getUserById,
  updateUserProfile,
  changeUserPassword
} from "./storage.js";
import { requireRole } from "./app.js";

let pendingRequestDraft = null;
let trackingStatusBase = "No requests yet";
let trackingDots = 0;

function statusClass(status) {
  const value = status.toLowerCase().replace(/\s+/g, "-");
  return `status-pill status-${value}`;
}

function showNotice(type, message) {
  const node = document.getElementById("userNotice");
  if (!node) {
    return;
  }
  node.className = `notice ${type === "error" ? "notice-error" : "notice-success"}`;
  node.textContent = message;
  node.classList.remove("hidden");
}

function showPaymentNotice(type, message) {
  const node = document.getElementById("paymentNotice");
  if (!node) {
    return;
  }
  node.className = `notice ${type === "error" ? "notice-error" : "notice-success"}`;
  node.textContent = message;
  node.classList.remove("hidden");
}

function showProfileNotice(type, message) {
  const node = document.getElementById("profileNotice");
  if (!node) {
    return;
  }
  node.className = `notice ${type === "error" ? "notice-error" : "notice-success"}`;
  node.textContent = message;
  node.classList.remove("hidden");
}

function showPasswordNotice(type, message) {
  const node = document.getElementById("passwordNotice");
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

function renderLatestTrackingStatus(user) {
  const node = document.getElementById("latestTrackingStatus");
  const animatedNode = document.getElementById("animatedTrackingStatus");
  if (!node) {
    return;
  }

  const requests = getPickupRequestsByUser(user.id);
  if (!requests.length) {
    trackingStatusBase = "No requests yet";
    node.textContent = "No requests yet.";
    if (animatedNode) {
      animatedNode.textContent = "No requests yet";
    }
    updateProcessSteps(null);
    return;
  }

  const latest = requests[0];
  trackingStatusBase = latest.status;
  node.textContent = `${latest.status} (Request ${latest.id})`;
  if (animatedNode) {
    animatedNode.textContent = `${latest.status}`;
  }
  updateProcessSteps(latest);
}

function updateProcessSteps(request) {
  const stepIds = ["stepSubmitted", "stepPending", "stepChecking", "stepAssigned", "stepCompleted"];
  stepIds.forEach((id) => document.getElementById(id)?.classList.remove("active"));

  if (!request) {
    return;
  }

  document.getElementById("stepSubmitted")?.classList.add("active");

  if (["Pending", "Checking", "Assigning", "Completed"].includes(request.status)) {
    document.getElementById("stepPending")?.classList.add("active");
  }
  if (["Checking", "Assigning", "Completed"].includes(request.status)) {
    document.getElementById("stepChecking")?.classList.add("active");
  }
  if (["Assigning", "Completed"].includes(request.status)) {
    document.getElementById("stepAssigned")?.classList.add("active");
  }
  if (request.status === "Completed") {
    document.getElementById("stepCompleted")?.classList.add("active");
  }
}

function startTrackingAnimation() {
  const animatedNode = document.getElementById("animatedTrackingStatus");
  if (!animatedNode) {
    return;
  }

  setInterval(() => {
    trackingDots = (trackingDots + 1) % 4;
    const dots = ".".repeat(trackingDots);
    animatedNode.textContent = `${trackingStatusBase}${dots}`;
  }, 500);
}

function renderPaymentHistory(user) {
  const tbody = document.getElementById("paymentHistoryRows");
  if (!tbody) {
    return;
  }

  const payments = getPaymentHistoryByUser(user.id);
  if (!payments.length) {
    tbody.innerHTML = '<tr><td colspan="6">No payment records yet.</td></tr>';
    return;
  }

  tbody.innerHTML = payments
    .map(
      (request) => `
      <tr>
        <td>${request.id}</td>
        <td>${request.payment?.method || "-"}</td>
        <td>${request.payment?.amount || "-"}</td>
        <td>${request.payment?.status || "-"}</td>
        <td>${request.payment?.reference || "-"}</td>
        <td>${request.payment?.paidAt ? new Date(request.payment.paidAt).toLocaleString() : "-"}</td>
      </tr>
    `
    )
    .join("");
}

function renderComplaintHistory(user) {
  const tbody = document.getElementById("complaintHistoryRows");
  if (!tbody) {
    return;
  }

  const complaints = getComplaintsByUser(user.id);
  if (!complaints.length) {
    tbody.innerHTML = '<tr><td colspan="4">No complaints submitted yet.</td></tr>';
    return;
  }

  tbody.innerHTML = complaints
    .map(
      (entry) => `
      <tr>
        <td>${entry.subject}</td>
        <td>${entry.message}</td>
        <td>${entry.status}</td>
        <td>${new Date(entry.createdAt).toLocaleString()}</td>
      </tr>
    `
    )
    .join("");
}

function loadProfile(userId) {
  const user = getUserById(userId);
  if (!user) {
    return;
  }

  const nameInput = document.getElementById("profileNameInput");
  const phoneInput = document.getElementById("profilePhoneInput");
  const addressInput = document.getElementById("profileAddressInput");
  const emailInput = document.getElementById("profileEmailInput");
  const roleNode = document.getElementById("profileRole");
  const preview = document.getElementById("profilePreview");

  if (nameInput) {
    nameInput.value = user.name || "";
  }
  if (phoneInput) {
    phoneInput.value = user.phone || "";
  }
  if (addressInput) {
    addressInput.value = user.address || "";
  }
  if (emailInput) {
    emailInput.value = user.email || "";
  }
  if (roleNode) {
    roleNode.textContent = user.role || "user";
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

function setupSections() {
  const sectionIds = ["profileSection", "trackingSection", "complaintsSection", "historySection", "notificationsSection"];
  const buttons = document.querySelectorAll("#userSubnav .subnav-btn");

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
    btn.addEventListener("click", () => activate(String(btn.getAttribute("data-section") || "profileSection")));
  });

  activate("profileSection");
}

function renderRequests(user) {
  const tbody = document.getElementById("requestRows");
  if (!tbody) {
    return;
  }

  const requests = getPickupRequestsByUser(user.id);
  if (!requests.length) {
    tbody.innerHTML = '<tr><td colspan="8">No pickup requests yet.</td></tr>';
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
        <td>${request.wasteImage ? `<a href="${request.wasteImage}" target="_blank" rel="noreferrer">View</a>` : "-"}</td>
        <td>${request.proofImage ? `<a href="${request.proofImage}" target="_blank" rel="noreferrer">View</a>` : "-"}</td>
        <td>
          ${
            request.status === "Completed"
              ? `<button class="btn btn-outline" type="button" data-feedback-id="${request.id}">Feedback</button>`
              : "Waiting"
          }
        </td>
      </tr>
    `
    )
    .join("");

  tbody.querySelectorAll("[data-feedback-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const requestId = btn.getAttribute("data-feedback-id");
      const rating = Number(prompt("Rate service from 1 to 5"));
      if (!rating || rating < 1 || rating > 5) {
        showNotice("error", "Feedback cancelled or invalid rating.");
        return;
      }
      const comment = prompt("Write your feedback") || "No comment";
      addFeedback({ requestId, rating, comment }, user);
      showNotice("success", "Feedback submitted successfully.");
    });
  });
}

window.addEventListener("DOMContentLoaded", () => {
  const user = requireRole(["user"]);
  if (!user) {
    return;
  }

  setupSections();

  const welcome = document.getElementById("userWelcome");
  if (welcome) {
    welcome.textContent = `Welcome back, ${user.name}`;
  }

  loadProfile(user.id);

  const profileForm = document.getElementById("profileForm");
  if (profileForm) {
    profileForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const data = new FormData(profileForm);
      try {
        const imageFile = data.get("profileImage");
        let profileImage = "";
        if (imageFile instanceof File && imageFile.size) {
          profileImage = await toDataUrl(imageFile);
        }

        updateUserProfile(user.id, {
          name: String(data.get("profileNameInput") || ""),
          phone: String(data.get("profilePhoneInput") || ""),
          address: String(data.get("profileAddressInput") || ""),
          email: String(data.get("profileEmailInput") || ""),
          profileImage
        });

        loadProfile(user.id);
        const latest = getUserById(user.id);
        if (welcome && latest) {
          welcome.textContent = `Welcome back, ${latest.name}`;
        }
        showProfileNotice("success", "Profile updated successfully.");
      } catch (error) {
        showProfileNotice("error", error.message);
      }
    });
  }

  const changePasswordForm = document.getElementById("changePasswordForm");
  if (changePasswordForm) {
    changePasswordForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const data = new FormData(changePasswordForm);
      const currentPassword = String(data.get("currentPassword") || "");
      const newPassword = String(data.get("newPassword") || "");
      const confirmNewPassword = String(data.get("confirmNewPassword") || "");

      if (newPassword.length < 8) {
        showPasswordNotice("error", "New password must have at least 8 characters.");
        return;
      }
      if (newPassword !== confirmNewPassword) {
        showPasswordNotice("error", "New password and confirm password do not match.");
        return;
      }

      try {
        await changeUserPassword(user.id, currentPassword, newPassword);
        showPasswordNotice("success", "Password changed successfully.");
        changePasswordForm.reset();
      } catch (error) {
        showPasswordNotice("error", error.message);
      }
    });
  }

  const wasteTypeSelect = document.getElementById("wasteType");
  if (wasteTypeSelect) {
    wasteTypeSelect.innerHTML = getWasteCategories()
      .map((cat) => `<option value="${cat.name}">${cat.name}</option>`)
      .join("");
  }

  const pickupForm = document.getElementById("pickupForm");
  if (pickupForm) {
    pickupForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const data = new FormData(pickupForm);
      try {
        const wasteFile = data.get("wasteImage");
        if (!(wasteFile instanceof File) || !wasteFile.size) {
          showNotice("error", "Please upload a waste image.");
          return;
        }

        const wasteImage = await toDataUrl(wasteFile);
        pendingRequestDraft = {
          wasteType: String(data.get("wasteType") || ""),
          dateTime: String(data.get("dateTime") || ""),
          address: String(data.get("address") || ""),
          notes: String(data.get("notes") || ""),
          wasteImage
        };

        const fee = getPickupFee();
        const paymentPanel = document.getElementById("paymentPanel");
        const paymentAmount = document.getElementById("paymentAmount");
        if (paymentAmount) {
          paymentAmount.value = `${fee}`;
        }
        if (paymentPanel) {
          paymentPanel.style.display = "block";
        }

        document.querySelector('[data-section="profileSection"]')?.click();

        showNotice("success", "Request details saved. Complete payment to submit request.");
      } catch (error) {
        showNotice("error", error.message);
      }
    });
  }

  const paymentForm = document.getElementById("paymentForm");
  const paymentMethodField = document.getElementById("paymentMethod");
  const paymentDetailsBlock = document.getElementById("paymentDetailsBlock");
  const transactionRef = document.getElementById("transactionRef");
  const transactionExtra = document.getElementById("transactionExtra");
  const paymentMethodButtons = document.querySelectorAll(".payment-method-btn");

  paymentMethodButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const selectedMethod = String(button.getAttribute("data-method") || "");
      if (paymentMethodField) {
        paymentMethodField.value = selectedMethod;
      }

      paymentMethodButtons.forEach((btn) => {
        btn.classList.toggle("btn-primary", btn === button);
        btn.classList.toggle("btn-outline", btn !== button);
      });

      if (paymentDetailsBlock) {
        paymentDetailsBlock.classList.remove("hidden");
      }
    });
  });

  if (paymentForm) {
    paymentForm.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!pendingRequestDraft) {
        showPaymentNotice("error", "No request data found. Please fill request form first.");
        return;
      }

      const data = new FormData(paymentForm);
      const method = String(data.get("paymentMethod") || "");
      if (!method) {
        showPaymentNotice("error", "Please click a payment method button.");
        return;
      }

      const reference = String(data.get("transactionRef") || "").trim();
      if (!reference) {
        showPaymentNotice("error", "Please enter transaction details.");
        return;
      }

      try {
        const fee = getPickupFee();
        createPickupRequest(
          {
            ...pendingRequestDraft,
            payment: {
              method,
              amount: fee,
              status: "Pending",
              reference,
              extra: String(data.get("transactionExtra") || ""),
              paidAt: new Date().toISOString()
            }
          },
          user
        );

        showPaymentNotice("success", "Payment submitted. Status is Pending until admin approval. Page will be redirected in 3 seconds.");
        pendingRequestDraft = null;
        paymentForm.reset();
        if (paymentDetailsBlock) {
          paymentDetailsBlock.classList.add("hidden");
        }
        paymentMethodButtons.forEach((btn) => {
          btn.classList.remove("btn-primary");
          btn.classList.add("btn-outline");
        });
        pickupForm?.reset();
        renderRequests(user);
        renderLatestTrackingStatus(user);
        renderPaymentHistory(user);

        setTimeout(() => {
          document.querySelector('[data-section="trackingSection"]')?.click();
        }, 3000);
      } catch (error) {
        showPaymentNotice("error", error.message);
      }
    });
  }

  const complaintForm = document.getElementById("complaintForm");
  if (complaintForm) {
    complaintForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const data = new FormData(complaintForm);
      addComplaint(
        {
          subject: String(data.get("subject") || ""),
          message: String(data.get("message") || "")
        },
        user
      );
      showNotice("success", "Complaint submitted to admin.");
      complaintForm.reset();
      renderComplaintHistory(user);
    });
  }

  renderRequests(user);
  renderLatestTrackingStatus(user);
  renderComplaintHistory(user);
  renderPaymentHistory(user);
  startTrackingAnimation();

  setInterval(() => {
    renderRequests(user);
    renderLatestTrackingStatus(user);
    renderComplaintHistory(user);
    renderPaymentHistory(user);
  }, 5000);
});
