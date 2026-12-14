---
name: game-sfx-design
description: Rancang, analisis, buat, uji, dan integrasikan SFX game lintas genre dan engine. Gunakan untuk hit dan combat, sinkronisasi VFX/animasi, UI, foley, ambience, render WAV, atau mix gameplay. Bukan untuk komposisi BGM.
---

# Game SFX Design v2.0.0

Mulai dari apa yang perlu dikenali pemain: **apa yang terjadi, kapan, dan dari mana**. Tentukan genre, sudut pandang, kepadatan aksi, dan perangkat target dari proyek sekarang. Jangan mengimpor palet, timing, asset ID, atau mixer dari proyek lain. Saat asumsi gaya mengubah hasil, sebutkan asumsi itu.

## Buka referensi sesuai pekerjaan

- **Prioritas cue proyek baru & sumber aset legal:** [prioritas SFX, pustaka CC0/royalty-free, generator, dan referensi studi](references/priority-sfx-sources.md). Utamakan bunyi yang menyatakan hasil gameplay sah sebelum dekorasi; catat lisensi tiap sumber dan jangan mengambil audio dari video referensi.
- **Bedah referensi atau kritik:** [analisis referensi](references/reference-analysis.md). Pisahkan yang terukur dari perkiraan. Untuk screenshot, jangan menyatakan marker, timing, atau bunyi telah diamati. Bandingkan revisi A/B dengan satu perubahan dominan pada volume setara.
- **Desain cue dan variasi:** [resep combat, interaksi, foley, dan ruang](references/combat-sound-recipes.md) dan [Forge Lab](references/forge-lab.md). Bedakan hit, crit, block, dan miss lewat bentuk/material, bukan gain saja. Uji hasil dalam teks/marker, waveform, dan pendengaran, sesuai media yang tersedia.
- **SFX dari VFX atau animasi:** [timeline dan cue contract](references/vfx-timeline.md) serta [kontrak umum sinkronisasi](references/gameplay-audio-sync.md). Animasi memicu gesture atau foley; hanya hasil gameplay yang sah memicu outcome. Pastikan punya identitas cast, hit, dan target yang stabil jika lebih dari satu per event. Jangan menggeser damage agar cocok dengan audio.
- **Render WAV:** gunakan [Forge Lab](references/forge-lab.md) atau metode yang sesuai brief. Simpan bukti hak pakai tiap asset; jangan mengambil audio dari video referensi tanpa izin. Uji varian pada volume setara, bedakan hasil otomatis dari uji manusia. Jalankan `node scripts/check-cue-pack.mjs cue-sheet.json --rendered`; checker menilai PCM, bukan true peak, LUFS, speaker, atau sinkronisasi engine.
- **Mix dan QA:** baca [spatial mix](references/spatial-mix.md) dan [QA/performa/aksesibilitas](references/qa-performance.md). Saat padat, buang loop/tail dekoratif dulu sebelum cue yang menyatakan hasil. Cek HP/mono bila relevan; beri label apabila hanya simulasi. Uji cancel, multi-hit, rejoin bila relevan, perubahan volume/mute, dan gagal load.
- **Implementasi lintas engine:** baca [adapter engine dan migrasi](references/engine-adapters.md). Untuk Roblox juga lihat [catatan Roblox](references/roblox-sync.md). Pakai mixer dan event proyek yang ada; jangan mengarang asset ID. Bedakan contoh kode, tes engine offline, sesi game nyata, dan uji dengar di perangkat.

## Alat

- `node scripts/forge-sfx.mjs --out <folder-baru> --seed 1701 --variants 3` untuk set SFX asli prosedural. Pertahankan seed untuk A/B atau reproduksibilitas.
- `node scripts/build-audition.mjs <cue-sheet.json> <file-baru.html>` untuk pemutar A/B lokal, mono, dan mode uji buta jika pack memuat ID `hit`, `crit`, `block`, dan `miss`. Ini alat uji manual, bukan pengganti skor pendengar sungguhan.
- `node --test tests/*.test.mjs` untuk regresi yang disertakan. Referensi tiap mode menjelaskan tool/dependensi opsional.
- [Membuka contoh dan mengulang validasi v2.0](references/verification.md).

Jika hanya diminta desain atau preview, jangan membuat perubahan di game, upload asset, atau publish. Serahkan yang benar-benar dibuat dan sebutkan batas verifikasi.
