/**
 * PayrollPro — Sistem Penggajian Karyawan
 * Vanilla JavaScript ES6+ | LocalStorage | PPh 21 TER (PMK 168/2023)
 * ========================================================================
 */

"use strict";

/* =========================================================
   1. KONSTANTA & KONFIGURASI
   ========================================================= */

const STORAGE_KEYS = {
  KARYAWAN: "payrollpro_karyawan",
  ABSENSI: "payrollpro_absensi",
  RIWAYAT: "payrollpro_riwayat",
  SETTINGS: "payrollpro_settings",
};

const POTONGAN_ALPA_DEFAULT = 100_000; // Rp per hari

/**
 * Tabel PTKP (Penghasilan Tidak Kena Pajak) Tahunan
 * Berdasarkan PMK 101/PMK.010/2016
 */
const PTKP = {
  TK0: 54_000_000,
  TK1: 58_500_000,
  TK2: 63_000_000,
  TK3: 67_500_000,
  K0: 58_500_000,
  K1: 63_000_000,
  K2: 67_500_000,
  K3: 72_000_000,
  KI0: 112_500_000,
};

const PTKP_LABEL = {
  TK0: "TK/0",
  TK1: "TK/1",
  TK2: "TK/2",
  TK3: "TK/3",
  K0: "K/0",
  K1: "K/1",
  K2: "K/2",
  K3: "K/3",
  KI0: "K/I/0",
};

/**
 * Tabel TER (Tarif Efektif Rata-Rata) Bulanan — PMK 168/2023
 * Format: { batasAtas, tarif: { TK0, TK1/K0, TK2/K1, TK3/K2, K3 } }
 * Nilai batasAtas dalam Rupiah (Infinity = tidak terbatas)
 *
 * Tabel TER digunakan sebagai berikut:
 *   PPh 21 bulanan = Gaji Bruto × Tarif TER (sesuai kategori PTKP)
 *
 * Sumber: Lampiran I PMK Nomor 168 Tahun 2023
 */
const TER_TABLE = [
  // { batasAtas, TK0,    K0TK1, K1TK2, K2TK3, K3 }  ← kolom per kategori PTKP
  { max: 5_400_000, rates: [0, 0, 0, 0, 0] },
  { max: 5_650_000, rates: [0.0025, 0, 0, 0, 0] },
  { max: 5_950_000, rates: [0.0025, 0, 0, 0, 0] },
  { max: 6_300_000, rates: [0.005, 0, 0, 0, 0] },
  { max: 6_750_000, rates: [0.005, 0.0025, 0, 0, 0] },
  { max: 7_500_000, rates: [0.0075, 0.005, 0, 0, 0] },
  { max: 8_550_000, rates: [0.01, 0.0075, 0.0025, 0, 0] },
  { max: 9_650_000, rates: [0.0125, 0.01, 0.0075, 0.0025, 0] },
  { max: 10_050_000, rates: [0.0125, 0.0125, 0.0075, 0.005, 0] },
  { max: 10_350_000, rates: [0.015, 0.0125, 0.01, 0.005, 0] },
  { max: 10_700_000, rates: [0.015, 0.015, 0.01, 0.0075, 0] },
  { max: 11_050_000, rates: [0.02, 0.015, 0.0125, 0.0075, 0.0025] },
  { max: 11_600_000, rates: [0.02, 0.015, 0.015, 0.01, 0.0025] },
  { max: 12_500_000, rates: [0.025, 0.0175, 0.0175, 0.0125, 0.0025] },
  { max: 13_750_000, rates: [0.025, 0.02, 0.02, 0.0125, 0.005] },
  { max: 15_100_000, rates: [0.03, 0.025, 0.025, 0.0175, 0.0075] },
  { max: 16_950_000, rates: [0.03, 0.025, 0.025, 0.02, 0.01] },
  { max: 19_750_000, rates: [0.035, 0.03, 0.03, 0.025, 0.0125] },
  { max: 24_150_000, rates: [0.04, 0.035, 0.035, 0.0275, 0.0175] },
  { max: 26_450_000, rates: [0.05, 0.04, 0.04, 0.03, 0.02] },
  { max: 28_000_000, rates: [0.05, 0.045, 0.04, 0.035, 0.025] },
  { max: 30_050_000, rates: [0.05, 0.045, 0.045, 0.035, 0.025] },
  { max: 32_400_000, rates: [0.06, 0.05, 0.05, 0.04, 0.025] },
  { max: 35_400_000, rates: [0.065, 0.055, 0.05, 0.045, 0.03] },
  { max: 39_100_000, rates: [0.07, 0.06, 0.055, 0.05, 0.035] },
  { max: 43_850_000, rates: [0.075, 0.065, 0.06, 0.055, 0.04] },
  { max: 47_800_000, rates: [0.0775, 0.07, 0.0625, 0.0575, 0.0425] },
  { max: 51_400_000, rates: [0.0825, 0.0725, 0.065, 0.06, 0.0525] },
  { max: 56_300_000, rates: [0.085, 0.075, 0.07, 0.065, 0.055] },
  { max: 62_200_000, rates: [0.0925, 0.08, 0.075, 0.07, 0.06] },
  { max: Infinity, rates: [0.34, 0.34, 0.34, 0.34, 0.34] },
];

/**
 * Pemetaan kode PTKP → kolom index di TER_TABLE.rates[]
 * Index 0: TK/0 | Index 1: TK/1 & K/0 | Index 2: TK/2 & K/1
 * Index 3: TK/3 & K/2 | Index 4: K/3
 */
const PTKP_TO_TER_COL = {
  TK0: 0,
  TK1: 1,
  TK2: 2,
  TK3: 3,
  K0: 1,
  K1: 2,
  K2: 3,
  K3: 4,
  KI0: 0, // WPOP kawin, istri bekerja — gabung hitung masing-masing (TK0 approach)
};

/* =========================================================
   2. UTILITAS UMUM
   ========================================================= */

/** Format angka ke Rupiah */
const formatRupiah = (angka) => {
  const num = Number(angka) || 0;
  return "Rp " + num.toLocaleString("id-ID");
};

/** Format persen */
const formatPersen = (decimal) => (decimal * 100).toFixed(2) + "%";

