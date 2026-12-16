# Dari video VFX ke suara game

## Panggilan cepat

Jalankan contoh dari akar skill. Jika bekerja di proyek lain, gunakan path absolut ke `scripts/vfx-sfx.mjs` dan simpan hasil di folder baru dalam proyek pengguna. Kutip path yang mengandung spasi. Pilih klip yang mewakili satu rangkaian gerak. File sumber tetap utuh.

```sh
node scripts/vfx-sfx.mjs "portal.mp4" --out output-v4/portal --style auto
node scripts/vfx-sfx.mjs "ombak.mp4" --start 18 --crop .02 .366 .96 .28 --style water --out output-v4/ombak
```

1. Amati awal gerak, perubahan material, puncak, jeda dan sisa gerak. Pakai [studi delapan video](../examples/studi-sfx/README.md) untuk memilih karakter bunyi. Contohnya, beri ruang sebelum gelombang pecah dan sisakan desis setelahnya. Hindari meniru rekaman referensi.
2. Jalankan render langsung untuk aksi tunggal. Untuk montase, pilih `--start` dan `--end` dalam detik dari frame pertama video, akhir eksklusif. Rentang maksimal 60 detik atau 7.200 frame per proses, mana yang tercapai dulu. Format lokal MP4, M4V, MOV, WebM, AVI atau MKV. Gunakan `--analyze-only` untuk meninjau kandidat dahulu.
3. Bandingkan `analysis.json`, `plan.json` dan video. Deteksi menghitung gerak lokal dan global, warna, serta kilatan pada gambar 112 × 64. Kamera, potongan adegan dan UI juga bisa memicunya. `--crop X Y W H` memakai pecahan 0–1 dari kiri atas untuk membatasi area analisis. Preview mempertahankan bingkai penuh.
4. Pilih gaya `arcane`, `fire`, `shadow`, `storm` atau `water`. `auto` mengusulkan warna bunyi dari kontras dan cahaya. Pilih `water` sendiri untuk air karena warna biru juga sering dipakai untuk listrik. Atur `--intensity` antara 0.3 dan 1.6, `--seed` untuk variasi. Jika visual statis atau ambigu, periksa manual. Tanpa kandidat, render berhenti dengan rencana kosong yang dapat diisi.
5. Putar `preview.mp4` dan dengarkan `mix.wav` tanpa visual. Periksa apakah puncak sesuai frame dan sisa bunyi cukup singkat saat aksi diulang. Lihat `report.json`, `cue-qa.json` dan `previewCutSamples` dalam `cues.json`. Beri tahu pengguna bila hanya memeriksa angka. Serahkan tautan hasil lokal. Jangan mengunggah footage atau memasang aset ke game tanpa permintaan.

## Koreksi timing

Salin `plan.json` menjadi `edit.json`. Hapus kandidat dari pergantian kamera, rapikan tumpang tindih, ubah peran lalu urutkan berdasarkan `atMs`. Nol berarti frame pertama yang dipilih. `motion.csv` mencatat waktu sumber dan relatif dalam mikrodetik. Pertahankan `sourceStartUs` dan `durationUs` bila ada. Pakai segmen asal yang sama saat render ulang.

Contoh praktis pada [duel-A](../assets/reference-lab/duel-A.mp4) memperlihatkan sapuan yang dimulai sekitar 367 ms dan kilatan kecil di frame 30 pada 500 ms. Bila deteksi serupa hanya menemukan sapuan, sisipkan `burst` pada waktu kilatan dan kecilkan sapuannya. Pastikan posisi puncak lewat gambar. Rencana berikut memberi contoh untuk klip portal dengan timing yang berbeda.

```json
{
  "version": 1, "style": "arcane", "seed": 415, "intensity": 1,
  "events": [
    {"atMs": 100, "role": "charge", "durationMs": 700, "strength": 0.55},
    {"atMs": 800, "role": "burst", "durationMs": 680, "strength": 1},
    {"atMs": 1120, "role": "decay", "durationMs": 560, "strength": 0.45}
  ]
}
```

```sh
node scripts/vfx-sfx.mjs "portal.mp4" --plan edit.json --out output-v4/portal-b
```

