/*

Baser Dökümantasyonu

Baser.Data = {}


Baser.def("user.id", 1) 
// Eğerki  Baser.DATA.user yoksa oluştur
// Baser.DATA.user.id değerini 1 yap,
 

Baser.set("user.id", 1) 
// Baser.DATA.user.id değerini 1 yap,


Baser.get("user.id", 0) değerini oku -> 1 değer yoksa yanındaki parametreyi ver
Baser.get("user.id") değerini oku -> {id:1}


Baser.del("user") -> user'i sil

Baser.set("users.1.id","1")
Baser.set("users.2.id","2")
Baser.list("users/*")     -> [{id:1},{id:2}]
Baser.list("users.*.id")  -> [1,2]


Baser.on("path",function(source,value,old,params){

})
Olabildiğince bütün callbacklerin dönüş değerleri
s source, v value, o oldValue, p Parameters

Baser.set("user", {name: "Hasan", ...}) şeklinde atandıktan sonrasında,
Baser.on("user.name",(s,v,o,p)) de tetiklenmeli


Baser.on("users.1")    -> users.1 doğrudan değiştiği yada oluşturulduğu zaman
Baser.on("users.*")    -> herhangi bir users.* değiştiği zaman yada oluşturulduğu zaman
Baser.on("users.*.id") -> herhangi bir id değeri değiştiği zaman tetiklen
Baser.on("users.+")    -> herhangi bir değer ekleendiği zaman, buradaki users liste de olabilir, object te olabilir
Baser.on("users.-")    -> bir değer silindiği zaman, buradaki users listee de olabilir object te olabilir
Baser.on("users.1.id")    -> users.1 doğrudan değiştiği yada oluşturulduğu zaman da içindeki id değeri oluştuğu için bunu da değişti olarak bildir

Baser.ondel("users.15") -> users.15 silindiği zaman


Baser.when("users",{
  New: ilk değer atandığı zaman yada değer varsa ilk kez çalıştır
  Set: Değeri değiştiği zaman, yada ilk değeri atandığı zaman
  List: ilk değer atandığı zaman yada değer varsa ilk kez çalıştır çocuk değerlerini okut
  Del: silindiği zaman
  Insert: içine yeni eleman eklendiği zaman
  Remove: içinden eleman silindiği zaman
  Clear: içindeki elemanlar tamamen boşaldığı zaman
})



Baser.listen("path.foo",{
    Get: Dinlenen yolda değer olsun veya olmasın, ilk başlangıç anında mevcut durumu hemen bildirir.
    Def: Değer ilk anda veya sonradan tanımlandığında (yani null/undefined değilken) çalışır.
    Del: Daha önceden var olan bir değer silindiğinde veya null/undefined yapılarak uçurulduğunda çalışır.
    Set: İlk kurulum geçildikten sonra, değer her değiştirildiğinde çalışır.
    Push: Dinlenen liste veya objeye yeni bir eleman eklendiğinde çalışır.
    Pop: Dinlenen liste veya objeden bir eleman çıkarıldığında/silindiğinde çalışır.
    Insert: İlk anda içindeki mevcut elemanları tek tek raporlar ve sonradan eklenecek yeni elemanlar için de çalışmaya devam eder.
    Clear: Liste veya obje tamamen silindiğinde ya da içindeki tüm elemanlar tamamen boşaltıldığında çalışır.
    Value: İlk anda veri tanımlı ve null/undefined değilse çalışır; sonrasındaki değişikliklerde de değer null/undefined olmadığı sürece tetiklenmeye devam eder.
    Null: İlk anda veri tanımsız (undefined) veya null ise çalışır; sonrasındaki değişikliklerde de değer null/tanımsız hale gelirse (örneğin üst yol null yapıldığında veya silindiğinde) tetiklenir.
})




*/

