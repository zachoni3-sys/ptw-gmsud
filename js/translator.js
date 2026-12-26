/* ==========================================================================
   PTW GM SUD — Hybrid Arabic -> French Translation Engine
   1) When ONLINE: tries free MyMemory Translation API with fast timeout
      (falls back cleanly to offline engine if blocked or unreachable).
   2) When OFFLINE (always available): rich industrial / milling / HSE
      phrase & word dictionary + smart Arabic-to-Latin transliteration for names.
   ========================================================================== */

(function () {
  // Multi-word phrases (checked longest-first before single words)
  const PHRASE_DICT = [
    // Roles & Departments
    ['رئيس مصلحة الصيانة', 'Chef de service maintenance'],
    ['مدير الإنتاج', 'Directeur production'],
    ['رئيس القسم التقني', 'Chef de section technique'],
    ['رئيس فريق الصيانة', 'Chef d’équipe maintenance'],
    ['مصلحة الصيانة', 'Service maintenance'],
    ['مصلحة الأمن والوقاية', 'Service HSE / Sécurité'],
    ['مصلحة الإنتاج', 'Service production'],
    ['مصلحة الكهرباء', 'Service électricité'],
    ['مصلحة الميكانيك', 'Service mécanique'],
    ['عون التدخل', "Agent d'intervention"],
    ['عون أمن', 'Agent de sécurité'],
    ['مسؤول الأمن', 'Responsable sécurité'],
    ['مسؤول السلامة', 'Responsable HSE'],
    ['مسؤول المنفذ', "Responsable de l'exécutant"],
    ['منفذ العمل', 'Exécutant du travail'],
    ['عامل لحام', 'Soudeur'],
    ['عامل صيانة', 'Agent de maintenance'],
    ['فني صيانة', 'Technicien de maintenance'],
    ['كهربائي', 'Électricien'],
    ['ميكانيكي', 'Mécanicien'],
    ['عامل نظافة', 'Agent de nettoyage'],
    ['سائق رافعة', 'Conducteur de grue / chariot'],

    // Common milling / industrial work actions
    ['استبدال محمل', 'Remplacement de roulement'],
    ['تغيير محمل', 'Changement de roulement'],
    ['تغيير سير', 'Changement de courroie'],
    ['استبدال سير', 'Remplacement de courroie'],
    ['تبديل سير', 'Remplacement de courroie'],
    ['لحام أنبوب', 'Soudage de conduit'],
    ['لحام هيكل', 'Soudage de charpente'],
    ['لحام قوس كهربائي', "Soudage à l'arc électrique"],
    ['صيانة دورية', 'Maintenance préventive'],
    ['صيانة وقائية', 'Maintenance préventive'],
    ['صيانة طارئة', 'Maintenance corrective urgente'],
    ['تنظيف خزان', 'Nettoyage de réservoir'],
    ['تنظيف أنبوب', 'Nettoyage de conduit'],
    ['تنظيف صومعة', 'Nettoyage de silo'],
    ['إزالة الغبار', 'Dépoussiérage'],
    ['فحص كهربائي', 'Contrôle électrique'],
    ['عزل كهربائي', 'Consignation électrique'],
    ['رفع محرك', 'Levage de moteur'],
    ['فك وتركيب', 'Démontage et montage'],
    ['إصلاح تسرب', "Réparation d'une fuite"],
    ['تسرب ماء', "Fuite d'eau"],
    ['تسرب هواء', "Fuite d'air"],
    ['تسرب غاز', 'Fuite de gaz'],
    ['تسرب دقيق', 'Fuite de farine'],
    ['قطع باللهب', 'Découpage au chalumeau'],
    ['تجليخ معدن', 'Meulage métallique'],
    ['مطفأة حريق', 'Extincteur'],
    ['آلة لحام', 'Poste à souder'],
    ['صاروخ تجليخ', 'Meuleuse'],
    ['حزام أمان', 'Harnais de sécurité'],
    ['قناع لحام', 'Masque de soudage'],
    ['نظارات واقية', 'Lunettes de protection'],
    ['خوذة سلامة', 'Casque de sécurité'],
    ['قفازات عازلة', 'Gants isolants'],
    ['كمامة غبار', 'Masque anti-poussière'],
    ['جهاز تنفس', 'Appareil respiratoire'],
    ['جهاز كشف غازات', 'Détecteur de gaz'],
    ['جهاز قياس الجهد', 'Vérificateur d’absence de tension (VAT)'],
    ['كابل كهربائي', 'Câble électrique'],
    ['لوحة كهربائية', 'Armoire électrique'],
    ['سلم متنقل', 'Échelle mobile'],
    ['أحزمة رفع', 'Élingues de levage'],
    ['رافعة يدوية', 'Palan manuel'],
    ['رافعة شوكية', 'Chariot élévateur'],
    ['خرطوم ماء', 'Lance à eau'],
    ['لافتة وقفل', 'Pancarte et cadenas (LOTO)'],
    ['منطقة الإنتاج', 'Zone de production'],
    ['قسم التعبئة', 'Section ensachage'],
    ['قسم الطحن', 'Section mouture'],
    ['قسم التنظيف', 'Section nettoyage'],
    ['برج الاستقبال', 'Tour de réception'],
    ['مخزن القمح', 'Silo à blé'],
    ['مخزن الدقيق', 'Silo à farine'],
    ['خط الإنتاج', 'Ligne de production'],
    ['ورشة الصيانة', 'Atelier de maintenance'],
    ['الطابق الأرضي', 'Rez-de-chaussée'],
    ['الطابق الأول', '1er étage'],
    ['الطابق الثاني', '2ème étage'],
    ['الطابق الثالث', '3ème étage'],
    ['الطابق الرابع', '4ème étage'],
    ['الطابق الخامس', '5ème étage'],
    ['الطابق السادس', '6ème étage'],
    ['ناقل حلزوني', 'Vis sans fin'],
    ['الصفيحة المعدنية', 'la tôle métallique'],
    ['هيكل حامل', 'support métallique'],
    ['أكياس الدقيق', 'sacs de farine'],
    ['مسافة 10 أمتار', 'rayon de 10 mètres'],
    ['30 دقيقة', '30 minutes']
  ];

  // Single word dictionary
  const WORD_DICT = {
    // Verbs / Actions
    'لحام': 'soudage',
    'تلحيم': 'soudage',
    'قطع': 'découpage',
    'تقطيع': 'découpage',
    'تجليخ': 'meulage',
    'صيانة': 'maintenance',
    'إصلاح': 'réparation',
    'تصليح': 'réparation',
    'استبدال': 'remplacement',
    'تغيير': 'changement',
    'تبديل': 'remplacement',
    'تركيب': 'montage',
    'فك': 'démontage',
    'تفكيك': 'démontage',
    'تنظيف': 'nettoyage',
    'غسل': 'lavage',
    'فحص': 'contrôle',
    'مراقبة': 'surveillance',
    'تشغيل': 'mise en marche',
    'إيقاف': 'arrêt',
    'توقيف': 'arrêt',
    'عزل': 'isolement',
    'رفع': 'levage',
    'نقل': 'transfert',
    'تحميل': 'chargement',
    'تفريغ': 'vidange',
    'حفر': 'excavation',
    'طلاء': 'peinture',
    'دهان': 'peinture',
    'سد': 'obturation',
    'فتح': 'ouverture',
    'إغلاق': 'fermeture',
    'تعديل': 'réglage',
    'ضبط': 'réglage',
    'تشحيم': 'graissage',
    'تزييت': 'lubrification',
    'اختبار': 'essai',
    'ربط': 'serrage',
    'تثبيت': 'fixation',
    'توصيل': 'raccordement',
    'فصل': 'déconnexion',
    'إزالة': 'enlèvement',
    'تجديد': 'rénovation',
    'تهوية': 'ventilation',
    'تأمين': 'sécurisation',
    'تغطية': 'protection',
    'حماية': 'protection',
    'تحويل': 'modification',

    // Zones & Equipment
    'منطقة': 'zone',
    'ورشة': 'atelier',
    'قسم': 'section',
    'مصلحة': 'service',
    'وحدة': 'unité',
    'مصنع': 'usine',
    'مطحنة': 'moulin',
    'المطحنة': 'du moulin',
    'صومعة': 'silo',
    'الصومعة': 'du silo',
    'صوامع': 'silos',
    'خزان': 'réservoir',
    'الخزان': 'du réservoir',
    'مخزن': 'magasin',
    'مستودع': 'entrepôt',
    'تعبئة': 'ensachage',
    'التعبئة': "d'ensachage",
    'الطحن': 'de mouture',
    'الإنتاج': 'production',
    'الاستقبال': 'réception',
    'سطح': 'toiture',
    'السقف': 'du plafond',
    'أرضية': 'plancher',
    'طابق': 'étage',
    'ممر': 'couloir',
    'مدخل': 'entrée',
    'مخرج': 'sortie',
    'محرك': 'moteur',
    'المحرك': 'du moteur',
    'مضخة': 'pompe',
    'المضخة': 'de la pompe',
    'ضاغط': 'compresseur',
    'مروحة': 'ventilateur',
    'فلتر': 'filtre',
    'مرشح': 'filtre',
    'مصفاة': 'tamis',
    'منخل': 'plansichter',
    'أسطوانة': 'cylindre',
    'بكرة': 'poulie',
    'سير': 'courroie',
    'السيور': 'courroies',
    'ناقل': 'convoyeur',
    'رافعة': 'élévateur',
    'حلزون': 'vis sans fin',
    'أنبوب': 'conduit',
    'أنابيب': 'conduits',
    'قناة': 'conduit',
    'قنوات': 'conduits',
    'ماسورة': 'tuyau',
    'مواسير': 'tuyauterie',
    'صمام': 'vanne',
    'محبس': 'vanne',
    'لوحة': 'armoire',
    'خزانة': 'armoire',
    'قاطع': 'disjoncteur',
    'محول': 'transformateur',
    'كابل': 'câble',
    'كابلات': 'câbles',
    'سلك': 'fil',
    'أسلاك': 'fils',
    'فيوز': 'fusible',
    'منصهرات': 'fusibles',
    'محمل': 'roulement',
    'رولمان': 'roulement',
    'حساس': 'capteur',
    'مقياس': 'manomètre',
    'هيكل': 'charpente',
    'سقالة': 'échafaudage',
    'سلم': 'échelle',
    'باب': 'porte',
    'نافذة': 'fenêtre',
    'سقف': 'toiture',
    'عمود': 'poteau',
    'قاعدة': 'socle',
    'آلة': 'machine',
    'ماكينة': 'machine',
    'معدة': 'équipement',
    'معدات': 'équipements',
    'ميزان': 'bascule',
    'طحين': 'farine',
    'دقيق': 'farine',
    'قمح': 'blé',
    'سميد': 'semoule',
    'نخالة': 'son',
    'غبار': 'poussière',
    'ماء': 'eau',
    'هواء': 'air',
    'غاز': 'gaz',
    'زيت': 'huile',
    'شحم': 'graisse',
    'وقود': 'carburant',
    'حديد': 'acier',
    'فولاذ': 'acier',
    'معدن': 'métal',
    'خشب': 'bois',
    'كهرباء': 'électricité',
    'ضغط': 'pression',
    'حريق': 'incendie',

    // Tools
    'أداة': 'outil',
    'أدوات': 'outils',
    'مفتاح': 'clé',
    'مفاتيح': 'clés',
    'مفك': 'tournevis',
    'مفكات': 'tournevis',
    'مطرقة': 'marteau',
    'كماشة': 'pince',
    'مثقاب': 'perceuse',
    'صاروخ': 'meuleuse',
    'منشار': 'scie',
    'مطفأة': 'extincteur',
    'حبل': 'corde',
    'سلسلة': 'chaîne',
    'قفل': 'cadenas',
    'أقفال': 'cadenas',
    'لافتة': 'pancarte',
    'بطاقة': 'étiquette',
    'خوذة': 'casque',
    'قفازات': 'gants',
    'نظارات': 'lunettes',
    'كمامة': 'masque',
    'قناع': 'masque',
    'حذاء': 'chaussures',
    'حزام': 'harnais',
    'سترة': 'gilet',
    'مصباح': 'lampe',
    'مكنسة': 'aspirateur',
    'قماش': 'chiffon',
    'أقمشة': 'chiffons',
    'فرشاة': 'brosse',
    'دلو': 'seau',
    'خرطوم': 'tuyau',
    'شريط': 'ruban',
    'ساعة': 'heure',
    'جهاز': 'appareil',

    // Roles & Connectors
    'رئيس': 'chef',
    'مدير': 'directeur',
    'مسؤول': 'responsable',
    'مشرف': 'superviseur',
    'فني': 'technicien',
    'عامل': 'agent',
    'تقني': 'technique',
    'ميكانيكي': 'mécanicien',
    'كهربائي': 'électricien',
    'أمن': 'sécurité',
    'وقاية': 'prévention',
    'سلامة': 'sécurité',
    'صيانة': 'maintenance',
    'جديد': 'neuf',
    'قديم': 'ancien',
    'معطل': 'en panne',
    'تالف': 'endommagé',
    'خطر': 'danger',
    'خاص': 'spécifique',
    'مؤقت': 'provisoire',
    'كامل': 'complet',
    'رقم': 'n°',
    'في': 'dans',
    'على': 'sur',
    'من': 'de',
    'إلى': 'vers',
    'مع': 'avec',
    'بدون': 'sans',
    'و': 'et',
    'أو': 'ou',
    'بعد': 'après',
    'قبل': 'avant',
    'داخل': 'dans',
    'خارج': 'extérieur',
    'فوق': 'au-dessus',
    'تحت': 'sous',
    'جانب': 'côté',
    'أمام': 'devant',
    'خلف': 'derrière',
    'نعم': 'oui',
    'لا': 'non'
  };

  // Common North African / Algerian names for accurate Latin spelling
  const NAMES_DICT = {
    'محمد': 'Mohamed',
    'أحمد': 'Ahmed',
    'احمد': 'Ahmed',
    'علي': 'Ali',
    'عمر': 'Omar',
    'خالد': 'Khaled',
    'يوسف': 'Youssef',
    'إبراهيم': 'Ibrahim',
    'ابراهيم': 'Ibrahim',
    'إسماعيل': 'Ismail',
    'اسماعيل': 'Ismail',
    'مصطفى': 'Mustapha',
    'كريم': 'Karim',
    'رشيد': 'Rachid',
    'سعيد': 'Saïd',
    'سفيان': 'Sofiane',
    'وليد': 'Walid',
    'بلال': 'Bilal',
    'طارق': 'Tarek',
    'كمال': 'Kamel',
    'فريد': 'Farid',
    'نبيل': 'Nabil',
    'سمير': 'Samir',
    'منير': 'Mounir',
    'عادل': 'Adel',
    'جمال': 'Djamel',
    'رضا': 'Reda',
    'أيمن': 'Aymen',
    'أمين': 'Amine',
    'امين': 'Amine',
    'ياسين': 'Yacine',
    'حسين': 'Hocine',
    'حسن': 'Hassan',
    'عبدالله': 'Abdellah',
    'عبد الله': 'Abdellah',
    'عبدالقادر': 'Abdelkader',
    'عبد القادر': 'Abdelkader',
    'عبدالرحمن': 'Abderrahmane',
    'عبد الرحمن': 'Abderrahmane',
    'عبدالكريم': 'Abdelkrim',
    'عبد الكريم': 'Abdelkrim',
    'عبدالحق': 'Abdelhak',
    'عبد الحق': 'Abdelhak',
    'عبدالمجيد': 'Abdelmadjid',
    'عبد المجيد': 'Abdelmadjid',
    'بن': 'Ben',
    'بوعلام': 'Boualem',
    'بوزيد': 'Bouzid',
    'براهيمي': 'Brahimi',
    'منصوري': 'Mansouri',
    'ساعد': 'Saad',
    'ناصر': 'Nacer',
    'توفيق': 'Toufik',
    'حمزة': 'Hamza',
    'إلياس': 'Ilyes',
    'الياس': 'Ilyes',
    'زكريا': 'Zakaria',
    'رياض': 'Riad',
    'عزيز': 'Aziz',
    'مسعود': 'Messaoud',
    'الهاشمي': 'El Hachemi',
    'الأمين': 'Lamine',
    'نورالدين': 'Noureddine',
    'نور الدين': 'Noureddine',
    'صلاح': 'Salah',
    'فؤاد': 'Fouad',
    'عماد': 'Imad',
    'مراد': 'Mourad',
    'هشام': 'Hichem',
    'أسامة': 'Oussama',
    'اسامة': 'Oussama',
    'مهدي': 'Mehdi',
    'سامي': 'Sami',
    'رمزي': 'Ramzi',
    'فاطمة': 'Fatima',
    'أمينة': 'Amina',
    'خديجة': 'Khadija',
    'مريم': 'Meriem',
    'سارة': 'Sara',
    'ليلى': 'Leila',
    'نادية': 'Nadia'
  };

  // Phonetic Arabic -> Latin transliteration fallback (for unknown proper nouns/names)
  const CHAR_MAP = {
    'ا': 'a', 'أ': 'a', 'إ': 'i', 'آ': 'a', 'ء': '', 'ئ': 'i', 'ؤ': 'ou',
    'ب': 'b', 'ت': 't', 'ث': 'th', 'ج': 'dj', 'ح': 'h', 'خ': 'kh',
    'د': 'd', 'ذ': 'dh', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'ch',
    'ص': 's', 'ض': 'd', 'ط': 't', 'ظ': 'dh', 'ع': 'a', 'غ': 'gh',
    'ف': 'f', 'ق': 'k', 'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n',
    'ه': 'h', 'ة': 'a', 'و': 'ou', 'ي': 'i', 'ى': 'a', 'ڤ': 'v', 'پ': 'p', 'ڨ': 'g',
    '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9'
  };

  function hasArabic(text) {
    return /[\u0600-\u06FF]/.test(text || '');
  }

  function normalizeArabicDigits(str) {
    return (str || '').replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  }

  function transliterateWord(word) {
    let out = '';
    for (const ch of word) {
      if (CHAR_MAP[ch] !== undefined) out += CHAR_MAP[ch];
      else if (/[\u064B-\u0652]/.test(ch)) continue; // diacritics
      else out += ch;
    }
    return out;
  }

  function capitalize(s) {
    if (!s) return s;
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  // Offline name transliteration (e.g., "محمد منصوري" -> "Mohamed Mansouri")
  function transliterateName(text) {
    let s = normalizeArabicDigits((text || '').trim());
    if (!s || !hasArabic(s)) return s;

    // Replace compound names first
    const sortedNames = Object.keys(NAMES_DICT).sort((a, b) => b.length - a.length);
    for (const ar of sortedNames) {
      if (ar.includes(' ')) {
        s = s.split(ar).join(NAMES_DICT[ar]);
      }
    }

    return s.split(/\s+/).map(tok => {
      if (!hasArabic(tok)) return tok;
      if (NAMES_DICT[tok]) return NAMES_DICT[tok];
      return capitalize(transliterateWord(tok));
    }).join(' ');
  }

  // Offline phrase + dictionary translation
  function translateOffline(text, mode = 'text') {
    let s = normalizeArabicDigits((text || '').trim());
    if (!s) return '';
    if (!hasArabic(s)) return s;
    if (mode === 'name') return transliterateName(s);

    // Replace Arabic punctuation with Latin equivalents
    s = s.replace(/،/g, ', ').replace(/؛/g, '; ').replace(/؟/g, '?');

    // Protect matched multi-word phrases via placeholders
    const tokens = [];
    const sortedPhrases = [...PHRASE_DICT].sort((a, b) => b[0].length - a[0].length);
    for (const [ar, fr] of sortedPhrases) {
      if (s.includes(ar)) {
        const key = `__PH${tokens.length}__`;
        tokens.push(fr);
        s = s.split(ar).join(` ${key} `);
      }
    }

    // Translate remaining tokens word-by-word
    const parts = s.split(/(\s+|[,;:.\/()\-]+)/);
    const out = parts.map(part => {
      if (!part || /^\s+$/.test(part) || /^[,;:.\/()\-]+$/.test(part)) return part;
      if (/^__PH\d+__$/.test(part)) {
        const idx = parseInt(part.replace(/\D/g, ''), 10);
        return tokens[idx];
      }
      if (!hasArabic(part)) return part;
      if (WORD_DICT[part]) return WORD_DICT[part];
      // Try stripping leading conjunction "و" (and)
      if (part.startsWith('و') && part.length > 2) {
        const rest = part.slice(1);
        if (WORD_DICT[rest]) return 'et ' + WORD_DICT[rest];
      }
      // Try stripping definite article "ال"
      if (part.startsWith('ال') && part.length > 3) {
        const rest = part.slice(2);
        if (WORD_DICT[rest]) return WORD_DICT[rest];
      }
      // Try name dictionary
      if (NAMES_DICT[part]) return NAMES_DICT[part];
      return transliterateWord(part);
    }).join('');

    const cleaned = out.replace(/\s+/g, ' ').replace(/\s+([,;:.])/g, '$1').trim();
    return capitalize(cleaned);
  }

  // Online MyMemory translation with timeout and graceful fallback
  async function translateOnline(text) {
    const clean = normalizeArabicDigits((text || '').trim());
    if (!clean || !hasArabic(clean)) return null;
    if (!navigator.onLine) return null;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(clean)}&langpair=ar|fr`;
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) return null;
      const data = await res.json();
      const translated = data && data.responseData && data.responseData.translatedText;
      if (!translated || /MYMEMORY WARNING/i.test(translated)) return null;
      return translated.trim();
    } catch {
      clearTimeout(timer);
      return null;
    }
  }

  // Main hybrid API
  async function translateArToFr(text, options = {}) {
    const mode = options.mode || 'text';
    const preferOnline = options.preferOnline !== false;
    const raw = (text || '').trim();
    if (!raw) return { text: '', source: 'empty' };
    if (!hasArabic(raw)) return { text: raw, source: 'passthrough' };

    // For personal names, local Algerian name dictionary + transliteration is cleaner & faster
    if (mode === 'name') {
      return { text: transliterateName(raw), source: 'offline-name' };
    }

    if (preferOnline && navigator.onLine) {
      const online = await translateOnline(raw);
      if (online) return { text: online, source: 'online' };
    }

    return { text: translateOffline(raw, mode), source: 'offline' };
  }

  window.PTW_TRANSLATOR = {
    translateArToFr,
    translateOffline,
    transliterateName,
    hasArabic,
    normalizeArabicDigits
  };
})();
