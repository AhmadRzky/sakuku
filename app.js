"use strict";

// ===== Data =====
const STORAGE_KEY = "pencatat-keuangan-v2";
const OLD_STORAGE_KEY = "pencatat-keuangan-v1";
const CATEGORIES = {
  expense: ["Makan", "Transport", "Belanja", "Tagihan", "Hiburan", "Kesehatan", "Lain-lain"],
  income: ["Gaji", "Bonus", "Usaha", "Lain-lain"],
};
const DEFAULT_WALLETS = ["Tunai", "Bank", "ShopeePay", "OVO", "GoPay", "DANA", "E-wallet lain"];

let state = load();
let transactions = state.transactions;
transactions.forEach((t) => {
  if (t.wallet && !state.wallets.includes(t.wallet)) state.wallets.push(t.wallet);
});
let currentType = "expense";
let currentDebtType = "hutang";
let editingId = null;

// ===== Elemen =====
const $ = (id) => document.getElementById(id);
const monthFilter = $("monthFilter");
const categorySelect = $("category");

// ===== Bantu =====
function load() {
  const empty = { transactions: [], budgets: {}, debts: [], goals: [], bills: [], wallets: [...DEFAULT_WALLETS] };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
        budgets: parsed.budgets && typeof parsed.budgets === "object" ? parsed.budgets : {},
        debts: Array.isArray(parsed.debts) ? parsed.debts : [],
        goals: Array.isArray(parsed.goals) ? parsed.goals : [],
        bills: Array.isArray(parsed.bills) ? parsed.bills : [],
        wallets: Array.isArray(parsed.wallets) && parsed.wallets.length
          ? parsed.wallets : [...DEFAULT_WALLETS],
      };
    }
    // Pindah data dari versi 1, yang isinya cuma daftar transaksi.
    const old = localStorage.getItem(OLD_STORAGE_KEY);
    if (old) {
      const parsedOld = JSON.parse(old);
      if (Array.isArray(parsedOld)) empty.transactions = parsedOld;
    }
    return empty;
  } catch {
    return empty;
  }
}
function save() {
  state.transactions = transactions;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}
