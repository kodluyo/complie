//@ 0.Base/Baser.doc.js @//
/*


BaserJS AI Geliştirici Kılavuzu ve Özeti

Baser.Data = {}

Baser.def("user.id", 1)
// Belirtilen yolda veri yoksa oluşturur ve defaultValue atar. Varsa dokunmaz.

Baser.set("user.id", 1)
// Belirtilen yoldaki değeri günceller / yolları otomatik oluşturur. Üst nesne atandığında alt alanları da tetikler.

Baser.get("user.id", 0) -> Veriyi oku, yoksa yanındaki parametreyi (0) ver.
Baser.get("user.id")    -> Değeri oku -> {id:1}
Baser.get()             -> Tüm Baser.Data nesnesini ver.

Baser.del("user") -> Yolu ve alt dallarını tamamen sil.

Baser.set("users.1.id","1")
Baser.set("users.2.id","2")
Baser.list("users/")     -> [{id:1},{id:2}]
Baser.list("users..id")  -> [1,2]

Baser.on("path", function(source, value, old, params) {
// Bütün callbacklerin dönüş değerleri:
// s -> source (tam yol)
// v -> value (yeni değer)
// o -> oldValue (eski değer)
// p -> params (ek parametreler / meta veriler, örn: { type: "set" | "insert" | "del" })
})

Baser.set("user", {name: "Hasan", ...}) şeklinde atandıktan sonrasında,
Baser.on("user.name", (s,v,o,p)) de tetiklenmeli.

Baser.on("users.1")    -> users.1 doğrudan değiştiği yada oluşturulduğu zaman
Baser.on("users.")    -> herhangi bir users. değiştiği zaman yada oluşturulduğu zaman
Baser.on("users.*.id") -> herhangi bir id değeri değiştiği zaman tetiklen
Baser.on("users.+")    -> herhangi bir değer eklendiği zaman (liste veya object)
Baser.on("users.-")    -> bir değer silindiği zaman (liste veya object)
Baser.on("users.1.id") -> users.1 doğrudan değiştiği yada oluşturulduğu zaman da içindeki id değeri oluştuğu için bunu da değişti olarak bildir

Baser.ondel("users.15") -> users.15 silindiği zaman tetiklenir

Baser.when("users", {
New: ilk değer atandığı zaman yada değer varsa ilk kez çalıştır,
Set: Değeri değiştiği zaman, yada ilk değeri atandığı zaman,
List: ilk değer atandığı zaman yada değer varsa ilk kez çalıştır çocuk değerlerini okut,
Del: silindiği zaman,
Insert: içine yeni eleman eklendiği zaman,
Remove: içinden eleman silindiği zaman,
Clear: içindeki elemanlar tamamen boşaldığı zaman
})

Yapay Zekaya Verilecek Kurallar:

Kod yazarken ham nesne durum yönetimi yerine kesinlikle Baser.def, Baser.set, Baser.get, Baser.del, Baser.list, Baser.on ve Baser.when metotlarını kullan.

Dinleyici callback imzalarının (source, value, old, params) yapısına uygun olmasına dikkat et.

*/
//@ 0.Base/Baser.js @//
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
//@ 0.Base/Baser.test.js @//


// --- TEST ORTAMI VE KONTROLÜ ---

Baser.test = function(){

    console.log("=== Baser.when TESTLERİ BAŞLIYOR ==\n");

    // Test verisini ve tetiklenen olayları takip etmek için bir liste
    const triggeredEvents = [];

    // 1. Baser.when tanımlaması
    Baser.when("test", {
        New: (val, path) => {
            triggeredEvents.push("New");
            console.log(`[TEST EVENT] (New): İlk değer atandı/mevcut (Yol: ${path})`);
        },
        Set: (val, old, path) => {
            triggeredEvents.push("Set");
            console.log(`[TEST EVENT] (Set): Değer güncellendi (Yol: ${path})`);
        },
        List: (item) => {
            triggeredEvents.push("List");
            console.log(`[TEST EVENT] (List): Çocuk eleman okundu`);
        },
        Insert: (val, path) => {
            triggeredEvents.push("Insert");
            console.log(`[TEST EVENT] (Insert): İçine yeni eleman eklendi (Yol: ${path})`);
        },
        Del: (old, path) => {
            triggeredEvents.push("Del");
            console.log(`[TEST EVENT] (Del): Veri silindi (Yol: ${path})`);
        },
        Clear: (path) => {
            triggeredEvents.push("Clear");
            console.log(`[TEST EVENT] (Clear): Veri tamamen temizlendi (Yol: ${path})`);
        }
    });

    console.log("\n--- TEST İŞLEMLERİ BAŞLATILIYOR ---");

    // İşlemleri sırayla tetikleyelim
    Baser.set("test", { id: 1, name: "Baser Test Nesnesi" });
    Baser.set("test.name", "Güncellenmiş İsim");
    Baser.set("test.newField", "Yeni Alan Değeri");
    Baser.del("test");

    console.log("\n--- 2 SANİYE SONRA TEST SONUÇLARI KONTROL EDİLİYOR ---");

    // 2 saniye sonra kontrol et
    setTimeout(() => {
        console.log("\n========================================");
        console.log("          OTOMATİK TEST RAPORU          ");
        console.log("========================================");

        // Beklenen temel olaylar
        const expectedEvents = ["New", "Set", "Set", "Insert", "Del", "Clear"];
        
        // Hangi olayların tetiklendiğini kontrol edelim
        const hasNew = triggeredEvents.includes("New");
        const hasSet = triggeredEvents.includes("Set");
        const hasInsert = triggeredEvents.includes("Insert");
        const hasDel = triggeredEvents.includes("Del");
        const hasClear = triggeredEvents.includes("Clear");

        console.log(`- New tetiklendi mi?   -> ${hasNew ? "✅ DOĞRU (Çalıştı)" : "❌ HATA (Çalışmadı)"}`);
        console.log(`- Set tetiklendi mi?   -> ${hasSet ? "✅ DOĞRU (Çalıştı)" : "❌ HATA (Çalışmadı)"}`);
        console.log(`- Insert tetiklendi mi? -> ${hasInsert ? "✅ DOĞRU (Çalıştı)" : "❌ HATA (Çalışmadı)"}`);
        console.log(`- Del tetiklendi mi?   -> ${hasDel ? "✅ DOĞRU (Çalıştı)" : "❌ HATA (Çalışmadı)"}`);
        console.log(`- Clear tetiklendi mi? -> ${hasClear ? "✅ DOĞRU (Çalıştı)" : "❌ HATA (Çalışmadı)"}`);

        console.log("----------------------------------------");
        if (hasNew && hasSet && hasInsert && hasDel && hasClear) {
            console.log("🎉 TÜM WHEN İŞLEÇLERİ BAŞARIYLA DOĞRU ÇALIŞTI!");
        } else {
            console.log("⚠️ BAZI İŞLEÇLER BEKLENDİĞİ GİBİ ÇALIŞMADI.");
        }
    }, 2000);
}
//@ 0.Base/Elementer.js @//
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












//@ 0.Base/Emitter.js @//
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
//@ 0.Base/Renderer.js @//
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





//@ 0.Base/RendererExtender.js @//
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



//@ 1.Views/API.js @//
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

//@ 1.Views/Icon.js @//
;
View.Icon = function(code){
  if(View.Icon.elements[code]!=null){
    return View.Icon.elements[code].cloneNode(true)
  }
  if(View.Icon.icons[code]!=null){
    View.Icon.elements[code] = Elementer.render(View.Icon.icons[code])
    View.Icon.elements[code].setAttribute("fill","currentColor")
    return View.Icon.elements[code].cloneNode(true)
  }
  return document.createTextNode(code)
}




View.Icon.Help = Renderer.render(`
$> $("content").empty()
  <div fit @parent="content" style="--fit-size:10em;">
    @@for View.Icon.icons ; key ; val
      <div flex-x center>
        <div .icomote='{key}'></div>
        <div mute>{key}</div>
      </div>
    @@end
  </div>
`)

