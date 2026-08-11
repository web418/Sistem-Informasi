// ==============================================================================
// SISTEM INFORMASI PGBP - BACKEND ENGINE (Code.gs)
// Google Apps Script Backend for PGBP Web Application
// Database: Google Sheets | File Storage: Google Drive
// Response Format: { status: "success"|"error", message: string, data: any }
// ==============================================================================

// ------------------------------------------------------------------------------
// KONSTANTA GLOBAL & KONFIGURASI
// ------------------------------------------------------------------------------
const SPREADSHEET_ID = '1GwMXTTMbIsedUWucsvHfsIvMNwbEeH3LUfD03RRqfX0';
const PASSWORD_SALT = 'PGBP_SECURE_SALT_2026_PAPER_PGBP_IURAN';
const DRIVE_FOLDER_NAME = 'PGBP_Bukti_Pembayaran';
const SESSION_TTL = 21600; // 6 Jam (detik)

// ------------------------------------------------------------------------------
// ENTRY POINT: doGet — Menyajikan HTML atau API GET
// ------------------------------------------------------------------------------
function doGet(e) {
  try {
    initializeDatabase();
    initializeDriveFolders();

    if (e && e.parameter && e.parameter.action) {
      return handleApiRequest(e.parameter.action, e.parameter.token || '', e.parameter);
    }

    var tpl = HtmlService.createHtmlOutputFromFile('aplikasi');
    tpl = tpl.setTitle('PGBP - Sistem Informasi Monitoring Pelayanan, Jemaat, dan Iuran Wajib')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
      .addMetaTag('viewport', 'width=device-width, initial-scale=1.0');
    return tpl;
  } catch (error) {
    return HtmlService.createHtmlOutput(
      '<h3 style="font-family:sans-serif;color:#0A2540">PGBP System Running</h3>' +
      '<p style="font-family:sans-serif">' + (error.message || 'Status OK') + '</p>'
    );
  }
}

// ------------------------------------------------------------------------------
// ENTRY POINT: doPost — Router Utama API JSON
// ------------------------------------------------------------------------------
function doPost(e) {
  try {
    var body = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    var payload = {};
    try {
      payload = JSON.parse(body);
    } catch (parseErr) {
      return createJsonResponse({ status: 'error', message: 'Body JSON tidak valid.' });
    }

    var action = payload.action || payload.type || '';
    var token = payload.token || payload.sessionToken || '';

    if (!action) {
      return createJsonResponse({ status: 'error', message: 'Aksi tidak ditentukan.' });
    }

    return handleApiRequest(action, token, payload);
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message || 'Server Error.' });
  }
}

// ------------------------------------------------------------------------------
// ROUTER API ACTION
// ------------------------------------------------------------------------------
function handleApiRequest(action, token, payload) {
  switch (action) {
    case 'login':
    case 'loginUser':
      return handleLogin(payload);
    case 'register':
    case 'registerUser':
      return handleRegister(payload);
    case 'logout':
      return handleLogout(token);
    case 'getAllData':
      return handleGetAllData(token);
    case 'getDashboard':
    case 'getDashboardData':
      return handleGetDashboard(token);
    case 'getWilayah':
    case 'getWilayahList':
      return handleGetWilayahList(token);
    case 'saveWilayah':
      return handleSaveWilayah(token, payload.data);
    case 'deleteWilayah':
      return handleDeleteWilayah(token, payload.id);
    case 'getUsers':
    case 'getUsersList':
      return handleGetUsersList(token);
    case 'updateUserStatus':
      return handleUpdateUserStatus(token, payload.userId, payload.status);
    case 'deleteUser':
      return handleDeleteUser(token, payload.id);
    case 'getJemaat':
    case 'getJemaatList':
      return handleGetJemaatList(token);
    case 'saveJemaat':
      return handleSaveJemaat(token, payload.data);
    case 'deleteJemaat':
      return handleDeleteJemaat(token, payload.id);
    case 'getPembayaran':
    case 'getPembayaranList':
      return handleGetPembayaranList(token);
    case 'savePembayaran':
      return handleSavePembayaran(token, payload.data);
    case 'deletePembayaran':
      return handleDeletePembayaran(token, payload.id);
    case 'verifyPembayaran':
      return handleVerifyPembayaran(token, payload.id, payload.status, payload.catatan);
    case 'getIuran':
    case 'getIuranList':
      return handleGetIuranList(token);
    case 'saveIuran':
      return handleSaveIuran(token, payload.data);
    case 'deleteIuran':
      return handleDeleteIuran(token, payload.id);
    case 'getPelayanan':
    case 'getPelayananList':
      return handleGetPelayananList(token);
    case 'savePelayanan':
      return handleSavePelayanan(token, payload.data);
    case 'deletePelayanan':
      return handleDeletePelayanan(token, payload.id);
    case 'getPengumuman':
    case 'getPengumumanList':
      return handleGetPengumumanList(token);
    case 'savePengumuman':
      return handleSavePengumuman(token, payload.data);
    case 'deletePengumuman':
      return handleDeletePengumuman(token, payload.id);
    case 'getNotifikasi':
    case 'getNotifikasiList':
      return handleGetNotifikasiList(token);
    case 'markNotificationRead':
      return handleMarkNotificationRead(token, payload.id);
    case 'getLog':
    case 'getLogAktivitas':
      return handleGetLogList(token);
    case 'getLaporan':
    case 'getLaporanList':
      return handleGetLaporanList(token);
    case 'saveLaporan':
      return handleSaveLaporan(token, payload.data);
    case 'deleteLaporan':
      return handleDeleteLaporan(token, payload.id);
    case 'updateProfil':
      return handleUpdateProfil(token, payload.data);
    case 'changePassword':
      return handleChangePassword(token, payload.oldPassword, payload.newPassword);
    case 'uploadFile':
    case 'uploadFileToDrive':
      return handleUploadFile(token, payload);
    case 'saveLog':
      return handleSaveLog(token, payload);
    case 'getSession':
      return handleGetSession(token);
    default:
      return createJsonResponse({ status: 'error', message: 'Aksi tidak dikenal: ' + action });
  }
}

// ------------------------------------------------------------------------------
// HELPER RESPONSE JSON
// ------------------------------------------------------------------------------
function createJsonResponse(obj) {
  var safe = {
    status: 'error',
    message: 'Terjadi kesalahan pada server.',
    data: null
  };

  if (obj && typeof obj === 'object') {
    if (obj.status === 'success') {
      safe.status = 'success';
      safe.message = obj.message || 'Berhasil';
      safe.data = (obj.data === undefined || obj.data === null) ? {} : obj.data;
    } else {
      safe.status = 'error';
      safe.message = obj.message || 'Terjadi kesalahan pada server.';
      safe.data = (obj.data === undefined || obj.data === null) ? null : obj.data;
    }
  }

  return ContentService
    .createTextOutput(JSON.stringify(safe))
    .setMimeType(ContentService.MimeType.JSON);
}

// ------------------------------------------------------------------------------
// SPREADSHEET ENGINE
// ------------------------------------------------------------------------------
function getSpreadsheet() {
  try {
    if (SPREADSHEET_ID && SPREADSHEET_ID !== '1GwMXTTMbIsedUWucsvHfsIvMNwbEeH3LUfD03RRqfX0') {
      return SpreadsheetApp.openById(SPREADSHEET_ID);
    }
  } catch (e) {
    Logger.log('openById fallback to getActiveSpreadsheet: ' + e.message);
  }
  try {
    return SpreadsheetApp.openById(SPREADSHEET_ID);
  } catch (err) {
    return SpreadsheetApp.getActiveSpreadsheet();
  }
}

function getSheetByName(name) {
  var ss = getSpreadsheet();
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  return sheet;
}

// ------------------------------------------------------------------------------
// INISIALISASI DATABASE (setupDatabase)
// ------------------------------------------------------------------------------
function setupDatabase() {
  initializeDatabase();
  initializeDriveFolders();
}

