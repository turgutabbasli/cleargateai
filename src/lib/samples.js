// Synthetic shipments. Each one is rendered into three realistic document
// images (see sampleDocs.js) which then go through the real AI pipeline.
// All companies are fictional.

function shipment(spec) {
  const inv = spec.invoice;
  return {
    cartons: 40,
    date: '2026-10-21',
    pol: 'Port of loading',
    pod: 'Jebel Ali, UAE',
    ...spec,
    packing: { qty: inv.qty, weight: inv.weight, ...spec.packing },
    coo: { qty: inv.qty, weight: inv.weight, value: inv.value, origin: inv.origin, stamp: true, ...spec.coo },
  };
}

export const SAMPLES = [
  shipment({
    key: 'clean',
    name: 'Clean shipment',
    blurb: '300 units · 920 kg · 145,000 AED · origin Switzerland — all documents match.',
    tone: 'ok',
    docNo: 'AW-INV-26-0417',
    seller: { name: 'Alpenwerk Präzision AG', lines: ['Rue du Moulin 14', '2502 Biel/Bienne, Switzerland'] },
    buyer: { name: 'Gulf Horology Trading LLC', lines: ['Office 1208, Al Fattan Tower', 'Dubai, United Arab Emirates'] },
    item: 'Mechanical watch movements, cal. AW-21',
    hs: '9108.20',
    currency: 'AED',
    cartons: 46,
    pol: 'Zurich Airport (ZRH)',
    pod: 'Dubai International (DXB)',
    invoice: { qty: 300, weight: 920, value: 145000, origin: 'Switzerland' },
  }),
  shipment({
    key: 'typo',
    name: 'Typo fix',
    blurb: 'Invoice says 5,400 kg, packing list says 4,500 kg. Everything else matches.',
    tone: 'warn',
    docNo: 'CV-2026-1182',
    seller: { name: 'Ceramiche Valdora S.p.A.', lines: ['Via Radici in Piano 233', '41049 Sassuolo (MO), Italy'] },
    buyer: { name: 'Al Noor Building Materials LLC', lines: ['Industrial Area 6, Warehouse 22', 'Sharjah, United Arab Emirates'] },
    item: 'Porcelain floor tiles 60x60 cm, matt grey',
    hs: '6907.21',
    currency: 'AED',
    cartons: 18,
    pol: 'La Spezia, Italy',
    invoice: { qty: 1500, weight: 5400, value: 96750, origin: 'Italy' },
    packing: { weight: 4500 },
  }),
  shipment({
    key: 'serious',
    name: 'Serious mismatch',
    blurb: 'Invoice 450 units / 1,800 kg vs packing list 520 units / 2,140 kg.',
    tone: 'bad',
    docNo: 'BW-EX-260933',
    seller: { name: 'Shenzhen Brightway Lighting Co., Ltd.', lines: ['No. 8 Keji Road, Bao\'an District', 'Shenzhen, Guangdong, China'] },
    buyer: { name: 'Emirates Site Supplies FZE', lines: ['Plot S20412, JAFZA South', 'Jebel Ali, United Arab Emirates'] },
    item: 'LED floodlights 200W, IP66, aluminium housing',
    hs: '9405.42',
    currency: 'AED',
    cartons: 75,
    pol: 'Shekou, China',
    invoice: { qty: 450, weight: 1800, value: 202500, origin: 'China' },
    packing: { qty: 520, weight: 2140 },
  }),
];

export const ERROR_LABELS = {
  quantity: 'Quantity',
  weight: 'Gross weight',
  value: 'Value',
  origin: 'Origin',
  stamp: 'Missing stamp',
};