View.Icon.icons = {}
View.Icon.elements = {}
View.Icon.icons["menu"] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#FFFFFF"><path d="M160-240q-17 0-28.5-11.5T120-280q0-17 11.5-28.5T160-320h640q17 0 28.5 11.5T840-280q0 17-11.5 28.5T800-240H160Zm0-200q-17 0-28.5-11.5T120-480q0-17 11.5-28.5T160-520h640q17 0 28.5 11.5T840-480q0 17-11.5 28.5T800-440H160Zm0-200q-17 0-28.5-11.5T120-680q0-17 11.5-28.5T160-720h640q17 0 28.5 11.5T840-680q0 17-11.5 28.5T800-640H160Z"/></svg>`
View.Icon.icons["users"] = View.Icon.icons["members"] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#FFFFFF"><path d="M40-240q-17 0-28.5-11.5T0-280v-23q0-43 44-70t116-27q13 0 25 .5t23 2.5q-14 21-21 44t-7 48v65H40Zm240 0q-17 0-28.5-11.5T240-280v-25q0-32 17.5-58.5T307-410q32-20 76.5-30t96.5-10q53 0 97.5 10t76.5 30q32 20 49 46.5t17 58.5v25q0 17-11.5 28.5T680-240H280Zm500 0v-65q0-26-6.5-49T754-397q11-2 22.5-2.5t23.5-.5q72 0 116 26.5t44 70.5v23q0 17-11.5 28.5T920-240H780Zm-455-80h311q-10-20-55.5-35T480-370q-55 0-100.5 15T325-320ZM160-440q-33 0-56.5-23.5T80-520q0-34 23.5-57t56.5-23q34 0 57 23t23 57q0 33-23 56.5T160-440Zm640 0q-33 0-56.5-23.5T720-520q0-34 23.5-57t56.5-23q34 0 57 23t23 57q0 33-23 56.5T800-440Zm-320-40q-50 0-85-35t-35-85q0-51 35-85.5t85-34.5q51 0 85.5 34.5T600-600q0 50-34.5 85T480-480Zm0-80q17 0 28.5-11.5T520-600q0-17-11.5-28.5T480-640q-17 0-28.5 11.5T440-600q0 17 11.5 28.5T480-560Zm1 240Zm-1-280Z"/></svg>`
View.Icon.icons["home"]  = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#FFFFFF"><path d="M240-200h120v-200q0-17 11.5-28.5T400-440h160q17 0 28.5 11.5T600-400v200h120v-360L480-740 240-560v360Zm-80 0v-360q0-19 8.5-36t23.5-28l240-180q21-16 48-16t48 16l240 180q15 11 23.5 28t8.5 36v360q0 33-23.5 56.5T720-120H560q-17 0-28.5-11.5T520-160v-200h-80v200q0 17-11.5 28.5T400-120H240q-33 0-56.5-23.5T160-200Zm320-270Z"/></svg>`
View.Icon.icons["email"] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#B7B7B7"><path d="M160-160q-33 0-56.5-23.5T80-240v-480q0-33 23.5-56.5T160-800h640q33 0 56.5 23.5T880-720v480q0 33-23.5 56.5T800-160H160Zm640-480L501-453q-5 3-10.5 4.5T480-447q-5 0-10.5-1.5T459-453L160-640v400h640v-400ZM480-520l320-200H160l320 200ZM160-640v10-59 1-32 32-.5 58.5-10 400-400Z"/></svg>`
View.Icon.icons["call"] = '<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="currentColor"><path d="M798-120q-125 0-247-54.5T329-329Q229-429 174.5-551T120-798q0-18 12-30t30-12h162q14 0 25 9.5t13 22.5l26 140q2 16-1 27t-11 19l-97 98q20 37 47.5 71.5T387-386q31 31 65 57.5t72 48.5l94-94q9-9 23.5-13.5T670-390l138 28q14 4 23 14.5t9 23.5v162q0 18-12 30t-30 12ZM241-600l66-66-17-94h-89q5 41 14 81t26 79Zm358 358q39 17 79.5 27t81.5 13v-88l-94-19-67 67ZM241-600Zm358 358Z"></path></svg>'
View.Icon.icons["call-reject"] = '<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#de11ba"><path d="M792-52 570-274q-89 72-193.5 113T162-120q-24 0-33-12t-9-30v-162q0-14 9-24.5t23-13.5l138-28q11-2 27.5 3t24.5 13l94 94q18-11 39-25t37-27L56-788l56-56 736 736-56 56ZM360-244l-66-66-94 20v88q41-3 81-14t79-28Zm322-144-56-56q15-17 30.5-39t24.5-41l-97-98q-8-8-11-22.5t-1-23.5l26-140q3-14 13.5-23t24.5-9h162q18 0 30 12t12 30q0 110-42 214.5T682-388Zm36-212q17-39 26-79t14-81h-88l-18 94 66 66Zm0 0ZM360-244Z"/></svg>'
View.Icon.icons["block"] = '<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#de11ba"><path d="M480-80q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-83 31.5-156T197-763q54-54 127-85.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 83-31.5 156T763-197q-54 54-127 85.5T480-80Zm0-80q54 0 104-17.5t92-50.5L228-676q-33 42-50.5 92T160-480q0 134 93 227t227 93Zm252-124q33-42 50.5-92T800-480q0-134-93-227t-227-93q-54 0-104 17.5T284-732l448 448Z"/></svg>'
View.Icon.icons["user"] = View.Icon.icons["profile"] = '<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#de11ba"><path d="M480-480q-66 0-113-47t-47-113q0-66 47-113t113-47q66 0 113 47t47 113q0 66-47 113t-113 47ZM160-160v-112q0-34 17.5-62.5T224-378q62-31 126-46.5T480-440q66 0 130 15.5T736-378q29 15 46.5 43.5T800-272v112H160Zm80-80h480v-32q0-11-5.5-20T700-306q-54-27-109-40.5T480-360q-56 0-111 13.5T260-306q-9 5-14.5 14t-5.5 20v32Zm240-320q33 0 56.5-23.5T560-640q0-33-23.5-56.5T480-720q-33 0-56.5 23.5T400-640q0 33 23.5 56.5T480-560Zm0-80Zm0 400Z"/></svg>'
View.Icon.icons["settings"] = '<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#FFFFFF"><path d="M433-80q-27 0-46.5-18T363-142l-9-66q-13-5-24.5-12T307-235l-62 26q-25 11-50 2t-39-32l-47-82q-14-23-8-49t27-43l53-40q-1-7-1-13.5v-27q0-6.5 1-13.5l-53-40q-21-17-27-43t8-49l47-82q14-23 39-32t50 2l62 26q11-8 23-15t24-12l9-66q4-26 23.5-44t46.5-18h94q27 0 46.5 18t23.5 44l9 66q13 5 24.5 12t22.5 15l62-26q25-11 50-2t39 32l47 82q14 23 8 49t-27 43l-53 40q1 7 1 13.5v27q0 6.5-2 13.5l53 40q21 17 27 43t-8 49l-48 82q-14 23-39 32t-50-2l-60-26q-11 8-23 15t-24 12l-9 66q-4 26-23.5 44T527-80h-94Zm7-80h79l14-106q31-8 57.5-23.5T639-327l99 41 39-68-86-65q5-14 7-29.5t2-31.5q0-16-2-31.5t-7-29.5l86-65-39-68-99 42q-22-23-48.5-38.5T533-694l-13-106h-79l-14 106q-31 8-57.5 23.5T321-633l-99-41-39 68 86 64q-5 15-7 30t-2 32q0 16 2 31t7 30l-86 65 39 68 99-42q22 23 48.5 38.5T427-266l13 106Zm42-180q58 0 99-41t41-99q0-58-41-99t-99-41q-59 0-99.5 41T342-480q0 58 40.5 99t99.5 41Zm-2-140Z"/></svg>'
View.Icon.icons["close"] = View.Icon.icons["times"] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#B7B7B7"><path d="M480-424 284-228q-11 11-28 11t-28-11q-11-11-11-28t11-28l196-196-196-196q-11-11-11-28t11-28q11-11 28-11t28 11l196 196 196-196q11-11 28-11t28 11q11 11 11 28t-11 28L536-480l196 196q11 11 11 28t-11 28q-11 11-28 11t-28-11L480-424Z"/></svg>`
View.Icon.icons["refresh"] = '<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#de11ba"><path d="M480-160q-134 0-227-93t-93-227q0-134 93-227t227-93q69 0 132 28.5T720-690v-110h80v280H520v-80h168q-32-56-87.5-88T480-720q-100 0-170 70t-70 170q0 100 70 170t170 70q77 0 139-44t87-116h84q-28 106-114 173t-196 67Z"/></svg>'
View.Icon.icons["stream"] = '<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#de11ba"><path d="m380-340 280-180-280-180v360Zm-60 220v-80H160q-33 0-56.5-23.5T80-280v-480q0-33 23.5-56.5T160-840h640q33 0 56.5 23.5T880-760v480q0 33-23.5 56.5T800-200H640v80H320ZM160-280h640v-480H160v480Zm0 0v-480 480Z"/></svg>'
View.Icon.icons["qr"] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#B7B7B7"><path d="M120-560v-240q0-17 11.5-28.5T160-840h240q17 0 28.5 11.5T440-800v240q0 17-11.5 28.5T400-520H160q-17 0-28.5-11.5T120-560Zm80-40h160v-160H200v160Zm-80 440v-240q0-17 11.5-28.5T160-440h240q17 0 28.5 11.5T440-400v240q0 17-11.5 28.5T400-120H160q-17 0-28.5-11.5T120-160Zm80-40h160v-160H200v160Zm320-360v-240q0-17 11.5-28.5T560-840h240q17 0 28.5 11.5T840-800v240q0 17-11.5 28.5T800-520H560q-17 0-28.5-11.5T520-560Zm80-40h160v-160H600v160Zm160 480v-80h80v80h-80ZM520-360v-80h80v80h-80Zm80 80v-80h80v80h-80Zm-80 80v-80h80v80h-80Zm80 80v-80h80v80h-80Zm80-80v-80h80v80h-80Zm0-160v-80h80v80h-80Zm80 80v-80h80v80h-80Z"/></svg>`
View.Icon.icons["person-add"] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#B7B7B7"><path d="M720-520h-80q-17 0-28.5-11.5T600-560q0-17 11.5-28.5T640-600h80v-80q0-17 11.5-28.5T760-720q17 0 28.5 11.5T800-680v80h80q17 0 28.5 11.5T920-560q0 17-11.5 28.5T880-520h-80v80q0 17-11.5 28.5T760-400q-17 0-28.5-11.5T720-440v-80Zm-360 40q-66 0-113-47t-47-113q0-66 47-113t113-47q66 0 113 47t47 113q0 66-47 113t-113 47ZM40-240v-32q0-34 17.5-62.5T104-378q62-31 126-46.5T360-440q66 0 130 15.5T616-378q29 15 46.5 43.5T680-272v32q0 33-23.5 56.5T600-160H120q-33 0-56.5-23.5T40-240Zm80 0h480v-32q0-11-5.5-20T580-306q-54-27-109-40.5T360-360q-56 0-111 13.5T140-306q-9 5-14.5 14t-5.5 20v32Zm240-320q33 0 56.5-23.5T440-640q0-33-23.5-56.5T360-720q-33 0-56.5 23.5T280-640q0 33 23.5 56.5T360-560Zm0-80Zm0 400Z"/></svg>`
View.Icon.icons["person-cancel"] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#B7B7B7"><path d="m780-523-56 55q-11 11-27.5 11.5T668-468q-11-11-11-28t11-28l55-56-55-55q-11-11-11-27.5t11-28.5q12-12 28.5-12t28.5 12l55 55 55-56q11-12 27.5-12t28.5 12q12 12 12 28.5T891-635l-55 55 56 56q12 12 11.5 28T891-468q-12 11-28 11.5T835-468l-55-55Zm-420 43q-66 0-113-47t-47-113q0-66 47-113t113-47q66 0 113 47t47 113q0 66-47 113t-113 47ZM40-240v-32q0-34 17.5-62.5T104-378q62-31 126-46.5T360-440q66 0 130 15.5T616-378q29 15 46.5 43.5T680-272v32q0 33-23.5 56.5T600-160H120q-33 0-56.5-23.5T40-240Zm80 0h480v-32q0-11-5.5-20T580-306q-54-27-109-40.5T360-360q-56 0-111 13.5T140-306q-9 5-14.5 14t-5.5 20v32Zm240-320q33 0 56.5-23.5T440-640q0-33-23.5-56.5T360-720q-33 0-56.5 23.5T280-640q0 33 23.5 56.5T360-560Zm0-80Zm0 400Z"/></svg>`
View.Icon.icons["password"] = '<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#000000"><path d="M80-200v-80h800v80H80Zm46-242-52-30 34-60H40v-60h68l-34-58 52-30 34 58 34-58 52 30-34 58h68v60h-68l34 60-52 30-34-60-34 60Zm320 0-52-30 34-60h-68v-60h68l-34-58 52-30 34 58 34-58 52 30-34 58h68v60h-68l34 60-52 30-34-60-34 60Zm320 0-52-30 34-60h-68v-60h68l-34-58 52-30 34 58 34-58 52 30-34 58h68v60h-68l34 60-52 30-34-60-34 60Z"/></svg>'
View.Icon.icons["eye"] = '<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#000000"><path d="M480-320q75 0 127.5-52.5T660-500q0-75-52.5-127.5T480-680q-75 0-127.5 52.5T300-500q0 75 52.5 127.5T480-320Zm0-72q-45 0-76.5-31.5T372-500q0-45 31.5-76.5T480-608q45 0 76.5 31.5T588-500q0 45-31.5 76.5T480-392Zm0 192q-146 0-266-81.5T40-500q54-137 174-218.5T480-800q146 0 266 81.5T920-500q-54 137-174 218.5T480-200Zm0-300Zm0 220q113 0 207.5-59.5T832-500q-50-101-144.5-160.5T480-720q-113 0-207.5 59.5T128-500q50 101 144.5 160.5T480-280Z"/></svg>'
View.Icon.icons["copy"] = '<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#000000"><path d="M360-240q-33 0-56.5-23.5T280-320v-480q0-33 23.5-56.5T360-880h360q33 0 56.5 23.5T800-800v480q0 33-23.5 56.5T720-240H360Zm0-80h360v-480H360v480ZM200-80q-33 0-56.5-23.5T120-160v-560h80v560h440v80H200Zm160-240v-480 480Z"/></svg>'
View.Icon.icons["devices"] = '<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#000000"><path d="M480-540ZM80-160v-80h400v80H80Zm120-120q-33 0-56.5-23.5T120-360v-360q0-33 23.5-56.5T200-800h560q33 0 56.5 23.5T840-720H200v360h280v80H200Zm600 40v-320H640v320h160Zm-180 80q-25 0-42.5-17.5T560-220v-360q0-25 17.5-42.5T620-640h200q25 0 42.5 17.5T880-580v360q0 25-17.5 42.5T820-160H620Zm100-300q13 0 21.5-9t8.5-21q0-13-8.5-21.5T720-520q-12 0-21 8.5t-9 21.5q0 12 9 21t21 9Zm0 60Z"/></svg>'
View.Icon.icons["visibility_lock"] = '<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#888"><path d="M480-392q-45 0-76.5-31.5T372-500q0-45 31.5-76.5T480-608q45 0 76.5 31.5T588-500q0 45-31.5 76.5T480-392Zm0 192q-146 0-266-81.5T40-500q54-137 174-218.5T480-800q141 0 257.5 76T912-520h-91q-52-93-143-146.5T480-720q-113 0-207.5 59.5T128-500q50 101 144.5 160.5T480-280q20 0 40-2t40-6v81q-20 3-40 5t-40 2Zm0-120q22 0 42.5-5t38.5-14q5-50 31.5-90t67.5-64v-7q0-75-52.5-127.5T480-680q-75 0-127.5 52.5T300-500q0 75 52.5 127.5T480-320Zm-5-180Zm205 380q-17 0-28.5-11.5T640-160v-120q0-17 11.5-28.5T680-320v-40q0-33 23.5-56.5T760-440q33 0 56.5 23.5T840-360v40q17 0 28.5 11.5T880-280v120q0 17-11.5 28.5T840-120H680Zm40-200h80v-40q0-17-11.5-28.5T760-400q-17 0-28.5 11.5T720-360v40Z"/></svg>'
View.Icon.icons["user_key"] = '<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#888"><path d="M120-160v-112q0-34 17.5-62.5T184-378q62-31 126-46.5T440-440q20 0 40 1.5t40 4.5q-4 58 21 109.5t73 84.5v80H120ZM760-40l-60-60v-186q-44-13-72-49.5T600-420q0-58 41-99t99-41q58 0 99 41t41 99q0 45-25.5 80T790-290l50 50-60 60 60 60-80 80ZM440-480q-66 0-113-47t-47-113q0-66 47-113t113-47q66 0 113 47t47 113q0 66-47 113t-113 47Zm300 80q17 0 28.5-11.5T780-440q0-17-11.5-28.5T740-480q-17 0-28.5 11.5T700-440q0 17 11.5 28.5T740-400Z"/></svg>'
View.Icon.icons["key"] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#888"><path d="M280-415.39q-26.65 0-45.63-18.98-18.98-18.98-18.98-45.63 0-26.65 18.98-45.63 18.98-18.98 45.63-18.98 26.65 0 45.63 18.98 18.98 18.98 18.98 45.63 0 26.65-18.98 45.63-18.98 18.98-45.63 18.98ZM280-260q-91.67 0-155.83-64.14Q60-388.28 60-479.91q0-91.63 64.17-155.86Q188.33-700 280-700q64.31 0 116.31 33.19 52 33.2 79.38 86.81h345q7.07 0 13.69 2.62 6.62 2.61 12.23 8.23l63.85 63.84q5.62 5.62 7.92 11.9 2.31 6.28 2.31 13.46 0 7.18-2.31 13.41-2.3 6.23-7.92 11.85L804.62-349.23q-4.5 4.65-10.79 7.44-6.29 2.79-12.52 3.4-6.23.62-12.46-1.19T757-345.62l-49.31-37.07-55.84 41.46q-4.62 3.61-9.85 5.23-5.23 1.61-10.85 1.61-5.61 0-11.15-1.8-5.54-1.81-10.15-5.04L553.46-380h-77.77q-27.38 53.23-79.38 86.61Q344.31-260 280-260Zm0-60q57.54 0 99.65-34.77 42.12-34.77 54.97-85.23h137.69l57.61 39.85q-.38 0-.19.3.19.31.19-.3l78.16-57.16L776-405.38v-.2.2L850.62-480h-.31.31l-40-40v-.31.31h-376q-12.85-50.46-54.97-85.23Q337.54-640 280-640q-66 0-113 47t-47 113q0 66 47 113t113 47Z"/></svg>`
//View.Icon.icons["plus"] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#B7B7B7"><path d="M440-440H240q-17 0-28.5-11.5T200-480q0-17 11.5-28.5T240-520h200v-200q0-17 11.5-28.5T480-760q17 0 28.5 11.5T520-720v200h200q17 0 28.5 11.5T760-480q0 17-11.5 28.5T720-440H520v200q0 17-11.5 28.5T480-200q-17 0-28.5-11.5T440-240v-200Z"/></svg>`

