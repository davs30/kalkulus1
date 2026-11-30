const STORAGE_KEY = "kalkulus1_pwa_state_v1";
const JUMLAH_SOAL_HARIAN = 5;

let semuaSoal = [];
let state = muatState();

function getTanggalHariIni() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function tambahHari(tanggalStr, jumlahHari) {
  const [y, m, d] = tanggalStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + jumlahHari);
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, "0");
  const nd = String(dt.getDate()).padStart(2, "0");
  return `${ny}-${nm}-${nd}`;
}

function muatState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { history: {}, dailySet: { date: "", ids: [] } };
    const parsed = JSON.parse(raw);
    return {
      history: parsed.history || {},
      dailySet: parsed.dailySet || { date: "", ids: [] }
    };
  } catch {
    return { history: {}, dailySet: { date: "", ids: [] } };
  }
}

function simpanState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

// Acak deterministik berbasis tanggal agar soal hari ini tidak berubah saat refresh
function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pilihSoalHarian(daftarSoal, today) {
  // Jika set hari ini sudah tersimpan dan ID masih valid, pakai yang sama
  if (state.dailySet.date === today && state.dailySet.ids.length > 0) {
    const soalValid = state.dailySet.ids
      .map((id) => daftarSoal.find((s) => s.id === id))
      .filter(Boolean);
    if (soalValid.length > 0) return soalValid;
  }

  // Hitung prioritas tiap soal (angka lebih kecil = lebih diprioritaskan)
  const kandidat = daftarSoal.map((soal) => {
    const h = state.history[soal.id];
    let prioritas = 2; // default: belum pernah dikerjakan

    if (h) {
      if (h.status === "lupa" || (h.nextDue && h.nextDue <= today)) {
        prioritas = 1; // lupa atau sudah jatuh tempo ulasan
      } else if (h.status === "ragu") {
        prioritas = 3;
      } else {
        prioritas = 4; // paham & belum jatuh tempo
      }
    }

    return {
      soal,
      prioritas,
      tieBreaker: hashSeed(`${today}-${soal.id}`)
    };
  });

  kandidat.sort((a, b) => {
    if (a.prioritas !== b.prioritas) return a.prioritas - b.prioritas;
    return a.tieBreaker - b.tieBreaker;
  });

  const terpilih = kandidat.slice(0, JUMLAH_SOAL_HARIAN).map((k) => k.soal);
  state.dailySet = {
    date: today,
    ids: terpilih.map((s) => s.id)
  };
  simpanState();
  return terpilih;
}

function tandaiStatus(soalId, statusBaru) {
  const today = getTanggalHariIni();
  const prev = state.history[soalId];

  let intervalBaru = 1;
  if (statusBaru === "lupa") {
    intervalBaru = 1;
  } else if (statusBaru === "ragu") {
    intervalBaru = 3;
  } else if (statusBaru === "paham") {
    intervalBaru = prev && prev.status === "paham"
      ? Math.min((prev.interval || 7) * 2, 60)
      : 7;
  }

  state.history[soalId] = {
    status: statusBaru,
    lastReviewed: today,
    interval: intervalBaru,
    nextDue: tambahHari(today, intervalBaru)
  };

  simpanState();
  renderAplikasi();
}

function renderRumus(el) {
  if (typeof renderMathInElement === "function") {
    renderMathInElement(el, {
      delimiters: [
        { left: "$$", right: "$$", display: true },
        { left: "$", right: "$", display: false }
      ],
      throwOnError: false
    });
  }
}

