---
name: game-sfx-design
description: Rancang, analisis, render, uji, dan integrasikan efek suara gameplay lintas genre dan engine. Gunakan untuk impact, VFX dan animasi, UI, foley, ambience, spatial mix, serta review A/B. Bukan untuk komposisi BGM.
---

# Game SFX Design v3.0.0

Mulai dari fungsi bunyi: **apa yang terjadi, kapan, dan dari mana**. Ambil genre, perspektif kamera, kepadatan adegan, dan perangkat dari proyek yang sedang dikerjakan. Jangan membawa palette, marker, atau asset ID dari proyek lama tanpa alasan.

## Pilih workflow

- **Prioritas cue dan sumber aset legal:** [panduan prioritas SFX dan lisensi](references/priority-sfx-sources.md). Gunakan untuk memilih cue inti dan mencatat hak pakai.

- **Merancang cue dan render:** [resep peran/material](references/combat-sound-recipes.md), [Forge Lab](references/forge-lab.md) atau [Hybrid Forge](references/hybrid-forge.md). Pisahkan transient, body, dan tail. Gunakan hanya sumber yang pembuatannya atau hak pakainya diketahui; jangan menyalin audio referensi tanpa izin. Simpan seed dan stems jika opsi desain akan dibandingkan.
- **Membedah footage dan menyusun timing:** [analisis referensi](references/reference-analysis.md) dan [kontrak timeline](references/vfx-timeline.md). Pakai [Review Studio](references/v3-review-studio.md) jika tersedia capture audiovisual. Ukur dari marker/log atau capture yang benar; pada screenshot, timing dan bunyi hanya usulan. Sinkronkan gesture ke marker, outcome ke konfirmasi gameplay. Deduplikasi dengan identitas cast/ordinal; dua kontak sah tidak boleh terbuang.
- **Menguji keterbacaan dan mix:** [Mix & Readability](references/mix-readability.md) dan [spatial mix](references/spatial-mix.md) serta [protokol benchmark](references/benchmark-protocol-v30.md). [Listening Benchmark](references/v3-listening-benchmark.md) dapat mengacak uji dan mengekspor pasangan cue yang tertukar. Bandingkan A/B setara level. Uji cue dengan dan tanpa visual serta ambience. Prioritaskan cue yang menyatakan hasil aksi dan pangkas tail atau dekorasi yang menutupinya. Laporkan simulasi, tes engine, HP fisik, dan uji manusia terpisah.
- **Menghubungkan engine:** [contoh runtime v2.5](references/runtime-integration-v25.md) dan [adapter](references/engine-adapters.md). Pakai router proyek yang ada. Jangan mengklaim sebuah adapter teruji jika hanya membaca contoh. Cue aksesibel tidak boleh bergantung pada stereo atau warna saja.
- **Menyerahkan paket:** [Asset Catalog & Release QA](references/release-catalog.md). Simpan hak pakai, peran, data render, dan versi manifest. Jalankan pemeriksa cue pada master dengan `--rendered`, uji puncak mix terpisah, dan tulis batas validasi.
- **Contoh siap ulang:** [Production Suite v3](references/production-suite-v30.md) menjelaskan tiga demo dan jalur kerja dari brief sampai laporan.

Minta keputusan hanya jika asumsi gaya, izin aset, atau ruang lingkup implementasi mengubah hasil secara berarti. Jika permintaan hanya desain/preview, jangan memasang aset ke engine, mengubah proyek, atau melakukan publikasi.