function newId(prefix) {
  return prefix + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
function parseMoney(value) {
  const digits = String(value).replace(/[^0-9]/g, "");
  return digits ? Number(digits) : 0;
}
function formatMoneyInput(input) {
  const digits = input.value.replace(/[^0-9]/g, "");
  input.value = digits ? Number(digits).toLocaleString("id-ID") : "";
}
document.addEventListener("input", (e) => {
  if (e.target.classList && e.target.classList.contains("money-input")) {
    formatMoneyInput(e.target);
  }
});
function rupiah(n) {
  const sign = n < 0 ? "-" : "";
  return sign + "Rp" + Math.abs(Math.round(n)).toLocaleString("id-ID");
}
function todayISO() {
  const d = new Date();
  const pad = (x) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function monthOf(dateISO) {
  return dateISO.slice(0, 7);
}
function prettyDate(dateISO) {
  return new Date(dateISO + "T00:00:00").toLocaleDateString("id-ID", {
    day: "numeric", month: "short", year: "numeric",
  });
}
function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

// ===== Form =====
function fillCategories() {
  categorySelect.innerHTML = CATEGORIES[currentType]
    .map((c) => `<option>${c}</option>`)
    .join("");
}
document.querySelectorAll("#txForm .segmented button").forEach((btn) => {
  btn.addEventListener("click", () => {
    currentType = btn.dataset.type;
    document.querySelectorAll("#txForm .segmented button").forEach((b) =>
      b.classList.toggle("active", b === btn));
    fillCategories();
  });
});

$("txForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const amount = parseMoney($("amount").value);
  if (!amount || amount <= 0) return;
  const data = {
    type: currentType,
    amount,
    category: categorySelect.value,
    wallet: $("wallet").value,
    date: $("date").value || todayISO(),
    note: $("note").value.trim(),
  };
  if (editingId) {
    const t = transactions.find((x) => x.id === editingId);
    if (t) Object.assign(t, data);
    editingId = null;
    $("txSubmit").textContent = "Simpan catatan";
    $("txCancelEdit").hidden = true;
  } else {
    transactions.push({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
      ...data,
    });
  }
  save();
  monthFilter.value = monthOf($("date").value || todayISO());
  $("amount").value = "";
  $("note").value = "";
  $("formMsg").textContent = "Tersimpan.";
  setTimeout(() => { $("formMsg").textContent = ""; }, 2000);
  render();
});

monthFilter.addEventListener("change", render);

// ===== Contoh dan export =====
$("sampleBtn").addEventListener("click", () => {
  const today = todayISO();
  const month = monthOf(today);
  const samples = [
    { type: "income", amount: 4500000, category: "Gaji", wallet: "Bank", date: month + "-01", note: "Gaji bulan ini" },
    { type: "expense", amount: 25000, category: "Makan", wallet: "Tunai", date: today, note: "Nasi padang" },
    { type: "expense", amount: 15000, category: "Transport", wallet: "GoPay", date: today, note: "Bensin" },
    { type: "expense", amount: 120000, category: "Tagihan", wallet: "Bank", date: today, note: "Listrik" },
    { type: "expense", amount: 50000, category: "Belanja", wallet: "Tunai", date: today, note: "Sabun dan sampo" },
  ];
  samples.forEach((s, i) => transactions.push({
    ...s,
    id: "contoh-" + Date.now().toString(36) + "-" + i,
  }));
  save();
  render();
});

$("exportBtn").addEventListener("click", () => {
  const rows = [["tanggal", "jenis", "kategori", "dompet", "jumlah", "catatan"]];
  [...transactions]
    .sort((a, b) => a.date.localeCompare(b.date))
    .forEach((t) => rows.push([
      t.date, t.type === "income" ? "pemasukan" : "pengeluaran",
      t.category, t.wallet, t.amount, t.note,
    ]));
  const csv = rows
    .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = "sakuku.csv";
  a.click();
  URL.revokeObjectURL(a.href);
});

// ===== Tampil =====
function fillWallets() {
  const select = $("wallet");
  const current = select.value;
  select.innerHTML = state.wallets
    .map((w) => `<option>${escapeHtml(w)}</option>`)
    .join("");
  if (state.wallets.includes(current)) select.value = current;
  const billSelect = $("billWallet");
  if (billSelect) {
    const billCurrent = billSelect.value;
    billSelect.innerHTML = select.innerHTML;
    if (state.wallets.includes(billCurrent)) billSelect.value = billCurrent;
  }
}

function render() {
  fillWallets();
  const month = monthFilter.value || monthOf(todayISO());
  const inMonth = transactions.filter((t) => monthOf(t.date) === month);
  const income = inMonth.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const expense = inMonth.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
  $("totalIncome").textContent = rupiah(income);
  $("totalExpense").textContent = rupiah(expense);
  $("totalBalance").textContent = rupiah(income - expense);

  // Saldo dompet dihitung dari semua transaksi, bukan cuma bulan ini.
  $("walletList").innerHTML = state.wallets.map((w) => {
    const bal = transactions
      .filter((t) => t.wallet === w)
      .reduce((s, t) => s + (t.type === "income" ? t.amount : -t.amount), 0);
    const used = transactions.some((t) => t.wallet === w);
    return `<div class="wallet-row"><span>${escapeHtml(w)}</span>` +
      `<span class="tx-side"><strong class="${bal < 0 ? "negative" : ""}">${rupiah(bal)}</strong>` +
      (used ? "" : `<button class="delete" data-wallet-delete="${escapeHtml(w)}" title="Hapus dompet" aria-label="Hapus dompet ${escapeHtml(w)}">×</button>`) +
      `</span></div>`;
  }).join("");

  // Grafik pengeluaran per kategori bulan ini.
  const byCategory = {};
  inMonth.filter((t) => t.type === "expense").forEach((t) => {
    byCategory[t.category] = (byCategory[t.category] || 0) + t.amount;
  });
  const entries = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
  const max = entries.length ? entries[0][1] : 0;
  $("chart").innerHTML = entries.length
    ? entries.map(([cat, total]) =>
        `<div class="bar-row"><span>${escapeHtml(cat)}</span>` +
        `<div class="bar-track"><div class="bar-fill" style="width:${Math.round(total / max * 100)}%"></div></div>` +
        `<span>${rupiah(total)}</span></div>`).join("")
    : '<p class="empty">Belum ada pengeluaran bulan ini.</p>';

  // Riwayat, terbaru di atas.
  const sorted = [...inMonth].sort((a, b) =>
    b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  $("emptyState").style.display = sorted.length ? "none" : "";
  $("txList").innerHTML = sorted.map((t) => `
    <div class="tx-row">
      <div class="tx-main">
        <strong>${escapeHtml(t.note || t.category)}</strong>
        <small>${prettyDate(t.date)} · ${escapeHtml(t.category)} · ${escapeHtml(t.wallet)}</small>
      </div>
      <div class="tx-side">
        <span class="amount ${t.type}">${t.type === "income" ? "+" : "-"}${rupiah(t.amount)}</span>
        <button class="edit-btn" data-edit="${t.id}" type="button">Edit</button>
        <button class="delete" data-delete="${t.id}" title="Hapus" aria-label="Hapus catatan">×</button>
      </div>
    </div>`).join("");

  document.querySelectorAll("[data-delete]").forEach((btn) => {
    btn.addEventListener("click", () => {
      transactions = transactions.filter((t) => t.id !== btn.dataset.delete);
      save();
      render();
    });
  });

  document.querySelectorAll("[data-edit]").forEach((btn) => {
    btn.addEventListener("click", () => startEdit(btn.dataset.edit));
  });

  document.querySelectorAll("[data-wallet-delete]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.wallets = state.wallets.filter((w) => w !== btn.dataset.walletDelete);
      save();
      render();
    });
  });

  renderBudgets(inMonth);
  renderDebts();
  renderGoals();
  renderBills();
  renderAnnual();
}

