"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Plus, UserCheck, UserX, X } from "lucide-react";
import { AdminShell } from "@/components/shell/AdminShell";

interface EmployeeItem {
  id: string;
  employeeId: string;
  name: string;
  role: string;
  positionTitle: string;
  unitOrRegu: string;
  postId: string | null;
  postName: string | null;
  phone: string;
  isActive: boolean;
  mustChangePassword: boolean;
}

interface PostItem {
  id: string;
  name: string;
}

export default function AdminPegawaiPage() {
  const router = useRouter();
  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<EmployeeItem | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [form, setForm] = useState({
    employeeId: "",
    name: "",
    role: "pegawai",
    positionTitle: "Petugas Keamanan",
    unitOrRegu: "Regu A",
    postId: "",
    phone: "",
    tempPassword: "123456",
  });

  const loadData = useCallback(async () => {
    const res = await fetch("/api/admin/employees");
    if (res.status === 401) {
      router.replace("/login");
      return;
    }
    if (res.status === 403) {
      router.replace("/");
      return;
    }
    const d = await res.json();
    setEmployees(d.employees || []);
    setPosts(d.posts || []);
  }, [router]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      employeeId: "",
      name: "",
      role: "pegawai",
      positionTitle: "Petugas Keamanan",
      unitOrRegu: "Regu A",
      postId: posts[0]?.id ?? "",
      phone: "",
      tempPassword: "123456",
    });
    setModalOpen(true);
  };

  const openEdit = (emp: EmployeeItem) => {
    setEditing(emp);
    setForm({
      employeeId: emp.employeeId,
      name: emp.name,
      role: emp.role,
      positionTitle: emp.positionTitle,
      unitOrRegu: emp.unitOrRegu,
      postId: emp.postId ?? "",
      phone: emp.phone,
      tempPassword: "",
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editing) {
      await fetch(`/api/admin/employees/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          role: form.role,
          positionTitle: form.positionTitle,
          unitOrRegu: form.unitOrRegu,
          postId: form.postId || null,
          phone: form.phone,
        }),
      });
      setNotice(`Data ${form.name} berhasil diperbarui.`);
    } else {
      const res = await fetch("/api/admin/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const d = await res.json();
      if (!res.ok) {
        alert(d.error || "Gagal menambah pegawai.");
        return;
      }
      setNotice(
        `Akun ${form.name} (${form.employeeId}) dibuat dengan sandi awal "${form.tempPassword}" (wajib ganti sandi).`
      );
    }
    setModalOpen(false);
    await loadData();
  };

  const handleResetPassword = async (emp: EmployeeItem) => {
    const temp = "123456";
    await fetch(`/api/admin/employees/${emp.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resetPassword: temp }),
    });
    setNotice(
      `Password ${emp.name} direset ke "${temp}". Pengguna wajib mengganti sandi saat login berikutnya.`
    );
    await loadData();
  };

  const toggleActive = async (emp: EmployeeItem) => {
    await fetch(`/api/admin/employees/${emp.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !emp.isActive }),
    });
    await loadData();
  };

  const q = search.trim().toLowerCase();
  const filtered = employees.filter(
    (e) =>
      !q ||
      e.name.toLowerCase().includes(q) ||
      e.employeeId.toLowerCase().includes(q)
  );

  return (
    <AdminShell searchQuery={search} onSearchChange={setSearch}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-[#131b2e]">
              Data Pegawai, Petugas & Reset Sandi
            </h1>
            <p className="text-xs text-[#444653]">
              Kelola akun personil, penempatan pos geofence, status aktif, dan reset
              kata sandi sementara.
            </p>
          </div>
          <button
            type="button"
            onClick={openAdd}
            className="h-10 px-4 rounded-xl bg-[#00288e] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Tambah Pegawai
          </button>
        </div>

        {notice && (
          <div className="rounded-xl bg-[#eaedff] border border-[#c7d2fe] text-[#00288e] px-4 py-3 text-xs font-semibold">
            {notice}
          </div>
        )}

        <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#f8fafc] border-b border-slate-200 text-[#444653] uppercase text-[11px]">
                <th className="px-4 py-3 font-bold">NIP / ID</th>
                <th className="px-4 py-3 font-bold">Nama & Jabatan</th>
                <th className="px-4 py-3 font-bold">Regu / Unit & Pos</th>
                <th className="px-4 py-3 font-bold">Peran</th>
                <th className="px-4 py-3 font-bold">Status</th>
                <th className="px-4 py-3 font-bold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((emp) => (
                <tr key={emp.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono-data font-bold text-[#131b2e]">
                    {emp.employeeId}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-bold text-[#131b2e]">{emp.name}</div>
                    <div className="text-[11px] text-[#444653]">
                      {emp.positionTitle}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[#131b2e]">
                      {emp.unitOrRegu}
                    </div>
                    <div className="text-[11px] text-[#444653]">
                      {emp.postName ?? "Umum"}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                        emp.role === "pengelola"
                          ? "bg-[#ede9fe] text-[#5b21b6]"
                          : "bg-[#eaedff] text-[#00288e]"
                      }`}
                    >
                      {emp.role}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        emp.isActive
                          ? "bg-[#d1fae5] text-[#065f46]"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {emp.isActive ? "Aktif" : "Nonaktif"}
                    </span>
                    {emp.mustChangePassword && (
                      <div className="text-[10px] text-[#b45309] font-bold mt-0.5">
                        Wajib ganti sandi
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEdit(emp)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 font-bold cursor-pointer"
                    >
                      Ubah
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResetPassword(emp)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#fef3c7] text-[#92400e] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <KeyRound className="w-3 h-3" /> Reset Sandi
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleActive(emp)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 text-[#444653] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      {emp.isActive ? (
                        <>
                          <UserX className="w-3 h-3" /> Nonaktifkan
                        </>
                      ) : (
                        <>
                          <UserCheck className="w-3 h-3" /> Aktifkan
                        </>
                      )}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-[#131b2e]">
                {editing ? `Ubah Data ${editing.name}` : "Tambah Pegawai Baru"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!editing && (
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#444653]">NIP / ID *</label>
                <input
                  required
                  value={form.employeeId}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, employeeId: e.target.value }))
                  }
                  placeholder="Contoh: STP-07 atau NIP ASN"
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-bold text-[#444653]">
                Nama Lengkap *
              </label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#444653]">Jabatan</label>
                <input
                  value={form.positionTitle}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, positionTitle: e.target.value }))
                  }
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#444653]">
                  Regu / Unit
                </label>
                <input
                  value={form.unitOrRegu}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, unitOrRegu: e.target.value }))
                  }
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#444653]">Peran</label>
                <select
                  value={form.role}
                  onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
                >
                  <option value="pegawai">Pegawai / Petugas</option>
                  <option value="pengelola">Pengelola / Admin</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#444653]">Pos Utama</label>
                <select
                  value={form.postId}
                  onChange={(e) => setForm((f) => ({ ...f, postId: e.target.value }))}
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
                >
                  <option value="">Umum</option>
                  {posts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-[#444653]">
                No. HP / WhatsApp
              </label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                placeholder="08xxxxxxxxxx"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            {!editing && (
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#444653]">
                  Kata Sandi Sementara (Min. 6 karakter)
                </label>
                <input
                  required
                  minLength={6}
                  value={form.tempPassword}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, tempPassword: e.target.value }))
                  }
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            )}

            <button
              type="submit"
              className="w-full h-11 rounded-full bg-[#00288e] text-white font-bold text-sm cursor-pointer"
            >
              Simpan Data Pegawai
            </button>
          </form>
        </div>
      )}
    </AdminShell>
  );
}
