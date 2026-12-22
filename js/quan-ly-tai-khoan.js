document.addEventListener("DOMContentLoaded", function () {
  const currentAdmin = localStorage.getItem("admin_name");
  const currentRole = localStorage.getItem("adminRole");
  const token = localStorage.getItem("admin_token");

  const adminName = currentAdmin || "Admin";
  const adminDisplay = document.getElementById("adminNameDisplay");
  if (adminDisplay) {
    adminDisplay.innerText = adminName;
  }

  if (!token || !currentAdmin) {
    alert("Phiên làm việc hết hạn, sếp vui lòng đăng nhập lại!");
    window.location.replace("/login.html");
    return;
  }

  if (currentRole === "superadmin") {
    const ipSection = document.getElementById("ipWhitelistSection");

    if (ipSection) {
      ipSection.style.display = "block";
      loadIPWhitelist();
    }

    const logsSection = document.getElementById("adminLogsSection");
    if (logsSection) {
      logsSection.style.display = "block";
      loadAdminLogs();
    }

    loadAdminList();
  }

  const btnChangeMyPass = document.getElementById("btnChangeMyPassword");
  if (btnChangeMyPass) {
    btnChangeMyPass.addEventListener("click", changeOwnPassword);
  }

  async function changeOwnPassword() {
    const oldPass = document.getElementById("oldPassword").value;
    const newPass = document.getElementById("newPassword").value;

    if (!oldPass || !newPass) {
      return alert("Vui lòng nhập đầy đủ thông tin!");
    }

    if (newPass.length < 6) {
      return alert("Mật khẩu mới phải từ 6 ký tự!");
    }

    btnChangeMyPass.disabled = true;
    btnChangeMyPass.innerText = "ĐANG CẬP NHẬT...";

    try {
      const response = await fetch(
        `${API_URL}/api/admin/accounts/change-password`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
            "X-Site-ID": Auth.getActiveSite(),
          },
          body: JSON.stringify({ username: currentAdmin, oldPass, newPass }),
        },
      );

      const result = await response.json();

      if (result.success) {
        alert("Đổi mật khẩu thành công! Sếp vui lòng đăng nhập lại.");
        Auth.logout();
      } else {
        alert("Lỗi: " + result.message);
      }
    } catch (error) {
      alert("Không thể kết nối máy chủ!");
    } finally {
      btnChangeMyPass.disabled = false;
      btnChangeMyPass.innerText = "CẬP NHẬT MẬT KHẨU";
    }
  }
});

// --- CHỨC NĂNG 2: TẢI DANH SÁCH ADMIN (Dành cho Super Admin) ---

async function loadAdminList() {
  const tbody = document.getElementById("adminTableBody");
  const token = localStorage.getItem("admin_token");

  if (!tbody) {
    console.error("Không tìm thấy #adminTableBody");
    return;
  }

  if (!token) {
    tbody.innerHTML =
      '<tr><td colspan="4" class="text-center py-6 text-red-500">Không tìm thấy phiên đăng nhập</td></tr>';
    return;
  }

  try {
    const response = await fetch(`${API_URL}/api/admin/accounts`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "X-Site-ID": Auth.getActiveSite(),
      },
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || `Lỗi HTTP ${response.status}`);
    }

    renderAdminTable(result.data || []);
  } catch (error) {
    console.error("Lỗi tải danh sách Admin:", error);
    tbody.innerHTML = `<tr><td colspan="4" class="text-center py-6 text-red-500">${escapeHtml(error.message)}</td></tr>`;
  }
}