/*
class BaserClass {
    constructor() {
        this.Data = {};
        this.listeners = new Map(); // path -> Set of callbacks
    }

    _parsePath(path) {
        if (!path || path === "") return [];
        return path.split(".");
    }

    _traverse(obj, parts, create = false) {
        let curr = obj;
        for (let i = 0; i < parts.length; i++) {
            let part = parts[i];
            if (curr[part] === undefined) {
                if (!create) return undefined;
                curr[part] = {};
            }
            curr = curr[part];
        }
        return curr;
    }

    _clone(val) {
        if (val === null || typeof val !== "object") return val;
        return JSON.parse(JSON.stringify(val));
    }

    def(path, defaultValue) {
        const parts = this._parsePath(path);
        const lastKey = parts.pop();
        let parent = this._traverse(this.Data, parts, true);
        
        if (parent[lastKey] === undefined) {
            parent[lastKey] = this._clone(defaultValue);
            this._triggerChange(path, parent[lastKey], undefined, { type: "insert" });
        }
        return parent[lastKey];
    }

    set(path, value) {
        const parts = this._parsePath(path);
        const lastKey = parts.pop();
        let parent = this._traverse(this.Data, parts, true);

        const oldValue = this._clone(parent[lastKey]);
        const newValue = this._clone(value);
        const isNew = parent[lastKey] === undefined;
        const type = isNew ? "insert" : "set";

        parent[lastKey] = newValue;

        // Olay tetikleyicisi
        this._triggerChange(path, newValue, oldValue, { type });

        // Eğer yeni eklenen veya set edilen bir nesne ise alt yolları da tetikle
        if (newValue !== null && typeof newValue === "object") {
            this._recursiveTrigger(path, newValue);
        }

        return newValue;
    }

    _recursiveTrigger(basePath, obj) {
        for (let key in obj) {
            if (Object.prototype.hasOwnProperty.call(obj, key)) {
                const subPath = `${basePath}.${key}`;
                this._triggerChange(subPath, obj[key], undefined, { type: "set" });
                if (obj[key] !== null && typeof obj[key] === "object") {
                    this._recursiveTrigger(subPath, obj[key]);
                }
            }
        }
    }

    get(path, defaultValue) {
        if (!path) return this._clone(this.Data);
        const parts = this._parsePath(path);
        let result = this._traverse(this.Data, parts, false);
        if (result === undefined && defaultValue !== undefined) {
            return defaultValue;
        }
        return this._clone(result);
    }

    del(path) {
        const parts = this._parsePath(path);
        const lastKey = parts.pop();
        let parent = parts.length === 0 ? this.Data : this._traverse(this.Data, parts, false);
        
        if (parent && parent[lastKey] !== undefined) {
            const oldValue = parent[lastKey];
            delete parent[lastKey];
            this._triggerDel(path, oldValue);
        }
    }

    list(pattern) {
        const parts = this._parsePath(pattern);
        let results = [];

        function search(currObj, partIndex) {
            if (!currObj || typeof currObj !== "object") return;
            let currentPart = parts[partIndex];

            if (currentPart === undefined) {
                results.push(currObj);
                return;
            }

            if (currentPart === "*" || currentPart === "+") {
                for (let key in currObj) {
                    search(currObj[key], partIndex + 1);
                }
            } else {
                if (currObj[currentPart] !== undefined) {
                    search(currObj[currentPart], partIndex + 1);
                }
            }
        }

        search(this.Data, 0);
        return this._clone(results);
    }

    on(pattern, callback) {
        if (!this.listeners.has(pattern)) {
            this.listeners.set(pattern, new Set());
        }
        this.listeners.get(pattern).add(callback);
    }

    ondel(pattern, callback) {
        this.on(pattern + ":del", callback);
    }

    when(path, handlers) {
        const currentVal = this.get(path);
        
        // Eğer veri başlangıçta varsa New ve List tetiklenmeli
        if (currentVal !== undefined) {
            if (handlers.New) handlers.New(currentVal, path);
            if (handlers.Set) handlers.Set(currentVal, undefined, path);
            if (handlers.List && typeof currentVal === "object") {
                Object.values(currentVal).forEach(val => handlers.List(val));
            }
        }

        // Eğer veri henüz yoksa, ilk defa atandığında (insert veya set) New tetiklensin
        let isInitial = (currentVal === undefined);

        this.on(path, (source, value, old, params) => {
            if (isInitial && handlers.New) {
                isInitial = false;
                handlers.New(value, source);
            }
            if ((params.type === "set" || params.type === "insert") && handlers.Set) {
                handlers.Set(value, old, source);
            }
            if (params.type === "insert" && handlers.Insert) {
                handlers.Insert(value, source);
            }
        });

        // Parent veya doğrudan silinme durumu
        const handleDel = (source, old) => {
            if (handlers.Del) handlers.Del(old, source);
            // Eğer kök yol tamamen silindiyse Clear tetiklenir
            if (source === path && handlers.Clear) {
                handlers.Clear(source);
            }
        };

        this.on(path, (source, value, old, params) => {
            if (params.type === "del") {
                handleDel(source, old);
            }
        });
        this.on(path + ":del", handleDel);
    }

    _triggerChange(changedPath, value, oldValue, params) {
        // Doğrudan yollar ve wildcart desenleri için tetikle
        this.listeners.forEach((callbacks, pattern) => {
            if (this._matchPattern(pattern, changedPath)) {
                callbacks.forEach(cb => cb(changedPath, value, oldValue, params));
            }
        });

        // '+' (ekleme) ve '-' (silme) dinamik olayları için tetikleme
        if (params.type === "insert") {
            const lastDotIndex = changedPath.lastIndexOf(".");
            if (lastDotIndex !== -1) {
                const parentPath = changedPath.substring(0, lastDotIndex);
                const plusPattern = parentPath + ".+";
                const callbacks = this.listeners.get(plusPattern);
                if (callbacks) {
                    callbacks.forEach(cb => cb(changedPath, value, oldValue, params));
                }
            }
        }
    }

    _triggerDel(deletedPath, oldValue) {
        const params = { type: "del" };
        this.listeners.forEach((callbacks, pattern) => {
            if (pattern === deletedPath || pattern === deletedPath + ":del" || this._matchPattern(pattern, deletedPath)) {
                callbacks.forEach(cb => cb(deletedPath, undefined, oldValue, params));
            }
        });
        
        // Ebeveyn silinmelerinde '-' (silme) olayını tetikle
        const lastDotIndex = deletedPath.lastIndexOf(".");
        if (lastDotIndex !== -1) {
            const parentPath = deletedPath.substring(0, lastDotIndex);
            const minusPattern = parentPath + ".-";
            const minusCallbacks = this.listeners.get(minusPattern);
            if (minusCallbacks) {
                minusCallbacks.forEach(cb => cb(deletedPath, undefined, oldValue, params));
            }
        }

        const delCallbacks = this.listeners.get(deletedPath + ":del");
        if (delCallbacks) {
            delCallbacks.forEach(cb => cb(deletedPath, undefined, oldValue, params));
        }
    }

    _matchPattern(pattern, path) {
        const pParts = pattern.split(".");
        const tParts = path.split(".");

        if (pParts.length !== tParts.length && !pattern.includes("*") && !pattern.includes("+")) {
            return pattern === path;
        }

        for (let i = 0; i < pParts.length; i++) {
            let p = pParts[i];
            let t = tParts[i];

            if (p === "*") continue;
            if (p === "+" && t !== undefined) continue;
            if (p !== t) return false;
        }
        return true;
    }
}

const Baser = new BaserClass();
*/





