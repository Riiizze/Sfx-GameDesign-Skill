# Resep SFX: combat, interaksi, foley, dan ruang

## Prioritaskan bunyi yang memberi informasi

| Outcome | Rancangan bentuk bunyi | Hindari |
|---|---|---|
| Hit normal | Klik/crack singkat di awal, body padat dan cepat kering | Whoosh besar yang terdengar sebagai hit sebelum kontak |
| Crit | Lapisan retak tajam atau aksen kedua yang singkat dan sedikit tertunda, di atas hit dasar | Cuma menaikkan volume hit normal |
| Block / parry | Ketukan tumpul atau ketukan armor keras, diikuti nada material singkat. Parry bisa lebih tajam dari block | Decay bass panjang yang membuatnya terbaca sebagai damage |
| Miss / evade | Hembusan atau swipe ringan di sumber serangan; terputus sebelum suara impact | Memainkan impact hanya karena flash animasi lewat |
| Stomp | Kontak berat di kaki, body tanah/batu, residu kerikil pendek | Sub-bass menjadi satu-satunya sumber bobot |
| KO | Outcome khusus: jatuh berat dengan ekor ringan; prioritas lebih tinggi dari foley langkah | Layer hit, crit, KO, dan reward semuanya pada gain penuh |

## Mulai dari tiga lapisan

- **Transient:** tekstur yang langsung dikenali (kayu retak, kerikil kecil, flap atau klik tulang sintetis). Simpan bagian serangan yang tajam; fade-in yang terlalu panjang membuatnya tumpul.
- **Body:** karakter ukuran dan material, misalnya benturan kulit berat, tanah, atau pelat. Jangan gandakan transient kuat di banyak lapisan.
- **Tail:** material sisa (debu, daun, rattling atau ring metal), lebih pelan dari kontak. Potong ekor jika aksi berikutnya tertutup. Kisaran awal, bukan aturan: transient 5–30 ms, body 40–150 ms, tail 80–300 ms. Gunakan detail midrange yang tetap terdengar di speaker kecil.

## Ganti palet sesuai genre dan fungsi

| Gaya atau kebutuhan | Mulai dari | Hindari |
|---|---|---|
| Action stylized | Transient jelas, body singkat, tail ringkas yang tidak menutup kombo | Semua serangan dibedakan hanya lewat volume |
| Fantasy elemental | Fase charge, release, contact dan decay; es memakai pecahan getas, petir bunyi menyentak, bumi bertekstur granular | Memainkan tiga benturan karena VFX punya tiga lapisan |
| Sci-fi | Klik relai dan nada yang berkeluarga; mekanik padat untuk lock, nada terkontrol untuk sukses | Satu beep yang sama untuk charging, fail, dan hit |
| Cozy, puzzle, atau UI taktis | Serangan lebih lembut untuk hover, dua bentuk bunyi berbeda untuk unlock dan invalid; login/reward tidak mengulang jingle yang sama | Membuat interaksi umum terlalu riuh atau animasi dekoratif berbunyi setiap loop |
| Survival / horror | Foley dekat, dinamika kecil-besar, sisakan hening sebelum cue berbahaya | Droning yang menutupi langkah atau arah bahaya |
| Movement dan permukaan | Footstep/landing mengikuti kontak; ubah material dan bobot, gunakan jeda antar langkah | Memainkan langkah berdasarkan timer lepas dari animasi |
| Ambience / mesin | Pisah bed halus dan kejadian langka, crossfade antar zona/keadaan, hindari klik pada batas loop | Satu loop pendek dengan bunyi mencolok yang cepat terasa berulang |

Contoh opsional untuk game dinosaurus: **Bite** punya whoosh saat rahang maju, ketukan gigi kering saat kontak, lalu residu singkat. Fisik kontak itulah yang memandu suara, bukan warna VFX. Jika Bite meleset, tidak ada ketukan gigi pada target.

## Variasi dan review

Mulai dengan tiga varian material dengan bobot serupa. Cegah varian sama dua kali beruntun kalau cue sering. Pitch kecil opsional dan jangan mengubah cue langka menjadi ambigu. Lakukan A/B dengan gain yang setara, dengar satu per satu tanpa melihat layar, lalu dengan VFX, ambience, dan beberapa mutant. Jika identitas hilang di mono/speaker kecil, ubah spektrum/envelope sebelum menaikkan segala volume. Cek tail yang memotong aksi berikutnya dan peak saat beberapa cue bertumpuk. Render master WAV 48 kHz PCM, mono untuk positional one-shot jika tidak ada alasan stereo. Gunakan headroom, bukan normalisasi setiap cue ke batas digital.

Rujukan teknik variasi dan game audio: [Audiokinetic Wwise Adventure Game](https://www.audiokinetic.com/download/documents/WwiseProjectAdventure_en.pdf#page=17). Ini referensi desain, bukan izin mengambil asset.
