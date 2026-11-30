export type SankalpLanguage = 'en' | 'hi';

export interface BilingualOption {
  value: string;
  en: string;
  hi: string;
}

export const COMMON_GOTRAS: readonly BilingualOption[] = [
  { value: 'कश्यप', en: 'Kashyap', hi: 'कश्यप' },
  { value: 'भारद्वाज', en: 'Bharadwaj', hi: 'भारद्वाज' },
  { value: 'वशिष्ठ', en: 'Vashistha', hi: 'वशिष्ठ' },
  { value: 'गौतम', en: 'Gautam', hi: 'गौतम' },
  { value: 'अत्रि', en: 'Atri', hi: 'अत्रि' },
  { value: 'गर्ग', en: 'Garg', hi: 'गर्ग' },
  { value: 'कौशिक', en: 'Kaushik', hi: 'कौशिक' },
  { value: 'पराशर', en: 'Parashar', hi: 'पराशर' },
  { value: 'शांडिल्य', en: 'Shandilya', hi: 'शांडिल्य' },
  { value: 'वत्स', en: 'Vatsa', hi: 'वत्स' },
  { value: 'भृगु', en: 'Bhrigu', hi: 'भृगु' },
  { value: 'विश्वामित्र', en: 'Vishwamitra', hi: 'विश्वामित्र' },
  { value: 'जमदग्नि', en: 'Jamadagni', hi: 'जमदग्नि' },
  { value: 'काश्यप (गोत्र अज्ञात होने पर)', en: 'Kashyap (If Gotra unknown)', hi: 'काश्यप (गोत्र अज्ञात होने पर)' },
];

export const SANKALP_COUNTRIES: readonly BilingualOption[] = [
  { value: 'भारत', en: 'India', hi: 'भारत' },
  { value: 'नेपाल', en: 'Nepal', hi: 'नेपाल' },
  { value: 'संयुक्त राज्य अमेरिका', en: 'United States (USA)', hi: 'संयुक्त राज्य अमेरिका' },
  { value: 'यूनाइटेड किंगडम', en: 'United Kingdom (UK)', hi: 'यूनाइटेड किंगडम' },
  { value: 'कनाडा', en: 'Canada', hi: 'कनाडा' },
  { value: 'ऑस्ट्रेलिया', en: 'Australia', hi: 'ऑस्ट्रेलिया' },
  { value: 'संयुक्त अरब अमीरात', en: 'United Arab Emirates (UAE)', hi: 'संयुक्त अरब अमीरात' },
  { value: 'सिंगापुर', en: 'Singapore', hi: 'सिंगापुर' },
  { value: 'अन्य', en: 'Other', hi: 'अन्य' },
];