class BaserClass {
    constructor() {
        this.Data = {};
        this.listeners = new Map(); // path -> Set of callbacks
    }

    _parsePath(path) {
        if (!path || path === "") return [];
        return path.split(".");
    }

    _traverse(obj, parts, create = false) {
        let curr = obj;
        for (let i = 0; i < parts.length; i++) {
            let part = parts[i];
            if (curr[part] === undefined) {
                if (!create) return undefined;
                curr[part] = {};
            }
            curr = curr[part];
        }
        return curr;
    }

    _clone(val) {
        if (val === null || typeof val !== "object") return val;
        return JSON.parse(JSON.stringify(val));
    }

    // Üst nesneler null/undefined ise alt path de null kabul edilir
    _getEffectiveValue(path) {
        const parts = this._parsePath(path);
        let curr = this.Data;
        for (let i = 0; i < parts.length; i++) {
            if (curr === null || curr === undefined || typeof curr !== "object") {
                return undefined;
            }
            curr = curr[parts[i]];
        }
        return this._clone(curr);
    }

    def(path, defaultValue) {
        const parts = this._parsePath(path);
        const lastKey = parts.pop();
        let parent = this._traverse(this.Data, parts, true);
        
        if (parent[lastKey] === undefined) {
            parent[lastKey] = this._clone(defaultValue);
            this._triggerChange(path, parent[lastKey], undefined, { type: "insert" });
        }
        return parent[lastKey];
    }