/** Generate UUID sederhana */
const generateId = () =>
  `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

/** Ambil data dari LocalStorage */
const getStorage = (key) => JSON.parse(localStorage.getItem(key) || "[]");

/** Simpan data ke LocalStorage */
const setStorage = (key, data) =>
  localStorage.setItem(key, JSON.stringify(data));

/** Generate periode bulan (format: "2025-01", "2025-02", ...) */
const generatePeriodes = (jumlah = 24) => {
  const periodes = [];
  const now = new Date();
  for (let i = 0; i < jumlah; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - 6 + i, 1);
    const val = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const lbl = d.toLocaleDateString("id-ID", {
      month: "long",
      year: "numeric",
    });
    periodes.push({ value: val, label: lbl });
  }
  return periodes;
};

/** Format periode "2025-01" → "Januari 2025" */
const formatPeriode = (str) => {
  if (!str) return "-";
  const [yr, mo] = str.split("-");
  const d = new Date(yr, parseInt(mo) - 1, 1);
  return d.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
};

/** Ambil periode aktif saat ini (bulan ini) */
const getPeriodeAktif = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
};

/* =========================================================
   3. KALKULATOR PPh 21 — METODE TER (PMK 168/2023)
   ========================================================= */

/**
 * Hitung PPh 21 bulanan menggunakan Tarif Efektif Rata-Rata (TER).
 *
 * Langkah-langkah:
 * 1. Tentukan kolom TER berdasarkan status PTKP karyawan.
 * 2. Cari baris TER yang sesuai dengan penghasilan bruto bulanan.
 * 3. Kalikan penghasilan bruto dengan tarif efektif yang ditemukan.
 *
 * Catatan: Metode TER (PMK 168/2023) menyederhanakan perhitungan bulanan
 * dengan langsung mengkalikan bruto × tarif efektif (tanpa hitung PKP dulu).
 * Rekonsiliasi tahunan dilakukan di SPT Tahunan karyawan.
 *
 * @param {number} gajiPokok     - Gaji pokok per bulan (Rp)
 * @param {number} tunjangan     - Total tunjangan per bulan (Rp)
 * @param {string} statusPTKP    - Kode PTKP (TK0, K1, dst.)
 * @returns {{ bruto, tarif, pph21Bulanan, pph21Tahunan, ptkpTahunan }}
 */
const hitungPPh21 = (gajiPokok, tunjangan, statusPTKP) => {
  const bruto = (Number(gajiPokok) || 0) + (Number(tunjangan) || 0);

  // Langkah 1: Tentukan kolom TER dari status PTKP
  const kolom = PTKP_TO_TER_COL[statusPTKP] ?? 0;

  // Langkah 2: Cari tarif TER sesuai bracket penghasilan bruto bulanan
  let tarif = 0;
  for (const baris of TER_TABLE) {
    if (bruto <= baris.max) {
      tarif = baris.rates[kolom];
      break;
    }
  }

  // Langkah 3: Hitung PPh 21 bulanan = Bruto × Tarif Efektif
  const pph21Bulanan = Math.round(bruto * tarif);
  const pph21Tahunan = pph21Bulanan * 12;
  const ptkpTahunan = PTKP[statusPTKP] ?? PTKP.TK0;

  return { bruto, tarif, pph21Bulanan, pph21Tahunan, ptkpTahunan };
};

/* =========================================================
   4. KALKULASI ABSENSI & GAJI BERSIH
   ========================================================= */

/**
 * Hitung potongan absensi berdasarkan jumlah hari alpa.
 * @param {number} alpa          - Jumlah hari alpa
 * @param {number} potonganPerHari - Potongan per hari alpa (default 100rb)
 * @returns {number} Total potongan dalam Rp
 */
const hitungPotonganAbsensi = (
  alpa,
  potonganPerHari = POTONGAN_ALPA_DEFAULT,
) => {
  return Math.max(0, alpa) * Math.max(0, potonganPerHari);
};

/**
 * Hitung gaji bersih (take-home pay) lengkap.
 * Formula: (GajiPokok + Tunjangan) - PotonganAbsensi - PPh21
 *
 * @param {Object} karyawan - Data karyawan
 * @param {Object} absensi  - Data absensi periode ini
 * @param {number} potonganAlpaPerHari - Nilai potongan per hari alpa
 * @returns {Object} Rincian perhitungan lengkap
 */
const hitungGajiBersih = (
  karyawan,
  absensi,
  potonganAlpaPerHari = POTONGAN_ALPA_DEFAULT,
) => {
  const gajiPokok = Number(karyawan.gajiPokok) || 0;
  const tunjangan = Number(karyawan.tunjangan) || 0;
  const alpa = Number(absensi?.alpa) || 0;

  const potAbsensi = hitungPotonganAbsensi(alpa, potonganAlpaPerHari);
  const pphData = hitungPPh21(gajiPokok, tunjangan, karyawan.ptkp);
  const bruto = pphData.bruto;
  const pph21 = pphData.pph21Bulanan;
  const takeHome = Math.max(0, bruto - potAbsensi - pph21);

  return {
    gajiPokok,
    tunjangan,
    bruto,
    alpa,
    potonganAlpa: potAbsensi,
    tarif: pphData.tarif,
    pph21Bulanan: pph21,
    pph21Tahunan: pphData.pph21Tahunan,
    ptkpTahunan: pphData.ptkpTahunan,
    takeHome,
  };
};

/* =========================================================
   5. STATE APLIKASI
   ========================================================= */

const App = {
  periodes: generatePeriodes(24),
  periodeAktif: getPeriodeAktif(),
  deleteTarget: null, // { type: 'karyawan'|'riwayat', id }
  editTarget: null, // id karyawan yang sedang diedit
};

/* =========================================================
   6. NAVIGASI & ROUTING
   ========================================================= */

const navigateTo = (page) => {
  // Update nav items
  document.querySelectorAll(".nav-item").forEach((el) => {
    el.classList.toggle("active", el.dataset.page === page);
  });

  // Update pages
  document.querySelectorAll(".page").forEach((el) => {
    el.classList.toggle("active", el.id === `page-${page}`);
  });

  // Update topbar title
  const labels = {
    dashboard: "Dashboard",
    karyawan: "Manajemen Karyawan",
    absensi: "Input Kehadiran",
    penggajian: "Proses Penggajian",
    riwayat: "Riwayat Gaji",
    pph21: "Simulasi PPh 21",
  };
  document.getElementById("pageTitle").textContent = labels[page] || page;

  // Render halaman terkait
  const renders = {
    dashboard: renderDashboard,
    karyawan: renderKaryawan,
    absensi: renderAbsensiPage,
    penggajian: renderPenggajian,
    riwayat: renderRiwayat,
    pph21: renderTerTable,
  };
  if (renders[page]) renders[page]();

  // Close mobile sidebar
  closeMobileSidebar();
};

/* =========================================================
   7. SIDEBAR LOGIC
   ========================================================= */

const initSidebar = () => {
  const sidebar = document.getElementById("sidebar");
  const main = document.getElementById("mainContent");
  const toggle = document.getElementById("sidebarToggle");
  const mobToggle = document.getElementById("mobileToggle");

  // Desktop collapse
  toggle.addEventListener("click", () => {
    sidebar.classList.toggle("collapsed");
    main.classList.toggle("expanded");
  });

  // Mobile open
  mobToggle.addEventListener("click", () => {
    sidebar.classList.add("mobile-open");
    getOrCreateOverlay().classList.add("active");
  });
};

const getOrCreateOverlay = () => {
  let overlay = document.querySelector(".sidebar-overlay");
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.className = "sidebar-overlay";
    overlay.addEventListener("click", closeMobileSidebar);
    document.body.appendChild(overlay);
  }
  return overlay;
};

const closeMobileSidebar = () => {
  document.getElementById("sidebar").classList.remove("mobile-open");
  const overlay = document.querySelector(".sidebar-overlay");
  if (overlay) overlay.classList.remove("active");
};

/* =========================================================
   8. MODAL SYSTEM
   ========================================================= */

const openModal = (id) => document.getElementById(id).classList.add("active");
const closeModal = (id) =>
  document.getElementById(id).classList.remove("active");

const initModals = () => {
  // Tutup modal saat klik overlay
  document.querySelectorAll(".modal-overlay").forEach((overlay) => {
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) closeModal(overlay.id);
    });
  });

  // Tombol tutup & batal
  document.querySelectorAll("[data-modal]").forEach((btn) => {
    btn.addEventListener("click", () => closeModal(btn.dataset.modal));
  });
};

/* =========================================================
   9. TOAST NOTIFICATION
   ========================================================= */

const showToast = (message, type = "success", duration = 3000) => {
  const container = document.getElementById("toastContainer");
  const icons = {
    success: "✓",
    error: "✕",
    info: "i",
  };

  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `<span style="font-weight:700">${icons[type]}</span> <span>${message}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.animation = "toastOut 300ms ease forwards";
    setTimeout(() => toast.remove(), 300);
  }, duration);
};

