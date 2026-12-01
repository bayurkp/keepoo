import { ContentSection } from '../components/content-section'

export function SettingsSecurity() {
  return (
    <ContentSection
      title='Security & Cloud'
      desc='Auto-lock timeout, clipboard clearing, and Remember Me encrypted cache settings.'
    >
      <p className='text-sm text-muted-foreground'>
        Security and Google Drive OAuth controls are configured here as each
        module is enabled.
      </p>
    </ContentSection>
  )
}
