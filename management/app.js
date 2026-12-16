(function () {
  "use strict";

  const STORE_KEY = "nahsign-mis-demo-v1";
  const SESSION_KEY = "nahsign-mis-demo-session-v1";
  const SESSION_TIMEOUT = 15 * 60 * 1000;
  const DEMO_CODE = "DEMO123";
  const roleNames = { admin: "Administrator", operasional: "Operasional", keuangan: "Keuangan" };
  const viewTitles = {
    dashboard: "Ringkasan eksekutif", orders: "Pengelolaan pesanan", production: "Operasional produksi",
    customers: "Data pelanggan", finance: "Keuangan & pembayaran", master: "Master data",
    reports: "Laporan manajemen", users: "Pengguna & hak akses", controls: "Kontrol & etika"
  };
  const permissions = {
    admin: ["dashboard", "orders", "production", "customers", "finance", "master", "reports", "users", "controls"],
    operasional: ["dashboard", "orders", "production", "customers", "reports", "controls"],
    keuangan: ["dashboard", "orders", "finance", "reports", "controls"]
  };
  const root = document.getElementById("view-root");
  const loginScreen = document.getElementById("login-screen");
  const appShell = document.getElementById("app-shell");
  const toast = document.getElementById("toast");
  let state;
  let currentUser;
  let currentView = "dashboard";
  let toastTimer;

  function id(prefix) {
    return prefix + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);
  }

  function dateOffset(days) {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" +
      String(date.getDate()).padStart(2, "0");
  }

  function seedData() {
    const customers = [
      { id: "c-1", name: "Kedai Kopi Senja (contoh)", email: "senja@example.test", consent: true },
      { id: "c-2", name: "Komunitas Langkah (contoh)", email: "langkah@example.test", consent: true },
      { id: "c-3", name: "Studio Pagi (contoh)", email: "pagi@example.test", consent: true }
    ];
    const services = [
      { id: "s-1", name: "Desain poster", price: 50000, cost: 25000, active: true },
      { id: "s-2", name: "Desain spanduk", price: 75000, cost: 42000, active: true },
      { id: "s-3", name: "Feed Instagram", price: 25000, cost: 11000, active: true }
    ];
    const orders = [
      { id: "o-101", customerId: "c-1", serviceId: "s-1", title: "Poster promo akhir pekan", amount: 50000, createdAt: dateOffset(-2), dueDate: dateOffset(3), status: "produksi" },
      { id: "o-102", customerId: "c-2", serviceId: "s-2", title: "Spanduk kegiatan komunitas", amount: 75000, createdAt: dateOffset(-5), dueDate: dateOffset(1), status: "baru" },
      { id: "o-103", customerId: "c-3", serviceId: "s-3", title: "Paket feed peluncuran", amount: 25000, createdAt: dateOffset(-8), dueDate: dateOffset(-1), completedAt: dateOffset(-2), status: "selesai" },
      { id: "o-104", customerId: "c-1", serviceId: "s-1", title: "Poster menu baru", amount: 50000, createdAt: dateOffset(-12), dueDate: dateOffset(-5), completedAt: dateOffset(-6), status: "selesai" }
    ];
    return {
      users: [
        { id: "u-admin", name: "Admin Demo", email: "admin@nahsign.demo", role: "admin", active: true },
        { id: "u-ops", name: "Staf Operasional", email: "ops@nahsign.demo", role: "operasional", active: true },
        { id: "u-fin", name: "Staf Keuangan", email: "finance@nahsign.demo", role: "keuangan", active: true }
      ],
      customers,
      services,
      orders,
      invoices: [
        { id: "i-101", orderId: "o-101", amount: 50000, status: "belum_lunas", createdAt: dateOffset(-2), paidAt: "" },
        { id: "i-102", orderId: "o-102", amount: 75000, status: "belum_lunas", createdAt: dateOffset(-5), paidAt: "" },
        { id: "i-103", orderId: "o-103", amount: 25000, status: "lunas", createdAt: dateOffset(-8), paidAt: dateOffset(-2) },
        { id: "i-104", orderId: "o-104", amount: 50000, status: "lunas", createdAt: dateOffset(-12), paidAt: dateOffset(-4) }
      ],
      audit: [{ at: new Date().toISOString(), user: "Sistem", action: "Data demo sintetis dimuat", module: "Sistem", recordId: "-" }]
    };
  }

  function showStorageError(message) {
    loginScreen.innerHTML = '<div class="login-card"><p class="eyebrow">PENYIMPANAN LOKAL</p><h1>Data demo tidak dapat dibuka</h1><p class="muted">' +
      escapeHTML(message) + '</p><p class="muted">Periksa pengaturan penyimpanan browser, lalu muat ulang halaman.</p></div>';
  }

  function loadState() {
    try {
      const saved = localStorage.getItem(STORE_KEY);
      if (!saved) {
        state = seedData();
        localStorage.setItem(STORE_KEY, JSON.stringify(state));
      } else {
        state = JSON.parse(saved);
      }
      if (!state || !Array.isArray(state.users) || !Array.isArray(state.customers) ||
          !Array.isArray(state.services) || !Array.isArray(state.orders) ||
          !Array.isArray(state.invoices) || !Array.isArray(state.audit)) {
        throw new Error("Struktur data lokal tidak valid.");
      }
      return true;
    } catch (error) {
      showStorageError(error.message || "Browser menolak akses penyimpanan lokal.");
      return false;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
      return true;
    } catch (error) {
      notify("Gagal menyimpan perubahan: " + (error.message || "penyimpanan browser tidak tersedia."));
      return false;
    }
  }

  function escapeHTML(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (char) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
    });
  }

  function rupiah(value) {
    return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(value) || 0);
  }

  function formatDate(value) {
    if (!value) return "—";
    return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(new Date(value + "T00:00:00"));
  }

  function customerName(customerId) {
    const customer = state.customers.find(function (item) { return item.id === customerId; });
    return customer ? customer.name : "Pelanggan dihapus";
  }

  function serviceName(serviceId) {
    const service = state.services.find(function (item) { return item.id === serviceId; });
    return service ? service.name : "Jasa dihapus";
  }

  function notify(message) {
    toast.textContent = message;
    toast.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove("visible"); }, 3200);
  }

  function recordAudit(action, moduleName, recordId) {
    state.audit.unshift({
      at: new Date().toISOString(),
      user: currentUser ? currentUser.name : "Sistem",
      action: action,
      module: moduleName,
      recordId: recordId || "-"
    });
    state.audit = state.audit.slice(0, 100);
  }

  function commit(action, moduleName, recordId) {
    recordAudit(action, moduleName, recordId);
    if (saveState()) {
      render();
      notify(action);
    }
  }

  function persistSession() {
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify({ userId: currentUser.id, lastActivity: Date.now() }));
      return true;
    } catch (error) {
      notify("Sesi demo tidak dapat disimpan: " + (error.message || "penyimpanan browser tidak tersedia."));
      return false;
    }
  }

  function showLogin() {
    currentUser = null;
    appShell.hidden = true;
    loginScreen.hidden = false;
    document.getElementById("login-code").value = "";
    document.getElementById("login-error").textContent = "";
    const select = document.getElementById("login-user");
    select.innerHTML = state.users.filter(function (user) { return user.active; }).map(function (user) {
      return '<option value="' + escapeHTML(user.id) + '">' + escapeHTML(user.name) + " · " +
        escapeHTML(roleNames[user.role] || user.role) + "</option>";
    }).join("");
    if (!select.options.length) {
      document.getElementById("login-error").textContent = "Tidak ada akun demo aktif. Hubungi administrator.";
    }
  }

  function startSession(user) {
    currentUser = user;
    if (!persistSession()) return;
    loginScreen.hidden = true;
    appShell.hidden = false;
    currentView = "dashboard";
    render();
  }

  function logout(message) {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch (error) {
      notify("Sesi tidak dapat dihapus: " + (error.message || "penyimpanan browser tidak tersedia."));
    }
    showLogin();
    if (message) notify(message);
  }

  function currentPermissions() {
    return currentUser ? permissions[currentUser.role] || [] : [];
  }

  function setView(view) {
    if (!currentPermissions().includes(view)) {
      notify("Akun ini tidak memiliki akses ke modul tersebut.");
      return;
    }
    currentView = view;
    render();
  }

  function render() {
    if (!currentUser) return;
    const latestUser = state.users.find(function (user) { return user.id === currentUser.id && user.active; });
    if (!latestUser) {
      logout("Akun demo dinonaktifkan.");
      return;
    }
    currentUser = latestUser;
    document.getElementById("page-title").textContent = viewTitles[currentView] || "Ringkasan";
    document.getElementById("user-name").textContent = currentUser.name;
    document.getElementById("user-role").textContent = roleNames[currentUser.role] || currentUser.role;
    document.getElementById("user-avatar").textContent = currentUser.name.trim().charAt(0).toUpperCase();
    document.querySelectorAll("#main-nav button[data-view]").forEach(function (button) {
      const allowed = currentPermissions().includes(button.dataset.view);
      button.hidden = !allowed;
      button.classList.toggle("active", button.dataset.view === currentView);
    });
    if (!currentPermissions().includes(currentView)) currentView = "dashboard";
    root.innerHTML = renderView();
  }

  function section(title, description, action) {
    return '<div class="section-heading"><div><h2>' + title + '</h2><p>' + description + '</p></div>' + (action || "") + "</div>";
  }

  function badge(text, kind) {
    return '<span class="badge ' + (kind || "") + '">' + escapeHTML(text) + "</span>";
  }

  function orderStatus(status) {
    const labels = { baru: "Baru", produksi: "Dalam produksi", revisi: "Revisi", selesai: "Selesai", batal: "Dibatalkan" };
    const kinds = { baru: "blue", produksi: "amber", revisi: "red", selesai: "green", batal: "" };
    return badge(labels[status] || status, kinds[status] || "");
  }

  function invoiceStatus(status) {
    return badge(status === "lunas" ? "Lunas" : "Belum lunas", status === "lunas" ? "green" : "amber");
  }

  function orderRows(orders, editable) {
    if (!orders.length) return '<tr><td colspan="7" class="empty-state">Belum ada pesanan.</td></tr>';
    return orders.map(function (order) {
      const statusCell = editable
        ? '<select class="table-select" data-order-status="' + escapeHTML(order.id) + '" aria-label="Ubah status pesanan ' + escapeHTML(order.id) + '">' +
          ["baru", "produksi", "revisi", "selesai", "batal"].map(function (status) {
            const labels = { baru: "Baru", produksi: "Produksi", revisi: "Revisi", selesai: "Selesai", batal: "Batal" };
            return '<option value="' + status + '"' + (order.status === status ? " selected" : "") + ">" + labels[status] + "</option>";
          }).join("") + "</select>"
        : orderStatus(order.status);
      return "<tr><td><span class=\"primary-text\">" + escapeHTML(order.title) + '</span><span class="secondary-text">' +
        escapeHTML(order.id) + "</span></td><td>" + escapeHTML(customerName(order.customerId)) + "</td><td>" +
        escapeHTML(serviceName(order.serviceId)) + "</td><td>" + formatDate(order.dueDate) + "</td><td>" +
        rupiah(order.amount) + "</td><td>" + statusCell + "</td></tr>";
    }).join("");
  }

  function renderDashboard() {
    const today = dateOffset(0);
    const monthPrefix = today.slice(0, 7);
    const monthOrders = state.orders.filter(function (order) { return order.createdAt.slice(0, 7) === monthPrefix && order.status !== "batal"; });
    const activeOrders = state.orders.filter(function (order) { return ["baru", "produksi", "revisi"].includes(order.status); });
    const completed = state.orders.filter(function (order) { return order.status === "selesai"; });
    const onTime = completed.filter(function (order) { return order.completedAt && order.completedAt <= order.dueDate; });
    const paidThisMonth = state.invoices.filter(function (invoice) { return invoice.status === "lunas" && invoice.paidAt && invoice.paidAt.slice(0, 7) === monthPrefix; })
      .reduce(function (sum, invoice) { return sum + invoice.amount; }, 0);
    const receivables = state.invoices.filter(function (invoice) { return invoice.status !== "lunas"; })
      .reduce(function (sum, invoice) { return sum + invoice.amount; }, 0);
    const margins = state.services.filter(function (service) { return service.active && service.price > 0; })
      .map(function (service) { return ((service.price - service.cost) / service.price) * 100; });
    const averageMargin = margins.length ? Math.round(margins.reduce(function (a, b) { return a + b; }, 0) / margins.length) : 0;
    const recent = state.orders.slice().sort(function (a, b) { return b.createdAt.localeCompare(a.createdAt); }).slice(0, 5);
    const lowestMargin = state.services.filter(function (service) { return service.active && service.price > 0; })
      .sort(function (a, b) { return (a.price - a.cost) / a.price - (b.price - b.cost) / b.price; })[0];
    let advice = '<div class="recommendation"><strong>Evaluasi harga jasa</strong><p>Belum ada data jasa aktif untuk menghitung margin. Tambahkan master jasa sebelum mengambil keputusan.</p></div>';
    if (lowestMargin) {
      const margin = Math.round(((lowestMargin.price - lowestMargin.cost) / lowestMargin.price) * 100);
      const suggested = Math.ceil(lowestMargin.cost / 0.7 / 1000) * 1000;
      advice = '<div class="recommendation"><strong>Perlu tinjau: ' + escapeHTML(lowestMargin.name) + '</strong><p>Margin kotor saat ini ' + margin +
        '%. Jika target internal 30% dipakai, harga indikatif sekitar <b>' + rupiah(suggested) +
        '</b>. Ini estimasi berbasis biaya demo—pertimbangkan pasar dan tinjau manual sebelum mengubah harga.</p></div>';
    }
    const workloadAdvice = activeOrders.length >= 4
      ? '<div class="recommendation"><strong>Kapasitas produksi padat</strong><p>' + activeOrders.length + ' pesanan aktif. Tinjau tenggat dan alokasi sebelum menerima pesanan baru.</p></div>'
      : '<div class="recommendation"><strong>Kapasitas produksi</strong><p>' + activeOrders.length + ' pesanan aktif. Pantau tenggat agar beban kerja tetap seimbang.</p></div>';
    return section("Pantauan bisnis", "Indikator operasional Nah Sign · " + formatDate(today), "") +
      '<div class="kpi-grid">' +
      kpi("Omzet diterima bulan ini", rupiah(paidThisMonth), "Berdasarkan pembayaran lunas") +
      kpi("Pesanan aktif", String(activeOrders.length), "Baru, produksi, dan revisi") +
      kpi("Pesanan selesai", String(completed.length), "Total pada data demo") +
      kpi("Piutang berjalan", rupiah(receivables), "Invoice belum lunas") +
      kpi("Rata-rata margin kotor", averageMargin + "%", "Perkiraan dari biaya master jasa") +
      '</div><div class="two-col"><section class="panel"><h3 class="panel-title">Pesanan terbaru <small>' + monthOrders.length + ' dibuat bulan ini</small></h3>' +
      '<div class="table-wrap"><table><thead><tr><th>Pesanan</th><th>Pelanggan</th><th>Jasa</th><th>Tenggat</th><th>Nilai</th><th>Status</th></tr></thead><tbody>' +
      orderRows(recent, false) + '</tbody></table></div></section><section class="panel"><h3 class="panel-title">Dukungan keputusan <small>Perlu tinjauan manusia</small></h3>' +
      advice + workloadAdvice + '<div class="notice">Indikator "selesai tepat waktu" membandingkan tanggal penyelesaian dan tenggat pada data demo; bukan bukti kinerja aktual.</div></section></div>' +
      '<section class="panel"><h3 class="panel-title">Kinerja penyelesaian</h3><div class="metric-list">' +
      '<div class="metric-row"><span>Pesanan selesai tepat waktu (indikatif)</span><strong>' + (completed.length ? Math.round(onTime.length / completed.length * 100) : 0) + '%</strong></div>' +
      '<div class="metric-row"><span>Jumlah pelanggan terdaftar</span><strong>' + state.customers.length + '</strong></div>' +
      '<div class="metric-row"><span>Invoice belum lunas</span><strong>' + state.invoices.filter(function (item) { return item.status !== "lunas"; }).length + '</strong></div>' +
      '</div></section>';
  }

  function kpi(label, value, foot) {
    return '<article class="kpi-card"><div class="kpi-label">' + label + '</div><div class="kpi-value">' + value + '</div><div class="kpi-foot">' + foot + "</div></article>";
  }

  function renderOrders() {
    const editable = currentUser.role !== "keuangan";
    const customerOptions = state.customers.map(function (customer) { return '<option value="' + escapeHTML(customer.id) + '">' + escapeHTML(customer.name) + "</option>"; }).join("");
    const serviceOptions = state.services.filter(function (service) { return service.active; }).map(function (service) {
      return '<option value="' + escapeHTML(service.id) + '">' + escapeHTML(service.name) + " — " + rupiah(service.price) + "</option>";
    }).join("");
    const form = editable ? '<form id="order-form" class="form-card"><h3>Buat pesanan baru</h3><div class="form-grid">' +
      '<div><label for="order-customer">Pelanggan</label><select id="order-customer" required>' + customerOptions + '</select></div>' +
      '<div><label for="order-service">Jasa</label><select id="order-service" required>' + serviceOptions + '</select></div>' +
      '<div class="wide"><label for="order-title">Ringkasan pekerjaan</label><input id="order-title" maxlength="100" required placeholder="Contoh: Poster promosi bulan ini"></div>' +
      '<div><label for="order-due">Tenggat</label><input id="order-due" type="date" required></div></div>' +
      '<button class="button primary" type="submit">Simpan pesanan &amp; buat invoice</button></form>' : "";
    return section("Pesanan terintegrasi", "Pesanan baru otomatis membuat catatan invoice dan masuk ke antrean produksi.", "") + form +
      '<section class="panel"><div class="table-wrap"><table><thead><tr><th>Pesanan</th><th>Pelanggan</th><th>Jasa</th><th>Tenggat</th><th>Nilai</th><th>Status</th></tr></thead><tbody>' +
      orderRows(state.orders.slice().sort(function (a, b) { return b.createdAt.localeCompare(a.createdAt); }), editable) +
      '</tbody></table></div></section>';
  }

  function renderProduction() {
    const orders = state.orders.filter(function (order) { return order.status !== "batal"; });
    return section("Alur produksi", "Perubahan status di sini langsung tercermin pada pesanan dan ringkasan.", "") +
      '<section class="panel"><div class="table-wrap"><table><thead><tr><th>Pekerjaan</th><th>Pelanggan</th><th>Jasa</th><th>Tenggat</th><th>Status produksi</th></tr></thead><tbody>' +
      (orders.length ? orders.map(function (order) {
        return "<tr><td><span class=\"primary-text\">" + escapeHTML(order.title) + '</span><span class="secondary-text">' + escapeHTML(order.id) +
          "</span></td><td>" + escapeHTML(customerName(order.customerId)) + "</td><td>" + escapeHTML(serviceName(order.serviceId)) +
          "</td><td>" + formatDate(order.dueDate) + '</td><td><select class="table-select" data-order-status="' + escapeHTML(order.id) +
          '" aria-label="Ubah status produksi">' + ["baru", "produksi", "revisi", "selesai"].map(function (status) {
            const labels = { baru: "Menunggu", produksi: "Produksi", revisi: "Revisi", selesai: "Selesai" };
            return '<option value="' + status + '"' + (order.status === status ? " selected" : "") + ">" + labels[status] + "</option>";
          }).join("") + "</select></td></tr>";
      }).join("") : '<tr><td colspan="5" class="empty-state">Belum ada pekerjaan.</td></tr>') +
      '</tbody></table></div></section><div class="notice">Sebelum menandai pekerjaan selesai, pastikan hasil sudah ditinjau dan persetujuan pelanggan sudah didokumentasikan melalui proses bisnis yang sesuai.</div>';
  }

  function renderCustomers() {
    const canEdit = currentUser.role === "admin" || currentUser.role === "operasional";
    const form = canEdit ? '<form id="customer-form" class="form-card"><h3>Tambah pelanggan</h3><div class="form-grid">' +
      '<div><label for="customer-name">Nama / organisasi</label><input id="customer-name" maxlength="80" required></div>' +
      '<div><label for="customer-email">Email (opsional)</label><input id="customer-email" type="email" maxlength="100"></div>' +
      '<div class="wide"><label class="checkbox-label"><input id="customer-consent" type="checkbox" required> Saya memiliki dasar/persetujuan yang sesuai untuk menyimpan data kontak ini demi pelayanan pesanan.</label></div>' +
      '</div><button class="button primary" type="submit">Simpan pelanggan</button></form>' : "";
    const rows = state.customers.map(function (customer) {
      const count = state.orders.filter(function (order) { return order.customerId === customer.id; }).length;
      return "<tr><td><span class=\"primary-text\">" + escapeHTML(customer.name) + '</span><span class="secondary-text">' + escapeHTML(customer.id) +
        "</span></td><td>" + escapeHTML(customer.email || "Tidak dicatat") + "</td><td>" + badge(customer.consent ? "Tercatat" : "Belum ada", customer.consent ? "green" : "amber") +
        "</td><td>" + count + "</td>" + (canEdit ? '<td><button class="table-button danger-link" data-action="delete-customer" data-id="' + escapeHTML(customer.id) +
        '"' + (count ? " disabled title=\"Pelanggan memiliki pesanan\"" : "") + ">Hapus</button></td>" : "") + "</tr>";
    }).join("");
    return section("Master pelanggan", "Catat data seperlunya dan hanya dengan dasar pemrosesan yang sesuai.", "") + form +
      '<section class="panel"><div class="table-wrap"><table><thead><tr><th>Pelanggan</th><th>Email</th><th>Persetujuan</th><th>Pesanan</th>' +
      (canEdit ? "<th>Aksi</th>" : "") + "</tr></thead><tbody>" + (rows || '<tr><td colspan="5" class="empty-state">Belum ada data pelanggan.</td></tr>') +
      '</tbody></table></div></section><div class="notice warning">Gunakan data sintetis untuk demo. Untuk data nyata, tentukan tujuan, dasar pemrosesan, periode retensi, akses, dan prosedur penghapusan.</div>';
  }

  function renderFinance() {
    const invoices = state.invoices.slice().sort(function (a, b) { return b.createdAt.localeCompare(a.createdAt); });
    const canEdit = currentUser.role === "admin" || currentUser.role === "keuangan";
    const rows = invoices.map(function (invoice) {
      const order = state.orders.find(function (item) { return item.id === invoice.orderId; });
      return "<tr><td><span class=\"primary-text\">" + escapeHTML(invoice.id) + '</span><span class="secondary-text">' +
        escapeHTML(invoice.orderId) + "</span></td><td>" + escapeHTML(order ? order.title : "Pesanan dihapus") + "</td><td>" +
        escapeHTML(customerName(order ? order.customerId : "")) + "</td><td>" + rupiah(invoice.amount) + "</td><td>" +
        invoiceStatus(invoice.status) + "</td><td>" + formatDate(invoice.paidAt || invoice.createdAt) + "</td><td>" +
        (invoice.status === "lunas" ? "—" : canEdit ? '<button class="table-button" data-action="mark-paid" data-id="' + escapeHTML(invoice.id) + '">Tandai lunas</button>' : "—") +
        "</td></tr>";
    }).join("");
    const total = invoices.filter(function (item) { return item.status !== "lunas"; }).reduce(function (sum, item) { return sum + item.amount; }, 0);
    return section("Kontrol keuangan", "Invoice terbentuk otomatis dari pesanan; pencatatan pembayaran memengaruhi KPI omzet.", "") +
      '<div class="kpi-grid">' + kpi("Total piutang", rupiah(total), "Invoice belum lunas") +
      kpi("Invoice terbuka", String(invoices.filter(function (item) { return item.status !== "lunas"; }).length), "Perlu tindak lanjut") +
      kpi("Invoice lunas", String(invoices.filter(function (item) { return item.status === "lunas"; }).length), "Catatan demo") + '</div>' +
      '<section class="panel"><div class="table-wrap"><table><thead><tr><th>Invoice</th><th>Pesanan</th><th>Pelanggan</th><th>Nilai</th><th>Status</th><th>Tanggal</th><th>Aksi</th></tr></thead><tbody>' +
      (rows || '<tr><td colspan="7" class="empty-state">Belum ada invoice.</td></tr>') +
      '</tbody></table></div></section><div class="notice">Catatan pembayaran ini hanya simulasi pembukuan, tidak terhubung ke bank atau penyedia pembayaran.</div>';
  }

  function renderMaster() {
    const services = state.services.map(function (service) {
      const margin = service.price > 0 ? Math.round((service.price - service.cost) / service.price * 100) : 0;
      return "<tr><td><span class=\"primary-text\">" + escapeHTML(service.name) + '</span><span class="secondary-text">' + escapeHTML(service.id) +
        "</span></td><td>" + rupiah(service.price) + "</td><td>" + rupiah(service.cost) + "</td><td>" + margin + "%</td><td>" +
        badge(service.active ? "Aktif" : "Nonaktif", service.active ? "green" : "") + "</td><td><button class=\"table-button\" data-action=\"toggle-service\" data-id=\"" +
        escapeHTML(service.id) + '">' + (service.active ? "Nonaktifkan" : "Aktifkan") + "</button></td></tr>";
    }).join("");
    return section("Master jasa & tarif", "Data acuan yang dipakai pesanan, invoice, dan analisis margin.", "") +
      '<form id="service-form" class="form-card"><h3>Tambah jasa</h3><div class="form-grid">' +
      '<div><label for="service-name">Nama jasa</label><input id="service-name" maxlength="70" required></div>' +
      '<div><label for="service-price">Harga jual (Rp)</label><input id="service-price" type="number" min="1" step="1000" required></div>' +
      '<div><label for="service-cost">Estimasi biaya (Rp)</label><input id="service-cost" type="number" min="0" step="1000" required></div></div>' +
      '<button class="button primary" type="submit">Tambah master jasa</button></form>' +
      '<section class="panel"><div class="table-wrap"><table><thead><tr><th>Jasa</th><th>Harga</th><th>Biaya estimasi</th><th>Margin</th><th>Status</th><th>Aksi</th></tr></thead><tbody>' +
      (services || '<tr><td colspan="6" class="empty-state">Belum ada master jasa.</td></tr>') + '</tbody></table></div></section>';
  }

  function renderReports() {
    const grouped = {};
    state.orders.forEach(function (order) {
      const key = order.status;
      if (!grouped[key]) grouped[key] = { count: 0, amount: 0 };
      grouped[key].count += 1;
      grouped[key].amount += order.amount;
    });
    const labels = { baru: "Baru", produksi: "Dalam produksi", revisi: "Revisi", selesai: "Selesai", batal: "Dibatalkan" };
    const rows = Object.keys(grouped).map(function (key) {
      return "<tr><td>" + escapeHTML(labels[key] || key) + "</td><td>" + grouped[key].count + "</td><td>" + rupiah(grouped[key].amount) + "</td></tr>";
    }).join("");
    const totalRevenue = state.invoices.filter(function (invoice) { return invoice.status === "lunas"; }).reduce(function (sum, invoice) { return sum + invoice.amount; }, 0);
    return section("Laporan manajemen", "Ringkasan status pesanan dan penerimaan; ekspor tidak memuat nama atau email pelanggan.", '<button class="button subtle" data-action="export-report">Unduh CSV anonim</button>') +
      '<div class="two-col"><section class="panel"><h3 class="panel-title">Pesanan menurut status</h3><div class="table-wrap"><table><thead><tr><th>Status</th><th>Jumlah</th><th>Nilai pesanan</th></tr></thead><tbody>' +
      (rows || '<tr><td colspan="3" class="empty-state">Belum ada data.</td></tr>') + '</tbody></table></div></section>' +
      '<section class="panel"><h3 class="panel-title">Ringkasan finansial</h3><div class="metric-list">' +
      '<div class="metric-row"><span>Total pembayaran tercatat lunas</span><strong>' + rupiah(totalRevenue) + '</strong></div>' +
      '<div class="metric-row"><span>Piutang</span><strong>' + rupiah(state.invoices.filter(function (item) { return item.status !== "lunas"; }).reduce(function (sum, item) { return sum + item.amount; }, 0)) + '</strong></div>' +
      '<div class="metric-row"><span>Pesanan tercatat</span><strong>' + state.orders.length + '</strong></div></div></section></div>' +
      '<div class="notice">CSV berisi agregat bisnis saja. Periksa kembali isi laporan sebelum membagikannya dan batasi akses sesuai kebutuhan kerja.</div>';
  }

  function renderUsers() {
    const rows = state.users.map(function (user) {
      const roleOptions = Object.keys(roleNames).map(function (role) {
        return '<option value="' + role + '"' + (user.role === role ? " selected" : "") + ">" + roleNames[role] + "</option>";
      }).join("");
      return "<tr><td><span class=\"primary-text\">" + escapeHTML(user.name) + '</span><span class="secondary-text">' + escapeHTML(user.email) +
        "</span></td><td>" + (currentUser.role === "admin" ? '<select class="table-select" data-user-role="' + escapeHTML(user.id) + '">' + roleOptions + "</select>" : escapeHTML(roleNames[user.role])) +
        "</td><td>" + badge(user.active ? "Aktif" : "Nonaktif", user.active ? "green" : "") + '</td><td><button class="table-button ' +
        (user.active ? "danger-link" : "") + '" data-action="toggle-user" data-id="' + escapeHTML(user.id) + '"' +
        (user.id === currentUser.id ? " disabled title=\"Akun yang sedang digunakan tidak dapat dinonaktifkan\"" : "") + ">" +
        (user.active ? "Nonaktifkan" : "Aktifkan") + "</button></td></tr>";
    }).join("");
    return section("Pengguna & hak akses", "Akun demo memiliki akses sesuai peran; perubahan dicatat dalam log audit.", "") +
      '<form id="user-form" class="form-card"><h3>Tambah akun demo</h3><div class="form-grid">' +
      '<div><label for="user-name-input">Nama</label><input id="user-name-input" maxlength="60" required></div>' +
      '<div><label for="user-email-input">Email demo</label><input id="user-email-input" type="email" maxlength="100" required></div>' +
      '<div><label for="user-role-input">Peran</label><select id="user-role-input"><option value="operasional">Operasional</option><option value="keuangan">Keuangan</option><option value="admin">Administrator</option></select></div>' +
      '</div><button class="button primary" type="submit">Tambah akun</button></form>' +
      '<section class="panel"><div class="table-wrap"><table><thead><tr><th>Pengguna</th><th>Peran</th><th>Status</th><th>Aksi</th></tr></thead><tbody>' + rows + '</tbody></table></div></section>' +
      '<div class="notice warning">Semua akun demo memakai kode yang sama dan tidak memiliki kata sandi individual. Ini hanya menunjukkan konsep RBAC (role-based access control), bukan autentikasi aman.</div>';
  }

  function renderControls() {
    const rows = state.audit.slice(0, 25).map(function (entry) {
      const date = new Date(entry.at);
      return "<tr><td>" + escapeHTML(new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(date)) +
        "</td><td>" + escapeHTML(entry.user) + "</td><td>" + escapeHTML(entry.module) + "</td><td>" + escapeHTML(entry.action) +
        "</td><td>" + escapeHTML(entry.recordId) + "</td></tr>";
    }).join("");
    return section("Keamanan, privasi & tanggung jawab", "Kontrol prototipe dan prinsip penggunaan teknologi yang bertanggung jawab.", "") +
      '<div class="two-col"><section class="panel"><h3 class="panel-title">Kontrol yang didemonstrasikan</h3><div class="metric-list">' +
      '<div class="metric-row"><span>Pemisahan akses berdasarkan peran</span><strong>RBAC demo</strong></div>' +
      '<div class="metric-row"><span>Batas waktu sesi tidak aktif</span><strong>15 menit</strong></div>' +
      '<div class="metric-row"><span>Jejak audit perubahan</span><strong>Maks. 100 entri lokal</strong></div>' +
      '<div class="metric-row"><span>Ekspor laporan</span><strong>Tanpa identitas pelanggan</strong></div>' +
      '<div class="metric-row"><span>Kredensial disimpan</span><strong>Tidak</strong></div></div></section>' +
      '<section class="panel"><h3 class="panel-title">Perlindungan data & etika</h3>' +
      '<div class="notice warning"><b>Jangan masukkan data nyata.</b> Data demo disimpan di localStorage browser tanpa enkripsi. Siapa pun yang memakai browser/perangkat ini mungkin dapat melihat atau mengubahnya.</div>' +
      '<div class="notice" style="margin-top:10px"><b>Prinsip penerapan:</b> minta persetujuan/dasar pemrosesan yang sesuai; kumpulkan data minimum; batasi tujuan dan akses; tetapkan retensi serta penghapusan; jangan gunakan data untuk keputusan otomatis yang berdampak pada pelanggan; sediakan peninjauan manusia.</div>' +
      '<div class="notice success" style="margin-top:10px"><b>Tanggung jawab sosial:</b> gunakan desain yang mudah diakses, perlakukan pengguna secara adil, dan evaluasi dampak keputusan sistem pada pelanggan serta staf.</div></section></div>' +
      '<section class="panel"><h3 class="panel-title">Log audit <small>Identitas pelanggan tidak dicatat</small></h3><div class="table-wrap"><table><thead><tr><th>Waktu</th><th>Pengguna</th><th>Modul</th><th>Aktivitas</th><th>ID catatan</th></tr></thead><tbody>' +
      (rows || '<tr><td colspan="5" class="empty-state">Belum ada aktivitas.</td></tr>') + '</tbody></table></div></section>' +
      (currentUser.role === "admin" ? '<button class="button danger" data-action="reset-demo">Reset semua data demo</button>' : "");
  }

  function renderView() {
    const renderers = {
      dashboard: renderDashboard, orders: renderOrders, production: renderProduction,
      customers: renderCustomers, finance: renderFinance, master: renderMaster,
      reports: renderReports, users: renderUsers, controls: renderControls
    };
    return (renderers[currentView] || renderDashboard)();
  }

  function handleLogin(event) {
    event.preventDefault();
    const user = state.users.find(function (item) { return item.id === document.getElementById("login-user").value && item.active; });
    if (!user || document.getElementById("login-code").value !== DEMO_CODE) {
      document.getElementById("login-error").textContent = "Akun atau kode demo tidak sesuai.";
      return;
    }
    startSession(user);
  }

  function handleOrderSubmit(event) {
    event.preventDefault();
    if (currentUser.role !== "admin" && currentUser.role !== "operasional") {
      notify("Akun ini tidak memiliki akses untuk membuat pesanan.");
      return;
    }
    const customerId = document.getElementById("order-customer").value;
    const service = state.services.find(function (item) { return item.id === document.getElementById("order-service").value && item.active; });
    const title = document.getElementById("order-title").value.trim();
    const dueDate = document.getElementById("order-due").value;
    if (!state.customers.some(function (item) { return item.id === customerId; }) || !service || !title || !dueDate) {
      notify("Lengkapi data pesanan yang valid.");
      return;
    }
    const orderId = id("o");
    const amount = Number(service.price);
    state.orders.unshift({ id: orderId, customerId: customerId, serviceId: service.id, title: title, amount: amount, createdAt: dateOffset(0), dueDate: dueDate, status: "baru" });
    state.invoices.unshift({ id: id("i"), orderId: orderId, amount: amount, status: "belum_lunas", createdAt: dateOffset(0), paidAt: "" });
    commit("Pesanan dibuat dan invoice diterbitkan", "Pesanan / keuangan", orderId);
  }

  function handleCustomerSubmit(event) {
    event.preventDefault();
    if (currentUser.role !== "admin" && currentUser.role !== "operasional") {
      notify("Akun ini tidak memiliki akses untuk mengelola pelanggan.");
      return;
    }
    const name = document.getElementById("customer-name").value.trim();
    const email = document.getElementById("customer-email").value.trim();
    if (!name || !document.getElementById("customer-consent").checked) {
      notify("Nama dan konfirmasi dasar/persetujuan diperlukan.");
      return;
    }
    if (email && state.customers.some(function (item) { return item.email.toLowerCase() === email.toLowerCase(); })) {
      notify("Email tersebut sudah terdaftar.");
      return;
    }
    const customer = { id: id("c"), name: name, email: email, consent: true };
    state.customers.unshift(customer);
    commit("Pelanggan ditambahkan", "Pelanggan", customer.id);
  }

  function handleServiceSubmit(event) {
    event.preventDefault();
    if (currentUser.role !== "admin") {
      notify("Hanya administrator yang dapat mengubah master jasa.");
      return;
    }
    const name = document.getElementById("service-name").value.trim();
    const price = Number(document.getElementById("service-price").value);
    const cost = Number(document.getElementById("service-cost").value);
    if (!name || !Number.isFinite(price) || !Number.isFinite(cost) || price <= 0 || cost < 0 || cost > price) {
      notify("Pastikan harga lebih dari nol dan biaya tidak melebihi harga jual.");
      return;
    }
    if (state.services.some(function (item) { return item.name.toLowerCase() === name.toLowerCase(); })) {
      notify("Nama jasa sudah terdaftar.");
      return;
    }
    const service = { id: id("s"), name: name, price: price, cost: cost, active: true };
    state.services.push(service);
    commit("Master jasa ditambahkan", "Master data", service.id);
  }

  function handleUserSubmit(event) {
    event.preventDefault();
    if (currentUser.role !== "admin") {
      notify("Hanya administrator yang dapat mengelola akun demo.");
      return;
    }
    const name = document.getElementById("user-name-input").value.trim();
    const email = document.getElementById("user-email-input").value.trim().toLowerCase();
    const role = document.getElementById("user-role-input").value;
    if (!name || !email || !roleNames[role]) {
      notify("Lengkapi nama, email, dan peran yang valid.");
      return;
    }
    if (state.users.some(function (item) { return item.email.toLowerCase() === email; })) {
      notify("Email akun sudah terdaftar.");
      return;
    }
    const user = { id: id("u"), name: name, email: email, role: role, active: true };
    state.users.push(user);
    commit("Akun demo ditambahkan", "Pengguna & akses", user.id);
  }

  function handleStatusChange(select) {
    const order = state.orders.find(function (item) { return item.id === select.dataset.orderStatus; });
    const allowed = currentUser.role === "admin" || currentUser.role === "operasional";
    if (!allowed) {
      render();
      notify("Akun ini hanya dapat melihat status pesanan.");
      return;
    }
    if (!order || !["baru", "produksi", "revisi", "selesai", "batal"].includes(select.value)) {
      notify("Status pesanan tidak valid.");
      render();
      return;
    }
    if (order.status !== select.value) {
      order.status = select.value;
      if (order.status === "selesai") order.completedAt = dateOffset(0);
      else delete order.completedAt;
      commit("Status pesanan diubah menjadi " + select.value, "Produksi", order.id);
    }
  }

  function handleAction(button) {
    const action = button.dataset.action;
    const recordId = button.dataset.id;
    if (action === "mark-paid") {
      if (currentUser.role !== "admin" && currentUser.role !== "keuangan") {
        notify("Akun ini tidak memiliki akses keuangan.");
        return;
      }
      const invoice = state.invoices.find(function (item) { return item.id === recordId; });
      if (invoice && invoice.status !== "lunas") {
        invoice.status = "lunas";
        invoice.paidAt = dateOffset(0);
        commit("Pembayaran ditandai lunas", "Keuangan", invoice.id);
      }
    } else if (action === "delete-customer") {
      if (currentUser.role !== "admin" && currentUser.role !== "operasional") return;
      if (state.orders.some(function (order) { return order.customerId === recordId; })) {
        notify("Pelanggan dengan riwayat pesanan tidak dapat dihapus.");
        return;
      }
      state.customers = state.customers.filter(function (item) { return item.id !== recordId; });
      commit("Pelanggan dihapus", "Pelanggan", recordId);
    } else if (action === "toggle-service") {
      if (currentUser.role !== "admin") return;
      const service = state.services.find(function (item) { return item.id === recordId; });
      if (service) {
        service.active = !service.active;
        commit("Status jasa diubah", "Master data", recordId);
      }
    } else if (action === "toggle-user") {
      if (currentUser.role !== "admin") return;
      const user = state.users.find(function (item) { return item.id === recordId; });
      if (!user) return;
      if (user.id === currentUser.id) {
        notify("Akun yang sedang digunakan tidak dapat dinonaktifkan.");
        return;
      }
      if (user.active && user.role === "admin" && state.users.filter(function (item) { return item.active && item.role === "admin"; }).length <= 1) {
        notify("Minimal satu administrator aktif harus tersedia.");
        return;
      }
      user.active = !user.active;
      commit("Status akun diubah", "Pengguna & akses", user.id);
    } else if (action === "export-report") {
      exportReport();
    } else if (action === "reset-demo") {
      if (currentUser.role !== "admin") {
        notify("Hanya administrator yang dapat mereset data demo.");
        return;
      }
      if (window.confirm("Hapus semua perubahan lokal dan pulihkan data demo awal?")) {
        state = seedData();
        if (saveState()) {
          recordAudit("Data demo dipulihkan ke kondisi awal", "Sistem", "-");
          saveState();
          render();
          notify("Data demo telah dipulihkan.");
        }
      }
    }
  }

  function exportReport() {
    const rows = [["Status pesanan", "Jumlah", "Nilai pesanan (IDR)", "Invoice lunas (IDR)", "Piutang (IDR)"]];
    ["baru", "produksi", "revisi", "selesai", "batal"].forEach(function (status) {
      const orders = state.orders.filter(function (order) { return order.status === status; });
      const ids = orders.map(function (order) { return order.id; });
      const invoices = state.invoices.filter(function (invoice) { return ids.includes(invoice.orderId); });
      rows.push([
        status,
        String(orders.length),
        String(orders.reduce(function (sum, order) { return sum + order.amount; }, 0)),
        String(invoices.filter(function (invoice) { return invoice.status === "lunas"; }).reduce(function (sum, invoice) { return sum + invoice.amount; }, 0)),
        String(invoices.filter(function (invoice) { return invoice.status !== "lunas"; }).reduce(function (sum, invoice) { return sum + invoice.amount; }, 0))
      ]);
    });
    const csv = rows.map(function (row) { return row.map(function (cell) { return '"' + String(cell).replace(/"/g, '""') + '"'; }).join(","); }).join("\r\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "nah-sign-laporan-anonim.csv";
    link.click();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    notify("Laporan agregat berhasil diunduh.");
  }

  function handleRoleChange(select) {
    if (currentUser.role !== "admin" || !roleNames[select.value]) {
      notify("Perubahan peran tidak diizinkan.");
      render();
      return;
    }
    const user = state.users.find(function (item) { return item.id === select.dataset.userRole; });
    if (!user) {
      notify("Akun tidak ditemukan.");
      render();
      return;
    }
    if (user.active && user.role === "admin" && select.value !== "admin" &&
        state.users.filter(function (item) { return item.active && item.role === "admin"; }).length <= 1) {
      notify("Minimal satu administrator aktif harus tersedia.");
      render();
      return;
    }
    const previousRole = user.role;
    user.role = select.value;
    if (user.id === currentUser.id && !currentPermissions().includes(currentView)) currentView = "dashboard";
    commit("Peran akun " + user.email + " diubah dari " + previousRole + " menjadi " + user.role, "Pengguna & akses", user.id);
  }

  function updateActivity() {
    if (!currentUser) return;
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify({ userId: currentUser.id, lastActivity: Date.now() }));
    } catch (error) {
      notify("Tidak dapat memperbarui sesi demo: " + (error.message || "penyimpanan browser tidak tersedia."));
    }
  }

  function restoreSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return showLogin();
      const session = JSON.parse(raw);
      if (!session || !session.userId || !Number.isFinite(session.lastActivity) ||
          Date.now() - session.lastActivity > SESSION_TIMEOUT) {
        localStorage.removeItem(SESSION_KEY);
        return showLogin();
      }
      const user = state.users.find(function (item) { return item.id === session.userId && item.active; });
      if (!user) {
        localStorage.removeItem(SESSION_KEY);
        return showLogin();
      }
      currentUser = user;
      appShell.hidden = false;
      loginScreen.hidden = true;
      render();
    } catch (error) {
      showLogin();
      notify("Sesi demo tidak dapat dipulihkan: " + (error.message || "data sesi tidak valid."));
    }
  }

  document.getElementById("login-form").addEventListener("submit", handleLogin);
  document.getElementById("logout-button").addEventListener("click", function () { logout("Kamu telah keluar dari sesi demo."); });
  document.getElementById("main-nav").addEventListener("click", function (event) {
    const button = event.target.closest("button[data-view]");
    if (button) setView(button.dataset.view);
  });
  document.addEventListener("submit", function (event) {
    if (event.target.id === "order-form") handleOrderSubmit(event);
    else if (event.target.id === "customer-form") handleCustomerSubmit(event);
    else if (event.target.id === "service-form") handleServiceSubmit(event);
    else if (event.target.id === "user-form") handleUserSubmit(event);
  });
  document.addEventListener("click", function (event) {
    const button = event.target.closest("[data-action]");
    if (button && !button.disabled) handleAction(button);
    if (currentUser && !event.target.closest("#logout-button")) updateActivity();
  });
  document.addEventListener("change", function (event) {
    if (event.target.matches("[data-order-status]")) handleStatusChange(event.target);
    else if (event.target.matches("[data-user-role]")) handleRoleChange(event.target);
  });
  document.addEventListener("keydown", function () { if (currentUser) updateActivity(); });
  window.setInterval(function () {
    if (!currentUser) return;
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      const session = raw ? JSON.parse(raw) : null;
      if (!session || Date.now() - session.lastActivity > SESSION_TIMEOUT) logout("Sesi berakhir karena tidak aktif.");
    } catch (error) {
      logout("Sesi demo tidak valid dan telah ditutup.");
    }
  }, 60000);

  if (loadState()) restoreSession();
}());
