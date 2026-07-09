# دليل تحويل منصة الصيد إلى تطبيق Android (APK)

## ⚠️ ملاحظة مهمة
هذا التطبيق هو **PWA (تطبيق ويب تقدمي)** ويعمل بشكل كامل على الهاتف بدون الحاجة إلى APK. 
لكن إذا كنت بحاجة ملف APK حقيقي، اتبع الخطوات التالية.

---

## الطريقة 1: PWA Builder (الأسهل - موصى به)

### الخطوة 1: نشر الموقع على الإنترنت
يجب أن يكون تطبيقك متاحاً على رابط HTTPS. الخيارات المجانية:

#### GitHub Pages (مجاني)
1. أنشئ حساب على github.com
2. أنشئ repository جديد (مثلاً: fishing-platform)
3. ارفع جميع الملفات (index.html, manifest.json, sw.js, css/, js/, icons/)
4. اذهب إلى Settings → Pages
5. اختر Branch: main → Save
6. انتظر 5 دقائق، سيكون موقعك على: `https://username.github.io/fishing-platform`

#### Netlify (مجاني)
1. اذهب إلى netlify.com
2. اسحب ملف ZIP للملفات
3. ستحصل على رابط فوري مثل: `https://fishing-platform-abc123.netlify.app`

#### Vercel (مجاني)
1. اذهب إلى vercel.com
2. اربط بحساب GitHub
3. اختر repository تطبيقك
4. سيتم النشر تلقائياً

### الخطوة 2: استخدام PWA Builder
1. اذهب إلى **https://www.pwabuilder.com**
2. أدخل رابط موقعك (مثلاً: `https://username.github.io/fishing-platform`)
3. اضغط "Start"
4. انتظر حتى يتم فحص موقعك
5. تأكد من أن النتيجة جيدة (يجب أن تكون 100 أو قريبة)
6. اضغط على صندوق "Android" (Trusted Web Activity)
7. اضغط "Generate" أو "Build"
8. حمّل ملف ZIP

### الخطوة 3: الحصول على APK
1. فك ضغط ملف ZIP
2. ستجد ملف `app-release-signed.apk`
3. هذا هو ملف التطبيق!

### الخطوة 4: تثبيت APK على الهاتف
1. انقل ملف APK إلى هاتفك (عبر USB أو Bluetooth أو واتساب)
2. على الهاتف: Settings → Security → Unknown Sources → تفعيل
3. افتح ملف APK واضغط "Install"
4. سيظهر تطبيق "منصة الصيد" في قائمة التطبيقات!

---

## الطريقة 2: Bubblewrap (للمطورين)

### المتطلبات
- Node.js 16+ مثبت
- Java JDK 8+
- Android SDK

### الخطوات

```bash
# 1. تثبيت Bubblewrap
npm install -g @bubblewrap/cli

# 2. إنشاء مشروع جديد
bubblewrap init --manifest https://your-site.com/manifest.json

# 3. بناء APK
bubblewrap build

# 4. النتيجة: app-release-signed.apk
```

### التفاصيل
```bash
# تهيئة المشروع
bubblewrap init --manifest https://username.github.io/fishing-platform/manifest.json

# سيسألك Bubblewrap عن:
# - Application name: منصة الصيد
# - Short name: منصة الصيد  
# - Package name: com.yourcompany.fishing (يجب أن يكون فريداً)
# - Version: 1.0.0
# - Signing key: اختر "Create new"

# بناء APK
bubblewrap build

# اختبار على جهاز متصل
bubblewrap install
```

---

## الطريقة 3: Android Studio (للمطورين المتقدمين)

### إنشاء Trusted Web Activity يدوياً

1. **تثبيت Android Studio**
   - حمّل من: https://developer.android.com/studio

2. **إنشاء مشروع جديد**
   - File → New → New Project
   - اختر "Empty Activity"
   - Name: FishingPlatform
   - Package name: com.yourcompany.fishing
   - Language: Java أو Kotlin
   - Minimum SDK: API 21 (Android 5.0)

3. **إضافة مكتبة TWA**
   في `build.gradle` (Module: app):
   ```gradle
   dependencies {
       implementation 'com.google.androidbrowserhelper:androidbrowserhelper:2.5.0'
   }
   ```