    set(path, value) {
        const parts = this._parsePath(path);
        const lastKey = parts.pop();
        let parent = this._traverse(this.Data, parts, true);

        const oldValue = this._clone(parent[lastKey]);
        const newValue = this._clone(value);
        const isNew = parent[lastKey] === undefined;
        const type = isNew ? "insert" : "set";

        let isPush = false;
        let isPop = false;
        let diffItem = undefined;

        if (!isNew && oldValue !== null && typeof oldValue === "object" && newValue !== null && typeof newValue === "object") {
            const oldKeys = Object.keys(oldValue);
            const newKeys = Object.keys(newValue);
            if (newKeys.length > oldKeys.length) {
                isPush = true;
                const addedKey = newKeys.find(k => !oldKeys.includes(k));
                diffItem = newValue[addedKey];
            } else if (newKeys.length < oldKeys.length) {
                isPop = true;
                const removedKey = oldKeys.find(k => !newKeys.includes(k));
                diffItem = oldValue[removedKey];
            }
        }

        parent[lastKey] = newValue;

        this._triggerChange(path, newValue, oldValue, { type, isPush, isPop, diffItem });

        if (newValue !== null && typeof newValue === "object") {
            this._recursiveTrigger(path, newValue);
        }

        return newValue;
    }

    _recursiveTrigger(basePath, obj) {
        for (let key in obj) {
            if (Object.prototype.hasOwnProperty.call(obj, key)) {
                const subPath = `${basePath}.${key}`;
                this._triggerChange(subPath, obj[key], undefined, { type: "set" });
                if (obj[key] !== null && typeof obj[key] === "object") {
                    this._recursiveTrigger(subPath, obj[key]);
                }
            }
        }
    }

    get(path, defaultValue) {
        if (!path) return this._clone(this.Data);
        let result = this._getEffectiveValue(path);
        if (result === undefined && defaultValue !== undefined) {
            return defaultValue;
        }
        return result;
    }

    del(path) {
        const parts = this._parsePath(path);
        const lastKey = parts.pop();
        let parent = parts.length === 0 ? this.Data : this._traverse(this.Data, parts, false);
        
        if (parent && parent[lastKey] !== undefined) {
            const oldValue = parent[lastKey];
            delete parent[lastKey];
            this._triggerDel(path, oldValue);
        }
    }

    list(pattern) {
        const parts = this._parsePath(pattern);
        let results = [];

        function search(currObj, partIndex) {
            if (!currObj || typeof currObj !== "object") return;
            let currentPart = parts[partIndex];

            if (currentPart === undefined) {
                results.push(currObj);
                return;
            }

            if (currentPart === "*" || currentPart === "+") {
                for (let key in currObj) {
                    search(currObj[key], partIndex + 1);
                }
            } else {
                if (currObj[currentPart] !== undefined) {
                    search(currObj[currentPart], partIndex + 1);
                }
            }
        }

        search(this.Data, 0);
        return this._clone(results);
    }

    on(pattern, callback) {
        if (!this.listeners.has(pattern)) {
            this.listeners.set(pattern, new Set());
        }
        this.listeners.get(pattern).add(callback);
    }

    ondel(pattern, callback) {
        this.on(pattern + ":del", callback);
    }

    when(path, handlers) {
        const currentVal = this.get(path);
        
        if (currentVal !== undefined) {
            if (handlers.New) handlers.New(currentVal, path);
            if (handlers.Set) handlers.Set(currentVal, undefined, path);
            if (handlers.List && typeof currentVal === "object") {
                Object.values(currentVal).forEach(val => handlers.List(val));
            }
        }

        let isInitial = (currentVal === undefined);

        this.on(path, (source, value, old, params) => {
            if (isInitial && handlers.New) {
                isInitial = false;
                handlers.New(value, source);
            }
            if ((params.type === "set" || params.type === "insert") && handlers.Set) {
                handlers.Set(value, old, source);
            }
            if (params.type === "insert" && handlers.Insert) {
                handlers.Insert(value, source);
            }
        });

        const handleDel = (source, old) => {
            if (handlers.Del) handlers.Del(old, source);
            if (source === path && handlers.Clear) {
                handlers.Clear(source);
            }
        };

        this.on(path, (source, value, old, params) => {
            if (params.type === "del") {
                handleDel(source, old);
            }
        });
        this.on(path + ":del", handleDel);
    }