function initializeDatabase() {
  var ss = getSpreadsheet();

  var sheetsDef = [
    { name: 'Users', headers: ['id', 'username', 'email', 'passwordHash', 'role', 'wilayahId', 'nama', 'phone', 'avatarUrl', 'status', 'createdAt', 'updatedAt'] },
    { name: 'Wilayah', headers: ['id', 'namaWilayah', 'kode', 'kordinator', 'phone', 'alamat', 'status', 'createdAt', 'updatedAt'] },
    { name: 'Jemaat', headers: ['id', 'wilayahId', 'namaJemaat', 'namaGereja', 'jumlahJiwa', 'alamat', 'kontak', 'status', 'createdAt', 'updatedAt'] },
    { name: 'Pembayaran', headers: ['id', 'wilayahId', 'jemaatId', 'namaJemaat', 'bulan', 'tahun', 'nominal', 'tanggal', 'buktiUrl', 'buktiFileId', 'metode', 'status', 'catatan', 'createdAt', 'updatedAt'] },
    { name: 'Iuran', headers: ['id', 'wilayahId', 'nama', 'nominal', 'periode', 'target', 'status', 'createdAt', 'updatedAt'] },
    { name: 'Pelayanan', headers: ['id', 'wilayahId', 'nama', 'jenis', 'tanggal', 'deskripsi', 'status', 'createdAt', 'updatedAt'] },
    { name: 'Pengumuman', headers: ['id', 'judul', 'isi', 'gambarUrl', 'gambarFileId', 'status', 'pembuat', 'createdAt', 'updatedAt'] },
    { name: 'Notification', headers: ['id', 'targetRole', 'wilayahId', 'judul', 'pesan', 'link', 'dibaca', 'createdAt'] },
    { name: 'Log', headers: ['id', 'userId', 'username', 'role', 'aktivitas', 'timestamp'] },
    { name: 'Laporan', headers: ['id', 'wilayahId', 'judul', 'jenis', 'isi', 'fileUrl', 'status', 'pembuat', 'createdAt', 'updatedAt'] },
    { name: 'Settings', headers: ['key', 'value', 'updatedAt'] }
  ];

  sheetsDef.forEach(function (def) {
    var existing = ss.getSheetByName(def.name);
    if (!existing) {
      var sheet = ss.insertSheet(def.name);
      sheet.appendRow(def.headers);
      sheet.getRange(1, 1, 1, def.headers.length)
        .setFontWeight('bold')
        .setBackground('#0A2540')
        .setFontColor('#D4AF37');
    } else {
      if (existing.getLastRow() === 0) {
        existing.appendRow(def.headers);
        existing.getRange(1, 1, 1, def.headers.length)
          .setFontWeight('bold')
          .setBackground('#0A2540')
          .setFontColor('#D4AF37');
      }
    }
  });

  // Seed default Wilayah jika kosong
  var wilSheet = getSheetByName('Wilayah');
  if (wilSheet.getLastRow() <= 1) {
    var defaultWilayah = [
      ['W01', 'Jayapura Kota', 'JKT', 'Pdt. S. Supriyanto', '081234567891', 'Jl. Raya Abepura', 'Aktif', new Date(), new Date()],
      ['W02', 'Jayapura Utara', 'JUT', 'Pdt. M. Wanimbo', '081234567892', 'Jl. Raya Hamadi', 'Aktif', new Date(), new Date()],
      ['W03', 'Jayapura Selatan', 'JSL', 'Pdt. K. Yoman', '081234567893', 'Jl. Raya Entrop', 'Aktif', new Date(), new Date()],
      ['W04', 'Abepura', 'ABE', 'Pdt. B. Tabuni', '081234567894', 'Jl. Raya Abepura', 'Aktif', new Date(), new Date()]
    ];
    defaultWilayah.forEach(function (r) { wilSheet.appendRow(r); });
  }

  // Seed Admin Pusat Default
  var userSheet = getSheetByName('Users');
  var usersData = userSheet.getDataRange().getValues();
  var adminRowIndex = -1;
  var expectedHash = hashPassword('PGBP@Admin2026!');

  for (var i = 1; i < usersData.length; i++) {
    if (String(usersData[i][2]).toLowerCase() === 'admin@pgbp.org' || String(usersData[i][1]).toLowerCase() === 'adminpusat') {
      adminRowIndex = i + 1;
      break;
    }
  }

  if (adminRowIndex < 0) {
    userSheet.appendRow([
      'USR-ADMIN-01',
      'adminpusat',
      'admin@pgbp.org',
      expectedHash,
      'admin_pusat',
      'PUSAT',
      'Administrator Pusat PGBP',
      '081122334455',
      '',
      'Aktif',
      new Date(),
      new Date()
    ]);
  } else {
    var adminRow = userSheet.getRange(adminRowIndex, 1, 1, 12).getValues()[0];
    var changed = false;
    if (String(adminRow[3]) !== expectedHash) {
      userSheet.getRange(adminRowIndex, 4).setValue(expectedHash);
      changed = true;
    }
    if (String(adminRow[4]) !== 'admin_pusat') {
      userSheet.getRange(adminRowIndex, 5).setValue('admin_pusat');
      changed = true;
    }
    if (String(adminRow[9]) !== 'Aktif') {
      userSheet.getRange(adminRowIndex, 10).setValue('Aktif');
      changed = true;
    }
    if (changed) {
      userSheet.getRange(adminRowIndex, 12).setValue(new Date());
    }
  }
}

// ------------------------------------------------------------------------------
// DRIVE FOLDERS
// ------------------------------------------------------------------------------
function initializeDriveFolders() {
  try {
    var parentFolder = DriveApp.getRootFolder();
    var existing = parentFolder.getFoldersByName(DRIVE_FOLDER_NAME);
    if (!existing.hasNext()) {
      parentFolder.createFolder(DRIVE_FOLDER_NAME);
    }
  } catch (err) {
    Logger.log('Drive folder init: ' + err.message);
  }
}

function getDriveFolder() {
  try {
    var parentFolder = DriveApp.getRootFolder();
    var existing = parentFolder.getFoldersByName(DRIVE_FOLDER_NAME);
    if (existing.hasNext()) {
      return existing.next();
    }
    return parentFolder.createFolder(DRIVE_FOLDER_NAME);
  } catch (err) {
    return DriveApp.getRootFolder();
  }
}

// ------------------------------------------------------------------------------
// UTILS & KRIPTOGRAFI
// ------------------------------------------------------------------------------
function hashPassword(str) {
  var raw = String(str) + PASSWORD_SALT;
  var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, raw);
  return digest.map(function (b) {
    return (b < 0 ? b + 256 : b).toString(16).padStart(2, '0');
  }).join('');
}

function generateId(prefix) {
  return (prefix || 'ID') + '-' + Math.floor(100000 + Math.random() * 900000);
}

function generateWilayahKode() {
  return 'W' + Math.floor(10 + Math.random() * 90);
}

function normalizeDate(v) {
  if (!v) return '';
  if (v instanceof Date) return v.toISOString().split('T')[0];
  return String(v);
}

function toNumber(v) {
  var n = Number(v);
  return isNaN(n) ? 0 : n;
}

// ------------------------------------------------------------------------------
// SESSION MANAGER
// ------------------------------------------------------------------------------
function createSession(userObj) {
  var token = Utilities.getUuid();
  var sessionData = {
    id: userObj.id,
    username: userObj.username,
    email: userObj.email,
    role: userObj.role,
    wilayahId: userObj.wilayahId,
    nama: userObj.nama,
    phone: userObj.phone,
    avatarUrl: userObj.avatarUrl,
    status: userObj.status
  };
  CacheService.getScriptCache().put(token, JSON.stringify(sessionData), SESSION_TTL);
  return token;
}

function validateSession(token) {
  if (!token) return null;
  var cached = CacheService.getScriptCache().get(token);
  if (!cached) return null;
  try {
    return JSON.parse(cached);
  } catch (e) {
    return null;
  }
}

function destroySession(token) {
  if (token) {
    CacheService.getScriptCache().remove(token);
  }
}

function refreshSessionCache(token, session) {
  if (token && session) {
    CacheService.getScriptCache().put(token, JSON.stringify(session), SESSION_TTL);
  }
}

function getUserById(userId) {
  var sheet = getSheetByName('Users');
  var rows = sheet.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === String(userId)) {
      return {
        id: rows[i][0],
        username: rows[i][1],
        email: rows[i][2],
        passwordHash: rows[i][3],
        role: rows[i][4],
        wilayahId: rows[i][5],
        nama: rows[i][6],
        phone: rows[i][7],
        avatarUrl: rows[i][8],
        status: rows[i][9],
        createdAt: rows[i][10],
        updatedAt: rows[i][11]
      };
    }
  }
  return null;
}

function getSecureSession(token) {
  var session = validateSession(token);
  if (!session) return null;
  var dbUser = getUserById(session.id);
  if (!dbUser) return null;
  session.role = dbUser.role;
  session.wilayahId = dbUser.wilayahId;
  session.status = dbUser.status;
  session.nama = dbUser.nama;
  session.username = dbUser.username;
  session.email = dbUser.email;
  session.phone = dbUser.phone;
  session.avatarUrl = dbUser.avatarUrl;
  return session;
}

// ------------------------------------------------------------------------------
// LOG & NOTIFICATION
// ------------------------------------------------------------------------------
function saveLog(userId, username, role, aktivitas) {
  try {
    var sheet = getSheetByName('Log');
    sheet.appendRow([generateId('LOG'), userId || '', username || '', role || '', aktivitas || '', new Date()]);
  } catch (e) {
    Logger.log('Error logging: ' + e.message);
  }
}

