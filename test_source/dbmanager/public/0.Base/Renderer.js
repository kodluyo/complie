/*

# (data)="Baser.path"
HTML      <div (data)="real.value"></div>
JS        Baser.set("real.value", "info")
RENDER    <div real="info"></div>

# {property}="value"
HTML      <div {container}="body"></div>
RENDER    el_xx.container = "body"

# {property}=value
HTML      <div {container}="{body}"></div>
RENDER    el_xx.container = body

# @item
HTML      <div @item='book-{id}'></div>
RENDER    Replace with item code

# @parent
HTML      <div @parent="SELECTOR"></div>
RENDER    Set parent 

*/

//@ Renderer
const Renderer = {}


//@ Renderer.parse
Renderer.parse = function(html) {
    const root = { type: "root", children: [] };
    const stack = [root];

    // Token türlerini ayırır
    const token = /<\/?[a-zA-Z][^>]*\/?>|@@end\b|\$>>[\s\S]*?<<\$|@@[^\r\n<]+|@[^\r\n<]+|\$>[^\r\n]*|[^<@$]+|[@$]/gs;    let m;

    while ((m = token.exec(html))) {
        const str = m[0];


        // Çok satırlı JavaScript kodu ($>> ... <<$)
        if (str.startsWith("$>>")) {
            const code = str.slice(3, -3).trim();
            stack.at(-1).children.push({
                type: "code",
                multiline: true,
                value: code
            });
            continue;
        }

        // Tek satırlı JavaScript kodu ($>)
        if (str.startsWith("$>")) {
            stack.at(-1).children.push({
                type: "code",
                multiline: false,
                value: str.substring(2).trim()
            });
            continue;
        }

        // Metin
        if (!str.startsWith("<") && !str.startsWith("@")) {
            if (str.trim()) {
                stack.at(-1).children.push({
                    type: "text",
                    value: str
                });
            }
            continue;
        }

        // Blok komutunun sonu
        if (str === "@@end") {
            if (stack.length > 1) stack.pop();
            continue;
        }

        // Blok komutu
        if (str.startsWith("@@")) {
            const body = str.slice(2).trim();
            if (!body) continue;

            let i = 0;
            while (i < body.length && /[a-zA-Z0-9_.\-$]/.test(body[i])) i++;
            if (i === 0) continue;

            const node = {
                type: "block",
                name: body.slice(0, i),
                args: body.slice(i).trim(),
                children: []
            };

            stack.at(-1).children.push(node);
            stack.push(node);
            continue;
        }

        // Inline komut veya özellik
        if (str.startsWith("@")) {
            const body = str.slice(1);
            let i = 0;

            while (i < body.length && /[a-zA-Z0-9_.\-$]/.test(body[i])) i++;
            if (i === 0) continue;

            const name = body.slice(0, i);
            let j = i;

            while (j < body.length && /\s/.test(body[j])) j++;

            // @foo = bar
            if (body[j] === "=") {
                stack.at(-1).attributes ??= {};
                stack.at(-1).attributes[name] = body.slice(j + 1).trim();
                continue;
            }

            // @append(...)
            stack.at(-1).children.push({
                type: "command",
                name,
                args: body.slice(i).trim()
            });
            continue;
        }

        // HTML kapanış etiketi
        if (str.startsWith("</")) {
            if (stack.length > 1) stack.pop();
            continue;
        }

        // HTML açılış etiketi
        if (str.startsWith("<")) {
            const selfClosing = str.endsWith("/>");
            const tag = str.match(/^<([^\s/>]+)/);
            if (!tag) continue;

            const node = {
                type: "element",
                name: tag[1],
                attributes: {},
                properties: {},
                variables: {},
                children: []
            };

            // HTML özelliklerini ayrıştırır
            const attrReg = /(\([^)]+\)|\{[^}]+\}|\.[a-zA-Z0-9_-]+|[:#@a-zA-Z0-9_-]+)(?:=(?:"([^"]*)"|'([^']*)'))?/g;
            let a;

            while ((a = attrReg.exec(str))) {
                const key = a[1];
                if (key === node.name) continue;

                const value = a[2] ?? a[3] ?? "";

                node.attributes[key] = value;
                
                /*
                // (foo)="bar"
                if (key.startsWith("(") && key.endsWith(")")) {
                    node.variables[key.slice(1, -1)] = value;
                // {foo}="bar"
                } else if (key.startsWith("{") && key.endsWith("}")) {
                    node.properties[key.slice(1, -1)] = value;
                // Normal HTML özelliği
                } else {
                    node.attributes[key] = value;
                }
                */
            }

            stack.at(-1).children.push(node);
            if (!selfClosing) stack.push(node);
        }
    }

    return root;
};


