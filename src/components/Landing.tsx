'use client';

import { useState } from 'react';

const en = {
  code: 'EN',
  nav: { features: 'Features', how: 'How it works', pricing: 'Pricing', faq: 'FAQ', login: 'Shop login', trial: 'Start free trial' },
  hero: {
    eyebrow: 'For xerox shops, cyber cafes, photo studios and CSC centres',
    title1: 'QR scan, crop,',
    title2: 'print ho gaya.',
    tag: 'A customer scans the QR at your counter, sends files from the phone, and your dashboard shows a print-ready job. No app, no WhatsApp, no waiting.',
    cta1: 'Start 7-day free trial',
    cta2: 'Open a demo shop page',
    meta: ['No app install', 'No sign-up', 'No phone number asked'],
    slipKicker: 'Live on the shop screen',
    slipIdLabel: 'PRINT ID',
    slipRows: [
      ['Job', 'Document xerox'],
      ['File', 'marksheet.pdf'],
      ['Pages', '3 pages × 2 copies'],
      ['Mode', 'B/W · 1 side'],
      ['Estimate', '₹6'],
    ],
    slipStamp: 'NEW',
    slipFoot: 'Demo slip. Your shop name and QR go here.',
  },
  strip: [
    { n: '01', t: 'No app install', d: 'The customer opens a web page. Nothing to download.' },
    { n: '02', t: 'No WhatsApp forwards', d: 'Files land in one feed with a Print ID. No lost chats.' },
    { n: '03', t: 'No phone number asked', d: 'No sign-up, no OTP. Privacy by default.' },
  ],
  featKicker: 'The feature others skip',
  featHead: 'Photos, cropped to the right size.',
  featLead: 'The customer uploads a photo. The page finds the face, crops it to a standard size and lays out 4, 6 or 8 copies on one sheet. It all runs inside the phone browser.',
  featPhotoTitle: 'Passport, Aadhaar and ID photos in one tap.',
  featPhotoBody: 'Pick a size, adjust the zoom, download the sheet or send it straight to the counter as a job.',
  featChecks: [
    'Sizes: Passport 2×2 in, 35×45 mm, 51×51 mm, Aadhaar, ID card, e-passport',
    'Contact sheet of 4, 6 or 8 photos with cut lines',
    '300 DPI print-ready output',
    'Face auto-detect with a manual zoom and nudge',
    'No AI cost. Included in the plan.',
  ],
  sheetCaption: 'Contact sheet · 35×45 mm × 6',
  sheetKicker: 'Print-ready page',
  ruledTitle: 'Also in the box',
  ruled: [
    { n: '01', h: 'Live job feed', p: 'New uploads land on the shop screen in seconds with a Print ID. Print, mark done or delete from one card.' },
    { n: '02', h: 'Prices you control', p: 'Set B/W and colour rates per page, sheet or job. The customer sees an estimate only if you switch it on.' },
    { n: '03', h: 'Branded QR poster', p: 'Download a poster with your shop name and QR code. Regenerate the QR any time to kill an old poster.' },
    { n: '04', h: 'Problems handled', p: 'Paper out or printer stuck? Flag the job. Cleanup pauses, the card turns red, and re-print takes one click.' },
    { n: '05', h: 'Monthly reports', p: 'Total jobs, jobs by type, estimated revenue and your busiest hour.' },
    { n: '06', h: 'Hindi and English', p: 'The customer page speaks both. The shop dashboard stays in English.' },
  ],
  howKicker: 'How it works',
  howHead: 'Four steps at the counter.',
  howLead: 'The customer does steps 1 to 4 on the phone. The shop prints from the dashboard and hands over the paper.',
  steps: [
    { n: '01', h: 'Scan the QR', p: 'The QR is on the counter poster. The shop page opens in the phone browser.' },
    { n: '02', h: 'Upload the file', p: 'PDF, JPG or PNG. Up to 6 files, 25 MB each. No login.' },
    { n: '03', h: 'Adjust and choose', p: 'Job type, copies, colour, sides, cleanup time. The estimate updates live.' },
    { n: '04', h: 'Submit and collect', p: 'The customer gets a Print ID. The job pops up on the shop dashboard.' },
  ],
  priceKicker: 'Pricing',
  priceHead: 'One plan. Every feature.',
  priceLead: 'Built to be cheaper than one packet of A4 paper a month. Start free, pay by UPI when you are ready.',
  pricePlan: 'Per shop · per month',
  priceAmount: '199',
  pricePer: '/month',
  priceBtn: 'Start 7-day free trial',
  priceList: [
    'Unlimited QR jobs and Print IDs',
    'Photo auto-crop with 6 standard sizes',
    'Price manager and customer estimates',
    'QR poster, job types and print defaults',
    'Problem flags, re-print and monthly reports',
    'UPI payment verified by us, usually the same day',
  ],
  priceNote: '7 days free. No card needed. After that it is ₹199 a month. If you do not renew, you get a 3-day grace period before the QR pauses.',
  faqKicker: 'FAQ',
  faqHead: 'Questions shop owners ask.',
  faqs: [
    { q: 'Do my customers need to install an app?', a: 'No. They scan the QR and a web page opens in the phone browser. No app, no sign-up, no phone number.' },
    { q: 'How does the customer send a file?', a: 'They pick the job type, choose files (PDF, JPG or PNG, up to 6 files of 25 MB each), set copies, colour, sides and cleanup time, then submit. They get a Print ID like 4K7M2P.' },
    { q: 'Where do the files go?', a: 'Straight to your dashboard. Files are deleted automatically after the cleanup time the customer chose (default 30 minutes). If you flag a problem, cleanup pauses until you clear it.' },
    { q: 'How do I pay each month?', a: 'Open the Subscription tab and tap Pay. You see a UPI QR and pay ₹199. Then enter the UTR from your payment app. Your plan gets +4 days right away while we verify the payment from our UPI history.' },
    { q: 'What happens if I do not pay on time?', a: 'You get a 3-day grace period with a warning banner. After that the plan is overdue. If it stays unpaid for 7 days, the shop is blocked: the QR stops working and the customer page closes.' },
    { q: 'Is the passport photo tool really included?', a: 'Yes. It runs in the customer phone browser, so there is no extra cost per photo and no AI bill. It is part of the ₹199 plan.' },
    { q: 'Which photo sizes are supported?', a: 'Passport (2×2 in), 35×45 mm, 51×51 mm, Aadhaar, ID card and e-passport. You can print a sheet of 4, 6 or 8 photos.' },
    { q: 'Do you store customer phone numbers?', a: 'We never ask for one. The customer only gets a Print ID. Jobs and files are removed after the cleanup time.' },
  ],
  footTag: 'Made for Indian print shops.',
  footContact: 'Contact',
  footLinks: 'Links',
  footDemo: 'Demo shop page',
  footAdmin: 'Admin panel',
  footRights: '© 2026 Print Mitra · Hanumangarh, Rajasthan',
};