// ===== Mulai =====
$("date").value = todayISO();
monthFilter.value = monthOf(todayISO());
fillCategories();
render();

// ===== Budget per kategori =====
function renderBudgets(inMonth) {
  const spent = {};
  inMonth.filter((t) => t.type === "expense").forEach((t) => {
    spent[t.category] = (spent[t.category] || 0) + t.amount;
  });
  const entries = Object.entries(state.budgets);
  $("budgetList").innerHTML = entries.length
    ? entries.map(([cat, limit]) => {
        const used = spent[cat] || 0;
        const pct = limit > 0 ? Math.round(used / limit * 100) : 0;
        const cls = pct >= 100 ? "over" : pct >= 80 ? "warn" : "";
        const label = pct >= 100 ? "Lewat budget" : pct >= 80 ? "Hampir habis" : "Aman";
        return `<div class="feature-item">
          <div class="feature-head">
            <div><strong>${escapeHtml(cat)}</strong>
            <small>${rupiah(used)} dari ${rupiah(limit)} (${pct}%)</small></div>
            <span class="badge ${cls}">${label}</span>
          </div>
          <div class="progress"><div class="progress-fill ${cls}" style="width:${Math.min(pct, 100)}%"></div></div>
          <div class="item-actions">
            <button type="button" data-budget-delete="${escapeHtml(cat)}">Hapus budget</button>
          </div>
        </div>`;
      }).join("")
    : '<p class="empty">Belum ada budget. Contoh: kategori Makan, batas Rp1.000.000 sebulan.</p>';
  document.querySelectorAll("[data-budget-delete]").forEach((btn) => {
    btn.addEventListener("click", () => {
      delete state.budgets[btn.dataset.budgetDelete];
      save();
      render();
    });
  });
}
$("budgetCategory").innerHTML = CATEGORIES.expense.map((c) => `<option>${c}</option>`).join("");
$("budgetForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const amount = parseMoney($("budgetAmount").value);
  if (!amount || amount <= 0) return;
  state.budgets[$("budgetCategory").value] = amount;
  save();
  $("budgetAmount").value = "";
  render();
});