- Peran `rise` untuk awalan, `charge` untuk energi tertahan, `sweep` untuk sapuan, `burst` untuk aksen visual, `spark` untuk detail kecil, `decay` untuk sisa bunyi. Saat aksi batal, pangkas `charge`, hapus pelepasan dan tambahkan `cancel` secara manual.
- Maksimal 240 cue. Durasi 45–8.000 ms, kekuatan 0.05–1.5. Pertahankan seed per event untuk menjaga karakter saat memindahkan waktu. `--seed` menetapkan ulang seluruh seed. Simpan plan dan versi perangkat lunak untuk reproduksi.
- `wav/` berisi cue utuh yang dinormalisasi per file. `stems/` berisi motion, body, detail dan tail sepanjang klip, termasuk penyesuaian level saat puncak. Jumlah keempat track pada gain 0 dB menghasilkan mix PCM mono 16-bit 48 kHz. Akhir preview dapat memotong ekor cue. Jangan menumpuk mix dengan stem.
- Untuk Roblox atau engine lain, hubungkan gerak ke marker animasi yang sudah diverifikasi. Tunggu event gameplay terkonfirmasi untuk hit, block atau hasil lainnya. Nama marker pada `cues.json` masih usulan. [Panduan runtime](runtime-integration-v25.md).

## Foley opsional

Tambahkan `--foley library.json` hanya untuk bahan yang diizinkan. Letakkan WAV PCM16 mono 48 kHz sepanjang 10 ms–8 detik di samping JSON. Ganti catatan hak pakai dengan informasi sebenarnya.

```json
{"burst":{"file":"air.wav","rights":"Rekaman air milik tim, izin proyek disimpan bersama sumber","semitones":-3,"gainDb":-10}}
```

Pitch mengubah kecepatan putar (±12 semitone). Gain antara −48 dan 0 dB. Lapisan ditambahkan ke track detail sesuai durasi cue. Manifest merekam SHA-256 dan deklarasi hak pakai. Operator tetap harus memeriksa izin sumber.

## Audacity

- **Tanpa kontrol eksternal** — Buka `stems/audacity.lof` lewat File → Open atau impor empat WAV bersama-sama. Impor `labels.txt` lewat File → Import → Labels bila membutuhkan penanda waktu. Simpan sebagai AUP3. [Format LOF Audacity](https://manual.audacityteam.org/man/lof_files.html).
- **Sesi otomatis** — Di komputer tepercaya, buka Audacity yang mendukung `mod-script-pipe` (diuji pada Windows dengan 3.7.9). Aktifkan lewat Preferences → Modules, mulai ulang Audacity, tutup dialog pembuka dan biarkan satu proyek kosong aktif. Tambahkan `--audacity` ke perintah render. Program memeriksa track, membuka proyek baru, mengimpor empat WAV dan menyimpan `session.aup3`. Label tetap file terpisah. Tutup proyek dengan benar sebelum menyalin AUP3. Nonaktifkan modul dan mulai ulang setelah selesai karena modul menerima perintah program lokal. [Panduan scripting dan peringatan Audacity](https://manual.audacityteam.org/man/scripting.html).
- Jika koneksi gagal, perintah memberi status gagal, namun WAV, LOF dan MP4 yang sudah selesai tetap tersedia. Periksa proyek yang mungkin terbuka sebagian. Jalankan `python scripts/audacity_bridge.py "output-v4/portal"` hanya pada folder hasil tepercaya bila sudah siap dan belum ada `session.aup3`. Skrip tidak menutup proyek pengguna atau mengubah preferensi.

## Persiapan dan pemeriksaan

Gunakan Node.js 20+, Python 3.10+ dan NumPy (`python -m pip install numpy` di lingkungan Python pilihan), serta [FFmpeg dan FFprobe](https://ffmpeg.org/download.html) dari satu paket modern dengan libx264, AAC, showinfo dan [loudnorm](https://ffmpeg.org/ffmpeg-filters.html#loudnorm). Pengukuran LUFS dan true peak memakai nilai input loudnorm. Nilai kosong bisa terjadi pada klip pendek. Audacity hanya diperlukan untuk membuka atau menyimpan sesi. Dependensi dan video pribadi tidak dibundel.

Launcher mencari `SFX_PYTHON`, virtualenv, runtime Codex, lalu Python sistem. Pilih folder FFmpeg dengan `--ffmpeg-bin` atau `SFX_FFMPEG_BIN`. Selanjutnya pencarian memakai `.sfx-local/ffmpeg-bin.txt` berisi path absolut, `.sfx-local/ffmpeg/*/bin` di akar skill, lalu PATH. Gunakan folder keluaran baru setiap kali agar versi sebelumnya aman.

```sh
node --test tests/*.test.mjs
python -B -m unittest discover -s tests -p "test_vfx_sfx.py" -v
node scripts/check-cue-pack.mjs output-v4/portal/cues.json --rendered
```

Validator cue berjalan otomatis pada render. FFprobe membandingkan waktu tiap frame preview (toleransi 1 ms), titik awal audio (2 ms) dan durasi audio (50 ms). Ini hanya mengukur file. Nilai tersebut tidak membuktikan ketepatan persepsi, latensi perangkat atau sinkronisasi di engine.