//@ Renderer.complie
Renderer.complie = function (tree) {
    let id = 0;
    let declarations = [];
    function compile(node, parent = null, scope = {}){
        // ROOT
        if (node.type == "root") {
            let roots = [];
            node.children.forEach(child => {
                const r = compile(child);
                if (r) roots.push(r);
            });
            return roots;
        }
        // CODE
        if (node.type == "code") {
            let code = node.value;
            if (parent) { code = code.replace(/#that/g, parent).replace(/#parent/g, parent) }
            declarations.push(code + ";");
            return null;
        }
        // TEXT
        if (node.type == "text") {
            const name = "t_" + (id++);
            declarations.push( `var ${name}=document.createTextNode(${Renderer.variable(node.value)});` );
            if (parent) declarations.push(`${parent}.appendChild(${name});`);            return name;
        }
        // ELEMENT
        if (node.type == "element") {
            const name = "el_" + (id++);
            declarations.push(`var ${name}=document.createElement("${node.name}");`);
            // attributes
            Object.entries(node.attributes).forEach(([k, v]) => {
                for ( let onAttribute of Renderer._onAttribute ){
                    let mat = onAttribute(node,k,name)
                    if(mat) return declarations.push(mat)
                }
                if( k.startsWith(".") ){
                    //declarations.push(`${name}.${k.substring(1)}=${Renderer.variable(v)};`);
                }else if (k == "@html") {
                    declarations.push(`${name}.innerHTML=${Renderer.variable(v)};`);
                }else if (k.startsWith("@") || (k.startsWith("(") && k.endsWith(")"))) {
                    // plugin
                }else {
                    declarations.push(`${name}.setAttribute("${k}",${Renderer.variable(v)});`);
                }
            });
            // children
            node.children.forEach(child => { compile(child, name); });
            //{properties}
            Object.entries(node.properties).forEach(([key, value]) => {
                //declarations.push(`//;{${key}}=${value};\n`);
                declarations.push(`${name}.${key} = ${Renderer.variable(value)};`);
            });

            // plugins
            Renderer._onElement.forEach(fn => {
                const code = fn(node,name,scope);
                if (code) declarations.push(code);
            });
            if (parent && !("@parent" in node.attributes)) declarations.push(`${parent}.appendChild(${name});`);
            return name;
        }
        // COMMAND
        //! TEST
        if (node.type == "command" || node.type=="block") {
            for ( let onCommand of Renderer._onCommand ){
                let mat = onCommand(node,parent)
                if(mat) return declarations.push(mat)
            }
            // FOR
            if (node.name == "for") {
                const p = node.args.split(";");
                const source = p[0];
                const key = (p[1] || "key").trim();
                const val = (p[2] || "val").trim();
                declarations.push(`for(const [${key},${val}] of Object.entries(${source})){`);
                const argsScope = { ...scope, [key]: key, [val]: val };
                node.children.forEach(child => { compile(child, parent, argsScope); });
                declarations.push("}");
            }
            // IF
            else if (node.name == "if") {
                declarations.push( `if(${node.args}){`);
                node.children.forEach(child => { compile(child, parent); });
                declarations.push("}");
            }
            // RENDERER DEFINE
            else if(node.name=="renderer") {

                let fname = node.args;
                let params = node.next.split(",").map(x=>x.trim()).filter(Boolean);
                let target = fname;
                declarations.push(`${target}=function(${params.join(",")}){`);
                node.children.forEach(child=>{compile(child,"__root")});
                declarations.push("};");
                return null;
            }
            return null;
        }
    }
    const roots = compile(tree,null,{});
    return `
${declarations.join("\n")}
return ${roots[0] || "null"};
`;
}


//@ Renderer.fn
Renderer.fn = function (code) {
    if (typeof code !== "string") {
        throw new TypeError("Renderer.fn(code) expects a string.");
    }
    return new Function("_","__", `
"use strict";
${code}
    `);
};



//@ Renderer.render
Renderer.render = function (template) {
    const tree = Renderer.parse(template);
    //console.log(tree)
    const code = Renderer.complie(tree);
    //console.log(code)
    return Renderer.fn(code);
};


//@ Renderer.variable
Renderer.variable = function (text) {
    text = String(text);

    // Sadece tek bir expression ise direkt kullan
    const only = text.match(/^\{([^{}]+)\}$/);
    if (only) {
        return "(" + only[1].trim() + ")";
    }

    // Normal template string
    return "`" + text.replace(/\{([^{}]+)\}/g, (_, expr) => {
        return "${(" + expr.trim() + ")}";
    }).split("`").join("\\`") + "`";
};


//@ Renderer.expression
Renderer.expression = function (text) {
    text = String(text);

    // Sadece tek bir expression ise direkt kullan
    const only = text.match(/^\{([^{}]+)\}$/);
    if (only) {
        return "(" + only[1].trim() + ")";
    }

    // Normal template expression
    return text.replace(/\{([^{}]+)\}/g, (_, expr) => {
        return "${(" + expr.trim() + ")}";
    });
};

//@ Renderer.onElement
Renderer._onElement = []
Renderer.onElement = function(fn){
  Renderer._onElement.push(fn)
}


//@ Renderer.onAttribute
Renderer._onAttribute = []
Renderer.onAttribute = function(fn){
    Renderer._onAttribute.push(fn)
}

//@ Renderer.onAttribute
Renderer._onCommand = []
Renderer.onCommand = function(fn){
    Renderer._onCommand.push(fn)
}