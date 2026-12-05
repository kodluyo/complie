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