/* =========================================================
   10. PERIODE SELECTOR
   ========================================================= */

const initPeriodes = () => {
  const selects = ["activePeriod", "absensiPeriode", "penggajianPeriode"];
  const periodes = App.periodes;

  selects.forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = periodes
      .map(
        (p) =>
          `<option value="${p.value}" ${p.value === App.periodeAktif ? "selected" : ""}>${p.label}</option>`,
      )
      .join("");
  });

  // Riwayat filter
  const riwayatFilter = document.getElementById("riwayatFilterPeriode");
  if (riwayatFilter) {
    riwayatFilter.innerHTML =
      '<option value="">Semua Periode</option>' +
      periodes
        .map((p) => `<option value="${p.value}">${p.label}</option>`)
        .join("");
  }

  // Update periode aktif jika diubah
  document.getElementById("activePeriod").addEventListener("change", (e) => {
    App.periodeAktif = e.target.value;
    // Sync semua selector
    ["absensiPeriode", "penggajianPeriode"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = App.periodeAktif;
    });
    renderDashboard();
  });
};

/* =========================================================
   11. RENDER: DASHBOARD
   ========================================================= */

const renderDashboard = () => {
  const karyawanList = getStorage(STORAGE_KEYS.KARYAWAN);
  const absensiAll = getStorage(STORAGE_KEYS.ABSENSI);
  const riwayatAll = getStorage(STORAGE_KEYS.RIWAYAT);
  const periode = App.periodeAktif;

  // Stat: Total karyawan
  document.getElementById("statTotalKaryawan").textContent =
    karyawanList.length;

  // Stat: Total pengeluaran dari riwayat periode ini
  const riwayatPeriode = riwayatAll.filter((r) => r.periode === periode);
  const totalGaji = riwayatPeriode.reduce(
    (sum, r) => sum + (r.takeHome || 0),
    0,
  );
  document.getElementById("statTotalGaji").textContent =
    totalGaji > 0 ? formatRupiah(totalGaji) : "Rp 0";

  // Stat: Rata-rata kehadiran & total alpa
  const absensiPeriode = absensiAll.filter((a) => a.periode === periode);
  let totalHadir = 0,
    totalHariKerja = 0,
    totalAlpa = 0;
  absensiPeriode.forEach((a) => {
    totalHadir += Number(a.hadir) || 0;
    totalHariKerja += Number(a.hariKerja) || 0;
    totalAlpa += Number(a.alpa) || 0;
  });
  const pctKehadiran =
    totalHariKerja > 0
      ? ((totalHadir / totalHariKerja) * 100).toFixed(1) + "%"
      : "0%";
  document.getElementById("statKehadiran").textContent = pctKehadiran;
  document.getElementById("statAlpa").textContent = totalAlpa;

  // Tabel karyawan (5 teratas)
  const tbody = document.getElementById("dashboardKaryawanTable");
  if (karyawanList.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="4" class="empty-state">Belum ada karyawan</td></tr>';
  } else {
    tbody.innerHTML = karyawanList
      .slice(0, 5)
      .map(
        (k) => `
      <tr>
        <td>${k.nama}</td>
        <td>${k.jabatan}</td>
        <td><span class="badge badge-${k.status.toLowerCase()}">${k.status}</span></td>
        <td class="mono">${formatRupiah(k.gajiPokok)}</td>
      </tr>
    `,
      )
      .join("");
  }

  // Tabel absensi periode ini
  const tbodyAbs = document.getElementById("dashboardAbsensiTable");
  if (absensiPeriode.length === 0) {
    tbodyAbs.innerHTML =
      '<tr><td colspan="4" class="empty-state">Belum ada data absensi periode ini</td></tr>';
  } else {
    tbodyAbs.innerHTML = absensiPeriode
      .map((a) => {
        const k = karyawanList.find((k) => k.id === a.karyawanId);
        return `
        <tr>
          <td>${k?.nama || "-"}</td>
          <td>${a.hadir}</td>
          <td>${a.sakitIzin}</td>
          <td><span style="color:${a.alpa > 0 ? "var(--red-500)" : "var(--text-primary)"}; font-weight:${a.alpa > 0 ? "700" : "400"}">${a.alpa}</span></td>
        </tr>
      `;
      })
      .join("");
  }
};

