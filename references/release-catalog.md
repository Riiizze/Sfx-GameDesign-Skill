# v2.6 · Asset Catalog & Release QA

**Dua dokumen, dua tanggung jawab.** Cue sheet runtime schema 1 tetap kompatibel dengan Forge dan contoh integrasi. Katalog schema 2 menambah pencarian, catatan perubahan, provenance, kategori master/preview, checksum, dan pemeriksaan sebelum paket disebar. Katalog tidak mengunggah atau memasang aset. Gunakan dua gate: cue sheet runtime **dan** katalog.

```sh
node scripts/check-cue-pack.mjs assets/golden/cues.json --rendered
node scripts/release-catalog.mjs check examples/release-catalog/catalog.json
node scripts/release-catalog.mjs search examples/release-catalog/catalog.json --function feedback --style cozy --distance ui
node scripts/release-catalog.mjs search examples/release-catalog/catalog.json --material organic --device small-speaker
node --test tests/release-catalog.test.mjs
```

Filter: `--function` (gesture, outcome, feedback, residue), `--id`, `--material`, `--style`, `--distance` (ui, near, mid, far, world), `--device` (mono, small-speaker, headphone, any), `--qa` (not-tested, offline-only, device-verified). Gabungan filter = AND. `any` berarti tag lintas perangkat, bukan bukti lolos uji. Jalankan dari folder `SKILL.md`; `--root <folder>` menunjuk folder yang sama pada mesin lain. Semua referensi katalog relatif ke root (bukan lokasi berkas JSON), dan akses melalui traversal/symlink keluar root ditolak.

## Migrasi tanpa menyentuh master lama

```sh
node scripts/release-catalog.mjs migrate assets/golden/cues.json --out catalog-draft.json
# Hanya untuk Golden v2 yang diperiksa memang synth asli:
node scripts/release-catalog.mjs migrate assets/golden/cues.json --golden-recipe scripts/forge-sfx.mjs --previews assets/golden/preview/showcase.wav --out catalog-reviewed.json
node scripts/release-catalog.mjs check catalog-reviewed.json
```

1. Cadangkan snapshot termasuk cue sheet/binary asli. Jalankan migrasi ke nama baru. Draf umum sengaja memasukkan status sumber `pending`; gate menolak itu, walaupun metadata lama menyebutnya “gratis”. Input yang hilang atau checksum master berubah ditolak sebelum penulisan.
2. Isi `source.status: original` dengan catatan, metode, resep yang ada di paket. Untuk berlisensi isi `status: licensed`, URL/asal, nama lisensi, credit, berkas bukti dan persetujuan distribusi `redistribution: true` setelah memeriksa syaratnya. `--golden-recipe` adalah pengesahan eksplisit untuk fixture Forge v2.0 sendiri: selain nama renderer, catatan dan semua layer harus menyatakan synth asli. Jangan pakai jalan ini untuk rekaman eksternal.
3. Atur fungsi, style, jarak dan target perangkat untuk proyek aktual. Migrator menuliskan tag awal; tinjau ulang. Preview berisi referensi ID cue dan nama file berbeda, bukan master yang disalin atau dipakai ulang. Jika preview baru memuat materi eksternal, verifikasi sumber itu secara manual; contoh katalog hanya preview internal dari master terdaftar.
4. Periksa `route.trigger`, `route.event` dan `route.match` sesuai gameplay. Outcome wajib `confirmed_result` dan dedupe `castId+hitIndex`; varian gaya bertindak sebagai rute terpisah, jangan menembak keduanya ketika satu outcome diterima. Beberapa material kaki boleh memiliki marker sama bila memiliki `route.surface` terpisah; aturan wildcard bertabrakan dengan semua yang cocok. Gate ini menyaring rute duplikat, bukan menguji dedupe jaringan saat engine berjalan.
5. Perbarui `history[]` dengan versi/sifat penggantian dan `qa` dengan metode/bukti. Jangan nyatakan `device-verified` tanpa nama perangkat dan rekaman. Setelah gate lulus, bandingkan daftar, SHA-256, logging runtime, hasil uji dengar, dan paket target sebelum distribusi. Simpan katalog lama untuk rollback yang bisa diverifikasi.

## Yang dideteksi

Schema/rute/tag tidak valid, master hilang, file di luar paket, checksum berbeda, header PCM cacat, kosong/senyap dan clipped, headroom sampel kurang dari 1 dB, master posisional bukan mono, master/preview jadi satu file atau byte yang sama, sumber belum direview, dan sambungan loop yang melompat lebih dari 1,2× perbedaan antarsampel maksimum. Loop yang lulus tetap perlu didengar sesudah import dan kompresi. Batas fixture PCM integer 16/24, mono/stereo 48 kHz, 32 MiB per file. Gate tidak mengesahkan keabsahan izin, memastikan true peak, atau mengenali apakah dua cue dapat dibedakan manusia.

[Baseline katalog](../examples/release-catalog/catalog.json) memigrasi 19 cue, 57 master dan satu preview; [hasil QA](../examples/release-catalog/release-results.json) menyimpan statistik render dan gate lulus. Semua master tercatat synth asli, dan QA perangkat tidak diasumsikan. Tes juga menyuntikkan checksum salah, file hilang, clipping, format rusak, seam lompat, duplikat route, preview yang sebenarnya master dan provenance yang belum disetujui. Kegagalan mengembalikan exit code 1; jangan terbitkan paket dari hasil `blocked`.