// 10 shipments with exactly one planted error each + 2 clean ones.
export const TEST_SET = [
  shipment({
    key: 'T01', name: 'T01 Cookware', planted: 'quantity', plantedNote: 'Packing list 760 vs 800 units',
    docNo: 'ANK-26-3301', seller: { name: 'Anka Mutfak Sanayi A.Ş.', lines: ['OSB 4. Cadde No:12', 'Bursa, Turkey'] },
    buyer: { name: 'Home Essentials Trading LLC', lines: ['Al Quoz Industrial 3', 'Dubai, United Arab Emirates'] },
    item: 'Stainless steel cookware sets, 7-piece', hs: '7323.93', currency: 'AED', cartons: 100, pol: 'Gemlik, Turkey',
    invoice: { qty: 800, weight: 2400, value: 128000, origin: 'Turkey' }, packing: { qty: 760 },
  }),
  shipment({
    key: 'T02', name: 'T02 Bed linen', planted: 'quantity', plantedNote: 'Certificate 1,250 vs 1,200 units',
    docNo: 'SV-EXP-0921', seller: { name: 'Sutravana Textiles Pvt. Ltd.', lines: ['Plot 44, SIPCOT Perundurai', 'Erode, Tamil Nadu, India'] },
    buyer: { name: 'Marina Hospitality Supplies LLC', lines: ['Dubai Investments Park 2', 'Dubai, United Arab Emirates'] },
    item: 'Cotton bed linen sets, king size', hs: '6302.31', currency: 'USD', cartons: 60, pol: 'Chennai, India',
    invoice: { qty: 1200, weight: 1980, value: 84000, origin: 'India' }, coo: { qty: 1250 },
  }),
  shipment({
    key: 'T03', name: 'T03 Hose fittings', planted: 'weight', plantedNote: 'Packing list 1,310 vs 1,250 kg (4.8%)',
    docNo: 'RH-24-77812', seller: { name: 'Rheinhydraulik GmbH', lines: ['Industriestraße 51', '47809 Krefeld, Germany'] },
    buyer: { name: 'Delta Oilfield Services FZCO', lines: ['Hamriyah Free Zone, Unit 4', 'Sharjah, United Arab Emirates'] },
    item: 'Hydraulic hose fittings, carbon steel', hs: '7307.99', currency: 'EUR', cartons: 30, pol: 'Hamburg, Germany',
    invoice: { qty: 5000, weight: 1250, value: 41500, origin: 'Germany' }, packing: { weight: 1310 },
  }),
  shipment({
    key: 'T04', name: 'T04 Display freezers', planted: 'weight', plantedNote: 'Certificate 3,960 vs 3,600 kg (10%)',
    docNo: 'HC-2026-0588', seller: { name: 'Hanbit Cold Chain Co., Ltd.', lines: ['22 Gongdan-ro, Seongsan-gu', 'Changwon, South Korea'] },
    buyer: { name: 'FreshMart Retail Equipment LLC', lines: ['Mussafah M-37', 'Abu Dhabi, United Arab Emirates'] },
    item: 'Commercial display freezers, 3-door', hs: '8418.50', currency: 'USD', cartons: 40, pol: 'Busan, South Korea',
    invoice: { qty: 40, weight: 3600, value: 96000, origin: 'South Korea' }, coo: { weight: 3960 },
  }),
  shipment({
    key: 'T05', name: 'T05 Laptops', planted: 'value', plantedNote: 'Certificate value 321,500 vs 312,500 AED',
    docNo: 'NS-EX-882104', seller: { name: 'Nanshan Digital Devices Ltd.', lines: ['Block B, Tianan Cyber Park', 'Shenzhen, Guangdong, China'] },
    buyer: { name: 'ByteBridge Electronics Trading LLC', lines: ['Al Ras, Deira', 'Dubai, United Arab Emirates'] },
    item: 'Laptop computers 14", 16 GB RAM', hs: '8471.30', currency: 'AED', cartons: 25, pol: 'Yantian, China',
    invoice: { qty: 250, weight: 700, value: 312500, origin: 'China' }, coo: { value: 321500 },
  }),
  shipment({
    key: 'T06', name: 'T06 Olive oil', planted: 'value', plantedNote: 'Certificate value 32,400 vs 23,400 EUR',
    docNo: 'OAJ-26-0144', seller: { name: 'Olivares del Jaén S.L.', lines: ['Carretera de Córdoba km 4', '23009 Jaén, Spain'] },
    buyer: { name: 'Levant Fine Foods LLC', lines: ['Al Qusais Industrial 2', 'Dubai, United Arab Emirates'] },
    item: 'Extra virgin olive oil, 1 L glass bottles', hs: '1509.20', currency: 'EUR', cartons: 500, pol: 'Algeciras, Spain',
    invoice: { qty: 6000, weight: 6900, value: 23400, origin: 'Spain' }, coo: { value: 32400 },
  }),
  shipment({
    key: 'T07', name: 'T07 Basmati rice', planted: 'origin', plantedNote: 'Certificate says India, invoice Pakistan',
    docNo: 'IQR-0626-41', seller: { name: 'Indus Grain Exporters (Pvt) Ltd.', lines: ['Plot 19, Korangi Industrial Area', 'Karachi, Pakistan'] },
    buyer: { name: 'Al Barakah Foodstuff Trading LLC', lines: ['Al Ras Market Road', 'Dubai, United Arab Emirates'] },
    item: 'Basmati rice, 25 kg bags', hs: '1006.30', currency: 'AED', cartons: 2000, pol: 'Karachi, Pakistan',
    invoice: { qty: 2000, weight: 50400, value: 168000, origin: 'Pakistan' }, coo: { origin: 'India' },
  }),
  shipment({
    key: 'T08', name: 'T08 Sanitary ware', planted: 'origin', plantedNote: 'Invoice says Vietnam, certificate China',
    docNo: 'MHC-26-2219', seller: { name: 'Minh Hoa Ceramics JSC', lines: ['Lot C3, Song Than II IZ', 'Di An, Binh Duong, Vietnam'] },
    buyer: { name: 'Bayt Interiors General Trading', lines: ['Industrial Area 13', 'Sharjah, United Arab Emirates'] },
    item: 'Ceramic toilets and washbasins, white', hs: '6910.10', currency: 'USD', cartons: 360, pol: 'Cat Lai, Vietnam',
    invoice: { qty: 720, weight: 14400, value: 61200, origin: 'Vietnam' }, coo: { origin: 'China' },
  }),
  shipment({
    key: 'T09', name: 'T09 Solar panels', planted: 'stamp', plantedNote: 'Certificate has no stamp or signature',
    docNo: 'SPM-26-0710', seller: { name: 'Suria Photovoltaic Sdn. Bhd.', lines: ['Lot 8, Kulim Hi-Tech Park', 'Kedah, Malaysia'] },
    buyer: { name: 'SunGrid Energy Solutions LLC', lines: ['Masdar City, Building 3', 'Abu Dhabi, United Arab Emirates'] },
    item: 'Monocrystalline solar panels 550 W', hs: '8541.43', currency: 'USD', cartons: 24, pol: 'Penang, Malaysia',
    invoice: { qty: 744, weight: 20830, value: 148800, origin: 'Malaysia' }, coo: { stamp: false },
  }),
  shipment({
    key: 'T10', name: 'T10 Office chairs', planted: 'stamp', plantedNote: 'Certificate has no stamp or signature',
    docNo: 'MK-FV-26/0391', seller: { name: 'Meblokraft Sp. z o.o.', lines: ['ul. Przemysłowa 7', '62-800 Kalisz, Poland'] },
    buyer: { name: 'WorkWell Office Furniture LLC', lines: ['Al Khabaisi, Deira', 'Dubai, United Arab Emirates'] },
    item: 'Ergonomic office chairs, mesh back', hs: '9401.31', currency: 'EUR', cartons: 220, pol: 'Gdansk, Poland',
    invoice: { qty: 220, weight: 4180, value: 37400, origin: 'Poland' }, coo: { stamp: false },
  }),
  shipment({
    key: 'T11', name: 'T11 Brake pads', planted: null, plantedNote: 'Clean — all documents match',
    docNo: 'KBF-26-05522', seller: { name: 'Kanto Brake Friction Co., Ltd.', lines: ['3-14 Minamicho, Ota', 'Gunma, Japan'] },
    buyer: { name: 'Autoline Spare Parts Trading LLC', lines: ['Ras Al Khor Industrial 2', 'Dubai, United Arab Emirates'] },
    item: 'Automotive ceramic brake pads', hs: '8708.30', currency: 'AED', cartons: 150, pol: 'Yokohama, Japan',
    invoice: { qty: 3000, weight: 2250, value: 141000, origin: 'Japan' },
  }),
  shipment({
    key: 'T12', name: 'T12 Mineral water', planted: null, plantedNote: 'Clean — packing list 0.4% heavier (within 2% tolerance)',
    docNo: 'SAV-26-11873', seller: { name: 'Sources de la Vallière SAS', lines: ['Route des Thermes', '63150 La Bourboule, France'] },
    buyer: { name: 'Oasis Beverages Distribution LLC', lines: ['Al Jurf Industrial 1', 'Ajman, United Arab Emirates'] },
    item: 'Natural mineral water, 1 L PET bottles', hs: '2201.10', currency: 'EUR', cartons: 800, pol: 'Le Havre, France',
    invoice: { qty: 9600, weight: 10000, value: 6720, origin: 'France' }, packing: { weight: 10040 },
  }),
];