    listen(path, options) {
        const initialVal = this._getEffectiveValue(path);
        const isNullOrUndef = (val) => val === undefined || val === null;

        // 1. Get: Ne olursa olsun ilk değeri bildirir
        if (options.Get) {
            options.Get(initialVal, path);
        }

        // 2. Def: Değer null/undefined değilse ilk durumda bildir
        if (options.Def && !isNullOrUndef(initialVal)) {
            options.Def(initialVal, path);
        }

        // 3. Del: Değer yoksa (undefined/null) ilk durumda bildir
        if (options.Del && isNullOrUndef(initialVal)) {
            options.Del(initialVal, path);
        }

        // 9. Value: İlk anda null/undefined değilse bildir
        if (options.Value && !isNullOrUndef(initialVal)) {
            options.Value(initialVal, path);
        }

        // 10. Null: İlk anda null/undefined ise bildir
        if (options.Null && isNullOrUndef(initialVal)) {
            options.Null(initialVal, path);
        }

        // 7. Insert: İlk anda içinde eleman varsa tek tek tetikle
        if (options.Insert && !isNullOrUndef(initialVal) && typeof initialVal === "object") {
            Object.values(initialVal).forEach(item => {
                options.Insert(item, path);
            });
        }

        // 8. Clear: İlk anda boşsa bildir
        if (options.Clear && (isNullOrUndef(initialVal) || (typeof initialVal === "object" && Object.keys(initialVal).length === 0))) {
            options.Clear(path);
        }

        // Değişimleri Dinle
        this.on(path, (source, value, old, params) => {
            const currentEffectiveVal = this._getEffectiveValue(path);

            // Set: Kurulumdan sonra değer ne olursa olsun çalışır
            if (options.Set && params.type === "set") {
                options.Set(value, old, source);
            }

            // Def: Değer sonradan tanımlandığında
            if (options.Def && isNullOrUndef(old) && !isNullOrUndef(currentEffectiveVal)) {
                options.Def(currentEffectiveVal, source);
            }

            // Del: Değeri vardı ama silindi/null yapıldı
            if (options.Del && !isNullOrUndef(old) && isNullOrUndef(currentEffectiveVal)) {
                options.Del(old, source);
            }

            // Value: Değişiklik sonrasında null/undefined değil ise tetikle
            if (options.Value && !isNullOrUndef(currentEffectiveVal)) {
                options.Value(currentEffectiveVal, source);
            }

            // Null: Değişiklik sonrasında null/undefined ise tetikle
            if (options.Null && isNullOrUndef(currentEffectiveVal)) {
                options.Null(currentEffectiveVal, source);
            }

            // Push: İçine eleman eklendiğinde
            if (options.Push && params.isPush) {
                options.Push(params.diffItem, source);
            }

            // Pop: İçinden eleman çıkarıldığında
            if (options.Pop && params.isPop) {
                options.Pop(params.diffItem, source);
            }

            // Insert: Sonradan yeni bir eleman eklendiğinde
            if (options.Insert && params.type === "insert" && source !== path) {
                options.Insert(value, source);
            }

            // Clear: Liste del olmuşsa ya da içindeki elemanlar tamamen boşalmışsa
            if (options.Clear) {
                if (params.type === "del" || (!isNullOrUndef(currentEffectiveVal) && typeof currentEffectiveVal === "object" && Object.keys(currentEffectiveVal).length === 0)) {
                    options.Clear(source);
                }
            }
        });

        // Doğrudan del eventleri için
        this.ondel(path, (source, value, old) => {
            const currentEffectiveVal = this._getEffectiveValue(path);
            if (options.Del) options.Del(old, source);
            if (options.Null && isNullOrUndef(currentEffectiveVal)) options.Null(currentEffectiveVal, source);
            if (options.Clear) options.Clear(source);
        });
    }

