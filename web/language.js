'use strict';
(()=>{
 // English is the source language. Localize text nodes without replacing
 // controls, editing submitted values, or reloading an in-progress form.
 const fa=new Map(`
Servers|سرورها
WireGuard & WARP|وایرگارد و وارپ
Network tools|ابزارهای شبکه
Check connectivity from the server or through a destination.|اتصال را از سرور یا از مسیر یک مقصد بررسی کنید.
Tunnel health, usage and routing dependencies.|سلامت تونل‌ها، میزان مصرف و قوانین مسیریابی مرتبط
Monitor servers, move clients and manage subscriptions.|پایش سرورها، انتقال کاربران و مدیریت اشتراک‌ها
Run test|اجرای تست
Server network|شبکهٔ سرور
Server or destination|سرور یا مقصد
Via destination|از مسیر مقصد
Server only|فقط سرور
Test path|مسیر تست
DNS lookup|جست‌وجوی DNS
DNS leak check|بررسی نشتی DNS
Public IP & GeoIP|آی‌پی عمومی و موقعیت جغرافیایی
Speed test|تست سرعت
HTTPS test|تست HTTPS
TCP test|تست TCP
Public hostname or IPv4|دامنه یا IPv4 عمومی
Path MTU|حداکثر اندازهٔ بسته در مسیر
Ping|پینگ
Traceroute|ردیابی مسیر
Test providers can see the exit IP and requested name.|ارائه‌دهندهٔ تست می‌تواند آی‌پی خروجی و نام درخواستی را ببیند.
Import profiles|ورود گروهی فایل‌ها
Import WireGuard profiles|ورود گروهی فایل‌های وایرگارد
Review profiles|مرور فایل‌ها
Review up to 20 .conf files before applying together.|حداکثر ۲۰ فایل ‎.conf را پیش از اعمال گروهی مرور کنید.
Export WireGuard|خروجی وایرگارد
Export .conf|دریافت ‎.conf
Peers|همتاها
Routing dependencies|وابستگی‌های مسیریابی
Counters show traffic routed directly to each tag since core start. A probe checks connectivity, not the peer handshake. Enable history in Operations.|شمارنده‌ها ترافیک مستقیم هر تگ را از زمان اجرای هسته نشان می‌دهند. تست، دسترسی به مقصد را بررسی می‌کند و وضعیت دست‌دهی همتا را مشخص نمی‌کند. تاریخچه در بخش عملیات فعال می‌شود.
Add server|افزودن سرور
Server name|نام سرور
Panel URL|نشانی پنل
Refresh status|به‌روزرسانی وضعیت
Running|در حال اجرا
Unreachable|خارج از دسترس
Move client|انتقال کاربر
Rolling update|به‌روزرسانی مرحله‌ای
Cancel remaining|لغو ادامهٔ به‌روزرسانی
Published panel version|نسخهٔ منتشرشدهٔ پنل
Multi-server subscription|اشتراک چندسروری
Multi-server subscriptions|اشتراک‌های چندسروری
Selection policy|روش انتخاب سرور
Lowest CPU, then client count|کمترین مصرف پردازنده و سپس تعداد کاربران
Random default per download|انتخاب تصادفی در هر بار دریافت
Manual selection|انتخاب دستی
Lowest latency (URLTest)|کمترین تأخیر (URLTest)
Replace key|تعویض کلید
Remove server|حذف سرور
Private subscription|اشتراک خصوصی
Last seen|آخرین دسترسی
Poll time|زمان بررسی
Register a server with its HTTPS panel URL and a scoped API key.|سرور را با نشانی HTTPS پنل و کلید API با دسترسی مشخص اضافه کنید.
Checked every five minutes. Totals include reachable servers. Missing samples indicate an unreachable server or stopped core.|وضعیت هر پنج دقیقه بررسی می‌شود. مجموع آمار مربوط به سرورهای در دسترس است. نمونهٔ ناموفق نشانهٔ عدم دسترسی یا توقف هسته است.
Administrators|مدیران
Add administrator|افزودن مدیر
Edit administrator|ویرایش مدیر
Delete administrator|حذف مدیر
Viewer|مشاهده‌گر
Operator|اپراتور
Role|نقش
New password (optional)|رمز جدید (اختیاری)
Viewers see totals and core status. Operators can also check, start and stop the core.|مشاهده‌گر به آمار کلی و وضعیت هسته دسترسی دارد. اپراتور می‌تواند هسته را بررسی، اجرا و متوقف کند.
Confirm access with your owner password.|دسترسی را با رمز مالک تأیید کنید.
Draft changes|پیش‌نویس تغییرات
Edit as a batch|ویرایش گروهی
Review and apply|مرور و اعمال
Apply all|اعمال همه
Undo last|لغو آخرین تغییر
Discard|کنار گذاشتن
Discard draft|حذف پیش‌نویس
Discard all pending edits?|تمام تغییرات اعمال‌نشده حذف شوند؟
Review changes|مرور تغییرات
One validation and apply. Network changes may briefly reconnect clients.|تغییرات یک‌جا بررسی و اعمال می‌شوند. تغییرات شبکه ممکن است اتصال کاربران را موقتاً قطع کند.
Record edits, rule order and core options stay in this tab until applied. Reloading loses the draft.|ویرایش رکوردها، ترتیب قوانین و تنظیمات هسته تا زمان اعمال در همین زبانه می‌مانند. بارگذاری مجدد پیش‌نویس را پاک می‌کند.
Added to draft. Review before applying.|به پیش‌نویس افزوده شد. پیش از اعمال مرور کنید.
Batch applied. Core restarted.|تغییرات اعمال و هسته دوباره اجرا شد.
Batch applied without restarting the core.|تغییرات بدون راه‌اندازی مجدد هسته اعمال شد.
Apply or discard the draft first.|ابتدا پیش‌نویس را اعمال یا حذف کنید.
WORKSPACE|فضای کار
WELCOME TO YOUR WORKSPACE|به پنل نارا خوش آمدید
Your server. Your rules.|مدیریت سرور شما
Sign in to manage your Sing-box server.|برای مدیریت سرور Sing-box وارد شوید.
Username|نام کاربری
Password|رمز عبور
Sign in|ورود
Sign out ↗|خروج ↗
Your credentials stay on your server.|اطلاعات ورود روی سرور شما می‌ماند.
Authenticator or recovery code|کد تأیید یا بازیابی
Overview|نمای کلی
Inbounds|ورودی‌ها
TLS certificates|گواهی‌های TLS
Clients|کاربران
Routing|مسیریابی
Destinations|مقصدها
Core features|امکانات هسته
Settings|تنظیمات
Notifications|اعلان‌ها
Email|ایمیل
API access|دسترسی API
Administrator|مدیر
About|درباره
Operations|عملیات
An overview of your server and services, at a glance.|وضعیت سرور و سرویس‌ها در یک نگاه
Configure and manage the entry points to your server.|تنظیم و مدیریت ورودی‌های سرور
Secure every connection with the right certificate.|مدیریت گواهی‌های ارتباط امن
Manage resolvers, DNS rules, and rule sets in one place.|مدیریت سرورهای DNS، قوانین و مجموعه‌قوانین
Your clients, their traffic, and their access.|مدیریت کاربران، مصرف و دسترسی
Control how server traffic matches and leaves.|انتخاب مسیر خروج ترافیک سرور
Manage outbound connections, groups and endpoints used by your rules.|مدیریت خروجی‌ها، گروه‌ها و نقاط پایانی مسیریابی
Endpoints, services, certificates and the remaining core features.|نقاط پایانی، سرویس‌ها، گواهی‌ها و سایر امکانات هسته
Server preferences and service controls.|تنظیمات سرور و کنترل سرویس‌ها
Your profile, sign-in details and two-factor authentication.|پروفایل، اطلاعات ورود و تأیید دومرحله‌ای
Useful updates from your server, delivered to Telegram.|دریافت اعلان‌های سرور در تلگرام
Connect scripts and other apps to your panel.|اتصال اسکریپت‌ها و برنامه‌های دیگر به پنل
Versions, project information and help.|نسخه‌ها، اطلاعات پروژه و راهنما
SMTP delivery and service email templates.|ارسال از طریق SMTP و قالب‌های ایمیل
Scheduled backups, destination health and configuration changes.|بکاپ زمان‌بندی‌شده، وضعیت مقصدها و تاریخچهٔ تغییرات
Auto apply is on. Saving validates and activates changes. Connection changes may briefly reconnect clients.|تغییرات هنگام ذخیره بررسی و اعمال می‌شوند. ممکن است اتصال کاربران برای لحظاتی قطع و دوباره برقرار شود.
Loading…|در حال بارگذاری…
Loading server data|در حال دریافت اطلاعات سرور
Core is running|هسته فعال است
Core is stopped|هسته متوقف است
Server config|پیکربندی سرور
Start core|اجرای هسته
Stop core|توقف هسته
Active clients|کاربران فعال
Managed client traffic|ترافیک کاربران پنل
Ready inbounds|ورودی‌های آماده
Server uptime|مدت فعالیت سرور
Server resources|منابع سرور
Live hardware utilization|مصرف لحظه‌ای منابع
Server information|اطلاعات سرور
Hostname|نام میزبان
CPU model|مدل پردازنده
Core version|نسخهٔ هسته
Configuration revision|شمارهٔ تغییرات
Server traffic|ترافیک سرور
Your first connection in three steps|اولین اتصال در سه مرحله
Set up your server|راه‌اندازی سرور
Your clients|کاربران شما
Five clients with the highest traffic usage|پنج کاربر با بیشترین مصرف
Recent activity|فعالیت‌های اخیر
View all|مشاهدهٔ همه
No clients to display|کاربری برای نمایش نیست
Create an account, assign inbounds, and set a traffic allowance and expiry date.|حساب بسازید و ورودی‌ها، حجم و انقضا را تنظیم کنید.
Running|در حال اجرا
Stopped|متوقف
Up to date|به‌روز
Not checked yet|هنوز بررسی نشده
Unavailable|در دسترس نیست
Not assigned|تعیین نشده
days|روز
hours|ساعت
Save|ذخیره
Save settings|ذخیرهٔ تنظیمات
Cancel|لغو
Close|بستن
Continue|ادامه
Confirm|تأیید
Delete|حذف
Delete item|حذف مورد
Delete this item? Remove its references from other settings first.|این مورد حذف شود؟ ابتدا ارجاع به آن را از تنظیمات دیگر بردارید.
Edit|ویرایش
Clone|کپی
Refresh|به‌روزرسانی
Previous|قبلی
Next|بعدی
Actions|عملیات
Status|وضعیت
Type|نوع
Protocol|پروتکل
Name|نام
Enabled|فعال
Disabled|غیرفعال
Active|فعال
Expired|منقضی
Quota reached|اتمام سهمیه
Offline|آفلاین
Online|آنلاین
No expiry|بدون انقضا
Expires|انقضا
Default|پیش‌فرض
On|روشن
Off|خاموش
Search table…|جست‌وجو در جدول…
Search table|جست‌وجو در جدول
All rows|همهٔ ردیف‌ها
Filter rows|فیلتر ردیف‌ها
Table view|نمای جدول
Card view|نمای کارتی
Client|کاربر
Usage / allowance|مصرف / سهمیه
New client|کاربر جدید
Create client|ایجاد کاربر
Edit client|ویرایش کاربر
Client name|نام کاربر
Note|یادداشت
Email address (optional)|نشانی ایمیل (اختیاری)
Telegram contact (optional)|تلگرام (اختیاری)
Tags (optional)|برچسب‌ها (اختیاری)
Assigned inbounds|ورودی‌های اختصاص‌یافته
Groups (optional)|گروه‌ها (اختیاری)
Enable this account|فعال‌کردن حساب
Export CSV|خروجی CSV
Bulk create|ساخت گروهی
Create clients in bulk|ایجاد گروهی کاربران
Bulk actions|عملیات گروهی
Clear selection|لغو انتخاب
Selection stays across pages. Changing filters clears it.|انتخاب در صفحات مختلف حفظ می‌شود. تغییر فیلتر آن را پاک می‌کند.
Search names, notes or tags…|جست‌وجوی نام، یادداشت یا برچسب…
All clients|همهٔ کاربران
Disabled & limited|غیرفعال و محدود
Awaiting first traffic|در انتظار اولین مصرف
Expires within 7 days|انقضا در ۷ روز آینده
Group|گروه
Groups|گروه‌ها
All groups|همهٔ گروه‌ها
Without a group|بدون گروه
Client groups|گروه‌های کاربران
Create group|ایجاد گروه
Group name|نام گروه
Tag|برچسب
Tags|برچسب‌ها
All tags|همهٔ برچسب‌ها
Rows|ردیف‌ها
Sort by|مرتب‌سازی
Highest usage|بیشترین مصرف
Earliest expiry|نزدیک‌ترین انقضا
Plans|پلن‌ها
Client plans|پلن‌های کاربران
New plan|پلن جدید
Edit plan|ویرایش پلن
Delete plan|حذف پلن
Plan name|نام پلن
Apply a plan|انتخاب پلن
Custom settings|تنظیمات دلخواه
Traffic allowance (GiB)|سهمیهٔ ترافیک (گیبی‌بایت)
Traffic allowance per client (GiB)|سهمیهٔ هر کاربر (گیبی‌بایت)
Validity from first traffic (days)|اعتبار از اولین مصرف (روز)
Reset traffic every (days)|دورهٔ بازنشانی حجم (روز)
Expiry date and time|تاریخ و ساعت انقضا
0 means unlimited|صفر یعنی نامحدود
Total usage|مصرف کل
Remaining traffic|ترافیک باقی‌مانده
Account status|وضعیت حساب
Account details and connection access|جزئیات حساب و دسترسی
Upload / download|ارسال / دریافت
Next quota reset|بازنشانی بعدی سهمیه
First traffic|اولین مصرف
Connection links & QR|لینک‌های اتصال و QR
Copy import link|کپی لینک ورود به برنامه
Download config|دانلود کانفیگ
Details & subscription|جزئیات و اشتراک
Traffic history|تاریخچهٔ ترافیک
Standalone inbound|ورودی مستقل
New inbound|ورودی جدید
Edit inbound|ویرایش ورودی
Connection endpoints|نقاط اتصال
Name / tag|نام / برچسب
Listen address|نشانی گوش‌دادن
Add Inbound|افزودن ورودی
Choose a protocol|انتخاب پروتکل
Port|پورت
Public port (optional)|پورت عمومی (اختیاری)
Listen IP|آدرس IP ورودی
TLS profile|پروفایل TLS
No TLS|بدون TLS
Enable this inbound|فعال‌کردن ورودی
Basics|اطلاعات پایه
Connection|اتصال
Advanced|پیشرفته
Transport|نوع انتقال
Listener settings|تنظیمات ورودی
Additional server options|تنظیمات بیشتر سرور
Additional client options|تنظیمات بیشتر کلاینت
Name / server|نام / سرور
Client verification|احراز هویت کلاینت
Import TLS certificate|ورود گواهی TLS
Generate self-signed certificate|ساخت گواهی خودامضا
Resolvers|سرورهای DNS
Add resolver|افزودن سرور DNS
DNS rules|قوانین DNS
Add DNS rule|افزودن قانون DNS
DNS defaults|پیش‌فرض‌های DNS
Traffic rules|قوانین ترافیک
Domain rules use automatic Sniff on ports 80 and 443 unless you specify other ports.|قوانین دامنه از Sniff خودکار روی پورت‌های ۸۰ و ۴۴۳ استفاده می‌کنند، مگر اینکه پورت دیگری تعیین کنید.
Automatic Sniff runs before this rule|تشخیص خودکار دامنه (Sniff) پیش از این قانون اجرا می‌شود
Shared rule sets|مجموعه‌قوانین مشترک
Add rule set|افزودن مجموعه‌قوانین
Add rule|افزودن قانون
Advanced rule|قانون پیشرفته
Preview route|پیش‌نمایش مسیر
Edit defaults|ویرایش پیش‌فرض‌ها
Advanced settings|تنظیمات پیشرفته
Private network protection|حفاظت از شبکهٔ خصوصی
Everything else|سایر موارد
Change|تغییر
Add destination|افزودن مقصد
Test all|تست همه
Test destinations|تست مقصدها
Run tests|اجرای تست‌ها
Create WARP|ساخت WARP
Direct|مستقیم
Built in|داخلی
Connect from this server|اتصال از این سرور
Endpoints|نقاط پایانی
Services|سرویس‌ها
Configuration|پیکربندی
Type / action|نوع / اقدام
Name / order|نام / ترتیب
Import WireGuard .conf|ورود فایل WireGuard .conf
Import OpenVPN .ovpn|ورود فایل OpenVPN .ovpn
Review fields|بررسی فیلدها
Test all endpoints|تست تمام نقاط پایانی
APPEARANCE|ظاهر
Appearance|ظاهر
Make NARA yours|شخصی‌سازی نارا
Time & region|زمان و منطقه
Panel access|دسترسی پنل
Panel & subscription access|دسترسی پنل و اشتراک
Backup & migration|بکاپ و انتقال
Maintenance|نگهداری
CONNECTION|اتصال
Server & client defaults|پیش‌فرض‌های سرور و کلاینت
TIME & REGION|زمان و منطقه
Panel time zone|منطقهٔ زمانی پنل
Advanced workspace|امکانات پیشرفته
Sing-box core|هستهٔ Sing-box
Reset panel|بازنشانی پنل
Workspace preferences|تنظیمات محیط کار
Panel updates|به‌روزرسانی پنل
Public server IP or domain|دامنه یا IP عمومی سرور
Default DNS|سرور DNS پیش‌فرض
Download backup|دانلود بکاپ
Restore from file|بازیابی از فایل
Keep your workspace portable|بکاپ و انتقال پنل
Panel password|رمز پنل
Use the password you sign in to NARA with.|رمز ورود به پنل را وارد کنید.
Scheduled backups|بکاپ زمان‌بندی‌شده
Destination health|سلامت مقصدها
Change history|تاریخچهٔ تغییرات
Configure|تنظیم
Portable JSON snapshots include private keys and account credentials.|بکاپ‌های JSON شامل کلیدهای خصوصی و اطلاعات ورود حساب‌ها هستند.
Schedule|زمان‌بندی
Local copies retained|تعداد بکاپ‌های محلی
Last backup|آخرین بکاپ
No runs yet|هنوز اجرا نشده
Local copy saved|بکاپ محلی ذخیره شد
Local and remote copies saved|هر دو نسخه ذخیره شدند
Remote copy failed|ارسال بکاپ ناموفق بود
Backup failed|بکاپ ناموفق بود
Run backup now|گرفتن بکاپ فوری
No scheduled copies yet.|هنوز بکاپ زمان‌بندی‌شده‌ای وجود ندارد.
Scheduled copies are stored separately from manual backups. Remote retention is managed on the destination.|بکاپ‌های زمان‌بندی‌شده از بکاپ دستی جدا هستند. نگهداری نسخهٔ راه‌دور در مقصد مدیریت می‌شود.
Daily|روزانه
Weekly|هفتگی
Weekday|روز هفته
Monday|دوشنبه
Tuesday|سه‌شنبه
Wednesday|چهارشنبه
Thursday|پنجشنبه
Friday|جمعه
Saturday|شنبه
Sunday|یکشنبه
File|فایل
Size|حجم
Created|زمان ایجاد
Destination|مقصد
Healthy|سالم
Retrying|تلاش مجدد
Down|قطع
Pending|در انتظار
Inactive|غیرفعال
Monitoring|پایش فعال
Exit IP|آدرس خروجی
Last check|آخرین بررسی
Response time|زمان پاسخ
Enable periodic checks|فعال‌کردن پایش دوره‌ای
Interval (minutes)|فاصلهٔ بررسی (دقیقه)
Failures before alert|دفعات خطا پیش از هشدار
Timeout (seconds)|مهلت پاسخ (ثانیه)
Checks use ipinfo.io through enabled destinations. Each request reveals the exit IP to that provider.|بررسی از طریق مقصدهای فعال انجام می‌شود و سرویس ipinfo.io آدرس خروجی را می‌بیند.
Select destinations to start monitoring.|برای شروع پایش، مقصدها را انتخاب کنید.
Retention (days)|مدت نگهداری (روز)
Value hidden|مقدار مخفی است
No recorded changes.|تغییری ثبت نشده است.
Only applied changes appear here. Private values are hidden. Positions refer to the list at the time of the change.|فقط تغییرات اعمال‌شده نمایش داده می‌شوند. مقادیر خصوصی مخفی‌اند. شماره‌ها جایگاه ردیف هنگام تغییر را نشان می‌دهند.
Reducing retention permanently removes older entries. Zero clears and disables change history.|با کاهش مدت نگهداری، سوابق قدیمی برای همیشه حذف می‌شوند. صفر تاریخچه را پاک و غیرفعال می‌کند.
Confirm these settings with your administrator password.|تنظیمات را با رمز مدیر تأیید کنید.
Your service · NARA|سرویس شما · نارا
Your private service|سرویس خصوصی شما
Refresh status|به‌روزرسانی وضعیت
Loading your service…|در حال دریافت اطلاعات سرویس…
Traffic used|ترافیک مصرف‌شده
Traffic remaining|ترافیک باقی‌مانده
Service remaining|اعتبار باقی‌مانده
Unlimited|نامحدود
Unlimited allowance|سهمیهٔ نامحدود
No expiry date|بدون تاریخ انقضا
Traffic limit reached|سهمیه تمام شده
Connection access|دسترسی به سرویس
Choose your app or connection format. Keep this page and all links private.|برنامه یا فرمت اتصال را انتخاب کنید. این صفحه و لینک‌های آن را خصوصی نگه دارید.
Connection format|فرمت اتصال
Configuration Link|لینک اتصال
Private connection link|لینک خصوصی اتصال
Copy link|کپی لینک
Open / import ↗|باز کردن در برنامه ↗
Download QR|دانلود QR
Your service in Telegram|سرویس شما در تلگرام
Connect your own chat securely. Then send /status or /links. Your username alone cannot grant access.|گفت‌وگوی خود را به‌صورت امن متصل کنید. سپس دستور /status یا /links را بفرستید. نام کاربری به‌تنهایی دسترسی نمی‌دهد.
Connect Telegram|اتصال تلگرام
Connected|متصل
Open bot and press Start ↗|ورود به ربات و زدن Start ↗
Private account access · NARA|دسترسی خصوصی حساب · نارا
Private link copied.|لینک خصوصی کپی شد.
Select and copy the link shown below.|لینک زیر را انتخاب و کپی کنید.
Could not download QR. Copy the link instead.|دانلود QR ناموفق بود. لینک را کپی کنید.
Open the bot within ten minutes. This pairing link can be used once.|تا ده دقیقهٔ دیگر ربات را باز کنید. این لینک یک‌بارمصرف است.
Too many requests. Try again shortly.|درخواست زیاد است. کمی بعد امتحان کنید.
This private service link is unavailable. Ask your administrator for a new link.|لینک سرویس در دسترس نیست. از مدیر لینک جدید بگیرید.
Sing-box app · remote profile|پروفایل آنلاین Sing-box
JSON subscription URL|نشانی اشتراک JSON
Automatic subscription|اشتراک خودکار
Clash subscription|اشتراک Clash
Mihomo / Clash Meta subscription|اشتراک Mihomo / Clash Meta
Happ subscription|اشتراک Happ
Hour|ساعت
Scheduled backup failed|بکاپ زمان‌بندی‌شده ناموفق بود
Destination unreachable|مقصد در دسترس نیست
Destination recovered|اتصال به مقصد برقرار شد
Remote copies require an encrypted S3 or SFTP destination configured by the server operator. Run now uses these settings too.|مدیر سرور باید مقصد رمزگذاری‌شدهٔ S3 یا SFTP را تنظیم کند. اجرای فوری هم از همین تنظیمات استفاده می‌کند.
Confirm these settings with your administrator password.|برای تأیید تنظیمات، رمز مدیر را وارد کنید.
These files contain private credentials. Keep them secure.|این فایل‌ها حاوی اطلاعات محرمانه‌اند. آن‌ها را در جای امن نگه دارید.
Results show the last 24 checks. A response from the IP provider confirms connectivity even if the provider limits lookups. Enable alerts in Notifications.|نتایج ۲۴ بررسی اخیر نمایش داده می‌شود. پاسخ سرویس IP حتی هنگام محدودیت درخواست، نشانهٔ برقراری اتصال است. هشدارها را در بخش اعلان‌ها فعال کنید.
`.trim().split('\n').map(line=>line.split('|')));
 const original=new WeakMap();
 const key='nara:language';
 let persian=false;
 try{persian=localStorage.getItem(key)==='fa';}catch{}
 function translate(text){
  if(fa.has(text))return fa.get(text);
  if(/^\d+ min · \d+ consecutive failures$/.test(text))return text.replace('min','دقیقه').replace('consecutive failures','خطای پیاپی');
  if(/^\d+ days · 500 revisions maximum$/.test(text))return text.replace('days · 500 revisions maximum','روز · حداکثر ۵۰۰ تغییر');
  const parts=text.split(' · ');
  if(parts.length>1&&fa.has(parts[0]))return [fa.get(parts[0]),...parts.slice(1)].join(' · ');
  if(/^Updated at /.test(text))return text.replace('Updated at ','آخرین به‌روزرسانی در ');
  if(/^Online · /.test(text))return text.replace('Online','آنلاین').replace(/connections?$/,'اتصال');
  if(/^Configuration Link · /.test(text))return text.replace('Configuration Link','لینک اتصال');
  if(/^\d+ selected$/.test(text))return text.replace('selected','انتخاب شده');
  if(/^\d+ days from first traffic/.test(text))return text.replace('days from first traffic','روز از اولین مصرف').replace('Quota resets','بازنشانی حجم');
  if(/^Expires /.test(text))return text.replace('Expires','انقضا').replace('Quota resets','بازنشانی حجم');
  if(/^of [\d.,]+ /.test(text))return text.replace('of ','از ');
  if(/^\d+[dhm]( \d+[hm])*$/.test(text))return text.replace('d',' روز').replace('h',' ساعت').replace('m',' دقیقه');
  return text;
 }
 function update(node){
  const parent=node.parentElement;
  if(!parent||parent.closest('script,style,textarea,code,pre,.mono,.subscription-url,[data-language],#name,#admin-name,.name-cell b,.route-destination h3,.route-rule-title b,[translate=no]'))return;
  const value=node.data,prev=original.get(node);
  if(prev&&value===prev.translated){
   if(!persian){node.data=prev.source;original.delete(node);}
   return;
  }
  if(!persian||!value.trim())return;
  const translated=value.replace(value.trim(),()=>translate(value.trim()));
  if(value!==translated){
   original.set(node,{source:value,translated});
   node.data=translated;
  }
 }
 function scan(root){
  if(root.nodeType===3)return update(root);
  if(root.nodeType!==1)return;
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  while(walker.nextNode())update(walker.currentNode);
  for(const node of [root,...root.querySelectorAll('[title],[aria-label],[placeholder]')]){
   for(const attr of ['title','aria-label','placeholder']){
    const item=node.getAttributeNode(attr);
    if(!item)continue;
    const old=original.get(item);
    if(!persian&&old&&item.value===old.translated){item.value=old.source;original.delete(item);}
    else if(persian&&fa.has(item.value)){original.set(item,{source:item.value,translated:fa.get(item.value)});item.value=fa.get(item.value);}
   }
  }
 }
 function apply(){
  document.documentElement.lang=persian?'fa':'en';
  document.documentElement.dir=persian?'rtl':'ltr';
  document.querySelectorAll('[data-language]').forEach(button=>button.textContent=persian?'English':'فارسی');
  scan(document.documentElement);
 }
 document.addEventListener('click',event=>{
  if(!event.target.closest('[data-language]'))return;
  persian=!persian;try{localStorage.setItem(key,persian?'fa':'en');}catch{}
  apply();
 });
 apply();
 new MutationObserver(records=>{
  if(!persian)return;
  for(const change of records){
   if(change.type==='characterData')update(change.target);
   else change.addedNodes.forEach(scan);
  }
 }).observe(document.documentElement,{childList:true,characterData:true,subtree:true});
})();
