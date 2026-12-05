function applicationRootPath() {
  const configuredPath = window.DBManagerRootPath;
  if (typeof configuredPath === "string" && configuredPath) {
    return configuredPath.replace(/\/+$/, "");
  }

  const currentPath = window.location.pathname
    .replace(/\/index\.html$/i, "")
    .replace(/\/+$/, "");
  return /\/root$/i.test(currentPath) ? currentPath : "/root";
}

const API_BASE = applicationRootPath() + "/api/db";

function apiUrl(path, params = {}) {
  const query = new URLSearchParams(params);
  const search = query.toString();
  return `${API_BASE}/${path}${search ? `?${search}` : ""}`;
}

const Api = {};
Api.history = [];
window.Api = Api;

Api.query = async function (sql, db) {
  const entry = {
    sql,
    db: db || null,
    startedAt: new Date().toISOString(),
    status: "pending"
  };
  Api.history.push(entry);

  try {
    const res = await fetch(apiUrl("query"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ db, sql })
    });
    const text = await res.text();
    let result;
    try {
      result = text ? JSON.parse(text) : null;
    } catch (error) {
      if (!res.ok) {
        throw new Error(text || res.statusText);
      }
      throw error;
    }

    if (!res.ok) {
      throw new Error((result && (result.error || result.message)) || text || res.statusText);
    }

    entry.status = "success";
    entry.result = result;
    entry.completedAt = new Date().toISOString();
    console.log("[Api.query]", entry);
    return result;
  } catch (error) {
    entry.status = "error";
    entry.error = error.message || String(error);
    entry.completedAt = new Date().toISOString();
    console.error("[Api.query]", entry);
    throw error;
  }
};

Api.ReadQueryHash = function(){
  const hash = window.location.hash.slice(1);
  if (!hash) return "";
  try {
    return decodeURIComponent(hash);
  } catch {
    return hash;
  }
};

Api.IsSelectQuery = function(sql){
  const statement = String(sql || "").trim().replace(/;\s*$/, "").trim();
  return /^SELECT\b/i.test(statement) && !statement.includes(";");
};

Api.SaveQueryHash = function(sql, database, tableContext){
  const hash = "#" + encodeURIComponent(sql);
  const state = {
    sql,
    database: database || null,
    tableContext: tableContext || null
  };
  if (window.location.hash === hash) {
    window.history.replaceState(state, "", hash);
  } else {
    window.history.pushState(state, "", hash);
  }
};

Api.ClearQueryHash = function(){
  window.history.replaceState(null, "", window.location.pathname + window.location.search);
};

Api.databases = async function () {
  return Api.query("SHOW DATABASES");
};

Api.tables = async function (db) {
  const sql = `SHOW TABLES FROM \`${db}\``
  return Api.query(sql, db);
};

Api.exportTables = async function (request) {
  const res = await fetch(apiUrl("export"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request)
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || res.statusText);
  }

  const blob = await res.blob();
  const disposition = res.headers.get("Content-Disposition") || "";
  const filename = disposition.match(/filename="?([^";]+)"?/i);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename ? filename[1] : "database-export." + request.format;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
};