function handleSaveLog(token, payload) {
  try {
    var session = getSecureSession(token);
    if (!session) return createJsonResponse({ status: 'error', message: 'Sesi tidak valid.' });
    saveLog(session.id, session.username, session.role, payload.aktivitas || 'Aktivitas');
    return createJsonResponse({ status: 'success', message: 'Log disimpan.' });
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

function addNotification(targetRole, wilayahId, judul, pesan, link) {
  try {
    var sheet = getSheetByName('Notification');
    sheet.appendRow([generateId('NOT'), targetRole || 'all', wilayahId || 'ALL', judul || '', pesan || '', link || '#', 'Belum', new Date()]);
  } catch (e) {
    Logger.log('Notif error: ' + e.message);
  }
}

// ------------------------------------------------------------------------------
// AUTH: LOGIN & REGISTER
// ------------------------------------------------------------------------------
function handleLogin(payload) {
  try {
    initializeDatabase();
    var usernameOrEmail = String(payload.username || payload.email || '').trim().toLowerCase();
    var password = String(payload.password || '');
    if (!usernameOrEmail || !password) {
      return createJsonResponse({ status: 'error', message: 'Username/Email dan Password wajib diisi.' });
    }

    var sheet = getSheetByName('Users');
    var rows = sheet.getDataRange().getValues();
    var inputHash = hashPassword(password);
    var lock = LockService.getScriptLock();
    try { lock.waitLock(8000); } catch (e) {}

    try {
      for (var i = 1; i < rows.length; i++) {
        var uName = String(rows[i][1]).trim().toLowerCase();
        var uEmail = String(rows[i][2]).trim().toLowerCase();
        if ((uName === usernameOrEmail || uEmail === usernameOrEmail) && String(rows[i][3]) === inputHash) {
          var status = String(rows[i][9]);
          if (status === 'Pending') {
            return createJsonResponse({ status: 'error', message: 'Akun Anda masih menunggu persetujuan Admin Pusat.' });
          }
          if (status === 'Nonaktif' || status === 'Inactive') {
            return createJsonResponse({ status: 'error', message: 'Akun Anda dinonaktifkan. Silakan hubungi Admin Pusat.' });
          }

          var userObj = {
            id: rows[i][0],
            username: rows[i][1],
            email: rows[i][2],
            role: rows[i][4],
            wilayahId: rows[i][5],
            nama: rows[i][6],
            phone: rows[i][7],
            avatarUrl: rows[i][8],
            status: rows[i][9]
          };

          var token = createSession(userObj);
          saveLog(userObj.id, userObj.username, userObj.role, 'Login ke sistem');

          return createJsonResponse({
            status: 'success',
            message: 'Login berhasil.',
            data: { token: token, user: userObj }
          });
        }
      }
      return createJsonResponse({ status: 'error', message: 'Username/Email atau password salah.' });
    } finally {
      lock.releaseLock();
    }
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

function handleRegister(payload) {
  try {
    initializeDatabase();
    var nama = String(payload.nama || '').trim();
    var username = String(payload.username || '').trim();
    var email = String(payload.email || '').trim().toLowerCase();
    var password = String(payload.password || '');
    var phone = String(payload.phone || '').trim();
    var wilayahId = String(payload.wilayahId || '').trim();
    var avatarBase64 = String(payload.avatarBase64 || '');
    var buatWilayahBaru = payload.newWilayah;

    if (!nama || !username || !email || !password || !phone) {
      return createJsonResponse({ status: 'error', message: 'Semua field wajib diisi.' });
    }
    if (password.length < 6) {
      return createJsonResponse({ status: 'error', message: 'Password minimal 6 karakter.' });
    }

    var lock = LockService.getScriptLock();
    try { lock.waitLock(10000); } catch (e) {}
    try {
      if (buatWilayahBaru && buatWilayahBaru.nama) {
        var wilSheet = getSheetByName('Wilayah');
        var newWilayahId = generateId('WIL');
        var newWilayahKode = generateWilayahKode();
        wilSheet.appendRow([newWilayahId, buatWilayahBaru.nama, newWilayahKode, nama, phone, buatWilayahBaru.alamat || '', 'Aktif', new Date(), new Date()]);
        wilayahId = newWilayahId;
      }

      if (!wilayahId) {
        return createJsonResponse({ status: 'error', message: 'Wilayah wajib dipilih.' });
      }

      var sheet = getSheetByName('Users');
      var rows = sheet.getDataRange().getValues();

      for (var i = 1; i < rows.length; i++) {
        if (String(rows[i][1]).toLowerCase() === username.toLowerCase()) {
          return createJsonResponse({ status: 'error', message: 'Username sudah digunakan!' });
        }
        if (String(rows[i][2]).toLowerCase() === email.toLowerCase()) {
          return createJsonResponse({ status: 'error', message: 'Email sudah terdaftar!' });
        }
      }

      var avatarUrl = '';
      if (avatarBase64) {
        var saved = uploadBase64ToDrive(DRIVE_FOLDER_NAME, username + '_avatar', avatarBase64);
        avatarUrl = saved.url || '';
      }

      var newId = generateId('USR');
      sheet.appendRow([
        newId, username, email, hashPassword(password), 'admin_wilayah', wilayahId,
        nama, phone, avatarUrl, 'Pending', new Date(), new Date()
      ]);

      addNotification('admin_pusat', 'PUSAT', 'Registrasi Pengguna Baru', 'Pengguna ' + nama + ' mendaftar dan membutuhkan persetujuan.', '#pengguna');

      return createJsonResponse({
        status: 'success',
        message: 'Registrasi berhasil! Akun Anda menunggu persetujuan Admin Pusat.',
        data: { userId: newId }
      });
    } finally {
      lock.releaseLock();
    }
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

function handleLogout(token) {
  try {
    var session = getSecureSession(token);
    if (session) {
      saveLog(session.id, session.username, session.role, 'Logout dari sistem');
      destroySession(token);
    }
    return createJsonResponse({ status: 'success', message: 'Logout berhasil.' });
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

function handleGetSession(token) {
  try {
    var session = getSecureSession(token);
    if (!session) return createJsonResponse({ status: 'error', message: 'Sesi tidak valid.' });
    return createJsonResponse({
      status: 'success',
      message: 'Sesi valid.',
      data: {
        id: session.id, username: session.username, email: session.email, role: session.role,
        wilayahId: session.wilayahId, nama: session.nama, phone: session.phone,
        avatarUrl: session.avatarUrl, status: session.status
      }
    });
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

// ------------------------------------------------------------------------------
// DATA READ & HELPER
// ------------------------------------------------------------------------------
function handleGetAllData(token) {
  try {
    var session = getSecureSession(token);
    if (!session) return createJsonResponse({ status: 'error', message: 'Sesi tidak valid.' });

    var result = { users: [], wilayah: [], jemaat: [], pembayaran: [], iuran: [], pelayanan: [], pengumuman: [], notification: [], log: [], laporan: [] };

    result.users = readSheetAsObjects('Users');
    result.wilayah = readSheetAsObjects('Wilayah');
    result.jemaat = readSheetAsObjects('Jemaat');
    result.pembayaran = readSheetAsObjects('Pembayaran');
    result.iuran = readSheetAsObjects('Iuran');
    result.pelayanan = readSheetAsObjects('Pelayanan');
    result.pengumuman = readSheetAsObjects('Pengumuman');
    result.notification = readSheetAsObjects('Notification');
    result.log = readSheetAsObjects('Log');
    result.laporan = readSheetAsObjects('Laporan');

    if (session.role === 'admin_wilayah') {
      result.wilayah = result.wilayah.filter(function (w) { return String(w.id) === String(session.wilayahId); });
      result.jemaat = result.jemaat.filter(function (j) { return String(j.wilayahId) === String(session.wilayahId); });
      result.pembayaran = result.pembayaran.filter(function (p) { return String(p.wilayahId) === String(session.wilayahId); });
      result.iuran = result.iuran.filter(function (i) { return String(i.wilayahId) === String(session.wilayahId); });
      result.pelayanan = result.pelayanan.filter(function (pl) { return String(pl.wilayahId) === String(session.wilayahId); });
      result.laporan = result.laporan.filter(function (l) { return String(l.wilayahId) === String(session.wilayahId); });
      result.notification = result.notification.filter(function (n) {
        return String(n.targetRole) === 'all' || (String(n.targetRole) === 'admin_wilayah' && (String(n.wilayahId) === 'ALL' || String(n.wilayahId) === String(session.wilayahId)));
      });
      result.users = result.users.filter(function (u) { return String(u.id) === String(session.id); });
    } else {
      result.notification = result.notification.filter(function (n) {
        return String(n.targetRole) === 'all' || String(n.targetRole) === 'admin_pusat';
      });
    }

    return createJsonResponse({ status: 'success', message: 'Data berhasil dimuat.', data: result });
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

function readSheetAsObjects(sheetName) {
  var sheet = getSheetByName(sheetName);
  var values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  var headers = values[0].map(function (h) { return String(h).trim(); });
  var out = [];
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    var isEmpty = true;
    for (var c = 0; c < row.length; c++) {
      if (row[c] !== '' && row[c] !== null && row[c] !== undefined) { isEmpty = false; break; }
    }
    if (isEmpty) continue;
    var obj = {};
    for (var j = 0; j < headers.length; j++) {
      if (!headers[j]) continue;
      obj[headers[j]] = row[j];
    }
    out.push(obj);
  }
  return out;
}

function findRowIndexByValue(sheetName, idColumn, idValue) {
  var sheet = getSheetByName(sheetName);
  var values = sheet.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][idColumn]) === String(idValue)) {
      return i + 1;
    }
  }
  return -1;
}

function getHeaderRow(sheetName) {
  var sheet = getSheetByName(sheetName);
  var values = sheet.getDataRange().getValues();
  if (values.length === 0) return [];
  return values[0].map(function (h) { return String(h).trim(); });
}

// ------------------------------------------------------------------------------
// DASHBOARD STATS & REALTIME CALCULATIONS
// ------------------------------------------------------------------------------
function handleGetDashboard(token) {
  try {
    var session = getSecureSession(token);
    if (!session) return createJsonResponse({ status: 'error', message: 'Sesi tidak valid.' });

    var isPusat = session.role === 'admin_pusat';
    var myWilayah = session.wilayahId;

    var wilayahList = readSheetAsObjects('Wilayah');
    var jemaatList = readSheetAsObjects('Jemaat');
    var pembayaranList = readSheetAsObjects('Pembayaran');
    var iuranList = readSheetAsObjects('Iuran');
    var pengumumanList = readSheetAsObjects('Pengumuman');
    var notifList = readSheetAsObjects('Notification');
    var logList = readSheetAsObjects('Log');
    var userList = readSheetAsObjects('Users');

    var wilayahMap = {};
    wilayahList.forEach(function (w) { wilayahMap[String(w.id)] = w; });

    var jemaatScope = isPusat ? jemaatList : jemaatList.filter(function (j) { return String(j.wilayahId) === String(myWilayah); });
    var pembayaranScope = isPusat ? pembayaranList : pembayaranList.filter(function (p) { return String(p.wilayahId) === String(myWilayah); });
    var iuranScope = isPusat ? iuranList : iuranList.filter(function (i) { return String(i.wilayahId) === String(myWilayah); });

    var totalWilayah = isPusat ? wilayahList.length : 1;
    var totalJemaat = jemaatScope.length;
    var totalJiwa = 0;
    jemaatScope.forEach(function (j) { totalJiwa += toNumber(j.jumlahJiwa); });
    var totalUsers = isPusat ? userList.length : 1;

    var totalIuran = 0;
    var iuranBulanIni = 0;
    var currentMonth = new Date().getMonth() + 1;
    var currentYear = new Date().getFullYear();
    var monthlyBreakdown = {};
    var monthlyCount = {};

    pembayaranScope.forEach(function (p) {
      var nominal = toNumber(p.nominal);
      var status = String(p.status || '');
      if (status === 'Lunas' || status === 'Aktif' || status === 'Diverifikasi' || status === '') {
        totalIuran += nominal;
        var bln = toNumber(p.bulan);
        var thn = toNumber(p.tahun);
        if (thn === currentYear && bln >= 1 && bln <= 12) {
          monthlyBreakdown[bln] = (monthlyBreakdown[bln] || 0) + nominal;
          monthlyCount[bln] = (monthlyCount[bln] || 0) + 1;
          if (bln === currentMonth) iuranBulanIni += nominal;
        }
      }
    });

    var targetTahunan = 0;
    iuranScope.forEach(function (i) { targetTahunan += toNumber(i.target); });
    if (targetTahunan <= 0) targetTahunan = isPusat ? 300000000 : 75000000;

    var persentase = targetTahunan > 0 ? Math.min(100, Math.round((totalIuran / targetTahunan) * 100)) : 0;

    var wilayahContribution = {};
    pembayaranScope.forEach(function (p) {
      if (String(p.status) === 'Lunas' || String(p.status) === 'Diverifikasi' || String(p.status) === '') {
        var wId = String(p.wilayahId);
        var wName = (wilayahMap[wId] && wilayahMap[wId].namaWilayah) || wId;
        wilayahContribution[wName] = (wilayahContribution[wName] || 0) + toNumber(p.nominal);
      }
    });

    var recentPayments = pembayaranScope.slice().sort(function (a, b) {
      return new Date(b.tanggal || b.createdAt) - new Date(a.tanggal || a.createdAt);
    }).slice(0, 5).map(function (p) {
      var wId = String(p.wilayahId);
      return { id: p.id, wilayahNama: (wilayahMap[wId] && wilayahMap[wId].namaWilayah) || wId, namaJemaat: p.namaJemaat, bulan: p.bulan, tahun: p.tahun, nominal: toNumber(p.nominal), tanggal: normalizeDate(p.tanggal), status: p.status };
    });

    var recentPengumuman = pengumumanList.slice().filter(function (p) { return String(p.status) === 'Aktif' || String(p.status) === ''; })
      .sort(function (a, b) { return new Date(b.createdAt) - new Date(a.createdAt); }).slice(0, 3)
      .map(function (p) { return { id: p.id, judul: p.judul, isi: p.isi, gambarUrl: p.gambarUrl, pembuat: p.pembuat, createdAt: p.createdAt }; });

    var notifScope = notifList.filter(function (n) {
      var tr = String(n.targetRole);
      if (tr === 'all') return true;
      if (isPusat && tr === 'admin_pusat') return true;
      if (!isPusat && tr === 'admin_wilayah' && (String(n.wilayahId) === 'ALL' || String(n.wilayahId) === String(myWilayah))) return true;
      return false;
    }).sort(function (a, b) { return new Date(b.createdAt) - new Date(a.createdAt); }).slice(0, 5);

    var logScope = isPusat ? logList : logList.filter(function (l) { return String(l.userId) === String(session.id); });
    var recentLog = logScope.slice().sort(function (a, b) { return new Date(b.timestamp) - new Date(a.timestamp); }).slice(0, 5);

    return createJsonResponse({
      status: 'success',
      message: 'Dashboard dimuat.',
      data: {
        user: { id: session.id, nama: session.nama, email: session.email, role: session.role, wilayahId: session.wilayahId, avatarUrl: session.avatarUrl, phone: session.phone },
        stats: { totalWilayah: totalWilayah, totalGereja: totalJemaat, totalJiwa: totalJiwa, totalUsers: totalUsers, totalIuran: totalIuran, iuranBulanIni: iuranBulanIni, targetTahunan: targetTahunan, persentase: persentase },
        monthlyBreakdown: monthlyBreakdown,
        monthlyCount: monthlyCount,
        wilayahContribution: wilayahContribution,
        recentPayments: recentPayments,
        recentPengumuman: recentPengumuman,
        recentNotifikasi: notifScope,
        recentLog: recentLog
      }
    });
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

// ------------------------------------------------------------------------------
// WILAYAH MODULE
// ------------------------------------------------------------------------------
function handleGetWilayahList(token) {
  try {
    var session = getSecureSession(token);
    if (!session) return createJsonResponse({ status: 'error', message: 'Sesi tidak valid.' });
    var list = readSheetAsObjects('Wilayah');
    if (session.role === 'admin_wilayah') {
      list = list.filter(function (w) { return String(w.id) === String(session.wilayahId); });
    }
    return createJsonResponse({ status: 'success', message: 'Daftar wilayah.', data: list });
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

function handleSaveWilayah(token, data) {
  try {
    var session = getSecureSession(token);
    if (!session) return createJsonResponse({ status: 'error', message: 'Sesi tidak valid.' });
    if (session.role !== 'admin_pusat') return createJsonResponse({ status: 'error', message: 'Hanya Admin Pusat yang dapat mengelola wilayah.' });

    data = data || {};
    var sheet = getSheetByName('Wilayah');
    var headers = getHeaderRow('Wilayah');
    var namaWilayah = String(data.namaWilayah || '').trim();
    if (!namaWilayah) return createJsonResponse({ status: 'error', message: 'Nama wilayah wajib diisi.' });

    var lock = LockService.getScriptLock();
    try { lock.waitLock(10000); } catch (e) {}
    try {
      if (data.id) {
        var rowIdx = findRowIndexByValue('Wilayah', 0, data.id);
        if (rowIdx < 0) return createJsonResponse({ status: 'error', message: 'Wilayah tidak ditemukan.' });
        var rowUpdate = [data.id, namaWilayah, data.kode || '', data.kordinator || '', data.phone || '', data.alamat || '', data.status || 'Aktif', new Date(), new Date()];
        sheet.getRange(rowIdx, 1, 1, headers.length).setValues([rowUpdate.slice(0, headers.length)]);
        saveLog(session.id, session.username, session.role, 'Memperbarui Wilayah: ' + namaWilayah);
        return createJsonResponse({ status: 'success', message: 'Wilayah berhasil diperbarui.' });
      } else {
        var newId = generateId('WIL');
        var newRow = [newId, namaWilayah, data.kode || generateWilayahKode(), data.kordinator || '', data.phone || '', data.alamat || '', data.status || 'Aktif', new Date(), new Date()];
        sheet.appendRow(newRow.slice(0, headers.length));
        saveLog(session.id, session.username, session.role, 'Menambah Wilayah baru: ' + namaWilayah);
        return createJsonResponse({ status: 'success', message: 'Wilayah baru berhasil ditambahkan.', data: { id: newId } });
      }
    } finally {
      lock.releaseLock();
    }
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

function handleDeleteWilayah(token, id) {
  try {
    var session = getSecureSession(token);
    if (!session) return createJsonResponse({ status: 'error', message: 'Sesi tidak valid.' });
    if (session.role !== 'admin_pusat') return createJsonResponse({ status: 'error', message: 'Hanya Admin Pusat yang dapat menghapus wilayah.' });
    if (!id) return createJsonResponse({ status: 'error', message: 'ID wilayah wajib diisi.' });
    var sheet = getSheetByName('Wilayah');
    var rowIdx = findRowIndexByValue('Wilayah', 0, id);
    if (rowIdx < 0) return createJsonResponse({ status: 'error', message: 'Wilayah tidak ditemukan.' });
    sheet.deleteRow(rowIdx);
    saveLog(session.id, session.username, session.role, 'Menghapus Wilayah ID: ' + id);
    return createJsonResponse({ status: 'success', message: 'Wilayah berhasil dihapus.' });
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

// ------------------------------------------------------------------------------
// USERS MODULE
// ------------------------------------------------------------------------------
function handleGetUsersList(token) {
  try {
    var session = getSecureSession(token);
    if (!session) return createJsonResponse({ status: 'error', message: 'Sesi tidak valid.' });
    if (session.role !== 'admin_pusat') return createJsonResponse({ status: 'error', message: 'Akses ditolak.' });

    var list = readSheetAsObjects('Users');
    var wilMap = {};
    readSheetAsObjects('Wilayah').forEach(function (w) { wilMap[String(w.id)] = w.namaWilayah; });

    var out = list.map(function (u) {
      return { id: u.id, username: u.username, email: u.email, role: u.role, wilayahId: u.wilayahId, wilayahNama: wilMap[String(u.wilayahId)] || u.wilayahId || '-', nama: u.nama, phone: u.phone, avatarUrl: u.avatarUrl, status: u.status, createdAt: u.createdAt };
    });
    return createJsonResponse({ status: 'success', message: 'Daftar pengguna.', data: out });
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

function handleUpdateUserStatus(token, userId, status) {
  try {
    var session = getSecureSession(token);
    if (!session) return createJsonResponse({ status: 'error', message: 'Sesi tidak valid.' });
    if (session.role !== 'admin_pusat') return createJsonResponse({ status: 'error', message: 'Akses ditolak.' });
    if (!userId || !status) return createJsonResponse({ status: 'error', message: 'Data tidak lengkap.' });

    var sheet = getSheetByName('Users');
    var rowIdx = findRowIndexByValue('Users', 0, userId);
    if (rowIdx < 0) return createJsonResponse({ status: 'error', message: 'Pengguna tidak ditemukan.' });
    sheet.getRange(rowIdx, 10).setValue(status);
    sheet.getRange(rowIdx, 12).setValue(new Date());
    saveLog(session.id, session.username, session.role, 'Mengubah status user ' + userId + ' ke ' + status);

    var userRow = sheet.getRange(rowIdx, 1, 1, 12).getValues()[0];
    addNotification('admin_wilayah', userRow[5], 'Status Akun', 'Akun Anda kini: ' + status, '#profil');

    return createJsonResponse({ status: 'success', message: 'Status pengguna berhasil diperbarui.' });
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

function handleDeleteUser(token, id) {
  try {
    var session = getSecureSession(token);
    if (!session) return createJsonResponse({ status: 'error', message: 'Sesi tidak valid.' });
    if (session.role !== 'admin_pusat') return createJsonResponse({ status: 'error', message: 'Akses ditolak.' });
    if (!id) return createJsonResponse({ status: 'error', message: 'ID pengguna wajib diisi.' });
    var sheet = getSheetByName('Users');
    var rowIdx = findRowIndexByValue('Users', 0, id);
    if (rowIdx < 0) return createJsonResponse({ status: 'error', message: 'Pengguna tidak ditemukan.' });
    sheet.deleteRow(rowIdx);
    saveLog(session.id, session.username, session.role, 'Menghapus Pengguna ID: ' + id);
    return createJsonResponse({ status: 'success', message: 'Pengguna berhasil dihapus.' });
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

// ------------------------------------------------------------------------------
// JEMAAT MODULE
// ------------------------------------------------------------------------------
function handleGetJemaatList(token) {
  try {
    var session = getSecureSession(token);
    if (!session) return createJsonResponse({ status: 'error', message: 'Sesi tidak valid.' });
    var list = readSheetAsObjects('Jemaat');
    var wilMap = {};
    readSheetAsObjects('Wilayah').forEach(function (w) { wilMap[String(w.id)] = w; });
    if (session.role === 'admin_wilayah') {
      list = list.filter(function (j) { return String(j.wilayahId) === String(session.wilayahId); });
    }
    var out = list.map(function (j) {
      var w = wilMap[String(j.wilayahId)];
      return { id: j.id, wilayahId: j.wilayahId, wilayahNama: w ? w.namaWilayah : j.wilayahId, namaJemaat: j.namaJemaat, namaGereja: j.namaGereja, jumlahJiwa: toNumber(j.jumlahJiwa), alamat: j.alamat, kontak: j.kontak, status: j.status };
    });
    return createJsonResponse({ status: 'success', message: 'Daftar jemaat.', data: out });
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

function handleSaveJemaat(token, data) {
  try {
    var session = getSecureSession(token);
    if (!session) return createJsonResponse({ status: 'error', message: 'Sesi tidak valid.' });
    data = data || {};
    var namaJemaat = String(data.namaJemaat || '').trim();
    if (!namaJemaat) return createJsonResponse({ status: 'error', message: 'Nama jemaat wajib diisi.' });
    var targetWilayah = session.role === 'admin_wilayah' ? session.wilayahId : (data.wilayahId || session.wilayahId || '');

    var sheet = getSheetByName('Jemaat');
    var headers = getHeaderRow('Jemaat');
    var lock = LockService.getScriptLock();
    try { lock.waitLock(10000); } catch (e) {}
    try {
      if (data.id) {
        var rowIdx = findRowIndexByValue('Jemaat', 0, data.id);
        if (rowIdx < 0) return createJsonResponse({ status: 'error', message: 'Jemaat tidak ditemukan.' });
        var existing = sheet.getRange(rowIdx, 1, 1, headers.length).getValues()[0];
        if (session.role === 'admin_wilayah' && String(existing[1]) !== String(session.wilayahId)) {
          return createJsonResponse({ status: 'error', message: 'Tidak diizinkan mengubah data wilayah lain!' });
        }
        var rowUpdate = [data.id, targetWilayah, namaJemaat, data.namaGereja || '', data.jumlahJiwa || 1, data.alamat || '', data.kontak || '', data.status || existing[7] || 'Aktif', new Date(), new Date()];
        sheet.getRange(rowIdx, 1, 1, headers.length).setValues([rowUpdate.slice(0, headers.length)]);
        saveLog(session.id, session.username, session.role, 'Memperbarui Jemaat: ' + namaJemaat);
        return createJsonResponse({ status: 'success', message: 'Jemaat berhasil diperbarui.' });
      } else {
        var newId = generateId('JEM');
        var newRow = [newId, targetWilayah, namaJemaat, data.namaGereja || '', data.jumlahJiwa || 1, data.alamat || '', data.kontak || '', data.status || 'Aktif', new Date(), new Date()];
        sheet.appendRow(newRow.slice(0, headers.length));
        saveLog(session.id, session.username, session.role, 'Menambah Jemaat: ' + namaJemaat);
        return createJsonResponse({ status: 'success', message: 'Jemaat berhasil disimpan.', data: { id: newId } });
      }
    } finally {
      lock.releaseLock();
    }
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

function handleDeleteJemaat(token, id) {
  try {
    var session = getSecureSession(token);
    if (!session) return createJsonResponse({ status: 'error', message: 'Sesi tidak valid.' });
    if (!id) return createJsonResponse({ status: 'error', message: 'ID jemaat wajib diisi.' });
    var sheet = getSheetByName('Jemaat');
    var headers = getHeaderRow('Jemaat');
    var rowIdx = findRowIndexByValue('Jemaat', 0, id);
    if (rowIdx < 0) return createJsonResponse({ status: 'error', message: 'Jemaat tidak ditemukan.' });
    var existing = sheet.getRange(rowIdx, 1, 1, headers.length).getValues()[0];
    if (session.role === 'admin_wilayah' && String(existing[1]) !== String(session.wilayahId)) {
      return createJsonResponse({ status: 'error', message: 'Tidak diizinkan menghapus data wilayah lain!' });
    }
    sheet.deleteRow(rowIdx);
    saveLog(session.id, session.username, session.role, 'Menghapus Jemaat ID: ' + id);
    return createJsonResponse({ status: 'success', message: 'Jemaat berhasil dihapus.' });
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

// ------------------------------------------------------------------------------
// PEMBAYARAN MODULE
// ------------------------------------------------------------------------------
function handleGetPembayaranList(token) {
  try {
    var session = getSecureSession(token);
    if (!session) return createJsonResponse({ status: 'error', message: 'Sesi tidak valid.' });
    var list = readSheetAsObjects('Pembayaran');
    var wilMap = {};
    readSheetAsObjects('Wilayah').forEach(function (w) { wilMap[String(w.id)] = w; });
    if (session.role === 'admin_wilayah') {
      list = list.filter(function (p) { return String(p.wilayahId) === String(session.wilayahId); });
    }
    var out = list.map(function (p) {
      var w = wilMap[String(p.wilayahId)];
      return { id: p.id, wilayahId: p.wilayahId, wilayahNama: w ? w.namaWilayah : p.wilayahId, jemaatId: p.jemaatId, namaJemaat: p.namaJemaat, bulan: p.bulan, tahun: p.tahun, nominal: toNumber(p.nominal), tanggal: normalizeDate(p.tanggal), buktiUrl: p.buktiUrl, metode: p.metode, status: p.status, catatan: p.catatan };
    });
    out.reverse();
    return createJsonResponse({ status: 'success', message: 'Daftar pembayaran.', data: out });
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

function handleSavePembayaran(token, data) {
  try {
    var session = getSecureSession(token);
    if (!session) return createJsonResponse({ status: 'error', message: 'Sesi tidak valid.' });
    data = data || {};
    var targetWilayah = session.role === 'admin_wilayah' ? session.wilayahId : (data.wilayahId || session.wilayahId || '');
    var namaJemaat = String(data.namaJemaat || '').trim();
    var nominal = toNumber(data.nominal);
    if (!namaJemaat || nominal <= 0) {
      return createJsonResponse({ status: 'error', message: 'Nama jemaat dan nominal wajib diisi.' });
    }

    var sheet = getSheetByName('Pembayaran');
    var headers = getHeaderRow('Pembayaran');
    var buktiUrl = data.buktiUrl || '';
    var buktiFileId = '';
    if (data.buktiBase64) {
      var saved = uploadBase64ToDrive(DRIVE_FOLDER_NAME, 'BUKTI_' + Date.now(), data.buktiBase64);
      buktiUrl = saved.url;
      buktiFileId = saved.fileId;
    }

    var lock = LockService.getScriptLock();
    try { lock.waitLock(10000); } catch (e) {}
    try {
      if (data.id) {
        var rowIdx = findRowIndexByValue('Pembayaran', 0, data.id);
        if (rowIdx < 0) return createJsonResponse({ status: 'error', message: 'Pembayaran tidak ditemukan.' });
        var existing = sheet.getRange(rowIdx, 1, 1, headers.length).getValues()[0];
        if (session.role === 'admin_wilayah' && String(existing[1]) !== String(session.wilayahId)) {
          return createJsonResponse({ status: 'error', message: 'Tidak diizinkan mengubah data wilayah lain!' });
        }
        var rowUpdate = [data.id, targetWilayah, data.jemaatId || existing[2] || '', namaJemaat, data.bulan || existing[4] || '', data.tahun || existing[5] || '', nominal, data.tanggal || new Date().toISOString().split('T')[0], buktiUrl || existing[8] || '', buktiFileId || existing[9] || '', data.metode || existing[10] || '', data.status || existing[11] || 'Lunas', data.catatan || existing[12] || '', new Date(), new Date()];
        sheet.getRange(rowIdx, 1, 1, headers.length).setValues([rowUpdate.slice(0, headers.length)]);
        saveLog(session.id, session.username, session.role, 'Memperbarui Pembayaran: ' + namaJemaat);
        return createJsonResponse({ status: 'success', message: 'Pembayaran berhasil diperbarui.' });
      } else {
        var newId = generateId('PAY');
        var statusAwal = 'Lunas';
        var newRow = [newId, targetWilayah, data.jemaatId || '', namaJemaat, data.bulan || '', data.tahun || '', nominal, data.tanggal || new Date().toISOString().split('T')[0], buktiUrl, buktiFileId, data.metode || 'Transfer', statusAwal, data.catatan || '', new Date(), new Date()];
        sheet.appendRow(newRow.slice(0, headers.length));
        saveLog(session.id, session.username, session.role, 'Mencatat Pembayaran Iuran untuk: ' + namaJemaat);
        if (session.role === 'admin_wilayah') {
          addNotification('admin_pusat', 'PUSAT', 'Setoran Iuran Baru', 'Wilayah ' + session.nama + ' mencatat setoran iuran Rp ' + nominal.toLocaleString('id-ID'), '#pembayaran');
        }
        return createJsonResponse({ status: 'success', message: 'Pembayaran berhasil disimpan.', data: { id: newId } });
      }
    } finally {
      lock.releaseLock();
    }
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

function handleVerifyPembayaran(token, id, status, catatan) {
  try {
    var session = getSecureSession(token);
    if (!session) return createJsonResponse({ status: 'error', message: 'Sesi tidak valid.' });
    if (session.role !== 'admin_pusat') return createJsonResponse({ status: 'error', message: 'Hanya Admin Pusat yang dapat memverifikasi.' });
    if (!id) return createJsonResponse({ status: 'error', message: 'ID pembayaran wajib diisi.' });
    var sheet = getSheetByName('Pembayaran');
    var headers = getHeaderRow('Pembayaran');
    var rowIdx = findRowIndexByValue('Pembayaran', 0, id);
    if (rowIdx < 0) return createJsonResponse({ status: 'error', message: 'Pembayaran tidak ditemukan.' });
    var existing = sheet.getRange(rowIdx, 1, 1, headers.length).getValues()[0];
    sheet.getRange(rowIdx, 12).setValue(status);
    if (catatan) sheet.getRange(rowIdx, 13).setValue(catatan);
    sheet.getRange(rowIdx, 15).setValue(new Date());
    addNotification('admin_wilayah', existing[1], 'Verifikasi Pembayaran', 'Pembayaran iuran ' + existing[3] + ' status: ' + status, '#pembayaran');
    saveLog(session.id, session.username, session.role, 'Verifikasi pembayaran ID ' + id + ' -> ' + status);
    return createJsonResponse({ status: 'success', message: 'Status verifikasi berhasil disimpan.' });
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

function handleDeletePembayaran(token, id) {
  try {
    var session = getSecureSession(token);
    if (!session) return createJsonResponse({ status: 'error', message: 'Sesi tidak valid.' });
    if (!id) return createJsonResponse({ status: 'error', message: 'ID pembayaran wajib diisi.' });
    var sheet = getSheetByName('Pembayaran');
    var headers = getHeaderRow('Pembayaran');
    var rowIdx = findRowIndexByValue('Pembayaran', 0, id);
    if (rowIdx < 0) return createJsonResponse({ status: 'error', message: 'Pembayaran tidak ditemukan.' });
    var existing = sheet.getRange(rowIdx, 1, 1, headers.length).getValues()[0];
    if (session.role === 'admin_wilayah' && String(existing[1]) !== String(session.wilayahId)) {
      return createJsonResponse({ status: 'error', message: 'Tidak diizinkan menghapus data wilayah lain!' });
    }
    sheet.deleteRow(rowIdx);
    saveLog(session.id, session.username, session.role, 'Menghapus Pembayaran ID: ' + id);
    return createJsonResponse({ status: 'success', message: 'Pembayaran berhasil dihapus.' });
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

// ------------------------------------------------------------------------------
// IURAN MODULE
// ------------------------------------------------------------------------------
function handleGetIuranList(token) {
  try {
    var session = getSecureSession(token);
    if (!session) return createJsonResponse({ status: 'error', message: 'Sesi tidak valid.' });
    var list = readSheetAsObjects('Iuran');
    if (session.role === 'admin_wilayah') {
      list = list.filter(function (i) { return String(i.wilayahId) === String(session.wilayahId); });
    }
    return createJsonResponse({ status: 'success', message: 'Daftar iuran.', data: list });
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

function handleSaveIuran(token, data) {
  try {
    var session = getSecureSession(token);
    if (!session) return createJsonResponse({ status: 'error', message: 'Sesi tidak valid.' });
    data = data || {};
    var nama = String(data.nama || '').trim();
    if (!nama) return createJsonResponse({ status: 'error', message: 'Nama iuran wajib diisi.' });
    var targetWilayah = session.role === 'admin_wilayah' ? session.wilayahId : (data.wilayahId || session.wilayahId || '');
    var sheet = getSheetByName('Iuran');
    var headers = getHeaderRow('Iuran');
    var lock = LockService.getScriptLock();
    try { lock.waitLock(10000); } catch (e) {}
    try {
      if (data.id) {
        var rowIdx = findRowIndexByValue('Iuran', 0, data.id);
        if (rowIdx < 0) return createJsonResponse({ status: 'error', message: 'Iuran tidak ditemukan.' });
        var existing = sheet.getRange(rowIdx, 1, 1, headers.length).getValues()[0];
        if (session.role === 'admin_wilayah' && String(existing[1]) !== String(session.wilayahId)) {
          return createJsonResponse({ status: 'error', message: 'Tidak diizinkan mengubah data wilayah lain!' });
        }
        var rowUpdate = [data.id, targetWilayah, nama, toNumber(data.nominal), data.periode || existing[4] || '', toNumber(data.target), data.status || existing[6] || 'Aktif', new Date(), new Date()];
        sheet.getRange(rowIdx, 1, 1, headers.length).setValues([rowUpdate.slice(0, headers.length)]);
        saveLog(session.id, session.username, session.role, 'Memperbarui Iuran: ' + nama);
        return createJsonResponse({ status: 'success', message: 'Iuran berhasil diperbarui.' });
      } else {
        var newId = generateId('IUR');
        var newRow = [newId, targetWilayah, nama, toNumber(data.nominal), data.periode || '', toNumber(data.target), data.status || 'Aktif', new Date(), new Date()];
        sheet.appendRow(newRow.slice(0, headers.length));
        saveLog(session.id, session.username, session.role, 'Menambah Iuran: ' + nama);
        return createJsonResponse({ status: 'success', message: 'Iuran berhasil disimpan.', data: { id: newId } });
      }
    } finally {
      lock.releaseLock();
    }
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

function handleDeleteIuran(token, id) {
  try {
    var session = getSecureSession(token);
    if (!session) return createJsonResponse({ status: 'error', message: 'Sesi tidak valid.' });
    if (!id) return createJsonResponse({ status: 'error', message: 'ID iuran wajib diisi.' });
    var sheet = getSheetByName('Iuran');
    var headers = getHeaderRow('Iuran');
    var rowIdx = findRowIndexByValue('Iuran', 0, id);
    if (rowIdx < 0) return createJsonResponse({ status: 'error', message: 'Iuran tidak ditemukan.' });
    var existing = sheet.getRange(rowIdx, 1, 1, headers.length).getValues()[0];
    if (session.role === 'admin_wilayah' && String(existing[1]) !== String(session.wilayahId)) {
      return createJsonResponse({ status: 'error', message: 'Tidak diizinkan menghapus data wilayah lain!' });
    }
    sheet.deleteRow(rowIdx);
    saveLog(session.id, session.username, session.role, 'Menghapus Iuran ID: ' + id);
    return createJsonResponse({ status: 'success', message: 'Iuran berhasil dihapus.' });
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

// ------------------------------------------------------------------------------
// PELAYANAN MODULE
// ------------------------------------------------------------------------------
function handleGetPelayananList(token) {
  try {
    var session = getSecureSession(token);
    if (!session) return createJsonResponse({ status: 'error', message: 'Sesi tidak valid.' });
    var list = readSheetAsObjects('Pelayanan');
    if (session.role === 'admin_wilayah') {
      list = list.filter(function (pl) { return String(pl.wilayahId) === String(session.wilayahId); });
    }
    return createJsonResponse({ status: 'success', message: 'Daftar pelayanan.', data: list });
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

function handleSavePelayanan(token, data) {
  try {
    var session = getSecureSession(token);
    if (!session) return createJsonResponse({ status: 'error', message: 'Sesi tidak valid.' });
    data = data || {};
    var nama = String(data.nama || '').trim();
    if (!nama) return createJsonResponse({ status: 'error', message: 'Nama pelayanan wajib diisi.' });
    var targetWilayah = session.role === 'admin_wilayah' ? session.wilayahId : (data.wilayahId || session.wilayahId || '');
    var sheet = getSheetByName('Pelayanan');
    var headers = getHeaderRow('Pelayanan');
    var lock = LockService.getScriptLock();
    try { lock.waitLock(10000); } catch (e) {}
    try {
      if (data.id) {
        var rowIdx = findRowIndexByValue('Pelayanan', 0, data.id);
        if (rowIdx < 0) return createJsonResponse({ status: 'error', message: 'Pelayanan tidak ditemukan.' });
        var existing = sheet.getRange(rowIdx, 1, 1, headers.length).getValues()[0];
        if (session.role === 'admin_wilayah' && String(existing[1]) !== String(session.wilayahId)) {
          return createJsonResponse({ status: 'error', message: 'Tidak diizinkan mengubah data wilayah lain!' });
        }
        var rowUpdate = [data.id, targetWilayah, nama, data.jenis || existing[3] || '', data.tanggal || existing[4] || '', data.deskripsi || existing[5] || '', data.status || existing[6] || 'Aktif', new Date(), new Date()];
        sheet.getRange(rowIdx, 1, 1, headers.length).setValues([rowUpdate.slice(0, headers.length)]);
        saveLog(session.id, session.username, session.role, 'Memperbarui Pelayanan: ' + nama);
        return createJsonResponse({ status: 'success', message: 'Pelayanan berhasil diperbarui.' });
      } else {
        var newId = generateId('PLY');
        var newRow = [newId, targetWilayah, nama, data.jenis || '', data.tanggal || '', data.deskripsi || '', data.status || 'Aktif', new Date(), new Date()];
        sheet.appendRow(newRow.slice(0, headers.length));
        saveLog(session.id, session.username, session.role, 'Menambah Pelayanan: ' + nama);
        return createJsonResponse({ status: 'success', message: 'Pelayanan berhasil disimpan.', data: { id: newId } });
      }
    } finally {
      lock.releaseLock();
    }
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

function handleDeletePelayanan(token, id) {
  try {
    var session = getSecureSession(token);
    if (!session) return createJsonResponse({ status: 'error', message: 'Sesi tidak valid.' });
    if (!id) return createJsonResponse({ status: 'error', message: 'ID pelayanan wajib diisi.' });
    var sheet = getSheetByName('Pelayanan');
    var headers = getHeaderRow('Pelayanan');
    var rowIdx = findRowIndexByValue('Pelayanan', 0, id);
    if (rowIdx < 0) return createJsonResponse({ status: 'error', message: 'Pelayanan tidak ditemukan.' });
    var existing = sheet.getRange(rowIdx, 1, 1, headers.length).getValues()[0];
    if (session.role === 'admin_wilayah' && String(existing[1]) !== String(session.wilayahId)) {
      return createJsonResponse({ status: 'error', message: 'Tidak diizinkan menghapus data wilayah lain!' });
    }
    sheet.deleteRow(rowIdx);
    saveLog(session.id, session.username, session.role, 'Menghapus Pelayanan ID: ' + id);
    return createJsonResponse({ status: 'success', message: 'Pelayanan berhasil dihapus.' });
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

// ------------------------------------------------------------------------------
// PENGUMUMAN MODULE
// ------------------------------------------------------------------------------
function handleGetPengumumanList(token) {
  try {
    var session = getSecureSession(token);
    if (!session) return createJsonResponse({ status: 'error', message: 'Sesi tidak valid.' });
    var list = readSheetAsObjects('Pengumuman');
    list.reverse();
    return createJsonResponse({ status: 'success', message: 'Daftar pengumuman.', data: list });
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

function handleSavePengumuman(token, data) {
  try {
    var session = getSecureSession(token);
    if (!session) return createJsonResponse({ status: 'error', message: 'Sesi tidak valid.' });
    if (session.role !== 'admin_pusat') return createJsonResponse({ status: 'error', message: 'Hanya Admin Pusat yang dapat membuat pengumuman.' });
    data = data || {};
    if (!data.judul || !data.isi) return createJsonResponse({ status: 'error', message: 'Judul dan isi pengumuman wajib diisi.' });

    var sheet = getSheetByName('Pengumuman');
    var headers = getHeaderRow('Pengumuman');
    var gambarUrl = data.gambarUrl || '';
    var gambarFileId = '';
    if (data.gambarBase64) {
      var saved = uploadBase64ToDrive(DRIVE_FOLDER_NAME, 'ANN_' + Date.now(), data.gambarBase64);
      gambarUrl = saved.url;
      gambarFileId = saved.fileId;
    }
    var lock = LockService.getScriptLock();
    try { lock.waitLock(10000); } catch (e) {}
    try {
      if (data.id) {
        var rowIdx = findRowIndexByValue('Pengumuman', 0, data.id);
        if (rowIdx < 0) return createJsonResponse({ status: 'error', message: 'Pengumuman tidak ditemukan.' });
        var existing = sheet.getRange(rowIdx, 1, 1, headers.length).getValues()[0];
        var rowUpdate = [data.id, data.judul, data.isi, gambarUrl || existing[3] || '', gambarFileId || existing[4] || '', data.status || existing[5] || 'Aktif', session.nama, new Date(), new Date()];
        sheet.getRange(rowIdx, 1, 1, headers.length).setValues([rowUpdate.slice(0, headers.length)]);
        saveLog(session.id, session.username, session.role, 'Memperbarui pengumuman: ' + data.judul);
        return createJsonResponse({ status: 'success', message: 'Pengumuman berhasil diperbarui.' });
      } else {
        var newId = generateId('ANN');
        var newRow = [newId, data.judul, data.isi, gambarUrl, gambarFileId, data.status || 'Aktif', session.nama, new Date(), new Date()];
        sheet.appendRow(newRow.slice(0, headers.length));
        addNotification('all', 'ALL', 'Pengumuman Baru', data.judul, '#pengumuman');
        saveLog(session.id, session.username, session.role, 'Membuat pengumuman: ' + data.judul);
        return createJsonResponse({ status: 'success', message: 'Pengumuman berhasil diterbitkan!', data: { id: newId } });
      }
    } finally {
      lock.releaseLock();
    }
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

function handleDeletePengumuman(token, id) {
  try {
    var session = getSecureSession(token);
    if (!session) return createJsonResponse({ status: 'error', message: 'Sesi tidak valid.' });
    if (session.role !== 'admin_pusat') return createJsonResponse({ status: 'error', message: 'Hanya Admin Pusat yang dapat menghapus pengumuman.' });
    if (!id) return createJsonResponse({ status: 'error', message: 'ID pengumuman wajib diisi.' });
    var sheet = getSheetByName('Pengumuman');
    var rowIdx = findRowIndexByValue('Pengumuman', 0, id);
    if (rowIdx < 0) return createJsonResponse({ status: 'error', message: 'Pengumuman tidak ditemukan.' });
    sheet.deleteRow(rowIdx);
    saveLog(session.id, session.username, session.role, 'Menghapus Pengumuman ID: ' + id);
    return createJsonResponse({ status: 'success', message: 'Pengumuman berhasil dihapus.' });
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

// ------------------------------------------------------------------------------
// NOTIFICATION & LOG MODULES
// ------------------------------------------------------------------------------
function handleGetNotifikasiList(token) {
  try {
    var session = getSecureSession(token);
    if (!session) return createJsonResponse({ status: 'error', message: 'Sesi tidak valid.' });
    var list = readSheetAsObjects('Notification');
    var filtered = list.filter(function (n) {
      var tr = String(n.targetRole);
      if (tr === 'all') return true;
      if (session.role === 'admin_pusat' && tr === 'admin_pusat') return true;
      if (session.role === 'admin_wilayah' && tr === 'admin_wilayah' && (String(n.wilayahId) === 'ALL' || String(n.wilayahId) === String(session.wilayahId))) return true;
      return false;
    });
    filtered.reverse();
    return createJsonResponse({ status: 'success', message: 'Daftar notifikasi.', data: filtered });
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

function handleMarkNotificationRead(token, id) {
  try {
    var session = getSecureSession(token);
    if (!session) return createJsonResponse({ status: 'error', message: 'Sesi tidak valid.' });
    if (!id) return createJsonResponse({ status: 'error', message: 'ID notifikasi wajib diisi.' });
    var sheet = getSheetByName('Notification');
    var rowIdx = findRowIndexByValue('Notification', 0, id);
    if (rowIdx < 0) return createJsonResponse({ status: 'error', message: 'Notifikasi tidak ditemukan.' });
    sheet.getRange(rowIdx, 7).setValue('Dibaca');
    return createJsonResponse({ status: 'success', message: 'Notifikasi ditandai dibaca.' });
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

function handleGetLogList(token) {
  try {
    var session = getSecureSession(token);
    if (!session) return createJsonResponse({ status: 'error', message: 'Sesi tidak valid.' });
    var list = readSheetAsObjects('Log');
    if (session.role === 'admin_wilayah') {
      list = list.filter(function (l) { return String(l.userId) === String(session.id); });
    }
    list.reverse();
    return createJsonResponse({ status: 'success', message: 'Daftar log.', data: list.slice(0, 100) });
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

// ------------------------------------------------------------------------------
// LAPORAN MODULE
// ------------------------------------------------------------------------------
function handleGetLaporanList(token) {
  try {
    var session = getSecureSession(token);
    if (!session) return createJsonResponse({ status: 'error', message: 'Sesi tidak valid.' });
    var list = readSheetAsObjects('Laporan');
    if (session.role === 'admin_wilayah') {
      list = list.filter(function (l) { return String(l.wilayahId) === String(session.wilayahId); });
    }
    list.reverse();
    return createJsonResponse({ status: 'success', message: 'Daftar laporan.', data: list });
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

function handleSaveLaporan(token, data) {
  try {
    var session = getSecureSession(token);
    if (!session) return createJsonResponse({ status: 'error', message: 'Sesi tidak valid.' });
    data = data || {};
    var judul = String(data.judul || '').trim();
    if (!judul) return createJsonResponse({ status: 'error', message: 'Judul laporan wajib diisi.' });
    var targetWilayah = session.role === 'admin_wilayah' ? session.wilayahId : (data.wilayahId || session.wilayahId || '');

    var sheet = getSheetByName('Laporan');
    var headers = getHeaderRow('Laporan');
    var fileUrl = data.fileUrl || '';
    if (data.fileBase64) {
      var saved = uploadBase64ToDrive(DRIVE_FOLDER_NAME, 'LAP_' + Date.now(), data.fileBase64);
      fileUrl = saved.url;
    }
    var lock = LockService.getScriptLock();
    try { lock.waitLock(10000); } catch (e) {}
    try {
      if (data.id) {
        var rowIdx = findRowIndexByValue('Laporan', 0, data.id);
        if (rowIdx < 0) return createJsonResponse({ status: 'error', message: 'Laporan tidak ditemukan.' });
        var existing = sheet.getRange(rowIdx, 1, 1, headers.length).getValues()[0];
        if (session.role === 'admin_wilayah' && String(existing[1]) !== String(session.wilayahId)) {
          return createJsonResponse({ status: 'error', message: 'Tidak diizinkan mengubah data wilayah lain!' });
        }
        var rowUpdate = [data.id, targetWilayah, judul, data.jenis || existing[3] || '', data.isi || existing[4] || '', fileUrl || existing[5] || '', data.status || existing[6] || 'Aktif', session.nama, new Date(), new Date()];
        sheet.getRange(rowIdx, 1, 1, headers.length).setValues([rowUpdate.slice(0, headers.length)]);
        saveLog(session.id, session.username, session.role, 'Memperbarui Laporan: ' + judul);
        return createJsonResponse({ status: 'success', message: 'Laporan berhasil diperbarui.' });
      } else {
        var newId = generateId('LAP');
        var newRow = [newId, targetWilayah, judul, data.jenis || '', data.isi || '', fileUrl, data.status || 'Aktif', session.nama, new Date(), new Date()];
        sheet.appendRow(newRow.slice(0, headers.length));
        saveLog(session.id, session.username, session.role, 'Menambah Laporan: ' + judul);
        return createJsonResponse({ status: 'success', message: 'Laporan berhasil disimpan.', data: { id: newId } });
      }
    } finally {
      lock.releaseLock();
    }
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

function handleDeleteLaporan(token, id) {
  try {
    var session = getSecureSession(token);
    if (!session) return createJsonResponse({ status: 'error', message: 'Sesi tidak valid.' });
    if (!id) return createJsonResponse({ status: 'error', message: 'ID laporan wajib diisi.' });
    var sheet = getSheetByName('Laporan');
    var headers = getHeaderRow('Laporan');
    var rowIdx = findRowIndexByValue('Laporan', 0, id);
    if (rowIdx < 0) return createJsonResponse({ status: 'error', message: 'Laporan tidak ditemukan.' });
    var existing = sheet.getRange(rowIdx, 1, 1, headers.length).getValues()[0];
    if (session.role === 'admin_wilayah' && String(existing[1]) !== String(session.wilayahId)) {
      return createJsonResponse({ status: 'error', message: 'Tidak diizinkan menghapus data wilayah lain!' });
    }
    sheet.deleteRow(rowIdx);
    saveLog(session.id, session.username, session.role, 'Menghapus Laporan ID: ' + id);
    return createJsonResponse({ status: 'success', message: 'Laporan berhasil dihapus.' });
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

// ------------------------------------------------------------------------------
// PROFIL & PASSWORD MODULES
// ------------------------------------------------------------------------------
function handleUpdateProfil(token, data) {
  try {
    var session = getSecureSession(token);
    if (!session) return createJsonResponse({ status: 'error', message: 'Sesi tidak valid.' });
    data = data || {};

    var sheet = getSheetByName('Users');
    var headers = getHeaderRow('Users');
    var rowIdx = findRowIndexByValue('Users', 0, session.id);
    if (rowIdx < 0) return createJsonResponse({ status: 'error', message: 'Pengguna tidak ditemukan.' });
    var existing = sheet.getRange(rowIdx, 1, 1, headers.length).getValues()[0];

    var avatarUrl = existing[8];
    if (data.avatarBase64) {
      var saved = uploadBase64ToDrive(DRIVE_FOLDER_NAME, session.username + '_profile', data.avatarBase64);
      avatarUrl = saved.url || avatarUrl;
    }

    var nama = data.nama || existing[6];
    var phone = data.phone || existing[7];
    sheet.getRange(rowIdx, 7).setValue(nama);
    sheet.getRange(rowIdx, 8).setValue(phone);
    sheet.getRange(rowIdx, 9).setValue(avatarUrl);
    sheet.getRange(rowIdx, 12).setValue(new Date());

    session.nama = nama;
    session.phone = phone;
    session.avatarUrl = avatarUrl;
    refreshSessionCache(token, session);

    saveLog(session.id, session.username, session.role, 'Memperbarui profil pengguna');
    return createJsonResponse({
      status: 'success',
      message: 'Profil berhasil diperbarui.',
      data: { id: session.id, nama: nama, phone: phone, avatarUrl: avatarUrl, email: session.email, role: session.role, wilayahId: session.wilayahId }
    });
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

function handleChangePassword(token, oldPass, newPass) {
  try {
    var session = getSecureSession(token);
    if (!session) return createJsonResponse({ status: 'error', message: 'Sesi tidak valid.' });
    if (!oldPass || !newPass) return createJsonResponse({ status: 'error', message: 'Password lama dan baru wajib diisi.' });
    if (String(newPass).length < 6) return createJsonResponse({ status: 'error', message: 'Password baru minimal 6 karakter.' });

    var sheet = getSheetByName('Users');
    var rowIdx = findRowIndexByValue('Users', 0, session.id);
    if (rowIdx < 0) return createJsonResponse({ status: 'error', message: 'Pengguna tidak ditemukan.' });
    var existing = sheet.getRange(rowIdx, 1, 1, 12).getValues()[0];
    if (String(existing[3]) !== hashPassword(oldPass)) {
      return createJsonResponse({ status: 'error', message: 'Password lama salah!' });
    }
    sheet.getRange(rowIdx, 4).setValue(hashPassword(newPass));
    sheet.getRange(rowIdx, 12).setValue(new Date());
    saveLog(session.id, session.username, session.role, 'Mengubah password akun');
    return createJsonResponse({ status: 'success', message: 'Password berhasil diubah!' });
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}

// ------------------------------------------------------------------------------
// UPLOAD FILE HELPER TO GOOGLE DRIVE
// ------------------------------------------------------------------------------
function uploadBase64ToDrive(subFolderName, fileName, base64Data) {
  try {
    var folder = getDriveFolder();
    var parts = String(base64Data).split(',');
    var contentType = 'image/png';
    if (parts[0] && parts[0].indexOf(':') > -1) {
      contentType = parts[0].split(';')[0].replace('data:', '');
    }
    var b64 = parts.length > 1 ? parts[1] : parts[0];
    var decoded = Utilities.base64Decode(b64);
    var ext = (contentType.split('/')[1] || 'png').split(';')[0];
    var blob = Utilities.newBlob(decoded, contentType, fileName + '.' + ext);
    var file = folder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    return {
      fileId: file.getId(),
      url: 'https://lh3.googleusercontent.com/d/' + file.getId(),
      filename: file.getName()
    };
  } catch (err) {
    Logger.log('Save file error: ' + err.message);
    return { fileId: '', url: '', filename: '' };
  }
}

function handleUploadFile(token, payload) {
  try {
    var session = getSecureSession(token);
    if (!session) return createJsonResponse({ status: 'error', message: 'Sesi tidak valid.' });
    if (!payload.base64) return createJsonResponse({ status: 'error', message: 'Data file tidak ditemukan.' });

    var saved = uploadBase64ToDrive(DRIVE_FOLDER_NAME, payload.filename || 'FILE_' + Date.now(), payload.base64);
    if (!saved.fileId) {
      return createJsonResponse({ status: 'error', message: 'Upload gagal.' });
    }
    return createJsonResponse({
      status: 'success',
      message: 'Upload berhasil.',
      data: { url: saved.url, fileId: saved.fileId, filename: saved.filename }
    });
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.message });
  }
}
