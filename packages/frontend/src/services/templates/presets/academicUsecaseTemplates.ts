import type { DiagramTemplate } from "./types";

export const ACADEMIC_USECASE_TEMPLATES: DiagramTemplate[] = [
  {
    id: "tmpl_academic_usecase",
    name: "Use Case Diagram Bimbingan Skripsi",
    description:
      "Interaksi aktor Mahasiswa, Dosen Pembimbing, dan Admin Jurusan dalam sistem tugas akhir.",
    category: "academic",
    tag: "UML Skripsi",
    isBuiltIn: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    dsl: `@diagram "Use Case Bimbingan Skripsi" usecase

actor Mahasiswa
actor "Dosen Pembimbing"
actor "Admin Jurusan"

system "Sistem Bimbingan Skripsi" {
  usecase "Login Akun"
  usecase "Pengajuan Bimbingan"
  usecase "Catatan Revisi & Feedback"
  usecase "ACC / Persetujuan Sidang"
  usecase "Kelola Master Data & Sidang"
}

Mahasiswa --> "Login Akun"
Mahasiswa --> "Pengajuan Bimbingan"
"Dosen Pembimbing" --> "Login Akun"
"Dosen Pembimbing" --> "Catatan Revisi & Feedback"
"Dosen Pembimbing" --> "ACC / Persetujuan Sidang"
"Admin Jurusan" --> "Login Akun"
"Admin Jurusan" --> "Kelola Master Data & Sidang"`,
    diagram: {
      id: "diagram_usecase_skripsi",
      name: "Use Case Bimbingan Skripsi",
      type: "usecase",
      nodes: [
        {
          id: "sys_boundary",
          name: "Sistem Informasi Bimbingan Skripsi",
          type: "system" as any,
          position: { x: 230, y: 30 },
          size: { width: 340, height: 490 },
        },
        {
          id: "act_mhs",
          name: "Mahasiswa",
          type: "actor" as any,
          position: { x: 50, y: 130 },
          size: { width: 90, height: 90 },
        },
        {
          id: "act_dosen",
          name: "Dosen Pembimbing",
          type: "actor" as any,
          position: { x: 50, y: 330 },
          size: { width: 110, height: 90 },
        },
        {
          id: "act_admin",
          name: "Admin Jurusan",
          type: "actor" as any,
          position: { x: 640, y: 230 },
          size: { width: 100, height: 90 },
        },
        {
          id: "uc_login",
          name: "Login Akun",
          type: "usecase" as any,
          position: { x: 300, y: 70 },
          size: { width: 200, height: 55 },
        },
        {
          id: "uc_bimbingan",
          name: "Pengajuan Bimbingan",
          type: "usecase" as any,
          position: { x: 300, y: 160 },
          size: { width: 200, height: 55 },
        },
        {
          id: "uc_revisi",
          name: "Catatan Revisi & Feedback",
          type: "usecase" as any,
          position: { x: 300, y: 250 },
          size: { width: 200, height: 55 },
        },
        {
          id: "uc_acc",
          name: "ACC / Persetujuan Sidang",
          type: "usecase" as any,
          position: { x: 300, y: 340 },
          size: { width: 200, height: 55 },
        },
        {
          id: "uc_master",
          name: "Kelola Master Data & Sidang",
          type: "usecase" as any,
          position: { x: 300, y: 430 },
          size: { width: 200, height: 55 },
        },
      ],
      edges: [
        {
          id: "ue1",
          source: "act_mhs",
          target: "uc_login",
          type: "association",
        },
        {
          id: "ue2",
          source: "act_mhs",
          target: "uc_bimbingan",
          type: "association",
        },
        {
          id: "ue3",
          source: "act_dosen",
          target: "uc_login",
          type: "association",
        },
        {
          id: "ue4",
          source: "act_dosen",
          target: "uc_revisi",
          type: "association",
        },
        {
          id: "ue5",
          source: "act_dosen",
          target: "uc_acc",
          type: "association",
        },
        {
          id: "ue6",
          source: "act_admin",
          target: "uc_login",
          type: "association",
        },
        {
          id: "ue7",
          source: "act_admin",
          target: "uc_master",
          type: "association",
        },
      ],
      metadata: {
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        version: 1,
      },
    },
  },
  {
    id: "builtin_usecase_desa",
    name: "Use Case: Sistem Informasi Desa",
    description:
      "Pelayanan surat warga, verifikasi petugas desa, persetujuan kepala desa, dan pengarsipan digital.",
    diagramType: "usecase",
    createdAt: "2026-01-01T00:00:00.000Z",
    code: `@diagram "Sistem Informasi Pelayanan Desa" usecase

actor "Warga Desa" as warga
actor "Petugas Desa" as petugas
actor "Kepala Desa" as kades

system "Sistem Informasi Desa" {
  usecase "Login Akun" as login
  usecase "Ajukan Surat Keterangan" as ajukan
  usecase "Verifikasi Berkas Warga" as verif
  usecase "Tanda Tangan / ACC Surat" as acc
  usecase "Arsip & Cetak Surat" as arsip
}

warga --> ajukan
petugas --> login
petugas --> verif
petugas --> arsip
kades --> login
kades --> acc
verif <<include>> login
acc <<include>> login
arsip <<extend>> acc`,
    diagram: {
      id: "diag_usecase_desa",
      name: "Sistem Informasi Pelayanan Desa",
      type: "usecase",
      nodes: [
        { id: "warga", name: "Warga Desa", type: "actor" as any, position: { x: 80, y: 120 }, size: { width: 60, height: 100 } },
        { id: "petugas", name: "Petugas Desa", type: "actor" as any, position: { x: 80, y: 270 }, size: { width: 60, height: 100 } },
        { id: "kades", name: "Kepala Desa", type: "actor" as any, position: { x: 640, y: 200 }, size: { width: 60, height: 100 } },
        { id: "login", name: "Login Akun", type: "usecase" as any, position: { x: 300, y: 70 }, size: { width: 170, height: 50 } },
        { id: "ajukan", name: "Ajukan Surat Keterangan", type: "usecase" as any, position: { x: 300, y: 150 }, size: { width: 190, height: 50 } },
        { id: "verif", name: "Verifikasi Berkas Warga", type: "usecase" as any, position: { x: 300, y: 230 }, size: { width: 190, height: 50 } },
        { id: "acc", name: "Tanda Tangan / ACC Surat", type: "usecase" as any, position: { x: 300, y: 310 }, size: { width: 195, height: 50 } },
        { id: "arsip", name: "Arsip & Cetak Surat", type: "usecase" as any, position: { x: 300, y: 390 }, size: { width: 185, height: 50 } },
      ],
      edges: [
        { id: "de1", source: "warga", target: "ajukan", type: "association" },
        { id: "de2", source: "petugas", target: "login", type: "association" },
        { id: "de3", source: "petugas", target: "verif", type: "association" },
        { id: "de4", source: "petugas", target: "arsip", type: "association" },
        { id: "de5", source: "kades", target: "login", type: "association" },
        { id: "de6", source: "kades", target: "acc", type: "association" },
        { id: "de7", source: "verif", target: "login", type: "include" },
        { id: "de8", source: "acc", target: "login", type: "include" },
        { id: "de9", source: "arsip", target: "acc", type: "extend" },
      ],
      metadata: {
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        version: 1,
      },
    },
  },
  {
    id: "builtin_usecase_ecommerce",
    name: "Use Case: E-Commerce Mikro (UMKM)",
    description:
      "Katalog produk, keranjang belanja, checkout pembayaran, dan manajemen pesanan toko.",
    diagramType: "usecase",
    createdAt: "2026-01-01T00:00:00.000Z",
    code: `@diagram "E-Commerce Mikro UMKM" usecase

actor "Pembeli" as pembeli
actor "Pemilik Toko" as seller

system "Aplikasi Toko Online" {
  usecase "Login / Daftar" as auth
  usecase "Cari & Lihat Produk" as katalog
  usecase "Kelola Keranjang" as cart
  usecase "Checkout & Pembayaran" as checkout
  usecase "Kelola Produk & Pesanan" as admin
}

pembeli --> katalog
pembeli --> cart
pembeli --> checkout
seller --> auth
seller --> admin
checkout <<include>> auth
admin <<include>> auth`,
    diagram: {
      id: "diag_usecase_ecommerce",
      name: "E-Commerce Mikro UMKM",
      type: "usecase",
      nodes: [
        { id: "pembeli", name: "Pembeli", type: "actor" as any, position: { x: 80, y: 160 }, size: { width: 60, height: 100 } },
        { id: "seller", name: "Pemilik Toko", type: "actor" as any, position: { x: 640, y: 240 }, size: { width: 60, height: 100 } },
        { id: "auth", name: "Login / Daftar", type: "usecase" as any, position: { x: 300, y: 70 }, size: { width: 170, height: 50 } },
        { id: "katalog", name: "Cari & Lihat Produk", type: "usecase" as any, position: { x: 300, y: 150 }, size: { width: 185, height: 50 } },
        { id: "cart", name: "Kelola Keranjang", type: "usecase" as any, position: { x: 300, y: 230 }, size: { width: 180, height: 50 } },
        { id: "checkout", name: "Checkout & Pembayaran", type: "usecase" as any, position: { x: 300, y: 310 }, size: { width: 195, height: 50 } },
        { id: "admin", name: "Kelola Produk & Pesanan", type: "usecase" as any, position: { x: 300, y: 390 }, size: { width: 200, height: 50 } },
      ],
      edges: [
        { id: "ee1", source: "pembeli", target: "katalog", type: "association" },
        { id: "ee2", source: "pembeli", target: "cart", type: "association" },
        { id: "ee3", source: "pembeli", target: "checkout", type: "association" },
        { id: "ee4", source: "seller", target: "auth", type: "association" },
        { id: "ee5", source: "seller", target: "admin", type: "association" },
        { id: "ee6", source: "checkout", target: "auth", type: "include" },
        { id: "ee7", source: "admin", target: "auth", type: "include" },
      ],
      metadata: {
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        version: 1,
      },
    },
  },
  {
    id: "builtin_usecase_simrs",
    name: "Use Case: SIMRS Klinik Pratama",
    description:
      "Pendaftaran pasien, rekam medis dokter, resep apotek, dan kasir pembayaran.",
    diagramType: "usecase",
    createdAt: "2026-01-01T00:00:00.000Z",
    code: `@diagram "SIMRS Klinik Pratama" usecase

actor "Petugas Pendaftaran" as reg
actor "Dokter" as dokter
actor "Apoteker" as apoteker

system "SIMRS Klinik Pratama" {
  usecase "Registrasi Pasien" as daftar
  usecase "Input Pemeriksaan & Rekam Medis" as rm
  usecase "Buat Resep Obat" as resep
  usecase "Verifikasi & Serah Obat" as obat
  usecase "Pembayaran Kasir" as kasir
}

reg --> daftar
reg --> kasir
dokter --> rm
dokter --> resep
apoteker --> obat
resep <<include>> rm
obat <<include>> resep`,
    diagram: {
      id: "diag_usecase_simrs",
      name: "SIMRS Klinik Pratama",
      type: "usecase",
      nodes: [
        { id: "reg", name: "Petugas Pendaftaran", type: "actor" as any, position: { x: 80, y: 120 }, size: { width: 60, height: 100 } },
        { id: "dokter", name: "Dokter", type: "actor" as any, position: { x: 80, y: 270 }, size: { width: 60, height: 100 } },
        { id: "apoteker", name: "Apoteker", type: "actor" as any, position: { x: 640, y: 270 }, size: { width: 60, height: 100 } },
        { id: "daftar", name: "Registrasi Pasien", type: "usecase" as any, position: { x: 300, y: 70 }, size: { width: 175, height: 50 } },
        { id: "rm", name: "Input Pemeriksaan & Rekam Medis", type: "usecase" as any, position: { x: 280, y: 150 }, size: { width: 220, height: 50 } },
        { id: "resep", name: "Buat Resep Obat", type: "usecase" as any, position: { x: 300, y: 230 }, size: { width: 175, height: 50 } },
        { id: "obat", name: "Verifikasi & Serah Obat", type: "usecase" as any, position: { x: 290, y: 310 }, size: { width: 195, height: 50 } },
        { id: "kasir", name: "Pembayaran Kasir", type: "usecase" as any, position: { x: 300, y: 390 }, size: { width: 180, height: 50 } },
      ],
      edges: [
        { id: "se1", source: "reg", target: "daftar", type: "association" },
        { id: "se2", source: "reg", target: "kasir", type: "association" },
        { id: "se3", source: "dokter", target: "rm", type: "association" },
        { id: "se4", source: "dokter", target: "resep", type: "association" },
        { id: "se5", source: "apoteker", target: "obat", type: "association" },
        { id: "se6", source: "resep", target: "rm", type: "include" },
        { id: "se7", source: "obat", target: "resep", type: "include" },
      ],
      metadata: {
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        version: 1,
      },
    },
  },
];
