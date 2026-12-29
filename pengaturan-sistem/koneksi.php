<?php
// Koneksi ke database (sama seperti koneksi.php di praktikum, tapi memakai database "sakuin")
$host = "localhost";
$user = "root";
$pass = "";           // XAMPP / Laragon bawaan: password kosong
$db   = "sakuin";     // nama database (lihat database/sakuin.sql)

// Biar error MySQL dilempar sebagai exception (ditangkap di fungsi-bantu.php)
mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

$koneksi = mysqli_connect($host, $user, $pass, $db);
mysqli_set_charset($koneksi, "utf8mb4");
