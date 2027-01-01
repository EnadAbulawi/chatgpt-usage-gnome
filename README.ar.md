# ChatGPT Usage لسطح مكتب GNOME

إضافة تعرض حدود استخدام حساب Codex في الشريط العلوي دون فتح ChatGPT أو الطرفية. تعرض النسبة المتبقية، وموعد التجديد، والتوكنات التي يبلغ عنها Codex، مع تحديث تلقائي كل 60 ثانية افتراضيًا، وتنبيهات اختيارية عند استهلاك 80% و90% و100%.

[English](README.md) · [الإصدارات](https://github.com/EnadAbulawi/chatgpt-usage-gnome/releases)

![معاينة تخيلية للإضافة ببيانات مثال](docs/preview.png)

*تصميم توضيحي وليس لقطة حية.*

## المتطلبات والتوافق

- GNOME Shell من 48 إلى 51 (توافق معلن وليس مختبرًا بالكامل).
- Python 3 في المسار `/usr/bin/python3`، دون مكتبات pip إضافية.
- [Codex CLI](https://developers.openai.com/codex/cli/) مع تسجيل الدخول بحساب ChatGPT واتصال بالإنترنت.

جُرّبت النسخة الأولى على Fedora مع GNOME 51.2 وWayland. التعديلات الحالية خضعت لاختبارات آلية، ولم تُجرّب بعد في جلسة GNOME رسومية. لم يُختبر X11 أو التوزيعات والإصدارات الأخرى. الإضافة مخصصة لـGNOME وليست لـKDE أو بيئات سطح المكتب الأخرى.

## التثبيت

نزّل ملف ZIP وملف SHA256SUMS من [الإصدارات](https://github.com/EnadAbulawi/chatgpt-usage-gnome/releases)، من الإصدار نفسه. افتح الطرفية في مجلد الملفين:

```sh
sha256sum -c SHA256SUMS
gnome-extensions install chatgpt-usage@athar.local.shell-extension.zip
```

لا تثبّت الحزمة إذا فشل التحقق. ملف التحقق في الإصدار القديم v1.1.0 يتضمن المسار `dist/`؛ لهذا الإصدار فقط، ضع ZIP داخل مجلد باسم `dist` بجانب SHA256SUMS، ونفّذ التحقق من المجلد الأب ثم ثبّت الحزمة من `dist/`. الحزم الجديدة تستخدم اسم الملف مباشرة. البصمة تتحقق من سلامة الملف وليست توقيعًا رقميًا.

على Wayland، سجّل الخروج ثم ادخل مجددًا وفعّل الإضافة:

```sh
gnome-extensions enable chatgpt-usage@athar.local
```

للتحديث، استخدم `gnome-extensions install --force` مع الحزمة الجديدة بعد التحقق منها، ثم سجّل الخروج والدخول. تبقى مُعرّفات الإضافة وتفضيلاتها كما هي.

### التثبيت من المصدر

على Fedora، ثبّت أدوات البناء عند الحاجة:

```sh
sudo dnf install glib2 zip unzip
git clone https://github.com/EnadAbulawi/chatgpt-usage-gnome.git
cd chatgpt-usage-gnome
bash install.sh
```

يبني السكربت الحزمة من الكود الحالي ويتحقق منها قبل التثبيت. استخدم `bash install.sh --force` للتحديث. لا تشغّله بصلاحيات root.

## الاستخدام وحل المشكلات

تحقق من تسجيل الدخول باستخدام `codex login status`، أو سجّل الدخول عند الحاجة بواسطة `codex login`. لفتح الإعدادات:

```sh
gnome-extensions prefs chatgpt-usage@athar.local
```

إذا لم يعثر GNOME على Codex، حدّد المسار المطلق للملف التنفيذي الموثوق في الإعدادات. وإذا لم تظهر الإضافة بعد تسجيل الدخول مجددًا، استخدم `gnome-extensions info chatgpt-usage@athar.local`.

عند الإبلاغ عن مشكلة في [Issues](https://github.com/EnadAbulawi/chatgpt-usage-gnome/issues)، أرفق إصدار GNOME والتوزيعة ونوع الجلسة وإصدار Codex، دون بيانات دخول أو معلومات استخدام خاصة.

للإزالة:

```sh
gnome-extensions disable chatgpt-usage@athar.local
gnome-extensions uninstall chatgpt-usage@athar.local
```

لا تُحذف أداة Codex أو بيانات تسجيل الدخول.

## البيانات والخصوصية

يشغّل المساعد `codex app-server` محليًا ويقرأ حدود الحساب والاستخدام عبر JSON-RPC. لا يقرأ ملفات المصادقة مباشرة، ولا يخزّن سجل الاستخدام، ولا يرسل محادثات أو طلبات شبكة بنفسه. تتولى أداة Codex المصادقة والاتصال وفق إعداداتها الحالية. قد تظهر نسب الاستهلاك في إشعارات سطح المكتب.

تعتمد إحصاءات اليوم وآخر سبعة أيام على الأيام التي يعيدها Codex وتُعرض وفق تفسير UTC؛ وتُميّز البيانات الناقصة. نسب الحدود ليست عدد التوكنات ولا تضمن إمكانية الوصول. قد تختلف البيانات المتاحة باختلاف الحساب وإصدار Codex.

## التطوير

```sh
python3 -m unittest discover -s tests -v
node tests/test-format.mjs
for file in extension/*.js; do node --input-type=module --check < "$file"; done
for file in build.sh install.sh uninstall.sh; do bash -n "$file" || exit 1; done
bash build.sh
(cd dist && sha256sum -c SHA256SUMS)
python3 tests/check-package.py dist/*.shell-extension.zip
```

يبني CI الحزمة الجديدة ويتحقق منها. لا تُحفظ مخرجات البناء في Git، وتُنشر الإصدارات المعتمدة عبر GitHub Releases.

## المشروع والترخيص

يدير المشروع [عناد أبو لاوي](https://github.com/EnadAbulawi)، واستُخدم الذكاء الاصطناعي للمساعدة في تطوير الكود والتوثيق. المشروع مستقل وغير تابع رسميًا لـOpenAI أو GNOME.

لا يحتوي المستودع حاليًا على ترخيص صريح؛ إتاحة الكود على GitHub لا تمنح تلقائيًا حق تعديله أو إعادة توزيعه. لم يحدّد المشرف ترخيص المشروع بعد. تُثبّت التبعيات بشكل منفصل؛ راجع [ملاحظات التبعيات](DEPENDENCIES.md).