// ===== Hutang dan piutang =====
document.querySelectorAll("[data-debt-type]").forEach((btn) => {
  btn.addEventListener("click", () => {
    currentDebtType = btn.dataset.debtType;
    document.querySelectorAll("[data-debt-type]").forEach((b) =>
      b.classList.toggle("active", b === btn));
  });
});
$("debtForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const amount = parseMoney($("debtAmount").value);
  if (!amount || amount <= 0) return;
  state.debts.push({
    id: newId("debt"),
    type: currentDebtType,
    name: $("debtName").value.trim(),
    amount,
    due: $("debtDue").value,
    note: $("debtNote").value.trim(),
    paid: false,
  });
  save();
  $("debtName").value = "";
  $("debtAmount").value = "";
  $("debtDue").value = "";
  $("debtNote").value = "";
  render();
});
function renderDebts() {
  const open = state.debts.filter((d) => !d.paid);
  const hutang = open.filter((d) => d.type === "hutang").reduce((s, d) => s + d.amount, 0);
  const piutang = open.filter((d) => d.type === "piutang").reduce((s, d) => s + d.amount, 0);
  $("debtSummary").textContent = state.debts.length
    ? `Belum lunas: hutangku ${rupiah(hutang)} · piutangku ${rupiah(piutang)}`
    : "";
  const sorted = [...state.debts].sort((a, b) =>
    Number(a.paid) - Number(b.paid) || (a.due || "9999").localeCompare(b.due || "9999"));
  $("debtList").innerHTML = sorted.length
    ? sorted.map((d) => `
      <div class="feature-item">
        <div class="feature-head">
          <div><strong>${escapeHtml(d.name)}</strong>
          <small>${d.due ? "Tanggal: " + prettyDate(d.due) : "Tanpa tanggal"}${d.note ? " · " + escapeHtml(d.note) : ""}</small></div>
          <span class="badge ${d.paid ? "done" : d.type}">${d.paid ? "Lunas" : d.type === "hutang" ? "Aku hutang" : "Piutang"}</span>
        </div>
        <div class="feature-head">
          <strong>${rupiah(d.amount)}</strong>
          <div class="item-actions">
            <button type="button" data-debt-toggle="${d.id}">${d.paid ? "Batal lunas" : "Tandai lunas"}</button>
            <button type="button" data-debt-delete="${d.id}">Hapus</button>
          </div>
        </div>
      </div>`).join("")
    : '<p class="empty">Belum ada catatan hutang atau piutang.</p>';
  document.querySelectorAll("[data-debt-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const d = state.debts.find((x) => x.id === btn.dataset.debtToggle);
      if (d) d.paid = !d.paid;
      save();
      render();
    });
  });
  document.querySelectorAll("[data-debt-delete]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.debts = state.debts.filter((x) => x.id !== btn.dataset.debtDelete);
      save();
      render();
    });
  });
}

// ===== Target nabung =====
$("goalForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const target = parseMoney($("goalTarget").value);
  if (!target || target <= 0) return;
  state.goals.push({
    id: newId("goal"),
    name: $("goalName").value.trim(),
    target,
    saved: 0,
  });
  save();
  $("goalName").value = "";
  $("goalTarget").value = "";
  render();
});
function renderGoals() {
  $("goalList").innerHTML = state.goals.length
    ? state.goals.map((g) => {
        const pct = g.target > 0 ? Math.min(100, Math.round(g.saved / g.target * 100)) : 0;
        const done = g.saved >= g.target;
        return `<div class="feature-item">
          <div class="feature-head">
            <div><strong>${escapeHtml(g.name)}</strong>
            <small>${rupiah(g.saved)} dari ${rupiah(g.target)} (${pct}%)</small></div>
            <span class="badge ${done ? "" : "warn"}">${done ? "Tercapai" : "Kurang " + rupiah(g.target - g.saved)}</span>
          </div>
          <div class="progress"><div class="progress-fill" style="width:${pct}%"></div></div>
          <div class="item-actions">
            <input class="money-input" type="text" inputmode="numeric" placeholder="Tambah Rp" id="goal-add-${g.id}">
            <button type="button" data-goal-add="${g.id}">Tambah tabungan</button>
            <button type="button" data-goal-delete="${g.id}">Hapus</button>
          </div>
        </div>`;
      }).join("")
    : '<p class="empty">Belum ada target. Contoh: HP baru, target Rp2.000.000.</p>';
  document.querySelectorAll("[data-goal-add]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const input = $("goal-add-" + btn.dataset.goalAdd);
      const amount = parseMoney(input.value);
      if (!amount || amount <= 0) return;
      const g = state.goals.find((x) => x.id === btn.dataset.goalAdd);
      if (g) g.saved += amount;
      save();
      render();
    });
  });
  document.querySelectorAll("[data-goal-delete]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.goals = state.goals.filter((x) => x.id !== btn.dataset.goalDelete);
      save();
      render();
    });
  });
}

render();

// ===== Dompet buatan sendiri =====
$("walletForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = $("newWallet").value.trim();
  if (!name) return;
  if (state.wallets.some((w) => w.toLowerCase() === name.toLowerCase())) {
    $("newWallet").value = "";
    return;
  }
  state.wallets.push(name);
  save();
  $("newWallet").value = "";
  render();
  $("wallet").value = name;
});

render();

// ===== PWA: bisa diinstall dari browser, jalan offline =====
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

