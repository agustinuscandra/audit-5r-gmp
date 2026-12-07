/**
 * 35 scope standar dari Standard_5R_dan_GMP.xlsx (sheet Fasilitas, Sistem, SDM).
 * Dipakai setup() untuk mengisi sheet Standar pertama kali. Setelah itu, ubah lewat menu Ketua
 * di aplikasi atau langsung di sheet Standar.
 * Kolom: ID, Kelompok, No, Scope, Kriteria, Kategori standar
 */
const STANDAR_AWAL = [
 [
  "FAS-01",
  "Fasilitas",
  1,
  "Penerangan (Lampu)",
  "Lampu di setiap ruangan dan area kerja aman \n- Tidak ada yang pecah\n- Tidak ada yang mati",
  "Major"
 ],
 [
  "FAS-02",
  "Fasilitas",
  2,
  "Kondensasi",
  "Tidak terjadi akumulasi kondensasi di atas ruang penyimpanan bahan baku dan ruang penyimpanan barang jadi",
  "Minor"
 ],
 [
  "FAS-03",
  "Fasilitas",
  3,
  "Peralatan Penyimpanan",
  "Memiliki peralatan penyimpanan seperti palet dan wadah penyimpanan yang memadai dan tidak kotor\n- Palet dalam kondisi bagus, tidak kotor, dan tidak rusak\n- Memisahkan antara penggunaan bahan baku plastik dan bahan baku kayu",
  "Major"
 ],
 [
  "FAS-04",
  "Fasilitas",
  4,
  "Alat Pengontrol Suhu",
  "Ruang penyimpanan bahan, ruang penyimpanan barang jadi yang suhunya harus dikontrol dilengkapi dengan kontrol suhu sesuai standar",
  "Minor"
 ],
 [
  "FAS-05",
  "Fasilitas",
  5,
  "Lantai",
  "- Rata, kuat, tidak retak, tidak bergelombang, cat tidak terkelupas/terbuka, tidak berlubang\n- Tidak licin, tidak berjamur\n- Mempunyai lining yang jelas, dan tidak rusak",
  "Major"
 ],
 [
  "FAS-06",
  "Fasilitas",
  6,
  "Dinding",
  "- Rata, kuat, tidak retak, tidak bergelombang, cat tidak terkelupas/terbuka, tidak berlubang- Tidak berjamur, tidak kotor\n- Tidak terjadi kondensas",
  "Major"
 ],
 [
  "FAS-07",
  "Fasilitas",
  7,
  "Langit-Langit / Plafon",
  "- Cat tidak mengelupas/rontok \n- Tidak ada kondensasi\n- Tidak retak, tidak bergelombang, tidak bocor/berlubang, tidak rusak\n- Tidak berjamur, tidak kotor",
  "Major"
 ],
 [
  "FAS-08",
  "Fasilitas",
  8,
  "Konstruksi Tempat Pembuangan Limbah / Sampah",
  "- Semua tempat pembuangan sampah memiliki tutup\n- Kondisi bersih dan terawat\n- Kapasitas memadai\n- Kondisinya tidak mengundang hama untuk datang",
  "Minor"
 ],
 [
  "FAS-09",
  "Fasilitas",
  9,
  "Fasilitas Cegah Hama",
  "- Terdapat fasilitas atau usaha lain untuk mencegah binatang atau serangga masuk ke dalam pabrik (kisi kisi, kasa penutup lubang angin, perangkap) \n- Kondisi fasilitas hama tidak rusak, layak dan penggunaannya efektif",
  "Major"
 ],
 [
  "FAS-10",
  "Fasilitas",
  10,
  "Fasiltas K3 (APAR, Hydrant, Kotak P3K beserta isinya)",
  "Fasilitas K3 (APAR, Hydrant, Panel Listrik dan Kotak P3K beserta isinya) dalam kondisi layak digunakan.\n' - APAR tidak expired dan peletakkan tidak langsung di lantai serta tidak terhalang barang\n- Terdapat checklist pengecekan APAR secara berkala\n- Hydrant dalam kondisi layak digunakan dan peletakkannya tidak terhalang barang\n- Obat-obatan dalam jumlah cukup dan tidak ada yang expired\n- Panel Listrik tertutup dan terdapat peringatan / tanda / sign \"Awas Tegangan Tinggi\"",
  "Serius"
 ],
 [
  "FAS-11",
  "Fasilitas",
  11,
  "Peralatan Kebersihan",
  "- Peralatan kebersihan cukup tersedia sesuai kapasitas gudang\n- Tidak ada alat kebersihan yang rusak (tidak dekil/hitam, tidak rontok)\n- Seluruh peralatan kebersihan layak pakai",
  "Minor"
 ],
 [
  "FAS-12",
  "Fasilitas",
  12,
  "APD",
  "Alat Pelindung Diri tersedia sesuai dengan ketentuan yang berlaku di area kerjanya dalam jumlah cukup dan kondisi layak (sesuai SOP yang berlaku pada masing-masing area kerja)",
  "Serius"
 ],
 [
  "FAS-13",
  "Fasilitas",
  13,
  "Peralatan Material Handling",
  "Tersedia peralatan material handling (forklift, hand pallet, troli, drum carrier, dll) dalam jumlah yang cukup dan kondisi layak",
  "Minor"
 ],
 [
  "SIS-01",
  "Sistem",
  1,
  "Layout",
  "Terdapat gambar layout di tiap ruangan dan sesuai dengan keadaan sebenarnya dan diotorisasi (tanda tangan oleh Section Head, Manager) \n- Identitas ruang/area sesuai dengan aktivitas kerjanya.",
  "Major"
 ],
 [
  "SIS-02",
  "Sistem",
  2,
  "Struktur Organisasi & Foto",
  "Terdapat struktur organisasi dalam kondisi terupdate dan diotorisasi (tanda tangan oleh Section Head, Manager)",
  "Major"
 ],
 [
  "SIS-03",
  "Sistem",
  3,
  "Sistem Pencegahan Hama / Keberadaan Hama",
  "Terdapat sistem pengendalian untuk mencegah serangga, tikus, dan binatang pengganggu lainnya dan pencegahannya efektif\n- Tidak ada serangga, tikus, dan binatang pengganggu lainnya, termasuk sarangnya\n- Kontrak kerja dan laporan pemantauan pest control berjalan efektif\n- Terdapat IK penanganan semua jenis hama\n- Terdapat lembar pemantauan hama",
  "Major"
 ],
 [
  "SIS-04",
  "Sistem",
  4,
  "Penerimaan Bahan",
  "Penerimaan bahan baku dilakukan dengan baik, dan terlindung dari kontaminan atau pengaruh lingkungan yang tidak sehat",
  "Major"
 ],
 [
  "SIS-05",
  "Sistem",
  5,
  "Penanganan Bahan (Faktor Internal)",
  "Penanganan dilakukan dengan cepat, cermat, dan terhindar dari pengaruh yang menyebabkan kemunduran mutu (tidak diinjak, tidak dilempar, tidak diseret, tidak berjatuhan, dan kondisi tertutup).",
  "Major"
 ],
 [
  "SIS-06",
  "Sistem",
  6,
  "Sistem Penyusunan & Peletakkan Bahan",
  "Bahan baku dan barang jadi disusun mengikuti pola interlocking dan tinggi tumpukannya tidak melebihi standar, diletakkan tidak menyetuh lantai, dinding, dan langit-langit :- jarak dari lantai min 15 cm- jarak dari dinding min 45 cm- jarak dari langit-langit min 60 cm",
  "Major"
 ],
 [
  "SIS-07",
  "Sistem",
  7,
  "Penyimpanan Bahan",
  "Metode penyimpanan bahan di gudang biasa (kering), gudang kemasan produk, dan gudang beku (dingin) aman dari kontaminasi, kemasan bahan harus tertutup rapat.",
  "Major"
 ],
 [
  "SIS-08",
  "Sistem",
  8,
  "Suhu Ruang Penyimpanan (Checklist Pemantauan Suhu)",
  "Terdapat standar suhu ruangan, ruang penyimpanan produk dioperasikan pada suhu yang dipersyaratkan, dan terdapat checklist pemantauan suhu yang dilaksanakan secara konsisten.",
  "Major"
 ],
 [
  "SIS-09",
  "Sistem",
  9,
  "Sistem FIFO Bahan Baku",
  "Bahan baku yang datang terlebih dahulu diproses lebih dahulu (First In First Out).",
  "Serius"
 ],
 [
  "SIS-10",
  "Sistem",
  10,
  "Sistem FIFO Barang Jadi",
  "Susunan produk akhir tidak mempengaruhi kondisi masing-masing kemasan dan produk akhir yang lebih lama disimpan harus dikeluarkan terlebih dahulu (mengikuti sistem FIFO).",
  "Major"
 ],
 [
  "SIS-11",
  "Sistem",
  11,
  "Bahan B3",
  "Penanganan dan penyimpanan bahan beraroma, bahan sanitasi, bahan berbahaya (bahan yang mudah menguap, mudah terbakar) terpisah dari bahan lain",
  "Kritis"
 ],
 [
  "SIS-12",
  "Sistem",
  12,
  "SIO Supir Forklift",
  "Khusus sopir forklift harus memiliki SIO dan masih berlaku (tidak expired).",
  "Major"
 ],
 [
  "SIS-13",
  "Sistem",
  13,
  "Checklist Kebersihan",
  "Terdapat checklist pemantauan kebersihan di tiap ruangan, diisi secara konsisten, dan ruangan dalam kondisi bersih",
  "Major"
 ],
 [
  "SIS-14",
  "Sistem",
  14,
  "Status Bahan Not OK",
  "Terdapat sistem pemberian status Not OK pada bahan baku dan produk jadi",
  "Major"
 ],
 [
  "SIS-15",
  "Sistem",
  15,
  "Sistem Dokumentasi",
  "Sistem dokumentasi dilaksanakan dengan baik (tidak menggunakan Tip-ex, pengisian dokumen lengkap)",
  "Major"
 ],
 [
  "SIS-16",
  "Sistem",
  16,
  "Sistem Kalibrasi",
  "Timbangan digital dan peralatan yang digunakan di area sudah di kalibrasi, teridentifikasi, dan masih berlaku\n'- Tersedia pemantauan melalui jadwal kalibrasi",
  "Serius"
 ],
 [
  "SIS-17",
  "Sistem",
  17,
  "Forklift",
  "Forklift yang digunakan dalam keadaan bersih, tidak rusak, dan tidak membawa kontaminan lain",
  "Serius"
 ],
 [
  "SIS-18",
  "Sistem",
  18,
  "IK Penerimaan & Penanganan",
  "Terdapat IK yang terdaftar mengenai cara penerimaan dan penanganan bahan di masing-masing area karyawan mengerti dan memahami IK di area kerjanya masing-masing, dan penerapannya sesuai.",
  "Serius"
 ],
 [
  "SIS-19",
  "Sistem",
  19,
  "IK Eliminasi Bahan Baku dan Barang Jadi Tidak Terpakai (Expired, Inaktif)",
  "Terdapat prosedur tertulis yang lengkap dan jelas untuk pembuangan bahan-bahan tidak terpakai (expired, inaktif) disertai catatan dan bukti pemusnahannya, dan tidak ditemukan bahan expired yang masih tersimpan di area produksi.",
  "Serius"
 ],
 [
  "SDM-01",
  "SDM",
  1,
  "Kebersihan karyawan",
  "Kebersihan karyawan dijaga dengan baik\n- Pakaian kerja dipakai dengan benar dan lengkap, tidak kotor, tidak bau \n- Tidak merokok, meludah di tempat yang tidak ditentukan",
  "Major"
 ],
 [
  "SDM-02",
  "SDM",
  2,
  "Perilaku Karyawan",
  "- Disiplin menggunakan APD di area kerjanya\n- Tidak makan dan minum di sembarang",
  "Serius"
 ],
 [
  "SDM-03",
  "SDM",
  3,
  "Kedisiplinan Karyawan",
  "Kedisiplinan Karyawan dalam bekerja dan menaati peraturan perusahaan\n- Jam masuk kerja, jam istirahat sesuai ketentuan\n- Tidak tidur pada saat jam kerja\n- Setiap karyawan bekerja menggunakan name tag yang sesuai",
  "Serius"
 ]
];