type Dict = typeof en;

const hi: Dict = {
  code: 'हिं',
  nav: { features: 'सुविधाएँ', how: 'कैसे काम करता है', pricing: 'कीमत', faq: 'सवाल-जवाब', login: 'शॉप लॉगिन', trial: 'फ्री ट्रायल शुरू करें' },
  hero: {
    eyebrow: 'ज़ेरॉक्स शॉप, साइबर कैफे, फोटो स्टूडियो और CSC सेंटर के लिए',
    title1: 'QR स्कैन, क्रॉप,',
    title2: 'प्रिंट हो गया।',
    tag: 'ग्राहक काउंटर का QR स्कैन करता है, फोन से फाइल भेजता है, और आपके डैशबोर्ड पर प्रिंट के लिए तैयार जॉब आ जाता है। न ऐप, न WhatsApp, न इंतज़ार।',
    cta1: '7 दिन का फ्री ट्रायल शुरू करें',
    cta2: 'डेमो शॉप पेज खोलें',
    meta: ['ऐप डाउनलोड नहीं', 'साइन-अप नहीं', 'फोन नंबर नहीं माँगा जाता'],
    slipKicker: 'शॉप स्क्रीन पर लाइव',
    slipIdLabel: 'प्रिंट आईडी',
    slipRows: [
      ['जॉब', 'डॉक्यूमेंट ज़ेरॉक्स'],
      ['फाइल', 'marksheet.pdf'],
      ['पेज', '3 पेज × 2 कॉपी'],
      ['मोड', 'B/W · 1 साइड'],
      ['अनुमानित', '₹6'],
    ],
    slipStamp: 'नया',
    slipFoot: 'डेमो पर्ची। यहाँ आपकी दुकान का नाम और QR आएगा।',
  },
  strip: [
    { n: '01', t: 'ऐप डाउनलोड नहीं', d: 'ग्राहक वेब पेज खोलता है। कुछ डाउनलोड नहीं करना।' },
    { n: '02', t: 'WhatsApp फॉरवर्ड नहीं', d: 'फाइलें एक जगह प्रिंट आईडी के साथ आती हैं। चैट खोने का डर नहीं।' },
    { n: '03', t: 'फोन नंबर नहीं माँगा जाता', d: 'न साइन-अप, न OTP। प्राइवेसी पहले।' },
  ],
  featKicker: 'जो सुविधा दूसरों के पास नहीं',
  featHead: 'फोटो, सही साइज़ में क्रॉप।',
  featLead: 'ग्राहक फोटो अपलोड करता है। पेज चेहरा ढूँढता है, स्टैंडर्ड साइज़ में क्रॉप करता है और एक शीट पर 4, 6 या 8 फोटो लगा देता है। सब कुछ फोन के ब्राउज़र में ही चलता है।',
  featPhotoTitle: 'पासपोर्ट, आधार और आईडी फोटो एक टैप में।',
  featPhotoBody: 'साइज़ चुनें, ज़ूम सेट करें, शीट डाउनलोड करें या सीधे काउंटर पर जॉब की तरह भेजें।',
  featChecks: [
    'साइज़: पासपोर्ट 2×2 इंच, 35×45 मिमी, 51×51 मिमी, आधार, आईडी कार्ड, ई-पासपोर्ट',
    '4, 6 या 8 फोटो की शीट, काटने की लाइन के साथ',
    '300 DPI प्रिंट-रेडी फाइल',
    'चेहरा अपने आप पकड़ता है, ज़ूम और खिसकाने का विकल्प',
    'कोई AI खर्च नहीं। प्लान में शामिल।',
  ],
  sheetCaption: 'कॉन्टैक्ट शीट · 35×45 मिमी × 6',
  sheetKicker: 'प्रिंट-रेडी पेज',
  ruledTitle: 'और भी बहुत कुछ',
  ruled: [
    { n: '01', h: 'लाइव जॉब फीड', p: 'नई फाइलें कुछ सेकंड में प्रिंट आईडी के साथ स्क्रीन पर आती हैं। एक ही कार्ड से प्रिंट करें, पूरा करें या हटाएँ।' },
    { n: '02', h: 'कीमत आपके हाथ में', p: 'B/W और रंगीन का रेट प्रति पेज, शीट या जॉब सेट करें। ग्राहक को अनुमान तभी दिखेगा जब आप चालू करेंगे।' },
    { n: '03', h: 'दुकान के नाम वाला QR पोस्टर', p: 'दुकान के नाम और QR के साथ पोस्टर डाउनलोड करें। पुराना QR बंद करना हो तो कभी भी नया बनाएँ।' },
    { n: '04', h: 'दिक्कत का हल', p: 'कागज़ खत्म या प्रिंटर अटका? जॉब पर समस्या बताएँ। क्लीनअप रुक जाता है, कार्ड लाल हो जाता है, और री-प्रिंट एक क्लिक में।' },
    { n: '05', h: 'मासिक रिपोर्ट', p: 'कुल जॉब, किस टाइप की कितनी, अनुमानित कमाई और सबसे व्यस्त समय।' },
    { n: '06', h: 'हिंदी और अंग्रेज़ी', p: 'ग्राहक वाला पेज दोनों भाषाओं में। शॉप डैशबोर्ड अंग्रेज़ी में रहता है।' },
  ],
  howKicker: 'कैसे काम करता है',
  howHead: 'काउंटर पर चार कदम।',
  howLead: 'ग्राहक फोन पर 1 से 4 तक करता है। दुकान डैशबोर्ड से प्रिंट करके कागज़ देती है।',
  steps: [
    { n: '01', h: 'QR स्कैन करें', p: 'QR काउंटर पोस्टर पर है। फोन के ब्राउज़र में दुकान का पेज खुलता है।' },
    { n: '02', h: 'फाइल अपलोड करें', p: 'PDF, JPG या PNG। 6 फाइल तक, हर एक 25 MB तक। लॉगिन नहीं।' },
    { n: '03', h: 'सेट करें और चुनें', p: 'जॉब टाइप, कॉपी, रंग, साइड, क्लीनअप समय। अनुमानित कीमत साथ-साथ बदलती है।' },
    { n: '04', h: 'भेजें और लें', p: 'ग्राहक को प्रिंट आईडी मिलती है। जॉब दुकान के डैशबोर्ड पर आ जाता है।' },
  ],
  priceKicker: 'कीमत',
  priceHead: 'एक प्लान। सारी सुविधाएँ।',
  priceLead: 'महीने में एक A4 पैकेट से भी सस्ता। फ्री शुरू करें, तैयार हों तब UPI से भुगतान करें।',
  pricePlan: 'प्रति दुकान · प्रति महीना',
  priceAmount: '199',
  pricePer: '/महीना',
  priceBtn: '7 दिन का फ्री ट्रायल शुरू करें',
  priceList: [
    'अनलिमिटेड QR जॉब और प्रिंट आईडी',
    '6 स्टैंडर्ड साइज़ के साथ फोटो ऑटो-क्रॉप',
    'प्राइस मैनेजर और ग्राहक के लिए अनुमान',
    'QR पोस्टर, जॉब टाइप और प्रिंट डिफ़ॉल्ट',
    'समस्या फ्लैग, री-प्रिंट और मासिक रिपोर्ट',
    'UPI भुगतान हम खुद जाँचते हैं, आमतौर पर उसी दिन',
  ],
  priceNote: '7 दिन फ्री। कार्ड की ज़रूरत नहीं। उसके बाद ₹199 महीना। रिन्यू न करने पर 3 दिन की छूट मिलती है, फिर QR बंद हो जाता है।',
  faqKicker: 'सवाल-जवाब',
  faqHead: 'दुकानदार अक्सर यह पूछते हैं।',
  faqs: [
    { q: 'क्या ग्राहक को ऐप डाउनलोड करना होगा?', a: 'नहीं। वह QR स्कैन करता है और फोन के ब्राउज़र में वेब पेज खुल जाता है। न ऐप, न साइन-अप, न फोन नंबर।' },
    { q: 'ग्राहक फाइल कैसे भेजता है?', a: 'जॉब टाइप चुनता है, फाइल चुनता है (PDF, JPG या PNG, 6 फाइल तक, हर एक 25 MB तक), कॉपी, रंग, साइड और क्लीनअप समय सेट करता है, फिर भेजता है। उसे 4K7M2P जैसी प्रिंट आईडी मिलती है।' },
    { q: 'फाइलें कहाँ जाती हैं?', a: 'सीधे आपके डैशबोर्ड पर। ग्राहक के चुने क्लीनअप समय (डिफ़ॉल्ट 30 मिनट) के बाद फाइलें अपने आप मिट जाती हैं। समस्या बताने पर क्लीनअप रुक जाता है, जब तक आप उसे हटाएँ नहीं।' },
    { q: 'हर महीने भुगतान कैसे करूँ?', a: 'सब्सक्रिप्शन टैब खोलें और Pay दबाएँ। UPI QR दिखेगा, ₹199 भेजें। फिर पेमेंट ऐप से UTR डालें। हम UPI हिस्ट्री से जाँचते हैं, और तब तक आपके प्लान में +4 दिन मिल जाते हैं।' },
    { q: 'समय पर भुगतान न हो तो क्या होगा?', a: '3 दिन की छूट मिलती है, साथ में चेतावनी बैनर। उसके बाद प्लान ओवरड्यू हो जाता है। 7 दिन तक भुगतान न हो तो दुकान ब्लॉक हो जाती है: QR बंद, ग्राहक पेज बंद।' },
    { q: 'क्या पासपोर्ट फोटो टूल सच में शामिल है?', a: 'हाँ। यह ग्राहक के फोन के ब्राउज़र में चलता है, इसलिए हर फोटो का अलग खर्च या AI बिल नहीं है। यह ₹199 वाले प्लान में ही है।' },
    { q: 'कौन-कौन से फोटो साइज़ हैं?', a: 'पासपोर्ट (2×2 इंच), 35×45 मिमी, 51×51 मिमी, आधार, आईडी कार्ड और ई-पासपोर्ट। एक शीट पर 4, 6 या 8 फोटो छाप सकते हैं।' },
    { q: 'क्या आप ग्राहक का फोन नंबर रखते हैं?', a: 'हम कभी माँगते ही नहीं। ग्राहक को सिर्फ प्रिंट आईडी मिलती है। क्लीनअप समय के बाद जॉब और फाइलें हट जाती हैं।' },
  ],
  footTag: 'भारतीय प्रिंट दुकानों के लिए बना।',
  footContact: 'संपर्क',
  footLinks: 'लिंक',
  footDemo: 'डेमो शॉप पेज',
  footAdmin: 'एडमिन पैनल',
  footRights: '© 2026 प्रिंट मित्र · हनुमानगढ़, राजस्थान',
};

