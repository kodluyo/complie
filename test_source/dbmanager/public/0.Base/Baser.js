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