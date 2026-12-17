import crypto from "node:crypto";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function getWibDateOffset(offsetDays = 0) {
  const now = new Date(Date.now() + 7 * 60 * 60 * 1000 + offsetDays * 86400 * 1000);
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function wibTime(ymd, hour, minute) {
  const [y, m, d] = ymd.split("-").map(Number);
  const utc = Date.UTC(y, m - 1, d, hour, minute, 0) - 7 * 60 * 60 * 1000;
  return new Date(utc);
}

async function main() {
  const existingUsers = await prisma.user.count();
  if (existingUsers > 0) {
    console.log("Database sudah memiliki data, seed dilewati.");
    return;
  }

  await prisma.institutionSettings.create({
    data: {
      id: "default",
      name: "SMK Negeri 3 Tangerang",
      parentAgency: "PEMERINTAH PROVINSI BANTEN",
      departmentName: "DINAS PENDIDIKAN DAN KEBUDAYAAN",
      npsnOrCode: "20607835",
      address: "Jl. Muhamad Yamin No. 2, Kel. Babakan, Kec. Tangerang, Kota Tangerang, Banten 15118",
      phone: "(021) 5523429",
      email: "smkn3tangerang@bantenprov.go.id",
      headName: "Sri Sulastri, S.Pd., M.Pd.",
      headNip: "197011061993032004",
      managerName: "Suhanda",
      managerNip: "198204122008011015",
      signatureCity: "Kota Tangerang",
      centerLat: -6.1825,
      centerLng: 106.6378,
      radiusMeters: 80,
      lateToleranceMinutes: 30,
      requireSelfie: true,
      requireGps: true,
      blockMockGps: true,
      workMode: "hybrid",
    },
  });

  const posGerbang = await prisma.locationPost.create({
    data: {
      name: "Pos 1 — Gerbang Utama",
      description: "Akses masuk utama guru, siswa, dan tamu kedinasan",
      lat: -6.1825,
      lng: 106.6378,
      radiusMeters: 80,
    },
  });
  const posParkir = await prisma.locationPost.create({
    data: {
      name: "Pos 2 — Parkir & Lapangan",
      description: "Area parkir kendaraan roda dua/empat dan lapangan apel",
      lat: -6.1827,
      lng: 106.638,
      radiusMeters: 80,
    },
  });
  const posLab = await prisma.locationPost.create({
    data: {
      name: "Pos 3 — Gedung Lab & Bengkel",
      description: "Pengawasan aset lab komputer, server, dan ruang praktik",
      lat: -6.1823,
      lng: 106.6376,
      radiusMeters: 80,
    },
  });

  const adminPass = hashPassword("admin123");
  const staffPass = hashPassword("123456");

  const pengelola = await prisma.user.create({
    data: {
      employeeId: "198204122008011015",
      name: "Suhanda",
      passwordHash: adminPass,
      role: "pengelola",
      positionTitle: "Pengelola Kepegawaian & Keamanan",
      unitOrRegu: "Tata Usaha",
      postId: posGerbang.id,
      phone: "081288001100",
    },
  });

  const staffSpecs = [
    { employeeId: "STP-01", name: "Junaidi", title: "Komandan Regu (Danru)", regu: "Regu A", postId: posGerbang.id },
    { employeeId: "STP-02", name: "Budiyanto", title: "Petugas Keamanan", regu: "Regu A", postId: posParkir.id },
    { employeeId: "STP-03", name: "Nurdin", title: "Petugas Keamanan", regu: "Regu B", postId: posLab.id },
    { employeeId: "STP-04", name: "Mansur", title: "Patroli Keliling", regu: "Regu B", postId: posParkir.id },
    { employeeId: "STP-05", name: "Ahmad Fauzi", title: "Petugas Keamanan", regu: "Regu C", postId: posGerbang.id },
    { employeeId: "STP-06", name: "Eko Prasetyo", title: "Petugas Keamanan", regu: "Regu C", postId: posParkir.id },
    { employeeId: "199005142019031008", name: "Rizky Pratama", title: "Staf Administrasi ASN", regu: "Staf TU", postId: posGerbang.id, regular: true },
  ];

  const staffUsers = [];
  for (const spec of staffSpecs) {
    const u = await prisma.user.create({
      data: {
        employeeId: spec.employeeId,
        name: spec.name,
        passwordHash: staffPass,
        role: "pegawai",
        positionTitle: spec.title,
        unitOrRegu: spec.regu,
        postId: spec.postId,
        phone: "0813" + Math.floor(10000000 + Math.random() * 89999999),
      },
    });
    staffUsers.push({ ...u, regular: Boolean(spec.regular) });
  }

  // Buat jadwal 14 hari ke belakang sampai 14 hari ke depan
  const pattern = ["1", "1", "2", "2", "3", "3", "L"];
  for (let offset = -14; offset <= 14; offset++) {
    const date = getWibDateOffset(offset);
    const dayOfWeek = new Date(date + "T00:00:00Z").getUTCDay();

    for (let i = 0; i < staffUsers.length; i++) {
      const u = staffUsers[i];
      let shiftCode = "L";
      if (u.regular) {
        shiftCode = dayOfWeek === 0 || dayOfWeek === 6 ? "L" : "R";
      } else {
        shiftCode = pattern[(((offset + 14) + i * 2) % pattern.length)];
      }

      await prisma.schedule.create({
        data: {
          date,
          userId: u.id,
          shiftCode,
          postId: u.postId,
        },
      });

      // Isi riwayat presensi realistis untuk hari-hari lampau (offset < 0)
      if (offset < 0 && shiftCode !== "L") {
        const startHour = shiftCode === "1" ? 8 : shiftCode === "2" ? 16 : shiftCode === "3" ? 0 : 7;
        const startMin = shiftCode === "R" ? 30 : 0;
        const isLate = (i + Math.abs(offset)) % 7 === 0;
        const isIzin = offset === -3 && i === 3;
        const isSakit = offset === -2 && i === 4;
        const isDL = offset === -4 && i === 6;

        if (isIzin || isSakit || isDL) {
          const type = isIzin ? "I" : isSakit ? "S" : "DL";
          await prisma.attendance.create({
            data: {
              date,
              userId: u.id,
              shiftCode,
              attendanceType: "harian",
              status: type,
              note: type === "DL" ? "Rapat Koordinasi BKD Provinsi Banten" : type === "S" ? "Surat Keterangan Dokter" : "Izin keluarga resmi",
            },
          });
        } else {
          const checkIn = wibTime(date, startHour, isLate ? startMin + 36 : Math.max(0, startMin - 8));
          const checkOutHour = shiftCode === "1" || shiftCode === "R" ? 16 : shiftCode === "2" ? 23 : 8;
          const checkOut = wibTime(date, checkOutHour, shiftCode === "2" ? 59 : 10);
          await prisma.attendance.create({
            data: {
              date,
              userId: u.id,
              shiftCode,
              attendanceType: "harian",
              status: isLate ? "T" : "H",
              checkInAt: checkIn,
              checkOutAt: checkOut,
              checkInLat: -6.18252,
              checkInLng: 106.63781,
              checkInAccuracyM: 6,
              checkInDistanceM: 14,
              checkOutLat: -6.1825,
              checkOutLng: 106.6378,
              checkOutAccuracyM: 5,
              checkOutDistanceM: 12,
              lateMinutes: isLate ? 6 : 0,
              readinessStatus: "siap",
              note: isLate ? "Terlambat di jalan protokol" : "Lengkap & siap bertugas",
            },
          });
        }

        // Tambah data Presensi Apel untuk beberapa hari
        if ((offset === -1 || offset === -2 || offset === -5) && i % 2 === 0) {
          await prisma.attendance.create({
            data: {
              date,
              userId: u.id,
              shiftCode,
              attendanceType: "apel",
              status: "H",
              checkInAt: wibTime(date, 7, 15),
              checkInLat: -6.1826,
              checkInLng: 106.6379,
              checkInAccuracyM: 5,
              checkInDistanceM: 18,
              readinessStatus: "siap",
              note: "Apel pagi gabungan di lapangan upacara",
            },
          });
        }
      }
    }
  }

  // Contoh pengajuan pending & selesai
  const today = getWibDateOffset(0);
  const tomorrow = getWibDateOffset(1);
  await prisma.leaveRequest.createMany({
    data: [
      {
        date: tomorrow,
        userId: staffUsers[3].id,
        shiftCode: "1",
        type: "S",
        reason: "Demam tinggi sejak semalam, berobat ke Puskesmas Babakan.",
        replacementUserId: staffUsers[5].id,
        status: "pending",
      },
      {
        date: getWibDateOffset(2),
        userId: staffUsers[6].id,
        shiftCode: "R",
        type: "DL",
        reason: "Pendampingan sinkronisasi data kepegawaian di BKD Provinsi Banten, Serang.",
        status: "pending",
      },
      {
        date: getWibDateOffset(-3),
        userId: staffUsers[3].id,
        shiftCode: "2",
        type: "I",
        reason: "Menghadiri akad nikah saudara kandung di Serang.",
        replacementUserId: staffUsers[1].id,
        status: "approved",
        reviewedById: pengelola.id,
        reviewedAt: new Date(),
        adminNote: "Tukar jaga disetujui.",
      },
    ],
  });

  // Contoh laporan tugas harian
  await prisma.taskReport.createMany({
    data: [
      {
        date: today,
        userId: staffUsers[0].id,
        shiftCode: "1",
        level: "penting",
        category: "Fasilitas & Sarpras",
        locationName: posLab.name,
        description: "Grendel pintu belakang Lab Komputer TKJ tampak longgar akibat aus. Sudah dipasang gembok cadangan sementara.",
        lat: -6.1823,
        lng: 106.6376,
      },
      {
        date: today,
        userId: staffUsers[1].id,
        shiftCode: "1",
        level: "biasa",
        category: "Gerbang & Parkir",
        locationName: posParkir.name,
        description: "Penertiban parkir motor siswa sisi barat berjalan tertib, jalur darurat bebas hambatan.",
        lat: -6.1827,
        lng: 106.638,
        adminNote: "Sudah ditinjau, pertahankan ketertiban.",
        reviewedById: pengelola.id,
        reviewedAt: new Date(),
      },
      {
        date: today,
        userId: staffUsers[6].id,
        shiftCode: "R",
        level: "biasa",
        category: "Tamu & Kunjungan Kedinasan",
        locationName: posGerbang.name,
        description: "Kunjungan Pengawas Dinas Pendidikan Provinsi Banten untuk verifikasi administrasi sekolah.",
        lat: -6.1825,
        lng: 106.6378,
      },
    ],
  });

  console.log("Seed SiPresensi Banten selesai!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
