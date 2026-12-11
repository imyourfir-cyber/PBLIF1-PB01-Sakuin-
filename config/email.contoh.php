<?php
/* email.php : pengaturan pengiriman email (SMTP Gmail)
   Ini hanya contoh. Salin jadi config/email.php lalu isi sandinya (config/email.php tidak di-upload ke GitHub).

   Cara mengisi `sandi`:
   1. Login ke akun Gmail appsakuin@gmail.com
   2. Aktifkan "Verifikasi 2 Langkah" di https://myaccount.google.com/security
   3. Buka https://myaccount.google.com/apppasswords -> buat sandi aplikasi (nama bebas, mis. "Sakuin")
   4. Salin 16 huruf yang muncul ke bawah ini (spasi boleh dibiarkan)
   Ini BUKAN password login Gmail biasa. */
return [
    'host'   => 'smtp.gmail.com',
    'port'   => 465,
    'user'   => 'appsakuin@gmail.com',
    'sandi'  => 'ISI_SANDI_APLIKASI_16_HURUF',
    'nama'   => 'Sakuin',

    // alamat folder aplikasi di browser (tanpa garis miring di akhir).
    // Link reset password di email dibuat dari alamat ini. Ubah kalau nanti di-hosting.
    'base_url' => 'http://localhost/PBLIF1-PB01-Sakuin--main',
];
