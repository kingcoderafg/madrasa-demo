// Teaching content used across the site.
const AREAS = [
  {k:'read', short:'Reading', name:"Qur'an reading", next:'Read one extra line aloud each evening and let the child correct themselves first.'},
  {k:'taj', short:'Tajweed', name:'Tajweed', next:'Pick one rule for the week and spot it together on a single page.'},
  {k:'hifz', short:'Hifz', name:'Memorisation', next:'Revise the last three surahs before adding a new one.'},
  {k:'stud', short:'Studies', name:'Islamic studies', next:'Ask the child to retell one story from class at dinner.'},
  {k:'salah', short:'Salah', name:'Salah and duas', next:'Pray one salah a day side by side and say the words slowly.'},
  {k:'adab', short:'Adab', name:'Adab and character', next:'Give the child one small job for others each day and thank them for it.'},
];
const LEVELS = ['Complete beginner','Knows the Arabic letters',"Reads the Qur'an slowly","Reads the Qur'an well",'Has memorised some surahs'];
const RATES = ['Needs practice','Good','Excellent'];
// Ask a fluent speaker of each language to check these before real use.
const NOTICES = [
  {id:'evening', name:"Parents' evening", en:"Assalamu alaikum. Booking for parents' evening is open. Please choose your time on this page, so nobody has to wait.",
    ur:'السلام علیکم۔ والدین کی ملاقات کی بکنگ کھل گئی ہے۔ براہِ کرم اسی صفحے پر اپنا وقت منتخب کریں تاکہ کسی کو انتظار نہ کرنا پڑے۔',
    ps:'السلام علیکم. د والدینو د غونډې لپاره د وخت نیول پیل شوي دي. مهرباني وکړئ په همدې پاڼه کې خپل وخت وټاکئ، چې څوک انتظار ونه باسي.',
    fa:'السلام علیکم. گرفتن وقت برای جلسهٔ والدین آغاز شده است. لطفاً در همین صفحه وقت خود را انتخاب کنید تا کسی منتظر نماند.',
    ar:'السلام عليكم. فُتح باب الحجز للقاء أولياء الأمور. يرجى اختيار موعدكم من هذه الصفحة حتى لا ينتظر أحد.'},
  {id:'snow', name:'Closed for bad weather', en:'Assalamu alaikum. Because of the weather, the madrasa is closed today. Please stay safe and practise at home. JazakumAllahu khayran.',
    ur:'السلام علیکم۔ خراب موسم کی وجہ سے آج مدرسہ بند ہے۔ براہِ کرم محفوظ رہیں اور گھر پر مشق کریں۔ جزاکم اللہ خیراً۔',
    ps:'السلام علیکم. د خرابې هوا له امله نن مدرسه بنده ده. مهرباني وکړئ خوندي اوسئ او په کور کې تمرین وکړئ. جزاکم الله خیرا.',
    fa:'السلام علیکم. به دلیل هوای خراب، مدرسه امروز بسته است. لطفاً مراقب خود باشید و در خانه تمرین کنید. جزاکم الله خیراً.',
    ar:'السلام عليكم. بسبب سوء الأحوال الجوية، المدرسة مغلقة اليوم. نرجو لكم السلامة والتدرب في المنزل. جزاكم الله خيراً.'},
  {id:'ramadan', name:'Ramadan timings', en:'Assalamu alaikum. Ramadan is expected to begin around 8 February, subject to the moon. New class times will follow.',
    ur:'السلام علیکم۔ چاند نظر آنے پر رمضان المبارک تقریباً 8 فروری سے شروع ہونے کی توقع ہے۔ کلاس کے نئے اوقات جلد بتائے جائیں گے۔',
    ps:'السلام علیکم. تمه ده چې روژه د میاشتې په لیدو سره د فبرورۍ د 8مې شاوخوا پیل شي. د ټولګیو نوي وختونه به وروسته اعلان شي.',
    fa:'السلام علیکم. انتظار می‌رود ماه رمضان با رؤیت هلال حدود 8 فبروری آغاز شود. وقت‌های جدید صنف‌ها بعداً اعلام می‌شود.',
    ar:'السلام عليكم. من المتوقع أن يبدأ شهر رمضان نحو 8 فبراير حسب رؤية الهلال. سنعلن مواعيد الدروس الجديدة لاحقاً.'},
];
const LETTERS = [['ا','Alif'],['ب','Ba'],['ت','Ta'],['ث','Tha'],['ج','Jeem'],['ح','Haa'],['خ','Khaa'],['د','Dal'],['ذ','Dhal'],['ر','Ra'],['ز','Zay'],['س','Seen'],['ش','Sheen'],['ص','Saad'],['ض','Daad'],['ط','Taa (heavy)'],['ظ','Zhaa (heavy)'],['ع','Ayn'],['غ','Ghayn'],['ف','Fa'],['ق','Qaf'],['ك','Kaf'],['ل','Lam'],['م','Meem'],['ن','Noon'],['ه','Ha (soft)'],['و','Waw'],['ي','Ya']];
const DUAS = [
  ['Before sleeping','بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا','Bismika Allahumma amutu wa ahya','In Your name, O Allah, I die and I live.','Bukhari'],
  ['On waking up','الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُورُ','Alhamdu lillahil-ladhi ahyana ba‘da ma amatana wa ilayhin-nushur','All praise is for Allah who gave us life after causing us to die, and to Him is the return.','Bukhari'],
  ['Entering the masjid','اللَّهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ','Allahumma-ftah li abwaba rahmatik','O Allah, open for me the doors of Your mercy.','Muslim'],
  ['Leaving the masjid','اللَّهُمَّ إِنِّي أَسْأَلُكَ مِنْ فَضْلِكَ','Allahumma inni as’aluka min fadlik','O Allah, I ask You for Your bounty.','Muslim'],
  ['For knowledge','رَبِّ زِدْنِي عِلْمًا','Rabbi zidni ‘ilma','My Lord, increase me in knowledge.',"Qur'an 20:114"],
  ['For parents','رَبِّ ارْحَمْهُمَا كَمَا رَبَّيَانِي صَغِيرًا','Rabbi-rhamhuma kama rabbayani saghira','My Lord, have mercy on them both, as they raised me when I was small.',"Qur'an 17:24"],
];
const GUIDES = [
  ['A child who is shy to recite','Let them recite to you alone first, then beside one friend, then in a group of three. Praise the effort before you correct anything.'],
  ['Correcting tajweed kindly','Fix one mistake at a time. Recite it correctly yourself, let the child copy, then move on. Save the second mistake for tomorrow.'],
  ['Mixed levels in one room','Set the group a line to repeat, then hear pupils one by one in the same order each day, so everyone knows when their turn is.'],
  ['A child who has stopped moving forward','Go back one step to something they can do well, stay there for two lessons, and shorten the new portion by half.'],
  ['A child who often comes late','Speak to the parent, not the child. Ask what makes the journey hard and agree one small change to try for two weeks.'],
  ['Additional support needs','Ask the parent what works at school and do the same here. Shorter turns, a quiet seat and a picture timetable help many children.'],
  ['Talking with worried parents','Start with something good you have seen. Share one thing to work on and one thing they can do at home, then agree when to speak again.'],
];
