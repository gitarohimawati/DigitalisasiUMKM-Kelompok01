// Ubah ke URL backend hosting saat sudah di-deploy
const API = 'http://127.0.0.1:8000/api';

const TOKEN_KEY = 'bolabola_token';
const USER_KEY = 'bolabola_user';
const IDB_NAME = 'bolabola_umkm_db';
const IDB_VERSION = 1;
const IDB_STORE = 'antrean_penjualan';

let metodeBayar = 'tunai';
let serverItems = [];
let syncing = false;
let alertTimer = null;

// Elemen DOM
const elApiUrl = document.getElementById('api-url-display');
const elStatusKoneksi = document.getElementById('status-koneksi');
const elHeaderSubtitle = document.getElementById('header-subtitle');
const elBtnLogout = document.getElementById('btn-logout');
const elAlert = document.getElementById('alert-box');
const elViewLogin = document.getElementById('view-login');
const elViewApp = document.getElementById('view-app');
const elFormLogin = document.getElementById('form-login');
const elBtnLogin = document.getElementById('btn-login');
const elFormPenjualan = document.getElementById('form-penjualan');
const elInputJumlah = document.getElementById('input-jumlah');
const elBtnSimpan = document.getElementById('btn-simpan');
const elBtnRefresh = document.getElementById('btn-refresh');
const elBtnSync = document.getElementById('btn-sync');
const elQueueBanner = document.getElementById('offline-queue-banner');
const elQueueCount = document.getElementById('queue-count');
const elKpiTerjual = document.getElementById('kpi-terjual');
const elKpiTransaksi = document.getElementById('kpi-transaksi');
const elKpiPendapatan = document.getElementById('kpi-pendapatan');
const elTanggal = document.getElementById('tanggal-hari-ini');
const elRiwayatList = document.getElementById('riwayat-list');
const quickButtons = document.querySelectorAll('.btn-quick');
const payButtons = document.querySelectorAll('.btn-pay');

elApiUrl.textContent = API;

// --- Utilitas ---
function formatRupiah(nominal) {
  return 'Rp' + Number(nominal || 0).toLocaleString('id-ID');
}

function generateUuid() {
  if (window.crypto && typeof window.crypto.randomUUID === 'function') {
    return window.crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function showAlert(message, type = 'success') {
  elAlert.textContent = message;
  elAlert.className = `alert alert-${type}`;
  if (alertTimer) clearTimeout(alertTimer);
  alertTimer = setTimeout(() => {
    elAlert.classList.add('hidden');
  }, 5000);
}

function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

function getUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
  } catch {
    return null;
  }
}

function saveSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

function updateNetworkBadge() {
  if (navigator.onLine) {
    elStatusKoneksi.textContent = 'Online';
    elStatusKoneksi.className = 'badge badge-online';
  } else {
    elStatusKoneksi.textContent = 'Offline';
    elStatusKoneksi.className = 'badge badge-offline';
  }
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = String(str ?? '');
  return div.innerHTML;
}

function formatJamWib(isoString) {
  if (!isoString) return '-';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleTimeString('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
  }) + ' WIB';
}

// --- IndexedDB (Antrean Offline Penjualan) ---
function openQueueDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: 'client_uuid' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function addQueueItem(item) {
  const db = await openQueueDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function getQueueItems() {
  const db = await openQueueDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readonly');
    const req = tx.objectStore(IDB_STORE).getAll();
    req.onsuccess = () => {
      const list = req.result || [];
      list.sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
      resolve(list);
    };
    req.onerror = () => reject(req.error);
  });
}

async function deleteQueueItem(clientUuid) {
  const db = await openQueueDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).delete(clientUuid);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// --- API Helper ---