View.Icon.icons["plus"] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#FFFFFF"><path d="M451.5-131.5Q440-143 440-160v-280H160q-17 0-28.5-11.5T120-480q0-17 11.5-28.5T160-520h280v-280q0-17 11.5-28.5T480-840q17 0 28.5 11.5T520-800v280h280q17 0 28.5 11.5T840-480q0 17-11.5 28.5T800-440H520v280q0 17-11.5 28.5T480-120q-17 0-28.5-11.5Z"/></svg>`

View.Icon.icons["speaker"] = '<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#888"><path d="M560-131v-82q90-26 145-100t55-168q0-94-55-168T560-749v-82q124 28 202 125.5T840-481q0 127-78 224.5T560-131ZM120-360v-240h160l200-200v640L280-360H120Zm440 40v-322q47 22 73.5 66t26.5 96q0 51-26.5 94.5T560-320ZM400-606l-86 86H200v80h114l86 86v-252ZM300-480Z"/></svg>'
View.Icon.icons["hashtag"] = '<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#888"><path d="m240-160 40-160H120l20-80h160l40-160H180l20-80h160l40-160h80l-40 160h160l40-160h80l-40 160h160l-20 80H660l-40 160h160l-20 80H600l-40 160h-80l40-160H360l-40 160h-80Zm140-240h160l40-160H420l-40 160Z"/></svg>'
View.Icon.icons["computer"] = '<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#888"><path d="M320-120v-80h80v-80H160q-33 0-56.5-23.5T80-360v-400q0-33 23.5-56.5T160-840h640q33 0 56.5 23.5T880-760v400q0 33-23.5 56.5T800-280H560v80h80v80H320ZM160-360h640v-400H160v400Zm0 0v-400 400Z"/></svg>'
View.Icon.icons["double_arrow_down"] = '<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#888"><path d="M480-200 240-440l56-56 184 183 184-183 56 56-240 240Zm0-240L240-680l56-56 184 183 184-183 56 56-240 240Z"/></svg>'
View.Icon.icons["share"] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="currentColor"><path d="M680-80q-50 0-85-35t-35-85q0-6 3-28L282-392q-16 15-37 23.5t-45 8.5q-50 0-85-35t-35-85q0-50 35-85t85-35q24 0 45 8.5t37 23.5l281-164q-2-7-2.5-13.5T560-760q0-50 35-85t85-35q50 0 85 35t35 85q0 50-35 85t-85 35q-24 0-45-8.5T598-672L317-508q2 7 2.5 13.5t.5 14.5q0 8-.5 14.5T317-452l281 164q16-15 37-23.5t45-8.5q50 0 85 35t35 85q0 50-35 85t-85 35Zm0-80q17 0 28.5-11.5T720-200q0-17-11.5-28.5T680-240q-17 0-28.5 11.5T640-200q0 17 11.5 28.5T680-160ZM200-440q17 0 28.5-11.5T240-480q0-17-11.5-28.5T200-520q-17 0-28.5 11.5T160-480q0 17 11.5 28.5T200-440Zm480-280q17 0 28.5-11.5T720-760q0-17-11.5-28.5T680-800q-17 0-28.5 11.5T640-760q0 17 11.5 28.5T680-720Zm0 520ZM200-480Zm480-280Z"></path></svg>`
View.Icon.icons["search"] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#FFFFFF"><path d="M380-320q-109 0-184.5-75.5T120-580q0-109 75.5-184.5T380-840q109 0 184.5 75.5T640-580q0 44-14 83t-38 69l224 224q11 11 11 28t-11 28q-11 11-28 11t-28-11L532-372q-30 24-69 38t-83 14Zm0-80q75 0 127.5-52.5T560-580q0-75-52.5-127.5T380-760q-75 0-127.5 52.5T200-580q0 75 52.5 127.5T380-400Z"/></svg>`
View.Icon.icons["build"] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#B7B7B7"><path d="M355.38-380q-91.53 0-155.76-64.23-64.24-64.23-64.24-155.77 0-13.08 1.85-26.54 1.85-13.46 5.23-26.08 2.69-8.46 8.27-12.3 5.58-3.85 13.04-5.85 7.46-2 14.65.12 7.2 2.11 12.89 7.8l108.07 106.54 99.7-99.69-105.77-106.54q-5.69-5.69-7.81-13.27-2.12-7.57-.12-15.04 2-7.46 6.24-13.03 4.23-5.58 11.92-8.27 12.61-4.16 25.69-6 13.08-1.85 26.15-1.85 91.54 0 155.77 64.23T575.38-600q0 27.62-5.53 50.81-5.54 23.19-16.62 43.96L786-272.92q21.31 21.3 21.31 51.77 0 30.46-21.31 51.77-21.31 21.3-51.77 21.3-30.46 0-51.77-21.54L450.15-402.15q-22.3 10.3-45.5 16.23-23.19 5.92-49.27 5.92Z"/></svg>`
View.Icon.icons["favorite"] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#B7B7B7"><path d="M479.23-196.23q-11.69 0-23.11-4.23-11.43-4.23-20.12-12.92l-45.92-41.47q-106.77-97-188.43-188.65Q120-535.15 120-634q0-76.31 51.85-128.15Q223.69-814 300-814q43.77 0 91.15 22.12 47.39 22.11 88.85 83.42 41.46-61.31 88.85-83.42Q616.23-814 660-814q76.31 0 128.15 51.85Q840-710.31 840-634q0 101.15-85 194.46T568.92-254.62l-45.69 41.24q-8.69 8.69-20.5 12.92t-23.5 4.23Z"/></svg>`
View.Icon.icons["more"] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#B7B7B7"><path d="M249.23-420q-24.75 0-42.37-17.63-17.63-17.62-17.63-42.37 0-24.75 17.63-42.37Q224.48-540 249.23-540q24.75 0 42.38 17.63 17.62 17.62 17.62 42.37 0 24.75-17.62 42.37Q273.98-420 249.23-420ZM480-420q-24.75 0-42.37-17.63Q420-455.25 420-480q0-24.75 17.63-42.37Q455.25-540 480-540q24.75 0 42.37 17.63Q540-504.75 540-480q0 24.75-17.63 42.37Q504.75-420 480-420Zm230.77 0q-24.75 0-42.38-17.63-17.62-17.62-17.62-42.37 0-24.75 17.62-42.37Q686.02-540 710.77-540q24.75 0 42.37 17.63 17.63 17.62 17.63 42.37 0 24.75-17.63 42.37Q735.52-420 710.77-420Z"/></svg>`
View.Icon.icons["check"] = View.Icon.icons["success"] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#B7B7B7"><path d="m382-354 339-339q12-12 28-12t28 12q12 12 12 28.5T777-636L410-268q-12 12-28 12t-28-12L182-440q-12-12-11.5-28.5T183-497q12-12 28.5-12t28.5 12l142 143Z"/></svg>`
View.Icon.icons["edit"] = View.Icon.icons["update"] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#B7B7B7"><path d="M200-200h57l391-391-57-57-391 391v57Zm-40 80q-17 0-28.5-11.5T120-160v-97q0-16 6-30.5t17-25.5l505-504q12-11 26.5-17t30.5-6q16 0 31 6t26 18l55 56q12 11 17.5 26t5.5 30q0 16-5.5 30.5T817-647L313-143q-11 11-25.5 17t-30.5 6h-97Zm600-584-56-56 56 56Zm-141 85-28-29 57 57-29-28Z"/></svg>`
View.Icon.icons['remove'] = View.Icon.icons['delete'] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#B7B7B7"><path d="M280-120q-33 0-56.5-23.5T200-200v-520q-17 0-28.5-11.5T160-760q0-17 11.5-28.5T200-800h160q0-17 11.5-28.5T400-840h160q17 0 28.5 11.5T600-800h160q17 0 28.5 11.5T800-760q0 17-11.5 28.5T760-720v520q0 33-23.5 56.5T680-120H280Zm400-600H280v520h400v-520Zm-400 0v520-520Zm200 316 76 76q11 11 28 11t28-11q11-11 11-28t-11-28l-76-76 76-76q11-11 11-28t-11-28q-11-11-28-11t-28 11l-76 76-76-76q-11-11-28-11t-28 11q-11 11-11 28t11 28l76 76-76 76q-11 11-11 28t11 28q11 11 28 11t28-11l76-76Z"/></svg>`
View.Icon.icons['power'] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#B7B7B7"><path d="M480-80q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-73 24.5-138.5T172-736q11-14 26.5-13t26.5 11q11 10 14.5 26T229-679q-32 41-50.5 91.5T160-480q0 134 93 227t227 93q134 0 227-93t93-227q0-57-18.5-107.5T731-679q-14-17-10.5-33t14.5-26q11-10 26.5-11t26.5 13q43 52 67.5 117.5T880-480q0 83-31.5 156T763-197q-54 54-127 85.5T480-80Zm0-360q-17 0-28.5-11.5T440-480v-360q0-17 11.5-28.5T480-880q17 0 28.5 11.5T520-840v360q0 17-11.5 28.5T480-440Z"/></svg>`
View.Icon.icons['info'] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#B7B7B7"><path d="M480-280q17 0 28.5-11.5T520-320v-160q0-17-11.5-28.5T480-520q-17 0-28.5 11.5T440-480v160q0 17 11.5 28.5T480-280Zm0-320q17 0 28.5-11.5T520-640q0-17-11.5-28.5T480-680q-17 0-28.5 11.5T440-640q0 17 11.5 28.5T480-600Zm0 520q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-83 31.5-156T197-763q54-54 127-85.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 83-31.5 156T763-197q-54 54-127 85.5T480-80Zm0-80q134 0 227-93t93-227q0-134-93-227t-227-93q-134 0-227 93t-93 227q0 134 93 227t227 93Zm0-320Z"/></svg>`
View.Icon.icons['help'] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#B7B7B7"><path d="M478-240q21 0 35.5-14.5T528-290q0-21-14.5-35.5T478-340q-21 0-35.5 14.5T428-290q0 21 14.5 35.5T478-240Zm2 160q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-83 31.5-156T197-763q54-54 127-85.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 83-31.5 156T763-197q-54 54-127 85.5T480-80Zm0-80q134 0 227-93t93-227q0-134-93-227t-227-93q-134 0-227 93t-93 227q0 134 93 227t227 93Zm0-320Zm4-172q25 0 43.5 16t18.5 40q0 22-13.5 39T502-525q-23 20-40.5 44T444-427q0 14 10.5 23.5T479-394q15 0 25.5-10t13.5-25q4-21 18-37.5t30-31.5q23-22 39.5-48t16.5-58q0-51-41.5-83.5T484-720q-38 0-72.5 16T359-655q-7 12-4.5 25.5T368-609q14 8 29 5t25-17q11-15 27.5-23t34.5-8Z"/></svg>`
View.Icon.icons["dangerous"] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#B7B7B7"><path d="M363-120q-16 0-30.5-6T307-143L143-307q-11-11-17-25.5t-6-30.5v-234q0-16 6-30.5t17-25.5l164-164q11-11 25.5-17t30.5-6h234q16 0 30.5 6t25.5 17l164 164q11 11 17 25.5t6 30.5v234q0 16-6 30.5T817-307L653-143q-11 11-25.5 17t-30.5 6H363Zm1-80h232l164-164v-232L596-760H364L200-596v232l164 164Zm116-224 86 86q11 11 28 11t28-11q11-11 11-28t-11-28l-86-86 86-86q11-11 11-28t-11-28q-11-11-28-11t-28 11l-86 86-86-86q-11-11-28-11t-28 11q-11 11-11 28t11 28l86 86-86 86q-11 11-11 28t11 28q11 11 28 11t28-11l86-86Zm0-56Z"/></svg>`
View.Icon.icons["waiting"] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#B7B7B7"><path d="M320-160h320v-120q0-66-47-113t-113-47q-66 0-113 47t-47 113v120Zm160-360q66 0 113-47t47-113v-120H320v120q0 66 47 113t113 47ZM200-80q-17 0-28.5-11.5T160-120q0-17 11.5-28.5T200-160h40v-120q0-61 28.5-114.5T348-480q-51-32-79.5-85.5T240-680v-120h-40q-17 0-28.5-11.5T160-840q0-17 11.5-28.5T200-880h560q17 0 28.5 11.5T800-840q0 17-11.5 28.5T760-800h-40v120q0 61-28.5 114.5T612-480q51 32 79.5 85.5T720-280v120h40q17 0 28.5 11.5T800-120q0 17-11.5 28.5T760-80H200Z"/></svg>`
View.Icon.icons["star"]    = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#888"><path d="M480-269 314-169q-11 7-23 6t-21-8q-9-7-14-17.5t-2-23.5l44-189-147-127q-10-9-12.5-20.5T140-571q4-11 12-18t22-9l194-17 75-178q5-12 15.5-18t21.5-6q11 0 21.5 6t15.5 18l75 178 194 17q14 2 22 9t12 18q4 11 1.5 22.5T809-528L662-401l44 189q3 13-2 23.5T690-171q-9 7-21 8t-23-6L480-269Z"/></svg>`
View.Icon.icons["verify"]  = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#888"><path d="M480-60q-13 0-25-4t-23-12L192-256q-15-11-23.5-28t-8.5-36v-480q0-33 23.5-56.5T240-880h480q33 0 56.5 23.5T800-800v480q0 19-8.5 36T768-256L528-76q-11 8-23 12t-25 4Zm0-80 240-180v-480H240v480l240 180Zm-42-334-56-56q-12-12-28-11.5T326-530q-12 12-12.5 28.5T325-473l85 85q12 12 28 12t28-12l170-170q12-12 11.5-28T636-614q-12-12-28.5-12.5T579-615L438-474Zm42-326H240h480-240Z"/></svg>`
View.Icon.icons["play"]    = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#888"><path d="M320-273v-414q0-17 12-28.5t28-11.5q5 0 10.5 1.5T381-721l326 207q9 6 13.5 15t4.5 19q0 10-4.5 19T707-446L381-239q-5 3-10.5 4.5T360-233q-16 0-28-11.5T320-273Z"/></svg>`
View.Icon.icons["send"]    = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#888"><path d="m480-521.23 102.31 102.31q8.21 8.3 20.53 8.3 12.31 0 21.24-8.3 9.3-8.93 9.11-21.39-.19-12.46-9.11-21.38L505.31-580.46q-10.85-10.85-25.31-10.85-14.46 0-25.31 10.85L335.31-461.08q-8.92 8.93-8.81 21.08.12 12.15 9.42 21.08 8.93 8.3 21.08 8.42 12.15.11 21.08-8.81L480-521.23Zm.07 421.23q-78.84 0-148.21-29.92t-120.68-81.21q-51.31-51.29-81.25-120.63Q100-401.1 100-479.93q0-78.84 29.92-148.21t81.21-120.68q51.29-51.31 120.63-81.25Q401.1-860 479.93-860q78.84 0 148.21 29.92t120.68 81.21q51.31 51.29 81.25 120.63Q860-558.9 860-480.07q0 78.84-29.92 148.21t-81.21 120.68q-51.29 51.31-120.63 81.25Q558.9-100 480.07-100Zm-.07-60q134 0 227-93t93-227q0-134-93-227t-227-93q-134 0-227 93t-93 227q0 134 93 227t227 93Zm0-320Z"/></svg>`
View.Icon.icons['send-message'] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="currentColor"><path d="M176-183q-20 8-38-3.5T120-220v-180l320-80-320-80v-180q0-22 18-33.5t38-3.5l616 260q25 11 25 37t-25 37L176-183Z"></path></svg>`

View.Icon.icons['logout']  = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#888"><path d="M212.31-140Q182-140 161-161q-21-21-21-51.31v-535.38Q140-778 161-799q21-21 51.31-21h238.08q12.76 0 21.38 8.62 8.61 8.61 8.61 21.38t-8.61 21.38q-8.62 8.62-21.38 8.62H212.31q-4.62 0-8.46 3.85-3.85 3.84-3.85 8.46v535.38q0 4.62 3.85 8.46 3.84 3.85 8.46 3.85h238.08q12.76 0 21.38 8.62 8.61 8.61 8.61 21.38t-8.61 21.38q-8.62 8.62-21.38 8.62H212.31Zm492.38-310H393.85q-12.77 0-21.39-8.62-8.61-8.61-8.61-21.38t8.61-21.38q8.62-8.62 21.39-8.62h310.84l-76.92-76.92q-8.31-8.31-8.5-20.27-.19-11.96 8.5-21.27 8.69-9.31 21.08-9.62 12.38-.3 21.69 9l123.77 123.77q10.84 10.85 10.84 25.31 0 14.46-10.84 25.31L670.54-330.92q-8.92 8.92-21.19 8.8-12.27-.11-21.58-9.42-8.69-9.31-8.38-21.38.3-12.08 9-20.77l76.3-76.31Z"/></svg>`
View.Icon.icons['download'] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#888"><path d="M480-337q-8 0-15-2.5t-13-8.5L308-492q-12-12-11.5-28t11.5-28q12-12 28.5-12.5T365-549l75 75v-286q0-17 11.5-28.5T480-800q17 0 28.5 11.5T520-760v286l75-75q12-12 28.5-11.5T652-548q11 12 11.5 28T652-492L508-348q-6 6-13 8.5t-15 2.5ZM240-160q-33 0-56.5-23.5T160-240v-80q0-17 11.5-28.5T200-360q17 0 28.5 11.5T240-320v80h480v-80q0-17 11.5-28.5T760-360q17 0 28.5 11.5T800-320v80q0 33-23.5 56.5T720-160H240Z"/></svg>`
View.Icon.icons["notification"] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#FFFFFF"><path d="M200-200q-17 0-28.5-11.5T160-240q0-17 11.5-28.5T200-280h40v-280q0-83 50-147.5T420-792v-28q0-25 17.5-42.5T480-880q25 0 42.5 17.5T540-820v28q80 20 130 84.5T720-560v280h40q17 0 28.5 11.5T800-240q0 17-11.5 28.5T760-200H200Zm280-300Zm0 420q-33 0-56.5-23.5T400-160h160q0 33-23.5 56.5T480-80ZM320-280h320v-280q0-66-47-113t-113-47q-66 0-113 47t-47 113v280Z"/></svg>`
View.Icon.icons["language"] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="currentColor"><path d="M480-80q-82 0-155-31.5t-127.5-86Q143-252 111.5-325T80-480q0-83 31.5-155.5t86-127Q252-817 325-848.5T480-880q83 0 155.5 31.5t127 86q54.5 54.5 86 127T880-480q0 82-31.5 155t-86 127.5q-54.5 54.5-127 86T480-80Zm0-82q26-36 45-75t31-83H404q12 44 31 83t45 75Zm-104-16q-18-33-31.5-68.5T322-320H204q29 50 72.5 87t99.5 55Zm208 0q56-18 99.5-55t72.5-87H638q-9 38-22.5 73.5T584-178ZM170-400h136q-3-20-4.5-39.5T300-480q0-21 1.5-40.5T306-560H170q-5 20-7.5 39.5T160-480q0 21 2.5 40.5T170-400Zm216 0h188q3-20 4.5-39.5T580-480q0-21-1.5-40.5T574-560H386q-3 20-4.5 39.5T380-480q0 21 1.5 40.5T386-400Zm268 0h136q5-20 7.5-39.5T800-480q0-21-2.5-40.5T790-560H654q3 20 4.5 39.5T660-480q0 21-1.5 40.5T654-400Zm-16-240h118q-29-50-72.5-87T584-782q18 33 31.5 68.5T638-640Zm-234 0h152q-12-44-31-83t-45-75q-26 36-45 75t-31 83Zm-200 0h118q9-38 22.5-73.5T376-782q-56 18-99.5 55T204-640Z"/></svg>`
View.Icon.icons["console"] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#8884"><path d="M520-160q-17 0-28.5-11.5T480-200q0-17 11.5-28.5T520-240h240q17 0 28.5 11.5T800-200q0 17-11.5 28.5T760-160H520ZM347-560 192-715q-12-12-12-28.5t12-28.5q12-12 28-12t28 12l184 184q12 12 12 28t-12 28L248-348q-12 12-28 12t-28-12q-12-12-12-28.5t12-28.5l155-155Z"/></svg>`
View.Icon.icons["debug"] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#FFFFFF"><path d="M480-120q-65 0-120.5-32T272-240h-72q-17 0-28.5-11.5T160-280q0-17 11.5-28.5T200-320h44q-3-20-3.5-40t-.5-40h-40q-17 0-28.5-11.5T160-440q0-17 11.5-28.5T200-480h40q0-20 .5-40t3.5-40h-44q-17 0-28.5-11.5T160-600q0-17 11.5-28.5T200-640h72q14-23 31.5-43t40.5-35l-37-38q-11-11-11-27.5t12-28.5q11-11 28-11t28 11l58 58q28-9 57-9t57 9l60-59q11-11 27.5-11t28.5 12q11 11 11 28t-11 28l-38 38q23 15 41.5 34.5T688-640h72q17 0 28.5 11.5T800-600q0 17-11.5 28.5T760-560h-44q3 20 3.5 40t.5 40h40q17 0 28.5 11.5T800-440q0 17-11.5 28.5T760-400h-40q0 20-.5 40t-3.5 40h44q17 0 28.5 11.5T800-280q0 17-11.5 28.5T760-240h-72q-32 56-87.5 88T480-120Zm0-80q66 0 113-47t47-113v-160q0-66-47-113t-113-47q-66 0-113 47t-47 113v160q0 66 47 113t113 47Zm-40-120h80q17 0 28.5-11.5T560-360q0-17-11.5-28.5T520-400h-80q-17 0-28.5 11.5T400-360q0 17 11.5 28.5T440-320Zm0-160h80q17 0 28.5-11.5T560-520q0-17-11.5-28.5T520-560h-80q-17 0-28.5 11.5T400-520q0 17 11.5 28.5T440-480Zm40 40Z"/></svg>`
View.Icon.icons["shortcuts"] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#FFFFFF"><path d="M160-200q-33 0-56.5-23.5T80-280v-400q0-33 23.5-56.5T160-760h640q33 0 56.5 23.5T880-680v400q0 33-23.5 56.5T800-200H160Zm0-80h640v-400H160v400Zm200-40h240q17 0 28.5-11.5T640-360q0-17-11.5-28.5T600-400H360q-17 0-28.5 11.5T320-360q0 17 11.5 28.5T360-320Zm-200 40v-400 400Zm108.5-291.5Q280-583 280-600t-11.5-28.5Q257-640 240-640t-28.5 11.5Q200-617 200-600t11.5 28.5Q223-560 240-560t28.5-11.5Zm120 0Q400-583 400-600t-11.5-28.5Q377-640 360-640t-28.5 11.5Q320-617 320-600t11.5 28.5Q343-560 360-560t28.5-11.5Zm120 0Q520-583 520-600t-11.5-28.5Q497-640 480-640t-28.5 11.5Q440-617 440-600t11.5 28.5Q463-560 480-560t28.5-11.5Zm120 0Q640-583 640-600t-11.5-28.5Q617-640 600-640t-28.5 11.5Q560-617 560-600t11.5 28.5Q583-560 600-560t28.5-11.5Zm120 0Q760-583 760-600t-11.5-28.5Q737-640 720-640t-28.5 11.5Q680-617 680-600t11.5 28.5Q703-560 720-560t28.5-11.5Zm-480 120Q280-463 280-480t-11.5-28.5Q257-520 240-520t-28.5 11.5Q200-497 200-480t11.5 28.5Q223-440 240-440t28.5-11.5Zm120 0Q400-463 400-480t-11.5-28.5Q377-520 360-520t-28.5 11.5Q320-497 320-480t11.5 28.5Q343-440 360-440t28.5-11.5Zm120 0Q520-463 520-480t-11.5-28.5Q497-520 480-520t-28.5 11.5Q440-497 440-480t11.5 28.5Q463-440 480-440t28.5-11.5Zm120 0Q640-463 640-480t-11.5-28.5Q617-520 600-520t-28.5 11.5Q560-497 560-480t11.5 28.5Q583-440 600-440t28.5-11.5Zm120 0Q760-463 760-480t-11.5-28.5Q737-520 720-520t-28.5 11.5Q680-497 680-480t11.5 28.5Q703-440 720-440t28.5-11.5Z"/></svg>`


