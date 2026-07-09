# دليل النشر السريع على GitHub Pages

## الخطوة 1: إنشاء حساب GitHub
1. اذهب إلى https://github.com
2. سجّل حساب جديد (مجاني)

## الخطوة 2: إنشاء Repository
1. اضغط الزر الأخضر "New" أو "+"
2. اسم المستودع: `fishing-platform`
3. اجعله Public
4. اضغط "Create repository"

## الخطوة 3: رفع الملفات
### الطريقة 1: عبر المتصفح (الأسهل)
1. في صفحة المستودع، اضغط "uploading an existing file"
2. اسحب جميع الملفات:
   - index.html
   - manifest.json
   - sw.js
   - css/style.css
   - js/app.js
   - js/database.js
   - icons/ (جميع الأيقونات)
3. اضغط "Commit changes"

### الطريقة 2: عبر Git
```bash
git clone https://github.com/YOUR_USERNAME/fishing-platform.git
cd fishing-platform
# انسخ جميع الملفات هنا
git add .
git commit -m "Initial PWA release"
git push origin main
```

## الخطوة 4: تفعيل GitHub Pages
1. في المستودع، اذهب إلى Settings (الإعدادات)
2. في القائمة اليسرى، اختر Pages
3. Source: اختر "Deploy from a branch"
4. Branch: اختر "main" و "/(root)"
5. اضغط Save
6. انتظر 2-5 دقائق

## الخطوة 5: الوصول إلى التطبيق
- رابط التطبيق سيكون: `https://YOUR_USERNAME.github.io/fishing-platform`
- مثال: `https://ahmed123.github.io/fishing-platform`

## الخطوة 6: تثبيت على الهاتف
### Android:
1. افتح الرابط في Chrome
2. اضغط القائمة (⋮)
3. اختر "تثبيت التطبيق" أو "Add to Home Screen"

### iOS:
1. افتح الرابط في Safari
2. اضغط زر المشاركة (⬆️)
3. اختر "Add to Home Screen"

## ✅ مبروك! التطبيق جاهز!
