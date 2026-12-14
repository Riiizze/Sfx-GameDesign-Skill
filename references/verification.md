# Verifikasi v2.0

Ringkasan ini membedakan pemeriksaan berkas, pemutaran engine, dan uji pendengar. Tidak ada perubahan pada proyek game.

| Bukti | Hasil | Yang tidak dibuktikan |
| --- | --- | --- |
| Forge dan checker PCM | 19 cue × 3 varian = 57 WAV sintetis asli. Semua seed yang sama menghasilkan keluaran identik pada runtime uji; tidak ada error/warning checker. Sample peak tertinggi −4,5 dBFS. | True peak, LUFS, kejernihan di HP, atau keberhasilan integrasi game. |
| Tiga referensi A/B | Enam video sintetis pada 60 fps, gambar A/B sama; perubahan audio terukur untuk duel, puzzle, dan exploration. | Tidak mewakili rekaman pemain atau proyek nyata; angka bukan target timing semua game. |
| Timeline dan checker | 18 tes Node terintegrasi (timeline, Forge, checker); termasuk cancel, multi-target, multihit, speed change, dan input file bermasalah. | Tidak ada klaim lag jaringan dunia nyata dari simulasi. |
| Spatial/mix/aksesibilitas | 60 pemeriksaan offline + 13 pemeriksaan dengan golden pack. Uji 1/4/12 emitter dan tiga batas loop; lihat data mentah. | Tidak mengukur latensi speaker, performa HP fisik, atau preferensi pendengar. |
| Adapter engine | Skenario 8 input yang sama menghasilkan 5 cue sah di **Godot** dan **Panda3D**. Tangkap output PCM stereo dan verifikasi cue serta kanal kiri/kanan/tengah. | Adapter Roblox, Unity, dan Unreal adalah contoh kode; tidak diuji di sesi runtime masing-masing. |
| Audition Lab | Chromium headless menguji A, B, Stop, 10 ronde, dan viewport 390 px. 42 varian dipilih dari golden pack. | Klik otomatis hanya memeriksa kontrol, tidak menghasilkan skor manusia. |

## Bukti dan cara mengulang

- `assets/golden/cues.json` dan `assets/golden/preview/`: manifest WAV, asal lapisan, perbandingan normal/crit, palet material, dan reel. Semua suara di contoh dibuat secara prosedural untuk paket ini.
- `assets/reference-lab/evidence.json`: pengukuran dan klip referensi A/B. Gunakan [panduan analisis](reference-analysis.md) untuk membuat atau mengukur kasus baru.
- `examples/spatial-qa/`: jejak tes, hasil numerik, WAV perbandingan, dan manifest. Lihat [cara menjalankan spatial QA](qa-performance.md).
- `assets/engine-demo/verification.json`: log dan hash input demo dua engine. Lihat [instruksi menjalankan adapter](engine-adapters.md).
- `tests/`: gunakan `node --test tests/*.test.mjs` dari folder skill. `scripts/check-cue-pack.mjs` memeriksa WAV dan kontrak cue. `scripts/build-audition.mjs` merakit pemutar HTML offline dari manifest.

## Forward test independen

Brief baru: pintu teka-teki sci-fi macet dengan tiga kilatan, dua percobaan ditolak, lalu berhasil terbuka. Agent menghasilkan cue terpisah untuk dua penolakan dan satu unlock, tanpa impact palsu dari kilatan atau suara tambahan dari paket ulang. Pemeriksa menerima cue konfirmasi/gagal; trace yang sengaja diberi event ganda dan hit palsu ditolak. Ini uji harness, bukan perubahan game atau pengganti uji dengar. Terapkan dedupe noncombat di consumer proyek; checker WAV tidak bisa menguji event yang belum pernah dijalankan.

## Uji penerimaan yang masih perlu pendengar

1. Mainkan sepuluh ronde uji buta di Audition Lab. Catat perangkat dan skor. Target awal roadmap: **8/10** membedakan hit, crit, block, dan miss.
2. Ulangi di speaker HP dan headphone, dengan BGM rendah. Catat cue mana yang tertukar, bukan cuma total skor.
3. Untuk integrasi ke game sungguhan, ulangi cue setelah cancel, dua target, transisi mixer, dan audio gagal load. Ukur dari gameplay event ke audio **di perangkat target** sebelum menyatakan target latensi lulus.