View.Icon.icons["socials"] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#B7B7B7"><path d="M480-80q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-83 31.5-156T197-763q54-54 127-85.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480v58q0 59-40.5 100.5T740-280q-35 0-66-15t-52-43q-29 29-65.5 43.5T480-280q-83 0-141.5-58.5T280-480q0-83 58.5-141.5T480-680q83 0 141.5 58.5T680-480v58q0 26 17 44t43 18q26 0 43-18t17-44v-58q0-134-93-227t-227-93q-134 0-227 93t-93 227q0 134 93 227t227 93h160q17 0 28.5 11.5T680-120q0 17-11.5 28.5T640-80H480Zm0-280q50 0 85-35t35-85q0-50-35-85t-85-35q-50 0-85 35t-35 85q0 50 35 85t85 35Z"/></svg>`
View.Icon.icons["youtube"] = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M12 0c-6.627 0-12 5.373-12 12s5.373 12 12 12 12-5.373 12-12-5.373-12-12-12zm4.441 16.892c-2.102.144-6.784.144-8.883 0-2.276-.156-2.541-1.27-2.558-4.892.017-3.629.285-4.736 2.558-4.892 2.099-.144 6.782-.144 8.883 0 2.277.156 2.541 1.27 2.559 4.892-.018 3.629-.285 4.736-2.559 4.892zm-6.441-7.234l4.917 2.338-4.917 2.346v-4.684z"/></svg>'
View.Icon.icons["steam"] = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M24 12c0 6.627-5.373 12-12 12-5.782 0-10.608-4.091-11.744-9.537l4.764 2.003c.285 1.441 1.56 2.547 3.115 2.534 1.723-.017 3.105-1.414 3.116-3.129l.007-.003 3.602-2.684c2.304.024 4.14-1.833 4.14-4.091 0-2.26-1.834-4.093-4.093-4.093-2.234 0-4.048 1.791-4.09 4.015l-2.64 3.693c-.668-.014-1.269.169-1.791.51l-6.294-2.646c.708-5.953 5.765-10.572 11.908-10.572 6.627 0 12 5.373 12 12zm-16.577 5.477l-1.544-.649c.38.858 1.236 1.461 2.249 1.457 1.346-.012 2.422-1.11 2.41-2.455-.012-1.329-1.104-2.41-2.432-2.41-.287.001-.57.05-.86.16l1.542.648c.898.378 1.319 1.411.941 2.308-.376.896-1.409 1.318-2.306.941zm7.484-5.602c-1.533 0-2.781-1.249-2.781-2.782 0-1.534 1.248-2.782 2.781-2.782 1.534 0 2.781 1.248 2.781 2.782 0 1.533-1.247 2.782-2.781 2.782zm0-.682c1.159 0 2.1-.942 2.1-2.101 0-1.158-.94-2.102-2.1-2.102s-2.102.943-2.102 2.102c.001 1.159.943 2.101 2.102 2.101z"/></svg>'
View.Icon.icons["instagram"] = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M14.829 6.302c-.738-.034-.96-.04-2.829-.04s-2.09.007-2.828.04c-1.899.087-2.783.986-2.87 2.87-.033.738-.041.959-.041 2.828s.008 2.09.041 2.829c.087 1.879.967 2.783 2.87 2.87.737.033.959.041 2.828.041 1.87 0 2.091-.007 2.829-.041 1.899-.086 2.782-.988 2.87-2.87.033-.738.04-.96.04-2.829s-.007-2.09-.04-2.828c-.088-1.883-.973-2.783-2.87-2.87zm-2.829 9.293c-1.985 0-3.595-1.609-3.595-3.595 0-1.985 1.61-3.594 3.595-3.594s3.595 1.609 3.595 3.594c0 1.985-1.61 3.595-3.595 3.595zm3.737-6.491c-.464 0-.84-.376-.84-.84 0-.464.376-.84.84-.84.464 0 .84.376.84.84 0 .463-.376.84-.84.84zm-1.404 2.896c0 1.289-1.045 2.333-2.333 2.333s-2.333-1.044-2.333-2.333c0-1.289 1.045-2.333 2.333-2.333s2.333 1.044 2.333 2.333zm-2.333-12c-6.627 0-12 5.373-12 12s5.373 12 12 12 12-5.373 12-12-5.373-12-12-12zm6.958 14.886c-.115 2.545-1.532 3.955-4.071 4.072-.747.034-.986.042-2.887.042s-2.139-.008-2.886-.042c-2.544-.117-3.955-1.529-4.072-4.072-.034-.746-.042-.985-.042-2.886 0-1.901.008-2.139.042-2.886.117-2.544 1.529-3.955 4.072-4.071.747-.035.985-.043 2.886-.043s2.14.008 2.887.043c2.545.117 3.957 1.532 4.071 4.071.034.747.042.985.042 2.886 0 1.901-.008 2.14-.042 2.886z"/></svg>'
View.Icon.icons["twitch"] = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M10.224 17.806l1.776-1.776h3.343l2.09-2.09v-6.686h-10.03v8.776h2.821v1.776zm3.866-8.149h1.254v3.653h-1.254v-3.653zm-3.344 0h1.254v3.653h-1.254v-3.653zm1.254-9.657c-6.627 0-12 5.373-12 12s5.373 12 12 12 12-5.373 12-12-5.373-12-12-12zm6.687 14.567l-3.657 3.657h-2.716l-1.777 1.776h-1.88v-1.776h-3.344v-9.821l.941-2.403h12.433v8.567z"/></svg>'
View.Icon.icons["twitter"] = View.Icon.icons["x"] = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M12 0c-6.627 0-12 5.373-12 12s5.373 12 12 12 12-5.373 12-12-5.373-12-12-12zm6.066 9.645c.183 4.04-2.83 8.544-8.164 8.544-1.622 0-3.131-.476-4.402-1.291 1.524.18 3.045-.244 4.252-1.189-1.256-.023-2.317-.854-2.684-1.995.451.086.895.061 1.298-.049-1.381-.278-2.335-1.522-2.304-2.853.388.215.83.344 1.301.359-1.279-.855-1.641-2.544-.889-3.835 1.416 1.738 3.533 2.881 5.92 3.001-.419-1.796.944-3.527 2.799-3.527.825 0 1.572.349 2.096.907.654-.128 1.27-.368 1.824-.697-.215.671-.67 1.233-1.263 1.589.581-.07 1.135-.224 1.649-.453-.384.578-.87 1.084-1.433 1.489z"/></svg>'
View.Icon.icons["github"] = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M12 0c-6.627 0-12 5.373-12 12s5.373 12 12 12 12-5.373 12-12-5.373-12-12-12zm2.218 18.616c-.354.069-.468-.149-.468-.336v-1.921c0-.653-.229-1.079-.481-1.296 1.56-.173 3.198-.765 3.198-3.454 0-.765-.273-1.389-.721-1.879.072-.177.312-.889-.069-1.853 0 0-.587-.188-1.923.717-.561-.154-1.159-.231-1.754-.234-.595.003-1.193.08-1.753.235-1.337-.905-1.925-.717-1.925-.717-.379.964-.14 1.676-.067 1.852-.448.49-.722 1.114-.722 1.879 0 2.682 1.634 3.282 3.189 3.459-.2.175-.381.483-.444.936-.4.179-1.413.488-2.037-.582 0 0-.37-.672-1.073-.722 0 0-.683-.009-.048.426 0 0 .46.215.777 1.024 0 0 .405 1.25 2.353.826v1.303c0 .185-.113.402-.462.337-2.782-.925-4.788-3.549-4.788-6.641 0-3.867 3.135-7 7-7s7 3.133 7 7c0 3.091-2.003 5.715-4.782 6.641z"/></svg>'
View.Icon.icons["linkedin"] = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M12 0c-6.627 0-12 5.373-12 12s5.373 12 12 12 12-5.373 12-12-5.373-12-12-12zm-2 16h-2v-6h2v6zm-1-6.891c-.607 0-1.1-.496-1.1-1.109 0-.612.492-1.109 1.1-1.109s1.1.497 1.1 1.109c0 .613-.493 1.109-1.1 1.109zm8 6.891h-1.998v-2.861c0-1.881-2.002-1.722-2.002 0v2.861h-2v-6h2v1.093c.872-1.616 4-1.736 4 1.548v3.359z"/></svg>'
View.Icon.icons["facebook"] = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M12 0c-6.627 0-12 5.373-12 12s5.373 12 12 12 12-5.373 12-12-5.373-12-12-12zm3 8h-1.35c-.538 0-.65.221-.65.778v1.222h2l-.209 2h-1.791v7h-3v-7h-2v-2h2v-2.308c0-1.769.931-2.692 3.029-2.692h1.971v3z"/></svg>'
View.Icon.icons["kick"] = '<svg version="1.0" xmlns="http://www.w3.org/2000/svg" width="341.333" height="341.333" viewBox="0 0 256 256"><path d="M109 1.5C9.9 15.15-34.9 138.6 32.3 212.75c79.3 87.5 223.15 32.9 223.15-84.75 0-78.85-67.7-137.35-146.45-126.5zm3 71.5v16h16V73h14.9l.3-7.75.3-7.75 23.25-.25 23.25-.3v46.95l-7.75.3-7.75.3-.3 7.75-.3 7.75H159v16h15v15h16v47h-47v-16h-15v-15h-16v31H65v-69.85c0-38.4.3-70.1.65-70.5.4-.35 10.95-.65 23.5-.65H112v16z"/></svg>'
View.Icon.icons["tiktok"] = '<svg version="1.0" xmlns="http://www.w3.org/2000/svg" width="341.333" height="341.333" viewBox="0 0 256 256"><path d="M109 1.5C9.9 15.15-34.9 138.6 32.3 212.75c79.3 87.5 223.15 32.9 223.15-84.75 0-78.85-67.7-137.35-146.45-126.5zm47.95 53.05c4.4 13.5 14.45 22.25 29.3 25.5L192 81.3v31.75l-2.75-.65c-7.7-1.7-10.65-2.7-16.7-5.5-3.6-1.7-6.8-3.5-7.1-4-1.85-2.95-2.3 2.25-2.65 30.85-.55 39.25-1.85 44.2-14.75 57.35-39.45 40.05-103.95-6.25-79.4-56.95 8.1-16.75 30.05-29.2 47.1-26.65l4.25.6v25.55l-6.25-.05c-24.2-.2-33.05 31.55-11.9 42.6 13.2 6.9 29.55.1 33.05-13.7.75-2.95 1.1-22.45 1.1-59V48.95l9.65.25 9.65.3 1.65 5.05z"/></svg>'
View.Icon.icons["website"] = '<svg version="1.0" xmlns="http://www.w3.org/2000/svg" width="341.333" height="341.333" viewBox="0 0 128 128"><g transform="translate(0.000000,128.000000) scale(0.100000,-0.100000)"><path d="M520 1270 c-182 -33 -362 -169 -448 -340 -95 -190 -96 -389 0 -580 105 -210 332 -350 568 -350 348 0 640 292 640 640 0 396 -367 699 -760 630z m-270 -591 l17 -43 12 37 c7 21 19 44 27 52 14 14 44 11 44 -5 0 -4 7 -25 16 -46 l17 -39 14 43 c17 48 44 69 62 48 9 -11 6 -29 -14 -79 -15 -36 -33 -71 -40 -77 -23 -19 -49 -7 -64 28 -18 40 -24 40 -38 2 -13 -33 -38 -48 -60 -34 -17 10 -63 118 -63 145 0 20 19 30 39 19 8 -4 22 -27 31 -51z m320 0 l17 -43 12 37 c7 21 19 44 27 52 14 14 44 11 44 -5 0 -4 7 -25 16 -46 l17 -39 14 43 c17 48 44 69 62 48 9 -11 6 -29 -14 -79 -15 -36 -33 -71 -40 -77 -23 -19 -49 -7 -64 28 -18 40 -24 40 -38 2 -13 -33 -38 -48 -60 -34 -17 10 -63 118 -63 145 0 20 19 30 39 19 8 -4 22 -27 31 -51z m320 0 l17 -43 12 37 c7 21 19 44 27 52 14 14 44 11 44 -5 0 -4 7 -25 16 -46 l17 -39 14 43 c17 48 44 69 62 48 9 -11 6 -29 -14 -79 -15 -36 -33 -71 -40 -77 -23 -19 -49 -7 -64 28 -18 40 -24 40 -38 2 -13 -33 -38 -48 -60 -34 -17 10 -63 118 -63 145 0 20 19 30 39 19 8 -4 22 -27 31 -51z"/></g></svg>'

 