function renderAdminTable(users) {
  const tbody = document.getElementById("adminTableBody");
  if (!tbody) return;

  if (!Array.isArray(users) || users.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="4" class="text-center py-6 text-gray-400">Chưa có tài khoản quản trị viên</td></tr>';
    return;
  }

  const currentAdmin = localStorage.getItem("admin_name");

  tbody.innerHTML = users
    .map((user) => {
      const username = String(user.username || "");
      const isCurrentAdmin = username === currentAdmin;

      return `
        <tr class="border-b hover:bg-gray-50 transition">
          <td class="px-6 py-4 font-bold text-slate-700">${escapeHtml(username)}</td>
          <td class="px-6 py-4 text-center">
            <span class="px-2 py-1 rounded text-[10px] font-bold uppercase ${
              user.role === "superadmin"
                ? "bg-yellow-100 text-yellow-700"
                : "bg-blue-100 text-blue-700"
            }">${escapeHtml(user.role || "admin")}</span>
          </td>
          <td class="px-6 py-4 text-center text-gray-400 text-xs">${escapeHtml(user.created_at || "")}</td>
          <td class="px-6 py-4 text-right space-x-2">
            <button type="button" data-action="reset" data-username="${escapeHtml(username)}"
              class="text-indigo-500 hover:text-indigo-700 text-xs font-bold mr-2">
              RESET PASS
            </button>
            ${
              isCurrentAdmin
                ? '<span class="text-gray-300 italic text-[10px]">Đang dùng</span>'
                : `<button type="button" data-action="delete" data-username="${escapeHtml(username)}"
                    class="text-red-400 hover:text-red-600">
                    <i class="fa-solid fa-trash-can"></i>
                  </button>`
            }
          </td>
        </tr>
      `;
    })
    .join("");

  tbody.onclick = (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;

    const username = button.dataset.username;

    if (button.dataset.action === "reset") {
      window.resetAdminPassword(username);
    } else if (button.dataset.action === "delete") {
      window.deleteAdmin(username);
    }
  };
}

window.openAddUserModal = async () => {
  const username = prompt("Nhập tên đăng nhập Admin mới:");
  if (!username) return;

  const password = prompt("Nhập mật khẩu cho tài khoản này (ít nhất 6 ký tự):");
  if (!password || password.length < 6) {
    return alert("Mật khẩu không hợp lệ!");
  }

  const response = await fetch(`${API_URL}/api/admin/accounts/add`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      "X-Site-ID": Auth.getActiveSite(),
    },
    body: JSON.stringify({ username, password, role: "admin" }),
  });

  const result = await response.json();

  if (result.success) {
    alert("Thêm Admin thành công!");
    await loadAdminList();
  } else {
    alert(result.message);
  }
};

window.deleteAdmin = async (userToDelete) => {
  if (
    !confirm(`Sếp có chắc chắn muốn xóa tài khoản [${userToDelete}] không?`)
  ) {
    return;
  }

  const response = await fetch(`${API_URL}/api/admin/accounts/delete`, {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      "X-Site-ID": Auth.getActiveSite(),
    },
    body: JSON.stringify({ username: userToDelete }),
  });

  const result = await response.json();

  if (result.success) {
    alert("Đã xóa tài khoản!");
    await loadAdminList();
  } else {
    alert(result.message || "Không thể xóa tài khoản");
  }
};