const hg: Dict = {
  code: 'HG',
  nav: { features: 'Features', how: 'Kaise chalta hai', pricing: 'Price', faq: 'Sawaal', login: 'Shop login', trial: 'Free trial shuru karo' },
  hero: {
    eyebrow: 'Xerox shop, cyber cafe, photo studio aur CSC centre ke liye',
    title1: 'QR scan, crop,',
    title2: 'print ho gaya.',
    tag: 'Customer counter ka QR scan karta hai, phone se file bhejta hai, aur aapke dashboard pe print-ready job aa jata hai. Na app, na WhatsApp, na waiting.',
    cta1: '7 din ka free trial shuru karo',
    cta2: 'Demo shop page kholo',
    meta: ['App install nahi', 'Sign-up nahi', 'Phone number nahi maangte'],
    slipKicker: 'Shop screen pe live',
    slipIdLabel: 'PRINT ID',
    slipRows: [
      ['Job', 'Document xerox'],
      ['File', 'marksheet.pdf'],
      ['Pages', '3 page × 2 copy'],
      ['Mode', 'B/W · 1 side'],
      ['Estimate', '₹6'],
    ],
    slipStamp: 'NAYA',
    slipFoot: 'Demo slip. Yahan aapki shop ka naam aur QR aayega.',
  },
  strip: [
    { n: '01', t: 'App install nahi', d: 'Customer web page kholta hai. Kuch download nahi karna.' },
    { n: '02', t: 'WhatsApp forward nahi', d: 'Files ek hi jagah Print ID ke saath aati hain. Chat kho jaane ka darr nahi.' },
    { n: '03', t: 'Phone number nahi maangte', d: 'Na sign-up, na OTP. Privacy pehle.' },
  ],
  featKicker: 'Jo feature baaki apps me nahi',
  featHead: 'Photo, sahi size me crop.',
  featLead: 'Customer photo upload karta hai. Page chehra dhoondhta hai, standard size me crop karta hai aur ek sheet pe 4, 6 ya 8 photo laga deta hai. Sab kuch phone ke browser me hi chalta hai.',
  featPhotoTitle: 'Passport, Aadhaar aur ID photo ek tap me.',
  featPhotoBody: 'Size chuno, zoom set karo, sheet download karo ya seedha counter pe job ki tarah bhej do.',
  featChecks: [
    'Size: Passport 2×2 inch, 35×45 mm, 51×51 mm, Aadhaar, ID card, e-passport',
    '4, 6 ya 8 photo ki sheet, cut line ke saath',
    '300 DPI print-ready file',
    'Chehra khud pakadta hai, zoom aur khiskane ka option',
    'Koi AI kharch nahi. Plan me shamil.',
  ],
  sheetCaption: 'Contact sheet · 35×45 mm × 6',
  sheetKicker: 'Print-ready page',
  ruledTitle: 'Aur bhi kaafi kuch',
  ruled: [
    { n: '01', h: 'Live job feed', p: 'Nayi files kuch second me Print ID ke saath screen pe aa jaati hain. Ek hi card se print karo, done karo ya delete.' },
    { n: '02', h: 'Rate aapke haath me', p: 'B/W aur colour ka rate per page, sheet ya job set karo. Customer ko estimate tabhi dikhega jab aap on karoge.' },
    { n: '03', h: 'Shop ke naam wala QR poster', p: 'Shop ke naam aur QR ke saath poster download karo. Purana QR band karna ho to kabhi bhi naya banao.' },
    { n: '04', h: 'Problem ka hal', p: 'Paper khatam ya printer atka? Job pe problem batao. Cleanup ruk jata hai, card laal ho jata hai, aur re-print ek click me.' },
    { n: '05', h: 'Monthly report', p: 'Total job, kis type ki kitni, estimated kamai aur sabse busy time.' },
    { n: '06', h: 'Hindi aur English', p: 'Customer wala page dono bhasha me. Shop dashboard English me rehta hai.' },
  ],
  howKicker: 'Kaise chalta hai',
  howHead: 'Counter pe chaar kadam.',
  howLead: 'Customer phone pe 1 se 4 tak karta hai. Shop dashboard se print karke paper deti hai.',
  steps: [
    { n: '01', h: 'QR scan karo', p: 'QR counter poster pe hota hai. Phone browser me shop ka page khulta hai.' },
    { n: '02', h: 'File upload karo', p: 'PDF, JPG ya PNG. 6 file tak, har ek 25 MB tak. Login nahi.' },
    { n: '03', h: 'Set karo aur chuno', p: 'Job type, copy, colour, side, cleanup time. Estimate saath-saath badalta hai.' },
    { n: '04', h: 'Bhejo aur lo', p: 'Customer ko Print ID milti hai. Job shop dashboard pe aa jata hai.' },
  ],
  priceKicker: 'Price',
  priceHead: 'Ek plan. Saare features.',
  priceLead: 'Mahine me ek A4 packet se bhi sasta. Free shuru karo, ready ho tab UPI se pay karo.',
  pricePlan: 'Per shop · per month',
  priceAmount: '199',
  pricePer: '/month',
  priceBtn: '7 din ka free trial shuru karo',
  priceList: [
    'Unlimited QR job aur Print ID',
    '6 standard size ke saath photo auto-crop',
    'Price manager aur customer estimate',
    'QR poster, job types aur print defaults',
    'Problem flag, re-print aur monthly report',
    'UPI payment hum khud verify karte hain, aam taur pe usi din',
  ],
  priceNote: '7 din free. Card ki zaroorat nahi. Uske baad ₹199 mahina. Renew na karo to 3 din ki grace milti hai, phir QR band.',
  faqKicker: 'Sawaal',
  faqHead: 'Dukandar aksar yeh poochte hain.',
  faqs: [
    { q: 'Kya customer ko app download karna padega?', a: 'Nahi. Woh QR scan karta hai aur phone browser me web page khul jata hai. Na app, na sign-up, na phone number.' },
    { q: 'Customer file kaise bhejta hai?', a: 'Job type chunta hai, file chunta hai (PDF, JPG ya PNG, 6 file tak, har ek 25 MB tak), copy, colour, side aur cleanup time set karta hai, phir submit. Usse 4K7M2P jaisi Print ID milti hai.' },
    { q: 'Files kahan jaati hain?', a: 'Seedha aapke dashboard pe. Customer ke chune cleanup time (default 30 minute) ke baad files khud delete ho jaati hain. Problem flag karo to cleanup ruk jata hai, jab tak clear na karo.' },
    { q: 'Har mahine payment kaise karun?', a: 'Subscription tab kholo aur Pay dabao. UPI QR dikhega, ₹199 bhejo. Phir payment app se UTR daalo. Hum UPI history se check karte hain, aur tab tak plan me +4 din mil jaate hain.' },
    { q: 'Time pe payment na ho to kya hoga?', a: '3 din ki grace milti hai, warning banner ke saath. Uske baad plan overdue ho jata hai. 7 din tak payment na ho to shop block ho jati hai: QR band, customer page band.' },
    { q: 'Kya passport photo tool sach me included hai?', a: 'Haan. Yeh customer ke phone browser me chalta hai, isliye har photo ka alag kharch ya AI bill nahi. Yeh ₹199 wale plan me hi hai.' },
    { q: 'Kaun kaun se photo size hain?', a: 'Passport (2×2 inch), 35×45 mm, 51×51 mm, Aadhaar, ID card aur e-passport. Ek sheet pe 4, 6 ya 8 photo print kar sakte ho.' },
    { q: 'Kya aap customer ka phone number rakhte ho?', a: 'Hum kabhi maangte hi nahi. Customer ko sirf Print ID milti hai. Cleanup time ke baad job aur files hat jaati hain.' },
  ],
  footTag: 'Indian print shops ke liye bana.',
  footContact: 'Contact',
  footLinks: 'Links',
  footDemo: 'Demo shop page',
  footAdmin: 'Admin panel',
  footRights: '© 2026 Print Mitra · Hanumangarh, Rajasthan',
};

