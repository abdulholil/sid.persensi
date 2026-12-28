import assert from "node:assert/strict";

const BASE = process.env.TEST_BASE_URL || "http://127.0.0.1:3100";
// 1x1 PNG valid base64 data URI
const DUMMY_PHOTO =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

async function req(path, opts = {}, cookie = "") {
  const headers = { ...(opts.headers || {}) };
  if (opts.body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  if (cookie) headers["Cookie"] = cookie;
  const res = await fetch(`${BASE}${path}`, {
    ...opts,
    headers,
    redirect: "manual",
  });
  const setCookie = res.headers.get("set-cookie");
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    // non-json page
  }
  return { status: res.status, json, text, setCookie, location: res.headers.get("location") };
}

function extractSession(setCookie) {
  if (!setCookie) return "";
  const m = /sipresensi_session=([^;]+)/.exec(setCookie);
  return m ? `sipresensi_session=${m[1]}` : "";
}

async function run() {
  let passed = 0;
  let failed = 0;
  const check = async (id, fn) => {
    try {
      await fn();
      console.log(`PASS ${id}`);
      passed++;
    } catch (err) {
      console.error(`FAIL ${id}:`, err.message);
      failed++;
    }
  };

  // Check unauthenticated routes redirect to /login, while /login renders 200 without demo accounts
  await check("PAGE /login (public, no demo accounts)", async () => {
    const r = await req("/login");
    assert.equal(r.status, 200);
    assert.ok(!r.text.includes("Akun Uji Cepat"), "Trial quick-login UI must be removed");
  });

  const protectedPages = [
    "/",
    "/jadwal",
    "/laporan",
    "/pengajuan",
    "/profil",
    "/profil/password",
    "/presensi/kamera",
    "/admin",
    "/admin/jadwal",
    "/admin/absensi",
    "/admin/pengajuan",
    "/admin/laporan",
    "/admin/rekap",
    "/admin/pegawai",
    "/admin/pengaturan",
  ];
  for (const p of protectedPages) {
    await check(`UNAUTH GUARD ${p} -> redirect /login`, async () => {
      const r = await req(p);
      assert.equal(r.status, 307, `Expected 307 for unauthenticated ${p}, got ${r.status}`);
      assert.ok((r.location || "").includes("/login"), `Expected redirect to /login, got ${r.location}`);
    });
  }

  // F01: Auth
  await check("F01-N1 wrong password -> 401", async () => {
    const r = await req("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ employeeId: "STP-01", password: "salah" }),
    });
    assert.equal(r.status, 401);
  });

  let empCookie = "";
  await check("F01-H1 employee login", async () => {
    const r = await req("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ employeeId: "STP-01", password: "123456" }),
    });
    assert.equal(r.status, 200);
    empCookie = extractSession(r.setCookie);
    assert.ok(empCookie.includes("sipresensi_session="));
  });

  let adminCookie = "";
  await check("F01-H2 admin login", async () => {
    const r = await req("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        employeeId: "198204122008011015",
        password: "admin123",
      }),
    });
    assert.equal(r.status, 200);
    adminCookie = extractSession(r.setCookie);
    assert.ok(adminCookie.includes("sipresensi_session="));
  });

  await check("F01-N2 employee blocked from admin API & /admin page", async () => {
    const r = await req("/api/admin/dashboard", {}, empCookie);
    assert.equal(r.status, 403);
    const pageRes = await req("/admin", {}, empCookie);
    assert.equal(pageRes.status, 307);
    const homeRes = await req("/", {}, empCookie);
    assert.equal(homeRes.status, 200);
  });

  await check("F01-H3 pengelola can access /admin & /", async () => {
    const adminPage = await req("/admin", {}, adminCookie);
    assert.equal(adminPage.status, 200);
    const pegawaiPage = await req("/admin/pegawai", {}, adminCookie);
    assert.equal(pegawaiPage.status, 200);
    const homePage = await req("/", {}, adminCookie);
    assert.equal(homePage.status, 200);
  });

  await check("F01-E1 short password rejected -> 400", async () => {
    const r = await req(
      "/api/auth/change-password",
      {
        method: "POST",
        body: JSON.stringify({ oldPassword: "123456", newPassword: "123" }),
      },
      empCookie
    );
    assert.equal(r.status, 400);
  });

  // F02: Home + Geofence + Apel
  let homeData = null;
  await check("F02-HOME employee home & server WIB", async () => {
    const r = await req("/api/employee/home", {}, empCookie);
    assert.equal(r.status, 200);
    homeData = r.json;
    assert.ok(homeData.wib.dateStr);
    assert.ok(homeData.targetGeofence);
  });

  await check("F02-N1 out-of-radius check-in rejected with distanceMeters", async () => {
    const r = await req(
      "/api/attendance/check-in",
      {
        method: "POST",
        body: JSON.stringify({
          mode: "apel",
          lat: -6.25,
          lng: 106.7,
          accuracy: 10,
          photoBase64: DUMMY_PHOTO,
        }),
      },
      empCookie
    );
    assert.equal(r.status, 400);
    assert.ok(r.json.distanceMeters > 80);
  });

  await check("F02-H1 valid in-radius apel check-in", async () => {
    const r = await req(
      "/api/attendance/check-in",
      {
        method: "POST",
        body: JSON.stringify({
          mode: "apel",
          lat: homeData.targetGeofence.lat,
          lng: homeData.targetGeofence.lng,
          accuracy: 5,
          photoBase64: DUMMY_PHOTO,
          readinessStatus: "siap",
          note: "Uji otomatis apel pagi",
        }),
      },
      empCookie
    );
    assert.ok(r.status === 200 || r.status === 409, `Got ${r.status}: ${r.text}`);
  });

  await check("F02-E1 duplicate apel check-in blocked -> 409", async () => {
    const r = await req(
      "/api/attendance/check-in",
      {
        method: "POST",
        body: JSON.stringify({
          mode: "apel",
          lat: homeData.targetGeofence.lat,
          lng: homeData.targetGeofence.lng,
          accuracy: 5,
          photoBase64: DUMMY_PHOTO,
        }),
      },
      empCookie
    );
    assert.equal(r.status, 409);
  });

  // F03: Leave Request + Admin Approval
  await check("F03-H1+H2 leave submission & admin approval", async () => {
    const leaveList = await req("/api/employee/leave", {}, empCookie);
    assert.equal(leaveList.status, 200);
    const eligible = leaveList.json.eligibleShifts.find((s) => s.date > homeData.wib.dateStr);
    assert.ok(eligible, "Harus ada jadwal mendatang untuk uji pengajuan");

    const create = await req(
      "/api/employee/leave",
      {
        method: "POST",
        body: JSON.stringify({
          date: eligible.date,
          shiftCode: eligible.shiftCode,
          type: "DL",
          reason: "Uji otomatis dinas luar ke BKD Provinsi Banten",
          attachmentBase64: DUMMY_PHOTO,
        }),
      },
      empCookie
    );
    assert.ok(create.status === 201 || create.status === 409);

    if (create.status === 201) {
      const approve = await req(
        `/api/admin/leave/${create.json.request.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            decision: "approved",
            adminNote: "Disetujui uji e2e",
          }),
        },
        adminCookie
      );
      assert.equal(approve.status, 200);
      assert.equal(approve.json.request.status, "approved");
    }
  });

  // F04: Admin reports review
  await check("F04-ADMIN reports list & note", async () => {
    const r = await req("/api/admin/reports", {}, adminCookie);
    assert.equal(r.status, 200);
    assert.ok(Array.isArray(r.json.reports));
    if (r.json.reports[0]) {
      const patch = await req(
        `/api/admin/reports/${r.json.reports[0].id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ adminNote: "Catatan uji e2e terverifikasi" }),
        },
        adminCookie
      );
      assert.equal(patch.status, 200);
    }
  });

  // F05: Admin schedules
  await check("F05-H1 admin schedules load", async () => {
    const r = await req("/api/admin/schedules", {}, adminCookie);
    assert.equal(r.status, 200);
    assert.ok(r.json.employees.length >= 7);
  });

  // F06: Admin dashboard & recap
  await check("F06-H1 admin dashboard & recap PDF data", async () => {
    const d = await req("/api/admin/dashboard", {}, adminCookie);
    assert.equal(d.status, 200);
    assert.ok(typeof d.json.disciplineIndex === "number");

    const rec = await req("/api/admin/recap", {}, adminCookie);
    assert.equal(rec.status, 200);
    assert.ok(rec.json.documentNumber.includes("800/144/TU-"));
    assert.ok(rec.json.rows.length >= 7);
  });

  // F07: Admin employees & settings
  await check("F07-H1 admin employees & settings", async () => {
    const emp = await req("/api/admin/employees", {}, adminCookie);
    assert.equal(emp.status, 200);
    assert.ok(emp.json.employees.length >= 8);

    const setRes = await req("/api/admin/settings", {}, adminCookie);
    assert.equal(setRes.status, 200);
    assert.equal(setRes.json.institution.name, "SMK Negeri 3 Tangerang");
  });

  console.log(`\nSUMMARY: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
