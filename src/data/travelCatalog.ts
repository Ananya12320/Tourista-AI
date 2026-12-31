import goaImg from '../assets/images/dest_goa_1798454167408.jpg';
import coorgImg from '../assets/images/dest_coorg_1798455069229.jpg';
import manaliImg from '../assets/images/dest_manali_1798455070661.jpg';
import jaipurImg from '../assets/images/dest_jaipur_1798455070334.jpg';
import kyotoImg from '../assets/images/dest_kyoto_1798454167062.jpg';
import amalfiImg from '../assets/images/dest_amalfi_1798454164466.jpg';

export interface GalleryPhoto {
  id: string;
  url: string;
  title: string;
  caption: string;
  tag: string;
}

export interface CatalogDestination {
  id: string;
  name: string;
  country: string;
  location: string;
  region: 'Asia' | 'Europe' | 'Americas';
  category:
    | 'Beaches'
    | 'Hill Stations & Waterfalls'
    | 'Mountains & Snow'
    | 'Historical Places & Palaces'
    | 'Temples & Cultural'
    | 'Coastal & Scenic';
  badge: string;
  description: string;
  descriptionKn?: string;
  descriptionHi?: string;
  bestTimeToVisit: string;
  estimatedBudget: string;
  popularActivities: string[];
  imageUrl: string;
  gallery: GalleryPhoto[];
  itineraryHighlights?: {
    day: number;
    title: string;
    attraction: string;
  }[];
}

