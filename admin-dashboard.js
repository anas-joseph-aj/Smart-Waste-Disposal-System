import {
  getAllRequests,
  getCollectors,
  assignCollector,
  approvePayment,
  adminUpdateRequestStatus,
  getAnalytics,
  getFeedback,
  getComplaints,
  getUsers,
  getPickupFee,
  updatePickupFee,
  adminCreateAccount,
  adminRemoveAccount,
  getRevenueAnalytics
} from "./storage.js";
import { requireRole } from "./app.js";

const wasteColors = {
  Organic: "#dafce8",
  Plastic: "#dff3ff",
  "E-waste": "#fff3dd",
  Hazardous: "#ffe5e5"
};

const paymentColors = {
  "UPI Payment": "#bde8d8",
  "Bank Payment": "#c9e4ff",
  "Card Payment": "#ffe5c4"
};

function statusClass(status) {
  const value = status.toLowerCase().replace(/\s+/g, "-");
  return `status-pill status-${value}`;
}

function showNotice(type, message) {
  const node = document.getElementById("adminNotice");
  if (!node) {
    return;
  }
  node.className = `notice ${type === "error" ? "notice-error" : "notice-success"}`;
  node.textContent = message;
  node.classList.remove("hidden");
}

function renderKpis() {
  const metrics = getAnalytics();
  const users = getUsers();
  const revenue = getRevenueAnalytics();

  const totalUsers = users.filter((u) => u.role === "user").length;
  const totalCollectors = users.filter((u) => u.role === "collector").length;

  document.getElementById("kpiRequests").textContent = String(metrics.totalRequests);
  document.getElementById("kpiCompleted").textContent = String(metrics.completed);
  document.getElementById("kpiUsers").textContent = String(totalUsers);
  document.getElementById("kpiCollectors").textContent = String(totalCollectors);
  document.getElementById("kpiRevenue").textContent = String(revenue.approvedRevenue);

  const breakdown = document.getElementById("wasteBreakdown");
  if (breakdown) {
    const items = Object.entries(metrics.byWasteType);
    breakdown.innerHTML = items.length
      ? items
          .map(
            ([key, count]) =>
              `<span class="waste-chip" style="background:${wasteColors[key] || "#eef2ef"};">${key}: ${count}</span>`
          )
          .join(" ")
      : "No pickup records yet.";
  }

  const feeInput = document.getElementById("pickupFee");
  if (feeInput) {
    feeInput.value = String(getPickupFee());
  }
}

function renderBarChart(containerId, entries, palette) {
  const container = document.getElementById(containerId);
  if (!container) {
    return;
  }

  if (!entries.length) {
    container.innerHTML = '<p style="color:#5f7168;">No data available yet.</p>';
    return;
  }

  const max = Math.max(...entries.map((entry) => Number(entry.value) || 0), 1);
  container.innerHTML = entries
    .map((entry) => {
      const value = Number(entry.value) || 0;
      const width = Math.max(6, Math.round((value / max) * 100));
      return `
        <div class="bar-row">
          <span class="bar-label">${entry.label}</span>
          <div class="bar-track">
            <div class="bar-fill" style="width:${width}%; background:${palette[entry.label] || "#d6e5dc"};"></div>
          </div>
          <span class="bar-value">${value}</span>
        </div>
      `;
    })
    .join("");
}

function renderAnalyticsGraph() {
  const metrics = getAnalytics();
  const revenue = getRevenueAnalytics();

  const wasteEntries = Object.entries(metrics.byWasteType).map(([label, value]) => ({ label, value }));
  renderBarChart("wasteGraph", wasteEntries, wasteColors);

  const paymentEntries = [
    { label: "UPI Payment", value: revenue.byMethod["UPI Payment"] || 0 },
    { label: "Bank Payment", value: revenue.byMethod["Bank Payment"] || 0 },
    { label: "Card Payment", value: revenue.byMethod["Card Payment"] || 0 }
  ];
  renderBarChart("paymentGraph", paymentEntries, paymentColors);
}

