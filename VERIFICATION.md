# Hasil verifikasi Game SFX Design v3.0.0

Paket implementasi v3.0.0. **Status gate rilis penuh: belum selesai**, karena uji dengar manusia dan HP fisik belum dilakukan. Contoh adapter tidak dianggap lulus hanya karena ada kodenya.

| Tahap | Bukti yang tersedia | Batasnya |
|---|---|---|
| v2.1 Listening Benchmark | Audition Lab lokal, percobaan buta teracak, pencocokan level berbasis RMS, matriks tebakan dan ekspor. | Pengujian UI/simulasi jawaban bukan hasil uji dengar. Target pilot 8/10 belum dinilai. |
| v2.2 Mix & Readability | 8 scene/profile A/B; pada hasil offline, peak tertinggi −9,22 dBFS dan margin pita terendah pada mix B +2,71 dB (A −2,31 dB). | Ukuran pita dan peak ini bukan skor keterbacaan manusia, true peak, atau LUFS. |
| v2.3 Hybrid Forge | 8 master, 24 stem sinkron. Penggantian sampel mengubah stem yang dituju; stem lain tidak berubah. Fixture sumber orisinal sintetis. | Belum ada uji dengar atau sesi perekaman foley pada proyek sungguhan. |
| v2.4 Review Studio | Preview footage, waveform dan cue sheet lokal; analisis membedakan timing dari file dan event log. | Tidak mengukur delay output perangkat, atau menyimpulkan timing dari gambar statis. |
| v2.5 Runtime | Godot 4.7.2, Panda3D 1.10.16, dan Chromium Web Audio. Masing-masing 2 skenario × 20 event → 7 bunyi yang diuji per skenario; WAV utama sengaja dihilangkan pada kasus kedua untuk menguji fallback. | Chromium adalah backend baru; dua lainnya melanjutkan baseline. Unity, Roblox, Unreal belum dijalankan. Tidak ada pengukuran latency perangkat atau jaringan. |
| v2.6 Release Catalog | Migrasi dari Golden Pack v2, pemeriksaan 57 master + 1 preview, hash, hak pakai, routed cue, loop dan bahan. | Validator tidak membuktikan izin hukum baru di luar apa yang direkam operator. |
| v2.7 Installer | Pasang, cek, dan rollback diuji pada dua layout dengan profil terpisah. Codex App Server menerima skill v3.0.0 sebagai aktif melalui `skills/list` dalam proses baru. | Probe Codex memeriksa discovery, tidak menjalankan model. Aktivasi dalam sesi Antigravity belum diuji; dokumentasi dan penempatan file bukan bukti prompt sudah memuat skill. |
| v3.0 Production Suite | Tiga render mono dapat direproduksi, dibuka di browser, dan tidak clipping. Action 8 bunyi, puzzle 5, exploration 7; 8 event semu/ganda berhasil ditekan secara total. | Ini contoh terisolasi, bukan pengujian gameplay dalam proyek produksi. |

Ringkasan paket: 34 tes skill + 4 tes installer lulus; 83 tautan relatif valid. Chromium 131 menjalankan 10 ronde benchmark otomatis, ekspor laporan, seek dan playback 2×. Demo timing terukur dari fixture: +165,33 ms sebelum revisi dan −0,67 ms sesudahnya. Angka ini bukan latensi output perangkat.

## Reproduksi
1. Dari akar repo, jalankan `node --test tests/*.test.mjs`. Untuk render ulang demo, jalankan `node scripts/render-production-v30.mjs ./output-baru`.
2. Paket ZIP terpisah berisi pemeriksa checksum, installer, dan tes instalasi. Alur Antigravity untuk repo ini tetap lewat Git pull; tidak perlu installer.
3. Lihat [runtime proof](references/runtime-integration-v25.md) untuk mengulang capture tiga backend. Hasil JSON yang disertakan adalah bukti offline dan capture engine, bukan pernyataan kompatibilitas setiap perangkat.
4. Untuk sisa gate manusia, gunakan [protokol listening benchmark](references/benchmark-protocol-v30.md). Mulai dari empat cue di HP fisik dan headphone; laporkan kondisi uji, jumlah tester dan matriks tebakan.