/* =========================================================
   12. RENDER & CRUD: KARYAWAN
   ========================================================= */

const renderKaryawan = (filter = "") => {
  const list = getStorage(STORAGE_KEYS.KARYAWAN);
  const tbody = document.getElementById("karyawanTable");
  const lower = filter.toLowerCase();

  const filtered = list.filter(
    (k) =>
      k.nama.toLowerCase().includes(lower) ||
      k.jabatan.toLowerCase().includes(lower),
  );

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" class="empty-state">${
      filter
        ? "Tidak ada karyawan yang sesuai pencarian."
        : "Belum ada data karyawan."
    }</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered
    .map(
      (k, idx) => `
    <tr>
      <td>${idx + 1}</td>
      <td><strong>${k.nama}</strong></td>
      <td>${k.jabatan}</td>
      <td><span class="badge badge-${k.status.toLowerCase()}">${k.status}</span></td>
      <td><span class="badge badge-pending">${PTKP_LABEL[k.ptkp] || k.ptkp}</span></td>
      <td class="mono">${formatRupiah(k.gajiPokok)}</td>
      <td class="mono">${formatRupiah(k.tunjangan)}</td>
      <td>
        <div class="action-group">
          <button class="btn-icon btn-icon-edit" onclick="editKaryawan('${k.id}')" title="Edit">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
            </svg>
          </button>
          <button class="btn-icon btn-icon-delete" onclick="konfirmasiHapus('karyawan','${k.id}','${k.nama}')" title="Hapus">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
              <path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/>
            </svg>
          </button>
        </div>
      </td>
    </tr>
  `,
    )
    .join("");
};

const simpanKaryawan = () => {
  const nama = document.getElementById("inputNama").value.trim();
  const jabatan = document.getElementById("inputJabatan").value.trim();
  const status = document.getElementById("inputStatus").value;
  const ptkp = document.getElementById("inputPTKP").value;
  const gajiPokok = Number(document.getElementById("inputGajiPokok").value);
  const tunjangan =
    Number(document.getElementById("inputTunjangan").value) || 0;

  // Validasi
  if (!nama) return showToast("Nama karyawan wajib diisi!", "error");
  if (!jabatan) return showToast("Jabatan wajib diisi!", "error");
  if (gajiPokok <= 0)
    return showToast("Gaji pokok harus lebih dari 0!", "error");
  if (tunjangan < 0)
    return showToast("Tunjangan tidak boleh negatif!", "error");

  const list = getStorage(STORAGE_KEYS.KARYAWAN);

  if (App.editTarget) {
    // Mode edit
    const idx = list.findIndex((k) => k.id === App.editTarget);
    if (idx > -1) {
      list[idx] = {
        ...list[idx],
        nama,
        jabatan,
        status,
        ptkp,
        gajiPokok,
        tunjangan,
      };
      setStorage(STORAGE_KEYS.KARYAWAN, list);
      showToast(`Data ${nama} berhasil diperbarui.`);
    }
  } else {
    // Mode tambah
    list.push({
      id: generateId(),
      nama,
      jabatan,
      status,
      ptkp,
      gajiPokok,
      tunjangan,
    });
    setStorage(STORAGE_KEYS.KARYAWAN, list);
    showToast(`Karyawan ${nama} berhasil ditambahkan.`);
  }

  closeModal("modalKaryawan");
  App.editTarget = null;
  renderKaryawan();
};

const editKaryawan = (id) => {
  const list = getStorage(STORAGE_KEYS.KARYAWAN);
  const k = list.find((k) => k.id === id);
  if (!k) return;

  App.editTarget = id;
  document.getElementById("modalKaryawanTitle").textContent =
    "Edit Data Karyawan";
  document.getElementById("inputNama").value = k.nama;
  document.getElementById("inputJabatan").value = k.jabatan;
  document.getElementById("inputStatus").value = k.status;
  document.getElementById("inputPTKP").value = k.ptkp;
  document.getElementById("inputGajiPokok").value = k.gajiPokok;
  document.getElementById("inputTunjangan").value = k.tunjangan;
  openModal("modalKaryawan");
};

const hapusKaryawan = (id) => {
  let list = getStorage(STORAGE_KEYS.KARYAWAN);
  list = list.filter((k) => k.id !== id);
  setStorage(STORAGE_KEYS.KARYAWAN, list);

  // Hapus absensi terkait
  let absensi = getStorage(STORAGE_KEYS.ABSENSI);
  absensi = absensi.filter((a) => a.karyawanId !== id);
  setStorage(STORAGE_KEYS.ABSENSI, absensi);

  showToast("Karyawan berhasil dihapus.", "info");
  renderKaryawan();
  renderDashboard();
};

/* =========================================================
   13. RENDER & CRUD: ABSENSI
   ========================================================= */

const renderAbsensiPage = () => {
  const periode =
    document.getElementById("absensiPeriode")?.value || App.periodeAktif;
  const karyawanList = getStorage(STORAGE_KEYS.KARYAWAN);
  const absensiAll = getStorage(STORAGE_KEYS.ABSENSI);
  const tbody = document.getElementById("absensiTable");
  const potongan =
    Number(document.getElementById("potonganAlpa")?.value) ||
    POTONGAN_ALPA_DEFAULT;

  if (karyawanList.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="7" class="empty-state">Tambah karyawan terlebih dahulu di menu Karyawan.</td></tr>';
    return;
  }

  tbody.innerHTML = karyawanList
    .map((k) => {
      const abs = absensiAll.find(
        (a) => a.karyawanId === k.id && a.periode === periode,
      );
      const alpa = Number(abs?.alpa) || 0;
      const pot = hitungPotonganAbsensi(alpa, potongan);

      return `
      <tr>
        <td><strong>${k.nama}</strong><br><small style="color:var(--text-muted)">${k.jabatan}</small></td>
        <td>${abs?.hariKerja ?? "-"}</td>
        <td>${abs?.hadir ?? "-"}</td>
        <td>${abs?.sakitIzin ?? "-"}</td>
        <td>
          <span style="color:${alpa > 0 ? "var(--red-500)" : "inherit"}; font-weight:${alpa > 0 ? "700" : "400"}">
            ${abs?.alpa ?? "-"}
          </span>
        </td>
        <td class="mono" style="color:${pot > 0 ? "var(--red-500)" : "inherit"}">
          ${abs ? formatRupiah(pot) : "-"}
        </td>
        <td>
          <button class="btn btn-sm ${abs ? "btn-outline" : "btn-primary"}"
            onclick="openAbsensiModal('${k.id}','${periode}')">
            ${abs ? "Edit" : "Input"}
          </button>
        </td>
      </tr>
    `;
    })
    .join("");
};