async function apiFetch(path, options = {}) {
  const headers = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  const token = getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API}${path}`, {
    ...options,
    headers,
  });

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (response.status === 401 && path !== '/login') {
    clearSession();
    renderView();
    showAlert('Sesi berakhir. Silakan login kembali.', 'error');
    const err = new Error('Unauthorized');
    err.status = 401;
    throw err;
  }

  if (!response.ok) {
    const msg =
      payload?.message ||
      (payload?.errors ? Object.values(payload.errors).flat()[0] : null) ||
      `Permintaan gagal (HTTP ${response.status}).`;
    const err = new Error(msg);
    err.status = response.status;
    err.payload = payload;
    throw err;
  }

  return payload;
}

// --- Render UI ---
function renderView() {
  const token = getToken();
  const user = getUser();

  if (token && user) {
    elViewLogin.classList.add('hidden');
    elViewApp.classList.remove('hidden');
    elBtnLogout.classList.remove('hidden');
    elHeaderSubtitle.textContent = `${user.name} (${user.role})`;
  } else {
    elViewLogin.classList.remove('hidden');
    elViewApp.classList.add('hidden');
    elBtnLogout.classList.add('hidden');
    elHeaderSubtitle.textContent = 'Pencatatan Penjualan Harian';
  }
}

function updateRingkasan(ringkasan) {
  if (!ringkasan) return;
  elKpiTerjual.textContent = Number(ringkasan.total_terjual || 0).toLocaleString('id-ID');
  elKpiTransaksi.textContent = Number(ringkasan.jumlah_transaksi || 0).toLocaleString('id-ID');
  elKpiPendapatan.textContent = formatRupiah(ringkasan.estimasi_pendapatan || 0);
  if (ringkasan.tanggal) {
    elTanggal.textContent = ringkasan.tanggal;
  }
}

async function renderRiwayat() {
  const pendingItems = await getQueueItems().catch(() => []);

  if (pendingItems.length > 0) {
    elQueueBanner.classList.remove('hidden');
    elQueueCount.textContent = String(pendingItems.length);
  } else {
    elQueueBanner.classList.add('hidden');
  }

  const htmlParts = [];

  for (const item of [...pendingItems].reverse()) {
    htmlParts.push(`
      <div class="riwayat-item pending">
        <div>
          <div class="riwayat-main">${Number(item.jumlah)} pcs</div>
          <div class="riwayat-meta">${formatJamWib(item.created_at)} &bull; Antrean offline</div>
        </div>
        <span class="riwayat-tag tag-pending">${escapeHtml(item.metode_bayar)} (antre)</span>
      </div>
    `);
  }

  for (const item of serverItems) {
    const cancelledClass = item.dibatalkan_at ? ' cancelled' : '';
    const tagClass = item.metode_bayar === 'qris' ? 'tag-qris' : 'tag-tunai';
    const statusText = item.dibatalkan_at ? 'Dibatalkan' : `ID #${item.id}`;
    htmlParts.push(`
      <div class="riwayat-item${cancelledClass}">
        <div>
          <div class="riwayat-main">${Number(item.jumlah)} pcs</div>
          <div class="riwayat-meta">${formatJamWib(item.created_at)} &bull; ${escapeHtml(statusText)}</div>
        </div>
        <span class="riwayat-tag ${tagClass}">${escapeHtml(item.metode_bayar)}</span>
      </div>
    `);
  }

  if (htmlParts.length === 0) {
    elRiwayatList.innerHTML = '<p class="empty-state">Belum ada transaksi hari ini.</p>';
  } else {
    elRiwayatList.innerHTML = htmlParts.join('');
  }
}

// --- Aksi Data ---
async function loadPenjualan() {
  if (!getToken()) return;
  try {
    const res = await apiFetch('/penjualan');
    serverItems = res.data || [];
    updateRingkasan(res);
  } catch (err) {
    if (err.status !== 401) {
      showAlert(err.message || 'Gagal memuat data dari server.', 'warn');
    }
  }
  await renderRiwayat();
}

async function syncOfflineQueue() {
  if (syncing || !navigator.onLine || !getToken()) return;

  const items = await getQueueItems().catch(() => []);
  if (items.length === 0) return;

  syncing = true;
  elBtnSync.disabled = true;
  let berhasil = 0;

  try {
    for (const item of items) {
      try {
        await apiFetch('/penjualan', {
          method: 'POST',
          body: JSON.stringify({
            jumlah: item.jumlah,
            metode_bayar: item.metode_bayar,
            client_uuid: item.client_uuid,
          }),
        });
        await deleteQueueItem(item.client_uuid);
        berhasil += 1;
      } catch (err) {
        if (err.status && err.status >= 400 && err.status < 500 && err.status !== 401) {
          // Input ditolak server, hapus agar tidak macet berulang
          await deleteQueueItem(item.client_uuid);
        }
        showAlert(err.message || 'Sebagian antrean belum tersinkron.', 'warn');
        break;
      }
    }

    if (berhasil > 0) {
      showAlert(`${berhasil} transaksi offline berhasil disinkronkan ke database.`, 'success');
      await loadPenjualan();
    } else {
      await renderRiwayat();
    }
  } finally {
    syncing = false;
    elBtnSync.disabled = false;
  }
}