View.Icon.icons["chrome"] = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 48 48" height="48" width="48"><defs><linearGradient id="a" x1="3.2173" y1="15" x2="44.7812" y2="15" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#d93025"/><stop offset="1" stop-color="#ea4335"/></linearGradient><linearGradient id="b" x1="20.7219" y1="47.6791" x2="41.5039" y2="11.6837" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fcc934"/><stop offset="1" stop-color="#fbbc04"/></linearGradient><linearGradient id="c" x1="26.5981" y1="46.5015" x2="5.8161" y2="10.506" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#1e8e3e"/><stop offset="1" stop-color="#34a853"/></linearGradient></defs><circle cx="24" cy="23.9947" r="12" style="fill:#fff"/><path d="M3.2154,36A24,24,0,1,0,12,3.2154,24,24,0,0,0,3.2154,36ZM34.3923,18A12,12,0,1,1,18,13.6077,12,12,0,0,1,34.3923,18Z" style="fill:none"/><path d="M24,12H44.7812a23.9939,23.9939,0,0,0-41.5639.0029L13.6079,30l.0093-.0024A11.9852,11.9852,0,0,1,24,12Z" style="fill:url(#a)"/><circle cx="24" cy="24" r="9.5" style="fill:#1a73e8"/><path d="M34.3913,30.0029,24.0007,48A23.994,23.994,0,0,0,44.78,12.0031H23.9989l-.0025.0093A11.985,11.985,0,0,1,34.3913,30.0029Z" style="fill:url(#b)"/><path d="M13.6086,30.0031,3.218,12.006A23.994,23.994,0,0,0,24.0025,48L34.3931,30.0029l-.0067-.0068a11.9852,11.9852,0,0,1-20.7778.007Z" style="fill:url(#c)"/></svg>'
View.Icon.icons["safari"] = '<svg version="1.2" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">	<title>safari</title>	<defs>		<image  width="64" height="64" id="safari-image" href="data:image/png;base64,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"/>	</defs>	<style>	</style>	<use id="Background" href="#safari-image" x="0" y="0"/></svg>'
View.Icon.icons["brave"] = `<svg width="800px" height="800px" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" version="1.1"><g transform="scale(0.521)"><path style="fill:#F76F31;stroke:none;stroke-width:1;" d="m 66,14 60,0 14,16 10,-2 10,10 0,10 14,20 -18,70 a 20 20 0 0 1 -8,10 l -40,30 a 20 20 0 0 1 -24,0 l -40,-30 a 20 20 0 0 1 -8,-10 l -18,-70 14,-20 0,-10 10,-10 10,2 z" /><path style="fill:#FFF;stroke:none;" d="m 56,42 14,4 a 20 20 0 0 0 8,0 l 14,-4 a 20,20 0 0 1 8,0 l 14,4 a 20 20 0 0 0 8,0 l 14,-4 20,28 a 10 10 0 0 1 0,8 l -22,22 3,8 a 20 15 0 0 1 0,8 a 25 25 0 0 1 -8,8 a 8 8 0 0 1 -6,0 a 40 40 0 0 1 -20,-14 a 4 4 0 0 1 0,-4 l 12,-12 a 4 4 0 0 0 0,-4 l -4,-12 a 10 10 0 0 1 2,-7 a 40 40 0 0 1 24,-10 a 60 60 0 0 0 -30,6 l 4,24 a 40,40 0 0 1 -30,0 l 4,-24 a 60 60 0 0 0 -30,-6 a 40 40 0 0 1 24,10 a 10 10 0 0 1 2,7 l -4,12 a 4 4 0 0 0 0,4 l 12,12 a 4 4 0 0 1 0,4 a 40 40 0 0 1 -20,14 a 8 8 0 0 1 -6,0 a 25 25 0 0 1 -8,-8 a 20 15 0 0 1 0,-8 l 3,-8 -22,-22 a 10 10 0 0 1 0,-8 z" /><path style="fill:#FFF;stroke:none;" d="m 92,120 a 10 10 0 0 1 8,0 l 20,10 -24,20 -24,-20 z" /></g></svg>`
View.Icon.icons["firefox"] = `<svg width="800px" height="800px" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" version="1.1"><ellipse cx="50" cy="50" rx="24" ry="24" fill="#80e"/><path d="M50 42c-14-7-11-8-16-11-1-4-1-8 0-12-5 2-9 5-12 9-1-4-1.4-7-1-12C8 24 2 38 2 50c-0 31 26 49 48 49 22 0 48-16 48-49 0-5 0-9-3-16-9 21-23 40-45 40-8 0-23-4-23-25 7-2 16-3 23-7z" fill="#f73"/><path d="M50 42c-17 6-20-8-35 0 3 6 7 7 11 7 0 20 12 26 24 26 19 0 37-9 45-41-7-17-23-19-29-34-9 6-15 14-16 26 12 0 24 10 24 24 0 15-14 23-24 23-5 0-19-2-21-17 2-6 8-8 16-9 3-1 4-3 5-5z" fill="#fc3"/></svg>`