const langs: Array<{ id: string; dict: Dict }> = [
  { id: 'en', dict: en },
  { id: 'hg', dict: hg },
  { id: 'hi', dict: hi },
];

export default function Landing() {
  const [langId, setLangId] = useState('en');
  const t = langs.find((l) => l.id === langId)!.dict;

  return (
    <div className="land">
      <header className="l-nav">
        <div className="wrap l-nav-in">
          <a className="l-logo" href="#top" aria-label="Print Mitra home">
            <span className="l-logo-mark">PM</span>
            Print Mitra
          </a>
          <nav className="l-nav-links" aria-label="Main">
            <a href="#features">{t.nav.features}</a>
            <a href="#how">{t.nav.how}</a>
            <a href="#pricing">{t.nav.pricing}</a>
            <a href="#faq">{t.nav.faq}</a>
          </nav>
          <div className="l-lang" role="group" aria-label="Language">
            {langs.map((l) => (
              <button key={l.id} type="button" aria-pressed={langId === l.id} onClick={() => setLangId(l.id)}>
                {l.dict.code}
              </button>
            ))}
          </div>
          <a className="btn btn-sm btn-ink" href="/login">
            {t.nav.login}
          </a>
        </div>
      </header>

      <main id="top">
        {/* hero */}
        <section className="hero">
          <div className="wrap hero-grid">
            <div>
              <div className="eyebrow">{t.hero.eyebrow}</div>
              <h1>
                {t.hero.title1}
                <br />
                <span className="hl">{t.hero.title2}</span>
              </h1>
              <p className="hero-tag">{t.hero.tag}</p>
              <div className="hero-cta">
                <a className="btn btn-ink" href="/login?mode=signup">
                  {t.hero.cta1}
                </a>
                <a className="btn" href="/s/sharma-digital" target="_blank" rel="noreferrer">
                  {t.hero.cta2} ↗
                </a>
              </div>
              <div className="hero-meta">
                {t.hero.meta.map((m) => (
                  <span key={m}>{m}</span>
                ))}
              </div>
            </div>

            <div className="slip-stage" aria-hidden="true">
              <div className="slip-back" />
              <div className="slip">
                <div className="slip-stamp">{t.hero.slipStamp}</div>
                <div className="slip-head">
                  <span className="eyebrow">{t.hero.slipKicker}</span>
                </div>
                <div className="eyebrow" style={{ fontSize: 10 }}>
                  {t.hero.slipIdLabel}
                </div>
                <div className="slip-id">4K7M2P</div>
                <div style={{ marginTop: 10 }}>
                  {t.hero.slipRows.map(([k, v]) => (
                    <div className="slip-row" key={k}>
                      <span className="muted">{k}</span>
                      <b>{v}</b>
                    </div>
                  ))}
                </div>
                <div className="slip-foot">
                  <svg className="qr-tile" viewBox="0 0 58 58" role="img" aria-label="QR code">
                    <rect x="4" y="4" width="16" height="16" fill="#121212" />
                    <rect x="8" y="8" width="8" height="8" fill="#fff" />
                    <rect x="10" y="10" width="4" height="4" fill="#121212" />
                    <rect x="38" y="4" width="16" height="16" fill="#121212" />
                    <rect x="42" y="8" width="8" height="8" fill="#fff" />
                    <rect x="44" y="10" width="4" height="4" fill="#121212" />
                    <rect x="4" y="38" width="16" height="16" fill="#121212" />
                    <rect x="8" y="42" width="8" height="8" fill="#fff" />
                    <rect x="10" y="44" width="4" height="4" fill="#121212" />
                    <rect x="24" y="4" width="4" height="4" fill="#121212" />
                    <rect x="30" y="10" width="4" height="4" fill="#121212" />
                    <rect x="24" y="18" width="8" height="4" fill="#121212" />
                    <rect x="4" y="24" width="6" height="6" fill="#121212" />
                    <rect x="14" y="26" width="8" height="4" fill="#121212" />
                    <rect x="26" y="26" width="6" height="6" fill="#121212" />
                    <rect x="36" y="24" width="4" height="8" fill="#121212" />
                    <rect x="44" y="26" width="10" height="4" fill="#121212" />
                    <rect x="26" y="36" width="4" height="6" fill="#121212" />
                    <rect x="34" y="36" width="8" height="4" fill="#121212" />
                    <rect x="46" y="36" width="4" height="8" fill="#121212" />
                    <rect x="24" y="46" width="8" height="4" fill="#121212" />
                    <rect x="36" y="44" width="4" height="8" fill="#121212" />
                    <rect x="44" y="48" width="8" height="4" fill="#121212" />
                  </svg>
                  <span style={{ fontSize: 12.5, color: 'var(--muted)', lineHeight: 1.35 }}>{t.hero.slipFoot}</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* strip */}
        <div className="wrap strip">
          {t.strip.map((s) => (
            <div key={s.n}>
              <div className="n">{s.n}</div>
              <div className="t">{s.t}</div>
              <div className="d">{s.d}</div>
            </div>
          ))}
        </div>

        {/* features */}
        <section className="sec" id="features">
          <div className="wrap">
            <div className="sec-head">
              <div>
                <div className="eyebrow">{t.featKicker}</div>
                <h2 className="h2" style={{ marginTop: 10 }}>
                  {t.featHead}
                </h2>
              </div>
              <p>{t.featLead}</p>
            </div>

            <div className="feat-grid">
              <div className="feat-photo">
                <h3>{t.featPhotoTitle}</h3>
                <p>{t.featPhotoBody}</p>
                <ul className="check-list">
                  {t.featChecks.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </div>
              <div className="sheet-demo" aria-hidden="true">
                <div className="sheet-paper">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div className="photo" key={i} />
                  ))}
                </div>
                <div className="sheet-caption">
                  <span>{t.sheetCaption}</span>
                  <span>300 DPI</span>
                </div>
              </div>
            </div>

            <div className="ruled">
              <div className="eyebrow" style={{ padding: '14px 0' }}>
                {t.ruledTitle}
              </div>
              {t.ruled.map((r) => (
                <div className="ruled-row" key={r.n}>
                  <span className="num">{r.n}</span>
                  <h4>{r.h}</h4>
                  <p>{r.p}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* how it works */}
        <section className="sec" id="how">
          <div className="wrap">
            <div className="sec-head">
              <div>
                <div className="eyebrow">{t.howKicker}</div>
                <h2 className="h2" style={{ marginTop: 10 }}>
                  {t.howHead}
                </h2>
              </div>
              <p>{t.howLead}</p>
            </div>
            <div className="steps">
              {t.steps.map((s) => (
                <div className="step" key={s.n}>
                  <div className="big">{s.n}</div>
                  <h4>{s.h}</h4>
                  <p>{s.p}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* pricing */}
        <section className="sec" id="pricing">
          <div className="wrap price-grid">
            <div className="price-side">
              <div className="eyebrow">{t.priceKicker}</div>
              <h2 className="h2" style={{ margin: '10px 0 14px' }}>
                {t.priceHead}
              </h2>
              <p style={{ fontSize: 17, color: 'var(--ink-soft)', maxWidth: 480 }}>{t.priceLead}</p>
              <p className="note">{t.priceNote}</p>
            </div>
            <div className="price-card">
              <div className="eyebrow" style={{ color: '#cfcab9' }}>
                {t.pricePlan}
              </div>
              <div className="amt">
                ₹{t.priceAmount}
                <span> {t.pricePer}</span>
              </div>
              <ul>
                {t.priceList.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
              <a className="btn btn-yellow btn-block" href="/login?mode=signup">
                {t.priceBtn}
              </a>
            </div>
          </div>
        </section>

        {/* faq */}
        <section className="sec" id="faq">
          <div className="wrap">
            <div className="eyebrow">{t.faqKicker}</div>
            <h2 className="h2" style={{ margin: '10px 0 28px' }}>
              {t.faqHead}
            </h2>
            <div className="faq">
              {t.faqs.map((f, i) => (
                <details key={f.q} open={i === 0}>
                  <summary>{f.q}</summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="l-footer">
        <div className="wrap">
          <div className="foot-grid">
            <div>
              <div className="l-logo" style={{ color: 'var(--paper)', marginBottom: 14 }}>
                <span className="l-logo-mark">PM</span>
                Print Mitra
              </div>
              <p style={{ color: '#cfcab9', maxWidth: 300 }}>{t.footTag}</p>
            </div>
            <div>
              <div className="label">{t.footContact}</div>
              <p>Aman Bishnoi</p>
              <a href="https://wa.me/919145891108" target="_blank" rel="noreferrer">
                WhatsApp 9145891108
              </a>
              <a href="mailto:29devs@proton.me">29devs@proton.me</a>
              <p>Hanumangarh, Rajasthan</p>
            </div>
            <div>
              <div className="label">{t.footLinks}</div>
              <a href="/login">{t.nav.login}</a>
              <a href="/s/sharma-digital">{t.footDemo}</a>
              <a href="/#pricing">{t.nav.pricing}</a>
            </div>
          </div>
          <div className="foot-bottom">
            <span>{t.footRights}</span>
            <span>QR scan · crop · print</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