export const INDIAN_STATES_AND_UTS: readonly BilingualOption[] = [
  { value: 'राजस्थान', en: 'Rajasthan', hi: 'राजस्थान' },
  { value: 'उत्तर प्रदेश', en: 'Uttar Pradesh', hi: 'उत्तर प्रदेश' },
  { value: 'मध्य प्रदेश', en: 'Madhya Pradesh', hi: 'मध्य प्रदेश' },
  { value: 'महाराष्ट्र', en: 'Maharashtra', hi: 'महाराष्ट्र' },
  { value: 'गुजरात', en: 'Gujarat', hi: 'गुजरात' },
  { value: 'उत्तराखंड', en: 'Uttarakhand', hi: 'उत्तराखंड' },
  { value: 'हिमाचल प्रदेश', en: 'Himachal Pradesh', hi: 'हिमाचल प्रदेश' },
  { value: 'बिहार', en: 'Bihar', hi: 'बिहार' },
  { value: 'झारखंड', en: 'Jharkhand', hi: 'झारखंड' },
  { value: 'हरियाणा', en: 'Haryana', hi: 'हरियाणा' },
  { value: 'पंजाब', en: 'Punjab', hi: 'पंजाब' },
  { value: 'दिल्ली', en: 'Delhi', hi: 'दिल्ली' },
  { value: 'छत्तीसगढ़', en: 'Chhattisgarh', hi: 'छत्तीसगढ़' },
  { value: 'पश्चिम बंगाल', en: 'West Bengal', hi: 'पश्चिम बंगाल' },
  { value: 'ओडिशा', en: 'Odisha', hi: 'ओडिशा' },
  { value: 'असम', en: 'Assam', hi: 'असम' },
  { value: 'कर्नाटक', en: 'Karnataka', hi: 'कर्नाटक' },
  { value: 'तमिलनाडु', en: 'Tamil Nadu', hi: 'तमिलनाडु' },
  { value: 'तेलंगाना', en: 'Telangana', hi: 'तेलंगाना' },
  { value: 'आंध्र प्रदेश', en: 'Andhra Pradesh', hi: 'आंध्र प्रदेश' },
  { value: 'केरल', en: 'Kerala', hi: 'केरल' },
  { value: 'गोवा', en: 'Goa', hi: 'गोवा' },
  { value: 'जम्मू और कश्मीर', en: 'Jammu & Kashmir', hi: 'जम्मू और कश्मीर' },
  { value: 'लद्दाख', en: 'Ladakh', hi: 'लद्दाख' },
  { value: 'चंडीगढ़', en: 'Chandigarh', hi: 'चंडीगढ़' },
  { value: 'त्रिपुरा', en: 'Tripura', hi: 'त्रिपुरा' },
  { value: 'मेघालय', en: 'Meghalaya', hi: 'मेघालय' },
  { value: 'मणिपुर', en: 'Manipur', hi: 'मणिपुर' },
  { value: 'नगालैंड', en: 'Nagaland', hi: 'नगालैंड' },
  { value: 'मिज़ोरम', en: 'Mizoram', hi: 'मिज़ोरम' },
  { value: 'अरुणाचल प्रदेश', en: 'Arunachal Pradesh', hi: 'अरुणाचल प्रदेश' },
  { value: 'सिक्किम', en: 'Sikkim', hi: 'सिक्किम' },
  { value: 'पुदुचेरी', en: 'Puducherry', hi: 'पुदुचेरी' },
  { value: 'अंडमान और निकोबार द्वीप समूह', en: 'Andaman & Nicobar Islands', hi: 'अंडमान और निकोबार द्वीप समूह' },
  { value: 'दादरा और नगर हवेली तथा दमन और दीव', en: 'Dadra & Nagar Haveli and Daman & Diu', hi: 'दादरा और नगर हवेली तथा दमन और दीव' },
  { value: 'लक्षद्वीप', en: 'Lakshadweep', hi: 'लक्षद्वीप' },
];

export type SankalpGender = 'पुरुष' | 'महिला' | 'अन्य';

export const GENDER_OPTIONS: readonly { value: SankalpGender; en: string; hi: string }[] = [
  { value: 'पुरुष', en: 'Male', hi: 'पुरुष' },
  { value: 'महिला', en: 'Female', hi: 'महिला' },
  { value: 'अन्य', en: 'Other', hi: 'अन्य' },
];

export interface SankalpStep1Data {
  fullName: string;
  fatherName: string;
  gender: SankalpGender;
  gotra: string;
  country: string;
  state: string;
  city: string;
}

export const SANKALP_STEP1_STORAGE_KEY = 'kp52_sankalp_step1_v1';
export const SANKALP_COMPLETED_STORAGE_KEY = 'kp52_sankalp_completed_v1';
export const SANKALP_LANG_STORAGE_KEY = 'kp52_sankalp_lang_v1';

export function resolveOptionLabel(
  options: readonly BilingualOption[],
  rawValue: string,
  lang: SankalpLanguage,
): string {
  const trimmed = rawValue.trim();
  if (!trimmed) return '';
  const match = options.find((opt) => opt.value === trimmed || opt.en.toLowerCase() === trimmed.toLowerCase());
  return match ? match[lang] : trimmed;
}

export interface SankalpTextSegment {
  text: string;
  highlight?: boolean;
}