View.Icon.icons['opera'] = `<svg width="800px" height="800px" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M11.3953 23.8859C9.84219 22.0594 8.84688 19.3578 8.78125 16.3281V15.6719C8.84688 12.6422 9.85313 9.94063 11.3953 8.11406C13.4078 5.51094 16.3609 4.34063 19.6969 4.34063C21.7531 4.34063 23.6891 4.48281 25.3297 5.57656C22.8687 3.35625 19.6203 2.01094 16.0547 2H16C8.26719 2 2 8.26719 2 16C2 23.5031 7.90625 29.6391 15.3328 29.9891C15.5516 30 15.7812 30 16 30C19.5875 30 22.8578 28.6547 25.3297 26.4344C23.6891 27.5281 21.8625 27.5719 19.8062 27.5719C16.4813 27.5828 13.3969 26.5 11.3953 23.8859Z" fill="url(#paint0_linear_87_7112)"/><path d="M11.3955 8.11426C12.6752 6.59395 14.3377 5.68613 16.1533 5.68613C20.233 5.68613 23.5361 10.3018 23.5361 16.0111C23.5361 21.7205 20.233 26.3361 16.1533 26.3361C14.3377 26.3361 12.6861 25.4174 11.3955 23.908C13.408 26.5111 16.3939 28.1736 19.7189 28.1736C21.7643 28.1736 23.6893 27.5502 25.3299 26.4564C28.1955 23.8752 30.0002 20.1455 30.0002 16.0002C30.0002 11.8549 28.1955 8.1252 25.3299 5.56582C23.6893 4.47207 21.7752 3.84863 19.7189 3.84863C16.383 3.84863 13.3971 5.5002 11.3955 8.11426Z" fill="url(#paint1_linear_87_7112)"/><defs><linearGradient id="paint0_linear_87_7112" x1="13.6655" y1="2.4564" x2="13.6655" y2="29.5926" gradientUnits="userSpaceOnUse"><stop offset="0.3" stop-color="#FF1B2D"/><stop offset="0.4381" stop-color="#FA1A2C"/><stop offset="0.5939" stop-color="#ED1528"/><stop offset="0.7581" stop-color="#D60E21"/><stop offset="0.9272" stop-color="#B70519"/><stop offset="1" stop-color="#A70014"/></linearGradient><linearGradient id="paint1_linear_87_7112" x1="20.696" y1="4.05613" x2="20.696" y2="28.0566" gradientUnits="userSpaceOnUse"><stop stop-color="#9C0000"/><stop offset="0.7" stop-color="#FF4B4B"/></linearGradient></defs></svg>`
View.Icon.icons["edge"] = `<svg width="800px" height="800px" viewBox="0 0 27600 27600" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><linearGradient id="A" gradientUnits="userSpaceOnUse"/><linearGradient id="B" x1="6870" x2="24704" y1="18705" y2="18705" xlink:href="#A"><stop offset="0" stop-color="#0c59a4"/><stop offset="1" stop-color="#114a8b"/></linearGradient><linearGradient id="C" x1="16272" x2="5133" y1="10968" y2="23102" xlink:href="#A"><stop offset="0" stop-color="#1b9de2"/><stop offset=".16" stop-color="#1595df"/><stop offset=".67" stop-color="#0680d7"/><stop offset="1" stop-color="#0078d4"/></linearGradient><radialGradient id="D" cx="16720" cy="18747" r="9538" xlink:href="#A"><stop offset=".72" stop-opacity="0"/><stop offset=".95" stop-opacity=".53"/><stop offset="1"/></radialGradient><radialGradient id="E" cx="7130" cy="19866" r="14324" gradientTransform="matrix(.14843 -.98892 .79688 .1196 -8759 25542)" xlink:href="#A"><stop offset=".76" stop-opacity="0"/><stop offset=".95" stop-opacity=".5"/><stop offset="1"/></radialGradient><radialGradient id="F" cx="2523" cy="4680" r="20243" gradientTransform="matrix(-.03715 .99931 -2.12836 -.07913 13579 3530)" xlink:href="#A"><stop offset="0" stop-color="#35c1f1"/><stop offset=".11" stop-color="#34c1ed"/><stop offset=".23" stop-color="#2fc2df"/><stop offset=".31" stop-color="#2bc3d2"/><stop offset=".67" stop-color="#36c752"/></radialGradient><radialGradient id="G" cx="24247" cy="7758" r="9734" gradientTransform="matrix(.28109 .95968 -.78353 .22949 24510 -16292)" xlink:href="#A"><stop offset="0" stop-color="#66eb6e"/><stop offset="1" stop-color="#66eb6e" stop-opacity="0"/></radialGradient><path id="H" d="M24105 20053a9345 9345 0 01-1053 472 10202 10202 0 01-3590 646c-4732 0-8855-3255-8855-7432 0-1175 680-2193 1643-2729-4280 180-5380 4640-5380 7253 0 7387 6810 8137 8276 8137 791 0 1984-230 2704-456l130-44a12834 12834 0 006660-5282c220-350-168-757-535-565z"/><path id="I" d="M11571 25141a7913 7913 0 01-2273-2137 8145 8145 0 01-1514-4740 8093 8093 0 013093-6395 8082 8082 0 011373-859c312-148 846-414 1554-404a3236 3236 0 012569 1297 3184 3184 0 01636 1866c0-21 2446-7960-8005-7960-4390 0-8004 4166-8004 7820 0 2319 538 4170 1212 5604a12833 12833 0 007684 6757 12795 12795 0 003908 610c1414 0 2774-233 4045-656a7575 7575 0 01-6278-803z"/><path id="J" d="M16231 15886c-80 105-330 250-330 566 0 260 170 512 472 723 1438 1003 4149 868 4156 868a5954 5954 0 003027-839 6147 6147 0 001133-850 6180 6180 0 001910-4437c26-2242-796-3732-1133-4392-2120-4141-6694-6525-11668-6525-7011 0-12703 5635-12798 12620 47-3654 3679-6605 7996-6605 350 0 2346 34 4200 1007 1634 858 2490 1894 3086 2921 618 1067 728 2415 728 2952s-271 1333-780 1990z"/><use fill="url(#B)" xlink:href="#H"/><use fill="url(#D)" opacity=".35" xlink:href="#H"/><use fill="url(#C)" xlink:href="#I"/><use fill="url(#E)" opacity=".4" xlink:href="#I"/><use fill="url(#F)" xlink:href="#J"/><use fill="url(#G)" xlink:href="#J"/></svg>`