function renderUsersAndCollectors() {
  const users = getUsers();
  const userRows = document.getElementById("adminUsersRows");
  const collectorRows = document.getElementById("adminCollectorsRows");

  if (userRows) {
    const list = users.filter((entry) => entry.role === "user");
    userRows.innerHTML = list.length
      ? list
          .map(
            (entry) => `
        <tr>
          <td>${entry.name}</td>
          <td>${entry.email}</td>
          <td>${entry.phone}</td>
          <td><button class="btn btn-danger" type="button" data-remove-user-id="${entry.id}">Remove</button></td>
        </tr>
      `
          )
          .join("")
      : '<tr><td colspan="4">No users found.</td></tr>';

    userRows.querySelectorAll("[data-remove-user-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const userId = btn.getAttribute("data-remove-user-id");
        if (!userId) {
          return;
        }
        try {
          adminRemoveAccount(userId, "user");
          showNotice("success", "User removed successfully.");
          renderUsersAndCollectors();
        } catch (error) {
          showNotice("error", error.message);
        }
      });
    });
  }

  if (collectorRows) {
    const list = users.filter((entry) => entry.role === "collector");
    collectorRows.innerHTML = list.length
      ? list
          .map(
            (entry) => `
        <tr>
          <td>${entry.name}</td>
          <td>${entry.email}</td>
          <td>${entry.phone}</td>
          <td><button class="btn btn-danger" type="button" data-remove-collector-id="${entry.id}">Remove</button></td>
        </tr>
      `
          )
          .join("")
      : '<tr><td colspan="4">No collectors found.</td></tr>';

    collectorRows.querySelectorAll("[data-remove-collector-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const userId = btn.getAttribute("data-remove-collector-id");
        if (!userId) {
          return;
        }
        try {
          adminRemoveAccount(userId, "collector");
          showNotice("success", "Collector removed successfully.");
          renderUsersAndCollectors();
          renderRequests(adminState.admin);
        } catch (error) {
          showNotice("error", error.message);
        }
      });
    });
  }
}

function renderTransactions() {
  const summary = getRevenueAnalytics();
  const upiTotal = document.getElementById("upiTotal");
  const bankTotal = document.getElementById("bankTotal");
  const cardTotal = document.getElementById("cardTotal");
  const pendingRevenue = document.getElementById("pendingRevenue");
  const rows = document.getElementById("adminTransactionRows");

  if (upiTotal) {
    upiTotal.textContent = String(summary.byMethod["UPI Payment"] || 0);
  }
  if (bankTotal) {
    bankTotal.textContent = String(summary.byMethod["Bank Payment"] || 0);
  }
  if (cardTotal) {
    cardTotal.textContent = String(summary.byMethod["Card Payment"] || 0);
  }
  if (pendingRevenue) {
    pendingRevenue.textContent = String(summary.pendingRevenue || 0);
  }

  if (rows) {
    rows.innerHTML = summary.transactions.length
      ? summary.transactions
          .map(
            (entry) => `
          <tr>
            <td>${entry.requestId}</td>
            <td>${entry.method}</td>
            <td>${entry.amount}</td>
            <td>${entry.status}</td>
            <td>${entry.reference || "-"}</td>
            <td>${entry.paidAt ? new Date(entry.paidAt).toLocaleString() : "-"}</td>
          </tr>
        `
          )
          .join("")
      : '<tr><td colspan="6">No transactions available.</td></tr>';
  }
}

function setupAdminSections() {
  const sectionIds = [
    "adminOverviewSection",
    "adminUsersSection",
    "adminCollectorsSection",
    "adminTransactionsSection",
    "adminQualitySection"
  ];
  const buttons = document.querySelectorAll("#adminSubnav .subnav-btn");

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
    btn.addEventListener("click", () => {
      activate(String(btn.getAttribute("data-section") || "adminOverviewSection"));
    });
  });

  activate("adminOverviewSection");
}

const adminState = {
  admin: null
};

function renderRequests(admin) {
  const tbody = document.getElementById("adminRequestRows");
  if (!tbody) {
    return;
  }

  const collectors = getCollectors();
  const options = collectors.map((collector) => `<option value="${collector.id}">${collector.name}</option>`).join("");
  const requests = getAllRequests();

  if (!requests.length) {
    tbody.innerHTML = '<tr><td colspan="11">No incoming requests.</td></tr>';
    return;
  }

  tbody.innerHTML = requests
    .map((request) => {
      const assigned = collectors.find((collector) => collector.id === request.assignedCollectorId);
      const paymentStatus = request.payment?.status || "No Payment";
      return `
        <tr>
          <td>${request.id}</td>
          <td>${request.wasteType}</td>
          <td>${new Date(request.dateTime).toLocaleString()}</td>
          <td>${request.address}</td>
          <td>
            <div>${paymentStatus}</div>
            ${
              request.payment?.status === "Pending"
                ? `<button class="btn btn-outline" type="button" data-approve-id="${request.id}">Approve</button>`
                : "-"
            }
          </td>
          <td><span class="${statusClass(request.status)}">${request.status}</span></td>
          <td>${assigned ? assigned.name : "Unassigned"}</td>
          <td>
            <select data-collector-id="${request.id}">
              <option value="">Select collector</option>
              ${options}
            </select>
          </td>
          <td>
            <button class="btn btn-primary" type="button" data-assign-id="${request.id}">Assign</button>
          </td>
          <td>
            <select data-status-id="${request.id}">
              <option value="Pending" ${request.status === "Pending" ? "selected" : ""}>Pending</option>
              <option value="Checking" ${request.status === "Checking" ? "selected" : ""}>Checking</option>
              <option value="Assigning" ${request.status === "Assigning" ? "selected" : ""}>Assigning</option>
              <option value="Completed" ${request.status === "Completed" ? "selected" : ""}>Completed</option>
            </select>
          </td>
          <td>
            <button class="btn btn-outline" type="button" data-status-apply-id="${request.id}">Update</button>
          </td>
        </tr>
      `;
    })
    .join("");

  tbody.querySelectorAll("[data-assign-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const requestId = btn.getAttribute("data-assign-id");
      const select = tbody.querySelector(`[data-collector-id="${requestId}"]`);
      const collectorId = select ? select.value : "";

      if (!collectorId) {
        showNotice("error", "Please select a collector first.");
        return;
      }

      try {
        assignCollector(requestId, collectorId, admin);
        showNotice("success", `Collector assigned for request ${requestId}.`);
        renderRequests(admin);
      } catch (error) {
        showNotice("error", error.message);
      }
    });
  });

  tbody.querySelectorAll("[data-approve-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const requestId = btn.getAttribute("data-approve-id");
      if (!requestId) {
        return;
      }
      try {
        approvePayment(requestId, admin);
        showNotice("success", `Payment approved for request ${requestId}.`);
        renderRequests(admin);
      } catch (error) {
        showNotice("error", error.message);
      }
    });
  });

  tbody.querySelectorAll("[data-status-apply-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const requestId = btn.getAttribute("data-status-apply-id");
      const select = tbody.querySelector(`[data-status-id="${requestId}"]`);
      const status = select ? String(select.value || "") : "";
      if (!requestId || !status) {
        return;
      }
      try {
        adminUpdateRequestStatus(requestId, status, admin);
        showNotice("success", `Request ${requestId} updated to ${status}.`);
        renderRequests(admin);
      } catch (error) {
        showNotice("error", error.message);
      }
    });
  });
}

