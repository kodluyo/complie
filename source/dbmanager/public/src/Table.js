
Modal.CrateDatabase = function(){
  const editor = Renderer.render(`
<div style="display:flex;flex-direction:column;gap:.75em;">
  <label style="display:flex;align-items:center;gap:.75em;">
    <span>Database name</span>
    <input name="db" placeholder="Database name" autocomplete="off" style="flex:1;min-width:0;padding:.5em;background:#1e1e1e;border:1px solid #555;border-radius:.25em;color:inherit;" />
  </label>
  <label style="display:flex;align-items:center;gap:.75em;">
    <span>Text encoding</span>
    <select name="database-collation" style="flex:1;min-width:0;padding:.5em;background:#1e1e1e;border:1px solid #555;border-radius:.25em;color:inherit;">
      <option value="utf8mb4_unicode_ci">UTF-8 (utf8mb4_unicode_ci) - recommended</option>
      <option value="utf8mb4_general_ci">UTF-8 (utf8mb4_general_ci)</option>
    </select>
  </label>
</div>
`)();
  const modal = Modal({
    title: "Create Database",
    text: editor
  });
  const databaseInput = editor.querySelector('[name="db"]');
  modal.accept.textContent = "Create";

  let creating = false;
  modal.accept.onclick = async () => {
    if (creating) return;
    const database = databaseInput.value.trim();
    if (!database) {
      alert("Enter a database name.");
      databaseInput.focus();
      return;
    }

    const collation = editor.querySelector('[name="database-collation"]').value;
    if (!["utf8mb4_unicode_ci", "utf8mb4_general_ci"].includes(collation)) {
      alert("Choose a supported text encoding.");
      return;
    }

    const quotedDatabase = "`" + database.replace(/`/g, "``") + "`";
    const sql = "CREATE DATABASE " + quotedDatabase +
      " DEFAULT CHARACTER SET utf8mb4 COLLATE " + collation;
    creating = true;
    modal.accept.style.opacity = ".6";
    try {
      await Api.query(sql);
      modal.close.click();
      try {
        await View.Databases.Refresh();
      } catch (error) {
        console.error("Database was created, but the sidebar could not be refreshed:", error);
        alert("Database was created, but the sidebar could not be refreshed: " + error.message);
      }
    } catch (error) {
      console.error("Could not create database:", error);
      alert("Could not create database: " + error.message);
    } finally {
      creating = false;
      modal.accept.style.opacity = "";
    }
  };

  databaseInput.focus();
  return modal;
}


/*
ORDER ... | DELETE | KEY (NONE,PRIMARY,UNIQUE,INDEX,FULLTEXT) | NAME | TYPE (INT, VARCHAR, TEXT, DATE, DATETIME, TIMESTAMP, TIME, YEAR, FLOAT, DOUBLE, DECIMAL) | LENGTH | DEF [+],[-] | [DEFAULT]
*/
Modal.CreateTable = function(dbName, existingTable, schema){
  const isEditing = Boolean(existingTable);
  const editor = Renderer.render(`
<div style="display:flex;flex-direction:column;gap:.75em;height:100%;min-height:0;">
  <label style="display:flex;align-items:center;gap:.75em;">
    <span style="width:100px">Table name</span>
    <input name="table" placeholder="Table name" autocomplete="off" .value="{_.tableName}" .readOnly="{_.isEditing}" style="flex:1;min-width:0;padding:.5em;background:#1e1e1e;border:1px solid #555;border-radius:.25em;cursor:text;" />
  </label>
  @@if !_.isEditing
    <label style="display:flex;align-items:center;gap:.75em;">
      <span style="width:100px">Text encoding</span>
      <select name="table-collation" style="flex:1;min-width:0;padding:.5em;background:#1e1e1e;border:1px solid #555;border-radius:.25em;color:inherit;">
        <option value="utf8mb4_unicode_ci">UTF-8 (utf8mb4_unicode_ci) - recommended</option>
        <option value="utf8mb4_general_ci">UTF-8 (utf8mb4_general_ci)</option>
      </select>
    </label>
  @@end
  <div data-columns style="flex:1;min-height:0;overflow:auto;border:1px solid #444;">
    <table style="width:100%;min-width:760px;border-collapse:collapse;text-align:left;">
      <thead>
        <tr>
          @@for _.headers ; index ; label
            <th style="position:sticky;top:0;padding:.6em;background:#303030;border-bottom:1px solid #555;white-space:nowrap;">{label}</th>
          @@end
        </tr>
      </thead>
      <tbody data-columns-body></tbody>
    </table>
  </div>
  <button type="button" data-add-column style="align-self:flex-start;padding:.5em .75em;background:#333;border:1px solid #555;border-radius:.25em;cursor:pointer;">+ Add column</button>
</div>
`)({tableName: existingTable || "", isEditing, headers: ["ACTION", "KEY", "NAME", "TYPE", "LENGTH", "AI / DEF", "DEFAULT"]});
  const tableName = editor.querySelector('[name="table"]');
  const body = editor.querySelector("[data-columns-body]");
  const addColumn = editor.querySelector("[data-add-column]");

  const modal = Modal({
    title: isEditing ? "Edit Table (" + existingTable + ")" : (dbName ? "Create Table (" + dbName + ")" : "Create Table"),
    text: editor
  });

  const updateRowControls = () => {
    const rows = Array.from(body.rows);
    rows.forEach((row, index) => {
      row.querySelector('[data-action="up"]').disabled = index === 0;
      row.querySelector('[data-action="down"]').disabled = index === rows.length - 1;
      row.querySelector('[data-action="delete"]').disabled = rows.length === 1;
    });
  };

  const renderRow = Renderer.render(`
<tr style="border-bottom:1px solid #3c3c3c;">
  <td style="padding:.4em;vertical-align:middle;">
    <div flex-cx>
      <button type="button" data-action="up" style="min-width:2em;padding:.35em;background:#333;border:1px solid #555;border-radius:.2em;color:inherit;cursor:pointer;">↑</button>
      <button type="button" data-action="down" style="min-width:2em;padding:.35em;background:#333;border:1px solid #555;border-radius:.2em;color:inherit;cursor:pointer;">↓</button>
      <button type="button" data-action="delete" style="min-width:2em;padding:.35em;background:#333;border:1px solid #555;border-radius:.2em;color:inherit;cursor:pointer;">×</button>
    </div>
  </td>
  <td style="padding:.4em;vertical-align:middle;">
    <select name="key" style="width:100%;min-width:0;max-width:100%;box-sizing:border-box;padding:.45em;background:#1e1e1e;border:1px solid #555;border-radius:.2em;color:inherit;">
      @@for _.keys ; index ; value
        <option value="{value}">{value}</option>
      @@end
    </select>
  </td>
  <td style="padding:.4em;vertical-align:middle;"><input name="name" placeholder="Column name" autocomplete="off" .value="{_.column ? _.column.name : ''}" style="width:100%;min-width:0;max-width:100%;box-sizing:border-box;padding:.45em;background:#1e1e1e;border:1px solid #555;border-radius:.2em;color:inherit;cursor:text;" /></td>
  <td style="padding:.4em;vertical-align:middle;">
    <select name="type" style="width:100%;min-width:0;max-width:100%;box-sizing:border-box;padding:.45em;background:#1e1e1e;border:1px solid #555;border-radius:.2em;color:inherit;">
      @@for _.types ; index ; value
        <option value="{value}">{value}</option>
      @@end
    </select>
  </td>
  <td style="padding:.4em;vertical-align:middle;"><input name="length" type="number" min="1" placeholder="—" .value="{_.column ? _.column.length : '11'}" style="width:100%;min-width:0;max-width:6em;box-sizing:border-box;padding:.45em;background:#1e1e1e;border:1px solid #555;border-radius:.2em;color:inherit;cursor:text;" /></td>
  <td style="padding:.4em;vertical-align:middle;">
    <div flex-cx style="justify-content:center;gap:.45em;">
      <label title="Auto increment" style="display:flex;align-items:center;gap:.2em;cursor:pointer;">
        <span>AI</span>
        <input type="checkbox" name="auto_increment" aria-label="Auto increment" .checked="{Boolean(_.column && _.column.autoIncrement)}" />
      </label>
      <label title="Default value" style="display:flex;align-items:center;cursor:pointer;">
        <input type="checkbox" name="default_enabled" aria-label="Enable default value" .checked="{Boolean(_.column && _.column.defaultEnabled)}" />
      </label>
    </div>
  </td>
  <td style="padding:.4em;vertical-align:middle;"><input name="default_value" placeholder="Default" .value="{_.column ? _.column.defaultValue : ''}" .disabled="{!(_.column && _.column.defaultEnabled)}" style="width:100%;min-width:0;max-width:100%;box-sizing:border-box;padding:.45em;background:#1e1e1e;border:1px solid #555;border-radius:.2em;color:inherit;cursor:text;" /></td>
</tr>
`);

  const addRow = (initialColumn) => {
    if (!initialColumn || typeof initialColumn.name !== "string") {
      initialColumn = null;
    }
    const row = renderRow({column: initialColumn, keys: ["NONE", "PRIMARY", "UNIQUE", "INDEX", "FULLTEXT"], types: ["INT", "VARCHAR", "TEXT", "DATE", "DATETIME", "TIMESTAMP", "TIME", "YEAR", "FLOAT", "DOUBLE", "DECIMAL"]});
    const key = row.querySelector('[name="key"]');
    const type = row.querySelector('[name="type"]');
    key.value = initialColumn ? initialColumn.key : "NONE";
    type.value = initialColumn ? initialColumn.type : "INT";
    const length = row.querySelector('[name="length"]');
    const autoIncrement = row.querySelector('[name="auto_increment"]');
    const defaultEnabled = row.querySelector('[name="default_enabled"]');
    const defaultValue = row.querySelector('[name="default_value"]');
    let suggestedDefault = "";

    const updateAutoIncrement = activate => {
      const allowed = key.value === "PRIMARY" && type.value === "INT";
      autoIncrement.disabled = !allowed;
      if (!allowed) {
        autoIncrement.checked = false;
      } else if (activate) {
        autoIncrement.checked = true;
      }
    };

    key.addEventListener("change", () => updateAutoIncrement(true));
    type.addEventListener("change", () => {
      if (suggestedDefault && defaultValue.value === suggestedDefault) {
        defaultValue.value = "";
        defaultEnabled.checked = false;
      }
      suggestedDefault = "";

      if (type.value === "INT") {
        length.value = "11";
      } else if (type.value === "VARCHAR") {
        length.value = "64";
      } else {
        length.value = "";
      }

      const currentDefaults = {
        DATE: "CURRENT_DATE",
        TIME: "CURRENT_TIME",
        DATETIME: "CURRENT_TIMESTAMP",
        TIMESTAMP: "CURRENT_TIMESTAMP"
      };
      if (currentDefaults[type.value] && !defaultValue.value.trim()) {
        suggestedDefault = currentDefaults[type.value];
        defaultValue.value = suggestedDefault;
        defaultEnabled.checked = true;
      }
      defaultValue.disabled = !defaultEnabled.checked;
      updateAutoIncrement(true);
    });
    updateAutoIncrement(false);

    row.querySelectorAll("[data-action]").forEach(element => {
      element.addEventListener("click", () => {
        const action = element.dataset.action;
        if (action === "up" && row.previousElementSibling) {
          body.insertBefore(row, row.previousElementSibling);
        } else if (action === "down" && row.nextElementSibling) {
          body.insertBefore(row.nextElementSibling, row);
        } else if (action === "delete" && body.rows.length > 1) {
          row.remove();
        }
        updateRowControls();
      });
    });
    defaultEnabled.addEventListener("change", () => {
      defaultValue.disabled = !defaultEnabled.checked;
    });

    row.schema = initialColumn || null;
    body.append(row);
    updateRowControls();
  };

  addColumn.addEventListener("click", () => addRow());
  if (isEditing) {
    schema.columns.forEach(column => addRow(column));
  } else {
    addRow();
  }

  const buildAlterSQL = () => {
    const escapeIdentifier = value => "`" + value.replace(/`/g, "``") + "`";
    const rows = Array.from(body.rows);
    const names = new Set();
    const columns = [];
    let primaryCount = 0;

    for (const row of rows) {
      const name = row.querySelector('[name="name"]').value.trim();
      const key = row.querySelector('[name="key"]').value;
      const type = row.querySelector('[name="type"]').value;
      const length = row.querySelector('[name="length"]').value.trim();
      const autoIncrement = row.querySelector('[name="auto_increment"]').checked;
      const defaultEnabled = row.querySelector('[name="default_enabled"]').checked;
      const defaultValue = row.querySelector('[name="default_value"]').value.trim();

      if (!name) {
        alert("Enter a name for every column.");
        row.querySelector('[name="name"]').focus();
        return null;
      }
      if (names.has(name.toLowerCase())) {
        alert("Column names must be unique.");
        row.querySelector('[name="name"]').focus();
        return null;
      }
      names.add(name.toLowerCase());

      if (key === "PRIMARY" && ++primaryCount > 1) {
        alert("Only one PRIMARY key is supported.");
        return null;
      }
      if (key === "FULLTEXT" && type !== "VARCHAR" && type !== "TEXT") {
        alert("FULLTEXT keys require a VARCHAR or TEXT column.");
        return null;
      }
      if (autoIncrement && (key !== "PRIMARY" || type !== "INT")) {
        alert("AUTO_INCREMENT requires an INT PRIMARY key.");
        return null;
      }
      if (autoIncrement && defaultEnabled) {
        alert("AUTO_INCREMENT columns cannot have a default value.");
        row.querySelector('[name="default_value"]').focus();
        return null;
      }

      const lengthLimits = {
        INT: 255,
        VARCHAR: 65535,
        FLOAT: 53,
        DOUBLE: 255,
        DECIMAL: 65,
        TIME: 6,
        DATETIME: 6,
        TIMESTAMP: 6
      };
      let columnType = type;
      if (length) {
        const numericLength = Number(length);
        if (!(type in lengthLimits) || !/^\d+$/.test(length) || !Number.isSafeInteger(numericLength) || numericLength < 1 || numericLength > lengthLimits[type]) {
          alert("Enter a valid length for " + type + ".");
          row.querySelector('[name="length"]').focus();
          return null;
        }
        columnType += "(" + numericLength + ")";
      } else if (type === "VARCHAR") {
        alert("VARCHAR requires a length.");
        row.querySelector('[name="length"]').focus();
        return null;
      }

      const original = row.schema;
      const typeIsUnchanged = original && original.type === type && original.length === length;
      if (typeIsUnchanged) {
        columnType = original.rawType;
      }

      let defaultSQL = "";
      if (defaultEnabled) {
        if (["INT", "FLOAT", "DOUBLE", "DECIMAL", "YEAR"].includes(type)) {
          if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(defaultValue)) {
            alert("Enter a valid numeric default for " + name + ".");
            row.querySelector('[name="default_value"]').focus();
            return null;
          }
          defaultSQL = defaultValue;
        } else {
          const currentValues = {
            DATE: /^(CURRENT_DATE|NOW\(\))$/,
            TIME: /^(CURRENT_TIME|NOW\(\))$/,
            DATETIME: /^(CURRENT_TIMESTAMP(?:\(\d+\))?|NOW\(\))$/,
            TIMESTAMP: /^(CURRENT_TIMESTAMP(?:\(\d+\))?|NOW\(\))$/
          };
          const upperDefault = defaultValue.toUpperCase();
          defaultSQL = currentValues[type] && currentValues[type].test(upperDefault)
            ? upperDefault
            : "'" + defaultValue.replace(/'/g, "''") + "'";
        }
      }

      columns.push({row, original, name, key, type, length, columnType, autoIncrement, defaultEnabled, defaultValue, defaultSQL});
    }

    const currentRowsByOriginal = new Map();
    columns.forEach(column => {
      if (column.original) currentRowsByOriginal.set(column.original, column);
    });

    const operations = [];
    const droppedIndexes = new Set();
    for (const index of schema.indexes) {
      const column = columns.find(item => item.original && item.original.name === index.column);
      if (!column) {
        if (index.name === "PRIMARY") operations.push("DROP PRIMARY KEY");
        droppedIndexes.add(index.name.toLowerCase());
      } else if (column.key !== index.type) {
        operations.push(index.name === "PRIMARY"
          ? "DROP PRIMARY KEY"
          : "DROP INDEX " + escapeIdentifier(index.name));
        droppedIndexes.add(index.name.toLowerCase());
      }
    }

    for (const original of schema.columns) {
      if (!currentRowsByOriginal.has(original)) {
        operations.push("DROP COLUMN " + escapeIdentifier(original.name));
      }
    }

    const workingOrder = schema.columns.filter(original => currentRowsByOriginal.has(original));
    const columnDefinition = column => {
      const original = column.original;
      let definition = escapeIdentifier(column.name) + " " + column.columnType;
      if (original) {
        const extra = String(original.extra || "");
        const unsupportedExtra = extra
          .replace(/auto_increment/ig, "")
          .replace(/default_generated/ig, "")
          .replace(/on update current_timestamp(?:\(\d+\))?/ig, "")
          .trim();
        if (unsupportedExtra) {
          alert("The column " + original.name + " has attributes this editor cannot preserve.");
          return null;
        }
        if (original.collation) {
          if (!/^[a-zA-Z0-9_]+$/.test(original.collation)) {
            alert("The column " + original.name + " has an unsupported collation.");
            return null;
          }
          definition += " COLLATE " + original.collation;
        }
        definition += original.nullable && !column.autoIncrement ? " NULL" : " NOT NULL";
        if (column.defaultEnabled) definition += " DEFAULT " + column.defaultSQL;
        if (column.autoIncrement) definition += " AUTO_INCREMENT";
        const onUpdate = extra.match(/on update (current_timestamp(?:\(\d+\))?)/i);
        if (onUpdate) definition += " ON UPDATE " + onUpdate[1].toUpperCase();
        if (original.comment) {
          definition += " COMMENT '" + String(original.comment).replace(/'/g, "''") + "'";
        }
      } else {
        definition += column.autoIncrement ? " NOT NULL" : " NULL";
        if (column.defaultEnabled) definition += " DEFAULT " + column.defaultSQL;
        if (column.autoIncrement) definition += " AUTO_INCREMENT";
      }
      return definition;
    };

    let previous = null;
    for (let index = 0; index < columns.length; index++) {
      const column = columns[index];
      const original = column.original;
      const targetName = column.name;
      if (!original) {
        const definition = columnDefinition(column);
        if (!definition) return null;
        const position = previous
          ? " AFTER " + escapeIdentifier(previous.name)
          : " FIRST";
        operations.push("ADD COLUMN " + definition + position);
        workingOrder.splice(index, 0, column);
        previous = column;
        continue;
      }

      const currentIndex = workingOrder.indexOf(original);
      const previousOriginal = previous && (previous.original || previous);
      const moved = previous
        ? currentIndex !== workingOrder.indexOf(previousOriginal) + 1
        : currentIndex !== 0;
      const defaultChanged = original.defaultEnabled !== column.defaultEnabled ||
        (column.defaultEnabled && original.defaultValue !== column.defaultValue);
      const typeChanged = original.type !== column.type || original.length !== column.length;
      const nameChanged = original.name !== targetName;
      const autoIncrementChanged = /auto_increment/i.test(String(original.extra || "")) !== column.autoIncrement;

      if (moved || defaultChanged || typeChanged || nameChanged || autoIncrementChanged) {
        const definition = columnDefinition(column);
        if (!definition) return null;
        const position = moved
          ? (previous ? " AFTER " + escapeIdentifier(previous.name) : " FIRST")
          : "";
        const change = nameChanged
          ? "CHANGE COLUMN " + escapeIdentifier(original.name) + " " + definition
          : "MODIFY COLUMN " + definition;
        operations.push(change + position);

        if (moved) {
          workingOrder.splice(currentIndex, 1);
          workingOrder.splice(index, 0, original);
        }
      }
      previous = column;
    }

    const occupiedIndexNames = new Set(
      schema.indexes
        .filter(index => !droppedIndexes.has(index.name.toLowerCase()))
        .map(index => index.name.toLowerCase())
    );
    const nextIndexName = prefix => {
      let number = 1;
      let candidate = prefix + "_" + number;
      while (occupiedIndexNames.has(candidate.toLowerCase())) {
        candidate = prefix + "_" + (++number);
      }
      occupiedIndexNames.add(candidate.toLowerCase());
      return candidate;
    };

    let primaryAdded = false;
    for (const column of columns) {
      const originalIndex = column.original
        ? schema.indexes.find(index => index.column === column.original.name)
        : null;
      if (column.key === "NONE" || (originalIndex && originalIndex.type === column.key)) continue;

      const quotedName = escapeIdentifier(column.name);
      if (column.key === "PRIMARY") {
        if (primaryAdded) {
          alert("Only one PRIMARY key is supported.");
          return null;
        }
        primaryAdded = true;
        operations.push("ADD PRIMARY KEY (" + quotedName + ")");
      } else {
        const prefix = column.key === "UNIQUE" ? "uq" : (column.key === "FULLTEXT" ? "ft" : "idx");
        const keySQL = column.key === "UNIQUE"
          ? "ADD UNIQUE KEY "
          : (column.key === "FULLTEXT" ? "ADD FULLTEXT KEY " : "ADD KEY ");
        operations.push(keySQL + escapeIdentifier(nextIndexName(prefix)) + " (" + quotedName + ")");
      }
    }

    if (!operations.length) {
      alert("No schema changes to apply.");
      return null;
    }

    return "ALTER TABLE " + escapeIdentifier(dbName) + "." + escapeIdentifier(existingTable) +
      "\n  " + operations.join(",\n  ") + ";";
  };

  modal.accept.onclick = () => {
    const escapeIdentifier = value => "`" + value.replace(/`/g, "``") + "`";
    const tableNameValue = tableName.value.trim();
    if (!tableNameValue) {
      alert("Enter a table name.");
      tableName.focus();
      return;
    }

    if (isEditing) {
      const sql = buildAlterSQL();
      if (!sql) return;
      Api.query(sql, dbName)
        .then(result => {
          console.log(sql);
          console.log(result);
          modal.close.click();
        })
        .catch(error => {
          console.error("Failed to update table schema:", error);
          alert("Could not update table schema: " + error.message);
        });
      return;
    }

    const definitions = [];
    const seenNames = new Set();
    let primaryKey = "";

    for (const [index, row] of Array.from(body.rows).entries()) {
      const name = row.querySelector('[name="name"]').value.trim();
      const key = row.querySelector('[name="key"]').value;
      const type = row.querySelector('[name="type"]').value;
      const length = row.querySelector('[name="length"]').value.trim();
      const autoIncrement = row.querySelector('[name="auto_increment"]').checked;
      const defaultEnabled = row.querySelector('[name="default_enabled"]').checked;
      const defaultValue = row.querySelector('[name="default_value"]').value.trim();

      if (!name) {
        alert("Enter a name for every column.");
        row.querySelector('[name="name"]').focus();
        return;
      }

      const normalizedName = name.toLowerCase();
      if (seenNames.has(normalizedName)) {
        alert("Column names must be unique.");
        row.querySelector('[name="name"]').focus();
        return;
      }
      seenNames.add(normalizedName);

      if (!["NONE", "PRIMARY", "UNIQUE", "INDEX", "FULLTEXT"].includes(key)) {
        alert("Invalid key type.");
        return;
      }
      if (autoIncrement && (key !== "PRIMARY" || type !== "INT")) {
        alert("AUTO_INCREMENT requires an INT PRIMARY key.");
        return;
      }
      if (autoIncrement && defaultEnabled) {
        alert("AUTO_INCREMENT columns cannot have a default value.");
        row.querySelector('[name="default_value"]').focus();
        return;
      }

      let columnType = type;
      if (length) {
        const lengthLimits = {
          INT: 255,
          VARCHAR: 65535,
          FLOAT: 53,
          DOUBLE: 255,
          DECIMAL: 65,
          TIME: 6,
          DATETIME: 6,
          TIMESTAMP: 6
        };
        const numericLength = Number(length);
        if (!(type in lengthLimits) || !/^\d+$/.test(length) || !Number.isSafeInteger(numericLength) || numericLength < 1) {
          alert("Enter a valid length for " + type + ".");
          row.querySelector('[name="length"]').focus();
          return;
        }
        if (numericLength > lengthLimits[type]) {
          alert(type + " length must not exceed " + lengthLimits[type] + ".");
          row.querySelector('[name="length"]').focus();
          return;
        }
        columnType += "(" + numericLength + ")";
      } else if (type === "VARCHAR") {
        alert("VARCHAR requires a length.");
        row.querySelector('[name="length"]').focus();
        return;
      }

      const quotedName = escapeIdentifier(name);
      let definition = quotedName + " " + columnType;
      if (key === "PRIMARY") {
        if (primaryKey) {
          alert("Only one PRIMARY key is supported.");
          return;
        }
        primaryKey = quotedName;
      }

      if (defaultEnabled) {
        const numericTypes = ["INT", "FLOAT", "DOUBLE", "DECIMAL", "YEAR"];
        const currentValues = {
          DATE: ["CURRENT_DATE", "NOW()"],
          TIME: ["CURRENT_TIME", "NOW()"],
          DATETIME: ["CURRENT_TIMESTAMP", "NOW()"],
          TIMESTAMP: ["CURRENT_TIMESTAMP", "NOW()"]
        };
        const upperDefault = defaultValue.toUpperCase();
        let defaultSQL;

        if (numericTypes.includes(type)) {
          if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(defaultValue)) {
            alert("Enter a valid numeric default for " + name + ".");
            row.querySelector('[name="default_value"]').focus();
            return;
          }
          defaultSQL = defaultValue;
        } else if ((currentValues[type] || []).includes(upperDefault)) {
          defaultSQL = upperDefault;
        } else {
          defaultSQL = "'" + defaultValue.replace(/'/g, "''") + "'";
        }
        definition += " DEFAULT " + defaultSQL;
      }

      if (autoIncrement) {
        definition += " AUTO_INCREMENT";
      }

      definitions.push(definition);
      if (key === "UNIQUE") {
        definitions.push("UNIQUE KEY " + escapeIdentifier("uq_" + (index + 1)) + " (" + quotedName + ")");
      } else if (key === "INDEX") {
        definitions.push("KEY " + escapeIdentifier("idx_" + (index + 1)) + " (" + quotedName + ")");
      } else if (key === "FULLTEXT") {
        if (type !== "VARCHAR" && type !== "TEXT") {
          alert("FULLTEXT keys require a VARCHAR or TEXT column.");
          return;
        }
        definitions.push("FULLTEXT KEY " + escapeIdentifier("ft_" + (index + 1)) + " (" + quotedName + ")");
      }
    }

    if (primaryKey) {
      definitions.push("PRIMARY KEY (" + primaryKey + ")");
    }

    const qualifiedTable = dbName
      ? escapeIdentifier(dbName) + "." + escapeIdentifier(tableNameValue)
      : escapeIdentifier(tableNameValue);
    const collation = editor.querySelector('[name="table-collation"]').value;
    if (!["utf8mb4_unicode_ci", "utf8mb4_general_ci"].includes(collation)) {
      alert("Choose a supported text encoding.");
      return;
    }
    const sql = "CREATE TABLE " + qualifiedTable + " (\n  " + definitions.join(",\n  ") +
      "\n) DEFAULT CHARACTER SET utf8mb4 COLLATE " + collation + ";";
    Api.query(sql, dbName)
      .then(async () => {
        modal.close.click();
        if (dbName && View.Tables && View.Tables.Refresh) {
          try {
            await View.Tables.Refresh(dbName, true);
          } catch (error) {
            console.error("Table was created, but the sidebar could not be refreshed:", error);
            alert("Table was created, but the sidebar could not be refreshed: " + error.message);
          }
        }
      })
      .catch(error => {
        console.error("Could not create table:", error);
        alert("Could not create table: " + error.message);
      });
  };

  tableName.focus();
  return modal;
}

Modal.EditTable = async function(dbName, tableName){
  if (!dbName || !tableName) {
    alert("Could not determine the database or table name.");
    return;
  }
  const escapeIdentifier = value => "`" + value.replace(/`/g, "``") + "`";
  let columnsResult;
  let indexesResult;

  try {
    [columnsResult, indexesResult] = await Promise.all([
      Api.query("SHOW FULL COLUMNS FROM " + escapeIdentifier(tableName), dbName),
      Api.query("SHOW INDEX FROM " + escapeIdentifier(tableName), dbName)
    ]);
  } catch (error) {
    console.error("Could not load table schema:", error);
    alert("Could not load table schema: " + error.message);
    return;
  }

  if (!Array.isArray(columnsResult.rows) || !Array.isArray(indexesResult.rows) || !columnsResult.rows.length) {
    alert("Could not read the table schema.");
    return;
  }

  const indexGroups = new Map();
  for (const index of indexesResult.rows) {
    if (!index.Key_name || !index.Column_name) {
      alert("This table has an index this editor cannot modify.");
      return;
    }
    const keyName = String(index.Key_name);
    if (!indexGroups.has(keyName)) {
      indexGroups.set(keyName, {
        name: keyName,
        columns: [],
        type: keyName === "PRIMARY"
          ? "PRIMARY"
          : (String(index.Index_type).toUpperCase() === "FULLTEXT"
            ? "FULLTEXT"
            : (Number(index.Non_unique) === 0 ? "UNIQUE" : "INDEX"))
      });
    }
    indexGroups.get(keyName).columns.push(String(index.Column_name));
  }

  const groupedIndexes = Array.from(indexGroups.values());
  if (groupedIndexes.some(index => index.columns.length !== 1)) {
    alert("Composite indexes cannot be edited with this form.");
    return;
  }
  const indexes = groupedIndexes.map(index => ({
    name: index.name,
    column: index.columns[0],
    type: index.type
  }));

  const indexByColumn = new Map();
  for (const index of indexes) {
    const columnName = index.column;
    if (indexByColumn.has(columnName)) {
      alert("Multiple indexes on one column cannot be edited with this form.");
      return;
    }
    indexByColumn.set(columnName, index);
  }

  const supportedTypes = ["INT", "VARCHAR", "TEXT", "DATE", "DATETIME", "TIMESTAMP", "TIME", "YEAR", "FLOAT", "DOUBLE", "DECIMAL"];
  const columns = [];
  for (const column of columnsResult.rows) {
    const typeMatch = String(column.Type).match(/^([a-zA-Z]+)(?:\(([^)]+)\))?/);
    const type = typeMatch ? typeMatch[1].toUpperCase() : "";
    if (!supportedTypes.includes(type)) {
      alert("The column type " + column.Type + " is not supported by this editor.");
      return;
    }

    const typeLength = typeMatch && typeMatch[2] &&
      ["INT", "VARCHAR", "FLOAT", "DOUBLE", "DECIMAL", "TIME", "DATETIME", "TIMESTAMP"].includes(type)
      ? typeMatch[2].split(",")[0].trim()
      : "";
    const index = indexByColumn.get(String(column.Field));
    const defaultEnabled = column.Default !== null && column.Default !== undefined;
    columns.push({
      name: String(column.Field),
      type,
      length: typeLength,
      rawType: String(column.Type),
      nullable: String(column.Null).toUpperCase() === "YES",
      defaultEnabled,
      defaultValue: defaultEnabled ? String(column.Default) : "",
      extra: String(column.Extra || ""),
      autoIncrement: /auto_increment/i.test(String(column.Extra || "")),
      comment: String(column.Comment || ""),
      collation: column.Collation ? String(column.Collation) : "",
      key: index ? index.type : "NONE"
    });
  }

  Modal.CreateTable(dbName, tableName, {columns, indexes});
};

const sqlQuoteIdentifier = value => "`" + String(value).replace(/`/g, "``") + "`";
const sqlQuoteString = value => "'" + String(value)
  .replace(/\\/g, "\\\\")
  .replace(/\0/g, "\\0")
  .replace(/\n/g, "\\n")
  .replace(/\r/g, "\\r")
  .replace(/\x1a/g, "\\Z")
  .replace(/'/g, "''") + "'";
const sqlQuoteValue = (value, type) => {
  if (value === null || value === undefined) return "NULL";
  const text = String(value);
  const baseTypeMatch = String(type || "").match(/^[a-zA-Z]+/);
  const baseType = baseTypeMatch ? baseTypeMatch[0] : "";
  const isNumeric = /^(tinyint|smallint|mediumint|int|integer|bigint|decimal|numeric|float|double|real|bit|year|bool|boolean)$/i.test(baseType);
  if (isNumeric) {
    if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(text)) {
      throw new Error("Enter a valid numeric value.");
    }
    return text;
  }
  return sqlQuoteString(text);
};

const loadRowMetadata = async (dbName, tableName) => {
  const escapedTable = sqlQuoteIdentifier(tableName);
  let columnsResult;
  let indexesResult;
  try {
    [columnsResult, indexesResult] = await Promise.all([
      Api.query("SHOW FULL COLUMNS FROM " + escapedTable, dbName),
      Api.query("SHOW INDEX FROM " + escapedTable, dbName)
    ]);
  } catch (error) {
    console.error("Could not load table row metadata:", error);
    alert("Could not load table row metadata: " + error.message);
    return null;
  }

  if (!Array.isArray(columnsResult.rows) || !Array.isArray(indexesResult.rows) || !columnsResult.rows.length) {
    alert("Could not read the table row metadata.");
    return null;
  }

  const primaryKeys = indexesResult.rows
    .filter(index => String(index.Key_name).toUpperCase() === "PRIMARY")
    .sort((left, right) => Number(left.Seq_in_index) - Number(right.Seq_in_index))
    .map(index => String(index.Column_name || ""));
  if (!primaryKeys.length || primaryKeys.some(name => !name)) {
    alert("Editing and deleting rows requires a primary key.");
    return null;
  }

  return {columns: columnsResult.rows, primaryKeys};
};

const buildRowWhere = (row, metadata) => metadata.primaryKeys.map(name => {
  if (!row || !Object.prototype.hasOwnProperty.call(row, name) || row[name] == null) {
    throw new Error("The query result must include primary key column " + name + ".");
  }
  const column = metadata.columns.find(item => String(item.Field) === name);
  if (!column) {
    throw new Error("Could not determine the type of primary key column " + name + ".");
  }
  return sqlQuoteIdentifier(name) + " = " + sqlQuoteValue(row[name], column.Type);
}).join(" AND ");

Modal.AddRow = async function(dbName, tableName){
  if (!dbName || !tableName) {
    alert("Could not determine the database or table name.");
    return;
  }

  const escapeIdentifier = value => "`" + value.replace(/`/g, "``") + "`";
  let schema;
  try {
    schema = await Api.query("SHOW FULL COLUMNS FROM " + escapeIdentifier(tableName), dbName);
  } catch (error) {
    console.error("Could not load table columns:", error);
    alert("Could not load table columns: " + error.message);
    return;
  }

  if (!Array.isArray(schema.rows) || !schema.rows.length) {
    alert("Could not read the table columns.");
    return;
  }

  const fields = schema.rows.map(column => {
    const name = String(column.Field);
    const type = String(column.Type || "").toLowerCase();
    const extra = String(column.Extra || "");
    const autoIncrement = /auto_increment/i.test(extra);
    const generated = /\b(?:VIRTUAL|STORED)\s+GENERATED\b|GENERATED ALWAYS AS/i.test(extra);
    const required = String(column.Null).toUpperCase() !== "YES" &&
      column.Default == null && !autoIncrement && !generated;
    return {
      name,
      type,
      required,
      autoIncrement,
      generated,
      isText: /text|blob/.test(type),
      placeholder: generated
        ? "Generated automatically"
        : (column.Default == null ? "" : "Default: " + column.Default)
    };
  });
  const editor = Renderer.render(`
<div style="display:flex;flex-direction:column;gap:.75em;height:100%;min-height:0;">
  <div data-fields style="display:grid;grid-template-columns:repeat(auto-fit,minmax(18em,1fr));gap:.75em;overflow:auto;align-content:start;">
    @@for _.fields ; index ; field
        @@if !field.autoIncrement
          <label style="display:flex;flex-direction:column;gap:.35em;">
            <span @text="{field.name + (field.required ? ' *' : '')}"></span>
            @@if field.isText
              <textarea data-field-index="{index}" placeholder="{field.placeholder}" .disabled="{field.generated}" style="width:100%;min-height:2.5em;padding:.5em;background:#1e1e1e;border:1px solid #555;border-radius:.25em;color:inherit;resize:vertical;cursor:text;"></textarea>
            @@end
            @@if !field.isText
              <input data-field-index="{index}" placeholder="{field.placeholder}" .disabled="{field.generated}" style="width:100%;min-height:2.5em;padding:.5em;background:#1e1e1e;border:1px solid #555;border-radius:.25em;color:inherit;resize:vertical;cursor:text;" />
            @@end
          </label>
        @@end
    @@end
  </div>
</div>
`)({fields});
  editor.querySelectorAll("[data-field-index]").forEach(control => {
    const field = fields[Number(control.dataset.fieldIndex)];
    field.control = control;
    control.name = field.name;
  });
  const modal = Modal({
    title: "Add row (" + tableName + ")",
    text: editor
  });

  const qualifiedTable = sqlQuoteIdentifier(dbName) + "." + sqlQuoteIdentifier(tableName);
  let submitting = false;
  modal.accept.onclick = async () => {
    if (submitting) return;
    const columnNames = [];
    const columnValues = [];
    for (const field of fields) {
      if (field.generated || field.autoIncrement) continue;
      const value = field.control.value;
      if (value === "") {
        if (field.required) {
          alert("Enter a value for " + field.name + ".");
          field.control.focus();
          return;
        }
        continue;
      }

      const baseType = field.type.split("(")[0].trim();
      const isNumeric = /^(tinyint|smallint|mediumint|int|integer|bigint|decimal|numeric|float|double|real|bit|year|bool|boolean)$/i.test(baseType);
      if (isNumeric && !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(value)) {
        alert("Enter a valid numeric value for " + field.name + ".");
        field.control.focus();
        return;
      }

      columnNames.push(sqlQuoteIdentifier(field.name));
      columnValues.push(isNumeric ? value : sqlQuoteString(value));
    }

    const sql = columnNames.length
      ? "INSERT INTO " + qualifiedTable + " (" + columnNames.join(", ") + ") VALUES (" + columnValues.join(", ") + ");"
      : "INSERT INTO " + qualifiedTable + " () VALUES ();";

    submitting = true;
    modal.accept.style.opacity = ".6";
    try {
      await Api.query(sql, dbName);
      modal.close.click();
    } catch (error) {
      console.error("Could not insert table row:", error);
      alert("Could not add row: " + error.message);
    } finally {
      submitting = false;
      modal.accept.style.opacity = "";
    }
  };
};

Modal.EditRow = async function(dbName, tableName, selectedRow, onChanged){
  if (!dbName || !tableName || !selectedRow) {
    alert("Could not determine the database, table, or selected row.");
    return;
  }

  const metadata = await loadRowMetadata(dbName, tableName);
  if (!metadata) return;

  let where;
  try {
    where = buildRowWhere(selectedRow, metadata);
  } catch (error) {
    alert("Could not identify the selected row: " + error.message);
    return;
  }

  const qualifiedTable = sqlQuoteIdentifier(dbName) + "." + sqlQuoteIdentifier(tableName);
  let result;
  try {
    result = await Api.query("SELECT * FROM " + qualifiedTable + " WHERE " + where + " LIMIT 1", dbName);
  } catch (error) {
    console.error("Could not load the selected row:", error);
    alert("Could not load the selected row: " + error.message);
    return;
  }
  if (!Array.isArray(result.rows) || !result.rows.length) {
    alert("The selected row no longer exists.");
    return;
  }

  const row = result.rows[0];
  const primaryKeys = new Set(metadata.primaryKeys);
  const fields = metadata.columns.map(column => {
    const name = String(column.Field);
    const type = String(column.Type || "");
    const extra = String(column.Extra || "");
    const generated = /\b(?:VIRTUAL|STORED)\s+GENERATED\b|GENERATED ALWAYS AS/i.test(extra);
    return {
      name,
      type,
      value: row[name] == null ? "" : String(row[name]),
      primary: primaryKeys.has(name),
      generated,
      nullable: String(column.Null).toUpperCase() === "YES",
      required: String(column.Null).toUpperCase() !== "YES" &&
        column.Default == null && !/auto_increment/i.test(extra) && !generated,
      isText: /text|blob/i.test(type)
    };
  });

  const editor = Renderer.render(`
<div style="display:flex;flex-direction:column;gap:.75em;height:100%;min-height:0;">
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(18em,1fr));gap:.75em;overflow:auto;align-content:start;">
    @@for _.fields ; index ; field
      <label style="display:flex;flex-direction:column;gap:.35em;">
        <span @text="{field.name + (field.required ? ' *' : '')}"></span>
        @@if field.isText
          <textarea data-field-index="{index}" .value="{field.value}" .readOnly="{field.primary}" .disabled="{field.generated}" style="width:100%;min-height:2.5em;padding:.5em;background:#1e1e1e;border:1px solid #555;border-radius:.25em;color:inherit;resize:vertical;cursor:text;"></textarea>
        @@end
        @@if !field.isText
          <input data-field-index="{index}" .value="{field.value}" .readOnly="{field.primary}" .disabled="{field.generated}" style="width:100%;min-height:2.5em;padding:.5em;background:#1e1e1e;border:1px solid #555;border-radius:.25em;color:inherit;resize:vertical;cursor:text;" />
        @@end
      </label>
    @@end
  </div>
</div>
`)({fields});
  editor.querySelectorAll("[data-field-index]").forEach(control => {
    const field = fields[Number(control.dataset.fieldIndex)];
    field.control = control;
    control.name = field.name;
  });

  const modal = Modal({
    title: "Edit row (" + tableName + ")",
    text: editor
  });
  let submitting = false;
  modal.accept.onclick = async () => {
    if (submitting) return;
    const assignments = [];
    for (const field of fields) {
      if (field.primary || field.generated) continue;
      const value = field.control.value;
      const originalValue = row[field.name] == null ? "" : String(row[field.name]);
      if (value === originalValue) continue;
      if (value === "") {
        if (!field.nullable) {
          alert("Enter a value for " + field.name + ".");
          field.control.focus();
          return;
        }
        assignments.push(sqlQuoteIdentifier(field.name) + " = NULL");
        continue;
      }

      try {
        assignments.push(sqlQuoteIdentifier(field.name) + " = " + sqlQuoteValue(value, field.type));
      } catch (error) {
        alert(error.message + " for " + field.name + ".");
        field.control.focus();
        return;
      }
    }

    if (!assignments.length) {
      alert("No row changes to apply.");
      return;
    }

    const sql = "UPDATE " + qualifiedTable + " SET " + assignments.join(", ") +
      " WHERE " + buildRowWhere(row, metadata) + " LIMIT 1;";
    submitting = true;
    modal.accept.style.opacity = ".6";
    try {
      await Api.query(sql, dbName);
      modal.close.click();
      if (onChanged) await onChanged();
    } catch (error) {
      console.error("Could not update table row:", error);
      alert("Could not update row: " + error.message);
    } finally {
      submitting = false;
      modal.accept.style.opacity = "";
    }
  };
};

Modal.DeleteRow = async function(dbName, tableName, row, onChanged){
  if (!dbName || !tableName || !row) {
    alert("Could not determine the database, table, or selected row.");
    return;
  }

  const metadata = await loadRowMetadata(dbName, tableName);
  if (!metadata) return;

  let where;
  try {
    where = buildRowWhere(row, metadata);
  } catch (error) {
    alert("Could not identify the selected row: " + error.message);
    return;
  }
  if (!confirm("Delete this row from " + tableName + "?")) return;

  const qualifiedTable = sqlQuoteIdentifier(dbName) + "." + sqlQuoteIdentifier(tableName);
  const sql = "DELETE FROM " + qualifiedTable + " WHERE " + where + " LIMIT 1;";
  try {
    await Api.query(sql, dbName);
    if (onChanged) await onChanged();
  } catch (error) {
    console.error("Could not delete table row:", error);
    alert("Could not delete row: " + error.message);
  }
};
  