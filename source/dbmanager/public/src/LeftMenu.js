View.Databases = Renderer.render(`
<div @in="#left">
  @@for _.rows ; id ; val
    <div hover flex-cx>
      <div flex-cx space onclick="View.Tables.Show('{val.Database}')">
        <div padding size .icon="double_arrow_down"></div>
        <div padding space>{val.Database}</div>
      </div>
      <div padding hover size .icon="plus" onclick="Modal.CreateTable('{val.Database}')"></div>
    </div>
    <div id="database__{val.Database}" class="hide">
    
    </div>
  @@end
</div>
`)


View.Tables = Renderer.render(`
<div @in="#database__{_.database}">
  @@for _.response ; id ; val
    <div hover flex-cx style="padding-left:1em;">
      <div padding space data-open-table="{val.name}" data-database="{_.database}">{val.name}</div>
      <button type="button" padding hover size .icon="edit" data-edit-table="{val.name}"></button>
      <button type="button" padding hover size .icon="plus" data-new-row-in-table="{val.name}"></button>
    </div>
  @@end
  $> $("#database__"+_.database).style.display=null
</div>
`)

Elementer.when("[data-open-table]", function(){
  this.onclick = () => {
    const database = this.getAttribute("data-database");
    const table = this.getAttribute("data-open-table");
    const quoteIdentifier = value => "`" + value.replace(/`/g, "``") + "`";
    const sql = "SELECT * FROM " + quoteIdentifier(database) + "." + quoteIdentifier(table) + " LIMIT 100";
    Api.Do(sql, {database, table});
  };
})

Elementer.when("[data-edit-table]", function(){
  this.onclick = () => {
    const databaseElement = this.closest('[id^="database__"]');
    const dbName = databaseElement
      ? databaseElement.id.slice("database__".length)
      : "";
    if (!dbName) {
      alert("Could not determine the database for this table.");
      return;
    }
    Modal.EditTable(dbName, this.getAttribute("data-edit-table"));
  };
})

Elementer.when("[data-new-row-in-table]", function(){
  this.onclick = () => {
    const databaseElement = this.closest('[id^="database__"]');
    const dbName = databaseElement
      ? databaseElement.id.slice("database__".length)
      : "";
    if (!dbName) {
      alert("Could not determine the database for this table.");
      return;
    }
    Modal.AddRow(dbName, this.getAttribute("data-new-row-in-table"));
  };
})

View.TableRefreshVersions = new Map();
View.Tables.Refresh = async function(db, expand){
  const version = (View.TableRefreshVersions.get(db) || 0) + 1;
  View.TableRefreshVersions.set(db, version);
  const databaseElement = document.getElementById("database__" + db);
  if (!databaseElement) {
    throw new Error("Could not find the database in the sidebar.");
  }
  if (expand) {
    databaseElement.classList.remove("hide");
  }
  const e = await Api.tables(db);
  if (View.TableRefreshVersions.get(db) !== version) return;
  const tableColumn = "Tables_in_" + db;
  View.Tables({
    database: db,
    response: (e.rows || []).map(row => ({name: row[tableColumn]}))
  });
};

View.DatabaseRefreshVersion = 0;
View.Databases.Refresh = async function(){
  const version = ++View.DatabaseRefreshVersion;
  const expandedDatabases = Array.from(
    document.querySelectorAll('#left [id^="database__"]:not(.hide)')
  ).map(element => element.id.slice("database__".length));
  const result = await Api.databases();
  if (View.DatabaseRefreshVersion !== version) return;
  View.Databases(result);

  const availableDatabases = new Set(
    (result.rows || []).map(row => row.Database)
  );
  await Promise.all(expandedDatabases
    .filter(db => availableDatabases.has(db))
    .map(db => View.Tables.Refresh(db)));
};

View.Databases.Refresh().catch(error => {
  console.error("Could not load databases:", error);
  alert("Could not load databases: " + error.message);
});

View.Tables.Show = function(db){
  View.ActiveDatabase = db;
  const databaseElement = document.getElementById("database__" + db);
  if (!databaseElement) {
    alert("Could not find the database in the sidebar.");
    return;
  }
  databaseElement.classList.toggle("hide");
  View.Tables.Refresh(db).catch(error => {
    console.error("Could not load tables:", error);
    alert("Could not load tables: " + error.message);
  });
}

View.Data = Renderer.render(`
<div @in="#content" style="height:100%;overflow:auto;padding:1em;">
  <div flex-cx style="margin-bottom:.75em;">
    <textarea data-query-editor rows="2" .value="{_.query}" aria-label="SQL query" style="flex:1;min-width:0;min-height:2.5em;max-height:8em;resize:vertical;padding:.5em;background:#1e1e1e;border:1px solid #555;border-radius:.25em;color:inherit;cursor:text;user-select:text;"></textarea>
    <button type="button" data-run-query style="padding:.5em .75em;background:#333;border:1px solid #555;border-radius:.25em;color:inherit;cursor:pointer;">Run</button>
    @@if _.type == "rows"
      <div>{_.rows.length} rows</div>
    @@end
    @@if _.type == "exec"
      <div>{_.rows_affected} rows affected</div>
    @@end
  </div>
  @@if _.type == "rows"
    <table style="width:100%;border-collapse:collapse;white-space:nowrap;">
      <colgroup>
        <col style="width:80px"></col>
        <col></col>
        <col></col>
      </colgroup>
      <thead>
        <tr>
          @@if _.tableContext
            <th style="position:sticky;top:0;padding:.6em;text-align:left;background:#303030;border:1px solid #444;">ACTIONS</th>
          @@end
          @@for _.columns ; index ; column
            <th style="position:sticky;top:0;padding:.6em;text-align:left;background:#303030;border:1px solid #444;">{column}</th>
          @@end
        </tr>
      </thead>
      <tbody>
        @@for _.rows ; rowIndex ; row
          <tr>
            @@if _.tableContext
              <td style="padding:.5em;border:1px solid #383838;">
                <div flex-cx>
                  <div round hover light data-row-edit="{rowIndex}" style="padding:.3em .5em;" size .icon="edit"></div>
                  <div round hover light data-row-delete="{rowIndex}" style="padding:.3em .5em;" size .icon="delete"></div>
                </div>
              </td>
            @@end
            @@for _.columns ; columnIndex ; column
              <td style="max-width:28em;padding:.5em;border:1px solid #383838;overflow:hidden;text-overflow:ellipsis;">{row[column] == null ? "" : row[column]}</td>
            @@end
          </tr>
        @@end
      </tbody>
    </table>
  @@end
</div>
`)

View.Data.Show = function(result, query, tableContext, database){
  const isRows = result && result.type === "rows";
  const rows = isRows ? (result.rows || []) : [];
  const view = View.Data({
    type: isRows ? "rows" : "exec",
    query,
    columns: isRows ? (result.columns || []) : [],
    rows,
    rows_affected: result && result.rows_affected || 0,
    tableContext: isRows ? tableContext : null,
    database
  });

  const queryEditor = view.querySelector("[data-query-editor]");
  const runQuery = () => Api.Do(queryEditor.value.trim(), null, {database});
  view.querySelector("[data-run-query]").addEventListener("click", runQuery);
  queryEditor.addEventListener("keydown", event => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      runQuery();
    }
  });

  if (isRows && tableContext) {
    const refresh = () => Api.Do(query, tableContext);
    view.querySelectorAll("[data-row-edit]").forEach(button => {
      button.addEventListener("click", () => {
        const row = rows[Number(button.getAttribute("data-row-edit"))];
        Modal.EditRow(tableContext.database, tableContext.table, row, refresh);
      });
    });
    view.querySelectorAll("[data-row-delete]").forEach(button => {
      button.addEventListener("click", () => {
        const row = rows[Number(button.getAttribute("data-row-delete"))];
        Modal.DeleteRow(tableContext.database, tableContext.table, row, refresh);
      });
    });
  }
  return view;
}