// ===== Pengingat tagihan rutin =====
$("billForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const amount = parseMoney($("billAmount").value);
  const day = Math.min(31, Math.max(1, Number($("billDay").value) || 1));
  if (!amount || amount <= 0) return;
  state.bills.push({
    id: newId("bill"),
    name: $("billName").value.trim(),
    amount,
    day,
    wallet: $("billWallet").value,
    lastPaidMonth: "",
  });
  save();
  $("billName").value = "";
  $("billAmount").value = "";
  $("billDay").value = "";
  render();
});
function renderBills() {
  const now = new Date();
  const thisMonth = monthOf(todayISO());
  const todayDay = now.getDate();
  const sorted = [...state.bills].sort((a, b) => a.day - b.day);
  $("billList").innerHTML = sorted.length
    ? sorted.map((b) => {
        const paid = b.lastPaidMonth === thisMonth;
        const overdue = !paid && todayDay > b.day;
        const dueSoon = !paid && !overdue && b.day - todayDay <= 3;
        const badge = paid
          ? '<span class="badge">Sudah dibayar</span>'
          : overdue
            ? '<span class="badge over">Lewat jatuh tempo</span>'
            : dueSoon
              ? '<span class="badge warn">Sebentar lagi</span>'
              : '<span class="badge warn">Belum dibayar</span>';
        return `<div class="feature-item">
          <div class="feature-head">
            <div><strong>${escapeHtml(b.name)}</strong>
            <small>Jatuh tempo tiap tanggal ${b.day} · dari ${escapeHtml(b.wallet)}</small></div>
            ${badge}
          </div>
          <div class="feature-head">
            <strong>${rupiah(b.amount)}</strong>
            <div class="item-actions">
              ${paid ? "" : `<button type="button" data-bill-pay="${b.id}">Sudah bayar</button>`}
              <button type="button" data-bill-delete="${b.id}">Hapus</button>
            </div>
          </div>
        </div>`;
      }).join("")
    : '<p class="empty">Belum ada tagihan rutin. Contoh: Listrik Rp120.000, jatuh tempo tanggal 10.</p>';
  document.querySelectorAll("[data-bill-pay]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const b = state.bills.find((x) => x.id === btn.dataset.billPay);
      if (!b) return;
      b.lastPaidMonth = monthOf(todayISO());
      transactions.push({
        id: newId("tx"),
        type: "expense",
        amount: b.amount,
        category: "Tagihan",
        wallet: b.wallet,
        date: todayISO(),
        note: "Bayar " + b.name,
      });
      save();
      render();
    });
  });
  document.querySelectorAll("[data-bill-delete]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.bills = state.bills.filter((x) => x.id !== btn.dataset.billDelete);
      save();
      render();
    });
  });
}

render();

