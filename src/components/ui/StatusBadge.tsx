const STATUS_STYLES: Record<
  string,
  { label: string; bg: string; text: string; border: string }
> = {
  H: {
    label: "Hadir (H)",
    bg: "bg-[#d1fae5]",
    text: "text-[#065f46]",
    border: "border-[#a7f3d0]",
  },
  T: {
    label: "Terlambat (T)",
    bg: "bg-[#fef3c7]",
    text: "text-[#92400e]",
    border: "border-[#fde68a]",
  },
  PC: {
    label: "Pulang Cepat (PC)",
    bg: "bg-[#ffedd5]",
    text: "text-[#9a3412]",
    border: "border-[#fed7aa]",
  },
  "T+PC": {
    label: "T + PC",
    bg: "bg-[#ffedd5]",
    text: "text-[#9a3412]",
    border: "border-[#fed7aa]",
  },
  I: {
    label: "Izin (I)",
    bg: "bg-[#e0e7ff]",
    text: "text-[#3730a3]",
    border: "border-[#c7d2fe]",
  },
  S: {
    label: "Sakit (S)",
    bg: "bg-[#ede9fe]",
    text: "text-[#5b21b6]",
    border: "border-[#ddd6fe]",
  },
  C: {
    label: "Cuti (C)",
    bg: "bg-[#fce7f3]",
    text: "text-[#9d174d]",
    border: "border-[#fbcfe8]",
  },
  DL: {
    label: "Dinas Luar (DL)",
    bg: "bg-[#cffafe]",
    text: "text-[#155e75]",
    border: "border-[#a5f3fc]",
  },
  A: {
    label: "Alpa (A)",
    bg: "bg-[#fee2e2]",
    text: "text-[#991b1b]",
    border: "border-[#fecaca]",
  },
  pending: {
    label: "Menunggu",
    bg: "bg-[#fef3c7]",
    text: "text-[#92400e]",
    border: "border-[#fde68a]",
  },
  approved: {
    label: "Disetujui",
    bg: "bg-[#d1fae5]",
    text: "text-[#065f46]",
    border: "border-[#a7f3d0]",
  },
  rejected: {
    label: "Ditolak",
    bg: "bg-[#fee2e2]",
    text: "text-[#991b1b]",
    border: "border-[#fecaca]",
  },
  penting: {
    label: "Penting / Darurat",
    bg: "bg-[#fee2e2]",
    text: "text-[#991b1b]",
    border: "border-[#fecaca]",
  },
  biasa: {
    label: "Biasa / Rutin",
    bg: "bg-[#f1f5f9]",
    text: "text-[#334155]",
    border: "border-[#cbd5e1]",
  },
};

export function StatusBadge({
  code,
  customLabel,
}: {
  code: string;
  customLabel?: string;
}) {
  const s = STATUS_STYLES[code] ?? {
    label: code,
    bg: "bg-slate-100",
    text: "text-slate-700",
    border: "border-slate-200",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${s.bg} ${s.text} ${s.border}`}
    >
      {customLabel ?? s.label}
    </span>
  );
}
