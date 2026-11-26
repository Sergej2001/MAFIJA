import { AppScreen } from '../components/ui/AppScreen';
import { AppButton } from '../components/ui/AppButton';
import { useLanguage } from '../i18n/LanguageContext';

export default function SettingsScreen() {
  const { language, setLanguage, t } = useLanguage();

  return (
    <AppScreen
      title={t.settings.title}
      subtitle={t.settings.language}
    >
      <AppButton
        title="Srpski"
        variant={language === 'sr' ? 'primary' : 'secondary'}
        onPress={() => setLanguage('sr')}
      />

      <AppButton
        title="English"
        variant={language === 'en' ? 'primary' : 'secondary'}
        onPress={() => setLanguage('en')}
      />
    </AppScreen>
  );
}