export function buildPersonalizedSankalpParagraphs(
  data: SankalpStep1Data,
  script: SankalpLanguage = 'hi',
): SankalpTextSegment[][] {
  if (script === 'en') {
    const name = data.fullName.trim() || '(Your Name)';
    const fatherName = data.fatherName.trim() || "(Father's Name)";
    const country = resolveOptionLabel(SANKALP_COUNTRIES, data.country, 'en') || 'India';
    const state = resolveOptionLabel(INDIAN_STATES_AND_UTS, data.state, 'en') || '(State)';
    const city = data.city.trim() || '(City)';
    const isFemale = data.gender === 'महिला';

    const rawGotra = data.gotra.trim();
    const gotraResolved = rawGotra
      ? resolveOptionLabel(COMMON_GOTRAS, rawGotra, 'en').replace(/\s*\(.*?\)\s*/g, '').trim() || 'Kashyap'
      : 'Kashyap';
    const gotraClause = isFemale
      ? `${gotraResolved} Gotrotpannaayaah`
      : `${gotraResolved} Gotrotpannasya`;
    const childRelation = isFemale ? 'Aatmajaayaah' : 'Aatmajasya';
    const joinClause = isFemale ? 'Sammilitaa Bhootvaa' : 'Sammilito Bhootvaa';
    const dweep = data.country === 'भारत' || data.country === 'नेपाल' ? 'Jambu' : '(Amuka)';

    return [
      [{ text: 'Om Vishnur Vishnur Vishnuh |' }],
      [
        {
          text: 'Shrimad-Bhagavato Mahaapurushasya Vishnor-Aajnayaa Pravartamaanasya Adya Brahmanah Ahni Dviteeye Paraardhe Shri-Shveta-Vaaraaha-Kalpe Vaivasvata-Manvantare Ashtaavimshatitamē Yuge Kaliyuge Kali-Prathama-Charane Bhoorloke ',
        },
        { text: dweep, highlight: dweep !== '(Amuka)' },
        { text: ' Dveepe ' },
        { text: country, highlight: true },
        { text: ' Deshe ' },
        { text: state, highlight: state !== '(State)' },
        { text: ' Raajye / Praante ' },
        { text: city, highlight: city !== '(City)' },
        { text: ' Naamni Nagare Deva-Braahmanaanaam Tathaa Sarva-Vyaapaka-Paramaatmanah Sannidhau,' },
      ],
      [
        {
          text: 'Shriman-Nripati-Veera-Vikramaaditya-Samayatah Tryasheetyuttara-Dvisahasratame (2083) Samvatsare, Shaalivaahana-Shake Ashtachatvaarimshaduttara-Navadashashatatame (1948) Varshe, Siddhaarthee (Paraabhava) Naama-Samvatsare, Dakshinaayane, Hemanta Ritau, Mahaamaangalyaprada-Maasottame Maargasheersha Maase, Krishna Pakshe, (Amuka) Punyatithau, (Amuka) Vaasare, (Amuka) Nakshatre, (Amuka) Yoge, (Amuka) Karane,',
        },
      ],
      [
        {
          text: '(Amuka) Raashisthite Shri-Soorye, (Amuka) Raashisthite Chandre, (Amuka) Raashisthite Devagurau, Shesheshu Graheshu Yathaayathaa Raashisthaana-Sthiteshu Satsu, Evam Graha-Guna-Visheshana-Vishishtaayaam Shubha-Punyatithau,',
        },
      ],
      [
        { text: gotraClause, highlight: true },
        { text: ' ' },
        { text: fatherName, highlight: fatherName !== "(Father's Name)" },
        { text: ` Pituh ${childRelation} ` },
        { text: name, highlight: name !== '(Your Name)' },
        { text: ' Naamnah Saparivaarasya Mamaatmanah,' },
      ],
      [
        {
          text: 'Bhaaratavarshasya Mevaada-Kshetraantargata-Raajasamanda-Janapadasya Jaavada-Graama-Nivaasinaa Bhaaradvaaja-Gotrotpannena Kulapurohitena Shri Hemanta Paaleevaala Sharmanaa Pravartite Asmin Vaishvika-Aadhyaatmika-Sankalpa-Abhiyaane Tasya Sankalpa-Sootrena Saha Samyujya, Tena Saha Nitya-Saadhanaayaam ',
        },
        { text: joinClause, highlight: true },
        { text: ',' },
      ],
      [
        {
          text: 'Shruti-Smriti-Puraanokta-Punyaphalaavaaptyartham, Mama Kaayika-Vaachika-Maanasika-Sakala-Dosha-Nivritti-Poorvakam Chitta-Shuddhyartham, Aadhyaatmika-Tejobala-Sadviveka-Samvardhanaartham, Mama Nivaasa-Deshasya Tathaa Samagra-Vishvasya Shaanti-Samriddhi-Sadbhaavanaa-Abhyudayaartham, Sanaatana-Chetanaayaah Aadibhoomi-Bhaaratavarshasya Aadhyaatmika-Tejovriddhi-Dvaaraa Samagra-Maanavajaateh Uchchatara-Sabhya-Chetanaastare Pratishthaanaartham Cha Loka-Kalyaana-Siddhyartham,',
        },
      ],
      [
        {
          text: 'Loke Vaa Sabhaayaam Sarvatra Dharma-Vijaya-Laabhaadi-Praaptyartham, Samasta-Bhaya-Vyaadhi-Jaraa-Peedaa-Parihaara-Dvaaraa Aayur-Aarogya-Aishvaryaadyabhivriddhyartham, Janma-Raasheh Sakaashaat Ye Kechid Viruddha-Chaturtha-Ashtama-Dvaadasha-Sthaana-Sthitaah Kroora-Grahaah Taih Soochitam Soochayishyamaanaam Cha Yat Sarvaarishtam Tad-Vinaasha-Dvaaraa Sarvadaa Triteeya-Ekaadasha-Sthaanasthitavat Shubha-Phala-Praaptyartham,',
        },
      ],
      [
        {
          text: 'Aadhidaivika-Aadhibhautika-Aadhyaatmika-Trividha-Taapopashamanaartham, Dharma-Artha-Kaama-Moksha-Phalaavaaptyartham, Bhaaratavarshasya Mevaada-Kshetraantargata-Kumbhalagarha-Araavalee-Parvatashrenyaam Viraajamaanasya Shri Soorajakunda-Dhaamnah Shri-Charanayoh Asya Samasta-Sankalpasya Punyaphala-Samarpana-Poorvakam, Shri Parameshvara-Preetyartham, Shri Guru-Preetyartham, Shri Kuladevataa-Preetyartham Cha Yathaajnaanam Yathaamilita-Upachaara-Dravyaih Ekeekrita-Nitya-Saadhanaa-Roopena Nitya-Shri-Raamarakshaastotra-Paatham Aham Karishye.',
        },
      ],
    ];
  }

  const name = data.fullName.trim() || '(अमुक)';
  const fatherName = data.fatherName.trim() || '(अमुक)';
  const country = resolveOptionLabel(SANKALP_COUNTRIES, data.country, 'hi') || 'भारत';
  const state = resolveOptionLabel(INDIAN_STATES_AND_UTS, data.state, 'hi') || '(अमुक)';
  const city = data.city.trim() || '(अमुक)';
  const isFemale = data.gender === 'महिला';

  const rawGotra = data.gotra.trim();
  const gotraDisplay = rawGotra
    ? resolveOptionLabel(COMMON_GOTRAS, rawGotra, 'hi').replace(/\s*\(.*?\)\s*/g, '').trim() || 'काश्यप'
    : 'काश्यप';
  const gotraClause = isFemale ? `${gotraDisplay} गोत्रोत्पन्नायाः` : `${gotraDisplay} गोत्रोत्पन्नस्य`;
  const childRelation = isFemale ? 'आत्मजायाः' : 'आत्मजस्य';
  const joinClause = isFemale ? 'सम्मिलिता भूत्वा' : 'सम्मिलितो भूत्वा';
  const dweep = country === 'भारत' || country === 'नेपाल' ? 'जम्बू' : '(अमुक)';

  return [
    [{ text: 'ॐ विष्णुर्विष्णुर्विष्णुः ।' }],
    [
      { text: 'श्रीमद्भगवतो महापुरुषस्य विष्णोराज्ञया प्रवर्तमानस्य अद्य ब्रह्मणोऽह्नि द्वितीये परार्धे श्रीश्वेतवाराहकल्पे वैवस्वतमन्वन्तरे अष्टाविंशतितमे युगे कलियुगे कलिप्रथमचरणे भूर्लोके ' },
      { text: dweep, highlight: dweep !== '(अमुक)' },
      { text: ' द्वीपे ' },
      { text: country, highlight: true },
      { text: ' देशे ' },
      { text: state, highlight: state !== '(अमुक)' },
      { text: ' राज्ये / प्रान्ते ' },
      { text: city, highlight: city !== '(अमुक)' },
      { text: ' नाम्नि नगरे देवब्राह्मणानां तथा सर्वव्यापक-परमात्मनः सन्निधौ,' },
    ],
    [
      {
        text: 'श्रीमन्नृपतिवीरविक्रमादित्यसमयतः त्र्यशीत्युत्तरद्विसहस्रतमे (२०८३) संवत्सरे, शालिवाहनशके अष्टचत्वारिंशदुत्तरनवदशशततमे (१९४८) वर्षे, सिद्धार्थी (पराभव) नामसंवत्सरे, दक्षिणायने, हेमन्त ऋतौ, महामाङ्गल्यप्रदमासोत्तमे मार्गशीर्ष (अमान्तः कार्तिक) मासे, कृष्ण पक्षे, (अमुक) पुण्यतिथौ, (अमुक) वासरे, (अमुक) नक्षत्रे, (अमुक) योगे, (अमुक) करणे,',
      },
    ],
    [
      {
        text: '(अमुक) राशिस्थिते श्रीसूर्ये, (अमुक) राशिस्थिते चन्द्रे, (अमुक) राशिस्थिते देवगुरौ, शेषेषु ग्रहेषु यथायथा राशिस्थानस्थितेषु सत्सु, एवं ग्रहगुणविशेषणविशिष्टायां शुभपुण्यतिथौ,',
      },
    ],
    [
      { text: gotraClause, highlight: true },
      { text: ' ' },
      { text: fatherName, highlight: fatherName !== '(अमुक)' },
      { text: ` पितुः ${childRelation} ` },
      { text: name, highlight: name !== '(अमुक)' },
      { text: ' नाम्नः सपरिवारस्य ममात्मनः,' },
    ],
    [
      {
        text: 'भारतवर्षस्य मेवाड़क्षेत्रान्तर्गत-राजसमन्दजनपदस्य जावदग्रामनिवासिना भारद्वाजगोत्रोत्पन्नेन कुलपुरोहितेन श्रीहेमन्त पालीवाल शर्मणा प्रवर्तिते अस्मिन् वैश्विक-आध्यात्मिक-सङ्कल्प-अभियाने तस्य सङ्कल्पसूत्रेण सह संयुज्य, तेन सह नित्यसाधनायां ',
      },
      { text: joinClause, highlight: true },
      { text: ',' },
    ],
    [
      {
        text: 'श्रुति-स्मृति-पुराणोक्त-पुण्यफलावाप्त्यर्थं, मम कायिक-वाचिक-मानसिक-सकलदोषनिवृत्तिपूर्वकं चित्तशुद्ध्यर्थं, आध्यात्मिक-तेजोबल-सद्विवेक-संवर्धनार्थं, मम निवासदेशस्य तथा समग्र-विश्वस्य शान्ति-समृद्धि-सद्भावना-अभ्युदयार्थं, सनातन-चेतनायाः आदिभूमि-भारतवर्षस्य आध्यात्मिक-तेजोवृद्धिद्वारा समग्र-मानवजातेः उच्चतर-सभ्य-चेतनास्तरे प्रतिष्ठानार्थं च लोककल्याणसिद्ध्यर्थं,',
      },
    ],
    [
      {
        text: 'लोके वा सभायां सर्वत्र धर्मविजयलाभादिप्राप्त्यर्थं, समस्तभय-व्याधि-जरा-पीडा-परिहारद्वारा आयुरारोग्यैश्वर्याद्यभिवृद्ध्यर्थं, जन्मराशेः सकाशात् ये केचिद् विरुद्ध-चतुर्थ-अष्टम-द्वादश-स्थानस्थिताः क्रूरग्रहाः तैः सूचितं सूचयिष्यमाणं च यत् सर्वारिष्टं तद्विनाशद्वारा सर्वदा तृतीय-एकादश-स्थानस्थितवत् शुभफलप्राप्त्यर्थं,',
      },
    ],
    [
      {
        text: 'आधिदैविक-आधिभौतिक-आध्यात्मिक-त्रिविधतापोपशमनार्थं, धर्म-अर्थ-काम-मोक्ष-फलावाप्त्यर्थं, भारतवर्षस्य मेवाड़क्षेत्रान्तर्गत-कुम्भलगढ़-अरावलीपर्वतश्रेण्यां विराजमानस्य श्रीसूरजकुण्डधाम्नः श्रीचरणयोः अस्य समस्तसङ्कल्पस्य पुण्यफलसमर्पणपूर्वकं, श्रीपरमेश्वरप्रीत्यर्थं, श्रीगुरुप्रीत्यर्थं, श्रीकुलदेवताप्रीत्यर्थं च यथाज्ञानं यथामिलितोपचारद्रव्यैः एकीकृत-नित्यसाधनारूपेण नित्य-श्रीरामरक्षास्तोत्र-पाठम् अहं करिष्ये।',
      },
    ],
  ];
}
