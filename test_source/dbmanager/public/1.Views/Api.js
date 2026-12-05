const API_BASE = "/root/api/db";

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

Api.databases = async function () {
  return Api.query("SHOW DATABASES");
};

Api.tables = async function (db) {
  const sql = `SHOW TABLES FROM \`${db}\``
  return Api.query(sql, db);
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