4. **إنشاء LauncherActivity**
   ```kotlin
   package com.yourcompany.fishing

   import android.net.Uri
   import android.os.Bundle
   import androidx.appcompat.app.AppCompatActivity
   import com.google.androidbrowserhelper.trusted.LauncherActivity

   class MainActivity : LauncherActivity() {
       override fun onCreate(savedInstanceState: Bundle?) {
           super.onCreate(savedInstanceState)
       }
   }
   ```

5. **تعديل AndroidManifest.xml**
   ```xml
   <activity android:name=".MainActivity"
             android:exported="true">
       <intent-filter>
           <action android:name="android.intent.action.MAIN" />
           <category android:name="android.intent.category.LAUNCHER" />
       </intent-filter>

       <meta-data android:name="asset_statements" android:resource="@string/asset_statements" />
   </activity>
   ```

6. **إضافة meta-data**
   في `res/values/strings.xml`:
   ```xml
   <string name="asset_statements">
       [{
           "relation": ["delegate_permission/common.handle_all_urls"],
           "target": {
               "namespace": "web",
               "site": "https://your-site.com"
           }
       }]
   </string>
   ```

7. **بناء APK**
   - Build → Build Bundle(s) / APK(s) → Build APK(s)

---

## ربط Google Drive API (متقدم)

لربط مباشر بـ Google Drive بدلاً من التصدير اليدوي:

### الخطوة 1: إنشاء مشروع في Google Cloud
1. اذهب إلى https://console.cloud.google.com
2. أنشئ مشروع جديد
3. فعّل Google Drive API
4. أنشئ OAuth 2.0 credentials
5. أضف رابط موقعك إلى Authorized JavaScript origins

### الخطوة 2: إضافة Google Sign-In
أضف هذا الكود إلى `index.html` قبل `</body>`:
```html
<script src="https://accounts.google.com/gsi/client" async defer></script>
<script>
  function handleCredentialResponse(response) {
    // استخدم الـ token للوصول إلى Google Drive API
    const token = response.credential;
    // استدعاء Google Drive API هنا
  }
</script>
```

### الخطوة 3: استخدام Google Drive API
```javascript
// رفع ملف
async function uploadToDrive(fileContent, fileName, accessToken) {
    const metadata = {
        name: fileName,
        mimeType: 'application/json'
    };

    const form = new FormData();
    form.append('metadata', new Blob([JSON.stringify(metadata)], {type: 'application/json'}));
    form.append('file', new Blob([fileContent], {type: 'application/json'}));

    const response = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + accessToken },
        body: form
    });

    return response.json();
}
```

---

## ⚠️ تحذيرات مهمة

### 1. التوقيع الرقمي (Signing)
- عند استخدام PWA Builder أو Bubblewrap، سيُنشأ مفتاح توقيع تلقائياً
- **احتفظ بهذا المفتاح** - لا يمكنك تحديث التطبيق بدونه
- الملف هو `android.keystore`

### 2. Digital Asset Links
لإخفاء شريط العنوان في التطبيق:
1. أنشئ ملف `assetlinks.json`:
```json
[{
    "relation": ["delegate_permission/common.handle_all_urls"],
    "target": {
        "namespace": "android_app",
        "package_name": "com.yourcompany.fishing",
        "sha256_cert_fingerprints": ["YOUR_CERT_FINGERPRINT"]
    }
}]
```
2. ارفعه على موقعك: `https://your-site.com/.well-known/assetlinks.json`

### 3. Google Play Store
- لنشر على Play Store: أنشئ حساب مطور ($25 دولار لمرة واحدة)
- ارفع APK على Google Play Console
- انتظر المراجعة (1-3 أيام)

---

## 🎯 الخلاصة

| الطريقة | الصعوبة | الوقت | النتيجة |
|---------|---------|-------|---------|
| PWA Builder | سهل ⭐ | 15 دقيقة | APK جاهز |
| Bubblewrap | متوسط | 30 دقيقة | APK + تحكم أكبر |
| Android Studio | صعب | 2+ ساعة | تحكم كامل |

**التوصية:** استخدم **PWA Builder** - أسهل طريقة وأسرعها!

---

## 📞 دعم فني

إذا واجهت أي مشكلة:
1. تأكد من أن موقعك يعمل على HTTPS
2. تأكد من وجود manifest.json و sw.js
3. استخدم Lighthouse في Chrome DevTools للتحقق
4. راجع docs.pwabuilder.com

---

**الإصدار:** 2.0 PWA
**السنة:** 2026
