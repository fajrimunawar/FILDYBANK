/* FILDYBANK Brankas Data Store */
const VAULT_STORAGE_KEY = "fildybank_vault_data_v1";
const VAULT_JSON_FILE = "brankas-dokumen.json";

const FildyVault = (() => {
  let linkedFileHandle = null;

  function createEmptyVault() {
    return {
      brand: "FILDYBANK",
      module: "Brankas Dokumen",
      storage_key: VAULT_STORAGE_KEY,
      updated_at: new Date().toISOString(),
      dokumen: [],
      aset: [],
      catatan: [],
      tabungan: [],
      agenda: [],
      pemasukan: [],
      pengeluaran: [],
      pajak: []
    };
  }

  function sanitizeVaultData(vaultObj) {
    const base = vaultObj && typeof vaultObj === "object" ? vaultObj : {};
    const cleanedDocs = (Array.isArray(base.dokumen) ? base.dokumen : []).filter((item) => {
      if (!item) return false;
      const isLegacySample =
        item.judul === "Akta & Legalitas Utama" &&
        item.tanggal === "2026-12-01" &&
        item.status === "Terarsip";
      return !isLegacySample;
    });

    return {
      ...createEmptyVault(),
      ...base,
      dokumen: cleanedDocs,
      updated_at: new Date().toISOString()
    };
  }

  function readVault() {
    try {
      const raw = localStorage.getItem(VAULT_STORAGE_KEY);
      if (!raw) return createEmptyVault();
      const sanitized = sanitizeVaultData(JSON.parse(raw));
      localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(sanitized));
      return sanitized;
    } catch (err) {
      return createEmptyVault();
    }
  }

  function writeVault(vaultObj) {
    const sanitized = sanitizeVaultData(vaultObj);
    localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(sanitized));
    if (linkedFileHandle) {
      flushToLinkedFile(sanitized).catch(() => {});
    }
    return sanitized;
  }

  async function flushToLinkedFile(vaultData) {
    if (!linkedFileHandle) return false;
    try {
      const writable = await linkedFileHandle.createWritable();
      await writable.write(JSON.stringify(vaultData, null, 2));
      await writable.close();
      return true;
    } catch (err) {
      return false;
    }
  }

  async function linkLocalVaultFile() {
    if (!window.showSaveFilePicker) {
      return { ok: false, reason: "unsupported" };
    }
    try {
      linkedFileHandle = await window.showSaveFilePicker({
        suggestedName: VAULT_JSON_FILE,
        types: [
          {
            description: "File Brankas Dokumen JSON",
            accept: { "application/json": [".json"] }
          }
        ]
      });
      await flushToLinkedFile(readVault());
      return { ok: true, fileName: linkedFileHandle.name || VAULT_JSON_FILE };
    } catch (err) {
      if (err && err.name === "AbortError") {
        return { ok: false, reason: "cancelled" };
      }
      return { ok: false, reason: "error" };
    }
  }

  function isFileLinked() {
    return Boolean(linkedFileHandle);
  }

  function getLinkedFileName() {
    return linkedFileHandle ? (linkedFileHandle.name || VAULT_JSON_FILE) : null;
  }

  async function importVaultFromFile(file) {
    if (!file) return { ok: false, message: "Berkas tidak dipilih." };
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const merged = sanitizeVaultData(parsed);
      localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(merged));
      if (linkedFileHandle) {
        await flushToLinkedFile(merged);
      }
      return { ok: true, data: merged };
    } catch (err) {
      return { ok: false, message: "Format file JSON brankas tidak valid." };
    }
  }

  function downloadVaultSnapshot(vaultData) {
    const payload = JSON.stringify(sanitizeVaultData(vaultData || readVault()), null, 2);
    const blob = new Blob([payload], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = VAULT_JSON_FILE;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return {
    VAULT_STORAGE_KEY,
    VAULT_JSON_FILE,
    createEmptyVault,
    readVault,
    writeVault,
    linkLocalVaultFile,
    isFileLinked,
    getLinkedFileName,
    importVaultFromFile,
    downloadVaultSnapshot
  };
})();