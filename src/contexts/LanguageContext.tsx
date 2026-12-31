import {
  createContext,
  ReactNode,
  useContext,
  useState,
} from 'react';

export type LanguageCode = 'en' | 'kn' | 'hi';

interface Translations {
  [key: string]: string;
}

const translations: Record<LanguageCode, Translations> = {
  en: {
    appName: 'TOURISTA AI',
    tagline: 'Your Personal AI Travel Companion',
    newChat: 'New Chat',
    explore: 'Explore Destinations',
    myTrips: 'My Trips',
    savedPlaces: 'Saved Places',
    travelPlanner: 'Travel Planner',
    itineraryGen: 'Itinerary Generator',
    budgetPlanner: 'Budget Planner',
    chatHistory: 'Chat History',
    userProfile: 'User Profile',
    settings: 'Settings',
    signIn: 'Sign In',
    register: 'Register',
    signOut: 'Sign Out',
    searchChats: 'Search Chats...',
    send: 'Send',
    stop: 'Stop',
    copy: 'Copy',
    copied: 'Copied',
    readAloud: 'Read Aloud',
    stopAudio: 'Stop Audio',
    regenerate: 'Regenerate',
    share: 'Share',
    promptPlaceholder: 'Ask TOURISTA AI about destinations, itineraries, or travel budgets...',
    welcomeTitle: 'Your Personal AI Travel Companion',
    welcomeSubtitle: 'Ask for destination ideas, day-by-day itineraries, or realistic trip budgets.',
    savePreferences: 'Save Preferences',
    appearanceTheme: 'Appearance Theme',
    travelPreferences: 'Travel Preferences',
    displayName: 'Display Name',
    accountEmail: 'Account Email',
    preferredCurrency: 'Preferred Currency',
    defaultTravelStyle: 'Default Travel Style',
    homeAirport: 'Home Airport (Optional)',
    totalEstimatedExpenses: 'Total Estimated Expenses',
    costPerTraveller: 'Cost Per Traveller',
    dailyEstimatedExpenses: 'Daily Estimated Expenses',
    categoryBreakdown: 'Category Breakdown',
    resetTier: 'Reset to Tier Defaults',
    optimizeWithAI: 'Optimize with AI Assistant',
    listening: 'Listening... speak now',
    micError: 'Please allow microphone in Chrome',
    micPermissionTitle: 'Microphone Access Required',
    micPermissionDesc: 'Allow microphone to speak in Kannada, English or Hindi.',
    allow: 'Allow',
    cancel: 'Cancel',
    tryAgain: 'Try Again',
    micBlockedTitle: 'Microphone Permission Blocked',
    micBlockedSteps: 'Microphone access is blocked in your browser settings. To enable:\n1. Click the lock/settings icon in the browser address bar.\n2. Open Site settings.\n3. Change Microphone to Allow.\n4. Refresh this page.',
  },
  kn: {
    appName: 'ಟೂರಿಸ್ಟಾ ಎಐ',
    tagline: 'ನಿಮ್ಮ ವೈಯಕ್ತಿಕ ಎಐ ಪ್ರಯಾಣ ಸಹಚರ',
    newChat: 'ಹೊಸ ಚಾಟ್',
    explore: 'ತಾಣಗಳನ್ನು ಅನ್ವೇಷಿಸಿ',
    myTrips: 'ನನ್ನ ಪ್ರಯಾಣಗಳು',
    savedPlaces: 'ಉಳಿಸಿದ ಸ್ಥಳಗಳು',
    travelPlanner: 'ಪ್ರಯಾಣಯೋಜಕ',
    itineraryGen: 'ಪ್ರಯಾಣ ವಿವರ ಜನರೇಟರ್',
    budgetPlanner: 'ಬಜೆಟ್ ಯೋಜಕ',
    chatHistory: 'ಚಾಟ್ ಇತಿಹಾಸ',
    userProfile: 'ಬಳಕೆದಾರರ ಪ್ರೊಫೈಲ್',
    settings: 'ಸಂಯೋಜನೆಗಳು',
    signIn: 'ಸೈನ್ ಇನ್',
    register: 'ನೋಂದಣಿ',
    signOut: 'ಹೊರನಡೆ',
    searchChats: 'ಚಾಟ್‌ಗಳನ್ನು ಹುಡುಕಿ...',
    send: 'ಕಳುಹಿಸು',
    stop: 'ನಿಲ್ಲಿಸು',
    copy: 'ಕಾಪಿ',
    copied: 'ಕಾಪಿ ಮಾಡಲಾಗಿದೆ',
    readAloud: 'ಗಟ್ಟಿಯಾಗಿ ಓದಿ',
    stopAudio: 'ಆಡಿಯೋ ನಿಲ್ಲಿಸಿ',
    regenerate: 'ಪುನರುತ್ಪಾದಿಸಿ',
    share: 'ಹಂಚಿಕೊಳ್ಳಿ',
    promptPlaceholder: 'ಟೂರಿಸ್ಟಾ ಎಐ ಅನ್ನು ತಾಣಗಳು, ಪ್ರಯಾಣ ವಿವರಗಳು ಅಥವಾ ಬಜೆಟ್ ಕುರಿತು ಕೇಳಿ...',
    welcomeTitle: 'ನಿಮ್ಮ ವೈಯಕ್ತಿಕ ಎಐ ಪ್ರಯಾಣ ಸಹಚರ',
    welcomeSubtitle: 'ತಾಣಗಳು, ದಿನ-ದಿನದ ಪ್ರಯಾಣ ವಿವರಗಳು ಅಥವಾ ಬಜೆಟ್ ಬಗ್ಗೆ ಕೇಳಿ.',
    savePreferences: 'ಆದ್ಯತೆಗಳನ್ನು ಉಳಿಸಿ',
    appearanceTheme: 'ಗೋಚರತೆ ಥೀಮ್',
    travelPreferences: 'ಪ್ರಯಾಣ ಆದ್ಯತೆಗಳು',
    displayName: 'ಪ್ರದರ್ಶನ ಹೆಸರು',
    accountEmail: 'ಖಾತೆ ಇಮೇಲ್',
    preferredCurrency: 'ಆದ್ಯತೆಯ ಕರೆನ್ಸಿ',
    defaultTravelStyle: 'ಡೀಫಾಲ್ಟ್ ಪ್ರಯಾಣ ಶೈಲಿ',
    homeAirport: 'ಮನೆ ವಿಮಾನ ನಿಲ್ದಾಣ (ಐಚ್ಛಿಕ)',
    totalEstimatedExpenses: 'ಒಟ್ಟು ಅಂದಾಜು ವೆಚ್ಚ',
    costPerTraveller: 'ಪ್ರತಿ ಪ್ರಯಾಣಿಕನಿಗೆ ವೆಚ್ಚ',
    dailyEstimatedExpenses: 'ದೈನಂದಿನ ಅಂದಾಜು ವೆಚ್ಚ',
    categoryBreakdown: 'ವರ್ಗವಾರು ವಿಭಜನೆ',
    resetTier: 'ಡೀಫಾಲ್ಟ್‌ಗೆ ಮರುಹೊಂದಿಸಿ',
    optimizeWithAI: 'ಎಐ ಸಹಾಯಕದೊಂದಿಗೆ ಉತ್ತಮಗೊಳಿಸಿ',
    listening: 'ಆಲಿಸುತ್ತಿದೆ... ಈಗ ಮಾತನಾಡಿಸಿ',
    micError: 'ದಯವಿಟ್ಟು ಕ್ರೋಮ್‌ನಲ್ಲಿ ಮೈಕ್ರೊಫೋನ್ ಅನುಮತಿ ನೀಡಿ',
    micPermissionTitle: 'ಮೈಕ್ರೊಫೋನ್ ಅನುಮತಿ ಅಗತ್ಯವಿದೆ',
    micPermissionDesc: 'ಕನ್ನಡ, ಇಂಗ್ಲಿಷ್ ಅಥವಾ ಹಿಂದಿಯಲ್ಲಿ ಮಾತನಾಡಲು ಮೈಕ್ರೊಫೋನ್ ಅನುಮತಿ ನೀಡಿ.',
    allow: 'ಅನುಮತಿಸಿ',
    cancel: 'ರದ್ದುಮಾಡಿ',
    tryAgain: 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ',
    micBlockedTitle: 'ಮೈಕ್ರೊಫೋನ್ ಅನುಮತಿ ನಿರ್ಬಂಧಿಸಲಾಗಿದೆ',
    micBlockedSteps: 'ನಿಮ್ಮ ಬ್ರೌಸರ್ ಸೆಟ್ಟಿಂಗ್‌ಗಳಲ್ಲಿ ಮೈಕ್ರೊಫೋನ್ ನಿರ್ಬಂಧಿಸಲಾಗಿದೆ. ಸಕ್ರಿಯಗೊಳಿಸಲು:\n1. ವಿಳಾಸ ಪಟ್ಟಿಯಲ್ಲಿರುವ ಲಾಕ್ ಐಕಾನ್ ಕ್ಲಿಕ್ ಮಾಡಿ.\n2. ಸೈಟ್ ಸೆಟ್ಟಿಂಗ್‌ಗಳನ್ನು ತೆರೆಯಿರಿ.\n3. ಮೈಕ್ರೊಫೋನ್ ಅನ್ನು Allow ಗೆ ಬದಲಾಯಿಸಿ.\n4. ಪುಟವನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  },
  hi: {
    appName: 'टूरिस्टा एआई',
    tagline: 'आपका व्यक्तिगत एआई यात्रा साथी',
    newChat: 'नई चैट',
    explore: 'गंतव्य खोजें',
    myTrips: 'मेरी यात्राएं',
    savedPlaces: 'सहेजे गए स्थान',
    travelPlanner: 'यात्रा योजनाकार',
    itineraryGen: 'यात्रा कार्यक्रम जनरेटर',
    budgetPlanner: 'बजट योजनाकार',
    chatHistory: 'चैट इतिहास',
    userProfile: 'उपयोगकर्ता प्रोफ़ाइल',
    settings: 'सेटिंग्स',
    signIn: 'साइन इन',
    register: 'पंजीकरण',
    signOut: 'साइन आउट',
    searchChats: 'चैट खोजें...',
    send: 'भेजें',
    stop: 'रोकें',
    copy: 'कॉपी',
    copied: 'कॉपी किया गया',
    readAloud: 'बोलकर सुनाएं',
    stopAudio: 'ऑडियो रोकें',
    regenerate: 'पुनः उत्पन्न करें',
    share: 'साझा करें',
    promptPlaceholder: 'टूरिस्टा एआई से गंतव्य, यात्रा कार्यक्रम या बजट के बारे में पूछें...',
    welcomeTitle: 'आपका व्यक्तिगत एआई यात्रा साथी',
    welcomeSubtitle: 'गंतव्य विचारों, दैनिक यात्रा कार्यक्रमों या बजट के लिए पूछें।',
    savePreferences: 'प्राथमिकताएं सहेजें',
    appearanceTheme: 'रूप रंग थीम',
    travelPreferences: 'यात्रा प्राथमिकताएं',
    displayName: 'प्रदर्शित नाम',
    accountEmail: 'खाता ईमेल',
    preferredCurrency: 'पसंदीदा मुद्रा',
    defaultTravelStyle: 'डिफ़ॉल्ट यात्रा शैली',
    homeAirport: 'होम एयरपोर्ट (वैकल्पिक)',
    totalEstimatedExpenses: 'कुल अनुमानित खर्च',
    costPerTraveller: 'प्रति यात्री लागत',
    dailyEstimatedExpenses: 'दैनिक अनुमानित खर्च',
    categoryBreakdown: 'श्रेणीवार विवरण',
    resetTier: 'डिफ़ॉल्ट रीसेट करें',
    optimizeWithAI: 'एआई सहायक के साथ अनुकूलित करें',
    listening: 'सुन रहा है... बोलिए',
    micError: 'कृपया क्रोम में माइक्रोफ़ोन की अनुमति दें',
    micPermissionTitle: 'माइक्रोफ़ोन अनुमति आवश्यक है',
    micPermissionDesc: 'कन्नड़, अंग्रेज़ी या हिंदी में बोलने के लिए माइक्रोफ़ोन की अनुमति दें।',
    allow: 'अनुमति दें',
    cancel: 'रद्द करें',
    tryAgain: 'पुनः प्रयास करें',
    micBlockedTitle: 'माइक्रोफ़ोन अनुमति अवरुद्ध है',
    micBlockedSteps: 'आपके ब्राउज़र सेटिंग्स में माइक्रोफ़ोन अवरुद्ध है। सक्षम करने के लिए:\n1. एड्रेस बार में लॉक आइकन पर क्लिक करें।\n2. साइट सेटिंग्स खोलें।\n3. माइक्रोफ़ोन को Allow पर सेट करें।\n4. पेज रिफ्रेश करें।',
  },
};

interface LanguageContextValue {
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

const STORAGE_KEY = 'tourista_ai_language';

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<LanguageCode>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'en' || saved === 'kn' || saved === 'hi') {
        return saved;
      }
    }
    return 'en';
  });

  const setLanguage = (newLang: LanguageCode) => {
    setLanguageState(newLang);
    localStorage.setItem(STORAGE_KEY, newLang);
  };

  const t = (key: string): string => {
    const dict = translations[language] || translations.en;
    return dict[key] || translations.en[key] || key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used inside a LanguageProvider');
  }
  return ctx;
}
