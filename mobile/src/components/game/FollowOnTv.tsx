import { useLanguage } from '../../i18n/LanguageContext';
import { InvestigationIcon } from '../investigation/InvestigationIcon';
import { CaseDocument, DocumentText } from '../investigation/surfaces';
import { investigation } from '../investigation/theme';

export default function FollowOnTv() {
  const { language } = useLanguage();
  return <CaseDocument>
    <InvestigationIcon name="tv" color={investigation.color.accent} />
    <DocumentText>{language === 'sr' ? 'Prati igru na televizoru.' : 'Follow the game on the TV.'}</DocumentText>
  </CaseDocument>;
}
