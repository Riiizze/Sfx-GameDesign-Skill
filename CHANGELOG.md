# Riwayat Game SFX Design

## v4.0.0

- Analisis gerak, cahaya dan warna video pada waktu frame asli, dengan pilihan segmen serta area analisis.
- Sintesis Python untuk lima gaya, seed per bunyi, rencana waktu yang bisa diedit dan foley opsional dengan catatan hak pakai.
- Ekspor WAV mono 48 kHz, empat stem, label, LOF dan sesi AUP3 opsional. FFmpeg merender preview dan mengukur level, FFprobe memeriksa timestamp hasil.
- [Panduan video ke SFX](references/vfx-to-sfx.md) dan pengujian lokal. Semua alur v3 tetap tersedia.

## v3.0.0
- v2.1: benchmark pendengaran lokal dengan percobaan buta dan perbandingan berbasis level.
- v2.2: skenario mix ramai, stems, dan pemeriksaan keterbacaan yang bisa direproduksi.
- v2.3: Hybrid Forge dengan rekaman/foley yang hak pakainya dinyatakan, kontrol material, dan ekspor stems.
- v2.4: Review Studio lokal untuk footage, cue sheet, dan bukti timing.
- v2.5: skenario integrasi multi-runtime terisolasi dengan capture nyata dan pengujian error.
- v2.6: katalog aset, migrasi manifest, dan pemeriksaan paket sebelum rilis.
- v2.7: distribusi satu paket, verifikasi checksum, instalasi aman, dan rollback per aplikasi.
- v3.0: tiga demo lintas genre dan alur pengujian yang bisa diulang tanpa proyek produksi.

Lihat [VERIFICATION.md](VERIFICATION.md) untuk gate rilis yang belum bisa diklaim.

## v2.0.0
Forge 19 jenis cue (57 WAV asli), analisis/timeline, spatial QA, demo native, dan Audition Lab.