const openAbsensiModal = (karyawanId, periode) => {
  const karyawanList = getStorage(STORAGE_KEYS.KARYAWAN);
  const absensiAll = getStorage(STORAGE_KEYS.ABSENSI);
  const k = karyawanList.find((k) => k.id === karyawanId);
  const abs = absensiAll.find(
    (a) => a.karyawanId === karyawanId && a.periode === periode,
  );

  if (!k) return;

  document.getElementById("absensiKaryawanId").value = karyawanId;
  document.getElementById("absensiEmployeeInfo").innerHTML =
    `<strong>${k.nama}</strong> — ${k.jabatan} | Periode: ${formatPeriode(periode)}`;

  document.getElementById("inputHariKerja").value = abs?.hariKerja || 22;
  document.getElementById("inputHadir").value = abs?.hadir || "";
  document.getElementById("inputSakitIzin").value = abs?.sakitIzin || 0;
  document.getElementById("inputAlpa").value = abs?.alpa || 0;

  updateAbsensiPreview();
  openModal("modalAbsensi");
};

const updateAbsensiPreview = () => {
  const hariKerja =
    Number(document.getElementById("inputHariKerja").value) || 0;
  const hadir = Number(document.getElementById("inputHadir").value) || 0;
  const sakitIzin =
    Number(document.getElementById("inputSakitIzin").value) || 0;
  const alpa = Number(document.getElementById("inputAlpa").value) || 0;
  const potongan =
    Number(document.getElementById("potonganAlpa")?.value) ||
    POTONGAN_ALPA_DEFAULT;
  const total = hadir + sakitIzin + alpa;
  const pot = hitungPotonganAbsensi(alpa, potongan);

  document.getElementById("absensiPreview").innerHTML = `
    <p>Total hari tercatat: <span>${total} / ${hariKerja} hari</span></p>
    <p>Potongan Alpa: <strong>${alpa} hari × ${formatRupiah(potongan)} = ${formatRupiah(pot)}</strong></p>
  `;
};

const simpanAbsensi = () => {
  const karyawanId = document.getElementById("absensiKaryawanId").value;
  const periode =
    document.getElementById("absensiPeriode")?.value || App.periodeAktif;
  const hariKerja = Number(document.getElementById("inputHariKerja").value);
  const hadir = Number(document.getElementById("inputHadir").value);
  const sakitIzin =
    Number(document.getElementById("inputSakitIzin").value) || 0;
  const alpa = Number(document.getElementById("inputAlpa").value) || 0;

  // Validasi
  if (!hariKerja || hariKerja <= 0)
    return showToast("Hari kerja harus diisi!", "error");
  if (hadir < 0) return showToast("Jumlah hadir tidak boleh negatif!", "error");
  if (sakitIzin < 0 || alpa < 0)
    return showToast("Sakit/izin dan alpa tidak boleh negatif!", "error");
  if (hadir + sakitIzin + alpa > hariKerja)
    return showToast("Total kehadiran + alpa melebihi hari kerja!", "error");

  let absensiAll = getStorage(STORAGE_KEYS.ABSENSI);
  const idx = absensiAll.findIndex(
    (a) => a.karyawanId === karyawanId && a.periode === periode,
  );
  const data = {
    karyawanId,
    periode,
    hariKerja,
    hadir,
    sakitIzin,
    alpa,
    updatedAt: Date.now(),
  };

  if (idx > -1) {
    absensiAll[idx] = data;
  } else {
    absensiAll.push(data);
  }

  setStorage(STORAGE_KEYS.ABSENSI, absensiAll);
  showToast("Data kehadiran berhasil disimpan.");
  closeModal("modalAbsensi");
  renderAbsensiPage();
};

/* =========================================================
   14. RENDER & PROSES: PENGGAJIAN
   ========================================================= */

const renderPenggajian = () => {
  const periode =
    document.getElementById("penggajianPeriode")?.value || App.periodeAktif;
  const karyawanList = getStorage(STORAGE_KEYS.KARYAWAN);
  const absensiAll = getStorage(STORAGE_KEYS.ABSENSI);
  const riwayatAll = getStorage(STORAGE_KEYS.RIWAYAT);
  const tbody = document.getElementById("penggajianBody");
  const potongan = POTONGAN_ALPA_DEFAULT;

  if (karyawanList.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="9" class="empty-state">Belum ada data karyawan.</td></tr>';
    return;
  }

  tbody.innerHTML = karyawanList
    .map((k) => {
      const abs = absensiAll.find(
        (a) => a.karyawanId === k.id && a.periode === periode,
      );
      const riwayat = riwayatAll.find(
        (r) => r.karyawanId === k.id && r.periode === periode,
      );
      const calc = hitungGajiBersih(k, abs, potongan);
      const sudahProses = !!riwayat;

      return `
      <tr>
        <td><strong>${k.nama}</strong></td>
        <td class="mono">${formatRupiah(calc.gajiPokok)}</td>
        <td class="mono">${formatRupiah(calc.tunjangan)}</td>
        <td class="mono"><strong>${formatRupiah(calc.bruto)}</strong></td>
        <td class="mono" style="color:var(--red-500)">-${formatRupiah(calc.potonganAlpa)}</td>
        <td class="mono" style="color:var(--red-500)">-${formatRupiah(calc.pph21Bulanan)}</td>
        <td class="mono"><strong style="color:var(--emerald-600)">${formatRupiah(calc.takeHome)}</strong></td>
        <td>
          <span class="${sudahProses ? "status-processed" : "status-pending"}">
            ${sudahProses ? "✓ Diproses" : "⏳ Pending"}
          </span>
        </td>
        <td>
          <div class="action-group">
            <button class="btn-icon btn-icon-view" title="Lihat Slip"
              onclick="lihatSlip('${k.id}','${periode}')">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                <circle cx="12" cy="12" r="3"/>
              </svg>
            </button>
            ${
              !sudahProses
                ? `
            <button class="btn btn-sm btn-success" onclick="prosesGajiSatu('${k.id}','${periode}')">Proses</button>
            `
                : ""
            }
          </div>
        </td>
      </tr>
    `;
    })
    .join("");
};