    _triggerChange(changedPath, value, oldValue, params) {
        this.listeners.forEach((callbacks, pattern) => {
            if (this._matchPattern(pattern, changedPath)) {
                callbacks.forEach(cb => cb(changedPath, value, oldValue, params));
            }
        });

        if (params.type === "insert") {
            const lastDotIndex = changedPath.lastIndexOf(".");
            if (lastDotIndex !== -1) {
                const parentPath = changedPath.substring(0, lastDotIndex);
                const plusPattern = parentPath + ".+";
                const callbacks = this.listeners.get(plusPattern);
                if (callbacks) {
                    callbacks.forEach(cb => cb(changedPath, value, oldValue, params));
                }
            }
        }
    }

    _triggerDel(deletedPath, oldValue) {
        const params = { type: "del" };
        this.listeners.forEach((callbacks, pattern) => {
            if (pattern === deletedPath || pattern === deletedPath + ":del" || this._matchPattern(pattern, deletedPath)) {
                callbacks.forEach(cb => cb(deletedPath, undefined, oldValue, params));
            }
        });
        
        const lastDotIndex = deletedPath.lastIndexOf(".");
        if (lastDotIndex !== -1) {
            const parentPath = deletedPath.substring(0, lastDotIndex);
            const minusPattern = parentPath + ".-";
            const minusCallbacks = this.listeners.get(minusPattern);
            if (minusCallbacks) {
                minusCallbacks.forEach(cb => cb(deletedPath, undefined, oldValue, params));
            }
        }

        const delCallbacks = this.listeners.get(deletedPath + ":del");
        if (delCallbacks) {
            delCallbacks.forEach(cb => cb(deletedPath, undefined, oldValue, params));
        }
    }

    _matchPattern(pattern, path) {
        const pParts = pattern.split(".");
        const tParts = path.split(".");

        if (pParts.length !== tParts.length && !pattern.includes("*") && !pattern.includes("+")) {
            return pattern === path;
        }

        for (let i = 0; i < pParts.length; i++) {
            let p = pParts[i];
            let t = tParts[i];

            if (p === "*") continue;
            if (p === "+" && t !== undefined) continue;
            if (p !== t) return false;
        }
        return true;
    }
}

const Baser = new BaserClass();


//@ $
window.$  = window.$ || ((e,s=document)=>s.querySelector(e))
window.$$ = window.$$ || ((e,s=document)=>Array.from(s.querySelectorAll(e)))

//@ Elementer
const Elementer = {};
Elementer.render = function(html){
    var mime = html.indexOf("xmlns=") == -1 ? "text/html" : "image/svg+xml";   
    var parsed= Elementer.render.parser.parseFromString(html, mime);
    return mime=="text/html" ? parsed.body.firstChild : parsed.firstChild;
}
Elementer.render.parser = new DOMParser();
Elementer.when = function(selector, process, order = 0, type = "on") {
  if (!Elementer.when.observer) {
    Elementer.when.triggers = [];
    Elementer.when.check = function(nodes) {
      for (const node of nodes) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue;
        for (const trigger of [...Elementer.when.triggers]) {
          if (node.matches(trigger.selector)) {
            trigger.process.call(node, node);
            if (trigger.type === "once") {
              Elementer.when.triggers.splice(Elementer.when.triggers.indexOf(trigger),1);
            }
          }
          for (const el of node.querySelectorAll(trigger.selector)) {
            trigger.process.call(el, el);
            if (trigger.type === "once") {
              Elementer.when.triggers.splice(Elementer.when.triggers.indexOf(trigger),1);
            }
          }
        }
      }
    };

    Elementer.when.observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === "childList") {
          Elementer.when.check(mutation.addedNodes);
        }
      }
    });

    Elementer.when.observer.observe(document.documentElement, {
      childList: true,
      subtree: true
    });

    const init = () => Elementer.when.check([document.documentElement]);

    if ( document.readyState === "interactive" || document.readyState === "complete" ) {
      init();
    } else {
      document.addEventListener("DOMContentLoaded", init);
    }
  }

  Elementer.when.triggers.push({
    selector,
    process,
    order,
    type
  });
};


