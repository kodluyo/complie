//@ Extender

Object.defineProperty(Element.prototype, "container", {
    "get":function(){ return this.parentElement },
    "set":function(v){ v.append(this) }
})


// .innerHTML="TEST"
Renderer.onAttribute(function(node,attr,name){
    if(attr.startsWith(".")){
        return name+""+attr+"="+Renderer.variable(node.attributes[attr])
    }
})



Renderer.onCommand(function(node, parent){
    if(node.name=="append"){
        return parent+".append("+node.args+")"
    }
})

//!  loop
Renderer.onCommand(function(node, parent){
    if(node.name=="loop"){
        
    }
})


Renderer.onAttribute(function(node,attr,name){
    if(attr.startsWith("{") && attr.endsWith("}")){
        //debugger
        //!! Will Write
    }
})

//(variables)
Renderer.onAttribute(function(node,attr,name){
    if(attr.startsWith("(") && attr.endsWith(")")){
        const key = attr.substr(1,attr.length-2)
        let value = node.attributes[attr]
        code  = ""
        code += `${name}.setAttribute("${key}",Baser.get(${Renderer.variable(value)}));

Baser.on(${Renderer.variable(value)}, (s,v,o,p)=>{
`
if(key=="text"){
    code += `  ${name}.textContent = v;`
}else if(key=="html"){
    code += `  ${name}.innerHTML = v;`
}else{
    code += `  ${name}.setAttribute("${key}", v);`
}
code += `
    return ${name}.isConnected;
});
`;  

        return code
    }
})





// {variables}="el.textContent=v"
Renderer.onAttribute(function(node,attr,name){

    if(attr.startsWith("{") && attr.endsWith("}")){
        const key = attr.substr(1,attr.length-2)
        let value = node.attributes[attr]
        code  = "";
        code += `;(function(el){let v=Baser.get('${key.trim()}');${value}})(${name});`
        code += `Baser.on('${key.trim()}', (s,v,o,p)=>{ const el=${name};${value}; ${name}.isConnected;});`
        return code
    }
})



/**
    <div @parent="body">
        <h1>Hello World!</h1>
        <p>Bu yukarıdaki div elementi direk body içine eklenir.</p>
    </div>

    <div @parent="body" @key="KOD-{_}">
        <h1>Hello World!</h1>
        <p>Bu yukarıdaki div elementi KOD-{_} varsa yenisiyle değiştirilir, yoksa eklenir.</p>
    </div>
*/
// @parent , @key
Renderer.onAttribute(function(node,attr,name){
    let code=""
    // @parent="X" @key="Y"
    if ("@parent" == attr) {
        const parent = Renderer.variable(node.attributes["@parent"]);
        if ("@key" in node.attributes) {
            const item = Renderer.variable(node.attributes["@key"]);
            code += `
{
    const _parent = document.querySelector(${parent});
    const _elcode = ${item};
    ${name}["@@key"] = _elcode;
    if(_parent){
        const _replace = Array.from(_parent.children).find(e => e["@@key"] == _elcode);
        if(_replace){
            //debugger
            _replace.replaceWith(${name});
        }else{
            _parent.appendChild(${name});
        }
    }
}
`;
        // @parent="X"
        } else {
            code += `
{
    const _parent = document.querySelector(${parent});
    if(_parent) _parent.appendChild(${name});
}
`;
        }
    }
    return code
})



// @in
Renderer.onAttribute(function(node, attr, name) {
    let code = "";
    // @in="X"
    if ("@in" == attr) {
        const target = Renderer.variable(node.attributes["@in"]);
        code += `
{
    const _target = document.querySelector(${target});
    if (_target) {
        _target.innerHTML = "";
        _target.appendChild(${name});
    }
}
`;
    }
    return code;
});



// @name
Renderer.onAttribute(function(node, attr, name) {
    let code = "";
    // @in="X"
    if ("@name" == attr) {
        const target = Renderer.expression(node.attributes["@name"]);
        code += `${target}=${name}`;
    }
    return code;
});



// @text="{data.x}"
Renderer.onAttribute(function(node,attr,name){
    if ("@text" == attr) {
        return `${name}.textContent = ` + Renderer.expression(node.attributes["@text"])
    }
})

// @html="{data.htmlContent}"
Renderer.onAttribute(function(node, attr, name) {
    if ("@html" == attr) {
        return `${name}.innerHTML = ` + Renderer.expression(node.attributes["@html"])
    }
})

// @this="{View.Developer.Console}"
Renderer.onAttribute(function(node,attr,name){
    if ("@this" == attr) {
        const _this = Renderer.expression(node.attributes["@this"]);
        return `${_this} = ${name};`;
    }
})








// @tab , @key
Renderer.onAttribute(function(node, attr, name) {
    let code = "";
    
    // Eğer etiket @tab ise çalıştırıyoruz
    if ("@tab" == attr) {
        const tabParent = Renderer.variable(node.attributes["@tab"]);
        
        // @key varsa, tab / cache ve display:none mekanizmasını çalıştır
        if ("@key" in node.attributes) {
            const itemKey = Renderer.variable(node.attributes["@key"]);
            
            code += `
{
    const _parent = document.querySelector(${tabParent});
    const _elcode = ${itemKey};
    
    if (_parent) {
        if (!_parent["@@tab"]) {
            _parent["@@tab"] = {};
        }
        
        // 1. Parent nesnenin çocukları üzerinde döngü kurarak hepsini gizle (display: none yap)
        Array.from(_parent.children).forEach(child => {
            if(child["@@key"]==undefined){
                child.remove();
            }else{
                child.style.display = "none";
            }
        });

        // 2. Bu key'e ait eleman daha önce oluşturulmuş mu?
        if (_parent["@@tab"][_elcode]) {
            // Bellekte var, yeniden oluşturma! Sadece display'ini aç ve parent'a ekle (varsa yerini tazeçe).
            const _existingEl = _parent["@@tab"][_elcode];
            _existingEl.style.display = null; // Veya "block" / orijinal stilini koruması için boş bırakıyoruz
            if(_existingEl.parent()!=_parent){
                _parent.append(_existingEl)
            }
        } else {
            // İlk kez oluşturuluyor: elemanı derle, belleğe kaydet, display'ini aktif et ve ekle
            const _newEl = ${name};
            _newEl["@@key"] = _elcode;
            _newEl.style.display = ""; 
            _parent["@@tab"][_elcode] = _newEl;
            _parent.appendChild(_newEl);
        }
    }
}
`;
        } else {
            // @key yoksa: Eskisi gibi içeriği tamamen temizle (empty) ve yenisini ekle
            code += `
{
    const _parent = document.querySelector(${tabParent});
    if (_parent){
        
        // 1. Parent nesnenin çocukları üzerinde döngü kurarak hepsini gizle (display: none yap)
        Array.from(_parent.children).forEach(child => {
            if(child["@@key"]==undefined){
                child.remove();
            }else{
                child.style.display = "none";
            }
        });

        _parent.appendChild(${name});
    }
}
`;
        }
    }
    return code;
});