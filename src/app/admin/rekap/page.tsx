"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  ChevronUp,
  Download,
  Printer,
  QrCode,
} from "lucide-react";
import { AdminShell } from "@/components/shell/AdminShell";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { StatusBadge } from "@/components/ui/StatusBadge";

interface RecapRow {
  userId: string;
  employeeId: string;
  name: string;
  positionTitle: string;
  postName: string;
  H: number;
  T: number;
  PC: number;
  I: number;
  S: number;
  C: number;
  DL: number;
  A: number;
  apelCount: number;
  reportCount: number;
  disciplineRate: number;
  details: Array<{
    id: string;
    date: string;
    shiftCode: string;
    status: string;
    note: string;
  }>;
}

interface RecapPayload {
  month: string;
  todayWib: string;
  documentNumber: string;
  institution: {
    name: string;
    parentAgency: string;
    departmentName: string;
    address: string;
    phone: string;
    email: string;
    logoUrl: string | null;
    headName: string;
    headNip: string;
    managerName: string;
    managerNip: string;
    signatureCity: string;
  } | null;
  rows: RecapRow[];
  totals: {
    H: number;
    T: number;
    PC: number;
    I: number;
    S: number;
    C: number;
    DL: number;
    A: number;
    apel: number;
    reports: number;
  };
}