export const TRAVEL_CATALOG: CatalogDestination[] = [
  {
    id: 'goa',
    name: 'Goa',
    country: 'India',
    location: 'Goa, India',
    region: 'Asia',
    category: 'Beaches',
    badge: 'Trending Beaches',
    description:
      'Golden palm-fringed coastlines, Portuguese heritage architecture, vibrant night markets, and sunset beach shacks along the Arabian Sea.',
    descriptionKn:
      'ಸುವರ್ಣ ಮರಳಿನ ತೀರಗಳು, ಪೋರ್ಚುಗೀಸ್ ವಾಸ್ತುಶಿಲ್ಪ, ರೋಮಾಂಚಕ ಕಡಲತೀರಗಳು ಮತ್ತು ಸೂರ್ಯಾಸ್ತದ ಸುಂದರ ನೋಟಗಳು.',
    descriptionHi:
      'सुनहरे रेतीले समुद्र तट, पुर्तगाली वास्तुकला, नाइटलाइफ़ और अरब सागर के तट पर मनमोहक सूर्यास्त।',
    bestTimeToVisit: 'November to February',
    estimatedBudget: '$450 - $950 / ₹35,000 - ₹75,000',
    popularActivities: [
      'Baga & Palolem Beach sunbathing',
      'Old Goa Basilica of Bom Jesus tour',
      'Dudhsagar Falls jeep safari',
      'Sunset cruise on Mandovi River',
    ],
    imageUrl: goaImg,
    gallery: [
      {
        id: 'goa_1',
        url: goaImg,
        title: 'Palolem Beach Coastline',
        caption: 'Pristine turquoise waters lined with swaying coconut palms and seaside shacks.',
        tag: 'Beach & Sunset',
      },
      {
        id: 'goa_2',
        url: goaImg,
        title: 'Old Goa Heritage',
        caption: 'UNESCO World Heritage Portuguese churches with baroque 16th-century architecture.',
        tag: 'Heritage & Culture',
      },
    ],
    itineraryHighlights: [
      { day: 1, title: 'North Goa Beach Hopping', attraction: 'Anjuna & Baga Beaches' },
      { day: 2, title: 'Historic Old Goa & Churches', attraction: 'Basilica of Bom Jesus' },
      { day: 3, title: 'South Goa Serenity & Cruise', attraction: 'Palolem & Mandovi River' },
    ],
  },
  {
    id: 'coorg',
    name: 'Coorg (Kodagu)',
    country: 'India',
    location: 'Karnataka, India',
    region: 'Asia',
    category: 'Hill Stations & Waterfalls',
    badge: 'Coffee Hills & Waterfalls',
    description:
      'Lush Western Ghats hill station famous for misty aromatic coffee plantations, cascading Abbey Falls, and spice estates.',
    descriptionKn:
      'ಹಚ್ಚ ಹಸಿರಿನ ಪಶ್ಚಿಮ ಘಟ್ಟಗಳ ಬೆಟ್ಟದ ತಾಣ, ಪರಿಮಳಯುಕ್ತ ಕಾಫಿ ತೋಟಗಳು, ಸುಂದರ ಅಬ್ಬಿ ಜಲಪಾತ ಮತ್ತು ತಂಪು ಹವಾಮಾನ.',
    descriptionHi:
      'पश्चिमी घाट का हरा-भरा हिल स्टेशन, अपनी सुगंधित कॉफी बागानों, एब्बी वॉटरफॉल और ठंडी जलवायु के लिए प्रसिद्ध।',
    bestTimeToVisit: 'October to March',
    estimatedBudget: '$350 - $750 / ₹25,000 - ₹55,000',
    popularActivities: [
      'Aromatic coffee & spice plantation walk',
      'Abbey Falls & Iruppu Falls visit',
      'Sunset views at Raja’s Seat Madikeri',
      'Tadiandamol peak trekking',
    ],
    imageUrl: coorgImg,
    gallery: [
      {
        id: 'coorg_1',
        url: coorgImg,
        title: 'Misty Coffee Plantations',
        caption: 'Endless emerald coffee estates enveloped in morning fog across Kodagu hills.',
        tag: 'Nature & Coffee',
      },
      {
        id: 'coorg_2',
        url: coorgImg,
        title: 'Abbey Falls Cascade',
        caption: 'Roaring waterfall nestled inside dense Western Ghats rainforest canopy.',
        tag: 'Waterfalls',
      },
    ],
    itineraryHighlights: [
      { day: 1, title: 'Coffee Estate & Raja’s Seat', attraction: 'Madikeri Viewpoint' },
      { day: 2, title: 'Abbey Falls & Dubare Camp', attraction: 'Abbey Waterfalls' },
      { day: 3, title: 'Tadiandamol Trek & Spice Walk', attraction: 'Western Ghats Peak' },
    ],
  },
  {
    id: 'manali',
    name: 'Manali & Solang Valley',
    country: 'India',
    location: 'Himachal Pradesh, India',
    region: 'Asia',
    category: 'Mountains & Snow',
    badge: 'Himalayan Snow & Adventure',
    description:
      'High-altitude Himalayan wonderland with snow-capped peaks, alpine pine forests, roaring Beas river, and thrilling adventure sports in Solang Valley.',
    descriptionKn:
      'ಹಿಮಾವೃತ ಶಿಖರಗಳು, ಪೈನ್ ಕಾಡುಗಳು, ಬಿಯಾಸ್ ನದಿ ಮತ್ತು ಸಾಹಸ ಕ್ರೀಡೆಗಳೊಂದಿಗೆ ಹಿಮಾಲಯದ ಅದ್ಭುತ ತಾಣ.',
    descriptionHi:
      'बर्फ से ढकी चोटियों, चीड़ के जंगलों और सोलांग घाटी में रोमांचक खेलों वाला हिमालयी स्वर्ग।',
    bestTimeToVisit: 'October to June',
    estimatedBudget: '$400 - $900 / ₹30,000 - ₹65,000',
    popularActivities: [
      'Solang Valley paragliding & snow activities',
      'Atal Tunnel & Rohtang Pass excursion',
      'Old Manali cafes and wooden temples',
      'Jogini Waterfall nature trek',
    ],
    imageUrl: manaliImg,
    gallery: [
      {
        id: 'manali_1',
        url: manaliImg,
        title: 'Solang Valley Snow Peaks',
        caption: 'Breathtaking panoramic views of snow-dusted Himalayan peaks and pine forests.',
        tag: 'Mountains & Snow',
      },
      {
        id: 'manali_2',
        url: manaliImg,
        title: 'Beas River Pine Valley',
        caption: 'Glacial crystalline waters carving through cedar and pine clad slopes.',
        tag: 'Alpine Nature',
      },
    ],
    itineraryHighlights: [
      { day: 1, title: 'Old Manali & Hadimba Temple', attraction: 'Cedar Forest Sanctuary' },
      { day: 2, title: 'Solang Valley Snow Adventure', attraction: 'Solang Alpine Valley' },
      { day: 3, title: 'Rohtang Pass & Atal Tunnel', attraction: 'High Altitude Pass' },
    ],
  },
  {
    id: 'jaipur',
    name: 'Jaipur (Pink City)',
    country: 'India',
    location: 'Rajasthan, India',
    region: 'Asia',
    category: 'Historical Places & Palaces',
    badge: 'Royal Forts & Palaces',
    description:
      'Rajasthan’s historic capital adorned with ornate terracotta palaces, towering hilltop Amber Fort, Hawa Mahal facade, and colorful handicraft bazaars.',
    descriptionKn:
      'ರಾಜಸ್ಥಾನದ ಐತಿಹಾಸಿಕ ರಾಜಧಾನಿ, ಭವ್ಯ ಅರಮನೆಗಳು, ಅಂಬರ್ ಕೋಟೆ ಮತ್ತು ವರ್ಣರಂಜಿತ ಮಾರುಕಟ್ಟೆಗಳು.',
    descriptionHi:
      'राजस्थान की ऐतिहासिक राजधानी, हवा महल, आमेर किला और राजसी महलों की जीवंत गुलाबी नगरी।',
    bestTimeToVisit: 'October to March',
    estimatedBudget: '$450 - $850 / ₹30,000 - ₹60,000',
    popularActivities: [
      'Amber Fort elephant trail & mirror palace',
      'Hawa Mahal & City Palace photography',
      'Nahargarh Fort sunset panoramic view',
      'Johari Bazaar artisan jewelry & textiles',
    ],
    imageUrl: jaipurImg,
    gallery: [
      {
        id: 'jaipur_1',
        url: jaipurImg,
        title: 'Amber Fort & Royal Courtyard',
        caption: 'Majestic Rajput fortress perched high on the Aravalli hills with grand courtyards.',
        tag: 'Palaces & Forts',
      },
      {
        id: 'jaipur_2',
        url: jaipurImg,
        title: 'Hawa Mahal Honeycomb Facade',
        caption: 'Iconic pink sandstone palace with 953 intricately carved jharokhas.',
        tag: 'Architecture',
      },
    ],
    itineraryHighlights: [
      { day: 1, title: 'City Palace & Hawa Mahal', attraction: 'Royal Jaipur Heart' },
      { day: 2, title: 'Amber Fort & Jal Mahal', attraction: 'Amber Hilltop Citadel' },
      { day: 3, title: 'Nahargarh Sunset & Bazaars', attraction: 'Panoramic City Views' },
    ],
  },
  {
    id: 'kyoto',
    name: 'Kyoto',
    country: 'Japan',
    location: 'Kansai, Japan',
    region: 'Asia',
    category: 'Temples & Cultural',
    badge: 'Ancient Temples & Zen',
    description:
      'Japan’s cultural heart boasting thousands of classical Buddhist temples, sacred vermilion torii shrine tunnels at Fushimi Inari, and serene Arashiyama bamboo groves.',
    descriptionKn:
      'ಜಪಾನ್‌ನ ಸಾಂಸ್ಕೃತಿಕ ಹೃದಯ, ಪ್ರಾಚೀನ ಬೌದ್ಧ ದೇವಾಲಯಗಳು, ಫುಶಿಮಿ ಇನಾರಿ ಮತ್ತು ಅರಾಶಿಯಾಮಾ ಬಿದಿರಿನ ಕಾಡು.',
    descriptionHi:
      'जापान की सांस्कृतिक राजधानी, ऐतिहासिक बौद्ध मंदिर, फुशिमी इनारी और अराशियामा बांस के उपवन।',
    bestTimeToVisit: 'March to May & October to November',
    estimatedBudget: '$1,200 - $2,400',
    popularActivities: [
      'Walking through Fushimi Inari 10,000 Torii gates',
      'Arashiyama Bamboo Grove meditation walk',
      'Kinkaku-ji (Golden Pavilion) photography',
      'Traditional Gion geisha district evening tour',
    ],
    imageUrl: kyotoImg,
    gallery: [
      {
        id: 'kyoto_1',
        url: kyotoImg,
        title: 'Fushimi Inari Torii Path',
        caption: 'Endless vermilion torii gates winding up the sacred Mount Inari hillside.',
        tag: 'Temples & Shrines',
      },
      {
        id: 'kyoto_2',
        url: kyotoImg,
        title: 'Arashiyama Bamboo Grove',
        caption: 'Towering green bamboo stalks swaying with the gentle Kyoto mountain breeze.',
        tag: 'Zen Nature',
      },
    ],
    itineraryHighlights: [
      { day: 1, title: 'Fushimi Inari & Gion', attraction: 'Torii Gates & Historic Tea Houses' },
      { day: 2, title: 'Arashiyama Bamboo & Tenryu-ji', attraction: 'Bamboo Forest & Zen Gardens' },
      { day: 3, title: 'Kinkaku-ji & Philosopher’s Path', attraction: 'Golden Pavilion' },
    ],
  },
  {
    id: 'amalfi',
    name: 'Amalfi Coast & Positano',
    country: 'Italy',
    location: 'Campania, Italy',
    region: 'Europe',
    category: 'Coastal & Scenic',
    badge: 'Mediterranean Cliffs',
    description:
      'Spectacular Mediterranean coastal wonderland with pastel villages cascading down sheer sea cliffs into sparkling cobalt waters, fragrant lemon groves, and scenic ferries.',
    descriptionKn:
      'ಮೆಡಿಟರೇನಿಯನ್ ಕರಾವಳಿಯ ನಯನಮನೋಹರ ತಾಣ, ಬೆಟ್ಟದ ಮೇಲೆ ಕಟ್ಟಲಾದ ವರ್ಣರಂಜಿತ ಹಳ್ಳಿಗಳು ಮತ್ತು ನೀಲಿ ಸಮುದ್ರ.',
    descriptionHi:
      'भूमध्यसागरीय तटीय स्वर्ग, जहां रंग-बिरंगे गांव चट्टानों से नीले समुद्र में उतरते हैं।',
    bestTimeToVisit: 'May to October',
    estimatedBudget: '$1,800 - $3,500',
    popularActivities: [
      'Positano pastel cliffside stroll & beach clubs',
      'Ravello cliff garden views at Villa Rufolo',
      'Scenic ferry cruise along the Amalfi shoreline',
      'Path of the Gods clifftop hiking trail',
    ],
    imageUrl: amalfiImg,
    gallery: [
      {
        id: 'amalfi_1',
        url: amalfiImg,
        title: 'Positano Pastel Cliff Terraces',
        caption: 'Iconic Italian coastal architecture clinging dramatically to steep sea cliffs.',
        tag: 'Coastal & Scenic',
      },
      {
        id: 'amalfi_2',
        url: amalfiImg,
        title: 'Ravello Panoramic Sea Gardens',
        caption: 'Terraced Mediterranean gardens overlooking the azure Gulf of Salerno.',
        tag: 'Scenic Overlooks',
      },
    ],
    itineraryHighlights: [
      { day: 1, title: 'Positano Village & Beach', attraction: 'Spiaggia Grande' },
      { day: 2, title: 'Amalfi Town & Ravello Gardens', attraction: 'Villa Rufolo Gardens' },
      { day: 3, title: 'Path of the Gods Hike', attraction: 'Panoramic Clifftop Trail' },
    ],
  },
];

