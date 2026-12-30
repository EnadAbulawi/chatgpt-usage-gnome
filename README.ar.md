# ChatGPT Usage — GNOME Shell

إضافة محلية لمراقبة الاستهلاك الفعلي عبر واجهة Codex app-server الرسمية. الإصدار 1.1.0.

## المتطلبات
- Fedora مع جلسة GNOME Shell (مصممة لإصدار 51.2؛ لم تُختبر على جلسة رسومية فعلية).
- Python 3، وCodex CLI حديث يدعم account/rateLimits/read وaccount/usage/read.
- تسجيل دخول Codex بحساب ChatGPT وليس API key فقط. لا يلزم مفتاح API إضافي.
- اتصال إنترنت للقراءة من الخدمة.

## التثبيت

بعد فك ملف الحزمة، افتح Terminal داخل مجلد chatgpt-usage:

```bash
codex --version
codex login status
bash install.sh
```

إذا لم يكن Codex مثبتًا، استخدم تعليمات التثبيت الرسمية:
https://developers.openai.com/codex/cli/

إذا لم تكن مسجلًا، نفّذ `codex login` واختر حساب ChatGPT الذي تستخدمه مع Codex.

على Wayland، إن تعذر تفعيل الإضافة فورًا، سجّل الخروج ثم الدخول (لا تستخدم Alt+F2 ثم r، فهي لا تعيد تشغيل Shell على Wayland). ثم:

```bash
gnome-extensions enable chatgpt-usage@athar.local
gnome-extensions prefs chatgpt-usage@athar.local
```

لترقية نسخة مثبتة بعد مراجعة الملفات، استخدم `bash install.sh --force` ثم سجّل الخروج والدخول. لا حاجة إلى sudo.

بديل: ثبت ملف shell-extension.zip الموجود داخل الحزمة مباشرة عبر gnome-extensions install ثم فعّل الإضافة.

## الاستخدام
- الشريط العلوي: المتبقي في كل نافذة حسب مدة النافذة التي أبلغ عنها الخادم. من الإعدادات يمكن عرض المستهلك بدلًا من المتبقي.
- القائمة: النسبة المستهلكة والمتبقية، شريط ملون، وقت التجديد المحلي والمدة المتبقية.
- Tokens اليوم وآخر سبعة أيام: مجموع السجلات اليومية المتاحة فقط، باستخدام أيام UTC (اليوم مع الأيام الستة السابقة). إذا غابت أيام يظهر عدد الأيام المتاحة، ولا يفترض أن الغياب يعني صفرًا.
- الفواصل الزمنية: التحديث كل دقيقة افتراضيًا، ويمكن تغييره من 60 إلى 900 ثانية. العد التنازلي يتجدد أثناء فتح القائمة كل 30 ثانية.
- الإشعارات: 80% و90% و100% من النافذة؛ لا تكرار للمستوى نفسه داخل نفس النافذة في جلسة تشغيل الإضافة. عند إعادة التفعيل قد يتكرر إشعار.
- أزرار تحديث يدوي وتفضيلات ورابط ChatGPT (ثم Settings → Usage).
- لا توجد نافذة عائمة منفصلة على سطح المكتب؛ الواجهة مؤشر أصلي في الشريط العلوي وقائمة GNOME.

## إذا لم تظهر الأرقام

```bash
command -v codex
codex login status
python3 ~/.local/share/gnome-shell/extensions/chatgpt-usage@athar.local/usage.py
gnome-extensions info chatgpt-usage@athar.local
journalctl --user -b -f -o cat | grep -Ei 'chatgpt-usage|gnome-shell'
```

إذا كان Codex مثبتًا عبر nvm أو مدير نسخ لا يصل مساره إلى GNOME Shell، انسخ المسار من `command -v codex` وألصقه في Preferences → Codex executable path. إذا كان الملف يعتمد على Node من nvm، تأكد من إمكانية تشغيله من بيئة جلسة GNOME أو استخدم تثبيت Codex الرسمي المستقل. يمكن أيضًا تمرير المسار كوسيط إلى usage.py للتشخيص.
إذا ظهرت نسبة الحصة لكن لا تظهر Tokens، قد تكون نسخة CLI قديمة أو الحساب لا يوفر سجلات الأيام. لا تتعامل الإضافة مع غياب البيانات على أنه صفر. في حال تغير مخطط RPC، حدّث Codex ثم اختبر مجددًا.

## الحماية والخصوصية