const hitungSemuaGaji = () => {
  const periode =
    document.getElementById("penggajianPeriode")?.value || App.periodeAktif;
  const karyawanList = getStorage(STORAGE_KEYS.KARYAWAN);
  const absensiAll = getStorage(STORAGE_KEYS.ABSENSI);
  let riwayatAll = getStorage(STORAGE_KEYS.RIWAYAT);

  if (karyawanList.length === 0)
    return showToast("Belum ada data karyawan!", "error");

  let diproses = 0;
  karyawanList.forEach((k) => {
    const abs = absensiAll.find(
      (a) => a.karyawanId === k.id && a.periode === periode,
    );
    const calc = hitungGajiBersih(k, abs, POTONGAN_ALPA_DEFAULT);
    const existing = riwayatAll.findIndex(
      (r) => r.karyawanId === k.id && r.periode === periode,
    );

    const entry = {
      id: generateId(),
      karyawanId: k.id,
      nama: k.nama,
      jabatan: k.jabatan,
      ptkp: k.ptkp,
      periode,
      ...calc,
      prosesAt: Date.now(),
    };

    if (existing > -1) {
      riwayatAll[existing] = { ...riwayatAll[existing], ...entry };
    } else {
      riwayatAll.push(entry);
      diproses++;
    }
  });

  setStorage(STORAGE_KEYS.RIWAYAT, riwayatAll);
  showToast(`Penggajian selesai. ${diproses} baru diproses.`);
  renderPenggajian();
  renderDashboard();
};

const prosesGajiSatu = (karyawanId, periode) => {
  const karyawanList = getStorage(STORAGE_KEYS.KARYAWAN);
  const absensiAll = getStorage(STORAGE_KEYS.ABSENSI);
  let riwayatAll = getStorage(STORAGE_KEYS.RIWAYAT);

  const k = karyawanList.find((k) => k.id === karyawanId);
  const abs = absensiAll.find(
    (a) => a.karyawanId === karyawanId && a.periode === periode,
  );
  if (!k) return;

  const calc = hitungGajiBersih(k, abs, POTONGAN_ALPA_DEFAULT);
  const entry = {
    id: generateId(),
    karyawanId: k.id,
    nama: k.nama,
    jabatan: k.jabatan,
    ptkp: k.ptkp,
    periode,
    ...calc,
    prosesAt: Date.now(),
  };

  const idx = riwayatAll.findIndex(
    (r) => r.karyawanId === karyawanId && r.periode === periode,
  );
  if (idx > -1) {
    riwayatAll[idx] = entry;
  } else {
    riwayatAll.push(entry);
  }

  setStorage(STORAGE_KEYS.RIWAYAT, riwayatAll);
  showToast(`Gaji ${k.nama} berhasil diproses.`);
  renderPenggajian();
  renderDashboard();
};

/* =========================================================
   15. SLIP GAJI
   ========================================================= */

const lihatSlip = (karyawanId, periode) => {
  const karyawanList = getStorage(STORAGE_KEYS.KARYAWAN);
  const absensiAll = getStorage(STORAGE_KEYS.ABSENSI);

  const k = karyawanList.find((k) => k.id === karyawanId);
  const abs = absensiAll.find(
    (a) => a.karyawanId === karyawanId && a.periode === periode,
  );
  if (!k) return;

  const calc = hitungGajiBersih(k, abs, POTONGAN_ALPA_DEFAULT);
  const tglNow = new Date().toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  document.getElementById("slipGajiContent").innerHTML = `
    <div class="slip-gaji" id="printSlip">
      <div class="slip-header">
        <div class="slip-company">
          <h2>PayrollPro</h2>
          <p>Sistem Penggajian Karyawan</p>
        </div>
        <div class="slip-badge-period">${formatPeriode(periode)}</div>
      </div>

      <div class="slip-employee-info">
        <div class="slip-info-row">
          <span class="slip-info-label">Nama Karyawan</span>
          <span class="slip-info-value">${k.nama}</span>
        </div>
        <div class="slip-info-row">
          <span class="slip-info-label">Jabatan</span>
          <span class="slip-info-value">${k.jabatan}</span>
        </div>
        <div class="slip-info-row">
          <span class="slip-info-label">Status</span>
          <span class="slip-info-value">${k.status}</span>
        </div>
        <div class="slip-info-row">
          <span class="slip-info-label">Status PTKP</span>
          <span class="slip-info-value">${PTKP_LABEL[k.ptkp] || k.ptkp}</span>
        </div>
        <div class="slip-info-row">
          <span class="slip-info-label">Kehadiran</span>
          <span class="slip-info-value">${abs ? `${abs.hadir} / ${abs.hariKerja} hari` : "Belum diinput"}</span>
        </div>
        <div class="slip-info-row">
          <span class="slip-info-label">Tanggal Cetak</span>
          <span class="slip-info-value">${tglNow}</span>
        </div>
      </div>

      <div class="slip-section">
        <div class="slip-section-title">Penghasilan</div>
        <div class="slip-row">
          <span>Gaji Pokok</span>
          <span class="slip-amount">${formatRupiah(calc.gajiPokok)}</span>
        </div>
        <div class="slip-row">
          <span>Tunjangan</span>
          <span class="slip-amount">${formatRupiah(calc.tunjangan)}</span>
        </div>
        <div class="slip-row" style="font-weight:600; border-top: 1px solid var(--border-dark); margin-top: 4px; padding-top: 10px;">
          <span>Gaji Bruto</span>
          <span class="slip-amount">${formatRupiah(calc.bruto)}</span>
        </div>
      </div>

      <div class="slip-section">
        <div class="slip-section-title">Potongan</div>
        <div class="slip-row slip-deduction">
          <span>Potongan Alpa (${abs?.alpa || 0} hari)</span>
          <span class="slip-amount">- ${formatRupiah(calc.potonganAlpa)}</span>
        </div>
        <div class="slip-row slip-deduction">
          <span>PPh 21 / bulan (TER ${formatPersen(calc.tarif)})</span>
          <span class="slip-amount">- ${formatRupiah(calc.pph21Bulanan)}</span>
        </div>
      </div>

      <div class="slip-row slip-total">
        <span>TAKE-HOME PAY</span>
        <span class="slip-amount">${formatRupiah(calc.takeHome)}</span>
      </div>

      <div class="slip-footer">
        <div>
          <p style="font-size: 0.78rem; color: var(--text-muted);">
            Slip gaji ini digenerate secara otomatis oleh sistem PayrollPro.<br>
            PPh 21 dihitung menggunakan metode TER (PMK 168/2023).
          </p>
        </div>
        <div class="slip-signature">
          <div class="slip-signature-line"></div>
          <p><strong>HRD / Payroll Officer</strong></p>
        </div>
      </div>
    </div>
  `;

  openModal("modalSlip");
};