export default function AdminRekapPage() {
  const router = useRouter();
  const [month, setMonth] = useState("");
  const [search, setSearch] = useState("");
  const [data, setData] = useState<RecapPayload | null>(null);
  const [expandedUser, setExpandedUser] = useState<string | null>(null);

  const loadRecap = useCallback(
    async (targetMonth?: string) => {
      const q = targetMonth ? `?month=${targetMonth}` : "";
      const res = await fetch(`/api/admin/recap${q}`);
      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      if (res.status === 403) {
        router.replace("/");
        return;
      }
      const d: RecapPayload = await res.json();
      setData(d);
      if (!targetMonth) setMonth(d.month);
    },
    [router]
  );

  useEffect(() => {
    loadRecap(month || undefined);
  }, [loadRecap, month]);

  const q = search.trim().toLowerCase();
  const filteredRows =
    data?.rows.filter(
      (r) =>
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.employeeId.toLowerCase().includes(q)
    ) ?? [];

  const handleExportCsv = () => {
    if (!data) return;
    const header = [
      "No",
      "NIP/ID",
      "Nama",
      "Penugasan",
      "H",
      "T",
      "PC",
      "I",
      "S",
      "C",
      "DL",
      "A",
      "Apel",
      "Laporan",
      "Disiplin(%)",
    ];
    const lines = [header.join(",")];
    filteredRows.forEach((r, idx) => {
      lines.push(
        [
          idx + 1,
          `"${r.employeeId}"`,
          `"${r.name}"`,
          `"${r.postName}"`,
          r.H,
          r.T,
          r.PC,
          r.I,
          r.S,
          r.C,
          r.DL,
          r.A,
          r.apelCount,
          r.reportCount,
          r.disciplineRate,
        ].join(",")
      );
    });
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rekap-presensi-${data.month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const inst = data?.institution;

  return (
    <AdminShell
      institutionName={inst?.name}
      searchQuery={search}
      onSearchChange={setSearch}
    >
      <div className="space-y-5">
        {/* Controls (hidden when printing) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-[#131b2e]">
              Rekapitulasi Presensi & Export PDF Resmi
            </h1>
            <p className="text-xs text-[#444653]">
              Rekap bulanan kode status H/T/PC/I/S/C/DL/A, Apel, dan Laporan Tugas
              berkop instansi resmi.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs font-bold"
            />
            <button
              type="button"
              onClick={handleExportCsv}
              className="h-10 px-3.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-[#131b2e] inline-flex items-center gap-1.5 hover:bg-slate-50 cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#047857]" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="h-10 px-4 rounded-xl bg-[#00288e] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#1e40af] cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Cetak / Simpan PDF Resmi
            </button>
          </div>
        </div>

        {/* Official Printable Document Container */}
        {data && (
          <div className="print-only-area bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-10 space-y-6">
            {/* Official Kop Instansi */}
            <div className="border-b-4 border-double border-slate-900 pb-4 flex items-center justify-between gap-4">
              <div className="w-16 h-16 shrink-0 flex items-center justify-center">
                {inst?.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`/api/files/${inst.logoUrl}`}
                    alt="Logo instansi"
                    className="w-16 h-16 object-contain"
                  />
                ) : (
                  <BrandLogo className="w-14 h-14" />
                )}
              </div>

              <div className="flex-1 text-center">
                <div className="text-xs font-bold tracking-wider uppercase text-slate-800">
                  {inst?.parentAgency || "PEMERINTAH PROVINSI BANTEN"}
                </div>
                <div className="text-xs font-bold tracking-wide uppercase text-slate-700">
                  {inst?.departmentName || "DINAS PENDIDIKAN DAN KEBUDAYAAN"}
                </div>
                <div className="text-xl font-black uppercase text-[#00288e] tracking-tight mt-0.5">
                  {inst?.name || "SMK NEGERI 3 TANGERANG"}
                </div>
                <div className="text-[11px] text-slate-600 mt-0.5">
                  {inst?.address}
                </div>
                <div className="text-[11px] text-slate-600">
                  Telp: {inst?.phone} • Pos-el: {inst?.email}
                </div>
              </div>

              <div className="hidden sm:flex flex-col items-center justify-center border border-slate-200 rounded-xl p-2 text-center shrink-0">
                <QrCode className="w-8 h-8 text-[#00288e]" />
                <span className="text-[9px] font-bold uppercase text-slate-600 mt-0.5">
                  Arsip Sah
                </span>
              </div>
            </div>

            {/* Document Title */}
            <div className="text-center space-y-1">
              <h2 className="text-base font-extrabold uppercase text-[#131b2e]">
                Rekapitulasi Kehadiran & Kedisiplinan Pegawai
              </h2>
              <div className="text-xs text-[#444653]">
                Periode Bulan: <strong className="font-mono-data">{data.month}</strong>{" "}
                • Nomor:{" "}
                <span className="font-mono-data font-bold text-[#00288e]">
                  {data.documentNumber}
                </span>
              </div>
            </div>

            {/* Summary Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#f8fafc] border-y border-slate-300 text-[#131b2e]">
                    <th className="py-2.5 px-2 font-bold">No</th>
                    <th className="py-2.5 px-2 font-bold">NIP / ID</th>
                    <th className="py-2.5 px-2 font-bold">Nama Pegawai</th>
                    <th className="py-2.5 px-2 font-bold">Penugasan</th>
                    <th className="py-2.5 px-2 text-center font-bold text-[#065f46]">H</th>
                    <th className="py-2.5 px-2 text-center font-bold text-[#92400e]">T</th>
                    <th className="py-2.5 px-2 text-center font-bold text-[#9a3412]">PC</th>
                    <th className="py-2.5 px-2 text-center font-bold text-[#3730a3]">I</th>
                    <th className="py-2.5 px-2 text-center font-bold text-[#5b21b6]">S</th>
                    <th className="py-2.5 px-2 text-center font-bold text-[#9d174d]">C</th>
                    <th className="py-2.5 px-2 text-center font-bold text-[#155e75]">DL</th>
                    <th className="py-2.5 px-2 text-center font-bold text-[#991b1b]">A</th>
                    <th className="py-2.5 px-2 text-center font-bold">Apel</th>
                    <th className="py-2.5 px-2 text-center font-bold">Lpr</th>
                    <th className="py-2.5 px-2 text-right font-bold">Disiplin</th>
                    <th className="no-print py-2.5 px-2 text-right font-bold">Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredRows.map((r, idx) => {
                    const isOpen = expandedUser === r.userId;
                    return (
                      <Fragment key={r.userId}>
                        <tr className="hover:bg-slate-50">
                          <td className="py-2.5 px-2 tabular-nums">{idx + 1}</td>
                          <td className="py-2.5 px-2 font-mono-data">{r.employeeId}</td>
                          <td className="py-2.5 px-2 font-bold text-[#131b2e]">
                            {r.name}
                          </td>
                          <td className="py-2.5 px-2 text-[#444653]">{r.postName}</td>
                          <td className="py-2.5 px-2 text-center font-bold text-[#065f46] tabular-nums">
                            {r.H}
                          </td>
                          <td className="py-2.5 px-2 text-center font-bold text-[#92400e] tabular-nums">
                            {r.T}
                          </td>
                          <td className="py-2.5 px-2 text-center font-bold text-[#9a3412] tabular-nums">
                            {r.PC}
                          </td>
                          <td className="py-2.5 px-2 text-center font-bold text-[#3730a3] tabular-nums">
                            {r.I}
                          </td>
                          <td className="py-2.5 px-2 text-center font-bold text-[#5b21b6] tabular-nums">
                            {r.S}
                          </td>
                          <td className="py-2.5 px-2 text-center font-bold text-[#9d174d] tabular-nums">
                            {r.C}
                          </td>
                          <td className="py-2.5 px-2 text-center font-bold text-[#155e75] tabular-nums">
                            {r.DL}
                          </td>
                          <td className="py-2.5 px-2 text-center font-bold text-[#991b1b] tabular-nums">
                            {r.A}
                          </td>
                          <td className="py-2.5 px-2 text-center tabular-nums">
                            {r.apelCount}
                          </td>
                          <td className="py-2.5 px-2 text-center tabular-nums">
                            {r.reportCount}
                          </td>
                          <td className="py-2.5 px-2 text-right font-bold tabular-nums">
                            {r.disciplineRate}%
                          </td>
                          <td className="no-print py-2.5 px-2 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedUser(isOpen ? null : r.userId)
                              }
                              className="p-1 rounded-lg hover:bg-slate-200 cursor-pointer"
                              aria-label="Lihat detail harian"
                            >
                              {isOpen ? (
                                <ChevronUp className="w-4 h-4" />
                              ) : (
                                <ChevronDown className="w-4 h-4" />
                              )}
                            </button>
                          </td>
                        </tr>
                        {isOpen && (
                          <tr className="no-print bg-[#f8fafc]">
                            <td colSpan={16} className="p-3">
                              <div className="text-[11px] font-bold text-[#131b2e] mb-2">
                                Rincian Kehadiran Harian: {r.name}
                              </div>
                              {r.details.length === 0 ? (
                                <div className="text-xs text-[#444653]">
                                  Belum ada catatan di bulan ini.
                                </div>
                              ) : (
                                <div className="flex flex-wrap gap-2">
                                  {r.details.map((det) => (
                                    <div
                                      key={det.id}
                                      className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 flex items-center gap-2 text-[11px]"
                                    >
                                      <span className="font-mono-data font-bold">
                                        {det.date} (S{det.shiftCode})
                                      </span>
                                      <StatusBadge code={det.status} />
                                    </div>
                                  ))}
                                </div>
                              )}
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-[#f2f3ff] border-y-2 border-slate-300 font-extrabold text-[#131b2e]">
                    <td colSpan={4} className="py-3 px-2 uppercase">
                      Jumlah Total
                    </td>
                    <td className="py-3 px-2 text-center tabular-nums text-[#065f46]">
                      {data.totals.H}
                    </td>
                    <td className="py-3 px-2 text-center tabular-nums text-[#92400e]">
                      {data.totals.T}
                    </td>
                    <td className="py-3 px-2 text-center tabular-nums text-[#9a3412]">
                      {data.totals.PC}
                    </td>
                    <td className="py-3 px-2 text-center tabular-nums text-[#3730a3]">
                      {data.totals.I}
                    </td>
                    <td className="py-3 px-2 text-center tabular-nums text-[#5b21b6]">
                      {data.totals.S}
                    </td>
                    <td className="py-3 px-2 text-center tabular-nums text-[#9d174d]">
                      {data.totals.C}
                    </td>
                    <td className="py-3 px-2 text-center tabular-nums text-[#155e75]">
                      {data.totals.DL}
                    </td>
                    <td className="py-3 px-2 text-center tabular-nums text-[#991b1b]">
                      {data.totals.A}
                    </td>
                    <td className="py-3 px-2 text-center tabular-nums">
                      {data.totals.apel}
                    </td>
                    <td className="py-3 px-2 text-center tabular-nums">
                      {data.totals.reports}
                    </td>
                    <td colSpan={2} />
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Status Legend */}
            <div className="rounded-xl bg-[#f8fafc] border border-slate-200 p-3 text-[11px] text-[#444653] flex flex-wrap gap-x-4 gap-y-1">
              <span>
                <strong>H</strong>: Hadir Tepat
              </span>
              <span>
                <strong>T</strong>: Terlambat
              </span>
              <span>
                <strong>PC</strong>: Pulang Cepat / Lupa Pulang
              </span>
              <span>
                <strong>I</strong>: Izin
              </span>
              <span>
                <strong>S</strong>: Sakit
              </span>
              <span>
                <strong>C</strong>: Cuti
              </span>
              <span>
                <strong>DL</strong>: Dinas Luar
              </span>
              <span>
                <strong>A</strong>: Alpa
              </span>
            </div>

            {/* Signature Block */}
            <div className="grid grid-cols-2 gap-8 pt-6 text-xs text-[#131b2e]">
              <div className="space-y-16">
                <div>
                  <div>Dibuat & Diverifikasi oleh,</div>
                  <div className="font-bold">Pengelola Presensi Instansi</div>
                </div>
                <div>
                  <div className="font-extrabold underline">
                    {inst?.managerName || "Pengelola Instansi"}
                  </div>
                  <div className="font-mono-data text-[11px]">
                    NIP. {inst?.managerNip || "—"}
                  </div>
                </div>
              </div>

              <div className="space-y-16 text-left sm:pl-16">
                <div>
                  <div>
                    {inst?.signatureCity || "Kota Tangerang"}, {data.todayWib}
                  </div>
                  <div className="font-bold">
                    Mengetahui, Kepala Sekolah / Instansi
                  </div>
                </div>
                <div>
                  <div className="font-extrabold underline">
                    {inst?.headName || "Kepala Instansi"}
                  </div>
                  <div className="font-mono-data text-[11px]">
                    NIP. {inst?.headNip || "—"}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