- الواجهة GJS/JavaScript؛ مساعد صغير Python 3 يتخاطب مع Codex عبر stdin/stdout دون WebSocket أو خادم خارجي.
- يرسل initialize وinitialized وطلبَي قراءة الحساب فقط؛ لا يبدأ محادثة أو ينفذ أوامر للنموذج أو يستهلك أرصدة إعادة الضبط أو يطلب موافقات.
- لا يقرأ ملف auth.json ولا يستخرج Cookies أو كلمات المرور أو مفاتيح API. يستخدم Codex تسجيل دخوله وإعداداته المعتادة.
- لا يكتب بيانات الاستخدام إلى القرص ولا يرسلها إلى طرف ثالث. إعدادات التفضيلات فقط تحفظ محليًا عبر GSettings.
- لا يحتفظ باستجابة خام أو يسجل رسائل خطأ قد تحمل بيانات حساسة. تُعرض بيانات مجمعة فقط. لا يوجد سجل دائم للاستخدام.
- يستخدم subprocess بلا shell، ولا يقبل مسارًا غير قابل للتنفيذ. عيّن فقط ملف Codex تنفيذيًا تثق به، وراجع إعدادات Codex ومزودي الخدمة لديك.
- ينهي عملية app-server بعد كل جلب، ويمنع تداخل الطلبات، ويوقف المؤقتات عند التعطيل. إذا فشل الطلب تُستبدل البيانات بحالة غير متاحة بدل عرض بيانات قديمة كأنها حديثة.
- عداد Tokens ليس نسبة استهلاك الاشتراك ولا قيمة مالية، وقد لا يشمل كل نشاط ChatGPT خارج السجلات التي يعيدها Codex. لا تفترض الإضافة فترة 5 ساعات وأسبوع لكل الخطط؛ تتحقق من مدة النافذة الفعلية.

## الاختبار والتطوير

```bash
python3 -m unittest discover -s tests -v
node --input-type=module --check < extension/extension.js
node --input-type=module --check < extension/prefs.js
glib-compile-schemas --strict extension/schemas
```

بنية الملفات:
- extension/extension.js: مؤشر Shell والقائمة ودورة الحياة.
- extension/prefs.js: صفحة التفضيلات.
- extension/usage.py: التحقق من مسار Codex، بروتوكول JSONL، وتلخيص الاستجابة.
- extension/schemas/: إعدادات محلية.
- extension/stylesheet.css: ألوان وتصميم Shell.
- tests/: اختبارات للبروتوكول والبيانات.

لإعادة بناء ملف التثبيت بعد تعديل المصدر:

```bash
bash build.sh
```

## الإزالة

```bash
bash uninstall.sh
```

اختياريًا، لإعادة تفضيلات الإضافة للوضع الافتراضي قبل إزالتها:
```bash
dconf reset -f /org/gnome/shell/extensions/chatgpt-usage/
```

لا يمس حذف الإضافة حساب Codex أو بياناته.

## مراجع
- https://learn.chatgpt.com/docs/app-server
- https://github.com/openai/codex/blob/main/codex-rs/app-server/README.md
- https://gjs.guide/extensions/

مشروع مستقل، غير تابع لـ OpenAI أو GNOME.

ملاحظة توافق GNOME 51: استُخدمت خاصية orientation الجديدة بدل vertical المحذوفة، وعمليات enable/disable متزامنة.
https://gjs.guide/extensions/upgrading/gnome-shell-51.html

## تحديث 1.1.0 — واجهة GNOME محسّنة

- بطاقات مدمجة عالية التباين، مؤشرات دائرية أصلية ترسم عبر St.DrawingArea، وعرض نسبة المتبقي أو المستهلك وفق التفضيل السابق.
- حركة قصيرة للانتقال بين النسب أثناء فتح القائمة فقط، مع احترام إعدادات تقليل الحركة.
- أرقام Tokens مختصرة مع الرقم الكامل أسفلها؛ الأيام UTC كما في النسخة السابقة.
- أزرار تحديث وإعدادات وفتح ChatGPT مدمجة، وأيقونة مؤشر خاصة.
- ألوان فاتحة وداكنة تتبع لون النص في ثيم قائمة Shell. التباين داخل البطاقات مستقل عن تأثيرات شفافية الثيم الخارجي.
- آلية جلب الاستهلاك وملفات التفضيلات دون تغيير.

إذا كانت نسخة 1.0 مثبتة:
```bash
gnome-extensions disable chatgpt-usage@athar.local
bash install.sh --force
```
سجّل الخروج من GNOME ثم الدخول لتحديث كود Shell المحمّل، ثم فعّلها بالأمر:
```bash
gnome-extensions enable chatgpt-usage@athar.local
```
نفس UUID ومخطط التفضيلات؛ لا تسجّل الخروج من Codex ولا تحذف الإضافة أو إعداداتها.

اختبارات العرض الجديدة:
```bash
node tests/test-format.mjs
```

## النشر والتوافق

راجع [الدليل الإنجليزي](README.md) لجدول الواجهات المدعومة، المتطلبات، وطريقة تنزيل ملف التثبيت مباشرة من GitHub. النسخة 1.1 مجهزة للنشر؛ لم يُتحقق بعد من واجهتها الرسومية على GNOME 51.2، بخلاف النسخة 1.0 التي عُرضت وهي تعمل.