View.Icon.icons["desktop"] = `<svg version="1.2" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96"><defs><image width="512" height="512" id="desktop-image" href="data:image/png;base64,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JCQAACAhAQAACQkAAEhIAABAQgIAABISAACQkAAAgIQEAAAkJAAAICEBAAAJCQAASEgAAEBCAgAAEhIAAJCQAACAhHoGQKtVynwMAQCGo59791ivA9645cxTfvTYvuEsAgDm3MtOPvGUa749/TE9A+APr3jnw7XWYW0CAOZYKeXhaz75gWmP8RoAAEhIAABAQgIAABISAACQkAAAgIQEAAAkJAAAICEBAAAJCQAASEgAAEBCAgAAEhIAAJCQAACAhAQAACQkAAAgIQEAAAkJAABISAAAQEICAAASEgAAkJAAAICEBAAAJCQAACAhAQAACQkAAEhIAABAQgIAABISAACQkAAAgIQEAAAkJAAAICEBAAAJCQAASEgAAEBCAgAAEhIAAJCQAACAhAQAACQkAAAgIQEAAAkJAABIqGcA1Fq78zEEABiOfu7dfQRAHBrOHABgPpRSn+51TM8AaJVycDhzAID5UKPMPgA6rXh4OHMAgPlQojzS65ieAdCOzr3DmQMAzId2t31Pr2NKrwNqra07dj1wIGosH84sAGAOPX32hnUrSyl1uoN6PgJQSumWbv3O8HYBAHPoxl43/4g+PwegG3Hd7PcAAPOgr3t2XwFQS/srs9sCAMyH2q593bP7CoBzNp56V0R8d1aLAIA5Vm/bun799n6O7P+jgGtcNeM9AMCcqyX+rt9j+w6AA2P1qojo+b5CAGD+lYhHjxw39rl+j+87AC5av36ilPKpGa0CAOZWjT97/dq1h/s9fKBvA1zRPfKpiOj54QIAwHyq962Io58Z5IyBAmB8fHwyav2tiOj5/kIAYF7UUlrvHx8fnxzkpIECICJiy/j6r9eITw96HgAwfLXEJ8/esO6bg543cABERKysR38not42k3MBgKG5ZenEod+fyYkzCoDx8fHJUqfeViN8URAANGPn0Vb3FzZv3nxkJif3/DKg6Wy7b/eGUrrXR8TLZnMdAKB/NeLBqK03bR0/dedMrzGjRwCes3X81J1lqnVuRP3ebK4DAPTtB1E6F8zm5h8xywCIiDh706kPTR1ddFFEfG221wIApvXVycXtC7du2LB7thea1VMAP6nWWr67a/fv1lo/HhGLh3VdACAmasSVWzas+0Q/X/Xbj6EFwHNu37FnY0TnLyPi4mFfGwASura26+X9fslPv4YeAM/ZtvOBC0u3fiRKvH2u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"/></defs><style></style><use  href="#desktop-image" transform="matrix(.188,0,0,.188,0,0)"/></svg>`
View.Icon.icons["android"] = `<svg version="1.2" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96"><defs><image width="128" height="128" id="android-image" href="data:image/png;base64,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"/></defs><style></style><use  href="#android-image" transform="matrix(.75,0,0,.75,0,0)"/></svg>`
View.Icon.icons["iphone"] = View.Icon.icons["ipad"] = `<svg version="1.2" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96"><defs><image width="128" height="128" id="iphone-image" href="data:image/png;base64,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"/></defs><style></style><use  href="#iphone-image" transform="matrix(.75,0,0,.75,0,0)"/></svg>`


View.Icon.icons["game"] = `<svg xmlns="http://www.w3.org/2000/svg" height="1em" viewBox="0 -960 960 960" width="1em" fill="currentColor"><path d="M182-200q-51 0-79-35.5T82-322l42-300q9-60 53.5-99T282-760h396q60 0 104.5 39t53.5 99l42 300q7 51-21 86.5T778-200q-21 0-39-7.5T706-230l-90-90H344l-90 90q-15 15-33 22.5t-39 7.5Zm16-86 114-114h336l114 114q2 2 16 6 11 0 17.5-6.5T800-304l-44-308q-4-29-26-48.5T678-680H282q-30 0-52 19.5T204-612l-44 308q-2 11 4.5 17.5T182-280q2 0 16-6Zm482-154q17 0 28.5-11.5T720-480q0-17-11.5-28.5T680-520q-17 0-28.5 11.5T640-480q0 17 11.5 28.5T680-440Zm-80-120q17 0 28.5-11.5T640-600q0-17-11.5-28.5T600-640q-17 0-28.5 11.5T560-600q0 17 11.5 28.5T600-560ZM310-440h60v-70h70v-60h-70v-70h-60v70h-70v60h70v70Zm170-40Z"></path></svg>`
View.Icon.icons["application"] = `<svg xmlns="http://www.w3.org/2000/svg" height="1em" viewBox="0 -960 960 960" width="1em" fill="currentColor"><path d="M520-600v-240h320v240H520ZM120-440v-400h320v400H120Zm400 320v-400h320v400H520Zm-400 0v-240h320v240H120Zm80-400h160v-240H200v240Zm400 320h160v-240H600v240Zm0-480h160v-80H600v80ZM200-200h160v-80H200v80Zm160-320Zm240-160Zm0 240ZM360-280Z"></path></svg>`
View.Icon.icons["education"] = `<svg xmlns="http://www.w3.org/2000/svg" height="1em" viewBox="0 -960 960 960" width="1em" fill="currentColor"><path d="M480-120 200-272v-240L40-600l440-240 440 240v320h-80v-276l-80 44v240L480-120Zm0-332 274-148-274-148-274 148 274 148Zm0 241 200-108v-151L480-360 280-470v151l200 108Zm0-241Zm0 90Zm0 0Z"></path></svg>`
View.Icon.icons["business"] = View.Icon.icons["service"] = `<svg xmlns="http://www.w3.org/2000/svg" height="1em" viewBox="0 -960 960 960" width="1em" fill="currentColor"><path d="M160-120q-33 0-56.5-23.5T80-200v-440q0-33 23.5-56.5T160-720h160v-80q0-33 23.5-56.5T400-880h160q33 0 56.5 23.5T640-800v80h160q33 0 56.5 23.5T880-640v440q0 33-23.5 56.5T800-120H160Zm240-600h160v-80H400v80Zm400 360H600v80H360v-80H160v160h640v-160Zm-360 0h80v-80h-80v80Zm-280-80h200v-80h240v80h200v-200H160v200Zm320 40Z"></path></svg>`
View.Icon.icons["demo"] = `<svg xmlns="http://www.w3.org/2000/svg" height="1em" viewBox="0 -960 960 960" width="1em" fill="currentColor"><path d="m480-400-80-80 80-80 80 80-80 80Zm-85-235L295-735l185-185 185 185-100 100-85-85-85 85ZM225-295 40-480l185-185 100 100-85 85 85 85-100 100Zm510 0L635-395l85-85-85-85 100-100 185 185-185 185ZM480-40 295-225l100-100 85 85 85-85 100 100L480-40Z"></path></svg>`
View.Icon.icons["theme"] = `<svg xmlns="http://www.w3.org/2000/svg" height="1em" viewBox="0 -960 960 960" width="1em" fill="currentColor"><path d="M480-80q-82 0-155-31.5t-127.5-86Q143-252 111.5-325T80-480q0-83 32.5-156t88-127Q256-817 330-848.5T488-880q80 0 151 27.5t124.5 76q53.5 48.5 85 115T880-518q0 115-70 176.5T640-280h-74q-9 0-12.5 5t-3.5 11q0 12 15 34.5t15 51.5q0 50-27.5 74T480-80Zm0-400Zm-220 40q26 0 43-17t17-43q0-26-17-43t-43-17q-26 0-43 17t-17 43q0 26 17 43t43 17Zm120-160q26 0 43-17t17-43q0-26-17-43t-43-17q-26 0-43 17t-17 43q0 26 17 43t43 17Zm200 0q26 0 43-17t17-43q0-26-17-43t-43-17q-26 0-43 17t-17 43q0 26 17 43t43 17Zm120 160q26 0 43-17t17-43q0-26-17-43t-43-17q-26 0-43 17t-17 43q0 26 17 43t43 17ZM480-160q9 0 14.5-5t5.5-13q0-14-15-33t-15-57q0-42 29-67t71-25h70q66 0 113-38.5T800-518q0-121-92.5-201.5T488-800q-136 0-232 93t-96 227q0 133 93.5 226.5T480-160Z"></path></svg>`
View.Icon.icons["bot"] = `<svg xmlns="http://www.w3.org/2000/svg" height="1em" viewBox="0 -960 960 960" width="1em" fill="currentColor"><path d="M160-120v-200q0-33 23.5-56.5T240-400h480q33 0 56.5 23.5T800-320v200H160Zm200-320q-83 0-141.5-58.5T160-640q0-83 58.5-141.5T360-840h240q83 0 141.5 58.5T800-640q0 83-58.5 141.5T600-440H360ZM240-200h480v-120H240v120Zm120-320h240q50 0 85-35t35-85q0-50-35-85t-85-35H360q-50 0-85 35t-35 85q0 50 35 85t85 35Zm0-80q17 0 28.5-11.5T400-640q0-17-11.5-28.5T360-680q-17 0-28.5 11.5T320-640q0 17 11.5 28.5T360-600Zm240 0q17 0 28.5-11.5T640-640q0-17-11.5-28.5T600-680q-17 0-28.5 11.5T560-640q0 17 11.5 28.5T600-600ZM480-200Zm0-440Z"></path></svg>`
View.Icon.icons["market"] = View.Icon.icons["all apps"] = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" style="wxth: 100%;height:100%"><path fill="#DE11BA" d="M96.96 501.84q-14.688 0-25.704-11.016t-11.016-25.704v-318.24q0-14.688 11.016-25.704t25.704-11.016h67.32v-6.12q0-38.556 26.622-65.178T256.08 12.24q38.556 0 65.178 26.622T347.88 104.04v6.12h67.32q14.688 0 25.704 11.016t11.016 25.704v318.24q0 14.688-11.016 25.704t-25.704 11.016H96.96Zm0-36.72h318.24v-318.24H347.88v55.08q0 7.803-5.3122 13.0784-5.306 5.2816-13.158 5.2816-7.8458 0-13.0478-5.2816-5.202-5.2754-5.202-13.0784v-55.08H201v55.08q0 7.803-5.3122 13.0784-5.306 5.2816-13.158 5.2816-7.8458 0-13.0478-5.2816-5.202-5.2754-5.202-13.0784v-55.08H96.96v318.24Zm104.04-354.96h110.16v-6.12q0-23.256-15.912-39.168t-39.168-15.912q-23.256 0-39.168 15.912t-15.912 39.168v6.12ZM96.96 465.12v-318.24 318.24Z"></path><rect fill="#DE11BA" x="91" y="140" width="331" height="355"></rect><path x="left-eye-up"   class="eye" d="M219.2 239l0-54.4M219.2 239l0 54.4M292.8 239l0-54.4M292.8 239l0 54.4M255.432 426.1396C272.6184 426.1396 285.9509 421.8839 291.0845 419.9644 331.0075 405.01 358.8852 364.3132 362.1142 316.288M256.4885 426.1396C239.3021 426.1396 225.9696 421.8839 220.836 419.9644 180.913 405.01 153.0353 364.3132 149.8063 316.288" stroke-width="24" stroke-linecap="round" stroke="#FFFFFF" fill="transparent"></path></svg>`
View.Icon.icons["shopping"] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#FFFFFF"><path d="M 200 -80 q -33 0 -56.5 -23.5 T 120 -160 v -480 q 0 -33 23.5 -56.5 T 200 -720 h 80 q 0 -83 58.5 -141.5 T 480 -920 q 83 0 141.5 58.5 T 680 -720 h 80 q 33 0 56.5 23.5 T 840 -640 v 480 q 0 33 -23.5 56.5 T 760 -80 H 200 Z m 1 -80 h 560 v -480 H 200 v 480 Z m 160 -560 h 240 q 0 -50 -35 -85 t -85 -35 q -50 0 -85 35 t -35 85 Z M 200 -160 v -480 v 480 Z m 279 -40 q 74 0 134 -49 t 59 -110 q 0 -17 -11 -29 t -28 -12 q -14 0 -25 9 t -16 27 q -11 38 -43 61 t -70 23 q -38 0 -70.5 -23 t -42.5 -61 q -5 -19 -15 -27.5 t -24 -8.5 q -17 0 -28.5 12 t -11.5 29 q 0 61 59 110 t 133 49 Z M 380 -580 a 10 10 0 0 1 60 0 v 100 a 10 10 0 0 1 -60 0 z M 520 -580 a 10 10 0 0 1 60 0 v 100 a 10 10 0 0 1 -60 0 z"/></svg>`

