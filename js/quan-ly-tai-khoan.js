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
    const whitelistSection = document.getElementById("whitelistSection");
    if (whitelistSection) {
      whitelistSection.style.display = "block";
      loadWhitelist();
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
  try {
    const response = await fetch(`${API_URL}/api/admin/accounts`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "X-Site-ID": Auth.getActiveSite(),
      },
    });

    const result = await response.json();

    if (result.success) {
      renderAdminTable(result.data);
    } else {
      alert(result.message || "Không thể tải danh sách tài khoản");
    }
  } catch (error) {
    console.error("Lỗi tải danh sách Admin:", error);
  }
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
  if (!newPass || newPass.length < 6) {
    return alert("Mật khẩu không hợp lệ!");
  }

  const response = await fetch(`${API_URL}/api/admin/accounts/reset-password`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      "X-Site-ID": Auth.getActiveSite(),
    },
    body: JSON.stringify({ targetUser, newPass }),
  });

  const result = await response.json();

  if (result.success) {
    alert("Reset thành công!");
  } else {
    alert(result.message || "Lỗi khi reset mật khẩu!");
  }
};
// ...existing code...

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

async function loadWhitelist() {
  const tbody = document.getElementById("whitelistTableBody");

  try {
    const response = await fetch(`${API_URL}/api/admin/whitelist`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "X-Site-ID": Auth.getActiveSite(),
      },
    });

    const result = await response.json();

    if (!result.success) {
      alert(result.message || "Không thể tải whitelist");
      return;
    }

    const rules = result.data || [];

    if (!rules.length) {
      tbody.innerHTML = `
                <tr>
                    <td colspan="5" class="px-6 py-6 text-center text-gray-400 italic">
                        Chưa có rule whitelist
                    </td>
                </tr>
            `;
      return;
    }

    tbody.innerHTML = rules
      .map(
        (rule) => `
            <tr class="hover:bg-gray-50">
                <td class="px-6 py-4">
                    <span class="px-2 py-1 rounded bg-indigo-100 text-indigo-700 text-xs font-bold">
                        ${escapeHtml(rule.method)}
                    </span>
                </td>
                <td class="px-6 py-4 font-mono text-xs text-slate-700">
                    ${escapeHtml(rule.route_pattern)}
                </td>
                <td class="px-6 py-4 text-gray-600">
                    ${escapeHtml(rule.description || "")}
                </td>
                <td class="px-6 py-4 text-center">
                    <button
                        onclick="toggleWhitelist(${rule.id}, ${rule.enabled ? 0 : 1})"
                        class="px-3 py-1 rounded text-xs font-bold ${
                          rule.enabled
                            ? "bg-green-100 text-green-700"
                            : "bg-red-100 text-red-700"
                        }">
                        ${rule.enabled ? "ĐANG BẬT" : "ĐANG TẮT"}
                    </button>
                </td>
                <td class="px-6 py-4 text-right">
                    <button
                        onclick="deleteWhitelist(${rule.id})"
                        class="text-red-500 hover:text-red-700">
                        <i class="fa-solid fa-trash-can"></i>
                    </button>
                </td>
            </tr>
        `,
      )
      .join("");

    window.loadWhitelist = loadWhitelist;
  } catch (error) {
    tbody.innerHTML = `
            <tr>
                <td colspan="5" class="px-6 py-6 text-center text-red-400">
                    Không thể kết nối máy chủ
                </td>
            </tr>
        `;
  }
}

const whitelistForm = document.getElementById("whitelistForm");

if (whitelistForm) {
  whitelistForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const payload = {
      method: document.getElementById("whitelistMethod").value,
      routePattern: document.getElementById("whitelistRoute").value.trim(),
      description: document.getElementById("whitelistDescription").value.trim(),
    };

    if (!/^\/api\/admin\/[A-Za-z0-9_/:?-]+$/.test(payload.routePattern)) {
      alert("Route không hợp lệ. Ví dụ: /api/admin/users/:id");
      return;
    }

    try {
      const response = await fetch(`${API_URL}/api/admin/whitelist`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "X-Site-ID": Auth.getActiveSite(),
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!result.success) {
        alert(result.message || "Không thể thêm whitelist");
        return;
      }

      whitelistForm.reset();
      await loadWhitelist();
    } catch (error) {
      alert("Không thể kết nối máy chủ");
    }
  });
}

window.toggleWhitelist = async (id, enabled) => {
  try {
    const response = await fetch(`${API_URL}/api/admin/whitelist/${id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        "X-Site-ID": Auth.getActiveSite(),
      },
      body: JSON.stringify({ enabled }),
    });

    const result = await response.json();

    if (result.success) {
      await loadWhitelist();
    } else {
      alert(result.message);
    }
  } catch (error) {
    alert("Không thể cập nhật whitelist");
  }
};

window.deleteWhitelist = async (id) => {
  if (!confirm("Xóa rule whitelist này?")) return;

  try {
    const response = await fetch(`${API_URL}/api/admin/whitelist/${id}`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`,
        "X-Site-ID": Auth.getActiveSite(),
      },
    });

    const result = await response.json();

    if (result.success) {
      await loadWhitelist();
    } else {
      alert(result.message);
    }
  } catch (error) {
    alert("Không thể xóa whitelist");
  }
};
