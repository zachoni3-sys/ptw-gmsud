/* ==========================================================================
   PTW GM SUD — Exact Form Schema & Quick-Fill Presets
   Matches the attached "PERMIS DE TRAVAIL" (GM SUD / HSE) paper form 1:1
   ========================================================================== */

window.GM_FORM_SCHEMA = {
  // Exact 3-column layout of "Les risques identifiés"
  risksColumns: [
    [
      { id: 'flamme_nue', fr: 'Flamme nue', ar: 'لهب مكشوف' },
      { id: 'particule_etincelle', fr: 'Particule ou étincelle', ar: 'شظايا أو شرارة' },
      { id: 'produit_inflammable', fr: 'Produit inflammable', ar: 'مادة قابلة للاشتعال' },
      { id: 'machine_mobile', fr: 'Machine mobile', ar: 'آلة متحركة' },
      { id: 'pression_air_eau', fr: 'Pression air / eau', ar: 'ضغط هواء / ماء' }
    ],
    [
      { id: 'poussiere_dangereuse', fr: 'Concentration de poussière dangereuse', ar: 'تركز غبار خطير' },
      { id: 'bruit', fr: 'Bruit', ar: 'ضوضاء' },
      { id: 'travaux_interference', fr: 'travaux en interférence', ar: 'أعمال متداخلة' },
      { id: 'plancher_bois', fr: 'plancher en bois', ar: 'أرضية خشبية' }
    ],
    [
      { id: 'matiere_conduits', fr: 'Matière dans les conduits', ar: 'مادة داخل الأنابيب' },
      { id: 'travaux_hauteur', fr: 'Travaux en hauteur', ar: 'أعمال على ارتفاع' },
      { id: 'operation_levage', fr: 'Opération de levage', ar: 'عملية رفع' },
      { id: 'electricite', fr: 'électricité', ar: 'كهرباء' }
    ]
  ],

  // Exact 3-column layout of "Mesures à prendre"
  measuresColumns: [
    [
      { id: 'protection_individuelle', fr: 'Protection individuelle', ar: 'وقاية فردية (EPI)' },
      { id: 'nettoyage', fr: 'Nettoyage', ar: 'تنظيف' },
      { id: 'depoussierage', fr: 'Dépoussiérage', ar: 'إزالة الغبار' },
      { id: 'ventilation', fr: 'Ventilation', ar: 'تهوية' },
      { id: 'issue_secours', fr: 'Issue de secours dégagée', ar: 'مخرج الطوارئ سالك' },
      { id: 'proteger_appareillage', fr: "Protéger l'appareillage", ar: 'حماية الأجهزة' }
    ],
    [
      { id: 'pancarte_cadenas', fr: 'Pancarte et cadenas', ar: 'لافتة وقفل (LOTO)' },
      { id: 'extraction_fusibles', fr: 'Extraction de fusibles', ar: 'نزع الفيوزات' },
      { id: 'degager_inflammable', fr: 'Dégager matière inflammable', ar: 'إبعاد المواد القابلة للاشتعال' },
      { id: 'vider_conduits', fr: 'Vider les conduits', ar: 'تفريغ الأنابيب' },
      { id: 'surveillance_travaux', fr: 'Surveillance des travaux', ar: 'مراقبة الأشغال' },
      { id: 'machine_arret', fr: "Machine mise à l'arrêt", ar: 'إيقاف الآلة' }
    ],
    [
      { id: 'deconnecter_conduits', fr: 'Déconnecter les conduits', ar: 'فصل الأنابيب' },
      { id: 'boucher_conduits', fr: 'Boucher les conduits avec chiffon', ar: 'سد الأنابيب بقماش' },
      { id: 'appareil_respiratoire', fr: 'Appareil respiratoire', ar: 'جهاز تنفس' },
      { id: 'isolement_process', fr: 'Isolement Process', ar: 'عزل العملية (Process)' },
      { id: 'autres_mesures', fr: 'Autres', ar: 'إجراءات أخرى' }
    ]
  ],

  // Exact 3-column layout of "Sécurité"
  securityColumns: [
    [
      { id: 'extincteur', fr: 'Extincteur en place', ar: 'مطفأة حريق في مكانها' },
      { id: 'lance_eau', fr: "Etablissement d'une lance à eau", ar: 'توفير خرطوم ماء' },
      { id: 'epi_specifique', fr: 'Protection individuelle spécifique', ar: 'وقاية فردية خاصة' }
    ],
    [
      { id: 'agent_intervention', fr: "Présence de l'agent d'intervention", ar: 'حضور عون التدخل' },
      { id: 'balisage', fr: 'Balisage et signalisation', ar: 'تطويق وإشارات تحذيرية' },
      { id: 'sec_issue_secours', fr: 'Issue de secours dégagée', ar: 'مخرج الطوارئ سالك' }
    ],
    [
      { id: 'controle_atmosphere', fr: 'Contrôle atmosphère', ar: 'مراقبة الجو والغازات' }
    ]
  ],

  // Quick-fill presets tailored for GM SUD milling / industrial operations
  presets: [
    {
      id: 'hot_work',
      color: '#c2410c',
      bg: '#fff7ed',
      icon: 'flame',
      ar: 'عمل ساخن (لحام / تجليخ)',
      fr: 'Travail à chaud (Soudage / Meulage)',
      descAr: 'يحدد تلقائياً مخاطر اللهب والشرارة والغبار وإجراءات الإطفاء والمراقبة',
      risks: ['flamme_nue', 'particule_etincelle', 'produit_inflammable', 'poussiere_dangereuse', 'bruit'],
      measures: ['protection_individuelle', 'nettoyage', 'depoussierage', 'ventilation', 'degager_inflammable', 'surveillance_travaux', 'issue_secours'],
      security: ['extincteur', 'lance_eau', 'agent_intervention', 'balisage', 'epi_specifique', 'controle_atmosphere'],
      defaultToolsAr: 'آلة لحام، صاروخ تجليخ، مطفأة حريق، كابل كهربائي',
      defaultToolsFr: 'Poste à souder, meuleuse, extincteur, câble électrique'
    },
    {
      id: 'cold_mech',
      color: '#0f766e',
      bg: '#f0fdfa',
      icon: 'wrench',
      ar: 'صيانة ميكانيكية (عمل بارد)',
      fr: 'Maintenance mécanique (à froid)',
      descAr: 'لأعمال الفك والتركيب واستبدال السيور والرولمان والقطع',
      risks: ['machine_mobile', 'pression_air_eau', 'bruit', 'matiere_conduits'],
      measures: ['protection_individuelle', 'pancarte_cadenas', 'machine_arret', 'vider_conduits', 'nettoyage'],
      security: ['balisage', 'issue_secours'],
      defaultToolsAr: 'مفاتيح ميكانيكية، رافعة يدوية، مفكات',
      defaultToolsFr: 'Clés mécaniques, palan manuel, tournevis'
    },
    {
      id: 'height',
      color: '#1d4ed8',
      bg: '#eff6ff',
      icon: 'height',
      ar: 'عمل على ارتفاع / صوامع',
      fr: 'Travail en hauteur / Silos',
      descAr: 'يشمل مخاطر السقوط والرفع والتطويق ومعدات الوقاية الخاصة',
      risks: ['travaux_hauteur', 'operation_levage', 'travaux_interference', 'plancher_bois'],
      measures: ['protection_individuelle', 'surveillance_travaux', 'issue_secours'],
      security: ['epi_specifique', 'balisage', 'agent_intervention', 'sec_issue_secours'],
      defaultToolsAr: 'حزام أمان مزدوج، سقالة معتمدة، حبل تأمين',
      defaultToolsFr: 'Harnais de sécurité, échafaudage certifié, corde de sécurité'
    },
    {
      id: 'electrical',
      color: '#b91c1c',
      bg: '#fef2f2',
      icon: 'bolt',
      ar: 'تدخل كهربائي / عزل LOTO',
      fr: 'Intervention électrique / Consignation',
      descAr: 'يحدد خطر الكهرباء ونزع الفيوزات واللافتة والقفل وحماية الأجهزة',
      risks: ['electricite', 'machine_mobile'],
      measures: ['protection_individuelle', 'pancarte_cadenas', 'extraction_fusibles', 'machine_arret', 'proteger_appareillage', 'isolement_process'],
      security: ['extincteur', 'epi_specifique', 'balisage'],
      defaultToolsAr: 'جهاز قياس الجهد، أقفال وبطاقات LOTO، أدوات معزولة',
      defaultToolsFr: 'Vérificateur d’absence de tension (VAT), cadenas LOTO, outils isolés'
    },
    {
      id: 'dust_cleaning',
      color: '#b45309',
      bg: '#fffbeb',
      icon: 'confined',
      ar: 'تنظيف أنابيب / إزالة الغبار',
      fr: 'Nettoyage conduits / Dépoussiérage',
      descAr: 'مثالي لتنظيف مسارات الدقيق والغبار وسد الأنابيب والتهوية',
      risks: ['poussiere_dangereuse', 'matiere_conduits', 'produit_inflammable'],
      measures: ['protection_individuelle', 'nettoyage', 'depoussierage', 'ventilation', 'vider_conduits', 'deconnecter_conduits', 'boucher_conduits', 'appareil_respiratoire'],
      security: ['controle_atmosphere', 'epi_specifique', 'balisage', 'extincteur'],
      defaultToolsAr: 'أقمشة سد، مكنسة صناعية، كمامة تنفس، مصباح آمن',
      defaultToolsFr: 'Chiffons d’obturation, aspirateur industriel, appareil respiratoire, lampe ATEX'
    },
    {
      id: 'lifting',
      color: '#475569',
      bg: '#f1f5f9',
      icon: 'shovel',
      ar: 'رفع ومناولة معدات ثقيلة',
      fr: 'Levage et manutention lourde',
      descAr: 'لعمليات رفع المحركات أو الأسطوانات مع تطويق ومراقبة المنطقة',
      risks: ['operation_levage', 'machine_mobile', 'travaux_interference', 'travaux_hauteur'],
      measures: ['protection_individuelle', 'surveillance_travaux', 'machine_arret', 'issue_secours'],
      security: ['balisage', 'agent_intervention', 'epi_specifique'],
      defaultToolsAr: 'رافعة، أحزمة رفع (élingues)، خطافات معتمدة',
      defaultToolsFr: 'Grue / palan, élingues certifiées, manilles'
    }
  ]
};