/* =========================================================
   16. RENDER: RIWAYAT GAJI
   ========================================================= */

const renderRiwayat = () => {
  const filterPeriode =
    document.getElementById("riwayatFilterPeriode")?.value || "";
  let riwayatAll = getStorage(STORAGE_KEYS.RIWAYAT);
  const tbody = document.getElementById("riwayatTable");

  if (filterPeriode) {
    riwayatAll = riwayatAll.filter((r) => r.periode === filterPeriode);
  }

  // Urutkan terbaru dulu
  riwayatAll.sort((a, b) => b.prosesAt - a.prosesAt);

  if (riwayatAll.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="8" class="empty-state">Belum ada riwayat penggajian.</td></tr>';
    return;
  }

  tbody.innerHTML = riwayatAll
    .map((r) => {
      const tgl = new Date(r.prosesAt).toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
      return `
      <tr>
        <td>${formatPeriode(r.periode)}</td>
        <td><strong>${r.nama}</strong></td>
        <td>${r.jabatan}</td>
        <td class="mono">${formatRupiah(r.bruto)}</td>
        <td class="mono" style="color:var(--red-500)">- ${formatRupiah(r.pph21Bulanan)}</td>
        <td class="mono"><strong style="color:var(--emerald-600)">${formatRupiah(r.takeHome)}</strong></td>
        <td style="font-size:.8rem; color:var(--text-muted)">${tgl}</td>
        <td>
          <button class="btn-icon btn-icon-view" title="Lihat Slip"
            onclick="lihatSlip('${r.karyawanId}','${r.periode}')">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
              <circle cx="12" cy="12" r="3"/>
            </svg>
          </button>
        </td>
      </tr>
    `;
    })
    .join("");
};

/* Export CSV Riwayat */
const exportRiwayatCSV = () => {
  const riwayatAll = getStorage(STORAGE_KEYS.RIWAYAT);
  if (riwayatAll.length === 0)
    return showToast("Tidak ada data untuk diekspor!", "error");

  const headers = [
    "Periode",
    "Nama",
    "Jabatan",
    "Gaji Pokok",
    "Tunjangan",
    "Bruto",
    "Potongan Alpa",
    "PPh 21",
    "Take-Home Pay",
    "Tgl Proses",
  ];
  const rows = riwayatAll.map((r) => [
    formatPeriode(r.periode),
    r.nama,
    r.jabatan,
    r.gajiPokok,
    r.tunjangan,
    r.bruto,
    r.potonganAlpa,
    r.pph21Bulanan,
    r.takeHome,
    new Date(r.prosesAt).toLocaleDateString("id-ID"),
  ]);

  const csv = [headers, ...rows]
    .map((r) => r.map((v) => `"${v}"`).join(","))
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `riwayat_gaji_${Date.now()}.csv`;
  link.click();
  URL.revokeObjectURL(url);
  showToast("File CSV berhasil diunduh!");
};

/* =========================================================
   17. SIMULASI PPh 21 & TABEL TER
   ========================================================= */

const simulasiPPh21 = () => {
  const gajiPokok = Number(document.getElementById("simGajiPokok").value) || 0;
  const tunjangan = Number(document.getElementById("simTunjangan").value) || 0;
  const ptkp = document.getElementById("simPTKP").value;

  if (gajiPokok <= 0)
    return showToast("Masukkan gaji pokok yang valid!", "error");

  const result = hitungPPh21(gajiPokok, tunjangan, ptkp);
  const takHome = Math.max(0, result.bruto - result.pph21Bulanan);

  document.getElementById("pphSimResult").innerHTML = `
    <div class="pph-result-item">
      <span class="pph-result-label">Gaji Pokok</span>
      <span class="pph-result-val">${formatRupiah(gajiPokok)}</span>
    </div>
    <div class="pph-result-item">
      <span class="pph-result-label">Total Tunjangan</span>
      <span class="pph-result-val">${formatRupiah(tunjangan)}</span>
    </div>
    <div class="pph-result-item" style="font-weight:600; border-top:2px solid var(--border-dark); padding-top:10px; margin-top:4px;">
      <span class="pph-result-label">Gaji Bruto / Bulan</span>
      <span class="pph-result-val">${formatRupiah(result.bruto)}</span>
    </div>
    <div class="pph-result-item">
      <span class="pph-result-label">PTKP Tahunan (${PTKP_LABEL[ptkp]})</span>
      <span class="pph-result-val">${formatRupiah(result.ptkpTahunan)}</span>
    </div>
    <div class="pph-result-item">
      <span class="pph-result-label">Tarif TER Efektif</span>
      <span class="pph-result-val">${formatPersen(result.tarif)}</span>
    </div>
    <div class="pph-result-item">
      <span class="pph-result-label">PPh 21 / Bulan</span>
      <span class="pph-result-val negative">- ${formatRupiah(result.pph21Bulanan)}</span>
    </div>
    <div class="pph-result-item">
      <span class="pph-result-label">PPh 21 / Tahun (estimasi)</span>
      <span class="pph-result-val negative">- ${formatRupiah(result.pph21Tahunan)}</span>
    </div>
    <div class="pph-result-item highlight">
      <span class="pph-result-label">Estimasi Take-Home Pay</span>
      <span class="pph-result-val">${formatRupiah(takHome)}</span>
    </div>
    <p style="font-size:.75rem; color:var(--text-muted); margin-top:1rem; line-height:1.5;">
      * Simulasi menggunakan metode TER (PMK 168/2023). Tidak termasuk potongan absensi.
      Angka PPh 21 final ditentukan dalam SPT Tahunan karyawan.
    </p>
  `;
};

const renderTerTable = () => {
  const tbody = document.getElementById("terTableBody");
  if (!tbody || tbody.innerHTML.trim()) return; // sudah dirender

  // Tampilkan baris representatif (setiap 5 baris untuk ringkas)
  const displayed = TER_TABLE.filter(
    (_, i) => i % 2 === 0 || i === TER_TABLE.length - 1,
  );

  tbody.innerHTML = displayed
    .map((row, i) => {
      const prev = i > 0 ? displayed[i - 1].max : 0;
      const low = prev > 0 ? formatRupiah(prev + 1) : "Rp 0";
      const high = row.max === Infinity ? "Ke atas" : formatRupiah(row.max);
      const range = `${low} s/d ${high}`;

      return `
      <tr>
        <td style="font-size:.82rem">${range}</td>
        ${row.rates.map((r) => `<td class="ter-rate">${r === 0 ? "0%" : formatPersen(r)}</td>`).join("")}
      </tr>
    `;
    })
    .join("");
};