window.resetAdminPassword = async (targetUser) => {
  const newPass = prompt(`Nhập mật khẩu MỚI cho [${targetUser}]:`);
  if (!newPass || newPass.length < 6) return alert("Mật khẩu không hợp lệ!");

  try {
    const response = await fetch(
      `${API_URL}/api/admin/accounts/reset-password`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ targetUser, newPass }),
      },
    );
    if ((await response.json()).success) alert("Reset thành công!");
  } catch (error) {
    alert("Lỗi khi reset mật khẩu!");
  }
};
async function loadAdminLogs() {
  const tableBody = document.getElementById("adminLogsTableBody");
  if (!tableBody) return;
  const token = localStorage.getItem("admin_token");

  try {
    const res = await fetch(`${API_URL}/api/admin/admin-logs`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "X-Site-ID": Auth.getActiveSite(),
      },
    });
    const result = await res.json();

    if (result.success && result.logs) {
      if (result.logs.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="5" class="text-center py-6 text-gray-400 italic">Chưa có lịch sử thao tác nào</td></tr>`;
        return;
      }

      tableBody.innerHTML = result.logs
        .map(
          (log) => `
                <tr class="hover:bg-gray-50 transition-colors">
                    <td class="px-6 py-4 font-bold text-indigo-600">${log.username}</td>
                    <td class="px-6 py-4 font-semibold text-gray-800">${log.action}</td>
                    <td class="px-6 py-4 text-gray-600 font-mono text-xs">${log.details || "---"}</td>
                    <td class="px-6 py-4 text-gray-500 font-mono text-xs">${log.ip || "Unknown"}</td>
                    <td class="px-6 py-4 text-right text-gray-400 text-xs italic">${log.created_at}</td>
                </tr>
            `,
        )
        .join("");
    }
  } catch (err) {
    console.error("Lỗi tải nhật ký:", err);
    tableBody.innerHTML = `<tr><td colspan="5" class="text-center py-6 text-red-400 italic">Không thể kết nối tải dữ liệu log</td></tr>`;
  }
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

async function loadIPWhitelist() {
  const tbody = document.getElementById("ipWhitelistTableBody");
  const token = localStorage.getItem("admin_token");

  if (!tbody) {
    console.error("Thiếu phần tử ipWhitelistTableBody");
    return;
  }

  if (!token) {
    tbody.innerHTML =
      '<tr><td colspan="4" class="text-center py-6 text-red-400">Phiên đăng nhập đã hết hạn</td></tr>';
    return;
  }

  try {
    const response = await fetch(`${API_URL}/api/admin/ip-whitelist`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "X-Site-ID": "99ok",
      },
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Không thể tải danh sách IP");
    }

    if (!result.data?.length) {
      tbody.innerHTML =
        '<tr><td colspan="4" class="px-6 py-6 text-center text-gray-400 italic">Chưa có IP được phép</td></tr>';
      return;
    }

    tbody.innerHTML = result.data
      .map(
        (ip) => `
          <tr class="hover:bg-gray-50">
            <td class="px-6 py-4 font-mono text-xs">${escapeHtml(ip.ip_address)}</td>
            <td class="px-6 py-4">${escapeHtml(ip.description || "")}</td>
            <td class="px-6 py-4 text-center">
              <button
                onclick="toggleIPWhitelist(${ip.id}, ${ip.enabled ? 0 : 1})"
                class="px-3 py-1 rounded text-xs font-bold ${
                  ip.enabled
                    ? "bg-green-100 text-green-700"
                    : "bg-red-100 text-red-700"
                }">
                ${ip.enabled ? "ĐANG BẬT" : "ĐANG TẮT"}
              </button>
            </td>
            <td class="px-6 py-4 text-right">
              <button
                onclick="deleteIPWhitelist(${ip.id})"
                class="text-red-500 hover:text-red-700">
                <i class="fa-solid fa-trash-can"></i>
              </button>
            </td>
          </tr>
        `,
      )
      .join("");
  } catch (error) {
    console.error("Lỗi load IP whitelist:", error);
    tbody.innerHTML =
      '<tr><td colspan="4" class="px-6 py-6 text-center text-red-400">Không thể tải danh sách IP</td></tr>';
  }
}

window.loadIPWhitelist = loadIPWhitelist;

const ipWhitelistForm = document.getElementById("ipWhitelistForm");

if (ipWhitelistForm) {
  ipWhitelistForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const token = localStorage.getItem("admin_token");
    const ipAddress = document.getElementById("ipAddress").value.trim();
    const description = document.getElementById("ipDescription").value.trim();

    if (!ipAddress) {
      alert("Vui lòng nhập địa chỉ IP");
      return;
    }

    const response = await fetch(`${API_URL}/api/admin/ip-whitelist`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        "X-Site-ID": "99ok",
      },
      body: JSON.stringify({ ipAddress, description }),
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      alert(result.message || "Không thể thêm IP");
      return;
    }

    ipWhitelistForm.reset();
    await loadIPWhitelist();
  });
}

window.toggleIPWhitelist = async (id, enabled) => {
  const token = localStorage.getItem("admin_token");

  try {
    const response = await fetch(`${API_URL}/api/admin/ip-whitelist/${id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        "X-Site-ID": "99ok",
      },
      body: JSON.stringify({ enabled }),
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      alert(result.message || "Không thể cập nhật IP");
      return;
    }

    await loadIPWhitelist();
  } catch (error) {
    alert("Không thể kết nối máy chủ");
  }
};

window.deleteIPWhitelist = async (id) => {
  if (!confirm("Xóa IP này khỏi danh sách được phép?")) return;

  const token = localStorage.getItem("admin_token");

  try {
    const response = await fetch(`${API_URL}/api/admin/ip-whitelist/${id}`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`,
        "X-Site-ID": "99ok",
      },
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      alert(result.message || "Không thể xóa IP");
      return;
    }

    await loadIPWhitelist();
  } catch (error) {
    alert("Không thể kết nối máy chủ");
  }
};