Api.importTables = async function (file, database) {
  const extension = file.name.split(".").pop().toLowerCase();
  if (extension !== "json" && extension !== "sql") {
    throw new Error("Choose a JSON or SQL export file.");
  }

  const res = await fetch(apiUrl("import", { db: database, format: extension }), {
    method: "POST",
    headers: { "Content-Type": extension === "json" ? "application/json" : "text/plain" },
    body: file
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(text || res.statusText);
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new Error("The server returned an invalid import response.");
  }
};






const Modal = Renderer.render(`
$> let frame,close,cancel,accept,content
<div @name="frame" @parent="body" flex-c style="position: fixed;inset: 0;z-index: 20000;background: #0009;">
  <div style="width: 80vw;height: 80vh;color: #ddd;background: #252526;border: 1px solid #555;border-radius: .4em;box-shadow: 0 8px 28px #0009;display:flex;flex-direction:column;">
    <div flex-cx padding style="border-bottom: 1px solid #444;">
      <div space style="font-size:1.125em;font-weight:bold;">
        {_.title}
      </div>
      <div>
        <div @name="close" down hover round padding size .icon="close"></div>
      </div>
    </div>
    <div @name="content" space padding style="overflow:auto"></div>
    <div flex-cx style="border-top: 1px solid #444;padding:0.5em;">
      <div space></div>
      <div @name="cancel" down hover round style="padding:.45em .7em;">Cancel</div>
      <div @name="accept" down hover round style="padding:.45em .7em;">Accept</div>
    </div>
  </div>
</div>
$>>

cancel.onclick = close.onclick = ()=> frame.remove();
content.append(_.text)
return {frame,close,cancel,accept,content}
<<$

`)

Modal.ShowSQLLogs = function(){
  const logs = Api.history.slice().reverse().map((entry, index) => ({
    number: Api.history.length - index,
    status: entry.status,
    database: entry.db || "No database",
    time: entry.startedAt ? new Date(entry.startedAt).toLocaleString() : "",
    input: entry.sql || "",
    output: entry.status === "success"
      ? (JSON.stringify(entry.result, null, 2) || "")
      : (entry.error || entry.status)
  }));
  const content = Renderer.render(`
<div style="height:100%;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:.75em;">
  @@if !_.logs.length
    <div>No SQL logs yet.</div>
  @@end
  @@for _.logs ; index ; log
    <div style="padding:.75em;border:1px solid #444;border-radius:.25em;">
      <div flex-cx style="margin-bottom:.5em;">
        <strong>{log.number}. {log.status.toUpperCase()}</strong>
        <span space>{log.database}</span>
        <span>{log.time}</span>
      </div>
      <label style="display:block;margin-bottom:.25em;">Input</label>
      <textarea readonly .value="{log.input}" style="width:100%;height:6em;padding:.5em;background:#1e1e1e;border:1px solid #555;border-radius:.25em;color:inherit;resize:vertical;"></textarea>
      <label style="display:block;margin:.5em 0 .25em;">Output</label>
      <textarea readonly .value="{log.output}" style="width:100%;height:10em;padding:.5em;background:#1e1e1e;border:1px solid #555;border-radius:.25em;color:inherit;resize:vertical;"></textarea>
    </div>
  @@end
</div>
`)({logs});
  const modal = Modal({
    title: "SQL Logs",
    text: content
  });
  modal.accept.style.display = "none";
  return modal;
};

Modal.ExportTables = async function(){
  const database = View.ActiveDatabase;
  if (!database) {
    alert("Select a database before exporting tables.");
    return;
  }

  const quoteIdentifier = value => "`" + value.replace(/`/g, "``") + "`";
  let result;
  try {
    result = await Api.query("SHOW FULL TABLES FROM " + quoteIdentifier(database), database);
  } catch (error) {
    console.error("Could not load tables for export:", error);
    alert("Could not load tables for export: " + error.message);
    return;
  }

  const tableColumn = "Tables_in_" + database;
  const tables = (result.rows || [])
    .filter(row => String(row.Table_type || "").toUpperCase() === "BASE TABLE")
    .map(row => ({name: String(row[tableColumn])}));
  if (!tables.length) {
    alert("There are no tables to export in this database.");
    return;
  }

  const editor = Renderer.render(`
<div style="display:flex;flex-direction:column;gap:.75em;height:100%;min-height:0;">
  <div style="font-weight:bold;">TABLOLAR</div>
  <label style="display:flex;align-items:center;gap:.5em;">
    <input type="checkbox" data-select-all />
    <span>Select all</span>
  </label>
  <div data-table-list style="flex:1;min-height:0;overflow:auto;border:1px solid #444;padding:.5em;">
    @@for _.tables ; index ; table
      <label style="display:flex;align-items:center;gap:.5em;padding:.35em;">
        <input type="checkbox" data-export-table value="{table.name}" />
        <span>{table.name}</span>
      </label>
    @@end
  </div>
  <label style="display:flex;align-items:center;gap:.75em;">
    <span style="width:7em;">ÇEŞİT</span>
    <select name="export-mode" style="padding:.45em;background:#1e1e1e;border:1px solid #555;border-radius:.2em;color:inherit;">
      <option value="structure">YAPI</option>
      <option value="data">YAPI + VERİ</option>
    </select>
  </label>
  <label style="display:flex;align-items:center;gap:.75em;">
    <span style="width:7em;">Tür</span>
    <select name="export-format" style="padding:.45em;background:#1e1e1e;border:1px solid #555;border-radius:.2em;color:inherit;">
      <option value="sql">SQL</option>
      <option value="json">JSON</option>
    </select>
  </label>
</div>
`)({tables});
  const modal = Modal({
    title: "Export (" + database + ")",
    text: editor
  });
  const selectAll = editor.querySelector("[data-select-all]");
  const tableCheckboxes = Array.from(editor.querySelectorAll("[data-export-table]"));
  selectAll.addEventListener("change", () => {
    tableCheckboxes.forEach(checkbox => {
      checkbox.checked = selectAll.checked;
    });
  });
  tableCheckboxes.forEach(checkbox => {
    checkbox.addEventListener("change", () => {
      selectAll.checked = tableCheckboxes.every(item => item.checked);
    });
  });

  modal.accept.textContent = "Export";
  modal.cancel.textContent = "Close";
  let exporting = false;
  modal.accept.onclick = async () => {
    if (exporting) return;
    const selectedTables = tableCheckboxes
      .filter(checkbox => checkbox.checked)
      .map(checkbox => checkbox.value);
    if (!selectedTables.length) {
      alert("Select at least one table to export.");
      return;
    }

    exporting = true;
    modal.accept.style.opacity = ".6";
    try {
      await Api.exportTables({
        db: database,
        tables: selectedTables,
        includeData: editor.querySelector('[name="export-mode"]').value === "data",
        format: editor.querySelector('[name="export-format"]').value
      });
      modal.close.click();
    } catch (error) {
      console.error("Could not export tables:", error);
      alert("Could not export tables: " + error.message);
    } finally {
      exporting = false;
      modal.accept.style.opacity = "";
    }
  };
};

Modal.ImportTables = function(){
  const database = View.ActiveDatabase;
  if (!database) {
    alert("Select a database before importing a file.");
    return;
  }

  const content = Renderer.render(`
<div style="display:flex;flex-direction:column;gap:.75em;">
  <div>Target database: <strong>{_.database}</strong></div>
  <input type="file" accept=".json,.sql,application/json,text/plain" data-import-file />
  <div style="color:#aaa;">JSON and SQL exports are supported (maximum 128 MB). Existing tables are not overwritten; import stops if any table already exists.</div>
</div>
`)({database});
  const modal = Modal({
    title: "Import (" + database + ")",
    text: content
  });
  const fileInput = content.querySelector("[data-import-file]");
  modal.accept.textContent = "Import";
  modal.cancel.textContent = "Close";

  let importing = false;
  modal.accept.onclick = async () => {
    if (importing) return;
    const file = fileInput.files && fileInput.files[0];
    if (!file) {
      alert("Choose a JSON or SQL export file.");
      return;
    }

    importing = true;
    modal.accept.style.opacity = ".6";
    try {
      const result = await Api.importTables(file, database);
      alert(result.message + "\nTables imported: " + result.tables_imported + "\nRows imported: " + result.rows_imported);
      modal.close.click();
    } catch (error) {
      console.error("Could not import file:", error);
      alert("Could not import file: " + error.message);
    } finally {
      importing = false;
      modal.accept.style.opacity = "";
    }
  };
};

window.Modal = Modal;
