import { db } from "./db";
import fs from "fs";

// Fungsi helper dinamis untuk merender template dengan sidebar navigasi aktif
function render(content: string, activeMenu: "dashboard" | "mahasiswa" | "jurusan") {
  let layout = fs.readFileSync("./views/layout.html", "utf8");

  // Kelas gaya CSS aktif/tidak aktif untuk sidebar menu
  const activeClass = "bg-indigo-800 text-white font-semibold shadow-inner";
  const inactiveClass = "text-slate-300 hover:bg-slate-800 hover:text-white";

  layout = layout
    .replace("{{active_dashboard}}", activeMenu === "dashboard" ? activeClass : inactiveClass)
    .replace("{{active_mahasiswa}}", activeMenu === "mahasiswa" ? activeClass : inactiveClass)
    .replace("{{active_jurusan}}", activeMenu === "jurusan" ? activeClass : inactiveClass);

  return layout.replace("{{content}}", content);
}

Bun.serve({
  port: 3000,
  async fetch(req) {
    const url = new URL(req.url);
    const method = req.method;

    // ==========================================
    // 1. ROUTE: DASHBOARD (HALAMAN UTAMA)
    // ==========================================
    if (url.pathname === "/" && method === "GET") {
      // Ambil total statistik
      const [mCount]: any = await db.query("SELECT COUNT(*) as count FROM mahasiswa");
      const [jCount]: any = await db.query("SELECT COUNT(*) as count FROM jurusan");

      let view = fs.readFileSync("./views/dashboard.html", "utf8");
      view = view
        .replace("{{total_mahasiswa}}", mCount[0].count)
        .replace("{{total_jurusan}}", jCount[0].count);

      return new Response(render(view, "dashboard"), {
        headers: { "Content-Type": "text/html" }
      });
    }

    // ==========================================
    // 2. ROUTE: MAHASISWA - LIST DATA
    // ==========================================
    if (url.pathname === "/mahasiswa" && method === "GET") {
      const [rows]: any = await db.query("SELECT * FROM mahasiswa");
      let table = "";

      if (rows.length === 0) {
        table = `<tr><td colspan="5" class="p-4 text-center text-gray-500 text-sm">Tidak ada data mahasiswa.</td></tr>`;
      } else {
        rows.forEach((m: any) => {
          table += `
          <tr class="border-b border-gray-100 hover:bg-gray-50 transition-colors">
            <td class="p-4 text-sm text-gray-700">${m.id}</td>
            <td class="p-4 text-sm font-semibold text-gray-800">${m.nama}</td>
            <td class="p-4 text-sm text-gray-600">${m.jurusan}</td>
            <td class="p-4 text-sm text-gray-600">${m.angkatan}</td>
            <td class="p-4 text-center">
              <a class="text-indigo-600 hover:text-indigo-900 font-medium text-sm mr-3" href="/mahasiswa/edit/${m.id}">Edit</a>
              <a class="text-red-600 hover:text-red-950 font-medium text-sm" href="/mahasiswa/hapus/${m.id}" onclick="return confirm('Yakin ingin menghapus data?')">Hapus</a>
            </td>
          </tr>
          `;
        });
      }

      let view = fs.readFileSync("./views/mahasiswa.html", "utf8");
      view = view.replace("{{rows}}", table);

      return new Response(render(view, "mahasiswa"), {
        headers: { "Content-Type": "text/html" }
      });
    }

    // ==========================================
    // 3. ROUTE: MAHASISWA - TAMBAH FORM
    // ==========================================
    if (url.pathname === "/mahasiswa/tambah" && method === "GET") {
      // Ambil data pilihan jurusan dinamis dari database jurusan
      const [jList]: any = await db.query("SELECT nama_jurusan FROM jurusan");
      let options = "";
      jList.forEach((j: any) => {
        options += `<option value="${j.nama_jurusan}">${j.nama_jurusan}</option>`;
      });

      let view = fs.readFileSync("./views/form.html", "utf8");
      view = view
        .replace("{{action}}", "/mahasiswa/simpan")
        .replace("{{options_jurusan}}", options)
        .replace("{{nama}}", "")
        .replace("{{angkatan}}", "");

      return new Response(render(view, "mahasiswa"), {
        headers: { "Content-Type": "text/html" }
      });
    }

    // ==========================================
    // 4. ROUTE: MAHASISWA - SAVE PROSES
    // ==========================================
    if (url.pathname === "/mahasiswa/simpan" && method === "POST") {
      const body = await req.formData();
      await db.query(
        "INSERT INTO mahasiswa (nama, jurusan, angkatan) VALUES (?, ?, ?)",
        [body.get("nama"), body.get("jurusan"), body.get("angkatan")]
      );
      return Response.redirect("/mahasiswa", 302);
    }

    // ==========================================
    // 5. ROUTE: MAHASISWA - EDIT FORM
    // ==========================================
    if (url.pathname.startsWith("/mahasiswa/edit/") && method === "GET") {
      const id = url.pathname.split("/")[3];
      const [rows]: any = await db.query("SELECT * FROM mahasiswa WHERE id = ?", [id]);

      if (rows.length === 0) {
        return new Response("Mahasiswa tidak ditemukan", { status: 404 });
      }

      const m = rows[0];

      // Ambil daftar jurusan dinamis
      const [jList]: any = await db.query("SELECT nama_jurusan FROM jurusan");
      let options = "";
      jList.forEach((j: any) => {
        const isSelected = j.nama_jurusan === m.jurusan ? "selected" : "";
        options += `<option value="${j.nama_jurusan}" ${isSelected}>${j.nama_jurusan}</option>`;
      });

      let view = fs.readFileSync("./views/form.html", "utf8");
      view = view
        .replace("{{action}}", `/mahasiswa/update/${id}`)
        .replace("{{options_jurusan}}", options)
        .replace("{{nama}}", m.nama)
        .replace("{{angkatan}}", m.angkatan);

      return new Response(render(view, "mahasiswa"), {
        headers: { "Content-Type": "text/html" }
      });
    }

    // ==========================================
    // 6. ROUTE: MAHASISWA - UPDATE PROSES
    // ==========================================
    if (url.pathname.startsWith("/mahasiswa/update/") && method === "POST") {
      const id = url.pathname.split("/")[3];
      const body = await req.formData();
      await db.query(
        "UPDATE mahasiswa SET nama = ?, jurusan = ?, angkatan = ? WHERE id = ?",
        [body.get("nama"), body.get("jurusan"), body.get("angkatan"), id]
      );
      return Response.redirect("/mahasiswa", 302);
    }

    // ==========================================
    // 7. ROUTE: MAHASISWA - HAPUS PROSES
    // ==========================================
    if (url.pathname.startsWith("/mahasiswa/hapus/") && method === "GET") {
      const id = url.pathname.split("/")[3];
      await db.query("DELETE FROM mahasiswa WHERE id = ?", [id]);
      return Response.redirect("/mahasiswa", 302);
    }

    // ==========================================
    // 8. ROUTE: JURUSAN - LIST DATA (TUGAS 3)
    // ==========================================
    if (url.pathname === "/jurusan" && method === "GET") {
      const [rows]: any = await db.query("SELECT * FROM jurusan");
      let table = "";

      if (rows.length === 0) {
        table = `<tr><td colspan="4" class="p-4 text-center text-gray-500 text-sm">Tidak ada data jurusan.</td></tr>`;
      } else {
        rows.forEach((j: any) => {
          table += `
          <tr class="border-b border-gray-100 hover:bg-gray-50 transition-colors">
            <td class="p-4 text-sm text-gray-700">${j.id}</td>
            <td class="p-4 text-sm font-semibold text-gray-800">${j.nama_jurusan}</td>
            <td class="p-4 text-sm text-gray-600">${j.fakultas}</td>
            <td class="p-4 text-center">
              <a class="text-indigo-600 hover:text-indigo-900 font-medium text-sm mr-3" href="/jurusan/edit/${j.id}">Edit</a>
              <a class="text-red-600 hover:text-red-950 font-medium text-sm" href="/jurusan/hapus/${j.id}" onclick="return confirm('Yakin ingin menghapus data?')">Hapus</a>
            </td>
          </tr>
          `;
        });
      }

      let view = fs.readFileSync("./views/jurusan.html", "utf8");
      view = view.replace("{{rows}}", table);

      return new Response(render(view, "jurusan"), {
        headers: { "Content-Type": "text/html" }
      });
    }

    // ==========================================
    // 9. ROUTE: JURUSAN - TAMBAH FORM (TUGAS 3)
    // ==========================================
    if (url.pathname === "/jurusan/tambah" && method === "GET") {
      let view = fs.readFileSync("./views/form_jurusan.html", "utf8");
      view = view
        .replace("{{action}}", "/jurusan/simpan")
        .replace("{{nama_jurusan}}", "")
        .replace("{{fakultas}}", "");

      return new Response(render(view, "jurusan"), {
        headers: { "Content-Type": "text/html" }
      });
    }

    // ==========================================
    // 10. ROUTE: JURUSAN - SAVE PROSES (TUGAS 3)
    // ==========================================
    if (url.pathname === "/jurusan/simpan" && method === "POST") {
      const body = await req.formData();
      await db.query(
        "INSERT INTO jurusan (nama_jurusan, fakultas) VALUES (?, ?)",
        [body.get("nama_jurusan"), body.get("fakultas")]
      );
      return Response.redirect("/jurusan", 302);
    }

    // ==========================================
    // 11. ROUTE: JURUSAN - EDIT FORM (TUGAS 3)
    // ==========================================
    if (url.pathname.startsWith("/jurusan/edit/") && method === "GET") {
      const id = url.pathname.split("/")[3];
      const [rows]: any = await db.query("SELECT * FROM jurusan WHERE id = ?", [id]);

      if (rows.length === 0) {
        return new Response("Jurusan tidak ditemukan", { status: 404 });
      }

      const j = rows[0];
      let view = fs.readFileSync("./views/form_jurusan.html", "utf8");
      view = view
        .replace("{{action}}", `/jurusan/update/${id}`)
        .replace("{{nama_jurusan}}", j.nama_jurusan)
        .replace("{{fakultas}}", j.fakultas);

      return new Response(render(view, "jurusan"), {
        headers: { "Content-Type": "text/html" }
      });
    }

    // ==========================================
    // 12. ROUTE: JURUSAN - UPDATE PROSES (TUGAS 3)
    // ==========================================
    if (url.pathname.startsWith("/jurusan/update/") && method === "POST") {
      const id = url.pathname.split("/")[3];
      const body = await req.formData();
      await db.query(
        "UPDATE jurusan SET nama_jurusan = ?, fakultas = ? WHERE id = ?",
        [body.get("nama_jurusan"), body.get("fakultas"), id]
      );
      return Response.redirect("/jurusan", 302);
    }

    // ==========================================
    // 13. ROUTE: JURUSAN - HAPUS PROSES (TUGAS 3)
    // ==========================================
    if (url.pathname.startsWith("/jurusan/hapus/") && method === "GET") {
      const id = url.pathname.split("/")[3];
      await db.query("DELETE FROM jurusan WHERE id = ?", [id]);
      return Response.redirect("/jurusan", 302);
    }

    // Fallback rute tidak ditemukan
    return new Response("Halaman Tidak Ditemukan", { status: 404 });
  }
});

console.log("Server running at http://localhost:3000");