// ===== Laporan PDF: tampilan seperti aplikasi, ada diagramnya =====
function buildReport() {
  const month = monthFilter.value || monthOf(todayISO());
  const inMonth = transactions.filter((t) => monthOf(t.date) === month);
  const income = inMonth.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const expense = inMonth.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
  const period = new Date(month + "-01T00:00:00").toLocaleDateString("id-ID", {
    month: "long", year: "numeric",
  });

  const byCategory = {};
  inMonth.filter((t) => t.type === "expense").forEach((t) => {
    byCategory[t.category] = (byCategory[t.category] || 0) + t.amount;
  });
  const catEntries = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
  const catMax = catEntries.length ? catEntries[0][1] : 0;
  const chartHtml = catEntries.length
    ? catEntries.map(([cat, total]) =>
        `<div class="bar-row"><span>${escapeHtml(cat)}</span>` +
        `<div class="bar-track"><div class="bar-fill" style="width:${Math.round(total / catMax * 100)}%"></div></div>` +
        `<span>${rupiah(total)}</span></div>`).join("")
    : "<p>Belum ada pengeluaran bulan ini.</p>";

  const walletRows = state.wallets.map((w) => {
    const bal = transactions
      .filter((t) => t.wallet === w)
      .reduce((s, t) => s + (t.type === "income" ? t.amount : -t.amount), 0);
    return `<tr><td>${escapeHtml(w)}</td><td class="num">${rupiah(bal)}</td></tr>`;
  }).join("");

  const sorted = [...inMonth].sort((a, b) => a.date.localeCompare(b.date));
  const txRows = sorted.length
    ? sorted.map((t) => `<tr>
        <td>${prettyDate(t.date)}</td>
        <td>${t.type === "income" ? "Pemasukan" : "Pengeluaran"}</td>
        <td>${escapeHtml(t.category)}</td>
        <td>${escapeHtml(t.wallet)}</td>
        <td>${escapeHtml(t.note || "-")}</td>
        <td class="num">${t.type === "income" ? "+" : "-"}${rupiah(t.amount)}</td>
      </tr>`).join("")
    : '<tr><td colspan="6">Belum ada transaksi bulan ini.</td></tr>';

  const budgetEntries = Object.entries(state.budgets);
  const budgetHtml = budgetEntries.length
    ? `<h2>Budget per kategori</h2><table>
        <tr><th>Kategori</th><th class="num">Terpakai</th><th class="num">Budget</th><th class="num">Persen</th></tr>
        ${budgetEntries.map(([cat, limit]) => {
          const used = byCategory[cat] || 0;
          const pct = limit > 0 ? Math.round(used / limit * 100) : 0;
          return `<tr><td>${escapeHtml(cat)}</td><td class="num">${rupiah(used)}</td>` +
            `<td class="num">${rupiah(limit)}</td><td class="num">${pct}%</td></tr>`;
        }).join("")}
      </table>`
    : "";

  const openDebts = state.debts.filter((d) => !d.paid);
  const debtHtml = openDebts.length
    ? `<h2>Hutang dan piutang belum lunas</h2><table>
        <tr><th>Nama</th><th>Jenis</th><th>Tanggal</th><th class="num">Jumlah</th></tr>
        ${openDebts.map((d) => `<tr><td>${escapeHtml(d.name)}</td>` +
          `<td>${d.type === "hutang" ? "Aku hutang" : "Piutang"}</td>` +
          `<td>${d.due ? prettyDate(d.due) : "-"}</td>` +
          `<td class="num">${rupiah(d.amount)}</td></tr>`).join("")}
      </table>`
    : "";

  const goalHtml = state.goals.length
    ? `<h2>Target nabung</h2><table>
        <tr><th>Target</th><th class="num">Terkumpul</th><th class="num">Target jumlah</th><th class="num">Progres</th></tr>
        ${state.goals.map((g) => `<tr><td>${escapeHtml(g.name)}</td>` +
          `<td class="num">${rupiah(g.saved)}</td><td class="num">${rupiah(g.target)}</td>` +
          `<td class="num">${g.target > 0 ? Math.min(100, Math.round(g.saved / g.target * 100)) : 0}%</td></tr>`).join("")}
      </table>`
    : "";

  $("report").innerHTML = `
    <h1>SakuKu</h1>
    <p class="period">Laporan keuangan ${period}</p>
    <div class="cards">
      <article class="card income"><span>Pemasukan</span><strong>${rupiah(income)}</strong></article>
      <article class="card expense"><span>Pengeluaran</span><strong>${rupiah(expense)}</strong></article>
      <article class="card balance"><span>Sisa bulan ini</span><strong>${rupiah(income - expense)}</strong></article>
    </div>
    <h2>Diagram pengeluaran per kategori</h2>
    <div class="chart">${chartHtml}</div>
    <h2>Saldo per dompet</h2>
    <table><tr><th>Dompet</th><th class="num">Saldo</th></tr>${walletRows}</table>
    ${budgetHtml}
    ${debtHtml}
    ${goalHtml}
    <h2>Riwayat transaksi</h2>
    <table>
      <tr><th>Tanggal</th><th>Jenis</th><th>Kategori</th><th>Dompet</th><th>Catatan</th><th class="num">Jumlah</th></tr>
      ${txRows}
    </table>
    <footer>Dibuat dengan SakuKu, ${prettyDate(todayISO())}.</footer>`;
}
$("pdfBtn").addEventListener("click", () => {
  buildReport();
  window.print();
});

// ===== Edit transaksi =====
function startEdit(id) {
  const t = transactions.find((x) => x.id === id);
  if (!t) return;
  editingId = id;
  currentType = t.type;
  document.querySelectorAll("#txForm .segmented button").forEach((b) =>
    b.classList.toggle("active", b.dataset.type === t.type));
  fillCategories();
  if (!CATEGORIES[t.type].includes(t.category)) {
    categorySelect.innerHTML += `<option>${escapeHtml(t.category)}</option>`;
  }
  categorySelect.value = t.category;
  $("wallet").value = t.wallet;
  $("amount").value = Number(t.amount).toLocaleString("id-ID");
  $("date").value = t.date;
  $("note").value = t.note || "";
  $("txSubmit").textContent = "Simpan perubahan";
  $("txCancelEdit").hidden = false;
  $("formMsg").textContent = "Mode edit: ubah lalu pencet Simpan perubahan.";
  document.getElementById("txForm").scrollIntoView({ behavior: "smooth" });
}
$("txCancelEdit").addEventListener("click", () => {
  editingId = null;
  $("txSubmit").textContent = "Simpan catatan";
  $("txCancelEdit").hidden = true;
  $("amount").value = "";
  $("note").value = "";
  $("formMsg").textContent = "";
});