function renderAplikasi() {
  const today = getTanggalHariIni();
  document.getElementById("tanggal-hari-ini").textContent = `Tanggal: ${today}`;

  const soalHariIni = pilihSoalHarian(semuaSoal, today);
  const container = document.getElementById("app-container");
  container.innerHTML = "";

  let selesaiHariIni = 0;

  soalHariIni.forEach((soal, index) => {
    const h = state.history[soal.id];
    const dinilaiHariIni = h && h.lastReviewed === today;
    if (dinilaiHariIni) selesaiHariIni++;

    const statusAktif = dinilaiHariIni ? h.status : null;
    const teksRiwayat = h
      ? `Terakhir: ${h.status.toUpperCase()} (ulas lagi ${h.nextDue})`
      : "Belum pernah diulas";

    const card = document.createElement("article");
    card.className = "card";
    card.innerHTML = `
      <div class="card-header">
        <span class="badge-topik">Soal ${index + 1} • ${soal.topik}</span>
        <span class="badge-status">${teksRiwayat}</span>
      </div>
      <div class="question-text">${soal.pertanyaan}</div>
      <div class="action-row">
        <button type="button" class="btn-secondary btn-toggle-hint">Tampilkan Petunjuk</button>
        <button type="button" class="btn-secondary btn-toggle-sol">Tampilkan Pembahasan</button>
      </div>
      <div class="info-box hint-box hidden"><strong>Petunjuk:</strong> ${soal.petunjuk}</div>
      <div class="info-box solution-box hidden"><strong>Pembahasan:</strong> ${soal.pembahasan}</div>
      <div class="rating-row">
        <button type="button" class="btn-lupa ${statusAktif === "lupa" ? "active" : ""}">Lupa (1 hari)</button>
        <button type="button" class="btn-ragu ${statusAktif === "ragu" ? "active" : ""}">Ragu (3 hari)</button>
        <button type="button" class="btn-paham ${statusAktif === "paham" ? "active" : ""}">Paham</button>
      </div>
    `;

    const btnHint = card.querySelector(".btn-toggle-hint");
    const boxHint = card.querySelector(".hint-box");
    btnHint.addEventListener("click", () => {
      const hidden = boxHint.classList.toggle("hidden");
      btnHint.textContent = hidden ? "Tampilkan Petunjuk" : "Sembunyikan Petunjuk";
    });

    const btnSol = card.querySelector(".btn-toggle-sol");
    const boxSol = card.querySelector(".solution-box");
    btnSol.addEventListener("click", () => {
      const hidden = boxSol.classList.toggle("hidden");
      btnSol.textContent = hidden ? "Tampilkan Pembahasan" : "Sembunyikan Pembahasan";
    });

    card.querySelector(".btn-lupa").addEventListener("click", () => tandaiStatus(soal.id, "lupa"));
    card.querySelector(".btn-ragu").addEventListener("click", () => tandaiStatus(soal.id, "ragu"));
    card.querySelector(".btn-paham").addEventListener("click", () => tandaiStatus(soal.id, "paham"));

    container.appendChild(card);
  });

  // Update progress bar harian
  const totalTarget = soalHariIni.length;
  const persen = totalTarget > 0 ? Math.round((selesaiHariIni / totalTarget) * 100) : 0;
  document.getElementById("progress-text").textContent = `${selesaiHariIni} / ${totalTarget} Selesai`;
  document.getElementById("progress-fill").style.width = `${persen}%`;

  // Update statistik global
  let paham = 0, ragu = 0, lupa = 0;
  Object.values(state.history).forEach((item) => {
    if (item.status === "paham") paham++;
    else if (item.status === "ragu") ragu++;
    else if (item.status === "lupa") lupa++;
  });
  document.getElementById("stats-bar").textContent =
    `Total Bank Soal: ${semuaSoal.length} | Paham: ${paham} | Ragu: ${ragu} | Lupa: ${lupa}`;

  renderRumus(container);
}

function setupBackup() {
  document.getElementById("btn-export").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `progres-kalkulus1-${getTanggalHariIni()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  document.getElementById("input-import").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (!data || typeof data.history !== "object") {
          throw new Error("Format file tidak sesuai.");
        }
        state = {
          history: data.history,
          dailySet: data.dailySet || { date: "", ids: [] }
        };
        simpanState();
        renderAplikasi();
        alert("Progres berhasil diimpor.");
      } catch (err) {
        alert("Gagal mengimpor file: " + err.message);
      }
    };
    reader.readAsText(file);
  });
}

async function init() {
  setupBackup();

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }

  try {
    const res = await fetch("./soal.json");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    semuaSoal = await res.json();
    renderAplikasi();
  } catch (err) {
    document.getElementById("app-container").innerHTML = `
      <div class="error-msg">
        <strong>Gagal memuat soal.json.</strong><br>
        Pastikan aplikasi dibuka lewat Live Server di VS Code atau GitHub Pages (bukan klik ganda file HTML), dan periksa sintaks JSON.<br>
        Detail error: ${err.message}
      </div>
    `;
  }
}

window.addEventListener("DOMContentLoaded", init);