Modal.WriteSQL = function(){
  let modal = Modal({
    title  : "SQL Query",
    text   : Renderer.render(`
<textarea padding round light placeholder="SELECT * FROM user LIMIT 10" name="sql" style="width:100%;height:100%;resize:none;"></textarea>
    `)()
  })
  modal.accept.onclick = async ()=>{
    const sql = $("textarea",modal.content).value.trim();
    Api.Do(sql)
    modal.close.click();
  }
}

Api.Do = async function(sql, tableContext, options){
  if (!sql) {
    alert("Enter a SQL query.");
    return;
  }
  const database = tableContext
    ? tableContext.database
    : ((options && options.database) || View.ActiveDatabase);
  try {
    const result = await Api.query(sql, database);
    View.Data.Show(result, sql, tableContext, database);
  } catch (error) {
    console.error("Could not run SQL query:", error);
    alert("Could not run query: " + error.message);
  } finally {
    if (!(options && options.skipHistory)) {
      Api.SaveQueryHash(sql, database, tableContext);
    }
  }
}

const restoreSelectQueryFromHash = () => {
  const sql = Api.ReadQueryHash();
  if (!Api.IsSelectQuery(sql)) return;
  const state = window.history.state && window.history.state.sql === sql
    ? window.history.state
    : null;
  Api.Do(sql, state ? state.tableContext : null, {
    skipHistory: true,
    database: state ? state.database : null
  });
};
window.addEventListener("popstate", restoreSelectQueryFromHash);
restoreSelectQueryFromHash();

