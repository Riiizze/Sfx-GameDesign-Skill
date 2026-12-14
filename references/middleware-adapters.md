# v1.8 · Jalur opsional Wwise atau FMOD

**Status: pemetaan desain saja.** Tidak ada SDK, proyek middleware, bank, ataupun pengujian runtime yang disertakan. Jangan menginstal middleware untuk menjalankan [demo dasar](engine-adapters.md). Tentukan satu pemilik playback per event, termasuk ketika terjadi fallback.

Gunakan `cue.id` hasil resolver sebagai kunci. Nama berikut adalah **usulan** untuk dicocokkan dengan daftar event proyek, bukan ID yang sudah tersedia.

| ID | Wwise | FMOD Studio | Lokasi |
|---|---|---|---|
| whoosh | Play_Swing | event:/Gesture/Swing | sumber 3D |
| hit | Play_Hit | event:/Result/Hit | target 3D |
| block | Play_Block | event:/Result/Block | target 3D |
| ui_confirm | Play_Confirm | event:/UI/Confirm | UI 2D |

**Wwise.** Siapkan event dan SoundBank, daftarkan game object yang menjadi sumber, perbarui posisinya sebelum memanggil PostEvent. Ambil event UI dari bus nonspasial. Cek bank tersedia sebelum mulai, tangani kegagalan posting, dan lepaskan objek sesudah suara berakhir. [Wwise Fundamentals, pembagian tanggung jawab integrasi](https://www.audiokinetic.com/files/?get=2015.1.9_5624%2FWwise_Fundamentals_en.pdf#page=60) menjelaskan konsep dasar; cek signature SDK yang terpasang, bukan nomor versi dokumen lama itu.

**FMOD Studio.** Petakan ID ke EventDescription yang sudah dimuat, buat instance, atur atribut 3D untuk sumber dunia lalu start. Lepas handle one-shot sesuai masa hidupnya. Untuk loop yang perlu dihentikan, simpan handle, tangani pembatalan, lalu stop/release. Periksa hasil operasi termasuk kegagalan memuat bank. Lihat [FMOD Studio EventInstance](https://www.fmod.com/docs/2.04/api/studio-api-eventinstance.html).

**Uji penerimaan setelah integrasi:** putar delapan input [fixture](../assets/engine-demo/cues.json), cari lima playback saja pada profiler dan rekam keluaran final. Uji event hilang, bank telat, penghentian saat pindah scene, dan tiga aksi bersamaan. Pertahankan kanal UI saat objek dunia berpindah. Jika bank kosong, jangan menyimpulkan sukses dari log dispatch. Jika middleware mengacak varian, bekukan varian 01 saat membandingkan adapter agar perbedaan sampel tidak menyamarkan bug.