// ===== Mode gelap =====
if (localStorage.getItem("sakuku-dark") === "1") document.body.classList.add("dark");
$("darkBtn").addEventListener("click", () => {
  const on = document.body.classList.toggle("dark");
  localStorage.setItem("sakuku-dark", on ? "1" : "0");
  $("settingsMsg").textContent = on ? "Mode gelap nyala." : "Mode terang nyala.";
});

// ===== Backup dan pulihkan =====
$("backupBtn").addEventListener("click", () => {
  save();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)],
    { type: "application/json" }));
  a.download = "backup-sakuku-" + todayISO() + ".json";
  a.click();
  URL.revokeObjectURL(a.href);
  $("settingsMsg").textContent = "Backup terdownload. Simpan file itu baik-baik.";
});
$("restoreFile").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    if (!Array.isArray(parsed.transactions)) throw new Error("format salah");
    state = {
      transactions: parsed.transactions,
      budgets: parsed.budgets || {},
      debts: parsed.debts || [],
      goals: parsed.goals || [],
      bills: parsed.bills || [],
      wallets: Array.isArray(parsed.wallets) && parsed.wallets.length
        ? parsed.wallets : [...DEFAULT_WALLETS],
    };
    transactions = state.transactions;
    save();
    render();
    $("settingsMsg").textContent = "Backup berhasil dipulihkan.";
  } catch {
    $("settingsMsg").textContent = "File backup tidak terbaca. Pastikan file backup SakuKu.";
  }
  e.target.value = "";
});

// ===== Kunci PIN =====
$("pinForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const pin = $("pinInput").value.trim();
  if (!pin) {
    localStorage.removeItem("sakuku-pin");
    $("settingsMsg").textContent = "Kunci PIN dimatikan.";
  } else if (/^\d{4,6}$/.test(pin)) {
    localStorage.setItem("sakuku-pin", pin);
    $("settingsMsg").textContent = "Kunci PIN disimpan. Ingat PIN-nya ya.";
  } else {
    $("settingsMsg").textContent = "PIN harus 4 sampai 6 angka.";
    return;
  }
  $("pinInput").value = "";
});
if (localStorage.getItem("sakuku-pin")) $("pinLock").hidden = false;
$("pinUnlockForm").addEventListener("submit", (e) => {
  e.preventDefault();
  if ($("pinUnlock").value === localStorage.getItem("sakuku-pin")) {
    $("pinLock").hidden = true;
    $("pinUnlock").value = "";
    $("pinMsg").textContent = "";
  } else {
    $("pinMsg").textContent = "PIN salah, coba lagi.";
  }
});

// ===== Laporan tahunan =====
$("yearInput").value = new Date().getFullYear();
$("yearInput").addEventListener("change", renderAnnual);
function renderAnnual() {
  const year = String($("yearInput").value || new Date().getFullYear());
  const inYear = transactions.filter((t) => t.date.startsWith(year + "-"));
  const income = inYear.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const expense = inYear.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
  const perMonth = Array.from({ length: 12 }, (_, i) => {
    const m = year + "-" + String(i + 1).padStart(2, "0");
    return inYear.filter((t) => t.type === "expense" && monthOf(t.date) === m)
      .reduce((s, t) => s + t.amount, 0);
  });
  const maxIdx = perMonth.indexOf(Math.max(...perMonth));
  const monthName = new Date(year, maxIdx, 1).toLocaleDateString("id-ID", { month: "long" });
  $("annualReport").innerHTML =
    `<div class="annual-row"><span>Total pemasukan ${year}</span><strong>${rupiah(income)}</strong></div>` +
    `<div class="annual-row"><span>Total pengeluaran ${year}</span><strong>${rupiah(expense)}</strong></div>` +
    `<div class="annual-row"><span>Sisa ${year}</span><strong>${rupiah(income - expense)}</strong></div>` +
    (expense > 0
      ? `<div class="annual-row"><span>Bulan paling boros</span><strong>${monthName} · ${rupiah(perMonth[maxIdx])}</strong></div>`
      : `<div class="annual-row"><span>Belum ada pengeluaran tahun ${year}.</span></div>`);
}