function renderFeedbackAndComplaints() {
  const feedbackRows = document.getElementById("feedbackRows");
  const complaintRows = document.getElementById("complaintRows");

  if (feedbackRows) {
    const feedbackItems = getFeedback();
    feedbackRows.innerHTML = feedbackItems.length
      ? feedbackItems
          .map(
            (entry) => `
          <tr>
            <td>${entry.requestId}</td>
            <td>${entry.rating}/5</td>
            <td>${entry.comment}</td>
            <td>${new Date(entry.createdAt).toLocaleString()}</td>
          </tr>
        `
          )
          .join("")
      : '<tr><td colspan="4">No feedback submitted yet.</td></tr>';
  }

  if (complaintRows) {
    const complaintItems = getComplaints();
    complaintRows.innerHTML = complaintItems.length
      ? complaintItems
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
          .join("")
      : '<tr><td colspan="4">No complaints yet.</td></tr>';
  }
}

window.addEventListener("DOMContentLoaded", () => {
  const admin = requireRole(["admin"]);
  if (!admin) {
    return;
  }
  adminState.admin = admin;

  const welcome = document.getElementById("adminWelcome");
  if (welcome) {
    welcome.textContent = `Control center for ${admin.name}`;
  }

  setupAdminSections();

  renderKpis();
  renderRequests(admin);
  renderFeedbackAndComplaints();
  renderUsersAndCollectors();
  renderTransactions();
  renderAnalyticsGraph();

  const feeForm = document.getElementById("feeForm");
  if (feeForm) {
    feeForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const data = new FormData(feeForm);
      try {
        const updated = updatePickupFee(String(data.get("pickupFee") || "50"));
        showNotice("success", `Pickup fee updated to ${updated}.`);
      } catch (error) {
        showNotice("error", error.message);
      }
    });
  }

  const addUserForm = document.getElementById("addUserForm");
  if (addUserForm) {
    addUserForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const data = new FormData(addUserForm);
      try {
        await adminCreateAccount({
          role: "user",
          name: String(data.get("name") || ""),
          email: String(data.get("email") || ""),
          phone: String(data.get("phone") || ""),
          address: String(data.get("address") || ""),
          password: String(data.get("password") || "")
        });
        showNotice("success", "User account created.");
        addUserForm.reset();
        renderUsersAndCollectors();
        renderKpis();
      } catch (error) {
        showNotice("error", error.message);
      }
    });
  }

  const addCollectorForm = document.getElementById("addCollectorForm");
  if (addCollectorForm) {
    addCollectorForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const data = new FormData(addCollectorForm);
      try {
        await adminCreateAccount({
          role: "collector",
          name: String(data.get("name") || ""),
          email: String(data.get("email") || ""),
          phone: String(data.get("phone") || ""),
          address: String(data.get("address") || ""),
          password: String(data.get("password") || "")
        });
        showNotice("success", "Collector account created.");
        addCollectorForm.reset();
        renderUsersAndCollectors();
        renderRequests(admin);
        renderKpis();
      } catch (error) {
        showNotice("error", error.message);
      }
    });
  }

  setInterval(() => {
    renderKpis();
    renderRequests(admin);
    renderFeedbackAndComplaints();
    renderUsersAndCollectors();
    renderTransactions();
    renderAnalyticsGraph();
  }, 6000);
});