Elementer.then = function(selector, process, order = 0, type = "on") {
  if (!Elementer.then.observer) {
    Elementer.then.triggers = [];
    Elementer.then.check = function(nodes) {
      for (const node of nodes) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue;
        for (const trigger of [...Elementer.then.triggers]) {
          if (node.matches(trigger.selector)) {
            trigger.process.call(node, node);
            if (trigger.type === "once") {
              Elementer.then.triggers.splice(Elementer.then.triggers.indexOf(trigger),1);
            }
          }

          for (const el of node.querySelectorAll(trigger.selector)) {
            trigger.process.call(el, el);
            if (trigger.type === "once") {
              Elementer.then.triggers.splice(Elementer.then.triggers.indexOf(trigger),1);
            }
          }
        }
      }
    };

    Elementer.then.observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === "childList") {
          Elementer.then.check(mutation.removedNodes);
        }
      }
    });

    Elementer.then.observer.observe(document.documentElement, {
      childList: true,
      subtree: true
    });
  }

  Elementer.then.triggers.push({
    selector,
    process,
    order,
    type
  });
};



Element.prototype.addNext = function (element) {
  if (!this.parentNode) return;
  this.parentNode.insertBefore(element, this.nextSibling);
  return this
};

Element.prototype.addPrev = function (element) {
  if (!this.parentNode) return;
  this.parentNode.insertBefore(element, this);
  return this
};

Element.prototype.index = function (index) {
  const parent = this.parentNode;
  if (!parent) return index === undefined ? -1 : this;
  if (index === undefined) {
    let i = 0;
    let node = this.previousElementSibling;
    while (node) {
      i++;
      node = node.previousElementSibling;
    }
    return i;
  }
  if (typeof index !== "number" || index < 0) return this;
  let target = parent.children[index];
  if (target !== this) {
    if (target) {
      parent.insertBefore(this, target);
    } else {
      parent.appendChild(this);
    }
  }
  return this;
};

Element.prototype.empty = function () {
  this.replaceChildren();
  return this;
};

Element.prototype.attr = function (name, value) {
  if (value === undefined) {
    return this.getAttribute(name);
  }
  this.setAttribute(name, value);
  return this;
};

Element.prototype.parent = function () {
  return this.parentElement;
};

Element.prototype.prev = function () {
  return this.previousElementSibling;
};

Element.prototype.next = function () {
  return this.nextElementSibling;
};

Element.prototype.child = function (index) {
  return this.children[index] || null;
};

Element.prototype.first = function () {
  return this.firstElementChild;
};

Element.prototype.last = function () {
  return this.lastElementChild;
};

Element.prototype.toggle = function(val){
  return this.classList.toggle(val)
}

Element.prototype.css = function(val){
  for( let key in val ){
    this.style[key] = val[key]
  }
  return this
}

Element.prototype.html = function(val) {
  if (val === undefined) {
    return this.innerHTML;
  }

  this.innerHTML = val;
  return this;
};

Element.prototype.out = function(val) {
  if (val === undefined) {
    return this.outerHTML;
  }

  this.innerHTML = val;
  return this;
};



Object.defineProperty(Window.prototype, "body", {
  get() {
    return this.document.body;
  }
});

Object.defineProperty(Window.prototype, "isDesktop", {
  get() {
    return window.innerWidth > 960
  }
});
Object.defineProperty(Window.prototype, "isTablet", {
  get() {
    return window.innerWidth > 540 && window.innerWidth <= 960
  }
});
Object.defineProperty(Window.prototype, "isMobile", {
  get() {
    return window.innerWidth <= 540;
  }
});
Object.defineProperty(Window.prototype, "isNotMobile", {
  get() {
    return window.innerWidth > 540;
  }
});

/*
 

*/
//@ Emitter
const Emitter = function (obj) {
  let triggers = [];
  obj.any = function (process, order=0) {
    triggers.push({
      event:"",
      process,
      order,
      type: 'any'
    });
  }
  obj.on = function (event, process, order=0) {
    triggers.push({
      event,
      process,
      order,
      type: 'on'
    });
  }
  obj.one = function (event, process, order=0) {
    triggers.push({
      event, 
      process,
      order,
      type: 'once'
    });
  }
  obj.emit = function (event, ...args) {
    for (let i=0; i<triggers.length ; i++) {
      const trigger = triggers[i]
      if (trigger.event == event && trigger.type!="any") {
        trigger.process.apply(obj, args);
        if (trigger.type == 'once') {
          triggers.splice(triggers.indexOf(trigger), 1);
          i--;
        }
      }
      if(trigger.type=="any"){
        trigger.process.apply(obj, [event,...args] );
      }
    }
  }
}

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