// --- Event Listeners ---
elFormLogin.addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;

  if (!email || !password) {
    showAlert('Email dan kata sandi wajib diisi.', 'error');
    return;
  }

  elBtnLogin.disabled = true;
  try {
    const res = await apiFetch('/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    saveSession(res.token, res.user);
    elFormLogin.reset();
    renderView();
    showAlert(`Selamat datang, ${res.user.name}.`, 'success');
    await loadPenjualan();
    await syncOfflineQueue();
  } catch (err) {
    showAlert(err.message || 'Gagal terhubung ke server API.', 'error');
  } finally {
    elBtnLogin.disabled = false;
  }
});

elBtnLogout.addEventListener('click', async () => {
  try {
    await apiFetch('/logout', { method: 'POST' });
  } catch {
    // Tetap bersihkan sesi lokal walau server tidak terjangkau
  }
  clearSession();
  serverItems = [];
  renderView();
  showAlert('Anda telah keluar.', 'success');
});

quickButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const val = btn.dataset.jumlah;
    elInputJumlah.value = val;
    quickButtons.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
  });
});

elInputJumlah.addEventListener('input', () => {
  quickButtons.forEach((b) => {
    b.classList.toggle('active', b.dataset.jumlah === elInputJumlah.value);
  });
});

payButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    metodeBayar = btn.dataset.metode;
    payButtons.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
  });
});

elFormPenjualan.addEventListener('submit', async (e) => {
  e.preventDefault();
  const jumlah = parseInt(elInputJumlah.value, 10);

  if (!Number.isInteger(jumlah) || jumlah < 1 || jumlah > 10000) {
    showAlert('Masukkan jumlah terjual antara 1 sampai 10.000 pcs.', 'error');
    return;
  }

  const payload = {
    jumlah,
    metode_bayar: metodeBayar,
    client_uuid: generateUuid(),
  };

  elBtnSimpan.disabled = true;

  if (!navigator.onLine) {
    await addQueueItem({
      ...payload,
      created_at: new Date().toISOString(),
    });
    elInputJumlah.value = '';
    quickButtons.forEach((b) => b.classList.remove('active'));
    await renderRiwayat();
    showAlert('Sedang offline. Transaksi disimpan ke antrean dan akan dikirim saat online.', 'warn');
    elBtnSimpan.disabled = false;
    return;
  }

  try {
    const res = await apiFetch('/penjualan', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    elInputJumlah.value = '';
    quickButtons.forEach((b) => b.classList.remove('active'));
    showAlert(
      `${res.message} (+${jumlah} pcs ${metodeBayar.toUpperCase()}, ID #${res.data.id})`,
      'success'
    );
    await loadPenjualan();
  } catch (err) {
    // Jika error jaringan (bukan validasi 4xx), masukkan ke antrean offline IndexedDB
    if (!err.status) {
      await addQueueItem({
        ...payload,
        created_at: new Date().toISOString(),
      });
      elInputJumlah.value = '';
      quickButtons.forEach((b) => b.classList.remove('active'));
      await renderRiwayat();
      showAlert('Koneksi ke server gagal. Transaksi disimpan sementara di antrean offline.', 'warn');
    } else if (err.status !== 401) {
      showAlert(err.message, 'error');
    }
  } finally {
    elBtnSimpan.disabled = false;
  }
});

elBtnRefresh.addEventListener('click', () => {
  loadPenjualan();
});

elBtnSync.addEventListener('click', () => {
  syncOfflineQueue();
});

window.addEventListener('online', () => {
  updateNetworkBadge();
  syncOfflineQueue();
});

window.addEventListener('offline', () => {
  updateNetworkBadge();
});

// Registrasi Service Worker PWA
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

const elBtnTogglePassword = document.getElementById('btn-toggle-password');
const elLoginPassword = document.getElementById('login-password');
if (elBtnTogglePassword && elLoginPassword) {
  elBtnTogglePassword.addEventListener('click', () => {
    const isHidden = elLoginPassword.type === 'password';
    elLoginPassword.type = isHidden ? 'text' : 'password';
    elBtnTogglePassword.textContent = isHidden ? 'Tutup' : 'Lihat';
  });
}

// Inisialisasi
updateNetworkBadge();
renderView();
if (getToken()) {
  loadPenjualan().then(() => syncOfflineQueue());
}