// ===== Pengingat tagihan (notifikasi browser) =====
function checkBillNotifications() {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const now = new Date();
  const thisMonth = monthOf(todayISO());
  state.bills.forEach((b) => {
    if (b.lastPaidMonth === thisMonth) return;
    const diff = b.day - now.getDate();
    if (diff === 1 || diff === 0 || diff < 0) {
      const key = "sakuku-notif-" + b.id + "-" + thisMonth + "-" + now.getDate();
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, "1");
      const when = diff === 1 ? "besok" : diff === 0 ? "hari ini" : "sudah lewat";
      new Notification("SakuKu: tagihan " + b.name, {
        body: `${rupiah(b.amount)} jatuh tempo ${when} (tanggal ${b.day}).`,
      });
    }
  });
}
$("notifBtn").addEventListener("click", async () => {
  if (!("Notification" in window)) {
    $("settingsMsg").textContent = "Browser ini tidak mendukung notifikasi.";
    return;
  }
  const perm = await Notification.requestPermission();
  if (perm === "granted") {
    $("settingsMsg").textContent = "Pengingat tagihan nyala. Notifikasi muncul saat SakuKu dibuka menjelang jatuh tempo.";
    checkBillNotifications();
  } else {
    $("settingsMsg").textContent = "Izin notifikasi ditolak browser.";
  }
});
checkBillNotifications();

// ===== Foto struk dibaca AI =====
// Isi alamat server perantara setelah deploy Cloudflare Worker,
// contoh: "https://sakuku-api.namaakun.workers.dev"
// Kalau terisi, pengguna tidak perlu kunci API sendiri.
const STRUK_API_URL = "";
$("geminiKey").value = localStorage.getItem("sakuku-gemini-key") || "";
$("receiptBtn").addEventListener("click", async () => {
  const file = $("receiptFile").files[0];
  const key = $("geminiKey").value.trim();
  if (!file) { $("receiptMsg").textContent = "Pilih foto struknya dulu."; return; }
  if (!STRUK_API_URL && !key) { $("receiptMsg").textContent = "Isi kunci API Gemini dulu. Gratis di aistudio.google.com."; return; }
  if (key) localStorage.setItem("sakuku-gemini-key", key);
  $("receiptMsg").textContent = "AI lagi baca struknya...";
  try {
    const base64 = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1]);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    let parsed;
    if (STRUK_API_URL) {
      const resp = await fetch(STRUK_API_URL + "/struk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: base64, mime: file.type || "image/jpeg" }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.error || ("server " + resp.status));
      parsed = data;
    } else {
      const prompt = "Baca struk belanja ini. Balas HANYA JSON tanpa markdown: " +
        '{"total": angka total bayar dalam rupiah tanpa titik, ' +
        '"toko": "nama toko atau kosong", ' +
        '"kategori": "salah satu dari Makan, Transport, Belanja, Tagihan, Hiburan, Kesehatan, Lain-lain"}';
      const resp = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify({
            contents: [{ parts: [
              { text: prompt },
              { inline_data: { mime_type: file.type || "image/jpeg", data: base64 } },
            ] }],
          }),
        });
      if (!resp.ok) throw new Error("API " + resp.status);
      const data = await resp.json();
      const text = data.candidates[0].content.parts.map((p) => p.text || "").join("");
      parsed = JSON.parse(text.replace(/```json|```/g, "").trim());
    }
    currentType = "expense";
    document.querySelectorAll("#txForm .segmented button").forEach((b) =>
      b.classList.toggle("active", b.dataset.type === "expense"));
    fillCategories();
    if (CATEGORIES.expense.includes(parsed.kategori)) categorySelect.value = parsed.kategori;
    $("amount").value = Number(parsed.total).toLocaleString("id-ID");
    $("note").value = parsed.toko || "Struk belanja";
    $("receiptMsg").textContent = "Struk terbaca: " + rupiah(Number(parsed.total)) +
      ". Cek dulu, lalu pencet Simpan catatan.";
  } catch (err) {
    $("receiptMsg").textContent = "Struk gagal dibaca (" + err.message +
      "). Cek kunci API dan koneksi, atau isi manual saja.";
  }
});

render();
