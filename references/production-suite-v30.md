# Production Suite v3.0

Tiga mini-demo menggunakan audio asli sintesis Golden Pack. Masing-masing punya brief, daftar event, cue sheet, render, dan bukti jenis event mana yang ditolak. WAV adalah hasil mixing Node offline; label “terdengar di engine” hanya berlaku untuk capture native yang disebut dalam laporan runtime.

## Ulang dalam lima langkah

1. Buka [demo pemutar lokal](../assets/production-v30/index.html). Pilih action, puzzle, atau exploration.
2. [Baca scene dan event aslinya](../assets/production-v30/scenes.json). Untuk latihan baru, ubah satu hal yang bisa didengar: material, panjang tail, atau masking dalam mix. Tulis prediksi pada cue sheet.
3. Dari folder yang berisi SKILL.md, jalankan `node scripts/render-production-v30.mjs ./output-demo-baru`. Folder keluaran harus belum ada. Skrip menguji cue mana yang diterima, memeriksa checksum WAV sumber, dan menolak puncak mix yang clipping. Daftar aset pada cue sheet demo relatif ke folder `assets/golden`.
   Untuk Review Studio, gunakan `output-demo-baru/action.wav` dengan `output-demo-baru/action.review-log.json`. Keduanya memakai jam sintetis yang sama; bukan timestamp engine.
4. Cocokkan event yang sah dengan laporan JSON. Untuk engine pakai [runtime integration](runtime-integration-v25.md). Jangan menyamakan sample onset file dengan keterlambatan device.
5. Jalankan `node --test tests/*.test.mjs`. Untuk uji dengar yang bermakna, acak cue, samakan level, ulangi dalam mix, dan catat perangkat serta jumlah pendengar. Ketika hasil pilot belum tersedia, beri status “menunggu uji” alih-alih meluluskan estimasi otomatis.

## Tiga cue penting untuk dievaluasi

- **Action:** output menerima 8 bunyi dan menolak tiga event (prediksi, duplicate hit, VFX). Dua kontak sah pada satu cast tetap terdengar. Cek apakah crit masih berbeda ketika kontak berikutnya menyusul.
- **Puzzle/cozy:** output menerima 5 bunyi dan menolak empat event ganda/VFX. Cek apakah error terdengar sebagai penolakan bahkan tanpa membaca UI.
- **Exploration:** output menerima 7 bunyi dan menolak satu event visual. Dengarkan pendeknya tail landing agar langkah kayu berikutnya tetap jelas.

Lihat [batas dan bukti v2](verification.md) untuk baseline. Jangan menggunakan statistik scene sebagai skor pendengaran manusia.