/**
 * Checks a chat message or prompt for destination references
 * and returns matched catalog items.
 */
export function matchDestinationsFromText(text: string): CatalogDestination[] {
  if (!text || typeof text !== 'string') return [];
  const normalized = text.toLowerCase();

  const matched: CatalogDestination[] = [];

  const checks: { id: string; keywords: string[] }[] = [
    {
      id: 'goa',
      keywords: [
        'goa',
        'baga',
        'calangute',
        'anjuna',
        'panaji',
        'palolem',
        'goan',
        'beach',
        'beaches',
      ],
    },
    {
      id: 'coorg',
      keywords: [
        'coorg',
        'kodagu',
        'madikeri',
        'abbey falls',
        'raja seat',
        "raja's seat",
        'coffee plantation',
        'waterfall',
        'waterfalls',
      ],
    },
    {
      id: 'manali',
      keywords: [
        'manali',
        'solang',
        'rohtang',
        'himachal',
        'snow',
        'himalaya',
        'himalayas',
        'mountain',
        'mountains',
      ],
    },
    {
      id: 'jaipur',
      keywords: [
        'jaipur',
        'pink city',
        'amber fort',
        'hawa mahal',
        'city palace',
        'rajasthan',
        'fort',
        'forts',
        'palace',
        'palaces',
        'heritage',
      ],
    },
    {
      id: 'kyoto',
      keywords: [
        'kyoto',
        'fushimi inari',
        'arashiyama',
        'gion',
        'japan',
        'temple',
        'temples',
        'shrine',
      ],
    },
    {
      id: 'amalfi',
      keywords: [
        'amalfi',
        'positano',
        'ravello',
        'capri',
        'italy',
        'coastal',
        'mediterranean',
      ],
    },
  ];

  for (const { id, keywords } of checks) {
    if (keywords.some((k) => normalized.includes(k))) {
      const found = TRAVEL_CATALOG.find((d) => d.id === id);
      if (found && !matched.some((m) => m.id === found.id)) {
        matched.push(found);
      }
    }
  }

  return matched;
}
