# v2.2 · Mix & Readability Lab

Jaga crit, block, konfirmasi dan error tetap jelas saat musik, ambience dan detail dunia bertumpuk. Jangan menaikkan volume seluruh game. Demo offline ini menahan cue utama **identik sample demi sample** antara A/B, lalu merapikan suara pendamping. Semua input audio adalah master Forge v2 yang sudah disertakan; bed musik uji dibangkitkan dari osilator tanpa sampel atau lagu pihak ketiga.

## Mulai

```sh
node scripts/mix-readability.mjs --pack assets/golden/cues.json
node scripts/mix-readability.mjs --pack assets/golden/cues.json --scene block --profile small --out mix-block-01
node scripts/mix-readability.mjs --pack assets/golden/cues.json --out mix-full-01
node --test tests/mix-readability.test.mjs
```

Tanpa `--out`, program mengukur semua skenario tanpa menyimpan file. Untuk satu adegan, `--scene crit|block|puzzle|exploration`. Gunakan folder keluaran baru. `--profile all` (bawaan), `headphone`, atau `small`. Baseline di Linux x64, Node 24.24.0, 48 kHz PCM16; checksum lintas mesin dapat berbeda karena pembulatan DSP. Cek [baseline delapan skenario](../examples/mix-readability/all-scenes.json) dan [sampel block](../examples/mix-readability/sample-block/mix-report.json).

| Skenario | Yang dicari |
|---|---|
| Crit | Pukulan kritis pada musik midrange, ambience, serangan samping, dan langkah. |
| Block | Benturan penahan berimpit dengan serangan bertubi-tubi; tetap terbaca di mono. |
| Puzzle | Dua konfirmasi dan satu error berurutan saat indikator fokus UI terus berbunyi. |
| Exploration | Langkah kerikil, langkah rumput, dan landing di atas kerumunan dan perubahan tekstur. |

**A** memainkan semua 12 permintaan dekoratif. **B** memilih suara dekoratif lebih awal, memotong tail dengan ramp 30 ms, dan meredam bus pendamping hanya saat cue inti aktif. Core tetap identik, termasuk waktu mulai, varian, pan dan gain. Anggaran voice tidak termasuk musik dan ambience yang terus berjalan. Preset headphone mempertahankan lebar 0,8, sampai 7 voice world/core, 335 ms batas tail detail, peredaman 5 dB. Preset speaker kecil mengirim kedua kanal sama (mono), sampai 5 voice, 215 ms, peredaman 7 dB dengan bed lebih rendah. Preset kecil tetap WAV 48 kHz penuh; band proxy 245–5.100 Hz **hanya pengukuran**, bukan EQ bawaan atau replika speaker. Saat membuat versi proyek, ganti jumlah suara dan waktu release dari hasil dengar, bukan dari angka demo.

**File**: `A-mix.wav` dan `B-mix.wav` stereo khusus audition, `A-mono.wav` dan `B-mono.wav` hasil lipatan, serta stem `B-core`, `B-ambience`, `B-music`, dan `B-world`. Tidak ada limiter/normalisasi tersembunyi. Jumlah stem floating-point sesuai mix B; setelah ekspor PCM terpisah, perbedaan satuan sampel kecil dapat muncul karena kuantisasi. Berkas ini preview, bukan master produksi.

## Hasil terukur dan belum terukur

- **PCM offline:** 8 pasangan, 16 mix. Tidak ada sampel clipping; puncak terburuk −9,216 dBFS. Rasio terendah cue utama/latar pada 100 ms awal dan proxy pita sempit naik dari −2,311 dB (A) menjadi +2,711 dB (B). Preset small B terendah +7,525 dB. Ambang fixture B adalah ≥0 dB dalam mono/proxy dan kenaikan ≥1 dB pada setiap cue; hasil ini tidak menjamin persepsi.
- **Perangkat fisik:** belum diukur. Jangan menyebut preset headphone sudah diuji pada headphone, atau proxy pita sebagai tes HP.
- **Uji pendengar:** belum diisi. Jangan menghitung margin frekuensi sebagai skor pengenalan A/B.

### Uji dengar yang benar

1. Putar pada level nyaman. Buat urutan acak untuk A dan B, sembunyikan nama file dan visual. Pertahankan level output tetap untuk membandingkan cue utama identik. Bila juga membandingkan preferensi pada loudness setara, catat versi gain-matched sebagai percobaan terpisah.
2. Pakai speaker HP fisik dan headphone; catat model, mode mono/stereo, setelan volume, latar ruangan, posisi mendengar dan tanggal. Mulai dari 10 percobaan per kondisi. Ulangi dengan pendengar lain untuk memisahkan hafalan.
3. Minta pendengar menyebut fungsi cue (benar/salah/blank), bukan “lebih keren”. Plot pasangan yang tertukar dan catat jumlah pendengar; B sebaiknya tidak lebih buruk dari baseline yang disepakati. Jika B gagal, pisahkan pengaruh voice cap, tail dan ducking dengan mengubah satu pengaturan saja.
4. Ulangi audio mati. Pastikan cue inti juga punya padanan teks/ikon yang tidak mengandalkan arah stereo, warna, atau bass. Contoh label ada di laporan JSON sebagai kontrak data, bukan implementasi HUD/aksesibilitas engine.

Lanjutkan ke [QA dan performa](qa-performance.md) untuk waktu output, loop perangkat, fallback dan mute.
