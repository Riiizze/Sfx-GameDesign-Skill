# Timeline VFX → SFX per aksi

Gambar menentukan gerak. Hasil gameplay menentukan konsekuensinya. Keduanya boleh berdekatan tanpa berasal dari pemicu yang sama.

## Lembar cue

[Contoh JSON siap diuji](../assets/timeline.example.json) memperluas manifest v1 dengan `timelineVersion: 1`. Ini contoh desain duel, bukan jadwal untuk semua game dan bukan pack WAV. Baca panduan [sinkronisasi](gameplay-audio-sync.md) untuk UI, foley dan ambience.

| Beat | Sinyal contoh | Pemilik suara | Jika dibatalkan |
|---|---|---|---|
| Wind-up | Draw 80 ms | Gesture sumber; sedikit tegangan | Jangan keluarkan hasil. |
| Sustain | Hold 150 ms → Cast | Start satu loop pada sumber | Stop juga saat despawn atau interupsi. |
| Release | Cast 300 ms | Stop loop lalu sapuan netral | Jangan menjamin hit dari sapuan. |
| Contact | Acuan visual 500 ms | Hanya hasil sah hit/crit/block/miss/KO; emitter di target kecuali miss | Tanpa hasil sah, tanpa impact. |
| Decay | Recover 610 ms | Sisa udara dari ayunan, bukan pecahan armor | Lewati sisanya. |

Waktu usulan relatif ke **clip sumber**, bukan waktu nyata. `contactGuideMs` hanya anotasi untuk review. Untuk material yang bergantung pada benturan, jadikan ekor sebagai bagian dari suara hasil yang sudah dikonfirmasi. Jangan mengikat serpihan batu ke Recover bila batu belum terkena.

- Setiap cue punya `id` unik, `phase`, `beat`, `trigger`, `timing`, `emitter`, `priority`, dan `variants`. Profil routing contoh ini khusus gesture, residue dan outcome; jangan masukkan seri UI biasa ke router duel.
- Gesture/residue: nama `marker` unik, `atMs` nonnegatif untuk simulasi, `timing: proposed` atau `verified` dengan `evidence` yang dapat diperiksa. Sustain punya `stopAt` yang menunjuk marker sesudahnya. Bila satu marker menggerakkan beberapa layer, pertahankan satu pemilik pemutaran dan gabungkan layer pada cue tersebut.
- Outcome: satu cue per jenis, `timing: event`, `trigger: confirmed_result`, tanpa `marker`/jadwal. `dedupe: castId+hitIndex` tetap kompatibel dengan v1, tetapi cakupan aktual juga memasukkan sumber dan target. Jika hasilnya `crit`, jangan kirim `hit` sebagai hasil kedua. Petakan parry → block atau tetapkan profil baru terlebih dahulu. KO yang benar-benar terpisah adalah perubahan status tersendiri, bukan pengiriman ulang hit.
- Isi `variants` dengan WAV dan catatan hak saat siap render. Nama yang cocok saja belum memastikan format, hak penggunaan, tingkat bunyi atau kesiapan pemuatan.

## Satu pemilik per pendengar

[Router rujukan](../scripts/sfx-timeline.mjs) mengembalikan perintah, **tidak memainkan audio**. Buat satu instance per (pendengar, sumber, cast unik). Contoh Node ESM dari akar skill:

```js
import { CastTimeline, readTimeline } from './scripts/sfx-timeline.mjs';

const key = { sourceId: 'p1', castId: 'p1:turn8:cast4' };
const cast = new CastTimeline(readTimeline(), key);
const server = { ...key, authority:'confirmed', targetId:'p2', hitIndex:0, outcome:'block' };
console.log(cast.marker('Hold'));    // start charge
console.log(cast.marker('Cast'));    // stop charge, play whoosh
console.log(cast.marker('Cast'));    // [] echo jaringan
console.log(cast.result({...server, authority:'predicted'})); // []
console.log(cast.result(server));    // play block
console.log(cast.result(server));    // []
console.log(cast.close());           // lepaskan setelah jendela hasil
```

1. Terjemahkan ID prediksi lokal dan ID server ke satu cast yang sama sebelum memanggil router. Jangan membuat instance kedua saat konfirmasi datang. `authority` hanya label input demo; di produksi izinkan **hanya** sumber gameplay terpercaya mengirim konfirmasi, bukan nilai yang dipilih klien.
2. `hitIndex` adalah ordinal kontak logis, bukan nomor paket. Target wajib punya ID string stabil. Miss tanpa target memakai satu sentinel yang tidak mungkin sama dengan ID pemain. Duplikat (hitIndex, targetId) di cast yang sama dibuang; dua target atau dua ordinal berbeda dipertahankan. Hasil terminal pertama menang. Bila server merevisi hasil tentatif, tunggu keputusan final.
3. Gerakan live memakai `marker()`; jangan tambahkan timer kedua. Prediksi hanya untuk gesture. Mode `simulate` untuk pengujian menerima `advance(wallDeltaMs, speed)`: pecah interval saat speed berubah, nol berarti jeda; tidak ada reverse/seek. Tiap marker unik hanya sekali. Untuk loop serangan berulang, buat ID aksi baru per putaran atau nama marker berbeda.
4. Jalankan `start`/`play`/`stop` di pemutar sesuai emitter dan prioritas. Simpan handle loop dengan kunci (sumber, cast, cue), hentikan pada `stop`. Kirim `cancel()` untuk pembatalan terminal yang membatalkan sisa aksi dan semua hasil tertunda. Jika animasi selesai tetapi proyektil masih hidup, jangan tutup cast sebelum hasil final atau batas waktu proyek. Tolak paket usang, jangan membangkitkan cast tertutup; hapus pemetaan dan koneksi saat selesai. Loop dekoratif harus berhenti juga jika marker penutup hilang.
5. Untuk diagnosis, catat clip/marker, waktu keputusan gameplay, waktu pesan diterima, perintah play, dan onset hasil rekaman secara terpisah. Jangan kurangi jam server dari jam lokal tanpa menyelaraskan basis waktu. Jangan memindahkan damage untuk menutup keterlambatan audio.

## Uji tanpa engine

```sh
node scripts/check-cue-pack.mjs assets/timeline.example.json
node scripts/sfx-timeline.mjs
node --test tests/sfx-timeline.test.mjs
```

CLI simulasi mempercepat clip dari 1× ke 2× pada 300 ms: kontak contoh 500 ms di clip menjadi 400 ms waktu simulasi. Di CLI ada satu konfirmasi eksplisit pada 400 ms; mengubah anotasi kontak tidak mengirim hasil. Uji mencakup pembatalan saat loop, prediksi + echo, konfirmasi ganda/terlambat, dua target × dua hit, target tidak sah, pemisahan pendengar, jeda dan perubahan speed. Itu menguji log perintah, bukan audio yang sampai ke speaker.