/* =========================================================
   18. KONFIRMASI HAPUS
   ========================================================= */

const konfirmasiHapus = (type, id, nama) => {
  App.deleteTarget = { type, id };
  document.getElementById("konfirmasiText").textContent =
    `Yakin ingin menghapus "${nama}"? Semua data absensi terkait juga akan dihapus.`;
  openModal("modalKonfirmasi");
};

/* =========================================================
   19. TOPBAR DATE
   ========================================================= */

const updateTopbarDate = () => {
  const now = new Date();
  const label = now.toLocaleDateString("id-ID", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const el = document.getElementById("topbarDate");
  if (el) el.textContent = label;
};

/* =========================================================
   20. EVENT LISTENERS — INISIALISASI
   ========================================================= */

const initEventListeners = () => {
  /* ─── NAV ─────────────────────────────────────────────── */
  document.querySelectorAll(".nav-item[data-page]").forEach((item) => {
    item.addEventListener("click", (e) => {
      e.preventDefault();
      navigateTo(item.dataset.page);
    });
  });

  /* ─── KARYAWAN ─────────────────────────────────────────── */
  document.getElementById("btnTambahKaryawan").addEventListener("click", () => {
    App.editTarget = null;
    document.getElementById("modalKaryawanTitle").textContent =
      "Tambah Karyawan Baru";
    ["inputNama", "inputJabatan", "inputGajiPokok"].forEach((id) => {
      document.getElementById(id).value = "";
    });
    document.getElementById("inputTunjangan").value = "0";
    document.getElementById("inputStatus").value = "Tetap";
    document.getElementById("inputPTKP").value = "TK0";
    openModal("modalKaryawan");
  });

  document
    .getElementById("btnSimpanKaryawan")
    .addEventListener("click", simpanKaryawan);

  document.getElementById("searchKaryawan").addEventListener("input", (e) => {
    renderKaryawan(e.target.value);
  });

  /* ─── ABSENSI ──────────────────────────────────────────── */
  document
    .getElementById("btnSimpanAbsensi")
    .addEventListener("click", simpanAbsensi);

  ["inputHariKerja", "inputHadir", "inputSakitIzin", "inputAlpa"].forEach(
    (id) => {
      document
        .getElementById(id)
        .addEventListener("input", updateAbsensiPreview);
    },
  );

  document
    .getElementById("absensiPeriode")
    .addEventListener("change", renderAbsensiPage);

  /* ─── PENGGAJIAN ───────────────────────────────────────── */
  document
    .getElementById("btnHitungSemua")
    .addEventListener("click", hitungSemuaGaji);
  document
    .getElementById("penggajianPeriode")
    .addEventListener("change", renderPenggajian);

  /* ─── SLIP GAJI CETAK ──────────────────────────────────── */
  document
    .getElementById("btnCetakSlip")
    .addEventListener("click", () => window.print());

  /* ─── RIWAYAT ──────────────────────────────────────────── */
  document
    .getElementById("riwayatFilterPeriode")
    .addEventListener("change", renderRiwayat);
  document
    .getElementById("btnExportRiwayat")
    .addEventListener("click", exportRiwayatCSV);

  /* ─── PPH21 SIMULASI ───────────────────────────────────── */
  document
    .getElementById("btnSimulasi")
    .addEventListener("click", simulasiPPh21);

  /* ─── KONFIRMASI HAPUS ─────────────────────────────────── */
  document
    .getElementById("btnKonfirmasiHapus")
    .addEventListener("click", () => {
      if (!App.deleteTarget) return;
      const { type, id } = App.deleteTarget;
      if (type === "karyawan") hapusKaryawan(id);
      closeModal("modalKonfirmasi");
      App.deleteTarget = null;
    });
};

/* =========================================================
   21. SEED DATA (Contoh Awal)
   ========================================================= */

const seedDataContoh = () => {
  if (getStorage(STORAGE_KEYS.KARYAWAN).length > 0) return;

  const contohKaryawan = [
    {
      id: generateId(),
      nama: "Budi Santoso",
      jabatan: "Senior Developer",
      status: "Tetap",
      ptkp: "K1",
      gajiPokok: 12_000_000,
      tunjangan: 3_000_000,
    },
    {
      id: generateId(),
      nama: "Siti Rahayu",
      jabatan: "UI/UX Designer",
      status: "Tetap",
      ptkp: "TK0",
      gajiPokok: 9_500_000,
      tunjangan: 1_500_000,
    },
    {
      id: generateId(),
      nama: "Ahmad Fauzi",
      jabatan: "Project Manager",
      status: "Tetap",
      ptkp: "K2",
      gajiPokok: 18_000_000,
      tunjangan: 5_000_000,
    },
    {
      id: generateId(),
      nama: "Dewi Kusuma",
      jabatan: "HR Specialist",
      status: "Tetap",
      ptkp: "K0",
      gajiPokok: 8_500_000,
      tunjangan: 1_000_000,
    },
    {
      id: generateId(),
      nama: "Rizki Pratama",
      jabatan: "Junior Developer",
      status: "Kontrak",
      ptkp: "TK0",
      gajiPokok: 6_500_000,
      tunjangan: 500_000,
    },
    {
      id: generateId(),
      nama: "Indah Permata",
      jabatan: "Content Strategist",
      status: "Kontrak",
      ptkp: "TK1",
      gajiPokok: 7_000_000,
      tunjangan: 750_000,
    },
  ];

  setStorage(STORAGE_KEYS.KARYAWAN, contohKaryawan);

  // Seed absensi periode ini
  const periode = getPeriodeAktif();
  const absensiContoh = contohKaryawan.map((k, i) => ({
    karyawanId: k.id,
    periode,
    hariKerja: 22,
    hadir: 22 - (i % 3),
    sakitIzin: i % 3 === 0 ? 1 : 0,
    alpa: i === 4 ? 2 : 0,
    updatedAt: Date.now(),
  }));

  setStorage(STORAGE_KEYS.ABSENSI, absensiContoh);
};

/* =========================================================
   22. ENTRY POINT — DOMContentLoaded
   ========================================================= */

document.addEventListener("DOMContentLoaded", () => {
  seedDataContoh();
  updateTopbarDate();
  initSidebar();
  initModals();
  initPeriodes();
  initEventListeners();
  renderDashboard();

  // Update waktu setiap menit
  setInterval(updateTopbarDate, 60_000);
});