View.Icon.icons["friendship"] = View.Icon.icons["person-add"]
View.Icon.icons["tools"] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#888"><path d="m358.15-505.84 88.7-89.31-69.08-69.7-24.08 24.08q-8.31 8.31-20.58 8.81-12.26.5-21.57-8.81t-9.31-21.38q0-12.08 9.31-21.39L335-707l-61.54-61.54-89.31 89.31 174 173.39Zm320.7 321.3 89.3-89.31-61.54-61.54-24.07 23.47q-8.93 8.92-20.89 9.11-11.96.19-21.27-9.11-9.3-9.31-9.3-21.08 0-11.77 9.3-21.08l23.47-24.07-69.31-68.7-88.7 88.7 173.01 173.61ZM697.46-760l63.16 63.15L697.46-760Zm-521.3 620q-15.47 0-25.81-10.35Q140-160.69 140-176.16V-273q0-7.23 2.62-13.77 2.61-6.54 8.23-12.15l164.54-164.54-181.47-181.85Q120-659.23 120-679.23t13.92-33.92l105.62-105.62q13.92-13.92 33.92-13.61 20 .3 33.92 14.23l182.85 181.84 164.85-165.46q9.31-9.31 20.46-13.77 11.15-4.46 23.31-4.46 12.15 0 23.3 4.46 11.16 4.46 20.46 13.77l59.16 60.93q9.31 9.3 13.57 20.46 4.27 11.15 4.27 23.3 0 12.16-4.27 22.81-4.26 10.65-13.57 19.96L637.69-489.23l181.08 181.85q13.92 13.92 13.92 33.92t-13.92 33.92L713.15-133.92Q699.23-120 679.23-120t-33.92-13.92L463.46-315.39 298.92-150.85q-5.61 5.62-12.15 8.23Q280.23-140 273-140h-96.84ZM200-200h62.54l392.38-391.77-63.15-63.15L200-262.54V-200Zm423.85-423.23-32.08-31.69 63.15 63.15-31.07-31.46Z"/></svg>`
View.Icon.icons["tuition"] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#888"><path d="M480-252.31q-59.08 0-113.92 19.04-54.85 19.04-101.47 57.88.77 5.47 4.24 9.81 3.46 4.35 7.69 5.58h406.54q4.23-1.23 7.69-5.58 3.46-4.34 4.23-9.81-45.85-38.84-100.69-57.88-54.85-19.04-114.31-19.04Zm0-60q69 0 129 21t111 59v-555.38q0-4.62-3.85-8.46-3.84-3.85-8.46-3.85H252.31q-4.62 0-8.46 3.85-3.85 3.84-3.85 8.46v555.38q51-38 111-59t129-21Zm0-146.15q-28.85 0-49.42-20.58Q410-499.61 410-528.46t20.58-49.42q20.57-20.58 49.42-20.58t49.42 20.58Q550-557.31 550-528.46t-20.58 49.42q-20.57 20.58-49.42 20.58ZM252.31-100Q222-100 201-121q-21-21-21-51.31v-615.38Q180-818 201-839q21-21 51.31-21h455.38Q738-860 759-839q21 21 21 51.31v615.38Q780-142 759-121q-21 21-51.31 21H252.31ZM480-398.46q54.15 0 92.08-37.92Q610-474.31 610-528.46t-37.92-92.08q-37.93-37.92-92.08-37.92t-92.08 37.92Q350-582.61 350-528.46t37.92 92.08q37.93 37.92 92.08 37.92Zm0-130Z"/></svg>`

View.Icon.icons["library-add"]= `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#888"><path d="M550-410q12.77 0 21.38-8.62Q580-427.23 580-440v-90h90q12.77 0 21.38-8.62Q700-547.23 700-560t-8.62-21.38Q682.77-590 670-590h-90v-90q0-12.77-8.62-21.38Q562.77-710 550-710t-21.38 8.62Q520-692.77 520-680v90h-90q-12.77 0-21.38 8.62Q400-572.77 400-560t8.62 21.38Q417.23-530 430-530h90v90q0 12.77 8.62 21.38Q537.23-410 550-410ZM322.31-260Q292-260 271-281q-21-21-21-51.31v-455.38Q250-818 271-839q21-21 51.31-21h455.38Q808-860 829-839q21 21 21 51.31v455.38Q850-302 829-281q-21 21-51.31 21H322.31Zm0-60h455.38q4.62 0 8.46-3.85 3.85-3.84 3.85-8.46v-455.38q0-4.62-3.85-8.46-3.84-3.85-8.46-3.85H322.31q-4.62 0-8.46 3.85-3.85 3.84-3.85 8.46v455.38q0 4.62 3.85 8.46 3.84 3.85 8.46 3.85Zm-140 200Q152-120 131-141q-21-21-21-51.31v-485.38q0-12.77 8.62-21.39 8.61-8.61 21.38-8.61t21.39 8.61q8.61 8.62 8.61 21.39v485.38q0 4.62 3.85 8.46 3.84 3.85 8.46 3.85h485.38q12.77 0 21.39 8.61 8.61 8.62 8.61 21.39 0 12.77-8.61 21.38-8.62 8.62-21.39 8.62H182.31ZM310-800v480-480Z"/></svg>`

View.Icon.icons["badge"] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#8884"><path d="m363-310 117-71 117 71-31-133 104-90-137-11-53-126-53 126-137 11 104 90-31 133ZM480-28 346-160H160v-186L28-480l132-134v-186h186l134-132 134 132h186v186l132 134-132 134v186H614L480-28Zm0-112 100-100h140v-140l100-100-100-100v-140H580L480-820 380-720H240v140L140-480l100 100v140h140l100 100Zm0-340Z"/></svg>`


View.Icon.icons["turbostore"] = View.Icon.icons["turbo"] = `<svg fill="currentColor" style="width:1.5em;height:1.5em" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect stroke-width="0" rx="512" height="412" width="412" y="50" x="50" stroke="#FFF" fill="#DE11BA"></rect>
  <path d="m210,178 l 0,-68" stroke-width="18" stroke-linecap="round" stroke="#FFF" fill="transparent"></path>
  <path d="m210,178 l 0,68" stroke-width="18" stroke-linecap="round" stroke="#FFF" fill="transparent"></path>
  <path d="m302,178 l 0,-68" stroke-width="18" stroke-linecap="round" stroke="#FFF" fill="transparent"></path>
  <path d="m302,178 l 0,68" stroke-width="18" stroke-linecap="round" stroke="#FFF" fill="transparent"></path>
  <path d="M 255.29 411.9245 C 276.773 411.9245 293.4386 406.6049 299.8556 404.2055 C 349.7594 385.5125 384.6065 334.6415 388.6427 274.61" stroke-width="18" stroke-linecap="round" stroke="#FFF" fill="none"></path>
  <path d="M256.6106 411.9245C235.1276 411.9245 218.462 406.6049 212.045 404.2055 162.1412 385.5125 127.2941 334.6415 123.2579 274.61" stroke-width="18" stroke-linecap="round" stroke="#FFF" fill="none"></path>
</svg>`


View.Icon.icons["profile slide"] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#8884"><path d="M120-574v-85l181-181h85L120-574Zm0-196v-70h70l-70 70Zm527 67q-10-11-21.5-21.5T602-743l97-97h85L647-703ZM220-361l77-77q7 11 14.5 20t16.5 17q-28 7-56.5 17.5T220-361Zm480-197v-2q0-19-3-37t-9-35l152-152v86L700-558ZM436-776l65-64h85l-64 64q-11-2-21-3t-21-1q-11 0-22 1t-22 3ZM120-375v-85l144-144q-2 11-3 22t-1 22q0 11 1 21t3 20L120-375Zm709 83q-8-12-18.5-23T788-335l52-52v85l-11 10Zm-116-82q-7-3-14-5.5t-14-4.5q-9-3-17.5-6t-17.5-5l190-191v86L713-374Zm-233-26q-66 0-113-47t-47-113q0-66 47-113t113-47q66 0 113 47t47 113q0 66-47 113t-113 47Zm56.5-103.5Q560-527 560-560t-23.5-56.5Q513-640 480-640t-56.5 23.5Q400-593 400-560t23.5 56.5Q447-480 480-480t56.5-23.5ZM160-160v-31q0-34 17-63t47-44q51-26 115.5-44T480-360q76 0 140.5 18T736-298q30 15 47 44t17 63v31q0 17-11.5 28.5T760-120H200q-17 0-28.5-11.5T160-160Zm81-40h478q-2-9-7-15.5T699-226q-36-18-91.5-36T480-280q-72 0-127.5 18T261-226q-8 4-13 11t-7 15Zm239 0Zm0-360Z"/></svg>`

View.Icon.icons["event"] = `<svg xmlns="http://www.w3.org/2000/svg" height="1em" viewBox="0 -960 960 960" width="1em" fill="currentColor"><path d="M438-226 296-368l58-58 84 84 168-168 58 58-226 226ZM200-80q-33 0-56.5-23.5T120-160v-560q0-33 23.5-56.5T200-800h40v-80h80v80h320v-80h80v80h40q33 0 56.5 23.5T840-720v560q0 33-23.5 56.5T760-80H200Zm0-80h560v-400H200v400Zm0-480h560v-80H200v80Zm0 0v-80 80Z"></path></svg>`




View.Icon.icons['deployed code'] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#888"><path d="M440-183v-274L200-596v274l240 139Zm80 0 240-139v-274L520-457v274Zm-40-343 237-137-237-137-237 137 237 137ZM160-252q-19-11-29.5-29T120-321v-318q0-22 10.5-40t29.5-29l280-161q19-11 40-11t40 11l280 161q19 11 29.5 29t10.5 40v318q0 22-10.5 40T800-252L520-91q-19 11-40 11t-40-11L160-252Zm320-228Z"/></svg>`
View.Icon.icons['minimize'] = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#888"><path d="M280-120q-17 0-28.5-11.5T240-160q0-17 11.5-28.5T280-200h400q17 0 28.5 11.5T720-160q0 17-11.5 28.5T680-120H280Z"/></svg>`



//@ Icons.Flags

View.Icon.icons["flag-tr"] = `<svg xmlns="http://www.w3.org/2000/svg" id="flag-icons-tr" viewBox="0 0 640 480"><g fill-rule="evenodd"><path fill="#e30a17" d="M0 0h640v480H0z"/>    <path fill="#fff" d="M407 247.5c0 66.2-54.6 119.9-122 119.9s-122-53.7-122-120 54.6-119.8 122-119.8 122 53.7 122 119.9"/>    <path fill="#e30a17" d="M413 247.5c0 53-43.6 95.9-97.5 95.9s-97.6-43-97.6-96 43.7-95.8 97.6-95.8 97.6 42.9 97.6 95.9z"/>    <path fill="#fff" d="m430.7 191.5-1 44.3-41.3 11.2 40.8 14.5-1 40.7 26.5-31.8 40.2 14-23.2-34.1 28.3-33.9-43.5 12-25.8-37z"/>  </g></svg>`
View.Icon.icons["flag-az"] = `<svg xmlns="http://www.w3.org/2000/svg" id="flag-icons-az" viewBox="0 0 640 480">  <path fill="#3f9c35" d="M.1 0h640v480H.1z"/>  <path fill="#ed2939" d="M.1 0h640v320H.1z"/>  <path fill="#00b9e4" d="M.1 0h640v160H.1z"/>  <circle cx="304" cy="240" r="72" fill="#fff"/>  <circle cx="320" cy="240" r="60" fill="#ed2939"/>  <path fill="#fff" d="m384 200 7.7 21.5 20.6-9.8-9.8 20.7L424 240l-21.5 7.7 9.8 20.6-20.6-9.8L384 280l-7.7-21.5-20.6 9.8 9.8-20.6L344 240l21.5-7.7-9.8-20.6 20.6 9.8z"/></svg>`



Object.defineProperty(Element.prototype, "icon", {
  "set":function(v){ 
    this.setAttribute("icon",v)
    this.append( View.Icon(v) )
  }
})

//@ 1.Views/LeftMenu.js @//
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


Api.databases().then(e=>{
  View.Databases(e)
})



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

View.Tables.Show = function(db){
  View.ActiveDatabase = db;
  Api.tables(db).then(e=>{
    const tableColumn = "Tables_in_" + db;
    View.Tables({
      database: db,
      response: (e.rows || []).map(row => ({name: row[tableColumn]}))
    })
  })
  $("#database__"+db).toggle("hide")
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


Api.Queries = {}
Api.Queries.CreateDB = function(prop){
  return "CREATE DATABASE `"+prop.db+"`"
}


Elementer.when("[api]",function(){
  let val = this.attr("api")
  $("button",this).onclick = ()=>{
    let prop = Object.fromEntries( $$("input",this).map(e=>[e.getAttribute('name'),e.value]) )
    debugger
    Api.query(Api.Queries[val](prop))
  }
})




//@ 1.Views/Table.js @//

Modal.CrateDatabase = function(){
  Modal({
    title  : "Create Database",
    text   : Renderer.render(`
<div flex-cx style="font-size:1.2em;" api="CreateDB">
  <input  padding            round light placeholder="DataBase name" name="db"></input>
  <button padding hover down round color>Create</button>
</div>    
    `)()
  })
}


/*

ORDER ... | DELETE | KEY (NONE,PRIMARY,UNIQUE,INDEX,FULLTEXT) | NAME | TYPE (INT, VARCHAR, TEXT, DATE, DATETIME, TIMESTAMP, TIME, YEAR, FLOAT, DOUBLE, DECIMAL) | LENGTH | DEF [+],[-] | [DEFAULT]


*/
Modal.CreateTable = function(dbName, existingTable, schema){
  const isEditing = Boolean(existingTable);
  const editor = Renderer.render(`
<div style="display:flex;flex-direction:column;gap:.75em;height:100%;min-height:0;">
  <label style="display:flex;align-items:center;gap:.75em;">
    <span>Table name</span>
    <input name="table" placeholder="Table name" autocomplete="off" .value="{_.tableName}" .readOnly="{_.isEditing}" style="flex:1;min-width:0;padding:.5em;background:#1e1e1e;border:1px solid #555;border-radius:.25em;cursor:text;" />
  </label>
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
    const sql = "CREATE TABLE " + qualifiedTable + " (\n  " + definitions.join(",\n  ") + "\n);";
    modal.close.click();
    Api.query(sql,dbName)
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
  
